import { useCallback, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect } from "expo-router";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { Action, textStyles, uiStyles } from "./ui";
import { Colors, fontFamilies, withAlpha } from "@mayahealth/theme";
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
function ReadingControl({
  icon,
  label,
  onPress,
  primary = false,
  navy = false,
  busy = false,
  disabled = false,
}: {
  icon: "checkmark" | "arrow-forward" | "close";
  label: string;
  onPress: () => void;
  primary?: boolean;
  navy?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const ink = primary
    ? navy
      ? colors.primary
      : colors.textOnTeal
    : navy
      ? colors.textOnNavy
      : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.controlTarget,
        focused && styles.addFocus,
        pressed && { opacity: 0.7 },
      ]}
    >
      <View
        style={[
          styles.controlFace,
          primary && { backgroundColor: navy ? colors.accent : colors.teal },
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={ink} />
        ) : (
          <Ionicons name={icon} size={18} color={ink} />
        )}
      </View>
    </Pressable>
  );
}

export function VitalsPanel() {
  const { fontScale } = useWindowDimensions();
  const [gridWidth, setGridWidth] = useState(0);
  const readingCardWidth =
    gridWidth / fontScale >= 280 ? (gridWidth - 10) / 2 : "100%";
  const [vitals, setVitals] = useState<CurrentVitals>({});
  const [draft, setDraft] = useState<Partial<Record<VitalKey, string>> | null>(
    null,
  );
  const [activeField, setActiveField] = useState<VitalKey | null>(null);
  const [dirty, setDirty] = useState<Set<VitalKey>>(new Set());
  const [focusedReading, setFocusedReading] = useState<VitalKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const writing = useRef(false);
  const path = "/health/vitals";
  const load = useCallback(async () => {
    if (writing.current) return;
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
    if (busy || draft) return;
    const keys: VitalKey[] =
      key === "systolic" || key === "diastolic"
        ? ["systolic", "diastolic"]
        : [key];
    setActiveField(key);
    setDraft(
      Object.fromEntries(
        keys.map((key) => [key, vitals[key]?.toString() ?? ""]),
      ),
    );
    setDirty(new Set());
    setError("");
  }
  async function save() {
    if (!draft || writing.current) return;
    if (activeField && !draft[activeField]?.trim()) {
      setError("common:invalid_vitals");
      return;
    }
    const keys = new Set(dirty);
    if (keys.has("systolic") || keys.has("diastolic")) {
      keys.add("systolic");
      keys.add("diastolic");
    }
    const payload: VitalsUpdate = {};
    for (const key of keys) {
      const text = draft[key]?.trim();
      if (!text) {
        if (
          (key === "systolic" || key === "diastolic") &&
          key !== activeField
        ) {
          const current = Number(draft[activeField!]);
          if (Number.isFinite(current) && current > 0) {
            setActiveField(key);
            setError("");
            return;
          }
        }
        setError("common:invalid_vitals");
        return;
      }
      const value = Number(text);
      if (
        !Number.isFinite(value) ||
        value <= 0 ||
        (key === "spo2" && value > 100)
      ) {
        setError("common:invalid_vitals");
        return;
      }
      payload[key] = value;
    }
    if (!keys.size) {
      setDraft(null);
      return;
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
      setDraft(null);
      setError("");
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
          const editing = draft !== null && group.some((key) => key in draft);
          const needsNext =
            pressure &&
            group.some((key) => key !== activeField && !draft?.[key]?.trim());
          return (
            <View
              key={group[0]}
              style={
                pressure
                  ? styles.pressure
                  : [
                      styles.measurement,
                      { width: editing ? "100%" : readingCardWidth },
                    ]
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
              <View
                style={
                  pressure
                    ? [
                        styles.pressureReadings,
                        editing && styles.pressureReadingsEditing,
                      ]
                    : undefined
                }
              >
                {group.map((key) => {
                  const value = editing ? draft?.[key] : vitals[key];
                  const hasValue =
                    value !== undefined && value !== null && value !== "";
                  return (
                    <View
                      key={key}
                      style={[
                        styles.metric,
                        pressure && styles.pressureMetric,
                        pressure && editing && styles.pressureMetricEditing,
                      ]}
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
                          style={[
                            styles.label,
                            pressure && styles.onNavy,
                            editing &&
                              activeField === key &&
                              styles.editingLabel,
                          ]}
                        >
                          {labels[key]}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.reading,
                          editing &&
                            activeField === key &&
                            styles.editingReading,
                        ]}
                      >
                        {editing && activeField === key ? (
                          <View
                            style={[
                              styles.inputField,
                              pressure && styles.inputFieldOnNavy,
                              !!error && styles.inputError,
                            ]}
                          >
                            <TextInput
                              accessibilityLabel={labels[key]}
                              style={styles.input}
                              keyboardType="decimal-pad"
                              selectionColor={colors.teal}
                              autoFocus
                              returnKeyType={needsNext ? "next" : "done"}
                              onSubmitEditing={() => void save()}
                              value={draft?.[key] ?? ""}
                              editable={!busy}
                              selectTextOnFocus
                              onChangeText={(value) => {
                                setDraft({ ...draft, [key]: value });
                                setDirty(new Set([...dirty, key]));
                              }}
                            />
                            <Text style={styles.inputUnit}>{units[key]}</Text>
                          </View>
                        ) : hasValue ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={labels[key]}
                            accessibilityHint="common:edit"
                            disabled={busy || draft !== null}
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
                            disabled={busy || draft !== null}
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
                        {!(editing && activeField === key) && hasValue && (
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {units[key]}
                          </Text>
                        )}
                        {editing && activeField === key && (
                          <View style={styles.inlineControls}>
                            <ReadingControl
                              icon={needsNext ? "arrow-forward" : "checkmark"}
                              label={
                                busy
                                  ? "common:saving"
                                  : needsNext
                                    ? "common:next"
                                    : "common:save"
                              }
                              primary
                              navy={pressure}
                              busy={busy}
                              onPress={() => void save()}
                            />
                            <ReadingControl
                              icon="close"
                              label="common:cancel"
                              navy={pressure}
                              disabled={busy}
                              onPress={() => {
                                setDraft(null);
                                setError("");
                              }}
                            />
                          </View>
                        )}
                      </View>
                      {vitals.metadata?.[key] && (
                        <View style={styles.provenance}>
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {sourceLabels[vitals.metadata[key]!.source]}
                          </Text>
                          <Text
                            style={[styles.meta, pressure && styles.onNavy]}
                          >
                            {new Date(
                              vitals.metadata[key]!.updatedAt,
                            ).toLocaleString()}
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
      {error || loadError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error || loadError}
        </Text>
      ) : null}
      {loadError && (
        <Action
          variant="secondary"
          label="common:refresh"
          onPress={() => void load()}
        />
      )}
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
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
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
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: withAlpha(colors.textOnNavy, 0.22),
  },
  pressureMetric: { flex: 1, minWidth: 96 },
  pressureReadingsEditing: { flexDirection: "column" },
  pressureMetricEditing: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    width: "100%",
  },
  metric: { gap: 8, alignItems: "flex-start" },
  measurementHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    width: "100%",
  },
  measurement: {
    width: "100%",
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
  inlineControls: { flexDirection: "row", gap: 0, alignItems: "center" },
  controlTarget: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  controlFace: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  editingLabel: { marginBottom: 4 },
  editingReading: { width: "100%", flexWrap: "nowrap", gap: 6 },
  inputField: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.teal,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 6,
  },
  inputFieldOnNavy: {
    backgroundColor: colors.surface,
    borderColor: colors.accent,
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
    minHeight: 32,
    fontSize: 18,
    lineHeight: 24,
    paddingVertical: 4,
    paddingHorizontal: 0,
    color: colors.text,
    outlineWidth: 0,
  },
  error: { ...textStyles.body, ...uiStyles.error },
});
