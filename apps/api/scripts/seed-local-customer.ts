import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
config({ path: path.resolve(dirname, '../.env') });

const mongoUri =
  process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth';
const mayaId = process.env.LOCAL_CUSTOMER_MAYA_ID ?? 'MAYA-LOCAL-CUSTOMER';
const phoneNumber = process.env.LOCAL_CUSTOMER_PHONE ?? '9800000001';
const password = process.env.LOCAL_CUSTOMER_PASSWORD ?? 'MayaCustomer-2026!';
const fullName = process.env.LOCAL_CUSTOMER_NAME ?? 'Local Customer';

async function main() {
  await mongoose.connect(mongoUri);

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  await mongoose.connection.collection('members').updateOne(
    { phone_number: phoneNumber },
    {
      $set: {
        mayaId,
        fullName,
        phone_number: phoneNumber,
        passwordHash,
        preferredLanguage: 'en',
        isActive: true,
        familyStatus: 'active',
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
        allergies: [],
      },
    },
    { upsert: true },
  );

  const member = await mongoose.connection
    .collection('members')
    .findOne({ phone_number: phoneNumber });
  for (const [index, name, dosage] of [
    [0, 'Synthetic demo medicine A', '10 mg'],
    [1, 'Synthetic demo medicine B', '20 mg'],
  ] as const) {
    await mongoose.connection
      .collection('medicines')
      .updateOne(
        {
          memberId: member!._id,
          syntheticFixtureId: `local-customer-${index}`,
        },
        {
          $setOnInsert: {
            memberId: member!._id,
            syntheticFixtureId: `local-customer-${index}`,
            name,
            dosage,
            form: 'tablet',
            status: 'active',
            times: [],
            notes: 'Synthetic demo fixture; not patient data.',
            createdAt: now,
          },
        },
        { upsert: true },
      );
  }

  console.log('Local customer ready');
  console.log(`MongoDB: ${mongoUri}`);
  console.log(`Maya ID: ${mayaId}`);
  console.log(`Phone: ${phoneNumber}`);
  console.log(`Password: ${password}`);
}

try {
  await main();
} finally {
  await mongoose.disconnect();
}
