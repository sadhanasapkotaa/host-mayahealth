export type Member = {
  mayaId: string;
  fullName: string;
  email: string;
  preferredLanguage?: string;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  member: Member;
};

export type LoginPayload = {
  phoneNumber: string;
  password: string;
};

export type RegisterPayload = {
  fullName: string;
  email: string;
  password: string;
};

export type RegisterResponse = Member;

export type TokenRefreshResponse = {
  accessToken: string;
  refreshToken: string;
};

export type HealthOverview = {
  records: number;
  medicines: number;
  allergies: number;
  recentActivity: HealthRecord[];
};

export type HealthRecord = {
  _id?: string;
  title: string;
  type?: string;
  notes?: string;
  recordDate?: string;
  createdAt?: string;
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
  fullName?: string;
  preferredLanguage?: string;
};

export type RecordPayload = {
  title: string;
  type?: string;
  notes?: string;
  recordDate?: string;
};
