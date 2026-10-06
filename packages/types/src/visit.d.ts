import type { PrescriptionReview } from "./prescription.js";
export type MedicineDetails = {
  times?: string[];
  instructions?: string;
  refillDate?: string;
  startDate?: string;
  endDate?: string;
  prescriber?: string;
  pharmacy?: string;
  notes?: string;
  refillsRemaining?: number;
};
export type VisitItem = MedicineDetails & {
  medicationId?: string;
  name: string;
  dosage?: string;
  form?: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  quantity?: number;
  refillsRemaining?: number;
  prescriptionLineId?: string;
};
export type CreateVisit = {
  clientVisitId: string;
  memberId: string;
  totalPrice: number;
  extractionReview?: PrescriptionReview;
  medicineDetails?: Record<string, MedicineDetails>;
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
