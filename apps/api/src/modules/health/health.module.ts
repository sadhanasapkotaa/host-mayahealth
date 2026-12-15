import { DeliveryBookSchema, DeliveryOrderSchema } from './delivery.schema.js';
import { DeliveryService } from './delivery.service.js';
import { DeliveryController } from './delivery.controller.js';
import {
  MemberPrescriptionController,
  MemberPrescriptionLimitGuard,
} from './member-prescription.controller.js';
import { VisitSchema } from './visit.schema.js';
import { VisitService } from './visit.service.js';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { ReportController } from './report.controller.js';
import { ReportService } from './report.service.js';
import { HealthController } from './health.controller.js';
import { PurchaseReturnController } from './purchase-return.controller.js';
import { HealthService } from './health.service.js';
import { MedicationOcrService } from './medication-ocr.service.js';
import {
  PrescriptionController,
  PrescriptionLimitGuard,
} from './prescription.controller.js';
import { PrescriptionService } from './prescription.service.js';
import { PrescriptionCatalogService } from './prescription-catalog.service.js';
import {
  CatalogSchema,
  ExtractionDraftSchema,
  CorrectionAuditSchema,
  ExtractionLimitSchema,
} from './prescription.schema.js';

import { SupportTicket, SupportTicketSchema } from './support-ticket.schema.js';

import { Purchase, PurchaseSchema } from './purchase.schema.js';

import { MedicalRecord, MedicalRecordSchema } from './medical-record.schema.js';

import { Medicine, MedicineSchema } from './medicine.schema.js';

import { Allergy, AllergySchema } from './allergy.schema.js';

import { Member, MemberSchema } from '../identity/member.schema.js';

import { RewardsModule } from '../rewards/reward.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { CampaignsModule } from '../campaigns/campaigns.module.js';
import { PurchaseSettlementService } from './purchase-settlement.service.js';
import { CheckoutQuoteController } from './checkout-quote.controller.js';

@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    RewardsModule,
    CampaignsModule,
    IdentityModule,

    MongooseModule.forFeature([
      { name: 'DeliveryBook', schema: DeliveryBookSchema },
      { name: 'DeliveryOrder', schema: DeliveryOrderSchema },
      { name: 'Visit', schema: VisitSchema },
      { name: 'PrescriptionCatalog', schema: CatalogSchema },
      { name: 'PrescriptionDraft', schema: ExtractionDraftSchema },
      { name: 'PrescriptionAudit', schema: CorrectionAuditSchema },
      { name: 'PrescriptionLimit', schema: ExtractionLimitSchema },
      {
        name: MedicalRecord.name,
        schema: MedicalRecordSchema,
      },
      {
        name: Medicine.name,
        schema: MedicineSchema,
      },
      {
        name: Allergy.name,
        schema: AllergySchema,
      },
      {
        name: SupportTicket.name,
        schema: SupportTicketSchema,
      },
      {
        name: Purchase.name,
        schema: PurchaseSchema,
      },
      {
        name: Member.name,
        schema: MemberSchema,
      },
    ]),
  ],

  controllers: [
    DeliveryController,
    HealthController,
    PurchaseReturnController,
    CheckoutQuoteController,
    ReportController,
    PrescriptionController,
    MemberPrescriptionController,
  ],

  providers: [
    DeliveryService,
    PrescriptionService,
    PrescriptionCatalogService,
    PrescriptionLimitGuard,
    MemberPrescriptionLimitGuard,
    HealthService,
    ReportService,
    VisitService,
    MedicationOcrService,
    PurchaseSettlementService,
  ],

  exports: [HealthService],
})
export class HealthModule {}
