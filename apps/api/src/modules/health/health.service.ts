import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  MedicalRecord,
  MedicalRecordDocument,
} from './medical-record.schema';

import {
  Medicine,
  MedicineDocument,
} from './medicine.schema';

import {
  Allergy,
  AllergyDocument,
} from './allergy.schema';

@Injectable()
export class HealthService {
  constructor(
    @InjectModel(MedicalRecord.name)
    private readonly medicalRecordModel: Model<MedicalRecordDocument>,

    @InjectModel(Medicine.name)
    private readonly medicineModel: Model<MedicineDocument>,

    @InjectModel(Allergy.name)
    private readonly allergyModel: Model<AllergyDocument>,
  ) {}

  async getOverview(memberId: string) {
    const [
      records,
      medicines,
      allergies,
      recentRecords,
    ] = await Promise.all([
      this.medicalRecordModel.countDocuments({
        memberId,
      }),

      this.medicineModel.countDocuments({
        memberId,
        status: 'active',
      }),

      this.allergyModel.countDocuments({
        memberId,
      }),

      this.medicalRecordModel
        .find({ memberId })
        .sort({ recordDate: -1, createdAt: -1 })
        .limit(5)
        .select('title type recordDate createdAt')
        .lean(),
    ]);

    return {
      records,
      medicines,
      allergies,
      recentActivity: recentRecords,
    };
  }

  async getRecords(memberId: string) {
  return this.medicalRecordModel
    .find({ memberId })
    .sort({ recordDate: -1, createdAt: -1 })
    .select('_id title type notes recordDate createdAt updatedAt')
    .lean();
}

async createRecord(
  memberId: string,
  data: {
    title: string;
    type?: string;
    notes?: string;
    recordDate?: Date;
  },
) {
  return this.medicalRecordModel.create({
    memberId,
    title: data.title,
    type: data.type,
    notes: data.notes,
    recordDate: data.recordDate,
  });
}
}
