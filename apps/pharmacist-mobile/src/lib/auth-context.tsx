import {
  createContext,
  ReactNode,
  useContext,
  useCallback,
  useEffect,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  apiClient,
  deleteStoredValue,
  getStoredValue,
  setStoredValue,
} from "./api-client";
import type { AuthResponse, StaffUser } from "@mayahealth/types";
import { staffSessionStore, useStaffSession } from "./session-store";
import { queryClient } from "./query-client";

export type AuthState =
  "loading" | "unauthenticated" | "needsPasswordChange" | "authenticated";

interface AuthContextType {
  user: StaffUser | null;
  authState: AuthState;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionExpiredMessage: string | null;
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
  const user = useStaffSession((state) => state.user);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);

  const refreshStoredSession = useCallback(async () => {
    const tokens = await apiClient.getStoredTokens();
    if (!tokens) {
      staffSessionStore.getState().clear();
      queryClient.clear();
      setMustChangePassword(false);
      return;
    }
    const accessToken = await apiClient.silentRefresh(tokens.refreshToken);
    if (!accessToken) {
      staffSessionStore.getState().clear();
      queryClient.clear();
      setMustChangePassword(false);
      return;
    }
    const [userData, storedMustChange] = await Promise.all([
      getStoredValue("staffUser"),
      getStoredValue("mustChangePassword"),
    ]);
    if (userData) {
      const restoredUser = JSON.parse(userData) as StaffUser;
      const forced =
        storedMustChange === "true" || restoredUser.mustChangePassword === true;
      staffSessionStore
        .getState()
        .setUser({ ...restoredUser, mustChangePassword: forced });
      setMustChangePassword(forced);
    }
  }, []);

  const bootstrapAsync = useCallback(async () => {
    try {
      await refreshStoredSession();
    } catch (e) {
      console.error("[v0] Bootstrap error:", e);
    } finally {
      setIsLoading(false);
    }
  }, [refreshStoredSession]);

  useEffect(() => {
    void Promise.resolve().then(bootstrapAsync);

    const unsubscribe = apiClient.onSessionExpired(() => {
      staffSessionStore.getState().clear();
      queryClient.clear();
      setSessionExpiredMessage(
        "pharmacist-auth-context:your_session_expired_please_sign_in_again_4b190c",
      );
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
  }, [bootstrapAsync, refreshStoredSession]);

  const login = async (staffId: string, password: string) => {
    const response = await apiClient.request<AuthResponse>(
      "/staff-auth/login",
      {
        method: "POST",
        body: JSON.stringify({ staffId, password }),
      },
    );
    await apiClient.saveTokens({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    });
    const forced = response.staff.mustChangePassword === true;
    await Promise.all([
      setStoredValue("staffUser", JSON.stringify(response.staff)),
      setStoredValue("mustChangePassword", String(forced)),
    ]);
    staffSessionStore
      .getState()
      .setUser({ ...response.staff, mustChangePassword: forced });
    setMustChangePassword(forced);
    setSessionExpiredMessage(null);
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
    await Promise.all([
      setStoredValue("staffUser", JSON.stringify(updatedUser)),
      setStoredValue("mustChangePassword", "false"),
    ]);
    staffSessionStore
      .getState()
      .setUser({ ...updatedUser, mustChangePassword: false });
    setMustChangePassword(false);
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
      await Promise.all([
        deleteStoredValue("staffUser"),
        deleteStoredValue("mustChangePassword"),
      ]);
      staffSessionStore.getState().clear();
      queryClient.clear();
      setMustChangePassword(false);
      setSessionExpiredMessage(null);
    } catch (e) {
      console.error("[v0] Logout error:", e);
      throw e;
    }
  };

  const clearSessionExpiredMessage = () => {
    setSessionExpiredMessage(null);
  };

  const authState: AuthState = isLoading
    ? "loading"
    : !user
      ? "unauthenticated"
      : mustChangePassword
        ? "needsPasswordChange"
        : "authenticated";

  const value: AuthContextType = {
    user,
    authState,
    isLoading,
    isAuthenticated: authState === "authenticated",
    sessionExpiredMessage,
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
