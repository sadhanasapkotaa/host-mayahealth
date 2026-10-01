import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ChangePasswordScreen } from "@/screens/change-password-screen";
import { LoginScreen } from "@/screens/login-screen";
import SplashScreen from "@/screens/splash-screen";
import { DarkTheme, DefaultTheme, Slot, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { fontAssets } from "@mayahealth/theme/fonts";
import { useFonts } from "expo-font";

function AuthRouter() {
  const auth = useAuth();

  if (auth.authState === "loading") return <SplashScreen />;
  if (auth.authState === "unauthenticated")
    return <LoginScreen onSuccess={() => undefined} />;
  if (auth.authState === "needsPasswordChange") {
    return <ChangePasswordScreen isForcedChange onSuccess={() => undefined} />;
  }
  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  if (!fontsLoaded && !fontError) return <SplashScreen />;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider
          value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
        >
          <AuthRouter />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export const unstable_settings = { initialRouteName: "index" };
