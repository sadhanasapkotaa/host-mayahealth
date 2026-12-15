import {
  medicineFields,
  supplementalFields,
  validateMedicineDetails,
} from './medicine-details.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { createHash } from 'node:crypto';
import type {
  CreateVisit,
  VisitItem,
} from '@mayahealth/types/visit';
import { PrescriptionService } from './prescription.service.js';
import { RewardsService } from '../rewards/rewards.service.js';
import { Member } from '../identity/member.schema.js';
import { Medicine } from './medicine.schema.js';
import { Purchase } from './purchase.schema.js';
import { CampaignsService } from '../campaigns/campaigns.service.js';
import { PurchaseSettlementService, type VoucherCheckout } from './purchase-settlement.service.js';

@Injectable()
export class VisitService {
  constructor(
    @InjectModel('Visit') private readonly visits: Model<any>,
    @InjectModel(Member.name) private readonly members: Model<any>,
    @InjectModel(Medicine.name) private readonly medicines: Model<any>,
    @InjectModel(Purchase.name) private readonly purchases: Model<any>,
    private readonly prescriptions: PrescriptionService,
    private readonly rewards: RewardsService,
    @Optional() private readonly campaigns?: CampaignsService,
    @Optional() private readonly settlement?: PurchaseSettlementService,
  ) {}

  async customer(memberId: string) {
    if (!Types.ObjectId.isValid(memberId))
      throw new BadRequestException('INVALID_CUSTOMER');
    const member = await this.members
      .findOne({ _id: memberId, isActive: true })
      .select('fullName mayaId phoneVerified')
      .lean();
    if (!member) throw new BadRequestException('ACTIVE_CUSTOMER_REQUIRED');
    return {
      member,
      medications: await this.medicines.find({ memberId }).lean(),
      purchases: await this.purchases
        .find({ memberId })
        .sort({ purchasedAt: -1 })
        .lean(),
    };
  }

