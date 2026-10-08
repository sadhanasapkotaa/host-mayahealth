import { api } from "@/lib/api/client";
import { clearSession } from "@/lib/auth-storage";
import type {
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
  Member,
  ProfileUpdate,
  Session,
} from "@/types/auth";

export async function verifyOtp(payload: OtpVerifyPayload): Promise<Session> {
  const response = await api.post<Session>("/auth/otp/verify", payload);
  return response.data;
}

export async function requestOtp(
  payload: OtpRequestPayload,
): Promise<OtpRequestResponse> {
  const response = await api.post<OtpRequestResponse>(
    "/auth/otp/request",
    payload,
  );
  return response.data;
}

export async function updateProfile(payload: ProfileUpdate): Promise<Member> {
  const response = await api.patch<Member>("/members/me", payload);
  return response.data;
}

export async function logout(refreshToken: string) {
  try {
    await api.post("/auth/logout", { refreshToken });
  } finally {
    await clearSession();
  }
}
