import {
  BadRequestException,
  Body,
  Controller,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ArrayMinSize, IsArray, IsInt, IsUUID, Min } from 'class-validator';
import { createHash } from 'node:crypto';
import { Model } from 'mongoose';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { Purchase } from './purchase.schema.js';

class ConfirmedReturnDto {
  @IsUUID('4') returnId: string;
}
class ConfirmedPartialReturnDto extends ConfirmedReturnDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(0, { each: true })
  cumulativeReturnedQuantities: number[];
}

@Controller('health/purchases')
@UseGuards(StaffJwtGuard)
export class PurchaseReturnController {
  constructor(
    @InjectModel(Purchase.name) private readonly purchases: Model<Purchase>,
    private readonly wallet: WalletService,
  ) {}

  @Post(':id/confirmed-full-return')
  async fullReturn(
    @Param('id') id: string,
    @Body() dto: ConfirmedReturnDto,
    @Req() req: { user: StaffAuthUser },
  ) {
    if (req.user.role !== 'admin') throw new ForbiddenException();
    if (!/^[a-f0-9]{24}$/.test(id))
      throw new BadRequestException('Invalid purchase ID');
    const purchase = await this.purchases
      .findOne({ _id: id, pharmacyId: req.user.pharmacyId })
      .select('items memberId pointsEarned')
      .lean();
    if (!purchase) throw new NotFoundException('Purchase not found');
    const purchaseItems = purchase.items ?? [];
    if (!purchaseItems.every((item) => Number.isFinite(item.lineAmount))) {
      const entry = await this.wallet.recordReturn(
        purchase.memberId,
        id,
        dto.returnId,
        'full',
        'full',
        req.user.staffId,
        purchase.pointsEarned,
      );
      return { returnId: dto.returnId, purchaseId: id, recordedAt: entry.at };
    }
    return this.partialReturn(
      id,
      { returnId: dto.returnId, cumulativeReturnedQuantities: purchaseItems.map((item) => item.quantity ?? 1) },
      req,
    );
  }