  async save(
    staffUser: { staffId: string; pharmacyId: string },
    dto: CreateVisit & VoucherCheckout & { pointsToRedeem?: number; lineAmounts?: number[] },
  ) {
    const actor = {
      staffId: staffUser.staffId,
      pharmacyId: staffUser.pharmacyId,
    };
    if (
      !dto ||
      typeof dto.clientVisitId !== 'string' ||
      !dto.clientVisitId.trim() ||
      dto.clientVisitId.length > 128 ||
      !Types.ObjectId.isValid(dto.memberId) ||
      typeof dto.totalPrice !== 'number' ||
      !Number.isFinite(dto.totalPrice) ||
      dto.totalPrice < 0 ||
      !Number.isSafeInteger(Math.round(dto.totalPrice * 100)) ||
      dto.totalPrice !== Number(dto.totalPrice.toFixed(2)) ||
      (dto.pointsToRedeem !== undefined &&
        (!Number.isFinite(dto.pointsToRedeem) ||
          dto.pointsToRedeem < 0 ||
          dto.pointsToRedeem > dto.totalPrice ||
          Math.round(dto.pointsToRedeem * 100) !== dto.pointsToRedeem * 100)) ||
      !Array.isArray(dto.items)
    )
      throw new BadRequestException('INVALID_VISIT');
    if (!(await this.members.exists({ _id: dto.memberId, isActive: true })))
      throw new BadRequestException('ACTIVE_CUSTOMER_REQUIRED');
    if (
      (dto.pointsToRedeem ?? 0) > 0 &&
      !this.settlement?.redemptionEnabled
    )
      throw new ServiceUnavailableException('Points redemption is disabled');
    const key = { ...actor, clientVisitId: dto.clientVisitId };
    const fingerprint = createHash('sha256')
      .update(JSON.stringify({ ...dto, voucherCode: undefined, quoteFingerprint: undefined }))
      .digest('hex');
    let visit = await this.visits.findOne(key).lean();
    if (!visit?.complete && !(visit && await this.purchases.exists({ _id: visit.purchaseId })))
      await this.settlement?.checkVoucher(dto, dto.memberId, actor.pharmacyId,
        Math.round(dto.totalPrice * 100), Math.round(dto.totalPrice * 100));
    if (!visit) {
      for (const item of dto.items) {
        if (
          !item ||
          typeof item.name !== 'string' ||
          !item.name.trim() ||
          item.prescriptionLineId ||
          (item.refillsRemaining !== undefined &&
            (!Number.isSafeInteger(item.refillsRemaining) ||
              item.refillsRemaining < 0)) ||
          (item.quantity !== undefined &&
            (!Number.isSafeInteger(item.quantity) || item.quantity < 1))
        )
          throw new BadRequestException('INVALID_MEDICINE');
        for (const field of [
          'dosage',
          'form',
          'dose',
          'frequency',
          'duration',
        ] as const)
          if (item[field] !== undefined && typeof item[field] !== 'string')
            throw new BadRequestException('INVALID_MEDICINE');
      }
      if (!dto.items.length && !dto.extractionReview)
        throw new BadRequestException('AT_LEAST_ONE_MEDICINE_REQUIRED');
      const prepared = await this.prescriptions.prepareVisit(actor, dto);
      const manualItems = dto.items.map((item) => ({
        ...validateMedicineDetails(item),
        medicationId: item.medicationId,
        name: item.name.trim(),
        dosage: item.dosage,
        form: item.form,
        dose: item.dose,
        frequency: item.frequency,
        duration: item.duration,
        quantity: item.quantity,
        refillsRemaining: item.refillsRemaining,
      }));
      const extras = dto.medicineDetails ?? {};
      if (!extras || typeof extras !== 'object' || Array.isArray(extras))
        throw new BadRequestException('INVALID_MEDICINE');
      const lineIds = new Set(
        prepared.items.map((item) => item.prescriptionLineId),
      );
      for (const [lineId, details] of Object.entries(extras)) {
        if (
          !lineIds.has(lineId) ||
          !details ||
          typeof details !== 'object' ||
          Object.keys(details).some(
            (key) => !supplementalFields.includes(key as any),
          )
        )
          throw new BadRequestException('INVALID_MEDICINE');
        validateMedicineDetails(details, supplementalFields);
      }
      const included: VisitItem[] = [
        ...manualItems,
        ...prepared.items.map((item) => ({
          ...item,
          ...validateMedicineDetails(
            extras[item.prescriptionLineId!] ?? {},
            supplementalFields,
          ),
        })),
      ];
      if (!included.length)
        throw new BadRequestException('AT_LEAST_ONE_MEDICINE_REQUIRED');
      if (
        dto.lineAmounts &&
        (dto.lineAmounts.length !== included.length ||
          dto.lineAmounts.some((amount) => !Number.isFinite(amount) || amount < 0) ||
          Math.round(dto.lineAmounts.reduce((sum, amount) => sum + amount, 0) * 100) !==
            Math.round(dto.totalPrice * 100))
      )
        throw new BadRequestException('INVALID_LINE_PRICES');
      const items = [];
      for (const [lineIndex, item] of included.entries()) {
        let medicationId: string | undefined;
        if (item.medicationId) {
          if (
            !Types.ObjectId.isValid(item.medicationId) ||
            !(await this.medicines.exists({
              _id: item.medicationId,
              memberId: dto.memberId,
            }))
          )
            throw new BadRequestException('INVALID_CUSTOMER_MEDICINE');
          medicationId = item.medicationId;
        } else if (item.prescriptionLineId) {
          const matches = await this.medicines
            .find({
              memberId: dto.memberId,
              name: item.name,
              dosage: item.dosage ?? null,
              form: item.form ?? null,
            })
            .limit(2)
            .lean();
          if (matches.length === 1) medicationId = String(matches[0]._id);
        }
        items.push({
          ...item,
          lineAmount: dto.lineAmounts?.[lineIndex],
          medicationId: medicationId ?? String(new Types.ObjectId()),
          create: !medicationId,
        });
      }
      try {
        visit = await this.visits
          .findOneAndUpdate(
            key,
            {
              $setOnInsert: {
                ...key,
                fingerprint,
                memberId: dto.memberId,
                totalPrice: dto.totalPrice,
                items,
                review: prepared.review,
                audit: prepared.audit,
                purchaseId: String(new Types.ObjectId()),
                complete: false,
              },
            },
            { upsert: true, returnDocument: 'after' },
          )
          .lean();
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        visit = await this.visits.findOne(key).lean();
      }
    }
    if (visit.fingerprint !== fingerprint)
      throw new ConflictException(
        'VISIT_ALREADY_STARTED_WITH_DIFFERENT_DETAILS',
      );
    if (!visit.complete) {
      for (const item of visit.items) {
        if (!item.create) {
          const details = Object.fromEntries(
            medicineFields
              .filter((field) => field !== 'status')
              .filter((field) => item[field] !== undefined)
              .map((field) => [field, item[field]]),
          );
          if (Object.keys(details).length) {
            await this.medicines.updateOne(
              {
                _id: item.medicationId,
                memberId: new Types.ObjectId(visit.memberId),
              },
              { $set: details },
            );
          }
          continue;
        }
        const {
          medicationId,
          create: _create,
          prescriptionLineId: _line,
          ...medicine
        } = item;
        await this.medicines.updateOne(
          { _id: medicationId },
          {
            $setOnInsert: {
              ...Object.fromEntries(
                Object.entries(medicine).filter(([, value]) => value != null),
              ),
              memberId: new Types.ObjectId(visit.memberId),
              times: item.times ?? [],
              status: 'active',
            },
          },
          { upsert: true },
        );
      }
      await this.prescriptions.persistVisitAudit(
        actor,
        String(visit._id),
        visit.audit,
      );
      const purchasedAt = new Date();
      const existingPurchase = await this.purchases.findById(visit.purchaseId).lean();
      const eligiblePaisa = Math.round(visit.totalPrice * 100);
      const decision = existingPurchase?.rewardDecision ??
        (this.campaigns ? await this.campaigns.purchaseBenefit(
          visit.memberId,
          actor.pharmacyId,
          existingPurchase?.purchasedAt ?? purchasedAt,
          eligiblePaisa,
          eligiblePaisa,
        ) : {
          winner: 'ordinary',
          points: eligiblePaisa / 10000,
          regularPoints: eligiblePaisa / 10000,
          campaignPoints: 0,
          ruleSnapshot: undefined,
        });
      const rewardDecision = {
        version: 1,
        winner: decision.winner,
        campaignId: decision.campaignId,
        campaignRevision: decision.campaignRevision,
        eligiblePaisa,
        paidPaisa: eligiblePaisa,
        points: decision.points,
        regularPoints: decision.regularPoints,
        campaignPoints: decision.campaignPoints,
        ruleSnapshot: decision.ruleSnapshot,
      };
      const purchasePayload = {
            visitId: String(visit._id),
            memberId: visit.memberId,
            ...actor,
            items: visit.items.map((item: Record<string, unknown>) =>
              Object.fromEntries(
                Object.entries(item).filter(
                  ([field, value]) => field !== 'create' && value != null,
                ),
              ),
            ),
            prescriptionReview: visit.review,
            totalAmount: visit.totalPrice,
            originalEligibleBill: visit.totalPrice,
            standardDiscount: 0,
            customerPaidAmount: visit.totalPrice,
            pointsEarned: decision.points,
            purchasedAt: existingPurchase?.purchasedAt ?? purchasedAt,
            rewardDecision,
            requestFingerprint: dto.voucherCode?.trim().toUpperCase(),
          };
      if (this.settlement) {
        await this.settlement.settle(
          String(visit.purchaseId),
          purchasePayload,
          dto.pointsToRedeem ?? 0,
          actor.staffId,
          dto,
        );
      } else {
        await this.purchases.updateOne(
          { _id: visit.purchaseId },
          { $setOnInsert: purchasePayload },
          { upsert: true },
        );
        if (!existingPurchase?.rewardDecision)
          await this.purchases.updateOne(
            { _id: visit.purchaseId, rewardDecision: { $exists: false } },
            { $set: { rewardDecision, pointsEarned: decision.points } },
          );
        await this.rewards.award(
          visit.memberId,
          'pharmacyPurchase',
          `purchase:${visit.purchaseId}`,
          decision.points,
        );
      }
      await this.prescriptions.finishReview(actor, visit.review?.requestId);
      await this.visits.updateOne(
        { _id: visit._id },
        { $set: { complete: true } },
      );
    }
    const settledPurchase = await this.purchases.findById(visit.purchaseId).lean();
    if (settledPurchase?.requestFingerprint !== dto.voucherCode?.trim().toUpperCase())
      throw new ConflictException('Visit already completed with a different voucher');
    return {
      message: 'Visit saved',
      visitId: String(visit._id),
      medicineCount: visit.items.length,
      totalPrice: visit.totalPrice,
      purchase: settledPurchase,
      reward: {
        pointsEarned: settledPurchase?.pointsEarned ?? visit.totalPrice / 100,
        pointsSpent: settledPurchase?.pointsSpent ?? 0,
        availableBalance: await this.rewards.getTotalPoints(visit.memberId),
      },
    };
  }
}
