import type {
  CampaignAudience,
  CampaignInput,
} from '@mayahealth/types/campaign';
import type { ActionFilter } from './campaign-actions.js';

export function nepalWindow(dates: CampaignInput['display']) {
  const at = (date: string, time = '00:00') =>
    new Date(`${date}T${time}:00+05:45`).getTime();
  return {
    start: new Date(at(dates.from, dates.fromTime)),
    end: new Date(at(dates.through, dates.throughTime) + (dates.throughTime ? 0 : 86400000)),
  };
}
type Window = ReturnType<typeof nepalWindow>;
export function within(time: Date, window: Window) {
  return window.start <= time && time < window.end;
}

export function compileAudience(a: CampaignAudience & { action?: ActionFilter }, ids: Map<string, string>) {
  return {
    members: a.mayaIds.map((id) => ids.get(id)!),
    organizations: a.organizationIds,
    mayaJoined: a.mayaJoined && nepalWindow(a.mayaJoined),
    orgJoined: a.organizationJoined && nepalWindow(a.organizationJoined),
    action: a.action,
  };
}
export type Audience = ReturnType<typeof compileAudience>;
export interface MemberFacts {
  id: string;
  createdAt?: Date;
  memberships: {
    organizationId: string;
    joinedAt: Date;
    endedAt?: Date | null;
  }[];
}
export function matches(a: Audience, m: MemberFacts, at: Date) {
  if (m.createdAt && m.createdAt > at) return false;
  if (a.members.length && !a.members.includes(m.id)) return false;
  if (a.mayaJoined && (!m.createdAt || !within(m.createdAt, a.mayaJoined)))
    return false;
  return (
    !a.organizations.length ||
    m.memberships.some(
      (link) =>
        a.organizations.includes(link.organizationId) &&
        link.joinedAt <= at &&
        (!link.endedAt || link.endedAt > at) &&
        (!a.orgJoined || within(link.joinedAt, a.orgJoined)),
    )
  );
}
export function samplePoints(
  rule: CampaignInput['rule'],
  eligiblePaisa: number,
  paidPaisa: number,
) {
  const base = eligiblePaisa / 10000;
  switch (rule.kind) {
    case 'grant':
      return rule.points;
    case 'multiplier':
      return base * rule.factor;
    case 'bands':
      return Math.max(
        base,
        rule.bands.find(
          (b) => paidPaisa >= b.minPaisa && paidPaisa <= b.maxPaisa,
        )?.points ?? 0,
      );
    case 'voucher':
      return base;
    case 'band':
      return paidPaisa >= rule.minPaisa && paidPaisa <= rule.maxPaisa
        ? Math.max(base, rule.points)
        : base;
  }
}
