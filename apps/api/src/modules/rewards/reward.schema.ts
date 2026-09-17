import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type RewardType = 'profile' | 'family' | 'hospital' | 'medication' | 'healthCheck' | 'pharmacyPurchase' | 'redemption';

export type RewardDocument = HydratedDocument<Reward>;

@Schema({ timestamps: true })
export class Reward {
  @Prop({ required: true, index: true })
  memberId: string;

  @Prop({ required: true, enum: ['profile', 'family', 'hospital', 'medication', 'healthCheck', 'pharmacyPurchase', 'redemption'] })
  type: RewardType;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true, min: 1 })
  points: number;

  @Prop({ trim: true })
  description?: string;

  @Prop({ trim: true, unique: true, sparse: true })
  referenceId?: string;
}

export const RewardSchema = SchemaFactory.createForClass(Reward);
RewardSchema.index({ memberId: 1, createdAt: -1 });
