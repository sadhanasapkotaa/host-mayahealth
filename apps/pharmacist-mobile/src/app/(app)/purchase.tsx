import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const palette = Colors.light;

const REDIRECT_DELAY_MS = 2500;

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

  const [activeMedications, setActiveMedications] = useState<Medication[]>([]);
  const [loadingMedications, setLoadingMedications] = useState(false);

  const [pendingReview, setPendingReview] = useState<Medication[]>([]);
  const [originalEligibleBill, setOriginalEligibleBill] = useState("");
  const [standardDiscount, setStandardDiscount] = useState("");
  const [reward, setReward] = useState<{
    pointsEarned: number;
    availableBalance: number;
  } | null>(null);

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

          if (match) {
            addContinuedMedication(match);
          }
        }
      })
      .catch((error) => {
        console.error("[v0] Failed to load active medications:", error);
      })
      .finally(() => {
        setLoadingMedications(false);
      });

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

      setMessage(
        "Image selected. Tap Analyze image to pre-fill the medication fields.",
      );
    }
  };

  const analyzePrescription = async () => {
    if (!imageUri) return;

    setBusy(true);
    setMessage("Analyzing prescription…");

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

      setMessage(
        "We could not read that image. Try a clearer prescription photo or add the medication manually.",
      );
    } finally {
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
      setMessage("Could not save this purchase. Try again.");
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
        <ScrollView contentContainerStyle={styles.content}>
          <Header storeName={storeConfig.storeName} eyebrow="Record purchase" />

          <Text style={styles.back} onPress={() => router.back()}>
            ← Back
          </Text>

          <Text style={styles.kicker}>
            {customerType === "existing"
              ? "RETURNING CUSTOMER"
              : "PURCHASE RECORD"}
          </Text>

          <Text style={styles.title}>Add today&apos;s medication.</Text>

          <Text style={styles.body}>
            Upload a prescription to pre-fill the medication details, or enter
            them manually.
          </Text>

          {isExisting &&
          (loadingMedications || activeMedications.length > 0) ? (
            <View style={styles.currentCard}>
              <View style={styles.cardHeading}>
                <MaterialCommunityIcons name="pill" size={27} color="#087F78" />
                <Text style={styles.sectionTitle}>Currently taking</Text>
              </View>

              {loadingMedications ? (
                <Text style={styles.body}>Loading medication history…</Text>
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
                          }
                        }}
                      />
                    </View>
                  );
                })
              )}
            </View>
          ) : null}

          {saved ? null : (
            <View style={styles.prescriptionCard}>
              <View style={styles.cardHeading}>
                <View style={styles.uploadIcon}>
                  <MaterialCommunityIcons
                    name="image-plus-outline"
                    size={27}
                    color="#087F78"
                  />
                </View>

                <View style={styles.headingCopy}>
                  <Text style={styles.sectionTitle}>Prescription image</Text>

                  <Text style={styles.body}>
                    Use a clear JPG, PNG, WEBP, or HEIC photo.
                  </Text>
                </View>
              </View>

              {imageUri && (
                <Image source={{ uri: imageUri }} style={styles.preview} />
              )}

              <SecondaryButton
                label="Choose prescription image"
                onPress={selectPrescription}
              />

              {imageUri ? (
                <PrimaryButton
                  label={busy ? "Analyzing prescription…" : "Analyze image"}
                  onPress={analyzePrescription}
                  disabled={busy}
                />
              ) : null}
            </View>
          )}

          {saved ? null : (
            <View style={styles.card}>
              <View style={styles.cardHeading}>
                <MaterialCommunityIcons
                  name="plus-circle"
                  size={27}
                  color="#087F78"
                />

                <Text style={styles.sectionTitle}>
                  {pendingReview.length > 0
                    ? `Add new medication (${pendingReview.length} more detected after this)`
                    : "Add new medication"}
                </Text>
              </View>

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

              <SecondaryButton label="Add medication" onPress={addMedicine} />
            </View>
          )}

          {items.length > 0 && !saved ? (
            <View style={styles.billingCard}>
              <Text style={styles.sectionTitle}>Purchase summary</Text>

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
                Maya Points are calculated automatically at 1% of the eligible
                bill.
              </Text>
            </View>
          ) : null}

          {message ? <Notice>{message}</Notice> : null}

          {items.length > 0 ? (
            <View style={styles.list}>
              <Text style={styles.sectionTitle}>Review medications</Text>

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
    backgroundColor: "rgba(13, 38, 52, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  modalCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: 22,
    padding: 24,
    gap: 16,
    backgroundColor: "#FFFFFF",
  },

  modalTitle: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
  },

  modalBody: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },

  content: {
    paddingBottom: 40,
    gap: 14,
  },

  back: {
    color: "#087F78",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 18,
  },

  kicker: {
    color: "#38516D",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 22,
  },

  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },

  body: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },

  currentCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: "#C9EEE7",
    borderRadius: 18,
    padding: 12,
    backgroundColor: "#EFFBF9",
  },

  prescriptionCard: {
    gap: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#B8DCE8",
    borderRadius: 18,
    padding: 14,
    backgroundColor: "#FFFFFF",
  },

  billingCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: "#C9EEE7",
    borderRadius: 18,
    padding: 18,
    backgroundColor: "#F5FFFD",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },

  totalValue: {
    color: "#087F78",
    fontSize: 18,
    fontWeight: "800",
  },

  pointsHint: {
    color: palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },

  rewardCard: {
    gap: 4,
    borderRadius: 14,
    padding: 14,
    backgroundColor: "#E8F8F2",
  },

  rewardTitle: {
    color: "#087F78",
    fontSize: 14,
    fontWeight: "800",
  },

  rewardPoints: {
    color: "#087F78",
    fontSize: 28,
    fontWeight: "900",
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
    backgroundColor: "#DDF5F1",
    alignItems: "center",
    justifyContent: "center",
  },

  card: {
    gap: 10,
    borderWidth: 1,
    borderColor: "#D2E7ED",
    borderRadius: 18,
    padding: 18,
    backgroundColor: "#FFFFFF",
  },

  sectionTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: "800",
  },

  label: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
  },

  input: {
    borderWidth: 1,
    borderColor: "#D6E8EF",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: palette.text,
    backgroundColor: "#FFFFFF",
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
    borderRadius: 20,
    backgroundColor: "#E8F7FA",
    padding: 18,
  },

  item: {
    color: palette.text,
    fontSize: 16,
    lineHeight: 24,
  },

  savedBlock: {
    gap: 10,
  },

  redirectNote: {
    color: palette.textSecondary,
    fontSize: 15,
    fontWeight: "600",
  },

  medRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: 1,
    borderColor: "#D8ECEF",
    borderRadius: 16,
    padding: 14,
    backgroundColor: "#FFFFFF",
  },

  medInfo: {
    gap: 2,
    flexShrink: 1,
  },
});
