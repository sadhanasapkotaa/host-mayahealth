import {
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
const palette = Colors.light;
export default function ConsentScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Header storeName={storeConfig.storeName} eyebrow="Customer consent" />
        <Text style={styles.back} onPress={() => router.back()}>
          ← Back
        </Text>
        <Text style={styles.kicker}>CONSENT CEREMONY</Text>
        <Text style={styles.title}>Give the customer the choice.</Text>
        <Text style={styles.body}>
          Explain that MayaHealth securely keeps purchase history to support
          safer care and useful reminders. The customer can say no and still
          complete a normal sale.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>What they are agreeing to</Text>
          <Text style={styles.item}>
            • Secure purchase history linked to their phone number
          </Text>
          <Text style={styles.item}>
            • Medication safety support from their pharmacy
          </Text>
          <Text style={styles.item}>
            • WhatsApp updates about their account and purchases
          </Text>
        </View>
        <PrimaryButton
          label="Yes, they consent"
          onPress={() =>
            router.push({
              pathname: "/(app)/otp",
              params: { phone: phone ?? "" },
            })
          }
        />
        <SecondaryButton
          label="Not now — continue without enrollment"
          onPress={() => router.replace("/(app)")}
        />
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: Spacing.two },
  back: { color: "#0E7490", fontSize: 17, fontWeight: "700", marginTop: 8 },
  kicker: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 22,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },
  body: { color: palette.textSecondary, fontSize: 16, lineHeight: 24 },
  card: {
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    padding: 20,
    marginVertical: 10,
    gap: 12,
  },
  cardTitle: { color: palette.text, fontSize: 19, fontWeight: "800" },
  item: { color: palette.textSecondary, fontSize: 15, lineHeight: 23 },
});
