import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { isControlMember } from '../rewards/points-policy.js';
import { normalizePhone } from '../../common/phone.util.js';

export type MemberDocument = HydratedDocument<Member>;

export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'Unknown',
] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const GENDERS = [
  'female',
  'male',
  'other',
  'prefer_not_to_say',
] as const;
export type Gender = (typeof GENDERS)[number];

export const ALLERGY_TYPES = ['medication', 'food', 'other'] as const;
export type AllergyType = (typeof ALLERGY_TYPES)[number];

@Schema({ _id: false })
export class Allergy {
  @Prop({ type: String, required: true, enum: ALLERGY_TYPES })
  type: AllergyType;

  @Prop({ required: true, trim: true })
  value: string;
}

export const AllergySchema = SchemaFactory.createForClass(Allergy);

@Schema({
  timestamps: true,
  collection: 'members',
})
export class Member {
  @Prop({ unique: true, sparse: true })
  enrollmentRequestId?: string;

  @Prop({
    immutable: true,
    default: function (this: Member) {
      return isControlMember(this.mayaId);
    },
  })
  pointsControlGroup: boolean;

  @Prop({ immutable: true, default: 'sha256-mod100-v1' })
  pointsCohortVersion: string;

  @Prop({ immutable: true, default: false })
  pointsPreviouslyExposed: boolean;

  @Prop({ type: Date })
  allergiesConfirmedAt?: Date;

  @Prop({ immutable: true })
  createdByPartnerId?: string;

  @Prop()
  enrollmentPharmacyId?: string;

  @Prop()
  enrollmentStaffId?: string;

  @Prop()
  consentAcceptedAt?: Date;

  @Prop({ default: false })
  phoneVerified: boolean;

  @Prop({ type: Date })
  phone_verified_at?: Date;

  @Prop({ type: String, enum: ['sms', 'whatsapp'] })
  verified_via?: 'sms' | 'whatsapp';

  @Prop({ type: Object, default: {} })
  currentVitals?: import('@mayahealth/types/customer').CurrentVitals;

  @Prop({ type: Object })
  enrollmentVitals?: {
    systolic?: number;
    diastolic?: number;
    pulse?: number;
    randomBloodSugar?: number;
    weight?: number;
    spo2?: number;
    measuredAt: Date;
  };

  @Prop({
    required: true,
    unique: true,
    index: true,
    trim: true,
    immutable: true,
  })
  mayaId: string;

  @Prop({
    required: true,
    trim: true,
  })
  fullName: string;

  @Prop({
    unique: true,
    sparse: true,
    trim: true,
    index: true,
    set: (value: unknown) => {
      if (value === undefined) return value;
      const phone = normalizePhone(value);
      if (!phone) throw new Error('Invalid Nepal mobile number');
      return phone;
    },
    match: /^9[78]\d{8}$/,
  })
  phone_number?: string;

  @Prop({
    lowercase: true,
    trim: true,
    unique: true,
    sparse: true,
  })
  email?: string;

  @Prop({
    select: false,
  })
  passwordHash?: string;

  @Prop({ default: 0 })
  passwordVersion: number;

  @Prop({
    default: 'en',
    enum: ['en', 'ne'],
  })
  preferredLanguage: 'en' | 'ne';

  @Prop({ type: String, enum: GENDERS })
  gender?: Gender;

  @Prop({ type: String, enum: BLOOD_GROUPS })
  bloodGroup?: BloodGroup;

  @Prop({ type: [AllergySchema], default: [] })
  allergies: Allergy[];

  @Prop()
  avatarUrl?: string;

  @Prop({ default: true })
  isActive: boolean;

  // Legacy inactive profiles only. New family links live outside accounts and
  // never confer permissions or allow account impersonation.
  @Prop({ type: String, index: true })
  primaryMemberId?: string;

  @Prop({ trim: true })
  relationship?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  address?: string;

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
