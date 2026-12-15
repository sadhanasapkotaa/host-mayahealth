import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { walletSummary } from './wallet-summary.js';
import type { RewardActivity } from '@mayahealth/types/customer';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ClientSession } from 'mongoose';
import { Reward } from './reward.schema.js';
import {
  allocate,
  availableLots,
  initialWallet,
  payRecovery,
  replay,
  reserve,
  WALLET_SCALE,
  walletUnits,
  type Hold,
  type Lot,
  type WalletChange,
  type WalletState,
} from './wallet-events.js';

export interface WalletEvent {
  _id: string;
  memberId: string;
  sequence: number;
  kind: string;
  actor: string;
  source: string;
  at: Date;
  fingerprint: string;
  units: number;
  operationKey: string;
  campaignId?: string;
  campaignRevision?: number;
  restoredUnits?: number;
  recoveryOpenedUnits: number;
  recoverySettledUnits: number;
  change: WalletChange;
}
interface Operation {
  campaignId?: string;
  campaignRevision?: number;
  restoredUnits?: number;
  key: string;
  kind: string;
  actor: string;
  source: string;
  fingerprint: string;
  units: number;
}
interface Load {
  state: WalletState;
  events: WalletEvent[];
  sequence: number;
}

@Injectable()
export class WalletService {
  constructor(
    @InjectModel(Reward.name) private readonly awards: Model<Reward>,
  ) {}
  get enabled() {
    return process.env.POINTS_WALLET_ENABLED === 'true';
  }
  private get db() {
    return this.awards.db.db!;
  }
  private get events() {
    return this.db.collection<WalletEvent>('wallet_events');
  }

  async onModuleInit() {
    await this.events.createIndex(
      { memberId: 1, sequence: 1 },
      { unique: true },
    );
    await this.events.createIndex({ source: 1, sequence: 1 });
    await this.events.createIndex({ operationKey: 1 });
    for (const name of ['wallet_locks', 'wallet_events']) {
      try {
        await this.db.createCollection(name);
      } catch (error) {
        if ((error as { code?: number }).code !== 48) throw error;
      }
    }
  }

  private async load(memberId: string, session?: ClientSession): Promise<Load> {
    const events = await this.events
      .find({ memberId }, { session })
      .sort({ sequence: 1 })
      .toArray();
    const state = initialWallet();
    for (const event of events) replay(state, event.change);
    return { state, events, sequence: events.at(-1)?.sequence ?? 0 };
  }

  private async append(
    memberId: string,
    load: Load,
    operation: Operation,
    change: WalletChange,
    session: ClientSession,
  ) {
    let recoveryOpenedUnits = 0;
    let recoverySettledUnits = 0;
    for (const [id, units] of Object.entries(change.recoveries ?? {})) {
      const delta = units - (load.state.recoveries[id] ?? 0);
      recoveryOpenedUnits += Math.max(0, delta);
      recoverySettledUnits += Math.max(0, -delta);
    }
    const event: WalletEvent = {
      _id: JSON.stringify([memberId, operation.key]),
      memberId,
      sequence: ++load.sequence,
      kind: operation.kind,
      actor: operation.actor,
      source: operation.source,
      fingerprint: operation.fingerprint,
      units: operation.units,
      operationKey: operation.key,
      campaignId: operation.campaignId,
      campaignRevision: operation.campaignRevision,
      restoredUnits: operation.restoredUnits,
      recoveryOpenedUnits,
      recoverySettledUnits,
      at: new Date(),
      change,
    };
    await this.events.insertOne(event, { session });
    replay(load.state, change);
    return event;
  }

  async lock(memberId: string, session: ClientSession) {
    await this.db
      .collection<{ _id: string }>('wallet_locks')
      .updateOne(
        { _id: memberId },
        { $inc: { version: 1 } },
        { upsert: true, session },
      );
  }

