import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3001";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface StaffUser {
  staffId: string;
  fullName: string;
  pharmacyId: string;
  pharmacyName: string;
  role: string;
  mustChangePassword?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  staff: StaffUser;
}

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
      const accessToken = await getItemAsync("accessToken");
      const refreshToken = await getItemAsync("refreshToken");
      return accessToken && refreshToken ? { accessToken, refreshToken } : null;
    } catch (e) {
      console.error("[v0] Failed to retrieve stored tokens:", e);
      return null;
    }
  }

  async saveTokens(tokens: AuthTokens): Promise<void> {
    try {
      await setItemAsync("accessToken", tokens.accessToken);
      await setItemAsync("refreshToken", tokens.refreshToken);
    } catch (e) {
      console.error("[v0] Failed to save tokens:", e);
      throw e;
    }
  }

  async clearTokens(): Promise<void> {
    try {
      await deleteItemAsync("accessToken");
      await deleteItemAsync("refreshToken");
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

  async silentRefresh(refreshToken: string): Promise<string | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/staff-auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          await this.clearTokens();
          this.sessionExpiredHandler?.();
          return null;
        }
        throw new Error(`Refresh failed: ${response.statusText}`);
      }

      const data = (await response.json()) as AuthResponse;
      await this.saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      return data.accessToken;
    } catch (e) {
      console.error("[v0] Silent refresh error:", e);
      return null;
    }
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    let tokens = await this.getStoredTokens();

    let response = await fetch(`${API_BASE_URL}${endpoint}`, {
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

      const newAccessToken = await this.silentRefresh(tokens.refreshToken);

      this.isRefreshing = false;

      if (newAccessToken) {
        this.notifySubscribers(newAccessToken);

        response = await fetch(`${API_BASE_URL}${endpoint}`, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options.headers,
            Authorization: `Bearer ${newAccessToken}`,
          },
        });
      } else {
        this.sessionExpiredHandler?.();
        return Promise.reject(new Error("Session expired"));
      }
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `API error: ${response.status} ${errorText || response.statusText}`,
      );
    }

    return response.json() as Promise<T>;
  }
}

export const apiClient = new ApiClient();
