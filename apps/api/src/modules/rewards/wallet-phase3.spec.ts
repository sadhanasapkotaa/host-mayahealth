import { randomUUID } from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { RewardSchema } from './reward.schema.js';
import { WalletService } from './wallet.service.js';
import {
  allocate,
  initialWallet,
  payRecovery,
  replay,
  reserve,
} from './wallet-events.js';

describe('wallet allocations', () => {
  it('uses earliest expiry and cannot allocate held funds again', () => {
    const state = initialWallet();
    const now = new Date('2026-12-01');
    const expiresAt = new Date('2026-12-02');
    replay(state, {
      lots: {
        later: { available: 50, expired: 0, reversed: 0 },
        first: { available: 50, expired: 0, reversed: 0, expiresAt },
      },
    });
    const result = reserve(state, 80, new Date('2026-12-03'), now);
    expect(result.hold.allocations).toEqual([
      { creditId: 'first', units: 50 },
      { creditId: 'later', units: 30 },
    ]);
    expect(result.hold.expiresAt).toEqual(expiresAt);
    replay(state, { lots: result.lots });
    expect(allocate(state, 21, now, {}).left).toBe(1);
    expect(() => reserve(state, 21, expiresAt, now)).toThrow(
      'Insufficient available points',
    );
  });

  it('applies smaller future awards without negative available or recovery balances', () => {
    const state = initialWallet();
    replay(state, { recoveries: { returnA: 80, returnB: 5 } });
    const recoveries = {};
    expect(payRecovery(state, 25, recoveries)).toBe(0);
    replay(state, { recoveries });
    expect(state.recoveries).toEqual({ returnA: 55, returnB: 5 });
    expect(payRecovery(state, 100, {})).toBe(40);
  });
});

const replica = process.env.POINTS_TEST_MONGODB_URI ? describe : describe.skip;
replica('wallet transactional settlement', () => {
  const name = 'wallet_verification_' + randomUUID().replaceAll('-', '');
  const connection = mongoose.createConnection();
  const awards = connection.model('Reward', RewardSchema);
  const wallet = new (class extends WalletService {
    override get enabled() {
      return true;
    }
  })(awards);
  beforeAll(async () => {
    await connection.openUri(process.env.POINTS_TEST_MONGODB_URI!, {
      dbName: name,
      serverSelectionTimeoutMS: 5000,
    });
    await awards.init();
    await wallet.onModuleInit();
  }, 15000);
  afterAll(async () => {
    try {
      if (connection.db?.databaseName === name) await connection.dropDatabase();
    } finally {
      await connection.close();
    }
  });
  it('serializes captures and reverses a spent purchase through recovery exactly once', async () => {
    const memberId = String(new Types.ObjectId());
    const order = String(new Types.ObjectId());
    const first = String(new Types.ObjectId());
    const second = String(new Types.ObjectId());
    const credit = async (referenceId: string) =>
      awards.create({
        memberId,
        title: 'Demo',
        points: 100,
        referenceId,
        type: 'pharmacyPurchase',
        state: 'available',
        expiresAt: new Date(Date.now() + 86400000),
      });
    await credit('purchase:' + order);
    await wallet.summary(memberId);
    const deadline = new Date(Date.now() + 60000);
    const holds = await Promise.allSettled(
      [first, second].map((id) =>
        wallet.hold(memberId, id, 80, deadline, 'test'),
      ),
    );
    expect(
      holds.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const winner = holds[0].status === 'fulfilled' ? first : second;
    const session = await connection.startSession();
    try {
      await session.withTransaction(() =>
        wallet.captureConfirmedOrder(memberId, winner, 'test', session),
      );
      await session.withTransaction(() =>
        wallet.captureConfirmedOrder(memberId, winner, 'test', session),
      );
    } finally {
      await session.endSession();
    }
    const returnId = randomUUID();
    await wallet.recordReturn(
      memberId,
      order,
      returnId,
      'full',
      'full',
      'test',
    );
    await wallet.recordReturn(
      memberId,
      order,
      returnId,
      'full',
      'full',
      'test',
    );
    expect(await wallet.summary(memberId)).toMatchObject({
      available: 0,
      held: 0,
      outstandingRecovery: 80,
    });
    await credit('next-credit');
    expect(await wallet.summary(memberId)).toMatchObject({
      available: 20,
      outstandingRecovery: 0,
    });
    expect(await wallet.audit(returnId)).toHaveLength(1);
  }, 20000);
});
