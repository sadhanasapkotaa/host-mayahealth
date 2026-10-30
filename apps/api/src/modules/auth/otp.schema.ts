import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type OtpChallengeDocument = HydratedDocument<OtpChallenge>;

@Schema({ collection: 'otp_challenges' })
export class OtpChallenge {
  @Prop({ required: true, unique: true })
  phone: string;

  @Prop({ type: [Date], default: [] })
  requestedAt: Date[];

  @Prop({ type: Date })
  resendAfter?: Date;

  @Prop({ type: String })
  generation?: string;

  @Prop({ type: String })
  fullName?: string;

  @Prop({ enum: ['login', 'register', 'enrollment'] })
  purpose: string;

  @Prop({ type: String })
  context?: string;

  @Prop({ type: Date })
  consentAcceptedAt?: Date;

  @Prop({ type: String, select: false })
  digest?: string;

  @Prop({ type: String, select: false })
  salt?: string;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({
    enum: ['pending', 'active', 'burned', 'consumed'],
    default: 'burned',
  })
  state: string;

  @Prop({ type: Date })
  expiresAt?: Date;

  // limiter state must outlive the five-minute challenge to preserve the hourly budget.
  @Prop({ required: true, type: Date })
  deleteAfter: Date;
}

export const OtpChallengeSchema = SchemaFactory.createForClass(OtpChallenge);
OtpChallengeSchema.index({ deleteAfter: 1 }, { expireAfterSeconds: 0 });

export type OtpIpLimitDocument = HydratedDocument<OtpIpLimit>;

@Schema({ collection: 'otp_ip_limits' })
export class OtpIpLimit {
  @Prop({ required: true, unique: true })
  key: string;

  @Prop({ type: [Date], default: [] })
  requestedAt: Date[];

  @Prop({ required: true, type: Date })
  deleteAfter: Date;
}

export const OtpIpLimitSchema = SchemaFactory.createForClass(OtpIpLimit);
OtpIpLimitSchema.index({ deleteAfter: 1 }, { expireAfterSeconds: 0 });
