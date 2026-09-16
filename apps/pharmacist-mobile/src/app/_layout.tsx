import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ChangePasswordScreen } from "@/screens/change-password-screen";
import { LoginScreen } from "@/screens/login-screen";
import SplashScreen from "@/screens/splash-screen";
import { DarkTheme, DefaultTheme, Slot, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";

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

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <AuthRouter />
      </ThemeProvider>
    </AuthProvider>
  );
}

export const unstable_settings = { initialRouteName: "index" };
