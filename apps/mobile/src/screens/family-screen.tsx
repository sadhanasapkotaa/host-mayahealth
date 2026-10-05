import { useFocusEffect, router } from "expo-router";
import { useCallback } from "react";
import { Action } from "@/components/portal";
import { refreshCustomerData } from "@/lib/customer-query";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "@mayahealth/theme/components";
import { fontFamilies } from "@mayahealth/theme";
import type {
  CreateFamilyMember,
  FamilyMember,
} from "@mayahealth/types/family";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { colors, radius } from "@/constants/theme";
import { api } from "@/lib/api/client";

const emptyForm = {
  fullName: "",
  relationship: "",
  email: "",
  phone: "",
  dateOfBirth: "",
};
const fields = [
  ["fullName", "web-family:full_name_eeb692"],
  ["relationship", "common:relationship"],
  ["email", "web-family:email_address_c94d31"],
  ["phone", "common:phone"],
  ["dateOfBirth", "web-family:date_of_birth_951842"],
] as const;

export default function FamilyScreen() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  async function load() {
    setLoading(true);
    setLoadError(false);
    try {
      setMembers((await api.get<FamilyMember[]>("/members/family")).data);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      void load();
    }, []),
  );

  async function save() {
    if (submitting.current) return;
    if (!form.fullName.trim() || !form.relationship.trim()) {
      setMessage("web-family:required_details");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setMessage("");
    try {
      const payload: CreateFamilyMember = { ...form };
      await api.post<FamilyMember>("/members/family", payload);
      setForm(emptyForm);
      setMessage("web-family:profile_saved");
      await load();
      await refreshCustomerData();
    } catch {
      setMessage("web-family:unable_to_create_family_member_ebad4e");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable onPress={() => router.back()} accessibilityRole="button">
              <Text style={styles.back}>{"web-family:back"}</Text>
            </Pressable>
            <Text style={styles.title}>{"web-family:your_family_928655"}</Text>
            <Text style={styles.subtitle}>
              {"web-family:no_login_description"}
            </Text>
            {message ? (
              <Text accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
            ) : null}
            {loading ? (
              <Text style={styles.subtitle}>
                {"web-family:loading_family_members_c4d0b1"}
              </Text>
            ) : loadError ? (
              <View style={styles.card}>
                <Text>{"web-family:unable_to_load_family_members_b98ca8"}</Text>
                <Pressable
                  onPress={() => void load()}
                  accessibilityRole="button"
                >
                  <Text>{"web-family:retry"}</Text>
                </Pressable>
              </View>
            ) : members.length === 0 ? (
              <Text style={styles.subtitle}>
                {
                  "web-family:no_family_members_yet_add_someone_to_create_their_maya_id_f2de7b"
                }
              </Text>
            ) : (
              members.map((member) => (
                <View key={member._id} style={styles.card}>
                  <Text style={styles.heading}>{member.fullName}</Text>
                  <Text>{member.relationship}</Text>
                  <Text>{member.mayaId}</Text>
                  {member.email ? <Text>{member.email}</Text> : null}
                  {member.phone ? <Text>{member.phone}</Text> : null}
                  {member.dateOfBirth ? (
                    <Text>{member.dateOfBirth.slice(0, 10)}</Text>
                  ) : null}
                </View>
              ))
            )}
            <View style={styles.card}>
              <Text style={styles.heading}>
                {"web-family:add_family_member_338662"}
              </Text>
              <Text>{"web-family:optional_details_description"}</Text>
              {fields.map(([key, label]) => (
                <View key={key} style={styles.field}>
                  <Text>{label}</Text>
                  <TextInput
                    accessibilityLabel={label}
                    value={form[key]}
                    editable={!saving}
                    maxLength={
                      key === "fullName"
                        ? 120
                        : key === "relationship"
                          ? 80
                          : key === "dateOfBirth"
                            ? 10
                            : undefined
                    }
                    keyboardType={
                      key === "phone"
                        ? "phone-pad"
                        : key === "email"
                          ? "email-address"
                          : "default"
                    }
                    autoCapitalize={key === "email" ? "none" : "sentences"}
                    placeholder={
                      key === "dateOfBirth"
                        ? "web-family:birth_date_hint"
                        : undefined
                    }
                    onChangeText={(value) =>
                      setForm((previous) => ({ ...previous, [key]: value }))
                    }
                    style={styles.input}
                  />
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void save()}
                style={[styles.button, saving && styles.disabled]}
              >
                <Text style={styles.buttonText}>
                  {saving
                    ? "web-family:saving_profile"
                    : "web-family:create_family_maya_id_9dad54"}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, paddingBottom: 128, gap: 16 },
  back: { color: colors.textOnNavy, fontFamily: fontFamilies.latin.semiBold },
  title: {
    fontSize: 28,
    color: colors.textOnNavy,
    fontFamily: fontFamilies.latin.bold,
  },
  subtitle: {
    color: colors.textOnNavy,
    fontFamily: fontFamilies.latin.regular,
  },
  message: { color: colors.textOnNavy },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
  },
  heading: {
    color: colors.primary,
    fontSize: 20,
    fontFamily: fontFamilies.latin.semiBold,
  },
  field: { gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    color: colors.text,
    fontFamily: fontFamilies.latin.regular,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    padding: 14,
    alignItems: "center",
  },
  buttonText: { color: colors.primary, fontFamily: fontFamilies.latin.bold },
  disabled: { opacity: 0.6 },
});
