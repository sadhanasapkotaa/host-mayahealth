import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Screen } from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
export default function StaffListScreen() {
  const router = useRouter();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header
          storeName={storeConfig.storeName}
          eyebrow="Staff list"
          onBack={() => router.back()}
        />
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
  title: {
    color: Colors.light.textOnNavy,
    fontSize: 30,
    fontWeight: "800",
    marginTop: 20,

    fontFamily: fontFamilies.latin.bold,
  },
  body: {
    color: Colors.light.textOnNavy,
    opacity: 0.82,
    fontSize: 16,
    fontFamily: fontFamilies.latin.regular,
  },
  card: {
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.surface,
    borderRadius: 18,
    padding: 20,
    marginTop: 12,
  },
  name: {
    color: Colors.light.text,
    fontSize: 18,
    fontWeight: "800",
    fontFamily: fontFamilies.latin.bold,
  },
  meta: {
    color: Colors.light.textSecondary,
    fontSize: 15,
    marginTop: 6,
    fontFamily: fontFamilies.latin.regular,
  },
});
