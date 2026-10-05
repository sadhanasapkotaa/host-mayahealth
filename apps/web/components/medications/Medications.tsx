"use client";
import { message as uiMessage, formatDate as localizedDate, type AppLanguage } from "@mayahealth/i18n/core";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { api, apiUpload } from "@/lib/api/client";
import type { Medication } from "@/types";
import { preparePrescriptionImage, extractionDrafts, extractionError, newExtractionId, type MemberExtractionResponse } from "@/lib/prescription-upload";
import { nextDose, validMedicineSchedule } from "@mayahealth/types/medication";
import { Trash2 } from "lucide-react";

type OcrMedication = {
  name: string;
  dosage?: string;
  dose?: string;
  duration?: string;
  startDate?: string;
  endDate?: string;
  form?: string;
  frequency?: string;
  times?: string[];
  instructions?: string;
  quantity?: number;
  refillsRemaining?: number;
  refillDate?: string;
  prescriber?: string;
  pharmacy?: string;
  notes?: string;
};

type DraftMedication = {
  localId: string;
  name: string;
  dosage: string;
  dose: string;
  duration: string;
  startDate: string;
  endDate: string;
  form: string;
  frequency: string;
  times: string;
  instructions: string;
  quantity: string;
  refillsRemaining: string;
  refillDate: string;
  prescriber: string;
  pharmacy: string;
  notes: string;
};

let draftIdCounter = 0;

function createDraftId() {
  draftIdCounter += 1;
  return `draft-${Date.now()}-${draftIdCounter}`;
}

function toDraft(medication: OcrMedication): DraftMedication {
  return {
    localId: createDraftId(),
    name: medication.name ?? "",
    dosage: medication.dosage ?? "",
    dose: medication.dose ?? "",
    duration: medication.duration ?? "",
    startDate: medication.startDate?.slice(0, 10) ?? "",
    endDate: medication.endDate?.slice(0, 10) ?? "",
    form: medication.form ?? "",
    frequency: medication.frequency ?? "",
    times: medication.times?.join(", ") ?? "",
    instructions: medication.instructions ?? "",
    quantity:
      medication.quantity !== undefined ? String(medication.quantity) : "",
    refillsRemaining:
      medication.refillsRemaining !== undefined
        ? String(medication.refillsRemaining)
        : "",
    refillDate: medication.refillDate?.slice(0, 10) ?? "",
    prescriber: medication.prescriber ?? "",
    pharmacy: medication.pharmacy ?? "",
    notes: medication.notes ?? "",
  };
}

function emptyDraft(): DraftMedication {
  return {
    localId: createDraftId(),
    name: "",
    dosage: "",
    dose: "",
    duration: "",
    startDate: "",
    endDate: "",
    form: "",
    frequency: "",
    times: "",
    instructions: "",
    quantity: "",
    refillsRemaining: "",
    refillDate: "",
    prescriber: "",
    pharmacy: "",
    notes: "",
  };
}

function draftToPayload(draft: DraftMedication): Record<string, unknown> {
  if (!validMedicineSchedule(draft)) throw new Error("common:invalid_schedule");
  return {
    name: draft.name.trim(),
    dosage: draft.dosage.trim(),
    dose: draft.dose.trim(),
    duration: draft.duration.trim(),
    startDate: draft.startDate.trim() || null,
    endDate: draft.endDate.trim() || null,
    form: draft.form.trim(),
    frequency: draft.frequency.trim(),
    times: draft.times
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    instructions: draft.instructions.trim(),
    quantity: draft.quantity.trim() ? Number(draft.quantity) : null,
    refillsRemaining: draft.refillsRemaining.trim()
      ? Number(draft.refillsRemaining)
      : null,
    refillDate: draft.refillDate.trim() || null,
    prescriber: draft.prescriber.trim(),
    pharmacy: draft.pharmacy.trim(),
    notes: draft.notes.trim(),
  };
}

function formatRefill(value: string | undefined, language: AppLanguage) {
  if (!value) return "web-medications:no_refill_date_set_f3f8ad";

  return uiMessage("web-medications:refill_value_645721", { v0: localizedDate(value, language, {
    month: "short",
    day: "numeric",
  }) });
}

