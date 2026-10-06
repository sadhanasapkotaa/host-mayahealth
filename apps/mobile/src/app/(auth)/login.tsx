import { translateText } from "@/lib/language-context";
import { errorKey } from "@mayahealth/i18n/core";
import { LocalizedPressable as Pressable } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { login } from "@/services/auth.service";
import { saveSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { brandColors } from "@mayahealth/theme";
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
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError("");
    const number = phoneNumber.replace(/\D/g, "");
    if (!/^9\d{9}$/.test(number)) {
      setError("mobile-login:enter_a_valid_10_digit_mobile_number_ad201a");
      return;
    }
    if (!password) {
      setError("mobile-login:enter_your_password_46affb");
      return;
    }

    setLoading(true);
    try {
      const session = await login({ phoneNumber: number, password });
      await saveSession(session);
      customerSessionStore.getState().setUser(session.member);
      router.replace("/(app)");
    } catch (error: any) {
      const message = error?.response?.data?.message;
      if (Array.isArray(message)) setError(errorKey(message[0]));
      else if (typeof message === "string") setError(errorKey(message));
      else setError("mobile-login:unable_to_sign_in_please_try_again_95b633");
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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <LanguageToggle />
            <View style={styles.content}>
              <Image
                source={whiteLogo}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel={translateText("mobile-login:maya_pharmacy_remembers_you_521db6")}
              />
              <Text style={styles.title}>{"mobile-login:sign_in_ada2e9"}</Text>
              <Text style={styles.description}>
                {
                  "mobile-login:use_your_phone_number_and_password_to_continue_944aaf"
                }
              </Text>

              <View style={styles.form}>
                <Text style={styles.label}>
                  {"mobile-login:phone_number_8961d3"}
                </Text>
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
                  returnKeyType="next"
                  accessibilityLabel="mobile-login:phone_number_8961d3"
                />

                <Text style={styles.label}>
                  {"mobile-login:password_8be3c9"}
                </Text>
                <View style={{ position: "relative" }}>
                  <TextInput
                    value={password}
                    onChangeText={(value) => {
                      setPassword(value);
                      setError("");
                    }}
                    placeholder="mobile-login:enter_your_password_137816"
                    placeholderTextColor={palette.textSecondary}
                    secureTextEntry={!passwordVisible}
                    autoCorrect={false}
                    autoCapitalize="none"
                    autoComplete="password"
                    textContentType="password"
                    style={[styles.input, { paddingRight: 54 }]}
                    returnKeyType="done"
                    onSubmitEditing={submit}
                    accessibilityLabel="mobile-login:password_8be3c9"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      passwordVisible
                        ? "common:hide_password"
                        : "common:show_password"
                    }
                    accessibilityState={{ selected: passwordVisible }}
                    onPress={() => setPasswordVisible((visible) => !visible)}
                    style={{
                      position: "absolute",
                      right: 4,
                      top: 0,
                      bottom: 0,
                      minWidth: 44,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <MaterialCommunityIcons
                      name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                      size={22}
                      color={palette.textSecondary}
                    />
                  </Pressable>
                </View>

                {error ? (
                  <View style={styles.notice}>
                    <Text style={styles.error}>{error}</Text>
                  </View>
                ) : null}

                <Pressable
                  disabled={loading}
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.pressed,
                    loading && styles.disabled,
                  ]}
                  onPress={submit}
                  accessibilityRole="button"
                >
                  <Text style={styles.buttonText}>
                    {loading
                      ? "mobile-login:signing_in_c66b2a"
                      : "mobile-login:sign_in_ada2e9"}
                  </Text>
                </Pressable>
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
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  safe: { flex: 1 },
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
