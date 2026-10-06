import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { useLanguage } from "@/lib/language-context";
import { reviewColors } from "@mayahealth/theme/tokens";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { fields } from "@mayahealth/types/prescription";
import type {
  Correction,
  Drug,
  ExtractedLine,
  PrescriptionReview,
  ReviewLine,
} from "@mayahealth/types/prescription";
import { streamPrescription } from "@/lib/prescription-client";
import {
  Notice,
  PrimaryButton,
  SecondaryButton,
} from "./enrollment-primitives";
import { fontFamilies } from "@mayahealth/theme";
import { apiClient } from "@/lib/api-client";
import { randomUUID } from "expo-crypto";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { launchImageLibraryAsync } from "expo-image-picker";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const fieldLabels = {
  patient: "common:patient",
  doctor: "common:doctor",
  date: "common:date",
} as const;

type Row = {
  line: ExtractedLine;
  value: Drug;
  disposition?: ReviewLine["disposition"];
  reason: string;
  safetyAcknowledged: boolean;
};
type Props = {
  disabled?: boolean;
  onChange: (
    review: PrescriptionReview | null,
    active: boolean,
    manualReason?: string,
  ) => void;
};
const labels: Record<keyof Drug, string> = {
  n: "pharmacist-prescription-review:drug_name_795f6b",
  s: "pharmacist-prescription-review:strength_as_written_for_example_10_mg_ad627f",
  f: "pharmacist-prescription-review:form_804463",
  d: "pharmacist-prescription-review:dose_as_written_382d53",
  fr: "pharmacist-prescription-review:when_to_take_as_written_b3fdf6",
  du: "Duration",
  q: "pharmacist-prescription-review:quantity_as_written_e545c3",
};

