import {
  Injectable,
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, isObjectIdOrHexString, type ClientSession } from 'mongoose';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { actionFilter, actionMembers, type ActionFilter } from './campaign-actions.js';
import {
  campaignInput,
  campaignDraftForm,
  campaignInputFromForm,
  campaignSteps,
  type CampaignDraftForm,
  type CampaignActivityEntry,
  type CampaignInput,
  type CampaignAnalysis,
  type CampaignEditorRow,
  type CampaignOffer,
} from '@mayahealth/types/campaign';
import { Member } from '../identity/member.schema.js';
import type { Staff } from '../staff/staff.schema.js';
import type {
  Membership,
  Organization,
} from '../organizations/organization.schema.js';
import type { Campaign, Revision } from './campaign.schema.js';
import {
  compileAudience,
  matches,
  nepalWindow,
  samplePoints,
} from './campaign-policy.js';

import { previewPurchase } from './purchase-benefit.js';
import {
  normalizeVoucherCode,
  type CampaignVoucher,
} from '@mayahealth/types/campaign';
import { within, type MemberFacts } from './campaign-policy.js';

interface PreviewContext {
  mayaId?: string;
  pharmacyId?: string;
  date?: string;
  voucherCode?: string;
}

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    @InjectModel('Campaign') private readonly campaigns: Model<Campaign>,
    @InjectModel(Member.name) private readonly members: Model<Member>,
    @InjectModel('Organization')
    private readonly organizations: Model<Organization>,
    @InjectModel('OrganizationMembership')
    private readonly memberships: Model<Membership>,
  ) {}

  async onModuleInit() {
    await this.campaigns.createIndexes();
    await this.redemptions.createIndex({ campaignId: 1, voucherId: 1, memberId: 1, at: 1 });
    await this.claims.createIndex({ campaignId: 1, linkId: 1, memberId: 1, at: 1 });
    await this.links.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.reach.createIndex({ campaignId: 1 });
  }

  private async editorRows(
    campaigns: (Campaign & { _id: unknown })[],
  ): Promise<CampaignEditorRow[]> {
    const staffIds = [...new Set(campaigns
      .flatMap((c) => [c.createdBy, c.editedBy, c.live?.publishedBy, c.pausedBy])
      .filter((id): id is string => !!id))];
    const staff = staffIds.length
      ? await this.campaigns.db
          .collection<Pick<Staff, 'staffId' | 'fullName'>>('staff')
          .find(
            { staffId: { $in: staffIds } },
            { projection: { staffId: 1, fullName: 1, _id: 0 } },
          )
          .toArray()
      : [];
    const names = new Map(staff.map((person) => [person.staffId, person.fullName]));
    const entry = (at?: Date, id?: string): CampaignActivityEntry | undefined =>
      at && { at: at.toISOString(), actor: id ? { id, name: names.get(id) } : undefined };

    return campaigns.map((c) => ({
      id: String(c._id),
      version: c.version,
      status: c.status,
      revision: c.live?.revision ?? 0,
      hasDraft: !!(c.draft || c.draftForm),
      input: c.draft ?? (c.draftForm ? campaignInputFromForm(c.draftForm) : c.live!.input),
      draftForm: c.draftForm,
      ...(c.live && { liveSchedule: { display: c.live.input.display, earning: c.live.input.earning } }),
      activity: {
        created: entry(c.createdAt, c.createdBy),
        updated: entry(c.updatedAt, c.editedBy),
        published: entry(c.live?.publishedAt, c.live?.publishedBy),
        paused: entry(c.pausedAt, c.pausedBy),
      },
    }));
  }
  async list() {
    return this.editorRows(
      await this.campaigns
        .find()
        .select('-history')
        .sort({ updatedAt: -1 })
        .lean()
    );
  }

  private async get(id: string, version: number) {
    if (!isObjectIdOrHexString(id)) throw new NotFoundException();
    const c = await this.campaigns.findById(id).select('-history').lean();
    if (!c) throw new NotFoundException();
    if (c.version !== version)
      throw new ConflictException(
        'Campaign changed. Reload before continuing.',
      );
    return c;
  }

  private async resolve(input: CampaignInput) {
    const audiences = [input.visibility, input.eligibility ?? input.visibility];
    const mayaIds = [...new Set(audiences.flatMap((a) => a.mayaIds))];
    const vouchers = input.rule.kind === 'voucher' ? input.rule.vouchers : [];
    const orgIds = [
      ...new Set([
        ...audiences.flatMap((a) => a.organizationIds),
        ...vouchers.flatMap((v) => v.organizationIds),
      ]),
    ];
    const pharmacyIds = [
      ...new Set([
        ...input.pharmacyIds,
        ...vouchers.flatMap((v) => v.pharmacyIds),
      ]),
    ];
    if (
      vouchers.some(
        (v) =>
          input.pharmacyIds.length &&
          v.pharmacyIds.some((id) => !input.pharmacyIds.includes(id)),
      )
    )
      throw new BadRequestException(
        'Voucher pharmacies must belong to the campaign pharmacy scope',
      );
    const [members, orgCount] = await Promise.all([
      this.members
        .find({
          mayaId: { $in: mayaIds },
          isActive: true,
          primaryMemberId: { $exists: false },
        })
        .select('mayaId')
        .lean(),
      this.organizations.countDocuments({ _id: { $in: orgIds } }),
    ]);
    if (members.length !== mayaIds.length || orgCount !== orgIds.length)
      throw new BadRequestException('Unknown member or organization');
    if (pharmacyIds.length) {
      const pharmacies = await this.members.db
        .collection('staff')
        .distinct('pharmacyId', {
          pharmacyId: { $in: pharmacyIds },
          isActive: true,
        });
      if (pharmacies.length !== pharmacyIds.length)
        throw new BadRequestException('Unknown pharmacy ID');
    }
    const ids = new Map(members.map((m) => [m.mayaId, String(m._id)]));
    return {
      input,
      visibility: compileAudience(audiences[0], ids),
      eligibility: compileAudience(audiences[1], ids),
      display: nepalWindow(input.display),
      earning: nepalWindow(input.earning),
    };
  }
  private parseInput(raw: unknown) {
    const source = raw as CampaignInput & {
      visibility: CampaignInput['visibility'] & { action?: ActionFilter };
      eligibility?: CampaignInput['visibility'] & { action?: ActionFilter };
    };
    const withoutAction = (value: typeof source.visibility) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      const { action, ...rest } = value;
      return rest;
    };
    const result = campaignInput.safeParse(source && {
      ...source, visibility: withoutAction(source.visibility),
      eligibility: source.eligibility === undefined ? undefined : withoutAction(source.eligibility),
    });
    if (!result.success)
      throw new BadRequestException(
        result.error.issues.map((i) => i.path.join('.') + ' ' + i.message),
      );
    Object.assign(result.data.visibility, { action: actionFilter(source.visibility?.action) });
    if (result.data.eligibility)
      Object.assign(result.data.eligibility, { action: actionFilter(source.eligibility?.action) });
    return result.data;
  }

  private async validateDraftForm(form: CampaignDraftForm) {
    const next = campaignSteps.indexOf(form.step);
    if (next === 0) return;
    const input = campaignInputFromForm(form);
    // Validate the saved prefix with the same rules used when publishing.
    const date = { from: '2000-01-01', through: '2000-01-01' };
    const checked = this.parseInput({
      ...input,
      ...(next < 2 && { display: date, earning: date }),
      ...(next < 3 && { visibility: { mayaIds: [], organizationIds: [] }, eligibility: undefined }),
      ...(next < 4 && { rule: { kind: 'grant', points: 1 }, priority: 0, pharmacyIds: [] }),
    });
    if (next >= 3) await this.resolve(checked);
    if (form.step === 'review') return checked;
  }

  async save(raw: unknown, actor: string, id?: string, version?: number, rawForm?: unknown) {
    let draft: CampaignInput | undefined;
    let draftForm: CampaignDraftForm | undefined;
    if (rawForm === undefined) {
      draft = this.parseInput(raw);
      await this.resolve(draft);
    } else {
      const result = campaignDraftForm.safeParse(rawForm);
      if (!result.success) throw new BadRequestException('Invalid campaign form');
      draftForm = result.data;
      draft = await this.validateDraftForm(draftForm);
    }
    if (!id) {
      const created = await this.campaigns.create({
        draft,
        draftForm,
        version: 1,
        status: 'draft',
        createdBy: actor,
        editedBy: actor,
      });
      const [row] = await this.editorRows([created]);
      return row;
    }
    await this.get(id, version!);
    return this.change(id, version!, {
      $set: { ...(draft && { draft }), ...(draftForm && { draftForm }), editedBy: actor },
      $unset: { ...(!draft && { draft: 1 }), ...(!draftForm && { draftForm: 1 }) },
    });
  }
  private async change(
    id: string,
    version: number,
    update: Record<string, unknown>,
  ) {
    const next = await this.campaigns
      .findOneAndUpdate(
        { _id: id, version },
        { ...update, $inc: { version: 1 } },
        { returnDocument: 'after' },
      )
      .select('-history')
      .lean();
    if (!next)
      throw new ConflictException(
        'Campaign changed. Reload before continuing.',
      );
    const [row] = await this.editorRows([next]);
    return row;
  }
  async publish(id: string, version: number, actor: string) {
    const c = await this.get(id, version);
    if (!c.draft) throw new BadRequestException(
      c.draftForm ? 'Complete the campaign form before publishing' : 'Save a draft first',
    );
    const live: Revision = {
      ...(await this.resolve(c.draft)),
      revision: (c.live?.revision ?? 0) + 1,
      publishedAt: new Date(),
      publishedBy: actor,
    };
    const codes =
      c.draft.rule.kind === 'voucher'
        ? c.draft.rule.vouchers.map((v) => v.code)
        : [];
    try {
      return await this.change(id, version, {
        $set: {
          live,
          status: 'published',
          editedBy: actor,
          ...(codes.length ? { publishedVoucherCodes: codes } : {}),
        },
        $unset: {
          draft: 1,
          draftForm: 1,
          ...(!codes.length ? { publishedVoucherCodes: 1 } : {}),
        },
        ...(c.live ? { $push: { history: c.live } } : {}),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException(
          'A voucher code is already used by a published campaign',
        );
      throw error;
    }
  }
  async pause(id: string, version: number, actor: string) {
    const c = await this.get(id, version);
    if (c.status !== 'published')
      throw new BadRequestException('Only published campaigns can be paused');
    return this.change(id, version, {
      $set: {
        status: 'paused',
        editedBy: actor,
        pausedBy: actor,
        pausedAt: new Date(),
      },
      $unset: { publishedVoucherCodes: 1 },
    });
  }

  // Look up membership intervals in batches so preview cost does not become one query per member.
  private async facts(rows: { _id: Types.ObjectId; createdAt?: Date }[], session?: ClientSession) {
    const links = await this.memberships
      .find({ memberId: { $in: rows.map((m) => String(m._id)) } })
      .session(session ?? null)
      .lean();
    const organizationIds = [...new Set(links.map((link) => link.organizationId))]
      .filter(isObjectIdOrHexString);
    const inactive = organizationIds.length
      ? await this.organizations.find({ _id: { $in: organizationIds }, isActive: false })
        .select('_id').session(session ?? null).lean()
      : [];
    const inactiveOrganizations = new Set(inactive.map((organization) => String(organization._id)));
    const grouped = new Map<string, Membership[]>();
    for (const link of links) {
      if (inactiveOrganizations.has(link.organizationId)) continue;
      const group = grouped.get(link.memberId) ?? [];
      group.push(link);
      grouped.set(link.memberId, group);
    }
    return rows.map((m) => ({
      id: String(m._id),
      createdAt: m.createdAt,
      memberships: grouped.get(String(m._id)) ?? [],
    }));
  }
  async preview(
    id: string,
    version: number,
    eligiblePaisa: number,
    paidPaisa: number,
    context: PreviewContext = {},
  ) {
    const c = await this.get(id, version);
    if (c.draftForm && !c.draft) throw new BadRequestException('Complete the campaign form before previewing');
    const r = await this.resolve(c.draft ?? c.live!.input);
    const at = new Date();
    let visible = 0,
      eligible = 0;
    const cursor = this.members
      .find({ isActive: true, primaryMemberId: { $exists: false } })
      .select('createdAt')
      .lean()
      .cursor();
    await cursor.eachAsync(
      async (rows) => {
        const facts = await this.facts(rows);
        const ids = facts.map(m => m.id);
        const viewers = await actionMembers(this.campaigns.db, r.visibility.action, ids);
        const earners = await actionMembers(this.campaigns.db, r.eligibility.action, ids);
        for (const m of facts) {
          if (viewers.has(m.id) && matches(r.visibility, m, at)) visible++;
          if (earners.has(m.id) && matches(r.eligibility, m, at)) eligible++;
        }
      },
      { batchSize: 250 },
    );
    const rule = r.input.rule;
    if (
      rule.kind !== 'voucher' &&
      !context.mayaId &&
      !context.pharmacyId &&
      !context.date
    )
      return {
        visible,
        eligible,
        samplePoints: samplePoints(rule, eligiblePaisa, paidPaisa),
      };

    const day =
      context.date &&
      nepalWindow({ from: context.date, through: context.date });
    const sampleTime = day ? new Date(day.end.getTime() - 1) : at;
    const pharmacyId = context.pharmacyId?.trim();
    const knownPharmacy =
      pharmacyId &&
      (await this.members.db
        .collection('staff')
        .findOne({ pharmacyId, isActive: true }, { projection: { _id: 1 } }));
    let reason: string | undefined;
    let voucher: CampaignVoucher | undefined;
    const member =
      context.mayaId &&
      (await this.members
        .findOne({
          mayaId: context.mayaId.trim(),
          isActive: true,
          primaryMemberId: { $exists: false },
        })
        .select('createdAt')
        .lean());
    const facts = member ? (await this.facts([member]))[0] : undefined;
    if (!within(sampleTime, r.earning))
      reason = 'Outside campaign earning dates';
    else if (!facts || !(await this.qualifies(r.eligibility, facts, sampleTime)))
      reason = 'Member does not match the earning audience';
    else if (
      !pharmacyId ||
      !knownPharmacy ||
      (r.input.pharmacyIds.length && !r.input.pharmacyIds.includes(pharmacyId))
    )
      reason = 'Choose a participating pharmacy ID';
    else if (rule.kind === 'voucher') {
      voucher = rule.vouchers.find(
        (v) => v.code === normalizeVoucherCode(context.voucherCode ?? ''),
      );
      if (!voucher) reason = 'Voucher code was not found in this campaign';
      else if (
        voucher.pharmacyIds.length &&
        !voucher.pharmacyIds.includes(pharmacyId)
      )
        reason = 'Voucher does not apply at this pharmacy';
      else if (!this.matchesVoucherOrganization(voucher, facts, sampleTime))
        reason = 'Member does not match the voucher organization scope';
    }
    const competing =
      facts && knownPharmacy && pharmacyId
        ? (
            await this.campaigns
              .find({
                _id: { $ne: id },
                status: 'published',
                'live.publishedAt': { $lte: sampleTime },
                'live.earning.start': { $lte: sampleTime },
                'live.earning.end': { $gt: sampleTime },
                'live.input.rule.kind': {
                  $in: ['band', 'bands', 'multiplier'],
                },
              })
              .select('live')
              .lean()
          ).map(async (row) => {
            const live = row.live!;
            return await this.qualifies(live.eligibility, facts, sampleTime) &&
              (!live.input.pharmacyIds.length ||
                live.input.pharmacyIds.includes(pharmacyId))
              ? [{ id: String(row._id), input: live.input }]
              : [];
          })
        : [];
    const checkout = previewPurchase(
      r.input,
      eligiblePaisa,
      paidPaisa,
      voucher,
      !reason,
      (await Promise.all(competing)).flat(),
      id,
    );
    return {
      visible,
      eligible,
      samplePoints: checkout.points,
      checkout: {
        ...checkout,
        reason,
        voucherEligible: rule.kind === 'voucher' ? !reason : undefined,
      },
    };
  }
  private matchesVoucherOrganization(
    voucher: CampaignVoucher,
    facts: MemberFacts,
    at: Date,
  ) {
    return (
      voucher.organizationScope === 'inherit' ||
      facts.memberships.some(
        (link) =>
          link.joinedAt <= at &&
          (!link.endedAt || link.endedAt > at) &&
          (voucher.organizationScope === 'anyMember' ||
            voucher.organizationIds.includes(link.organizationId)),
      )
    );
  }
  async offers(memberId: string, at = new Date()): Promise<CampaignOffer[]> {
    const member = await this.members
      .findById(memberId)
      .select('createdAt')
      .lean();
    if (!member) return [];
    const [facts] = await this.facts([member]);
    const rows = await this.campaigns
      .find({
        status: 'published',
        'live.display.start': { $lte: at },
        'live.display.end': { $gt: at },
      })
      .select('live')
      .sort({ 'live.input.priority': -1, _id: 1 })
      .lean();
    const visible = [];
    for (const c of rows)
      if (await this.qualifies(c.live!.visibility, facts, at)) visible.push(c);
    const organizationIds = visible.flatMap((c) => {
      const { input } = c.live!;
      return input.rule.kind === 'voucher'
        ? [
            ...(input.eligibility ?? input.visibility).organizationIds,
            ...input.rule.vouchers.flatMap((v) => v.organizationIds),
          ]
        : [];
    });
    const names = new Map(
      (
        await this.organizations
          .find({ _id: { $in: organizationIds } })
          .select('name')
          .lean()
      ).map((org) => [String(org._id), org.name]),
    );
    return visible.flatMap((c) => {
      const live = c.live!;
      const audience = live.input.eligibility ?? live.input.visibility;
      const { title, terms, earning, rule, pharmacyIds } = live.input;
      return [
        {
          id: String(c._id),
          revision: live.revision,
          title,
          terms,
          earning,
          rule: rule.kind === 'voucher' ? undefined : rule,
          pharmacyIds,
          voucherOffer: rule.kind === 'voucher' || undefined,
          voucherRestrictions:
            rule.kind === 'voucher'
              ? rule.vouchers.map((v) => ({
                  organizationGroups: [
                    audience.organizationIds,
                    v.organizationIds,
                  ]
                    .filter((ids) => ids.length)
                    .map((ids) => ids.map((id) => names.get(id) ?? id)),
                  requiresMembership:
                    v.organizationScope !== 'inherit' ||
                    Boolean(audience.organizationIds.length),
                  pharmacyIds: v.pharmacyIds.length
                    ? v.pharmacyIds
                    : pharmacyIds,
                  maxUsesPerMember:
                    v.maxUsesPerMember === undefined ? 1 : v.maxUsesPerMember,
                }))
              : undefined,
        },
      ];
    });
  }

  async purchaseBenefit(
    memberId: string,
    pharmacyId: string,
    at: Date,
    eligiblePaisa: number,
    paidPaisa: number,
    code?: string,
    session?: ClientSession,
  ) {
    if (!isObjectIdOrHexString(memberId) ||
        !Number.isSafeInteger(eligiblePaisa) || eligiblePaisa < 0 || eligiblePaisa > 1e12 ||
        !Number.isSafeInteger(paidPaisa) || paidPaisa < 0 || paidPaisa > eligiblePaisa)
      throw new BadRequestException('Invalid checkout pricing or member');
    const member = await this.members.findOne({ _id: memberId, isActive: true }).select('createdAt').session(session ?? null).lean();
    if (!member) throw new NotFoundException('Member not found');
    const [facts] = await this.facts([member], session);
    const rows = await this.campaigns.find({
      status: 'published',
      'live.publishedAt': { $lte: at },
      'live.earning.start': { $lte: at },
      'live.earning.end': { $gt: at },
      'live.input.rule.kind': { $in: ['band', 'bands', 'multiplier', 'voucher'] },
    }).select('live').session(session ?? null).lean();
    const eligible = [];
    for (const row of rows) {
      const live = row.live!;
      if ((!live.input.pharmacyIds.length || live.input.pharmacyIds.includes(pharmacyId)) &&
          await this.qualifies(live.eligibility, facts, at, session)) eligible.push(row);
    }
    const candidates = eligible.filter(row => row.live!.input.rule.kind !== 'voucher').map((row) => ({
      id: String(row._id),
      input: row.live!.input,
    }));
    const normalized = code && normalizeVoucherCode(code);
    const scoped = eligible.flatMap(row => {
      const rule = row.live!.input.rule;
      return rule.kind === 'voucher' ? rule.vouchers
        .filter(v => (!v.pharmacyIds.length || v.pharmacyIds.includes(pharmacyId)) &&
          this.matchesVoucherOrganization(v, facts, at))
        .map(voucher => ({ row, voucher })) : [];
    });
    const selected = scoped.find(entry => entry.voucher.code === normalized);
    const limit = selected?.voucher.maxUsesPerMember;
    const count = selected ? await this.redemptions.countDocuments({
      campaignId: String(selected.row._id), voucherId: selected.voucher.id, memberId,
    }, { session }) : 0;
    const remainingUses = selected && limit !== null ? Math.max(0, (limit ?? 1) - count) : null;
    const valid = selected && remainingUses !== 0;
    const first = valid ? { id: String(selected.row._id), input: selected.row.live!.input } : candidates[0];
    const result = first ? previewPurchase(
      first.input,
      eligiblePaisa,
      paidPaisa,
      valid ? selected.voucher : undefined,
      true,
      valid ? candidates : candidates.slice(1),
      first.id,
    ) : { winner: 'ordinary', winnerCampaignId: undefined, points: eligiblePaisa / 10000,
      regularPoints: eligiblePaisa / 10000, voucherPoints: 0, discountPaisa: 0, payablePaisa: paidPaisa };
    const winner = result.winner === 'voucher' ? selected?.row :
      eligible.find((row) => String(row._id) === result.winnerCampaignId);
    const rule = winner?.live?.input.rule;
    const decision = {
      winner: result.winner,
      points: result.points,
      regularPoints: result.regularPoints,
      campaignPoints: Math.round((result.points - result.regularPoints) * 10000) / 10000,
      campaignId: winner ? String(winner._id) : undefined,
      campaignRevision: winner?.live?.revision,
      ruleSnapshot: rule?.kind === 'voucher' ? undefined : rule,
      voucherId: result.winner === 'voucher' ? selected?.voucher.id : undefined,
      voucherBenefit: result.winner === 'voucher' ? selected?.voucher.benefit : undefined,
      earnRegularPoints: rule?.kind === 'voucher' ? rule.earnRegularPoints : undefined,
      discountPaisa: result.discountPaisa,
      payablePaisa: result.payablePaisa,
    };
    return {
      ...decision,
      voucherAvailable: scoped.length > 0,
      voucherEligible: Boolean(valid),
      remainingUses,
      reason: normalized && !valid ? (selected ? 'Voucher use limit reached' : 'Voucher does not apply to this purchase') : undefined,
      quoteFingerprint: createHash('sha256').update(JSON.stringify([
        memberId, pharmacyId, eligiblePaisa, paidPaisa, normalized,
        selected?.row.live?.revision, decision,
      ])).digest('hex'),
    };
  }

  private get redemptions() {
    return this.campaigns.db.db!.collection('voucher_redemptions');
  }

  private get reach() {
    return this.campaigns.db.db!.collection<{
      _id: string;
      campaignId: string;
      deliveries: number;
      firstDelivery: Date;
      lastDelivery: Date;
    }>('campaign_offer_reach');
  }

  async recordOfferDeliveries(memberId: string, offers: CampaignOffer[]) {
    if (!offers.length) return;
    const at = new Date();
    try {
      await this.reach.bulkWrite(offers.map(({ id }) => ({
        updateOne: {
          filter: { _id: createHash('sha256').update(JSON.stringify([id, memberId])).digest('hex') },
          update: {
            $setOnInsert: { campaignId: id },
            $min: { firstDelivery: at },
            $max: { lastDelivery: at },
            $inc: { deliveries: 1 },
          },
          upsert: true,
        },
      })), { ordered: false });
    } catch {
      this.logger.warn('Failed to record campaign offer deliveries');
    }
  }

  async analysis(campaignId: string): Promise<CampaignAnalysis> {
    if (!isObjectIdOrHexString(campaignId) || !(await this.campaigns.exists({ _id: campaignId })))
      throw new NotFoundException('Campaign not found');
    const [reach, voucherRedemptions, linkClaims] = await Promise.all([
      this.reach.aggregate<{
        membersReached: number; offerDeliveries: number; firstDelivery: Date; lastDelivery: Date;
      }>([
        { $match: { campaignId } },
        { $group: {
          _id: null,
          membersReached: { $sum: 1 },
          offerDeliveries: { $sum: '$deliveries' },
          firstDelivery: { $min: '$firstDelivery' },
          lastDelivery: { $max: '$lastDelivery' },
        } },
      ]).next(),
      this.redemptions.countDocuments({ campaignId }),
      this.claims.countDocuments({ campaignId }),
    ]);
    return {
      membersReached: reach?.membersReached ?? 0,
      offerDeliveries: reach?.offerDeliveries ?? 0,
      firstDelivery: reach?.firstDelivery.toISOString() ?? null,
      lastDelivery: reach?.lastDelivery.toISOString() ?? null,
      voucherRedemptions,
      linkClaims,
    };
  }

  private get claims() {
    return this.campaigns.db.db!.collection<{ _id: string; memberId: string; campaignId: string; linkId: string; at: Date; channel: string }>('campaign_link_claims');
  }

  private get links() {
    return this.campaigns.db.db!.collection<{
      _id: string; linkId: string; campaignId: string; expiresAt: Date; handoff?: boolean; claimedBy?: string;
    }>('campaign_links');
  }

  private async qualifies(audience: Revision['eligibility'], facts: MemberFacts, at: Date, session?: ClientSession) {
    return matches(audience, facts, at) &&
      (await actionMembers(this.campaigns.db, audience.action, [facts.id], session)).has(facts.id);
  }

  async createLink(id: string, version: number) {
    const campaign = await this.get(id, version);
    if (campaign.status !== 'published' || !campaign.live || campaign.live.earning.end <= new Date())
      throw new BadRequestException('Publish a campaign with a current or future earning window');
    const token = randomBytes(32).toString('hex');
    const linkId = randomUUID();
    const expiresAt = campaign.live.earning.end;
    await this.links.insertOne({
      _id: createHash('sha256').update(token).digest('hex'), linkId, campaignId: id, expiresAt,
    });
    return { linkId, expiresAt, path: '/campaign-link?token=' + token };
  }

  async claimLink(memberId: string, token: string, channel: 'web' | 'app') {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException('Campaign link unavailable');
    const link = await this.links.findOne({ _id: createHash('sha256').update(token).digest('hex') });
    const now = new Date();
    if (!link || link.expiresAt <= now || (link.claimedBy && link.claimedBy !== memberId))
      throw new NotFoundException('Campaign link unavailable');
    const key = JSON.stringify([link.linkId, memberId]);
    const prior = await this.claims.findOne({ _id: key });
    if (prior) return { linkId: link.linkId, claimedAt: prior.at };
    const campaign = await this.campaigns.findOne({ _id: link.campaignId, status: 'published' }).select('live').lean();
    const member = await this.members.findOne({ _id: memberId, isActive: true }).select('createdAt').lean();
    if (!campaign?.live || !member || link.expiresAt <= now || !within(now, campaign.live.earning) ||
        !(await this.qualifies(campaign.live.eligibility, (await this.facts([member]))[0], now)))
      throw new NotFoundException('Campaign link unavailable');
    if (link.handoff) {
      const bound = await this.links.updateOne({
        _id: link._id, expiresAt: { $gt: new Date() },
        $or: [{ claimedBy: { $exists: false } }, { claimedBy: memberId }],
      }, { $set: { claimedBy: memberId } });
      if (!bound.matchedCount) throw new NotFoundException('Campaign link unavailable');
    }
    const claim = await this.claims.findOneAndUpdate({ _id: key }, { $setOnInsert: {
      memberId, linkId: link.linkId, campaignId: link.campaignId, at: now, channel,
    } }, { upsert: true, returnDocument: 'after' });
    return { linkId: link.linkId, claimedAt: claim!.at };
  }

  async startLinkHandoff(token: string) {
    const link = await this.links.findOne({
      _id: createHash('sha256').update(token).digest('hex'),
      expiresAt: { $gt: new Date() }, handoff: { $ne: true },
    });
    if (!link) throw new NotFoundException('Campaign link unavailable');
    const handoff = randomBytes(32).toString('hex');
    await this.links.insertOne({
      ...link, _id: createHash('sha256').update(handoff).digest('hex'), handoff: true,
      expiresAt: new Date(Math.min(link.expiresAt.getTime(), Date.now() + 15 * 60 * 1000)),
    });
    return { token: handoff };
  }

  async redeemVoucher(purchaseId: string, memberId: string,
    quote: Awaited<ReturnType<CampaignsService['purchaseBenefit']>>, session: ClientSession) {
    if (!quote.voucherId) return;
    const locked = await this.campaigns.updateOne({
      _id: quote.campaignId, status: 'published', 'live.revision': quote.campaignRevision,
    }, { $inc: { redemptionSerial: 1 } }, { session, strict: false, timestamps: false });
    if (!locked.matchedCount) throw new ConflictException('Voucher changed. Check it again.');
    // The campaign write serializes competing transactions, including across revisions.
    await this.redemptions.insertOne({
      _id: new Types.ObjectId(purchaseId), purchaseId, memberId,
      campaignId: quote.campaignId, voucherId: quote.voucherId,
      revision: quote.campaignRevision, at: new Date(),
    }, { session });
  }
}
