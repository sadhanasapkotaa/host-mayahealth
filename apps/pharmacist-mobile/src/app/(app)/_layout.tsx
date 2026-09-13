import { useAuth } from "@/lib/auth-context";
import { Redirect, Stack } from "expo-router";

export default function AppLayout() {
  const auth = useAuth();

  if (auth.isLoading) return null;
  if (!auth.isAuthenticated) return <Redirect href="/" />;

  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
    </Stack>
  );
}
