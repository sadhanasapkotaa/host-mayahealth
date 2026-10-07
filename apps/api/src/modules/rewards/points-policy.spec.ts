import { describe, expect, it } from '@jest/globals';
import { Types } from 'mongoose';
import { MemberSchema } from '../identity/member.schema.js';
import mongoose from 'mongoose';
import {
  budgetAllows,
  completedSections,
  expiresAfterYear,
  isControlMember,
  pointUnits,
} from './points-policy.js';
import { walletSummary } from './wallet-summary.js';
import { openingTranche } from './points-migration.js';

const now = new Date('2026-10-07T00:00:00.000Z');

describe('Maya Points policies', () => {
  it('assigns a stable 20% cohort independently of profile edits', async () => {
    const flags = Array.from({ length: 1000 }, (_, i) =>
      isControlMember(`MAYA-${i}`),
    );
    expect(flags.filter(Boolean).length).toBeGreaterThan(160);
    expect(flags.filter(Boolean).length).toBeLessThan(240);
    expect(isControlMember('MAYA-0')).toBe(isControlMember('MAYA-0'));
    const model = mongoose.model('PointsPolicyMemberUnitTest', MemberSchema);
    const member = new model({ mayaId: 'MAYA-0', fullName: 'Member' });
    await member.validate();
    expect(member.pointsControlGroup).toBe(isControlMember(member.mayaId));
    expect(member.pointsCohortVersion).toBe('sha256-mod100-v1');
    expect(model.schema.path('pointsControlGroup').options.immutable).toBe(
      true,
    );
  });

  it('requires explicit allergy confirmation and verified enrolment, but accepts Unknown blood group', () => {
    const member = {
      fullName: 'Member',
      phone_number: '9812345678',
      phoneVerified: false,
      dateOfBirth: new Date('2000-01-01'),
      address: 'Kathmandu',
      bloodGroup: 'Unknown',
    };
    expect(completedSections(member)).toEqual([
      'dateOfBirth',
      'address',
      'bloodGroup',
    ]);
    expect(
      completedSections({
        ...member,
        phoneVerified: true,
        allergiesConfirmedAt: now,
      }),
    ).toHaveLength(5);
  });

  it('uses hundredths, enforces the exact cap and blocks awards without revenue', () => {
    expect(pointUnits(4.5)).toBe(450);
    expect(() => pointUnits(-1)).toThrow();
    expect(() => pointUnits(Number.NaN)).toThrow();
    expect(budgetAllows(100000, 1000, 1000)).toBe(true);
    expect(budgetAllows(100000, 1001, 1000)).toBe(false);
    expect(budgetAllows(0, 0, 1000)).toBe(false);
  });

  it('preserves opening points without rounding or replacing source records', () => {
    expect(openingTranche(4.5, now)).toEqual({
      pointsUnits: 450,
      remainingUnits: 450,
      state: 'available',
      expiresAt: new Date('2027-10-07T00:00:00.000Z'),
      openingTrancheAt: now,
    });
    expect(() => openingTranche(4.5001, now)).toThrow('reconcile');
    expect(expiresAfterYear(new Date('2024-02-29T12:00:00.000Z'))).toEqual(
      new Date('2025-02-28T12:00:00.000Z'),
    );
  });

  it('calculates wallet states, groups the next tranche and shows negative expiry history at the exact expiry instant', () => {
    const base = {
      _id: new Types.ObjectId(),
      type: 'profile' as const,
      title: 'Profile',
      createdAt: now,
    };
    const result = walletSummary(
      [
        {
          ...base,
          _id: 'old',
          points: 4.5,
          ...openingTranche(4.5, new Date('2025-10-07T00:00:00.000Z')),
        },
        { ...base, _id: 'a', points: 20, ...openingTranche(20, now) },
        { ...base, _id: 'b', points: 10, ...openingTranche(10, now) },
        {
          ...base,
          _id: 'pending',
          points: 10,
          ...openingTranche(10, now),
          state: 'pending',
        },
        {
          ...base,
          _id: 'redeemed',
          points: 100,
          pointsUnits: 10000,
          remainingUnits: 0,
          state: 'redeemed',
        },
      ],
      now,
    );
    expect(result).toMatchObject({
      points: 30,
      available: 30,
      pending: 10,
      redeemed: 100,
      expired: 4.5,
      nextExpiry: { points: 30, expiresAt: '2027-10-07T00:00:00.000Z' },
    });
    expect(result.activities.find((row) => row.type === 'expiry')?.points).toBe(
      -4.5,
    );
    expect(walletSummary([{ ...base, points: 4.5 }], now).available).toBe(4.5);
  });
});
