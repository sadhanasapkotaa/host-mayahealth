import { Action } from "@/components/ui";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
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
      setError(
        "pharmacist-change-password-screen:current_password_is_required_5166f0",
      );
      return;
    }
    if (newPassword.length < 12) {
      setError(
        "pharmacist-change-password-screen:new_password_must_be_at_least_12_characters_58bcb6",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(
        "pharmacist-change-password-screen:passwords_do_not_match_d69c3b",
      );
      return;
    }

    setLoading(true);
    try {
      await auth.changePassword(currentPassword, newPassword);
      onSuccess?.();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "pharmacist-change-password-screen:password_change_failed_try_again_b1e980",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Header />

          {!isForcedChange ? (
            <Action
              compact
              variant="secondary"
              label="pharmacist-change-password-screen:back_c32ae9"
              onPress={() => router.back()}
            />
          ) : null}

          <View style={styles.content}>
            <Text style={styles.kicker}>
              {isForcedChange
                ? "pharmacist-change-password-screen:password_update_required_cd3c4f"
                : "common:security"}
            </Text>
            <Text style={styles.title}>
              {isForcedChange
                ? "pharmacist-change-password-screen:choose_a_new_password_287721"
                : "pharmacist-change-password-screen:change_your_password_d6dc9b"}
            </Text>
            <Text style={styles.body}>
              {isForcedChange
                ? "pharmacist-change-password-screen:update_your_temporary_password_before_continuing_to_the_staff_por_1ae745"
                : "pharmacist-change-password-screen:use_a_strong_password_you_do_not_reuse_elsewhere_8422c9"}
            </Text>

            <View style={styles.form}>
              <Field
                label="pharmacist-change-password-screen:current_password_19dff4"
                value={currentPassword}
                onChangeText={(value) => {
                  setCurrentPassword(value);
                  setError("");
                }}
                secureTextEntry
              />
              <Field
                label="pharmacist-change-password-screen:new_password_d850ee"
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  setError("");
                }}
                placeholder="pharmacist-change-password-screen:minimum_12_characters_0aaf33"
                secureTextEntry
              />
              <Field
                label="pharmacist-change-password-screen:confirm_new_password_f85039"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  setError("");
                }}
                secureTextEntry
              />

              {error ? <Notice tone="error">{error}</Notice> : null}

              <PrimaryButton
                label={
                  loading
                    ? "pharmacist-change-password-screen:updating_password_008dc5"
                    : "pharmacist-change-password-screen:update_password_350c35"
                }
                onPress={handleChangePassword}
                loading={loading}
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
    fontSize: 14,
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
