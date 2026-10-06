import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  StyleSheet,
  View,
} from "react-native";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { LanguageToggle } from "@/components/language-toggle";
import { whiteLogo } from "@mayahealth/brand-assets";

const palette = Colors.light;

function getLoginErrorMessage(error: unknown) {
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return "pharmacist-login-screen:sign_in_timed_out_check_your_connection_and_try_again_4d27ec";
  }

  if (error instanceof ApiResponseError) {
    if (error.status === 401) {
      return "pharmacist-login-screen:staff_id_or_password_is_incorrect_9c57f3";
    }
    return "pharmacist-login-screen:we_couldn_t_sign_you_in_please_try_again_efe875";
  }

  if (error instanceof TypeError) {
    return "pharmacist-login-screen:unable_to_connect_check_your_connection_and_try_again_695cec";
  }

  return "pharmacist-login-screen:we_couldn_t_sign_you_in_please_try_again_efe875";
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
      setError("pharmacist-login-screen:staff_id_is_required_1b089a");
      return;
    }
    if (!password) {
      setError("pharmacist-login-screen:password_is_required_6c56a9");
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
    <Screen keyboardAvoiding={false}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
          >
            <LanguageToggle />

            <View style={styles.content}>
              <Image
                source={whiteLogo}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel="pharmacist-login-screen:maya_pharmacy_remembers_you_521db6"
              />
              <Text style={styles.title}>
                {"pharmacist-login-screen:serve_members_faster_95cd6f"}
              </Text>
              <Text style={styles.body}>
                {
                  "pharmacist-login-screen:sign_in_to_look_up_a_customer_enroll_a_new_member_and_record_toda_e20544"
                }
              </Text>

              <View style={styles.form}>
                <Field
                  label="pharmacist-login-screen:staff_id_e46c7e"
                  value={staffId}
                  onChangeText={(v) => {
                    setStaffId(v);
                    setError("");
                  }}
                  placeholder="pharmacist-login-screen:enter_staff_id_92e945"
                />

                <Field
                  label="pharmacist-login-screen:password_8be3c9"
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    setError("");
                  }}
                  placeholder="pharmacist-login-screen:enter_password_21ae00"
                  secureTextEntry
                />

                {auth.sessionExpiredMessage && (
                  <Notice tone="error">{auth.sessionExpiredMessage}</Notice>
                )}

                {error && !auth.sessionExpiredMessage ? (
                  <Notice tone="error">{error}</Notice>
                ) : null}

                <PrimaryButton
                  label={
                    loading
                      ? "pharmacist-login-screen:signing_in_6ca891"
                      : "pharmacist-login-screen:sign_in_to_pharmacy_952e5c"
                  }
                  onPress={handleLogin}
                  loading={loading}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingBottom: Spacing.five,
  },
  logo: {
    width: "100%",
    maxWidth: 350,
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
