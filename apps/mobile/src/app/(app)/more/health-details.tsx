import { useState, type ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fontFamilies } from "@mayahealth/theme";
import { router } from "expo-router";
import { message as formatMessage } from "@mayahealth/i18n/core";
import { SectionHeading, Status } from "@/components/ui";
import {
  PortalPage,
  Action,
  Input,
  Select,
  portalStyles as s,
} from "@/components/portal";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { useMemberProfile } from "@/hooks/use-member-profile";
import { colors, withAlpha } from "@/constants/theme";
import type { Member } from "@/types/auth";
const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
  "Unknown",
] as const;
type Gender = NonNullable<Member["gender"]>;
const GENDERS: readonly Gender[] = [
  "female",
  "male",
  "other",
  "prefer_not_to_say",
];
// Select shows its option strings through translation, so the options are
// translation keys; setGender maps the chosen key back to the stored value.
const genderLabels: Record<Gender, string> = {
  female: "common:gender_female",
  male: "common:gender_male",
  other: "common:gender_other",
  prefer_not_to_say: "common:gender_prefer_not_to_say",
};
const GENDER_OPTIONS = GENDERS.map((value) => genderLabels[value]);
type AllergyType = NonNullable<Member["allergies"]>[number]["type"];
const ALLERGY_GROUP_ORDER: readonly AllergyType[] = [
  "food",
  "medication",
  "other",
];
const allergyLabels = {
  medication: "common:medication",
  food: "common:food",
  other: "common:other",
} as const;
// One key per type: message() runs string values through translation, so the
// type can't be passed as a variable ("food" would become "Food").
const allergyGroupTitleKeys = {
  food: "common:allergy_group_food",
  medication: "common:allergy_group_medication",
  other: "common:allergy_group_other",
} as const;
const allergyAddedKeys = {
  food: "common:allergy_added_food",
  medication: "common:allergy_added_medication",
  other: "common:allergy_added_other",
} as const;
const allergyExistsKeys = {
  food: "common:allergy_exists_food",
  medication: "common:allergy_exists_medication",
  other: "common:allergy_exists_other",
} as const;
// Each group gets its own color and icon so they're easy to tell apart at a
// glance. Icons stay navy for contrast; the tint only fills the background.
const allergyTones: Record<
  AllergyType,
  { tint: string; icon: ComponentProps<typeof Ionicons>["name"] }
