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
import { CampaignAdminController } from '../../dist/modules/admin/campaign-admin.controller.js';
import { HealthModule } from '../../dist/modules/health/health.module.js';
import { PurchaseReturnController } from '../../dist/modules/health/purchase-return.controller.js';
import { campaigns, defaults } from './campaigns.mjs';

const campaignRun = process.argv.includes('--campaigns');
const serve = campaignRun && process.argv.includes('--serve');
const dbName = 'mayahealth_test_postman_' + randomUUID().replaceAll('-', '');
const uri = campaignRun
  ? 'mongodb://127.0.0.1:27018/' + dbName + '?directConnection=true'
  : 'mongodb://127.0.0.1:27017/' + dbName;
if (campaignRun) process.env.POINTS_WALLET_ENABLED = 'true';
const password = serve ? defaults.campaign_staff_password : randomUUID();
const otp = serve
  ? defaults.campaign_test_otp
  : String(randomInt(100000, 1000000));
const collectionFile =
  process.argv[2] ??
  new URL('./organizations.postman_collection.json', import.meta.url);
const collection = campaignRun
  ? campaigns
  : JSON.parse(await readFile(collectionFile, 'utf8'));
const folders = campaignRun
  ? collection.item
  : [
      collection.item.find(
        (item) => item.name === '5. Staff admin and organizations',
      ),
    ];
if (folders.some((folder) => !folder?.item?.length))
  throw new Error('The organization test folder is missing or empty.');

// A green run of yesterday's requests must also account for newly added routes.
const coveredRoutes = new Set(
  folders
    .flatMap((folder) => folder.item)
    .map(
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
for (const controller of campaignRun
  ? [CampaignAdminController, PurchaseReturnController]
  : [AdminController, OrganizationsController]) {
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
          CAMPAIGN_PUBLISHER_STAFF_IDS: defaults.campaign_publisher,
        }),
      ],
    }),
    MongooseModule.forRoot(uri, {
      retryAttempts: 0,
      serverSelectionTimeoutMS: 3000,
    }),
    IdentityModule,
    AdminModule,
    ...(campaignRun ? [HealthModule] : []),
  ],
}).compile();

const app = module.createNestApplication();
const db = module.get(getConnectionToken());
try {
  configureApp(app);
  await app.listen(
    serve ? Number(new URL(defaults.campaign_base_url).port) : 0,
    '127.0.0.1',
  );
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
  if (campaignRun) {
    // The fifth folder uses the standard local customer, with its own OTP cooldown.
    execFileSync(
      process.execPath,
      ['--loader', 'ts-node/esm', 'scripts/seed-local-customer.ts'],
      {
        cwd: fileURLToPath(new URL('../../', import.meta.url)),
        env: {
          ...process.env,
          NODE_ENV: 'test',
          MONGODB_URI: uri,
          LOCAL_CUSTOMER_PHONE: defaults.campaign_phase5_phone,
          LOCAL_CUSTOMER_MAYA_ID: 'MAYA-LOCAL-CUSTOMER',
        },
        stdio: 'inherit',
      },
    );
    // Apply the enabled, migrated policy only to this randomly named fixture database.
    await db.collection('points_policy').insertOne({
      _id: 'maya-points-mvp-v2',
      enabled: true,
      migratedAt: new Date(),
      revision: 1,
      clinicalApprovals: [],
    });
    await db
      .collection('members')
      .updateMany(
        { fixture: 'organization-demo' },
        { $set: { pointsControlGroup: false, phoneVerified: true } },
      );
    await db
      .collection('members')
      .updateOne(
        { fixture: 'organization-demo', mayaId: 'MAYA-LOCAL-OUTSIDER' },
        { $set: { pointsControlGroup: true } },
      );
  }
  if (serve) {
    console.log('Midas local campaign fixtures are ready at ' + baseUrl);
    await new Promise((resolve) => {
      process.once('SIGINT', resolve);
      process.once('SIGTERM', resolve);
    });
  } else {
    for (const folder of folders) {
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
                ...Object.entries({
                  ...defaults,
                  campaign_base_url: baseUrl,
                  campaign_staff_password: password,
                  campaign_test_otp: otp,
                }).map(([key, value]) => ({ key, value })),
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
        throw new Error('Postman requests failed in ' + folder.name);
      }
    }
  }
} finally {
  try {
    if (db.name === dbName) await db.dropDatabase();
  } finally {
    await app.close();
  }
}
