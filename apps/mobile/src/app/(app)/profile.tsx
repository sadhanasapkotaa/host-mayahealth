import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "@/constants/theme";

export default function ProfileScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.title}>Profile</Text>
        </View>

        <Pressable style={styles.editButton}>
          <Text style={styles.editButtonText}>Edit</Text>
        </Pressable>
      </View>

      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>A</Text>
          </View>

          <View style={styles.profileIdentity}>
            <Text style={styles.name}>Alex Morgan</Text>
            <Text style={styles.email}>alex@example.com</Text>

            <View style={styles.activeBadge}>
              <View style={styles.activeDot} />
              <Text style={styles.activeText}>Active member</Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.mayaIdRow}>
          <View>
            <Text style={styles.mayaIdLabel}>MAYA ID</Text>
            <Text style={styles.mayaId}>MYA-••••••</Text>
          </View>

          <Pressable style={styles.copyButton}>
            <Text style={styles.copyText}>Copy</Text>
          </Pressable>
        </View>
      </View>

      {/* Personal Information */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Personal information</Text>

        <View style={styles.settingsCard}>
          <ProfileRow label="Full name" value="Alex Morgan" icon="A" />

          <View style={styles.rowDivider} />

          <ProfileRow label="Email address" value="alex@example.com" icon="@" />

          <View style={styles.rowDivider} />

          <ProfileRow label="Preferred language" value="English" icon="文" />
        </View>
      </View>

      {/* Account & Security */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account & security</Text>

        <View style={styles.settingsCard}>
          <SettingRow
            icon="⌁"
            title="Change password"
            subtitle="Keep your account secure"
          />

          <View style={styles.rowDivider} />

          <SettingRow
            icon="◉"
            title="Privacy & security"
            subtitle="Manage your personal information"
          />

          <View style={styles.rowDivider} />

          <SettingRow
            icon="?"
            title="Help & support"
            subtitle="Get help with MayaHealth"
          />
        </View>
      </View>

      {/* Privacy Card */}
      <View style={styles.privacyCard}>
        <View style={styles.privacyIcon}>
          <Text style={styles.privacyIconText}>✓</Text>
        </View>

        <View style={styles.privacyContent}>
          <Text style={styles.privacyTitle}>Your information is private.</Text>

          <Text style={styles.privacyText}>
            MayaHealth is designed to give you a secure and thoughtful space for
            your health information.
          </Text>
        </View>
      </View>

      {/* Sign Out */}
      <Pressable
        style={({ pressed }) => [
          styles.signOutButton,
          pressed && styles.signOutPressed,
        ]}
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      <Text style={styles.version}>MayaHealth · Version 1.0.0</Text>
    </ScrollView>
  );
}

function ProfileRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: string;
}) {
  return (
    <View style={styles.profileRow}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>

      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>

      <Text style={styles.chevron}>›</Text>
    </View>
  );
}

function SettingRow({
  icon,
  title,
  subtitle,
}: {
  icon: string;
  title: string;
  subtitle: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
    >
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>

      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{title}</Text>
        <Text style={styles.rowValue}>{subtitle}</Text>
      </View>

      <Text style={styles.chevron}>›</Text>
    </Pressable>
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
    paddingBottom: 44,
  },

  /* Header */

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.mutedForeground,
    marginBottom: 8,
  },

  title: {
    fontFamily: "Georgia",
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.7,
    color: colors.foreground,
  },

  editButton: {
    height: 38,
    paddingHorizontal: 17,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  editButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },

  /* Profile Card */

  profileCard: {
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    padding: 20,
    marginBottom: 30,
  },

  profileTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 16,
  },

  avatarText: {
    fontFamily: "Georgia",
    fontSize: 27,
    color: colors.primary,
  },

  profileIdentity: {
    flex: 1,
  },

  name: {
    fontFamily: "Georgia",
    fontSize: 23,
    color: colors.foreground,
  },

  email: {
    marginTop: 4,
    fontSize: 12,
    color: colors.mutedForeground,
  },

  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 9,
    paddingHorizontal: 9,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.65)",
  },

  activeDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginRight: 6,
  },

  activeText: {
    fontSize: 9,
    fontWeight: "700",
    color: colors.primary,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(17,123,104,0.15)",
    marginVertical: 18,
  },

  mayaIdRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  mayaIdLabel: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.mutedForeground,
    marginBottom: 4,
  },

  mayaId: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.foreground,
  },

  copyButton: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },

  copyText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
  },

  /* Sections */

  section: {
    marginBottom: 28,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: 12,
  },

  settingsCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingHorizontal: 15,
  },

  /* Rows */

  profileRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
  },

  settingRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
  },

  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  rowIconText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },

  rowContent: {
    flex: 1,
  },

  rowLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.foreground,
  },

  rowValue: {
    marginTop: 3,
    fontSize: 11,
    color: colors.mutedForeground,
  },

  rowDivider: {
    height: 1,
    backgroundColor: colors.border,
  },

  chevron: {
    fontSize: 25,
    fontWeight: "300",
    color: colors.mutedForeground,
    marginLeft: 8,
  },

  rowPressed: {
    opacity: 0.65,
  },

  /* Privacy */

  privacyCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.secondary,
    marginBottom: 18,
  },

  privacyIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  privacyIconText: {
    fontSize: 14,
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
    marginTop: 4,
    fontSize: 10,
    lineHeight: 15,
    color: colors.mutedForeground,
  },

  /* Sign Out */

  signOutButton: {
    height: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
  },

  signOutPressed: {
    opacity: 0.7,
  },

  signOutText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.destructive,
  },

  version: {
    textAlign: "center",
    marginTop: 18,
    fontSize: 10,
    color: colors.mutedForeground,
  },
});
