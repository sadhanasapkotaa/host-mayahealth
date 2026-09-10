"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { api, apiUpload } from "@/lib/api/client";
import type { Medication } from "@/types";
import { Trash2 } from "lucide-react";

type OcrMedication = {
  name: string;
  dosage?: string;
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

type OcrResult = {
  medications: OcrMedication[];
};

type DraftMedication = {
  localId: string;
  name: string;
  dosage: string;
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
    refillDate: medication.refillDate ?? "",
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
  return {
    name: draft.name.trim(),
    dosage: draft.dosage.trim() || undefined,
    form: draft.form.trim() || undefined,
    frequency: draft.frequency.trim() || undefined,
    times: draft.times
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    instructions: draft.instructions.trim() || undefined,
    quantity: draft.quantity.trim() ? Number(draft.quantity) : undefined,
    refillsRemaining: draft.refillsRemaining.trim()
      ? Number(draft.refillsRemaining)
      : undefined,
    refillDate: draft.refillDate.trim() || undefined,
    prescriber: draft.prescriber.trim() || undefined,
    pharmacy: draft.pharmacy.trim() || undefined,
    notes: draft.notes.trim() || undefined,
  };
}

function formatRefill(value?: string) {
  if (!value) return "No refill date set";

  return `Refill ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(value))}`;
}

export default function Medications() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [ocrLoading, setOcrLoading] = useState(false);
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
      setError("We couldn't load your medications right now.");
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
    setSelectedFile(file);

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }

  function removeSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(null);
    setPreviewUrl("");
  }

  function closeUpload() {
    removeSelectedFile();
    setDrafts([]);
    setShowUpload(false);
    setIsEditing(false);
    setEditingMedication(null);
    setEditDraft(null);
  }

  async function continueToOcr() {
    if (!selectedFile) {
      setError("Please upload a medication prescription first.");
      return;
    }

    setError("");
    setOcrLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const result = await apiUpload<OcrResult>(
        "/health/medications/ocr",
        formData,
      );

      if (!result.medications.length) {
        setError(
          "We couldn't detect any medications in that image. You can add one manually below.",
        );
        setDrafts([emptyDraft()]);
      } else {
        setDrafts(result.medications.map(toDraft));
      }

      removeSelectedFile();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't read that prescription. Please try again with a clearer photo.",
      );
    } finally {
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
      setError("Every medication needs a name before saving.");
      return;
    }

    setError("");
    setSaving(true);

    try {
      await Promise.all(
        drafts.map((draft) =>
          api<Medication>("/health/medications", {
            method: "POST",
            body: JSON.stringify(draftToPayload(draft)),
          }),
        ),
      );

      setDrafts([]);
      setShowUpload(false);
      await loadMedications();
    } catch {
      setError("We couldn't save one or more medications. Please try again.");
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
      setError("We couldn't update that medication.");
    }
  }

  // Edit functions
  function startEditing(medication: Medication) {
    setEditingMedication(medication);
    setEditDraft({
      localId: createDraftId(),
      name: medication.name || "",
      dosage: medication.dosage || "",
      form: medication.form || "",
      frequency: medication.frequency || "",
      times: medication.times?.join(", ") || "",
      instructions: medication.instructions || "",
      quantity:
        medication.quantity !== undefined ? String(medication.quantity) : "",
      refillsRemaining:
        medication.refillsRemaining !== undefined
          ? String(medication.refillsRemaining)
          : "",
      refillDate: medication.refillDate
        ? new Date(medication.refillDate).toISOString().split("T")[0]
        : "",
      prescriber: medication.prescriber || "",
      pharmacy: medication.pharmacy || "",
      notes: medication.notes || "",
    });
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
      setError("Medication name is required.");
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
    } catch {
      setError("We couldn't update the medication. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteMedication(id: string) {
    if (!confirm("Are you sure you want to delete this medication?")) return;

    setError("");
    setLoading(true);

    try {
      await api(`/health/medications/${id}`, {
        method: "DELETE",
      });

      // Fetch fresh medication list after deletion
      await loadMedications();
    } catch {
      setError("We couldn't delete the medication. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your daily care</p>

          <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
            Medications
          </h1>

          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            Keep every prescription, dose time, and refill detail in one calm
            place.
          </p>
        </div>

        {/* Hide the button when editing */}
        {!isEditing && (
          <button
            type="button"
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
            className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {showUpload ? "Close upload" : "Upload medication"}
          </button>
        )}
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {showUpload && (
        <section className="panel flex flex-col gap-6 p-6 sm:p-8">
          {isEditing && editDraft ? (
            // Edit form
            <div className="flex flex-col gap-6">
              <div>
                <p className="eyebrow">Edit medication</p>

                <h2 className="mt-2 font-serif text-2xl">
                  Update {editingMedication?.name}
                </h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  Make changes to the medication details below.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  Name
                  <input
                    value={editDraft.name}
                    onChange={(event) =>
                      updateEditDraft("name", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Dosage
                  <input
                    value={editDraft.dosage}
                    onChange={(event) =>
                      updateEditDraft("dosage", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Form
                  <input
                    value={editDraft.form}
                    onChange={(event) =>
                      updateEditDraft("form", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Frequency
                  <input
                    value={editDraft.frequency}
                    onChange={(event) =>
                      updateEditDraft("frequency", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  Times (comma separated, e.g. 08:00, 20:00)
                  <input
                    value={editDraft.times}
                    onChange={(event) =>
                      updateEditDraft("times", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  Instructions
                  <input
                    value={editDraft.instructions}
                    onChange={(event) =>
                      updateEditDraft("instructions", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Quantity
                  <input
                    value={editDraft.quantity}
                    onChange={(event) =>
                      updateEditDraft("quantity", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Refills remaining
                  <input
                    value={editDraft.refillsRemaining}
                    onChange={(event) =>
                      updateEditDraft("refillsRemaining", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Refill date
                  <input
                    type="date"
                    value={editDraft.refillDate}
                    onChange={(event) =>
                      updateEditDraft("refillDate", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Prescriber
                  <input
                    value={editDraft.prescriber}
                    onChange={(event) =>
                      updateEditDraft("prescriber", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  Pharmacy
                  <input
                    value={editDraft.pharmacy}
                    onChange={(event) =>
                      updateEditDraft("pharmacy", event.target.value)
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                  Notes
                  <input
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
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveEdit}
                  disabled={saving}
                  className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Update medication"}
                </button>
              </div>
            </div>
          ) : drafts.length === 0 ? (
            // Upload form
            <>
              <div>
                <p className="eyebrow">Prescription upload</p>

                <h2 className="mt-2 font-serif text-2xl">
                  Upload your medication
                </h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  Upload a clear photo of your prescription. Well detect the
                  medication details and fill the form for you.
                </p>
              </div>

              {!selectedFile ? (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-secondary/30 px-6 py-12 text-center transition hover:bg-secondary/50">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-2xl">
                    ↑
                  </div>

                  <p className="text-sm font-semibold">Upload prescription</p>

                  <p className="mt-2 text-xs text-muted-foreground">
                    JPG, PNG or WEBP
                  </p>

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
                    {previewUrl && (
                      <div className="relative overflow-hidden rounded-xl">
                        <img
                          src={previewUrl}
                          alt="Uploaded prescription preview"
                          className="max-h-96 w-full object-contain"
                        />

                        {ocrLoading && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />

                            <p className="text-sm font-semibold">
                              Analyzing prescription…
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold">
                        {selectedFile.name}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {ocrLoading ? "Analyzing…" : "Ready to analyze"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={removeSelectedFile}
                      disabled={ocrLoading}
                      className="text-sm font-semibold text-destructive disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="flex justify-end gap-3 border-t border-border pt-5">
                    <button
                      type="button"
                      onClick={closeUpload}
                      disabled={ocrLoading}
                      className="rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={continueToOcr}
                      disabled={ocrLoading}
                      className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                    >
                      {ocrLoading ? "Analyzing…" : "Continue"}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            // Review drafts
            <div className="flex flex-col gap-6">
              <div>
                <p className="eyebrow">Review and confirm</p>

                <h2 className="mt-2 font-serif text-2xl">
                  Check the detected medications
                </h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  Fix anything that looks wrong, then save.
                </p>
              </div>

              <div className="flex flex-col gap-5">
                {drafts.map((draft, index) => (
                  <div
                    key={draft.localId}
                    className="rounded-2xl border border-border bg-secondary/20 p-5"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm font-semibold">
                        Medication {index + 1}
                      </p>

                      <button
                        type="button"
                        onClick={() => removeDraft(draft.localId)}
                        className="text-xs font-semibold text-destructive"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5 text-sm">
                        Name
                        <input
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
                        Dosage
                        <input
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
                        Form
                        <input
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
                        Frequency
                        <input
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
                        Times (comma separated, e.g. 08:00, 20:00)
                        <input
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
                        Instructions
                        <input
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
                        Quantity
                        <input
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
                        Refills remaining
                        <input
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
                        Refill date
                        <input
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
                        Prescriber
                        <input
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
                        Pharmacy
                        <input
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
                        Notes
                        <input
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
                ))}
              </div>

              <button
                type="button"
                onClick={addManualDraft}
                className="self-start text-sm font-semibold text-primary"
              >
                + Add another medication manually
              </button>

              <div className="flex justify-end gap-3 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={closeUpload}
                  disabled={saving}
                  className="rounded-full border border-border px-5 py-3 text-sm font-semibold disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveDrafts}
                  disabled={saving || drafts.length === 0}
                  className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save medications"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {loading ? (
        <section
          aria-label="Loading medications"
          className="flex min-h-[400px] items-center justify-center"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />

            <p className="text-sm text-muted-foreground">
              Loading medications...
            </p>
          </div>
        </section>
      ) : medications.length === 0 ? (
        <section className="panel flex flex-col items-center px-6 py-20 text-center">
          <p className="eyebrow">Nothing here yet</p>

          <h2 className="mt-3 font-serif text-2xl">
            Upload your first prescription
          </h2>

          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            Upload a prescription and well detect the medication details for
            you.
          </p>
        </section>
      ) : (
        <section
          aria-label="Medication list"
          className="grid gap-5 lg:grid-cols-2"
        >
          {medications.map((medication) => (
            <article
              key={medication._id}
              className="panel flex flex-col gap-6 p-6"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-serif text-2xl">
                      {medication.name}
                    </h2>

                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold">
                      {medication.status === "active" ? "Active" : "Paused"}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-muted-foreground">
                    {[medication.dosage, medication.form, medication.frequency]
                      .filter(Boolean)
                      .join(" · ") || "No dose details added"}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(medication)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium transition-colors hover:bg-secondary"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteMedication(medication._id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Delete medication"
                    title="Delete medication"
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
              </div>

              {/* Medication Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow">Next dose</p>

                  <p className="mt-2 text-lg font-semibold">
                    {medication.times?.join(" · ") || "Not set"}
                  </p>
                </div>

                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow">Refill</p>

                  <p className="mt-2 text-lg font-semibold">
                    {formatRefill(medication.refillDate?.toString())}
                  </p>
                </div>
              </div>

              {/* Additional Information */}
              {(medication.instructions ||
                medication.quantity !== undefined ||
                medication.prescriber ||
                medication.pharmacy) && (
                <div className="flex flex-col gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
                  {medication.instructions && (
                    <p>
                      <strong className="text-foreground">Instructions:</strong>{" "}
                      {medication.instructions}
                    </p>
                  )}

                  {medication.quantity !== undefined && (
                    <p>
                      <strong className="text-foreground">Supply:</strong>{" "}
                      {medication.quantity} units
                      {medication.refillsRemaining !== undefined
                        ? ` · ${medication.refillsRemaining} refills remaining`
                        : ""}
                    </p>
                  )}

                  {(medication.prescriber || medication.pharmacy) && (
                    <p>
                      <strong className="text-foreground">Care team:</strong>{" "}
                      {[medication.prescriber, medication.pharmacy]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
