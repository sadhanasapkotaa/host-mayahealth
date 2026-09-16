import {
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
const palette = Colors.light;
export default function ProfileScreen() {
  const auth = useAuth();
  const router = useRouter();
  const logout = async () => {
    await auth.logout();
    router.replace("/");
  };
  const isAdmin = auth.user?.role?.toLowerCase() === "admin";
  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.back} onPress={() => router.back()}>
            ← Back
          </Text>
          <Header storeName={storeConfig.storeName} eyebrow="Staff profile" />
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
            ].map(([label, value], index) => (
              <View
                key={label}
                style={[styles.row, index < 2 && styles.divider]}
              >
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
            ].map(([label, value], index) => (
              <View
                key={label}
                style={[styles.row, index < 2 && styles.divider]}
              >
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
            {/* {isAdmin ? (
              <>
                <SecondaryButton
                  label="Add staff"
                  onPress={() => router.push("/(app)/add-staff")}
                />
                <SecondaryButton
                  label="Staff list"
                  onPress={() => router.push("/(app)/staff-list")}
                />
              </>
            ) : null} */}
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
  back: { color: "#0E7490", fontSize: 17, fontWeight: "700", marginBottom: 12 },
  kicker: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 24,
  },
  title: { color: palette.text, fontSize: 32, fontWeight: "800", marginTop: 6 },
  sectionTitle: {
    color: palette.text,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 28,
    marginBottom: 10,
  },
  card: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 18,
    paddingHorizontal: 18,
  },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: "#E2E8F0" },
  label: { color: palette.textSecondary, fontSize: 16 },
  value: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  active: { color: "#10B981" },
  actions: { gap: 12, marginTop: 28 },
});
