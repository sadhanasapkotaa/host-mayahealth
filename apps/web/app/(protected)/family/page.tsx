"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedValue } from "@/components/language/language-provider";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api/client";

type FamilyMember = {
  _id: string;
  mayaId: string;
  fullName: string;
  email: string;
  relationship?: string;
  phone: string;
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
        err instanceof Error ? err.message : "web-family:unable_to_load_family_members_b98ca8",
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
        err instanceof Error ? err.message : "web-family:unable_to_create_family_member_ebad4e",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex flex-col gap-8">
      <section>
        <p className="eyebrow"><LocalizedValue value="web-family:family_4efb6c" /></p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          <LocalizedValue value="web-family:care_for_the_people_who_matter_831e89" /></h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          <LocalizedValue value="web-family:create_a_linked_maya_id_for_each_person_in_your_family_and_invite_a091f4" /></p>
      </section>

      <LocalizedValue value={error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <LocalizedValue value={error} />
        </div>
      )} />
      <LocalizedValue value={inviteLink && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-medium"><LocalizedValue value="web-family:invitation_created_0002ea" /></p>
          <p className="mt-1 text-muted-foreground">
            <LocalizedValue value="web-family:share_this_secure_invitation_link_with_the_family_member_0fe1d6" /></p>
          <code className="mt-2 block break-all rounded bg-background p-2 text-xs">
            <LocalizedValue value={inviteLink} />
          </code>
        </div>
      )} />

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl"><LocalizedValue value="web-family:your_family_928655" /></h2>
              <p className="mt-1 text-sm text-muted-foreground">
                <LocalizedValue value="web-family:linked_profiles_and_invitation_status_773684" /></p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
              <LocalizedValue value={uiMessage("common:familyCount", { count: members.length })} />
            </span>
          </div>
          <LocalizedValue value={loading ? (
            <div className="rounded-2xl border bg-card p-8 text-sm text-muted-foreground">
              <LocalizedValue value="web-family:loading_family_members_c4d0b1" /></div>
          ) : members.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              <LocalizedValue value="web-family:no_family_members_yet_add_someone_to_create_their_maya_id_f2de7b" /></div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <LocalizedValue value={members.map((member) => (
                <article
                  key={member._id}
                  className="rounded-2xl border bg-card p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium"><LocalizedValue value={member.fullName} /></h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        <LocalizedValue value={member.relationship || "web-family:family_member_9f3720"} />
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${member.familyStatus === "pending" ? "bg-warning-soft text-warning-foreground" : "bg-success-soft text-success"}`}
                    >
                      <LocalizedValue value={member.familyStatus === "pending"
                        ? "web-family:invite_pending_639770"
                        : "web-family:active_a733b8"} />
                    </span>
                  </div>
                  <div className="mt-5 flex flex-col gap-2 border-t pt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground"><LocalizedValue value="web-family:maya_id_cb8975" /></span>
                      <span className="font-mono text-xs"><LocalizedValue value={member.mayaId} /></span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground"><LocalizedValue value="web-family:email_84add5" /></span>
                      <span className="truncate"><LocalizedValue value={member.email} /></span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted-foreground"><LocalizedValue value="web-family:phone_77064d" /></span>
                      <span><LocalizedValue value={member.phone} /></span>
                    </div>
                  </div>
                </article>
              ))} />
            </div>
          )} />
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border bg-card p-6 shadow-sm"
        >
          <h2 className="font-serif text-2xl"><LocalizedValue value="web-family:add_family_member_338662" /></h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-family:we_ll_create_a_maya_id_and_generate_an_invitation_for_them_to_fin_33c7f8" /></p>
          <div className="mt-6 flex flex-col gap-4">
            <LocalizedValue value={(
              [
                ["fullName", "web-family:full_name_eeb692", "text"],
                ["email", "web-family:email_address_c94d31", "email"],
                ["relationship", "common:relationship", "text"],
                ["phone", "common:phone", "tel"],
                ["dateOfBirth", "web-family:date_of_birth_951842", "date"],
              ] as const
            ).map(([key, label, type]) => (
              <label
                key={key}
                className="flex flex-col gap-2 text-sm font-medium"
              >
                <LocalizedValue value={label} />
                <input
                  required={key !== "dateOfBirth"}
                  type={type}
                  value={form[key]}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                  className="h-11 rounded-lg border bg-background px-3 font-normal outline-none ring-offset-background focus:ring-2 focus:ring-ring"
                />
              </label>
            ))} />
            <button
              type="submit"
              disabled={saving}
              className="mt-2 h-11 rounded-lg bg-action px-4 text-sm font-medium text-action-foreground disabled:opacity-60"
            >
              <LocalizedValue value={saving ? "web-family:creating_invitation_bb0441" : "web-family:create_family_maya_id_9dad54"} />
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
