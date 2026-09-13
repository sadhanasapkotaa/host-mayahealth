import { useAuth } from "@/lib/auth-context";
import { RegisterScreen } from "@/screens/register-screen";
import { useRouter } from "expo-router";
import { useEffect } from "react";

export default function RegisterRoute() {
  const router = useRouter();
  const auth = useAuth();

  useEffect(() => {
    if (auth.isAuthenticated) router.replace("/(app)");
  }, [auth.isAuthenticated, router]);

  if (auth.isAuthenticated) return null;

  return (
    <RegisterScreen
      onSuccess={() => router.replace("/(app)")}
      onSwitchToLogin={() => router.replace("/")}
    />
  );
}
