import type { MemberOrganization } from '@mayahealth/types/customer';

export type Member = {
  organizations?: MemberOrganization[];
  memberId?: string;
  mayaId: string;
  fullName: string;
  email: string;
  phone?: string;
  dob?: string | null;
  dateOfBirth?: string | null;
  phoneNumber?: string;
  age?: number | null;
  address?: string;
  bloodGroup?: string;
  preferredLanguage?: string;
  isActive?: boolean;
  allergies?: { type: string; value: string }[];
  allergiesConfirmed?: boolean;

  avatarUrl?: string;
};
export type Session = {
  accessToken: string;
  refreshToken: string;
  member: Member;
};
export type ApiError = { message?: string | string[] };
export type ProfileUpdate = { fullName?: string; preferredLanguage?: string };

export type HealthActivityItem = {
  _id: string;
  title: string;
  type: string;
  recordDate: string;
};

export type HealthOverview = {
  records: number;
  medicines: number;
  allergies: number;
  recentActivity: HealthActivityItem[];
  rewardPoints: number;
  medications: Medication[];
  family: FamilyMember[];
};

export type FamilyMember = import("@mayahealth/types/family").FamilyMember;

export type HealthRecord = {
  _id: string;
  memberId: string;

  title: string;
  type: string;
  notes?: string;

  hospitalId?: string;
  hospitalName?: string;
  doctorName?: string;

  bloodPressure?: string;
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  randomBloodSugar?: number;
  spo2?: number;
  weight?: number;

  diagnosticNotes?: string;
  prescriptionNotes?: string;
  extractedText?: string;
  extractionProvider?: string;
  extractionModel?: string;

  recordDate: string;
  createdAt: string;
  updatedAt: string;
};

export type Medication = {
  _id: string;
  name: string;
  dosage?: string;
  dose?: string;
  duration?: string;
  frequency?: string;
  instructions?: string;
  form?: string;
  prescriber?: string;
  pharmacy?: string;
  quantity?: number;
  refillsRemaining?: number;
  refillDate?: string;
  times: string[];
  startDate?: string;
  endDate?: string;
  notes?: string;
  status: "active" | "inactive";
};

export type MedicationInput = Omit<Medication, "_id" | "status"> & {
  status?: Medication["status"];
};

export type { RewardType, RewardActivity } from "@mayahealth/types/customer";
export type RewardSummary = import("@mayahealth/types/customer").Rewards;
