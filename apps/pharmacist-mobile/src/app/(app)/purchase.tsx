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
import { storeConfig } from "@/config/store-config";
import { Colors, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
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

// Progressive "still working" timings (ms).
const SLOW_HINT_DELAY_MS = 5000;
const VERY_SLOW_HINT_DELAY_MS = 15000;
const ALMOST_DONE_HINT_DELAY_MS = 45000;

// Client-side hard cap. If the request hasn't completed by then,
// we abort and show the retry message. Keep slightly above the
// backend's TOTAL_BUDGET_MS (60s) so the backend has a chance to
// answer first.
const CLIENT_TIMEOUT_MS = 65_000;

// Fallback messages if the backend doesn't send a friendly one.
const RETRY_MESSAGE_IMAGE =
  "We could not read the prescription right now. Please wait a moment and try again.";
const RETRY_MESSAGE_TEXT =
  "We could not parse the recent prescription right now. Please wait a moment and try again.";

type Medication = {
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

/**
 * Tries to extract a user-friendly message from whatever the
 * apiClient throws. If it looks technical/empty, returns the
 * supplied fallback instead.
 */
function resolveFriendlyMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string | string[] } };
    message?: string;
    status?: number;
    name?: string;
  };

  // Our own abort → always the friendly fallback.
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

  const [medicine, setMedicine] = useState("");
  const [dose, setDose] = useState("");
  const [quantity, setQuantity] = useState("");
  const [form, setForm] = useState("");
  const [frequency, setFrequency] = useState("");
  const [instructions, setInstructions] = useState("");
  const [items, setItems] = useState<Medication[]>([]);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState("image/jpeg");
  const [imageFileName, setImageFileName] = useState("prescription.jpg");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [redirectIn, setRedirectIn] = useState(0);

  // Tracks whether the current image has been analyzed successfully.
  const [imageAnalyzed, setImageAnalyzed] = useState(false);

  // Whether the last analyze attempt failed (shows Retry button).
  const [analyzeFailed, setAnalyzeFailed] = useState(false);

  // Progressive "still analyzing" hint state.
  const [slowHint, setSlowHint] = useState<string | null>(null);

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

  // ── Accordion state (independent per section) ─────────────────────────────
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    recent: isExisting && !!recentHealthCheck,
    manual: !(isExisting && !!recentHealthCheck),
    active: false,
    upload: false,
    review: false,
    billing: false,
  });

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

  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Timers for the progressive "still analyzing" hint.
  const slowHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verySlowHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const almostDoneHintTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Client-side abort + timeout for the OCR request.
  const abortControllerRef = useRef<AbortController | null>(null);
  const clientTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
      if (countdownTimer.current) clearInterval(countdownTimer.current);
      if (slowHintTimer.current) clearTimeout(slowHintTimer.current);
      if (verySlowHintTimer.current) clearTimeout(verySlowHintTimer.current);
      if (almostDoneHintTimer.current)
        clearTimeout(almostDoneHintTimer.current);
      if (clientTimeoutRef.current) clearTimeout(clientTimeoutRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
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

    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const selectPrescription = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setMessage("Allow photo access to upload a prescription.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
      allowsEditing: false,
      exif: false,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const mimeType = asset.mimeType ?? "image/jpeg";
      const extension =
        mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1];

      setImageUri(asset.uri);
      setImageMimeType(mimeType);
      setImageFileName(asset.fileName ?? `prescription.${extension}`);

      // A new image has been picked — reset all analyze state.
      setImageAnalyzed(false);
      setAnalyzeFailed(false);
      setSlowHint(null);

      setMessage(
        "Image selected. Tap Analyze image to pre-fill the medication fields.",
      );
    }
  };

  /**
   * Clears any pending progressive-hint timers and resets the hint text.
   */
  const clearSlowHintTimers = () => {
    if (slowHintTimer.current) {
      clearTimeout(slowHintTimer.current);
      slowHintTimer.current = null;
    }
    if (verySlowHintTimer.current) {
      clearTimeout(verySlowHintTimer.current);
      verySlowHintTimer.current = null;
    }
    if (almostDoneHintTimer.current) {
      clearTimeout(almostDoneHintTimer.current);
      almostDoneHintTimer.current = null;
    }
    setSlowHint(null);
  };

  /**
   * Starts progressive "still working" hints:
   *  - 5s  → gentle nudge
   *  - 15s → moderate nudge
   *  - 45s → "almost done, please don't close"
   */
  const startSlowHintTimers = () => {
    clearSlowHintTimers();

    slowHintTimer.current = setTimeout(() => {
      setSlowHint(
        "Still analyzing your prescription… please give it a minute while we read it.",
      );
    }, SLOW_HINT_DELAY_MS);

    verySlowHintTimer.current = setTimeout(() => {
      setSlowHint(
        "Taking longer than usual — the service is busy. Please wait a moment; we'll keep trying.",
      );
    }, VERY_SLOW_HINT_DELAY_MS);

    almostDoneHintTimer.current = setTimeout(() => {
      setSlowHint(
        "Almost done — the AI service is under heavy load. Please don't close this screen.",
      );
    }, ALMOST_DONE_HINT_DELAY_MS);
  };

  /**
   * Clears client-side abort/timeout state.
   */
  const clearClientTimeout = () => {
    if (clientTimeoutRef.current) {
      clearTimeout(clientTimeoutRef.current);
      clientTimeoutRef.current = null;
    }
    abortControllerRef.current = null;
  };

  const analyzePrescription = async () => {
    if (!imageUri) return;

    setBusy(true);
    setImageAnalyzed(false);
    setAnalyzeFailed(false);
    setMessage("Analyzing prescription…");
    startSlowHintTimers();

    // Fresh abort controller + client-side timeout.
    const controller = new AbortController();
    abortControllerRef.current = controller;

    clientTimeoutRef.current = setTimeout(() => {
      console.warn(
        `[v0] Prescription OCR client-side timeout after ${CLIENT_TIMEOUT_MS}ms — aborting.`,
      );
      controller.abort();
    }, CLIENT_TIMEOUT_MS);

    try {
      const response =
        Platform.OS === "web"
          ? await (async () => {
              const formData = new FormData();
              const imageResponse = await fetch(imageUri);
              const imageBlob = await imageResponse.blob();

              formData.append("file", imageBlob, imageFileName);

              return apiClient.upload<{ medications: Medication[] }>(
                "/health/medications/ocr",
                formData,
              );
            })()
          : await apiClient.uploadFile<{ medications: Medication[] }>(
              "/health/medications/ocr",
              imageUri,
              imageFileName,
              imageMimeType,
            );

      const analyzed = response.medications ?? [];

      if (analyzed.length > 0) {
        const [first, ...rest] = analyzed;

        setPendingReview(rest);
        fillFormWith(first);
        setImageAnalyzed(true);
      }

      setMessage(
        analyzed.length
          ? `Prescription analyzed. Found ${analyzed.length} medication${
              analyzed.length > 1 ? "s" : ""
            }. Review the fields below and tap "Add medication" for each one.`
          : "No medication was detected. Add it manually below.",
      );
    } catch (error) {
      console.error("[v0] Prescription OCR failed:", error);

      setImageAnalyzed(false);
      setAnalyzeFailed(true);

      setMessage(resolveFriendlyMessage(error, RETRY_MESSAGE_IMAGE));
    } finally {
      clearClientTimeout();
      clearSlowHintTimers();
      setBusy(false);
    }
  };

  const savePurchase = async () => {
    if (!isExisting || !memberId) {
      setMessage("A valid existing customer is required to record a purchase.");
      return;
    }

    if (items.length === 0) {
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

    const purchaseItems = items.map((item, index) => ({
      medicationId: item._id
        ? String(item._id)
        : `manual-${Date.now()}-${index}`,
      name: item.name,
      dosage: item.dosage,
      form: item.form,
      quantity: Number(item.quantity ?? 1),
    }));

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
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Record purchase"
            onBack={() => router.back()}
          />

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
                  color={palette.gold}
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
                  color={palette.navy}
                />
              </TouchableOpacity>
              {isSectionOpen("recent") &&
                (loadingRecentVisit ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={palette.gold} />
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
                        <ActivityIndicator size="small" color={palette.gold} />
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
                  color={palette.gold}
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
                  color={palette.navy}
                />
              </TouchableOpacity>
              {isSectionOpen("active") && (
                <View style={styles.accordionBody}>
                  {loadingMedications ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={palette.gold} />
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

          {saved ? null : (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("upload")}
              >
                <MaterialCommunityIcons
                  name="image-plus-outline"
                  size={24}
                  color={palette.gold}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>
                    Prescription image {imageAnalyzed ? "✓" : ""}
                  </Text>
                  <Text style={styles.body}>
                    {imageAnalyzed
                      ? "Image analyzed successfully"
                      : "Upload and analyze a prescription"}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("upload") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.navy}
                />
              </TouchableOpacity>
              {isSectionOpen("upload") && (
                <View style={styles.accordionBody}>
                  <Text style={styles.body}>
                    Use a clear JPG, PNG, WEBP, or HEIC photo.
                  </Text>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.preview} />
                  ) : null}
                  <SecondaryButton
                    label="Choose prescription image"
                    onPress={selectPrescription}
                  />
                  {imageUri ? (
                    <PrimaryButton
                      label={
                        busy
                          ? "Analyzing prescription…"
                          : imageAnalyzed
                            ? "Analyzed ✓  Done"
                            : analyzeFailed
                              ? "Try again"
                              : "Analyze image"
                      }
                      onPress={async () => {
                        if (imageAnalyzed) return;
                        await analyzePrescription();
                        openSectionNow("review");
                      }}
                      disabled={busy || imageAnalyzed}
                    />
                  ) : null}

                  {imageAnalyzed ? (
                    <View style={styles.loadingRow}>
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={18}
                        color={palette.teal}
                      />
                      <Text style={styles.doneText}>
                        Prescription analyzed. Medications are ready below.
                      </Text>
                    </View>
                  ) : null}

                  {busy && slowHint ? (
                    <View style={styles.slowHintRow}>
                      <MaterialCommunityIcons
                        name="timer-sand"
                        size={18}
                        color={palette.navy}
                      />
                      <Text style={styles.slowHintText}>{slowHint}</Text>
                    </View>
                  ) : null}

                  {busy ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={palette.gold} />
                      <Text style={styles.loadingText}>
                        Detecting medications from the image…
                      </Text>
                    </View>
                  ) : null}

                  {!busy && analyzeFailed ? (
                    <View style={styles.retryRow}>
                      <MaterialCommunityIcons
                        name="alert-circle-outline"
                        size={18}
                        color={palette.error}
                      />
                      <Text style={styles.retryText}>
                        The last attempt did not finish. Tap “Try again” to
                        re-scan the same image.
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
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
                  color={palette.gold}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Add new medication</Text>
                  <Text style={styles.body}>Enter medication manually</Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("manual") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.navy}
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

          {items.length > 0 && !saved ? (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("review")}
              >
                <MaterialCommunityIcons
                  name="clipboard-check-outline"
                  size={24}
                  color={palette.gold}
                />
                <View style={styles.accordionCopy}>
                  <Text style={styles.sectionTitle}>Today's medications</Text>
                  <Text style={styles.body}>
                    {items.length} medication{items.length === 1 ? "" : "s"}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={isSectionOpen("review") ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={palette.navy}
                />
              </TouchableOpacity>
              {isSectionOpen("review") && (
                <View style={styles.accordionBody}>
                  {items.map((item, index) => (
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
                        {item.continuing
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

          {items.length > 0 && !saved ? (
            <View style={styles.accordionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => toggleSection("billing")}
              >
                <MaterialCommunityIcons
                  name="credit-card-outline"
                  size={24}
                  color={palette.gold}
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
                  color={palette.navy}
                />
              </TouchableOpacity>
              {isSectionOpen("billing") && (
                <View style={styles.accordionBody}>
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

          {items.length > 0 ? (
            <View style={styles.list}>
              <Text style={[styles.sectionTitle, styles.sectionTitleOnNavy]}>
                Review medications
              </Text>

              {items.map((item, index) => (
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
              ) : (
                <PrimaryButton
                  label={busy ? "Saving…" : "Save purchase and finish"}
                  onPress={savePurchase}
                  disabled={busy}
                />
              )}
            </View>
          ) : null}

          {saved ? null : (
            <SecondaryButton
              label="Finish without recording"
              onPress={() => router.replace("/")}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
    color: palette.navy,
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
    color: palette.navy,
    fontSize: 14,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  rewardPoints: {
    color: palette.navy,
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
    borderColor: withAlpha(palette.cream, 0.28),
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
    color: palette.teal,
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
    color: palette.navy,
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
