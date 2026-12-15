import { errorKey, message } from "@mayahealth/i18n/core";
import { normalizePhone } from "@mayahealth/types/phone";
import type { OtpPurpose } from "@mayahealth/types/customer";
import { Action } from "@/components/ui";
import type { ComponentProps } from "react";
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
import { router, useLocalSearchParams, type Href } from "expo-router";
import { requestOtp, verifyOtp } from "@/services/auth.service";
import { saveSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { Colors, Spacing, radius } from "@/constants/theme";
import { whiteLogo } from "@mayahealth/brand-assets";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { LanguageToggle } from "@/components/language-toggle";
const palette = Colors.light;
type Mode = "login" | OtpPurpose;
const titles = {
  login: "common:customer_login",
  register: "common:customer_register",
} as const;
function AuthLink({
  label,
  disabled,
  onPress,
}: Pick<ComponentProps<typeof Action>, "label" | "disabled" | "onPress">) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.link, disabled && styles.disabled]}
    >
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}
export default function LoginScreen() {
  const { campaignToken } = useLocalSearchParams<{ campaignToken?: string }>();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<"details" | "otp">("details");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const expired = step !== "details" && now >= expiresAt;
  function changeMode(next: Mode) {
    setMode(next);
    setStep("details");
    setOtp("");
    setError("");
  }
  function showError(cause: unknown) {
    if (__DEV__) {
      console.warn(
        "[otp] request failed:",
        isAxiosError(cause)
          ? {
              code: cause.code,
              message: cause.message,
              url: `${cause.config?.baseURL ?? ""}${cause.config?.url ?? ""}`,
              status: cause.response?.status,
            }
          : cause,
      );
    }
    if (isAxiosError(cause)) {
      const body = cause.response?.data;
      if (typeof body?.retryAfter === "number") {
        setResendAt(Date.now() + body.retryAfter * 1000);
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
    if (
      mode === "register" &&
      (!fullName.trim() || fullName.trim().length > 120)
    ) {
      setError("common:otp_invalid_name");
      return;
    }
    setError("");
    setLoading(true);
    setNow(Date.now());
    setResendAt(Date.now() + 60000);
    if (step === "otp") setExpiresAt(0);
    try {
      const result = await requestOtp({
        phoneNumber: phone,
        purpose: mode,
        ...(mode === "register" ? { fullName: fullName.trim() } : {}),
      });
      setPhoneNumber(phone);
      setStep("otp");
      setOtp("");
      setExpiresAt(Date.now() + result.expiresIn * 1000);
      setResendAt(Date.now() + result.retryAfter * 1000);
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }
  async function submit() {
    if (loading) return;
    if (step === "details") {
      await sendCode();
      return;
    }
    if (expired) {
      setError("common:otp_expired");
      return;
    }
    if (step === "otp" && !/^\d{6}$/.test(otp)) {
      setError("common:otp_invalid_format");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const result = await verifyOtp({ phoneNumber, otp, purpose: mode });
      queryClient.clear();
      await saveSession(result);
      customerSessionStore.getState().setUser(result.member);
      if (typeof campaignToken === "string" && /^[a-f0-9]{64}$/.test(campaignToken))
        router.replace(`/campaign-link?token=${campaignToken}` as Href);
      else router.replace("/(app)");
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
                accessibilityLabel="MayaHealth"
              />
              <Text style={styles.title}>{titles[mode]}</Text>

              <View style={styles.form}>
                {step === "details" && (
                  <>
                    {mode === "register" && (
                      <>
                        <Text style={styles.label}>{"common:otp_name"}</Text>
                        <TextInput
                          value={fullName}
                          onChangeText={setFullName}
                          maxLength={120}
                          autoComplete="name"
                          textContentType="name"
                          style={styles.input}
                          editable={!loading}
                          accessibilityLabel="common:otp_name"
                        />
                      </>
                    )}
                    <Text style={styles.label}>{"common:otp_phone"}</Text>
                    <TextInput
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      placeholder="98XXXXXXXX"
                      placeholderTextColor={palette.textSecondary}
                      keyboardType="phone-pad"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete={mode === "login" ? "username" : "tel"}
                      textContentType={
                        mode === "login" ? "username" : "telephoneNumber"
                      }
                      style={styles.input}
                      maxLength={20}
                      editable={!loading}
                      accessibilityLabel="common:otp_phone"
                    />
                  </>
                )}
                {step === "otp" && (
                  <>
                    <Text
                      style={styles.description}
                      accessibilityLiveRegion="polite"
                    >
                      {"common:otp_check_sms"}
                    </Text>
                    <Text style={styles.description}>{phoneNumber}</Text>
                    <Text style={styles.label}>{"common:otp_code"}</Text>
                    <TextInput
                      value={otp}
                      onChangeText={setOtp}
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
                  </>
                )}
                {expired && (
                  <Text
                    style={styles.description}
                    accessibilityLiveRegion="polite"
                  >
                    {"common:otp_expired"}
                  </Text>
                )}
                {error ? (
                  <View style={styles.notice}>
                    <Text style={styles.error} accessibilityRole="alert">
                      {error}
                    </Text>
                  </View>
                ) : null}
                <Action
                  label={
                    loading
                      ? "common:otp_working"
                      : step === "otp"
                        ? "common:otp_verify"
                        : "common:otp_send"
                  }
                  loading={loading}
                  disabled={
                    loading || (step === "details" ? remaining > 0 : expired)
                  }
                  onPress={() => void submit()}
                />
                {remaining > 0 && (
                  <Text style={styles.description}>
                    {message("common:otp_resend_in", { seconds: remaining })}
                  </Text>
                )}
                {step === "otp" && (
                  <AuthLink
                    label="common:otp_resend"
                    disabled={loading || remaining > 0}
                    onPress={() => void sendCode()}
                  />
                )}
                {step === "otp" && (
                  <AuthLink
                    label="common:customer_start_again"
                    disabled={loading}
                    onPress={() => changeMode(mode)}
                  />
                )}
                {mode === "login" ? (
                  (["register"] as const).map((next) => (
                    <AuthLink
                      key={next}
                      label={titles[next]}
                      disabled={loading}
                      onPress={() => changeMode(next)}
                    />
                  ))
                ) : (
                  <>
                    <AuthLink
                      label="common:customer_back_login"
                      disabled={loading}
                      onPress={() => changeMode("login")}
                    />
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
    width: "100%",
    maxWidth: 350,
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

  eye: {
    position: "absolute",
    right: 4,
    top: 0,
    bottom: 0,
    width: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  link: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  linkText: {
    color: palette.textOnNavy,
    fontSize: 16,
    textDecorationLine: "underline",
  },
  disabled: { opacity: 0.5 },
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
});