> = {
  food: { tint: colors.accentTeal, icon: "nutrition-outline" },
  medication: { tint: colors.accentRust, icon: "medkit-outline" },
  other: { tint: colors.accentGold, icon: "alert-circle-outline" },
};
export default function HealthDetailsScreen() {
  const { profile, busy, message, saveProfile } = useMemberProfile();
  const [draft, setDraft] = useState<{
    gender: Gender | undefined;
    bloodGroup: string;
    allergies: NonNullable<Member["allergies"]>;
    allergiesConfirmed: boolean;
  } | null>(null);
  const fields = draft ?? {
    gender: profile.data?.gender,
    bloodGroup: profile.data?.bloodGroup ?? "Unknown",
    allergies: profile.data?.allergies ?? [],
    allergiesConfirmed: profile.data?.allergiesConfirmed ?? false,
  };
  const { gender, bloodGroup, allergies, allergiesConfirmed } = fields;
  function edit(patch: Partial<typeof fields>) {
    setDraft((previous) => ({ ...fields, ...previous, ...patch }));
  }
  const setGender = (label: string) =>
    edit({
      gender: GENDERS.find((value) => genderLabels[value] === label),
    });
  const setBloodGroup = (bloodGroup: string) => edit({ bloodGroup });
  const setAllergies = (allergies: NonNullable<Member["allergies"]>) =>
    edit({ allergies });
  const setAllergiesConfirmed = (allergiesConfirmed: boolean) =>
    edit({ allergiesConfirmed });
  const [allergy, setAllergy] = useState("");
  const [type, setType] = useState<"medication" | "food" | "other">(
    "medication",
  );
  const [activeTab, setActiveTab] = useState<AllergyType>("food");
  const [listOpen, setListOpen] = useState(false);
  const [notice, setNotice] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const countByType = { food: 0, medication: 0, other: 0 };
  for (const item of allergies) countByType[item.type] += 1;
  const activeTone = allergyTones[activeTab];
  const activeEntries = allergies
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.type === activeTab);
  async function save() {
    if (
      await saveProfile({ gender, bloodGroup, allergies, allergiesConfirmed })
    )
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
        <SectionHeading>{"common:gender"}</SectionHeading>
        <Select
          label="common:gender"
          value={gender ? genderLabels[gender] : ""}
          placeholder="common:gender_select"
          options={GENDER_OPTIONS}
          onChange={setGender}
          disabled={busy || !profile.data}
        />
      </View>
      <View style={s.card}>
        <SectionHeading>{"common:blood_group"}</SectionHeading>
        <Select
          label="common:blood_group"
          value={bloodGroup}
          options={BLOOD_GROUPS}
          onChange={setBloodGroup}
          disabled={busy || !profile.data}
        />
      </View>
      <View style={s.card}>
        <SectionHeading>{"common:allergies"}</SectionHeading>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {ALLERGY_GROUP_ORDER.map((value) => (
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
        {/* <Pressable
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
        </Pressable> */}
        <Input
          label="common:allergies"
          disabled={busy || !profile.data}
          value={allergy}
          onChangeText={(text) => {
            setAllergy(text);
            setNotice(null);
          }}
        />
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
        <Action
          label="common:add"
          disabled={busy || !profile.data || !allergy.trim()}
          onPress={() => {
            const value = allergy.trim();
            if (!value) return;
            // Show the group the allergy belongs to, opened, either way.
            setActiveTab(type);
            setListOpen(true);
            const exists = allergies.some(
              (item) =>
                item.type === type &&
                item.value.toLowerCase() === value.toLowerCase(),
            );
            if (exists) {
              setNotice({
                text: formatMessage(allergyExistsKeys[type], { value }),
                error: true,
              });
              return;
            }
            setAllergiesConfirmed(false);
            setAllergies([...allergies, { type, value }]);
            setAllergy("");
            setNotice({
              text: formatMessage(allergyAddedKeys[type], { value }),
              error: false,
            });
          }}
        />
        {notice && <Status label={notice.text} error={notice.error} />}

        <View style={styles.divider} />

        {profile.data && allergies.length === 0 && (
          <Text style={s.muted}>{"common:allergies_none_added"}</Text>
        )}

        {allergies.length > 0 && (
          <>
            <View accessibilityRole="tablist" style={styles.tabs}>
              {ALLERGY_GROUP_ORDER.map((tab) => {
                const selected = activeTab === tab;
                const tone = allergyTones[tab];
                return (
                  <Pressable
                    key={tab}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveTab(tab)}
                    style={[
                      styles.tab,
                      selected && {
                        backgroundColor: colors.surface,
                        borderColor: tone.tint,
                      },
                    ]}
                  >
                    <Ionicons
                      name={tone.icon}
                      size={16}
                      color={selected ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.tabText, selected && styles.tabTextActive]}
                    >
                      {allergyLabels[tab]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[styles.dropdown, { borderLeftColor: activeTone.tint }]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: listOpen }}
                onPress={() => setListOpen(!listOpen)}
                style={styles.dropdownHeader}
              >
                <View
                  style={[
                    styles.groupIcon,
                    { backgroundColor: withAlpha(activeTone.tint, 0.16) },
                  ]}
                >
                  <Ionicons
                    name={activeTone.icon}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.groupTitle}>
                  {allergyGroupTitleKeys[activeTab]}
                </Text>
                <View
                  style={[
                    styles.countBadge,
                    { backgroundColor: withAlpha(activeTone.tint, 0.18) },
                  ]}
                >
                  <Text style={styles.countText}>
                    {String(countByType[activeTab])}
                  </Text>
                </View>
                <Ionicons
                  name={listOpen ? "chevron-up" : "chevron-down"}
                  size={20}
                  color={colors.primary}
                />
              </Pressable>
              {listOpen && (
                <View style={styles.dropdownBody}>
                  {activeEntries.length === 0 && (
                    <Text style={s.muted}>{"common:allergy_group_empty"}</Text>
                  )}
                  {activeEntries.map(({ item, index }) => (
                    <View
                      key={`${item.type}:${item.value}`}
                      style={styles.item}
                    >
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: activeTone.tint },
                        ]}
                      />
                      <Text style={styles.itemText}>{item.value}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="common:delete"
                        disabled={busy || !profile.data}
                        hitSlop={10}
                        onPress={() => {
                          setNotice(null);
                          setAllergiesConfirmed(false);
                          setAllergies(allergies.filter((_, i) => i !== index));
                        }}
                        style={styles.removeButton}
                      >
                        <Ionicons
                          name="close"
                          size={18}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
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

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 12,
    backgroundColor: colors.backgroundElement,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "transparent",
  },
  tabText: {
    flexShrink: 1,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  tabTextActive: {
    fontFamily: fontFamilies.latin.semiBold,
    color: colors.text,
  },
  dropdown: {
    borderLeftWidth: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  dropdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 12,
  },
  dropdownBody: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 8,
  },
  groupIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  groupTitle: {
    flex: 1,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.text,
  },
  countBadge: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: "center",
  },
  countText: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 40,
    paddingLeft: 11,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
});
