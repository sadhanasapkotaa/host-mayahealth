import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "@/constants/theme";

const activities = [
  {
    icon: "♥",
    title: "Daily check-in",
    description: "Take a moment to reflect on how you're feeling.",
    status: "Not completed",
  },
  {
    icon: "◷",
    title: "Health journal",
    description: "Keep notes about your health and wellbeing.",
    status: "Not started",
  },
  {
    icon: "✦",
    title: "Ask Maya",
    description: "Talk with Maya about a health question.",
    status: "Available",
  },
];

export default function ActivitiesScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.eyebrow}>YOUR JOURNEY</Text>

        <Text style={styles.title}>Activities</Text>

        <Text style={styles.subtitle}>
          Small steps can make a meaningful difference to your health.
        </Text>
      </View>

      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <View>
            <Text style={styles.progressEyebrow}>THIS WEEK</Text>
            <Text style={styles.progressTitle}>Keep going</Text>
          </View>

          <View style={styles.progressCircle}>
            <Text style={styles.progressNumber}>0</Text>
            <Text style={styles.progressOf}>/ 7</Text>
          </View>
        </View>

        <Text style={styles.progressDescription}>
          Complete a few simple activities to build your health journey.
        </Text>

        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>

        <Text style={styles.progressHint}>0% completed this week</Text>
      </View>

      {/* Today's Activities */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today</Text>
          <Text style={styles.sectionCount}>3 activities</Text>
        </View>

        <View style={styles.activityList}>
          {activities.map((activity, index) => (
            <Pressable
              key={activity.title}
              style={({ pressed }) => [
                styles.activityCard,
                index === activities.length - 1 && styles.lastCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.activityIcon}>
                <Text style={styles.activityIconText}>{activity.icon}</Text>
              </View>

              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>{activity.title}</Text>

                <Text style={styles.activityDescription}>
                  {activity.description}
                </Text>

                <View style={styles.activityStatus}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>{activity.status}</Text>
                </View>
              </View>

              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Encouragement */}
      <View style={styles.encouragement}>
        <View style={styles.encouragementMark}>
          <Text style={styles.encouragementIcon}>✦</Text>
        </View>

        <View style={styles.encouragementContent}>
          <Text style={styles.encouragementTitle}>
            Your health journey is personal.
          </Text>

          <Text style={styles.encouragementText}>
            There is no perfect pace. Maya is here to help you take the next
            small step.
          </Text>
        </View>
      </View>

      <Text style={styles.footer}>MayaHealth</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    paddingHorizontal: spacing.xxl,
    paddingTop: 24,
    paddingBottom: 40,
  },

  /* Header */

  header: {
    marginBottom: 28,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.mutedForeground,
    marginBottom: 10,
  },

  title: {
    fontFamily: "Georgia",
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.7,
    color: colors.foreground,
  },

  subtitle: {
    marginTop: 9,
    maxWidth: 340,
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedForeground,
  },

  /* Progress */

  progressCard: {
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    padding: 22,
    marginBottom: 30,
  },

  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  progressEyebrow: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.7,
    color: colors.primary,
    marginBottom: 6,
  },

  progressTitle: {
    fontFamily: "Georgia",
    fontSize: 25,
    color: colors.foreground,
  },

  progressCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },

  progressNumber: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.primary,
  },

  progressOf: {
    marginTop: 5,
    fontSize: 11,
    color: colors.mutedForeground,
  },

  progressDescription: {
    marginTop: 18,
    fontSize: 12,
    lineHeight: 19,
    color: colors.foreground,
    opacity: 0.72,
  },

  progressTrack: {
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.65)",
    overflow: "hidden",
    marginTop: 18,
  },

  progressFill: {
    width: "0%",
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },

  progressHint: {
    marginTop: 8,
    fontSize: 10,
    color: colors.mutedForeground,
  },

  /* Section */

  section: {
    marginBottom: 28,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.foreground,
  },

  sectionCount: {
    fontSize: 11,
    color: colors.mutedForeground,
  },

  /* Activities */

  activityList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
  },

  activityCard: {
    minHeight: 108,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 15,
  },

  lastCard: {
    borderBottomWidth: 0,
  },

  activityIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  activityIconText: {
    fontSize: 15,
    color: colors.primary,
  },

  activityContent: {
    flex: 1,
    paddingRight: 8,
  },

  activityTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.foreground,
  },

  activityDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedForeground,
  },

  activityStatus: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginRight: 6,
  },

  statusText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.mutedForeground,
  },

  chevron: {
    fontSize: 25,
    fontWeight: "300",
    color: colors.mutedForeground,
  },

  pressed: {
    opacity: 0.7,
  },

  /* Encouragement */

  encouragement: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
  },

  encouragementMark: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  encouragementIcon: {
    fontSize: 15,
    color: colors.primary,
  },

  encouragementContent: {
    flex: 1,
  },

  encouragementTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.foreground,
  },

  encouragementText: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 15,
    color: colors.mutedForeground,
  },

  footer: {
    textAlign: "center",
    marginTop: 30,
    fontFamily: "Georgia",
    fontSize: 12,
    color: colors.mutedForeground,
  },
});
