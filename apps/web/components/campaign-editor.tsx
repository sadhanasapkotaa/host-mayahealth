"use client";

import { useState, type FormEvent } from "react";
import type {
  CampaignAudience,
  CampaignVoucher,
  CampaignEditorRow,
  CampaignInput,
  CampaignPreview,
} from "@mayahealth/types/campaign";
import type { OrganizationSummary } from "@mayahealth/types/customer";

type Props = {
  rows: CampaignEditorRow[];
  organizations: OrganizationSummary[];
  busy: boolean;
  run: (work: () => Promise<void>) => Promise<void>;
  call: <T>(path: string, body?: object) => Promise<T>;
  setRows: (rows: CampaignEditorRow[]) => void;
};
const fieldClass = "block w-full rounded-md border p-2";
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
}: {
  prefix: string;
  value?: ActionAudience;
  organizations: OrganizationSummary[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field
        label="Maya IDs (comma-separated)"
        name={prefix + "maya"}
        value={value?.mayaIds.join(", ")}
      />
      <label>
        Organizations (select any)
        <select
          multiple
          className={fieldClass}
          name={prefix + "org"}
          defaultValue={value?.organizationIds ?? []}
        >
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      {(["mayaJoined", "organizationJoined"] as const).map((key) => (
        <fieldset key={key} className="grid gap-1">
          <legend>
            {key === "mayaJoined" ? "Joined Maya" : "Joined organization"}
          </legend>
          <Field
            label="From"
            name={prefix + key + "from"}
            type="date"
            value={value?.[key]?.from}
          />
          <Field
            label="Through"
            name={prefix + key + "through"}
            type="date"
            value={value?.[key]?.through}
          />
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
      <Field label="Action through" name={prefix + "actionthrough"} type="date" value={value?.action?.through} />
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
  const input = row?.input;
  const [kind, setKind] = useState<CampaignInput["rule"]["kind"]>(
    input?.rule.kind === "band" ? "bands" : (input?.rule.kind ?? "grant"),
  );
  const [custom, setCustom] = useState(!!input?.eligibility);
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
    ).map((band, index) => ({ ...band, key: String(index) }));
  });
  const [vouchers, setVouchers] = useState<
    { id: string; original?: CampaignVoucher }[]
  >(() =>
    input?.rule.kind === "voucher"
      ? input.rule.vouchers.map((v) => ({ id: v.id, original: v }))
      : [],
  );
  function invalidate() {
    setDirty(true);
    setPreview(null);
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const val = (name: string) => String(data.get(name) ?? "").trim();
    const ids = (name: string) =>
      val(name)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const dates = (key: string) => ({
      from: val(key + "from"),
      through: val(key + "through"),
    });
    const optionalDates = (key: string) =>
      val(key + "from") || val(key + "through") ? dates(key) : undefined;
    const audience = (p: string): ActionAudience => ({
      mayaIds: ids(p + "maya"),
      organizationIds: data.getAll(p + "org").map(String),
      mayaJoined: optionalDates(p + "mayaJoined"),
      organizationJoined: optionalDates(p + "organizationJoined"),
      action: val(p + "action") ? {
        kind: val(p + "action"), campaignId: val(p + "actionCampaign"),
        actionId: val(p + "actionId"), purchaseId: val(p + "actionPurchase") || undefined,
        ...optionalDates(p + "action"),
      } : undefined,
    });
    const points = Number(val("points"));
    const rule: CampaignInput["rule"] =
      kind === "bands" || kind === "band"
        ? {
            kind: "bands",
            bands: bands.map(({ key }) => ({
              minPaisa: Math.round(Number(val(key + "min")) * 100),
              maxPaisa: Math.round(Number(val(key + "max")) * 100),
              points: Number(val(key + "points")),
            })),
          }
        : kind === "voucher"
          ? {
              kind,
              earnRegularPoints: data.has("regular"),
              vouchers: vouchers.map(({ id }) => {
                const benefitKind = val(id + "benefit");
                const amount = Number(val(id + "amount"));
                return {
                  id,
                  code: val(id + "code"),
                  maxUsesPerMember: data.has(id + "unlimited")
                    ? null
                    : Number(val(id + "limit")),
                  organizationScope: val(id + "scope") as
                    "inherit" | "anyMember" | "selected",
                  organizationIds:
                    val(id + "scope") === "selected"
                      ? data.getAll(id + "org").map(String)
                      : [],
                  pharmacyIds: ids(id + "pharmacies"),
                  benefit:
                    benefitKind === "percent"
                      ? { kind: "percent", percent: amount }
                      : benefitKind === "discount"
                        ? { kind: "discount", paisa: Math.round(amount * 100) }
                        : benefitKind === "multiplier"
                          ? { kind: "multiplier", factor: amount }
                          : { kind: "points", points: amount },
                };
              }),
            }
          : kind === "multiplier"
            ? { kind, factor: points }
            : {
                kind,
                points,
                budgetPoints: val("grantBudget")
                  ? Number(val("grantBudget"))
                  : undefined,
                maxAwardsPerMember: Number(val("grantLimit") || 1),
              };
    const draft: CampaignInput = {
      title: { en: val("titleen"), ne: val("titlene") },
      terms: { en: val("termsen"), ne: val("termsne") },
      priority: Number(val("priority")),
      visibility: audience("v"),
      eligibility: custom ? audience("e") : undefined,
      display: dates("display"),
      earning: dates("earning"),
      pharmacyIds: kind === "grant" ? [] : ids("pharmacies"),
      rule,
    };
    void props.run(async () => {
      const next = await props.call<CampaignEditorRow>(
        row ? "/" + row.id + "/draft" : "",
        { version: row?.version, input: draft },
      );
      props.setRows([next, ...props.rows.filter((r) => r.id !== next.id)]);
      onSaved(next.id);
    });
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
  return (
    <div className="space-y-4">
      <form
        onSubmit={save}
        onChange={() => {
          setDirty(true);
          setPreview(null);
        }}
        className="grid gap-4"
      >
        <fieldset disabled={props.busy} className="grid gap-3">
          {(["en", "ne"] as const).map((lang) => (
            <div key={lang} className="grid gap-2">
              <Field
                required
                label={"Offer title (" + lang + ")"}
                name={"title" + lang}
                value={input?.title[lang]}
              />
              <label>
                Terms ({lang})
                <textarea
                  className={fieldClass}
                  required
                  name={"terms" + lang}
                  defaultValue={input?.terms[lang]}
                />
              </label>
            </div>
          ))}
          {(["display", "earning"] as const).map((key) => (
            <fieldset key={key} className="grid gap-2 sm:grid-cols-2">
              <legend>
                {key === "display"
                  ? "Display dates (Nepal)"
                  : "Earning dates (Nepal)"}
              </legend>
              <Field
                required
                type="date"
                label="From"
                name={key + "from"}
                value={input?.[key].from}
              />
              <Field
                required
                type="date"
                label="Through"
                name={key + "through"}
                value={input?.[key].through}
              />
            </fieldset>
          ))}
          <fieldset>
            <legend>
              Who can see the offer (empty filters include all members)
            </legend>
            <AudienceFields
              prefix="v"
              value={input?.visibility}
              organizations={props.organizations}
            />
          </fieldset>
          <label>
            <input
              type="checkbox"
              checked={custom}
              onChange={(e) => setCustom(e.target.checked)}
            />{" "}
            Set a separate earning audience
          </label>
          {custom && (
            <fieldset>
              <legend>Who can earn</legend>
              <AudienceFields
                prefix="e"
                value={input?.eligibility}
                organizations={props.organizations}
              />
            </fieldset>
          )}
          <label>
            Reward rule
            <select
              className={fieldClass}
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="grant">Fixed audience grant</option>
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
              <legend>Spend bands (inclusive)</legend>
              {bands.map((band, index) => (
                <fieldset key={band.key} className="grid gap-2 border p-3">
                  <legend>Band {index + 1}</legend>
                  <Field
                    required
                    type="number"
                    label="Minimum paid (NPR)"
                    name={band.key + "min"}
                    value={band.minPaisa / 100}
                  />
                  <Field
                    required
                    type="number"
                    label="Maximum paid (NPR)"
                    name={band.key + "max"}
                    value={band.maxPaisa / 100}
                  />
                  <Field
                    required
                    type="number"
                    label="Total points"
                    name={band.key + "points"}
                    value={band.points}
                  />
                  <button
                    type="button"
                    disabled={bands.length === 1}
                    onClick={() => {
                      setBands((rows) =>
                        rows.filter((b) => b.key !== band.key),
                      );
                      invalidate();
                    }}
                  >
                    Remove band
                  </button>
                </fieldset>
              ))}
              <button
                type="button"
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
                Add spend band
              </button>
            </fieldset>
          )}
          {kind === "voucher" && (
            <fieldset className="grid gap-2">
              <legend>Vouchers</legend>
              <label>
                <input
                  type="checkbox"
                  name="regular"
                  defaultChecked={
                    input?.rule.kind === "voucher" &&
                    input.rule.earnRegularPoints
                  }
                />{" "}
                Earn regular purchase points with this voucher
              </label>
              {vouchers.map(({ id, original }) => {
                const benefit = original?.benefit;
                const amount =
                  benefit?.kind === "percent"
                    ? benefit.percent
                    : benefit?.kind === "discount"
                      ? benefit.paisa / 100
                      : benefit?.kind === "points"
                        ? benefit.points
                        : benefit?.factor;
                return (
                  <fieldset key={id} className="grid gap-2 border p-3">
                    <legend>Voucher</legend>
                    <Field
                      required
                      name={id + "code"}
                      label="Voucher code"
                      value={original?.code}
                    />
                    <label>
                      Benefit
                      <select
                        className={fieldClass}
                        name={id + "benefit"}
                        defaultValue={benefit?.kind}
                      >
                        <option value="percent">Percentage off</option>
                        <option value="discount">Fixed discount (NPR)</option>
                        <option value="points">Fixed bonus points</option>
                        <option value="multiplier">Points multiplier</option>
                      </select>
                    </label>
                    <Field
                      required
                      type="number"
                      label="Benefit amount"
                      name={id + "amount"}
                      value={amount ?? 50}
                    />
                    <Field
                      required
                      type="number"
                      label="Uses per member"
                      name={id + "limit"}
                      value={original?.maxUsesPerMember ?? 1}
                    />
                    <label>
                      <input
                        type="checkbox"
                        name={id + "unlimited"}
                        defaultChecked={original?.maxUsesPerMember === null}
                      />{" "}
                      Unlimited uses per member
                    </label>
                    <label>
                      Organization scope
                      <select
                        className={fieldClass}
                        name={id + "scope"}
                        defaultValue={original?.organizationScope ?? "inherit"}
                      >
                        <option value="inherit">
                          Inherit campaign audience
                        </option>
                        <option value="anyMember">
                          Any active organization membership
                        </option>
                        <option value="selected">Selected organizations</option>
                      </select>
                    </label>
                    <label>
                      Organizations
                      <select
                        multiple
                        className={fieldClass}
                        name={id + "org"}
                        defaultValue={original?.organizationIds ?? []}
                      >
                        {props.organizations.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Field
                      name={id + "pharmacies"}
                      label="Pharmacy IDs (comma-separated, empty to inherit)"
                      value={original?.pharmacyIds.join(", ")}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setVouchers((rows) => rows.filter((v) => v.id !== id));
                        invalidate();
                      }}
                    >
                      Remove voucher
                    </button>
                  </fieldset>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setVouchers((rows) => [...rows, { id: crypto.randomUUID() }]);
                  invalidate();
                }}
              >
                Add voucher
              </button>
            </fieldset>
          )}
          {kind === "grant" && (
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
          <button className="button-primary">Save draft</button>
        </fieldset>
      </form>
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
          <div className="flex gap-4">
            <button onClick={() => void action("preview")}>Preview</button>
            {row.hasDraft && (
              <button onClick={() => void action("publish")}>
                Publish draft
              </button>
            )}
            {row.status === "published" && (
              <button onClick={() => void action("pause")}>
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
  const [id, setId] = useState("");
  const [link, setLink] = useState<{ campaignId: string; path: string; linkId: string }>();
  const row = props.rows.find((r) => r.id === id);
  return (
    <section className="panel grid gap-4 p-5">
      <h2 className="text-xl font-semibold">Campaigns</h2>
      <label>
        Campaign
        <select
          disabled={props.busy}
          className={fieldClass}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">New draft</option>
          {props.rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.input.title.en} · {r.status}
              {r.hasDraft ? " (draft)" : ""}
            </option>
          ))}
        </select>
      </label>
      <Fields
        key={(row?.id ?? "new") + ":" + row?.version}
        row={row}
        props={props}
        onSaved={setId}
      />
      {row?.status === "published" && (
        <div className="grid gap-2">
          <p>Campaign ID: {row.id}</p>
          {row.input.rule.kind === "voucher" && row.input.rule.vouchers.map((voucher) => (
            <p key={voucher.id}>{voucher.code}: {voucher.id}</p>
          ))}
          <button type="button" disabled={props.busy} className="rounded border p-2"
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
    </section>
  );
}
