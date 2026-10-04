"use client";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, logout } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function SettingsPage() {
  const { localize, language, setLanguage } = useLanguage();
  const router = useRouter();
  const member = getMember() as Member | null;

  // Profile
  const [name, setName] = useState(member?.fullName || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  // Password
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");

  // Deactivation
  const [deactivating, setDeactivating] = useState(false);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setProfileSaving(true);
    setProfileMessage("");

    try {
      const next = await api<Member>("/members/me", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: name,
          preferredLanguage: language,
        }),
      });

      updateStoredMember({
        ...member,
        ...next,
        fullName: name,
        preferredLanguage: language,
      } as Member);

      setProfileMessage("web-settings:your_profile_has_been_updated_7a0b15");
    } catch (error) {
      setProfileMessage(
        error instanceof Error
          ? error.message
          : "web-settings:unable_to_update_your_profile_dcc2f4",
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setPasswordSaving(true);
    setPasswordMessage("");

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    try {
      await api("/members/me/change-password", {
        method: "POST",
        body: JSON.stringify(data),
      });

      form.reset();

      setPasswordMessage("web-settings:your_password_has_been_changed_successfully_e05157");
    } catch (error) {
      setPasswordMessage(
        error instanceof Error
          ? error.message
          : "web-settings:unable_to_change_your_password_d73e0f",
      );
    } finally {
      setPasswordSaving(false);
    }
  }

  async function deactivate() {
    if (
      !confirm(
        localize("web-settings:are_you_sure_you_want_to_deactivate_your_mayahealth_account_you_w_dadb7e"),
      )
    ) {
      return;
    }

    setDeactivating(true);

    try {
      await api("/members/me/deactivate", {
        method: "PATCH",
      });

      await logout();

      router.push("/login");
    } catch (error) {
      setDeactivating(false);

      alert(
        error instanceof Error
          ? error.message
          : "web-settings:unable_to_deactivate_your_account_7221ba",
      );
    }
  }

  return (
    <main className="min-w-0 flex-1">
      <div className="flex max-w-4xl flex-col gap-6">
        {/* ============================================================
            PROFILE
        ============================================================ */}
        <section className="surface p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl tracking-tight">
                <LocalizedValue value="web-settings:personal_details_58a927" /></h2>

              <p className="mt-1 text-sm text-muted-foreground">
                <LocalizedValue value="web-settings:keep_your_personal_information_and_language_preference_up_to_date_29f9f5" /></p>
            </div>

            <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block">
              <LocalizedValue value="web-settings:personal_details_58a927" /></span>
          </div>

          <form
            onSubmit={saveProfile}
            className="mt-6 grid gap-5 sm:grid-cols-2"
          >
            {/* Full name */}
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className="block text-sm font-medium">
                <LocalizedValue value="web-settings:full_name_eeb692" /></label>

              <input
                id="fullName"
                name="fullName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={localize("web-settings:your_full_name_d90476")}
                autoComplete="name"
                required
                className="field mt-2 w-full"
              />
            </div>

            {/* Email */}
            <div className="sm:col-span-2">
              <label htmlFor="email" className="block text-sm font-medium">
                <LocalizedValue value="web-settings:email_address_c94d31" /></label>

              <input
                id="email"
                name="email"
                type="email"
                value={member?.email || ""}
                disabled
                className="field mt-2 w-full cursor-not-allowed bg-muted text-muted-foreground"
              />

              <p className="mt-1.5 text-xs text-muted-foreground">
                <LocalizedValue value="web-settings:your_email_address_is_used_for_your_mayahealth_account_044708" /></p>
            </div>

            {/* Language */}
            <div className="sm:col-span-2">
              <label htmlFor="language" className="block text-sm font-medium">
                <LocalizedValue value="web-settings:preferred_language_1c7b0d" /></label>

              <select
                id="language"
                name="preferredLanguage"
                value={language}
                onChange={(e) => setLanguage(e.target.value === "ne" ? "ne" : "en")}
                className="field mt-2 w-full"
              >
                <option value="en"><LocalizedValue value="web-settings:english_649df0" /></option>
                <option value="ne">नेपाली</option>
              </select>
            </div>

            {/* Save */}
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <button
                type="submit"
                disabled={profileSaving}
                className="button-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LocalizedValue value={profileSaving ? "common:saving" : "web-settings:save_changes_179359"} />
              </button>

              <LocalizedValue value={profileMessage && (
                <p
                  role="status"
                  className={`text-sm font-medium ${
                    profileMessage.toLowerCase().includes("unable")
                      ? "text-destructive"
                      : "text-primary"
                  }`}
                >
                  <LocalizedValue value={profileMessage} />
                </p>
              )} />
            </div>
          </form>
        </section>

        {/* ============================================================
            SECURITY
        ============================================================ */}
        <section className="surface p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl tracking-tight"><LocalizedValue value="web-settings:security_f25ce1" /></h2>

              <p className="mt-1 text-sm text-muted-foreground">
                <LocalizedValue value="web-settings:choose_a_strong_password_to_help_keep_your_mayahealth_account_sec_3bb99d" /></p>
            </div>

            <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block">
              <LocalizedValue value="web-settings:change_password_8c6842" /></span>
          </div>

          <form
            onSubmit={changePassword}
            className="mt-6 grid gap-5 sm:grid-cols-2"
          >
            {/* Current password */}
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium"
              >
                <LocalizedValue value="web-settings:current_password_19dff4" /></label>

              <input
                id="currentPassword"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                className="field mt-2 w-full"
              />
            </div>

            {/* New password */}
            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium"
              >
                <LocalizedValue value="web-settings:new_password_d850ee" /></label>

              <input
                id="newPassword"
                name="newPassword"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                className="field mt-2 w-full"
              />

              <p className="mt-1.5 text-xs text-muted-foreground">
                <LocalizedValue value="web-settings:use_at_least_8_characters_d76968" /></p>
            </div>

            {/* Update */}
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <button
                type="submit"
                disabled={passwordSaving}
                className="button-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LocalizedValue value={passwordSaving ? "common:updating" : "web-settings:update_password_350c35"} />
              </button>

              <LocalizedValue value={passwordMessage && (
                <p
                  role="status"
                  className={`text-sm font-medium ${
                    passwordMessage.toLowerCase().includes("unable")
                      ? "text-destructive"
                      : "text-primary"
                  }`}
                >
                  <LocalizedValue value={passwordMessage} />
                </p>
              )} />
            </div>
          </form>
        </section>

        {/* ============================================================
            DANGER ZONE
        ============================================================ */}
        <section className="surface border border-destructive/20 p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-2xl tracking-tight text-destructive">
                <LocalizedValue value="web-settings:danger_zone_963a65" /></h2>

              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                <LocalizedValue value="web-settings:deactivating_your_account_will_disable_access_to_your_mayahealth__e34d1a" /></p>
            </div>

            <button
              type="button"
              onClick={deactivate}
              disabled={deactivating}
              className="
                inline-flex shrink-0 items-center justify-center
                rounded-full border border-destructive/30
                bg-destructive/5 px-6 py-3
                text-sm font-semibold text-destructive
                transition-colors
                hover:bg-destructive/10
                disabled:cursor-not-allowed
                disabled:opacity-60
              "
            >
              <LocalizedValue value={deactivating ? "common:deactivating" : "web-settings:deactivate_account_fd9fd6"} />
            </button>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-16 max-w-4xl border-t border-border pt-6 text-xs text-muted-foreground">
        <LocalizedValue value="web-settings:every_change_to_your_account_settings_is_logged_contact_support_i_c3851b" /></footer>
    </main>
  );
}
