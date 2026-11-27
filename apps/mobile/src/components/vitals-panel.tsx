import { useCallback, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { Action, textStyles, uiStyles } from "./ui";
import { Colors, fontFamilies, withAlpha } from "@mayahealth/theme";
import { useMemberProfile } from "@/hooks/use-member-profile";

import {
  VITAL_KEYS,
  type CurrentVitals,
  type VitalsUpdate,
  type VitalKey,
} from "@mayahealth/types/customer";
import { api } from "@/lib/api/client";
const colors = Colors.light;
const labels = {
  systolic: "common:systolic",
  diastolic: "common:diastolic",
  pulse: "common:pulse",
  randomBloodSugar: "common:randomBloodSugar",
  spo2: "common:spo2",
  weight: "common:weight",
} as const;
const readingIcons = {
  systolic: "heart-outline",
  diastolic: "heart-outline",
  pulse: "pulse-outline",
  randomBloodSugar: "water-outline",
  spo2: "fitness-outline",
  weight: "scale-outline",
} as const;
const sourceLabels = {
  customer: "common:customer",
  pharmacist: "common:pharmacist",
  legacy: "common:legacy",
} as const;
const units: Record<VitalKey, string> = {
  systolic: "mmHg",
  diastolic: "mmHg",
  pulse: "bpm",
  randomBloodSugar: "mg/dL",
  spo2: "%",
  weight: "kg",
};

// "Nov 5, 10:30 AM" this year; "Nov 3, 2025, 10:30 AM" for older readings.
const formatUpdatedAt = (value: string) => {
  const date = new Date(value);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date().getFullYear() && {
      year: "numeric",
    }),
    hour: "numeric",
    minute: "2-digit",
  });
};

const GRID_GAP = 10;
const bpPartner = { systolic: "diastolic", diastolic: "systolic" } as const;
const isBloodPressure = (key: VitalKey): key is keyof typeof bpPartner =>
  key in bpPartner;

