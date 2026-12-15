import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RewardsService } from '../rewards/rewards.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { Purchase } from './purchase.schema.js';
import { CampaignsService } from '../campaigns/campaigns.service.js';

export type VoucherCheckout = { voucherCode?: string; quoteFingerprint?: string };

@Injectable()
export class PurchaseSettlementService {
  constructor(
    @InjectModel(Purchase.name) private readonly purchases: Model<Purchase>,
    private readonly rewards: RewardsService,
    private readonly wallet: WalletService,
    private readonly campaigns: CampaignsService,
  ) {}

  get redemptionEnabled() {
    return this.wallet.enabled;
  }

  async quote(memberId: string, pharmacyId: string, eligiblePaisa: number, paidPaisa: number, code?: string) {
    if (code !== undefined && (typeof code !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(code.trim())))
      throw new BadRequestException('Enter one voucher code');
    const quote = await this.campaigns.purchaseBenefit(memberId, pharmacyId, new Date(), eligiblePaisa, paidPaisa, code);
    return { ...quote, voucherAvailable: this.wallet.enabled && quote.voucherAvailable };
  }

  async checkVoucher(input: VoucherCheckout, memberId: string, pharmacyId: string, eligiblePaisa: number, paidPaisa: number) {
    if (input.voucherCode === undefined) return;
    if (!this.wallet.enabled) throw new ServiceUnavailableException('Voucher checkout is disabled');
    const quote = await this.quote(memberId, pharmacyId, eligiblePaisa, paidPaisa, input.voucherCode);
    this.confirmQuote(input, quote);
  }

  private confirmQuote(input: VoucherCheckout, quote: Awaited<ReturnType<CampaignsService['purchaseBenefit']>>) {
    if (!quote.voucherEligible || input.quoteFingerprint !== quote.quoteFingerprint)
      throw new ConflictException({ message: 'pharmacist-purchase:voucher_recheck', quote });
  }

  async settle(
    purchaseId: string,
    payload: Record<string, unknown> & {
      memberId: string;
      pointsEarned: number;
      customerPaidAmount: number;
    },
    pointsToRedeem: number,
    actor: string,
    input: VoucherCheckout = {},
  ) {
    if (!Types.ObjectId.isValid(purchaseId))
      throw new BadRequestException('Invalid purchase ID');
    if (
      !Number.isFinite(pointsToRedeem) ||
      pointsToRedeem < 0 ||
      pointsToRedeem > payload.customerPaidAmount ||
      Math.round(pointsToRedeem * 100) !== pointsToRedeem * 100
    )
      throw new BadRequestException('Invalid points tender');
    if (pointsToRedeem > 0 && !this.wallet.enabled)
      throw new ServiceUnavailableException('Points redemption is disabled');
    const purchaseFields = { ...payload };
    delete purchaseFields._id;

    const existing = await this.purchases.findById(purchaseId).lean();
    if (existing) {
      this.assertSame(existing, payload, pointsToRedeem);
      await this.rewards.award(
        existing.memberId,
        'pharmacyPurchase',
        `purchase:${purchaseId}`,
        existing.pointsEarned,
      );
      return existing;
    }

    if (!this.wallet.enabled) {
      await this.purchases.updateOne(
        { _id: purchaseId },
        { $setOnInsert: { ...purchaseFields, pointsSpent: 0, cashPaidAmount: payload.customerPaidAmount } },
        { upsert: true },
      );
      const saved = await this.purchases.findById(purchaseId).lean().orFail();
      this.assertSame(saved, payload, pointsToRedeem);
      await this.rewards.award(
        saved.memberId,
        'pharmacyPurchase',
        `purchase:${purchaseId}`,
        saved.pointsEarned,
      );
      return saved;
    }

    if (pointsToRedeem > 0)
      await this.wallet.hold(
        payload.memberId,
        purchaseId,
        pointsToRedeem,
        new Date(Date.now() + 10 * 60 * 1000),
        actor,
        true,
      );
    const session = await this.purchases.db.startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await this.purchases.findById(purchaseId).session(session).lean();
        if (existing) {
          this.assertSame(existing, payload, pointsToRedeem);
          return;
        }
        let fields = purchaseFields;
        let payable = payload.customerPaidAmount;
        if (input.voucherCode !== undefined) {
          const eligiblePaisa = Math.round(Number(payload.originalEligibleBill) * 100);
          const paidPaisa = Math.round(payable * 100);
          const quote = await this.campaigns.purchaseBenefit(
            payload.memberId, String(payload.pharmacyId), new Date(), eligiblePaisa,
            paidPaisa, input.voucherCode, session,
          );
          this.confirmQuote(input, quote);
          payable = quote.payablePaisa / 100;
          if (pointsToRedeem > payable) throw new BadRequestException('Points exceed the discounted total');
          await this.campaigns.redeemVoucher(purchaseId, payload.memberId, quote, session);
          const { quoteFingerprint, voucherAvailable, voucherEligible, remainingUses, reason, ...decision } = quote;
          fields = { ...fields, pointsEarned: quote.points, totalAmount: payable,
            customerPaidAmount: payable, rewardDecision: { ...decision, version: 1, eligiblePaisa, paidPaisa } };
        }
        await this.purchases.updateOne(
          { _id: purchaseId },
          {
            $setOnInsert: {
              ...fields,
              pointsSpent: pointsToRedeem,
              cashPaidAmount: Math.round((payable - pointsToRedeem) * 100) / 100,
            },
          },
          { upsert: true, session },
        );
        const saved = await this.purchases.findById(purchaseId).session(session).lean();
        if (!saved) throw new Error('Purchase settlement was not persisted');
        await this.rewards.awardPurchaseInSession(
          saved.memberId,
          `purchase:${purchaseId}`,
          saved.pointsEarned,
          session,
          saved.rewardDecision,
        );
        if (pointsToRedeem > 0)
          await this.wallet.captureConfirmedOrder(
            saved.memberId,
            purchaseId,
            actor,
            session,
          );
      });
      return this.purchases.findById(purchaseId).lean();
    } catch (error) {
      const committed = await this.purchases.findById(purchaseId).lean();
      if (committed) {
        this.assertSame(committed, payload, pointsToRedeem);
        return committed;
      }
      if (pointsToRedeem > 0 && !(error instanceof ConflictException)) {
        try {
          await this.wallet.releaseHold(payload.memberId, purchaseId, actor);
        } catch {
          // A completed capture is terminal; only an open hold can be released.
        }
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  private assertSame(existing: Purchase, payload: Record<string, unknown>, points: number) {
    if (existing.memberId !== payload.memberId || existing.pharmacyId !== payload.pharmacyId ||
        existing.requestFingerprint !== payload.requestFingerprint || (existing.pointsSpent ?? 0) !== points)
      throw new ConflictException('Checkout key was already used for different purchase details');
  }
}
