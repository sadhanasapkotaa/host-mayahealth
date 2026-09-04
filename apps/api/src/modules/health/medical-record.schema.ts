import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MedicalRecordDocument = HydratedDocument<MedicalRecord>;

@Schema({
  timestamps: true,
  collection: 'medical_records',
})
export class MedicalRecord {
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

  @Prop({
    type: Date,
  })
  recordDate?: Date;
}

export const MedicalRecordSchema =
  SchemaFactory.createForClass(MedicalRecord);
