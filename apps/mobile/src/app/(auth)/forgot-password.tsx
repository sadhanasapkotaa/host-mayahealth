import { fontFamilies } from "@mayahealth/theme";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";
import { logoHorizontal } from "@mayahealth/brand-assets";

export default function ForgotPasswordScreen() {
  return (
    <View style={styles.container}>
      <Image
        source={logoHorizontal}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Maya Pharmacy"
      />
      <Text style={styles.title}>Forgot password</Text>
      <Text style={styles.subtitle}>Password recovery will be added next.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: colors.background,
  },
  logo: { width: 220, height: 42, marginBottom: 28 },

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.foreground,

    fontFamily: fontFamilies.latin.bold,
  },

  subtitle: {
    marginTop: 10,
    fontSize: 15,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.regular,
  },
});
