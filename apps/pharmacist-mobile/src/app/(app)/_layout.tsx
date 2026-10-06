import { Stack } from "expo-router";

export default function AppLayout() {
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
