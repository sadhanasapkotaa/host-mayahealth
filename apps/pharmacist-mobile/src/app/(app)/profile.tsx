import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, radius } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LanguageToggle } from "@/components/language-toggle";
const palette = Colors.light;
export default function ProfileScreen() {
  const auth = useAuth();
  const router = useRouter();
  const logout = async () => {
    await auth.logout();
    router.replace("/");
  };
  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Staff profile"
            onBack={() => router.back()}
          />
          <LanguageToggle />
          <Text style={styles.kicker}>STAFF PROFILE</Text>
          <Text style={styles.title}>
            {auth.user?.fullName ?? "Staff member"}
          </Text>
          <Text style={styles.sectionTitle}>Profile Information</Text>
          <View style={styles.card}>
            {[
              ["Full Name", auth.user?.fullName],
              ["Staff ID", auth.user?.staffId],
              ["Role", auth.user?.role ?? "Staff"],
            ].map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            {[
              ["Pharmacy Name", auth.user?.pharmacyName],
              ["Pharmacy ID", auth.user?.pharmacyId],
              ["Status", "Active"],
            ].map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text
                  style={[styles.value, label === "Status" && styles.active]}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.actions}>
            <SecondaryButton
              label="Change password"
              onPress={() => router.push("/change-password")}
            />
            <PrimaryButton label="Log out" onPress={logout} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingBottom: 40 },
  kicker: {
    color: palette.textOnNavy,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 24,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 32,
    fontWeight: "800",
    marginTop: 6,
    fontFamily: fontFamilies.latin.bold,
  },
  sectionTitle: {
    color: palette.textOnNavy,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 28,
    marginBottom: 12,

    fontFamily: fontFamilies.latin.bold,
  },
  card: {
    backgroundColor: palette.cream,
    borderRadius: radius.xl,
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginBottom: 14,
  },
  row: {
    minHeight: 70,
    justifyContent: "center",
    gap: 4,
  },
  label: {
    color: palette.textSecondary,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    fontFamily: fontFamilies.latin.regular,
  },
  value: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "700",
    flexShrink: 0,

    fontFamily: fontFamilies.latin.bold,
  },
  active: { color: palette.teal },
  actions: { gap: 12, marginTop: 28 },
});
