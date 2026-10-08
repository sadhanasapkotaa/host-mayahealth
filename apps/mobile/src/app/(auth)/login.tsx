import { errorKey, message } from "@mayahealth/i18n/core";
import { normalizePhone } from "@mayahealth/types/phone";
import { validNewPassword } from "@mayahealth/types/password";
import type {
  OtpPurpose,
  PasswordActionResponse,
} from "@mayahealth/types/customer";
import { Ionicons } from "@expo/vector-icons";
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
import { router } from "expo-router";
import {
  requestOtp,
  verifyOtp,
  login,
  completePassword,
} from "@/services/auth.service";
import { saveSession, clearSession } from "@/lib/auth-storage";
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
  password_setup: "common:customer_setup",
  password_reset: "common:customer_reset",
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
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<"details" | "otp" | "password">("details");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [grant, setGrant] = useState<PasswordActionResponse | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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
    setPassword("");
    setConfirmation("");
    setGrant(null);
    setError("");
    setNotice("");
    setShowPassword(false);
    setShowConfirmation(false);
  }
  function showError(cause: unknown) {
    if (isAxiosError(cause)) {
      const body = cause.response?.data;
      if (typeof body?.retryAfter === "number") {
        setResendAt(Date.now() + body.retryAfter * 1000);
        setNow(Date.now());
      }
      if (step === "password" && cause.response?.status === 401) {
        setStep("details");
        setGrant(null);
        setPassword("");
        setConfirmation("");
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
    if (loading || remaining > 0 || mode === "login") return;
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
    if (mode !== "login" && step === "details") {
      await sendCode();
      return;
    }
    if (mode === "login" && (!normalizePhone(phoneNumber) || !password)) {
      setError("common:invalidCredentials");
      return;
    }
    if (mode !== "login" && expired) {
      setError(
        step === "otp"
          ? "common:otp_expired"
          : "common:password_action_expired",
      );
      return;
    }
    if (step === "otp" && !/^\d{6}$/.test(otp)) {
      setError("common:otp_invalid_format");
      return;
    }
    if (
      step === "password" &&
      (!validNewPassword(password) || password !== confirmation)
    ) {
      setError(
        password !== confirmation
          ? "common:password_mismatch"
          : "common:password_rule",
      );
      return;
    }
    setError("");
    setLoading(true);
    try {
      if (mode !== "login" && step === "otp") {
        const result = await verifyOtp({ phoneNumber, otp, purpose: mode });
        setGrant(result);
        setStep("password");
        setOtp("");
        setExpiresAt(Date.now() + result.expiresIn * 1000);
      } else {
        const result =
          mode === "login"
            ? await login({
                phoneNumber: normalizePhone(phoneNumber)!,
                password,
              })
            : await completePassword(mode, {
                actionToken: grant!.actionToken,
                password,
              });
        if ("accessToken" in result) {
          queryClient.clear();
          await saveSession(result);
          customerSessionStore.getState().setUser(result.member);
          router.replace("/(app)");
        } else {
          await clearSession();
          customerSessionStore.getState().clear();
          queryClient.clear();
          changeMode("login");
          setNotice("common:password_reset_success");
        }
      }
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }
  const passwordFields = mode === "login" || step === "password";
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
              <Text style={styles.title}>
                {step === "password"
                  ? "common:customer_set_password"
                  : titles[mode]}
              </Text>
              <Text style={styles.description}>
                {mode === "login"
                  ? "common:customer_login_help"
                  : step === "password"
                    ? "common:password_rule"
                    : "common:customer_verify_help"}
              </Text>
              {notice ? (
                <Text
                  style={styles.description}
                  accessibilityLiveRegion="polite"
                >
                  {notice}
                </Text>
              ) : null}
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
                {passwordFields && (
                  <>
                    <Text style={styles.label}>
                      {"common:customer_password"}
                    </Text>
                    <View style={styles.passwordField}>
                      <TextInput
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        autoComplete={
                          mode === "login" ? "current-password" : "new-password"
                        }
                        textContentType={
                          mode === "login" ? "password" : "newPassword"
                        }
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[styles.input, styles.passwordInput]}
                        editable={!loading && !(step === "password" && expired)}
                        accessibilityLabel="common:customer_password"
                      />
                      <Pressable
                        style={styles.eye}
                        accessibilityRole="button"
                        accessibilityLabel={
                          showPassword
                            ? "common:password_hide"
                            : "common:password_show"
                        }
                        accessibilityState={{ disabled: loading }}
                        disabled={loading}
                        onPress={() => setShowPassword(!showPassword)}
                      >
                        <Ionicons
                          name={showPassword ? "eye" : "eye-off"}
                          size={24}
                          color={palette.textSecondary}
                        />
                      </Pressable>
                    </View>
                    {step === "password" && (
                      <>
                        <Text style={styles.label}>
                          {"common:password_confirm"}
                        </Text>
                        <View style={styles.passwordField}>
                          <TextInput
                            value={confirmation}
                            onChangeText={setConfirmation}
                            secureTextEntry={!showConfirmation}
                            autoComplete="new-password"
                            textContentType="newPassword"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.input, styles.passwordInput]}
                            editable={!loading && !expired}
                            accessibilityLabel="common:password_confirm"
                          />
                          <Pressable
                            style={styles.eye}
                            accessibilityRole="button"
                            accessibilityLabel={
                              showConfirmation
                                ? "common:password_hide"
                                : "common:password_show"
                            }
                            accessibilityState={{ disabled: loading }}
                            disabled={loading}
                            onPress={() =>
                              setShowConfirmation(!showConfirmation)
                            }
                          >
                            <Ionicons
                              name={showConfirmation ? "eye" : "eye-off"}
                              size={24}
                              color={palette.textSecondary}
                            />
                          </Pressable>
                        </View>
                      </>
                    )}
                  </>
                )}
                {expired && (
                  <Text
                    style={styles.description}
                    accessibilityLiveRegion="polite"
                  >
                    {step === "otp"
                      ? "common:otp_expired"
                      : "common:password_action_expired"}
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
                      : mode === "login"
                        ? "common:customer_login"
                        : step === "otp"
                          ? "common:otp_verify"
                          : step === "password"
                            ? "common:customer_save_password"
                            : "common:otp_send"
                  }
                  loading={loading}
                  disabled={
                    loading ||
                    (mode !== "login" &&
                      (step === "details" ? remaining > 0 : expired))
                  }
                  onPress={() => void submit()}
                />
                {mode !== "login" && step !== "password" && remaining > 0 && (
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
                {mode === "login" ? (
                  (["password_reset", "register"] as const).map((next) => (
                    <AuthLink
                      key={next}
                      label={titles[next]}
                      disabled={loading}
                      onPress={() => changeMode(next)}
                    />
                  ))
                ) : (
                  <>
                    {step !== "details" && (
                      <AuthLink
                        label="common:customer_start_again"
                        disabled={loading}
                        onPress={() => changeMode(mode)}
                      />
                    )}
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
  passwordField: { position: "relative" },
  passwordInput: { paddingRight: 58 },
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