export function PrescriptionReviewPanel({ onChange, disabled }: Props) {
  const { t } = useLanguage();
  const { width } = useWindowDimensions();
  const [captureOpen, setCaptureOpen] = useState(false);
  const [moreFields, setMoreFields] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [expandedLines, setExpandedLines] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);

  const [editor, setEditor] = useState<{
    lineId: string;
    amountField: "d" | "s";
    value: Drug;
    reason: string;
    safetyAcknowledged: boolean;
    verify: boolean;
  } | null>(null);
  const [uri, setUri] = useState<string>();
  const [rows, setRows] = useState<Row[]>([]);
  const [requestId, setRequestId] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState(
    "pharmacist-prescription-review:synthetic_samples_only_never_scan_a_real_patient_prescription_in__288217",
  );
  const [consent, setConsent] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const selectingRef = useRef(false);
  const scannerAvailable =
    Platform.OS !== "web" &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
  const [zoom, setZoom] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [header, setHeader] = useState<Record<string, string | null>>({});
  const [manualReason, setManualReason] = useState("");
  const controller = useRef<AbortController | null>(null);
  const files = useRef<string[]>([]);
  const corrections = useRef<Correction[]>([]);
  const sentCorrections = useRef(0);
  const sendingCorrections = useRef(false);
  const currentRows = useRef(rows);
  currentRows.current = rows;
  const currentRequestId = useRef(requestId);
  currentRequestId.current = requestId;
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(
    () => () => {
      controller.current?.abort();
      for (const path of files.current) {
        try {
          new File(path).delete();
        } catch {}
      }
    },
    [],
  );
  useEffect(() => {
    const ready = status === "complete" && rows.every((r) => r.disposition);
    callback.current(
      ready
        ? {
            requestId,
            lines: rows.map((r) => ({
              lineId: r.line.lineId,
              value: r.value,
              disposition: r.disposition!,
              reason: r.reason,
              safetyAcknowledged: r.safetyAcknowledged,
            })),
            corrections: [...corrections.current],
          }
        : null,
      status !== "idle",
    );
  }, [requestId, rows, status]);
  useEffect(() => {
    if (!requestId) return;
    const timer = setInterval(() => {
      if (
        sendingCorrections.current ||
        sentCorrections.current >= corrections.current.length
      )
        return;
      const batch = corrections.current.slice(
        sentCorrections.current,
        sentCorrections.current + 200,
      );
      const snapshots = currentRows.current.map((row) => ({
        lineId: row.line.lineId,
        value: row.value,
      }));
      sendingCorrections.current = true;
      void apiClient
        .request<{ lines: ExtractedLine[] }>(
          `/health/prescriptions/${requestId}/corrections`,
          {
            method: "POST",
            body: JSON.stringify({
              batchId: randomUUID(),
              corrections: batch,
              lines: snapshots,
            }),
          },
        )
        .then((response) => {
          if (currentRequestId.current !== requestId) return;
          sentCorrections.current += batch.length;
          setRows((previous) =>
            previous.map((row) => {
              const snapshot = snapshots.find(
                (s) => s.lineId === row.line.lineId,
              );
              const annotation = response.lines.find(
                (line) => line.lineId === row.line.lineId,
              );
              if (
                !annotation ||
                JSON.stringify(row.value) !== JSON.stringify(snapshot?.value)
              )
                return row;
              const flags = [
                ...new Set([
                  ...annotation.flags,
                  ...row.line.flags.filter((f) =>
                    ["controlled", "implausible"].includes(f),
                  ),
                ]),
              ];
              const newSafetyFlag = flags.some(
                (f) =>
                  ["controlled", "implausible"].includes(f) &&
                  !row.line.flags.includes(f),
              );
              return {
                ...row,
                line: { ...annotation, raw: row.line.raw, flags },
                disposition: newSafetyFlag ? undefined : row.disposition,
                safetyAcknowledged: newSafetyFlag
                  ? false
                  : row.safetyAcknowledged,
              };
            }),
          );
        })
        .catch(() => undefined)
        .finally(() => {
          sendingCorrections.current = false;
        });
    }, 1500);
    return () => clearInterval(timer);
  }, [requestId]);

  async function readPrescription(kind: "scanner" | "library") {
    if (!consent || disabled || active || selectingRef.current) return;
    if (kind === "scanner" && !scannerAvailable) return;
    selectingRef.current = true;
    setSelecting(true);
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    let late: ReturnType<typeof setTimeout> | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      let source: string | undefined;
      if (kind === "library") {
        const result = await launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: false,
          quality: 1,
          base64: false,
          exif: false,
        });
        if (!result.canceled) source = result.assets[0]?.uri;
      } else {
        const { default: DocumentScanner } =
          await import("react-native-document-scanner-plugin");
        const result = await DocumentScanner.scanDocument({
          maxNumDocuments: 1,
          croppedImageQuality: 100,
        });
        files.current.push(...(result.scannedImages ?? []));
        if ((result.scannedImages?.length ?? 0) > 1)
          throw new Error(
            "pharmacist-prescription-review:scan_one_prescription_page_at_a_time_883606",
          );
        source = result.scannedImages?.[0];
      }
      if (!source || current.signal.aborted) return;
      corrections.current = [];
      sentCorrections.current = 0;
      setCaptureOpen(false);
      setEditor(null);

      setStatus("capturing");
      setRows([]);
      setHeader({});
      setRequestId("");
      setUri(source);
      const fallbackAt = performance.now() + 4000;
      late = setTimeout(() => {
        if (controller.current === current) {
          setStatus("late");
          setMessage(
            "pharmacist-prescription-review:still_reading_review_the_image_and_edit_received_fields_while_rea_3b9081",
          );
        }
      }, 4000);
      const context = ImageManipulator.manipulate(source);
      const original = await context.renderAsync();
      const ratio = Math.min(
        1,
        1500 / Math.max(original.width, original.height),
      );
      context.resize({
        width: Math.round(original.width * ratio),
        height: Math.round(original.height * ratio),
      });
      const resized = await context.renderAsync();
      const output = await resized.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.8,
        base64: false,
      });
      files.current.push(output.uri);
      setUri(output.uri);
      setStatus(performance.now() >= fallbackAt ? "late" : "streaming");
      setMessage(
        "pharmacist-prescription-review:reading_prescription_every_line_needs_your_review_6e48c0",
      );
      deadline = setTimeout(() => current.abort(), 20_000);
      await streamPrescription(
        output.uri,
        "synthetic",
        current.signal,
        (event) => {
          if (controller.current !== current || current.signal.aborted) return;
          if (event.type === "accepted") setRequestId(event.requestId);
          if (event.type === "header")
            setHeader((h) => ({ ...h, [event.field]: event.value }));
          if (event.type === "line")
            setRows((previous) =>
              previous.some((r) => r.line.lineId === event.line.lineId)
                ? previous
                : [
                    ...previous,
                    {
                      line: event.line,
                      value: { ...event.line.raw },
                      reason: "",
                      safetyAcknowledged: false,
                    },
                  ],
            );
          if (event.type === "complete") {
            if (late) clearTimeout(late);
            setHeader({
              patient: event.result.extraction.patient,
              doctor: event.result.extraction.doctor,
              date: event.result.extraction.date,
            });
            // reconcile the final snapshot without overwriting pharmacist edits.
            setRows((previous) =>
              event.result.lines.map(
                (line) =>
                  previous.find((row) => row.line.lineId === line.lineId) ?? {
                    line,
                    value: { ...line.raw },
                    reason: "",
                    safetyAcknowledged: false,
                  },
              ),
            );
            setStatus("complete");
            setMessage(
              uiMessage(
                "pharmacist-prescription-review:reading_finished_value_medicine_lines_extracted_compare_the_count_15fa8e",
                { v0: event.result.lines.length },
              ),
            );
          }
        },
      );
    } catch (error) {
      if (controller.current === current) {
        setStatus("failed");
        setMessage(
          error instanceof Error
            ? error.message
            : "pharmacist-prescription-review:could_not_read_prescription_14cace",
        );
      }
    } finally {
      selectingRef.current = false;
      setSelecting(false);
      if (late) clearTimeout(late);
      if (deadline) clearTimeout(deadline);
    }
  }
  function update(index: number, patch: Partial<Row>) {
    const previous = rows[index];
    for (const field of fields) {
      if (patch.value && patch.value[field] !== previous.value[field])
        corrections.current.push({
          lineId: previous.line.lineId,
          field,
          before: previous.value[field],
          after: patch.value[field],
          at: new Date().toISOString(),
        });
    }
    if (patch.reason !== undefined && patch.reason !== previous.reason)
      corrections.current.push({
        lineId: previous.line.lineId,
        field: "reason",
        before: previous.reason,
        after: patch.reason,
        at: new Date().toISOString(),
      });
    setRows((rs) =>
      rs.map((r, i) =>
        i === index
          ? {
              ...r,
              ...patch,
              disposition: undefined,
              safetyAcknowledged: patch.value
                ? false
                : (patch.safetyAcknowledged ?? r.safetyAcknowledged),
            }
          : r,
      ),
    );
  }
  const active = ["capturing", "streaming", "late"].includes(status);
  const reviewed = rows.filter((row) => row.disposition).length;
  const editingRow = editor
    ? rows.find((row) => row.line.lineId === editor.lineId)
    : undefined;
  const editorChanged = Boolean(
    editor &&
    editingRow &&
    JSON.stringify(editor.value) !== JSON.stringify(editingRow.value),
  );
  const isRed = (row: Row) =>
    row.line.flags.some((flag) => ["controlled", "implausible"].includes(flag));
  const validValue = (value: Drug) => Boolean(value.n?.trim());
  const displayed = (value: string | null) =>
    value?.trim() || "pharmacist-prescription-review:not_extracted_e43fb8";
  const strengthLabel = (value: string) =>
    value.replace(/(\d)\s*(mg|mcg|g|mL)\b/gi, "$1 $2");
  function openEditor(row: Row, verify = false) {
    setMoreFields(isRed(row));
    setRejecting(false);
    setEditor({
      lineId: row.line.lineId,
      amountField: row.value.d ? "d" : "s",
      value: { ...row.value },
      reason: row.reason,
      safetyAcknowledged: row.safetyAcknowledged,
      verify,
    });
  }
  function confirm(row: Row) {
    if (disabled || !validValue(row.value)) return;
    if (isRed(row)) {
      openEditor(row, true);
      return;
    }
    setRows((previous) =>
      previous.map((item) =>
        item.line.lineId === row.line.lineId
          ? { ...item, disposition: "confirmed" }
          : item,
      ),
    );
  }
  function commitEditor(disposition?: ReviewLine["disposition"]) {
    if (!editor || !editingRow || disabled) return;
    const red = isRed(editingRow);
    if (disposition === "rejected" && !editor.reason.trim()) return;
    if (
      disposition === "confirmed" &&
      (!validValue(editor.value) ||
        (red && (!editor.safetyAcknowledged || !editor.reason.trim())))
    )
      return;
    const index = rows.findIndex((row) => row.line.lineId === editor.lineId);
    const changed =
      JSON.stringify(editor.value) !== JSON.stringify(editingRow.value);
    update(index, {
      ...(changed ? { value: editor.value } : {}),
      reason: editor.reason,
      safetyAcknowledged: editor.safetyAcknowledged,
    });
    // changed values require a separate confirmation after saving.
    if (disposition && (disposition === "rejected" || !changed))
      setRows((previous) =>
        previous.map((row) =>
          row.line.lineId === editor.lineId
            ? {
                ...row,
                disposition,
                safetyAcknowledged: editor.safetyAcknowledged,
              }
            : row,
        ),
      );
    setEditor(null);
  }
  const warnings: Record<string, string> = {
    "no-match": "pharmacist-prescription-review:check_medicine_name_cf293d",
    "ambiguous-match":
      "pharmacist-prescription-review:check_medicine_name_cf293d",
    "strength-form-conflict":
      "pharmacist-prescription-review:check_strength_or_form_093af6",
    controlled: "pharmacist-prescription-review:controlled_medicine_29c198",
    implausible: "pharmacist-prescription-review:check_dose_or_quantity_8706c1",
  };
  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <Text style={styles.title}>
          {"pharmacist-prescription-review:prescription_c0b3a9"}
        </Text>
        {uri && (
          <Text accessibilityLiveRegion="polite" style={styles.progress}>
            {uiMessage(
              "pharmacist-prescription-review:value_of_value_reviewed_value_eff59e",
              {
                v0: reviewed,
                v1: rows.length,
                v2: active ? "common:stillReading" : "",
              },
            )}
          </Text>
        )}
      </View>
      {status === "failed" ? (
        <Notice tone="error">{message}</Notice>
      ) : uri ? (
        <Text style={styles.message}>
          {active
            ? "pharmacist-prescription-review:reading_prescription_you_can_edit_medicines_as_they_arrive_fcbb37"
            : status === "complete"
              ? uiMessage(
                  "pharmacist-prescription-review:value_medicine_lines_extracted_compare_with_the_photo_9f58c0",
                  { v0: rows.length },
                )
              : message}
        </Text>
      ) : (
        <Text style={styles.message}>
          {
            "pharmacist-prescription-review:upload_or_scan_one_synthetic_prescription_ae0bad"
          }
        </Text>
      )}
      {(!uri || captureOpen) && (
        <View style={styles.capture}>
          <Text style={styles.message}>
            {
              "pharmacist-prescription-review:synthetic_samples_only_no_real_patient_prescriptions_c9831a"
            }
          </Text>
          <SecondaryButton
            disabled={active || selecting || disabled}
            label={
              consent
                ? "pharmacist-prescription-review:synthetic_sample_confirmed_a2681c"
                : "pharmacist-prescription-review:i_confirm_this_is_a_synthetic_sample_436924"
            }
            onPress={() => setConsent((value) => !value)}
          />
          <PrimaryButton
            label={
              selecting
                ? "pharmacist-prescription-review:opening_image_7b6b67"
                : "pharmacist-prescription-review:upload_prescription_image_0d1679"
            }
            disabled={!consent || active || selecting || disabled}
            onPress={() => readPrescription("library")}
          />
          {scannerAvailable && (
            <SecondaryButton
              label="pharmacist-prescription-review:scan_with_camera_b548ba"
              disabled={!consent || active || selecting || disabled}
              onPress={() => readPrescription("scanner")}
            />
          )}
          {uri && (
            <SecondaryButton
              label="pharmacist-prescription-review:cancel_replacement_16f96e"
              onPress={() => setCaptureOpen(false)}
            />
          )}
        </View>
      )}
      <View style={[styles.content, width >= 700 && styles.columns]}>
        {uri && (
          <View style={width >= 700 ? styles.photoWide : styles.photo}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="pharmacist-prescription-review:view_prescription_photo_c27742"
              onPress={() => {
                setZoomScale(1);
                setZoom(true);
              }}
            >
              <Image
                source={{ uri }}
                style={width >= 700 ? styles.imageWide : styles.image}
                resizeMode="contain"
              />
            </Pressable>
            <View style={styles.photoActions}>
              <Action
                label="pharmacist-prescription-review:view_photo_7e125c"
                onPress={() => {
                  setZoomScale(1);
                  setZoom(true);
                }}
              />
              <Action
                label="pharmacist-prescription-review:replace_image_bc0a10"
                disabled={active || selecting || disabled || Boolean(editor)}
                onPress={() => setCaptureOpen(true)}
              />
            </View>
          </View>
        )}
        <View style={styles.form}>
          {Object.entries(header).filter(([, value]) => value).length > 0 && (
            <Text style={styles.message}>
              {Object.entries(header)
                .filter(([, value]) => value)
                .map(([name, value]) =>
                  t(
                    uiMessage(
                      "pharmacist-prescription-review:valuevalue_value_691f21",
                      {
                        v0: fieldLabels[name as keyof typeof fieldLabels],
                        v1: "",
                        v2: value,
                      },
                    ),
                  ),
                )
                .join("; ")}
            </Text>
          )}
          {rows.length > 0 && (
            <Text style={styles.note}>
              {
                "pharmacist-prescription-review:verify_against_the_photo_dose_safety_not_assessed_af97a4"
              }
            </Text>
          )}
          {rows.map((row, index) => {
            const red = isRed(row);
            const warningLabels = [
              ...new Set(
                row.line.flags.map((flag) => warnings[flag]).filter(Boolean),
              ),
            ];
            return (
              <View key={row.line.lineId} style={styles.line}>
                <View style={styles.heading}>
                  <Text style={styles.medicine}>{displayed(row.value.n)}</Text>
                  {row.disposition && (
                    <Text style={styles.progress}>
                      {row.disposition === "confirmed"
                        ? "common:confirmed"
                        : "common:rejected"}
                    </Text>
                  )}
                </View>
                <View style={styles.identity}>
                  {row.value.s ? (
                    <Text style={styles.strength}>
                      {strengthLabel(row.value.s)}
                    </Text>
                  ) : (
                    <Text style={styles.note}>
                      {
                        "pharmacist-prescription-review:dose_strength_not_written_83e272"
                      }
                    </Text>
                  )}
                </View>
                <View style={styles.details}>
                  {row.value.d && (
                    <Text style={styles.detail}>
                      {uiMessage(
                        "pharmacist-prescription-review:dose_value_b25afe",
                        { v0: row.value.d },
                      )}
                    </Text>
                  )}
                  {row.value.fr && (
                    <Text style={styles.detail}>
                      {uiMessage(
                        "pharmacist-prescription-review:when_value_038b44",
                        { v0: row.value.fr },
                      )}
                    </Text>
                  )}
                </View>
                {expandedLines.has(row.line.lineId) && (
                  <Text style={styles.note}>
                    {[
                      !row.value.d &&
                        "pharmacist-prescription-review:dose_not_extracted_c5d000",
                      !row.value.fr &&
                        "pharmacist-prescription-review:frequency_not_extracted_ced945",
                      !row.value.du &&
                        "pharmacist-prescription-review:duration_not_extracted_47a474",
                      !row.value.f &&
                        "pharmacist-prescription-review:form_not_extracted_3f4744",
                    ]
                      .filter((label): label is string => Boolean(label))
                      .map(t)
                      .join(" ")}
                  </Text>
                )}
                {warningLabels.map((label) => (
                  <Text
                    key={label}
                    style={[
                      styles.warning,
                      red ? styles.redText : styles.amberText,
                    ]}
                  >
                    {label}
                  </Text>
                ))}
                {!row.value.n?.trim() && (
                  <Text style={styles.amberText}>
                    {
                      "pharmacist-prescription-review:medicine_name_required_open_edit_to_enter_it_b1bb38"
                    }
                  </Text>
                )}
                {row.value.q && (
                  <Text style={styles.note}>
                    {uiMessage(
                      "pharmacist-prescription-review:written_quantity_value_5f4542",
                      { v0: row.value.q },
                    )}
                  </Text>
                )}
                <View style={styles.actions}>
                  <View style={styles.rowLinks}>
                    <Action
                      label={
                        t(
                          "pharmacist-prescription-review:edit_medicine_e53dda",
                        ) +
                        (row.disposition === "rejected"
                          ? t("common:rejection")
                          : "")
                      }
                      accessibilityLabel={uiMessage(
                        "pharmacist-prescription-review:edit_medicine_value_384669",
                        { v0: index + 1 },
                      )}
                      disabled={disabled}
                      onPress={() => openEditor(row)}
                    />
                    <Action
                      label={
                        expandedLines.has(row.line.lineId)
                          ? "common:less"
                          : "common:details"
                      }
                      onPress={() =>
                        setExpandedLines((previous) => {
                          const next = new Set(previous);
                          if (next.has(row.line.lineId))
                            next.delete(row.line.lineId);
                          else next.add(row.line.lineId);
                          return next;
                        })
                      }
                    />
                  </View>
                  {!row.disposition && (
                    <Action
                      primary
                      label={
                        red
                          ? "pharmacist-prescription-review:verify_and_confirm_f22131"
                          : "common:confirm"
                      }
                      accessibilityLabel={uiMessage(
                        "pharmacist-prescription-review:confirm_medicine_value_98a985",
                        { v0: index + 1 },
                      )}
                      disabled={disabled || !validValue(row.value)}
                      onPress={() => confirm(row)}
                    />
                  )}
                </View>
              </View>
            );
          })}
          {status === "complete" && rows.length === 0 && (
            <Notice>
              {
                "pharmacist-prescription-review:no_medicines_extracted_replace_the_image_or_enter_manually_e54cb3"
              }
            </Notice>
          )}
        </View>
      </View>
      {status !== "idle" && (
        <Action
          label="pharmacist-prescription-review:enter_manually_cc212c"
          disabled={disabled || Boolean(editor)}
          onPress={() => setManualOpen((value) => !value)}
        />
      )}
      {manualOpen && (
        <View style={styles.capture}>
          <Text style={styles.label}>
            {
              "pharmacist-prescription-review:reason_to_switch_to_manual_entry_4bdba0"
            }
          </Text>
          <TextInput
            style={styles.input}
            value={manualReason}
            onChangeText={setManualReason}
            accessibilityLabel="pharmacist-prescription-review:manual_entry_reason_b0ca86"
          />
          <SecondaryButton
            label="pharmacist-prescription-review:discard_extraction_and_enter_manually_c87ee5"
            disabled={disabled || !manualReason.trim()}
            onPress={() => {
              controller.current?.abort();
              controller.current = null;
              setRows([]);
              setHeader({});
              setUri(undefined);
              setRequestId("");
              setStatus("idle");
              setManualOpen(false);
              callback.current(null, false, manualReason);
            }}
          />
        </View>
      )}
      <Modal
        visible={Boolean(editor) || zoom}
        transparent={!zoom}
        animationType="slide"
        onRequestClose={() => (zoom ? setZoom(false) : setEditor(null))}
      >
        <SafeAreaProvider>
          {zoom ? (
            <SafeAreaView style={styles.viewer}>
              <View style={styles.actions}>
                <Action
                  label="pharmacist-prescription-review:zoom_in_4fc05f"
                  onPress={() =>
                    setZoomScale((value) => Math.min(5, value + 1))
                  }
                />
                <Action
                  label="pharmacist-prescription-review:zoom_out_a4ae4b"
                  onPress={() =>
                    setZoomScale((value) => Math.max(1, value - 1))
                  }
                />
                <Action
                  label="pharmacist-prescription-review:close_photo_c8a290"
                  onPress={() => setZoom(false)}
                />
              </View>
              <ScrollView horizontal>
                <ScrollView>
                  <Image
                    source={{ uri }}
                    style={{
                      width: width * zoomScale,
                      height: 800 * zoomScale,
                    }}
                    resizeMode="contain"
                  />
                </ScrollView>
              </ScrollView>
            </SafeAreaView>
          ) : (
            <SafeAreaView style={styles.backdrop}>
              <KeyboardAvoidingView
                style={{ flex: 1, justifyContent: "flex-end" }}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
              >
                <View style={styles.sheet}>
                  <View style={styles.heading}>
                    <Text style={styles.title}>
                      {editor?.verify
                        ? "pharmacist-prescription-review:verify_medicine_81af31"
                        : "pharmacist-prescription-review:edit_medicine_e53dda"}
                    </Text>
                    <Action
                      label="pharmacist-prescription-review:cancel_77dfd2"
                      onPress={() => setEditor(null)}
                    />
                  </View>
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.editorContent}
                  >
                    {editor && editingRow && (
                      <>
                        <Action
                          label="pharmacist-prescription-review:view_prescription_photo_c27742"
                          onPress={() => {
                            setZoomScale(1);
                            setZoom(true);
                          }}
                        />
                        {isRed(editingRow) && (
                          <Notice tone="error">
                            {uiMessage(
                              "pharmacist-prescription-review:value_manual_verification_required_1fa420",
                              {
                                v0: editingRow.line.flags
                                  .filter(
                                    (flag) =>
                                      flag === "controlled" ||
                                      flag === "implausible",
                                  )
                                  .map((flag) => t(warnings[flag]))
                                  .join(". "),
                              },
                            )}
                          </Notice>
                        )}
                        <Text style={styles.note}>
                          {
                            "pharmacist-prescription-review:copy_only_what_is_written_leave_missing_instructions_blank_f87c95"
                          }
                        </Text>
                        {(moreFields
                          ? fields
                          : (["n", editor.amountField, "fr"] as const)
                        ).map((field) => (
                          <View key={field} style={styles.field}>
                            {field === "d" && (
                              <Text style={styles.groupTitle}>
                                {
                                  "pharmacist-prescription-review:instructions_ed58f2"
                                }
                              </Text>
                            )}
                            <Text style={styles.label}>{labels[field]}</Text>
                            <TextInput
                              accessibilityLabel={labels[field]}
                              value={editor.value[field] ?? ""}
                              placeholder="pharmacist-prescription-review:not_extracted_e43fb8"
                              editable={!disabled}
                              keyboardType={
                                field === "q" ? "number-pad" : "default"
                              }
                              style={styles.input}
                              onChangeText={(value) =>
                                setEditor((current) =>
                                  current
                                    ? {
                                        ...current,
                                        safetyAcknowledged: false,
                                        value: {
                                          ...current.value,
                                          [field]: value.trim() ? value : null,
                                        },
                                      }
                                    : current,
                                )
                              }
                            />
                          </View>
                        ))}
                        <Action
                          label={
                            moreFields
                              ? "pharmacist-prescription-review:fewer_fields_f0774a"
                              : "pharmacist-prescription-review:more_details_473710"
                          }
                          onPress={() => setMoreFields((value) => !value)}
                        />
                        {editingRow.line.candidates.length > 0 && (
                          <Text style={styles.groupTitle}>
                            {
                              "pharmacist-prescription-review:catalog_matches_641ad4"
                            }
                          </Text>
                        )}
                        {editingRow.line.candidates.map((candidate) => (
                          <Action
                            key={candidate.id}
                            label={uiMessage(
                              "pharmacist-prescription-review:use_valuevalue_ff2519",
                              {
                                v0: candidate.name,
                                v1: candidate.controlled
                                  ? "common:controlled"
                                  : "",
                              },
                            )}
                            disabled={disabled}
                            onPress={() =>
                              setEditor((current) =>
                                current
                                  ? {
                                      ...current,
                                      safetyAcknowledged: false,
                                      value: {
                                        ...current.value,
                                        n: candidate.name,
                                      },
                                    }
                                  : current,
                              )
                            }
                          />
                        ))}
                        {(isRed(editingRow) || rejecting) && (
                          <>
                            <Text style={styles.label}>
                              {isRed(editingRow)
                                ? "pharmacist-prescription-review:verification_or_rejection_reason_7a2163"
                                : "pharmacist-prescription-review:rejection_reason_only_if_rejecting_0b8062"}
                            </Text>
                            <TextInput
                              accessibilityLabel="pharmacist-prescription-review:verification_or_rejection_reason_7a2163"
                              style={styles.input}
                              value={editor.reason}
                              editable={!disabled}
                              onChangeText={(reason) =>
                                setEditor((current) =>
                                  current ? { ...current, reason } : current,
                                )
                              }
                            />
                          </>
                        )}
                        {isRed(editingRow) && (
                          <SecondaryButton
                            label={
                              editor.safetyAcknowledged
                                ? "pharmacist-prescription-review:safety_check_acknowledged_0e366e"
                                : "pharmacist-prescription-review:i_manually_verified_the_safety_warning_4eb0e8"
                            }
                            disabled={disabled}
                            onPress={() =>
                              setEditor((current) =>
                                current
                                  ? {
                                      ...current,
                                      safetyAcknowledged:
                                        !current.safetyAcknowledged,
                                    }
                                  : current,
                              )
                            }
                          />
                        )}
                        <PrimaryButton
                          label={
                            editor.verify && !editorChanged
                              ? "pharmacist-prescription-review:confirm_medicine_9d0f66"
                              : "pharmacist-prescription-review:save_edits_9de3d5"
                          }
                          disabled={
                            disabled ||
                            (editor.verify &&
                              !editorChanged &&
                              (!validValue(editor.value) ||
                                (isRed(editingRow) &&
                                  (!editor.safetyAcknowledged ||
                                    !editor.reason.trim()))))
                          }
                          onPress={() =>
                            commitEditor(
                              editor.verify && !editorChanged
                                ? "confirmed"
                                : undefined,
                            )
                          }
                        />
                        <Action
                          label={
                            rejecting
                              ? "pharmacist-prescription-review:confirm_rejection_e14e37"
                              : "pharmacist-prescription-review:reject_medicine_70d040"
                          }
                          disabled={
                            disabled || (rejecting && !editor.reason.trim())
                          }
                          onPress={() =>
                            rejecting
                              ? commitEditor("rejected")
                              : setRejecting(true)
                          }
                        />
                      </>
                    )}
                  </ScrollView>
                </View>
              </KeyboardAvoidingView>
            </SafeAreaView>
          )}
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

