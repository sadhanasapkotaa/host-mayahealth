import { message as uiMessage } from "@mayahealth/i18n/core";
import { fontFamilies } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import { colors, radius, spacing } from "@/constants/theme";
import {
  createHealthRecord,
  getHealthRecords,
  getRewards,
} from "@/services/health.service";
import type { HealthRecord, Rewards } from "@/types/auth";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LocalizedText as Text } from "@/components/localized-text";

export default function ActivitiesScreen() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const [nextRecords, nextRewards] = await Promise.all([
        getHealthRecords(),
        getRewards(),
      ]);
      setRecords(nextRecords);
      setRewards(nextRewards);
    } catch {
      setMessage("mobile-activities:unable_to_load_your_activity_right_now_e5e156");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function logCheckIn() {
    try {
      await createHealthRecord({
        title: "Daily check-in",
        type: "check-in",
        recordDate: new Date().toISOString(),
      });
      setMessage("mobile-activities:your_check_in_was_saved_1b9aca");
      await load();
    } catch {
      setMessage("mobile-activities:we_couldn_t_save_your_check_in_827535");
    }
  }

  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>{"mobile-activities:your_journey_1875e5"}</Text>
          <Text style={styles.title}>{"mobile-activities:activities_e58f7f"}</Text>
          <Text style={styles.subtitle}>
            {"mobile-activities:small_steps_can_make_a_meaningful_difference_to_your_health_eb4560"}</Text>
          <View style={styles.progress}>
            <View>
              <Text style={styles.progressEyebrow}>{"mobile-activities:your_rewards_f1357f"}</Text>
              <Text style={styles.progressTitle}>
                {rewards?.tier ?? "mobile-activities:your_journey_8379d0"}
              </Text>
              <Text style={styles.progressText}>{uiMessage("mobile-activities:value_points_earned_5197c0", { v0: rewards?.points ?? 0 })}</Text>
            </View>
            <Text style={styles.points}>{rewards?.points ?? "—"}</Text>
          </View>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{"mobile-activities:health_records_8061bb"}</Text>
            <Text style={styles.count}>
              {loading ? "mobile-activities:loading_8f26c6" : uiMessage("mobile-activities:value_records_26f499", { v0: records.length })}
            </Text>
          </View>
          <View style={styles.card}>
            {records.length ? (
              records.map((record, index) => (
                <View
                  key={record._id ?? `${record.title}-${index}`}
                  style={[styles.row, index === records.length - 1 && styles.last]}
                >
                  <View style={styles.icon}>
                    <Text style={styles.iconText}>+</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{record.title}</Text>
                    <Text style={styles.rowMeta}>
                      {record.type ?? "mobile-activities:health_record_a9637a"}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.empty}>
                {"mobile-activities:no_records_yet_start_with_a_daily_check_in_e76cd1"}</Text>
            )}
          </View>
          <Pressable style={styles.button} onPress={logCheckIn}>
            <Text style={styles.buttonText}>{"mobile-activities:log_today_s_check_in_735f81"}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1 },
  content: { padding: spacing.xxl, paddingTop: 24, paddingBottom: 128 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    marginTop: 9,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 36,
    color: colors.textOnNavy,
  },
  subtitle: {
    marginTop: 9,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.bold,
  },
  progress: {
    marginTop: 28,
    marginBottom: 28,
    padding: 22,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressEyebrow: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.6,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  progressTitle: {
    marginTop: 7,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 25,
    color: colors.text,
  },
  progressText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  points: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 30,
    color: colors.primary,
  },
  message: {
    marginBottom: 16,
    color: colors.textOnNavy,
    opacity: 0.78,
    fontSize: 12,
    fontFamily: fontFamilies.latin.regular,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textOnNavy,
    fontFamily: fontFamilies.latin.bold,
  },
  count: {
    fontSize: 11,
    color: colors.textOnNavy,
    opacity: 0.78,
    fontFamily: fontFamilies.latin.regular,
  },
  card: {
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  row: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  last: { borderBottomWidth: 0 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  iconText: {
    color: colors.primary,
    fontSize: 20,
    fontFamily: fontFamilies.latin.regular,
  },
  rowTitle: {
    fontWeight: "700",
    color: colors.text,
    fontFamily: fontFamilies.latin.bold,
  },
  rowMeta: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: fontFamilies.latin.regular,
  },
  empty: {
    paddingVertical: 24,
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: fontFamilies.latin.regular,
  },
  button: {
    marginTop: 22,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  buttonText: {
    color: colors.primary,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
});
