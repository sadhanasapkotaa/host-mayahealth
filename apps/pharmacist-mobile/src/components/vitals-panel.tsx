import { useCallback, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { Action, textStyles, uiStyles } from "./ui";
import { Colors, fontFamilies, radius } from "@mayahealth/theme";
import {
  VITAL_KEYS,
  type CurrentVitals,
  type VitalsUpdate,
  type VitalKey,
} from "@mayahealth/types/customer";
import { apiClient } from "@/lib/api-client";
const colors = Colors.light;
const labels = {
  systolic: "common:systolic",
  diastolic: "common:diastolic",
  pulse: "common:pulse",
  randomBloodSugar: "common:randomBloodSugar",
  spo2: "common:spo2",
  weight: "common:weight",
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
export function VitalsPanel({ memberId }: { memberId: string }) {
  const [vitals, setVitals] = useState<CurrentVitals>({});
  const [draft, setDraft] = useState<Partial<Record<VitalKey, string>> | null>(
    null,
  );
  const [dirty, setDirty] = useState<Set<VitalKey>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const sequence = useRef(0);
  const writing = useRef(false);
  const path = `/health/members/${memberId}/vitals`;
  const load = useCallback(async () => {
    if (writing.current) return;
    const request = ++sequence.current;
    try {
      const snapshot = await apiClient.request<CurrentVitals>(path);
      if (request !== sequence.current) return;
      setVitals(snapshot);
      setLoadError("");
    } catch {
      if (request === sequence.current) setLoadError("common:retry_error");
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
  function edit() {
    setDraft(
      Object.fromEntries(
        VITAL_KEYS.map((key) => [key, vitals[key]?.toString() ?? ""]),
      ),
    );
    setDirty(new Set());
    setError("");
  }
  async function save() {
    if (!draft || writing.current) return;
    const keys = new Set(dirty);
    if (keys.has("systolic") || keys.has("diastolic")) {
      keys.add("systolic");
      keys.add("diastolic");
    }
    const payload: VitalsUpdate = {};
    for (const key of keys) {
      const text = draft[key]?.trim();
      if (!text) {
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
        await apiClient.request<CurrentVitals>(path, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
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
      <View style={styles.row}>
        <Text style={styles.title}>{"common:vitals"}</Text>
        <Action
          compact
          variant="secondary"
          label="common:refresh"
          onPress={load}
          disabled={busy}
        />
      </View>
      <View style={styles.grid}>
        {VITAL_KEYS.map((key) => (
          <View key={key} style={styles.measurement}>
            <Text style={styles.label}>{labels[key]}</Text>
            <View style={styles.reading}>
              {draft ? (
                <TextInput
                  accessibilityLabel={labels[key]}
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={draft[key] ?? ""}
                  editable={!busy}
                  onChangeText={(value) => {
                    setDraft({ ...draft, [key]: value });
                    setDirty(new Set([...dirty, key]));
                  }}
                />
              ) : (
                <Text style={styles.value}>{vitals[key] ?? "—"}</Text>
              )}
              <Text style={styles.meta}>{units[key]}</Text>
            </View>
            {vitals.metadata?.[key] ? (
              <View style={{ gap: 2 }}>
                <Text style={styles.meta}>
                  {sourceLabels[vitals.metadata[key]!.source]}
                </Text>
                <Text style={styles.meta}>
                  {new Date(vitals.metadata[key]!.updatedAt).toLocaleString()}
                </Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {error || loadError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error || loadError}
        </Text>
      ) : null}
      <View style={styles.row}>
        {draft ? (
          <>
            <Action
              label={busy ? "common:saving" : "common:save"}
              loading={busy}
              onPress={save}
            />
            <Action
              variant="secondary"
              label="common:cancel"
              disabled={busy}
              onPress={() => setDraft(null)}
            />
          </>
        ) : (
          <Action
            variant="secondary"
            label="common:edit_vitals"
            onPress={edit}
          />
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  measurement: {
    flexBasis: 140,
    flexGrow: 1,
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  reading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    gap: 6,
  },
  title: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 18,
    color: colors.text,
  },
  label: { fontFamily: fontFamilies.latin.medium, color: colors.text },
  value: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 24,
    lineHeight: 32,
    color: colors.text,
  },
  meta: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  input: {
    width: 84,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 8,
    color: colors.text,
    fontFamily: fontFamilies.latin.regular,
  },
  error: { ...textStyles.body, ...uiStyles.error },
});
