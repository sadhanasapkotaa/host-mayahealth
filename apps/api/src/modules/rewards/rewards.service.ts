import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Reward, RewardDocument, RewardType } from './reward.schema.js';

interface RewardRule {
  points: number;
  title: string;
  description: string;
}

const REWARD_RULES: Record<RewardType, RewardRule> = {
  profile: {
    points: 50,
    title: 'Profile completed',
    description: 'You completed your health profile.',
  },
  family: {
    points: 50,
    title: 'Family member added',
    description: 'You added someone to your care circle.',
  },
  hospital: {
    points: 100,
    title: 'Hospital visit logged',
    description: 'You recorded a hospital visit.',
  },
  medication: {
    points: 100,
    title: 'Medication purchased',
    description: 'You purchased medication from a MayaHealth pharmacy.',
  },
  healthCheck: {
    points: 20,
    title: 'Health check recorded',
    description: 'You completed a pharmacist health screening.',
  },
  pharmacyPurchase: {
    points: 0,
    title: 'Pharmacy purchase',
    description: 'You earned points from an eligible pharmacy purchase.',
  },
  redemption: {
    points: 0,
    title: 'Points redeemed',
    description: 'You redeemed MayaHealth points at a pharmacy.',
  },
};

const TIERS = [
  { name: 'Starter', at: 0 },
  { name: 'Wellness Builder', at: 100 },
  { name: 'Health Champion', at: 250 },
  { name: 'Maya Legend', at: 500 },
  
];

@Injectable()
export class RewardsService {
  constructor(
    @InjectModel(Reward.name)
    private readonly rewardModel: Model<RewardDocument>,
  ) {}

  async award(memberId: string, type: RewardType, referenceId: string, pointsOverride?: number) {
    const rule = REWARD_RULES[type];
    const points = pointsOverride ?? rule?.points ?? 0;
    if (!rule || points <= 0) return;

    try {
      await this.rewardModel.updateOne(
        { referenceId },
        {
          $setOnInsert: {
            memberId,
            referenceId,
            type,
            title: rule.title,
            description: rule.description,
            points,
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) {
        throw error;
      }
    }
  }

  async getTotalPoints(memberId: string) {
    const result = await this.rewardModel.aggregate([
      { $match: { memberId } },
      { $group: { _id: null, total: { $sum: '$points' } } },
    ]);

    return result[0]?.total ?? 0;
  }

  async getSummary(memberId: string) {
    const activities = await this.rewardModel
      .find({ memberId })
      .sort({ createdAt: -1 })
      .select('-memberId')
      .lean();

    const points = activities.reduce((total, activity) => total + activity.points, 0);
    const current = [...TIERS].reverse().find((tier) => points >= tier.at) ?? TIERS[0];
    const next = TIERS.find((tier) => tier.at > points) ?? TIERS[TIERS.length - 1];

    return {
      points,
      tier: current.name,
      nextTier: next.name,
      nextTierAt: next.at,
      activities,
    };
  }
}
