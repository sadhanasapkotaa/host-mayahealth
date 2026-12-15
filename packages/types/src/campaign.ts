import { z } from "zod";

const date = z.iso.date();
const window = z
  .strictObject({ from: date, through: date })
  .refine((w) => w.from <= w.through, "Start must precede end");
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
    display: window,
    earning: window,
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
export type CampaignEditorRow = {
  id: string;
  version: number;
  revision: number;
  status: "draft" | "published" | "paused";
  hasDraft: boolean;
  input: CampaignInput;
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
