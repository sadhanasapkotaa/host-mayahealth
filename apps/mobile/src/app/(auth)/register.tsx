import { fontFamilies } from "@mayahealth/theme";
import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { colors, radius, spacing } from "@/constants/theme";
import { logoHorizontal } from "@mayahealth/brand-assets";
import { register } from "@/services/auth.service";

export default function RegisterScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError("");

    const normalizedFullName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedFullName) {
      setError("Enter your full name.");
      return;
    }

    if (!normalizedEmail) {
      setError("Enter your email address.");
      return;
    }

    if (!normalizedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Enter your password.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName: normalizedFullName,
        email: normalizedEmail,
        password,
      });

      router.replace("/(auth)/login");
    } catch (error: any) {
      const message = error?.response?.data?.message;

      if (Array.isArray(message)) {
        setError(message[0]);
      } else if (typeof message === "string") {
        setError(message);
      } else {
        setError("Unable to create your account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Brand */}
          <Pressable
            style={styles.brand}
            onPress={() => router.replace("/(auth)")}
          >
            <Image
              source={logoHorizontal}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityLabel="Maya Pharmacy"
            />
          </Pressable>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.eyebrow}>START YOUR CARE JOURNEY</Text>

            <Text style={styles.title}>Create your account</Text>

            <Text style={styles.description}>
              A private, thoughtful home for your health information.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Full name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Full name</Text>

              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Alex Morgan"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                style={styles.input}
                returnKeyType="next"
              />
            </View>

            {/* Email */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email address</Text>

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                style={styles.input}
                returnKeyType="next"
              />
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
              <View style={styles.passwordLabelRow}>
                <Text style={styles.label}>Password</Text>

                <Pressable
                  onPress={() => setShowPassword((value) => !value)}
                  hitSlop={8}
                >
                  <Text style={styles.showPassword}>
                    {showPassword ? "Hide" : "Show"}
                  </Text>
                </Pressable>
              </View>

              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="8+ characters"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                textContentType="newPassword"
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
            </View>

            {/* Error */}
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Create account */}
            <Pressable
              disabled={loading}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
                loading && styles.buttonDisabled,
              ]}
              onPress={submit}
            >
              <Text style={styles.primaryButtonText}>
                {loading ? "Creating account…" : "Create account"}
              </Text>
            </Pressable>
          </View>

          {/* Login */}
          <View style={styles.bottomText}>
            <Text style={styles.mutedText}>Already have an account? </Text>

            <Pressable onPress={() => router.push("/(auth)/login")} hitSlop={8}>
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>

          {/* Trust message */}
          <View style={styles.trust}>
            <View style={styles.trustIcon}>
              <Text style={styles.check}>✓</Text>
            </View>

            <Text style={styles.trustText}>
              Your health information stays private and secure.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    flexGrow: 1,
  },

  container: {
    flex: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: spacing.xxl,
    paddingTop: 32,
    paddingBottom: 28,
  },

  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 56,
  },

  brandLogo: { width: 220, height: 42, alignSelf: "flex-start" },

  header: {
    marginBottom: 32,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.mutedForeground,
    marginBottom: 12,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    color: colors.foreground,
  },

  description: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 23,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.regular,
  },

  form: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.xxl,
  },

  fieldGroup: {
    marginBottom: 20,
  },

  passwordLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.foreground,
    marginBottom: 8,

    fontFamily: fontFamilies.latin.semiBold,
  },

  input: {
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    fontSize: 15,
    color: colors.foreground,

    fontFamily: fontFamilies.latin.regular,
  },

  showPassword: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,

    fontFamily: fontFamilies.latin.semiBold,
  },

  errorBox: {
    borderRadius: radius.md,
    backgroundColor: colors.errorSurface,
    padding: 12,
    marginBottom: 16,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.destructive,

    fontFamily: fontFamilies.latin.regular,
  },

  primaryButton: {
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  primaryButtonText: {
    color: colors.primaryForeground,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  bottomText: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 28,
  },

  mutedText: {
    fontSize: 13,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.regular,
  },

  link: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,

    fontFamily: fontFamilies.latin.bold,
  },

  trust: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: "auto",
    paddingTop: 36,
  },

  trustIcon: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  check: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  trustText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.regular,
  },
});
