import { useState } from "react";
import { Check, Search, X } from "lucide-react";
import type { OrganizationSummary } from "@mayahealth/types/customer";
import { useLanguage } from "@/components/language/language-provider";
import styles from "./admin.module.css";

const maxOrganizations = 500;

export function OrganizationPicker({
  name,
  organizations,
  initial = [],
  onChange,
}: {
  name: string;
  organizations: OrganizationSummary[];
  initial?: string[];
  onChange?: () => void;
}) {
  const { localize: t } = useLanguage();
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const byId = new Map(organizations.map((organization) => [organization.id, organization]));
  const matches = query.trim()
    ? organizations.filter(({ name }) => name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    : [];

  function update(ids: string[]) {
    setSelected(ids);
    onChange?.();
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-bold">{t("common:admin_target_orgs")}</legend>
      <p className="text-sm text-muted-foreground">An empty selection leaves the audience open to Maya members.</p>
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-40 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" aria-label={t("common:admin_org_search")} placeholder={t("common:admin_org_search")}
            className={styles.input + " " + styles.searchInput}
            value={query} onFocus={() => setOpen(true)}
            onChange={(event) => { event.stopPropagation(); setQuery(event.target.value); setOpen(true); }}
            onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }} />
        </label>
        <button type="button" className={styles.button}
          disabled={!organizations.length || organizations.length > maxOrganizations}
          onClick={() => {
            update(organizations.map(({ id }) => id));
            setQuery("");
            setOpen(false);
          }}>
          {t("common:admin_select_all_orgs")}
        </button>
      </div>
      {organizations.length > maxOrganizations && (
        <p className="text-sm text-muted-foreground">Choose up to {maxOrganizations} organizations per audience.</p>
      )}
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{selected.length} selected</span>
          {selected.map((id) => (
            <button key={id} type="button" onClick={() => update(selected.filter((value) => value !== id))}
              aria-label={`Remove ${byId.get(id)?.name ?? id}`}
              className="inline-flex min-w-0 items-center gap-1 rounded-full bg-image-surface px-2.5 py-1 text-xs font-semibold">
              <span className="break-all">{byId.get(id)?.name ?? id}</span><X className="size-3 shrink-0" aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="text-sm font-semibold underline" onClick={() => update([])}>Clear</button>
        </div>
      )}
      {selected.map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      {open && query.trim() && <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
        {matches.length ? matches.map(({ id, name: organization }) => {
          const checked = selected.includes(id);
          return <li key={id}>
            <button type="button" aria-pressed={checked}
              disabled={!checked && selected.length >= maxOrganizations}
              onClick={() => {
                update(checked ? selected.filter((value) => value !== id) : [...selected, id]);
                setQuery("");
                setOpen(false);
              }}
              className="flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-secondary aria-pressed:bg-secondary">
              {organization}
              {checked && <Check aria-hidden="true" className="size-4 shrink-0" />}
            </button>
          </li>;
        }) : <li className="px-3 py-2 text-sm text-muted-foreground">No matching organizations.</li>}
      </ul>}
    </fieldset>
  );
}
