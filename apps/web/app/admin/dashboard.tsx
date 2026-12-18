"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, ChevronDown, LogOut, Megaphone, Plus, RefreshCw, Search, ShieldCheck, UsersRound } from "lucide-react";
import type { OrganizationSummary } from "@mayahealth/types/customer";
import type { CampaignEditorRow } from "@mayahealth/types/campaign";
import { BrandLogo } from "@/components/brand-logo";
import { CampaignEditor } from "@/components/campaign-editor";
import { useLanguage } from "@/components/language/language-provider";
import { apiUrl } from "@/lib/api/url";
import { OrganizationForm } from "./organization-form";
import { StaffManagement } from "./staff-management";
import { adminRoute } from "./admin-routes";
import { CampaignActivity, CampaignAnalysisPage, CampaignAssignment, CampaignList } from "./campaign-pages";
import styles from "./admin.module.css";

type StaffSession = {
  accessToken: string;
  refreshToken: string;
  staff: { staffId: string; role: string };
};

const sessionKey = "maya_staff_admin_session";
const navigation = [
  { id: "organizations", label: "common:organizations", icon: Building2, links: [
    { page: "", label: "common:admin_org_list" }, { page: "/create", label: "common:org_create" },
  ] },
  { id: "campaigns", label: "common:admin_campaigns", icon: Megaphone, links: [
    { page: "", label: "common:admin_campaign_list" }, { page: "/create", label: "common:admin_campaign_create" }, { page: "/assign", label: "common:admin_campaign_assign" },
  ] },
  { id: "staff", label: "common:admin_staff", icon: UsersRound, links: [
    { page: "", label: "common:admin_staff_directory" }, { page: "/create", label: "common:admin_staff_add" },
  ] },
] as const;
type View = (typeof navigation)[number]["id"];
type AdminOrganization = OrganizationSummary & { isActive: boolean };
const headings = {
  organizations: { list: "common:organizations", create: "common:org_create" },
  campaigns: { list: "common:admin_campaigns", create: "common:admin_campaign_create", assign: "common:admin_campaign_assign", edit: "common:admin_campaign_edit", analysis: "common:admin_campaign_analysis" },
  staff: { list: "common:admin_staff", create: "common:admin_staff_add", edit: "common:admin_staff_edit" },
} as const;

function canAccessDashboard(role: string) {
  return role === "admin" || role === "superadmin";
}

