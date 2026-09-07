"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import type { Medication, MedicationInput } from "@/types";

type FormState = {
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

const emptyForm: FormState = {
  name: "",
  dosage: "",
  form: "Tablet",
  frequency: "Once daily",
  times: "08:00",
  instructions: "",
  quantity: "",
  refillsRemaining: "",
  refillDate: "",
  prescriber: "",
  pharmacy: "",
  notes: "",
};

function formatRefill(value?: string) {
  if (!value) return "No refill date set";
  return `Refill ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(value))}`;
}

function medicationPayload(form: FormState): MedicationInput {
  return {
    name: form.name.trim(),
    dosage: form.dosage.trim() || undefined,
    form: form.form || undefined,
    frequency: form.frequency || undefined,
    times: form.times
      .split(",")
      .map((time) => time.trim())
      .filter(Boolean),
    instructions: form.instructions.trim() || undefined,
    quantity: form.quantity ? Number(form.quantity) : undefined,
    refillsRemaining: form.refillsRemaining
      ? Number(form.refillsRemaining)
      : undefined,
    refillDate: form.refillDate || undefined,
    prescriber: form.prescriber.trim() || undefined,
    pharmacy: form.pharmacy.trim() || undefined,
    notes: form.notes.trim() || undefined,
  };
}

export default function MedicationsPage() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  function loadMedications() {
    setLoading(true);
    api<Medication[]>("/health/medications")
      .then(setMedications)
      .catch(() => setError("We couldn’t load your medications right now."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMedications();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api<Medication>("/health/medications", {
        method: "POST",
        body: JSON.stringify(medicationPayload(form)),
      });
      setForm(emptyForm);
      setShowForm(false);
      loadMedications();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save medication.",
      );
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
      setError("We couldn’t update that medication.");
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
        <button
          type="button"
          onClick={() => setShowForm((value) => !value)}
          className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          {showForm ? "Close form" : "+ Add medication"}
        </button>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="panel flex flex-col gap-6 p-6 sm:p-8"
        >
          <div>
            <p className="eyebrow">New medication</p>
            <h2 className="mt-2 font-serif text-2xl">
              Add prescription details
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["name", "Medication name", "e.g. Lisinopril", "text"],
                ["dosage", "Strength / dosage", "e.g. 10 mg", "text"],
                ["form", "Form", "e.g. Tablet", "text"],
                ["frequency", "How often", "e.g. Once daily", "text"],
                ["times", "Dose time(s)", "08:00, 20:00", "text"],
                ["quantity", "Quantity", "30", "number"],
                ["refillsRemaining", "Refills remaining", "2", "number"],
                ["refillDate", "Next refill date", "", "date"],
                ["prescriber", "Prescriber", "Dr. name", "text"],
                ["pharmacy", "Pharmacy", "Pharmacy name", "text"],
              ] as const
            ).map(([key, label, placeholder, type]) => (
              <label
                key={key}
                className="flex flex-col gap-2 text-sm font-semibold"
              >
                {label}
                <input
                  required={key === "name"}
                  type={type}
                  value={form[key]}
                  placeholder={placeholder}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                  className="field font-normal"
                />
              </label>
            ))}
            <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-3">
              Instructions
              <input
                value={form.instructions}
                placeholder="Take with food, use as directed..."
                onChange={(event) =>
                  setForm({ ...form, instructions: event.target.value })
                }
                className="field font-normal"
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-3">
              Notes
              <textarea
                value={form.notes}
                placeholder="Anything important to remember"
                onChange={(event) =>
                  setForm({ ...form, notes: event.target.value })
                }
                className="field min-h-24 resize-y font-normal"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full border border-border px-5 py-3 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              disabled={saving}
              className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save medication"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2].map((item) => (
            <div key={item} className="panel h-48 animate-pulse" />
          ))}
        </div>
      ) : medications.length === 0 ? (
        <section className="panel flex flex-col items-center px-6 py-20 text-center">
          <p className="eyebrow">Nothing here yet</p>
          <h2 className="mt-3 font-serif text-2xl">
            Build your medication list
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            Add a prescription to keep your dose schedule, refill date, and care
            instructions close at hand.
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
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-2xl">{medication.name}</h2>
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
                <button
                  type="button"
                  onClick={() => toggleStatus(medication)}
                  className="text-xs font-semibold text-primary"
                >
                  {medication.status === "active" ? "Pause" : "Resume"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow">Next dose</p>
                  <p className="mt-2 text-lg font-semibold">
                    {medication.times?.join(" · ") || "Not set"}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/60 p-4">
                  <p className="eyebrow">Refill</p>
                  <p className="mt-2 text-lg font-semibold">
                    {formatRefill(medication.refillDate)}
                  </p>
                </div>
              </div>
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
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
