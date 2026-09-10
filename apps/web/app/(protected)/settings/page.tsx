"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, logout } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function SettingsPage() {
  const router = useRouter();
  const member = getMember() as Member | null;

  // Profile
  const [name, setName] = useState(member?.fullName || "");
  const [language, setLanguage] = useState(member?.preferredLanguage || "en");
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

      setProfileMessage("Your profile has been updated.");
    } catch (error) {
      setProfileMessage(
        error instanceof Error
          ? error.message
          : "Unable to update your profile.",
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

      setPasswordMessage("Your password has been changed successfully.");
    } catch (error) {
      setPasswordMessage(
        error instanceof Error
          ? error.message
          : "Unable to change your password.",
      );
    } finally {
      setPasswordSaving(false);
    }
  }

  async function deactivate() {
    if (
      !confirm(
        "Are you sure you want to deactivate your MayaHealth account? You will be signed out and lose access to your care space.",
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
          : "Unable to deactivate your account.",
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
                Personal details
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Keep your personal information and language preference up to
                date.
              </p>
            </div>

            <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block">
              Personal details
            </span>
          </div>

          <form
            onSubmit={saveProfile}
            className="mt-6 grid gap-5 sm:grid-cols-2"
          >
            {/* Full name */}
            <div className="sm:col-span-2">
              <label htmlFor="fullName" className="block text-sm font-medium">
                Full name
              </label>

              <input
                id="fullName"
                name="fullName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
                required
                className="field mt-2 w-full"
              />
            </div>

            {/* Email */}
            <div className="sm:col-span-2">
              <label htmlFor="email" className="block text-sm font-medium">
                Email address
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
                Your email address is used for your MayaHealth account.
              </p>
            </div>

            {/* Language */}
            <div className="sm:col-span-2">
              <label htmlFor="language" className="block text-sm font-medium">
                Preferred language
              </label>

              <select
                id="language"
                name="preferredLanguage"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="field mt-2 w-full"
              >
                <option value="en">English</option>
                <option value="es">Spanish</option>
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
                {profileSaving ? "Saving..." : "Save changes"}
              </button>

              {profileMessage && (
                <p
                  role="status"
                  className={`text-sm font-medium ${
                    profileMessage.toLowerCase().includes("unable")
                      ? "text-destructive"
                      : "text-primary"
                  }`}
                >
                  {profileMessage}
                </p>
              )}
            </div>
          </form>
        </section>

        {/* ============================================================
            SECURITY
        ============================================================ */}
        <section className="surface p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl tracking-tight">Security</h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Choose a strong password to help keep your MayaHealth account
                secure.
              </p>
            </div>

            <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block">
              Change password
            </span>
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
                Current password
              </label>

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
                New password
              </label>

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
                Use at least 8 characters.
              </p>
            </div>

            {/* Update */}
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <button
                type="submit"
                disabled={passwordSaving}
                className="button-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {passwordSaving ? "Updating..." : "Update password"}
              </button>

              {passwordMessage && (
                <p
                  role="status"
                  className={`text-sm font-medium ${
                    passwordMessage.toLowerCase().includes("unable")
                      ? "text-destructive"
                      : "text-primary"
                  }`}
                >
                  {passwordMessage}
                </p>
              )}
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
                Danger zone
              </h2>

              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Deactivating your account will disable access to your MayaHealth
                care space and sign you out. This action should only be used if
                you no longer want to use your account.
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
              {deactivating ? "Deactivating..." : "Deactivate account"}
            </button>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-16 max-w-4xl border-t border-border pt-6 text-xs text-muted-foreground">
        Every change to your account settings is logged. Contact support if you
        notice something unexpected.
      </footer>
    </main>
  );
}
