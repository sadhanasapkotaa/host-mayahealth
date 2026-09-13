import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { LoginScreen } from "@/screens/login-screen";
import { useAuth } from "@/lib/auth-context";
import { Colors } from "@/constants/theme";

export default function EntryScreen() {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!auth.isLoading && auth.isAuthenticated) {
      router.replace("/(app)");
    }
  }, [auth.isAuthenticated, auth.isLoading, router]);

  if (auth.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#0E7490" />
      </View>
    );
  }

  if (auth.isAuthenticated) {
    return <Redirect href="/(app)" />;
  }

  return (
    <LoginScreen
      onSuccess={() =>
        router.replace(
          auth.user?.mustChangePassword ? "/change-password" : "/(app)",
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.background,
  },
});
