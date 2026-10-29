import { Stack } from "expo-router";

export const unstable_settings = { initialRouteName: "index" };

export default function MoreLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
