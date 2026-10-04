import { fontFamilies } from "@mayahealth/theme";
import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError("");
    const number = phoneNumber.replace(/\D/g, "");
    if (!/^9\d{9}$/.test(number)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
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
      if (Array.isArray(message)) setError(message[0]);
      else if (typeof message === "string") setError(message);
      else setError("Unable to sign in. Please try again.");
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
                accessibilityLabel="Maya Pharmacy — Remembers You"
              />
              <Text style={styles.title}>Sign in</Text>
              <Text style={styles.description}>
                Use your phone number and password to continue.
              </Text>

              <View style={styles.form}>
                <Text style={styles.label}>Phone number</Text>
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
                  accessibilityLabel="Phone number"
                />

                <Text style={styles.label}>Password</Text>
                <TextInput
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError("");
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={palette.textSecondary}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password"
                  textContentType="password"
                  style={styles.input}
                  returnKeyType="done"
                  onSubmitEditing={submit}
                  accessibilityLabel="Password"
                />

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
                    {loading ? "Signing in…" : "Sign in"}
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
