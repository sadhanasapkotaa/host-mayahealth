import { execFileSync } from 'node:child_process';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ConfigModule } from '@nestjs/config';
import { MetadataScanner } from '@nestjs/core';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import newman from 'newman';
import { configureApp } from '../../dist/app.setup.js';
import { AdminController } from '../../dist/modules/admin/admin.controller.js';
import { AdminModule } from '../../dist/modules/admin/admin.module.js';
import { IdentityModule } from '../../dist/modules/identity/identity.module.js';
import { OrganizationsController } from '../../dist/modules/organizations/organizations.controller.js';

const dbName = 'mayahealth_test_postman_' + randomUUID().replaceAll('-', '');
const uri = 'mongodb://127.0.0.1:27017/' + dbName;
const password = randomUUID();
const otp = String(randomInt(100000, 1000000));
const collectionFile =
  process.argv[2] ??
  new URL('./organizations.postman_collection.json', import.meta.url);
const collection = JSON.parse(await readFile(collectionFile, 'utf8'));
const folder = collection.item.find(
  (item) => item.name === '5. Staff admin and organizations',
);
if (!folder?.item?.length)
  throw new Error('The organization test folder is missing or empty.');

// A green run of yesterday's requests must also account for newly added routes.
const coveredRoutes = new Set(
  folder.item.map(
    ({ request }) =>
      request.method +
      ' /' +
      request.url.path
        .map((segment) =>
          /^\{\{[^}]+\}\}$/.test(segment) ? ':param' : segment,
        )
        .join('/'),
  ),
);
const scanner = new MetadataScanner();
for (const controller of [AdminController, OrganizationsController]) {
  const prefix = Reflect.getMetadata(PATH_METADATA, controller);
  for (const name of scanner.getAllMethodNames(controller.prototype)) {
    const handler = controller.prototype[name];
    const method = Reflect.getMetadata(METHOD_METADATA, handler);
    if (method === undefined) continue;
    for (const path of [Reflect.getMetadata(PATH_METADATA, handler)].flat()) {
      const route =
        '/' +
        [prefix, path]
          .flatMap((part) => part.split('/'))
          .filter(Boolean)
          .join('/');
      const normalized = route.replace(/\/:[^/]+/g, '/:param');
      if (!coveredRoutes.has(RequestMethod[method] + ' ' + normalized)) {
        throw new Error(
          'Add a Postman request for ' + RequestMethod[method] + ' ' + route,
        );
      }
    }
  }
}
const module = await Test.createTestingModule({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
      skipProcessEnv: true,
      load: [
        () => ({
          USE_SMS: false,
          LOCAL_TEST_OTP: otp,
          LOCAL_CUSTOMER_PHONE: '9800000001',
          LOCAL_ENROLLMENT_PHONE: '9800000002',
          OTP_HMAC_SECRET: randomBytes(32).toString('base64'),
          JWT_SECRET: randomUUID(),
          JWT_ACCESS_SECRET: randomUUID(),
          JWT_REFRESH_SECRET: randomUUID(),
        }),
      ],
    }),
    MongooseModule.forRoot(uri, {
      retryAttempts: 0,
      serverSelectionTimeoutMS: 3000,
    }),
    IdentityModule,
    AdminModule,
  ],
}).compile();

const app = module.createNestApplication();
const db = module.get(getConnectionToken());
try {
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  await Promise.all(Object.values(db.models).map((model) => model.init()));
  execFileSync(
    process.execPath,
    ['--loader', 'ts-node/esm', 'scripts/seed-local-organizations.ts'],
    {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      env: {
        ...process.env,
        NODE_ENV: 'test',
        MONGODB_URI: uri,
        LOCAL_ORG_STAFF_PASSWORD: password,
      },
      stdio: 'inherit',
    },
  );
  const baseUrl = await app.getUrl();
  const summary = await new Promise((resolve, reject) => {
    newman.run(
      {
        collection,
        folder: folder.name,
        environment: {
          values: [
            { key: 'base_url', value: baseUrl },
            { key: 'org_staff_password', value: password },
            { key: 'org_test_otp', value: otp },
          ],
        },
        reporters: ['cli'],
        bail: true,
        timeoutRequest: 10000,
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
  const tested = summary.run.executions.filter((execution) =>
    execution.assertions?.some((assertion) => !assertion.skipped),
  );
  if (summary.run.failures.length || tested.length !== folder.item.length) {
    throw new Error('The Postman organization tests did not all pass.');
  }
} finally {
  try {
    if (db.name === dbName) await db.dropDatabase();
  } finally {
    await app.close();
  }
}
