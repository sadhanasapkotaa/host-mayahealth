import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Text style={styles.logoText}>MayaHealth</Text>
        <Text style={styles.subtitle}>Pharmacist</Text>
      </View>

      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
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
    backgroundColor: "#087F78",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 60,
  },
  logoText: {
    fontSize: 42,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: "500",
    color: "#e0f2fe",
    marginTop: 8,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  loadingContainer: {
    alignItems: "center",
    position: "absolute",
    bottom: 120,
  },
  loadingText: {
    color: "#ffffff",
    fontSize: 14,
    marginTop: 12,
    fontWeight: "500",
  },
  footer: {
    position: "absolute",
    bottom: 40,
  },
  footerText: {
    color: "#95cae7",
    fontSize: 12,
    letterSpacing: 1,
  },
});
