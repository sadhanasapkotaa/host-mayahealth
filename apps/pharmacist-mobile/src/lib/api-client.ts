import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  parseJsonResponse,
  resolveApiBaseUrl,
} from "@mayahealth/api";
import type { AsyncKeyValueStorage } from "@mayahealth/store";
import type { AuthResponse, AuthTokens } from "@mayahealth/types";

const API_BASE_URL = resolveApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL,
);
const REQUEST_TIMEOUT_MS = 20_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    console.error(controller.signal.aborted
      ? "[API] Pharmacist request timed out"
      : "[API] Pharmacist request failed before receiving a response");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getStoredValue(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof window === "undefined"
      ? null
      : window.localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

export async function setStoredValue(
  key: string,
  value: string,
): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteStoredValue(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

const storage: AsyncKeyValueStorage = {
  getItem: getStoredValue,
  setItem: setStoredValue,
  removeItem: deleteStoredValue,
};

class ApiClient {
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];
  private sessionExpiredHandler: (() => void) | null = null;

  onSessionExpired(handler: () => void) {
    this.sessionExpiredHandler = handler;
    return () => {
      if (this.sessionExpiredHandler === handler)
        this.sessionExpiredHandler = null;
    };
  }

  async getStoredTokens(): Promise<AuthTokens | null> {
    try {
      const accessToken = await storage.getItem("accessToken");
      const refreshToken = await storage.getItem("refreshToken");
      return accessToken && refreshToken ? { accessToken, refreshToken } : null;
    } catch (e) {
      console.error("[v0] Failed to retrieve stored tokens:", e);
      return null;
    }
  }

  async saveTokens(tokens: AuthTokens): Promise<void> {
    try {
      await storage.setItem("accessToken", tokens.accessToken);
      await storage.setItem("refreshToken", tokens.refreshToken);
    } catch (e) {
      console.error("[v0] Failed to save tokens:", e);
      throw e;
    }
  }

  async clearTokens(): Promise<void> {
    try {
      await storage.removeItem("accessToken");
      await storage.removeItem("refreshToken");
    } catch (e) {
      console.error("[v0] Failed to clear tokens:", e);
    }
  }

  private notifySubscribers(token: string) {
    this.refreshSubscribers.forEach((callback) => callback(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(callback: (token: string) => void) {
    this.refreshSubscribers.push(callback);
  }

  /**
   * Returns the new access token, or null when the server rejected the
   * refresh token (session really expired). Network failures / timeouts
   * throw instead, so callers don't log the user out just because the API
   * was unreachable.
   */
  async silentRefresh(refreshToken: string): Promise<string | null> {
    let response: Response;
    try {
      response = await fetchWithTimeout(`${API_BASE_URL}/staff-auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
    } catch (e) {
      console.warn(
        `[api] Could not reach ${API_BASE_URL} to refresh session. Check EXPO_PUBLIC_API_BASE_URL and that the API is running.`,
        e,
      );
      throw new Error("pharmacist-api-client:network_unreachable");
    }

    if (response.status === 401 || response.status === 403) {
      await this.clearTokens();
      return null;
    }
    if (!response.ok) {
      throw new Error(`Refresh failed: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as AuthResponse;
    await this.saveTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return data.accessToken;
  }

  async uploadFile<T>(
    endpoint: string,
    uri: string,
    fileName: string,
    mimeType: string,
  ): Promise<T> {
    const tokens = await this.getStoredTokens();
    const result = await FileSystem.uploadAsync(
      `${API_BASE_URL}${endpoint}`,
      uri,
      {
        fieldName: "file",
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        mimeType,
        parameters: {},
        headers: tokens?.accessToken
          ? { Authorization: `Bearer ${tokens.accessToken}` }
          : undefined,
      },
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Upload failed: ${result.status} ${result.body}`);
    }
    return JSON.parse(result.body) as T;
  }

  async upload<T>(endpoint: string, formData: FormData): Promise<T> {
    const tokens = await this.getStoredTokens();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      body: formData,
      headers: tokens?.accessToken
        ? { Authorization: `Bearer ${tokens.accessToken}` }
        : undefined,
    });
    if (!response.ok) {
      throw new Error(
        `Upload failed: ${response.status} ${await response.text()}`,
      );
    }
    return response.json() as Promise<T>;
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    let tokens = await this.getStoredTokens();

    let response = await fetchWithTimeout(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
        ...(tokens?.accessToken && {
          Authorization: `Bearer ${tokens.accessToken}`,
        }),
      },
    });

    if (response.status === 401 && tokens?.refreshToken && !this.isRefreshing) {
      this.isRefreshing = true;

      let newAccessToken: string | null;
      try {
        newAccessToken = await this.silentRefresh(tokens.refreshToken);
      } finally {
        this.isRefreshing = false;
      }

      if (newAccessToken) {
        this.notifySubscribers(newAccessToken);

        response = await fetchWithTimeout(`${API_BASE_URL}${endpoint}`, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options.headers,
            Authorization: `Bearer ${newAccessToken}`,
          },
        });
      } else {
        this.sessionExpiredHandler?.();
        return Promise.reject(new Error("pharmacist-api-client:session_expired_b82819"));
      }
    }

    return parseJsonResponse<T>(response);
  }
}

export const apiClient = new ApiClient();
