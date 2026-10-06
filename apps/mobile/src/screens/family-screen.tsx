import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Action } from "@/components/portal";
import { refreshCustomerData } from "@/lib/customer-query";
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
} from "@/components/localized-text";
import { Detail, textStyles, uiStyles } from "@/components/ui";
import { StatusBar } from "expo-status-bar";
import { colors, radius, MaxMobileContentWidth } from "@/constants/theme";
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
  const tabBarHeight = useTabBarHeight();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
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
    <Screen fullBleed tone="light">
      {focused && <StatusBar style="dark" />}
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: tabBarHeight + 24 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <Action
              compact
              variant="secondary"
              label="web-family:back"
              onPress={() => router.back()}
            />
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
                <Action
                  variant="secondary"
                  label="web-family:retry"
                  onPress={() => void load()}
                />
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
                  <Detail
                    label="common:relationship"
                    value={member.relationship}
                  />
                  <Detail label="common:maya_card" value={member.mayaId} />
                  <Detail
                    label="web-family:email_address_c94d31"
                    value={member.email}
                  />
                  <Detail label="common:phone" value={member.phone} />
                  <Detail
                    label="common:date_of_birth"
                    value={member.dateOfBirth?.slice(0, 10)}
                  />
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
              <Action
                loading={saving}
                label={
                  saving
                    ? "web-family:saving_profile"
                    : "web-family:create_family_maya_id_9dad54"
                }
                onPress={() => void save()}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: 20,
    gap: 20,
    width: "100%",
    maxWidth: MaxMobileContentWidth,
    alignSelf: "center",
  },
  title: textStyles.title,
  subtitle: textStyles.supporting,
  message: { ...textStyles.body, ...uiStyles.notice },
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
  input: uiStyles.input,
});
