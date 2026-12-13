import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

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

function isLocalHost(host: string): boolean {
  return (
    isLoopback(host) ||
    host === "10.0.2.2" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.endsWith(".local")
  );
}

// Accepts "10.1.2.3", "10.1.2.3:3001", "api.example.com" or a full URL.
function normalizeExplicitUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed;
  const host = hostFromUrl(trimmed);
  if (host && isLocalHost(host)) {
    const hasPort = /:\d+$/.test(trimmed);
    return `http://${trimmed}${hasPort ? "" : `:${API_PORT}`}`;
  }
  return `https://${trimmed}`;
}

export function resolveApiBaseUrl(explicitOverride?: string): string {
  const explicit =
    explicitOverride?.trim() || process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!explicit) {
    throw new Error(
      "EXPO_PUBLIC_API_BASE_URL is not set. Run `pnpm setup` from the repo root, set the value in this app's .env (e.g. http://192.168.1.10:3001), then restart Metro with `expo start -c`.",
    );
  }
  return normalizeExplicitUrl(explicit);
}

export function createAppQueryClient() {
  // Error messages and query keys can contain response bodies or member IDs.
  function report(operation: string, error: Error) {
    const status = error instanceof ApiResponseError ? ` (HTTP ${error.status})` : "";
    console.error(`[API] ${operation} failed: ${error?.name ?? "Unknown error"}${status}`);
  }
  return new QueryClient({
    queryCache: new QueryCache({ onError: (error) => report("Query", error) }),
    mutationCache: new MutationCache({ onError: (error) => report("Mutation", error) }),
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
