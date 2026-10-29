import { useLanguage } from "@/lib/language-context";
import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  Notice,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@/components/icon";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@mayahealth/api";
import { useAuth } from "@/lib/auth-context";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;
type Member = {
  _id: string;
  fullName: string;
  mayaId: string;
  phone?: string;
  phone_number?: string;
  createdAt?: string;
};
type Purchase = {
  _id: string;
  memberId: string;
  items: { name: string; quantity: number }[];
  customerPaidAmount: number;
  purchasedAt: string;
};
type Activity = {
  purchases: Purchase[];
  enrollments: Member[];
  customers: Member[];
};
type ActivityTab = "purchases" | "enrollments" | "customers";

const formatTime = (value: string, language: string) =>
  new Date(value).toLocaleTimeString(`${language}-NP-u-nu-latn`, {
    hour: "numeric",
    minute: "2-digit",
  });

export default function ActivityScreen() {
  const { language } = useLanguage();
  const router = useRouter();
  const auth = useAuth();
  const activityQuery = useQuery({
    queryKey: queryKeys.pharmacist.dashboardActivity(
      auth.user?.staffId ?? "anonymous",
    ),
    queryFn: () => apiClient.request<Activity>("/health/dashboard/activity"),
    enabled: Boolean(auth.user),
  });
  const activity = activityQuery.data;
  const error = activityQuery.isError;
  const [selectedTab, setSelectedTab] = useState<ActivityTab>("purchases");

  const memberName = (memberId: string) =>
    activity?.customers.find((customer) => customer._id === memberId)
      ?.fullName ?? "common:customer";

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          <Text style={styles.kicker}>
            {"pharmacist-activity:today_s_activity_2b9dad"}
          </Text>
          <Text style={styles.title}>
            {"pharmacist-activity:activity_details_f55267"}
          </Text>
          <Text style={styles.body}>
            {
              "pharmacist-activity:a_complete_view_of_today_s_pharmacy_activity_41866d"
            }
          </Text>

          {error ? (
            <View>
              <Notice>
                {"pharmacist-activity:unable_to_load_today_s_activity_91495c"}
              </Notice>
              <SecondaryButton
                label="pharmacist-activity:retry"
                onPress={() => {
                  void activityQuery.refetch();
                }}
                loading={activityQuery.isFetching}
              />
            </View>
          ) : null}
          {!activity && !error ? (
            <Text style={styles.loading}>
              {"pharmacist-activity:loading_activity_4c959a"}
            </Text>
          ) : null}

          {activity ? (
            <>
              <View style={styles.tabs}>
                <Tab
                  label="pharmacist-activity:purchases_6c4e94"
                  count={activity?.purchases.length ?? 0}
                  icon="briefcase-outline"
                  selected={selectedTab === "purchases"}
                  onPress={() => setSelectedTab("purchases")}
                />
                <Tab
                  label="pharmacist-activity:new_enrollments_e74c5a"
                  count={activity?.enrollments.length ?? 0}
                  icon="account-plus-outline"
                  selected={selectedTab === "enrollments"}
                  onPress={() => setSelectedTab("enrollments")}
                />
                <Tab
                  label="pharmacist-activity:customers_035eae"
                  count={activity?.customers.length ?? 0}
                  icon="account-check-outline"
                  selected={selectedTab === "customers"}
                  onPress={() => setSelectedTab("customers")}
                />
              </View>

              {selectedTab === "purchases" ? (
                <Section
                  icon="briefcase-outline"
                  title={uiMessage(
                    "pharmacist-activity:purchases_value_225066",
                    {
                      v0: activity?.purchases.length ?? 0,
                    },
                  )}
                >
                  {activity?.purchases.length ? (
                    activity.purchases.map((purchase) => (
                      <Row
                        key={purchase._id}
                        title={memberName(purchase.memberId)}
                        detail={uiMessage(
                          "pharmacist-activity:value_medicationvalue_rs_value_c4ba80",
                          {
                            count: purchase.items.length,
                            amount: purchase.customerPaidAmount,
                          },
                        )}
                        time={formatTime(purchase.purchasedAt, language)}
                      />
                    ))
                  ) : (
                    <Empty label="pharmacist-activity:no_purchases_recorded_today_74bff8" />
                  )}
                </Section>
              ) : selectedTab === "enrollments" ? (
                <Section
                  icon="account-plus-outline"
                  title={uiMessage(
                    "pharmacist-activity:new_enrollments_value_83f0d0",
                    { v0: activity?.enrollments.length ?? 0 },
                  )}
                >
                  {activity?.enrollments.length ? (
                    activity.enrollments.map((member) => (
                      <Row
                        key={member._id}
                        title={member.fullName}
                        detail={uiMessage(
                          "pharmacist-activity:value_value_1a640e",
                          {
                            v0: member.mayaId,
                            v1:
                              member.phone ?? member.phone_number ?? "No phone",
                          },
                        )}
                        time={
                          member.createdAt
                            ? formatTime(member.createdAt, language)
                            : ""
                        }
                      />
                    ))
                  ) : (
                    <Empty label="pharmacist-activity:no_new_enrollments_today_8009f8" />
                  )}
                </Section>
              ) : (
                <Section
                  icon="account-check-outline"
                  title={uiMessage(
                    "pharmacist-activity:customers_today_value_990142",
                    { v0: activity?.customers.length ?? 0 },
                  )}
                >
                  {activity?.customers.length ? (
                    activity.customers.map((member) => (
                      <Row
                        key={member._id}
                        title={member.fullName}
                        detail={uiMessage(
                          "pharmacist-activity:value_value_1a640e",
                          {
                            v0: member.mayaId,
                            v1:
                              member.phone ?? member.phone_number ?? "No phone",
                          },
                        )}
                      />
                    ))
                  ) : (
                    <Empty label="pharmacist-activity:no_customers_recorded_today_a2ecca" />
                  )}
                </Section>
              )}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function Tab({
  label,
  count,
  icon,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.tab, selected && styles.selectedTab]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={18}
        color={selected ? palette.textOnAccent : palette.primary}
      />
      <Text style={[styles.tabLabel, selected && styles.selectedTabLabel]}>
        {label}
      </Text>
      <Text style={[styles.tabCount, selected && styles.selectedTabLabel]}>
        {count}
      </Text>
    </Pressable>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name={icon} size={24} color={palette.accent} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.card}>{children}</View>
    </View>
  );
}
function Row({
  title,
  detail,
  time,
}: {
  title: string;
  detail: string;
  time?: string;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      {time ? <Text style={styles.time}>{time}</Text> : null}
    </View>
  );
}
function Empty({ label }: { label: string }) {
  return <Text style={styles.empty}>{label}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingBottom: 40 },
  kicker: {
    color: palette.textOnNavy,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 28,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    fontWeight: "700",
    marginTop: 8,
    fontFamily: fontFamilies.latin.bold,
  },
  body: {
    color: palette.textOnNavy,
    opacity: 0.82,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,
    fontFamily: fontFamilies.latin.regular,
  },
  loading: { color: palette.textOnNavy, marginTop: 22 },
  tabs: { marginTop: 26, gap: 9 },
  tab: {
    minHeight: 48,
    paddingVertical: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: palette.accentSoft,
    borderWidth: 1,
    borderColor: palette.border,
  },
  selectedTab: { backgroundColor: palette.accent, borderColor: palette.accent },
  tabLabel: {
    color: palette.primary,
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
    fontFamily: fontFamilies.latin.bold,
  },
  tabCount: {
    color: palette.primary,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  selectedTabLabel: { color: palette.textOnAccent },
  section: { marginTop: 20 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginBottom: 12,
  },
  sectionTitle: {
    flex: 1,
    color: palette.textOnNavy,
    fontSize: 20,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 16,
    paddingHorizontal: 17,
  },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  rowCopy: { flex: 1 },
  rowTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  rowDetail: {
    color: palette.textSecondary,
    fontSize: 14,
    marginTop: 5,
    fontFamily: fontFamilies.latin.regular,
  },
  time: {
    color: palette.primary,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
    fontFamily: fontFamilies.latin.bold,
  },
  empty: { color: palette.textSecondary, paddingVertical: 18 },
});
