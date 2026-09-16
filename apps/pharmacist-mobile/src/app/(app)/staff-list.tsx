import { Header, Screen } from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
export default function StaffListScreen() {
  const router = useRouter();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Header storeName={storeConfig.storeName} eyebrow="Staff list" />
        <Text style={styles.back} onPress={() => router.back()}>
          ← Back
        </Text>
        <Text style={styles.title}>Pharmacy staff</Text>
        <Text style={styles.body}>
          Everyone added to this pharmacy appears here.
        </Text>
        <View style={styles.card}>
          <Text style={styles.name}>Test Admin</Text>
          <Text style={styles.meta}>Administrator · Active</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: Spacing.two },
  back: { color: "#0E7490", fontSize: 17, fontWeight: "700" },
  title: {
    color: Colors.light.text,
    fontSize: 30,
    fontWeight: "800",
    marginTop: 20,
  },
  body: { color: Colors.light.textSecondary, fontSize: 16 },
  card: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 18,
    padding: 20,
    marginTop: 12,
  },
  name: { color: Colors.light.text, fontSize: 18, fontWeight: "800" },
  meta: { color: Colors.light.textSecondary, fontSize: 15, marginTop: 6 },
});
