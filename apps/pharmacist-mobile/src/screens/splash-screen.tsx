import { fontFamilies } from "@mayahealth/theme";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { Colors } from "@/constants/theme";
import { logoPrimary } from "@mayahealth/brand-assets";

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Image
          source={logoPrimary}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Maya Pharmacy"
        />
        <Text style={styles.subtitle}>Pharmacist</Text>
      </View>

      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.light.gold} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Secure Pharmacy Management</Text>
      </View>
    </View>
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
  logo: { width: 280, height: 166 },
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
