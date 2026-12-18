import { z } from "zod";

const date = z.iso.date();
const window = z
  .strictObject({ from: date, through: date })
  .refine((w) => w.from <= w.through, "Start must precede end");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const campaignWindow = z
  .strictObject({
    from: date,
    through: date,
    fromTime: time.optional(),
    throughTime: time.optional(),
  })
  .refine((w) => w.from < w.through ||
    (w.from === w.through && (!w.throughTime || (w.fromTime ?? "00:00") < w.throughTime)),
  "Start must precede end");
const filters = z
  .strictObject({
    mayaIds: z.array(z.string().trim().min(1).max(100)).max(500),
    organizationIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(500),
    mayaJoined: window.optional(),
    organizationJoined: window.optional(),
  })
  .refine(
    (a) => !a.organizationJoined || a.organizationIds.length > 0,
    "Choose organizations for an organization join window",
  );
const localized = (max: number) =>
  z.strictObject({
    en: z.string().trim().min(1).max(max),
    ne: z.string().trim().min(1).max(max),
  });
const points = z.number().int().positive().max(1000000);
const paisa = z.number().int().nonnegative().max(1e12);
const band = z
  .strictObject({ minPaisa: paisa, maxPaisa: paisa, points })
  .refine((b) => b.minPaisa <= b.maxPaisa, "Invalid spend band");
export const normalizeVoucherCode = (code: string) => code.trim().toUpperCase();
const voucher = z
  .strictObject({
    id: z.uuid(),
    code: z
      .string()
      .transform(normalizeVoucherCode)
      .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9_-]{0,39}$/)),
    maxUsesPerMember: z
      .number()
      .int()
      .positive()
      .max(1000000)
      .nullable()
      .optional(),
    organizationScope: z.enum(["inherit", "anyMember", "selected"]),
    organizationIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(500),
    pharmacyIds: z.array(z.string().trim().min(1).max(100)).max(500),
    benefit: z.discriminatedUnion("kind", [
      z.strictObject({
        kind: z.literal("percent"),
        percent: z.number().int().min(1).max(100),
      }),
      z.strictObject({ kind: z.literal("discount"), paisa: paisa.positive() }),
      z.strictObject({ kind: z.literal("points"), points }),
      z.strictObject({ kind: z.literal("multiplier"), factor: points.min(2) }),
    ]),
  })
  .refine(
    (v) =>
      (v.organizationScope === "selected") ===
      Boolean(v.organizationIds.length),
    "Choose organizations only for selected organization scope",
  );
export type CampaignVoucher = z.infer<typeof voucher>;
export const campaignInput = z
  .strictObject({
    title: localized(150),
    terms: localized(3000),
    display: campaignWindow,
    earning: campaignWindow,
    visibility: filters,
    eligibility: filters.optional(),
    priority: z.number().int().min(0).max(10000),
    pharmacyIds: z.array(z.string().trim().min(1).max(100)).max(500),
    rule: z.discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("grant"), points, budgetPoints:points.optional(), maxAwardsPerMember:points.optional() }),
      z.strictObject({ kind: z.literal("multiplier"), factor: points }),
      z.strictObject({
        kind: z.literal("bands"),
        bands: z.array(band).min(1).max(100),
      }),
      z.strictObject({
        kind: z.literal("voucher"),
        earnRegularPoints: z.boolean(),
        vouchers: z.array(voucher).min(1).max(100),
      }),
      z.strictObject({
        kind: z.literal("band"),
        minPaisa: z.number().int().nonnegative().max(1e12),
        maxPaisa: z.number().int().nonnegative().max(1e12),
        points,
      }),
    ]),
  })
  .refine(
    (c) => c.rule.kind !== "band" || c.rule.minPaisa <= c.rule.maxPaisa,
    "Invalid spend band",
  )
  .superRefine(({ rule }, ctx) => {
    if (rule.kind === "bands") {
      const sorted = [...rule.bands].sort((a, b) => a.minPaisa - b.minPaisa);
      if (
        sorted.some(
          (band, i) => i > 0 && band.minPaisa <= sorted[i - 1].maxPaisa,
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["rule", "bands"],
          message: "Spend bands cannot overlap",
        });
    }
    if (
      rule.kind === "voucher" &&
      (new Set(rule.vouchers.map((v) => v.code)).size !==
        rule.vouchers.length ||
        new Set(rule.vouchers.map((v) => v.id)).size !== rule.vouchers.length)
    )
      ctx.addIssue({
        code: "custom",
        path: ["rule", "vouchers"],
        message: "Voucher codes and IDs must be unique",
      });
  })
  .refine(
    (c) => c.rule.kind !== "grant" || !c.pharmacyIds.length,
    "Pharmacy restrictions apply to purchases",
  );
