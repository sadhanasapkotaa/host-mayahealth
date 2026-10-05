import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { useLanguage } from "@/lib/language-context";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { Colors } from "@/constants/theme";
import { logoHorizontal } from "@mayahealth/brand-assets";

export default function SplashScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.logoContainer}>
        <Image
          source={logoHorizontal}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel={t("Maya Pharmacy")}
        />
        <Text style={styles.subtitle}>
          {"pharmacist-splash-screen:pharmacist_869aa5"}
        </Text>
      </View>

      <View style={[styles.loadingContainer, { bottom: 120 + insets.bottom }]}>
        <ActivityIndicator size="large" color={Colors.light.gold} />
        <Text style={styles.loadingText}>
          {"pharmacist-splash-screen:loading_b04ba4"}
        </Text>
      </View>

      <View style={[styles.footer, { bottom: 40 + insets.bottom }]}>
        <Text style={styles.footerText}>
          {"pharmacist-splash-screen:secure_pharmacy_management_9bcaf5"}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.cream,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 60,
  },
  logo: { width: 280, height: 52 },
  subtitle: {
    fontSize: 18,
    fontWeight: "500",
    color: Colors.light.navy,
    marginTop: 8,
    letterSpacing: 2,
    textTransform: "uppercase",

    fontFamily: fontFamilies.latin.medium,
  },
  loadingContainer: {
    alignItems: "center",
    position: "absolute",
    bottom: 120,
  },
  loadingText: {
    color: Colors.light.navy,
    fontSize: 14,
    marginTop: 12,
    fontWeight: "500",

    fontFamily: fontFamilies.latin.medium,
  },
  footer: {
    position: "absolute",
    bottom: 40,
  },
  footerText: {
    color: Colors.light.teal,
    fontSize: 12,
    letterSpacing: 1,

    fontFamily: fontFamilies.latin.regular,
  },
});
