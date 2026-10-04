import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { fontFamilies, withAlpha } from "@mayahealth/theme";
import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { PrescriptionReviewPanel } from "@/components/prescription-review";
import type {
  Correction,
  PrescriptionReview,
} from "@mayahealth/types/prescription";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const palette = Colors.light;

const REDIRECT_DELAY_MS = 2500;

const RETRY_MESSAGE_IMAGE =
  "We could not read the prescription right now. Please wait a moment and try again.";
const RETRY_MESSAGE_TEXT =
  "We could not parse the recent prescription right now. Please wait a moment and try again.";

type Medication = {
  prescriptionLineId?: string;
  _id?: string;
  name: string;
  dosage?: string;
  form?: string;
  frequency?: string;
  times?: string[];
  quantity?: number;
  refillsRemaining?: number;
  refillDate?: string;
  prescriber?: string;
  pharmacy?: string;
  instructions?: string;
  notes?: string;
  continuing?: boolean;
};

function resolveFriendlyMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string | string[] } };
    message?: string;
    status?: number;
    name?: string;
  };

  if (err?.name === "AbortError") {
    return fallback;
  }

  const raw = err?.response?.data?.message ?? err?.message ?? "";

  const backendMessage = Array.isArray(raw) ? raw.join(" ") : String(raw);

  const status = err?.status;

  const looksTechnical =
    !backendMessage ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /Network request failed|Failed to fetch|TypeError|Internal Server Error|Aborted|5\d\d/i.test(
      backendMessage,
    );

  return looksTechnical ? fallback : backendMessage;
}