  async reconcile(memberId: string, session: ClientSession, now = new Date()) {
    const load = await this.load(memberId, session);
    const awards = await this.awards
      .find({ memberId })
      .sort({ createdAt: 1, _id: 1 })
      .session(session)
      .lean();
    for (const award of awards) {
      const creditId = String(award._id);
      if (load.state.lots[creditId]) continue;
      const original = walletUnits(award.points);
      const remaining =
        award.remainingUnits === undefined
          ? original
          : award.remainingUnits * 100;
      if (award.state === 'pending') continue;
      const lot: Lot = {
        available: remaining,
        expired: 0,
        reversed: 0,
        expiresAt: award.expiresAt,
        source: award.referenceId,
      };
      const recoveries: Record<string, number> = {};
      if (award.state === 'redeemed') lot.available = 0;
      else if (award.state === 'expired') lot.expiresAt = now;
      else if (!award.expiresAt || award.expiresAt > now)
        lot.available = payRecovery(load.state, remaining, recoveries);
      const opening =
        award.state === 'redeemed' ? original : original - remaining;
      await this.append(
        memberId,
        load,
        {
          key: 'credit:' + creditId,
          kind: 'credit',
          actor: award.staffId ?? 'wallet',
          source: award.referenceId ?? creditId,
          campaignId: award.campaignId,
          campaignRevision: award.campaignRevision,
          fingerprint: creditId,
          units: original,
        },
        { lots: { [creditId]: lot }, recoveries, spent: opening },
        session,
      );
    }
    for (const [checkout, hold] of Object.entries(load.state.holds)) {
      if (hold.status === 'held' && hold.expiresAt <= now)
        await this.finish(
          memberId,
          load,
          checkout,
          hold,
          false,
          'wallet-timeout',
          now,
          session,
        );
    }
    for (const [id, lot] of Object.entries(load.state.lots)) {
      if (!lot.available || !lot.expiresAt || lot.expiresAt > now) continue;
      await this.append(
        memberId,
        load,
        {
          key: 'expiry:' + id,
          kind: 'expiry',
          actor: 'wallet',
          source: lot.source ?? id,
          fingerprint: id,
          units: lot.available,
        },
        {
          lots: {
            [id]: {
              ...lot,
              expired: lot.expired + lot.available,
              available: 0,
            },
          },
        },
        session,
      );
    }
    return load;
  }

  private async mutate<T>(
    memberId: string,
    work: (load: Load, session: ClientSession, now: Date) => Promise<T>,
  ) {
    if (!this.enabled)
      throw new ServiceUnavailableException(
        'Points wallet writes are disabled',
      );
    const session = await this.awards.db.startSession();
    try {
      return await session.withTransaction(async () => {
        await this.lock(memberId, session);
        const now = new Date();
        return work(await this.reconcile(memberId, session, now), session, now);
      });
    } finally {
      await session.endSession();
    }
  }

  async hold(
    memberId: string,
    checkout: string,
    points: number,
    deadline: Date,
    actor: string,
    reuseDeadline = false,
  ) {
    if (
      !/^[a-f0-9]{24}$/.test(checkout) ||
      !Number.isFinite(deadline.getTime())
    )
      throw new BadRequestException(
        'A canonical checkout ID and deadline are required',
      );
    const amount = walletUnits(points);
    return this.mutate(memberId, async (load, session, now) => {
      const current = load.state.holds[checkout];
      if (current) {
        const previous = load.events.find(
          (e) => e.kind === 'hold' && e.source === checkout,
        );
        if (
          !previous || current.amount !== amount ||
          (!reuseDeadline && previous.fingerprint !== JSON.stringify([amount, deadline.toISOString()]))
        )
          throw new ConflictException('Checkout hold differs');
        return current;
      }
      const { hold, lots } = reserve(load.state, amount, deadline, now);
      await this.append(
        memberId,
        load,
        {
          key: 'hold:' + checkout,
          kind: 'hold',
          actor,
          source: checkout,
          fingerprint: JSON.stringify([amount, deadline.toISOString()]),
          units: amount,
        },
        { lots, holds: { [checkout]: hold } },
        session,
      );
      return hold;
    });
  }

  async releaseHold(memberId: string, checkout: string, actor: string) {
    const result = await this.mutate(memberId, async (load, session, now) => {
      const hold = load.state.holds[checkout];
      if (!hold) throw new NotFoundException('Points hold not found');
      if (hold.status !== 'held') return hold;
      return this.finish(
        memberId,
        load,
        checkout,
        hold,
        false,
        actor,
        now,
        session,
      );
    });
    if (result.status !== 'released')
      throw new ConflictException('Points hold already settled');
    return result;
  }

  async captureConfirmedOrder(
    memberId: string,
    checkout: string,
    actor: string,
    session: ClientSession,
  ) {
    if (!this.enabled || !session.inTransaction())
      throw new ConflictException(
        'Point capture requires an enabled, transactional order settlement',
      );
    await this.lock(memberId, session);
    const now = new Date();
    const load = await this.reconcile(memberId, session, now);
    const hold = load.state.holds[checkout];
    if (hold?.status === 'captured') return hold;
    if (!hold || hold.status !== 'held')
      throw new ConflictException('No active points hold for this order');
    return this.finish(
      memberId,
      load,
      checkout,
      hold,
      true,
      actor,
      now,
      session,
    );
  }

