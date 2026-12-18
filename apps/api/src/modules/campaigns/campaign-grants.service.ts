import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { ClientSession } from 'mongoose';
import { Member } from '../identity/member.schema.js';
import type { Membership, Organization } from '../organizations/organization.schema.js';
import { Reward } from '../rewards/reward.schema.js';
import { RewardsService } from '../rewards/rewards.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import {
  expiresAfterYear,
  POLICY_ID,
  type PointsPolicy,
} from '../rewards/points-policy.js';
import { matches, within, type Audience } from './campaign-policy.js';
import { actionMembers } from './campaign-actions.js';
import type { Campaign } from './campaign.schema.js';

interface Run {
  _id: string;
  campaignId: string;
  revision: number;
  audience: Audience;
  actor: string;
  mayaId?: string;
  points: number;
  budgetPoints: number;
  maxAwardsPerMember: number;
  recipients: number;
  createdAt: Date;
}
interface Recipient {
  runId: string;
  memberId: string;
  status: 'pending' | 'awarded' | 'skipped';
  reason?: string;
}

@Injectable()
export class CampaignGrantsService {
  constructor(
    @InjectModel('Campaign') private readonly campaigns: Model<Campaign>,
    @InjectModel(Member.name)
    private readonly members: Model<Member & { createdAt?: Date }>,
    @InjectModel('OrganizationMembership')
    private readonly memberships: Model<Membership>,
    @InjectModel('Organization') private readonly organizations: Model<Organization>,
    @InjectModel(Reward.name) private readonly awards: Model<Reward>,
    private readonly rewards: RewardsService,
    private readonly wallet: WalletService,
  ) {}
  private get db() {
    return this.campaigns.db.db!;
  }
  private get runs() {
    return this.db.collection<Run>('campaign_grant_runs');
  }
  private get recipients() {
    return this.db.collection<Recipient>('campaign_grant_recipients');
  }
  async onModuleInit() {
    await this.runs.createIndex({ campaignId: 1, createdAt: -1 });
    await this.recipients.createIndex(
      { runId: 1, memberId: 1 },
      { unique: true },
    );
    await this.recipients.createIndex({ runId: 1, status: 1 });
  }
  private async transaction<T>(work: (session: ClientSession) => Promise<T>) {
    if (!this.wallet.enabled)
      throw new ServiceUnavailableException(
        'Enable the transactional points wallet before issuing grants',
      );
    const session = await this.campaigns.db.startSession();
    try {
      return await session.withTransaction(() => work(session));
    } finally {
      await session.endSession();
    }
  }
  private async definition(
    id: string,
    revision: number,
    session?: ClientSession,
  ) {
    if (!/^[a-f0-9]{24}$/.test(id)) throw new NotFoundException();
    const campaign = await this.campaigns
      .findById(id)
      .select('status live')
      .session(session ?? null)
      .lean();
    if (
      !campaign?.live ||
      campaign.status !== 'published' ||
      campaign.live.revision !== revision
    )
      throw new ConflictException(
        'Publish this campaign revision before running grants',
      );
    const rule = campaign.live.input.rule;
    if (rule.kind !== 'grant' || !rule.budgetPoints)
      throw new BadRequestException(
        'Publish a fixed grant with a campaign budget',
      );
    return { live: campaign.live, rule };
  }
  private async select(
    audience: Audience,
    now: Date,
    mayaId: string | undefined,
    session: ClientSession | undefined,
    consume: (ids: string[]) => Promise<void>,
  ) {
    const activeOrganizations = await this.activeOrganizations(audience, session);
    const cursor = this.members
      .find({
        isActive: true,
        phoneVerified: true,
        primaryMemberId: { $exists: false },
        ...(mayaId ? { mayaId } : {}),
      })
      .select('createdAt')
      .session(session ?? null)
      .lean()
      .cursor();
    await cursor.eachAsync(
      async (members) => {
        const ids = members.map((member) => String(member._id));
        const links = audience.organizations.length
          ? await this.memberships
              .find({
                memberId: { $in: ids },
                organizationId: { $in: activeOrganizations },
              })
              .session(session ?? null)
              .lean()
          : [];
        const groups = new Map<string, Membership[]>();
        for (const link of links) {
          const group = groups.get(link.memberId) ?? [];
          group.push(link);
          groups.set(link.memberId, group);
        }
        const acted = await actionMembers(this.campaigns.db, audience.action, ids, session);
        const eligible = members.flatMap((member, index) =>
          acted.has(ids[index]) && matches(
            audience,
            {
              id: ids[index],
              createdAt: member.createdAt,
              memberships: groups.get(ids[index]) ?? [],
            },
            now,
          )
            ? [ids[index]]
            : [],
        );
        if (eligible.length) await consume(eligible);
      },
      { batchSize: 250 },
    );
  }
  private async activeOrganizations(audience: Audience, session?: ClientSession) {
    if (!audience.organizations.length) return [];
    const rows = await this.organizations.find({
      _id: { $in: audience.organizations }, isActive: { $ne: false },
    }).select('_id').session(session ?? null).lean();
    return rows.map((row) => String(row._id));
  }
  async preview(id: string, revision: number, mayaId?: string) {
    const { live, rule } = await this.definition(id, revision);
    let recipients = 0;
    await this.select(
      live.eligibility,
      new Date(),
      mayaId,
      undefined,
      async (ids) => {
        recipients += ids.length;
      },
    );
    return { recipients, totalPoints: recipients * rule.points };
  }
  async start(
    id: string,
    revision: number,
    runId: string,
    actor: string,
    mayaId?: string,
  ) {
    const verify = (run: Run) => {
      if (
        run.campaignId !== id ||
        run.revision !== revision ||
        run.mayaId !== mayaId
      )
        throw new ConflictException(
          'Grant run key already used for a different selection',
        );
    };
    try {
      await this.transaction(async (session) => {
        const existing = await this.runs.findOne({ _id: runId }, { session });
        if (existing) {
          verify(existing);
          return;
        }
        const { live, rule } = await this.definition(id, revision, session);
        const now = new Date();
        if (!within(now, live.earning))
          throw new ConflictException('Campaign earning window is closed');
        let recipients = 0;
        await this.select(
          live.eligibility,
          now,
          mayaId,
          session,
          async (ids) => {
            await this.recipients.insertMany(
              ids.map((memberId) => ({ runId, memberId, status: 'pending' })),
              { session },
            );
            recipients += ids.length;
          },
        );
        if (!recipients)
          throw new BadRequestException('No eligible recipients');
        await this.runs.insertOne(
          {
            _id: runId,
            campaignId: id,
            revision,
            audience: live.eligibility,
            actor,
            mayaId,
            points: rule.points,
            budgetPoints: rule.budgetPoints!,
            maxAwardsPerMember: rule.maxAwardsPerMember ?? 1,
            recipients,
            createdAt: now,
          },
          { session },
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const existing = await this.runs.findOne({ _id: runId });
      if (!existing) throw error;
      verify(existing);
    }
    return this.progress(id, runId);
  }
  async list(id: string) {
    const runs = await this.runs
      .find({ campaignId: id })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    return Promise.all(runs.map((run) => this.progress(id, run._id)));
  }
  async progress(id: string, runId: string) {
    const run = await this.runs.findOne({ _id: runId, campaignId: id });
    if (!run) throw new NotFoundException('Grant run not found');
    const counts = await this.recipients
      .aggregate<{ _id: Recipient['status']; count: number }>([
        { $match: { runId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .toArray();
    const get = (status: Recipient['status']) =>
      counts.find((row) => row._id === status)?.count ?? 0;
    const skippedReasons = await this.recipients
      .aggregate<{ _id: string; count: number }>([
        { $match: { runId, status: 'skipped' } },
        { $group: { _id: '$reason', count: { $sum: 1 } } },
      ])
      .toArray();
    return {
      id: runId,
      revision: run.revision,
      recipients: run.recipients,
      points: run.points,
      awarded: get('awarded'),
      skipped: get('skipped'),
      pending: get('pending'),
      skippedReasons,
    };
  }

  async advance(id: string, runId: string, actor: string) {
    const run = await this.runs.findOne({ _id: runId, campaignId: id });
    if (!run) throw new NotFoundException('Grant run not found');
    const batch = await this.recipients
      .find({ runId, status: 'pending' })
      .sort({ _id: 1 })
      .limit(20)
      .toArray();
    for (const row of batch)
      await this.transaction(async (session) => {
        const current = await this.recipients.findOne(
          { _id: row._id, status: 'pending' },
          { session },
        );
        if (!current) return;
        const policy = await this.db
          .collection<PointsPolicy>('points_policy')
          .findOneAndUpdate(
            { _id: POLICY_ID, enabled: true, migratedAt: { $exists: true } },
            { $inc: { revision: 1 } },
            { session, returnDocument: 'after' },
          );
        if (!policy)
          throw new ServiceUnavailableException(
            'Enable the migrated points policy before issuing grants',
          );
        const campaign = await this.campaigns
          .findById(id)
          .select('status live')
          .session(session)
          .lean();
        const now = new Date();
        if (
          campaign?.status !== 'published' ||
          !campaign.live ||
          campaign.live.revision !== run.revision ||
          !within(now, campaign.live.earning)
        )
          throw new ConflictException(
            'The run requires its published campaign revision and an open earning window',
          );
        // The write conflicts with pause or revision changes committed during this transaction.
        await this.db
          .collection('campaigns')
          .updateOne(
            { _id: new Types.ObjectId(id) },
            { $inc: { grantSequence: 1 } },
            { session },
          );
        const reason = await this.eligibility(run, row.memberId, now, session);
        if (!reason) {
          await this.wallet.lock(row.memberId, session);
          await this.awards.create(
            [
              {
                memberId: row.memberId,
                type: 'campaignGrant',
                referenceId: 'campaign-grant:' + runId + ':' + row.memberId,
                title: campaign.live.input.title.en,
                points: run.points,
                pointsUnits: run.points * 100,
                remainingUnits: run.points * 100,
                state: 'available',
                expiresAt: expiresAfterYear(now),
                campaignId: id,
                campaignRevision: run.revision,
                grantRunId: runId,
                staffId: actor,
              },
            ],
            { session },
          );
          await this.wallet.reconcile(row.memberId, session);
        }
        await this.recipients.updateOne(
          { _id: row._id },
          {
            $set: {
              status: reason ? 'skipped' : 'awarded',
              ...(reason ? { reason } : {}),
            },
          },
          { session },
        );
      });
    return this.progress(id, runId);
  }

  private async eligibility(
    run: Run,
    memberId: string,
    now: Date,
    session: ClientSession,
  ) {
    const member = await this.members
      .findOne({
        _id: memberId,
        isActive: true,
        primaryMemberId: { $exists: false },
      })
      .session(session)
      .lean();
    if (!member) return 'inactive-member';
    if (member.phoneVerified !== true) return 'unverified-phone';
    const activeOrganizations = await this.activeOrganizations(run.audience, session);
    const memberships = activeOrganizations.length
      ? await this.memberships.find({ memberId, organizationId: { $in: activeOrganizations } }).session(session).lean()
      : [];
    if (
      !matches(
        run.audience,
        {
          id: memberId,
          createdAt: member.createdAt,
          memberships,
        },
        now,
      )
    )
      return 'audience-changed';
    if (!(await actionMembers(this.campaigns.db, run.audience.action, [memberId], session)).has(memberId))
      return 'audience-changed';
    if (member.pointsControlGroup === undefined) return 'migration-required';
    if (member.pointsControlGroup) return 'control';
    const [counts] = await this.awards
      .aggregate<{ spent: number; member: number }>([
        { $match: { campaignId: run.campaignId, type: 'campaignGrant' } },
        {
          $group: {
            _id: null,
            spent: { $sum: '$points' },
            member: {
              $sum: { $cond: [{ $eq: ['$memberId', memberId] }, 1, 0] },
            },
          },
        },
      ])
      .session(session);
    if ((counts?.member ?? 0) >= run.maxAwardsPerMember) return 'member-limit';
    if ((counts?.spent ?? 0) + run.points > run.budgetPoints)
      return 'campaign-budget';
    if (!(await this.rewards.withinBudget(now, run.points * 100, session)))
      return 'budget-cap';
  }
}
