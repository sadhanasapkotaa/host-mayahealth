import { useEffect, useRef, useState } from "react";
import { Alert, Image, View } from "react-native";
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
import { Detail, SectionHeading, Status, uiStyles } from "@/components/ui";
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
    <View style={s.card}>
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
      actions={
        <View style={s.row}>
          <Action
            compact
            variant="secondary"
            label="common:refresh"
            disabled={busy}
            onPress={() => {
              void query.refetch();
            }}
          />
          <Action
            compact
            label="common:add"
            disabled={busy}
            onPress={() => setDraft(draftOf())}
          />
        </View>
      }
    >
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
      <View style={s.card}>
        <SectionHeading>{"common:upload"}</SectionHeading>
        <View style={s.row}>
          <Action
            variant="secondary"
            label="common:camera"
            disabled={busy}
            onPress={() => pick(true)}
          />
          <Action
            variant="secondary"
            label="common:library"
            disabled={busy}
            onPress={() => pick(false)}
          />
        </View>
        {asset ? (
          <>
            <Image
              source={{ uri: asset.uri }}
              style={{ height: 240, width: "100%" }}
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
          </>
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
      {query.data?.length === 0 ? <Status label="common:empty" /> : null}
      <SectionHeading>{"common:recorded_medicines"}</SectionHeading>
      {(query.data ?? []).map((medicine) => (
        <View key={medicine._id} style={s.card}>
          <Pressable
            onPress={() =>
              setExpanded(
                expanded === medicine._id ? null : (medicine._id ?? null),
              )
            }
            accessibilityRole="button"
            accessibilityState={{ expanded: expanded === medicine._id }}
            style={{ minHeight: 48, gap: 4 }}
          >
            <Text style={s.label}>
              {medicine.name} {medicine.dosage}
            </Text>
            <Text style={s.muted}>
              {[
                medicine.form,
                medicine.dose,
                medicine.frequency,
                medicine.duration,
                medicine.status,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Pressable>
          {expanded === medicine._id ? (
            <>
              <Detail label="common:status" value={medicine.status} />
              <Detail
                label="common:instructions"
                value={medicine.instructions}
              />
              <Detail
                label="common:next_dose"
                value={
                  nextDose(medicine, scheduleNow)?.toLocaleString(undefined, {
                    timeZone: "Asia/Kathmandu",
                  }) ?? translateText("common:schedule_not_set")
                }
              />
              <Detail
                label="common:startDate"
                value={medicine.startDate?.slice(0, 10)}
              />
              <Detail
                label="common:endDate"
                value={medicine.endDate?.slice(0, 10)}
              />
              <Detail
                label="common:dose_times"
                value={medicine.times?.join(", ")}
              />
              <Detail label="common:quantity" value={medicine.quantity} />
              <Detail
                label="common:refillsRemaining"
                value={medicine.refillsRemaining}
              />
              <Detail
                label="common:refillDate"
                value={medicine.refillDate?.slice(0, 10)}
              />
              <Detail label="common:prescriber" value={medicine.prescriber} />
              <Detail label="common:pharmacy" value={medicine.pharmacy} />
              <Detail label="common:notes" value={medicine.notes} />{" "}
              <Action
                variant="secondary"
                label="common:edit"
                disabled={busy}
                onPress={() =>
                  setDraft({ ...draftOf(medicine), id: medicine._id })
                }
              />
              <Action
                variant="secondary"
                label={
                  medicine.status === "active"
                    ? "common:pause"
                    : "common:reactivate"
                }
                disabled={busy}
                onPress={() => status(medicine)}
              />
              <Action
                variant="destructive"
                label="common:delete"
                disabled={busy}
                onPress={() => remove(medicine)}
              />
            </>
          ) : null}
        </View>
      ))}
    </PortalPage>
  );
}
