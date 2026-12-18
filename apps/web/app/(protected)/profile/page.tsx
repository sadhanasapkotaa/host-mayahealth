"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import { VitalsPanel } from "@/components/vitals-panel";
import { OrganizationRosters } from "@/components/organization-rosters";
import { OrganizationInvitations } from "@/components/organization-invitations";
import { CampaignAnnouncement } from "@/components/campaign-announcement";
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
  const [member, setMember] = useState<Member | null>(() => getMember());
  const [fullName, setFullName] = useState(member?.fullName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(
    member?.dateOfBirth ?? member?.dob ?? "",
  );
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [address, setAddress] = useState(member?.address ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const dirty = useRef(false);

  const [bloodGroup, setBloodGroup] = useState(member?.bloodGroup || "");
  const [allergies, setAllergies] = useState<Allergy[]>(
    (member?.allergies || []).map((allergy) => ({
      type: allergy.type as AllergyType,
      value: allergy.value,
    })),
  );
  const [allergiesConfirmed, setAllergiesConfirmed] = useState(
    member?.allergiesConfirmed ?? false,
  );
  const [allergyType, setAllergyType] = useState<AllergyType>("medication");
  const [allergyInput, setAllergyInput] = useState("");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<Member>("/members/me")
      .then((next) => {
        if (cancelled) return;
        setMember(next);
        updateStoredMember(next);
        if (!dirty.current) {
          setFullName(next.fullName);
          setDateOfBirth(next.dateOfBirth ?? next.dob ?? "");
          setPhone(next.phone ?? "");
          setAddress(next.address ?? "");
          setBloodGroup(next.bloodGroup ?? "Unknown");
          setAllergies((next.allergies ?? []) as Allergy[]);
          setAllergiesConfirmed(next.allergiesConfirmed ?? false);
        }
      })
      .catch(() => {
        if (!cancelled) setError("common:retry_error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    dirty.current = true;
    setAllergiesConfirmed(false);
    setAllergies([...allergies, { type: allergyType, value }]);
    setAllergyInput("");
  }

  function removeAllergy(index: number) {
    dirty.current = true;
    setAllergiesConfirmed(false);
    setAllergies(allergies.filter((_, i) => i !== index));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const body: {
        fullName: string;
        dateOfBirth: string | null;
        phone: string;
        address: string;
        bloodGroup?: string;
        allergies: Allergy[];
        allergiesConfirmed: boolean;
      } = {
        allergiesConfirmed,
        allergies,
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth || null,
        phone,
        address,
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

      setMember(next);
      setFullName(next.fullName);
      setDateOfBirth(next.dateOfBirth ?? next.dob ?? "");
      setPhone(next.phone ?? "");
      setAddress(next.address ?? "");
      dirty.current = false;
      setBloodGroup(next.bloodGroup || "");
      setAllergies(
        (next.allergies || []).map((allergy) => ({
          type: allergy.type as AllergyType,
          value: allergy.value,
        })),
      );

      setSaved(true);
    } catch {
      setError("common:retry_error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="panel mb-4 max-w-2xl p-5"><h2 className="text-xl font-semibold">{localize("common:organizations")}</h2>
        {member?.organizations?.map(org => <p key={org.id}>{org.name}</p>)}
        {!loading && !error && !member?.organizations?.length && <p>{localize("common:org_none")}</p>}
      </section>
      <CampaignAnnouncement />
      <OrganizationInvitations onAccepted={async () => {
        const next = await api<Member>("/members/me");
        setMember(next);
        updateStoredMember(next);
      }} />
      <OrganizationRosters />
      <form onSubmit={submit} className="panel max-w-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6">
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              <LocalizedValue value={error} />
            </p>
          ) : null}
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-border bg-secondary">
              <span className="font-sans text-xl text-muted-foreground">
                <LocalizedValue
                  value={initials(member?.fullName || "?") || "?"}
                />
              </span>
            </div>
          </div>

          <div className="h-px bg-border" />

          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:full_name_eeb692" />
            <input
              className="field"
              required
              maxLength={120}
              value={fullName}
              disabled={saving}
              onChange={(event) => {
                setFullName(event.target.value);
                dirty.current = true;
              }}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="common:date_of_birth" />
            <input
              type="date"
              className="field"
              value={dateOfBirth}
              disabled={saving}
              onChange={(event) => {
                setDateOfBirth(event.target.value);
                dirty.current = true;
              }}
            />
          </label>
          <div className="text-sm">
            <span className="font-medium">
              <LocalizedValue value="common:age" />: {member?.age ?? "—"}
            </span>
            <p className="mt-1 text-xs text-muted-foreground">
              <LocalizedValue value="common:age_from_dob" />
            </p>
          </div>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="common:contact_phone" />
            <input
              type="tel"
              className="field"
              maxLength={32}
              value={phone}
              disabled={saving}
              onChange={(event) => {
                setPhone(event.target.value);
                dirty.current = true;
              }}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="common:address" />
            <textarea
              className="field"
              rows={3}
              maxLength={500}
              value={address}
              disabled={saving}
              onChange={(event) => {
                setAddress(event.target.value);
                dirty.current = true;
              }}
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:email_address_c94d31" />
            <input
              className="field bg-secondary"
              value={member?.email || ""}
              disabled
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:preferred_language_1c7b0d" />
            <input
              className="field bg-secondary"
              value={localize(
                LANGUAGE_LABELS[member?.preferredLanguage || "en"] ||
                  member?.preferredLanguage ||
                  "",
              )}
              disabled
            />
          </label>

          <div className="h-px bg-border" />

          <label className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:blood_group_d30510" />
            <select
              className="field"
              value={bloodGroup}
              onChange={(e) => {
                setBloodGroup(e.target.value);
                dirty.current = true;
              }}
            >
              <option value="">
                <LocalizedValue value="web-profile:select_blood_group_fa5ac3" />
              </option>
              <LocalizedValue
                value={BLOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    <LocalizedValue value={group} />
                  </option>
                ))}
              />
            </select>
          </label>

          <div className="flex flex-col gap-2 text-sm font-medium">
            <LocalizedValue value="web-profile:allergies_276d0e" />
            <label className="flex items-center gap-2 font-normal">
              <input
                type="checkbox"
                checked={allergiesConfirmed}
                onChange={(e) => {
                  setAllergiesConfirmed(e.target.checked);
                  dirty.current = true;
                }}
              />
              <LocalizedValue value="common:points_confirm_allergies" />
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                className="field sm:max-w-[180px]"
                value={allergyType}
                onChange={(e) => setAllergyType(e.target.value as AllergyType)}
              >
                <LocalizedValue
                  value={ALLERGY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      <LocalizedValue value={t.label} />
                    </option>
                  ))}
                />
              </select>
              <input
                className="field"
                placeholder={localize(
                  allergyType === "medication"
                    ? "web-profile:e_g_penicillin_05b2d5"
                    : allergyType === "food"
                      ? "web-profile:e_g_peanuts_0cf222"
                      : "web-profile:e_g_latex_c625f4",
                )}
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
                <LocalizedValue value="web-profile:add_61cc55" />
              </button>
            </div>
            <LocalizedValue
              value={
                allergies.length > 0 && (
                  <ul className="mt-1 flex flex-col divide-y divide-border">
                    <LocalizedValue
                      value={allergies.map((a, i) => (
                        <li
                          key={`${a.type}-${a.value}-${i}`}
                          className="flex items-center justify-between py-2 text-sm font-normal"
                        >
                          <span>
                            <span className="text-muted-foreground">
                              <LocalizedValue
                                value={allergyTypeLabel(a.type)}
                              />
                              :
                            </span>
                            <LocalizedValue value={" "} />
                            <LocalizedValue value={a.value} />
                          </span>
                          <button
                            type="button"
                            onClick={() => removeAllergy(i)}
                            className="text-muted-foreground hover:text-foreground"
                            aria-label={localize(
                              uiMessage("web-profile:remove_value_a31c68", {
                                v0: a.value,
                              }),
                            )}
                          >
                            <LocalizedValue value="web-profile:remove_e96390" />
                          </button>
                        </li>
                      ))}
                    />
                  </ul>
                )
              }
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              <LocalizedValue value={error} />
            </p>
          ) : null}
          <div className="flex items-center gap-4">
            <button
              className="button-primary"
              type="submit"
              disabled={saving || loading}
            >
              <LocalizedValue
                value={
                  saving ? "common:saving" : "web-profile:save_changes_179359"
                }
              />
            </button>
            <LocalizedValue
              value={
                saved && (
                  <span className="text-sm text-primary">
                    <LocalizedValue value="web-profile:profile_updated_971353" />
                  </span>
                )
              }
            />
          </div>
        </div>
      </form>
      <div className="mt-6 max-w-2xl">
        <VitalsPanel />
      </div>
    </>
  );
}
