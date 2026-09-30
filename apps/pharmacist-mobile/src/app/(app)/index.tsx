import { Header, Screen } from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

type DashboardStats = {
  purchasesToday: number;
  newEnrollmentsToday: number;
  customersToday: number;
};

function QuickAction({
  icon,
  title,
  description,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>
        <MaterialCommunityIcons name={icon} size={28} color={palette.accent} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionDescription}>{description}</Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    let active = true;

    apiClient
      .request<DashboardStats>("/health/dashboard/stats")
      .then((nextStats) => {
        if (active) setStats(nextStats);
      })
      .catch(() => {
        if (active) setStatsError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const firstName = auth.user?.fullName?.split(" ")[0] ?? "Kapil";
  const fullName = auth.user?.fullName ?? "Kapil Dev Sapkota";
  const initials = fullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View style={styles.topRow}>
              <Header storeName="MayaHealth" eyebrow="Pharmacist Workspace" />
              <Pressable
                onPress={() => router.push("/(app)/profile")}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                style={styles.avatar}
              >
                <Text style={styles.avatarText}>{initials || "KP"}</Text>
              </Pressable>
            </View>

            <View style={styles.greeting}>
              <Text style={styles.greetingIntro}>Good morning,</Text>
              <Text style={styles.greetingName}>{fullName}</Text>
              <Text style={styles.pharmacyName}>{storeConfig.storeName}</Text>
            </View>
          </View>

          <View style={styles.customerOuter}>
            <View style={styles.customerCard}>
              <View style={styles.customerIntro}>
                <View style={styles.customerIcon}>
                  <MaterialCommunityIcons
                    name="account-group"
                    size={31}
                    color={palette.accent}
                  />
                </View>
                <View style={styles.customerCopy}>
                  <Text style={styles.customerTitle}>
                    Ready for the next customer?
                  </Text>
                  <Text style={styles.customerDescription}>
                    Find a customer or enroll a new one to record their purchase.
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => router.push("/(app)/lookup")}
                accessibilityRole="button"
                accessibilityLabel="Find customer"
                style={({ pressed }) => [
                  styles.findButton,
                  pressed && styles.pressed,
                ]}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={31}
                  color={palette.textOnAccent}
                />
                <Text style={styles.findButtonLabel}>Find Customer</Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={31}
                  color={palette.textOnAccent}
                />
              </Pressable>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsRow}>
            <QuickAction
              icon="account-plus-outline"
              title="Enroll New Customer"
              description="Start the consent process"
              onPress={() => router.push("/(app)/lookup")}
            />
            <QuickAction
              icon="cash-refund"
              title="Redeem Points"
              description="Apply eligible points to a bill"
              onPress={() => router.push("/(app)/redeem")}
            />
          </View>

          <View style={styles.activityHeader}>
            <View style={styles.activityTitleRow}>
              <MaterialCommunityIcons
                name="calendar-month-outline"
                size={25}
                color={palette.accent}
              />
              <Text style={styles.sectionTitle}>Today&apos;s Activity</Text>
            </View>
            <Pressable
              onPress={() => router.push("/(app)/activity")}
              accessibilityRole="button"
            >
              {/* <Text style={styles.viewAll}>View All ›</Text> */}
            </Pressable>
          </View>
          <View style={styles.statsCard}>
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="briefcase-outline"
                size={23}
                color={palette.accent}
              />
              <Text style={styles.statValue}>
                {stats?.purchasesToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>Purchases</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="account-plus-outline"
                size={23}
                color={palette.accent}
              />
              <Text style={styles.statValue}>
                {stats?.newEnrollmentsToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>New Enrollments</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="account-check-outline"
                size={23}
                color={palette.accent}
              />
              <Text style={styles.statValue}>
                {stats?.customersToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>Customers Today</Text>
            </View>
          </View>
          {statsError && (
            <Text style={styles.statsError}>
              Unable to load today&apos;s activity.
            </Text>
          )}

          <View style={styles.promoCard}>
            <View style={styles.promoCopy}>
              <Text style={styles.promoTitle}>
                Better health{`\n`}for a healthier tomorrow
              </Text>
              <Text style={styles.promoDescription}>
                MayaHealth connects your pharmacy with your health records.
              </Text>
            </View>
            <View style={styles.promoArt}>
              <MaterialCommunityIcons
                name="medical-bag"
                size={56}
                color={palette.textOnAccent}
              />
              <MaterialCommunityIcons name="pill" size={30} color={palette.surfaceMuted} />
              <MaterialCommunityIcons
                name="bottle-tonic-plus-outline"
                size={32}
                color={palette.surfaceMuted}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 38 },
  hero: {
    backgroundColor: palette.surfaceMuted,
    marginHorizontal: -24,
    marginTop: -16,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 54,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: palette.cardSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: palette.accent, fontSize: 17, fontWeight: "800" },
  greeting: { marginTop: 28 },
  greetingIntro: { color: palette.textPrimary, fontSize: 20, lineHeight: 20 },
  greetingName: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
  },
  pharmacyName: { color: palette.textSecondary, fontSize: 17, marginTop: 4 },
  customerOuter: {
    backgroundColor: palette.background,
    marginHorizontal: -24,
    marginTop: -30,
    padding: 16,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    zIndex: 1,
  },
  customerCard: {
    backgroundColor: palette.surface,
    borderRadius: 22,
    padding: 24,
    elevation: 3,
    shadowColor: palette.text,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  customerIntro: { flexDirection: "row", alignItems: "center" },
  customerIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  customerCopy: { flex: 1, marginLeft: 18 },
  customerTitle: { color: palette.accent, fontSize: 19, fontWeight: "800" },
  customerDescription: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,
  },
  findButton: {
    minHeight: 65,
    borderRadius: 17,
    backgroundColor: palette.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginTop: 25,
  },
  findButtonLabel: { color: palette.textOnAccent, fontSize: 21, fontWeight: "800" },
  sectionTitle: {
    color: palette.text,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 12,
  },
  actionsRow: { flexDirection: "row", gap: 16, marginTop: 22 },
  actionCard: {
    flex: 1,
    minHeight: 220,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 19,
    padding: 20,
    backgroundColor: palette.surface,
  },
  actionIcon: {
    width: 57,
    height: 57,
    borderRadius: 17,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  actionTitle: {
    color: palette.text,
    fontSize: 19,
    lineHeight: 27,
    fontWeight: "800",
  },
  actionDescription: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,
  },
  activityHeader: {
    borderTopWidth: 1,
    borderTopColor: palette.border,
    marginTop: 29,
    paddingTop: 27,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  activityTitleRow: { flexDirection: "row", alignItems: "center", gap: 13 },
  viewAll: { color: palette.accent, fontSize: 16, fontWeight: "700" },
  statsCard: {
    backgroundColor: palette.surface,
    borderRadius: 19,
    minHeight: 158,
    marginTop: 21,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 8,
  },
  stat: { flex: 1, alignItems: "center", gap: 8 },
  statDivider: { width: 1, height: 70, backgroundColor: palette.textOnAccent },
  statValue: { color: palette.text, fontSize: 24, fontWeight: "800" },
  statLabel: { color: palette.textSecondary, fontSize: 14, textAlign: "center" },
  statsError: {
    color: palette.warning,
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
  },
  promoCard: {
    minHeight: 190,
    borderRadius: 20,
    backgroundColor: palette.surface,
    marginTop: 29,
    overflow: "hidden",
    flexDirection: "row",
  },
  promoCopy: { flex: 1, padding: 25 },
  promoTitle: {
    color: palette.accent,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "800",
  },
  promoDescription: {
    color: palette.info,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 17,
  },
  promoArt: {
    width: 120,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderTopLeftRadius: 80,
  },
  pressed: { opacity: 0.75 },
});
