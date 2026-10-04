import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { PrescriptionReviewPanel } from "@/components/prescription-review";
import { apiClient } from "@/lib/api-client";
import type { PrescriptionReview } from "@mayahealth/types/prescription";
import type {
  CreateVisit,
  VisitItem,
  VisitResult,
} from "@mayahealth/types/visit";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, View } from "react-native";
const palette = Colors.light;
type Medication = VisitItem & { _id: string };
export default function PurchaseScreen() {
  const router = useRouter();
  const { memberId, continueMedicationId } = useLocalSearchParams<{
    memberId?: string;
    continueMedicationId?: string;
  }>();
  const [review, setReview] = useState<PrescriptionReview | null>(null);
  const [active, setActive] = useState(false);
  const [manualReason, setManualReason] = useState("");
  const [items, setItems] = useState<VisitItem[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [form, setForm] = useState("");
  const [price, setPrice] = useState("");
  const [step, setStep] = useState("review");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VisitResult | null>(null);
  const clientVisitId = useRef(randomUUID());
  const submitted = useRef<CreateVisit | null>(null);
  const saving = useRef(false);
  useEffect(() => {
    if (!memberId) return;
    apiClient
      .request<{ medications: Medication[] }>(
        `/staff-auth/member/${memberId}/medications`,
      )
      .then((response) => {
        setMedications(response.medications ?? []);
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
                    medicationId: selected._id,
                    name: selected.name,
                    dosage: selected.dosage,
                    form: selected.form,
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
  const ready = (!active || Boolean(review)) && count > 0;
  async function save() {
    if (saving.current || result) return;
    if (!memberId || !ready) {
      setMessage("pharmacist-purchase:select_a_customer_and_add_or_confirm_at_least_one_medicine_7b7d76");
      return;
    }
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(price.trim()) ||
      !Number.isFinite(Number(price))
    ) {
      setMessage("pharmacist-purchase:enter_a_total_price_in_npr_with_at_most_two_decimal_places_8c0a7b");
      return;
    }
    submitted.current ??= {
      clientVisitId: clientVisitId.current,
      memberId,
      totalPrice: Number(price),
      extractionReview: review ?? undefined,
      manualReason: manualReason || undefined,
      items,
    };
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      setResult(
        await apiClient.request<VisitResult>("/health/visits", {
          method: "POST",
          body: JSON.stringify(submitted.current),
        }),
      );
    } catch (error) {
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
            {result ? "pharmacist-purchase:visit_saved_f7133e" : "pharmacist-purchase:record_medicines_a6cd97"}
          </Text>
          {message ? <Notice>{message}</Notice> : null}
          {result ? (
            <View style={styles.accordionCard}>
              <Text style={styles.sectionTitle}>{uiMessage("pharmacist-purchase:value_medicines_recorded_3b3505", { v0: result.medicineCount })}</Text>
              <Text style={styles.body}>
                {"pharmacist-purchase:total_price_npr_4dcc0c"}{result.totalPrice.toFixed(2)}
              </Text>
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
                  disabled={busy || Boolean(submitted.current)}
                  onChange={(next, enabled, reason) => {
                    setReview(next);
                    setActive(enabled);
                    if (reason) setManualReason(reason);
                  }}
                />
                <View style={styles.accordionCard}>
                  <Text style={styles.sectionTitle}>{"pharmacist-purchase:add_medicine_manually_512162"}</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="pharmacist-purchase:medicine_name_c5a5b8"
                    value={name}
                    onChangeText={setName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="pharmacist-purchase:strength_as_written_da8ac2"
                    value={strength}
                    onChangeText={setStrength}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="pharmacist-purchase:form_as_written_8cf0e2"
                    value={form}
                    onChangeText={setForm}
                  />
                  <SecondaryButton
                    label="pharmacist-purchase:add_medicine_220411"
                    disabled={!name.trim()}
                    onPress={() => {
                      setItems((previous) => [
                        ...previous,
                        {
                          name: name.trim(),
                          dosage: strength.trim() || undefined,
                          form: form.trim() || undefined,
                        },
                      ]);
                      setName("");
                      setStrength("");
                      setForm("");
                    }}
                  />
                </View>
                {medications.length > 0 && (
                  <View style={styles.accordionCard}>
                    <Text style={styles.sectionTitle}>{"pharmacist-purchase:recorded_medicines_6a27e0"}</Text>
                    {medications.map((m) => (
                      <SecondaryButton
                        key={m._id}
                        label={uiMessage("pharmacist-purchase:include_value_a3e790", { v0: m.name })}
                        disabled={items.some((i) => i.medicationId === m._id)}
                        onPress={() =>
                          setItems((previous) => [
                            ...previous,
                            {
                              medicationId: m._id,
                              name: m.name,
                              dosage: m.dosage,
                              form: m.form,
                            },
                          ])
                        }
                      />
                    ))}
                  </View>
                )}
                <Text style={[styles.body, { color: palette.textOnNavy }]}>{uiMessage("pharmacist-purchase:value_medicines_included_c323ba", { v0: count })}</Text>
                {items.map((item, i) => (
                  <View key={i}>
                    <Text style={styles.body}>
                      {item.name} {item.dosage}
                    </Text>
                    <SecondaryButton
                      label={uiMessage("pharmacist-purchase:remove_value_a31c68", { v0: item.name })}
                      onPress={() =>
                        setItems((current) =>
                          current.filter((_, index) => index !== i),
                        )
                      }
                    />
                  </View>
                ))}
                {review && count === 0 && (
                  <Notice>
                    {"pharmacist-purchase:add_or_confirm_a_medicine_before_saving_a_purchase_f16076"}</Notice>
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
                  <Text style={styles.sectionTitle}>{"pharmacist-purchase:confirmed_medicines_bc7bed"}</Text>
                  {[
                    ...items,
                    ...confirmed.map((l) => ({
                      name: l.value.n!,
                      dosage: l.value.s ?? undefined,
                      form: l.value.f ?? undefined,
                    })),
                  ].map((item, i) => (
                    <Text key={i} style={styles.body}>
                      {item.name} {item.dosage} {item.form}
                    </Text>
                  ))}
                  <Text style={styles.sectionTitle}>{"pharmacist-purchase:total_price_npr_a80160"}</Text>
                  <TextInput
                    accessibilityLabel="pharmacist-purchase:total_price_npr_a80160"
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={price}
                    onChangeText={setPrice}
                    editable={!submitted.current}
                  />
                  <PrimaryButton
                    label={busy ? "common:savingQuestion" : "pharmacist-purchase:save_visit_088088"}
                    disabled={busy}
                    onPress={save}
                  />
                  <SecondaryButton
                    label="pharmacist-purchase:back_to_medicines_d9e040"
                    disabled={busy || Boolean(submitted.current)}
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
