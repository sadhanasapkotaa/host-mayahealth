import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { MedicationOcrService } from './medication-ocr.service.js';

import {
  SupportTicket,
  SupportTicketSchema,
} from './support-ticket.schema.js';

import {
  Purchase,
  PurchaseSchema,
} from './purchase.schema.js';

import {
  MedicalRecord,
  MedicalRecordSchema,
} from './medical-record.schema.js';

import {
  Medicine,
  MedicineSchema,
} from './medicine.schema.js';

import {
  Allergy,
  AllergySchema,
} from './allergy.schema.js';

import {
  Member,
  MemberSchema,
} from '../identity/member.schema.js';

import { RewardsModule } from '../rewards/reward.module.js';
import { IdentityModule } from '../identity/identity.module.js';

@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    RewardsModule,
    IdentityModule,

    MongooseModule.forFeature([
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

  controllers: [HealthController],

  providers: [
    HealthService,
    MedicationOcrService,
  ],

  exports: [HealthService],
})
export class HealthModule {}