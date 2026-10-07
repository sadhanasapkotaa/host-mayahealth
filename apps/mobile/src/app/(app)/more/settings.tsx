import { validNewPassword } from "@mayahealth/types/password";
import { isAxiosError } from "axios";
import { errorKey } from "@mayahealth/i18n/core";
import { SectionHeading, Status } from "@/components/ui";
import { VitalsPanel } from "@/components/vitals-panel";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import {
  PortalPage,
  Action,
  Input,
  portalStyles as s,
} from "@/components/portal";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { api } from "@/lib/api/client";
import { getSession, saveSession, clearSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { useCustomerQuery, refreshCustomerData } from "@/lib/customer-query";
import { updateProfile, logout } from "@/services/auth.service";
import { useLanguage, translateText } from "@/lib/language-context";
import { colors } from "@/constants/theme";
import type { Member } from "@/types/auth";
const allergyLabels = {
  medication: "common:medication",
  food: "common:food",
  other: "common:other",
} as const;
const getProfile = () =>
  api.get<Member>("/members/me").then((response) => response.data);
export default function SettingsScreen() {
  const profile = useCustomerQuery("profile", getProfile);
  const { language, setLanguage } = useLanguage();
  const [name, setName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bloodGroup, setBloodGroup] = useState("Unknown");
  const [allergies, setAllergies] = useState<NonNullable<Member["allergies"]>>(
    [],
  );
  const [allergiesConfirmed, setAllergiesConfirmed] = useState(false);
  const [allergy, setAllergy] = useState("");
  const [type, setType] = useState<"medication" | "food" | "other">(
    "medication",
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  async function changePassword() {
    if (passwordBusy) return;
    if (!validNewPassword(newPassword) || newPassword !== confirmation) {
      setPasswordError(
        newPassword !== confirmation
          ? "common:password_mismatch"
          : "common:password_rule",
      );
      return;
    }
    setPasswordBusy(true);
    setPasswordError("");
    try {
      await api.post("/auth/password/change", { currentPassword, newPassword });
      await clearSession();
      customerSessionStore.getState().clear();
      queryClient.clear();
      router.replace("/(auth)/login");
    } catch (cause) {
      const detail = isAxiosError(cause)
        ? cause.response?.data?.message
        : undefined;
      setPasswordError(
        typeof detail === "string" ? errorKey(detail) : "common:retry_error",
      );
    } finally {
      setPasswordBusy(false);
    }
  }
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (profile.data && !dirty) {
      setName(profile.data.fullName);
      setDateOfBirth(profile.data.dateOfBirth ?? profile.data.dob ?? "");
      setPhone(profile.data.phone ?? "");
      setAddress(profile.data.address ?? "");
      setBloodGroup(profile.data.bloodGroup ?? "Unknown");
      setAllergies(profile.data.allergies ?? []);
      setAllergiesConfirmed(profile.data.allergiesConfirmed ?? false);
    }
  }, [profile.data, dirty]);
  async function persistMember(member: Member) {
    const session = await getSession();
    if (session) {
      await saveSession({ ...session, member });
      customerSessionStore.getState().setUser(member);
    }
  }
  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      const member = await updateProfile({
        fullName: name.trim(),
        dateOfBirth: dateOfBirth.trim() || null,
        phone,
        address,
        bloodGroup,
        allergies,
        allergiesConfirmed,
        preferredLanguage: language,
      });
      await persistMember(member);
      setDirty(false);
      await refreshCustomerData();
      setMessage("common:saved");
    } catch {
      setMessage("common:retry_error");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    try {
      const session = await getSession();
      if (session) await logout(session.refreshToken);
      else await clearSession();
    } finally {
      customerSessionStore.getState().clear();
      queryClient.clear();
      router.replace("/(auth)/login");
    }
  }
  function deactivate() {
    Alert.alert(
      translateText("common:deactivate"),
      translateText("common:confirm_deactivate"),
      [
        { text: translateText("common:cancel"), style: "cancel" },
        {
          text: translateText("common:deactivate"),
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void api
              .patch("/members/me/deactivate")
              .then(() => signOut())
              .catch(() => setMessage("common:retry_error"))
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  }
  return (
    <PortalPage title="common:settings" onBack={() => router.back()}>
      {message || profile.isError ? (
        <Status
          label={message || "common:retry_error"}
          error={message !== "common:saved"}
        />
      ) : null}
      <View style={s.card}>
        <SectionHeading>{"common:personal_details"}</SectionHeading>
        <Text style={s.muted}>
          {profile.data?.mayaId} · {profile.data?.email}
        </Text>
        <Input
          label="common:name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setDirty(true);
          }}
        />
        <Input
          label="common:dob_format"
          value={dateOfBirth}
          disabled={busy}
          onChangeText={(value) => {
            setDateOfBirth(value);
            setDirty(true);
          }}
        />
        <Text style={s.label}>
          {"common:age"}: {profile.data?.age ?? "—"}
        </Text>
        <Text style={s.muted}>{"common:age_from_dob"}</Text>
        <Input
          label="common:contact_phone"
          value={phone}
          disabled={busy}
          onChangeText={(value) => {
            setPhone(value);
            setDirty(true);
          }}
        />
        <Input
          label="common:address"
          value={address}
          disabled={busy}
          onChangeText={(value) => {
            setAddress(value);
            setDirty(true);
          }}
        />
      </View>
      <View style={s.card}>
        <SectionHeading>{"common:preferences"}</SectionHeading>
        <Text style={s.label}>{"common:language"}</Text>
        <View style={s.row}>
          <Action
            variant={language === "en" ? "primary" : "secondary"}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === "en" }}
            label="common:english"
            onPress={() => setLanguage("en")}
          />
          <Action
            variant={language === "ne" ? "primary" : "secondary"}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === "ne" }}
            label="common:nepali"
            onPress={() => setLanguage("ne")}
          />
        </View>
        <Text style={s.label}>{"common:blood_group"}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"].map(
            (group) => (
              <Pressable
                key={group}
                accessibilityRole="radio"
                accessibilityState={{ selected: bloodGroup === group }}
                onPress={() => {
                  setBloodGroup(group);
                  setDirty(true);
                }}
                style={[
                  s.input,
                  bloodGroup === group && {
                    borderColor: colors.primary,
                    borderWidth: 2,
                    backgroundColor: colors.accentSoft,
                  },
                ]}
              >
                <Text>{group}</Text>
              </Pressable>
            ),
          )}
        </View>
      </View>
      <View style={s.card}>
        <SectionHeading>{"common:allergies"}</SectionHeading>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allergiesConfirmed }}
          onPress={() => {
            setAllergiesConfirmed(!allergiesConfirmed);
            setDirty(true);
          }}
          style={s.input}
        >
          <Text>
            {allergiesConfirmed ? "☑" : "☐"}{" "}
            <Text>{"common:points_confirm_allergies"}</Text>
          </Text>
        </Pressable>
        {allergies.map((item, i) => (
          <View key={`${item.type}:${item.value}`} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text>{allergyLabels[item.type]}</Text>
              <Text>{item.value}</Text>
            </View>
            <Action
              variant="destructive"
              label="common:delete"
              onPress={() => {
                setAllergiesConfirmed(false);
                setAllergies(allergies.filter((_, index) => index !== i));
                setDirty(true);
              }}
            />
          </View>
        ))}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(["medication", "food", "other"] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: type === value }}
              onPress={() => setType(value)}
              style={[
                s.input,
                type === value && {
                  borderColor: colors.primary,
                  borderWidth: 2,
                  backgroundColor: colors.accentSoft,
                },
              ]}
            >
              <Text>{allergyLabels[value]}</Text>
            </Pressable>
          ))}
        </View>
        <Input
          label="common:allergies"
          value={allergy}
          onChangeText={setAllergy}
        />
        <Action
          label="common:add"
          onPress={() => {
            const value = allergy.trim();
            if (
              value &&
              !allergies.some(
                (item) =>
                  item.type === type &&
                  item.value.toLowerCase() === value.toLowerCase(),
              )
            ) {
              setAllergiesConfirmed(false);
              setAllergies([...allergies, { type, value }]);
              setDirty(true);
              setAllergy("");
            }
          }}
        />
      </View>
      <Action
        label={busy ? "common:saving" : "common:save"}
        loading={busy}
        disabled={busy || !profile.data}
        onPress={save}
      />
      <View style={s.card}>
        <SectionHeading>{"common:customer_change_password"}</SectionHeading>
        <Text style={s.muted}>{"common:password_change_help"}</Text>
        <Text style={s.muted}>{"common:password_rule"}</Text>
        <Input
          label="common:customer_current_password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secure
          disabled={passwordBusy}
        />
        <Input
          label="common:customer_new_password"
          value={newPassword}
          onChangeText={setNewPassword}
          secure
          disabled={passwordBusy}
        />
        <Input
          label="common:password_confirm"
          value={confirmation}
          onChangeText={setConfirmation}
          secure
          disabled={passwordBusy}
        />
        {passwordError ? <Status label={passwordError} error /> : null}
        <Action
          label="common:customer_change_password"
          loading={passwordBusy}
          disabled={passwordBusy}
          onPress={changePassword}
        />
      </View>
      <VitalsPanel />
      <SectionHeading>{"common:account_actions"}</SectionHeading>
      <Action
        variant="secondary"
        label="common:logout"
        onPress={signOut}
        disabled={busy}
      />
      <Action
        variant="destructive"
        label="common:deactivate"
        onPress={deactivate}
        disabled={busy}
      />
    </PortalPage>
  );
}
