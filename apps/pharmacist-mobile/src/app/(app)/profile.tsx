import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          <LanguageToggle />
          <Text style={styles.kicker}>
            {"pharmacist-profile:staff_profile_9e7031"}
          </Text>
          <Text style={styles.title}>
            {auth.user?.fullName ?? "pharmacist-profile:staff_member_6d975f"}
          </Text>
          <Text style={styles.sectionTitle}>
            {"pharmacist-profile:profile_information_53910b"}
          </Text>
          <View style={styles.card}>
            {[
              ["pharmacist-profile:full_name_64346b", auth.user?.fullName],
              ["pharmacist-profile:staff_id_e46c7e", auth.user?.staffId],
              [
                "pharmacist-profile:role_c3f104",
                auth.user?.role ?? "pharmacist-profile:staff_a4730a",
              ],
            ].map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            {[
              [
                "pharmacist-profile:pharmacy_name_760bd8",
                auth.user?.pharmacyName,
              ],
              ["pharmacist-profile:pharmacy_id_99c7dd", auth.user?.pharmacyId],
              [
                "pharmacist-profile:status_bae7d5",
                "pharmacist-profile:active_a733b8",
              ],
            ].map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text
                  style={[
                    styles.value,
                    label === "pharmacist-profile:status_bae7d5" &&
                      styles.active,
                  ]}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.actions}>
            <SecondaryButton
              label="pharmacist-profile:change_password_8c6842"
              onPress={() => router.push("/change-password")}
            />
            <SecondaryButton
              label="pharmacist-profile:log_out_6e78c9"
              onPress={logout}
            />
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
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 24,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 32,
    fontWeight: "700",
    marginTop: 6,
    fontFamily: fontFamilies.latin.bold,
  },
  sectionTitle: {
    color: palette.textOnNavy,
    fontSize: 21,
    fontWeight: "700",
    marginTop: 28,
    marginBottom: 12,

    fontFamily: fontFamilies.latin.bold,
  },
  card: {
    backgroundColor: palette.background,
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
    fontSize: 14,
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
  active: { color: palette.success },
  actions: { gap: 12, marginTop: 28 },
});