async function request(path: string, token?: string, body?: object, method?: "PATCH") {
  return fetch(apiUrl(path), {
    method: method ?? (body ? "POST" : "GET"),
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

export default function AdminDashboard({ children }: { children: ReactNode }) {
  const { localize: t, language, setLanguage } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const route = adminRoute(pathname.split("/").slice(2)) ?? { area: "organizations", page: "list" };
  const [session, setSession] = useState<StaffSession | null>(null);
  const currentSession = useRef<StaffSession | null>(null);
  const [menu, setMenu] = useState<View | null>(null);
  const [directory, setDirectory] = useState<AdminOrganization[]>([]);
  const [query, setQuery] = useState("");
  const [campaigns, setCampaigns] = useState<CampaignEditorRow[] | null>(null);
  const requestedCampaigns = useRef(false);
  const [busy, setBusy] = useState(true);
  const working = useRef(false);
  const restoring = useRef(false);
  const [error, setError] = useState("");
  const superadmin = session?.staff.role === "superadmin";
  const view = route.area;
  const title = route.area === "campaigns" ? headings.campaigns[route.page] :
    route.area === "staff" ? headings.staff[route.page] : headings.organizations[route.page];
  const campaignId = route.area === "campaigns" ? route.id : undefined;
  const activeCampaign = campaigns?.find((campaign) => campaign.id === campaignId);
  const activeOrganizations = directory.filter((organization) => organization.isActive);
  const search = query.trim().toLowerCase();
  const visibleOrganizations = directory.filter((row) =>
    row.name.toLowerCase().includes(search) || row.id.toLowerCase().includes(search),
  );

  function remember(next: StaffSession | null) {
    currentSession.current = next;
    if (next) sessionStorage.setItem(sessionKey, JSON.stringify(next));
    else {
      sessionStorage.removeItem(sessionKey);
      setDirectory([]);
      setQuery("");
      setCampaigns(null);
      requestedCampaigns.current = false;
      setMenu(null);
    }
    setSession(next);
  }

  async function call<T>(path: string, body?: object, method?: "PATCH"): Promise<T> {
    const current = currentSession.current;
    if (!current) throw new Error("common:org_sign_in_again");

    const response = await request(path, current.accessToken, body, method);
    if (response.status !== 401) return read<T>(response);
    const failure = await response.clone().json().catch(() => null);
    const sessionErrors = ["Unauthorized", "Staff access revoked", "Invalid staff token"];
    if (failure?.message && !sessionErrors.includes(failure.message)) return read<T>(response);

    const refreshed = await request("/staff-auth/refresh", undefined, {
      refreshToken: current.refreshToken,
    });
    if (!refreshed.ok) {
      remember(null);
      throw new Error("common:org_sign_in_again");
    }
    const next = await read<StaffSession>(refreshed);
    if (!canAccessDashboard(next.staff.role)) {
      remember(null);
      throw new Error("common:org_admin_required");
    }
    remember(next);
    return read<T>(await request(path, next.accessToken, body, method));
  }

  async function loadOrganizations() {
    setDirectory(await call<AdminOrganization[]>("/admin/organizations?includeInactive=true"));
  }

  async function loadCampaigns() {
    setCampaigns(await call<CampaignEditorRow[]>("/admin/campaigns"));
  }

  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "common:retry_error");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const loadCampaignsOnEntry = useEffectEvent(() => {
    if (requestedCampaigns.current) return;
    requestedCampaigns.current = true;
    void run(loadCampaigns);
  });

  useEffect(() => {
    if (session && view === "campaigns" && !busy) loadCampaignsOnEntry();
  }, [session, view, busy]);

  const restoreSession = useEffectEvent(() => {
    const raw = sessionStorage.getItem(sessionKey);
    if (!raw) {
      setBusy(false);
      return;
    }
    void run(async () => {
      let stored: StaffSession;
      try {
        stored = JSON.parse(raw);
        if (!stored.accessToken || !stored.refreshToken || !canAccessDashboard(stored.staff.role))
          throw new Error();
      } catch {
        remember(null);
        return;
      }
      remember(stored);
      await loadOrganizations();
    });
  });

  useEffect(() => {
    if (restoring.current) return;
    restoring.current = true;
    queueMicrotask(() => restoreSession());
  }, []);

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      const current = await read<StaffSession>(await request("/staff-auth/login", undefined, data));
      if (!canAccessDashboard(current.staff.role)) {
        await request("/staff-auth/logout", undefined, { refreshToken: current.refreshToken });
        throw new Error("common:org_admin_required");
      }
      remember(current);
      await loadOrganizations();
    });
  }

  function signOut() {
    const refreshToken = currentSession.current?.refreshToken;
    if (!refreshToken) return;
    remember(null);
    void run(async () => {
      await read(await request("/staff-auth/logout", undefined, { refreshToken }));
    });
  }

  function replaceOrganization(organization: AdminOrganization) {
    setDirectory((rows) =>
      [...rows.filter((row) => row.id !== organization.id), organization].sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  function toggleOrganization(organization: AdminOrganization) {
    void run(async () => {
      const saved = await call<AdminOrganization>(`/admin/organizations/${organization.id}/status`, {
        isActive: !organization.isActive,
      }, "PATCH");
      replaceOrganization(saved);
    });
  }

  if (!session) {
    return (
      <main className={styles.login}>
        <div className="w-full max-w-md">
          <BrandLogo compact className="mx-auto mb-8 h-auto" />
          <form className={styles.card + " grid gap-5 p-6 sm:p-8"} onSubmit={signIn}>
            <div className="grid gap-3">
              <div className={styles.iconTile}><ShieldCheck aria-hidden="true" size={20} /></div>
              <h1 className="text-3xl font-bold tracking-tight">{t("common:org_admin_login")}</h1>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
            <label className="grid gap-1.5 text-sm font-semibold">
              {t("common:org_staff_id")}
              <input className={styles.input} name="staffId" autoComplete="username" required />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              {t("common:org_password")}
              <input className={styles.input} name="password" type="password" autoComplete="current-password" required />
            </label>
            <button className={styles.primaryButton + " mt-1"} disabled={busy}>
              {t("common:org_sign_in")}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className={styles.shell}>
      {children}
      <aside className={styles.sidebar}>
        <BrandLogo inverse compact className="ml-2 h-auto w-36" />
        <nav className={styles.navigation} aria-label="Administration">
          {navigation.filter((item) => item.id !== "staff" || superadmin).map(({ id, label, icon: Icon, links }) => (
            <div key={id} className="min-w-0">
              <button type="button" data-current={view === id} aria-expanded={menu === id}
                onClick={() => setMenu((current) => current === id ? null : id)}
                className={styles.navButton + " w-full"}>
                <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                <span className="flex-1">{t(label)}</span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
              </button>
              {menu === id && <ul className={styles.subnav}>
                {links.map(({ page, label: linkLabel }) => {
                  const href = `/admin/${id}${page}`;
                  const current = pathname === href || (pathname === "/admin" && href === "/admin/organizations");
                  return <li key={page}><Link href={href} aria-current={current ? "page" : undefined}
                    onClick={() => { setError(""); setMenu(null); }}>{t(linkLabel)}</Link></li>;
                })}
              </ul>}
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className={styles.topbar}>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck aria-hidden="true" size={17} />
            {t(superadmin ? "common:admin_dashboard" : "common:admin_staff_dashboard")}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <div className="language-toggle" role="group" aria-label={t("common:appLanguage")}>
              <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>
                {t("common:englishShort")}
              </button>
              <button type="button" aria-pressed={language === "ne"} onClick={() => setLanguage("ne")}>
                {t("common:nepali")}
              </button>
            </div>
            <span className="break-all text-sm font-semibold text-muted-foreground">{session.staff.staffId}</span>
            <button className={styles.button + " shrink-0"} type="button" disabled={busy} onClick={signOut}>
              <LogOut aria-hidden="true" size={15} /> {t("common:org_sign_out")}
            </button>
          </div>
        </header>
        <main className={styles.content + " space-y-5"}>
          <header className={styles.hero}>
            <div>
              <h1>{t(title)}</h1>
            </div>
            {route.area === "organizations" && route.page === "list" && (
              <Link href="/admin/organizations/create" className={styles.primaryButton}>
                <Plus aria-hidden="true" size={17} /> {t("common:org_create")}
              </Link>
            )}
          </header>
          {error && (
            <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {t(error)}
            </p>
          )}
          {route.area === "organizations" && route.page === "list" && (
              <section className={styles.card} aria-labelledby="organization-directory">
                <div className={styles.cardHeader}>
                  <div className="flex items-center gap-3">
                    <span className={styles.iconTile}><Building2 aria-hidden="true" size={19} /></span>
                    <h2 id="organization-directory" className="text-lg font-bold">{t("common:org_directory")}</h2>
                  </div>
                  <button className={styles.button} type="button" disabled={busy} onClick={() => void run(loadOrganizations)}>
                    <RefreshCw aria-hidden="true" size={15} /> {t("common:refresh")}
                  </button>
                </div>
                <div className={styles.cardBody}>
                  <label className="relative block">
                    <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input className={styles.input + " " + styles.searchInput}
                      type="search" aria-label={t("common:admin_org_search")} placeholder={t("common:admin_org_search")}
                      value={query} onChange={(event) => setQuery(event.target.value)} />
                  </label>
                </div>
                {visibleOrganizations.length ? (
                  <>
                    <div className="flex justify-between gap-4 border-y border-border bg-secondary px-5 py-2.5 text-xs font-semibold text-muted-foreground">
                      <span>{t("common:org_name")}</span>
                      <span className="hidden sm:block">{t("common:admin_status")}</span>
                    </div>
                    <ul className="divide-y divide-border">
                      {visibleOrganizations.map((row) => (
                        <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                          <div className="min-w-0">
                            <p className="break-words font-semibold">{row.name}</p>
                            <p className="break-all font-mono text-xs text-muted-foreground">{row.id}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="rounded-full bg-image-surface px-2 py-1 text-xs font-semibold">
                              {t(row.isActive ? "common:admin_active" : "common:inactive")}
                            </span>
                            {superadmin && <button className={styles.button} type="button" disabled={busy}
                              onClick={() => toggleOrganization(row)}>
                              {t(row.isActive ? "common:admin_deactivate" : "common:admin_activate")}
                            </button>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p role="status" className="border-t border-border px-5 py-8 text-center text-sm text-muted-foreground">
                    {busy ? "Loading organizations…" : search ? "No organizations match your search." : t("common:org_empty")}
                  </p>
                )}
              </section>
          )}
          {route.area === "organizations" && route.page === "create" && (
            <div className="max-w-2xl">
              <OrganizationForm
                key={session.staff.staffId + ":" + session.staff.role}
                busy={busy} superadmin={superadmin} run={run} call={call}
                onCreated={(created) => {
                  setQuery("");
                  replaceOrganization({ ...created, isActive: true });
                  router.push("/admin/organizations");
                }}
              />
            </div>
          )}
          {route.area === "campaigns" && campaigns === null && (
            <div className={styles.card + " " + styles.cardBody}>
              {busy ? <p role="status">Loading campaigns…</p> :
                <button className={styles.button} type="button" onClick={() => void run(loadCampaigns)}>Load campaigns</button>}
            </div>
          )}
          {route.area === "campaigns" && campaigns !== null && (
              campaignId && !activeCampaign ? <p role="status">Campaign not found.</p> :
                route.page === "list" || (route.page === "assign" && !activeCampaign) ? (
                  <CampaignList rows={campaigns} organizations={directory} busy={busy}
                    refresh={() => void run(loadCampaigns)} assign={route.page === "assign"} />
                ) : route.page === "analysis" && activeCampaign ? (
                  <CampaignAnalysisPage key={activeCampaign.id} row={activeCampaign} busy={busy} run={run} call={call} />
                ) : route.page === "assign" && activeCampaign ? (
                  <CampaignAssignment key={activeCampaign.id + ":" + activeCampaign.version} row={activeCampaign}
                    organizations={activeOrganizations} busy={busy} run={run} call={call}
                    onSaved={(saved) => {
                      setCampaigns((rows) => [saved, ...(rows ?? []).filter((row) => row.id !== saved.id)]);
                      router.push(`/admin/campaigns/${saved.id}/edit`);
                    }} />
                ) : (
                  <div className="grid gap-5">
                    {activeCampaign && <CampaignActivity row={activeCampaign} />}
                    <CampaignEditor key={campaignId ?? "new"} row={activeCampaign} rows={campaigns} setRows={setCampaigns}
                      busy={busy} run={run} organizations={activeOrganizations}
                      onSaved={(id) => { if (route.page === "create") router.replace(`/admin/campaigns/${id}/edit`); }}
                      call={(path, body) => call("/admin/campaigns" + path, body)}
                    />
                  </div>
                )
          )}
          {superadmin && (
            <div hidden={view !== "staff"}>
              <StaffManagement key={session.staff.staffId} active={view === "staff"}
                page={route.area === "staff" ? route.page : "list"} staffId={route.area === "staff" ? route.id : undefined}
                onSaved={() => router.push("/admin/staff")} busy={busy} run={run}
                call={(path, body, method) => call("/staff-auth/managed-staff" + path, body, method)}
              />
            </div>
          )}
          {!superadmin && view === "staff" && <p role="alert">{t("common:org_admin_required")}</p>}
        </main>
      </div>
    </div>
  );
}
