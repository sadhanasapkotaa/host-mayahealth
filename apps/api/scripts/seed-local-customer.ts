import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { normalizePhone, maskPhone } from '@mayahealth/types/phone';
import { config } from 'dotenv';
import {
  DEFAULT_LOCAL_CUSTOMER_PHONE,
  LOCAL_CUSTOMER_MAYA_ID,
} from '../src/otp.config.js';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
config({ path: path.resolve(dirname, '../.env') });

const mongoUri =
  process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth';
const mayaId = process.env.LOCAL_CUSTOMER_MAYA_ID ?? LOCAL_CUSTOMER_MAYA_ID;
const phoneNumber = normalizePhone(
  process.env.LOCAL_CUSTOMER_PHONE ?? DEFAULT_LOCAL_CUSTOMER_PHONE,
);
if (!phoneNumber)
  throw new Error('LOCAL_CUSTOMER_PHONE must be a Nepal mobile number');
const fullName = process.env.LOCAL_CUSTOMER_NAME ?? 'Local Customer';

async function main() {
  await mongoose.connect(mongoUri);

  const now = new Date();

  await mongoose.connection.collection('members').updateOne(
    { phone_number: phoneNumber, mayaId },
    {
      $set: {
        mayaId,
        fullName,
        phone_number: phoneNumber,
        preferredLanguage: 'en',
        isActive: true,
        familyStatus: 'active',
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
        phoneVerified: false,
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
    await mongoose.connection.collection('medicines').updateOne(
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
  console.log(`Maya ID: ${mayaId}`);
  console.log(`Phone: ${maskPhone(phoneNumber)}`);
  console.log(
    'Request a sign-in code through the UI for LOCAL_CUSTOMER_PHONE.',
  );
}

try {
  await main();
} finally {
  await mongoose.disconnect();
}
