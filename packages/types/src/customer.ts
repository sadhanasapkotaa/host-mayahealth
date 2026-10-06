export type Member = {
  mayaId: string;
  fullName: string;
  email: string;
  phone?: string;
  phoneNumber?: string;
  dateOfBirth?: string | null;
  dob?: string | null;
  age?: number | null;
  address?: string;
  preferredLanguage?: string;
  bloodGroup?: string;
  allergies?: Array<{ type: "medication" | "food" | "other"; value: string }>;
  avatarUrl?: string;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  member: Member;
};

export type OtpRequestPayload = {
  phoneNumber: string;
  fullName: string;
};

export type OtpRequestResponse = {
  message: string;
  expiresIn: number;
  retryAfter: number;
};

export type OtpVerifyPayload = {
  phoneNumber: string;
  otp: string;
};

export type TokenRefreshResponse = {
  accessToken: string;
  refreshToken: string;
};

export type HealthOverview = {
  records: number;
  medicines: number;
  allergies: number;
  recentActivity: HealthRecord[];
  rewardPoints?: number;
  family?: import("./family.js").FamilyMember[];
  medications?: Medication[];
};

export type HealthRecord = {
  _id?: string;
  title: string;
  type?: string;
  notes?: string;
  recordDate?: string;
  createdAt?: string;
  hospitalId?: string;
  hospitalName?: string;
  doctorName?: string;
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  randomBloodSugar?: number;
  spo2?: number;
  weight?: number;
  diagnosticNotes?: string;
  prescriptionNotes?: string;
};

export type Rewards = {
  points: number;
  tier: string;
  nextTier: string;
  nextTierAt: number;
  activities: Array<{
    title: string;
    description: string;
    points: number;
    createdAt?: string;
  }>;
};

export type Medication = {
  _id?: string;
  name: string;
  dosage?: string;
  dose?: string;
  duration?: string;
  startDate?: string;
  endDate?: string;
  form?: string;
  frequency?: string;
  times?: string[];
  instructions?: string;
  quantity?: number;
  refillsRemaining?: number;
  prescriber?: string;
  pharmacy?: string;
  notes?: string;
  status?: string;
  refillDate?: string;
};

export type AskMayaResponse = {
  answer: string;
};

export type MemberIdentity = {
  memberId: string;
  mayaId: string;
};

export type ProfileUpdate = {
  dateOfBirth?: string | null;
  phone?: string;
  address?: string;
  fullName?: string;
  preferredLanguage?: string;
  bloodGroup?: string;
  allergies?: Member["allergies"];
};

export type RecordPayload = {
  title: string;
  type?: string;
  notes?: string;
  recordDate?: string;
};

export const VITAL_KEYS = [
  "systolic",
  "diastolic",
  "pulse",
  "randomBloodSugar",
  "spo2",
  "weight",
] as const;
export type VitalKey = (typeof VITAL_KEYS)[number];
export type VitalsUpdate = Partial<Record<VitalKey, number>>;
export type CurrentVitals = VitalsUpdate & {
  metadata?: Partial<
    Record<
      VitalKey,
      { updatedAt: string; source: "customer" | "pharmacist" | "legacy" }
    >
  >;
};
