import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { RefreshCw, UserPlus, UsersRound } from "lucide-react";
import { useLanguage } from "@/components/language/language-provider";
import styles from "./admin.module.css";

type StaffAccount = {
  staffId: string;
  fullName: string;
  pharmacyId: string;
  pharmacyName: string;
  role: "admin" | "pharmacist";
  isActive: boolean;
  campaignPublisher: boolean;
};

type Props = {
  active: boolean;
  page: "list" | "create" | "edit";
  staffId?: string;
  onSaved: () => void;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  call: <T>(path: string, body?: object, method?: "PATCH") => Promise<T>;
};

const inputClass =
  styles.input + " mt-1 block";

export function StaffManagement({ active, page, staffId, onSaved, busy, run, call }: Props) {
  const { localize: t } = useLanguage();
  const [accounts, setAccounts] = useState<StaffAccount[] | null>(null);
  const editing = page === "edit" ? accounts?.find((account) => account.staffId === staffId) : undefined;
  const started = useRef(false);

  function loadStaff() {
    void run(async () => setAccounts(await call<StaffAccount[]>("")));
  }

  const loadOnFirstOpen = useEffectEvent(loadStaff);
  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    loadOnFirstOpen();
  }, [active]);

  function replaceAccount(saved: StaffAccount) {
    setAccounts((current) =>
      current?.map((account) => account.staffId === saved.staffId ? saved : account) ?? null,
    );
  }

  function setCampaignPublisher(account: StaffAccount, enabled: boolean) {
    void run(async () => {
      const saved = await call<StaffAccount>(
        "/" + encodeURIComponent(account.staffId) + "/campaign-publisher",
        { enabled },
        "PATCH",
      );
      replaceAccount(saved);
    });
  }

  function toggleStaff(account: StaffAccount) {
    void run(async () => {
      const saved = await call<StaffAccount>(
        "/" + encodeURIComponent(account.staffId),
        { pharmacyId: account.pharmacyId, pharmacyName: account.pharmacyName, role: account.role, isActive: !account.isActive },
        "PATCH",
      );
      replaceAccount(saved);
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    void run(async () => {
      if (editing) {
        const saved = await call<StaffAccount>(
          "/" + encodeURIComponent(editing.staffId),
          { ...fields, isActive: fields.isActive === "true" },
          "PATCH",
        );
        replaceAccount(saved);
      } else {
        const created = await call<StaffAccount>("", fields);
        setAccounts((current) => [...(current ?? []), created]);
        form.reset();
      }
      onSaved();
    });
  }

  return (
    <>
      {page === "list" && <section className={styles.card} aria-labelledby="staff-management">
        <div className={styles.cardHeader}>
          <div className="flex items-center gap-3">
            <span className={styles.iconTile}><UsersRound aria-hidden="true" size={18} /></span>
            <h2 id="staff-management" className="text-lg font-bold">{t("common:admin_staff_directory")}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={styles.button} disabled={busy} onClick={loadStaff}>
              <RefreshCw aria-hidden="true" size={15} /> {t("common:refresh")}
            </button>
            <Link href="/admin/staff/create" className={styles.primaryButton}>{t("common:admin_staff_add")}</Link>
          </div>
        </div>
        {accounts?.length ? (
          <ul className="divide-y divide-border">
            {accounts.map((account) => (
              <li key={account.staffId} className="grid gap-3 px-5 py-4">
                <div className="flex items-start gap-3">
                  <span className={styles.iconTile} aria-hidden="true">
                    {account.fullName.trim().slice(0, 1).toLocaleUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-bold">{account.fullName}</p>
                    <p className="break-words text-sm text-muted-foreground">
                      {account.staffId} · {account.pharmacyName}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                  <span className="rounded-full bg-image-surface px-2 py-1">
                    {account.role === "admin" ? "Staff admin" : "Pharmacist"}
                  </span>
                  <span className="rounded-full bg-secondary px-2 py-1">
                    {t(account.isActive ? "common:admin_active" : "common:inactive")}
                  </span>
                  {account.campaignPublisher && (
                    <span className="rounded-full bg-accent-soft px-2 py-1">Campaign publisher</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {account.role === "admin" && (
                    <button
                      type="button"
                      className={styles.button}
                      disabled={busy}
                      aria-label={`${account.campaignPublisher ? "Revoke campaign access from" : "Grant campaign access to"} ${account.fullName}`}
                      onClick={() => setCampaignPublisher(account, !account.campaignPublisher)}
                    >
                      {account.campaignPublisher ? "Revoke campaign access" : "Grant campaign access"}
                    </button>
                  )}
                  <Link className={styles.button} aria-label={`Edit ${account.fullName}`}
                    href={`/admin/staff/${encodeURIComponent(account.staffId)}/edit`}>
                    {t("common:admin_edit")}
                  </Link>
                  <button type="button" className={styles.button} disabled={busy} onClick={() => toggleStaff(account)}>
                    {t(account.isActive ? "common:admin_deactivate" : "common:admin_activate")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className={styles.cardBody + " text-sm text-muted-foreground"}>
            {accounts ? "No staff accounts found." : busy ? "Loading staff…" : "Load the directory to view staff accounts."}
          </p>
        )}
      </section>}
      {page === "edit" && !editing && (
        <p role="status" className={styles.cardBody}>{accounts ? "Staff account not found." : "Loading staff…"}</p>
      )}
      {(page === "create" || editing) && (
        <section className={styles.card + " max-w-2xl"} aria-labelledby="staff-form">
          <div className={styles.cardHeader}>
            <div className="flex items-center gap-3">
              <span className={styles.iconTile}><UserPlus aria-hidden="true" size={18} /></span>
              <h2 id="staff-form" className="break-words text-lg font-bold">
                {editing ? editing.fullName : t("common:admin_staff_add")}
              </h2>
            </div>
          </div>
          <form key={editing?.staffId ?? "create"} onSubmit={submit} className={styles.cardBody + " grid gap-3"}>
            {!editing && (
              <>
                <label>
                  {t("common:org_staff_id")}
                  <input className={inputClass} name="staffId" required maxLength={100} pattern="[a-zA-Z0-9_\x2D]+" />
                </label>
                <label>
                  {t("pharmacist-add-staff:full_name_eeb692")}
                  <input className={inputClass} name="fullName" required minLength={2} maxLength={120} />
                </label>
                <label>
                  Email
                  <input className={inputClass} name="email" type="email" required maxLength={254} />
                </label>
                <label>
                  Initial password
                  <input className={inputClass} name="password" type="password" autoComplete="new-password" required minLength={12} />
                </label>
              </>
            )}
            <label>
              Pharmacy ID
              <input className={inputClass} name="pharmacyId" defaultValue={editing?.pharmacyId} required maxLength={100} pattern="[a-zA-Z0-9_\x2D]+" />
            </label>
            <label>
              Pharmacy name
              <input className={inputClass} name="pharmacyName" defaultValue={editing?.pharmacyName} required maxLength={120} />
            </label>
            <label>
              Role
              <select className={inputClass} name="role" defaultValue={editing?.role ?? "pharmacist"}>
                <option value="pharmacist">Pharmacist</option>
                <option value="admin">Staff admin</option>
              </select>
            </label>
            {editing && (
              <label>
                {t("common:admin_status")}
                <select className={inputClass} name="isActive" defaultValue={String(editing.isActive)}>
                  <option value="true">{t("common:admin_active")}</option>
                  <option value="false">{t("common:inactive")}</option>
                </select>
              </label>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button className={styles.primaryButton} disabled={busy}>
                {editing ? "Save staff changes" : t("pharmacist-add-staff:create_staff_account_0da911")}
              </button>
              <Link href="/admin/staff" className={styles.button}>{t("common:cancel")}</Link>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
