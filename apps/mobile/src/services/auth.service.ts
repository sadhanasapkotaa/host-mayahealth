import { api } from "@/lib/api/client";
import { clearSession } from "@/lib/auth-storage";
import type {
  LoginPayload,
  Member,
  ProfileUpdate,
  RegisterPayload,
  RegisterResponse,
  Session,
} from "@/types/auth";

export async function login(payload: LoginPayload): Promise<Session> {
  const response = await api.post<Session>("/auth/login", payload);
  return response.data;
}

export async function register(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  const response = await api.post<RegisterResponse>("/auth/register", payload);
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
