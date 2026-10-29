import { Schema } from 'mongoose';

// One document owns the entire invitation/link lifecycle, allowing atomic transitions
// on standalone MongoDB. This collection never participates in health authorization.
export const FamilyLinkSchema = new Schema(
  {
    phonePair: { type: String, required: true, unique: true },
    memberPair: { type: String },
    invitationId: { type: String, required: true, unique: true },
    inviterId: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    recipientId: { type: String },
    inviterLabel: { type: String, default: '' },
    recipientLabel: { type: String, default: '' },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'accepted', 'declined', 'cancelled', 'unlinked'],
    },
    expiresAt: { type: Date, required: true },
    resendAfter: { type: Date, default: () => new Date(0) },
    sendAttempt: String,
    delivery: {
      type: String,
      enum: ['pending', 'queued', 'failed'],
      default: 'pending',
    },
  },
  { timestamps: true, collection: 'family_links' },
);
FamilyLinkSchema.index({ memberPair: 1 }, { unique: true, sparse: true });
FamilyLinkSchema.index({ inviterId: 1, status: 1 });
FamilyLinkSchema.index({ recipientPhone: 1, status: 1, expiresAt: 1 });
FamilyLinkSchema.index({ recipientId: 1, status: 1 });

export const FamilySendLimitSchema = new Schema(
  {
    _id: String,
    count: { type: Number, default: 0 },
    deleteAfter: { type: Date, required: true },
  },
  { collection: 'family_send_limits' },
);
FamilySendLimitSchema.index({ deleteAfter: 1 }, { expireAfterSeconds: 0 });
