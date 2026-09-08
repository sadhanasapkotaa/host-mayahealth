import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { MedicationOcrService } from './medication-ocr.service';
import { SupportTicket, SupportTicketSchema } from './support-ticket.schema';

import {
  MedicalRecord,
  MedicalRecordSchema,
} from './medical-record.schema';

import {
  Medicine,
  MedicineSchema,
} from './medicine.schema';

import {
  Allergy,
  AllergySchema,
} from './allergy.schema';
import { Reward, RewardSchema } from './reward.schema';

@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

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
        name: Reward.name,
        schema: RewardSchema,
      },
       {
        name: SupportTicket.name,
        schema: SupportTicketSchema,
      },
    ]),
  ],

  controllers: [HealthController],

  providers: [HealthService, MedicationOcrService],

  exports: [HealthService],
})
export class HealthModule {}