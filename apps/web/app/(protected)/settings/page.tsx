"use client";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, logout, tokenStore } from "@/lib/api/client";
import { validNewPassword } from "@mayahealth/types/password";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function SettingsPage() {
  const { localize, language, setLanguage } = useLanguage();
  const router = useRouter();
  const member = getMember() as Member | null;

  const [name, setName] = useState(member?.fullName || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      await api(
        "/auth/password/change",
        {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword }),
        },
        false,
      );
      tokenStore.clear();
      router.replace("/login");
    } catch (cause) {
      setPasswordError(
        cause instanceof Error ? cause.message : "common:retry_error",
      );
    } finally {
      setPasswordBusy(false);
    }
  }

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

  async function deactivate() {
    if (
      !confirm(
        localize(
          "web-settings:are_you_sure_you_want_to_deactivate_your_mayahealth_account_you_w_dadb7e",
        ),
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
                <LocalizedValue value="web-settings:personal_details_58a927" />
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                <LocalizedValue value="web-settings:keep_your_personal_information_and_language_preference_up_to_date_29f9f5" />
              </p>
            </div>

            <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block">
              <LocalizedValue value="web-settings:personal_details_58a927" />
            </span>
          </div>

          <form
            onSubmit={saveProfile}
            className="mt-6 grid gap-5 sm:grid-cols-2"
          >
            {/* Full name */}
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className="block text-sm font-medium">
                <LocalizedValue value="web-settings:full_name_eeb692" />
              </label>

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
                <LocalizedValue value="web-settings:email_address_c94d31" />
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={member?.email || ""}
                disabled
                className="field mt-2 w-full cursor-not-allowed bg-muted text-muted-foreground"
              />

              <p className="mt-1.5 text-xs text-muted-foreground">
                <LocalizedValue value="common:otp_identity_help" />
              </p>
            </div>

            {/* Language */}
            <div className="sm:col-span-2">
              <label htmlFor="language" className="block text-sm font-medium">
                <LocalizedValue value="web-settings:preferred_language_1c7b0d" />
              </label>

              <select
                id="language"
                name="preferredLanguage"
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value === "ne" ? "ne" : "en")
                }
                className="field mt-2 w-full"
              >
                <option value="en">
                  <LocalizedValue value="web-settings:english_649df0" />
                </option>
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
                <LocalizedValue
                  value={
                    profileSaving
                      ? "common:saving"
                      : "web-settings:save_changes_179359"
                  }
                />
              </button>

              <LocalizedValue
                value={
                  profileMessage && (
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
                  )
                }
              />
            </div>
          </form>
        </section>

        <section className="surface p-7">
          <h2 className="font-display text-2xl">
            <LocalizedValue value="common:customer_change_password" />
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            <LocalizedValue value="common:password_change_help" />
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            <LocalizedValue value="common:password_rule" />
          </p>
          <form onSubmit={changePassword} className="mt-5 flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-sm">
              <LocalizedValue value="common:customer_current_password" />
              <input
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="field"
                required
                disabled={passwordBusy}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <LocalizedValue value="common:customer_new_password" />
              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field"
                required
                disabled={passwordBusy}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm">
              <LocalizedValue value="common:password_confirm" />
              <input
                type="password"
                name="confirmation"
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                className="field"
                required
                disabled={passwordBusy}
              />
            </label>
            {passwordError && (
              <p role="alert" className="text-sm text-destructive">
                <LocalizedValue value={passwordError} />
              </p>
            )}
            <button className="button-primary" disabled={passwordBusy}>
              <LocalizedValue
                value={
                  passwordBusy
                    ? "common:saving"
                    : "common:customer_change_password"
                }
              />
            </button>
          </form>
        </section>

        {/* ============================================================
            DANGER ZONE
        ============================================================ */}
        <section className="surface border border-destructive/20 p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-2xl tracking-tight text-destructive">
                <LocalizedValue value="web-settings:danger_zone_963a65" />
              </h2>

              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                <LocalizedValue value="web-settings:deactivating_your_account_will_disable_access_to_your_mayahealth__e34d1a" />
              </p>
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
              <LocalizedValue
                value={
                  deactivating
                    ? "common:deactivating"
                    : "web-settings:deactivate_account_fd9fd6"
                }
              />
            </button>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-16 max-w-4xl border-t border-border pt-6 text-xs text-muted-foreground">
        <LocalizedValue value="web-settings:every_change_to_your_account_settings_is_logged_contact_support_i_c3851b" />
      </footer>
    </main>
  );
}
