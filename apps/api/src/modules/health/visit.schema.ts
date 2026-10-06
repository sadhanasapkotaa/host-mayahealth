import { Schema } from 'mongoose';
// A durable plan with preallocated IDs supports standalone MongoDB without transactions.
export const VisitSchema = new Schema(
  {
    staffId: String,
    pharmacyId: String,
    clientVisitId: String,
    fingerprint: String,
    memberId: String,
    totalPrice: Number,
    items: [Object],
    review: Object,
    audit: Object,
    purchaseId: String,
    complete: { type: Boolean, default: false },
  },
  { collection: 'visits', timestamps: true },
);
VisitSchema.index(
  { staffId: 1, pharmacyId: 1, clientVisitId: 1 },
  { unique: true },
);
