"use client";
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
  { value: "medication", label: "Medication" },
  { value: "food", label: "Food" },
  { value: "other", label: "Other" },
] as const;

type AllergyType = (typeof ALLERGY_TYPES)[number]["value"];

type Allergy = {
  type: AllergyType;
  value: string;
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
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
                {initials(member?.fullName || "?") || "?"}
              </span>
            </div>
          </div>

          <div className="h-px bg-border" />

          <label className="flex flex-col gap-2 text-sm font-medium">
            Full name
            <input
              className="field bg-secondary"
              value={member?.fullName || ""}
              disabled
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Email address
            <input
              className="field bg-secondary"
              value={member?.email || ""}
              disabled
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Preferred language
            <input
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
            Blood group
            <select
              className="field"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
            >
              <option value="">Select blood group</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-2 text-sm font-medium">
            Allergies
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                className="field sm:max-w-[180px]"
                value={allergyType}
                onChange={(e) => setAllergyType(e.target.value as AllergyType)}
              >
                {ALLERGY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <input
                className="field"
                placeholder={
                  allergyType === "medication"
                    ? "e.g. Penicillin"
                    : allergyType === "food"
                      ? "e.g. Peanuts"
                      : "e.g. Latex"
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
                Add
              </button>
            </div>
            {allergies.length > 0 && (
              <ul className="mt-1 flex flex-col divide-y divide-border">
                {allergies.map((a, i) => (
                  <li
                    key={`${a.type}-${a.value}-${i}`}
                    className="flex items-center justify-between py-2 text-sm font-normal"
                  >
                    <span>
                      <span className="text-muted-foreground">
                        {allergyTypeLabel(a.type)}:
                      </span>{" "}
                      {a.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAllergy(i)}
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={`Remove ${a.value}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center gap-4">
            <button className="button-primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </button>
            {saved && (
              <span className="text-sm text-primary">Profile updated</span>
            )}
          </div>
        </div>
      </form>
    </>
  );
}
