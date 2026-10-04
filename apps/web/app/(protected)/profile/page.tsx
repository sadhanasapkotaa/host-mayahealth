"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";
import { useState } from "react";
import { api } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";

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
];

const ALLERGY_TYPES = [
  { value: "medication", label: "web-profile:medication_36da83" },
  { value: "food", label: "web-profile:food_35b259" },
  { value: "other", label: "web-profile:other_6e6a6f" },
] as const;

type AllergyType = (typeof ALLERGY_TYPES)[number]["value"];

type Allergy = {
  type: AllergyType;
  value: string;
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: "web-profile:english_649df0",
  es: "Spanish",
  ne: "Nepali",
};

function allergyTypeLabel(type: AllergyType) {
  return ALLERGY_TYPES.find((t) => t.value === type)?.label || type;
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function ProfilePage() {
  const { localize } = useLanguage();
  const member = getMember() as Member | null;

  const [bloodGroup, setBloodGroup] = useState(member?.bloodGroup || "");
  const [allergies, setAllergies] = useState<Allergy[]>(
    (member?.allergies || []).map((allergy) => ({
      type: allergy.type as AllergyType,
      value: allergy.value,
    })),
  );
  const [allergyType, setAllergyType] = useState<AllergyType>("medication");
  const [allergyInput, setAllergyInput] = useState("");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function addAllergy() {
    const value = allergyInput.trim();
    if (!value) return;
    const exists = allergies.some(
      (a) =>
        a.type === allergyType && a.value.toLowerCase() === value.toLowerCase(),
    );
    if (exists) {
      setAllergyInput("");
      return;
    }
    setAllergies([...allergies, { type: allergyType, value }]);
    setAllergyInput("");
  }

  function removeAllergy(index: number) {
    setAllergies(allergies.filter((_, i) => i !== index));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);

    try {
      const body: {
        bloodGroup?: string;
        allergies: Allergy[];
      } = {
        allergies,
      };

      if (bloodGroup) {
        body.bloodGroup = bloodGroup;
      }

      const next = await api<Member>("/members/me", {
        method: "PATCH",
        body: JSON.stringify(body),
      });

      updateStoredMember({
        ...member,
        ...next,
        bloodGroup: next.bloodGroup || "",
        allergies: next.allergies || [],
      } as Member);

      setBloodGroup(next.bloodGroup || "");
      setAllergies(
        (next.allergies || []).map((allergy) => ({
          type: allergy.type as AllergyType,
          value: allergy.value,
        })),
      );

      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="panel max-w-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-border bg-secondary">
              <span className="font-serif text-xl text-muted-foreground">
                <LocalizedValue value={initials(member?.fullName || "?") || "?"} />
              </span>
            </div>
          </div>

          <div className="h-px bg-border" />

          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:full_name_eeb692" /><input
              className="field bg-secondary"
              value={member?.fullName || ""}
              disabled
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:email_address_c94d31" /><input
              className="field bg-secondary"
              value={member?.email || ""}
              disabled
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:preferred_language_1c7b0d" /><input
              className="field bg-secondary"
              value={
                LANGUAGE_LABELS[member?.preferredLanguage || "en"] ||
                member?.preferredLanguage ||
                ""
              }
              disabled
            />
          </label>

          <div className="h-px bg-border" />

          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:blood_group_d30510" /><select
              className="field"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
            >
              <option value=""><LocalizedValue value="web-profile:select_blood_group_fa5ac3" /></option>
              <LocalizedValue value={BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  <LocalizedValue value={group} />
                </option>
              ))} />
            </select>
          </label>

          <div className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:allergies_276d0e" /><div className="flex flex-col gap-3 sm:flex-row">
              <select
                className="field sm:max-w-[180px]"
                value={allergyType}
                onChange={(e) => setAllergyType(e.target.value as AllergyType)}
              >
                <LocalizedValue value={ALLERGY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    <LocalizedValue value={t.label} />
                  </option>
                ))} />
              </select>
              <input
                className="field"
                placeholder={
                  localize(allergyType === "medication"
                    ? "web-profile:e_g_penicillin_05b2d5"
                    : allergyType === "food"
                      ? "web-profile:e_g_peanuts_0cf222"
                      : "web-profile:e_g_latex_c625f4")
                }
                value={allergyInput}
                onChange={(e) => setAllergyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addAllergy();
                  }
                }}
              />
              <button
                type="button"
                className="button-primary sm:w-auto"
                onClick={addAllergy}
              >
                <LocalizedValue value="web-profile:add_61cc55" /></button>
            </div>
            <LocalizedValue value={allergies.length > 0 && (
              <ul className="mt-1 flex flex-col divide-y divide-border">
                <LocalizedValue value={allergies.map((a, i) => (
                  <li
                    key={`${a.type}-${a.value}-${i}`}
                    className="flex items-center justify-between py-2 text-sm font-normal"
                  >
                    <span>
                      <span className="text-muted-foreground">
                        <LocalizedValue value={allergyTypeLabel(a.type)} />:
                      </span><LocalizedValue value={" "} />
                      <LocalizedValue value={a.value} />
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAllergy(i)}
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={localize(uiMessage("web-profile:remove_value_a31c68", { v0: a.value }))}
                    >
                      <LocalizedValue value="web-profile:remove_e96390" /></button>
                  </li>
                ))} />
              </ul>
            )} />
          </div>

          <div className="flex items-center gap-4">
            <button className="button-primary" type="submit" disabled={saving}>
              <LocalizedValue value={saving ? "common:saving" : "web-profile:save_changes_179359"} />
            </button>
            <LocalizedValue value={saved && (
              <span className="text-sm text-primary"><LocalizedValue value="web-profile:profile_updated_971353" /></span>
            )} />
          </div>
        </div>
      </form>
    </>
  );
}
