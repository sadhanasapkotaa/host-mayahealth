import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, isObjectIdOrHexString } from 'mongoose';
import {
  campaignInput,
  type CampaignInput,
  type CampaignEditorRow,
  type CampaignOffer,
} from '@mayahealth/types/campaign';
import { Member } from '../identity/member.schema.js';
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
  }

  private row(c: Campaign & { _id: unknown }): CampaignEditorRow {
    return {
      id: String(c._id),
      version: c.version,
      status: c.status,
      revision: c.live?.revision ?? 0,
      hasDraft: !!c.draft,
      input: c.draft ?? c.live!.input,
    };
  }
  async list() {
    return (
      await this.campaigns
        .find()
        .select('-history')
        .sort({ updatedAt: -1 })
        .lean()
    ).map((c) => this.row(c));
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
  async save(raw: unknown, actor: string, id?: string, version?: number) {
    const result = campaignInput.safeParse(raw);
    if (!result.success)
      throw new BadRequestException(
        result.error.issues.map((i) => i.path.join('.') + ' ' + i.message),
      );
    await this.resolve(result.data);
    if (!id)
      return this.row(
        await this.campaigns.create({
          draft: result.data,
          version: 1,
          status: 'draft',
          editedBy: actor,
        }),
      );
    await this.get(id, version!);
    return this.change(id, version!, {
      $set: { draft: result.data, editedBy: actor },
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
    return this.row(next);
  }
  async publish(id: string, version: number, actor: string) {
    const c = await this.get(id, version);
    if (!c.draft) throw new BadRequestException('Save a draft first');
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
      $set: { status: 'paused', editedBy: actor },
      $unset: { publishedVoucherCodes: 1 },
    });
  }

  // Look up membership intervals in batches so preview cost does not become one query per member.
  private async facts(rows: { _id: Types.ObjectId; createdAt?: Date }[]) {
    const links = await this.memberships
      .find({ memberId: { $in: rows.map((m) => String(m._id)) } })
      .lean();
    const grouped = new Map<string, Membership[]>();
    for (const link of links) {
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
        for (const m of await this.facts(rows)) {
          if (matches(r.visibility, m, at)) visible++;
          if (matches(r.eligibility, m, at)) eligible++;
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
    else if (!facts || !matches(r.eligibility, facts, sampleTime))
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
          ).flatMap((row) => {
            const live = row.live!;
            return matches(live.eligibility, facts, sampleTime) &&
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
      competing,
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
    const visible = rows.filter((c) => matches(c.live!.visibility, facts, at));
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
  ) {
    const member = await this.members.findById(memberId).select('createdAt').lean();
    if (!member) throw new NotFoundException('Member not found');
    const [facts] = await this.facts([member]);
    const rows = await this.campaigns.find({
      status: 'published',
      'live.publishedAt': { $lte: at },
      'live.earning.start': { $lte: at },
      'live.earning.end': { $gt: at },
      'live.input.rule.kind': { $in: ['band', 'bands', 'multiplier'] },
    }).select('live').lean();
    const eligible = rows.filter((row) => {
      const live = row.live!;
      return matches(live.eligibility, facts, at) &&
        (!live.input.pharmacyIds.length || live.input.pharmacyIds.includes(pharmacyId));
    });
    if (!eligible.length) return {
      winner: 'ordinary' as const,
      points: eligiblePaisa / 10000,
      regularPoints: eligiblePaisa / 10000,
      campaignPoints: 0,
      campaignId: undefined,
      campaignRevision: undefined,
    };
    const candidates = eligible.map((row) => ({
      id: String(row._id),
      input: row.live!.input,
    }));
    const result = previewPurchase(
      candidates[0].input,
      eligiblePaisa,
      paidPaisa,
      undefined,
      true,
      candidates.slice(1),
      candidates[0].id,
    );
    const winner = eligible.find((row) => String(row._id) === result.winnerCampaignId);
    return {
      winner: result.winner,
      points: result.points,
      regularPoints: result.regularPoints,
      campaignPoints: Math.max(0, result.points - result.regularPoints),
      campaignId: winner ? String(winner._id) : undefined,
      campaignRevision: winner?.live?.revision,
      ruleSnapshot: winner?.live?.input.rule,
    };
  }
}
