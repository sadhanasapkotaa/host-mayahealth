import { AuthProvider } from "@/lib/auth-context";
import { DarkTheme, DefaultTheme, Slot, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <Slot />
      </ThemeProvider>
    </AuthProvider>
  );
}

export const unstable_settings = {
  initialRouteName: "index",
};

export function ErrorBoundary({ error }: { error: Error }) {
  return null;
}

void ErrorBoundary;
