import { StyleSheet, Text, View, Pressable } from "react-native";
import { router } from "expo-router";

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>M</Text>
        </View>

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
    backgroundColor: "#F8FAF9",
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
    height: 72,
    borderRadius: 22,
    backgroundColor: "#0F766E",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  logoText: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "700",
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    color: "#17211F",
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "600",
    color: "#0F766E",
  },
  description: {
    marginTop: 20,
    maxWidth: 330,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 25,
    color: "#66736F",
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#0F766E",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  secondaryButton: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#CBD5D1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#17211F",
    fontSize: 17,
    fontWeight: "600",
  },
});
