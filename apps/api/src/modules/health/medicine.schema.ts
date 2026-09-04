import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MedicineDocument = HydratedDocument<Medicine>;

@Schema({
  timestamps: true,
  collection: 'medicines',
})
export class Medicine {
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
  name: string;

  @Prop({
    trim: true,
  })
  dosage?: string;

  @Prop({
    trim: true,
  })
  frequency?: string;

  @Prop({
    default: 'active',
    enum: ['active', 'inactive'],
  })
  status: 'active' | 'inactive';
}

export const MedicineSchema = SchemaFactory.createForClass(Medicine);
