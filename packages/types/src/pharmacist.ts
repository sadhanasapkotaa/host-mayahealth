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
  preferredLanguage?: 'en' | 'ne';
}

export interface AuthResponse extends AuthTokens {
  staff: StaffUser;
}
