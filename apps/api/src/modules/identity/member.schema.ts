import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MemberDocument = HydratedDocument<Member>;

@Schema({
  timestamps: true,
  collection: 'members',
})
export class Member {
  @Prop({
    required: true,
    unique: true,
    index: true,
    trim: true,
  })
  mayaId: string;

  @Prop({
    required: true,
    trim: true,
  })
  fullName: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email: string;

  @Prop({
    required: true,
    select: false,
  })
  passwordHash: string;

  @Prop({
    default: 'en',
    enum: ['en', 'ne'],
  })
  preferredLanguage: 'en' | 'ne';

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: String, index: true })
  primaryMemberId?: string;

  @Prop({ trim: true })
  relationship?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ trim: true })
  invitationTokenHash?: string;

  @Prop({ type: Date })
  invitationExpiresAt?: Date;

  @Prop({
    default: 'active',
    enum: ['active', 'pending'],
  })
  familyStatus: 'active' | 'pending';
}

export const MemberSchema = SchemaFactory.createForClass(Member);
