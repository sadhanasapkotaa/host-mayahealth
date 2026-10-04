import type { PrescriptionReview } from "./prescription.js";
export type VisitItem = {
  medicationId?: string;
  name: string;
  dosage?: string;
  form?: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  quantity?: number;
  prescriptionLineId?: string;
};
export type CreateVisit = {
  clientVisitId: string;
  memberId: string;
  totalPrice: number;
  extractionReview?: PrescriptionReview;
  items: VisitItem[];
  manualReason?: string;
};
export type VisitResult = {
  message: string;
  visitId: string;
  medicineCount: number;
  totalPrice: number;
  purchase: unknown;
  reward: { pointsEarned: number; availableBalance: number };
};
