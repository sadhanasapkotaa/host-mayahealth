import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type StaffDocument = HydratedDocument<Staff>;

export const STAFF_ROLES = ['pharmacist', 'admin', 'superadmin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

@Schema({ timestamps: true, collection: 'staff' })
export class Staff {
  @Prop({ required: true, unique: true, index: true, trim: true })
  staffId: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({
    required: true,
    lowercase: true,
    trim: true,
    unique: true,
  })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ required: true, index: true, trim: true })
  pharmacyId: string;

  @Prop({ required: true, trim: true })
  pharmacyName: string;

  @Prop({ type: String, required: true, enum: STAFF_ROLES })
  role: StaffRole;

  @Prop({ type: Boolean })
  campaignPublisher?: boolean;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: 0 })
  accessVersion: number;

  @Prop({ type: String, enum: ['en', 'ne'] })
  preferredLanguage?: 'en' | 'ne';
}

export const StaffSchema = SchemaFactory.createForClass(Staff);

StaffSchema.index(
  { pharmacyId: 1, email: 1 },
  { unique: true },
);
