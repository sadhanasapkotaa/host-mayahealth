import { BadRequestException } from '@nestjs/common';
import type { ClientSession, Connection } from 'mongoose';
import { nepalWindow } from './campaign-policy.js';

export type ActionFilter = {
  kind: 'voucher' | 'link';
  campaignId: string;
  actionId: string;
  purchaseId?: string;
  from?: string;
  through?: string;
};

export function actionFilter(raw: unknown): ActionFilter | undefined {
  if (raw === undefined) return;
  const f = raw as ActionFilter;
  const date = (value?: string) => typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(value).toJSON()?.slice(0, 10) === value;
  if (!f || !['voucher', 'link'].includes(f.kind) ||
      typeof f.campaignId !== 'string' || !/^[a-f0-9]{24}$/.test(f.campaignId) ||
      typeof f.actionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(f.actionId) ||
      (f.purchaseId !== undefined && (f.kind !== 'voucher' ||
        typeof f.purchaseId !== 'string' || !/^[a-f0-9]{24}$/.test(f.purchaseId))) ||
      ((f.from !== undefined || f.through !== undefined) &&
        (!date(f.from) || !date(f.through) || f.from! > f.through!)))
    throw new BadRequestException('Invalid campaign action filter');
  return { kind: f.kind, campaignId: f.campaignId, actionId: f.actionId,
    purchaseId: f.purchaseId, from: f.from, through: f.through };
}

export async function actionMembers(db: Connection, filter: ActionFilter | undefined,
  memberIds: string[], session?: ClientSession) {
  if (!filter) return new Set(memberIds);
  const window = filter.from && filter.through ? nepalWindow({ from: filter.from, through: filter.through }) : undefined;
  const rows = await db.db!.collection(filter.kind === 'voucher' ? 'voucher_redemptions' : 'campaign_link_claims')
    .distinct('memberId', {
      campaignId: filter.campaignId,
      [filter.kind === 'voucher' ? 'voucherId' : 'linkId']: filter.actionId,
      memberId: { $in: memberIds },
      ...(filter.purchaseId ? { purchaseId: filter.purchaseId } : {}),
      ...(window ? { at: { $gte: window.start, $lt: window.end } } : {}),
    }, { session });
  return new Set<string>(rows);
}
