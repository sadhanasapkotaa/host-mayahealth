import { fontFamilies } from "@mayahealth/theme";
import { Image, StyleSheet, Text, View, Pressable } from "react-native";
import { router } from "expo-router";
import { logoMark } from "@mayahealth/brand-assets";
import { colors, spacing, Typography } from "@/constants/theme";
import { brandColors } from "@mayahealth/theme";

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Image
          source={logoMark}
          style={styles.logo}
          accessibilityLabel="Maya Pharmacy"
        />

        <Text style={styles.title}>Maya Health</Text>

        <Text style={styles.subtitle}>Your care, connected.</Text>

        <Text style={styles.description}>
          Your personal health space for staying connected with your care,
          activities, and Maya.
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/(auth)/login")}
        >
          <Text style={styles.primaryButtonText}>Sign in</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/(auth)/register")}
        >
          <Text style={styles.secondaryButtonText}>Create an account</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 36,
    justifyContent: "space-between",
  },
  content: {
    alignItems: "center",
  },
  logo: {
    width: 72,
    height: 91,
    marginBottom: spacing.xxl,
    resizeMode: "contain",
  },
  title: {
    ...Typography.latin.h2,
    color: colors.foreground,
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "600",
    color: brandColors.teal,

    fontFamily: fontFamilies.latin.semiBold,
  },
  description: {
    marginTop: 20,
    maxWidth: 330,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 25,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.regular,
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: colors.primaryForeground,
    fontSize: 17,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  secondaryButton: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: colors.foreground,
    fontSize: 17,
    fontWeight: "600",

    fontFamily: fontFamilies.latin.semiBold,
  },
});
