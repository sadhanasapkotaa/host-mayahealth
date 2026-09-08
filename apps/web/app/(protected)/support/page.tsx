"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  LifeBuoy,
  Mail,
  MessageSquareText,
  Phone,
} from "lucide-react";
import { api } from "@/lib/api/client";

type Ticket = {
  _id: string;
  subject: string;
  message: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
};

const faqs = [
  [
    "How quickly will I get a response?",
    "Most support requests receive a response within one business day.",
  ],
  [
    "Can I update my health records?",
    "Yes. Open Health records from your care space to add or review a visit.",
  ],
  [
    "Is my health information private?",
    "Your account and health records are protected and only available to you.",
  ],
];

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [form, setForm] = useState({
    subject: "",
    message: "",
    category: "account",
    priority: "normal",
  });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<Ticket[]>("/health/support/tickets")
      .then(setTickets)
      .catch(() => undefined);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const ticket = await api<Ticket>("/health/support/tickets", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setTickets((current) => [ticket, ...current]);
      setForm({
        subject: "",
        message: "",
        category: "account",
        priority: "normal",
      });
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-col gap-8">
      <section>
        <p className="eyebrow">Maya support</p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          We&apos;re here to help
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Ask a question, report a problem, or get help with your Maya care
          space. Our team is ready to help in Nepali or English.
        </p>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {[
          [Phone, "Call us", "+977 01 597 0000", "7am–9pm daily"],
          [
            Mail,
            "Email support",
            "care@maya.health",
            "Replies within one business day",
          ],
          [
            MessageSquareText,
            "Live care team",
            "Start a conversation",
            "Available 7am–9pm",
          ],
        ].map(([Icon, title, detail, note]) => (
          <div className="rounded-2xl border bg-card p-5" key={String(title)}>
            <Icon className="size-5 text-primary" />
            <p className="mt-4 font-semibold">{String(title)}</p>
            <p className="mt-1 text-sm font-medium">{String(detail)}</p>
            <p className="mt-2 text-xs text-muted-foreground">{String(note)}</p>
          </div>
        ))}
      </section>
      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <form className="rounded-2xl border bg-card p-6" onSubmit={submit}>
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-secondary p-3 text-primary">
              <LifeBuoy className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Send us a message</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tell us what you need and we&apos;ll follow up.
              </p>
            </div>
          </div>
          {sent && (
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-secondary p-3 text-sm text-primary">
              <CheckCircle2 className="size-4" />
              Your support request was sent.
            </div>
          )}
          <div className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Subject
              <input
                required
                value={form.subject}
                onChange={(event) =>
                  setForm({ ...form, subject: event.target.value })
                }
                className="rounded-xl border bg-background px-3 py-2.5 font-normal outline-none focus:border-primary"
                placeholder="What can we help with?"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm font-medium">
                Category
                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  className="rounded-xl border bg-background px-3 py-2.5 font-normal"
                >
                  <option value="account">Account</option>
                  <option value="health-records">Health records</option>
                  <option value="medications">Medications</option>
                  <option value="family">Family</option>
                  <option value="rewards">Rewards</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Priority
                <select
                  value={form.priority}
                  onChange={(event) =>
                    setForm({ ...form, priority: event.target.value })
                  }
                  className="rounded-xl border bg-background px-3 py-2.5 font-normal"
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Message
              <textarea
                required
                rows={5}
                value={form.message}
                onChange={(event) =>
                  setForm({ ...form, message: event.target.value })
                }
                className="resize-none rounded-xl border bg-background px-3 py-2.5 font-normal outline-none focus:border-primary"
                placeholder="Share a little more detail..."
              />
            </label>
            <button
              disabled={busy}
              className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy ? "Sending..." : "Send support request"}
            </button>
          </div>
        </form>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold">Common questions</h2>
            <div className="mt-5 flex flex-col gap-5">
              {faqs.map(([question, answer]) => (
                <div key={question}>
                  <p className="font-medium">{question}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="font-semibold">Your recent requests</h2>
            {tickets.length ? (
              <div className="mt-4 flex flex-col gap-3">
                {tickets.slice(0, 3).map((ticket) => (
                  <div
                    className="flex items-start justify-between gap-3 border-t pt-3"
                    key={ticket._id}
                  >
                    <div>
                      <p className="text-sm font-medium">{ticket.subject}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {ticket.category}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <Clock3 className="size-3" />
                      {ticket.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No support requests yet.
              </p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
