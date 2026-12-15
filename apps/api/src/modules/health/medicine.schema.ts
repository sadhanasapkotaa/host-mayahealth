import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, Schema as MongooseSchema } from 'mongoose';

export type MedicineDocument = HydratedDocument<Medicine>;

@Schema({
  timestamps: true,
  collection: 'medicines',
})
export class Medicine {
  @Prop({ trim: true })
  dose?: string;
  @Prop({ trim: true })
  duration?: string;
  @Prop({
    type: MongooseSchema.Types.ObjectId,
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

  @Prop({ trim: true })
  frequency?: string;

  @Prop({ trim: true })
  instructions?: string;

  @Prop({ trim: true })
  form?: string;

  @Prop({ trim: true })
  prescriber?: string;

  @Prop({ trim: true })
  pharmacy?: string;

  @Prop({ type: Number, min: 0 })
  quantity?: number;

  @Prop({ type: Number, min: 0 })
  refillsRemaining?: number;

  @Prop({ type: Date })
  refillDate?: Date;

  @Prop({ type: [String], default: [] })
  times: string[];

  @Prop({ type: Date })
  startDate?: Date;

  @Prop({ type: Date })
  endDate?: Date;

  @Prop({ trim: true })
  notes?: string;

  @Prop({
    default: 'active',
    enum: ['active', 'inactive'],
  })
  status: 'active' | 'inactive';

  @Prop({ type: [String], default: [] })
  appliedPurchaseIds: string[];
}

export const MedicineSchema = SchemaFactory.createForClass(Medicine);
