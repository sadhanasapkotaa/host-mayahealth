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

const palette = Colors.light;

void SplashScreen.preventAutoHideAsync();

const notoSansDevanagariAssets = {
  "NotoSansDevanagari-Regular": require("../../assets/fonts/NotoSansDevanagari-Regular.ttf"),
  "NotoSansDevanagari-Bold": require("../../assets/fonts/NotoSansDevanagari-Bold.ttf"),
};

const appFontAssets = {
  ...fontAssets,
  ...notoSansDevanagariAssets,
};

function RootContent({ fontsReady }: { fontsReady: boolean }) {
  const { isReady: languageReady } = useLanguage();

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
  const [fontsLoaded, fontError] = useFonts(appFontAssets);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <LanguageProvider>
        <RootContent fontsReady={fontsLoaded || !!fontError} />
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
