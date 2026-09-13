import React from "react";
import { LoginScreen } from "@/screens/login-screen";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth-context";

type AuthStep = "login" | "register";

export default function AuthFlow() {
  const router = useRouter();
  const auth = useAuth();
  const handleLoginSuccess = () => {
    if (auth.isAuthenticated) {
      router.replace(
        auth.user?.mustChangePassword ? "/change-password" : "/(app)",
      );
    }
  };

  return <LoginScreen onSuccess={handleLoginSuccess} />;
}