  private async finish(
    memberId: string,
    load: Load,
    checkout: string,
    hold: Hold,
    capture: boolean,
    actor: string,
    now: Date,
    session: ClientSession,
  ) {
    const lots: Record<string, Lot> = {};
    const recoveries: Record<string, number> = {};
    for (const allocation of hold.allocations) {
      const invalid = hold.invalidated
        .filter((a) => a.creditId === allocation.creditId)
        .reduce((sum, a) => sum + a.units, 0);
      const lot = { ...load.state.lots[allocation.creditId] };
      if (capture) {
        if (invalid) {
          const key = 'capture:' + checkout + ':' + allocation.creditId;
          recoveries[key] = allocate(load.state, invalid, now, lots).left;
        }
        continue;
      }
      const units = allocation.units - invalid;
      if (lot.expiresAt && lot.expiresAt <= now) lot.expired += units;
      else lot.available += payRecovery(load.state, units, recoveries);
      lots[allocation.creditId] = lot;
    }
    const next: Hold = { ...hold, status: capture ? 'captured' : 'released' };
    await this.append(
      memberId,
      load,
      {
        key: 'settle:' + checkout,
        kind: capture ? 'spend' : 'release',
        actor,
        source: checkout,
        fingerprint: checkout,
        units: hold.amount,
      },
      {
        lots,
        recoveries,
        holds: { [checkout]: next },
        spent: capture ? hold.amount : 0,
      },
      session,
    );
    return next;
  }

