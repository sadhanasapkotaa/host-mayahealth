import { useEffect } from "react";
import { clearEnrollment } from "@/lib/enrollment-store";
import { Stack, usePathname } from "expo-router";

export default function AppLayout() {
  const pathname = usePathname();
  useEffect(() => {
    if (!["/consent", "/otp", "/enrollment-vitals"].includes(pathname))
      clearEnrollment();
  }, [pathname]);
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="activity" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="lookup" options={{ headerShown: false }} />
      <Stack.Screen name="service-select" options={{ headerShown: false }} />
      <Stack.Screen name="consent" options={{ headerShown: false }} />
      <Stack.Screen name="enrollment-vitals" options={{ headerShown: false }} />
      <Stack.Screen name="otp" options={{ headerShown: false }} />
      <Stack.Screen name="purchase" options={{ headerShown: false }} />
      <Stack.Screen name="customer-record" options={{ headerShown: false }} />
      <Stack.Screen name="health-check" options={{ headerShown: false }} />
      <Stack.Screen name="health-snapshot" options={{ headerShown: false }} />
      <Stack.Screen name="redeem" options={{ headerShown: false }} />
      <Stack.Screen name="add-staff" options={{ headerShown: false }} />
      <Stack.Screen name="staff-list" options={{ headerShown: false }} />
    </Stack>
  );
}
