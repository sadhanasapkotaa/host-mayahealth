import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from 'dotenv';
import { maskPhone, normalizePhone } from '@mayahealth/types/phone';

config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env'),
  quiet: true,
});
const apply = process.argv.includes('--apply');

async function main() {
  await mongoose.connect(
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth',
  );
  const members = mongoose.connection.collection('members');
  const rows = await members
    .find(
      { phone_number: { $exists: true } },
      { projection: { phone_number: 1 } },
    )
    .toArray();
  const groups = new Map<string, string[]>();
  const changes: Array<{
    id: mongoose.Types.ObjectId;
    original: string;
    normalized: string;
  }> = [];
  let invalid = 0;
  for (const row of rows) {
    const normalized = normalizePhone(row.phone_number);
    if (!normalized) {
      invalid++;
      console.error(
        JSON.stringify({
          event: 'invalid_identity_phone',
          memberId: String(row._id),
          phone: 'invalid',
        }),
      );
      continue;
    }
    groups.set(normalized, [
      ...(groups.get(normalized) ?? []),
      String(row._id),
    ]);
    if (normalized !== row.phone_number)
      changes.push({ id: row._id, original: row.phone_number, normalized });
  }
  let collisions = 0;
  for (const [phone, ids] of groups) {
    if (ids.length < 2) continue;
    collisions++;
    console.error(
      JSON.stringify({
        event: 'identity_phone_collision',
        memberIds: ids,
        phone: maskPhone(phone),
      }),
    );
  }
  if (invalid || collisions) {
    throw new Error(
      'Resolve invalid identity phones and collisions before applying normalization; no accounts were merged.',
    );
  }
  if (apply) {
    for (const change of changes) {
      const result = await members.updateOne(
        { _id: change.id, phone_number: change.original },
        { $set: { phone_number: change.normalized } },
      );
      if (result.matchedCount !== 1)
        throw new Error(
          'An identity changed during migration; stop account writes and rerun the audit.',
        );
    }
    await members.createIndex(
      { phone_number: 1 },
      { unique: true, sparse: true },
    );
  }
  console.log(
    `${apply ? 'Normalized' : 'Would normalize'} ${changes.length} identity phones; no verification dates were fabricated.`,
  );
}

main()
  .catch(() => {
    // database errors may echo full phone values; detailed identity issues are masked above.
    console.error(
      'Phone normalization stopped. Resolve the reported issues and database/index availability before retrying.',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
