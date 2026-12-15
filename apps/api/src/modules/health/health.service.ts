import { validateMedicineDetails } from './medicine-details.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { createHash } from 'node:crypto';

import {
  SupportTicket,
  SupportTicketDocument,
} from './support-ticket.schema.js';

import {
  MedicalRecord,
  MedicalRecordDocument,
} from './medical-record.schema.js';

import { Medicine, MedicineDocument } from './medicine.schema.js';

import { Allergy, AllergyDocument } from './allergy.schema.js';

import { RewardsService } from '../rewards/rewards.service.js';
import { MembersService } from '../identity/members.service.js';

import { Member, MemberDocument } from '../identity/member.schema.js';

import { Purchase, PurchaseDocument } from './purchase.schema.js';

import { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import { PrescriptionService } from './prescription.service.js';
import { CampaignsService } from '../campaigns/campaigns.service.js';
import { PurchaseSettlementService } from './purchase-settlement.service.js';

const NEPAL_TIME_ZONE = 'Asia/Kathmandu';

// These legacy Mixed fields contain both strings and ObjectIds. Include only
// the authenticated owner's two representations, never related account IDs.
function legacyOwner(memberId: string) {
  return {
    $in: [
      memberId,
      ...(Types.ObjectId.isValid(memberId)
        ? [new Types.ObjectId(memberId)]
        : []),
    ],
  };
}

function getNepalDayBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: NEPAL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  const day = `${values.year}-${values.month}-${values.day}`;

  const start = new Date(`${day}T00:00:00+05:45`);

  return {
    start,
    end: new Date(start.getTime() + 24 * 60 * 60 * 1000),
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prescriptions: PrescriptionService,
    @InjectModel(MedicalRecord.name)
    private readonly medicalRecordModel: Model<MedicalRecordDocument>,

    @InjectModel(Medicine.name)
    private readonly medicineModel: Model<MedicineDocument>,

    @InjectModel(Allergy.name)
    private readonly allergyModel: Model<AllergyDocument>,

    @InjectModel(SupportTicket.name)
    private readonly supportTicketModel: Model<SupportTicketDocument>,

    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    private readonly rewardsService: RewardsService,

    private readonly membersService: MembersService,

    @InjectModel(Purchase.name)
    private readonly purchaseModel: Model<PurchaseDocument>,
    @Optional() private readonly campaignsService?: CampaignsService,
    @Optional() private readonly purchaseSettlement?: PurchaseSettlementService,
  ) {}

  async getDashboardStats(pharmacyId: string) {
    const { start, end } = getNepalDayBounds();

    const dateRange = {
      $gte: start,
      $lt: end,
    };

    const [
      purchasesToday,
      newEnrollmentsToday,
      purchaseMembers,
      healthCheckMembers,
    ] = await Promise.all([
      this.purchaseModel.countDocuments({
        pharmacyId,
        purchasedAt: dateRange,
      }),

      this.memberModel.countDocuments({
        enrollmentPharmacyId: pharmacyId,
        createdAt: dateRange,
      }),

      this.purchaseModel.distinct('memberId', {
        pharmacyId,
        purchasedAt: dateRange,
      }),

      this.medicalRecordModel.distinct('memberId', {
        pharmacyId,
        type: 'health-check',
        recordDate: dateRange,
      }),
    ]);

    return {
      purchasesToday,
      newEnrollmentsToday,

      customersToday: new Set([
        ...purchaseMembers.map(String),
        ...healthCheckMembers.map(String),
      ]).size,
    };
  }

  async getDashboardActivity(pharmacyId: string) {
    const { start, end } = getNepalDayBounds();
    const dateRange = { $gte: start, $lt: end };
    const memberFields = '_id fullName mayaId phone phone_number createdAt';
    const [purchases, enrollments, healthCheckMembers] = await Promise.all([
      this.purchaseModel
        .find({ pharmacyId, purchasedAt: dateRange })
        .sort({ purchasedAt: -1, _id: -1 })
        .select(
          '_id memberId items.name items.quantity customerPaidAmount purchasedAt',
        )
        .lean(),
      this.memberModel
        .find({ enrollmentPharmacyId: pharmacyId, createdAt: dateRange })
        .sort({ createdAt: -1, _id: -1 })
        .select(memberFields)
        .lean(),
      this.medicalRecordModel.distinct('memberId', {
        pharmacyId,
        type: 'health-check',
        recordDate: dateRange,
      }),
    ]);
    const customerIds = [
      ...new Set([
        ...purchases.map((purchase) => String(purchase.memberId)),
        ...healthCheckMembers.map(String),
      ]),
    ].filter((id) => Types.ObjectId.isValid(id));
    const customers = customerIds.length
      ? await this.memberModel
          .find({ _id: { $in: customerIds } })
          .sort({ fullName: 1, _id: 1 })
          .select(memberFields)
          .lean()
      : [];
    return { purchases, enrollments, customers };
  }

  async getOverview(memberId: string) {
    const [
      records,
      medicines,
      allergies,
      recentRecords,
      rewardPoints,
      family,
      medications,
    ] = await Promise.all([
      this.medicalRecordModel.countDocuments({
        memberId: legacyOwner(memberId),
      }),

      this.medicineModel.countDocuments({
        memberId,
        status: 'active',
      }),

      this.allergyModel.countDocuments({
        memberId: legacyOwner(memberId),
      }),

      this.medicalRecordModel
        // Daily check-ins were removed; hide leftover records from activity.
        .find({
          memberId: legacyOwner(memberId),
          type: { $ne: 'check-in' },
        })
        .sort({ recordDate: -1, createdAt: -1 })
        .limit(5)
        .select('title type recordDate createdAt')
        .lean(),

      this.rewardsService.getTotalPoints(memberId),

      this.membersService.getFamily(memberId),

      this.getMedications(memberId),
    ]);

    return {
      records,
      medicines,
      allergies,
      recentActivity: recentRecords,
      rewardPoints,
      family,
      medications,
    };
  }

  async getRecords(memberId: string) {
    return this.medicalRecordModel
      .find({ memberId: legacyOwner(memberId) })
      .sort({ recordDate: -1, createdAt: -1 })
      .select(
        '_id title type notes hospitalId hospitalName doctorName systolic diastolic pulse randomBloodSugar spo2 weight diagnosticNotes prescriptionNotes extractedText extractionProvider extractionModel recordDate createdAt updatedAt',
      )
      .lean();
  }

  async getRecentHealthCheck(memberId: string) {
    const healthCheck = await this.medicalRecordModel
      .findOne({ memberId: legacyOwner(memberId), type: 'health-check' })
      .sort({ recordDate: -1, createdAt: -1 })
      .select(
        '_id memberId hospitalId hospitalName doctorName prescriptionNotes diagnosticNotes recordDate',
      )
      .lean();

    return { healthCheck: healthCheck ?? null };
  }

  async createRecord(
    memberId: string,
    data: {
      title: string;
      type?: string;
      notes?: string;
      hospitalId?: string;
      hospitalName?: string;
      doctorName?: string;
      systolic?: number;
      diastolic?: number;
      pulse?: number;
      randomBloodSugar?: number;
      spo2?: number;
      weight?: number;
      diagnosticNotes?: string;
      prescriptionNotes?: string;
      recordDate?: Date;
      staffId?: string;
      pharmacyId?: string;
      clinicalEligible?: boolean;
    },
  ) {
    const record = await this.medicalRecordModel.create({
      memberId: new Types.ObjectId(memberId),
      title: data.title,
      type: data.type,
      notes: data.notes,
      hospitalId: data.hospitalId,
      hospitalName: data.hospitalName,
      doctorName: data.doctorName,
      systolic: data.systolic,
      diastolic: data.diastolic,
      pulse: data.pulse,
      randomBloodSugar: data.randomBloodSugar,
      spo2: data.spo2,
      weight: data.weight,
      diagnosticNotes: data.diagnosticNotes,
      prescriptionNotes: data.prescriptionNotes,
      recordDate: data.recordDate,
      staffId: data.staffId,
      pharmacyId: data.pharmacyId,
      clinicalEligible: data.clinicalEligible === true,
    });
    if (data.type === 'health-check' && data.staffId) {
      await this.rewardsService.awardHealthCheck(memberId, String(record._id));
    }
    return record;
  }

  async getRewards(memberId: string) {
    return this.rewardsService.getSummary(memberId);
  }

  async getMedications(memberId: string) {
    return this.medicineModel
      .find({ memberId })
      .sort({ status: 1, refillDate: 1, name: 1 })
      .select('-memberId')
      .lean();
  }

  async createMedication(memberId: string, data: Record<string, unknown>) {
    data = validateMedicineDetails(data);
    if (!data.name) throw new BadRequestException('MEDICINE_NAME_REQUIRED');
    const medicine = await this.medicineModel.create({
      ...data,
      memberId,
      times: Array.isArray(data.times) ? data.times : [],
      refillDate: data.refillDate
        ? new Date(String(data.refillDate))
        : undefined,
      startDate: data.startDate ? new Date(String(data.startDate)) : undefined,
      endDate: data.endDate ? new Date(String(data.endDate)) : undefined,
    });

    return medicine;
  }

  async updateMedication(
    memberId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Medication not found');
    const updates = validateMedicineDetails(data);
    for (const key of ['refillDate', 'startDate', 'endDate']) {
      if (updates[key]) updates[key] = new Date(String(updates[key]));
    }

    const medicine = await this.medicineModel
      .findOneAndUpdate({ _id: id, memberId }, updates, {
        returnDocument: 'after',
        runValidators: true,
      })
      .select('-memberId')
      .lean();
    if (!medicine) throw new NotFoundException('Medication not found');
    return medicine;
  }

  async deleteMedication(memberId: string, id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Medication not found');
    const result = await this.medicineModel
      .findOneAndDelete({ _id: id, memberId })
      .exec();

    if (!result) {
      throw new NotFoundException('Medication not found');
    }

    return {
      message: 'Medication deleted successfully',
      id: result._id,
      name: result.name,
    };
  }

  async getSupportTickets(memberId: string) {
    return this.supportTicketModel
      .find({ memberId })
      .sort({ createdAt: -1 })
      .select('-memberId')
      .lean();
  }

  async createSupportTicket(
    memberId: string,
    data: {
      subject: string;
      message: string;
      category: string;
      priority?: string;
    },
  ) {
    return this.supportTicketModel.create({
      memberId,
      subject: data.subject.trim(),
      message: data.message.trim(),
      category: data.category,
      priority: data.priority ?? 'normal',
      status: 'open',
    });
  }

  async createPurchase(
    staffUser: {
      staffId: string;
      pharmacyId: string;
    },
    dto: CreatePurchaseDto,
  ) {
    const requestFingerprint = dto.checkoutKey
      ? createHash('sha256')
          .update(JSON.stringify({ ...dto, checkoutKey: undefined, quoteFingerprint: undefined,
            voucherCode: dto.voucherCode?.trim().toUpperCase(), pharmacyId: staffUser.pharmacyId }))
          .digest('hex')
      : undefined;
    const purchaseId = dto.checkoutKey
      ? createHash('sha256').update(dto.checkoutKey).digest('hex').slice(0, 24)
      : new Types.ObjectId().toString();
    if (dto.checkoutKey) {
      const previous = await this.purchaseModel.findOne({ checkoutKey: dto.checkoutKey }).lean();
      if (previous) {
        if (previous.requestFingerprint !== requestFingerprint)
          throw new ConflictException('Checkout key was already used for different purchase details');
        await this.rewardsService.award(
          dto.memberId,
          'pharmacyPurchase',
          `purchase:${String(previous._id)}`,
          previous.pointsEarned,
        );
        return {
          message: 'Purchase saved successfully',
          purchase: previous,
          reward: {
            pointsEarned: previous.pointsEarned,
            availableBalance: await this.rewardsService.getTotalPoints(dto.memberId),
          },
        };
      }
    }
    if (dto.voucherCode !== undefined && !dto.checkoutKey)
      throw new BadRequestException('checkoutKey is required when using a voucher');
    await this.purchaseSettlement?.checkVoucher(dto, dto.memberId, staffUser.pharmacyId,
      Math.round(dto.originalEligibleBill * 100),
      Math.round((dto.originalEligibleBill - (dto.standardDiscount ?? 0)) * 100));
    const resolvedItems = [];

    const review = await this.prescriptions.reviewPurchase(staffUser, dto);
    if (
      dto.standardDiscount !== undefined &&
      dto.standardDiscount > dto.originalEligibleBill
    )
      throw new BadRequestException('Invalid discount');
    if (
      dto.items.some((item) => item.lineAmount !== undefined) &&
      (dto.items.some((item) => item.lineAmount === undefined) ||
        Math.round(dto.items.reduce((sum, item) => sum + (item.lineAmount ?? 0), 0) * 100) !==
          Math.round(dto.originalEligibleBill * 100))
    )
      throw new BadRequestException('INVALID_LINE_PRICES');
    if (
      dto.pointsToRedeem !== undefined &&
      (!Number.isFinite(dto.pointsToRedeem) ||
        dto.pointsToRedeem < 0 ||
        dto.pointsToRedeem > dto.originalEligibleBill - (dto.standardDiscount ?? 0) ||
        Math.round(dto.pointsToRedeem * 100) !== dto.pointsToRedeem * 100)
    )
      throw new BadRequestException('Invalid points tender');
    if (
      (dto.pointsToRedeem ?? 0) > 0 &&
      !this.purchaseSettlement?.redemptionEnabled
    )
      throw new ServiceUnavailableException('Points redemption is disabled');
    if ((dto.pointsToRedeem ?? 0) > 0 && !dto.checkoutKey)
      throw new BadRequestException('checkoutKey is required when redeeming points');

    for (const [itemIndex, item] of dto.items.entries()) {
      const isExistingId =
        Types.ObjectId.isValid(item.medicationId) &&
        String(new Types.ObjectId(item.medicationId)) === item.medicationId;

      let medicine: any = isExistingId
        ? await this.medicineModel.findOne({
            _id: item.medicationId,
            memberId: dto.memberId,
          })
        : null;

      if (medicine) {
        const applied = Boolean(medicine.appliedPurchaseIds?.includes(purchaseId));
        const refillsRemaining =
          typeof medicine.refillsRemaining === 'number'
            ? applied
              ? medicine.refillsRemaining
              : Math.max(0, medicine.refillsRemaining - 1)
            : medicine.refillsRemaining;
        const updates = {
          frequency: item.frequency ?? medicine.frequency,
          dose: item.dose,
          duration: item.duration,
          dosage: item.dosage ?? medicine.dosage,
          form: item.form ?? medicine.form,
          status: 'active' as const,
          refillsRemaining,
        };
        if (dto.checkoutKey) {
          await this.medicineModel.updateOne(
            {
              _id: medicine._id,
              memberId: dto.memberId,
              appliedPurchaseIds: { $ne: purchaseId },
            },
            {
              $set: updates,
              $addToSet: { appliedPurchaseIds: purchaseId },
            },
          );
          if (!applied) medicine.set(updates);
        } else {
          medicine.set(updates);
          await medicine.save();
        }
      } else {
        const newMedication = {
          frequency: item.frequency,
          dose: item.dose,
          duration: item.duration,
          memberId: dto.memberId,
          name: item.name,
          dosage: item.dosage,
          form: item.form,
          quantity: item.quantity,
          status: 'active' as const,
        };
        if (dto.checkoutKey) {
          const medicationId = new Types.ObjectId(
            createHash('sha256').update(`${purchaseId}:${itemIndex}`).digest('hex').slice(0, 24),
          );
          medicine = await this.medicineModel.findOneAndUpdate(
            { _id: medicationId },
            { $setOnInsert: { ...newMedication, appliedPurchaseIds: [purchaseId] } },
            { upsert: true, returnDocument: 'after' },
          );
        } else {
          medicine = await this.medicineModel.create(newMedication);
        }
      }

      resolvedItems.push({
        frequency: item.frequency,
        dose: item.dose,
        duration: item.duration,
        prescriptionLineId: item.prescriptionLineId,
        medicationId: medicine._id.toString(),
        name: medicine.name,
        dosage: medicine.dosage,
        form: medicine.form,
        quantity: item.quantity,
        lineAmount: item.lineAmount,
      });
    }

    const originalEligibleBill = dto.originalEligibleBill;
    const standardDiscount = dto.standardDiscount ?? 0;
    if (standardDiscount > originalEligibleBill) {
      throw new Error(
        'Standard discount cannot exceed the original eligible bill',
      );
    }
    const customerPaidAmount = originalEligibleBill - standardDiscount;
    const purchasedAt = new Date();
    const eligiblePaisa = Math.round(originalEligibleBill * 100);
    const paidPaisa = Math.round(customerPaidAmount * 100);
    const decision = this.campaignsService
      ? await this.campaignsService.purchaseBenefit(
          dto.memberId,
          staffUser.pharmacyId,
          purchasedAt,
          eligiblePaisa,
          paidPaisa,
        )
      : {
          winner: 'ordinary',
          points: eligiblePaisa / 10000,
          regularPoints: eligiblePaisa / 10000,
          campaignPoints: 0,
          campaignId: undefined,
          campaignRevision: undefined,
          ruleSnapshot: undefined,
        };
    const pointsEarned = decision.points;

    const purchasePayload = {
      _id: new Types.ObjectId(purchaseId),
      prescriptionReview: review,
      memberId: dto.memberId,
      pharmacyId: staffUser.pharmacyId,
      staffId: staffUser.staffId,
      items: resolvedItems,
      totalAmount: customerPaidAmount,
      originalEligibleBill,
      standardDiscount,
      customerPaidAmount,
      pointsEarned,
      purchasedAt,
      checkoutKey: dto.checkoutKey,
      requestFingerprint,
      rewardDecision: {
        version: 1,
        winner: decision.winner,
        campaignId: decision.campaignId,
        campaignRevision: decision.campaignRevision,
        eligiblePaisa,
        paidPaisa,
        points: decision.points,
        regularPoints: decision.regularPoints,
        campaignPoints: decision.campaignPoints,
        ruleSnapshot: decision.ruleSnapshot,
      },
    };
    const purchase = this.purchaseSettlement
      ? await this.purchaseSettlement.settle(
          purchaseId,
          purchasePayload,
          dto.pointsToRedeem ?? 0,
          staffUser.staffId,
          dto,
        )
      : await this.purchaseModel.create(purchasePayload);
    if (!this.purchaseSettlement)
      await this.rewardsService.award(
        dto.memberId,
        'pharmacyPurchase',
        `purchase:${purchaseId}`,
        pointsEarned,
      );

    const availableBalance = await this.rewardsService.getTotalPoints(
      dto.memberId,
    );

    await this.prescriptions.finishReview(staffUser, review?.requestId);

    return {
      message: 'Purchase saved successfully',
      purchase,
      reward: { pointsEarned: purchase?.pointsEarned ?? pointsEarned, availableBalance },
    };
  }
}
