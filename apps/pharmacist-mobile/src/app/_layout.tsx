import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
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
import { LanguageProvider, useLanguage } from "@/lib/language-context";

const notoSansDevanagariAssets = {
  "NotoSansDevanagari-Regular": require("../../assets/fonts/NotoSansDevanagari-Regular.ttf"),
  "NotoSansDevanagari-Bold": require("../../assets/fonts/NotoSansDevanagari-Bold.ttf"),
};

const appFontAssets = {
  ...fontAssets,
  ...notoSansDevanagariAssets,
};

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

function RootContent({ fontsReady }: { fontsReady: boolean }) {
  const { isReady: languageReady } = useLanguage();
  const colorScheme = useColorScheme();
  if (!fontsReady || !languageReady) return <SplashScreen />;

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

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFontAssets);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <LanguageProvider>
        <RootContent fontsReady={fontsLoaded || !!fontError} />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

export const unstable_settings = { initialRouteName: "index" };
