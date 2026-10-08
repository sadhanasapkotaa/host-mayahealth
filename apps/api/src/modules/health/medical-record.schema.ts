import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MedicalRecordDocument = HydratedDocument<MedicalRecord>;

@Schema({
  timestamps: true,
  collection: 'medical_records',
})
export class MedicalRecord {
  @Prop() extractedText?: string;
  @Prop() extractionProvider?: string;
  @Prop() extractionModel?: string;
  @Prop() reportRequestId?: string;
  @Prop() reportSourceHash?: string;

  @Prop() staffId?: string;
  @Prop() pharmacyId?: string;
  @Prop({ default: false }) clinicalEligible: boolean;

  @Prop({
    type: Types.ObjectId,
    ref: 'Member',
    required: true,
    index: true,
  })
  memberId: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
  })
  title: string;

  @Prop({
    trim: true,
  })
  type?: string;

  @Prop({
    trim: true,
  })
  notes?: string;

  @Prop({ trim: true })
  hospitalId?: string;

  @Prop({ trim: true })
  hospitalName?: string;

  @Prop({ trim: true })
  doctorName?: string;

  @Prop({ type: Number })
  systolic?: number;

  @Prop({ type: Number })
  diastolic?: number;

  @Prop({ type: Number })
  pulse?: number;

  @Prop({ type: Number })
  randomBloodSugar?: number;

  @Prop({ type: Number })
  spo2?: number;

  @Prop({ type: Number })
  weight?: number;

  @Prop({ trim: true })
  diagnosticNotes?: string;

  @Prop({ trim: true })
  prescriptionNotes?: string;

  @Prop({
    type: Date,
  })
  recordDate?: Date;
}

export const MedicalRecordSchema = SchemaFactory.createForClass(MedicalRecord);
MedicalRecordSchema.index(
  { memberId: 1, reportRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { reportRequestId: { $type: 'string' } },
  },
);
