import { z } from "zod";

const field = z.string().max(160).nullable();
export const drugSchema = z
  .object({
    n: field,
    s: field,
    f: field,
    d: field,
    fr: field,
    du: field,
    q: field,
  })
  .strict();
export const extractionSchema = z
  .object({
    patient: field,
    doctor: field,
    date: field,
    drugs: z.array(drugSchema).max(20),
  })
  .strict();
export const extractionJsonSchema = z.toJSONSchema(extractionSchema);
export const reviewLineSchema = z
  .object({
    lineId: z.string(),
    disposition: z.enum(["confirmed", "rejected"]),
    value: drugSchema,
    reason: z.string().max(500),
    safetyAcknowledged: z.boolean(),
  })
  .strict();
export const correctionSchema = z
  .object({
    lineId: z.string().max(80),
    field: z.string().max(40),
    before: z.string().max(500).nullable(),
    after: z.string().max(500).nullable(),
    at: z.string().datetime(),
  })
  .strict();
export const reviewSchema = z
  .object({
    requestId: z.uuid(),
    lines: z.array(reviewLineSchema).max(20),
    corrections: z.array(correctionSchema).max(2000).optional(),
  })
  .strict();
export const fields = ["n", "s", "f", "d", "fr", "du", "q"];