export function VitalsPanel() {
  const { profile } = useMemberProfile();
  // Show the customer's own name on readings they entered, when we have it.
  const customerName = profile.data?.fullName?.trim();
  const sourceLabel = (source: keyof typeof sourceLabels) =>
    source === "customer" && customerName
      ? customerName
      : sourceLabels[source];
  const [gridWidth, setGridWidth] = useState(0);
  // Two readings per row, however many vitals there are. Before the first
  // layout pass we don't know the width yet, so fall back to a percentage.
  const readingCardWidth = gridWidth
    ? Math.floor((gridWidth - GRID_GAP) / 2)
    : "48%";
  const [vitals, setVitals] = useState<CurrentVitals>({});
  // Keys being edited in the popup: usually one. Both BP keys only when
  // neither has been recorded yet, since the API needs them as a pair.
  const [editKeys, setEditKeys] = useState<VitalKey[] | null>(null);
  const [focusKey, setFocusKey] = useState<VitalKey | null>(null);
  const [draft, setDraft] = useState<Partial<Record<VitalKey, string>>>({});
  const [focusedReading, setFocusedReading] = useState<VitalKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const writing = useRef(false);
  const editingRef = useRef(false);
  editingRef.current = editKeys !== null;
  const path = "/health/vitals";
  const load = useCallback(async () => {
    // Don't poll while the popup is open or a save is in flight.
    if (writing.current || editingRef.current) return;
    const request = ++sequence.current;
    try {
      const snapshot = await api
        .get<CurrentVitals>(path)
        .then((response) => response.data);
      if (request !== sequence.current) return;
      setVitals(snapshot);
      setLoadError("");
    } catch {
      if (request === sequence.current) setLoadError("common:retry_error");
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [path]);
  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => {
        if (AppState.currentState === "active") void load();
      }, 15000);
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        sequence.current++;
        clearInterval(timer);
        listener.remove();
      };
    }, [load]),
  );
  function edit(key: VitalKey) {
    if (busy || editKeys) return;
    const keys: VitalKey[] =
      isBloodPressure(key) && vitals[bpPartner[key]] == null
        ? ["systolic", "diastolic"]
        : [key];
    setDraft(
      Object.fromEntries(keys.map((k) => [k, vitals[k]?.toString() ?? ""])),
    );
    setFocusKey(key);
    setError("");
    setEditKeys(keys);
  }
  function close() {
    if (writing.current) return;
    setEditKeys(null);
    setFocusKey(null);
    setDraft({});
    setError("");
  }
  async function save() {
    if (!editKeys || writing.current) return;
    const changed = editKeys.some(
      (key) => (draft[key]?.trim() ?? "") !== (vitals[key]?.toString() ?? ""),
    );
    if (!changed) {
      close();
      return;
    }
    const payload: VitalsUpdate = {};
    for (const key of editKeys) {
      const text = draft[key]?.trim();
      const value = Number(text);
      if (
        !text ||
        !Number.isFinite(value) ||
        value <= 0 ||
        (key === "spo2" && value > 100)
      ) {
        setError("common:invalid_vitals");
        return;
      }
      payload[key] = value;
    }
    // The API only accepts BP as a pair, so a single-reading BP edit
    // re-sends the other reading's current value alongside it.
    for (const key of editKeys) {
      if (!isBloodPressure(key)) continue;
      const partner = bpPartner[key];
      if (payload[partner] === undefined) payload[partner] = vitals[partner];
    }
    writing.current = true;
    sequence.current++;
    setBusy(true);
    try {
      setVitals(
        await api
          .patch<CurrentVitals>(path, payload)
          .then((response) => response.data),
      );
      writing.current = false;
      close();
    } catch {
      setError("common:retry_error");
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <View style={styles.headingIcon}>
          <Ionicons name="pulse-outline" size={26} color={colors.teal} />
        </View>
        <View style={styles.headingCopy}>
          <Text accessibilityRole="header" style={styles.title}>
            {"common:vitals"}
          </Text>
        </View>
      </View>
      {loading && (
        <Text accessibilityLiveRegion="polite" style={styles.description}>
          {"common:loading"}
        </Text>
      )}
      <View
        style={styles.grid}
        onLayout={({ nativeEvent }) => setGridWidth(nativeEvent.layout.width)}
      >
        {[
          ["systolic", "diastolic"] as VitalKey[],
          ...VITAL_KEYS.filter(
            (key) => key !== "systolic" && key !== "diastolic",
          ).map((key) => [key]),
        ].map((group) => {
          const pressure = group.length === 2;
          return (
            <View
              key={group[0]}
              style={
                pressure
                  ? styles.pressure
                  : [styles.measurement, { width: readingCardWidth }]
              }
            >
              {pressure && (
                <View style={styles.pressureHeading}>
                  <Ionicons
                    name="heart-outline"
                    size={24}
                    color={colors.accent}
                  />
                  <Text accessibilityRole="header" style={styles.pressureTitle}>
                    {"common:blood_pressure"}
                  </Text>
                </View>
              )}
              <View style={pressure ? styles.pressureReadings : undefined}>
                {group.map((key) => {
                  const value = vitals[key];
                  const hasValue = value !== undefined && value !== null;
                  return (
                    <View
                      key={key}
                      style={[styles.metric, pressure && styles.pressureMetric]}
                    >
                      <View style={styles.measurementHeading}>
                        {!pressure && (
                          <Ionicons
                            name={readingIcons[key]}
                            size={18}
                            color={colors.teal}
                            accessible={false}
                          />
                        )}
                        <Text
                          style={[styles.label, pressure && styles.onNavy]}
                        >
                          {labels[key]}
                        </Text>
                      </View>
                      <View style={styles.reading}>
                        {hasValue ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={labels[key]}
                            accessibilityHint="common:edit"
                            disabled={busy || editKeys !== null}
                            onPress={() => edit(key)}
                            onFocus={() => setFocusedReading(key)}
                            onBlur={() => setFocusedReading(null)}
                            style={({ pressed }) => [
                              styles.valueButton,
                              pressed && { opacity: 0.7 },
                              focusedReading === key && styles.addFocus,
                            ]}
                          >
                            <Text
                              style={[styles.value, pressure && styles.onNavy]}
                            >
                              {value}
                            </Text>
                            <Ionicons
                              name="pencil-outline"
                              size={14}
                              color={pressure ? colors.accent : colors.teal}
                            />
                          </Pressable>
                        ) : loading || loadError ? (
                          <Text
                            style={[styles.missing, pressure && styles.onNavy]}
                          >
                            {loading
                              ? "common:loading"
                              : "common:vitals_unavailable"}
                          </Text>
                        ) : (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={labels[key]}
                            accessibilityHint="common:add_readings"
                            onPress={() => edit(key)}
                            disabled={busy || editKeys !== null}
                            onFocus={() => setFocusedReading(key)}
                            onBlur={() => setFocusedReading(null)}
                            style={({ pressed }) => [
                              styles.addReading,
                              pressed && { opacity: 0.7 },
                              focusedReading === key && styles.addFocus,
                            ]}
                          >
                            <Ionicons
                              name="pencil-outline"
                              size={16}
                              color={pressure ? colors.accent : colors.teal}
                            />
                          </Pressable>
                        )}
                        {hasValue && (
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {units[key]}
                          </Text>
                        )}
                      </View>
                      {vitals.metadata?.[key] && (
                        <View style={styles.provenance}>
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {sourceLabel(vitals.metadata[key]!.source)}
                          </Text>
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {formatUpdatedAt(vitals.metadata[key]!.updatedAt)}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
      {loadError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {loadError}
        </Text>
      ) : null}
      {loadError && (
        <Action
          variant="secondary"
          label="common:refresh"
          onPress={() => void load()}
        />
      )}

      <Modal
        visible={editKeys !== null}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <View accessibilityViewIsModal style={styles.sheet}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              {editKeys && editKeys.length === 2
                ? "common:blood_pressure"
                : editKeys
                  ? labels[editKeys[0]]
                  : ""}
            </Text>
            {editKeys?.map((key) => (
              <View key={key} style={styles.sheetField}>
                {editKeys.length === 2 && (
                  <Text style={styles.label}>{labels[key]}</Text>
                )}
                <View style={[styles.inputField, !!error && styles.inputError]}>
                  <TextInput
                    accessibilityLabel={labels[key]}
                    style={styles.input}
                    keyboardType="decimal-pad"
                    selectionColor={colors.teal}
                    autoFocus={key === focusKey}
                    returnKeyType="done"
                    onSubmitEditing={() => void save()}
                    value={draft[key] ?? ""}
                    editable={!busy}
                    selectTextOnFocus
                    onChangeText={(text) =>
                      setDraft((current) => ({ ...current, [key]: text }))
                    }
                  />
                  <Text style={styles.inputUnit}>{units[key]}</Text>
                </View>
              </View>
            ))}
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.sheetActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="common:cancel"
                disabled={busy}
                onPress={close}
                style={({ pressed }) => [
                  styles.sheetButton,
                  styles.sheetButtonSecondary,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={styles.sheetButtonSecondaryText}>
                  {"common:cancel"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={busy ? "common:saving" : "common:save"}
                accessibilityState={{ busy, disabled: busy }}
                disabled={busy}
                onPress={() => void save()}
                style={({ pressed }) => [
                  styles.sheetButton,
                  styles.sheetButtonPrimary,
                  pressed && { opacity: 0.7 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color={colors.textOnTeal} />
                ) : (
                  <Text style={styles.sheetButtonPrimaryText}>
                    {"common:save"}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { gap: 18 },
  heading: { flexDirection: "row", gap: 10, alignItems: "center" },
  headingIcon: {
    backgroundColor: colors.successSoft,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headingCopy: { flex: 1, gap: 6 },
  title: {
    ...textStyles.heading,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  description: { ...textStyles.supporting, lineHeight: 23 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  pressure: {
    width: "100%",
    backgroundColor: colors.primary,
    borderRadius: 22,
    padding: 18,
    gap: 18,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.16),
  },
  pressureHeading: { flexDirection: "row", gap: 10, alignItems: "center" },
  pressureTitle: {
    ...textStyles.heading,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 18,
    lineHeight: 24,
    flex: 1,
    color: colors.textOnNavy,
  },
  pressureReadings: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: withAlpha(colors.textOnNavy, 0.22),
  },
  pressureMetric: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 130,
    minWidth: 0,
    maxWidth: "100%",
  },
  metric: { gap: 8, alignItems: "flex-start" },
  measurementHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    width: "100%",
  },
  measurement: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.1),
  },
  reading: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    minHeight: 48,
  },
  label: {
    ...textStyles.label,
    flex: 1,
    fontFamily: fontFamilies.latin.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  valueButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 6,
  },
  value: {
    ...textStyles.title,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 30,
    lineHeight: 38,
  },
  addReading: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  addFocus: { outlineWidth: 2, outlineColor: colors.accent, outlineOffset: 2 },
  missing: { ...textStyles.supporting, paddingVertical: 8, lineHeight: 22 },
  meta: { ...textStyles.supporting, fontSize: 12, lineHeight: 18 },
  provenance: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 2,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: withAlpha(colors.teal, 0.2),
  },
  onNavy: { color: colors.textOnNavy },

  // Popup
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: withAlpha(colors.primary, 0.55),
  },
  sheet: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 20,
    gap: 16,
  },
  sheetTitle: {
    ...textStyles.heading,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 20,
    lineHeight: 26,
  },
  sheetField: { gap: 6 },
  sheetActions: { flexDirection: "row", gap: 10, justifyContent: "flex-end" },
  sheetButton: {
    minHeight: 48,
    minWidth: 96,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetButtonPrimary: { backgroundColor: colors.teal },
  sheetButtonSecondary: {
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.2),
  },
  sheetButtonPrimaryText: {
    ...textStyles.label,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 15,
    color: colors.textOnTeal,
  },
  sheetButtonSecondaryText: {
    ...textStyles.label,
    fontFamily: fontFamilies.latin.medium,
    fontSize: 15,
    color: colors.textSecondary,
  },
  inputField: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.teal,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 6,
  },
  inputError: { borderColor: colors.error },
  inputUnit: {
    ...textStyles.supporting,
    fontSize: 12,
    color: colors.textSecondary,
  },
  input: {
    ...textStyles.heading,
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    fontSize: 20,
    lineHeight: 26,
    paddingVertical: 4,
    paddingHorizontal: 0,
    color: colors.text,
    outlineWidth: 0,
  },
  error: { ...textStyles.body, ...uiStyles.error },
});