  // The return processor supplies cumulative original award loss and refundable points tender.
  async recordReturn(
    memberId: string,
    orderId: string,
    returnId: string,
    earnedLoss: number | 'full',
    tenderRefund: number | 'full',
    actor: string,
    expectedAward = 0,
  ) {
    if (!/^[a-f0-9]{24}$/.test(orderId))
      throw new BadRequestException('Invalid order ID');
    return this.mutate(memberId, async (load, session, now) => {
      const fingerprint = JSON.stringify([orderId, earnedLoss, tenderRefund]);
      const previous = load.events.find(
        (e) =>
          e.kind === 'return' &&
          e._id === JSON.stringify([memberId, 'return:' + returnId]),
      );
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new ConflictException(
            'Return already recorded with different amounts',
          );
        return previous;
      }
      const credit = load.events.find(
        (e) => e.kind === 'credit' && e.source === 'purchase:' + orderId,
      );
      if (!credit && expectedAward > 0)
        throw new ConflictException('Purchase points have not settled');
      const creditId = credit && Object.keys(credit.change.lots ?? {})[0];
      const original = creditId ? load.state.lots[creditId] : undefined;
      const earned =
        earnedLoss === 'full' ? (credit?.units ?? 0) : walletUnits(earnedLoss);
      if (earned > (credit?.units ?? 0) || earned < (original?.reversed ?? 0))
        throw new BadRequestException('Invalid cumulative award reversal');
      const hold = load.state.holds[orderId];
      const refund =
        tenderRefund === 'full'
          ? hold?.status === 'captured'
            ? hold.amount
            : 0
          : walletUnits(tenderRefund);
      if (
        refund > (hold?.status === 'captured' ? hold.amount : 0) ||
        refund < (hold?.refunded ?? 0)
      )
        throw new BadRequestException('Invalid cumulative points refund');
      const lots: Record<string, Lot> = {};
      const holds: Record<string, Hold> = {};
      const recoveries: Record<string, number> = {};
      if (original && creditId) {
        const lot = { ...original };
        let left = earned - lot.reversed;
        const unused = Math.min(lot.available, left);
        lot.available -= unused;
        left -= unused;
        const expired = Math.min(lot.expired, left);
        lot.expired -= expired;
        left -= expired;
        lot.reversed = earned;
        lots[creditId] = lot;
        for (const [id, active] of Object.entries(load.state.holds)) {
          if (!left) break;
          if (active.status !== 'held') continue;
          const allocation = active.allocations.find(
            (a) => a.creditId === creditId,
          );
          const invalid = active.invalidated
            .filter((a) => a.creditId === creditId)
            .reduce((sum, a) => sum + a.units, 0);
          const units = Math.min(left, (allocation?.units ?? 0) - invalid);
          if (!units) continue;
          holds[id] = {
            ...active,
            invalidated: [...active.invalidated, { creditId, units }],
          };
          left -= units;
        }
        recoveries['return:' + returnId] = allocate(
          load.state,
          left,
          now,
          lots,
        ).left;
      }
      if (hold && refund > hold.refunded) {
        let skip = hold.refunded;
        let left = refund - skip;
        for (const allocation of hold.allocations) {
          const offset = Math.min(skip, allocation.units);
          skip -= offset;
          const units = Math.min(left, allocation.units - offset);
          if (!units) continue;
          const lot = {
            ...(lots[allocation.creditId] ??
              load.state.lots[allocation.creditId]),
          };
          if (lot.expiresAt && lot.expiresAt <= now) lot.expired += units;
          else lot.available += payRecovery(load.state, units, recoveries);
          lots[allocation.creditId] = lot;
          left -= units;
        }
        holds[orderId] = { ...hold, refunded: refund };
      }
      return this.append(
        memberId,
        load,
        {
          key: 'return:' + returnId,
          kind: 'return',
          actor,
          source: orderId,
          fingerprint,
          units: earned - (original?.reversed ?? 0),
          restoredUnits: refund - (hold?.refunded ?? 0),
        },
        { lots, holds, recoveries, spent: -(refund - (hold?.refunded ?? 0)) },
        session,
      );
    });
  }

  async postCredit(
    memberId: string,
    write: (session: ClientSession) => Promise<void>,
  ) {
    return this.mutate(memberId, async (_load, session) => {
      await write(session);
      await this.reconcile(memberId, session);
    });
  }

  async summary(memberId: string) {
    return this.mutate(memberId, async ({ state, events }, session, now) => {
      const rows = await this.awards.find({ memberId }).session(session).lean();
      const summary = walletSummary(rows, now);
      const lots = availableLots(state, now);
      const firstExpiry = lots.find(([, lot]) => lot.expiresAt)?.[1].expiresAt;
      const available =
        lots.reduce((sum, [, lot]) => sum + lot.available, 0) / WALLET_SCALE;
      const titles: Record<string, string> = {
        hold: 'common:wallet_hold',
        release: 'common:wallet_release',
        spend: 'common:wallet_spend',
        expiry: 'common:points_expired_activity',
        return: 'common:wallet_return',
      };
      const activities: RewardActivity[] = events
        .filter((e) => e.kind !== 'credit')
        .map((e) => ({
          _id: e._id,
          type: 'walletEvent',
          title: titles[e.kind],
          createdAt: e.at.toISOString(),
          state:
            e.kind === 'expiry'
              ? 'expired'
              : e.kind === 'spend'
                ? 'redeemed'
                : 'available',
          points: (e.kind === 'release' ? e.units : -e.units) / WALLET_SCALE,
          referenceId: e.source,
        }));
      for (const event of events) {
        const entries = [
          ['restored','common:wallet_restored',event.restoredUnits ?? 0],
          ['recovery','common:wallet_recovered',-(event.recoverySettledUnits ?? 0)],
        ] as const;
        for (const [suffix,title,units] of entries) {
          if (!units) continue;
          activities.push({_id:event._id+':'+suffix,type:'walletEvent',title,points:units/WALLET_SCALE,
            createdAt:event.at.toISOString(),state:'available',referenceId:event.source});
        }
      }
      return {
        ...summary,
        points: available,
        available,
        redeemed: state.spent / WALLET_SCALE,
        expired:
          Object.values(state.lots).reduce((sum, lot) => sum + lot.expired, 0) /
          WALLET_SCALE,
        held:
          Object.values(state.holds)
            .filter((h) => h.status === 'held')
            .reduce((sum, hold) => sum + hold.amount, 0) / WALLET_SCALE,
        outstandingRecovery:
          Object.values(state.recoveries).reduce(
            (sum, units) => sum + units,
            0,
          ) / WALLET_SCALE,
        nextExpiry: firstExpiry
          ? {
              expiresAt: firstExpiry.toISOString(),
              points:
                lots
                  .filter(
                    ([, lot]) =>
                      lot.expiresAt?.getTime() === firstExpiry.getTime(),
                  )
                  .reduce((sum, [, lot]) => sum + lot.available, 0) /
                WALLET_SCALE,
            }
          : null,
        activities: [
          ...summary.activities.filter((a) => a.type !== 'expiry'),
          ...activities,
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      };
    });
  }
  async audit(source: string) {
    return this.events
      .find({
        $or: [
          { source: { $in: [source, 'purchase:' + source] } },
          { operationKey: 'return:' + source },
        ],
      })
      .sort({ at: 1 })
      .toArray();
  }
}
 
