import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { ProfileSection } from '@mayahealth/types/customer';
import { HydratedDocument } from 'mongoose';

export type RewardType =
  | 'profile'
  | 'family'
  | 'hospital'
  | 'medication'
  | 'healthCheck'
  | 'pharmacyPurchase'
  | 'redemption'
  | 'campaignGrant';

export type RewardDocument = HydratedDocument<Reward>;

@Schema({ timestamps: true })
export class Reward {
  declare createdAt: Date;
  declare updatedAt: Date;
  @Prop({ required: true, index: true })
  memberId: string;

  @Prop({
    required: true,
    enum: [
      'profile',
      'family',
      'hospital',
      'medication',
      'healthCheck',
      'pharmacyPurchase',
      'redemption',
      'campaignGrant',
    ],
  })
  type: RewardType;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true, min: 0 })
  points: number;

  @Prop({ type: Number, min: 0 })
  pointsUnits?: number;

  @Prop({ type: Number, min: 0 })
  remainingUnits?: number;

  @Prop({ type: String, enum: ['available', 'pending', 'redeemed', 'expired'] })
  state?: 'available' | 'pending' | 'redeemed' | 'expired';

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({
    type: String,
    enum: ['identity', 'dateOfBirth', 'address', 'bloodGroup', 'allergies'],
  })
  profileSection?: ProfileSection;

  @Prop()
  pharmacyId?: string;

  @Prop()
  staffId?: string;

  @Prop({ type: Object })
  clinicalApproval?: object;

  @Prop({ type: Date })
  openingTrancheAt?: Date;

  @Prop({ index: true })
  campaignId?: string;

  @Prop()
  campaignRevision?: number;

  @Prop()
  grantRunId?: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ trim: true, unique: true, sparse: true })
  referenceId?: string;
}

export const RewardSchema = SchemaFactory.createForClass(Reward);
RewardSchema.index({ memberId: 1, createdAt: -1 });

RewardSchema.index({ memberId: 1, type: 1, createdAt: -1 });
