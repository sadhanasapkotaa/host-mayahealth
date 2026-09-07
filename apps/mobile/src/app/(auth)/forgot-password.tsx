import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";

export default function ForgotPasswordScreen() {
  return (
    <View style={styles.container}>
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

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.foreground,
  },

  subtitle: {
    marginTop: 10,
    fontSize: 15,
    color: colors.mutedForeground,
  },
});
