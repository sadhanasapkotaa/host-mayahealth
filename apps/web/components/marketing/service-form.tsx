"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { SiteButton, SiteLink } from "./design-system";

const checks = ["Blood pressure", "Pulse", "Oxygen level", "Weight and BMI", "Blood sugar"];
const permissions = ["Save purchases and prescriptions", "Save health check readings", "Send refill reminders", "Add family members with their agreement", "Use Maya Points"];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="ph-field"><span>{label}</span>{children}</label>;
}

function StoreField({ initial }: { initial?: string }) {
  return <Field label="Choose a store"><select name="store" defaultValue={initial || ""} required>
    <option value="" disabled>Select your store</option><option value="maitidevi">Maitidevi</option><option value="kamal-pokhari">Kamal Pokhari</option>
  </select></Field>;
}

type FormKind = "booking" | "upload" | "tracking" | "contact" | "reminder" | "consent";
const titles: Record<FormKind, string> = {
  booking: "Choose your appointment", upload: "Prepare your prescription", tracking: "Order lookup",
  contact: "Your message", reminder: "Reminder preferences", consent: "Your permissions",
};
export function ServiceForm({ kind, label, initialStore, preview }: {
  kind: FormKind; label: string; initialStore?: string; preview: boolean;
}) {
  const [result, setResult] = useState("");
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (kind === "upload") {
      const files = data.getAll("pages") as File[];
      if (files.length > 5 || files.some(file => file.size > 10 * 1024 * 1024)) {
        setResult("Choose up to five files, each under 10 MB.");
        return;
      }
    }
    if (kind === "booking" && !data.has("checks")) {
      setResult("Choose at least one check.");
      return;
    }
    const store = data.get("store") === "maitidevi" ? "Maitidevi" : "Kamal Pokhari";
    const responses = {
      booking: "Booking preview for " + store + " on " + data.get("date") + " at " + data.get("time") + ". Selected checks: " + data.getAll("checks").join(", ") + ". No appointment has been reserved.",
      upload: "Prescription preview complete. Your files stayed on this device and no order was created.",
      contact: "Message preview complete. Your message has not been sent.",
      tracking: "This preview has no connection to order records. Members can view their delivery orders in their account.",
      consent: "You selected " + data.getAll("permission").length + " permissions in this preview. Your account preferences have not changed.",
      reminder: "Reminder preview complete. No notification has been scheduled.",
    };
    setResult(responses[kind]);
  }

  return <section id={kind} className="ph-block ph-form"><h2>{titles[kind]}</h2>
    {preview ? <>
      <p className="ph-form-note">Form preview. Use sample details only. Nothing entered here is sent to Maya Pharmacy.</p>
      <form onSubmit={review} onChange={() => setResult("")} autoComplete="off">
        {["booking", "upload", "contact"].includes(kind) && <StoreField initial={initialStore}/>}
        {kind === "upload" && <Field label="Prescription pages"><input required type="file" name="pages" accept="image/*,application/pdf" multiple/><small>Use sample photos or PDFs. Up to five files, 10 MB each.</small></Field>}
        {kind === "booking" && <>
          <div className="ph-pair"><Field label="Date"><input name="date" type="date" required/></Field><Field label="Time in Kathmandu"><input name="time" type="time" required/></Field></div>
          <fieldset><legend>Choose your checks</legend>{checks.map(check => <label className="ph-check" key={check}><input type="checkbox" name="checks" value={check} defaultChecked/>{check}</label>)}</fieldset>
        </>}
        {kind === "tracking" && <Field label="Order number"><input required name="order" maxLength={64}/></Field>}
        {kind === "reminder" && <>
          <Field label="Medicine"><input name="medicine" required/></Field>
          <Field label="Days of supply on your prescription"><input type="number" min="1" step="1" required/></Field>
          <Field label="How to remind you"><select name="channel"><option>WhatsApp</option><option>SMS</option></select></Field>
        </>}
        {kind === "consent" && <fieldset><legend>Choose what Maya Pharmacy may remember</legend>{permissions.map(item =>
          <label className="ph-check" key={item}><input type="checkbox" name="permission" value={item}/>{item}</label>)}</fieldset>}
        {["booking", "upload", "contact"].includes(kind) && <Field label="Your name"><input name="name" required maxLength={120}/></Field>}
        {kind !== "consent" && <Field label="Phone number"><input name="phone" type="tel" required minLength={7} maxLength={20}/></Field>}
        {kind === "contact" && <>
          <Field label="Email (optional)"><input type="email" name="email"/></Field>
          <Field label="Message"><textarea name="message" rows={4} maxLength={2000} required/><small>Please leave medical details and prescription photos out of this form.</small></Field>
        </>}
        <SiteButton variant="secondary" type="submit">{label}</SiteButton>
      </form>
      <p aria-live="polite" className="ph-result">{result}</p>
    </> : <><p>This online service will open with our stores.</p><SiteButton disabled>{label}</SiteButton></>}
    {kind === "tracking" && <SiteLink href="/delivery">View delivery orders in my account</SiteLink>}
  </section>;
}

