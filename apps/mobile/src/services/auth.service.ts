import { api } from "@/lib/api/client";
import type {
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  Session,
} from "@/types/auth";

export async function login(
  payload: LoginPayload,
): Promise<Session> {
  const response = await api.post<Session>(
    "/auth/login",
    payload,
  );

  return response.data;
}

export async function register(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  const response = await api.post<RegisterResponse>(
    "/auth/register",
    payload,
  );

  return response.data;
}