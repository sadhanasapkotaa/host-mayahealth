import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { AppState } from "react-native";
import * as SecureStore from "expo-secure-store";
import { apiClient, AuthTokens, StaffUser } from "./api-client";

interface AuthContextType {
  user: StaffUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionExpiredMessage: string | null;
  register: (
    fullName: string,
    password: string,
    pharmacyName: string,
    role: string,
  ) => Promise<void>;
  login: (staffId: string, password: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  clearSessionExpiredMessage: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);

  useEffect(() => {
    bootstrapAsync();

    const unsubscribe = apiClient.onSessionExpired(() => {
      setUser(null);
      setSessionExpiredMessage("Your session expired. Please sign in again.");
    });

    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") {
          refreshStoredSession();
        }
      },
    );

    return () => {
      unsubscribe();
      appStateSubscription.remove();
    };
  }, []);

  const refreshStoredSession = async () => {
    const tokens = await apiClient.getStoredTokens();
    if (!tokens) return;
    const accessToken = await apiClient.silentRefresh(tokens.refreshToken);
    if (!accessToken) {
      setUser(null);
      return;
    }
    const userData = await SecureStore.getItemAsync("staffUser");
    if (userData) setUser(JSON.parse(userData) as StaffUser);
  };

  const bootstrapAsync = async () => {
    try {
      await refreshStoredSession();
    } catch (e) {
      console.error("[v0] Bootstrap error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    fullName: string,
    password: string,
    pharmacyName: string,
    role: string,
  ) => {
    try {
      const response = await apiClient.request<any>("/staff-auth/register", {
        method: "POST",
        body: JSON.stringify({ fullName, password, pharmacyName, role }),
      });
      await apiClient.saveTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      await SecureStore.setItemAsync(
        "staffUser",
        JSON.stringify(response.staff),
      );
      setUser(response.staff);
    } catch (e) {
      console.error("[v0] Register error:", e);
      throw e;
    }
  };

  const login = async (staffId: string, password: string) => {
    try {
      const response = await apiClient.request<any>("/staff-auth/login", {
        method: "POST",
        body: JSON.stringify({ staffId, password }),
      });
      await apiClient.saveTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      await SecureStore.setItemAsync(
        "staffUser",
        JSON.stringify(response.staff),
      );
      setUser(response.staff);
      setSessionExpiredMessage(null);
    } catch (e) {
      console.error("[v0] Login error:", e);
      throw e;
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
  ) => {
    const response = await apiClient.request<{ staff: StaffUser }>(
      "/staff-auth/change-password",
      {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      },
    );
    const updatedUser =
      response.staff ?? ({ ...user, mustChangePassword: false } as StaffUser);
    await SecureStore.setItemAsync("staffUser", JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const logout = async () => {
    try {
      const tokens = await apiClient.getStoredTokens();
      if (tokens?.refreshToken) {
        try {
          await apiClient.request("/staff-auth/logout", {
            method: "POST",
            body: JSON.stringify({ refreshToken: tokens.refreshToken }),
          });
        } catch (e) {
          console.error("[v0] Logout API call failed:", e);
        }
      }
      await apiClient.clearTokens();
      await SecureStore.deleteItemAsync("staffUser");
      setUser(null);
      setSessionExpiredMessage(null);
    } catch (e) {
      console.error("[v0] Logout error:", e);
      throw e;
    }
  };

  const clearSessionExpiredMessage = () => {
    setSessionExpiredMessage(null);
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    sessionExpiredMessage,
    register,
    login,
    changePassword,
    logout,
    clearSessionExpiredMessage,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
