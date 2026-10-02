import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Screen } from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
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

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

export default function ActivityScreen() {
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState(false);
  const [selectedTab, setSelectedTab] = useState<ActivityTab>("purchases");

  useEffect(() => {
    apiClient
      .request<Activity>("/health/dashboard/activity")
      .then(setActivity)
      .catch(() => setError(true));
  }, []);

  const memberName = (memberId: string) =>
    activity?.customers.find((customer) => customer._id === memberId)
      ?.fullName ?? "Customer";

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Pharmacist workspace"
            onBack={() => router.back()}
          />
          <Text style={styles.kicker}>TODAY&apos;S ACTIVITY</Text>
          <Text style={styles.title}>Activity details</Text>
          <Text style={styles.body}>
            A complete view of today&apos;s pharmacy activity.
          </Text>

          {error ? (
            <Text style={styles.error}>
              Unable to load today&apos;s activity.
            </Text>
          ) : null}
          {!activity && !error ? (
            <Text style={styles.loading}>Loading activity…</Text>
          ) : null}

          <View style={styles.tabs}>
            <Tab
              label="Purchases"
              count={activity?.purchases.length ?? 0}
              icon="briefcase-outline"
              selected={selectedTab === "purchases"}
              onPress={() => setSelectedTab("purchases")}
            />
            <Tab
              label="New enrollments"
              count={activity?.enrollments.length ?? 0}
              icon="account-plus-outline"
              selected={selectedTab === "enrollments"}
              onPress={() => setSelectedTab("enrollments")}
            />
            <Tab
              label="Customers"
              count={activity?.customers.length ?? 0}
              icon="account-check-outline"
              selected={selectedTab === "customers"}
              onPress={() => setSelectedTab("customers")}
            />
          </View>

          {selectedTab === "purchases" ? (
            <Section
              icon="briefcase-outline"
              title={`Purchases (${activity?.purchases.length ?? 0})`}
            >
              {activity?.purchases.length ? (
                activity.purchases.map((purchase) => (
                  <Row
                    key={purchase._id}
                    title={memberName(purchase.memberId)}
                    detail={`${purchase.items.length} medication${purchase.items.length === 1 ? "" : "s"} · Rs. ${purchase.customerPaidAmount}`}
                    time={formatTime(purchase.purchasedAt)}
                  />
                ))
              ) : (
                <Empty label="No purchases recorded today." />
              )}
            </Section>
          ) : selectedTab === "enrollments" ? (
            <Section
              icon="account-plus-outline"
              title={`New enrollments (${activity?.enrollments.length ?? 0})`}
            >
              {activity?.enrollments.length ? (
                activity.enrollments.map((member) => (
                  <Row
                    key={member._id}
                    title={member.fullName}
                    detail={`${member.mayaId} · ${member.phone ?? member.phone_number ?? "No phone"}`}
                    time={member.createdAt ? formatTime(member.createdAt) : ""}
                  />
                ))
              ) : (
                <Empty label="No new enrollments today." />
              )}
            </Section>
          ) : (
            <Section
              icon="account-check-outline"
              title={`Customers today (${activity?.customers.length ?? 0})`}
            >
              {activity?.customers.length ? (
                activity.customers.map((member) => (
                  <Row
                    key={member._id}
                    title={member.fullName}
                    detail={`${member.mayaId} · ${member.phone ?? member.phone_number ?? "No phone"}`}
                  />
                ))
              ) : (
                <Empty label="No customers recorded today." />
              )}
            </Section>
          )}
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
        <MaterialCommunityIcons name={icon} size={24} color={palette.primary} />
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
    fontSize: 13,
    fontWeight: "800",
    marginTop: 28,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    fontWeight: "800",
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
  error: { color: palette.error, marginTop: 22 },
  loading: { color: palette.textOnNavy, marginTop: 22 },
  tabs: { marginTop: 26, gap: 9 },
  tab: {
    minHeight: 48,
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
    fontWeight: "800",
    flex: 1,
    fontFamily: fontFamilies.latin.bold,
  },
  tabCount: {
    color: palette.primary,
    fontSize: 15,
    fontWeight: "800",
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
    color: palette.textOnNavy,
    fontSize: 20,
    fontWeight: "800",
    fontFamily: fontFamilies.latin.bold,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 18,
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
    color: palette.textOnNavy,
    fontSize: 16,
    fontWeight: "800",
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
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 8,
    fontFamily: fontFamilies.latin.bold,
  },
  empty: { color: palette.textSecondary, paddingVertical: 18 },
});
