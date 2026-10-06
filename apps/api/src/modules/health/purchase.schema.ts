import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PurchaseDocument = HydratedDocument<Purchase>;

@Schema({ _id: false })
export class PurchaseItem {
  @Prop({ type: [String] }) times?: string[];
  @Prop() instructions?: string;
  @Prop() refillDate?: string;
  @Prop() startDate?: string;
  @Prop() endDate?: string;
  @Prop() prescriber?: string;
  @Prop() pharmacy?: string;
  @Prop() notes?: string;
  @Prop({ min: 0 }) refillsRemaining?: number;
  @Prop() frequency?: string;
  @Prop() dose?: string;
  @Prop() duration?: string;
  @Prop() prescriptionLineId?: string;
  @Prop({ required: true })
  medicationId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true })
  dosage?: string;

  @Prop({ trim: true })
  form?: string;

  @Prop({ min: 1 })
  quantity?: number;
}

export const PurchaseItemSchema = SchemaFactory.createForClass(PurchaseItem);

@Schema({
  timestamps: true,
  collection: 'purchases',
})
export class Purchase {
  @Prop() visitId?: string;
  @Prop({ type: Object })
  prescriptionReview?: { requestId: string; auditId: string; sealed: string };
  @Prop({
    required: true,
    index: true,
  })
  memberId: string;

  @Prop({
    required: true,
    index: true,
  })
  pharmacyId: string;

  @Prop({
    required: true,
  })
  staffId: string;

  @Prop({
    type: [PurchaseItemSchema],
    default: [],
  })
  items: PurchaseItem[];

  @Prop({
    type: Number,
    min: 0,
    default: 0,
  })
  totalAmount: number;

  @Prop({ type: Number, required: true, min: 0 })
  originalEligibleBill: number;

  @Prop({ type: Number, min: 0, default: 0 })
  standardDiscount: number;

  @Prop({ type: Number, min: 0, required: true })
  customerPaidAmount: number;

  @Prop({ type: Number, min: 0, default: 0 })
  pointsEarned: number;

  @Prop({
    type: Date,
    default: Date.now,
  })
  purchasedAt: Date;
}

export const PurchaseSchema = SchemaFactory.createForClass(Purchase);

PurchaseSchema.index({
  memberId: 1,
  createdAt: -1,
});

PurchaseSchema.index({
  pharmacyId: 1,
  createdAt: -1,
});
