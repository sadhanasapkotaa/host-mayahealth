import React, { useState } from "react";
import { ScrollView, View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, Fonts, Spacing } from "@/constants/theme";
import { storeConfig } from "@/config/store-config";
import { useAuth } from "@/lib/auth-context";

const palette = Colors.light;

interface RegisterScreenProps {
  onSuccess: () => void;
  onSwitchToLogin: () => void;
}

export function RegisterScreen({
  onSuccess,
  onSwitchToLogin,
}: RegisterScreenProps) {
  const auth = useAuth();
  const [fullName, setFullName] = useState("");
  const [pharmacyName, setPharmacyName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setError("");

    if (!fullName.trim()) {
      setError("Full name is required");
      return;
    }
    if (!pharmacyName.trim()) {
      setError("Pharmacy name is required");
      return;
    }
    if (!password || password.length < 12) {
      setError("Password must be at least 12 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await auth.register(fullName, password, pharmacyName, "pharmacist");
      onSuccess();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Registration failed. Try again.";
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
            <Text style={styles.kicker}>SET UP YOUR PHARMACY</Text>
            <Text style={styles.title}>
              Register your pharmacy and create your staff account.
            </Text>
            <Text style={styles.body}>
              This registration is for the first staff member setting up the
              pharmacy. Other staff members should use the Login screen with
              their staffId and password.
            </Text>

            <View style={styles.form}>
              <Field
                label="Full Name"
                value={fullName}
                onChangeText={(v) => {
                  setFullName(v);
                  setError("");
                }}
                placeholder="Jane Doe"
              />

              <Field
                label="Pharmacy Name"
                value={pharmacyName}
                onChangeText={(v) => {
                  setPharmacyName(v);
                  setError("");
                }}
                placeholder="City Care Pharmacy"
              />

              <Field
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError("");
                }}
                placeholder="Minimum 12 characters"
                secureTextEntry
              />

              <Field
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={(v) => {
                  setConfirmPassword(v);
                  setError("");
                }}
                placeholder="Re-enter your password"
                secureTextEntry
              />

              {error ? <Notice tone="error">{error}</Notice> : null}

              <PrimaryButton
                label={loading ? "Setting up pharmacy..." : "Register pharmacy"}
                onPress={handleRegister}
                disabled={loading}
              />

              <View style={styles.divider} />

              <View style={styles.switchContainer}>
                <Text style={styles.switchText}>
                  Already registered? Use your staffId to sign in.
                </Text>
                <SecondaryButton
                  label="Go to login"
                  onPress={onSwitchToLogin}
                />
              </View>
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
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: Spacing.two,
  },
  switchContainer: {
    gap: Spacing.two,
  },
  switchText: {
    fontSize: 15,
    color: palette.textSecondary,
    lineHeight: 22,
  },
});
