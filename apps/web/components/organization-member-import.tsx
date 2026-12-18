"use client";

import { useEffect, useRef, useState } from "react";
import {
  ORGANIZATION_IMPORT_LIMIT,
  type OrganizationImportResult,
  type OrganizationImportRow,
  type PendingOrganizationInvitation,
} from "@mayahealth/types/customer";
import { api } from "@/lib/api/client";
import { useLanguage } from "@/components/language/language-provider";

const labels = {
  ready_member: "common:org_import_ready_member", ready_invite: "common:org_import_ready_invite",
  added: "common:org_import_added", invited: "common:org_import_pending", already_invited: "common:org_import_already_invited",
  already_member: "common:org_import_already_member", invalid: "common:org_import_invalid",
  duplicate: "common:org_import_duplicate", no_match: "common:org_import_no_match",
  verification_required: "common:org_import_verification_required",
} satisfies Record<OrganizationImportResult["status"], string>;
const readyToImport = ({ status }: OrganizationImportResult) => status === "ready_member" || status === "ready_invite";

function sheetRows(grid: unknown[][]): OrganizationImportRow[] {
  const [header, ...records] = grid;
  const columns = header?.map((value) => String(value ?? "").trim().toLowerCase()) ?? [];
  const maya = columns.indexOf("maya_id");
  const phone = columns.indexOf("phone_number");
  if (maya < 0 && phone < 0) throw new Error("common:org_import_headers");
  return records.flatMap((record) => {
    const mayaId = String(record[maya] ?? "").trim();
    const number = String(record[phone] ?? "").trim();
    return mayaId || number ? [{ mayaId, phone: number }] : [];
  });
}

async function fileRows(file: File) {
  if (file.size > 1024 * 1024) throw new Error("common:org_import_file_limit");
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    return sheetRows(await readSheet(file));
  }
  if (!/\.csv$/i.test(file.name)) throw new Error("common:org_import_file_type");
  const grid = (await file.text()).replace(/^\uFEFF/, "").trim().split(/\r?\n/)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"(.*)"$/, "$1")));
  return sheetRows(grid);
}

export function OrganizationMemberImport({ organizationId, onImported }: {
  organizationId: string;
  onImported: () => Promise<void>;
}) {
  const { localize: t } = useLanguage();
  const [paste, setPaste] = useState("");
  const [file, setFile] = useState<File>();
  const fileInput = useRef<HTMLInputElement>(null);
  const [review, setReview] = useState<{ rows: OrganizationImportRow[]; results: OrganizationImportResult[]; committed: boolean }>();
  const [pending, setPending] = useState<PendingOrganizationInvitation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = `/organizations/${organizationId}`;

  useEffect(() => {
    const controller = new AbortController();
    void api<PendingOrganizationInvitation[]>(`${base}/invitations`, { signal: controller.signal })
      .then(setPending).catch(() => {
        if (!controller.signal.aborted) setError("common:retry_error");
      });
    return () => controller.abort();
  }, [base]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "common:retry_error");
    } finally {
      setBusy(false);
    }
  }

  async function submit(commit: boolean) {
    const rows = commit ? review?.rows : file ? await fileRows(file) : paste.split(/[\n,;]/)
      .map((value) => value.trim()).filter(Boolean)
      .map((value) => /^\+?[\d\s-]+$/.test(value) ? { phone: value } : { mayaId: value });
    if (!rows?.length || rows.length > ORGANIZATION_IMPORT_LIMIT) throw new Error("common:org_import_row_limit");
    const approved = commit ? review?.results.filter(readyToImport) : undefined;
    const selected = approved ? approved.map(({ row }) => rows[row - 1]) : rows;
    const response = await api<OrganizationImportResult[]>(`${base}/member-import${commit ? "" : "/preview"}`, {
      method: "POST", body: JSON.stringify({ rows: selected }),
    });
    const changed = new Map(approved?.map(({ row }, index) => [row, response[index].status]));
    const results = approved && review
      ? review.results.map((result) => ({ ...result, status: changed.get(result.row) ?? result.status }))
      : response;
    setReview({ rows, results, committed: commit });
    if (commit) {
      const [invitations] = await Promise.all([api<PendingOrganizationInvitation[]>(`${base}/invitations`), onImported()]);
      setPending(invitations);
    }
  }

  const ready = review?.results.some(readyToImport);
  const counts = new Map<OrganizationImportResult["status"], number>();
  for (const { status } of review?.results ?? []) counts.set(status, (counts.get(status) ?? 0) + 1);
  return <div className="space-y-4">
    <details className="rounded-lg border p-4">
      <summary className="cursor-pointer font-semibold">{t("common:org_import_title")}</summary>
      <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void run(() => submit(false)); }}>
        <label>{t("common:org_import_paste")}
          <textarea rows={4} className="field mt-1 block" value={paste} disabled={busy || !!file}
            onChange={(event) => { setPaste(event.target.value); setReview(undefined); }} />
        </label>
        <label>{t("common:org_import_file")}
          <input ref={fileInput} type="file" accept=".xlsx,.csv" className="mt-1 block" disabled={busy}
            onChange={(event) => { setFile(event.target.files?.[0]); setReview(undefined); }} />
        </label>
        {file && <button type="button" className="justify-self-start underline" disabled={busy}
          onClick={() => {
            if (fileInput.current) fileInput.current.value = "";
            setFile(undefined);
            setReview(undefined);
          }}>{t("common:org_import_clear_file")}</button>}
        <a className="justify-self-start underline" download="organization-members.csv"
          href="data:text/csv;charset=utf-8,maya_id%2Cphone_number%0A">{t("common:org_import_template")}</a>
        <button className="button-primary justify-self-start" disabled={busy || (!file && !paste.trim())}>
          {t("common:org_import_review")}
        </button>
      </form>
      {review && <div className="mt-4 grid gap-3">
        <p role="status" className="text-sm font-semibold">
          {[...counts].map(([status, count]) => `${count} · ${t(labels[status])}`).join(" / ")}
        </p>
        <ol className="max-h-56 list-decimal overflow-y-auto pl-6 text-sm" aria-label={t("common:org_import_results")}>
          {review.results.map(({ row, status }) => <li key={row} value={row}>{t(labels[status])}</li>)}
        </ol>
        {!review.committed && ready && <button className="button-primary justify-self-start" disabled={busy}
          onClick={() => void run(() => submit(true))}>{t("common:org_import_confirm")}</button>}
      </div>}
    </details>
    {pending.length > 0 && <div className="space-y-2">
      <h3 className="font-semibold">{t("common:org_import_pending")}</h3>
      <p className="text-sm text-muted-foreground">{t("common:org_import_invite_help")}</p>
      {pending.map(({ id, phone, expiresAt }) => <div key={id} className="flex flex-wrap items-center gap-3 text-sm">
        <span>{phone}</span>
        <time dateTime={expiresAt}>{new Date(expiresAt).toLocaleDateString()}</time>
        <button type="button" className="text-destructive underline" disabled={busy} onClick={() => void run(async () => {
          await api(`${base}/invitations/${id}`, { method: "DELETE" });
          setPending((current) => current.filter((row) => row.id !== id));
        })}>{t("common:org_import_revoke")}</button>
      </div>)}
    </div>}
    {error && <p role="alert" className="text-destructive">{t(error)}</p>}
  </div>;
}
