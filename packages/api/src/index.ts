import { QueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 3001;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);

function isLoopback(host: string): boolean {
  return LOOPBACK_HOSTS.has(host) || host.startsWith("127.");
}

function hostFromUrl(value?: string | null): string | null {
  if (!value) return null;
  const authority = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").split("/")[0];
  if (!authority) return null;
  if (authority.startsWith("[")) {
    const end = authority.indexOf("]");
    return end > 0 ? authority.slice(1, end) : null;
  }
  return authority.split(":")[0] || null;
}

export function resolveApiBaseUrl(explicitOverride?: string): string {
  const explicit =
    explicitOverride ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, "");

  const host =
    hostFromUrl(Constants.expoConfig?.hostUri) ??
    hostFromUrl(Constants.experienceUrl);

  if (!host) return `http://localhost:${API_PORT}`;

  if (Platform.OS === "android" && isLoopback(host)) {
    return `http://10.0.2.2:${API_PORT}`;
  }

  return `http://${host}:${API_PORT}`;
}

export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
    },
  });
}

export const queryKeys = {
  customer: {
    healthOverview: (memberId: string) =>
      ["customer", memberId, "health-overview"] as const,
  },
  pharmacist: {
    dashboardActivity: (staffId: string) =>
      ["pharmacist", staffId, "dashboard-activity"] as const,
    dashboardStats: (staffId: string) =>
      ["pharmacist", staffId, "dashboard-stats"] as const,
  },
};

export class ApiResponseError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    statusText: string,
  ) {
    super(`API error: ${status} ${body || statusText}`);
    this.name = "ApiResponseError";
  }
}

export async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new ApiResponseError(
      response.status,
      await response.text(),
      response.statusText,
    );
  }
  return response.json() as Promise<T>;
}