function Action({
  label,
  accessibilityLabel,
  onPress,
  disabled,
  primary,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        primary && styles.primaryAction,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.actionLabel, primary && styles.primaryLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: 18,
    gap: 14,
    backgroundColor: reviewColors.surface,
    borderRadius: 12,
  },
  identity: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
  },
  strength: {
    fontSize: 14,
    color: reviewColors.text,
    fontFamily: fontFamilies.latin.semiBold,
    backgroundColor: reviewColors.surfaceInfo,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  rowLinks: { flexDirection: "row", flexWrap: "wrap" },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontFamily: fontFamilies.latin.semiBold,
    color: reviewColors.text,
  },
  medicine: {
    fontSize: 17,
    fontFamily: fontFamilies.latin.semiBold,
    color: reviewColors.text,
    flexShrink: 1,
  },
  message: {
    fontSize: 14,
    fontFamily: fontFamilies.latin.regular,
    lineHeight: 21,
    color: reviewColors.textSecondary,
  },
  progress: {
    fontSize: 13,
    color: reviewColors.text,
    fontFamily: fontFamilies.latin.semiBold,
  },
  note: { fontSize: 13, color: reviewColors.textMuted, lineHeight: 19 },
  detail: { fontSize: 14, color: reviewColors.textSecondary, lineHeight: 21 },
  details: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  content: { gap: 12 },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  photo: { flexDirection: "row", alignItems: "center", gap: 12 },
  photoWide: { width: "34%", gap: 8 },
  photoActions: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 4 },
  form: { flex: 1, gap: 8 },
  image: {
    height: 72,
    width: 64,
    backgroundColor: reviewColors.imageSurface,
    borderRadius: 4,
  },
  imageWide: {
    height: 340,
    width: "100%",
    backgroundColor: reviewColors.imageSurface,
  },
  line: {
    paddingVertical: 18,
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: reviewColors.border,
  },
  warning: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: fontFamilies.latin.semiBold,
  },
  amberText: {
    color: reviewColors.warning,
    fontSize: 13,
    backgroundColor: reviewColors.warningSurface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: "flex-start",
    borderRadius: 4,
  },
  redText: {
    color: reviewColors.danger,
    backgroundColor: reviewColors.dangerSurface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: "flex-start",
    borderRadius: 4,
  },
  label: { color: reviewColors.text, fontSize: 14 },
  input: {
    borderColor: reviewColors.inputBorder,
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    color: reviewColors.inputText,
    backgroundColor: reviewColors.surface,
    minHeight: 44,
    fontSize: 16,
  },
  quantityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  quantity: { width: 90 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  action: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    borderRadius: 6,
  },
  actionLabel: {
    color: reviewColors.text,
    fontSize: 14,
    fontFamily: fontFamilies.latin.semiBold,
  },
  primaryAction: { backgroundColor: reviewColors.text },
  primaryLabel: { color: reviewColors.surface },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
  capture: { gap: 10, paddingVertical: 8 },
  backdrop: {
    flex: 1,
    backgroundColor: reviewColors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "92%",
    width: "100%",
    maxWidth: 650,
    alignSelf: "center",
    backgroundColor: reviewColors.surface,
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  editorContent: { gap: 12, paddingBottom: 16 },
  groupTitle: {
    color: reviewColors.text,
    fontSize: 16,
    fontFamily: fontFamilies.latin.semiBold,
    marginTop: 8,
  },
  field: { gap: 6 },
  viewer: { flex: 1, backgroundColor: reviewColors.surface },
});
