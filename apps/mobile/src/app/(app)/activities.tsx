import { fontFamilies } from "@mayahealth/theme";
import { colors, radius, spacing } from "@/constants/theme";
import {
  createHealthRecord,
  getHealthRecords,
  getRewards,
} from "@/services/health.service";
import type { HealthRecord, Rewards } from "@/types/auth";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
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
      setMessage("Unable to load your activity right now.");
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
      setMessage("Your check-in was saved.");
      await load();
    } catch {
      setMessage("We couldn't save your check-in.");
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.eyebrow}>YOUR JOURNEY</Text>
      <Text style={styles.title}>Activities</Text>
      <Text style={styles.subtitle}>
        Small steps can make a meaningful difference to your health.
      </Text>
      <View style={styles.progress}>
        <View>
          <Text style={styles.progressEyebrow}>YOUR REWARDS</Text>
          <Text style={styles.progressTitle}>
            {rewards?.tier ?? "Your journey"}
          </Text>
          <Text style={styles.progressText}>
            {rewards?.points ?? 0} points earned
          </Text>
        </View>
        <Text style={styles.points}>{rewards?.points ?? "—"}</Text>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Health records</Text>
        <Text style={styles.count}>
          {loading ? "Loading" : `${records.length} records`}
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
                  {record.type ?? "Health record"}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>
            No records yet. Start with a daily check-in.
          </Text>
        )}
      </View>
      <Pressable style={styles.button} onPress={logCheckIn}>
        <Text style={styles.buttonText}>Log today&apos;s check-in</Text>
      </Pressable>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xxl, paddingTop: 24, paddingBottom: 44 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    marginTop: 9,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 36,
    color: colors.foreground,
  },
  subtitle: {
    marginTop: 9,
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedForeground,

    fontFamily: fontFamilies.latin.bold,
  },
  progress: {
    marginTop: 28,
    marginBottom: 28,
    padding: 22,
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressEyebrow: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.6,
    color: colors.primaryForeground,

    fontFamily: fontFamilies.latin.bold,
  },
  progressTitle: {
    marginTop: 7,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 25,
    color: colors.primaryForeground,
  },
  progressText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.primaryForeground,
    opacity: 0.78,
    fontFamily: fontFamilies.latin.regular,
  },
  points: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 30,
    color: colors.accent,
  },
  message: {
    marginBottom: 16,
    color: colors.primary,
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
    color: colors.foreground,
    fontFamily: fontFamilies.latin.bold,
  },
  count: {
    fontSize: 11,
    color: colors.mutedForeground,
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
    color: colors.foreground,
    fontFamily: fontFamilies.latin.bold,
  },
  rowMeta: {
    marginTop: 4,
    color: colors.mutedForeground,
    fontSize: 11,
    fontFamily: fontFamilies.latin.regular,
  },
  empty: {
    paddingVertical: 24,
    color: colors.mutedForeground,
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
