import { config } from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { localOrganizationCustomers } from '../src/otp.config.js';

config();
const uri = process.env.MONGODB_URI;
if (
  !uri ||
  !['development', 'test'].includes(process.env.NODE_ENV ?? '') ||
  !/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/mayahealth_(local|test)[\w-]*(\?|$)/.test(
    uri,
  )
)
  throw new Error(
    'Use a loopback MongoDB URI with a mayahealth_local or mayahealth_test database and NODE_ENV=development or test',
  );
const password = process.env.LOCAL_ORG_STAFF_PASSWORD;
if (!password || password.length < 12)
  throw new Error('Set LOCAL_ORG_STAFF_PASSWORD to at least 12 characters');
const passwordHash = await bcrypt.hash(password, 12);
await mongoose.connect(uri);
try {
  const now = new Date();
  const staff = mongoose.connection.collection('staff');
  for (const [staffId, pharmacyId, role] of [
    ['org-admin-a', 'local-pharmacy-a', 'admin'],
    ['org-admin-b', 'local-pharmacy-b', 'admin'],
    ['org-pharmacist', 'local-pharmacy-a', 'pharmacist'],
  ]) {
    await staff.updateOne(
      { staffId, fixture: 'organization-demo' },
      {
        $setOnInsert: {
          staffId,
          fixture: 'organization-demo',
          fullName: staffId,
          pharmacyId,
          pharmacyName: pharmacyId,
          role,
          email: staffId + '@local.test',
          isActive: true,
          createdAt: now,
        },
        $set: { passwordHash, updatedAt: now },
      },
      { upsert: true },
    );
  }
  for (const user of localOrganizationCustomers) {
    await mongoose.connection.collection('members').updateOne(
      {
        mayaId: user.mayaId,
        phone_number: user.phone,
        fixture: 'organization-demo',
      },
      {
        $setOnInsert: {
          fullName: user.name,
          preferredLanguage: 'en',
          isActive: true,
          phoneVerified: false,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  }
  console.log('Organization test accounts ready.');
} finally {
  await mongoose.disconnect();
}
