import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors, radius, spacing } from "@/constants/theme";

export default function HomeScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR CARE SPACE</Text>
          <Text style={styles.greeting}>Good morning</Text>
          <Text style={styles.subtitle}>
            Take a moment for your health today.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
          onPress={() => router.push("/(app)/profile")}
        >
          <Text style={styles.avatarText}>A</Text>
        </Pressable>
      </View>

      {/* Maya Hero */}
      <Pressable
        style={({ pressed }) => [styles.hero, pressed && styles.heroPressed]}
        onPress={() => router.push("/(app)/maya")}
      >
        <View style={styles.heroContent}>
          <Text style={styles.heroEyebrow}>MAYA</Text>

          <Text style={styles.heroTitle}>How are you feeling today?</Text>

          <Text style={styles.heroDescription}>
            Ask Maya about your health, symptoms, medicines, or anything you're
            wondering about.
          </Text>

          <View style={styles.heroButton}>
            <Text style={styles.heroButtonText}>Ask Maya</Text>
            <Text style={styles.heroArrow}>→</Text>
          </View>
        </View>

        <View style={styles.heroOrbitLarge} />
        <View style={styles.heroOrbitSmall}>
          <View style={styles.heroDot} />
        </View>
      </Pressable>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick access</Text>

        <View style={styles.actionGrid}>
          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push("/(app)/activities")}
          >
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>✓</Text>
            </View>

            <Text style={styles.actionTitle}>Activities</Text>
            <Text style={styles.actionSubtitle}>Your health journey</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push("/(app)/profile")}
          >
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>●</Text>
            </View>

            <Text style={styles.actionTitle}>My profile</Text>
            <Text style={styles.actionSubtitle}>Personal information</Text>
          </Pressable>
        </View>
      </View>

      {/* Today's Snapshot */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's snapshot</Text>
          <Text style={styles.sectionHint}>Your health space</Text>
        </View>

        <View style={styles.snapshotCard}>
          <View style={styles.snapshotItem}>
            <View style={styles.snapshotIcon}>
              <Text style={styles.snapshotIconText}>♥</Text>
            </View>

            <View style={styles.snapshotText}>
              <Text style={styles.snapshotLabel}>Health activity</Text>
              <Text style={styles.snapshotValue}>Keep your journey going</Text>
            </View>

            <Text style={styles.chevron}>›</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.snapshotItem}>
            <View style={styles.snapshotIcon}>
              <Text style={styles.snapshotIconText}>✦</Text>
            </View>

            <View style={styles.snapshotText}>
              <Text style={styles.snapshotLabel}>Maya is here</Text>
              <Text style={styles.snapshotValue}>
                Get thoughtful health guidance
              </Text>
            </View>

            <Text style={styles.chevron}>›</Text>
          </View>
        </View>
      </View>

      {/* Privacy */}
      <View style={styles.privacyCard}>
        <View style={styles.privacyIcon}>
          <Text style={styles.privacyCheck}>✓</Text>
        </View>

        <View style={styles.privacyContent}>
          <Text style={styles.privacyTitle}>Your health, your space.</Text>
          <Text style={styles.privacyText}>
            Your personal health information is kept private and secure.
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

  greeting: {
    fontFamily: "Georgia",
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: colors.foreground,
  },

  subtitle: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 20,
    color: colors.mutedForeground,
  },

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

  avatarText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },

  /* Hero */

  hero: {
    minHeight: 280,
    overflow: "hidden",
    position: "relative",
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    padding: 24,
    marginBottom: 30,
  },

  heroPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },

  heroContent: {
    position: "relative",
    zIndex: 2,
    maxWidth: "82%",
  },

  heroEyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.primary,
    marginBottom: 12,
  },

  heroTitle: {
    fontFamily: "Georgia",
    fontSize: 29,
    lineHeight: 35,
    letterSpacing: -0.6,
    color: colors.foreground,
  },

  heroDescription: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 20,
    color: colors.foreground,
    opacity: 0.72,
  },

  heroButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 24,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },

  heroButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryForeground,
  },

  heroArrow: {
    fontSize: 18,
    color: colors.primaryForeground,
    marginTop: -2,
  },

  heroOrbitLarge: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: radius.pill,
    right: -72,
    bottom: -78,
    borderWidth: 1,
    borderColor: "rgba(17,123,104,0.16)",
  },

  heroOrbitSmall: {
    position: "absolute",
    width: 116,
    height: 116,
    borderRadius: radius.pill,
    right: -34,
    bottom: -38,
    borderWidth: 1,
    borderColor: "rgba(17,123,104,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },

  heroDot: {
    width: 13,
    height: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    opacity: 0.8,
  },

  /* Sections */

  section: {
    marginBottom: 28,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: 12,
  },

  sectionHint: {
    fontSize: 11,
    color: colors.mutedForeground,
  },

  /* Quick Actions */

  actionGrid: {
    flexDirection: "row",
    gap: 12,
  },

  actionCard: {
    flex: 1,
    minHeight: 145,
    padding: 17,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },

  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
    marginBottom: 16,
  },

  actionIconText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primary,
  },

  actionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.foreground,
  },

  actionSubtitle: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedForeground,
  },

  pressed: {
    opacity: 0.75,
  },

  /* Snapshot */

  snapshotCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
  },

  snapshotItem: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
  },

  snapshotIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
    marginRight: 13,
  },

  snapshotIconText: {
    fontSize: 14,
    color: colors.primary,
  },

  snapshotText: {
    flex: 1,
  },

  snapshotLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.foreground,
  },

  snapshotValue: {
    marginTop: 3,
    fontSize: 11,
    color: colors.mutedForeground,
  },

  chevron: {
    fontSize: 25,
    fontWeight: "300",
    color: colors.mutedForeground,
    marginLeft: 10,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
  },

  /* Privacy */

  privacyCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
  },

  privacyIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    marginRight: 12,
  },

  privacyCheck: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.primary,
  },

  privacyContent: {
    flex: 1,
  },

  privacyTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.foreground,
  },

  privacyText: {
    marginTop: 3,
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
