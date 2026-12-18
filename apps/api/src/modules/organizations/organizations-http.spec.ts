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
              LOCAL_CUSTOMER_PHONE: ['9800000001'],
              LOCAL_ENROLLMENT_PHONE: ['9800000002'],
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
    const staffCollection = db.collection('staff');
    const seedAdmin = await staffCollection.findOne({ staffId: 'org-admin-a' });
    await staffCollection.insertOne({
      staffId: 'test-superadmin',
      fullName: 'Test superadmin',
      email: 'superadmin@local.test',
      passwordHash: seedAdmin!.passwordHash,
      pharmacyId: 'local-pharmacy-a',
      pharmacyName: 'Local pharmacy A',
      role: 'superadmin',
      isActive: true,
    });
    const superadmin = await staff('test-superadmin');
    const enrollment = {
      phone: '9800000002',
      requestId: randomUUID(),
      consentAccepted: true,
    };
    const enrollmentOtpPath = '/members/enrollment/otp';
    await http.post(enrollmentOtpPath + '/request')
      .set(auth(pharmacist)).send(enrollment).expect(401);
    await http.post(enrollmentOtpPath + '/request')
      .set(auth(superadmin)).send(enrollment).expect(200);
    const verifiedEnrollment = await http.post(enrollmentOtpPath + '/verify')
      .set(auth(superadmin)).send({ ...enrollment, otp }).expect(200);
    const { verificationProof } = verifiedEnrollment.body;
    await http.post('/members/enroll')
      .set(auth(superadmin))
      .send({ ...enrollment, verificationProof, fullName: 'Local Enrollment', vitals: {} })
      .expect(201);
    const staffPath = '/staff-auth/managed-staff';
    await http.get(staffPath).set(auth(adminA)).expect(403);
    const staffDirectory = await http.get(staffPath).set(auth(superadmin)).expect(200);
    expect(staffDirectory.body.map((account: { staffId: string }) => account.staffId))
      .toEqual(expect.arrayContaining(['org-admin-a', 'org-admin-b', 'org-pharmacist']));
    const assignment = {
      pharmacyId: 'new-pharmacy',
      pharmacyName: 'New pharmacy',
      role: 'admin',
    };
    const newStaff = {
      ...assignment,
      staffId: 'new-branch-admin',
      fullName: 'Branch admin',
      email: 'branch-admin@local.test',
      password,
    };
    await http.post(staffPath).set(auth(adminA)).send(newStaff).expect(403);
    await http.post(staffPath).set(auth(superadmin))
      .send({ ...newStaff, role: 'superadmin' }).expect(400);
    const createdStaff = await http.post(staffPath).set(auth(superadmin)).send(newStaff).expect(201);
    expect(createdStaff.body).toMatchObject(assignment);
    expect(createdStaff.body).not.toHaveProperty('passwordHash');
    const branchSession = (await http.post('/staff-auth/login')
      .send({ staffId: newStaff.staffId, password }).expect(200)).body;
    const branchPath = staffPath + '/' + newStaff.staffId;
    await http.patch(branchPath).set(auth(adminA)).send({ ...assignment, isActive: false }).expect(403);
    await http.patch(staffPath + '/test-superadmin').set(auth(superadmin))
      .send({ ...assignment, isActive: false }).expect(404);
    await http.patch(branchPath).set(auth(superadmin))
      .send({ ...assignment, isActive: false }).expect(200);
    await http.get(directory).set(auth(branchSession.accessToken)).expect(401);
    await http.patch(branchPath).set(auth(superadmin))
      .send({ ...assignment, role: 'pharmacist', pharmacyId: 'new-pharmacy-b', isActive: true }).expect(200);
    await http.get(directory).set(auth(branchSession.accessToken)).expect(401);
    await http.post('/staff-auth/refresh').send({ refreshToken: branchSession.refreshToken }).expect(401);
    const a = (await create(superadmin, bodyA).expect(201)).body;
    expect((await create(superadmin, bodyA).expect(201)).body).toEqual(a);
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
    const importPath = '/organizations/' + b.id + '/member-import';
    const myInvites = '/organizations/invitations/mine';
    const phone = localOrganizationCustomers[3].phone;
    const rows = { rows: [{ phone }, { phone }, { phone: 'bad' }] };
    await http.post(importPath).set(auth(managerA)).send(rows).expect(404);
    const preview = await http.post(importPath + '/preview').set(auth(managerB)).send(rows).expect(200);
    expect(preview.body.map(({ status }: { status: string }) => status)).toEqual(['ready_invite', 'duplicate', 'invalid']);
    expect((await http.get(pathB).set(auth(managerB)).expect(200)).body).toEqual([]);
    const imported = await http.post(importPath).set(auth(managerB)).send(rows).expect(200);
    expect(imported.body[0].status).toBe('invited');
    expect((await http.post(importPath).set(auth(managerB)).send(rows).expect(200)).body[0].status).toBe('already_invited');
    const pending = (await http.get('/organizations/' + b.id + '/invitations').set(auth(managerB)).expect(200)).body;
    expect(pending).toHaveLength(1);
    const accept = `/organizations/invitations/${pending[0].id}/accept`;
    expect((await http.get(myInvites).set(auth(outsider)).expect(200)).body).toEqual([]);
    await http.post(accept).set(auth(outsider)).expect(409);
    await db.collection('members').updateOne({ phone_number: localOrganizationCustomers[1].phone }, { $set: { phoneVerified: true } });
    await http.post(accept).set(auth(managerB)).expect(404);
    await db.collection('members').updateOne({ phone_number: phone }, { $set: { phoneVerified: true } });
    expect((await http.get(myInvites).set(auth(outsider)).expect(200)).body[0].organization).toEqual(b);
    await http.post(accept).set(auth(outsider)).expect(204);
    await http.post(accept).set(auth(outsider)).expect(204);
    const accepted = (await http.get(pathB).set(auth(managerB)).expect(200)).body;
    expect(accepted).toHaveLength(1);
    await http.delete(pathB + '/' + accepted[0].id).set(auth(managerB)).expect(204);
    await http.post(accept).set(auth(outsider)).expect(204);
    expect((await http.get(pathB).set(auth(managerB)).expect(200)).body).toEqual([]);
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
    const publisherPath = (staffId: string) => staffPath + '/' + staffId + '/campaign-publisher';
    const setPublisher = (token: string, staffId: string, enabled: boolean) =>
      http.patch(publisherPath(staffId)).set(auth(token)).send({ enabled });
    await setPublisher(adminB, 'org-admin-b', true).expect(403);
    await setPublisher(superadmin, 'org-pharmacist', true).expect(404);
    await http.get(campaigns).set(auth(adminA)).expect(200);
    await setPublisher(superadmin, 'org-admin-a', false).expect(200);
    await http.get(campaigns).set(auth(adminA)).expect(403);
    await setPublisher(superadmin, 'org-admin-a', true).expect(200);
    const granted = await setPublisher(superadmin, 'org-admin-b', true).expect(200);
    expect(granted.body.campaignPublisher).toBe(true);
    await http.get(campaigns).set(auth(adminB)).expect(200);
    const draft = (
      await http.post(campaigns).set(auth(superadmin)).send({ input }).expect(201)
    ).body;
    const action = (name: string, body: object, token = adminA) =>
      http
        .post(campaigns + '/' + draft.id + '/' + name)
        .set(auth(token))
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
    await action('publish', { version: 1 }, superadmin).expect(201);
    expect((await offers(member)).body).toHaveLength(1);
    expect((await offers(member)).body).toHaveLength(1);
    expect((await offers(outsider)).body).toEqual([]);
    const reach = await http.get(campaigns + '/' + draft.id + '/analysis').set(auth(superadmin)).expect(200);
    expect(reach.body).toMatchObject({ membersReached: 1, offerDeliveries: 2, voucherRedemptions: 0, linkClaims: 0 });
    await action('draft', {
      version: 2,
      input: { ...input, visibility: { mayaIds: [], organizationIds: [a.id] } },
    }).expect(201);
    await action('publish', { version: 3 }, adminB).expect(201);
    await setPublisher(superadmin, 'org-admin-b', false).expect(200);
    await http.get(campaigns).set(auth(adminB)).expect(403);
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
            visibility: { mayaIds: [], organizationIds: [a.id] },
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
    const grantPreview = () => voucherAction(grant.id, 'grant-preview', {
      revision: 1, mayaId: target.mayaId,
    }).expect(201);
    expect((await grantPreview()).body).toEqual({ recipients: 0, totalPoints: 0 });
    await db.collection('members').updateOne(target, { $set: { phoneVerified: true } });
    expect(
      (await grantPreview()).body,
    ).toEqual({ recipients: 1, totalPoints: 10 });
    await voucherAction(grant.id, 'grant-runs', {
      revision: 1,
      runId: randomUUID(),
    }).expect(503);
    await http.post(pathA).set(auth(managerA)).send(target).expect(204);
    expect((await offers(member)).body).toContainEqual(expect.objectContaining({ id: grant.id }));
    const organizationStatus = directory + '/' + a.id + '/status';
    await http.patch(organizationStatus).set(auth(adminA)).send({ isActive: false }).expect(403);
    await http.patch(organizationStatus).set(auth(superadmin)).send({ isActive: false }).expect(200);
    const adminDirectory = await http.get(directory + '?includeInactive=true').set(auth(superadmin)).expect(200);
    expect(adminDirectory.body).toContainEqual({ ...a, isActive: false });
    await http.get(pathA).set(auth(managerA)).expect(404);
    expect((await offers(member)).body).not.toContainEqual(expect.objectContaining({ id: grant.id }));
    expect((await grantPreview()).body).toEqual({ recipients: 0, totalPoints: 0 });
    await http.patch(organizationStatus).set(auth(superadmin)).send({ isActive: true }).expect(200);
    await http.get(pathA).set(auth(managerA)).expect(200);
    expect((await offers(member)).body).toContainEqual(expect.objectContaining({ id: grant.id }));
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
