import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { SectionHeading, Status } from "@/components/ui";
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
import { useMemberProfile } from "@/hooks/use-member-profile";
import { colors } from "@/constants/theme";
import type { Member } from "@/types/auth";
const allergyLabels = {
  medication: "common:medication",
  food: "common:food",
  other: "common:other",
} as const;
export default function HealthDetailsScreen() {
  const { profile, busy, message, saveProfile } = useMemberProfile();
  const [draft, setDraft] = useState<{
    bloodGroup: string;
    allergies: NonNullable<Member["allergies"]>;
    allergiesConfirmed: boolean;
  } | null>(null);
  const fields = draft ?? {
    bloodGroup: profile.data?.bloodGroup ?? "Unknown",
    allergies: profile.data?.allergies ?? [],
    allergiesConfirmed: profile.data?.allergiesConfirmed ?? false,
  };
  const { bloodGroup, allergies, allergiesConfirmed } = fields;
  function edit(patch: Partial<typeof fields>) {
    setDraft((previous) => ({ ...fields, ...previous, ...patch }));
  }
  const setBloodGroup = (bloodGroup: string) => edit({ bloodGroup });
  const setAllergies = (allergies: NonNullable<Member["allergies"]>) =>
    edit({ allergies });
  const setAllergiesConfirmed = (allergiesConfirmed: boolean) =>
    edit({ allergiesConfirmed });
  const [allergy, setAllergy] = useState("");
  const [type, setType] = useState<"medication" | "food" | "other">(
    "medication",
  );
  async function save() {
    if (await saveProfile({ bloodGroup, allergies, allergiesConfirmed }))
      setDraft(null);
  }
  return (
    <PortalPage
      title="common:health_details"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(app)/more")
      }
    >
      {profile.isLoading && <Status label="common:loading" loading />}
      {(message || profile.isError) && (
        <Status
          label={message || "common:retry_error"}
          error={profile.isError || message !== "common:saved"}
        />
      )}
      {profile.isError && (
        <Action
          label="common:refresh"
          variant="secondary"
          onPress={() => void profile.refetch()}
        />
      )}
      <View style={s.card}>
        <SectionHeading>{"common:blood_group"}</SectionHeading>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"].map(
            (group) => (
              <Pressable
                key={group}
                disabled={busy || !profile.data}
                accessibilityRole="radio"
                accessibilityState={{ selected: bloodGroup === group }}
                onPress={() => {
                  setBloodGroup(group);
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
          disabled={busy || !profile.data}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allergiesConfirmed }}
          onPress={() => {
            setAllergiesConfirmed(!allergiesConfirmed);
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
              disabled={busy || !profile.data}
              onPress={() => {
                setAllergiesConfirmed(false);
                setAllergies(allergies.filter((_, index) => index !== i));
              }}
            />
          </View>
        ))}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(["medication", "food", "other"] as const).map((value) => (
            <Pressable
              key={value}
              disabled={busy || !profile.data}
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
          disabled={busy || !profile.data}
          value={allergy}
          onChangeText={setAllergy}
        />
        <Action
          label="common:add"
          disabled={busy || !profile.data || !allergy.trim()}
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
              setAllergy("");
            }
          }}
        />
      </View>
      <Action
        label={busy ? "common:saving" : "common:save"}
        loading={busy}
        disabled={busy || !profile.data || !draft}
        onPress={save}
      />
    </PortalPage>
  );
}
