import { Action } from "@/components/ui";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { semanticColors } from "@mayahealth/theme/tokens";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Screen } from "@/components/enrollment-primitives";
import { Colors, Spacing, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { queryKeys } from "@mayahealth/api";
import { MaterialCommunityIcons } from "@/components/icon";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, StyleSheet, View } from "react-native";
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
        <MaterialCommunityIcons name={icon} size={28} color={palette.primary} />
      </View>
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDescription}>{description}</Text>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const auth = useAuth();
  const statsQuery = useQuery({
    queryKey: queryKeys.pharmacist.dashboardStats(
      auth.user?.staffId ?? "anonymous",
    ),
    queryFn: () => apiClient.request<DashboardStats>("/health/dashboard/stats"),
    enabled: Boolean(auth.user),
  });
  const stats = statsQuery.data ?? null;
  const statsError = statsQuery.isError;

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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View style={styles.topRow}>
              <Header tone="inverse" />
              <Pressable
                onPress={() => router.push("/(app)/profile")}
                accessibilityRole="button"
                accessibilityLabel="pharmacist-app:open_profile_3146b0"
                style={styles.avatar}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={styles.avatarText}>{initials || "KP"}</Text>
              </Pressable>
            </View>

            <View style={styles.greeting}>
              <Text style={styles.greetingIntro}>
                {"pharmacist-app:good_morning_b1ffea"}
              </Text>
              <Text style={styles.greetingName}>{fullName}</Text>
            </View>
          </View>

          <View style={styles.customerOuter}>
            <View style={styles.customerCard}>
              <View style={styles.customerIntro}>
                <View style={styles.customerIcon}>
                  <MaterialCommunityIcons
                    name="account-group"
                    size={31}
                    color={palette.primary}
                  />
                </View>
                <View style={styles.customerCopy}>
                  <Text style={styles.customerTitle}>
                    {"pharmacist-app:ready_for_the_next_customer_8764de"}
                  </Text>
                  <Text style={styles.customerDescription}>
                    {
                      "pharmacist-app:find_a_customer_or_enroll_a_new_one_to_record_their_purchase_6c6284"
                    }
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => router.push("/(app)/lookup")}
                accessibilityRole="button"
                accessibilityLabel="pharmacist-app:find_customer_892a4a"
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
                <Text style={styles.findButtonLabel}>
                  {"pharmacist-app:find_customer_e3d615"}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={31}
                  color={palette.textOnAccent}
                />
              </Pressable>
            </View>
          </View>

          <Text style={styles.sectionTitle}>
            {"pharmacist-app:quick_actions_c40810"}
          </Text>
          <View style={styles.actionsRow}>
            <QuickAction
              icon="account-plus-outline"
              title="pharmacist-app:enroll_new_customer_3139c8"
              description="pharmacist-app:start_the_consent_process_439d32"
              onPress={() => router.push("/(app)/lookup")}
            />
            <QuickAction
              icon="cash-refund"
              title="pharmacist-app:redeem_points_03e14b"
              description="pharmacist-app:apply_eligible_points_to_a_bill_7c8eba"
              onPress={() => router.push("/(app)/redeem")}
            />
          </View>

          <View style={styles.activityHeader}>
            <View style={styles.activityTitleRow}>
              <MaterialCommunityIcons
                name="calendar-month-outline"
                size={25}
                color={palette.primary}
              />
              <Text style={styles.sectionTitle}>
                {"pharmacist-app:today_s_activity_5325fc"}
              </Text>
            </View>
            <Action
              compact
              variant="secondary"
              label="common:details"
              onPress={() => router.push("/(app)/activity")}
            />
          </View>
          <View style={styles.statsCard}>
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="briefcase-outline"
                size={23}
                color={palette.primary}
              />
              <Text style={styles.statValue}>
                {stats?.purchasesToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>
                {"pharmacist-app:purchases_6c4e94"}
              </Text>
            </View>
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="account-plus-outline"
                size={23}
                color={palette.primary}
              />
              <Text style={styles.statValue}>
                {stats?.newEnrollmentsToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>
                {"pharmacist-app:new_enrollments_98c303"}
              </Text>
            </View>
            <View style={styles.stat}>
              <MaterialCommunityIcons
                name="account-check-outline"
                size={23}
                color={palette.primary}
              />
              <Text style={styles.statValue}>
                {stats?.customersToday ?? "—"}
              </Text>
              <Text style={styles.statLabel}>
                {"pharmacist-app:customers_today_bbc800"}
              </Text>
            </View>
          </View>
          {statsError && (
            <Text style={styles.statsError}>
              {"pharmacist-app:unable_to_load_today_s_activity_91495c"}
            </Text>
          )}

          <View style={styles.promoCard}>
            <View style={styles.promoCopy}>
              <Text style={styles.promoTitle}>
                {uiMessage(
                  "pharmacist-app:better_healthvaluefor_a_healthier_tomorrow_e5bb8f",
                  { v0: `\n` },
                )}
              </Text>
              <Text style={styles.promoDescription}>
                {
                  "pharmacist-app:mayahealth_connects_your_pharmacy_with_your_health_records_90c01f"
                }
              </Text>
            </View>
            <View style={styles.promoArt}>
              <MaterialCommunityIcons
                name="medical-bag"
                size={56}
                color={palette.textOnAccent}
              />
              <MaterialCommunityIcons
                name="pill"
                size={30}
                color={palette.surfaceMuted}
              />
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
  content: {
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 38,
    backgroundColor: palette.background,
  },
  hero: {
    backgroundColor: palette.header,
    marginHorizontal: -16,
    marginTop: -16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 54,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  avatar: {
    minWidth: 48,
    minHeight: 48,
    padding: 8,
    flexShrink: 0,
    borderRadius: radius.pill,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.two,
  },
  avatarText: {
    color: palette.textOnAccent,
    fontSize: 14,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  greeting: { marginTop: 28 },
  greetingIntro: {
    color: palette.textOnNavy,
    opacity: 0.84,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: fontFamilies.latin.regular,
  },
  greetingName: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  customerOuter: {
    backgroundColor: palette.accent,
    marginHorizontal: 0,
    marginTop: -30,
    paddingHorizontal: 0,
    borderRadius: radius.card,
    zIndex: 1,
  },
  customerCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.card,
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
    flexShrink: 0,
    borderRadius: radius.xl,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  customerCopy: { flex: 1, marginLeft: 18 },
  customerTitle: {
    color: palette.primary,
    fontSize: 19,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  customerDescription: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,

    fontFamily: fontFamilies.latin.regular,
  },
  findButton: {
    minHeight: 48,
    paddingVertical: 12,
    gap: 12,
    borderRadius: 12,
    backgroundColor: palette.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginTop: 25,
  },
  findButtonLabel: {
    flex: 1,
    flexShrink: 1,
    textAlign: "center",
    color: palette.textOnAccent,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.semiBold,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 21,
    fontWeight: "700",
    marginTop: 12,

    fontFamily: fontFamilies.latin.bold,
  },
  actionsRow: {
    flexWrap: "wrap",
    gap: 12,
    marginTop: 18,
  },
  actionCard: {
    width: "100%",
    minHeight: 126,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 18,
    backgroundColor: palette.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  actionIcon: {
    width: 57,
    height: 57,
    borderRadius: 12,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  actionCopy: { flex: 1, gap: 5 },
  actionTitle: {
    color: palette.text,
    fontSize: 19,
    lineHeight: 27,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  actionDescription: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,

    fontFamily: fontFamilies.latin.regular,
  },
  activityHeader: {
    flexWrap: "wrap",
    gap: 12,
    marginTop: 27,
    paddingTop: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  activityTitleRow: { flexDirection: "row", alignItems: "center", gap: 13 },
  viewAll: {
    color: palette.primary,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  statsCard: {
    flexWrap: "wrap",
    backgroundColor: palette.surface,
    borderRadius: 16,
    minHeight: 158,
    marginTop: 21,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 12,
    paddingVertical: 20,
  },
  stat: { flex: 1, alignItems: "center", gap: 8 },
  statValue: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  statLabel: {
    color: palette.textSecondary,
    fontSize: 14,
    textAlign: "center",
    fontFamily: fontFamilies.latin.regular,
  },
  statsError: {
    color: palette.error,
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,

    fontFamily: fontFamilies.latin.regular,
  },
  promoCard: {
    minHeight: 190,
    borderRadius: radius.xl,
    backgroundColor: palette.header,
    borderWidth: 1,
    borderColor: semanticColors["brand-border"],
    marginTop: 29,
    overflow: "hidden",
    flexDirection: "row",
  },
  promoCopy: { flex: 1, padding: 25 },
  promoTitle: {
    color: palette.accent,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  promoDescription: {
    color: palette.textOnNavy,
    opacity: 0.84,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 17,

    fontFamily: fontFamilies.latin.regular,
  },
  promoArt: {
    width: 120,
    flexShrink: 0,
    paddingVertical: 16,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderTopLeftRadius: 80,
  },
  pressed: { opacity: 0.75 },
});
