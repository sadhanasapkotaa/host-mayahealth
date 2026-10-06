export type Member = {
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
  avatarUrl?: string;
};
export type Session = { accessToken: string; refreshToken: string; member: Member }
export type ApiError = { message?: string | string[] }
export type ProfileUpdate = { fullName?: string; preferredLanguage?: string }

export type HealthActivityItem = {
  _id: string
  title: string
  type: string
  recordDate: string
}

export type HealthOverview = {
  records: number
  medicines: number
  allergies: number
  recentActivity: HealthActivityItem[]
  rewardPoints: number
  medications: Medication[]
  family : FamilyMember[]
}

export type FamilyMember = {
  _id: string
  fullName: string
  relationship: string
  dob?: string
  age?: number
  bloodGroup?: string
  phone?: string
  address?: string
}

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

  recordDate: string;
  createdAt: string;
  updatedAt: string;
};

export type Medication = {
  _id: string
  name: string
  dosage?: string
  dose?: string
  duration?: string
  frequency?: string
  instructions?: string
  form?: string
  prescriber?: string
  pharmacy?: string
  quantity?: number
  refillsRemaining?: number
  refillDate?: string
  times: string[]
  startDate?: string
  endDate?: string
  notes?: string
  status: 'active' | 'inactive'
}

export type MedicationInput = Omit<Medication, '_id' | 'status'> & {
  status?: Medication['status']
}

export type RewardType = 'profile' | 'family' | 'hospital' | 'medication'
export type RewardActivity = { _id: string; type: RewardType; title: string; points: number; description?: string; createdAt: string }
export type RewardSummary = {
  points: number;
  tier: string;
  nextTier: string;
  nextTierAt: number;
  activities: {
    _id: string;
    referenceId: string;
    title: string;
    description: string;
    points: number;
    type: RewardType;
    createdAt: string;
    updatedAt: string;
  }[];
};