import type {
  CampaignInput,
  CampaignPreview,
  CampaignVoucher,
} from '@mayahealth/types/campaign';

const rank = { ordinary: 0, band: 1, multiplier: 2, voucher: 3 } as const;
export interface Benefit {
  kind: keyof typeof rank;
  id: string;
  priority: number;
  regular: bigint;
  bonus: bigint;
  discount: number;
}
type PurchaseSelection = NonNullable<CampaignPreview['checkout']> & {
  winnerCampaignId?: string;
};

// One unit is 1/10,000 point, preserving the legacy purchase rate per paisa.
const value = (b: Benefit) => b.regular + b.bonus + BigInt(b.discount) * 100n;

export function selectPurchaseBenefit(candidates: Benefit[]) {
  return [...candidates].sort((a, b) => {
    const difference = value(b) - value(a);
    if (difference) return difference > 0n ? 1 : -1;
    return (
      rank[b.kind] - rank[a.kind] ||
      b.priority - a.priority ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );
  })[0];
}

export function previewPurchase(
  input: CampaignInput,
  eligible: number,
  paid: number,
  voucher?: CampaignVoucher,
  qualifies = true,
  competing: { id: string; input: CampaignInput }[] = [],
  campaignId = '',
): PurchaseSelection {
  const base = BigInt(eligible);
  const ordinary: Benefit = {
    kind: 'ordinary',
    id: '',
    priority: 0,
    regular: base,
    bonus: 0n,
    discount: 0,
  };
  const candidates = [ordinary];
  for (const campaign of [
    ...competing,
    ...(qualifies ? [{ id: campaignId, input }] : []),
  ]) {
    const offer = {
      ...ordinary,
      id: campaign.id,
      priority: campaign.input.priority,
    };
    const { rule } = campaign.input;
    if (rule.kind === 'multiplier')
      candidates.push({
        ...offer,
        kind: 'multiplier',
        bonus: base * BigInt(rule.factor - 1),
      });
    if (rule.kind === 'band' || rule.kind === 'bands') {
      const bands = rule.kind === 'bands' ? rule.bands : [rule];
      const band = bands.find((b) => b.minPaisa <= paid && paid <= b.maxPaisa);
      if (band) {
        const total = BigInt(band.points) * 10000n;
        const regular = base < total ? base : total;
        candidates.push({
          ...offer,
          kind: 'band',
          regular,
          bonus: total - regular,
        });
      }
    }
    if (campaign.id === campaignId && rule.kind === 'voucher' && voucher) {
      const { benefit } = voucher;
      const discount =
        benefit.kind === 'percent'
          ? Math.round((paid * benefit.percent) / 100)
          : benefit.kind === 'discount'
            ? Math.min(paid, benefit.paisa)
            : 0;
      const bonus =
        benefit.kind === 'points'
          ? BigInt(benefit.points) * 10000n
          : benefit.kind === 'multiplier'
            ? base * BigInt(benefit.factor - 1)
            : 0n;
      candidates.push({
        ...offer,
        id: voucher.id,
        kind: 'voucher',
        discount,
        bonus,
        regular: rule.earnRegularPoints ? base : 0n,
      });
    }
  }
  const winner = selectPurchaseBenefit(candidates);
  const voucherCandidate = candidates.find(
    (candidate) => candidate.kind === 'voucher',
  );
  return {
    winner: winner.kind,
    winnerCampaignId: winner.kind === 'ordinary' ? undefined : winner.id,
    points: Number(winner.regular + winner.bonus) / 10000,
    regularPoints: Number(winner.regular) / 10000,
    voucherPoints: winner.kind === 'voucher' ? Number(winner.bonus) / 10000 : 0,
    discountPaisa: winner.discount,
    payablePaisa: paid - winner.discount,
    voucherCandidate: voucherCandidate
      ? {
          points:
            Number(voucherCandidate.regular + voucherCandidate.bonus) / 10000,
          discountPaisa: voucherCandidate.discount,
        }
      : undefined,
  };
}