export default function Medications() {
  const { localize, language } = useLanguage();
  const [scheduleNow, setScheduleNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setScheduleNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [ocrLoading, setOcrLoading] = useState(false);
  const [syntheticConfirmed, setSyntheticConfirmed] = useState(false);
  const [extractionWarning, setExtractionWarning] = useState(false);
  const extracting = useRef(false);
  const extractionController = useRef<AbortController | null>(null);
  useEffect(() => () => extractionController.current?.abort(), []);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const [drafts, setDrafts] = useState<DraftMedication[]>([]);
  const [saving, setSaving] = useState(false);

  // Edit state
  const [editingMedication, setEditingMedication] = useState<Medication | null>(
    null,
  );
  const [editDraft, setEditDraft] = useState<DraftMedication | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  async function loadMedications() {
    setLoading(true);

    try {
      const data = await api<Medication[]>("/health/medications");
      setMedications(data);
    } catch {
      setError("web-medications:we_couldn_t_load_your_medications_right_now_f006e6");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMedications();
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSyntheticConfirmed(false);
    setExtractionWarning(false);
    setSelectedFile(file);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }

  function removeSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSyntheticConfirmed(false);
    setSelectedFile(null);
    setPreviewUrl("");
  }

  function closeUpload() {
    if (extracting.current) return;
    removeSelectedFile();
    setDrafts([]);
    setExtractionWarning(false);
    setShowUpload(false);
    setIsEditing(false);
    setEditingMedication(null);
    setEditDraft(null);
  }

  async function continueToOcr() {
    if (extracting.current) return;
    if (!syntheticConfirmed) {
      setError("web-medications:synthetic_required");
      return;
    }
    if (!selectedFile) {
      setError("web-medications:please_upload_a_medication_prescription_first_b3807a");
      return;
    }

    setError("");
    setOcrLoading(true);
    extracting.current = true;
    const controller = new AbortController();
    extractionController.current = controller;
    const deadline = setTimeout(() => controller.abort(), 30_000);

    try {
      const formData = new FormData();
      formData.append("file", await preparePrescriptionImage(selectedFile));
      formData.append("clientRequestId", newExtractionId());
      formData.append("sampleKind", "synthetic");
      if (controller.signal.aborted) throw new Error("web-medications:extraction_failed");

      const response = await apiUpload<MemberExtractionResponse>(
        "/health/member-prescriptions/extract", formData, true, controller.signal,
      );
      const medications = extractionDrafts(response.result);
      setExtractionWarning(medications.some((medication) => medication.needsReview));

      if (!medications.length) {
        setError(
          "web-medications:we_couldn_t_detect_any_medications_in_that_image_you_can_add_one__fb3d94",
        );
        setDrafts([emptyDraft()]);
      } else {
        setDrafts(medications.map(toDraft));
      }

    } catch (err) {
      setError(extractionError(err));
    } finally {
      clearTimeout(deadline);
      extracting.current = false;
      extractionController.current = null;
      setOcrLoading(false);
    }
  }

  function updateDraft(
    localId: string,
    field: keyof DraftMedication,
    value: string,
  ) {
    setDrafts((current) =>
      current.map((draft) =>
        draft.localId === localId ? { ...draft, [field]: value } : draft,
      ),
    );
  }

  function removeDraft(localId: string) {
    setDrafts((current) =>
      current.filter((draft) => draft.localId !== localId),
    );
  }

  function addManualDraft() {
    setDrafts((current) => [...current, emptyDraft()]);
  }

  async function saveDrafts() {
    const invalid = drafts.some((draft) => !draft.name.trim());

    if (invalid) {
      setError("web-medications:every_medication_needs_a_name_before_saving_950c2b");
      return;
    }

    setError("");
    setSaving(true);

    try {
      const payloads = drafts.map(draftToPayload);
      await Promise.all(
        payloads.map((payload) =>
          api<Medication>("/health/medications", {
            method: "POST",
            body: JSON.stringify(payload),
          }),
        ),
      );

      removeSelectedFile();
      setExtractionWarning(false);
      setDrafts([]);
      setShowUpload(false);
      await loadMedications();
    } catch (error) {
      setError(error instanceof Error && error.message === "common:invalid_schedule" ? error.message : "web-medications:we_couldn_t_save_one_or_more_medications_please_try_again_dcb4f9");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(medication: Medication) {
    try {
      const updated = await api<Medication>(
        `/health/medications/${medication._id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: medication.status === "active" ? "inactive" : "active",
          }),
        },
      );

      setMedications((current) =>
        current.map((item) => (item._id === updated._id ? updated : item)),
      );
    } catch {
      setError("web-medications:we_couldn_t_update_that_medication_06e67b");
    }
  }

  // Edit functions
  function startEditing(medication: Medication) {
    setEditingMedication(medication);
    setEditDraft(toDraft(medication));
    setIsEditing(true);
    setShowUpload(true);
  }

  function updateEditDraft(field: keyof DraftMedication, value: string) {
    if (editDraft) {
      setEditDraft({ ...editDraft, [field]: value });
    }
  }

  async function saveEdit() {
    if (!editDraft || !editingMedication) return;

    if (!editDraft.name.trim()) {
      setError("web-medications:medication_name_is_required_6793c3");
      return;
    }

    setError("");
    setSaving(true);

    try {
      await api<Medication>(`/health/medications/${editingMedication._id}`, {
        method: "PATCH",
        body: JSON.stringify(draftToPayload(editDraft)),
      });

      // Close edit form
      setIsEditing(false);
      setEditingMedication(null);
      setEditDraft(null);
      setShowUpload(false);

      // Show page loader and fetch fresh data
      await loadMedications();
    } catch (error) {
      setError(error instanceof Error && error.message === "common:invalid_schedule" ? error.message : "web-medications:we_couldn_t_update_the_medication_please_try_again_18778c");
    } finally {
      setSaving(false);
    }
  }

  async function deleteMedication(id: string) {
    if (!confirm(localize("web-medications:are_you_sure_you_want_to_delete_this_medication_840f34"))) return;

    setError("");
    setLoading(true);

    try {
      await api(`/health/medications/${id}`, {
        method: "DELETE",
      });

      // Fetch fresh medication list after deletion
      await loadMedications();
    } catch {
      setError("web-medications:we_couldn_t_delete_the_medication_please_try_again_27f500");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow"><LocalizedValue value="web-medications:your_daily_care_f45258" /></p>

          <h1 className="mt-3 font-sans text-4xl tracking-tight sm:text-5xl">
            <LocalizedValue value="web-medications:medications_d917c7" /></h1>

          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            <LocalizedValue value="web-medications:keep_every_prescription_dose_time_and_refill_detail_in_one_calm_p_2fb506" /></p>
        </div>

        {/* Hide the button when editing */}
        <LocalizedValue value={!isEditing && (
          <button
            type="button"
            disabled={ocrLoading}
            onClick={() => {
              if (showUpload) {
                closeUpload();
              } else {
                setShowUpload(true);
                setIsEditing(false);
                setEditingMedication(null);
                setEditDraft(null);
              }
            }}
            className="rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-foreground transition hover:opacity-90"
          >
            <LocalizedValue value={showUpload ? "web-medications:close_upload_9707f2" : "web-medications:upload_medication_7d5924"} />
          </button>
        )} />
      </header>

      <LocalizedValue value={error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive"
        >
          <LocalizedValue value={error} />
        </p>
      )} />

      <LocalizedValue value={showUpload && (
        <section className="panel flex flex-col gap-6 p-6 sm:p-8">
          <LocalizedValue value={isEditing && editDraft ? (
            // Edit form
            <div className="flex flex-col gap-6">
              <div>
                <p className="eyebrow"><LocalizedValue value="web-medications:edit_medication_ad548a" /></p>

                <h2 className="mt-2 font-sans text-2xl"><LocalizedValue value={uiMessage("web-medications:update_value_7762b4", { v0: editingMedication?.name })} /></h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  <LocalizedValue value="web-medications:make_changes_to_the_medication_details_below_789723" /></p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:name_709a23" /><input
                    value={editDraft.name}
                    onChange={(event) =>
                      updateEditDraft("name", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="common:strength" /><input
                    value={editDraft.dosage}
                    onChange={(event) =>
                      updateEditDraft("dosage", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:form_804463" /><input
                    value={editDraft.form}
                    onChange={(event) =>
                      updateEditDraft("form", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:dose" /><input  value={editDraft.dose}
                      onChange={(event) => updateEditDraft("dose", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:duration" /><input  value={editDraft.duration}
                      onChange={(event) => updateEditDraft("duration", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:startDate" /><input type="date" value={editDraft.startDate}
                      onChange={(event) => updateEditDraft("startDate", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:endDate" /><input type="date" value={editDraft.endDate}
                      onChange={(event) => updateEditDraft("endDate", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:frequency_89836a" /><input
                    value={editDraft.frequency}
                    onChange={(event) =>
                      updateEditDraft("frequency", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  <LocalizedValue value="common:dose_times" /><input
                    value={editDraft.times}
                    onChange={(event) =>
                      updateEditDraft("times", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  <LocalizedValue value="web-medications:instructions_ed58f2" /><input
                    value={editDraft.instructions}
                    onChange={(event) =>
                      updateEditDraft("instructions", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:quantity_44f6af" /><input
                    value={editDraft.quantity}
                    onChange={(event) =>
                      updateEditDraft("quantity", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:refills_remaining_58c974" /><input
                    value={editDraft.refillsRemaining}
                    onChange={(event) =>
                      updateEditDraft("refillsRemaining", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:refill_date_e58cc8" /><input
                    type="date"
                    value={editDraft.refillDate}
                    onChange={(event) =>
                      updateEditDraft("refillDate", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:prescriber_f955d7" /><input
                    value={editDraft.prescriber}
                    onChange={(event) =>
                      updateEditDraft("prescriber", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <LocalizedValue value="web-medications:pharmacy_2f6c53" /><input
                    value={editDraft.pharmacy}
                    onChange={(event) =>
                      updateEditDraft("pharmacy", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  <LocalizedValue value="web-medications:notes_704400" /><input
                    value={editDraft.notes}
                    onChange={(event) =>
                      updateEditDraft("notes", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={closeUpload}
                  disabled={saving}
                  className="rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50"
                >
                  <LocalizedValue value="web-medications:cancel_77dfd2" /></button>

                <button
                  type="button"
                  onClick={saveEdit}
                  disabled={saving}
                  className="rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  <LocalizedValue value={saving ? "common:savingEllipsis" : "web-medications:update_medication_3bcff1"} />
                </button>
              </div>
            </div>
          ) : drafts.length === 0 ? (
            // Upload form
            <>
              <div>
                <p className="eyebrow"><LocalizedValue value="web-medications:prescription_upload_45bc53" /></p>

                <h2 className="mt-2 font-sans text-2xl">
                  <LocalizedValue value="web-medications:upload_your_medication_e6dac2" /></h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  <LocalizedValue value="web-medications:upload_a_clear_photo_of_your_prescription_well_detect_the_medicat_dc8ae8" /></p>
              </div>

              <button type="button" disabled={ocrLoading} onClick={() => { removeSelectedFile(); setError(""); setExtractionWarning(false); setDrafts([emptyDraft()]); }} className="self-start rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50">
                <LocalizedValue value="web-medications:enter_manually" />
              </button>
              <LocalizedValue value={!selectedFile ? (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-secondary/30 px-6 py-12 text-center transition hover:bg-secondary/50">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-2xl">
                    ↑
                  </div>

                  <p className="text-sm font-semibold"><LocalizedValue value="web-medications:upload_prescription_533fdd" /></p>

                  <p className="mt-2 text-xs text-muted-foreground">
                    <LocalizedValue value="web-medications:jpg_png_or_webp_d10f76" /></p>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="flex flex-col gap-5">
                  <div className="rounded-2xl border border-border bg-secondary/20 p-4">
                    <LocalizedValue value={previewUrl && (
                      <div className="relative overflow-hidden rounded-xl">
                        <img
                          src={previewUrl}
                          alt={localize("web-medications:uploaded_prescription_preview_7614a4")}
                          className="max-h-96 w-full object-contain"
                        />

                        <LocalizedValue value={ocrLoading && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />

                            <p className="text-sm font-semibold">
                              <LocalizedValue value="web-medications:analyzing_prescription_4165b6" /></p>
                          </div>
                        )} />
                      </div>
                    )} />
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold">
                        <LocalizedValue value={selectedFile.name} />
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        <LocalizedValue value={ocrLoading ? "common:analyzing" : "web-medications:ready_to_analyze_db0c17"} />
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={removeSelectedFile}
                      disabled={ocrLoading}
                      className="text-sm font-semibold text-destructive disabled:opacity-50"
                    >
                      <LocalizedValue value="web-medications:remove_e96390" /></button>
                  </div>

                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" checked={syntheticConfirmed} disabled={ocrLoading} onChange={(event) => setSyntheticConfirmed(event.target.checked)} className="mt-1" />
                    <LocalizedValue value="web-medications:synthetic_confirmation" />
                  </label>
                  <div className="flex justify-end gap-3 border-t border-border pt-5">
                    <button
                      type="button"
                      onClick={closeUpload}
                      disabled={ocrLoading}
                      className="rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50"
                    >
                      <LocalizedValue value="web-medications:cancel_77dfd2" /></button>

                    <button
                      type="button"
                      onClick={continueToOcr}
                      disabled={ocrLoading || !syntheticConfirmed}
                      className="rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      <LocalizedValue value={ocrLoading ? "common:analyzing" : "common:continue"} />
                    </button>
                  </div>
                </div>
              )} />
            </>
          ) : (
            // Review drafts
            <div className="flex flex-col gap-6">
              <div>
                <p className="eyebrow"><LocalizedValue value="web-medications:review_and_confirm_6bc7ea" /></p>

                <h2 className="mt-2 font-sans text-2xl">
                  <LocalizedValue value="web-medications:check_the_detected_medications_e5a209" /></h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  <LocalizedValue value="web-medications:fix_anything_that_looks_wrong_then_save_a61674" /></p>
              </div>

              {previewUrl ? <details className="rounded-xl border border-border p-3">
                <summary className="cursor-pointer text-sm font-semibold"><LocalizedValue value="web-medications:view_prescription" /></summary>
                <img src={previewUrl} alt={localize("web-medications:uploaded_prescription_preview_7614a4")} className="mt-3 max-h-96 w-full object-contain" />
              </details> : null}
              {extractionWarning ? <p role="status" className="rounded-xl border border-border p-3 text-sm"><LocalizedValue value="web-medications:extraction_review_warning" /></p> : null}
              <div className="flex flex-col gap-5">
                <LocalizedValue value={drafts.map((draft, index) => (
                  <div
                    key={draft.localId}
                    className="rounded-2xl border border-border bg-secondary/20 p-5"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm font-semibold"><LocalizedValue value={uiMessage("web-medications:medication_value_d17e7c", { v0: index + 1 })} /></p>

                      <button
                        type="button"
                        onClick={() => removeDraft(draft.localId)}
                        className="text-xs font-semibold text-destructive"
                      >
                        <LocalizedValue value="web-medications:remove_e96390" /></button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:name_709a23" /><input
                          value={draft.name}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "name",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="common:strength" /><input
                          value={draft.dosage}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "dosage",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:form_804463" /><input
                          value={draft.form}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "form",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:dose" /><input  value={draft.dose}
                      onChange={(event) => updateDraft(draft.localId, "dose", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:duration" /><input  value={draft.duration}
                      onChange={(event) => updateDraft(draft.localId, "duration", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:startDate" /><input type="date" value={draft.startDate}
                      onChange={(event) => updateDraft(draft.localId, "startDate", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                    <LocalizedValue value="common:endDate" /><input type="date" value={draft.endDate}
                      onChange={(event) => updateDraft(draft.localId, "endDate", event.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:frequency_89836a" /><input
                          value={draft.frequency}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "frequency",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                        <LocalizedValue value="common:dose_times" /><input
                          value={draft.times}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "times",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                        <LocalizedValue value="web-medications:instructions_ed58f2" /><input
                          value={draft.instructions}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "instructions",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:quantity_44f6af" /><input
                          value={draft.quantity}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "quantity",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:refills_remaining_58c974" /><input
                          value={draft.refillsRemaining}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "refillsRemaining",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:refill_date_e58cc8" /><input
                          type="date"
                          value={draft.refillDate}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "refillDate",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:prescriber_f955d7" /><input
                          value={draft.prescriber}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "prescriber",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm">
                        <LocalizedValue value="web-medications:pharmacy_2f6c53" /><input
                          value={draft.pharmacy}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "pharmacy",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                        <LocalizedValue value="web-medications:notes_704400" /><input
                          value={draft.notes}
                          onChange={(event) =>
                            updateDraft(
                              draft.localId,
                              "notes",
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                  </div>
                ))} />
              </div>

              <button
                type="button"
                onClick={addManualDraft}
                className="self-start text-sm font-semibold text-primary"
              >
                <LocalizedValue value="web-medications:add_another_medication_manually_c55ecf" /></button>

              <div className="flex justify-end gap-3 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={closeUpload}
                  disabled={saving}
                  className="rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50"
                >
                  <LocalizedValue value="web-medications:cancel_77dfd2" /></button>

                <button
                  type="button"
                  onClick={saveDrafts}
                  disabled={saving || drafts.length === 0}
                  className="rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  <LocalizedValue value={saving ? "common:savingEllipsis" : "web-medications:save_medications_d7272a"} />
                </button>
              </div>
            </div>
          )} />
        </section>
      )} />

      <LocalizedValue value={loading ? (
        <section
          aria-label={localize("web-medications:loading_medications_b721e0")}
          className="flex min-h-[400px] items-center justify-center"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />

            <p className="text-sm text-muted-foreground">
              <LocalizedValue value="web-medications:loading_medications_2fc7a6" /></p>
          </div>
        </section>
      ) : medications.length === 0 ? (
        <section className="panel flex flex-col items-center px-6 py-20 text-center">
          <p className="eyebrow"><LocalizedValue value="web-medications:nothing_here_yet_e89225" /></p>

          <h2 className="mt-3 font-sans text-2xl">
            <LocalizedValue value="web-medications:upload_your_first_prescription_cd43f2" /></h2>

          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-medications:upload_a_prescription_and_well_detect_the_medication_details_for__a166cc" /></p>
        </section>
      ) : (
        <section
          aria-label={localize("web-medications:medication_list_f7bfaa")}
          className="grid gap-5 lg:grid-cols-2"
        >
          <LocalizedValue value={medications.map((medication) => (
            <article
              key={medication._id}
              className="panel flex flex-col gap-6 p-6"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-sans text-2xl">
                      <LocalizedValue value={medication.name} />
                    </h2>

                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold">
                      <LocalizedValue value={medication.status === "active" ? "web-medications:active_a733b8" : "common:paused"} />
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-muted-foreground">
                    <LocalizedValue value={[medication.dosage, medication.form, medication.dose, medication.frequency, medication.duration]
                      .filter(Boolean)
                      .join(" · ") || "web-medications:no_dose_details_added_53bdd1"} />
                  </p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(medication)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium transition-colors hover:bg-secondary"
                  >
                    <LocalizedValue value="web-medications:edit_530164" /></button>

                  <button
                    type="button"
                    onClick={() => deleteMedication(medication._id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={localize("web-medications:delete_medication_19d5ac")}
                    title={localize("web-medications:delete_medication_19d5ac")}
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
              </div>

              {/* Medication Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow"><LocalizedValue value="web-medications:next_dose_940b2d" /></p>

                  <p className="mt-2 text-lg font-semibold">
                    <LocalizedValue value={nextDose(medication, scheduleNow) ? localizedDate(nextDose(medication, scheduleNow)!.toISOString(), language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" }) : "web-medications:not_set_93039e"} />
                  </p>
                </div>

                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow"><LocalizedValue value="web-medications:refill_6d8875" /></p>

                  <p className="mt-2 text-lg font-semibold">
                    <LocalizedValue value={formatRefill(medication.refillDate?.toString(), language)} />
                  </p>
                </div>
              </div>

              {/* Additional Information */}
              <LocalizedValue value={(medication.instructions ||
                medication.quantity !== undefined ||
                medication.prescriber ||
                medication.pharmacy) && (
                <div className="flex flex-col gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
                  <LocalizedValue value={medication.instructions && (
                    <p>
                      <strong className="text-foreground"><LocalizedValue value="web-medications:instructions_7d1f8e" /></strong><LocalizedValue value={" "} />
                      <LocalizedValue value={medication.instructions} />
                    </p>
                  )} />

                  <LocalizedValue value={medication.quantity !== undefined && (
                    <p>
                      <strong className="text-foreground"><LocalizedValue value="web-medications:supply_8c3d44" /></strong><LocalizedValue value={" "} />
                      <LocalizedValue value={medication.quantity} /> <LocalizedValue value="web-medications:units_917625" /><LocalizedValue value={medication.refillsRemaining !== undefined
                        ? uiMessage("web-medications:value_refills_remaining_4e6bf9", { v0: medication.refillsRemaining })
                        : ""} />
                    </p>
                  )} />

                  <LocalizedValue value={(medication.prescriber || medication.pharmacy) && (
                    <p>
                      <strong className="text-foreground"><LocalizedValue value="web-medications:care_team_d4e727" /></strong><LocalizedValue value={" "} />
                      <LocalizedValue value={[medication.prescriber, medication.pharmacy]
                        .filter(Boolean)
                        .join(" · ")} />
                    </p>
                  )} />
                </div>
              )} />
            </article>
          ))} />
        </section>
      )} />
    </main>
  );
}
