"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import type { CurrentVitals } from "@mayahealth/types/customer";
export function useMayaVitals(enabled = true) {
  const [vitals, setVitals] = useState<CurrentVitals>({});
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false,
      sequence = 0;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const request = ++sequence;
      try {
        const snapshot = await api<CurrentVitals>("/health/vitals");
        if (!cancelled && request === sequence) {
          setVitals(snapshot);
          setError(false);
        }
      } catch {
        if (!cancelled && request === sequence) setError(true);
      } finally {
        if (!cancelled && request === sequence) setLoading(false);
      }
    };
    void refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled]);
  return { vitals, error, loading };
}
export function MayaVitals({
  vitals,
  error,
  loading,
}: ReturnType<typeof useMayaVitals>) {
  const { language, localize } = useLanguage();
  const readings = [
    {
      label: "common:blood_pressure",
      value:
        vitals.systolic !== undefined && vitals.diastolic !== undefined
          ? `${vitals.systolic}/${vitals.diastolic} mmHg`
          : "—",
      date: vitals.metadata?.systolic?.updatedAt,
    },
    {
      label: "common:pulse",
      value: vitals.pulse !== undefined ? `${vitals.pulse} bpm` : "—",
      date: vitals.metadata?.pulse?.updatedAt,
    },
    {
      label: "common:randomBloodSugar",
      value:
        vitals.randomBloodSugar !== undefined
          ? `${vitals.randomBloodSugar} mg/dL`
          : "—",
      date: vitals.metadata?.randomBloodSugar?.updatedAt,
    },
    {
      label: "common:spo2",
      value: vitals.spo2 !== undefined ? `${vitals.spo2}%` : "—",
      date: vitals.metadata?.spo2?.updatedAt,
    },
    {
      label: "common:weight",
      value: vitals.weight !== undefined ? `${vitals.weight} kg` : "—",
      date: vitals.metadata?.weight?.updatedAt,
    },
  ];
  return (
    <section
      className="mt-5 border-t border-border pt-4"
      aria-label={localize("common:vitals")}
    >
      <h4 className="mb-3 text-sm font-semibold">
        <LocalizedValue value="common:vitals" />
      </h4>
      {loading ? (
        <p className="text-xs text-muted-foreground">
          <LocalizedValue value="common:loading" />
        </p>
      ) : null}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {readings.map((reading) => (
          <div key={reading.label}>
            <dt className="text-xs text-muted-foreground">
              <LocalizedValue value={reading.label} />
            </dt>
            <dd className="mt-1 text-sm font-semibold">{reading.value}</dd>
            {reading.date ? (
              <dd className="mt-1 text-xs text-muted-foreground">
                <time dateTime={reading.date}>
                  {new Date(reading.date).toLocaleDateString(
                    language === "ne" ? "ne-NP" : "en-GB",
                  )}
                </time>
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          <LocalizedValue value="common:retry_error" />
        </p>
      ) : null}
    </section>
  );
}
