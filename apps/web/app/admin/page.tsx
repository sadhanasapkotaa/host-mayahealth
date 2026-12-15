"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { OrganizationSummary } from "@mayahealth/types/customer";
import { useLanguage } from "@/components/language/language-provider";
import { apiUrl } from "@/lib/api/url";
import { CampaignEditor } from "@/components/campaign-editor";
import type { CampaignEditorRow } from "@mayahealth/types/campaign";

type StaffSession = {
  accessToken: string;
  refreshToken: string;
  staff: { staffId: string; role: string };
};
const key = "maya_staff_admin_session";
const inputClass =
  "mt-1 block w-full rounded-md border border-border bg-background p-2";

async function request(path: string, token?: string, body?: object) {
  return fetch(apiUrl(path), {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function read<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok)
    throw new Error([data.message ?? response.statusText].flat().join(", "));
  return data as T;
}

export default function AdminDashboard() {
  const { localize: t } = useLanguage();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [directory, setDirectory] = useState<OrganizationSummary[]>([]);
  const [busy, setBusy] = useState(true);
  const restoring = useRef(false);
  const [campaigns, setCampaigns] = useState<CampaignEditorRow[] | null>(null);
  const [error, setError] = useState("");

  function remember(next: StaffSession | null) {
    if (next) sessionStorage.setItem(key, JSON.stringify(next));
    else {
      sessionStorage.removeItem(key);
      setDirectory([]);
      setCampaigns(null);
    }
    setSession(next);
  }

  async function authorized(
    current: StaffSession,
    body?: object,
    path = "/admin/organizations",
  ) {
    const response = await request(path, current.accessToken, body);
    if (response.status !== 401) return response;
    const refreshed = await request("/staff-auth/refresh", undefined, {
      refreshToken: current.refreshToken,
    });
    if (!refreshed.ok) {
      remember(null);
      throw new Error("common:org_sign_in_again");
    }
    const next = await read<StaffSession>(refreshed);
    if (next.staff.role !== "admin") {
      remember(null);
      throw new Error("common:org_admin_required");
    }
    remember(next);
    return request(path, next.accessToken, body);
  }

  async function load(current: StaffSession) {
    setDirectory(await read<OrganizationSummary[]>(await authorized(current)));
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "common:retry_error");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (restoring.current) return;
    restoring.current = true;
    const raw = sessionStorage.getItem(key);
    if (!raw) {
      setBusy(false);
      return;
    }
    void run(async () => {
      const current: StaffSession = JSON.parse(raw);
      remember(current);
      await load(current);
    });
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    void run(async () => {
      if (!session) {
        const current = await read<StaffSession>(
          await request("/staff-auth/login", undefined, data),
        );
        if (current.staff.role !== "admin") {
          await request("/staff-auth/logout", undefined, {
            refreshToken: current.refreshToken,
          });
          throw new Error("common:org_admin_required");
        }
        remember(current);
        await load(current);
      } else {
        const created = await read<OrganizationSummary>(
          await authorized(session, data),
        );
        setDirectory((rows) =>
          [...rows.filter((row) => row.id !== created.id), created].sort(
            (a, b) => a.name.localeCompare(b.name),
          ),
        );
        form.reset();
      }
    });
  }

  function logout() {
    if (!session) return;
    const refreshToken = session.refreshToken;
    remember(null);
    void run(async () => {
      await read(
        await request("/staff-auth/logout", undefined, { refreshToken }),
      );
    });
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">
          {t(session ? "common:organizations" : "common:org_admin_login")}
        </h1>
        {session && (
          <button disabled={busy} onClick={logout}>
            {session.staff.staffId} · {t("common:org_sign_out")}
          </button>
        )}
      </header>
      {error && <p role="alert">{t(error)}</p>}
      <form
        key={session ? "create" : "login"}
        className="panel grid gap-4 p-5"
        onSubmit={submit}
      >
        {session ? (
          <>
            <label>
              {t("common:org_name")}
              <input
                className={inputClass}
                name="name"
                required
                maxLength={120}
              />
            </label>
            <label>
              {t("common:org_manager_id")}
              <input
                className={inputClass}
                name="managerMayaId"
                required
                maxLength={100}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              {t("common:org_staff_id")}
              <input
                className={inputClass}
                name="staffId"
                autoComplete="username"
                required
              />
            </label>
            <label>
              {t("common:org_password")}
              <input
                className={inputClass}
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
          </>
        )}
        <button className="button-primary" disabled={busy}>
          {t(session ? "common:org_create" : "common:org_sign_in")}
        </button>
      </form>
      {session && (
        <section className="panel space-y-3 p-5">
          <div className="flex justify-between">
            <h2>{t("common:org_directory")}</h2>
            <button
              disabled={busy}
              onClick={() => void run(() => load(session))}
            >
              {t("common:refresh")}
            </button>
          </div>
          {directory.map((row) => (
            <p key={row.id}>{row.name}</p>
          ))}
          {!busy && !directory.length && !error && (
            <p>{t("common:org_empty")}</p>
          )}
        </section>
      )}
      {session && (
        <button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setCampaigns(
                await read<CampaignEditorRow[]>(
                  await authorized(session, undefined, "/admin/campaigns"),
                ),
              );
            })
          }
        >
          {campaigns ? "Reload campaigns" : "Manage campaigns"}
        </button>
      )}
      {session && campaigns && (
        <CampaignEditor
          rows={campaigns}
          setRows={setCampaigns}
          busy={busy}
          run={run}
          organizations={directory}
          call={async <T,>(path: string, body?: object) =>
            read<T>(await authorized(session, body, "/admin/campaigns" + path))
          }
        />
      )}
    </main>
  );
}
