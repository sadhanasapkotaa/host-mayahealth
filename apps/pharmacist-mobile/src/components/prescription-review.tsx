import { reviewColors } from "@mayahealth/theme/tokens";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  n: "Drug name",
  s: "Strength as written (for example, 10 mg)",
  f: "Form",
  d: "Dose as written",
  fr: "When to take (as written)",
  du: "Duration",
  q: "Quantity to dispense",
};

export function PrescriptionReviewPanel({ onChange, disabled }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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
    "Synthetic samples only. Never scan a real patient prescription in this demo.",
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
          throw new Error("Scan one prescription page at a time.");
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
            "Still reading. Review the image and edit received fields while reading continues.",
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
      setMessage("Reading prescription. Every line needs your review.");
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
              `Reading finished: ${event.result.lines.length} medicine lines extracted. Compare the count with the image, then confirm or reject every line.`,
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
            : "Could not read prescription.",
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
  const displayed = (value: string | null) => value?.trim() || "Not extracted";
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
    "no-match": "Check medicine name",
    "ambiguous-match": "Check medicine name",
    "strength-form-conflict": "Check strength or form",
    controlled: "Controlled medicine",
    implausible: "Check dose or quantity",
  };
  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <Text style={styles.title}>Prescription</Text>
        {uri && (
          <Text accessibilityLiveRegion="polite" style={styles.progress}>
            {reviewed} of {rows.length} reviewed
            {active ? " - Still reading" : ""}
          </Text>
        )}
      </View>
      {status === "failed" ? (
        <Notice tone="error">{message}</Notice>
      ) : uri ? (
        <Text style={styles.message}>
          {active
            ? "Reading prescription. You can edit medicines as they arrive."
            : status === "complete"
              ? `${rows.length} medicine lines extracted. Compare with the photo.`
              : message}
        </Text>
      ) : (
        <Text style={styles.message}>
          Upload or scan one synthetic prescription.
        </Text>
      )}
      {(!uri || captureOpen) && (
        <View style={styles.capture}>
          <Text style={styles.message}>
            Synthetic samples only. No real patient prescriptions.
          </Text>
          <SecondaryButton
            disabled={active || selecting || disabled}
            label={
              consent
                ? "Synthetic sample confirmed"
                : "I confirm this is a synthetic sample"
            }
            onPress={() => setConsent((value) => !value)}
          />
          <PrimaryButton
            label={selecting ? "Opening image" : "Upload prescription image"}
            disabled={!consent || active || selecting || disabled}
            onPress={() => readPrescription("library")}
          />
          {scannerAvailable && (
            <SecondaryButton
              label="Scan with camera"
              disabled={!consent || active || selecting || disabled}
              onPress={() => readPrescription("scanner")}
            />
          )}
          {uri && (
            <SecondaryButton
              label="Cancel replacement"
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
              accessibilityLabel="View prescription photo"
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
                label="View photo"
                onPress={() => {
                  setZoomScale(1);
                  setZoom(true);
                }}
              />
              <Action
                label="Replace image"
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
                .map(
                  ([name, value]) =>
                    `${name[0].toUpperCase()}${name.slice(1)}: ${value}`,
                )
                .join("; ")}
            </Text>
          )}
          {rows.length > 0 && (
            <Text style={styles.note}>
              Verify against the photo. Dose safety not assessed.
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
                        ? "Confirmed"
                        : "Rejected"}
                    </Text>
                  )}
                </View>
                <View style={styles.identity}>
                  {row.value.s ? (
                    <Text style={styles.strength}>
                      {strengthLabel(row.value.s)}
                    </Text>
                  ) : (
                    <Text style={styles.note}>Dose / strength not written</Text>
                  )}
                </View>
                <View style={styles.details}>
                  {row.value.d && (
                    <Text style={styles.detail}>Dose: {row.value.d}</Text>
                  )}
                  {row.value.fr && (
                    <Text style={styles.detail}>When: {row.value.fr}</Text>
                  )}
                </View>
                {expandedLines.has(row.line.lineId) && (
                  <Text style={styles.note}>
                    {!row.value.d ? "Dose not extracted. " : ""}
                    {!row.value.fr ? "Frequency not extracted. " : ""}
                    {!row.value.du ? "Duration not extracted. " : ""}
                    {!row.value.f ? "Form not extracted." : ""}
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
                    Medicine name required. Open Edit to enter it.
                  </Text>
                )}
                {row.value.q && (
                  <Text style={styles.note}>
                    Written quantity: {row.value.q}
                  </Text>
                )}
                <View style={styles.actions}>
                  <View style={styles.rowLinks}>
                    <Action
                      label={`Edit${row.disposition === "rejected" ? " rejection" : ""}`}
                      accessibilityLabel={`Edit medicine ${index + 1}`}
                      disabled={disabled}
                      onPress={() => openEditor(row)}
                    />
                    <Action
                      label={
                        expandedLines.has(row.line.lineId) ? "Less" : "Details"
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
                      label={red ? "Verify and confirm" : "Confirm"}
                      accessibilityLabel={`Confirm medicine ${index + 1}`}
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
              No medicines extracted. Replace the image or enter manually.
            </Notice>
          )}
        </View>
      </View>
      {status !== "idle" && (
        <Action
          label="Enter manually"
          disabled={disabled || Boolean(editor)}
          onPress={() => setManualOpen((value) => !value)}
        />
      )}
      {manualOpen && (
        <View style={styles.capture}>
          <Text style={styles.label}>Reason to switch to manual entry</Text>
          <TextInput
            style={styles.input}
            value={manualReason}
            onChangeText={setManualReason}
            accessibilityLabel="Manual entry reason"
          />
          <SecondaryButton
            label="Discard extraction and enter manually"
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
        {zoom ? (
          <View
            style={[
              styles.viewer,
              { paddingTop: insets.top, paddingBottom: insets.bottom },
            ]}
          >
            <View style={styles.actions}>
              <Action
                label="Zoom in"
                onPress={() => setZoomScale((value) => Math.min(5, value + 1))}
              />
              <Action
                label="Zoom out"
                onPress={() => setZoomScale((value) => Math.max(1, value - 1))}
              />
              <Action label="Close photo" onPress={() => setZoom(false)} />
            </View>
            <ScrollView horizontal>
              <ScrollView>
                <Image
                  source={{ uri }}
                  style={{ width: width * zoomScale, height: 800 * zoomScale }}
                  resizeMode="contain"
                />
              </ScrollView>
            </ScrollView>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.backdrop}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View
              style={[
                styles.sheet,
                { paddingBottom: Math.max(16, insets.bottom) },
              ]}
            >
              <View style={styles.heading}>
                <Text style={styles.title}>
                  {editor?.verify ? "Verify medicine" : "Edit medicine"}
                </Text>
                <Action label="Cancel" onPress={() => setEditor(null)} />
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.editorContent}
              >
                {editor && editingRow && (
                  <>
                    <Action
                      label="View prescription photo"
                      onPress={() => {
                        setZoomScale(1);
                        setZoom(true);
                      }}
                    />
                    {isRed(editingRow) && (
                      <Notice tone="error">
                        {editingRow.line.flags
                          .filter(
                            (flag) =>
                              flag === "controlled" || flag === "implausible",
                          )
                          .map((flag) => warnings[flag])
                          .join(". ")}
                        . Manual verification required.
                      </Notice>
                    )}
                    <Text style={styles.note}>
                      Copy only what is written. Leave missing instructions
                      blank.
                    </Text>
                    {(moreFields
                      ? fields
                      : (["n", editor.amountField, "fr"] as const)
                    ).map((field) => (
                      <View key={field} style={styles.field}>
                        {field === "d" && (
                          <Text style={styles.groupTitle}>Instructions</Text>
                        )}
                        <Text style={styles.label}>{labels[field]}</Text>
                        <TextInput
                          accessibilityLabel={labels[field]}
                          value={editor.value[field] ?? ""}
                          placeholder="Not extracted"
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
                      label={moreFields ? "Fewer fields" : "More details"}
                      onPress={() => setMoreFields((value) => !value)}
                    />
                    {editingRow.line.candidates.length > 0 && (
                      <Text style={styles.groupTitle}>Catalog matches</Text>
                    )}
                    {editingRow.line.candidates.map((candidate) => (
                      <Action
                        key={candidate.id}
                        label={`Use ${candidate.name}${candidate.controlled ? " (controlled)" : ""}`}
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
                            ? "Verification or rejection reason"
                            : "Rejection reason (only if rejecting)"}
                        </Text>
                        <TextInput
                          accessibilityLabel="Verification or rejection reason"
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
                            ? "Safety check acknowledged"
                            : "I manually verified the safety warning"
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
                          ? "Confirm medicine"
                          : "Save edits"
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
                        rejecting ? "Confirm rejection" : "Reject medicine"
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
        )}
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
  panel: { padding: 18, gap: 14, backgroundColor: reviewColors.surface, borderRadius: 12 },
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
  image: { height: 72, width: 64, backgroundColor: reviewColors.imageSurface, borderRadius: 4 },
  imageWide: { height: 340, width: "100%", backgroundColor: reviewColors.imageSurface },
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
