import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from 'dotenv';
import {
  isControlMember,
  POLICY_ID,
  type PointsPolicy,
} from '../src/modules/rewards/points-policy.js';
import { openingTranche } from '../src/modules/rewards/points-migration.js';

config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env'),
});
const apply = process.argv.includes('--apply');
if (process.argv.some((arg) => arg === '--dry-run') && apply)
  throw new Error('Choose --dry-run or --apply');

async function main() {
  await mongoose.connect(
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth',
  );
  const db = mongoose.connection.db!;
  const policies = db.collection<PointsPolicy>('points_policy');
  const policy = await policies.findOne({ _id: POLICY_ID });
  if (apply && policy?.enabled)
    throw new Error(
      'Disable points issuance and stop purchase/profile/screening writers before migration',
    );
  const cutover = policy?.migrationStartedAt ?? new Date();
  const rewards = db.collection('rewards');
  const members = db.collection('members');
  const missing = {
    openingTrancheAt: { $exists: false },
    pointsUnits: { $exists: false },
  };
  let totalUnits = 0,
    legacyCount = 0,
    cohortCount = 0;
  // Preflight all legacy amounts before writing anything.
  for await (const reward of rewards.find(missing)) {
    const tranche = openingTranche(reward.points, cutover);
    totalUnits += tranche.pointsUnits;
    if (!Number.isSafeInteger(totalUnits))
      throw new Error('Legacy total exceeds safe integer range');
    legacyCount++;
  }
  for await (const member of members.find({})) {
    if (!member.mayaId)
      throw new Error(`Missing Maya ID on member ${member._id}`);
    if (
      member.pointsControlGroup !== undefined &&
      member.pointsControlGroup !== isControlMember(member.mayaId)
    )
      throw new Error(
        `Cohort mismatch on member ${member._id}; do not reassign an existing cohort`,
      );
    if (member.pointsControlGroup === undefined) cohortCount++;
  }
  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'dry-run',
        cutover: cutover.toISOString(),
        legacyCount,
        openingPoints: totalUnits / 100,
        cohortCount,
      },
      null,
      2,
    ),
  );
  if (!apply) return;
  await policies.updateOne(
    { _id: POLICY_ID },
    {
      $setOnInsert: {
        revision: 0,
        migrationStartedAt: cutover,
        enabled: false,
        clinicalApprovals: [],
      },
    },
    { upsert: true },
  );
  await policies.updateOne(
    { _id: POLICY_ID, migrationStartedAt: { $exists: false } },
    { $set: { migrationStartedAt: cutover } },
  );
  for await (const reward of rewards.find(missing)) {
    await rewards.updateOne(
      { _id: reward._id, ...missing },
      { $set: openingTranche(reward.points, cutover) },
    );
  }
  for await (const member of members.find({})) {
    const exposed = Boolean(
      await rewards.findOne({
        memberId: String(member._id),
        openingTrancheAt: { $exists: true },
        points: { $gt: 0 },
      }),
    );
    await members.updateOne(
      { _id: member._id, pointsControlGroup: { $exists: false } },
      {
        $set: {
          pointsControlGroup: isControlMember(member.mayaId),
          pointsCohortVersion: 'sha256-mod100-v1',
          pointsPreviouslyExposed: exposed,
        },
      },
    );
    // Schema defaults may already have assigned a cohort to pre-cutover accounts.
    if (exposed)
      await members.updateOne(
        { _id: member._id },
        { $set: { pointsPreviouslyExposed: true } },
      );
  }
  if (await rewards.countDocuments(missing))
    throw new Error('Unmigrated rewards remain; keep issuance disabled');
  let varianceUnits = 0;
  for await (const reward of rewards.find({
    openingTrancheAt: { $exists: true },
  }))
    varianceUnits +=
      openingTranche(reward.points, cutover).pointsUnits - reward.pointsUnits;
  if (varianceUnits !== 0)
    throw new Error(`Ledger variance: ${varianceUnits} hundredths`);
  await rewards.createIndex({ referenceId: 1 }, { unique: true, sparse: true });
  await rewards.createIndex({ memberId: 1, type: 1, createdAt: -1 });
  await policies.updateOne(
    { _id: POLICY_ID },
    { $set: { migratedAt: policy?.migratedAt ?? new Date() } },
  );
  console.log(
    JSON.stringify({
      reconciled: true,
      varianceUnits,
      remainingLegacyRecords: 0,
      issuanceEnabled: false,
    }),
  );
}
main()
  .finally(() => mongoose.disconnect())
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
