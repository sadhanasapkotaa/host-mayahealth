import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { ProfileSection, Rewards } from '@mayahealth/types/customer';
import type { Member } from '../identity/member.schema.js';
import { Reward, RewardType } from './reward.schema.js';
import {
  budgetAllows,
  completedSections,
  DAY,
  expiresAfterYear,
  POLICY_ID,
  PROFILE_SECTIONS,
  type PointsPolicy,
  type SuppressionReason,
} from './points-policy.js';
import { walletSummary } from './wallet-summary.js';
import type { ClientSession } from 'mongoose';
import { WalletService } from './wallet.service.js';

@Injectable()
export class RewardsService {
  constructor(
    @InjectModel(Reward.name)
    private readonly rewardModel: Model<Reward>,
    private readonly wallet?: WalletService,
  ) {}

  private get db() {
    return this.rewardModel.db.db!;
  }

  // Purchase earning is deliberately outside the MVP changes. Preserve its current rule.
  async award(
    memberId: string,
    type: RewardType,
    referenceId: string,
    pointsOverride?: number,
  ) {
    if (type !== 'pharmacyPurchase') return;
    const points = pointsOverride ?? 0;
    if (points <= 0) return;
    const now = new Date();
    const credit = async (session?: ClientSession) => {
      await this.rewardModel.updateOne(
        { referenceId },
        {
          $setOnInsert: {
            memberId,
            referenceId,
            type,
            title: 'Pharmacy purchase',
            description:
              'You earned points from an eligible pharmacy purchase.',
            // Preserve the excluded purchase rule, including its existing fractional precision.
            points,
            state: 'available',
            expiresAt: expiresAfterYear(now),
          },
        },
        { upsert: true, session },
      );
    };
    try {
      if (this.wallet?.enabled) await this.wallet.postCredit(memberId, credit);
      else await credit();
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }

  async awardPurchaseInSession(
    memberId: string,
    referenceId: string,
    points: number,
    session: ClientSession,
    campaign?: { campaignId?: string; campaignRevision?: number },
  ) {
    if (points <= 0) return;
    if (this.wallet?.enabled) {
      await this.wallet.lock(memberId, session);
      await this.wallet.reconcile(memberId, session);
    }
    await this.rewardModel.updateOne(
      { referenceId },
      {
        $setOnInsert: {
          memberId,
          referenceId,
          type: 'pharmacyPurchase',
          title: 'Pharmacy purchase',
          description: 'You earned points from an eligible pharmacy purchase.',
          points,
          state: 'available',
          expiresAt: expiresAfterYear(new Date()),
          campaignId: campaign?.campaignId,
          campaignRevision: campaign?.campaignRevision,
        },
      },
      { upsert: true, session },
    );
    if (this.wallet?.enabled) await this.wallet.reconcile(memberId, session);
  }

  async evaluateProfile(memberId: string) {
    const member = await this.db
      .collection<Member & { updatedAt?: Date }>('members')
      .findOne({ _id: new Types.ObjectId(memberId) });
    if (!member) return;
    for (const section of completedSections(member)) {
      await this.awardScoped(
        memberId,
        'profile',
        `profile:${memberId}:${section}`,
        {
          section,
          attemptId: member.updatedAt?.toISOString() ?? 'enrolment',
        },
      );
    }
  }

  async awardHealthCheck(memberId: string, recordId: string) {
    return this.awardScoped(
      memberId,
      'healthCheck',
      `health-check:${recordId}`,
      { recordId },
    );
  }

  private async suppress(
    memberId: string,
    type: string,
    referenceId: string,
    attemptId: string,
    reason: SuppressionReason,
  ) {
    // Decisions are operational audit records, never customer-facing cohort disclosure.
    await this.db.collection<{ _id: string }>('points_decisions').updateOne(
      { _id: `${referenceId}:${attemptId}` },
      {
        $setOnInsert: {
          memberId,
          type,
          referenceId,
          reason,
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    return { awarded: false, points: 0, reason };
  }

  private async awardScoped(
    memberId: string,
    type: 'profile' | 'healthCheck',
    referenceId: string,
    input: { section?: ProfileSection; recordId?: string; attemptId?: string },
  ) {
    const attemptId = input.attemptId ?? 'check';
    const policies = this.db.collection<PointsPolicy>('points_policy');
    const policy = await policies.findOne({ _id: POLICY_ID });
    if (!policy?.migratedAt)
      return this.suppress(
        memberId,
        type,
        referenceId,
        attemptId,
        'migration-required',
      );
    if (policy.enabled !== true)
      return this.suppress(
        memberId,
        type,
        referenceId,
        attemptId,
        'programme-disabled',
      );
    const prior = await this.db
      .collection<{ _id: string; reason: SuppressionReason }>(
        'points_decisions',
      )
      .findOne({ _id: `${referenceId}:${attemptId}` });
    if (prior) return { awarded: false, points: 0, reason: prior.reason };

    const session = await this.rewardModel.db.startSession();
    let reason: SuppressionReason | undefined;
    let awarded = false;
    const units = type === 'profile' ? 1000 : 2000;
    try {
      await session.withTransaction(async () => {
        reason = undefined;
        awarded = false;
        // All scoped awards write this document first. Concurrent transactions retry
        // with a fresh snapshot before reading the rolling cap or member cooldown.
        const locked = await policies.findOneAndUpdate(
          { _id: POLICY_ID },
          { $inc: { revision: 1 } },
          { session, returnDocument: 'after' },
        );
        if (!locked?.migratedAt) {
          reason = 'migration-required';
          return;
        }
        if (locked.enabled !== true) {
          reason = 'programme-disabled';
          return;
        }
        if (await this.rewardModel.findOne({ referenceId }).session(session))
          return;
        const member = await this.db
          .collection<Member & { updatedAt?: Date }>('members')
          .findOne({ _id: new Types.ObjectId(memberId) }, { session });
        if (!member || member.pointsControlGroup === undefined) {
          reason = 'migration-required';
          return;
        }
        if (member.pointsControlGroup) {
          reason = 'control';
          return;
        }
        const now = new Date();
        let source: {
          pharmacyId?: string;
          staffId?: string;
          clinicalApproval?: object;
        } = {};
        if (type === 'profile') {
          if (
            !input.section ||
            !completedSections(member).includes(input.section)
          ) {
            reason = 'profile-incomplete';
            return;
          }
          // A legacy 50-point reward exhausts the member's lifetime profile entitlement.
          if (
            await this.rewardModel
              .findOne({
                memberId,
                type: 'profile',
                profileSection: { $exists: false },
                points: { $gte: 50 },
              })
              .session(session)
          ) {
            reason = 'profile-already-rewarded';
            return;
          }
        } else {
          const record = await this.db.collection('medical_records').findOne(
            {
              _id: new Types.ObjectId(input.recordId),
              memberId: new Types.ObjectId(memberId),
              type: 'health-check',
            },
            { session },
          );
          if (
            !record?.clinicalEligible ||
            !record.staffId ||
            !record.pharmacyId ||
            ![
              'systolic',
              'diastolic',
              'pulse',
              'randomBloodSugar',
              'spo2',
              'weight',
            ].every((key) => Number.isFinite(record[key]))
          ) {
            reason = 'ineligible-check';
            return;
          }
          const approval = locked.clinicalApprovals?.find(
            (item) =>
              item.pharmacyId === record.pharmacyId &&
              item.staffIds.includes(record.staffId) &&
              item.protocolVersion &&
              item.signedOffBy &&
              item.signedOffAt instanceof Date &&
              item.signedOffAt <= now,
          );
          if (!approval) {
            reason = 'clinical-approval-required';
            return;
          }
          if (
            await this.rewardModel
              .findOne({
                memberId,
                type: 'healthCheck',
                points: { $gt: 0 },
                createdAt: { $gt: new Date(now.getTime() - 30 * DAY) },
              })
              .session(session)
          ) {
            reason = 'health-check-limit';
            return;
          }
          source = {
            pharmacyId: record.pharmacyId,
            staffId: record.staffId,
            clinicalApproval: approval,
          };
        }
        if (!(await this.withinBudget(now, units, session))) {
          reason = 'budget-cap';
          return;
        }
        if (this.wallet?.enabled) await this.wallet.lock(memberId, session);
        await this.rewardModel.create(
          [
            {
              memberId,
              referenceId,
              type,
              points: units / 100,
              pointsUnits: units,
              remainingUnits: units,
              state: 'available',
              expiresAt: expiresAfterYear(now),
              profileSection: input.section,
              title:
                type === 'profile'
                  ? 'common:points_profile_earned'
                  : 'common:points_health_check_earned',
              description:
                type === 'profile'
                  ? 'common:points_profile_description'
                  : 'common:points_health_check_description',
              ...source,
            },
          ],
          { session },
        );
        if (this.wallet?.enabled)
          await this.wallet.reconcile(memberId, session);
        awarded = true;
      });
    } finally {
      await session.endSession();
    }
    if (reason)
      return this.suppress(memberId, type, referenceId, attemptId, reason);
    return { awarded, points: awarded ? units / 100 : 0 };
  }

  async withinBudget(now: Date, units: number, session: ClientSession) {
    const start = new Date(now.getTime() - 90 * DAY);
    const revenue = await this.db
      .collection('purchases')
      .aggregate(
        [
          {
            $match: {
              memberId: { $exists: true, $nin: [null, ''] },
              purchasedAt: { $gte: start, $lte: now },
            },
          },
          {
            $group: {
              _id: null,
              units: {
                $sum: {
                  $round: [
                    {
                      $multiply: [{ $ifNull: ['$customerPaidAmount', 0] }, 100],
                    },
                    0,
                  ],
                },
              },
            },
          },
        ],
        { session },
      )
      .toArray();
    const issued = await this.rewardModel
      .aggregate([
        {
          $match: {
            createdAt: { $gte: start, $lte: now },
            points: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            units: {
              $sum: {
                $ifNull: [
                  '$pointsUnits',
                  { $ceil: { $multiply: ['$points', 100] } },
                ],
              },
            },
          },
        },
      ])
      .session(session);
    return budgetAllows(revenue[0]?.units ?? 0, issued[0]?.units ?? 0, units);
  }

  async getTotalPoints(memberId: string) {
    const rows = await this.rewardModel.find({ memberId }).lean();
    return (await this.summarize(memberId, rows)).available;
  }

  private async summarize(
    memberId: string,
    rows: Parameters<typeof walletSummary>[0],
  ) {
    return this.wallet?.enabled
      ? this.wallet.summary(memberId)
      : walletSummary(rows);
  }

  async getSummary(memberId: string): Promise<Rewards> {
    const [rows, member] = await Promise.all([
      this.rewardModel.find({ memberId }).sort({ createdAt: -1 }).lean(),
      this.db
        .collection<Member & { updatedAt?: Date }>('members')
        .findOne({ _id: new Types.ObjectId(memberId) }),
    ]);
    const completed = completedSections(member ?? {});
    const legacyProfile = rows.some(
      (row) =>
        row.type === 'profile' && !row.profileSection && row.points >= 50,
    );
    return {
      ...(await this.summarize(memberId, rows)),
      profileSections: PROFILE_SECTIONS.map((section) => ({
        section,
        completed: completed.includes(section),
        rewarded:
          legacyProfile || rows.some((row) => row.profileSection === section),
      })),
    };
  }
}
