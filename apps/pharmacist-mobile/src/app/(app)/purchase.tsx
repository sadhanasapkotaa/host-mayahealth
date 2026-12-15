import { validMedicineSchedule } from "@mayahealth/types/medication";
import { ApiResponseError } from "@mayahealth/api";
import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { MedicineDetailsForm } from "@/components/medicine-details-form";
import { PrescriptionReviewPanel } from "@/components/prescription-review";
import { apiClient } from "@/lib/api-client";
import type { PrescriptionReview } from "@mayahealth/types/prescription";
import type {
  CreateVisit,
  MedicineDetails,
  VisitItem,
  VisitResult,
} from "@mayahealth/types/visit";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
const palette = Colors.light;
type Medication = VisitItem & { _id: string };
type PurchaseLineItem = VisitItem & { clientLineId: string };
type PurchaseVisitRequest = CreateVisit & {
  pointsToRedeem?: number;
  lineAmounts?: number[];
  voucherCode?: string;
  quoteFingerprint?: string;
};
type VoucherQuote = {
  voucherAvailable: boolean;
  voucherEligible: boolean;
  winner: string;
  points: number;
  payablePaisa: number;
  quoteFingerprint: string;
  reason?: string;
};
type PurchaseVisitResult = Omit<VisitResult, "purchase"> & {
  purchase: { cashPaidAmount?: number; rewardDecision?: { discountPaisa?: number } };
  reward: VisitResult["reward"] & { pointsSpent: number };
};
export default function PurchaseScreen() {
  const router = useRouter();
  const { memberId, continueMedicationId } = useLocalSearchParams<{
    memberId?: string;
    continueMedicationId?: string;
  }>();
  const [review, setReview] = useState<PrescriptionReview | null>(null);
  const [active, setActive] = useState(false);
  const [manualReason, setManualReason] = useState("");
  const [medicineDetails, setMedicineDetails] = useState<
    Record<string, MedicineDetails>
  >({});
  const [items, setItems] = useState<PurchaseLineItem[]>([]);
  const [expandedMedicine, setExpandedMedicine] = useState<number | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [form, setForm] = useState("");
  const [price, setPrice] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [voucher, setVoucher] = useState<VoucherQuote | null>(null);
  const [voucherAvailable, setVoucherAvailable] = useState(false);
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const [voucherNeedsRecheck, setVoucherNeedsRecheck] = useState(false);
  const quoteRevision = useRef(0);
  const [pointsToRedeem, setPointsToRedeem] = useState("");
  const [availablePoints, setAvailablePoints] = useState<number | null>(null);
  const [lineAmounts, setLineAmounts] = useState<Record<string, string>>({});
  const [step, setStep] = useState("review");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PurchaseVisitResult | null>(null);
  const clientVisitId = useRef(randomUUID());
  const submitted = useRef<PurchaseVisitRequest | null>(null);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    if (!memberId) return;
    apiClient
      .request<{ medications: Medication[]; availablePoints?: number }>(
        `/staff-auth/member/${memberId}/medications`,
      )
      .then((response) => {
        setMedications(response.medications ?? []);
        setAvailablePoints(response.availablePoints ?? null);
        const selected = response.medications?.find(
          (m) => m._id === continueMedicationId,
        );
        if (selected)
          setItems((current) =>
            current.some((i) => i.medicationId === selected._id)
              ? current
              : [
                  ...current,
                  {
                    ...selected,
                    medicationId: selected._id,
                    name: selected.name,
                    dosage: selected.dosage,
                    form: selected.form,
                    dose: selected.dose,
                    frequency: selected.frequency,
                    duration: selected.duration,
                    refillsRemaining: selected.refillsRemaining,
                    clientLineId: selected._id,
                  },
                ],
          );
      })
      .catch(() =>
        setMessage(
          "pharmacist-purchase:could_not_load_recorded_medicines_you_can_still_enter_medicines_m_f1a454",
        ),
      );
  }, [memberId, continueMedicationId]);
  const confirmed =
    review?.lines.filter((l) => l.disposition === "confirmed") ?? [];
  const count = items.length + confirmed.length;
  const priceLines = [
    ...items.map((item) => ({ key: `manual:${item.clientLineId}`, name: item.name })),
    ...confirmed.map((line) => ({ key: `rx:${line.lineId}`, name: line.value.n ?? "Medicine" })),
  ];
  const ready = (!active || Boolean(review)) && count > 0;
  useEffect(() => {
    const revision = ++quoteRevision.current;
    setVoucher(null);
    setVoucherAvailable(false);
    setCheckingVoucher(false);
    if (!memberId || step !== "price" || !/^\d+(?:\.\d{1,2})?$/.test(price.trim())) return;
    const paisa = Math.round(Number(price) * 100);
    void apiClient.request<VoucherQuote>("/health/checkout/quote", {
      method: "POST",
      body: JSON.stringify({ memberId, eligiblePaisa: paisa, paidPaisa: paisa }),
    }).then((quote) => {
      if (revision === quoteRevision.current) setVoucherAvailable(quote.voucherAvailable);
    }).catch(() => {});
    return () => { ++quoteRevision.current; };
  }, [memberId, step, price, items, review, lineAmounts, medicineDetails]);

  async function applyVoucher() {
    const revision = ++quoteRevision.current;
    setCheckingVoucher(true);
    setVoucher(null);
    setMessage("");
    const paisa = Math.round(Number(price) * 100);
    try {
      const quote = await apiClient.request<VoucherQuote>("/health/checkout/quote", {
        method: "POST",
        body: JSON.stringify({ memberId, eligiblePaisa: paisa, paidPaisa: paisa, voucherCode }),
      });
      if (revision === quoteRevision.current) {
        setVoucher(quote);
        if (submitted.current && quote.voucherEligible) {
          submitted.current.voucherCode = voucherCode;
          submitted.current.quoteFingerprint = quote.quoteFingerprint;
        }
      }
    } catch {
      if (revision === quoteRevision.current) setMessage("pharmacist-purchase:voucher_unavailable");
    } finally {
      if (revision === quoteRevision.current) setCheckingVoucher(false);
    }
  }
  async function save() {
    if (saving.current || result || checkingVoucher) return;
    if (!submitted.current && voucherCode.trim() && !voucher?.voucherEligible) {
      setMessage("pharmacist-purchase:voucher_unavailable");
      return;
    }
    if (!memberId || !ready) {
      setMessage(
        "pharmacist-purchase:select_a_customer_and_add_or_confirm_at_least_one_medicine_7b7d76",
      );
      return;
    }
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(price.trim()) ||
      !Number.isFinite(Number(price))
    ) {
      setMessage(
        "pharmacist-purchase:enter_a_total_price_in_npr_with_at_most_two_decimal_places_8c0a7b",
      );
      return;
    }
    if (
      priceLines.some((line) => !/^\d+(?:\.\d{1,2})?$/.test(lineAmounts[line.key] ?? "")) ||
      Math.round(priceLines.reduce((sum, line) => sum + Number(lineAmounts[line.key] ?? 0), 0) * 100) !== Math.round(Number(price) * 100)
    ) {
      setMessage("pharmacist-purchase:line_prices_must_match_total");
      return;
    }
    if (
      pointsToRedeem.trim() &&
      (!/^\d+(?:\.\d{1,2})?$/.test(pointsToRedeem.trim()) ||
        !Number.isFinite(Number(pointsToRedeem)) ||
        Number(pointsToRedeem) > (voucher ? voucher.payablePaisa / 100 : Number(price)))
    ) {
      setMessage("pharmacist-purchase:invalid_points_tender");
      return;
    }
    if (
      pointsToRedeem.trim() &&
      availablePoints !== null &&
      Number(pointsToRedeem) > availablePoints
    ) {
      setMessage("pharmacist-purchase:points_exceed_available");
      return;
    }
    const scheduleValid = (item: Partial<VisitItem>) =>
      validMedicineSchedule({
        times: (item.times ?? []).join(","),
        startDate: item.startDate?.slice(0, 10) ?? "",
        endDate: item.endDate?.slice(0, 10) ?? "",
        refillDate: item.refillDate?.slice(0, 10) ?? "",
        quantity: item.quantity == null ? "" : String(item.quantity),
        refillsRemaining:
          item.refillsRemaining == null ? "" : String(item.refillsRemaining),
      });
    if (
      !items.every(scheduleValid) ||
      !confirmed.every((line) =>
        scheduleValid(medicineDetails[line.lineId] ?? {}),
      ) ||
      items.some((item) => item.quantity === 0)
    ) {
      setMessage("common:invalid_schedule");
      return;
    }
    submitted.current ??= {
      clientVisitId: clientVisitId.current,
      memberId,
      totalPrice: Number(price),
      pointsToRedeem: Number(pointsToRedeem || 0),
      lineAmounts: priceLines.map((line) => Number(lineAmounts[line.key])),
      ...(voucher?.voucherEligible ? { voucherCode, quoteFingerprint: voucher.quoteFingerprint } : {}),
      extractionReview: review ?? undefined,
      manualReason: manualReason || undefined,
      items: items.map((item) => ({
        ...item,
        startDate: item.startDate?.slice(0, 10),
        endDate: item.endDate?.slice(0, 10),
        refillDate: item.refillDate?.slice(0, 10),
        times: item.times?.map((time) => time.trim()).filter(Boolean),
      })),
      medicineDetails: Object.fromEntries(
        confirmed
          .filter((line) => medicineDetails[line.lineId])
          .map((line) => [
            line.lineId,
            {
              ...medicineDetails[line.lineId],
              times: medicineDetails[line.lineId].times
                ?.map((time) => time.trim())
                .filter(Boolean),
            },
          ]),
      ),
    };
    setSubmittedOnce(true);
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      setResult(
        await apiClient.request<PurchaseVisitResult>("/health/visits", {
          method: "POST",
          body: JSON.stringify(submitted.current),
        }),
      );
    } catch (error) {
      if (error instanceof ApiResponseError && error.status === 409 &&
          error.body.includes('"pharmacist-purchase:voucher_recheck"')) {
        setVoucher(null);
        setVoucherNeedsRecheck(true);
        setMessage("pharmacist-purchase:voucher_recheck");
        return;
      }
      setMessage(
        error instanceof Error
          ? error.message
          : "pharmacist-purchase:could_not_save_the_visit_retry_save_visit_to_resume_fa06f4",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <Header onBack={() => router.back()} />
          <Text style={styles.title}>
            {result
              ? "pharmacist-purchase:visit_saved_f7133e"
              : "pharmacist-purchase:record_medicines_a6cd97"}
          </Text>
          {message ? <Notice>{message}</Notice> : null}
          {result ? (
            <View style={styles.accordionCard}>
              <Text style={styles.sectionTitle}>
                {uiMessage(
                  "pharmacist-purchase:value_medicines_recorded_3b3505",
                  { v0: result.medicineCount },
                )}
              </Text>
              <Text style={styles.body}>
                {"pharmacist-purchase:total_price_npr_4dcc0c"}
                {result.totalPrice.toFixed(2)}
              </Text>
              <Text style={styles.body}>
                {"pharmacist-purchase:points_earned"} {result.reward.pointsEarned.toFixed(2)}
              </Text>
              {Boolean(result.purchase.rewardDecision?.discountPaisa) && (
                <Text style={styles.body}>
                  {uiMessage("pharmacist-purchase:voucher_discount", {
                    discount: ((result.purchase.rewardDecision?.discountPaisa ?? 0) / 100).toFixed(2),
                  })}
                </Text>
              )}
              {result.reward.pointsSpent > 0 ? (
                <Text style={styles.body}>
                  {"pharmacist-purchase:points_redeemed"} {result.reward.pointsSpent.toFixed(2)}
                </Text>
              ) : null}
              {result.purchase.cashPaidAmount !== undefined ? (
                <Text style={styles.body}>
                  {"pharmacist-purchase:cash_due"} {result.purchase.cashPaidAmount.toFixed(2)}
                </Text>
              ) : null}
              <PrimaryButton
                label="pharmacist-purchase:view_customer_f1e77a"
                onPress={() =>
                  router.replace({
                    pathname: "/(app)/customer-record",
                    params: { memberId },
                  })
                }
              />
              <SecondaryButton
                label="pharmacist-purchase:done_e9b450"
                onPress={() => router.replace("/")}
              />
            </View>
          ) : (
            <>
              <View
                style={{
                  display: step === "review" ? "flex" : "none",
                  gap: 16,
                }}
              >
                <PrescriptionReviewPanel
                  disabled={busy || submittedOnce}
                  onChange={(next, enabled, reason) => {
                    setReview(next);
                    setActive(enabled);
                    if (reason) setManualReason(reason);
                  }}
                />
                <View style={styles.accordionCard}>
                  <Text style={styles.sectionTitle}>
                    {"pharmacist-purchase:add_medicine_manually_512162"}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="pharmacist-purchase:medicine_name_c5a5b8"
                    value={name}
                    onChangeText={setName}
                  />
                  <Field
                    label="pharmacist-purchase:strength_as_written_da8ac2"
                    placeholder="pharmacist-purchase:strength_example"
                    value={strength}
                    onChangeText={setStrength}
                    onLightSurface
                  />
                  <Field
                    label="pharmacist-purchase:form_as_written_8cf0e2"
                    placeholder="pharmacist-purchase:medicine_type_example"
                    value={form}
                    onChangeText={setForm}
                    onLightSurface
                  />
                  <SecondaryButton
                    label="pharmacist-purchase:add_medicine_220411"
                    disabled={!name.trim()}
                    onPress={() => {
                      setItems((previous) => [
                        ...previous,
                        {
                          name: name.trim(),
                          clientLineId: randomUUID(),
                          dosage: strength.trim() || undefined,
                          form: form.trim() || undefined,
                        },
                      ]);
                      setExpandedMedicine(items.length);
                      setName("");
                      setStrength("");
                      setForm("");
                    }}
                  />
                </View>
                {medications.length > 0 && (
                  <View style={styles.accordionCard}>
                    <Text style={styles.sectionTitle}>
                      {"pharmacist-purchase:recorded_medicines_6a27e0"}
                    </Text>
                    <View style={styles.recordedList}>
                      {medications.map((m, index) => {
                        const included = items.some(
                          (i) => i.medicationId === m._id,
                        );
                        return (
                          <Pressable
                            key={m._id}
                            accessibilityRole="checkbox"
                            accessibilityState={{
                              checked: included,
                              disabled: included,
                            }}
                            disabled={included}
                            style={({ pressed }) => [
                              styles.recordedRow,
                              index > 0 && styles.recordedDivider,
                              pressed && styles.recordedPressed,
                            ]}
                            onPress={() =>
                              setItems((previous) => [
                                ...previous,
                                {
                                  ...m,
                                  medicationId: m._id,
                                  name: m.name,
                                  dosage: m.dosage,
                                  form: m.form,
                                  dose: m.dose,
                                  frequency: m.frequency,
                                  duration: m.duration,
                                  refillsRemaining: m.refillsRemaining,
                                  clientLineId: m._id,
                                },
                              ])
                            }
                          >
                            <Text style={styles.recordedCheck}>
                              {included ? "✓" : "+"}
                            </Text>
                            <View style={styles.recordedInfo}>
                              <Text style={styles.recordedName}>
                                {uiMessage(
                                  "pharmacist-purchase:include_value_a3e790",
                                  { v0: m.name },
                                )}
                              </Text>
                              {m.dosage || m.form ? (
                                <Text style={styles.recordedMeta}>
                                  {[m.dosage, m.form]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
                <Text style={[styles.body, { color: palette.textOnNavy }]}>
                  {uiMessage(
                    "pharmacist-purchase:value_medicines_included_c323ba",
                    { v0: count },
                  )}
                </Text>
                {items.map((item, i) => (
                  <View key={i} style={styles.accordionCard}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: expandedMedicine === i }}
                      onPress={() =>
                        setExpandedMedicine(expandedMedicine === i ? null : i)
                      }
                      style={styles.recordedRow}
                    >
                      <Text style={[styles.recordedName, { flex: 1 }]}>
                        {item.name} {item.dosage}
                      </Text>
                      <Text style={styles.recordedCheck}>
                        {expandedMedicine === i ? "−" : "+"}
                      </Text>
                    </Pressable>
                    {expandedMedicine === i ? (
                      <MedicineDetailsForm
                        value={item}
                        onChange={(details) =>
                          setItems((current) =>
                            current.map((medicine, index) =>
                              index === i
                                ? { ...medicine, ...details }
                                : medicine,
                            ),
                          )
                        }
                      />
                    ) : null}
                    <SecondaryButton
                      variant="destructive"
                      label={uiMessage(
                        "pharmacist-purchase:remove_value_a31c68",
                        { v0: item.name },
                      )}
                      onPress={() => {
                        setExpandedMedicine(null);
                        setItems((current) =>
                          current.filter((_, index) => index !== i),
                        );
                      }}
                    />
                  </View>
                ))}
                {confirmed.map((line) => (
                  <View key={line.lineId} style={styles.accordionCard}>
                    <Text style={styles.sectionTitle}>{line.value.n}</Text>
                    <MedicineDetailsForm
                      supplementalOnly
                      value={medicineDetails[line.lineId] ?? {}}
                      onChange={(details) =>
                        setMedicineDetails((current) => ({
                          ...current,
                          [line.lineId]: details,
                        }))
                      }
                    />
                  </View>
                ))}
                {review && count === 0 && (
                  <Notice>
                    {
                      "pharmacist-purchase:add_or_confirm_a_medicine_before_saving_a_purchase_f16076"
                    }
                  </Notice>
                )}
                <PrimaryButton
                  label="pharmacist-purchase:continue_2e0262"
                  disabled={!ready}
                  onPress={() => {
                    setMessage("");
                    setStep("price");
                  }}
                />
              </View>
              {step === "price" && (
                <View style={styles.accordionCard}>
                  <Text style={styles.sectionTitle}>
                    {"pharmacist-purchase:confirmed_medicines_bc7bed"}
                  </Text>
                  {[
                    ...items,
                    ...confirmed.map((l) => ({
                      ...medicineDetails[l.lineId],
                      name: l.value.n!,
                      dosage: l.value.s ?? undefined,
                      form: l.value.f ?? undefined,
                      dose: l.value.d ?? undefined,
                      frequency: l.value.fr ?? undefined,
                      duration: l.value.du ?? undefined,
                      refillsRemaining:
                        medicineDetails[l.lineId]?.refillsRemaining,
                    })),
                  ].map((item, i) => (
                    <View key={i} style={{ gap: 4 }}>
                      <Text style={styles.body}>
                        {item.name} {item.dosage} {item.form}
                      </Text>
                      {item.dose || item.frequency || item.duration ? (
                        <Text style={styles.recordedMeta}>
                          {[item.dose, item.frequency, item.duration]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      ) : null}
                      {item.times?.filter((time) => time.trim()).length ? (
                        <Text style={styles.recordedMeta}>
                          {item.times.map((time) => time.trim()).join(" · ")}
                        </Text>
                      ) : null}
                      {item.instructions ? (
                        <Text style={styles.recordedMeta}>
                          {item.instructions}
                        </Text>
                      ) : null}
                      {item.startDate || item.endDate ? (
                        <Text style={styles.recordedMeta}>
                          {item.startDate?.slice(0, 10)} →{" "}
                          {item.endDate?.slice(0, 10)}
                        </Text>
                      ) : null}
                      {item.refillDate ? (
                        <Text style={styles.recordedMeta}>
                          {"common:refillDate"}: {item.refillDate.slice(0, 10)}
                        </Text>
                      ) : null}
                      {item.refillsRemaining !== undefined ? (
                        <Text style={styles.recordedMeta}>
                          {uiMessage("pharmacist-purchase:refill_count", {
                            v0: item.refillsRemaining,
                          })}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                  <Text style={styles.sectionTitle}>
                    {"pharmacist-purchase:total_price_npr_a80160"}
                  </Text>
                  <TextInput
                    accessibilityLabel="pharmacist-purchase:total_price_npr_a80160"
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={price}
                    onChangeText={setPrice}
                    editable={!submittedOnce}
                  />
                  <Text style={styles.sectionTitle}>
                    {"pharmacist-purchase:line_prices"}
                  </Text>
                  {priceLines.map((line) => (
                    <View key={line.key} style={styles.recordedRow}>
                      <Text style={[styles.body, { flex: 1 }]}>{line.name}</Text>
                      <TextInput
                        accessibilityLabel={`pharmacist-purchase:line_price_${line.name}`}
                        style={[styles.input, { width: 120 }]}
                        keyboardType="decimal-pad"
                        placeholder="NPR"
                        value={lineAmounts[line.key] ?? ""}
                        onChangeText={(value) => setLineAmounts((current) => ({ ...current, [line.key]: value }))}
                        editable={!submittedOnce}
                      />
                    </View>
                  ))}
                  {voucherAvailable || voucherCode ? (
                    <>
                      <TextInput accessibilityLabel="pharmacist-purchase:voucher_code"
                        placeholder="pharmacist-purchase:voucher_code" value={voucherCode}
                        style={styles.input} editable={!submittedOnce || voucherNeedsRecheck} maxLength={40}
                        onChangeText={(code) => {
                          ++quoteRevision.current;
                          setCheckingVoucher(false);
                          setVoucher(null);
                          setVoucherCode(code);
                          if (submitted.current && !code.trim()) {
                            delete submitted.current.voucherCode;
                            delete submitted.current.quoteFingerprint;
                          }
                        }} />
                      <SecondaryButton label="pharmacist-purchase:apply_voucher"
                        disabled={!voucherAvailable || !voucherCode.trim() || busy || checkingVoucher}
                        onPress={applyVoucher} />
                      {voucher && <Notice>{voucher.reason ?? uiMessage(
                        voucher.winner === "voucher" ? "pharmacist-purchase:voucher_wins" : "pharmacist-purchase:voucher_loses",
                        { points: voucher.points, total: (voucher.payablePaisa / 100).toFixed(2) },
                      )}</Notice>}
                    </>
                  ) : null}
                  <Text style={styles.sectionTitle}>
                    {"pharmacist-purchase:points_to_redeem"}
                  </Text>
                  {availablePoints !== null ? (
                    <Text style={styles.body}>
                      {"pharmacist-purchase:available_points"} {availablePoints.toFixed(2)}
                    </Text>
                  ) : null}
                  <TextInput
                    accessibilityLabel="pharmacist-purchase:points_to_redeem"
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={pointsToRedeem}
                    onChangeText={setPointsToRedeem}
                    editable={!submittedOnce}
                    placeholder="0"
                  />
                  <PrimaryButton
                    label={
                      busy
                        ? "common:savingQuestion"
                        : "pharmacist-purchase:save_visit_088088"
                    }
                    loading={busy}
                    disabled={checkingVoucher || Boolean(voucherCode.trim() && !voucher?.voucherEligible)}
                    onPress={save}
                  />
                  <SecondaryButton
                    label="pharmacist-purchase:back_to_medicines_d9e040"
                    disabled={busy || submittedOnce}
                    onPress={() => setStep("review")}
                  />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { gap: 18, paddingBottom: 40 },
  title: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 30,
    color: palette.textOnNavy,
  },
  body: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 16,
    color: palette.header,
  },
  sectionTitle: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 20,
    color: palette.header,
  },
  recordedList: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  recordedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  recordedDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },
  recordedPressed: { backgroundColor: palette.background },
  recordedInfo: { flex: 1, gap: 2 },
  recordedCheck: { color: palette.text, fontSize: 20 },
  recordedName: {
    color: palette.text,
    fontSize: 15,
    fontFamily: fontFamilies.latin.bold,
  },
  recordedMeta: {
    color: palette.textSecondary,
    fontSize: 14,
    fontFamily: fontFamilies.latin.regular,
  },
  accordionCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    padding: 20,
    gap: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    color: palette.header,
    fontSize: 16,
  },
});
