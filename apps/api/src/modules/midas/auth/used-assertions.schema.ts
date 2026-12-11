import { Schema, type InferSchemaType } from 'mongoose';
export const ASSERTION_MODEL = 'MidasUsedAssertion';
export const assertionSchema = new Schema(
  {
    _id: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'midas_used_assertions', timestamps: false },
);
assertionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type UsedAssertion = InferSchemaType<typeof assertionSchema>;
