import { translateText } from "@/lib/language-context";
import { errorKey, message } from "@mayahealth/i18n/core";
import { normalizePhone } from "@mayahealth/types/phone";
import { LocalizedPressable as Pressable } from "@/components/localized-text";
import { fontFamilies, brandColors } from "@mayahealth/theme";
import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { isAxiosError } from "axios";
import { router } from "expo-router";
import { requestOtp, verifyOtp } from "@/services/auth.service";
import { saveSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { Colors, Spacing, radius } from "@/constants/theme";
import { whiteLogo } from "@mayahealth/brand-assets";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { LanguageToggle } from "@/components/language-toggle";

const palette = Colors.light;

export default function LoginScreen() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1_000));
  const expired = codeRequested && now >= expiresAt;

  function showError(cause: unknown) {
    if (isAxiosError(cause)) {
      const body = cause.response?.data;
      if (typeof body?.retryAfter === "number") {
        setResendAt(Date.now() + body.retryAfter * 1_000);
        setNow(Date.now());
      }
      const detail = Array.isArray(body?.message)
        ? body.message[0]
        : body?.message;
      setError(
        typeof detail === "string"
          ? errorKey(detail)
          : "common:otp_connection_error",
      );
    } else setError("common:otp_connection_error");
  }

  async function sendCode() {
    if (loading || remaining > 0) return;
    const phone = normalizePhone(phoneNumber);
    if (!phone) {
      setError("common:otp_invalid_phone");
      return;
    }
    if (!fullName.trim() || fullName.trim().length > 120) {
      setError("common:otp_invalid_name");
      return;
    }
    setError("");
    setLoading(true);
    setNow(Date.now());
    setResendAt(Date.now() + 60_000);
    if (codeRequested) setExpiresAt(0);
    try {
      const result = await requestOtp({
        phoneNumber: phone,
        fullName: fullName.trim(),
      });
      setPhoneNumber(phone);
      setCodeRequested(true);
      setOtp("");
      setExpiresAt(Date.now() + result.expiresIn * 1_000);
      setResendAt(Date.now() + result.retryAfter * 1_000);
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!codeRequested) {
      await sendCode();
      return;
    }
    if (loading) return;
    if (expired) {
      setError("common:otp_expired");
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setError("common:otp_invalid_format");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const session = await verifyOtp({ phoneNumber, otp });
      await saveSession(session);
      customerSessionStore.getState().setUser(session.member);
      router.replace("/(app)");
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView style={styles.safe}>
        <LanguageToggle />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.content}>
              <Image
                source={whiteLogo}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel={translateText("common:otp_title")}
              />
              <Text style={styles.title}>{"common:otp_title"}</Text>
              <Text style={styles.description}>{"common:otp_description"}</Text>
              <View style={styles.form}>
                {!codeRequested ? (
                  <>
                    <Text style={styles.label}>{"common:otp_name"}</Text>
                    <TextInput
                      value={fullName}
                      onChangeText={(value) => {
                        setFullName(value);
                        setError("");
                      }}
                      maxLength={120}
                      autoComplete="name"
                      textContentType="name"
                      style={styles.input}
                      editable={!loading}
                      accessibilityLabel="common:otp_name"
                    />
                    <Text style={styles.label}>{"common:otp_phone"}</Text>
                    <TextInput
                      value={phoneNumber}
                      onChangeText={(value) => {
                        setPhoneNumber(value);
                        setError("");
                      }}
                      placeholder="98XXXXXXXX"
                      placeholderTextColor={palette.textSecondary}
                      keyboardType="phone-pad"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="tel"
                      textContentType="telephoneNumber"
                      style={styles.input}
                      maxLength={20}
                      editable={!loading}
                      accessibilityLabel="common:otp_phone"
                    />
                  </>
                ) : (
                  <>
                    <Text
                      style={styles.description}
                      accessibilityLiveRegion="polite"
                    >
                      {"common:otp_check_sms"}
                    </Text>
                    <Text style={styles.label}>{"common:otp_code"}</Text>
                    <TextInput
                      value={otp}
                      onChangeText={(value) => {
                        setOtp(value);
                        setError("");
                      }}
                      maxLength={6}
                      keyboardType="number-pad"
                      autoComplete={
                        Platform.OS === "android" ? "sms-otp" : "one-time-code"
                      }
                      textContentType="oneTimeCode"
                      autoCorrect={false}
                      style={styles.input}
                      editable={!loading && !expired}
                      onSubmitEditing={() => void submit()}
                      accessibilityLabel="common:otp_code"
                      autoFocus
                    />
                    {expired && (
                      <Text
                        style={styles.description}
                        accessibilityLiveRegion="polite"
                      >
                        {"common:otp_expired"}
                      </Text>
                    )}
                  </>
                )}
                {error ? (
                  <View style={styles.notice}>
                    <Text style={styles.error} accessibilityRole="alert">
                      {error}
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  disabled={
                    loading || (codeRequested ? expired : remaining > 0)
                  }
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.pressed,
                    (loading || (codeRequested ? expired : remaining > 0)) &&
                      styles.disabled,
                  ]}
                  onPress={() => void submit()}
                  accessibilityRole="button"
                >
                  <Text style={styles.buttonText}>
                    {loading
                      ? "common:otp_working"
                      : codeRequested
                        ? "common:otp_verify"
                        : "common:otp_send"}
                  </Text>
                </Pressable>
                {remaining > 0 && (
                  <Text
                    style={styles.description}
                    accessibilityLiveRegion="polite"
                  >
                    {message("common:otp_resend_in", { seconds: remaining })}
                  </Text>
                )}
                {codeRequested && (
                  <>
                    <Pressable
                      onPress={() => void sendCode()}
                      disabled={loading || remaining > 0}
                      style={(loading || remaining > 0) && styles.disabled}
                      accessibilityRole="button"
                    >
                      <Text style={styles.label}>{"common:otp_resend"}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setCodeRequested(false);
                        setOtp("");
                        setError("");
                      }}
                      disabled={loading}
                      accessibilityRole="button"
                    >
                      <Text style={styles.label}>
                        {"common:otp_edit_phone"}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.header,
  },
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  scrollContent: { flexGrow: 1 },
  container: {
    flex: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingBottom: Spacing.five,
  },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    justifyContent: "center",
    paddingVertical: Spacing.five,
  },
  logo: {
    width: 350,
    height: 130,
    alignSelf: "center",
    marginBottom: Spacing.five,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 28,
    lineHeight: 34,
    marginTop: Spacing.one,
    fontFamily: fontFamilies.latin.bold,
  },
  description: {
    color: palette.textOnNavy,
    fontSize: 16,
    lineHeight: 24,
    marginTop: Spacing.two,
    fontFamily: fontFamilies.latin.regular,
  },
  form: { gap: Spacing.three, marginTop: Spacing.four },
  label: {
    color: palette.textOnNavy,
    fontSize: 15,
    fontFamily: fontFamilies.latin.bold,
  },
  input: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: radius.md,
    backgroundColor: brandColors.white,
    paddingHorizontal: Spacing.three,
    color: palette.text,
    fontSize: 19,
    fontFamily: fontFamilies.latin.regular,
  },
  notice: {
    backgroundColor: brandColors.dangerSoft,
    borderColor: brandColors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: Spacing.three,
  },
  error: {
    color: brandColors.danger,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fontFamilies.latin.regular,
  },
  button: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
  },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.5 },
  buttonText: {
    color: palette.textOnAccent,
    fontSize: 17,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
});
