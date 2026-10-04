import { z } from "zod";
export type Drug = {
  n: string | null;
  s: string | null;
  f: string | null;
  d: string | null;
  fr: string | null;
  du: string | null;
  q: string | null;
};
export type Extraction = {
  patient: string | null;
  doctor: string | null;
  date: string | null;
  drugs: Drug[];
};
export type Candidate = {
  id: string;
  name: string;
  score: number;
  controlled: boolean;
};
export type ExtractedLine = {
  lineId: string;
  raw: Drug;
  candidates: Candidate[];
  flags: string[];
  normalized: Drug;
};
export type ReviewLine = {
  lineId: string;
  disposition: "confirmed" | "rejected";
  value: Drug;
  reason: string;
  safetyAcknowledged: boolean;
};
export type Correction = {
  lineId: string;
  field: string;
  before: string | null;
  after: string | null;
  at: string;
};
export type PrescriptionReview = {
  requestId: string;
  lines: ReviewLine[];
  corrections?: Correction[];
};
export type ExtractionResult = {
  extraction: Extraction;
  lines: ExtractedLine[];
  timings: Record<string, number>;
  model: string;
  catalogVersion: string;
};
export type ExtractionEvent = { v: 1; requestId: string; seq: number } & (
  | { type: "accepted"; model: string; catalogVersion: string }
  | {
      type: "header";
      field: "patient" | "doctor" | "date";
      value: string | null;
    }
  | { type: "line"; line: ExtractedLine }
  | { type: "complete"; result: ExtractionResult }
  | { type: "error"; code: string; retryable: boolean }
);
export const drugSchema: z.ZodType<Drug>;
export const extractionSchema: z.ZodType<Extraction>;
export const extractionJsonSchema: Record<string, unknown>;
export const reviewLineSchema: z.ZodType<ReviewLine>;
export const reviewSchema: z.ZodType<PrescriptionReview>;
export const correctionSchema: z.ZodType<Correction>;
export const fields: (keyof Drug)[];
