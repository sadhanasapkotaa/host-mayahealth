import {
  beforeAll,
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose, { Types } from 'mongoose';
import { MemberSchema } from '../identity/member.schema.js';
import { RewardSchema } from './reward.schema.js';
import { RewardsService } from './rewards.service.js';
import {
  DAY,
  isControlMember,
  POLICY_ID,
  type PointsPolicy,
} from './points-policy.js';

const integration = process.env.POINTS_TEST_MONGODB_URI
  ? describe
  : describe.skip;
integration('Maya Points transactional earning', () => {
  const connection = mongoose.createConnection();
  const rewards = connection.model('Reward', RewardSchema);
  const members = connection.model('Member', MemberSchema);
  const service = new RewardsService(rewards);
  const actor = { pharmacyId: 'test-store', staffId: 'test-pharmacist' };
  const policies = () =>
    connection.db!.collection<PointsPolicy>('points_policy');
  let memberId: string;
  beforeAll(async () => {
    await connection.openUri(process.env.POINTS_TEST_MONGODB_URI!, {
      dbName: `points_verification_${Date.now()}`,
      serverSelectionTimeoutMS: 5000,
    });
    await rewards.init();
    await members.init();
    await connection.db!.createCollection('points_decisions');
    await connection.db!.createCollection('medical_records');
    await connection.db!.createCollection('purchases');
  }, 20000);
  afterAll(async () => {
    if (connection.readyState === 1) await connection.dropDatabase();
    await connection.close();
  });
  beforeEach(async () => {
    await Promise.all(
      [
        'rewards',
        'members',
        'points_decisions',
        'medical_records',
        'purchases',
        'points_policy',
      ].map((name) => connection.db!.collection(name).deleteMany({})),
    );
    await policies().insertOne({
      _id: POLICY_ID,
      revision: 0,
      migratedAt: new Date(),
      enabled: true,
      clinicalApprovals: [
        {
          pharmacyId: actor.pharmacyId,
          staffIds: [actor.staffId],
          signedOffAt: new Date(),
          protocolVersion: 'approved-v1',
          signedOffBy: 'head-pharmacist',
        },
      ],
    });
    let mayaId = 'MAYA-TEST';
    while (isControlMember(mayaId)) mayaId += 'X';
    const member = await members.create({
      mayaId,
      fullName: 'Test member',
      phone_number: '9812345678',
      phoneVerified: true,
    });
    memberId = String(member._id);
    await revenue(10000);
  });
  async function revenue(amount: number) {
    await connection.db!.collection('purchases').insertOne({
      memberId,
      customerPaidAmount: amount,
      purchasedAt: new Date(),
    });
  }
  async function check(overrides: Record<string, unknown> = {}) {
    const result = await connection
      .db!.collection('medical_records')
      .insertOne({
        memberId: new Types.ObjectId(memberId),
        type: 'health-check',
        ...actor,
        clinicalEligible: true,
        systolic: 120,
        diastolic: 80,
        pulse: 70,
        randomBloodSugar: 100,
        spo2: 98,
        weight: 65,
        ...overrides,
      });
    return String(result.insertedId);
  }
  it('awards only the two scoped rules and preserves the existing purchase rule', async () => {
    for (const type of [
      'family',
      'hospital',
      'medication',
      'profile',
      'healthCheck',
    ] as const)
      await service.award(memberId, type, `${type}:unsupported`, 100);
    expect(await rewards.countDocuments()).toBe(0);
    await service.award(memberId, 'pharmacyPurchase', 'purchase:1', 4.5);
    await service.award(memberId, 'pharmacyPurchase', 'purchase:1', 4.5);
    expect(await rewards.countDocuments()).toBe(1);
    expect(await service.getTotalPoints(memberId)).toBe(4.5);
  });
  it('preserves excluded purchase amounts smaller than a hundredth without rounding the wallet', async () => {
    await service.award(
      memberId,
      'pharmacyPurchase',
      'purchase:fractional',
      4.5001,
    );
    expect(
      (await rewards.findOne({ referenceId: 'purchase:fractional' }))?.points,
    ).toBe(4.5001);
    const wallet = await service.getSummary(memberId);
    expect(wallet.available).toBe(4.5001);
    expect(wallet.activities[0].points).toBe(4.5001);
  });
  it('awards 20 only once for duplicate requests and concurrent eligible checks', async () => {
    const a = await check(),
      b = await check();
    await Promise.all([
      service.awardHealthCheck(memberId, a),
      service.awardHealthCheck(memberId, a),
      service.awardHealthCheck(memberId, b),
    ]);
    expect(await rewards.countDocuments({ type: 'healthCheck' })).toBe(1);
    expect(await service.getTotalPoints(memberId)).toBe(20);
    expect(
      await connection
        .db!.collection('points_decisions')
        .findOne({ reason: 'health-check-limit' }),
    ).not.toBeNull();
  });
  it('records another check without points inside 30 days and permits one at the boundary', async () => {
    await service.awardHealthCheck(memberId, await check());
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ awarded: false, reason: 'health-check-limit' });
    await connection
      .db!.collection('rewards')
      .updateOne(
        { memberId },
        { $set: { createdAt: new Date(Date.now() - 30 * DAY) } },
      );
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ awarded: true, points: 20 });
  });
  it('rejects customer-originated checks, missing eligibility, incomplete readings and missing sign-offs', async () => {
    expect(
      await service.awardHealthCheck(memberId, await check({ staffId: null })),
    ).toMatchObject({ reason: 'ineligible-check' });
    expect(
      await service.awardHealthCheck(
        memberId,
        await check({ clinicalEligible: false }),
      ),
    ).toMatchObject({ reason: 'ineligible-check' });
    expect(
      await service.awardHealthCheck(memberId, await check({ spo2: null })),
    ).toMatchObject({ reason: 'ineligible-check' });
    await policies().updateOne(
      { _id: POLICY_ID },
      { $set: { clinicalApprovals: [] } },
    );
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'clinical-approval-required' });
    expect(await rewards.countDocuments()).toBe(0);
  });
  it('awards 10 per section once, including explicitly confirmed no allergies', async () => {
    await members.updateOne(
      { _id: memberId },
      {
        $set: {
          dateOfBirth: new Date('2000-01-01'),
          address: 'Kathmandu',
          bloodGroup: 'Unknown',
        },
      },
    );
    await Promise.all([
      service.evaluateProfile(memberId),
      service.evaluateProfile(memberId),
    ]);
    expect(await service.getTotalPoints(memberId)).toBe(40);
    await members.updateOne(
      { _id: memberId },
      { $set: { allergies: [], allergiesConfirmedAt: new Date() } },
    );
    await service.evaluateProfile(memberId);
    expect(await service.getTotalPoints(memberId)).toBe(50);
    await members.updateOne(
      { _id: memberId },
      { $set: { address: '', allergiesConfirmedAt: null } },
    );
    await members.updateOne(
      { _id: memberId },
      { $set: { address: 'New address', allergiesConfirmedAt: new Date() } },
    );
    await service.evaluateProfile(memberId);
    expect(await service.getTotalPoints(memberId)).toBe(50);
    expect(
      (await service.getSummary(memberId)).profileSections.every(
        (section) => section.rewarded,
      ),
    ).toBe(true);
  });
  it('grandfathers the old 50-point profile reward and counts legacy checks toward the cooldown', async () => {
    await rewards.create({
      memberId,
      type: 'profile',
      title: 'Legacy profile',
      points: 50,
      referenceId: `profile:${memberId}`,
    });
    await service.evaluateProfile(memberId);
    expect(await service.getTotalPoints(memberId)).toBe(50);
    await rewards.create({
      memberId,
      type: 'healthCheck',
      title: 'Legacy check',
      points: 20,
      referenceId: 'legacy:check',
    });
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'health-check-limit' });
    expect(
      (await service.getSummary(memberId)).profileSections.every(
        (section) => section.rewarded,
      ),
    ).toBe(true);
  });
  it('suppresses control awards without exposing the cohort in the wallet and prevents cohort edits', async () => {
    let mayaId = 'MAYA-CONTROL';
    while (!isControlMember(mayaId)) mayaId += 'X';
    const member = await members.create({
      mayaId,
      fullName: 'Control member',
      phone_number: '9812345679',
      phoneVerified: true,
    });
    memberId = String(member._id);
    await service.evaluateProfile(memberId);
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'control' });
    await members.updateOne(
      { _id: memberId },
      { $set: { pointsControlGroup: false, fullName: 'Edited' } },
    );
    expect((await members.findById(memberId))?.pointsControlGroup).toBe(true);
    const wallet = await service.getSummary(memberId);
    expect(wallet.available).toBe(0);
    expect(wallet).not.toHaveProperty('pointsControlGroup');
    expect(wallet.activities).toHaveLength(0);
  });
  it('blocks issuance at zero revenue, records a reason, and does not replay a denied check', async () => {
    await connection.db!.collection('purchases').deleteMany({});
    const id = await check();
    expect(await service.awardHealthCheck(memberId, id)).toMatchObject({
      reason: 'budget-cap',
    });
    await revenue(10000);
    expect(await service.awardHealthCheck(memberId, id)).toMatchObject({
      awarded: false,
    });
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ awarded: true });
  });
  it('counts expired and purchase awards toward gross issuance, without counting old issuance', async () => {
    await connection.db!.collection('purchases').deleteMany({});
    await revenue(1000);
    await rewards.create({
      memberId,
      type: 'pharmacyPurchase',
      title: 'Purchase',
      points: 10,
      pointsUnits: 1000,
      remainingUnits: 1000,
      state: 'available',
      expiresAt: new Date(Date.now() - DAY),
      referenceId: 'purchase:expired',
    });
    expect(await service.getTotalPoints(memberId)).toBe(0);
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'budget-cap' });
    await service.evaluateProfile(memberId);
    expect(await service.getTotalPoints(memberId)).toBe(10);
    await connection
      .db!.collection('rewards')
      .updateMany({}, { $set: { createdAt: new Date(Date.now() - 91 * DAY) } });
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ awarded: true });
  });
  it('serializes different members at the exact shared budget cap', async () => {
    await connection.db!.collection('purchases').deleteMany({});
    await revenue(1000); // NPR 20 cap
    const firstId = memberId;
    let mayaId = 'MAYA-SECOND';
    while (isControlMember(mayaId)) mayaId += 'X';
    const second = await members.create({
      mayaId,
      fullName: 'Second member',
      phone_number: '9812345679',
      phoneVerified: true,
    });
    await Promise.all([
      service.evaluateProfile(firstId),
      service.evaluateProfile(String(second._id)),
      service.awardHealthCheck(firstId, await check()),
    ]);
    const rows = await rewards.find({}).lean();
    expect(rows.reduce((sum, row) => sum + row.points, 0)).toBe(20);
    expect(
      await connection
        .db!.collection('points_decisions')
        .countDocuments({ reason: 'budget-cap' }),
    ).toBeGreaterThan(0);
  });
  it('dry-runs and safely reruns the opening migration without changing legacy amounts or history', async () => {
    const oldId = new Types.ObjectId();
    await connection
      .db!.collection('members')
      .insertOne({ _id: oldId, mayaId: 'MAYA-LEGACY', fullName: 'Legacy' });
    const originalDate = new Date(Date.now() - 60 * DAY);
    await connection.db!.collection('rewards').insertMany([
      {
        memberId: String(oldId),
        type: 'profile',
        title: 'Original profile',
        points: 50,
        referenceId: 'legacy:profile',
        createdAt: originalDate,
      },
      {
        memberId: String(oldId),
        type: 'pharmacyPurchase',
        title: 'Original purchase',
        points: 4.5,
        referenceId: 'legacy:purchase',
        createdAt: originalDate,
      },
    ]);
    const migrationUri = new URL(process.env.POINTS_TEST_MONGODB_URI!);
    migrationUri.pathname = `/${connection.name}`;
    const run = async (flag: string) =>
      promisify(execFile)(
        process.execPath,
        ['--loader', 'ts-node/esm', 'scripts/migrate-points-mvp.ts', flag],
        {
          cwd: process.cwd(),
          env: { ...process.env, MONGODB_URI: migrationUri.toString() },
        },
      );
    const dry = await run('--dry-run');
    expect(dry.stdout).toContain('54.5');
    expect(
      await connection
        .db!.collection('rewards')
        .countDocuments({ pointsUnits: { $exists: true } }),
    ).toBe(0);
    expect(
      await connection.db!.collection('members').findOne({ _id: oldId }),
    ).not.toHaveProperty('pointsControlGroup');
    await policies().updateOne(
      { _id: POLICY_ID },
      { $set: { enabled: false } },
    );
    await run('--apply');
    const first = await connection
      .db!.collection('rewards')
      .find({})
      .sort({ referenceId: 1 })
      .toArray();
    await run('--apply');
    const second = await connection
      .db!.collection('rewards')
      .find({})
      .sort({ referenceId: 1 })
      .toArray();
    expect(second).toEqual(first);
    expect(second.map((row) => row.points)).toEqual([50, 4.5]);
    expect(
      second.every((row) => row.createdAt.getTime() === originalDate.getTime()),
    ).toBe(true);
    expect(await service.getTotalPoints(String(oldId))).toBe(54.5);
    expect(
      await connection.db!.collection('members').findOne({ _id: oldId }),
    ).toMatchObject({
      pointsControlGroup: isControlMember('MAYA-LEGACY'),
      pointsPreviouslyExposed: true,
    });
  }, 30000);
  it('excludes revenue outside the trailing 90 days and requires migration/enablement', async () => {
    await connection
      .db!.collection('purchases')
      .updateMany(
        {},
        { $set: { purchasedAt: new Date(Date.now() - 91 * DAY) } },
      );
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'budget-cap' });
    await policies().deleteMany({});
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'migration-required' });
    await policies().insertOne({
      _id: POLICY_ID,
      revision: 0,
      migratedAt: new Date(),
      enabled: false,
      clinicalApprovals: [],
    });
    expect(
      await service.awardHealthCheck(memberId, await check()),
    ).toMatchObject({ reason: 'programme-disabled' });
  });
});
