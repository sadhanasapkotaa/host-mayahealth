import { SafeAreaView } from "react-native-safe-area-context";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Screen } from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
export default function StaffListScreen() {
  const router = useRouter();
  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          <Text style={styles.title}>
            {"pharmacist-staff-list:pharmacy_staff_3cf94d"}
          </Text>
          <Text style={styles.body}>
            {
              "pharmacist-staff-list:everyone_added_to_this_pharmacy_appears_here_956427"
            }
          </Text>
          <View style={styles.card}>
            <Text style={styles.name}>Test Admin</Text>
            <Text style={styles.meta}>
              {"pharmacist-staff-list:administrator_active_4cca50"}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: 16 },
  title: {
    color: Colors.light.textOnNavy,
    fontSize: 30,
    fontWeight: "700",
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
    borderRadius: 16,
    padding: 20,
    marginTop: 12,
  },
  name: {
    color: Colors.light.text,
    fontSize: 18,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  meta: {
    color: Colors.light.textSecondary,
    fontSize: 15,
    marginTop: 6,
    fontFamily: fontFamilies.latin.regular,
  },
});
