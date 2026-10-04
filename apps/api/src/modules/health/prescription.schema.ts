import { Schema } from 'mongoose';

export const CatalogSchema = new Schema(
  {
    pharmacyId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    generic: String,
    aliases: [String],
    ingredients: [String],
    strength: String,
    form: String,
    controlled: { type: Boolean, default: false },
    reviewed: { type: Boolean, default: false },
    source: String,
    version: String,
    maxDoseMg: Number,
    route: String,
  },
  { collection: 'pharmacy_catalog', timestamps: true },
);
CatalogSchema.index(
  { pharmacyId: 1, name: 1, strength: 1, form: 1 },
  { unique: true },
);

export const ExtractionDraftSchema = new Schema(
  {
    requestId: { type: String, required: true, unique: true },
    clientRequestId: { type: String, required: true },
    staffId: String,
    pharmacyId: String,
    status: {
      type: String,
      enum: ['running', 'complete', 'failed', 'reviewed'],
      required: true,
    },
    model: String,
    catalogVersion: String,
    sealed: String,
    expiresAt: { type: Date, required: true },
  },
  { collection: 'prescription_drafts', timestamps: true },
);
ExtractionDraftSchema.index(
  { staffId: 1, clientRequestId: 1 },
  { unique: true },
);
ExtractionDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const CorrectionAuditSchema = new Schema(
  {
    visitId: String,
    batchId: String,
    requestId: String,
    staffId: String,
    pharmacyId: String,
    model: String,
    catalogVersion: String,
    sealed: String,
    expiresAt: { type: Date, required: true },
  },
  { collection: 'prescription_corrections', timestamps: true },
);
CorrectionAuditSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
CorrectionAuditSchema.index(
  { staffId: 1, requestId: 1, batchId: 1 },
  { unique: true, partialFilterExpression: { batchId: { $type: 'string' } } },
);

export const ExtractionLimitSchema = new Schema(
  {
    _id: String,
    lease: String,
    count: { type: Number, default: 0 },
    expiresAt: Date,
  },
  { collection: 'prescription_limits' },
);
ExtractionLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
