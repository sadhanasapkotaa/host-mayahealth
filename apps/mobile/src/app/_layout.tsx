import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import "@/global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { fontAssets } from "@mayahealth/theme/fonts";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Colors } from "@/constants/theme";
import { LanguageProvider, useLanguage } from "@/lib/language-context";
import { useAppUpdatePrompt } from "@/lib/app-update-prompt";

const palette = Colors.light;

void SplashScreen.preventAutoHideAsync();

function RootContent({ fontsReady }: { fontsReady: boolean }) {
  const { isReady: languageReady } = useLanguage();
  useAppUpdatePrompt(fontsReady && languageReady);

  if (!fontsReady || !languageReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.header },
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
        </Stack>
      </>
    </QueryClientProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    // A failed font download (e.g. flaky dev-server connection) should not
    // crash the app; text falls back to the system font instead.
    if (fontError) console.warn("Font loading failed, using system fonts:", fontError);
  }, [fontError]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <LanguageProvider>
        <RootContent fontsReady={fontsLoaded || Boolean(fontError)} />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.header,
  },
});
