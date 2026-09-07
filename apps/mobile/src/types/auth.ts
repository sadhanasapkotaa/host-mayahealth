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
  email: string;
  password: string;
};

export type RegisterPayload = {
  fullName: string;
  email: string;
  password: string;
};

export type RegisterResponse = {
  mayaId: string;
  fullName: string;
  email: string;
  preferredLanguage?: string;
};