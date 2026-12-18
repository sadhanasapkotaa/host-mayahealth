import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { maskPhone } from '@mayahealth/types/phone';
import { config } from 'dotenv';
import {
  DEFAULT_LOCAL_CUSTOMER_PHONE,
  LOCAL_CUSTOMER_MAYA_ID,
  localCustomerMayaId,
  parseLocalPhones,
} from '../src/otp.config.js';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
config({ path: path.resolve(dirname, '../.env') });

const mongoUri =
  process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth';
const phones = parseLocalPhones(
  process.env.LOCAL_CUSTOMER_PHONE ?? DEFAULT_LOCAL_CUSTOMER_PHONE,
  'LOCAL_CUSTOMER_PHONE',
);
const mayaIdOverride = process.env.LOCAL_CUSTOMER_MAYA_ID?.trim() || undefined;
if (mayaIdOverride && phones.length !== 1)
  throw new Error('LOCAL_CUSTOMER_MAYA_ID requires one LOCAL_CUSTOMER_PHONE');
const fullName = process.env.LOCAL_CUSTOMER_NAME ?? 'Local Customer';

async function seedCustomer(phoneNumber: string) {
  const members = mongoose.connection.collection('members');
  const legacyMember = await members.findOne(
    { phone_number: phoneNumber, mayaId: LOCAL_CUSTOMER_MAYA_ID },
    { projection: { _id: 1 } },
  );
  const mayaId = mayaIdOverride ??
    (legacyMember ? LOCAL_CUSTOMER_MAYA_ID : localCustomerMayaId(phoneNumber));
  const now = new Date();

  await members.updateOne(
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

  const member = await members.findOne({ phone_number: phoneNumber, mayaId });
  if (!member) throw new Error('Local customer fixture could not be loaded');
  for (const [index, name, dosage] of [
    [0, 'Synthetic demo medicine A', '10 mg'],
    [1, 'Synthetic demo medicine B', '20 mg'],
  ] as const) {
    await mongoose.connection.collection('medicines').updateOne(
      {
        memberId: member._id,
        syntheticFixtureId: `local-customer-${index}`,
      },
      {
        $setOnInsert: {
          memberId: member._id,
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
}

try {
  await mongoose.connect(mongoUri);
  for (const phone of phones) await seedCustomer(phone);
  console.log('Request a sign-in code for any configured LOCAL_CUSTOMER_PHONE.');
} finally {
  await mongoose.disconnect();
}
