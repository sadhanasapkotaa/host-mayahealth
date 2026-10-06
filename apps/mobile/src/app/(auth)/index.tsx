import { fontFamilies } from "@mayahealth/theme";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { whiteLogo } from "@mayahealth/brand-assets";
import { Colors, Spacing } from "@/constants/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { LocalizedText as Text } from "@/components/localized-text";
import { LanguageToggle } from "@/components/language-toggle";

const palette = Colors.light;

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <LanguageToggle />
        <View style={styles.content}>
          <Image
            source={whiteLogo}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="mobile-auth:maya_pharmacy_remembers_you_521db6"
          />
          <Text style={styles.title}>{"mobile-auth:maya_health_8a2f15"}</Text>
          <Text style={styles.subtitle}>{"mobile-auth:your_care_connected_ea824d"}</Text>
          <Text style={styles.description}>
            {"mobile-auth:your_personal_health_space_for_staying_connected_with_your_care_a_4dc08f"}</Text>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={() => router.push("/(auth)/login")}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{"mobile-auth:sign_in_ada2e9"}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.header,
  },
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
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
    fontSize: 28,
    fontWeight: "700",
    color: palette.textOnNavy,
    letterSpacing: -0.8,
    fontFamily: fontFamilies.latin.bold,
  },
  subtitle: {
    marginTop: Spacing.two,
    fontSize: 20,
    color: palette.accent,
    fontFamily: fontFamilies.latin.semiBold,
  },
  description: {
    maxWidth: 520,
    fontSize: 16,
    lineHeight: 25,
    color: palette.textOnNavy,
    marginTop: Spacing.two,
    fontFamily: fontFamilies.latin.regular,
  },
  button: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.four,
    paddingHorizontal: Spacing.four,
  },
  pressed: { opacity: 0.75 },
  buttonText: {
    color: palette.textOnAccent,
    fontSize: 17,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
});
