import { Schema, type InferSchemaType } from 'mongoose';
import { MIDAS_SCOPES } from '../auth/scopes.js';

const keySchema = new Schema(
  {
    kid: { type: String, required: true },
    publicKeyPem: { type: String, required: true },
    alg: { type: String, enum: ['RS256'], required: true },
    status: {
      type: String,
      enum: ['active', 'revoked'],
      default: 'active',
      required: true,
    },
    createdAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { _id: false },
);

export const PARTNER_MODEL = 'MidasPartner';
export const partnerSchema = new Schema(
  {
    name: { type: String, trim: true, required: true },
    clientId: {
      type: String,
      required: true,
      unique: true,
      match: /^midas_[A-Z2-7]{20}$/,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'revoked'],
      default: 'active',
      required: true,
    },
    scopes: { type: [String], enum: MIDAS_SCOPES, default: [] },
    tokenVersion: { type: Number, default: 1, required: true },
    keys: {
      type: [keySchema],
      required: true,
      validate: (keys: unknown[]) => keys.length > 0,
    },
  },
  { collection: 'midas_partners', timestamps: true },
);
partnerSchema.index({ 'keys.kid': 1 }, { unique: true });
export type Partner = InferSchemaType<typeof partnerSchema>;
