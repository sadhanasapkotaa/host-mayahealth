"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import {
  VITAL_KEYS,
  type CurrentVitals,
  type VitalKey,
  type VitalsUpdate,
} from "@mayahealth/types/customer";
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
export function VitalsPanel() {
  const { localize, language } = useLanguage();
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
  const load = useCallback(async () => {
    if (writing.current) return;
    const request = ++sequence.current;
    try {
      const snapshot = await api<CurrentVitals>("/health/vitals");
      if (request !== sequence.current) return;
      setVitals(snapshot);
      setLoadError("");
    } catch {
      if (request === sequence.current) setLoadError("common:retry_error");
    }
  }, []);
  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      sequence.current++;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);
  async function save() {
    if (!draft || writing.current) return;
    const keys = new Set(dirty);
    if (keys.has("systolic") || keys.has("diastolic")) {
      keys.add("systolic");
      keys.add("diastolic");
    }
    const payload: VitalsUpdate = {};
    for (const key of keys) {
      const value = Number(draft[key]);
      if (
        !draft[key]?.trim() ||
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
        await api<CurrentVitals>("/health/vitals", {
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
    <section className="panel mb-8 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          <LocalizedValue value="common:vitals" />
        </h2>
        <button onClick={load} className="min-h-11 text-sm font-semibold">
          <LocalizedValue value="common:refresh" />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {VITAL_KEYS.map((key) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">
              <LocalizedValue value={labels[key]} /> ({units[key]})
            </span>
            {draft ? (
              <input
                type="number"
                min="0.01"
                max={key === "spo2" ? 100 : undefined}
                step="any"
                disabled={busy}
                value={draft[key] ?? ""}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.value });
                  setDirty(new Set([...dirty, key]));
                }}
                className="h-11 rounded-xl border border-border bg-background px-3"
              />
            ) : (
              <span className="text-xl">{vitals[key] ?? "—"}</span>
            )}
            {vitals.metadata?.[key] ? (
              <span className="text-xs text-muted-foreground">
                {new Date(vitals.metadata[key]!.updatedAt).toLocaleString(
                  language === "ne" ? "ne-NP" : "en-GB",
                )}{" "}
                ·{" "}
                <LocalizedValue
                  value={sourceLabels[vitals.metadata[key]!.source]}
                />
              </span>
            ) : null}
          </label>
        ))}
      </div>
      {error || loadError ? (
        <p role="alert" className="mt-4 text-destructive">
          <LocalizedValue value={error || loadError} />
        </p>
      ) : null}
      <div className="mt-4 flex gap-4">
        {draft ? (
          <>
            <button
              disabled={busy}
              onClick={save}
              className="min-h-11 font-semibold"
            >
              <LocalizedValue value={busy ? "common:saving" : "common:save"} />
            </button>
            <button
              disabled={busy}
              onClick={() => setDraft(null)}
              className="min-h-11"
            >
              <LocalizedValue value="common:cancel" />
            </button>
          </>
        ) : (
          <button
            onClick={() => {
              setDraft(
                Object.fromEntries(
                  VITAL_KEYS.map((key) => [key, vitals[key]?.toString() ?? ""]),
                ),
              );
              setDirty(new Set());
              setError("");
            }}
            aria-label={localize("common:edit_vitals")}
            className="min-h-11 font-semibold"
          >
            <LocalizedValue value="common:edit_vitals" />
          </button>
        )}
      </div>
    </section>
  );
}
