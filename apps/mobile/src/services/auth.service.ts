import { api } from "@/lib/api/client";
import { clearSession } from "@/lib/auth-storage";
import type {
  PasswordActionResponse,
  PasswordActionPayload,
  PasswordLoginPayload,
  OtpPurpose,
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
  Member,
  ProfileUpdate,
  Session,
} from "@/types/auth";

export async function verifyOtp(
  payload: OtpVerifyPayload,
): Promise<PasswordActionResponse> {
  const response = await api.post<PasswordActionResponse>(
    "/auth/otp/verify",
    payload,
  );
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

export async function login(payload: PasswordLoginPayload): Promise<Session> {
  return (await api.post<Session>("/auth/login", payload)).data;
}
export async function completePassword(
  purpose: OtpPurpose,
  payload: PasswordActionPayload,
): Promise<Session | { success: boolean }> {
  const path =
    purpose === "register"
      ? "/auth/register"
      : purpose === "password_setup"
        ? "/auth/password/setup"
        : "/auth/password/reset";
  return (await api.post<Session | { success: boolean }>(path, payload)).data;
}
