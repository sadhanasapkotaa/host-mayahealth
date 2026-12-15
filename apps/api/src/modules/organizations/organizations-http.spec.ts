import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { configureApp } from '../../app.setup.js';
import { localOrganizationCustomers } from '../../otp.config.js';
import { AdminModule } from '../admin/admin.module.js';
import { IdentityModule } from '../identity/identity.module.js';

const suite =
  process.env.RUN_ORGANIZATION_DB_TESTS === '1' ? describe : describe.skip;

suite('staff organization directory and member-managed rosters', () => {
  const dbName = 'mayahealth_test_org_' + randomUUID().replaceAll('-', '');
  const uri = 'mongodb://127.0.0.1:27017/' + dbName;
  const password = randomUUID();
  const otp = '123456';
  let app: INestApplication;
  let db: Connection;
  function seed() {
    execFileSync(
      process.execPath,
      ['--loader', 'ts-node/esm', 'scripts/seed-local-organizations.ts'],
      {
        env: {
          ...process.env,
          NODE_ENV: 'test',
          MONGODB_URI: uri,
          LOCAL_ORG_STAFF_PASSWORD: password,
        },
        stdio: 'pipe',
      },
    );
  }
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              USE_SMS: false,
              CAMPAIGN_PUBLISHER_STAFF_IDS: 'org-admin-a',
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
    app = module.createNestApplication();
    db = module.get(getConnectionToken());
    configureApp(app);
    await app.init();
    await Promise.all(Object.values(db.models).map((model) => model.init()));
    seed();
  }, 60000);
  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase();
    } finally {
      await app?.close();
    }
  });

  it('isolates staff, managers and members across organizations and retries', async () => {
    const http = request(app.getHttpServer());
    async function staff(staffId: string) {
      const res = await http
        .post('/staff-auth/login')
        .send({ staffId, password })
        .expect(200);
      return res.body.accessToken as string;
    }
    async function customer(index: number) {
      const body = {
        purpose: 'login',
        phoneNumber: localOrganizationCustomers[index].phone,
      };
      await http.post('/auth/otp/request').send(body).expect(200);
      return (
        await http
          .post('/auth/otp/verify')
          .send({ ...body, otp })
          .expect(200)
      ).body.accessToken as string;
    }
    const [adminA, adminB, pharmacist] = await Promise.all(
      ['org-admin-a', 'org-admin-b', 'org-pharmacist'].map(staff),
    );
    const [managerA, managerB, member, outsider] = await Promise.all(
      [0, 1, 2, 3].map(customer),
    );
    const directory = '/admin/organizations';
    const auth = (token: string) => ({ Authorization: 'Bearer ' + token });
    const bodyA = {
      name: 'Organization A',
      managerMayaId: localOrganizationCustomers[0].mayaId,
    };
    const bodyB = {
      name: 'Organization B',
      managerMayaId: localOrganizationCustomers[1].mayaId,
    };
    const create = (token: string, body: typeof bodyA) =>
      http.post(directory).set(auth(token)).send(body);
    await create(pharmacist, bodyA).expect(403);
    await http.get(directory).set(auth(pharmacist)).expect(403);
    await create(outsider, bodyA).expect(401);
    const a = (await create(adminA, bodyA).expect(201)).body;
    expect((await create(adminA, bodyA).expect(201)).body).toEqual(a);
    const b = (await create(adminB, bodyB).expect(201)).body;
    expect(
      (await http.get(directory).set(auth(adminA)).expect(200)).body,
    ).toEqual([a, b]);
    expect(
      (await http.get(directory).set(auth(adminB)).expect(200)).body,
    ).toEqual([a, b]);
    expect(
      (await http.get('/organizations/managed').set(auth(managerB)).expect(200))
        .body,
    ).toEqual([b]);
    const pathA = '/organizations/' + a.id + '/members';
    const pathB = '/organizations/' + b.id + '/members';
    const target = { mayaId: localOrganizationCustomers[2].mayaId };
    await http.post(pathA).set(auth(managerB)).send(target).expect(404);
    await http.get(pathA).set(auth(outsider)).expect(404);
    await http.post(pathA).set(auth(member)).send(target).expect(404);
    await http
      .patch('/members/me')
      .set(auth(member))
      .send({ organizations: [a] })
      .expect(400);
    await Promise.all(
      [pathA, pathA, pathB].map((path) =>
        http
          .post(path)
          .set(auth(path === pathA ? managerA : managerB))
          .send(target)
          .expect(204),
      ),
    );
    seed();
    const profile = () => http.get('/members/me').set(auth(member)).expect(200);
    expect(
      (await profile()).body.organizations.map((o: { id: string }) => o.id),
    ).toEqual([a.id, b.id]);
    expect(
      (await http.get('/members/me').set(auth(outsider)).expect(200)).body
        .organizations,
    ).toEqual([]);
    const campaigns = '/admin/campaigns';
    const input = {
      title: { en: 'Member offer', ne: 'सदस्य अफर' },
      terms: { en: 'Terms', ne: 'सर्तहरू' },
      display: { from: '2020-01-01', through: '2099-12-31' },
      earning: { from: '2027-01-01', through: '2099-12-31' },
      visibility: { mayaIds: [], organizationIds: [a.id, b.id] },
      priority: 1,
      pharmacyIds: [],
      rule: { kind: 'multiplier', factor: 2 },
    };
    await http.get(campaigns).set(auth(adminB)).expect(403);
    const draft = (
      await http.post(campaigns).set(auth(adminA)).send({ input }).expect(201)
    ).body;
    const action = (name: string, body: object) =>
      http
        .post(campaigns + '/' + draft.id + '/' + name)
        .set(auth(adminA))
        .send(body);
    const offers = (token: string) =>
      http.get('/members/me/offers').set(auth(token)).expect(200);
    expect((await offers(member)).body).toEqual([]);
    expect(
      (
        await action('preview', {
          version: 1,
          eligiblePaisa: 15000,
          paidPaisa: 15000,
        }).expect(201)
      ).body,
    ).toEqual({ eligible: 1, visible: 1, samplePoints: 3 });
    await action('publish', { version: 1 }).expect(201);
    expect((await offers(member)).body).toHaveLength(1);
    expect((await offers(outsider)).body).toEqual([]);
    await action('draft', {
      version: 2,
      input: { ...input, visibility: { mayaIds: [], organizationIds: [a.id] } },
    }).expect(201);
    await action('publish', { version: 3 }).expect(201);
    const roster = (await http.get(pathA).set(auth(managerA)).expect(200)).body;
    expect(roster).toHaveLength(1);
    const removal = pathA + '/' + roster[0].id;
    await http.delete(removal).set(auth(managerB)).expect(404);
    await http.delete(removal).set(auth(managerA)).expect(204);
    expect((await offers(member)).body).toEqual([]);
    expect((await profile()).body.organizations).toEqual([
      { ...b, joinedAt: expect.any(String) },
    ]);
    await http.post(pathA).set(auth(managerA)).send(target).expect(204);
    await http.delete(removal).set(auth(managerA)).expect(204);
    expect((await profile()).body.organizations).toHaveLength(2);
    await action('pause', { version: 4 }).expect(201);
    expect((await offers(member)).body).toEqual([]);
    const voucherInput = {
      ...input,
      rule: {
        kind: 'voucher',
        earnRegularPoints: false,
        vouchers: [
          {
            id: randomUUID(),
            code: ' free50 ',
            maxUsesPerMember: 2,
            organizationScope: 'selected',
            organizationIds: [a.id],
            pharmacyIds: ['local-pharmacy-a'],
            benefit: { kind: 'percent', percent: 50 },
          },
        ],
      },
    };
    const createVoucher = async () =>
      (
        await http
          .post(campaigns)
          .set(auth(adminA))
          .send({ input: voucherInput })
          .expect(201)
      ).body;
    const voucherDraft = await createVoucher();
    const voucherAction = (id: string, name: string, body: object) =>
      http
        .post(campaigns + '/' + id + '/' + name)
        .set(auth(adminA))
        .send(body);
    const quote = {
      version: 1,
      mayaId: target.mayaId,
      pharmacyId: 'local-pharmacy-a',
      date: '2027-01-02',
      voucherCode: 'free50',
      eligiblePaisa: 10000,
      paidPaisa: 10000,
    };
    expect(
      (await voucherAction(voucherDraft.id, 'preview', quote).expect(201)).body
        .checkout,
    ).toMatchObject({
      voucherEligible: true,
      winner: 'voucher',
      discountPaisa: 5000,
      payablePaisa: 5000,
      points: 0,
    });
    expect(
      (
        await voucherAction(voucherDraft.id, 'preview', {
          ...quote,
          pharmacyId: 'local-pharmacy-b',
        }).expect(201)
      ).body.checkout,
    ).toMatchObject({ voucherEligible: false, winner: 'ordinary' });
    await voucherAction(voucherDraft.id, 'publish', { version: 1 }).expect(201);
    const visibleVoucher = (await offers(member)).body[0];
    expect(visibleVoucher).toMatchObject({
      voucherOffer: true,
      voucherRestrictions: [
        { maxUsesPerMember: 2, pharmacyIds: ['local-pharmacy-a'] },
      ],
    });
    expect(JSON.stringify(visibleVoucher)).not.toContain('FREE50');
    const duplicate = await createVoucher();
    await voucherAction(duplicate.id, 'publish', { version: 1 }).expect(409);
    await voucherAction(voucherDraft.id, 'pause', { version: 2 }).expect(201);
    await voucherAction(duplicate.id, 'publish', { version: 1 }).expect(201);
    const grant = (
      await http
        .post(campaigns)
        .set(auth(adminA))
        .send({
          input: {
            ...input,
            rule: {
              kind: 'grant',
              points: 10,
              budgetPoints: 100,
              maxAwardsPerMember: 1,
            },
          },
        })
        .expect(201)
    ).body;
    await voucherAction(grant.id, 'publish', { version: 1 }).expect(201);
    expect(
      (
        await voucherAction(grant.id, 'grant-preview', {
          revision: 1,
          mayaId: target.mayaId,
        }).expect(201)
      ).body,
    ).toEqual({ recipients: 1, totalPoints: 10 });
    await voucherAction(grant.id, 'grant-runs', {
      revision: 1,
      runId: randomUUID(),
    }).expect(503);
    await db
      .collection('staff')
      .updateOne({ staffId: 'org-admin-a' }, { $set: { role: 'pharmacist' } });
    await http.get(directory).set(auth(adminA)).expect(401);
    await db
      .collection('staff')
      .updateOne({ staffId: 'org-admin-b' }, { $set: { isActive: false } });
    await create(adminB, bodyB).expect(401);
  }, 60000);
});
