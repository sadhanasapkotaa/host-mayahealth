import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import type { OrganizationSummary } from "@mayahealth/types/customer";
import type { CampaignActivityEntry, CampaignAnalysis, CampaignEditorRow, CampaignInput, CampaignPreview } from "@mayahealth/types/campaign";
import { useLanguage } from "@/components/language/language-provider";
import { OrganizationPicker } from "./organization-picker";

const card = "rounded-2xl border border-[#eee8da] bg-white p-5";
const heading = "text-lg font-bold text-[#1f3864]";
const control = "rounded-lg border border-[#eee8da] bg-white px-3 py-2 text-sm";
const textLink = "font-semibold text-[#1f3864] hover:underline";

export function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className={card}>
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className={heading}>{title}</h2>
      {action}
    </div>
    {children}
  </section>;
}

export function Table({ head, rows }: { head: ReactNode[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[38rem] text-left text-sm text-[#1f3864]">
      <thead className="bg-[#f9f6ef]"><tr>{head.map((label, index) =>
        <th key={index} className="px-3 py-2.5 font-semibold">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.key} className="border-b border-[#eee8da] last:border-0">
        {row.cells.map((cell, index) => <td key={index} className="px-3 py-3">{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}


const statuses = ["Draft", "Published", "Upcoming", "Ongoing", "Past", "Paused"] as const;
type Status = typeof statuses[number];
const statusLabel: Record<Status, string> = {
  Draft: "common:admin_draft",
  Published: "common:admin_published",
  Upcoming: "common:admin_upcoming",
  Ongoing: "common:admin_ongoing",
  Past: "common:admin_past",
  Paused: "common:paused",
};
type Call = <T>(path: string, body?: object) => Promise<T>;
type Run = (action: () => Promise<void>) => Promise<void>;

function ActivityValue({ entry }: { entry: CampaignActivityEntry }) {
  const { language } = useLanguage();
  const date = new Intl.DateTimeFormat(language, {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu",
  }).format(new Date(entry.at));
  return <>
    {entry.actor && <span className="block" title={entry.actor.id}>{entry.actor.name || entry.actor.id}</span>}
    <time dateTime={entry.at} className="block text-xs text-muted-foreground">{date}</time>
  </>;
}

export function CampaignActivity({ row }: { row: CampaignEditorRow }) {
  const { localize: t } = useLanguage();
  const entries = [
    ["common:admin_campaign_created_by", row.activity?.created],
    ["common:admin_campaign_updated_by", row.activity?.updated],
    ["common:admin_campaign_published_by", row.activity?.published],
    ["common:admin_campaign_paused_by", row.activity?.paused],
  ] as const;
  if (!entries.some(([, entry]) => entry)) return null;
  return <Card title={t("common:admin_campaign_activity")}>
    <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-4">
      {entries.map(([label, entry]) => entry && <div key={label}>
        <dt className="font-semibold">{t(label)}</dt>
        <dd className="mt-1"><ActivityValue entry={entry} /></dd>
      </div>)}
    </dl>
  </Card>;
}

function byWindow(window: CampaignInput["display"]) {
  const from = new Date(`${window.from}T${window.fromTime ?? "00:00"}:00+05:45`).getTime();
  const through = new Date(`${window.through}T${window.throughTime ?? "00:00"}:00+05:45`).getTime();
  return { from, through: through + (window.throughTime ? 0 : 86400000) };
}

function campaignStatus(row: CampaignEditorRow, at: number): Exclude<Status, "Published"> {
  if (row.status === "draft") return "Draft";
  if (row.status === "paused") return "Paused";
  const schedule = row.liveSchedule ?? row.input;
  const windows = [byWindow(schedule.display), byWindow(schedule.earning)];
  if (windows.some((window) => window.from <= at && at < window.through)) return "Ongoing";
  return windows.some((window) => at < window.from) ? "Upcoming" : "Past";
}

export function CampaignList({ rows, organizations, busy, refresh, assign = false }: {
  rows: CampaignEditorRow[];
  organizations: OrganizationSummary[];
  busy: boolean;
  refresh: () => void;
  assign?: boolean;
}) {
  const { language, localize: t } = useLanguage();
  const [filter, setFilter] = useState<Status | "All">("All");
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const search = query.trim().toLocaleLowerCase(language);
  const organizationNames = new Map(organizations.map((organization) => [organization.id, organization.name]));
  const matches = rows.map((row) => ({ row, status: campaignStatus(row, now) })).filter(({ row, status }) => {
    if (assign && row.draftForm && row.draftForm.step !== "review") return false;
    const statusMatches = filter === "All" || (filter === "Published"
      ? row.status === "published"
      : filter === "Draft" ? row.status === "draft" : status === filter);
    const organizationIds = [...new Set([
      ...row.input.visibility.organizationIds,
      ...(row.input.eligibility?.organizationIds ?? []),
    ])];
    const assignedOrganizations = organizationIds.map((id) => organizationNames.get(id) ?? id);
    const nameMatches = !search || [...Object.values(row.input.title), ...assignedOrganizations]
      .some((value) => value.toLocaleLowerCase(language).includes(search));
    return statusMatches && nameMatches;
  });
  return <Card title={t(assign ? "common:admin_choose_campaign" : "common:admin_campaign_directory")}
    action={<button type="button" onClick={refresh} disabled={busy} aria-label={t("common:refresh")}
      className="rounded-lg p-2 text-[#1f3864] hover:bg-[#f9f6ef] disabled:opacity-50">
      <RefreshCw aria-hidden="true" size={16} />
    </button>}>
    <div className="mb-4 flex flex-wrap gap-2">
      <input className={control + " min-w-44 flex-1"} type="search" value={query}
        aria-label={t("common:admin_campaign_search")} placeholder={t("common:admin_campaign_search")}
        onChange={(event) => setQuery(event.target.value)} />
      <select className={control} value={filter} aria-label={t("common:admin_status")}
        onChange={(event) => setFilter(event.target.value as Status | "All")}>
        <option value="All">{t("common:admin_all_statuses")}</option>
        {statuses.map((status) => <option key={status} value={status}>{t(statusLabel[status])}</option>)}
      </select>
    </div>
    {matches.length ? <Table head={[
      t("common:admin_campaigns"), t("common:organizations"), t("common:admin_status"),
      t("common:admin_campaign_published_by"), "",
    ]}
      rows={matches.map(({ row, status }) => ({
        key: String(row.id),
        cells: [
          <span key="campaign" className="font-semibold">
            {row.input.title[language] || row.input.title[language === "en" ? "ne" : "en"] || t("common:campaign_untitled_draft")}
          </span>,
          <span key="organizations" className="block max-w-56 truncate" title={[...new Set([
            ...row.input.visibility.organizationIds,
            ...(row.input.eligibility?.organizationIds ?? []),
          ])]
            .map((id) => organizationNames.get(id) ?? id).join(", ")}>
            {row.input.visibility.organizationIds.length || row.input.eligibility?.organizationIds.length
              ? [...new Set([...row.input.visibility.organizationIds, ...(row.input.eligibility?.organizationIds ?? [])])]
                .map((id) => organizationNames.get(id) ?? id).join(", ")
              : t("common:admin_no_org_filter")}
          </span>,
          <span key="status">{t(statusLabel[status])}{row.hasDraft && row.status !== "draft" &&
            <span className="block text-xs text-muted-foreground">Unpublished changes</span>}</span>,
          row.activity?.published ? <ActivityValue key="published" entry={row.activity.published} /> : "—",
          <div key="actions" className="flex flex-wrap justify-end gap-x-4 gap-y-2 whitespace-nowrap">
            {!assign && <Link className={textLink} href={`/admin/campaigns/${row.id}/edit`}>
              {t(row.draftForm && row.draftForm.step !== "review" ? "common:campaign_resume_draft" : "common:admin_edit")}
            </Link>}
            {(!row.draftForm || row.draftForm.step === "review") &&
              <Link className={textLink} href={`/admin/campaigns/${row.id}/assign`}>{t("common:admin_assign_organizations")}</Link>}
            {!assign && (row.revision > 0 || !row.draftForm || row.draftForm.step === "review") &&
              <Link className={textLink} href={`/admin/campaigns/${row.id}/analysis`}>{t("common:admin_campaign_analysis")}</Link>}
          </div>,
        ],
      }))} /> : <p role="status" className="py-4 text-sm text-muted-foreground">
      {rows.length ? "No campaigns match these filters." : "No campaigns yet."}
    </p>}
  </Card>;
}
export function CampaignAssignment({ row, organizations, busy, run, call, onSaved }: {
  row: CampaignEditorRow;
  organizations: OrganizationSummary[];
  busy: boolean;
  run: Run;
  call: Call;
  onSaved: (saved: CampaignEditorRow) => void;
}) {
  const { language, localize: t } = useLanguage();
  if (row.draftForm && row.draftForm.step !== "review") {
    return <Link className={textLink} href={`/admin/campaigns/${row.id}/edit`}>{t("common:campaign_resume_draft")}</Link>;
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const organizationIds = data.getAll("organizationIds").map(String);
    void run(async () => {
      const saved = await call<CampaignEditorRow>(`/admin/campaigns/${row.id}/draft`, {
        version: row.version,
        input: { ...row.input, visibility: { ...row.input.visibility, organizationIds } },
      });
      onSaved(saved);
    });
  }
  return <Card title={row.input.title[language]}>
    <form className="grid gap-4" onSubmit={save}>
      <p className="text-sm text-muted-foreground">
        Save the visibility audience as a draft. {row.input.eligibility
          ? "This campaign has a separate earning audience. Edit the campaign to change it."
          : "The earning audience follows this selection."}
      </p>
      <fieldset disabled={busy}>
        <OrganizationPicker name="organizationIds" organizations={organizations} initial={row.input.visibility.organizationIds} />
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <button className="rounded-lg bg-[#e2a935] px-4 py-2 font-semibold text-[#1f3864] disabled:opacity-50" disabled={busy}>
          Save assignment draft
        </button>
        <Link className="rounded-lg border border-[#eee8da] px-4 py-2 font-semibold text-[#1f3864]" href="/admin/campaigns/assign">Cancel</Link>
      </div>
    </form>
  </Card>;
}
export function CampaignAnalysisPage({ row, busy, run, call }: {
  row: CampaignEditorRow; busy: boolean; run: Run; call: Call;
}) {
  const { language, localize: t } = useLanguage();
  const [analysis, setAnalysis] = useState<CampaignAnalysis>();
  const [preview, setPreview] = useState<CampaignPreview>();
  const started = useRef(false);
  function reload() {
    void run(async () => setAnalysis(await call<CampaignAnalysis>(`/admin/campaigns/${row.id}/analysis`)));
  }
  const initialLoad = useEffectEvent(reload);
  useEffect(() => {
    if (busy || started.current) return;
    started.current = true;
    initialLoad();
  }, [busy]);
  const format = new Intl.NumberFormat(language);
  const formatDate = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" });
  const metrics = analysis && [
    ["common:admin_reach", analysis.membersReached],
    ["common:admin_deliveries", analysis.offerDeliveries],
    ["common:admin_redemptions", analysis.voucherRedemptions],
    ["common:admin_link_claims", analysis.linkClaims],
  ] as const;
  return <div className="grid gap-5">
    <Card title={row.input.title[language]} action={<button className="rounded-lg border border-[#eee8da] px-3 py-2 text-sm font-semibold text-[#1f3864] hover:bg-[#f9f6ef]"
      type="button" disabled={busy} onClick={reload}><RefreshCw aria-hidden="true" className="mr-2 inline" size={15} />Refresh analysis</button>}>
      <div className="grid gap-5">
        <p className="text-sm text-muted-foreground">
          Reach counts unique signed-in members whose offers feed included this campaign since tracking began.
        </p>
        {metrics ? <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(([label, value]) => <div key={label} className="rounded-xl border border-[#eee8da] bg-[#f9f6ef] p-4">
            <dt className="text-sm font-semibold text-[#1f3864]">{t(label)}</dt>
            <dd className="mt-2 text-2xl font-bold tabular-nums text-[#1f3864]">{format.format(value)}</dd>
          </div>)}
        </dl> : <p role="status" className="text-sm text-muted-foreground">{busy ? "Loading analysis…" : "Analysis is unavailable."}</p>}
        {analysis?.firstDelivery && analysis.lastDelivery && <p className="text-sm text-muted-foreground">
          Recorded from {formatDate.format(new Date(analysis.firstDelivery))} through {formatDate.format(new Date(analysis.lastDelivery))} (Nepal time).
        </p>}
      </div>
    </Card>
    <CampaignActivity row={row} />
    {(!row.draftForm || row.draftForm.step === "review") && <Card title="Audience estimate">
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">Checks the latest campaign settings against current membership and eligibility.</p>
        <button className="justify-self-start rounded-lg border border-[#eee8da] px-3 py-2 text-sm font-semibold text-[#1f3864] hover:bg-[#f9f6ef]"
          type="button" disabled={busy}
          onClick={() => void run(async () => setPreview(await call<CampaignPreview>(`/admin/campaigns/${row.id}/preview`, {
            version: row.version, eligiblePaisa: 0, paidPaisa: 0,
          })))}>
          Estimate current audience
        </button>
        {preview && <p role="status" className="text-sm font-semibold text-[#1f3864]">
          {format.format(preview.visible)} can see this offer. {format.format(preview.eligible)} meet the earning requirements.
        </p>}
      </div>
    </Card>}
  </div>;
}