export type CampaignInput = z.infer<typeof campaignInput>;
export type CampaignAudience = CampaignInput["visibility"];
export const campaignSteps = ["details", "schedule", "audience", "reward", "review"] as const;
export type CampaignStep = (typeof campaignSteps)[number];
export const campaignDraftForm = z.strictObject({
  step: z.enum(campaignSteps),
  kind: z.enum(["grant", "multiplier", "bands", "voucher"]),
  customAudience: z.boolean(),
  bandKeys: z.array(z.string().regex(/^\d{1,3}$|^[\da-f-]{36}$/i)).max(100),
  voucherIds: z.array(z.uuid()).max(100),
  values: z.record(z.string().max(64), z.array(z.string().max(10000)).max(500)),
});
export type CampaignDraftForm = z.infer<typeof campaignDraftForm>;

type CampaignFormAudience = CampaignAudience & {
  action?: { kind: string; campaignId: string; actionId: string; purchaseId?: string; from?: string; through?: string };
};

export function campaignInputFromForm(form: CampaignDraftForm): CampaignInput & {
  visibility: CampaignFormAudience;
  eligibility?: CampaignFormAudience;
} {
  const { values, kind, customAudience, bandKeys, voucherIds } = form;
  const all = (name: string) => Object.hasOwn(values, name) ? values[name] : [];
  const checked = (name: string) => all(name).length > 0;
  const val = (name: string) => (all(name)[0] ?? "").trim();
  const number = (name: string) => val(name) ? Number(val(name)) : NaN;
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
  const schedule = (key: string) => ({
    ...dates(key),
    fromTime: val(key + "fromTime") || undefined,
    throughTime: val(key + "throughTime") || undefined,
  });
  const audience = (p: string): CampaignFormAudience => ({
    mayaIds: ids(p + "maya"),
    organizationIds: all(p + "org"),
    mayaJoined: optionalDates(p + "mayaJoined"),
    organizationJoined: optionalDates(p + "organizationJoined"),
    action: val(p + "action") ? {
      kind: val(p + "action"), campaignId: val(p + "actionCampaign"),
      actionId: val(p + "actionId"), purchaseId: val(p + "actionPurchase") || undefined,
      ...optionalDates(p + "action"),
    } : undefined,
  });
  const points = number("points");
  const rule: CampaignInput["rule"] =
    kind === "bands"
      ? {
          kind: "bands",
          bands: bandKeys.map((key) => ({
            minPaisa: Math.round(number(key + "min") * 100),
            maxPaisa: Math.round(number(key + "max") * 100),
            points: number(key + "points"),
          })),
        }
      : kind === "voucher"
        ? {
            kind,
            earnRegularPoints: checked("regular"),
            vouchers: voucherIds.map((id) => {
              const benefitKind = val(id + "benefit");
              const amount = number(id + "amount");
              return {
                id,
                code: val(id + "code"),
                maxUsesPerMember: checked(id + "unlimited")
                  ? null
                  : number(id + "limit"),
                organizationScope: val(id + "scope") as
                  "inherit" | "anyMember" | "selected",
                organizationIds:
                  val(id + "scope") === "selected"
                    ? all(id + "org")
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
                ? number("grantBudget")
                : undefined,
              maxAwardsPerMember: number("grantLimit"),
            };
  return {
    title: { en: val("titleen"), ne: val("titlene") },
    terms: { en: val("termsen"), ne: val("termsne") },
    priority: number("priority"),
    visibility: audience("v"),
    eligibility: customAudience ? audience("e") : undefined,
    display: schedule("display"),
    earning: schedule("earning"),
    pharmacyIds: kind === "grant" ? [] : ids("pharmacies"),
    rule,
  };
}
export type CampaignOffer = Pick<
  CampaignInput,
  "title" | "terms" | "earning" | "pharmacyIds"
> & {
  id: string;
  revision: number;
  rule?: Exclude<CampaignInput["rule"], { kind: "voucher" }>;
  voucherOffer?: boolean;
  voucherRestrictions?: {
    organizationGroups: string[][];
    pharmacyIds: string[];
    requiresMembership: boolean;
    maxUsesPerMember: number | null;
  }[];
};
export type CampaignActivityEntry = {
  at: string;
  actor?: { id: string; name?: string };
};
export type CampaignEditorRow = {
  id: string;
  version: number;
  revision: number;
  status: "draft" | "published" | "paused";
  hasDraft: boolean;
  input: CampaignInput;
  draftForm?: CampaignDraftForm;
  liveSchedule?: Pick<CampaignInput, "display" | "earning">;
  activity: {
    created?: CampaignActivityEntry;
    updated?: CampaignActivityEntry;
    published?: CampaignActivityEntry;
    paused?: CampaignActivityEntry;
  };
};
export type CampaignAnalysis = {
  membersReached: number;
  offerDeliveries: number;
  voucherRedemptions: number;
  linkClaims: number;
  firstDelivery: string | null;
  lastDelivery: string | null;
};
export type CampaignPreview = {
  visible: number;
  eligible: number;
  samplePoints: number;
  checkout?: {
    winner: string;
    points: number;
    regularPoints: number;
    voucherPoints: number;
    discountPaisa: number;
    payablePaisa: number;
    voucherEligible?: boolean;
    voucherCandidate?: { points: number; discountPaisa: number };
    reason?: string;
  };
};
