import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SupportTicket, SupportTicketDocument } from './support-ticket.schema.js';

import {
  MedicalRecord,
  MedicalRecordDocument,
} from './medical-record.schema.js';

import {
  Medicine,
  MedicineDocument,
} from './medicine.schema.js';

import {
  Allergy,
  AllergyDocument,
} from './allergy.schema.js';
import { Reward, RewardDocument } from './reward.schema.js';

@Injectable()
export class HealthService {
  constructor(
    @InjectModel(MedicalRecord.name)
    private readonly medicalRecordModel: Model<MedicalRecordDocument>,

    @InjectModel(Medicine.name)
    private readonly medicineModel: Model<MedicineDocument>,

    @InjectModel(Allergy.name)
    private readonly allergyModel: Model<AllergyDocument>,

    @InjectModel(Reward.name)
    private readonly rewardModel: Model<RewardDocument>,
    @InjectModel(SupportTicket.name)
    private readonly supportTicketModel: Model<SupportTicketDocument>,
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
    const record = await this.medicalRecordModel.create({
      memberId,
      title: data.title,
      type: data.type,
      notes: data.notes,
      recordDate: data.recordDate,
    });
    if (data.type?.toLowerCase().includes('hospital')) {
      await this.awardReward(memberId, { type: 'hospital', referenceId: `record:${record._id}` });
    }
    return record;
  }

  async getRewards(memberId: string) {
    const activities = await this.rewardModel.find({ memberId }).sort({ createdAt: -1 }).select('-memberId').lean();
    const points = activities.reduce((total, activity) => total + activity.points, 0);
    const tiers = [{ name: 'Starter', at: 0 }, { name: 'Wellness Builder', at: 100 }, { name: 'Health Champion', at: 250 }, { name: 'Maya Legend', at: 500 }];
    const current = [...tiers].reverse().find((tier) => points >= tier.at) ?? tiers[0];
    const next = tiers.find((tier) => tier.at > points) ?? { name: 'Maya Legend', at: 500 };
    return { points, tier: current.name, nextTier: next.name, nextTierAt: next.at, activities };
  }

  async awardReward(memberId: string, data: { type: 'profile' | 'family' | 'hospital'; referenceId: string }) {
    const rules = {
      profile: { points: 50, title: 'Profile completed', description: 'You completed your health profile.' },
      family: { points: 25, title: 'Family member added', description: 'You added someone to your care circle.' },
      hospital: { points: 40, title: 'Hospital visit logged', description: 'You recorded a hospital visit.' },
    } as const;
    if (await this.rewardModel.exists({ memberId, referenceId: data.referenceId })) return;
    await this.rewardModel.create({ memberId, ...data, ...rules[data.type] });
  }

  async getMedications(memberId: string) {
    return this.medicineModel
      .find({ memberId })
      .sort({ status: 1, refillDate: 1, name: 1 })
      .select('-memberId')
      .lean();
  }

  async createMedication(memberId: string, data: Record<string, unknown>) {
    return this.medicineModel.create({
      ...data,
      memberId,
      times: Array.isArray(data.times) ? data.times : [],
      refillDate: data.refillDate ? new Date(String(data.refillDate)) : undefined,
      startDate: data.startDate ? new Date(String(data.startDate)) : undefined,
      endDate: data.endDate ? new Date(String(data.endDate)) : undefined,
    });
  }

  async updateMedication(
    memberId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    const updates = { ...data };
    for (const key of ['refillDate', 'startDate', 'endDate']) {
      if (updates[key]) updates[key] = new Date(String(updates[key]));
    }

    return this.medicineModel
      .findOneAndUpdate({ _id: id, memberId }, updates, { new: true })
      .select('-memberId')
      .lean();
  }

  // NEW: Delete medication
  async deleteMedication(
    memberId: string,
    id: string,
  ) {
    const result = await this.medicineModel
      .findOneAndDelete({ _id: id, memberId })
      .exec();

    if (!result) {
      throw new Error('Medication not found or you do not have permission to delete it');
    }

    return { 
      message: 'Medication deleted successfully', 
      id: result._id,
      name: result.name 
    };
  }

  async getSupportTickets(memberId: string) {
    return this.supportTicketModel.find({ memberId }).sort({ createdAt: -1 }).select('-memberId').lean();
  }

  async createSupportTicket(memberId: string, data: {
    subject: string;
    message: string;
    category: string;
    priority?: string;
  }) {
    return this.supportTicketModel.create({
      memberId,
      subject: data.subject.trim(),
      message: data.message.trim(),
      category: data.category,
      priority: data.priority ?? 'normal',
      status: 'open',
    });
  }
}