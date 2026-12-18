"use client";

import { useEffect, useState } from "react";
import type { OrganizationInvitation } from "@mayahealth/types/customer";
import { useLanguage } from "@/components/language/language-provider";
import { api } from "@/lib/api/client";

export function OrganizationInvitations({ onAccepted }: { onAccepted: () => Promise<void> }) {
  const { localize: t } = useLanguage();
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void api<OrganizationInvitation[]>("/organizations/invitations/mine", { signal: controller.signal })
      .then(setInvitations).catch(() => {
        if (!controller.signal.aborted) setError("common:retry_error");
      });
    return () => controller.abort();
  }, []);

  async function accept(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/organizations/invitations/${id}/accept`, { method: "POST" });
      setInvitations((current) => current.filter((invitation) => invitation.id !== id));
      await onAccepted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "common:retry_error");
    } finally {
      setBusy(false);
    }
  }

  if (!invitations.length && !error) return null;
  return <section className="panel mb-4 max-w-2xl space-y-3 p-5">
    <h2 className="text-xl font-semibold">{t("common:org_invitations")}</h2>
    {invitations.map(({ id, organization }) => <div key={id} className="flex items-center justify-between gap-3">
      <span>{organization.name}</span>
      <button type="button" className="button-primary" disabled={busy} onClick={() => void accept(id)}>
        {t("common:org_invitation_accept")}
      </button>
    </div>)}
    {error && <p role="alert" className="text-destructive">{t(error)}</p>}
  </section>;
}
