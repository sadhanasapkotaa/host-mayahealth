import { VitalsPanel } from "@/components/vitals-panel";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
  LocalizedTextInput as TextInput,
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
function PasswordField({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        <TextInput
          accessibilityLabel={label}
          style={[s.input, { flex: 1 }]}
          secureTextEntry={!visible}
          autoCapitalize="none"
          value={value}
          onChangeText={onChangeText}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            visible ? "common:hide_password" : "common:show_password"
          }
          onPress={() => setVisible(!visible)}
          style={{ padding: 12, minHeight: 44, minWidth: 44 }}
        >
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={22}
            color={colors.text}
          />
        </Pressable>
      </View>
    </View>
  );
}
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
  const [allergy, setAllergy] = useState("");
  const [type, setType] = useState<"medication" | "food" | "other">(
    "medication",
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (profile.data && !dirty) {
      setName(profile.data.fullName);
      setDateOfBirth(profile.data.dateOfBirth ?? profile.data.dob ?? "");
      setPhone(profile.data.phone ?? "");
      setAddress(profile.data.address ?? "");
      setBloodGroup(profile.data.bloodGroup ?? "Unknown");
      setAllergies(profile.data.allergies ?? []);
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
  async function changePassword() {
    if (!currentPassword || newPassword.length < 8) return;
    setBusy(true);
    try {
      await api.post("/members/me/change-password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("common:saved");
    } catch {
      setMessage("common:retry_error");
    } finally {
      setBusy(false);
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
    <PortalPage title="common:settings">
      <Action label="common:back" onPress={() => router.back()} />
      {message || profile.isError ? (
        <Text style={s.error}>{message || "common:retry_error"}</Text>
      ) : null}
      <View style={s.card}>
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
        <Text style={s.label}>{"common:language"}</Text>
        <View style={s.row}>
          <Action label="common:english" onPress={() => setLanguage("en")} />
          <Action label="common:nepali" onPress={() => setLanguage("ne")} />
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
                  },
                ]}
              >
                <Text>{group}</Text>
              </Pressable>
            ),
          )}
        </View>
        <Text style={s.label}>{"common:allergies"}</Text>
        {allergies.map((item, i) => (
          <View key={`${item.type}:${item.value}`} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text>{allergyLabels[item.type]}</Text>
              <Text>{item.value}</Text>
            </View>
            <Action
              label="common:delete"
              onPress={() => {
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
              setAllergies([...allergies, { type, value }]);
              setDirty(true);
              setAllergy("");
            }
          }}
        />
        <Action
          label={busy ? "common:saving" : "common:save"}
          disabled={busy || !profile.data}
          onPress={save}
        />
      </View>
      <VitalsPanel />
      <View style={s.card}>
        <PasswordField
          label="common:current_password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <PasswordField
          label="common:new_password"
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <Action
          label="common:change_password"
          disabled={busy || !currentPassword || newPassword.length < 8}
          onPress={changePassword}
        />
      </View>
      <Action label="common:logout" onPress={signOut} disabled={busy} />
      <Action label="common:deactivate" onPress={deactivate} disabled={busy} />
    </PortalPage>
  );
}
