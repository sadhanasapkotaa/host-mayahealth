"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api/client";

type FamilyMember = {
  _id: string;
  mayaId: string;
  fullName: string;
  email: string;
  relationship?: string;
  phone?: string;
  dateOfBirth?: string;
  familyStatus: "active" | "pending";
};

type InviteResponse = FamilyMember & { inviteToken?: string };

export default function FamilyPage() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    relationship: "",
    phone: "",
    dateOfBirth: "",
  });

  async function loadFamily() {
    try {
      setMembers(await api<FamilyMember[]>("/members/family"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load family members",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadFamily();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setInviteLink("");
    try {
      const created = await api<InviteResponse>("/members/family", {
        method: "POST",
        body: JSON.stringify(form),
      });
      const token = created.inviteToken;
      if (token && typeof window !== "undefined")
        setInviteLink(`${window.location.origin}/family/accept?token=${token}`);
      setForm({
        fullName: "",
        email: "",
        relationship: "",
        phone: "",
        dateOfBirth: "",
      });
      await loadFamily();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create family member",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex flex-col gap-8">
      <section>
        <p className="eyebrow">Family</p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          Care for the people who matter
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Create a linked Maya ID for each person in your family and invite them
          to complete their own account.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}
      {inviteLink && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-medium">Invitation created</p>
          <p className="mt-1 text-muted-foreground">
            Share this secure invitation link with the family member:
          </p>
          <code className="mt-2 block break-all rounded bg-background p-2 text-xs">
            {inviteLink}
          </code>
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl">Your family</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Linked profiles and invitation status.
              </p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
              {members.length} {members.length === 1 ? "member" : "members"}
            </span>
          </div>
          {loading ? (
            <div className="rounded-2xl border bg-card p-8 text-sm text-muted-foreground">
              Loading family members...
            </div>
          ) : members.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              No family members yet. Add someone to create their Maya ID.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {members.map((member) => (
                <article
                  key={member._id}
                  className="rounded-2xl border bg-card p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium">{member.fullName}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {member.relationship || "Family member"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${member.familyStatus === "pending" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}
                    >
                      {member.familyStatus === "pending"
                        ? "Invite pending"
                        : "Active"}
                    </span>
                  </div>
                  <div className="mt-5 flex flex-col gap-2 border-t pt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Maya ID</span>
                      <span className="font-mono text-xs">{member.mayaId}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground">Email</span>
                      <span className="truncate">{member.email}</span>
                    </div>
                    {member.phone && (
                      <div className="flex justify-between gap-3">
                        <span className="text-muted-foreground">Phone</span>
                        <span>{member.phone}</span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border bg-card p-6 shadow-sm"
        >
          <h2 className="font-serif text-2xl">Add family member</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            We&apos;ll create a Maya ID and generate an invitation for them to
            finish setting up access.
          </p>
          <div className="mt-6 flex flex-col gap-4">
            {(
              [
                ["fullName", "Full name", "text"],
                ["email", "Email address", "email"],
                ["relationship", "Relationship", "text"],
                ["phone", "Phone (optional)", "tel"],
                ["dateOfBirth", "Date of birth", "date"],
              ] as const
            ).map(([key, label, type]) => (
              <label
                key={key}
                className="flex flex-col gap-2 text-sm font-medium"
              >
                {label}
                <input
                  required={key !== "phone" && key !== "dateOfBirth"}
                  type={type}
                  value={form[key]}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                  className="h-11 rounded-lg border bg-background px-3 font-normal outline-none ring-offset-background focus:ring-2 focus:ring-ring"
                />
              </label>
            ))}
            <button
              type="submit"
              disabled={saving}
              className="mt-2 h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              {saving ? "Creating invitation..." : "Create family Maya ID"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
