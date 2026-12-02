import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';
import {
  DEFAULT_LOCAL_PHARMACIST_ID,
  LOCAL_PHARMACY_ID,
} from '../src/otp.config.js';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
config({ path: path.resolve(dirname, '../.env') });

const mongoUri =
  process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mayahealth';
const staffId =
  process.env.LOCAL_PHARMACIST_STAFF_ID ?? DEFAULT_LOCAL_PHARMACIST_ID;
const password = process.env.LOCAL_PHARMACIST_PASSWORD ?? 'test@12345678';
const email = process.env.LOCAL_PHARMACIST_EMAIL ?? 'pharmacist@local.test';

async function main() {
  await mongoose.connect(mongoUri);

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  await mongoose.connection.collection('staff').updateOne(
    { staffId },
    {
      $set: {
        fullName: 'Local Pharmacist',
        email,
        passwordHash,
        pharmacyId: LOCAL_PHARMACY_ID,
        pharmacyName: 'MayaHealth',
        role: 'pharmacist',
        isActive: true,
        mustChangePassword: false,
        updatedAt: now,
      },
      $setOnInsert: { staffId, createdAt: now },
    },
    { upsert: true },
  );

  console.log('Local pharmacist ready');
  console.log(`MongoDB: ${mongoUri}`);
  console.log(`Staff ID: ${staffId}`);
  console.log(`Password: ${password}`);
}

try {
  await main();
} finally {
  await mongoose.disconnect();
}