  @Post(':id/confirmed-partial-return')
  async partialReturn(
    @Param('id') id: string,
    @Body() dto: ConfirmedPartialReturnDto,
    @Req() req: { user: StaffAuthUser },
  ) {
    if (req.user.role !== 'admin') throw new ForbiddenException();
    if (!/^[a-f0-9]{24}$/.test(id))
      throw new BadRequestException('Invalid purchase ID');
    const purchase = await this.purchases
      .findOne({ _id: id, pharmacyId: req.user.pharmacyId })
      .lean();
    if (!purchase) throw new NotFoundException('Purchase not found');
    const items = purchase.items ?? [];
    const quantities = dto.cumulativeReturnedQuantities;
    if (
      !Array.isArray(quantities) ||
      quantities.length !== items.length ||
      items.some((item, index) =>
        !Number.isFinite(item.lineAmount) ||
        !Number.isInteger(item.quantity ?? 1) ||
        !Number.isInteger(quantities[index]) ||
        quantities[index] < 0 ||
        quantities[index] > (item.quantity ?? 1),
      )
    )
      throw new BadRequestException('Original line prices and return quantities are required');
    const fingerprint = createHash('sha256').update(JSON.stringify(quantities)).digest('hex');
    const current = purchase.returnSettlement;
    const previousReturn = purchase.returnHistory?.find((row) => row.returnId === dto.returnId);
    if (previousReturn) {
      if (previousReturn.fingerprint !== fingerprint)
        throw new ConflictException('Return ID was reused with different quantities');
      return { returnId: dto.returnId, purchaseId: id, recordedAt: previousReturn.recordedAt,
        cashRefundPaisa: previousReturn.cashRefundPaisa };
    }
    if (current?.status === 'pending' && current.returnId !== dto.returnId)
      throw new ConflictException('Another confirmed return is being settled');
    if (current?.returnId === dto.returnId && current.fingerprint !== fingerprint)
      throw new ConflictException('Return ID was reused with different quantities');
    if (current?.status === 'complete' && current.returnId === dto.returnId)
      return { returnId: dto.returnId, purchaseId: id, status: 'complete' };
    if (quantities.some((quantity, index) => quantity < (purchase.returnedQuantities?.[index] ?? 0)))
      throw new BadRequestException('Cumulative returned quantities cannot decrease');
    if (
      quantities.every((quantity, index) =>
        quantity === (purchase.returnedQuantities?.[index] ?? 0),
      )
    )
      throw new BadRequestException('Return quantities must include a new returned item');
    const originalPaisa = items.reduce((sum, item) => sum + Math.round(item.lineAmount! * 100), 0);
    if (originalPaisa !== Math.round(purchase.originalEligibleBill * 100))
      throw new BadRequestException('Original line prices do not match the purchase');
    const lock = await this.purchases.findOneAndUpdate(
      {
        _id: id,
        ...(current ? {
          'returnSettlement.returnId': current.returnId,
          'returnSettlement.status': current.status,
          'returnSettlement.fingerprint': current.fingerprint,
        } : { returnSettlement: { $exists: false } }),
      },
      { $set: { returnSettlement: { returnId: dto.returnId, fingerprint, status: 'pending' } } },
      { returnDocument: 'after' },
    );
    if (!lock) throw new ConflictException('Another confirmed return is being settled');
    const retainedGrossPaisa = items.reduce((sum, item, index) => {
      const quantity = item.quantity ?? 1;
      const retained = quantity - quantities[index];
      return sum + Math.round((item.lineAmount! * 100 * retained) / quantity);
    }, 0);
    const standardDiscountPaisa = Math.round((purchase.standardDiscount ?? 0) * 100);
    const retainedDiscountPaisa = originalPaisa
      ? Math.round((standardDiscountPaisa * retainedGrossPaisa) / originalPaisa)
      : 0;
    const retainedBeforeVoucher = Math.max(0, retainedGrossPaisa - retainedDiscountPaisa);
    const originalBeforeVoucher = originalPaisa - standardDiscountPaisa;
    const retainedVoucherDiscount = originalBeforeVoucher
      ? Math.round((purchase.rewardDecision?.discountPaisa ?? 0) * retainedBeforeVoucher / originalBeforeVoucher)
      : 0;
    const retainedPaidPaisa = retainedBeforeVoucher - retainedVoucherDiscount;
    const basePoints = retainedGrossPaisa / 10000;
    const decision = purchase.rewardDecision as
      | { winner?: string; ruleSnapshot?: { kind?: string; factor?: number; points?: number; minPaisa?: number; maxPaisa?: number; bands?: { minPaisa: number; maxPaisa: number; points: number }[] } }
      | undefined;
    let retainedPoints = basePoints;
    if (decision?.winner === 'multiplier' && decision.ruleSnapshot?.kind === 'multiplier')
      retainedPoints = basePoints * (decision.ruleSnapshot.factor ?? 1);
    if (decision?.winner === 'band' && decision.ruleSnapshot) {
      const rule = decision.ruleSnapshot;
      const bands = rule.kind === 'bands' ? rule.bands ?? [] : rule.kind === 'band' ? [{ minPaisa: rule.minPaisa ?? 0, maxPaisa: rule.maxPaisa ?? 0, points: rule.points ?? 0 }] : [];
      const winningBand = bands.find((band) => band.minPaisa <= retainedPaidPaisa && retainedPaidPaisa <= band.maxPaisa);
      if (winningBand) retainedPoints = winningBand.points;
    }
    const benefit = purchase.rewardDecision?.voucherBenefit;
    if (benefit) {
      retainedPoints = purchase.rewardDecision?.earnRegularPoints ? basePoints : 0;
      if (benefit.kind === 'points' && retainedGrossPaisa > 0) retainedPoints += benefit.points ?? 0;
      if (benefit.kind === 'multiplier') retainedPoints += basePoints * ((benefit.factor ?? 1) - 1);
    }
    if (items.every((item, index) => quantities[index] === (item.quantity ?? 1))) retainedPoints = 0;
    const earnedLoss = Math.round(Math.max(
      purchase.returnHistory?.at(-1)?.earnedLoss ?? 0,
      (purchase.pointsEarned ?? 0) - retainedPoints, 0,
    ) * 10000) / 10000;
    const originalPaidPaisa = Math.round(purchase.customerPaidAmount * 100);
    const refundedPrice = Math.max(0, originalPaidPaisa - retainedPaidPaisa);
    const refundedTender = originalPaidPaisa
      ? Number((BigInt(Math.round((purchase.pointsSpent ?? 0) * 100)) * BigInt(refundedPrice)) / BigInt(originalPaidPaisa)) / 100
      : 0;
    const cashRefundPaisa = refundedPrice - Math.round(refundedTender * 100);
    const entry = await this.wallet.recordReturn(
      purchase.memberId,
      id,
      dto.returnId,
      earnedLoss,
      refundedTender,
      req.user.staffId,
      purchase.pointsEarned ?? 0,
    );
    await this.purchases.updateOne(
      { _id: id, 'returnSettlement.returnId': dto.returnId, 'returnSettlement.status': 'pending' },
      {
        $set: {
          returnedQuantities: quantities,
          returnSettlement: { returnId: dto.returnId, fingerprint, status: 'complete' },
        },
        $push: { returnHistory: { returnId: dto.returnId, fingerprint, earnedLoss, pointsRefunded: refundedTender, cashRefundPaisa, recordedAt: entry.at } },
      },
    );
    return { returnId: dto.returnId, purchaseId: id, recordedAt: entry.at, retainedPoints, cashRefundPaisa };
  }
}
