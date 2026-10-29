import { createHash } from 'node:crypto';
import type { ProfileSection } from '@mayahealth/types/customer';

export const DAY = 24 * 60 * 60 * 1000;
export const PROFILE_SECTIONS: ProfileSection[] = [
  'identity',
  'dateOfBirth',
  'address',
  'bloodGroup',
  'allergies',
];
export const POLICY_ID = 'maya-points-mvp-v2';

export function isControlMember(mayaId: string): boolean {
  // Interpret the complete SHA-256 digest as an unsigned integer. Never change this algorithm.
  return (
    BigInt(`0x${createHash('sha256').update(mayaId).digest('hex')}`) % 100n <
    20n
  );
}

export function pointUnits(points: number): number {
  const units = Math.round(points * 100);
  if (!Number.isFinite(points) || !Number.isSafeInteger(units) || points < 0)
    throw new Error('Invalid points amount');
  return units;
}

export function expiresAfterYear(date: Date): Date {
  const expiry = new Date(date);
  const month = expiry.getUTCMonth();
  expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
  // February 29 expires on February 28 in the following year.
  if (expiry.getUTCMonth() !== month) expiry.setUTCDate(0);
  return expiry;
}

export function completedSections(member: {
  fullName?: string;
  phone_number?: string;
  phoneVerified?: boolean;
  dateOfBirth?: Date | null;
  address?: string;
  bloodGroup?: string;
  allergiesConfirmedAt?: Date;
}): ProfileSection[] {
  return PROFILE_SECTIONS.filter((section) => {
    switch (section) {
      case 'identity':
        return Boolean(
          member.fullName?.trim() &&
          member.phone_number &&
          member.phoneVerified,
        );
      case 'dateOfBirth':
        return Boolean(member.dateOfBirth);
      case 'address':
        return Boolean(member.address?.trim());
      case 'bloodGroup':
        return Boolean(member.bloodGroup);
      case 'allergies':
        return Boolean(member.allergiesConfirmedAt);
    }
  });
}

export interface PointsPolicy {
  _id: string;
  revision: number;
  migrationStartedAt?: Date;
  migratedAt?: Date;
  enabled: boolean;
  clinicalApprovals: Array<{
    pharmacyId: string;
    staffIds: string[];
    signedOffAt: Date;
    protocolVersion: string;
    signedOffBy: string;
  }>;
}

export type SuppressionReason =
  | 'migration-required'
  | 'programme-disabled'
  | 'control'
  | 'clinical-approval-required'
  | 'ineligible-check'
  | 'health-check-limit'
  | 'profile-incomplete'
  | 'profile-already-rewarded'
  | 'budget-cap';

export function budgetAllows(
  revenueUnits: number,
  issuedUnits: number,
  awardUnits: number,
): boolean {
  return (
    revenueUnits > 0 &&
    issuedUnits + awardUnits <= Math.floor((revenueUnits * 2) / 100)
  );
}
