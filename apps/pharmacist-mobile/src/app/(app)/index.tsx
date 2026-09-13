import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Header,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, Spacing } from "@/constants/theme";
import { storeConfig } from "@/config/store-config";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";

const palette = Colors.light;

export default function ProfileScreen() {
  const auth = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await auth.logout();
      router.replace("/_auth");
    } catch (e) {
      console.error("[v0] Logout error:", e);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backButton}>← Back</Text>
            </Pressable>
            <Header storeName={storeConfig.storeName} eyebrow="Staff profile" />
          </View>

          <View style={styles.content}>
            <Text style={styles.kicker}>STAFF PROFILE</Text>
            <Text style={styles.title}>{auth.user?.fullName}</Text>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Profile Information</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.label}>Full Name</Text>
                  <Text style={styles.value}>{auth.user?.fullName}</Text>
                </View>
                <View style={[styles.row, styles.rowDivider]}>
                  <Text style={styles.label}>Staff ID</Text>
                  <Text style={styles.value}>{auth.user?.staffId}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.label}>Role</Text>
                  <Text style={styles.value}>
                    {auth.user?.role
                      ? auth.user.role.charAt(0).toUpperCase() +
                        auth.user.role.slice(1)
                      : "Staff"}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Pharmacy Information</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.label}>Pharmacy Name</Text>
                  <Text style={styles.value}>{auth.user?.pharmacyName}</Text>
                </View>
                <View style={[styles.row, styles.rowDivider]}>
                  <Text style={styles.label}>Pharmacy ID</Text>
                  <Text style={styles.value}>{auth.user?.pharmacyId}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.label}>Status</Text>
                  <Text style={[styles.value, styles.statusActive]}>
                    Active
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.actions}>
              <PrimaryButton label="Log Out" onPress={handleLogout} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { gap: Spacing.two },
  backButton: {
    fontSize: 16,
    color: "#0E7490",
    fontWeight: "600",
  },
  content: { paddingBottom: Spacing.five },
  kicker: {
    fontSize: 13,
    fontWeight: "600",
    color: palette.textSecondary,
    marginTop: Spacing.three,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: palette.text,
    marginTop: Spacing.one,
    lineHeight: 34,
  },
  section: {
    marginTop: Spacing.four,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: palette.text,
    marginBottom: Spacing.two,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: Spacing.three,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.two,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  label: {
    fontSize: 15,
    color: palette.textSecondary,
    fontWeight: "500",
  },
  value: {
    fontSize: 15,
    color: palette.text,
    fontWeight: "600",
  },
  statusActive: {
    color: "#10B981",
  },
  actions: {
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
});
