"use client";
import { VitalsPanel } from "@/components/vitals-panel";
import { message as uiMessage, formatDate as localizedDate, type AppLanguage } from "@mayahealth/i18n/core";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, apiUpload } from "@/lib/api/client";
import type { HealthRecord } from "@/types";

function formatDate(value: string, language: AppLanguage) {
  return localizedDate(value, language, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(value: string, language: AppLanguage) {
  return localizedDate(value, language, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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
      <dt className="text-sm text-muted-foreground"><LocalizedValue value={label} /></dt>

      <dd className="text-right text-sm font-medium text-foreground">
        <LocalizedValue value={value} />
      </dd>
    </div>
  );
}

export default function RecordsPage() {
  const { localize, language } = useLanguage();
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const uploadInput = useRef<HTMLInputElement>(null);
  const pendingUpload = useRef<{ file: File; requestId: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  async function uploadReport(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setUploadStatus("web-records:report_too_large");
      return;
    }
    if (!window.confirm(localize("web-records:report_synthetic"))) return;
    const previous = pendingUpload.current;
    const requestId =
      previous &&
      previous.file.name === file.name &&
      previous.file.size === file.size &&
      previous.file.lastModified === file.lastModified
        ? previous.requestId
        : crypto.randomUUID();
    pendingUpload.current = { file, requestId };
    setUploading(true);
    setUploadStatus("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("clientRequestId", requestId);
      form.append("sampleKind", "synthetic");
      const record = await apiUpload<HealthRecord>(
        "/health/reports/extract",
        form,
      );
      setRecords((current) => [
        record,
        ...current.filter((item) => item._id !== record._id),
      ]);
      setError(false);
      setUploadStatus("web-records:report_saved");
      pendingUpload.current = null;
    } catch {
      setUploadStatus("web-records:report_failed");
    } finally {
      setUploading(false);
    }
  }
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
        record.extractedText,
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
            <p className="eyebrow"><LocalizedValue value="web-records:your_care_history_e1cb2f" /></p>

            <h1 className="mt-3 font-sans text-4xl tracking-tight sm:text-5xl">
              <LocalizedValue value="web-records:medical_records_4543b4" /></h1>

            <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
              <LocalizedValue value="web-records:a_secure_organized_view_of_the_information_that_shapes_your_care_cf307a" /></p>
          </div>

          <label className="flex w-full max-w-xs flex-col gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <span><LocalizedValue value="web-records:find_a_record_08b94e" /></span>

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={localize("web-records:search_records_2495e6")}
              className="h-11 rounded-xl border border-border bg-card px-4 text-sm font-normal normal-case tracking-normal text-foreground outline-none transition focus:border-primary"
            />
          </label>
        </header>

        <VitalsPanel />
        <div className="mb-6 flex flex-col items-start gap-2">
          <input
            ref={uploadInput}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="hidden"
            disabled={uploading || loading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadReport(file);
            }}
          />
          <button
            type="button"
            disabled={uploading || loading}
            onClick={() => uploadInput.current?.click()}
            className="rounded-xl bg-action px-5 py-2.5 text-sm font-semibold text-action-foreground disabled:opacity-50"
          >
            <LocalizedValue
              value={
                uploading
                  ? "web-records:extracting_report"
                  : "web-records:upload_report"
              }
            />
          </button>
          <p className="text-sm text-muted-foreground">
            <LocalizedValue value="web-records:report_limits" />
          </p>
          <p role="status" aria-live="polite" className="text-sm">
            <LocalizedValue value={uploadStatus} />
          </p>
        </div>

        {/* Loading */}
        <LocalizedValue value={loading && (
          <div
            className="flex flex-col gap-3"
            aria-label={localize("web-records:loading_medical_records_c15fea")}
          >
            <LocalizedValue value={[1, 2, 3].map((item) => (
              <div key={item} className="panel h-24 animate-pulse" />
            ))} />
          </div>
        )} />

        {/* Error */}
        <LocalizedValue value={!loading && error && (
          <div role="alert" className="panel p-8 text-sm text-destructive">
            <LocalizedValue value="web-records:we_couldn_t_load_your_records_right_now_please_try_again_229f5a" /></div>
        )} />

        {/* Empty */}
        <LocalizedValue value={!loading && !error && filtered.length === 0 && (
          <div className="panel flex flex-col items-center px-6 py-20 text-center">
            <p className="eyebrow"><LocalizedValue value="web-records:nothing_here_yet_e89225" /></p>

            <h2 className="mt-3 font-sans text-2xl">
              <LocalizedValue value="web-records:your_records_will_appear_here_76b131" /></h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              <LocalizedValue value="web-records:when_a_record_is_added_to_your_mayahealth_profile_you_ll_be_able__328b50" /></p>
          </div>
        )} />

        {/* Records */}
        <LocalizedValue value={!loading && !error && filtered.length > 0 && (
          <section aria-label={localize("web-records:medical_records_4543b4")} className="flex flex-col gap-3">
            <LocalizedValue value={filtered.map((record) => (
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
                      <LocalizedValue value={record.title} />
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        <LocalizedValue value={record.type || "web-records:medical_record_8bada5"} />
                      </span>

                      <LocalizedValue value={record.hospitalName && (
                        <>
                          <span className="text-muted-foreground">•</span>

                          <span className="text-sm text-muted-foreground">
                            <LocalizedValue value={record.hospitalName} />
                          </span>
                        </>
                      )} />
                    </div>

                    <LocalizedValue value={record.doctorName && (
                      <p className="mt-1 text-xs text-muted-foreground"><LocalizedValue value={uiMessage("web-records:dr_value_e098e5", { v0: record.doctorName })} /></p>
                    )} />

                    <LocalizedValue value={record.notes && (
                      <p className="mt-2 line-clamp-1 max-w-xl text-sm text-muted-foreground">
                        <LocalizedValue value={record.notes} />
                      </p>
                    )} />
                  </div>
                </div>

                {/* Date */}
                <div className="flex items-center gap-3 sm:shrink-0">
                  <time
                    dateTime={record.recordDate}
                    className="text-sm text-muted-foreground"
                  >
                    <LocalizedValue value={formatDate(record.recordDate, language)} />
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
            ))} />
          </section>
        )} />
      </div>

      {/* Record Details Modal */}
      <LocalizedValue value={selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-details-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedRecord(null);
            }
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-[var(--radius)] border border-border bg-card shadow-xl">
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
                    <p className="eyebrow"><LocalizedValue value="web-records:medical_record_8bada5" /></p>

                    <h2
                      id="record-details-title"
                      className="mt-1 font-sans text-2xl text-foreground"
                    >
                      <LocalizedValue value={selectedRecord.title} />
                    </h2>

                    <p className="mt-1 text-sm text-muted-foreground">
                      <LocalizedValue value={selectedRecord.type} />
                    </p>
                  </div>
                </div>

                {/* Close */}
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label={localize("web-records:close_record_details_ed621c")}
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
                <p className="eyebrow"><LocalizedValue value="web-records:visit_information_e61d91" /></p>

                <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                  <DetailRow
                    label={localize("web-records:hospital_dbb927")}
                    value={selectedRecord.hospitalName}
                  />

                  <DetailRow
                    label={localize("web-records:hospital_id_80b237")}
                    value={selectedRecord.hospitalId}
                  />

                  <DetailRow
                    label={localize("web-records:doctor_e2a84a")}
                    value={
                      selectedRecord.doctorName
                        ? `Dr. ${selectedRecord.doctorName}`
                        : undefined
                    }
                  />

                  <DetailRow label={localize("web-records:record_type_db83f9")} value={selectedRecord.type} />

                  <DetailRow
                    label={localize("web-records:record_date_0c2199")}
                    value={formatDate(selectedRecord.recordDate, language)}
                  />
                </dl>
              </div>

              {/* Health Measurements */}
              <LocalizedValue value={(selectedRecord.bloodPressure || selectedRecord.systolic !== undefined ||
                selectedRecord.pulse !== undefined ||
                selectedRecord.randomBloodSugar !== undefined ||
                selectedRecord.spo2 !== undefined ||
                selectedRecord.weight !== undefined) && (
                <div className="mt-6">
                  <p className="eyebrow"><LocalizedValue value="web-records:health_measurements_3aa4cb" /></p>

                  <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                    <DetailRow
                      label={localize("web-records:blood_pressure_d107bf")}
                      value={selectedRecord.systolic !== undefined && selectedRecord.diastolic !== undefined ? `${selectedRecord.systolic}/${selectedRecord.diastolic} mmHg` : selectedRecord.bloodPressure}
                    />

                    <DetailRow
                      label={localize("web-records:pulse_b3cc66")}
                      value={
                        selectedRecord.pulse !== undefined
                          ? `${selectedRecord.pulse} bpm`
                          : undefined
                      }
                    />

                    <DetailRow
                      label={localize("web-records:random_blood_sugar_5b12fd")}
                      value={
                        selectedRecord.randomBloodSugar !== undefined
                          ? `${selectedRecord.randomBloodSugar} mg/dL`
                          : undefined
                      }
                    />

                    <DetailRow
                      label={localize("web-records:spo_9086d4")}
                      value={
                        selectedRecord.spo2 !== undefined
                          ? `${selectedRecord.spo2}%`
                          : undefined
                      }
                    />

                    <DetailRow
                      label={localize("web-records:weight_69c0b8")}
                      value={
                        selectedRecord.weight !== undefined
                          ? `${selectedRecord.weight} kg`
                          : undefined
                      }
                    />
                  </dl>
                </div>
              )} />

              {selectedRecord?.extractedText && (
                <div className="mt-6">
                  <p className="eyebrow"><LocalizedValue value="web-records:extracted_text" /></p>
                  <p className="mt-4 whitespace-pre-wrap break-words rounded-2xl border border-border p-5 text-sm leading-7">
                    {selectedRecord.extractedText}
                  </p>
                </div>
              )}
              {/* Diagnostic Notes */}
              <LocalizedValue value={selectedRecord.diagnosticNotes && (
                <div className="mt-6">
                  <p className="eyebrow"><LocalizedValue value="web-records:diagnostic_notes_6dce1e" /></p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      <LocalizedValue value={selectedRecord.diagnosticNotes} />
                    </p>
                  </div>
                </div>
              )} />

              {/* Prescription Notes */}
              <LocalizedValue value={selectedRecord.prescriptionNotes && (
                <div className="mt-6">
                  <p className="eyebrow"><LocalizedValue value="web-records:prescription_notes_ecc51f" /></p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      <LocalizedValue value={selectedRecord.prescriptionNotes} />
                    </p>
                  </div>
                </div>
              )} />

              {/* Additional Notes */}
              <LocalizedValue value={selectedRecord.notes && (
                <div className="mt-6">
                  <p className="eyebrow"><LocalizedValue value="web-records:additional_notes_41b5f2" /></p>

                  <div className="mt-4 rounded-2xl border border-border bg-background p-5">
                    <p className="text-sm leading-7 text-foreground">
                      <LocalizedValue value={selectedRecord.notes} />
                    </p>
                  </div>
                </div>
              )} />

              {/* Record Information */}
              <div className="mt-6">
                <p className="eyebrow"><LocalizedValue value="web-records:record_information_7a74cf" /></p>

                <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
                  <DetailRow
                    label={localize("web-records:added_b68734")}
                    value={formatDateTime(selectedRecord.createdAt, language)}
                  />

                  <DetailRow
                    label={localize("web-records:last_updated_583c9e")}
                    value={formatDateTime(selectedRecord.updatedAt, language)}
                  />
                </dl>
              </div>

              {/* Record ID */}
              <div className="mt-6">
                <p className="eyebrow"><LocalizedValue value="web-records:record_id_4686c9" /></p>

                <p className="mt-2 break-all rounded-xl bg-secondary px-4 py-3 font-mono text-xs text-foreground">
                  <LocalizedValue value={selectedRecord._id} />
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-xl bg-action px-5 py-2.5 text-sm font-semibold text-action-foreground transition hover:opacity-90"
              >
                <LocalizedValue value="web-records:done_e9b450" /></button>
            </div>
          </div>
        </div>
      )} />
    </>
  );
}
