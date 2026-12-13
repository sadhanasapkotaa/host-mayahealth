import type { ApiError } from "@/types";
import { errorKey } from "@mayahealth/i18n/core";
import { apiUrl } from "./url";

let refreshPromise: Promise<boolean> | null = null;

async function fetchApi(path: string, options: RequestInit) {
  const method = options.method ?? "GET";
  try {
    const response = await fetch(apiUrl(path), options);
    if (!response.ok) console.error(`[API] ${method} returned HTTP ${response.status}`);
    return response;
  } catch (error) {
    if (!options.signal?.aborted) console.error(`[API] ${method} failed before receiving a response`);
    throw error;
  }
}

async function readJson(response: Response) {
  if (response.status === 204 || response.status === 205) return {};
  try {
    return await response.json();
  } catch {
    console.error(`[API] Could not read JSON response (HTTP ${response.status})`);
    return {};
  }
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export const tokenStore = {
  get access() {
    return typeof window === "undefined"
      ? null
      : sessionStorage.getItem("maya_access");
  },

  get refresh() {
    return typeof window === "undefined"
      ? null
      : sessionStorage.getItem("maya_refresh");
  },

  set(access: string, refresh?: string) {
    sessionStorage.setItem("maya_access", access);

    if (refresh) {
      sessionStorage.setItem("maya_refresh", refresh);
    }
  },

  clear() {
    sessionStorage.removeItem("maya_access");
    sessionStorage.removeItem("maya_refresh");
    sessionStorage.removeItem("maya_member");
  },
};

function message(error: ApiError) {
  return errorKey(
    Array.isArray(error.message)
      ? error.message[0]
      : (error.message ?? "web-client:something_went_wrong_8d886c"),
  );
}

async function refresh() {
  const refreshToken = tokenStore.refresh;

  if (!refreshToken) {
    return false;
  }

  if (!refreshPromise) {
    refreshPromise = fetchApi("/auth/refresh", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refreshToken,
      }),
    })
      .then(async (response) => {
        if (!response.ok) {
          return false;
        }

        try {
          const data = await response.json();
          tokenStore.set(data.accessToken, data.refreshToken);
        } catch {
          console.error("[API] Could not read or store the refreshed session");
          return false;
        }

        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

function forceLogout() {
  tokenStore.clear();

  if (typeof window !== "undefined") {
    window.location.href = "/login?session=expired";
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");

  const accessToken = tokenStore.access;
  const publicAuthRequest =
    path.startsWith("/auth/") &&
    !["/auth/refresh", "/auth/logout"].includes(path);

  if (accessToken && !publicAuthRequest) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetchApi(path, {
    ...options,
    headers,
  });

  // Access token expired
  if (response.status === 401 && retry && !publicAuthRequest) {
    const refreshed = await refresh();

    if (refreshed) {
      return api<T>(path, options, false);
    }

    // Refresh token expired/revoked
    forceLogout();

    throw new Error(
      "web-client:your_session_has_expired_please_sign_in_again_fd2ad6",
    );
  }

  const data = await readJson(response);

  if (!response.ok) {
    throw new ApiRequestError(
      message(data),
      response.status,
      typeof data.retryAfter === "number" ? data.retryAfter : undefined,
    );
  }

  return data as T;
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  retry = true,
  signal?: AbortSignal,
): Promise<T> {
  const headers = new Headers();

  const accessToken = tokenStore.access;

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetchApi(path, {
    method: "POST",
    headers,
    body: formData,
    signal,
  });

  if (response.status === 401 && retry) {
    const refreshed = await refresh();

    if (refreshed) {
      return apiUpload<T>(path, formData, false, signal);
    }

    forceLogout();

    throw new Error(
      "web-client:your_session_has_expired_please_sign_in_again_fd2ad6",
    );
  }

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(message(data));
  }

  return data as T;
}

export async function logout() {
  const refreshToken = tokenStore.refresh;

  try {
    if (refreshToken) {
      await api(
        "/auth/logout",
        {
          method: "POST",
          body: JSON.stringify({
            refreshToken,
          }),
        },
        false,
      );
    }
  } finally {
    tokenStore.clear();

    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }
}
