"use client";

import { useEffect, useState } from "react";
import type {
  OrganizationRosterEntry,
  OrganizationSummary,
} from "@mayahealth/types/customer";
import { api } from "@/lib/api/client";
import { useLanguage } from "@/components/language/language-provider";
import { OrganizationMemberImport } from "./organization-member-import";

function Roster({ organization }: { organization: OrganizationSummary }) {
  const { localize: t } = useLanguage();
  const [members, setMembers] = useState<OrganizationRosterEntry[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const path = "/organizations/" + organization.id + "/members";

  async function update(action?: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      if (action) await action();
      setMembers(await api<OrganizationRosterEntry[]>(path));
    } catch (e) {
      setError(e instanceof Error ? e.message : "common:retry_error");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    void api<OrganizationRosterEntry[]>(path, { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) setMembers(rows);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "common:retry_error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [path]);

  return (
    <section className="panel my-4 space-y-4 p-5">
      <h2 className="text-xl font-semibold">
        {organization.name} · {t("common:org_roster")}
      </h2>
      <OrganizationMemberImport organizationId={organization.id} onImported={update} />
      {error && (
        <p role="alert">
          {t(error)}{" "}
          <button disabled={busy} onClick={() => void update()}>
            {t("common:refresh")}
          </button>
        </p>
      )}
      {!busy && !error && !members.length && (
        <p>{t("common:org_empty_roster")}</p>
      )}
      <ul>
        {members.map((member) => (
          <li
            key={member.id}
            className="flex items-center justify-between gap-3 border-t py-2"
          >
            <span>
              {member.name} · {member.mayaId}
            </span>
            <button
              disabled={busy}
              onClick={() =>
                void update(() =>
                  api(path + "/" + member.id, { method: "DELETE" }),
                )
              }
            >
              {t("common:org_remove")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OrganizationRosters() {
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [error, setError] = useState("");
  const { localize: t } = useLanguage();
  useEffect(() => {
    let live = true;
    api<OrganizationSummary[]>("/organizations/managed")
      .then((rows) => {
        if (live) setOrganizations(rows);
      })
      .catch((e) => {
        if (live)
          setError(e instanceof Error ? e.message : "common:retry_error");
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      {error && <p role="alert">{t(error)}</p>}
      {organizations.map((org) => (
        <Roster key={org.id} organization={org} />
      ))}
    </>
  );
}
