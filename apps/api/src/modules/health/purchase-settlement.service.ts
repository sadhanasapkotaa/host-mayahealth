import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RewardsService } from '../rewards/rewards.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { Purchase } from './purchase.schema.js';

@Injectable()
export class PurchaseSettlementService {
  constructor(
    @InjectModel(Purchase.name) private readonly purchases: Model<Purchase>,
    private readonly rewards: RewardsService,
    private readonly wallet: WalletService,
  ) {}

  get redemptionEnabled() {
    return this.wallet.enabled;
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
      if ((existing.pointsSpent ?? 0) !== pointsToRedeem)
        throw new BadRequestException('Purchase settlement already used different points');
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
      await this.rewards.award(
        payload.memberId,
        'pharmacyPurchase',
        `purchase:${purchaseId}`,
        payload.pointsEarned,
      );
      return this.purchases.findById(purchaseId).lean();
    }

    if (pointsToRedeem > 0)
      await this.wallet.hold(
        payload.memberId,
        purchaseId,
        pointsToRedeem,
        new Date(Date.now() + 10 * 60 * 1000),
        actor,
      );
    const session = await this.purchases.db.startSession();
    try {
      await session.withTransaction(async () => {
        await this.purchases.updateOne(
          { _id: purchaseId },
          {
            $setOnInsert: {
              ...purchaseFields,
              pointsSpent: pointsToRedeem,
              cashPaidAmount: payload.customerPaidAmount - pointsToRedeem,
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
      if (pointsToRedeem > 0) {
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
}
