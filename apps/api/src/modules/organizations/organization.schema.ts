import { Schema, type InferSchemaType } from 'mongoose';

export const organizationSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
    managerId: { type: String, required: true, index: true },
    createdByStaffId: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'organizations' },
);
export type Organization = InferSchemaType<typeof organizationSchema>;

export const membershipSchema = new Schema(
  {
    organizationId: { type: String, required: true },
    memberId: { type: String, required: true },
    joinedAt: { type: Date, required: true },
    addedBy: { type: String, required: true },
    endedAt: { type: Date, default: null },
    endedBy: String,
    invitationId: String,
  },
  { collection: 'organization_memberships' },
);
membershipSchema.index(
  { organizationId: 1, memberId: 1 },
  {
    unique: true,
    partialFilterExpression: { endedAt: null },
  },
);
membershipSchema.index({ memberId: 1, endedAt: 1 });
membershipSchema.index({ invitationId: 1 }, { unique: true, sparse: true });
export type Membership = InferSchemaType<typeof membershipSchema>;

export const organizationInvitationSchema = new Schema({
  organizationId: { type: String, required: true },
  phone: { type: String, required: true, select: false },
  addedBy: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  open: { type: Boolean, required: true },
  acceptedBy: String,
  acceptedAt: Date,
}, { timestamps: true, collection: 'organization_invitations' });
organizationInvitationSchema.index({ organizationId: 1, phone: 1 }, {
  unique: true, partialFilterExpression: { open: true },
});
organizationInvitationSchema.index({ phone: 1, open: 1, expiresAt: 1 });
export type OrganizationInvitationRecord = InferSchemaType<typeof organizationInvitationSchema>;
