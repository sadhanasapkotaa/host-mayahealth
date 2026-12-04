import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ChangePasswordScreen } from "@/screens/change-password-screen";
import { LoginScreen } from "@/screens/login-screen";
import SplashScreen from "@/screens/splash-screen";
import { DarkTheme, DefaultTheme, Slot, ThemeProvider } from "expo-router";
import { ActivityIndicator, View, useColorScheme } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { fontAssets } from "@mayahealth/theme/fonts";
import { useFonts } from "expo-font";
import { LanguageProvider, useLanguage } from "@/lib/language-context";
import { useAppUpdatePrompt } from "@/lib/app-update-prompt";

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
  useAppUpdatePrompt(fontsReady && languageReady);
  const colorScheme = useColorScheme();
  if (!fontsReady || !languageReady)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );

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
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  if (fontError) throw fontError;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <LanguageProvider>
        <RootContent fontsReady={fontsLoaded} />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

export const unstable_settings = { initialRouteName: "index" };
