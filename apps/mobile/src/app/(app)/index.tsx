import { colors, radius, spacing } from "@/constants/theme";
import { getSession } from "@/lib/auth-storage";
import { getHealthOverview } from "@/services/health.service";
import type { HealthOverview, Member } from "@/types/auth";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const [member, setMember] = useState<Member | null>(null);
  const [overview, setOverview] = useState<HealthOverview | null>(null);
  const [error, setError] = useState("");
  const [qrVisible, setQrVisible] = useState(false);
  const [idRevealed, setIdRevealed] = useState(false);

  useEffect(() => {
    Promise.all([getSession(), getHealthOverview()])
      .then(([session, health]) => {
        setMember(session?.member ?? null);
        setOverview(health);
      })
      .catch(() => setError("We couldn't load your health overview."));
  }, []);

  const firstName = member?.fullName?.split(" ")[0] ?? "there";
  const initial = member?.fullName?.charAt(0).toUpperCase() ?? "M";
  const memberQrValue = JSON.stringify({
    type: "mayahealth-member",
    id: member?.email ?? member?.fullName ?? "guest",
    name: member?.fullName ?? "MayaHealth member",
  });
  const maskedId = "•••• •••• ••••";
  const memberId = member?.mayaId ?? "—";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR CARE SPACE</Text>
            <Text style={styles.greeting}>Good morning, {firstName}</Text>
            <Text style={styles.subtitle}>
              Your health information, thoughtfully together.
            </Text>
          </View>
          <Pressable
            style={styles.avatar}
            onPress={() => router.push("/(app)/profile")}
          >
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroHeader}>
            <Text style={styles.heroEyebrow}>MAYAID</Text>
            <Pressable
              style={styles.revealButton}
              onPress={() => setIdRevealed((value) => !value)}
              accessibilityLabel={idRevealed ? "Hide my ID" : "Show my ID"}
            >
              <Text style={styles.revealButtonText}>
                {idRevealed ? "Hide ID" : "Show ID"}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.heroTitle}>
            {member?.fullName ?? "MayaHealth member"}
          </Text>
          <Text style={styles.heroDescription}>
            {idRevealed ? memberId : maskedId}
          </Text>
          <View style={styles.heroActions}>
            <Pressable
              style={styles.qrButton}
              onPress={() => setQrVisible(true)}
              accessibilityLabel="Show my QR code"
            >
              <Text style={styles.qrButtonText}>Show QR</Text>
            </Pressable>
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your health overview</Text>
          <View style={styles.metrics}>
            <Metric label="Records" value={overview?.records ?? "—"} />
            <Metric label="Medicines" value={overview?.medicines ?? "—"} />
            <Metric label="Allergies" value={overview?.allergies ?? "—"} />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Text style={styles.sectionHint}>
              {overview?.recentActivity.length ?? 0} records
            </Text>
          </View>
          <View style={styles.card}>
            {overview?.recentActivity.length ? (
              overview.recentActivity.map((record, index) => (
                <View
                  key={record._id ?? `${record.title}-${index}`}
                  style={[
                    styles.activity,
                    index === overview.recentActivity.length - 1 && styles.last,
                  ]}
                >
                  <View style={styles.activityIcon}>
                    <Text style={styles.iconText}>+</Text>
                  </View>
                  <View style={styles.activityText}>
                    <Text style={styles.activityTitle}>{record.title}</Text>
                    <Text style={styles.activityMeta}>
                      {record.type ?? "Health record"}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.empty}>
                Your recent health activity will appear here.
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
        <View style={styles.modalBackdrop}>
          <View style={styles.qrCard}>
            <View style={styles.qrHeader}>
              <View>
                <Text style={styles.qrEyebrow}>MAYAHEALTH</Text>
                <Text style={styles.qrTitle}>Your care QR</Text>
              </View>
              <Pressable
                onPress={() => setQrVisible(false)}
                accessibilityLabel="Close QR code"
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <View style={styles.qrImage}>
              <QRCode
                value={memberQrValue}
                size={240}
                color="#123d34"
                backgroundColor="#ffffff"
              />
            </View>
            <Text style={styles.qrName}>
              {member?.fullName ?? "MayaHealth member"}
            </Text>
            <Text style={styles.qrDescription}>
              Show this code to securely identify your MayaHealth profile.
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.xxl,
    paddingTop: 12,
    paddingBottom: 128,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.mutedForeground,
    marginBottom: 7,
  },
  greeting: { fontFamily: "Georgia", fontSize: 27, color: colors.foreground },
  subtitle: { marginTop: 6, fontSize: 13, color: colors.mutedForeground },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarText: { fontWeight: "700", color: colors.primary },
  hero: {
    minHeight: 245,
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    padding: 24,
    marginBottom: 28,
    overflow: "hidden",
  },
  heroHeader: {
    flexDirection: "row",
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
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.primary,
  },
  revealButton: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
  },
  revealButtonText: { color: colors.primary, fontWeight: "700", fontSize: 11 },
  heroTitle: {
    marginTop: 35,
    maxWidth: 270,
    fontFamily: "Georgia",
    fontSize: 29,
    lineHeight: 35,
    color: colors.foreground,
  },
  heroDescription: {
    marginTop: 12,
    maxWidth: 300,
    fontSize: 13,
    lineHeight: 20,
    color: colors.foreground,
    opacity: 0.72,
  },
  heroButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    justifyContent: "center",
  },
  heroButtonText: { color: colors.primaryForeground, fontWeight: "700" },
  qrButton: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
  },
  qrButtonText: { color: colors.primary, fontWeight: "700", fontSize: 12 },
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
    color: colors.foreground,
    marginBottom: 12,
  },
  sectionHint: { fontSize: 11, color: colors.mutedForeground },
  metrics: { flexDirection: "row", gap: 10 },
  metric: {
    flex: 1,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricValue: { fontFamily: "Georgia", fontSize: 26, color: colors.primary },
  metricLabel: { marginTop: 6, fontSize: 11, color: colors.mutedForeground },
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
  iconText: { fontSize: 20, color: colors.primary },
  activityText: { flex: 1 },
  activityTitle: { fontWeight: "700", color: colors.foreground },
  activityMeta: { marginTop: 4, fontSize: 11, color: colors.mutedForeground },
  empty: { paddingVertical: 20, fontSize: 12, color: colors.mutedForeground },
  error: { marginBottom: 18, color: colors.destructive },
  privacy: {
    flexDirection: "row",
    gap: 12,
    padding: 17,
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
  },
  privacyMark: { color: colors.primary, fontSize: 20 },
  privacyTitle: { fontWeight: "700", color: colors.foreground },
  privacyText: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 17,
    color: colors.mutedForeground,
  },
  footer: {
    marginTop: 30,
    textAlign: "center",
    fontSize: 11,
    color: colors.mutedForeground,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
    backgroundColor: "rgba(10, 35, 29, 0.5)",
  },
  qrCard: {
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
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.primary,
  },
  qrTitle: {
    marginTop: 6,
    fontFamily: "Georgia",
    fontSize: 26,
    color: colors.foreground,
  },
  closeText: { fontSize: 30, lineHeight: 30, color: colors.mutedForeground },
  qrImage: {
    alignSelf: "center",
    marginTop: 18,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: "#ffffff",
  },
  qrName: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: colors.foreground,
  },
  qrDescription: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
});
