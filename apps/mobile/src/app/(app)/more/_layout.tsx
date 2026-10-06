import { Stack } from "expo-router";

export const unstable_settings = { initialRouteName: "index" };

export default function MoreLayout() {
  return (
    <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
