import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { ApiResponseError } from "@mayahealth/api";
import {
  Field,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, Spacing } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LanguageToggle } from "@/components/language-toggle";
import { whiteLogo } from "@mayahealth/brand-assets";

const palette = Colors.light;

function getLoginErrorMessage(error: unknown) {
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return "Sign-in timed out. Check your connection and try again.";
  }

  if (error instanceof ApiResponseError) {
    if (error.status === 401) {
      return "Staff ID or password is incorrect.";
    }
    return "We couldn't sign you in. Please try again.";
  }

  if (error instanceof TypeError) {
    return "Unable to connect. Check your connection and try again.";
  }

  return "We couldn't sign you in. Please try again.";
}

interface LoginScreenProps {
  onSuccess?: () => void;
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
      onSuccess?.();
    } catch (e) {
      setError(getLoginErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <LanguageToggle />

          <View style={styles.content}>
            <Image
              source={whiteLogo}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Maya Pharmacy — Remembers You"
            />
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
                placeholder="Enter Staff ID"
              />

              <Field
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError("");
                }}
                placeholder="Enter Password"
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
        </View>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    paddingBottom: Spacing.five,
  },
  logo: {
    width: 350,
    height: 130,
    alignSelf: "center",
    marginBottom: Spacing.five,
  },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    justifyContent: "center",
    paddingVertical: Spacing.five,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: palette.textOnNavy,
    marginTop: Spacing.one,
    lineHeight: 34,

    fontFamily: fontFamilies.latin.bold,
  },
  body: {
    fontSize: 16,
    color: palette.textOnNavy,
    marginTop: Spacing.two,
    lineHeight: 24,
    maxWidth: 520,

    fontFamily: fontFamilies.latin.regular,
  },
  form: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
});
