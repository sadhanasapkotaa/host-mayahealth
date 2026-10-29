import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { api } from "@/lib/api/client";
import { saveSession, getSession } from "@/lib/auth-storage";
import type { Member, HealthOverview } from "@/types/auth";
import { MayaVitals } from "@/components/maya-vitals";
import { Action, uiStyles } from "@/components/ui";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { semanticColors, Colors } from "@mayahealth/theme/tokens";
import { fontFamilies, withAlpha } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import {
  logoHorizontal,
  logoHorizontalInverse,
} from "@mayahealth/brand-assets";
import { colors, radius, spacing } from "@/constants/theme";
import { getHealthOverview } from "@/services/health.service";
import { customerSessionStore, useCustomerSession } from "@/lib/session-store";
import { queryKeys } from "@mayahealth/api";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image, Modal, ScrollView, StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const tabBarHeight = useTabBarHeight();
  const member = useCustomerSession((state) => state.user);
  const overviewQuery = useQuery({
    queryKey: queryKeys.customer.healthOverview(member?.mayaId ?? "anonymous"),
    queryFn: getHealthOverview,
    enabled: Boolean(member),
  });
  const refetchOverview = overviewQuery.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetchOverview();
    }, [refetchOverview]),
  );
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void api
        .get<Member>("/members/me")
        .then(async (response) => {
          const session = await getSession();
          if (cancelled || !session) return;
          await saveSession({ ...session, member: response.data });
          customerSessionStore.getState().setUser(response.data);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, []),
  );
  const overview: HealthOverview | undefined = overviewQuery.data;
  const error = overviewQuery.isError
    ? "mobile-app:we_couldn_t_load_your_health_overview_12cfc5"
    : "";
  const [qrVisible, setQrVisible] = useState(false);
  const [idRevealed, setIdRevealed] = useState(false);

  useEffect(() => {
    getSession().then((session) => {
      customerSessionStore.getState().setUser(session?.member ?? null);
    });
  }, []);

  const firstName = member?.fullName?.split(" ")[0] ?? "common:friend";
  const initial = member?.fullName?.charAt(0).toUpperCase() ?? "M";
  const memberQrValue = JSON.stringify({
    type: "mayahealth-member",
    id: member?.email ?? member?.fullName ?? "guest",
    name: member?.fullName ?? "MayaHealth member",
  });
  const maskedId = "•••• •••• ••••";
  const memberId = member?.mayaId ?? "—";

  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: tabBarHeight + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Image
                source={logoHorizontalInverse}
                style={styles.brandLogo}
                resizeMode="contain"
                accessibilityLabel="mobile-app:maya_health_logo_defa9f"
              />
              <Pressable
                style={styles.avatar}
                accessibilityRole="button"
                accessibilityLabel="common:settings"
                onPress={() => router.push("/(app)/more/settings")}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={styles.avatarText}>{initial}</Text>
              </Pressable>
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>
                {"mobile-app:your_care_space_b284a6"}
              </Text>
              <Text style={styles.greeting}>
                {uiMessage("mobile-app:good_morning_value_f7df88", {
                  v0: firstName,
                })}
              </Text>
              <Text style={styles.subtitle}>
                {
                  "mobile-app:your_health_information_thoughtfully_together_05f34a"
                }
              </Text>
            </View>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroHeader}>
              <Text style={styles.heroEyebrow}>
                {"mobile-app:mayaid_fe0e92"}
              </Text>
              <Action
                compact
                variant="secondary"
                label={
                  idRevealed
                    ? "mobile-app:hide_id_784d5e"
                    : "mobile-app:show_id_81aa1c"
                }
                accessibilityLabel={
                  idRevealed
                    ? "mobile-app:hide_my_id_da2553"
                    : "mobile-app:show_my_id_f84559"
                }
                accessibilityState={{ expanded: idRevealed }}
                onPress={() => setIdRevealed((value) => !value)}
              />
            </View>
            <Text style={styles.heroTitle}>
              {member?.fullName ?? "mobile-app:mayahealth_member_7d8348"}
            </Text>
            <Text style={styles.heroDescription}>
              {idRevealed ? memberId : maskedId}
            </Text>
            <View style={styles.heroActions}>
              <Action
                label="common:show_maya_card"
                onPress={() => setQrVisible(true)}
              />
            </View>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {"mobile-app:your_health_overview_83d8e8"}
            </Text>
            <View style={styles.metrics}>
              <Metric
                label="mobile-app:records_e51c55"
                value={overview?.records ?? "—"}
              />
              <Metric
                label="mobile-app:medicines_3e833b"
                value={overview?.medicines ?? "—"}
              />
              <Metric
                label="mobile-app:allergies_276d0e"
                value={overview?.allergies ?? "—"}
              />
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {"mobile-app:recent_activity_72d561"}
              </Text>
              <Text style={styles.sectionHint}>
                {uiMessage(
                  overview?.recentActivity.length === 1
                    ? "mobile-app:value_record"
                    : "mobile-app:value_records_26f499",
                  { v0: overview?.recentActivity.length ?? 0 },
                )}
              </Text>
            </View>
            <View style={styles.card}>
              {overview?.recentActivity.length ? (
                overview.recentActivity.map((record, index) => (
                  <View
                    key={record._id ?? `${record.title}-${index}`}
                    style={[
                      styles.activity,
                      index === overview.recentActivity.length - 1 &&
                        styles.last,
                    ]}
                  >
                    <View style={styles.activityIcon}>
                      <Text style={styles.iconText}>+</Text>
                    </View>
                    <View style={styles.activityText}>
                      <Text style={styles.activityTitle}>{record.title}</Text>
                      <Text style={styles.activityMeta}>
                        {record.type ?? "mobile-app:health_record_a9637a"}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.empty}>
                  {
                    "mobile-app:your_recent_health_activity_will_appear_here_d9b8e7"
                  }
                </Text>
              )}
            </View>
          </View>
        </ScrollView>
        <Modal
          visible={qrVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setQrVisible(false)}
        >
          <SafeAreaProvider>
            <SafeAreaView style={styles.modalBackdrop}>
              <ScrollView
                style={styles.qrCard}
                contentContainerStyle={{ gap: 12 }}
              >
                <View style={styles.qrHeader}>
                  <View style={{ flex: 1 }}>
                    <Image
                      source={logoHorizontal}
                      style={{ width: 168, height: 32 }}
                      resizeMode="contain"
                      accessibilityLabel="MayaHealth"
                    />
                    <Text style={styles.qrTitle}>{"common:maya_card"}</Text>
                  </View>
                  <Pressable
                    onPress={() => setQrVisible(false)}
                    accessibilityRole="button"
                    accessibilityLabel="web-maya-id-card:close_bbfa77"
                    style={uiStyles.iconButton}
                  >
                    <Text style={styles.closeText}>×</Text>
                  </Pressable>
                </View>
                <View style={styles.qrImage}>
                  <QRCode
                    value={memberQrValue}
                    size={240}
                    color={colors.primary}
                    backgroundColor={colors.surface}
                  />
                </View>
                <Text style={styles.qrName}>
                  {member?.fullName ?? "mobile-app:mayahealth_member_7d8348"}
                </Text>
                <Text style={styles.qrDescription}>{memberId}</Text>
                <View style={{ gap: 8 }}>
                  <Text style={styles.qrDescription}>
                    {"common:date_of_birth"}:{" "}
                    {member?.dateOfBirth ?? member?.dob ?? "—"}
                  </Text>
                  <Text style={styles.qrDescription}>
                    {"common:age"}: {member?.age ?? "—"}
                  </Text>
                  <Text style={styles.qrDescription}>
                    {"common:blood_group"}: {member?.bloodGroup ?? "—"}
                  </Text>
                  <Text style={styles.qrDescription}>
                    {"common:contact_phone"}: {member?.phone ?? "—"}
                  </Text>
                  <Text style={styles.qrDescription}>
                    {"common:address"}: {member?.address ?? "—"}
                  </Text>
                </View>
                <MayaVitals
                  onAdd={() => {
                    setQrVisible(false);
                    router.push("/(app)/records");
                  }}
                />
                <Text style={styles.qrDescription}>
                  {
                    "mobile-app:show_this_code_to_securely_identify_your_mayahealth_profile_ddc970"
                  }
                </Text>
              </ScrollView>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      </SafeAreaView>
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xxl,
    paddingTop: 12,
    paddingBottom: 128,
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
  },
  header: {
    flexDirection: "column",
    backgroundColor: colors.header,
    marginHorizontal: -24,
    marginTop: -12,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 54,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLogo: { width: 190, height: 35 },
  headerCopy: { marginTop: 18 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.textOnNavy,
    opacity: 0.78,
    marginBottom: 7,

    fontFamily: fontFamilies.latin.bold,
  },
  greeting: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 27,
    color: colors.textOnNavy,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    color: colors.textOnNavy,
    opacity: 0.78,
    fontFamily: fontFamilies.latin.regular,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: semanticColors["brand-border"],
  },
  avatarText: {
    fontWeight: "700",
    color: colors.primary,
    fontFamily: fontFamilies.latin.bold,
  },
  hero: {
    minHeight: 245,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    padding: 24,
    marginTop: -30,
    marginBottom: 28,
    overflow: "hidden",
    zIndex: 1,
    elevation: 3,
    boxShadow: `0px 4px 10px ${withAlpha(Colors.light.black, 0.12)}`,
  },
  heroHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 22,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  heroTitle: {
    marginTop: 35,
    maxWidth: 270,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 29,
    lineHeight: 35,
    color: colors.text,
  },
  heroDescription: {
    marginTop: 12,
    maxWidth: 300,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.regular,
  },
  section: { marginBottom: 28 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 12,

    fontFamily: fontFamilies.latin.bold,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metric: {
    flex: 1,
    minWidth: 120,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricValue: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 26,
    color: colors.primary,
  },
  metricLabel: {
    marginTop: 6,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  card: {
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activity: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  last: { borderBottomWidth: 0 },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  iconText: {
    fontSize: 20,
    color: colors.primary,
    fontFamily: fontFamilies.latin.regular,
  },
  activityText: { flex: 1 },
  activityTitle: {
    fontWeight: "700",
    color: colors.text,
    fontFamily: fontFamilies.latin.bold,
  },
  activityMeta: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  empty: {
    paddingVertical: 20,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  error: {
    alignSelf: "flex-start",
    marginBottom: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.lg,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: colors.error,
    color: colors.destructive,
  },
  privacy: {
    flexDirection: "row",
    gap: 12,
    padding: 17,
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
  },
  privacyMark: {
    color: colors.primary,
    fontSize: 20,
    fontFamily: fontFamilies.latin.regular,
  },
  privacyTitle: {
    fontWeight: "700",
    color: colors.text,
    fontFamily: fontFamilies.latin.bold,
  },
  privacyText: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.regular,
  },
  footer: {
    marginTop: 30,
    textAlign: "center",
    fontSize: 12,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.regular,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
    backgroundColor: colors.overlay,
  },
  qrCard: {
    maxHeight: "100%",
    flexGrow: 0,
    width: "100%",
    maxWidth: 360,
    padding: 22,
    borderRadius: radius.card,
    backgroundColor: colors.background,
  },
  qrHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  qrEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.primary,

    fontFamily: fontFamilies.latin.bold,
  },
  qrTitle: {
    marginTop: 6,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 26,
    color: colors.text,
  },
  closeText: {
    fontSize: 30,
    lineHeight: 30,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  qrImage: {
    alignSelf: "center",
    marginTop: 18,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  qrName: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,

    fontFamily: fontFamilies.latin.bold,
  },
  qrDescription: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.regular,
  },
});
