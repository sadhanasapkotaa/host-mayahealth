import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, Spacing } from "@/constants/theme";
import { storeConfig } from "@/config/store-config";
import { useAuth } from "@/lib/auth-context";

const palette = Colors.light;

interface ChangePasswordScreenProps {
  onSuccess: () => void;
}

export function ChangePasswordScreen({ onSuccess }: ChangePasswordScreenProps) {
  const auth = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async () => {
    setError("");

    if (!currentPassword) {
      setError("Current password is required");
      return;
    }
    if (newPassword.length < 12) {
      setError("New password must be at least 12 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await auth.changePassword(currentPassword, newPassword);
      onSuccess();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Password change failed. Try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Pharmacy staff portal"
          />

          <View style={styles.content}>
            <Text style={styles.kicker}>PASSWORD UPDATE REQUIRED</Text>
            <Text style={styles.title}>Choose a new password.</Text>
            <Text style={styles.body}>
              Update your temporary password before continuing to the staff
              portal.
            </Text>

            <View style={styles.form}>
              <Field
                label="Current password"
                value={currentPassword}
                onChangeText={(value) => {
                  setCurrentPassword(value);
                  setError("");
                }}
                secureTextEntry
              />
              <Field
                label="New password"
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  setError("");
                }}
                placeholder="Minimum 12 characters"
                secureTextEntry
              />
              <Field
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  setError("");
                }}
                secureTextEntry
              />

              {error ? <Notice tone="error">{error}</Notice> : null}

              <PrimaryButton
                label={loading ? "Updating password..." : "Update password"}
                onPress={handleChangePassword}
                disabled={loading}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingBottom: Spacing.five },
  content: { flex: 1 },
  kicker: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.textSecondary,
    marginTop: Spacing.three,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: palette.text,
    marginTop: Spacing.one,
    lineHeight: 34,
  },
  body: {
    fontSize: 16,
    color: palette.textSecondary,
    marginTop: Spacing.two,
    lineHeight: 24,
  },
  form: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
});
import { getItemAsync, setItemAsync, deleteItemAsync } from "expo-secure-store";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3000";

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
