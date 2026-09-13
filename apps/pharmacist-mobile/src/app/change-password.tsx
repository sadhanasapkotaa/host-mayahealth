import React, { useEffect } from "react";
import { useRouter } from "expo-router";
import { ChangePasswordScreen } from "@/screens/change-password-screen";
import { useAuth } from "@/lib/auth-context";

export default function ChangePasswordRoute() {
  const router = useRouter();
  const auth = useAuth();

  useEffect(() => {
    if (!auth.isLoading && !auth.isAuthenticated) router.replace("/");
    if (auth.isAuthenticated && !auth.user?.mustChangePassword)
      router.replace("/(app)");
  }, [
    auth.isAuthenticated,
    auth.isLoading,
    auth.user?.mustChangePassword,
    router,
  ]);

  if (auth.isLoading || !auth.isAuthenticated || !auth.user?.mustChangePassword)
    return null;
  return <ChangePasswordScreen onSuccess={() => router.replace("/(app)")} />;
}
