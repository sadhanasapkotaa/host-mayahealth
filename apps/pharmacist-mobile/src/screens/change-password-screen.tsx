import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

interface ChangePasswordScreenProps {
  onSuccess?: () => void;
  isForcedChange?: boolean;
}

export function ChangePasswordScreen({
  onSuccess,
  isForcedChange = true,
}: ChangePasswordScreenProps) {
  const auth = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async () => {
    setError("");

    if (!currentPassword) {
      setError("Current password is required");
      return;
    }
    if (newPassword.length < 12) {
      setError("New password must be at least 12 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await auth.changePassword(currentPassword, newPassword);
      onSuccess?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Password change failed. Try again.",
      );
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

          {!isForcedChange ? (
            <Text style={styles.back} onPress={() => router.back()}>
              ← Back
            </Text>
          ) : null}

          <View style={styles.content}>
            <Text style={styles.kicker}>
              {isForcedChange ? "PASSWORD UPDATE REQUIRED" : "SECURITY"}
            </Text>
            <Text style={styles.title}>
              {isForcedChange
                ? "Choose a new password."
                : "Change your password."}
            </Text>
            <Text style={styles.body}>
              {isForcedChange
                ? "Update your temporary password before continuing to the staff portal."
                : "Use a strong password you do not reuse elsewhere."}
            </Text>

            <View style={styles.form}>
              <Field
                label="Current password"
                value={currentPassword}
                onChangeText={(value) => {
                  setCurrentPassword(value);
                  setError("");
                }}
                secureTextEntry
              />
              <Field
                label="New password"
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  setError("");
                }}
                placeholder="Minimum 12 characters"
                secureTextEntry
              />
              <Field
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  setError("");
                }}
                secureTextEntry
              />

              {error ? <Notice tone="error">{error}</Notice> : null}

              <PrimaryButton
                label={loading ? "Updating password..." : "Update password"}
                onPress={handleChangePassword}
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
  back: {
    color: palette.primary,
    fontSize: 17,
    fontWeight: "700",
    marginTop: Spacing.three,

    fontFamily: fontFamilies.latin.bold,
  },
  kicker: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.textOnNavy,
    marginTop: Spacing.three,
    textTransform: "uppercase",
    letterSpacing: 0.5,

    fontFamily: fontFamilies.latin.semiBold,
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

    fontFamily: fontFamilies.latin.regular,
  },
  form: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
});
