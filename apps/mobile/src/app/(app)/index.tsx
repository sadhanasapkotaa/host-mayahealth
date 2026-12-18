import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { api } from "@/lib/api/client";
import { saveSession, getSession } from "@/lib/auth-storage";
import type { Member, HealthOverview } from "@/types/auth";
import { Action } from "@/components/ui";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { semanticColors, Colors } from "@mayahealth/theme/tokens";
import { fontFamilies, withAlpha } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import { logoHorizontalInverse } from "@mayahealth/brand-assets";
import { colors, radius, spacing } from "@/constants/theme";
import { getHealthOverview } from "@/services/health.service";
import { CampaignAnnouncement } from "@/components/campaign-announcement";
import { createMemberCardLink } from "@/services/member-card.service";
import { reportTitle } from "@/services/report-title";
import { customerSessionStore, useCustomerSession } from "@/lib/session-store";
import { queryKeys } from "@mayahealth/api";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const tabBarHeight = useTabBarHeight();
  const { width } = useWindowDimensions();
  // Reserve space for the backdrop, card border, body padding, and QR quiet zone.
  const qrSize = Math.max(1, Math.min(264, width - 112));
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
  // Fetched only while the QR sheet is open. Links expire after 15 minutes, so
  // refresh well before that for as long as the sheet stays open.
  const cardLink = useQuery({
    queryKey: ["member-card-link", member?.mayaId ?? "anonymous"],
    queryFn: createMemberCardLink,
    enabled: qrVisible && Boolean(member),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 10 * 60 * 1000,
  });
  const [qrCloseFocused, setQrCloseFocused] = useState(false);
  const [idRevealed, setIdRevealed] = useState(false);

  useEffect(() => {
    getSession().then((session) => {
      customerSessionStore.getState().setUser(session?.member ?? null);
    });
  }, []);

  const firstName = member?.fullName?.split(" ")[0] ?? "common:friend";
  const initial = member?.fullName?.charAt(0).toUpperCase() ?? "M";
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
            </View>
          </View>

          <View style={styles.hero}>
            <View style={styles.heroHeader}>
              <Text style={styles.heroEyebrow}>
                {"mobile-app:mayaid_fe0e92"}
              </Text>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.idToggle,
                  pressed && styles.idTogglePressed,
                ]}
                accessibilityLabel={
                  idRevealed
                    ? "mobile-app:hide_my_id_da2553"
                    : "mobile-app:show_my_id_f84559"
                }
                accessibilityState={{ expanded: idRevealed }}
                onPress={() => setIdRevealed((value) => !value)}
              >
                <Ionicons
                  name={idRevealed ? "eye-off-outline" : "eye-outline"}
                  size={21}
                  color={colors.primary}
                  accessible={false}
                />
              </Pressable>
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

          <CampaignAnnouncement style={styles.campaignAnnouncement} />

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
                      <Text style={styles.activityTitle}>{reportTitle(record.title)}</Text>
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
                contentContainerStyle={styles.qrContent}
                alwaysBounceVertical={false}
                bounces={false}
              >
                <View style={styles.qrHeader}>
                  <View style={styles.qrHeadingCopy}>
                    <Text accessibilityRole="header" style={styles.qrName}>
                      {member?.fullName ??
                        "mobile-app:mayahealth_member_7d8348"}
                    </Text>
                    <View style={styles.qrIdLine}>
                      <Text style={styles.qrIdLabel}>
                        {"mobile-app:mayaid_fe0e92"}
                      </Text>
                      <Text style={styles.qrMemberId}>{memberId}</Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => setQrVisible(false)}
                    accessibilityRole="button"
                    accessibilityLabel="web-maya-id-card:close_bbfa77"
                    onFocus={() => setQrCloseFocused(true)}
                    onBlur={() => setQrCloseFocused(false)}
                    style={({ pressed }) => [
                      styles.qrClose,
                      pressed && styles.qrClosePressed,
                      qrCloseFocused && styles.qrCloseFocused,
                    ]}
                  >
                    <Ionicons
                      name="close-outline"
                      size={24}
                      color={colors.textOnNavy}
                      accessible={false}
                    />
                  </Pressable>
                </View>
                <View style={styles.qrBody}>
                  <View style={styles.qrImage}>
                    {cardLink.data ? (
                      <QRCode
                        value={cardLink.data.url}
                        size={qrSize}
                        color={colors.primary}
                        backgroundColor={colors.surface}
                      />
                    ) : (
                      <View
                        style={{
                          width: qrSize,
                          height: qrSize,
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 12,
                        }}
                      >
                        {cardLink.isError ? (
                          <>
                            <Text style={{ textAlign: "center" }}>
                              {"common:card_qr_error"}
                            </Text>
                            <Action
                              label="common:refresh"
                              variant="secondary"
                              onPress={() => void cardLink.refetch()}
                            />
                          </>
                        ) : (
                          <>
                            <ActivityIndicator color={colors.primary} />
                            <Text style={{ textAlign: "center" }}>
                              {"common:card_qr_loading"}
                            </Text>
                          </>
                        )}
                      </View>
                    )}
                  </View>
                  <Text
                    style={{
                      marginTop: 16,
                      textAlign: "center",
                      color: colors.textOnNavy,
                    }}
                  >
                    {"common:card_qr_hint"}
                  </Text>
                </View>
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
  campaignAnnouncement: { marginTop: 16 },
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
    borderRadius: radius.card,
    backgroundColor: colors.card,
    padding: 20,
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
  idToggle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  idTogglePressed: { backgroundColor: colors.backgroundElement },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  heroTitle: {
    marginTop: 8,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
  },
  heroDescription: {
    marginTop: 4,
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
  metrics: { flexDirection: "row", gap: 8 },
  metric: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricValue: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.primary,
  },
  metricLabel: {
    marginTop: 2,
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
    padding: 12,
    backgroundColor: colors.overlay,
  },
  qrCard: {
    maxHeight: "100%",
    flexGrow: 0,
    width: "100%",
    maxWidth: 360,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.12),
    boxShadow: `0px 12px 36px ${withAlpha(colors.primary, 0.18)}`,
  },
  qrContent: { gap: 22 },
  qrBody: { paddingHorizontal: 20, paddingBottom: 24 },
  qrIdLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 2,
    alignItems: "baseline",
  },
  qrIdLabel: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.accent,
  },
  qrMemberId: {
    flexShrink: 1,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.4,
    color: colors.textOnNavy,
  },
  qrHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: colors.primary,
  },
  qrHeadingCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  qrClose: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: withAlpha(colors.textOnNavy, 0.14),
  },
  qrClosePressed: { backgroundColor: withAlpha(colors.textOnNavy, 0.26) },
  qrCloseFocused: {
    outlineWidth: 2,
    outlineColor: colors.accent,
    outlineOffset: 2,
  },
  qrImage: {
    alignSelf: "center",
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.12),
    backgroundColor: colors.surface,
  },
  qrName: {
    fontSize: 22,
    lineHeight: 28,
    color: colors.textOnNavy,
    fontFamily: fontFamilies.latin.bold,
  },
});
