"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import type { HealthRecord } from "@/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-4 px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>

      <dd className="text-right text-sm font-medium text-foreground">
        {value}
      </dd>
    </div>
  );
}

export default function RecordsPage() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<HealthRecord | null>(
    null,
  );

  useEffect(() => {
    api<HealthRecord[]>("/health/records")
      .then(setRecords)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const search = query.toLowerCase().trim();

    if (!search) {
      return records;
    }

    return records.filter((record) =>
      [
        record.title,
        record.type,
        record.notes,
        record.hospitalName,
        record.hospitalId,
        record.doctorName,
        record.diagnosticNotes,
        record.prescriptionNotes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search),
    );
  }, [records, query]);

  return (
    <>
      <div className="mx-auto max-w-5xl">
        {/* Page Header */}
        <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Your care history</p>

            <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
              Medical records
            </h1>

            <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
              A secure, organized view of the information that shapes your care.
            </p>
          </div>

          <label className="flex w-full max-w-xs flex-col gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <span>Find a record</span>

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search records"
              className="h-11 rounded-xl border border-border bg-card px-4 text-sm font-normal normal-case tracking-normal text-foreground outline-none transition focus:border-primary"
            />
          </label>
        </header>

        {/* Loading */}
        {loading && (
          <div
            className="flex flex-col gap-3"
            aria-label="Loading medical records"
          >
            {[1, 2, 3].map((item) => (
              <div key={item} className="panel h-24 animate-pulse" />
            ))}
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div role="alert" className="panel p-8 text-sm text-destructive">
            We couldn&apos;t load your records right now. Please try again.
          </div>
        )}

        {/* Empty */}
        {!loading && !error && filtered.length === 0 && (
          <div className="panel flex flex-col items-center px-6 py-20 text-center">
            <p className="eyebrow">Nothing here yet</p>

            <h2 className="mt-3 font-serif text-2xl">
              Your records will appear here
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              When a record is added to your MayaHealth profile, you&apos;ll be
              able to securely review it from this space.
            </p>
          </div>
        )}

        {/* Records */}
        {!loading && !error && filtered.length > 0 && (
          <section aria-label="Medical records" className="flex flex-col gap-3">
            {filtered.map((record) => (
              <button
                key={record._id}
                type="button"
                onClick={() => setSelectedRecord(record)}
                className="panel group flex w-full flex-col gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-start gap-4">
                  {/* Icon */}
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6" />
                      <path d="M8 13h8" />
                      <path d="M8 17h5" />
                    </svg>
                  </div>

                  {/* Summary */}
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-foreground">
                      {record.title}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        {record.type || "Medical record"}
                      </span>

                      {record.hospitalName && (
                        <>
                          <span className="text-muted-foreground">•</span>

                          <span className="text-sm text-muted-foreground">
                            {record.hospitalName}
                          </span>
                        </>
                      )}
                    </div>

                    {record.doctorName && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Dr. {record.doctorName}
                      </p>
                    )}

                    {record.notes && (
                      <p className="mt-2 line-clamp-1 max-w-xl text-sm text-muted-foreground">
                        {record.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Date */}
                <div className="flex items-center gap-3 sm:shrink-0">
                  <time
                    dateTime={record.recordDate}
                    className="text-sm text-muted-foreground"
                  >
                    {formatDate(record.recordDate)}
                  </time>

                  <svg
                    className="text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </div>
              </button>
            ))}
          </section>
        )}
      </div>

      {/* Record Details Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(24,50,45,0.45)] p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-details-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedRecord(null);
            }
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-[var(--radius)] border border-border bg-card shadow-[0_1.5rem_4rem_-1rem_rgba(24,50,45,0.3)]">
            {/* Modal Header */}
            <div className="border-b border-border bg-secondary/60 px-6 py-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  {/* Icon */}
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6" />
                      <path d="M8 13h8" />
                      <path d="M8 17h5" />
                    </svg>
                  </div>

                  {/* Title */}
                  <div className="min-w-0">
                    <p className="eyebrow">Medical record</p>

                    <h2
                      id="record-details-title"
                      className="mt-1 font-serif text-2xl text-foreground"
                    >
                      {selectedRecord.title}
                    </h2>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {selectedRecord.type}
                    </p>
                  </div>
                </div>

                {/* Close */}
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="Close record details"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <path d="M6 6l12 12" />
                    <path d="M18 6 6 18" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="max-h-[70vh] overflow-y-auto px-6 py-6">
              {/* Visit Information */}
              <div>
                <p className="eyebrow">Visit information</p>

                <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                  <DetailRow
                    label="Hospital"
                    value={selectedRecord.hospitalName}
                  />

                  <DetailRow
                    label="Hospital ID"
                    value={selectedRecord.hospitalId}
                  />

                  <DetailRow
                    label="Doctor"
                    value={
                      selectedRecord.doctorName
                        ? `Dr. ${selectedRecord.doctorName}`
                        : undefined
                    }
                  />

                  <DetailRow label="Record type" value={selectedRecord.type} />

                  <DetailRow
                    label="Record date"
                    value={formatDate(selectedRecord.recordDate)}
                  />
                </dl>
              </div>

              {/* Health Measurements */}
              {(selectedRecord.bloodPressure ||
                selectedRecord.pulse !== undefined ||
                selectedRecord.randomBloodSugar !== undefined ||
                selectedRecord.spo2 !== undefined ||
                selectedRecord.weight !== undefined) && (
                <div className="mt-6">
                  <p className="eyebrow">Health measurements</p>

                  <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                    <DetailRow
                      label="Blood pressure"
                      value={selectedRecord.bloodPressure}
                    />

                    <DetailRow
                      label="Pulse"
                      value={
                        selectedRecord.pulse !== undefined
                          ? `${selectedRecord.pulse} bpm`
                          : undefined
                      }
                    />

                    <DetailRow
                      label="Random blood sugar"
                      value={
                        selectedRecord.randomBloodSugar !== undefined
                          ? `${selectedRecord.randomBloodSugar} mg/dL`
                          : undefined
                      }
                    />

                    <DetailRow
                      label="SpO₂"
                      value={
                        selectedRecord.spo2 !== undefined
                          ? `${selectedRecord.spo2}%`
                          : undefined
                      }
                    />

                    <DetailRow
                      label="Weight"
                      value={
                        selectedRecord.weight !== undefined
                          ? `${selectedRecord.weight} kg`
                          : undefined
                      }
                    />
                  </dl>
                </div>
              )}

              {/* Diagnostic Notes */}
              {selectedRecord.diagnosticNotes && (
                <div className="mt-6">
                  <p className="eyebrow">Diagnostic notes</p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      {selectedRecord.diagnosticNotes}
                    </p>
                  </div>
                </div>
              )}

              {/* Prescription Notes */}
              {selectedRecord.prescriptionNotes && (
                <div className="mt-6">
                  <p className="eyebrow">Prescription notes</p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      {selectedRecord.prescriptionNotes}
                    </p>
                  </div>
                </div>
              )}

              {/* Additional Notes */}
              {selectedRecord.notes && (
                <div className="mt-6">
                  <p className="eyebrow">Additional notes</p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      {selectedRecord.notes}
                    </p>
                  </div>
                </div>
              )}

              {/* Record Information */}
              <div className="mt-6">
                <p className="eyebrow">Record information</p>

                <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                  <DetailRow
                    label="Added"
                    value={formatDateTime(selectedRecord.createdAt)}
                  />

                  <DetailRow
                    label="Last updated"
                    value={formatDateTime(selectedRecord.updatedAt)}
                  />
                </dl>
              </div>

              {/* Record ID */}
              <div className="mt-6">
                <p className="eyebrow">Record ID</p>

                <p className="mt-2 break-all rounded-xl bg-secondary px-4 py-3 font-mono text-xs text-foreground">
                  {selectedRecord._id}
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
