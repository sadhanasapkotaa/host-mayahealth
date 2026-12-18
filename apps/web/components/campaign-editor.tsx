"use client";

import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Megaphone } from "lucide-react";
import type {
  CampaignAudience,
  CampaignDraftForm,
  CampaignStep,
  CampaignVoucher,
  CampaignEditorRow,
  CampaignPreview,
} from "@mayahealth/types/campaign";
import { campaignSteps as steps } from "@mayahealth/types/campaign";
import type { OrganizationSummary } from "@mayahealth/types/customer";
import styles from "@/app/admin/admin.module.css";
import { OrganizationPicker } from "@/app/admin/organization-picker";
import { useLanguage } from "@/components/language/language-provider";

type Props = {
  row?: CampaignEditorRow;
  onSaved: (id: string) => void;
  rows: CampaignEditorRow[];
  organizations: OrganizationSummary[];
  busy: boolean;
  run: (work: () => Promise<void>) => Promise<void>;
  call: <T>(path: string, body?: object) => Promise<T>;
  setRows: (rows: CampaignEditorRow[]) => void;
};
const fieldClass = styles.input + " mt-1 block";
type ActionAudience = CampaignAudience & {
  action?: { kind: string; campaignId: string; actionId: string; purchaseId?: string; from?: string; through?: string };
};
function Field({
  label,
  name,
  value,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  value?: string | number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        className={fieldClass}
        type={type}
        name={name}
        defaultValue={value}
        required={required}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}
function AudienceFields({
  prefix,
  value,
  organizations,
  onChange,
}: {
  prefix: string;
  value?: ActionAudience;
  organizations: OrganizationSummary[];
  onChange: () => void;
}) {
  const { localize: t } = useLanguage();
  return (
    <div className="grid gap-4">
      <OrganizationPicker name={prefix + "org"} organizations={organizations}
        initial={value?.organizationIds} onChange={onChange} />
      <details className="group rounded-xl border border-[#eee8da] bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold text-[#1f3864] marker:content-none">
          {t("common:campaign_advanced_preferences")}
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-3 border-t border-[#eee8da] p-4 sm:grid-cols-2">
          <Field label="Maya IDs (comma-separated)" name={prefix + "maya"} value={value?.mayaIds.join(", ")} />
          {(["mayaJoined", "organizationJoined"] as const).map((key) => (
            <fieldset key={key} className="grid gap-1">
              <legend className="mb-1 text-sm font-semibold">
                {key === "mayaJoined" ? "Joined Maya" : "Joined organization"}
              </legend>
              <Field label="From" name={prefix + key + "from"} type="date" value={value?.[key]?.from} />
              <Field label="Through" name={prefix + key + "through"} type="date" value={value?.[key]?.through} />
            </fieldset>
          ))}
          <label>
            Required prior action
            <select className={fieldClass} name={prefix + "action"} defaultValue={value?.action?.kind ?? ""}>
              <option value="">None</option>
              <option value="voucher">Redeemed a voucher</option>
              <option value="link">Claimed a campaign link</option>
            </select>
          </label>
          <Field label="Source campaign ID" name={prefix + "actionCampaign"} value={value?.action?.campaignId} />
          <Field label="Voucher or link ID" name={prefix + "actionId"} value={value?.action?.actionId} />
          <Field label="Purchase ID (optional, vouchers only)" name={prefix + "actionPurchase"} value={value?.action?.purchaseId} />
          <Field label="Action from" name={prefix + "actionfrom"} type="date" value={value?.action?.from} />
          <Field label={t("common:campaign_action_through")} name={prefix + "actionthrough"} type="date" value={value?.action?.through} />
          <p className="text-sm text-muted-foreground sm:col-span-2">{t("common:campaign_action_window_help")}</p>
        </div>
      </details>
    </div>
  );
}
function Fields({
  row,
  props,
  onSaved,
}: {
  row?: CampaignEditorRow;
  props: Props;
  onSaved: (id: string) => void;
}) {
  const { localize: t } = useLanguage();
  const input = row?.input;
  const stepLabels: Record<CampaignStep, string> = {
    details: "common:campaign_tab_details",
    schedule: "common:campaign_tab_schedule",
    audience: "common:campaign_tab_audience",
    reward: "common:campaign_tab_reward",
    review: "common:campaign_tab_review",
  };
  const [initialForm] = useState(row?.draftForm);
  const [step, setStep] = useState<CampaignStep>(initialForm?.step ?? "details");
  const [stepError, setStepError] = useState(false);
  const [saveError, setSaveError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<CampaignDraftForm["kind"]>(
    initialForm?.kind ?? (input?.rule.kind === "band" ? "bands" : (input?.rule.kind ?? "grant")),
  );
  const [custom, setCustom] = useState(initialForm?.customAudience ?? !!input?.eligibility);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<CampaignPreview | null>(null);
  const [eligible, setEligible] = useState("150");
  const [paid, setPaid] = useState("150");
  const [sampleMember, setSampleMember] = useState("");
  const [samplePharmacy, setSamplePharmacy] = useState("");
  const [sampleDate, setSampleDate] = useState("");
  const [sampleCode, setSampleCode] = useState("");
  const [bands, setBands] = useState(() => {
    const rule = input?.rule;
    return (
      rule?.kind === "bands"
        ? rule.bands
        : rule?.kind === "band"
          ? [rule]
          : [{ minPaisa: 0, maxPaisa: 10000, points: 1 }]
    ).map((band, index) => ({ ...band, key: initialForm?.bandKeys[index] ?? String(index) }));
  });
  const [vouchers, setVouchers] = useState<
    { id: string; original?: CampaignVoucher }[]
  >(() =>
    input?.rule.kind === "voucher"
      ? input.rule.vouchers.map((v) => ({ id: v.id, original: v }))
      : [],
  );
  useLayoutEffect(() => {
    if (!initialForm || !formRef.current) return;
    for (const field of Array.from(formRef.current.elements)) {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) ||
          !field.name || (field instanceof HTMLInputElement && field.type === "hidden")) continue;
      const values = Object.hasOwn(initialForm.values, field.name) ? initialForm.values[field.name] : [];
      if (field instanceof HTMLInputElement && field.type === "checkbox") field.checked = values.includes(field.value);
      else if (values.length) field.value = values[0];
    }
  }, [initialForm]);

  function invalidate() {
    setDirty(true);
    setPreview(null);
    setStepError(false);
    setSaveError("");
  }
  function goTo(target: CampaignStep) {
    setStep(target);
    setStepError(false);
    setSaveError("");
  }
  function save(target: CampaignStep, advance = false) {
    const form = formRef.current;
    if (!form || props.busy) return;
    setSaveError("");
    const invalid = advance && Array.from(form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >("[data-campaign-step] input, [data-campaign-step] select, [data-campaign-step] textarea")).find((field) => {
      const section = field.closest<HTMLElement>("[data-campaign-step]")?.dataset.campaignStep as CampaignStep;
      if (steps.indexOf(section) >= steps.indexOf(target)) return false;
      const unlimited = field.dataset.unlimitedField && form.elements.namedItem(field.dataset.unlimitedField);
      if (unlimited instanceof HTMLInputElement && unlimited.checked) return false;
      return !field.checkValidity() || (field.required && !field.value.trim());
    });
    if (invalid) {
      const invalidStep = invalid.closest<HTMLElement>("[data-campaign-step]")?.dataset.campaignStep as CampaignStep | undefined;
      if (invalidStep) setStep(invalidStep);
      setStepError(true);
      requestAnimationFrame(() => {
        const details = invalid.closest("details");
        if (details) details.open = true;
        invalid.focus();
        invalid.reportValidity();
      });
      return;
    }
    setStepError(false);
    const values: CampaignDraftForm["values"] = Object.create(null);
    for (const [name, value] of new FormData(form)) {
      (values[name] ??= []).push(String(value));
    }
    const draft: CampaignDraftForm = {
      step: target, kind, customAudience: custom, values,
      bandKeys: bands.map(({ key }) => key),
      voucherIds: vouchers.map(({ id }) => id),
    };
    void props.run(async () => {
      const next = await props.call<CampaignEditorRow>(
        row ? "/" + row.id + "/draft" : "",
        { version: row?.version, form: draft },
      ).catch((error: unknown) => {
        setSaveError(error instanceof Error ? error.message : "common:retry_error");
      });
      if (!next) return;
      props.setRows([next, ...props.rows.filter((r) => r.id !== next.id)]);
      setDirty(false);
      goTo(target);
      onSaved(next.id);
    });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step !== "review") save(steps[steps.indexOf(step) + 1], true);
  }
  async function action(command: "preview" | "publish" | "pause") {
    if (!row) return;
    await props.run(async () => {
      const path = "/" + row.id + "/" + command;
      if (command === "preview") {
        setPreview(
          await props.call<CampaignPreview>(path, {
            version: row.version,
            eligiblePaisa: Math.round(Number(eligible) * 100),
            paidPaisa: Math.round(Number(paid) * 100),
            mayaId: sampleMember || undefined,
            pharmacyId: samplePharmacy || undefined,
            date: sampleDate || undefined,
            voucherCode: sampleCode || undefined,
          }),
        );
        return;
      }
      const next = await props.call<CampaignEditorRow>(path, {
        version: row.version,
      });
      props.setRows(props.rows.map((r) => (r.id === next.id ? next : r)));
    });
  }
  const lastCheckedStep = !row || dirty ? step : (row.draftForm?.step ?? "review");
  return (
    <div className="space-y-4">
      <nav role="tablist" aria-label={t("common:admin_campaign_create")} className="flex gap-2 overflow-x-auto border-b border-[#eee8da] pb-2">
        {steps.map((tab, index) => (
          <button key={tab} type="button" role="tab" aria-selected={step === tab}
            aria-controls={`campaign-step-${tab}`} id={`campaign-tab-${tab}`}
            disabled={props.busy || index > steps.indexOf(lastCheckedStep)}
            onClick={() => goTo(tab)}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${step === tab
              ? "bg-[#f9f6ef] text-[#1f3864] ring-1 ring-[#eee8da]"
              : "text-muted-foreground hover:bg-[#f9f6ef] hover:text-[#1f3864] disabled:opacity-50"}`}>
            <span className="mr-1.5 text-xs opacity-60">{index + 1}</span>{t(stepLabels[tab])}
          </button>
        ))}
      </nav>
      {stepError && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
        {t("common:campaign_required_fields")}
      </p>}
      <form
        ref={formRef}
        noValidate
        onSubmit={submit}
        onChange={invalidate}
        className="grid gap-4"
      >
        <fieldset disabled={props.busy} className="grid gap-3">
          <div id="campaign-step-details" role="tabpanel" aria-labelledby="campaign-tab-details"
            data-campaign-step="details" className={`grid gap-3 rounded-2xl border border-[#eee8da] bg-[#fcfbf8] p-4 sm:p-5 ${step === "details" ? "" : "hidden"}`}>
          <h3 className="text-base font-bold text-[#1f3864]">{t(stepLabels.details)}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["en", "ne"] as const).map((lang) => (
              <div key={lang} lang={lang} className="grid gap-2 rounded-xl border border-border p-3.5">
                <Field
                  required
                    label={`${t("common:admin_offer_title")} (${t(lang === "en" ? "common:english" : "common:nepali")})`}
                  name={"title" + lang}
                  value={input?.title[lang]}
                />
                <label>
                    {t("common:admin_offer_terms")} ({t(lang === "en" ? "common:english" : "common:nepali")})
                  <textarea
                    className={fieldClass}
                    required
                    name={"terms" + lang}
                    defaultValue={input?.terms[lang]}
                  />
                </label>
              </div>
            ))}
          </div>
          </div>
          <div id="campaign-step-schedule" role="tabpanel" aria-labelledby="campaign-tab-schedule"
            data-campaign-step="schedule" className={`grid gap-3 rounded-2xl border border-[#eee8da] bg-[#fcfbf8] p-4 sm:p-5 ${step === "schedule" ? "" : "hidden"}`}>
          <h3 className="text-base font-bold text-[#1f3864]">{t(stepLabels.schedule)}</h3>
            <p className="text-sm text-muted-foreground">
              Nepal time. Leave the end time blank to include the full last day.
            </p>
            {(["display", "earning"] as const).map((key) => (
              <fieldset key={key} className="min-w-0">
                <legend className="mb-1 font-semibold">
                  {key === "display" ? "Display window" : "Earning window"}
                </legend>
                <div className="grid gap-3 xl:grid-cols-2">
                  {([
                    { label: "Start", date: "from", time: "fromTime" },
                    { label: "End", date: "through", time: "throughTime" },
                  ] as const).map(({ label, date, time }) => (
                    <div key={date} className="grid grid-cols-2 items-end gap-2 text-sm [&>label]:min-w-0">
                      <Field
                        required
                        type="date"
                        label={label + " date"}
                        name={key + date}
                        value={input?.[key][date]}
                      />
                      <Field
                        type="time"
                        label={label + " time (optional)"}
                        name={key + time}
                        value={input?.[key][time]}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div id="campaign-step-audience" role="tabpanel" aria-labelledby="campaign-tab-audience"
            data-campaign-step="audience" className={`grid gap-3 rounded-2xl border border-[#eee8da] bg-[#fcfbf8] p-4 sm:p-5 ${step === "audience" ? "" : "hidden"}`}>
          <h3 className="text-base font-bold text-[#1f3864]">{t(stepLabels.audience)}</h3>
          <fieldset>
            <legend>
              Who can see the offer (empty filters include all members)
            </legend>
            <AudienceFields
              prefix="v"
              value={input?.visibility}
              organizations={props.organizations}
              onChange={invalidate}
            />
          </fieldset>
          <label>
            <input
              type="checkbox"
              checked={custom}
              onChange={(e) => setCustom(e.target.checked)}
            />{" "}
            Use a separate earning audience
          </label>
          {custom && (
            <fieldset>
              <legend>Who can earn</legend>
              <AudienceFields
                prefix="e"
                value={input?.eligibility}
                organizations={props.organizations}
                onChange={invalidate}
              />
            </fieldset>
          )}
          </div>
          <div id="campaign-step-reward" role="tabpanel" aria-labelledby="campaign-tab-reward"
            data-campaign-step="reward" className={`grid gap-3 rounded-2xl border border-[#eee8da] bg-[#fcfbf8] p-4 sm:p-5 ${step === "reward" ? "" : "hidden"}`}>
          <h3 className="text-base font-bold text-[#1f3864]">{t(stepLabels.reward)}</h3>
          <label>
            Reward rule
            <select
              className={fieldClass}
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="grant">Rate-limited points grant</option>
              <option value="multiplier">Purchase multiplier</option>
              <option value="bands">Purchase spend bands</option>
              <option value="voucher">Voucher campaign</option>
            </select>
          </label>
          {(kind === "grant" || kind === "multiplier") && (
            <Field
              key={kind}
              required
              type="number"
              label={kind === "multiplier" ? "Multiplier" : "Points"}
              name="points"
              value={
                input?.rule.kind === "multiplier"
                  ? input.rule.factor
                  : input?.rule.kind === "grant"
                    ? input.rule.points
                    : 1
              }
            />
          )}
          {kind === "bands" && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 font-semibold">{t("common:campaign_spend_bands")}</legend>
              <p className="text-sm text-muted-foreground">{t("common:campaign_spend_hint")}</p>
              <div className="overflow-x-auto rounded-xl border border-[#eee8da] bg-white">
                <table className="w-full min-w-[38rem] text-left text-sm text-[#1f3864]">
                  <thead className="bg-[#f9f6ef]">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_min_spend")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_max_spend")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_points_per_band")}</th>
                      <th scope="col" className="px-3 py-2.5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {bands.map((band) => (
                      <tr key={band.key} className="border-t border-[#eee8da]">
                        <td className="px-2 py-2"><input required type="number" min="0" step="any"
                          aria-label={t("common:campaign_min_spend")} className={fieldClass} name={band.key + "min"} defaultValue={band.minPaisa / 100} /></td>
                        <td className="px-2 py-2"><input required type="number" min="0" step="any"
                          aria-label={t("common:campaign_max_spend")} className={fieldClass} name={band.key + "max"} defaultValue={band.maxPaisa / 100} /></td>
                        <td className="px-2 py-2"><input required type="number" min="1" step="1"
                          aria-label={t("common:campaign_points_per_band")} className={fieldClass} name={band.key + "points"} defaultValue={band.points} /></td>
                        <td className="px-2 py-2 text-right">
                          <button type="button" disabled={bands.length === 1}
                            onClick={() => { setBands((rows) => rows.filter((item) => item.key !== band.key)); invalidate(); }}
                            className="whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-40">
                            {t("common:campaign_remove_voucher")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                disabled={bands.length >= 100}
                className="justify-self-start rounded-lg border border-[#eee8da] bg-white px-3 py-2 text-sm font-semibold text-[#1f3864] hover:bg-[#f9f6ef]"
                onClick={() => {
                  setBands((rows) => [
                    ...rows,
                    {
                      key: crypto.randomUUID(),
                      minPaisa: 0,
                      maxPaisa: 0,
                      points: 1,
                    },
                  ]);
                  invalidate();
                }}
              >
                {t("common:campaign_add_band")}
              </button>
            </fieldset>
          )}
          {kind === "voucher" && (
            <fieldset className="grid gap-3">
              <legend className="font-semibold">{t("common:campaign_vouchers")}</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="regular"
                  defaultChecked={input?.rule.kind === "voucher" && input.rule.earnRegularPoints} />
                {t("common:campaign_voucher_regular_points")}
              </label>
              <div className="overflow-x-auto rounded-xl border border-[#eee8da] bg-white">
                <table aria-label={t("common:campaign_vouchers")} className="w-full min-w-[58rem] text-left text-sm text-[#1f3864]">
                  <thead className="bg-[#f9f6ef]">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_voucher_code")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_benefit")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_amount")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_voucher_uses")}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{t("common:campaign_scope")}</th>
                      <th scope="col" className="px-3 py-2.5"><span className="sr-only">{t("common:campaign_action")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {vouchers.map(({ id, original }) => {
                      const benefit = original?.benefit;
                      const amount = benefit?.kind === "percent" ? benefit.percent
                        : benefit?.kind === "discount" ? benefit.paisa / 100
                          : benefit?.kind === "points" ? benefit.points : benefit?.factor;
                      return <Fragment key={id}>
                        <tr className="border-t border-[#eee8da] align-top">
                          <td className="px-2 py-2"><input required aria-label={t("common:campaign_voucher_code")}
                            className={fieldClass} name={id + "code"} defaultValue={original?.code} /></td>
                          <td className="px-2 py-2"><select aria-label={t("common:campaign_benefit")}
                            className={fieldClass} name={id + "benefit"} defaultValue={benefit?.kind ?? "percent"}>
                            <option value="percent">{t("common:campaign_percent_off")}</option>
                            <option value="discount">{t("common:campaign_fixed_discount")}</option>
                            <option value="points">{t("common:campaign_bonus_points")}</option>
                            <option value="multiplier">{t("common:campaign_points_multiplier")}</option>
                          </select></td>
                          <td className="px-2 py-2"><input required type="number" min="0" step="any"
                            aria-label={t("common:campaign_amount")} className={fieldClass} name={id + "amount"} defaultValue={amount ?? 50} /></td>
                          <td className="px-2 py-2"><div className="grid gap-2">
                            <input required type="number" min="1" step="1" aria-label={t("common:campaign_voucher_uses")}
                              data-unlimited-field={id + "unlimited"}
                              className={fieldClass} name={id + "limit"} defaultValue={original?.maxUsesPerMember ?? 1} />
                            <label className="flex items-center gap-1.5 text-xs">
                              <input type="checkbox" name={id + "unlimited"} defaultChecked={original?.maxUsesPerMember === null} />
                              {t("common:campaign_unlimited_uses")}
                            </label>
                          </div></td>
                          <td className="px-2 py-2"><select aria-label={t("common:campaign_scope")}
                            className={fieldClass} name={id + "scope"} defaultValue={original?.organizationScope ?? "inherit"}>
                            <option value="inherit">{t("common:campaign_scope_inherit")}</option>
                            <option value="anyMember">{t("common:campaign_scope_any_member")}</option>
                            <option value="selected">{t("common:campaign_scope_selected")}</option>
                          </select></td>
                          <td className="px-2 py-2 text-right"><button type="button"
                            onClick={() => { setVouchers((rows) => rows.filter((voucher) => voucher.id !== id)); invalidate(); }}
                            className="whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold text-destructive hover:bg-destructive/5">
                            {t("common:campaign_remove_band")}
                          </button></td>
                        </tr>
                        <tr className="border-t border-[#eee8da] bg-[#fcfbf8]">
                          <td colSpan={6} className="px-3 py-2">
                            <details className="group">
                              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[#1f3864] marker:content-none">
                                {t("common:campaign_voucher_targeting")}
                                <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
                              </summary>
                              <div className="grid gap-3 pt-3 sm:grid-cols-2">
                                <OrganizationPicker name={id + "org"} organizations={props.organizations}
                                  initial={original?.organizationIds} onChange={invalidate} />
                                <Field name={id + "pharmacies"} label={t("common:campaign_pharmacy_ids")}
                                  value={original?.pharmacyIds.join(", ")} />
                              </div>
                            </details>
                          </td>
                        </tr>
                      </Fragment>;
                    })}
                  </tbody>
                </table>
              </div>
              <button type="button" disabled={vouchers.length >= 100}
                className="justify-self-start rounded-lg border border-[#eee8da] bg-white px-3 py-2 text-sm font-semibold text-[#1f3864] hover:bg-[#f9f6ef]"
                onClick={() => { setVouchers((rows) => [...rows, { id: crypto.randomUUID() }]); invalidate(); }}>
                {t("common:campaign_add_voucher")}
              </button>
            </fieldset>
          )}          {kind === "grant" && (
            <>
              <Field
                type="number"
                label="Total campaign budget (points)"
                name="grantBudget"
                value={
                  input?.rule.kind === "grant"
                    ? input.rule.budgetPoints
                    : undefined
                }
              />
              <Field
                required
                type="number"
                label="Maximum awards per member"
                name="grantLimit"
                value={
                  input?.rule.kind === "grant"
                    ? (input.rule.maxAwardsPerMember ?? 1)
                    : 1
                }
              />
            </>
          )}
          {kind !== "grant" && (
            <Field
              label="Participating pharmacy IDs (comma-separated, empty for all)"
              name="pharmacies"
              value={input?.pharmacyIds.join(", ")}
            />
          )}
          <Field
            required
            type="number"
            label="Priority"
            name="priority"
            value={input?.priority ?? 0}
          />
          </div>
        </fieldset>
        {saveError && <p role="alert" className="text-sm text-destructive">{t(saveError)}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8da] pt-4">
          <div className="text-sm text-muted-foreground">
            <p>{t("common:campaign_tab_hint")}</p>
            {!dirty && row?.draftForm && <p role="status">{t("common:campaign_draft_saved")}</p>}
          </div>
          <div className="flex gap-2">
            {step !== "details" && <button type="button" className={styles.button} disabled={props.busy}
              onClick={() => goTo(steps[steps.indexOf(step) - 1])}>{t("common:previous")}</button>}
            {step !== "review" && <>
              <button type="button" className={styles.button} disabled={props.busy}
                onClick={() => save(step)}>{t("common:admin_save_draft")}</button>
              <button type="submit" className={styles.primaryButton} disabled={props.busy}>
                {t("common:campaign_save_continue")}
              </button>
            </>}
          </div>
        </div>
      </form>
      <div id="campaign-step-review" role="tabpanel" aria-labelledby="campaign-tab-review"
        data-campaign-step="review" className={`grid gap-4 rounded-2xl border border-[#eee8da] bg-[#fcfbf8] p-4 sm:p-5 ${step === "review" ? "" : "hidden"}`}>
      <h3 className="text-base font-bold text-[#1f3864]">{t(stepLabels.review)}</h3>
      {row && (
        <fieldset disabled={props.busy || dirty} className="grid gap-3">
          {[
            {
              label: "Member Maya ID",
              value: sampleMember,
              set: setSampleMember,
            },
            {
              label: "Pharmacy ID",
              value: samplePharmacy,
              set: setSamplePharmacy,
            },
            {
              label: "Earning date (Nepal)",
              value: sampleDate,
              set: setSampleDate,
              type: "date",
            },
            ...(row.input.rule.kind === "voucher"
              ? [
                  {
                    label: "Voucher code",
                    value: sampleCode,
                    set: setSampleCode,
                  },
                ]
              : []),
          ].map((field) => (
            <label key={field.label}>
              {field.label}
              <input
                className={fieldClass}
                type={field.type ?? "text"}
                value={field.value}
                onChange={(e) => {
                  field.set(e.target.value);
                  setPreview(null);
                }}
              />
            </label>
          ))}
          <legend>
            Saved campaign · {row.status} · revision {row.revision}
          </legend>
          <label>
            Sample eligible bill (NPR)
            <input
              className={fieldClass}
              type="number"
              min="0"
              value={eligible}
              onChange={(e) => {
                setEligible(e.target.value);
                setPreview(null);
              }}
            />
          </label>
          <label>
            Sample customer paid (NPR)
            <input
              className={fieldClass}
              type="number"
              min="0"
              value={paid}
              onChange={(e) => {
                setPaid(e.target.value);
                setPreview(null);
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={styles.button} onClick={() => void action("preview")}>Preview</button>
            {row.hasDraft && (
              <button className={styles.primaryButton} onClick={() => void action("publish")}>
                {t("common:admin_publish")}
              </button>
            )}
            {row.status === "published" && (
              <button className={styles.button} onClick={() => void action("pause")}>
                Pause live offer
              </button>
            )}
          </div>
          {preview && (
            <output>
              Matching members today: {preview.visible} can see the offer and{" "}
              {preview.eligible} meet the earning audience. Sample award:{" "}
              {preview.samplePoints} points.
              {preview.checkout && (
                <span className="block">
                  {preview.checkout.reason && (
                    <span className="block">{preview.checkout.reason}</span>
                  )}
                  {preview.checkout.voucherCandidate && (
                    <span className="block">
                      Checked voucher ·{" "}
                      {preview.checkout.voucherCandidate.points} total points ·
                      NPR{" "}
                      {preview.checkout.voucherCandidate.discountPaisa / 100}{" "}
                      off
                    </span>
                  )}
                  Winner {preview.checkout.winner} · Regular{" "}
                  {preview.checkout.regularPoints} · Voucher{" "}
                  {preview.checkout.voucherPoints} · Discount NPR{" "}
                  {preview.checkout.discountPaisa / 100} · Payable NPR{" "}
                  {preview.checkout.payablePaisa / 100}
                </span>
              )}
            </output>
          )}
        </fieldset>
      )}
      </div>
    </div>
  );
}
type GrantRun = {
  id: string;
  recipients: number;
  awarded: number;
  skipped: number;
  pending: number;
  skippedReasons: { _id: string; count: number }[];
};
function GrantRuns({ row, props }: { row: CampaignEditorRow; props: Props }) {
  const [mayaId, setMayaId] = useState("");
  const [preview, setPreview] = useState<{
    recipients: number;
    totalPoints: number;
  } | null>(null);
  const [runId, setRunId] = useState("");
  const [runs, setRuns] = useState<GrantRun[]>([]);
  const path = "/" + row.id;
  const selection = {
    revision: row.revision,
    mayaId: mayaId.trim() || undefined,
  };
  function remember(run: GrantRun) {
    setRuns((previous) => [
      run,
      ...previous.filter((item) => item.id !== run.id),
    ]);
  }
  return (
    <section className="grid gap-3 border-t pt-4">
      <h3 className="font-semibold">Point grant runs</h3>
      <label>
        Recipient Maya ID (blank for the published audience)
        <input
          className={fieldClass}
          value={mayaId}
          maxLength={100}
          disabled={props.busy}
          onChange={(event) => {
            setMayaId(event.target.value);
            setPreview(null);
            setRunId("");
          }}
        />
      </label>
      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          disabled={props.busy}
          onClick={() =>
            void props.run(async () => {
              setPreview(await props.call(path + "/grant-preview", selection));
            })
          }
        >
          Preview recipients
        </button>
        <button
          type="button"
          disabled={props.busy || !preview?.recipients}
          onClick={() =>
            void props.run(async () => {
              const key = runId || crypto.randomUUID();
              setRunId(key);
              remember(
                await props.call<GrantRun>(path + "/grant-runs", {
                  ...selection,
                  runId: key,
                }),
              );
              setPreview(null);
              setRunId("");
            })
          }
        >
          Freeze recipient list
        </button>
        <button
          type="button"
          disabled={props.busy}
          onClick={() =>
            void props.run(async () => {
              setRuns(await props.call<GrantRun[]>(path + "/grant-runs"));
            })
          }
        >
          Load existing runs
        </button>
      </div>
      {preview && (
        <p>
          {preview.recipients} recipients · {preview.totalPoints} points before
          limits
        </p>
      )}
      {runs.map((run) => (
        <article key={run.id} className="rounded border p-3">
          <p>
            {run.recipients} recipients · {run.awarded} awarded · {run.skipped}{" "}
            skipped · {run.pending} pending
          </p>
          {run.skippedReasons.map((reason) => (
            <p key={reason._id}>
              {reason._id}: {reason.count}
            </p>
          ))}
          {run.pending > 0 && (
            <button
              type="button"
              disabled={props.busy}
              onClick={() =>
                void props.run(async () => {
                  remember(
                    await props.call<GrantRun>(
                      path + "/grant-runs/" + run.id + "/advance",
                      {},
                    ),
                  );
                })
              }
            >
              Process next batch
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
export function CampaignEditor(props: Props) {
  const { language, localize: t } = useLanguage();
  const [link, setLink] = useState<{ campaignId: string; path: string; linkId: string }>();
  const { row } = props;
  return (
      <section className={styles.card} aria-labelledby="campaign-editor">
        <div className={styles.cardHeader}>
          <div className="flex items-center gap-3">
            <span className={styles.iconTile}><Megaphone aria-hidden="true" size={18} /></span>
            <h2 id="campaign-editor" className="break-words text-lg font-bold">
              {row ? row.input.title[language] || row.input.title[language === "en" ? "ne" : "en"] || t("common:campaign_untitled_draft") : t("common:admin_campaign_create")}
            </h2>
          </div>
        </div>
        <div className={styles.cardBody + " grid gap-4"}>
          <Fields
            key={row?.id ?? "new"}
            row={row}
            props={props}
            onSaved={props.onSaved}
          />
          {row?.status === "published" && (
            <div className="grid gap-2">
              <p>Campaign ID: {row.id}</p>
              {row.input.rule.kind === "voucher" && row.input.rule.vouchers.map((voucher) => (
                <p key={voucher.id}>{voucher.code}: {voucher.id}</p>
              ))}
              <button type="button" disabled={props.busy} className={styles.button + " justify-self-start"}
                onClick={() => void props.run(async () => {
                  const issued = await props.call<{ path: string; linkId: string }>(`/${row.id}/links`, { version: row.version });
                  setLink({ ...issued, campaignId: row.id });
                })}>
                Create shareable campaign link
              </button>
              {link?.campaignId === row.id && (
                <>
                  <input readOnly aria-label="Shareable campaign link" className={fieldClass}
                    value={new URL(link.path, window.location.origin).href} />
                  <p>Link ID: {link.linkId}</p>
                </>
              )}
            </div>
          )}
          {row?.status === "published" &&
            !row.hasDraft &&
            row.input.rule.kind === "grant" &&
            row.input.rule.budgetPoints && (
              <GrantRuns
                key={row.id + ":" + row.revision}
                row={row}
                props={props}
              />
            )}
        </div>
      </section>
  );
}
