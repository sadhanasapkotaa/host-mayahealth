import React, { useState } from "react";
import { ScrollView, View, Text, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, Spacing } from "@/constants/theme";
import { storeConfig } from "@/config/store-config";
import { useAuth } from "@/lib/auth-context";

const palette = Colors.light;

interface LoginScreenProps {
  onSuccess: () => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const auth = useAuth();
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");

    if (!staffId.trim()) {
      setError("Staff ID is required");
      return;
    }
    if (!password) {
      setError("Password is required");
      return;
    }

    setLoading(true);
    try {
      await auth.login(staffId, password);
      auth.clearSessionExpiredMessage();
      onSuccess();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Login failed. Try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Pharmacy staff portal"
          />

          <View style={styles.content}>
            <Text style={styles.kicker}>SECURE STAFF ACCESS</Text>
            <Text style={styles.title}>Serve members faster.</Text>
            <Text style={styles.body}>
              Sign in to look up a customer, enroll a new member, and record
              today's medication.
            </Text>

            <View style={styles.form}>
              <Field
                label="Staff ID"
                value={staffId}
                onChangeText={(v) => {
                  setStaffId(v);
                  setError("");
                }}
                placeholder="maya-pharma-01"
              />

              <Field
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError("");
                }}
                placeholder="••••••••••••"
                secureTextEntry
              />

              {auth.sessionExpiredMessage && (
                <Notice tone="error">{auth.sessionExpiredMessage}</Notice>
              )}

              {error && !auth.sessionExpiredMessage ? (
                <Notice tone="error">{error}</Notice>
              ) : null}

              <PrimaryButton
                label={loading ? "Signing in..." : "Sign in to pharmacy"}
                onPress={handleLogin}
                disabled={loading}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingBottom: Spacing.five },
  content: { flex: 1 },
  kicker: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.textSecondary,
    marginTop: Spacing.three,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: palette.text,
    marginTop: Spacing.one,
    lineHeight: 34,
  },
  body: {
    fontSize: 16,
    color: palette.textSecondary,
    marginTop: Spacing.two,
    lineHeight: 24,
  },
  form: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
});
