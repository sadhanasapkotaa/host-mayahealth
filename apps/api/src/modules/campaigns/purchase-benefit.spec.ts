import {
  campaignInput,
  type CampaignInput,
  type CampaignVoucher,
} from '@mayahealth/types/campaign';
import { previewPurchase } from './purchase-benefit.js';
import { nepalWindow, within } from './campaign-policy.js';

const dates = { from: '2026-01-01', through: '2026-12-31' };
const campaign = (rule: CampaignInput['rule']): CampaignInput => ({
  title: { en: 'Offer', ne: 'Offer' },
  terms: { en: 'Terms', ne: 'Terms' },
  display: dates,
  earning: dates,
  visibility: { mayaIds: [], organizationIds: [] },
  priority: 0,
  pharmacyIds: [],
  rule,
});
const voucher: CampaignVoucher = {
  id: '48f1568d-b9d6-4e4b-8c81-5c70bd4cb004',
  code: 'TEST10',
  organizationScope: 'inherit',
  organizationIds: [],
  pharmacyIds: [],
  benefit: { kind: 'points', points: 10 },
};

describe('Phase 2B campaign previews', () => {
  it('keeps the final day inclusive by default and accepts explicit Nepal times', () => {
    const date = '2026-12-17';
    const window = nepalWindow({ from: date, through: date });
    expect(window.end.toISOString()).toBe('2026-12-17T18:15:00.000Z');
    const timed = { from: date, through: date, fromTime: '09:30', throughTime: '18:15' };
    expect(within(new Date('2026-12-17T03:45:00.000Z'), nepalWindow(timed))).toBe(true);
    expect(within(new Date('2026-12-17T12:30:00.000Z'), nepalWindow(timed))).toBe(false);
    const input = campaign({ kind: 'multiplier', factor: 2 });
    expect(campaignInput.safeParse({ ...input, earning: timed }).success).toBe(true);
    expect(campaignInput.safeParse({ ...input, earning: { ...timed, throughTime: '09:00' } }).success).toBe(false);
  });
  it('rejects inclusive overlap and compares bands at exact paisa boundaries', () => {
    const first = { minPaisa: 20000, maxPaisa: 29999, points: 5 };
    const second = { minPaisa: 30000, maxPaisa: 50000, points: 10 };
    const input = campaign({ kind: 'bands', bands: [first, second] });
    expect(campaignInput.safeParse(input).success).toBe(true);
    expect(
      campaignInput.safeParse(
        campaign({
          kind: 'bands',
          bands: [{ ...first, maxPaisa: 30000 }, second],
        }),
      ).success,
    ).toBe(false);
    expect(
      [19999, 20000, 29999, 30000, 50000, 50001].map(
        (paid) => previewPurchase(input, paid, paid).points,
      ),
    ).toEqual([1.9999, 5, 5, 10, 10, 5.0001]);
  });

  it('chooses the highest benefit, with priority by kind only on a tie', () => {
    const input = campaign({
      kind: 'voucher',
      earnRegularPoints: false,
      vouchers: [voucher],
    });
    const multiplier = {
      id: 'multiplier',
      input: campaign({ kind: 'multiplier', factor: 10 }),
    };
    const band = {
      id: 'band',
      input: campaign({
        kind: 'bands',
        bands: [{ minPaisa: 50000, maxPaisa: 50000, points: 100 }],
      }),
    };
    expect(
      previewPurchase(input, 50000, 50000, voucher, true, [multiplier]),
    ).toMatchObject({ winner: 'multiplier', points: 50 });
    expect(
      previewPurchase(input, 50000, 50000, voucher, true, [multiplier, band]),
    ).toMatchObject({
      winner: 'band',
      points: 100,
      voucherCandidate: { points: 10 },
    });
    expect(
      previewPurchase(input, 10000, 10000, voucher, true, [multiplier]),
    ).toMatchObject({ winner: 'voucher', points: 10 });
  });

  it('normalizes voucher codes, caps discounts and applies the regular-points switch', () => {
    const discount: CampaignVoucher = {
      ...voucher,
      code: '  500off  ',
      benefit: { kind: 'discount', paisa: 50000 },
    };
    const rule = {
      kind: 'voucher',
      earnRegularPoints: false,
      vouchers: [discount],
    } as const;
    const input = campaign({ ...rule, vouchers: [discount] });
    expect(campaignInput.parse(input).rule).toMatchObject({
      vouchers: [{ code: '500OFF' }],
    });
    expect(previewPurchase(input, 35000, 35000, discount)).toMatchObject({
      points: 0,
      discountPaisa: 35000,
      payablePaisa: 0,
    });
    expect(
      previewPurchase(
        campaign({ ...rule, earnRegularPoints: true, vouchers: [discount] }),
        35000,
        35000,
        discount,
      ),
    ).toMatchObject({ points: 3.5, discountPaisa: 35000, payablePaisa: 0 });
  });
});
