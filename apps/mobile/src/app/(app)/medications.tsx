import { useEffect, useRef, useState } from "react";
import { Alert, Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import type { ImagePickerAsset } from "expo-image-picker";
import {
  PortalPage,
  Action,
  Input,
  portalStyles as s,
} from "@/components/portal";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { getMedications } from "@/services/health.service";
import {
  choosePrescription,
  extractPrescription,
  prescriptionError,
} from "@/services/prescription.service";
import { useCustomerQuery, refreshCustomerData } from "@/lib/customer-query";
import { nextDose, validMedicineSchedule } from "@mayahealth/types/medication";
import { translateText } from "@/lib/language-context";
import { api } from "@/lib/api/client";
import { SectionHeading, Status, textStyles, uiStyles } from "@/components/ui";
import type { Medication } from "@/types/auth";
const fields = [
  "name",
  "dosage",
  "form",
  "dose",
  "frequency",
  "duration",
  "startDate",
  "endDate",
  "times",
  "instructions",
  "quantity",
  "refillsRemaining",
  "refillDate",
  "prescriber",
  "pharmacy",
  "notes",
] as const;
const labels = {
  name: "common:name",
  dosage: "common:strength",
  form: "common:form",
  dose: "common:dose",
  duration: "common:duration",
  startDate: "common:startDate",
  endDate: "common:endDate",
  frequency: "common:frequency",
  times: "common:dose_times",
  instructions: "common:instructions",
  quantity: "common:quantity",
  refillsRemaining: "common:refillsRemaining",
  refillDate: "common:refillDate",
  prescriber: "common:prescriber",
  pharmacy: "common:pharmacy",
  notes: "common:notes",
} as const;
type Draft = Record<(typeof fields)[number], string> & {
  id?: string;
  needsReview?: boolean;
};
function draftOf(medicine: Partial<Medication> = {}): Draft {
  return Object.fromEntries(
    fields.map((key) => [
      key,
      key === "times"
        ? (medicine.times ?? []).join(", ")
        : key.endsWith("Date")
          ? String(medicine[key] ?? "").slice(0, 10)
          : String(medicine[key] ?? ""),
    ]),
  ) as unknown as Draft;
}
function payloadOf(draft: Draft) {
  if (!draft.name.trim()) throw new Error("common:name");
  if (!validMedicineSchedule(draft)) throw new Error("common:invalid_schedule");
  const payload: Record<string, unknown> = {};
  for (const key of fields) {
    const value = draft[key].trim();
    if (key === "times")
      payload[key] = value
        .split(",")
        .map((time) => time.trim())
        .filter(Boolean);
    else if (key === "quantity" || key === "refillsRemaining") {
      if (value && (!Number.isSafeInteger(Number(value)) || Number(value) < 0))
        throw new Error("common:retry_error");
      payload[key] = value ? Number(value) : null;
    } else if (key.endsWith("Date")) {
      if (
        value &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          Number.isNaN(new Date(value).getTime()))
      )
        throw new Error("common:refillDate");
      payload[key] = value || null;
    } else payload[key] = value;
  }
  return payload;
}
function MedicineEditor({
  draft,
  onChange,
  disabled = false,
}: {
  draft: Draft;
  disabled?: boolean;
  onChange: (draft: Draft) => void;
}) {
  return (
    <View style={styles.editor}>
      {draft.needsReview ? (
        <Text style={s.muted}>{"common:review"}</Text>
      ) : null}
      {[
        { title: "common:medicine_details", keys: ["name", "dosage", "form"] },
        {
          title: "common:dose_schedule",
          keys: [
            "dose",
            "frequency",
            "duration",
            "times",
            "startDate",
            "endDate",
            "instructions",
          ],
        },
        {
          title: "common:prescription_details",
          keys: [
            "quantity",
            "refillsRemaining",
            "refillDate",
            "prescriber",
            "pharmacy",
            "notes",
          ],
        },
      ].map((section) => (
        <View key={section.title} style={uiStyles.section}>
          <SectionHeading>{section.title}</SectionHeading>
          {(section.keys as (typeof fields)[number][]).map((key) => (
            <Input
              key={key}
              disabled={disabled}
              label={labels[key]}
              value={draft[key]}
              numeric={key === "quantity" || key === "refillsRemaining"}
              onChangeText={(value) => onChange({ ...draft, [key]: value })}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
export default function MedicationsScreen() {
  const query = useCustomerQuery("medications", getMedications);
  const [scheduleNow, setScheduleNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setScheduleNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [focusedMedicine, setFocusedMedicine] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [asset, setAsset] = useState<ImagePickerAsset | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [review, setReview] = useState<Draft[]>([]);
  const lock = useRef(false);
  const extraction = useRef<AbortController | null>(null);
  useEffect(() => () => extraction.current?.abort(), []);
  async function saveDraft() {
    if (!draft || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const payload = payloadOf(draft);
      if (draft.id) await api.patch(`/health/medications/${draft.id}`, payload);
      else await api.post("/health/medications", payload);
      setDraft(null);
      await refreshCustomerData();
    } catch (error) {
      setMessage(
        error instanceof Error && error.message.startsWith("common:")
          ? error.message
          : "common:retry_error",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function status(medicine: Medication) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await api.patch(`/health/medications/${medicine._id}`, {
        status: medicine.status === "active" ? "inactive" : "active",
      });
      await refreshCustomerData();
    } catch {
      setMessage("common:retry_error");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function remove(medicine: Medication) {
    Alert.alert(
      translateText("common:delete"),
      translateText("common:confirm_delete"),
      [
        { text: translateText("common:cancel"), style: "cancel" },
        {
          text: translateText("common:delete"),
          style: "destructive",
          onPress: () => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            void api
              .delete(`/health/medications/${medicine._id}`)
              .then(() => refreshCustomerData())
              .catch(() => setMessage("common:retry_error"))
              .finally(() => {
                lock.current = false;
                setBusy(false);
              });
          },
        },
      ],
    );
  }
  async function pick(camera: boolean) {
    try {
      const next = await choosePrescription(camera);
      if (next) {
        setAsset(next);
        setConfirmed(false);
        setReview([]);
        setMessage("");
      }
    } catch (error) {
      setMessage(
        error instanceof Error && error.message.includes(":")
          ? error.message
          : "common:permission",
      );
    }
  }
  async function extract() {
    if (!asset || !confirmed || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    const controller = new AbortController();
    extraction.current = controller;
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const result = await extractPrescription(asset, controller.signal);
      setReview(
        result.lines.map((line) => ({
          ...draftOf({
            name: line.normalized.n ?? "",
            dosage: line.normalized.s ?? "",
            form: line.normalized.f ?? "",
            frequency: line.normalized.fr ?? "",
            dose: line.normalized.d ?? "",
            duration: line.normalized.du ?? "",
            quantity:
              /^\d+$/.test(line.normalized.q ?? "") &&
              Number.isSafeInteger(Number(line.normalized.q)) &&
              Number(line.normalized.q) > 0
                ? Number(line.normalized.q)
                : undefined,
            prescriber: result.extraction.doctor ?? "",
          }),
          needsReview: line.flags.length > 0 || !line.normalized.n,
        })),
      );
      if (!result.lines.length) setMessage("common:extraction_failed");
    } catch (error) {
      setMessage(prescriptionError(error));
    } finally {
      clearTimeout(timer);
      extraction.current = null;
      lock.current = false;
      setBusy(false);
    }
  }
  async function saveReview() {
    if (lock.current || !review.length) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    let remaining = [...review];
    try {
      const payloads = review.map(payloadOf);
      for (const payload of payloads) {
        await api.post("/health/medications", payload);
        remaining = remaining.slice(1);
        setReview(remaining);
      }
      setAsset(null);
      setConfirmed(false);
      await refreshCustomerData();
    } catch (error) {
      setMessage(
        error instanceof Error && error.message.startsWith("common:")
          ? error.message
          : "common:retry_error",
      );
      await refreshCustomerData();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <PortalPage
      title="common:medications"
      onRefresh={() => query.refetch()}
      actions={
        <View style={s.row}>
          <Action
            compact
            label="common:add"
            disabled={busy}
            onPress={() => setDraft(draftOf())}
          />
        </View>
      }
    >
      <Text style={styles.intro}>{"common:medicines_description"}</Text>
      {message || query.isError ? (
        <Text style={s.error}>{message || "common:retry_error"}</Text>
      ) : null}
      {draft ? (
        <>
          <MedicineEditor draft={draft} onChange={setDraft} disabled={busy} />
          <Action
            label={busy ? "common:saving" : "common:save"}
            loading={busy}
            onPress={saveDraft}
            disabled={busy}
          />
          <Action
            variant="secondary"
            label="common:cancel"
            onPress={() => setDraft(null)}
            disabled={busy}
          />
        </>
      ) : null}
      <View style={styles.upload}>
        <View style={styles.uploadHeading}>
          <View style={styles.prescriptionIcon}>
            <Ionicons
              name="document-text-outline"
              size={30}
              color={colors.accent}
            />
          </View>
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={styles.uploadTitle}>
              {"common:upload"}
            </Text>
            <Text style={styles.uploadDescription}>
              {"common:prescription_description"}
            </Text>
          </View>
        </View>
        <View style={styles.uploadActions}>
          <Action
            style={styles.uploadAction}
            label="common:camera"
            disabled={busy}
            onPress={() => pick(true)}
          />
          <Action
            style={styles.uploadAction}
            label="common:library"
            disabled={busy}
            onPress={() => pick(false)}
          />
        </View>
        {asset ? (
          <View style={styles.uploadReview}>
            <Image
              source={{ uri: asset.uri }}
              style={styles.preview}
              resizeMode="contain"
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: confirmed }}
              disabled={busy}
              onPress={() => setConfirmed(!confirmed)}
              style={[s.input, s.row, { minHeight: 48 }]}
            >
              <Text>{confirmed ? "☑" : "☐"}</Text>
              <Text style={[s.text, { flex: 1 }]}>{"common:synthetic"}</Text>
            </Pressable>
            <Action
              label={busy ? "common:loading" : "common:upload"}
              disabled={busy || !confirmed}
              onPress={extract}
            />
            <Action
              variant="secondary"
              label="common:cancel"
              disabled={busy}
              onPress={() => {
                setAsset(null);
                setReview([]);
                setConfirmed(false);
              }}
            />
          </View>
        ) : null}
      </View>
      {review.length ? (
        <>
          <Text style={s.label}>{"common:review"}</Text>
          {review.map((item, index) => (
            <View key={index} style={{ gap: 8 }}>
              <MedicineEditor
                disabled={busy}
                draft={item}
                onChange={(value) =>
                  setReview((current) =>
                    current.map((old, i) => (i === index ? value : old)),
                  )
                }
              />
              <Action
                variant="destructive"
                label="common:delete"
                disabled={busy}
                onPress={() =>
                  setReview((current) => current.filter((_, i) => i !== index))
                }
              />
            </View>
          ))}
          <Action
            label={busy ? "common:saving" : "common:save"}
            loading={busy}
            onPress={saveReview}
            disabled={busy}
          />
        </>
      ) : null}
      {query.isLoading ? <Status label="common:loading" loading /> : null}
      <SectionHeading>{"common:recorded_medicines"}</SectionHeading>
      {!query.isLoading && !query.isError && query.data?.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="medical-outline" size={30} color={colors.teal} />
          </View>
          <Text style={styles.emptyTitle}>
            {"common:medicines_empty_title"}
          </Text>
          <Text style={styles.emptyBody}>
            {"common:medicines_empty_description"}
          </Text>
        </View>
      ) : null}
      {(query.data ?? []).map((medicine) => (
        <View
          key={medicine._id}
          style={[
            styles.medicine,
            expanded === medicine._id && styles.medicineExpanded,
          ]}
        >
          <Pressable
            onPress={() =>
              setExpanded(
                expanded === medicine._id ? null : (medicine._id ?? null),
              )
            }
            accessibilityRole="button"
            accessibilityState={{ expanded: expanded === medicine._id }}
            onFocus={() => setFocusedMedicine(medicine._id ?? null)}
            onBlur={() => setFocusedMedicine(null)}
            style={({ pressed }) => [
              styles.medicineHeader,
              pressed && styles.pressed,
              focusedMedicine === medicine._id && styles.focus,
            ]}
          >
            <View
              style={[
                styles.medicineIcon,
                medicine.status === "inactive" && styles.inactiveIcon,
              ]}
            >
              <Ionicons
                name="medical-outline"
                size={24}
                color={
                  medicine.status === "inactive"
                    ? colors.textSecondary
                    : colors.teal
                }
              />
            </View>
            <View style={[styles.flex, styles.medicineCopy]}>
              <Text style={styles.medicineName}>{medicine.name}</Text>
              {!!medicine.dosage && (
                <Text style={styles.strength}>{medicine.dosage}</Text>
              )}
              {[
                medicine.form,
                medicine.dose,
                medicine.frequency,
                medicine.duration,
              ].some(Boolean) && (
                <Text style={styles.schedule}>
                  {[
                    medicine.form,
                    medicine.dose,
                    medicine.frequency,
                    medicine.duration,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </Text>
              )}
              <View
                style={[
                  styles.status,
                  medicine.status === "inactive" && styles.inactiveStatus,
                ]}
              >
                <Text style={styles.statusText}>
                  {medicine.status === "active"
                    ? "common:medicine_active"
                    : "common:inactive"}
                </Text>
              </View>
            </View>
            <Ionicons
              name={expanded === medicine._id ? "chevron-up" : "chevron-down"}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
          {expanded === medicine._id ? (
            <View style={styles.medicineDetails}>
              <MedicineDetail label="common:status" value={medicine.status} />
              <MedicineDetail
                label="common:instructions"
                value={medicine.instructions}
              />
              <MedicineDetail
                label="common:next_dose"
                value={
                  nextDose(medicine, scheduleNow)?.toLocaleString(undefined, {
                    timeZone: "Asia/Kathmandu",
                  }) ?? translateText("common:schedule_not_set")
                }
              />
              <MedicineDetail
                label="common:startDate"
                value={medicine.startDate?.slice(0, 10)}
              />
              <MedicineDetail
                label="common:endDate"
                value={medicine.endDate?.slice(0, 10)}
              />
              <MedicineDetail
                label="common:dose_times"
                value={medicine.times?.join(", ")}
              />
              <MedicineDetail
                label="common:quantity"
                value={medicine.quantity}
              />
              <MedicineDetail
                label="common:refillsRemaining"
                value={medicine.refillsRemaining}
              />
              <MedicineDetail
                label="common:refillDate"
                value={medicine.refillDate?.slice(0, 10)}
              />
              <MedicineDetail
                label="common:prescriber"
                value={medicine.prescriber}
              />
              <MedicineDetail
                label="common:pharmacy"
                value={medicine.pharmacy}
              />
              <MedicineDetail label="common:notes" value={medicine.notes} />
              <View style={styles.medicineActions}>
                <MedicineAction
                  icon="pencil-outline"
                  label="common:edit"
                  disabled={busy}
                  onPress={() =>
                    setDraft({ ...draftOf(medicine), id: medicine._id })
                  }
                />
                <MedicineAction
                  icon={
                    medicine.status === "active"
                      ? "pause-outline"
                      : "play-outline"
                  }
                  label={
                    medicine.status === "active"
                      ? "common:pause"
                      : "common:reactivate"
                  }
                  disabled={busy}
                  onPress={() => status(medicine)}
                />
                <MedicineAction
                  icon="trash-outline"
                  label="common:delete"
                  destructive
                  disabled={busy}
                  onPress={() => remove(medicine)}
                />
              </View>
            </View>
          ) : null}
        </View>
      ))}
    </PortalPage>
  );
}

function MedicineAction({
  icon,
  label,
  onPress,
  disabled,
  destructive = false,
}: {
  icon: "pencil-outline" | "pause-outline" | "play-outline" | "trash-outline";
  label: string;
  onPress: () => void;
  disabled: boolean;
  destructive?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.medicineAction,
        destructive && styles.deleteAction,
        pressed && styles.pressed,
        focused && styles.focus,
        disabled && styles.disabledAction,
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={destructive ? colors.destructive : colors.primary}
        accessible={false}
      />
    </Pressable>
  );
}
function MedicineDetail({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <View style={styles.medicineDetail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 5 },
  intro: {
    ...textStyles.body,
    color: colors.textSecondary,
    marginTop: -12,
    maxWidth: 350,
  },
  upload: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    padding: 22,
    gap: 20,
    borderBottomWidth: 4,
    borderBottomColor: colors.accent,
  },
  uploadHeading: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  prescriptionIcon: {
    width: 48,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.tabBarInactive,
  },
  uploadTitle: {
    ...textStyles.heading,
    fontSize: 24,
    lineHeight: 32,
    color: colors.textOnNavy,
  },
  uploadDescription: {
    ...textStyles.supporting,
    color: colors.textOnNavy,
    lineHeight: 23,
  },
  uploadActions: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  uploadAction: { flexGrow: 1, flexBasis: 125 },
  uploadReview: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    gap: 14,
  },
  preview: {
    height: 240,
    width: "100%",
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  editor: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    gap: 24,
    borderTopWidth: 4,
    borderTopColor: colors.teal,
  },
  medicine: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: "hidden",
  },
  medicineCopy: { gap: 3 },
  medicineDetail: {
    flexDirection: "row",
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  detailLabel: {
    ...textStyles.supporting,
    width: "40%",
    paddingRight: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  detailValue: {
    ...textStyles.label,
    fontFamily: fontFamilies.latin.medium,
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 19,
  },
  medicineActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    paddingTop: 8,
  },
  medicineAction: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.backgroundElement,
  },
  deleteAction: { backgroundColor: colors.errorSoft },
  disabledAction: { opacity: 0.45 },
  medicineExpanded: { borderColor: colors.teal },
  medicineHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    gap: 8,
  },
  medicineIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  inactiveIcon: { backgroundColor: colors.backgroundElement },
  medicineName: { ...textStyles.heading, fontSize: 17, lineHeight: 23 },
  strength: { ...textStyles.label, color: colors.textSecondary },
  schedule: { ...textStyles.supporting, lineHeight: 18 },
  status: {
    alignSelf: "flex-start",
    backgroundColor: colors.successSoft,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  inactiveStatus: { backgroundColor: colors.backgroundElement },
  statusText: { ...textStyles.supporting, fontSize: 12, color: colors.primary },
  medicineDetails: {
    padding: 12,
    paddingTop: 6,
    gap: 0,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 12,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { ...textStyles.heading, textAlign: "center" },
  emptyBody: { ...textStyles.supporting, textAlign: "center", maxWidth: 290 },
  pressed: { opacity: 0.76 },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: -3 },
});
