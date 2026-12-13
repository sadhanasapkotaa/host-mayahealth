import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { router } from "expo-router";
import { clearSession, getSession, saveSession } from "@/lib/auth-storage";
import type { TokenRefreshResponse } from "@/types/auth";
import { resolveApiBaseUrl } from "@mayahealth/api";
import Constants from "expo-constants";
import axios from "axios";

function publicAuth(path?: string) {
  return Boolean(
    path?.startsWith("/auth/") &&
    !["/auth/refresh", "/auth/logout"].includes(path),
  );
}

const API_URL = resolveApiBaseUrl(Constants.expoConfig?.extra?.apiBaseUrl);

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const session = await getSession();

  if (session?.accessToken && !publicAuth(config.url)) {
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
  
  const latest = await getSession();
  if (!latest) return null;
  await saveSession({
    ...latest,
    accessToken: response.data.accessToken,
    refreshToken: response.data.refreshToken,
  });

  return response.data.accessToken;
}

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    if (axios.isAxiosError(error) && !error.response && !axios.isCancel(error)) {
      console.error(`[API] Customer request failed before receiving a response (${error.code ?? "network error"})`);
    }
    const request = error.config;

    // Public authentication requests must never be replayed by session refresh.
    if (
      error.response?.status !== 401 ||
      request?._retry ||
      publicAuth(request?.url)
    ) {
      return Promise.reject(error);
    }

    request._retry = true;

    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null;
    });

    try {
      const token = await refreshPromise;

      if (!token) throw error;

      request.headers.Authorization = `Bearer ${token}`;

      return api(request);
    } catch (refreshError) {
      await clearSession();
      customerSessionStore.getState().clear();
      queryClient.clear();
      router.replace("/(auth)/login");
      return Promise.reject(refreshError);
    }
  },
);
