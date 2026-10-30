export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface StaffUser {
  staffId: string;
  fullName: string;
  pharmacyId: string;
  pharmacyName: string;
  role: string;
  mustChangePassword?: boolean;
  preferredLanguage?: "en" | "ne";
}

export interface AuthResponse extends AuthTokens {
  staff: StaffUser;
}

export type EnrollmentOtpRequest = {
  phone: string;
  requestId: string;
  consentAccepted: true;
};
export type EnrollmentOtpVerify = EnrollmentOtpRequest & { otp: string };
export type EnrollmentVerification = {
  verificationProof: string;
  expiresIn: number;
};
export type EnrollmentResult = {
  memberId: string;
  mayaId: string;
  fullName: string;
  phone: string;
  phoneVerified: boolean;
};
export type EnrollmentRequest = EnrollmentOtpRequest & {
  verificationProof: string;
  fullName: string;
  vitals: {
    systolic?: number;
    diastolic?: number;
    pulse?: number;
    randomBloodSugar?: number;
    weight?: number;
    spo2?: number;
  };
};
