export type OrganizationSummary = { id: string; name: string };
export type MemberOrganization = OrganizationSummary & { joinedAt: string };
export type OrganizationRosterEntry = { id: string; mayaId: string; name: string; joinedAt: string };
export const ORGANIZATION_IMPORT_LIMIT = 500;
export type OrganizationImportRow = { mayaId?: string; phone?: string };
export type OrganizationImportResult = {
  row: number;
  status: "ready_member" | "ready_invite" | "added" | "invited" | "already_member" | "already_invited" | "invalid" | "duplicate" | "no_match" | "verification_required";
};
export type OrganizationInvitation = { id: string; organization: OrganizationSummary; expiresAt: string };
export type PendingOrganizationInvitation = { id: string; phone: string; expiresAt: string };

export type Member = {
  organizations?: MemberOrganization[];
  memberId?: string;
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
  gender?: "female" | "male" | "other" | "prefer_not_to_say";
  bloodGroup?: string;
  allergiesConfirmed?: boolean;
  allergies?: Array<{ type: "medication" | "food" | "other"; value: string }>;
  avatarUrl?: string;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  member: Member;
};

export type OtpPurpose = "login" | "register";
export type OtpRequestPayload = {
  phoneNumber: string;
  purpose: OtpPurpose;
  fullName?: string;
};

export type OtpRequestResponse = {
  message: string;
  expiresIn: number;
  retryAfter: number;
};

export type OtpVerifyPayload = {
  purpose: OtpPurpose;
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
  extractedText?: string;
  extractionProvider?: string;
  extractionModel?: string;
};

export type ProfileSection =
  "identity" | "dateOfBirth" | "address" | "bloodGroup" | "allergies";
export type RewardState = "available" | "pending" | "redeemed" | "expired";
export type RewardType =
  | "profile"
  | "family"
  | "hospital"
  | "medication"
  | "healthCheck"
  | "pharmacyPurchase"
  | "redemption"
  | "campaignGrant";
export type RewardActivity = {
  _id: string;
  type: RewardType | "expiry" | "walletEvent";
  title: string;
  description?: string;
  points: number;
  state: RewardState;
  createdAt: string;
  expiresAt?: string;
  referenceId?: string;
  pharmacyId?: string;
  profileSection?: ProfileSection;
};
export type Rewards = {
  /** Compatibility alias for available points. */
  points: number;
  available: number;
  pending: number;
  held?: number;
  outstandingRecovery?: number;
  redeemed: number;
  expired: number;
  nextExpiry: { points: number; expiresAt: string } | null;
  profileSections: Array<{
    section: ProfileSection;
    completed: boolean;
    rewarded: boolean;
  }>;
  activities: RewardActivity[];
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
  gender?: "female" | "male" | "other" | "prefer_not_to_say";
  bloodGroup?: string;
  allergies?: Member["allergies"];
  allergiesConfirmed?: boolean;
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

export type DeliveryAddressInput = {
  label: string;
  recipient: string;
  phone: string;
  street: string;
  city: string;
  landmark: string;
  instructions: string;
};
export type DeliveryAddress = DeliveryAddressInput & { _id: string };
export type DeliveryAddresses = {
  addresses: DeliveryAddress[];
  defaultAddressId: string | null;
};
export type DeliveryStatus =
  | "placed"
  | "confirmed"
  | "preparing"
  | "out-for-delivery"
  | "delivered"
  | "cancelled";
export type DeliveryOrder = {
  _id: string;
  pharmacyName: string;
  items: Array<{ name: string; quantity: number }>;
  address: DeliveryAddressInput;
  status: DeliveryStatus;
  history: Array<{ status: DeliveryStatus; at: string; note: string }>;
  estimatedDelivery?: string;
  createdAt: string;
};

export const DELIVERY_FIELDS = [
  ["label", "delivery:label"],
  ["recipient", "delivery:recipient"],
  ["phone", "delivery:phone"],
  ["street", "delivery:street"],
  ["city", "delivery:city"],
  ["landmark", "delivery:landmark"],
  ["instructions", "delivery:instructions"],
] as const;
export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  placed: "delivery:placed",
  confirmed: "delivery:confirmed",
  preparing: "delivery:preparing",
  "out-for-delivery": "delivery:outForDelivery",
  delivered: "delivery:delivered",
  cancelled: "delivery:cancelled",
};
export const EMPTY_DELIVERY_ADDRESS: DeliveryAddressInput = {
  label: "",
  recipient: "",
  phone: "",
  street: "",
  city: "",
  landmark: "",
  instructions: "",
};
