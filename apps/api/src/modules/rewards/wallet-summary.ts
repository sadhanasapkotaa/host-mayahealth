import type {
  Rewards,
  RewardState,
  RewardType,
  RewardActivity,
  ProfileSection,
} from '@mayahealth/types/customer';

interface Tranche {
  _id: unknown;
  points: number;
  pointsUnits?: number;
  remainingUnits?: number;
  state?: RewardState;
  expiresAt?: Date;
  createdAt?: Date;
  type: RewardType;
  title: string;
  description?: string;
  referenceId?: string;
  pharmacyId?: string;
  profileSection?: ProfileSection;
}

export function walletSummary(
  rows: Tranche[],
  now = new Date(),
): Omit<Rewards, 'profileSections'> {
  let available = 0,
    pending = 0,
    redeemed = 0,
    expired = 0;
  const activities: RewardActivity[] = [];
  let nextExpiry: Rewards['nextExpiry'] = null;
  let nextExpiryUnits = 0;
  for (const row of rows) {
    // Unmigrated legacy/excluded purchase records retain their original precision.
    // Scoped and migrated tranches use integer hundredths exclusively.
    const units = row.pointsUnits ?? row.points * 100;
    const remaining =
      row.remainingUnits ?? (row.state === 'redeemed' ? 0 : units);
    const isExpired =
      row.state === 'expired' ||
      Boolean(row.expiresAt && row.expiresAt <= now && remaining > 0);
    const state = isExpired ? 'expired' : (row.state ?? 'available');
    redeemed += row.state === 'redeemed' ? units : units - remaining;
    if (isExpired) expired += remaining;
    else if (state === 'pending') pending += remaining;
    else if (state === 'available') {
      available += remaining;
      if (row.expiresAt && remaining > 0) {
        const date = row.expiresAt.toISOString();
        if (!nextExpiry || date < nextExpiry.expiresAt) {
          nextExpiryUnits = remaining;
          nextExpiry = { points: remaining / 100, expiresAt: date };
        } else if (date === nextExpiry.expiresAt) {
          nextExpiryUnits += remaining;
          nextExpiry.points = nextExpiryUnits / 100;
        }
      }
    }
    activities.push({
      _id: String(row._id),
      type: row.type,
      title: row.title,
      description: row.description,
      points: units / 100,
      state,
      createdAt: (row.createdAt ?? now).toISOString(),
      expiresAt: row.expiresAt?.toISOString(),
      referenceId: row.referenceId,
      pharmacyId: row.pharmacyId,
      profileSection: row.profileSection,
    });
    if (isExpired && remaining > 0)
      activities.push({
        _id: `expiry:${row._id}`,
        type: 'expiry',
        title: 'common:points_expired_activity',
        description: 'common:points_expired_description',
        points: -remaining / 100,
        state: 'expired',
        createdAt: (row.expiresAt ?? now).toISOString(),
        referenceId: row.referenceId,
        pharmacyId: row.pharmacyId,
        profileSection: row.profileSection,
      });
  }
  activities.sort(
    (a, b) =>
      b.createdAt.localeCompare(a.createdAt) || a._id.localeCompare(b._id),
  );
  return {
    points: available / 100,
    available: available / 100,
    pending: pending / 100,
    redeemed: redeemed / 100,
    expired: expired / 100,
    nextExpiry,
    activities,
  };
}
