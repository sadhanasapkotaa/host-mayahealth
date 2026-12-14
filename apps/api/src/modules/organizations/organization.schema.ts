import { Schema, type InferSchemaType } from 'mongoose';

export const organizationSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
    managerId: { type: String, required: true, index: true },
    createdByStaffId: { type: String, required: true },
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
export type Membership = InferSchemaType<typeof membershipSchema>;
