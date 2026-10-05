import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from 'dotenv';
import { legacyVitals } from '../src/modules/identity/legacy-vitals.js';
import { VITAL_KEYS } from '@mayahealth/types/customer';
config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env'),
});
const dryRun = process.argv.includes('--dry-run');
async function main() {
  await mongoose.connect(
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth',
  );
  const members = mongoose.connection.collection('members');
  let fields = 0;
  for await (const member of members.find({})) {
    const readings = await mongoose.connection
      .collection('medical_records')
      .find({ memberId: member._id })
      .sort({ recordDate: -1, createdAt: -1, _id: -1 })
      .toArray();
    if (member.enrollmentVitals)
      readings.push({
        ...member.enrollmentVitals,
        recordDate: member.enrollmentVitals.measuredAt,
        source: 'pharmacist',
      });
    const values = legacyVitals(member.currentVitals ?? {}, readings);
    for (const key of VITAL_KEYS) {
      if (values[key] === undefined || key === 'diastolic') continue;
      const paired =
        key === 'systolic' ? (['systolic', 'diastolic'] as const) : [key];
      const filter: Record<string, unknown> = { _id: member._id };
      const set: Record<string, unknown> = {};
      for (const field of paired) {
        filter[`currentVitals.${field}`] = { $exists: false };
        set[`currentVitals.${field}`] = values[field];
        set[`currentVitals.metadata.${field}`] = values.metadata![field];
      }
      if (dryRun) fields += paired.length;
      else {
        const result = await members.updateOne(filter, { $set: set });
        if (result.modifiedCount) fields += paired.length;
      }
    }
  }
  console.log(
    `${dryRun ? 'Would initialize' : 'Initialized'} ${fields} missing vital fields`,
  );
}
main()
  .finally(() => mongoose.disconnect())
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
