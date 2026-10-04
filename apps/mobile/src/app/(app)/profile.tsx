import { LocalizedPressable as Pressable } from "@/components/localized-text";
import { translateText } from "@/lib/language-context";
import { fontFamilies } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import { colors, radius, spacing } from "@/constants/theme";
import { clearSession, getSession, saveSession } from "@/lib/auth-storage";
import { logout, updateProfile } from "@/services/auth.service";
import type { Member, Session } from "@/types/auth";
import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { LanguageToggle } from "@/components/language-toggle";

export default function ProfileScreen() {
  const [member, setMember] = useState<Member | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    getSession().then((current) => {
      setSession(current);
      setMember(current?.member ?? null);
      setName(current?.member.fullName ?? "");
    });
  }, []);
  async function save() {
    if (!name.trim() || !session) return;
    setSaving(true);
    try {
      const next = await updateProfile({ fullName: name.trim() });
      const nextSession = { ...session, member: next };
      await saveSession(nextSession);
      setSession(nextSession);
      setMember(next);
      customerSessionStore.getState().setUser(next);
      setEditing(false);
    } catch {
      Alert.alert(translateText("mobile-profile:unable_to_save_4d72ee"), translateText("mobile-profile:please_try_again_83a6fd"));
    } finally {
      setSaving(false);
    }
  }
  async function signOut() {
    try {
      if (session?.refreshToken) await logout(session.refreshToken);
      else await clearSession();
    } finally {
      customerSessionStore.getState().clear();
      queryClient.clear();
      router.replace("/(auth)/login");
    }
  }
  const initial = member?.fullName?.charAt(0).toUpperCase() ?? "M";
  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>{"mobile-profile:your_account_299804"}</Text>
              <Text style={styles.title}>{"mobile-profile:profile_ff4fc0"}</Text>
            </View>
            <Pressable
              style={styles.edit}
              onPress={() => (editing ? save() : setEditing(true))}
            >
              <Text style={styles.editText}>
                {saving ? "mobile-profile:saving_369c53" : editing ? "mobile-profile:save_efc007" : "mobile-profile:edit_530164"}
              </Text>
            </Pressable>
          </View>
          <LanguageToggle tone="default" />
          <View style={styles.profileCard}>
            <View style={styles.profileTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initial}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{member?.fullName ?? "mobile-profile:loading_33ce41"}</Text>
                <Text style={styles.email}>{member?.email ?? ""}</Text>
                <Text style={styles.active}>{"mobile-profile:active_member_f61211"}</Text>
              </View>
            </View>
            <View style={styles.divider} />
            <Text style={styles.label}>{"mobile-profile:maya_id_6f7425"}</Text>
            <Text style={styles.mayaId}>{member?.mayaId ?? "—"}</Text>
          </View>
          {editing ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{"mobile-profile:edit_profile_15141e"}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholder="mobile-profile:full_name_eeb692"
                placeholderTextColor={colors.textSecondary}
              />
            </View>
          ) : null}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{"mobile-profile:personal_information_b1b9e5"}</Text>
            <View style={styles.card}>
              <Row icon="A" label="mobile-profile:full_name_eeb692" value={member?.fullName ?? "—"} />
              <Row icon="@" label="mobile-profile:email_address_c94d31" value={member?.email ?? "—"} />
              <Row
                icon="文"
                label="mobile-profile:preferred_language_1c7b0d"
                value={
                  member?.preferredLanguage === "en"
                    ? "common:english"
                    : member?.preferredLanguage === "ne" ? "common:nepali" : "—"
                }
              />
            </View>
          </View>
          <View style={styles.privacy}>
            <Text style={styles.privacyMark}>✓</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyTitle}>{"mobile-profile:your_information_is_private_ff4a0e"}</Text>
              <Text style={styles.privacyText}>
                {"mobile-profile:mayahealth_keeps_your_health_information_secure_a290bb"}</Text>
            </View>
          </View>
          <Pressable style={styles.signOut} onPress={signOut}>
            <Text style={styles.signOutText}>{"mobile-profile:sign_out_dc1649"}</Text>
          </Pressable>
          <Text style={styles.version}>{"mobile-profile:mayahealth_version_1_0_0_f32547"}</Text>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
function Row({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1 },
  content: { padding: spacing.xxl, paddingTop: 24, paddingBottom: 128 },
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
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    marginTop: 8,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 36,
    color: colors.textOnNavy,
  },
  edit: {
    paddingHorizontal: 17,
    height: 38,
    borderRadius: radius.pill,
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },
  editText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: 12,
    fontFamily: fontFamilies.latin.bold,
  },
  profileCard: {
    padding: 20,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 28,
  },
  profileTop: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    marginRight: 16,
  },
  avatarText: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 28,
    color: colors.primary,
  },
  name: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 23,
    color: colors.text,
  },
  email: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  active: {
    marginTop: 10,
    fontSize: 10,
    color: colors.success,
    fontFamily: fontFamilies.latin.regular,
  },
  divider: {
    height: 1,
    marginVertical: 18,
    backgroundColor: colors.border,
  },
  label: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  mayaId: {
    marginTop: 5,
    fontWeight: "700",
    color: colors.text,
    fontFamily: fontFamilies.latin.bold,
  },
  section: { marginBottom: 26 },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.textOnNavy,

    fontFamily: fontFamilies.latin.bold,
  },
  card: {
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  row: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
    marginRight: 12,
  },
  rowIconText: {
    color: colors.primary,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  rowLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  rowValue: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,

    fontFamily: fontFamilies.latin.semiBold,
  },
  input: {
    height: 50,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    color: colors.text,
    backgroundColor: colors.card,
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
    fontSize: 11,
    color: colors.textSecondary,
    fontFamily: fontFamilies.latin.regular,
  },
  signOut: {
    height: 48,
    marginTop: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutText: {
    color: colors.primary,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  version: {
    marginTop: 18,
    textAlign: "center",
    color: colors.textOnNavy,
    opacity: 0.78,
    fontSize: 10,

    fontFamily: fontFamilies.latin.regular,
  },
});
