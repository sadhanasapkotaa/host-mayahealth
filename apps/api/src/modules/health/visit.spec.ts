import { VitalsService } from '../identity/vitals.service.js';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { MedicationOcrService } from './medication-ocr.service.js';
import { StaffJwtStrategy } from '../staff/staff-jwt.strategy.js';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import mongoose, { Model, Types } from 'mongoose';
import { VisitService } from './visit.service.js';
import { VisitSchema } from './visit.schema.js';
import { MedicineSchema } from './medicine.schema.js';
import { PurchaseSchema } from './purchase.schema.js';
import { MemberSchema } from '../identity/member.schema.js';
import { RewardSchema } from '../rewards/reward.schema.js';
import { RewardsService } from '../rewards/rewards.service.js';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionCatalogService } from './prescription-catalog.service.js';
import {
  ExtractionDraftSchema,
  CorrectionAuditSchema,
  ExtractionLimitSchema,
} from './prescription.schema.js';
import { seal } from './prescription-crypto.js';
import type { CreateVisit } from '@mayahealth/types/visit';
import type { Drug, PrescriptionReview } from '@mayahealth/types/prescription';

const local = process.env.LOCAL_VISIT_TEST === '1' ? describe : describe.skip;
local('standalone MongoDB synthetic visit demo', () => {
  const connection = mongoose.createConnection();
  let service: VisitService,
    prescriptions: PrescriptionService,
    rewards: RewardsService;
  let visits: Model<any>,
    medicines: Model<any>,
    purchases: Model<any>,
    members: Model<any>,
    audits: Model<any>,
    drafts: Model<any>,
    rewardModel: Model<any>;
  const actor = {
    staffId: 'synthetic-staff',
    pharmacyId: 'synthetic-pharmacy',
  };
  const key = Buffer.alloc(32, 7).toString('base64');
  beforeAll(async () => {
    await connection.openUri('mongodb://127.0.0.1:27017', {
      dbName: `synthetic_visit_verification_${Date.now()}`,
    });
    visits = connection.model('Visit', VisitSchema);
    medicines = connection.model('Medicine', MedicineSchema);
    purchases = connection.model('Purchase', PurchaseSchema);
    members = connection.model('Member', MemberSchema);
    audits = connection.model('PrescriptionAudit', CorrectionAuditSchema);
    drafts = connection.model('PrescriptionDraft', ExtractionDraftSchema);
    rewardModel = connection.model('Reward', RewardSchema);
    await Promise.all([
      visits.init(),
      medicines.init(),
      purchases.init(),
      members.init(),
      audits.init(),
      drafts.init(),
      rewardModel.init(),
    ]);
    rewards = new RewardsService(rewardModel);
    prescriptions = new PrescriptionService(
      new ConfigService({ PRESCRIPTION_AUDIT_KEY: key }),
      {
        load: async () => ({ entries: [] }),
        match: (d: Drug) => ({
          flags: d.n === 'Synthetic controlled' ? ['controlled'] : [],
        }),
      } as unknown as PrescriptionCatalogService,
      drafts,
      audits,
      connection.model('PrescriptionLimit', ExtractionLimitSchema),
    );
    service = new VisitService(
      visits,
      members,
      medicines,
      purchases,
      prescriptions,
      rewards,
    );
  }, 20000);
  afterAll(async () => {
    await connection.close();
  });
  async function customer(phoneVerified = false) {
    return members.create({
      mayaId: `SYNTHETIC-${new Types.ObjectId()}`,
      fullName: 'Synthetic test customer',
      passwordHash: 'synthetic',
      phoneVerified,
    });
  }
  async function reviewed(
    memberId: string,
    names: string[],
  ): Promise<CreateVisit> {
    const requestId = randomUUID();
    const drugs = names.map((n) => ({
      n,
      s: '10 mg',
      f: 'tablet',
      d: null,
      fr: null,
      du: null,
      q: null,
    }));
    await drafts.create({
      requestId,
      clientRequestId: requestId,
      ...actor,
      status: 'complete',
      expiresAt: new Date(Date.now() + 60000),
      sealed: seal(
        {
          extraction: { patient: 'Synthetic', doctor: null, date: null, drugs },
          lines: drugs.map((raw, i) => ({
            lineId: `${requestId}:${i}`,
            raw,
            normalized: raw,
            flags: [],
            candidates: [],
          })),
        },
        key,
      ),
    });
    const extractionReview: PrescriptionReview = {
      requestId,
      lines: drugs.map((value, i) => ({
        lineId: `${requestId}:${i}`,
        value,
        disposition: 'confirmed',
        reason: '',
        safetyAcknowledged: false,
      })),
    };
    return {
      clientVisitId: requestId,
      memberId,
      totalPrice: 123.45,
      items: [],
      extractionReview,
    };
  }
  it('saves four confirmed medicines for new and seeded customers; double taps and retries produce one purchase and reward', async () => {
    for (const verified of [false, true]) {
      const member = await customer(verified);
      await medicines.create({
        memberId: member._id,
        name: 'Synthetic existing medicine',
        dosage: '5 mg',
        status: 'active',
      });
      const dto = await reviewed(String(member._id), [
        'Synthetic A',
        'Synthetic B',
        'Synthetic C',
        'Synthetic D',
      ]);
      const results = await Promise.all([
        service.save(actor, dto),
        service.save(actor, dto),
      ]);
      expect(results[0].visitId).toBe(results[1].visitId);
      expect((await service.save(actor, dto)).medicineCount).toBe(4);
      expect(await purchases.countDocuments({ memberId: dto.memberId })).toBe(
        1,
      );
      expect(await medicines.countDocuments({ memberId: dto.memberId })).toBe(
        5,
      );
      expect(await rewardModel.countDocuments({ memberId: dto.memberId })).toBe(
        1,
      );
      const purchase = await purchases.findOne({ memberId: dto.memberId });
      expect(purchase.items.every((i: any) => i.quantity === undefined)).toBe(
        true,
      );
      expect(purchase.originalEligibleBill).toBe(123.45);
      expect(purchase.customerPaidAmount).toBe(123.45);
      expect(purchase.standardDiscount).toBe(0);
      expect((await service.customer(dto.memberId)).purchases).toHaveLength(1);
    }
  });
  it('resumes interrupted reward processing without duplicate medicines, purchases, or audits', async () => {
    const member = await customer();
    const dto = await reviewed(String(member._id), ['Synthetic retry']);
    const spy = jest
      .spyOn(rewards, 'award')
      .mockRejectedValueOnce(new Error('synthetic interruption'));
    await expect(service.save(actor, dto)).rejects.toThrow(
      'synthetic interruption',
    );
    expect(
      (await visits.findOne({ clientVisitId: dto.clientVisitId })).complete,
    ).toBe(false);
    await service.save(actor, dto);
    spy.mockRestore();
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(1);
    expect(await purchases.countDocuments({ memberId: dto.memberId })).toBe(1);
    expect(
      await audits.countDocuments({
        requestId: dto.extractionReview!.requestId,
      }),
    ).toBe(1);
  });
  it('keeps ambiguous matches separate and reuses an explicit medication selection', async () => {
    const member = await customer();
    const medicine = await medicines.create({
      memberId: member._id,
      name: 'Synthetic ambiguous',
      dosage: '10 mg',
      form: 'tablet',
    });
    await medicines.create({
      memberId: member._id,
      name: medicine.name,
      dosage: '10 mg',
      form: 'tablet',
    });
    await service.save(
      actor,
      await reviewed(String(member._id), [medicine.name]),
    );
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(3);
    await service.save(actor, {
      clientVisitId: 'explicit',
      memberId: String(member._id),
      totalPrice: 0,
      items: [{ name: medicine.name, medicationId: String(medicine._id) }],
    });
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(3);
  });
  it('persists medication instructions and refills for new and continued medicines', async () => {
    const member = await customer();
    const details = {
      dose: '1 tablet',
      frequency: 'twice daily',
      duration: '7 days',
      refillsRemaining: 2,
      times: ['08:00', '20:00'],
      instructions: 'After food',
      refillDate: '2026-10-20',
      startDate: '2026-10-05',
      endDate: '2026-10-19',
      prescriber: 'Synthetic Doctor',
      pharmacy: 'Synthetic Pharmacy',
      notes: 'Synthetic notes',
    };
    await service.save(actor, {
      clientVisitId: randomUUID(),
      memberId: String(member._id),
      totalPrice: 0,
      items: [{ name: 'Synthetic instructions', ...details }],
    });
    const medicine = await medicines.findOne({ memberId: member._id }).lean();
    const { refillDate, startDate, endDate, ...textDetails } = details;
    expect(medicine).toMatchObject(textDetails);
    expect(medicine.refillDate.toISOString().slice(0, 10)).toBe(refillDate);
    expect(medicine.startDate.toISOString().slice(0, 10)).toBe(startDate);
    expect(medicine.endDate.toISOString().slice(0, 10)).toBe(endDate);
    const purchase = await purchases
      .findOne({ memberId: String(member._id) })
      .lean();
    expect(purchase.items[0]).toMatchObject(details);
    const updated = {
      name: 'Synthetic updated medicine',
      quantity: 7,
      dose: '2 tablets',
      frequency: 'once daily',
      duration: '14 days',
      refillsRemaining: 0,
      times: ['09:00'],
      instructions: 'With water',
      notes: '',
    };
    await service.save(actor, {
      clientVisitId: randomUUID(),
      memberId: String(member._id),
      totalPrice: 0,
      items: [
        { medicationId: String(medicine._id), ...updated },
      ],
    });
    expect(await medicines.findById(medicine._id).lean()).toMatchObject(
      updated,
    );
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(1);
    for (const refillsRemaining of [-1, 1.5]) {
      await expect(
        service.save(actor, {
          clientVisitId: randomUUID(),
          memberId: String(member._id),
          totalPrice: 0,
          items: [{ name: 'Invalid refill', refillsRemaining }],
        }),
      ).rejects.toThrow('INVALID_MEDICINE');
    }
  });
  it('saves supplemental schedule details for reviewed lines without bypassing the prescription review', async () => {
    const member = await customer();
    const dto = await reviewed(String(member._id), [
      'Synthetic scheduled extraction',
    ]);
    const lineId = dto.extractionReview!.lines[0].lineId;
    dto.medicineDetails = {
      [lineId]: {
        times: ['20:00', '08:00'],
        instructions: 'After food',
        refillDate: '2026-10-20',
        refillsRemaining: 1,
      },
    };
    await service.save(actor, dto);
    const medicine = await medicines.findOne({ memberId: member._id }).lean();
    expect(medicine.times).toEqual(['08:00', '20:00']);
    expect(medicine.instructions).toBe('After food');
    const purchase = await purchases
      .findOne({ memberId: String(member._id) })
      .lean();
    expect(purchase.items[0]).toMatchObject({
      times: ['08:00', '20:00'],
      refillDate: '2026-10-20',
    });
    const other = await reviewed(String(member._id), [
      'Synthetic invalid schedule',
    ]);
    other.medicineDetails = {
      [other.extractionReview!.lines[0].lineId]: { times: ['99:99'] },
    };
    await expect(service.save(actor, other)).rejects.toThrow(
      'INVALID_DOSE_TIMES',
    );
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(1);
    other.medicineDetails = { unknown: { times: ['08:00'] } };
    await expect(service.save(actor, other)).rejects.toThrow(
      'INVALID_MEDICINE',
    );
  });
  it('reuses only an unambiguous exact match and rejects changed retry payloads', async () => {
    const member = await customer();
    const medicine = await medicines.create({
      memberId: member._id,
      name: 'Synthetic exact',
      dosage: '10 mg',
      form: 'tablet',
      times: [],
    });
    const dto = await reviewed(String(member._id), ['Synthetic exact']);
    await service.save(actor, dto);
    expect(await medicines.countDocuments({ memberId: member._id })).toBe(1);
    const purchase = await purchases.findOne({ memberId: dto.memberId });
    expect(purchase.items[0].medicationId).toBe(String(medicine._id));
    const saved = await medicines.findById(medicine._id);
    expect(saved.times).toHaveLength(0);
    expect(saved.startDate).toBeUndefined();
    expect(saved.endDate).toBeUndefined();
    await expect(
      service.save(actor, { ...dto, totalPrice: 999 }),
    ).rejects.toThrow('VISIT_ALREADY_STARTED_WITH_DIFFERENT_DETAILS');
  });

  it('serves the authenticated visit operation and updated customer record over HTTP', async () => {
    const secret = 'synthetic-local-verification-secret';
    new StaffJwtStrategy(new ConfigService({ JWT_ACCESS_SECRET: secret }), {
      exists: async () => true,
    } as any);
    class DemoModule {}
    Module({
      controllers: [HealthController],
      providers: [
        { provide: VitalsService, useValue: {} },
        { provide: VisitService, useValue: service },
        { provide: HealthService, useValue: {} },
        { provide: MedicationOcrService, useValue: {} },
      ],
    })(DemoModule);
    const app = await NestFactory.create(DemoModule, { logger: false });
    try {
      await app.listen(0, '127.0.0.1');
      const url = await app.getUrl();
      const member = await customer(false);
      const dto = await reviewed(String(member._id), [
        'Synthetic HTTP A',
        'Synthetic HTTP B',
        'Synthetic HTTP C',
        'Synthetic HTTP D',
      ]);
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${new JwtService().sign({ ...actor, role: 'pharmacist' }, { secret })}`,
      };
      expect(
        (
          await fetch(`${url}/health/visits`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dto),
          })
        ).status,
      ).toBe(401);
      const response = await fetch(`${url}/health/visits`, {
        method: 'POST',
        headers,
        body: JSON.stringify(dto),
      });
      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({
        message: 'Visit saved',
        medicineCount: 4,
        totalPrice: 123.45,
      });
      const record = await fetch(`${url}/health/members/${member._id}/visits`, {
        headers,
      });
      const body = (await record.json()) as any;
      expect(body.medications).toHaveLength(4);
      expect(body.purchases).toHaveLength(1);
    } finally {
      await app.close();
    }
  });

  it('retains rejection reasons, corrections and safety checks; rejects empty visits and invalid values', async () => {
    const member = await customer();
    const dto = await reviewed(String(member._id), [
      'Synthetic controlled',
      'Synthetic rejected',
    ]);
    await expect(service.save(actor, dto)).rejects.toThrow(
      'SAFETY_ACKNOWLEDGEMENT_REQUIRED',
    );
    dto.extractionReview!.lines[0].reason = 'Synthetic manually verified';
    dto.extractionReview!.lines[0].safetyAcknowledged = true;
    dto.extractionReview!.lines[1].disposition = 'rejected';
    dto.extractionReview!.lines[1].reason = 'Synthetic unreadable';
    dto.extractionReview!.corrections = [
      {
        lineId: dto.extractionReview!.lines[0].lineId,
        field: 'n',
        before: 'Synthetic raw',
        after: 'Synthetic controlled',
        at: new Date().toISOString(),
      },
    ];
    expect((await service.save(actor, dto)).medicineCount).toBe(1);
    const base = {
      clientVisitId: 'invalid',
      memberId: String(member._id),
      totalPrice: 0,
      items: [{ name: 'Synthetic manual' }],
    };
    for (const totalPrice of [-1, NaN, Infinity, 1.234, 0.000000001])
      await expect(
        service.save(actor, { ...base, totalPrice }),
      ).rejects.toThrow();
    await expect(
      service.save(actor, { ...base, memberId: String(new Types.ObjectId()) }),
    ).rejects.toThrow('ACTIVE_CUSTOMER_REQUIRED');
    await expect(service.save(actor, { ...base, items: [] })).rejects.toThrow(
      'AT_LEAST_ONE_MEDICINE_REQUIRED',
    );
    const rejected = await reviewed(String(member._id), [
      'Synthetic reject all',
    ]);
    rejected.extractionReview!.lines[0].disposition = 'rejected';
    rejected.extractionReview!.lines[0].reason = 'Synthetic rejection';
    await expect(service.save(actor, rejected)).rejects.toThrow(
      'AT_LEAST_ONE_MEDICINE_REQUIRED',
    );
  });
});