export default function PurchaseScreen() {
  const router = useRouter();
  const { customerType, memberId, continueMedicationId } =
    useLocalSearchParams<{
      customerType?: string;
      memberId?: string;
      continueMedicationId?: string;
      healthCheck?: string;
    }>();

  const isExisting = customerType === "existing" && !!memberId;

  const [prescriptionReview, setPrescriptionReview] =
    useState<PrescriptionReview | null>(null);
  const [extractionActive, setExtractionActive] = useState(false);
  const [manualReason, setManualReason] = useState("");
  const [medicine, setMedicine] = useState("");
  const [dose, setDose] = useState("");
  const [quantity, setQuantity] = useState("");
  const [form, setForm] = useState("");
  const [frequency, setFrequency] = useState("");
  const [instructions, setInstructions] = useState("");
  const [items, setItems] = useState<Medication[]>([]);
  const scroll = useRef<ScrollView>(null);
  const billingY = useRef(0);
  const [reviewSaved, setReviewSaved] = useState(false);
  const [dispensingQuantities, setDispensingQuantities] = useState<
    Record<string, string>
  >({});
  const dispensingCorrections = useRef<Correction[]>([]);
  function dispensingQuantity(line: PrescriptionReview["lines"][number]) {
    return dispensingQuantities[line.lineId] !== undefined
      ? dispensingQuantities[line.lineId].trim() || null
      : line.value.q;
  }
  function changeDispensingQuantity(
    line: PrescriptionReview["lines"][number],
    value: string,
  ) {
    dispensingCorrections.current.push({
      lineId: line.lineId,
      field: "q",
      before: dispensingQuantity(line),
      after: value.trim() || null,
      at: new Date().toISOString(),
    });
    setDispensingQuantities((previous) => ({
      ...previous,
      [line.lineId]: value,
    }));
  }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [redirectIn, setRedirectIn] = useState(0);

  const [activeMedications, setActiveMedications] = useState<Medication[]>([]);
  const [loadingMedications, setLoadingMedications] = useState(false);
  const [recentHealthCheck, setRecentHealthCheck] = useState<{
    hospitalName?: string;
    doctorName?: string;
    prescriptionNotes?: string;
    diagnosticNotes?: string;
    recordDate?: string;
  } | null>(null);
  const [loadingRecentVisit, setLoadingRecentVisit] = useState(false);
  const [recentVisitApplied, setRecentVisitApplied] = useState(false);
  const [applyingRecent, setApplyingRecent] = useState(false);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    recent: isExisting && !!recentHealthCheck,
    manual: !(isExisting && !!recentHealthCheck),
    active: false,
    review: false,
    billing: false,
  });

  useEffect(() => {
    if (extractionActive)
      setOpenSections((current) => ({
        ...current,
        manual: false,
        review: false,
      }));
  }, [extractionActive]);

  const toggleSection = (section: string) => {
    setOpenSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  };

  const openSectionNow = (section: string) => {
    setOpenSections((current) => ({ ...current, [section]: true }));
  };

  const isSectionOpen = (section: string) => !!openSections[section];

  const [pendingReview, setPendingReview] = useState<Medication[]>([]);
  const [originalEligibleBill, setOriginalEligibleBill] = useState("");
  const [standardDiscount, setStandardDiscount] = useState("");
  const [reward, setReward] = useState<{
    pointsEarned: number;
    availableBalance: number;
  } | null>(null);

  const reviewedItems: Medication[] =
    prescriptionReview?.lines
      .filter((line) => line.disposition === "confirmed")
      .map((line) => ({
        prescriptionLineId: line.lineId,
        name: line.value.n!,
        dosage: line.value.s ?? undefined,
        form: line.value.f ?? undefined,
        frequency: line.value.fr ?? undefined,
        instructions: line.value.d ?? undefined,
        quantity: Number(dispensingQuantity(line)) || undefined,
      })) ?? [];
  const allItems = [...items, ...reviewedItems];

  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
      if (countdownTimer.current) clearInterval(countdownTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!isExisting || !memberId) return;

    setLoadingMedications(true);
    setLoadingRecentVisit(true);

    apiClient
      .request<{ medications: Medication[] }>(
        `/staff-auth/member/${memberId}/medications`,
      )
      .then((response) => {
        const medications = response.medications ?? [];
        setActiveMedications(medications);

        if (continueMedicationId) {
          const match = medications.find(
            (medication) => medication._id === continueMedicationId,
          );

          if (match) addContinuedMedication(match);
        }
      })
      .catch((error) => {
        console.error("[v0] Failed to load active medications:", error);
      })
      .finally(() => setLoadingMedications(false));

    apiClient
      .request<{ healthCheck: typeof recentHealthCheck }>(
        `/health/members/${memberId}/recent-health-check`,
      )
      .then((response) => setRecentHealthCheck(response.healthCheck ?? null))
      .catch((error) => {
        console.error("[v0] Failed to load recent health check:", error);
      })
      .finally(() => setLoadingRecentVisit(false));
  }, [isExisting, memberId, continueMedicationId]);

  const addContinuedMedication = (medication: Medication) => {
    setItems((current) => {
      if (current.some((item) => item._id === medication._id)) {
        return current;
      }

      return [...current, { ...medication, continuing: true }];
    });

    setMessage(`Continuing ${medication.name}. Add another below if needed.`);
  };

  const applyRecentPrescription = async () => {
    const prescription = recentHealthCheck?.prescriptionNotes?.trim();
    if (!prescription || applyingRecent) return;

    setApplyingRecent(true);
    setMessage("Reading the recent prescription…");

    try {
      const response = await apiClient.request<{ medications: Medication[] }>(
        "/health/medications/parse-prescription",
        {
          method: "POST",
          body: JSON.stringify({ prescriptionNotes: prescription }),
        },
      );
      const analyzed = response.medications ?? [];

      if (analyzed.length === 0) {
        setMessage(
          "No medication was detected in the recent prescription. Add it manually below.",
        );
        return;
      }

      const [first, ...rest] = analyzed;
      setPendingReview(rest);
      fillFormWith({ ...first, quantity: first.quantity ?? 1 });
      setRecentVisitApplied(true);
      setMessage(
        `Recent prescription analyzed. Found ${analyzed.length} medication${
          analyzed.length > 1 ? "s" : ""
        }. Review the fields below and tap "Add medication" for each one.`,
      );
    } catch (error) {
      console.error("[v0] Recent prescription parsing failed:", error);

      setMessage(resolveFriendlyMessage(error, RETRY_MESSAGE_TEXT));
    } finally {
      setApplyingRecent(false);
    }
  };

  const fillFormWith = (medication: Medication) => {
    setMedicine(medication.name ?? "");
    setDose(medication.dosage ?? "");
    setForm(medication.form ?? "");
    setFrequency(medication.frequency ?? "");
    setInstructions(medication.instructions ?? "");
    setQuantity(
      medication.quantity !== undefined ? String(medication.quantity) : "",
    );
  };

  const clearForm = () => {
    setMedicine("");
    setDose("");
    setForm("");
    setFrequency("");
    setInstructions("");
    setQuantity("");
  };

  const addMedicine = () => {
    if (!medicine.trim()) return;

    const draft: Medication = {
      name: medicine.trim(),
      dosage: dose.trim() || undefined,
      form: form.trim() || undefined,
      frequency: frequency.trim() || undefined,
      instructions: instructions.trim() || undefined,
      quantity: quantity ? Number(quantity) : undefined,
    };

    setItems((current) => [...current, draft]);

    if (pendingReview.length > 0) {
      const [next, ...rest] = pendingReview;

      setPendingReview(rest);
      fillFormWith(next);

      setMessage(
        rest.length > 0
          ? `Added. ${rest.length} more detected medication${
              rest.length > 1 ? "s" : ""
            } to review below.`
          : "Added. Review the last detected medication below.",
      );
    } else {
      clearForm();
      setMessage("");
    }
  };

  const savePurchase = async () => {
    if (!isExisting || !memberId) {
      setMessage("A valid existing customer is required to record a purchase.");
      return;
    }

    if (extractionActive && !prescriptionReview) {
      setMessage(
        "Finish reading and confirm or reject every prescription line.",
      );
      return;
    }

    if (
      items.length === 0 &&
      !prescriptionReview?.lines.some((l) => l.disposition === "confirmed")
    ) {
      setMessage("Add at least one medication before saving.");
      return;
    }

    const bill = Number(originalEligibleBill);
    const discount = standardDiscount ? Number(standardDiscount) : 0;

    if (!originalEligibleBill.trim() || !Number.isFinite(bill) || bill < 0) {
      setMessage("Enter a valid original eligible bill amount.");
      return;
    }

    if (!Number.isFinite(discount) || discount < 0 || discount > bill) {
      setMessage("Discount must be between zero and the original bill amount.");
      return;
    }

    const finalReview: PrescriptionReview | null = prescriptionReview
      ? {
          ...prescriptionReview,
          lines: prescriptionReview.lines.map((line) => ({
            ...line,
            value: {
              ...line.value,
              ...(line.disposition === "confirmed"
                ? { q: dispensingQuantity(line) }
                : {}),
            },
          })),
          corrections: [
            ...(prescriptionReview.corrections ?? []),
            ...dispensingCorrections.current.filter((correction) =>
              correction.lineId.startsWith(`${prescriptionReview.requestId}:`),
            ),
          ],
        }
      : null;
    if (
      finalReview?.lines.some(
        (line) =>
          line.disposition === "confirmed" &&
          (!/^\d+$/.test(line.value.q ?? "") ||
            !Number.isSafeInteger(Number(line.value.q)) ||
            Number(line.value.q) < 1),
      )
    ) {
      setMessage(
        "Enter quantity to dispense for each confirmed medicine in Billing.",
      );
      return;
    }

    const purchaseItems = [
      ...items.map((item, index) => ({
        medicationId: item._id
          ? String(item._id)
          : `manual-${Date.now()}-${index}`,
        name: item.name,
        dosage: item.dosage,
        form: item.form,
        quantity: Number(item.quantity ?? 1),
        frequency: item.frequency,
      })),
      ...(finalReview?.lines
        .filter((l) => l.disposition === "confirmed")
        .map((line) => ({
          medicationId: `prescription-${line.lineId}`,
          prescriptionLineId: line.lineId,
          name: line.value.n!,
          dosage: line.value.s ?? undefined,
          form: line.value.f ?? undefined,
          dose: line.value.d ?? undefined,
          frequency: line.value.fr ?? undefined,
          duration: line.value.du ?? undefined,
          quantity: Number(line.value.q),
        })) ?? []),
    ];

    const invalidItem = purchaseItems.find(
      (item) => item.quantity < 1 || !Number.isFinite(item.quantity),
    );

    if (invalidItem) {
      setMessage("Each medication must have a valid quantity.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await apiClient.request<{
        reward?: { pointsEarned: number; availableBalance: number };
      }>("/health/purchases", {
        method: "POST",
        body: JSON.stringify({
          memberId,
          extractionReview: finalReview ?? undefined,
          manualReason: manualReason || undefined,
          items: purchaseItems,
          originalEligibleBill: bill,
          standardDiscount: discount,
          customerPaidAmount: bill - discount,
        }),
      });

      setReward(response.reward ?? null);
      setSaved(true);
      setShowCompletion(true);
    } catch (error) {
      console.error("[v0] Failed to save purchase:", error);
      setMessage(
        resolveFriendlyMessage(
          error,
          "Could not save this purchase right now. Please wait a moment and try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const scheduleRedirect = () => {
    setRedirectIn(5);

    const timer = setInterval(() => {
      setRedirectIn((current) => {
        if (current <= 1) {
          clearInterval(timer);
          router.replace("/");
          return 0;
        }

        return current - 1;
      });
    }, 1000);
  };

  const goHomeNow = () => router.replace("/");

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <Modal visible={showCompletion} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Purchase Complete</Text>
              <Text style={styles.modalBody}>
                The medication purchase has been recorded successfully.\n\nWould
                you also like to have a health check?
              </Text>
              <PrimaryButton
                label="Yes, Health Check"
                onPress={() => {
                  setShowCompletion(false);
                  router.replace({
                    pathname: "/(app)/health-check",
                    params: {
                      customerType: customerType ?? "existing",
                      memberId: memberId ?? "",
                    },
                  });
                }}
              />
              <SecondaryButton
                label="Skip & Go Home"
                onPress={() => {
                  setShowCompletion(false);
                  router.replace("/");
                }}
              />
            </View>
          </View>
        </Modal>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />

          <Text style={styles.kicker}>
            {customerType === "existing"
              ? "RETURNING CUSTOMER"
              : "PURCHASE RECORD"}
          </Text>

          <Text style={styles.title}>Add today&apos;s medication.</Text>

          <Text style={[styles.body, styles.pageCopy]}>
            Upload a prescription to pre-fill the medication details, or enter
            them manually.
          </Text>

          {isExisting &&
          (loadingRecentVisit || recentHealthCheck?.prescriptionNotes) ? (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("recent")}
              >
                <MaterialCommunityIcons
                  name="clipboard-text-outline"
                  size={24}
                  color={palette.accent}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>
                    Recent visit {recentVisitApplied ? "✓" : ""}
                  </Text>
                  <Text style={styles.body}>
                    {recentHealthCheck?.recordDate ?? "Latest health check"}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("recent") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.header}
                />
              </TouchableOpacity>
              {isSectionOpen("recent") &&
                (loadingRecentVisit ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={palette.accent} />
                    <Text style={styles.body}>
                      Loading recent health check…
                    </Text>
                  </View>
                ) : recentHealthCheck ? (
                  <View style={styles.accordionBody}>
                    <Text style={styles.label}>
                      {[
                        recentHealthCheck.hospitalName,
                        recentHealthCheck.doctorName
                          ? `Dr. ${recentHealthCheck.doctorName}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Recent pharmacist health screening"}
                    </Text>
                    <Text style={styles.body}>
                      {recentHealthCheck.prescriptionNotes}
                    </Text>
                    <SecondaryButton
                      label={
                        applyingRecent
                          ? "Reading prescription…"
                          : recentVisitApplied
                            ? "Added for review"
                            : "Use recent prescription"
                      }
                      onPress={async () => {
                        await applyRecentPrescription();
                        openSectionNow("review");
                      }}
                    />

                    {applyingRecent ? (
                      <View style={styles.loadingRow}>
                        <ActivityIndicator size="small" color={palette.accent} />
                        <Text style={styles.loadingText}>
                          Detecting medications from the recent visit…
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null)}
            </View>
          ) : null}

          {isExisting &&
          (loadingMedications || activeMedications.length > 0) ? (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("active")}
              >
                <MaterialCommunityIcons
                  name="pill"
                  size={24}
                  color={palette.accent}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Currently taking</Text>
                  <Text style={styles.body}>
                    {activeMedications.length} active medications
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("active") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.header}
                />
              </TouchableOpacity>
              {isSectionOpen("active") && (
                <View style={styles.accordionBody}>
                  {loadingMedications ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={palette.accent} />
                      <Text style={styles.body}>
                        Loading medication history…
                      </Text>
                    </View>
                  ) : (
                    activeMedications.map((medication) => {
                      const alreadyAdded = items.some(
                        (item) => item._id === medication._id,
                      );
                      return (
                        <View key={medication._id} style={styles.medRow}>
                          <View style={styles.medInfo}>
                            <Text style={styles.label}>{medication.name}</Text>
                            <Text style={styles.body}>
                              {[medication.dosage, medication.frequency]
                                .filter(Boolean)
                                .join(" · ")}
                            </Text>
                          </View>
                          <SecondaryButton
                            label={alreadyAdded ? "Added" : "Continue"}
                            onPress={() => {
                              if (!alreadyAdded) {
                                addContinuedMedication(medication);
                                openSectionNow("review");
                              }
                            }}
                          />
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </View>
          ) : null}

          {!saved && (
            <PrescriptionReviewPanel
              disabled={busy || reviewSaved}
              onChange={(review, active, reason) => {
                setPrescriptionReview(review);
                setExtractionActive(active);
                if (reason) setManualReason(reason);
              }}
            />
          )}

          {saved ? null : (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("manual")}
              >
                <MaterialCommunityIcons
                  name="plus-circle"
                  size={24}
                  color={palette.accent}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Add new medication</Text>
                  <Text style={styles.body}>Enter medication manually</Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("manual") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.header}
                />
              </TouchableOpacity>
              {isSectionOpen("manual") && (
                <View style={styles.accordionBody}>
                  <Text style={styles.label}>Medicine name</Text>
                  <TextInput
                    value={medicine}
                    onChangeText={setMedicine}
                    placeholder="Metformin"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <Text style={styles.label}>Dose</Text>
                  <TextInput
                    value={dose}
                    onChangeText={setDose}
                    placeholder="500 mg"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <Text style={styles.label}>Form</Text>
                  <TextInput
                    value={form}
                    onChangeText={setForm}
                    placeholder="Tablet"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <Text style={styles.label}>Frequency</Text>
                  <TextInput
                    value={frequency}
                    onChangeText={setFrequency}
                    placeholder="Twice daily"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <Text style={styles.label}>Instructions</Text>
                  <TextInput
                    value={instructions}
                    onChangeText={setInstructions}
                    placeholder="Take with food"
                    placeholderTextColor={palette.textSecondary}
                    style={[styles.input, styles.multiline]}
                    multiline
                  />
                  <Text style={styles.label}>Quantity</Text>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    placeholder="30"
                    keyboardType="number-pad"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <SecondaryButton
                    label="Add medication"
                    onPress={() => {
                      addMedicine();
                      openSectionNow("review");
                    }}
                  />
                </View>
              )}
            </View>
          )}

          {allItems.length > 0 && !saved && !extractionActive ? (
            <View
              style={styles.accordionCard}
              onLayout={(event) => {
                billingY.current = event.nativeEvent.layout.y;
              }}
            >
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("review")}
              >
                <MaterialCommunityIcons
                  name="clipboard-check-outline"
                  size={24}
                  color={palette.accent}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Today's medications</Text>
                  <Text style={styles.body}>
                    {allItems.length} medication
                    {allItems.length === 1 ? "" : "s"}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("review") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.header}
                />
              </TouchableOpacity>
              {isSectionOpen("review") && (
                <View style={styles.accordionBody}>
                  {allItems.map((item, index) => (
                    <View
                      key={`${item.name}-${index}`}
                      style={styles.medicationSummary}
                    >
                      <Text style={styles.label}>✓ {item.name}</Text>
                      <Text style={styles.body}>
                        {[item.dosage, item.form].filter(Boolean).join(" · ")}{" "}
                        {item.quantity ? `· Qty ${item.quantity}` : ""}
                      </Text>
                      <Text style={styles.badge}>
                        {item.prescriptionLineId
                          ? "Reviewed prescription"
                          : item.continuing
                            ? "Continuing"
                            : recentVisitApplied
                              ? "Recent prescription"
                              : "Manual"}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {allItems.length > 0 && !saved && !extractionActive ? (
            <View
              style={styles.accordionCard}
              onLayout={(event) => {
                billingY.current = event.nativeEvent.layout.y;
              }}
            >
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("billing")}
              >
                <MaterialCommunityIcons
                  name="credit-card-outline"
                  size={24}
                  color={palette.accent}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Billing</Text>
                  <Text style={styles.body}>Enter purchase amount</Text>
                </View>
                <MaterialCommunityIcons
                  name={
                    isSectionOpen("billing") ? "chevron-up" : "chevron-down"
                  }
                  size={24}
                  color={palette.header}
                />
              </TouchableOpacity>
              {isSectionOpen("billing") && (
                <View style={styles.accordionBody}>
                  {prescriptionReview && (
                    <View style={styles.dispensingBlock}>
                      <Text style={styles.sectionTitle}>
                        Dispensing quantities
                      </Text>
                      <Text style={styles.body}>
                        Number of units being supplied. Never inferred from
                        strength.
                      </Text>
                      {prescriptionReview.lines
                        .filter((line) => line.disposition === "confirmed")
                        .map((line) => (
                          <View key={line.lineId} style={styles.dispensingRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.label}>{line.value.n}</Text>
                              {line.value.s && (
                                <Text style={styles.body}>{line.value.s}</Text>
                              )}
                            </View>
                            <TextInput
                              accessibilityLabel={`Quantity to dispense for ${line.value.n}`}
                              value={
                                dispensingQuantities[line.lineId] ??
                                line.value.q ??
                                ""
                              }
                              onChangeText={(value) =>
                                changeDispensingQuantity(line, value)
                              }
                              placeholder="Qty"
                              keyboardType="number-pad"
                              editable={!busy}
                              style={[styles.input, { width: 90 }]}
                            />
                          </View>
                        ))}
                    </View>
                  )}
                  <Text style={styles.label}>Original eligible bill</Text>
                  <TextInput
                    value={originalEligibleBill}
                    onChangeText={setOriginalEligibleBill}
                    placeholder="2000"
                    keyboardType="decimal-pad"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <Text style={styles.label}>Standard discount</Text>
                  <TextInput
                    value={standardDiscount}
                    onChangeText={setStandardDiscount}
                    placeholder="200"
                    keyboardType="decimal-pad"
                    placeholderTextColor={palette.textSecondary}
                    style={styles.input}
                  />
                  <View style={styles.totalRow}>
                    <Text style={styles.label}>Customer pays</Text>
                    <Text style={styles.totalValue}>
                      NPR{" "}
                      {Math.max(
                        0,
                        (Number(originalEligibleBill) || 0) -
                          (Number(standardDiscount) || 0),
                      ).toFixed(2)}
                    </Text>
                  </View>
                  <Text style={styles.pointsHint}>
                    Maya Points are calculated automatically at 1% of the
                    eligible bill.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {message ? <Notice>{message}</Notice> : null}

          {(saved || !extractionActive) && allItems.length > 0 ? (
            <View style={styles.list}>
              <Text style={[styles.sectionTitle, styles.sectionTitleOnNavy]}>
                Review medications
              </Text>

              {allItems.map((item, index) => (
                <Text key={`${item.name}-${index}`} style={styles.item}>
                  • {item.name}
                  {item.dosage ? ` · ${item.dosage}` : ""}
                  {item.quantity ? ` · Qty ${item.quantity}` : ""}
                  {item.continuing ? " · (continuing)" : ""}
                </Text>
              ))}

              {saved ? (
                <View style={styles.savedBlock}>
                  <Notice tone="success">
                    Purchase saved. Confirmation is queued.
                  </Notice>

                  {reward ? (
                    <View style={styles.rewardCard}>
                      <Text style={styles.rewardTitle}>Maya Points earned</Text>

                      <Text style={styles.rewardPoints}>
                        +{reward.pointsEarned.toFixed(2)}
                      </Text>

                      <Text style={styles.body}>
                        Available balance: {reward.availableBalance.toFixed(2)}{" "}
                        points
                      </Text>
                    </View>
                  ) : null}

                  <Text style={styles.redirectNote}>
                    {redirectIn > 0
                      ? `Returning to home in ${redirectIn}s…`
                      : "Returning to home…"}
                  </Text>

                  <PrimaryButton label="Go to home now" onPress={goHomeNow} />
                </View>
              ) : !extractionActive ? (
                <PrimaryButton
                  label={busy ? "Saving…" : "Save purchase and finish"}
                  onPress={savePurchase}
                  disabled={busy || (extractionActive && !prescriptionReview)}
                />
              ) : null}
            </View>
          ) : null}

          {saved ? null : (
            <SecondaryButton
              label="Finish without recording"
              onPress={() => router.replace("/")}
            />
          )}
        </ScrollView>
        {extractionActive && !saved && (
          <View style={styles.reviewFooter}>
            {reviewSaved ? (
              <>
                <Notice tone="success">
                  Prescription review saved. No purchase created.
                </Notice>
                <PrimaryButton
                  label="Done"
                  onPress={() => router.replace("/")}
                />
              </>
            ) : (
              <PrimaryButton
                label={busy ? "Saving review" : "Finish prescription review"}
                disabled={
                  busy ||
                  !prescriptionReview ||
                  prescriptionReview.lines.length === 0
                }
                onPress={async () => {
                  if (!prescriptionReview || busy) return;
                  setBusy(true);
                  setMessage("");
                  try {
                    await apiClient.request(
                      `/health/prescriptions/${prescriptionReview.requestId}/review`,
                      {
                        method: "POST",
                        body: JSON.stringify(prescriptionReview),
                      },
                    );
                    setReviewSaved(true);
                  } catch {
                    setMessage(
                      "Could not save prescription review. Try again.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            )}
          </View>
        )}
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dispensingBlock: {
    gap: 12,
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#DCE3EB",
  },
  dispensingRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  reviewFooter: {
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#DCE3EB",
  },
  safe: {
    flex: 1,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  modalCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.card,
    padding: 24,
    gap: 16,
    backgroundColor: palette.surface,
  },

  modalTitle: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",

    fontFamily: fontFamilies.latin.bold,
  },

  modalBody: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",

    fontFamily: fontFamilies.latin.regular,
  },

  content: {
    paddingBottom: 40,
    gap: 14,
  },

  kicker: {
    color: palette.textOnNavy,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 22,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.text,
    fontSize: 16,
    lineHeight: 24,

    fontFamily: fontFamilies.latin.regular,
  },
  pageCopy: { color: palette.textOnNavy, opacity: 0.82 },

  currentCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 18,
    padding: 12,
    backgroundColor: palette.infoSoft,
  },

  accordionCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 18,
    padding: 14,
    backgroundColor: palette.surface,
  },

  accordionHeader: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  accordionCopy: {
    flex: 1,
    gap: 2,
  },

  accordionBody: {
    gap: 10,
    paddingTop: 8,
  },

  medicationSummary: {
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderSubtle,
    paddingVertical: 8,
  },

  badge: {
    alignSelf: "flex-start",
    color: palette.text,
    backgroundColor: palette.accentSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 12,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  prescriptionCard: {
    gap: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: palette.borderSubtle,
    borderRadius: 18,
    padding: 14,
    backgroundColor: palette.surface,
  },

  billingCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 18,
    padding: 18,
    backgroundColor: palette.surface,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },

  totalValue: {
    color: palette.header,
    fontSize: 18,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  pointsHint: {
    color: palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,

    fontFamily: fontFamilies.latin.regular,
  },

  rewardCard: {
    gap: 4,
    borderRadius: 14,
    padding: 14,
    backgroundColor: palette.accentSoft,
  },

  rewardTitle: {
    color: palette.header,
    fontSize: 14,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  rewardPoints: {
    color: palette.header,
    fontSize: 28,
    fontWeight: "900",

    fontFamily: fontFamilies.latin.bold,
  },

  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  headingCopy: {
    flex: 1,
    gap: 2,
  },

  uploadIcon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  card: {
    gap: 10,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 18,
    padding: 18,
    backgroundColor: palette.surface,
  },

  sectionTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  sectionTitleOnNavy: {
    color: palette.textOnNavy,
  },

  label: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  input: {
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 16,
    color: palette.text,
    backgroundColor: palette.surface,

    fontFamily: fontFamilies.latin.regular,
  },

  multiline: {
    minHeight: 76,
    textAlignVertical: "top",
  },

  preview: {
    width: "100%",
    height: 180,
    borderRadius: 14,
  },

  list: {
    gap: 12,
    borderRadius: radius.xl,
    backgroundColor: palette.infoSoft,
    borderWidth: 1,
    borderColor: withAlpha(palette.background, 0.28),
    padding: 18,
  },

  item: {
    color: palette.textOnNavy,
    fontSize: 16,
    lineHeight: 24,

    fontFamily: fontFamilies.latin.regular,
  },

  savedBlock: {
    gap: 10,
  },

  redirectNote: {
    color: palette.textOnNavy,
    fontSize: 15,
    fontWeight: "600",

    fontFamily: fontFamilies.latin.semiBold,
  },

  medRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: radius.lg,
    padding: 14,
    backgroundColor: palette.surface,
  },

  medInfo: {
    gap: 2,
    flexShrink: 1,
  },

  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },

  loadingText: {
    color: palette.textSecondary,
    fontSize: 14,
    flexShrink: 1,

    fontFamily: fontFamilies.latin.regular,
  },

  doneText: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,

    fontFamily: fontFamilies.latin.bold,
  },

  slowHintRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 4,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: palette.warningSoft,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },

  slowHintText: {
    color: palette.header,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    flexShrink: 1,

    fontFamily: fontFamilies.latin.semiBold,
  },

  retryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 4,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: palette.errorSoft,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },

  retryText: {
    color: palette.error,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    flexShrink: 1,

    fontFamily: fontFamilies.latin.semiBold,
  },
});
