import { clearSession, getSession, saveSession } from "@/lib/auth-storage";
import type { TokenRefreshResponse } from "@/types/auth";
import axios from "axios";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
  console.warn(
    "EXPO_PUBLIC_API_URL is not configured. Add it to apps/mobile/.env",
  );
}

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const session = await getSession();

  if (session?.accessToken) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }

  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken() {
  const session = await getSession();

  if (!session?.refreshToken) {
    return null;
  }

  const response = await axios.post<TokenRefreshResponse>(
    `${API_URL}/auth/refresh`,
    {
      refreshToken: session.refreshToken,
    },
  );

  await saveSession({
    ...session,
    accessToken: response.data.accessToken,
    refreshToken: response.data.refreshToken,
  });

  return response.data.accessToken;
}

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const request = error.config;

    if (error.response?.status !== 401 || request?._retry) {
      return Promise.reject(error);
    }

    request._retry = true;

    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null;
    });

    try {
      const token = await refreshPromise;

      if (!token) {
        return Promise.reject(error);
      }

      request.headers.Authorization = `Bearer ${token}`;

      return api(request);
    } catch (refreshError) {
      await clearSession();
      return Promise.reject(refreshError);
    }
  },
);
