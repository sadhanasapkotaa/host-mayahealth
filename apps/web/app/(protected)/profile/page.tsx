"use client";
import { useState } from "react";
import { api } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";
export default function ProfilePage() {
  const member = getMember() as Member | null;
  const [name, setName] = useState(member?.fullName || "");
  const [language, setLanguage] = useState(member?.preferredLanguage || "en");
  const [saved, setSaved] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = await api<Member>("/members/me", {
      method: "PATCH",
      body: JSON.stringify({ fullName: name, preferredLanguage: language }),
    });
    updateStoredMember({
      ...member,
      ...next,
      fullName: name,
      preferredLanguage: language,
    } as Member);
    setSaved(true);
  }
  return (
    <>
      <div className="mb-8">
        <p className="eyebrow">My profile</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight">
          Your details
        </h1>
        <p className="mt-3 text-muted-foreground">
          Keep your personal information up to date.
        </p>
      </div>
      <form onSubmit={submit} className="panel max-w-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-5">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Full name
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
            <select
              className="field"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
            </select>
          </label>
          <div className="flex items-center gap-4">
            <button className="button-primary" type="submit">
              Save changes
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
