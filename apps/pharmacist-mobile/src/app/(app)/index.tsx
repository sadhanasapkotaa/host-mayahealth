import {
  Header,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

export default function HomeScreen() {
  const router = useRouter();
  const auth = useAuth();
  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <Header
              storeName={storeConfig.storeName}
              eyebrow="Pharmacist workspace"
            />
            <Pressable
              onPress={() => router.push("/(app)/profile")}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>
                {auth.user?.fullName?.charAt(0) ?? "P"}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.kicker}>TODAY&apos;S WORKSPACE</Text>
          <Text style={styles.title}>Ready for the next customer?</Text>
          <Text style={styles.body}>
            Look up a customer, confirm consent, and record the purchase
            securely.
          </Text>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>CUSTOMER ENROLLMENT</Text>
            <Text style={styles.heroTitle}>Start a new customer visit</Text>
            <Text style={styles.heroBody}>
              Search by phone number or enroll someone new at the counter.
            </Text>
            <PrimaryButton
              label="New Customer"
              onPress={() => router.push("/(app)/lookup")}
            />
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>Fast, simple, private</Text>
            <Text style={styles.infoText}>
              Returning customers can go straight to a purchase. New customers
              choose what they share.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingBottom: 36 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#D9F0F5",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#0E7490", fontSize: 18, fontWeight: "800" },
  kicker: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 26,
  },
  title: {
    color: palette.text,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    marginTop: 8,
  },
  body: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
    maxWidth: 560,
  },
  heroCard: {
    backgroundColor: "#E8F7FA",
    borderRadius: 22,
    padding: 22,
    marginTop: 28,
    gap: 12,
  },
  heroLabel: {
    color: "#0E7490",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  heroTitle: { color: palette.text, fontSize: 24, fontWeight: "800" },
  heroBody: {
    color: palette.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  infoCard: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 18,
    padding: 20,
    marginTop: 18,
  },
  infoTitle: { color: palette.text, fontSize: 18, fontWeight: "800" },
  infoText: {
    color: palette.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
});
