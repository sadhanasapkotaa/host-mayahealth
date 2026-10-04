"use client";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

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
    "web-support:how_quickly_will_i_get_a_response_b85d1c",
    "web-support:most_support_requests_receive_a_response_within_one_business_day_d0f933",
  ],
  [
    "web-support:can_i_update_my_health_records_d17041",
    "web-support:yes_open_health_records_from_your_care_space_to_add_or_review_a_v_2e2ee9",
  ],
  [
    "web-support:is_my_health_information_private_fcbed0",
    "web-support:your_account_and_health_records_are_protected_and_only_available__24f943",
  ],
];

export default function SupportPage() {
  const { localize } = useLanguage();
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
        <p className="eyebrow"><LocalizedValue value="web-support:maya_support_295535" /></p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          <LocalizedValue value="web-support:we_re_here_to_help_7a4e46" /></h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          <LocalizedValue value="web-support:ask_a_question_report_a_problem_or_get_help_with_your_maya_care_s_b7d38d" /></p>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        <LocalizedValue value={[
          [Phone, "web-support:call_us_3e5af5", "+977 01 597 0000", "web-support:7am_9pm_daily_fa7950"],
          [
            Mail,
            "web-support:email_support_e5efb0",
            "care@maya.health",
            "web-support:replies_within_one_business_day_9e9131",
          ],
          [
            MessageSquareText,
            "web-support:live_care_team_91238b",
            "web-support:start_a_conversation_244c20",
            "web-support:available_7am_9pm_f57eaa",
          ],
        ].map(([Icon, title, detail, note]) => (
          <div className="rounded-2xl border bg-card p-5" key={String(title)}>
            <Icon className="size-5 text-primary" />
            <p className="mt-4 font-semibold"><LocalizedValue value={String(title)} /></p>
            <p className="mt-1 text-sm font-medium"><LocalizedValue value={String(detail)} /></p>
            <p className="mt-2 text-xs text-muted-foreground"><LocalizedValue value={String(note)} /></p>
          </div>
        ))} />
      </section>
      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <form className="rounded-2xl border bg-card p-6" onSubmit={submit}>
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-secondary p-3 text-primary">
              <LifeBuoy className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold"><LocalizedValue value="web-support:send_us_a_message_da73f2" /></h2>
              <p className="mt-1 text-sm text-muted-foreground">
                <LocalizedValue value="web-support:tell_us_what_you_need_and_we_ll_follow_up_d1c2a9" /></p>
            </div>
          </div>
          <LocalizedValue value={sent && (
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-secondary p-3 text-sm text-primary">
              <CheckCircle2 className="size-4" />
              <LocalizedValue value="web-support:your_support_request_was_sent_8e7067" /></div>
          )} />
          <div className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-sm font-medium">
              <LocalizedValue value="web-support:subject_8d183d" /><input
                required
                value={form.subject}
                onChange={(event) =>
                  setForm({ ...form, subject: event.target.value })
                }
                className="rounded-xl border bg-background px-3 py-2.5 font-normal outline-none focus:border-primary"
                placeholder={localize("web-support:what_can_we_help_with_d3c48d")}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm font-medium">
                <LocalizedValue value="web-support:category_a3c686" /><select
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  className="rounded-xl border bg-background px-3 py-2.5 font-normal"
                >
                  <option value="account"><LocalizedValue value="web-support:account_85dfa3" /></option>
                  <option value="health-records"><LocalizedValue value="web-support:health_records_8061bb" /></option>
                  <option value="medications"><LocalizedValue value="web-support:medications_d917c7" /></option>
                  <option value="family"><LocalizedValue value="web-support:family_4efb6c" /></option>
                  <option value="rewards"><LocalizedValue value="web-support:rewards_2f4f4b" /></option>
                  <option value="other"><LocalizedValue value="web-support:other_6e6a6f" /></option>
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                <LocalizedValue value="web-support:priority_886cbf" /><select
                  value={form.priority}
                  onChange={(event) =>
                    setForm({ ...form, priority: event.target.value })
                  }
                  className="rounded-xl border bg-background px-3 py-2.5 font-normal"
                >
                  <option value="normal"><LocalizedValue value="web-support:normal_45e118" /></option>
                  <option value="urgent"><LocalizedValue value="web-support:urgent_ecb26f" /></option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
              <LocalizedValue value="web-support:message_68f414" /><textarea
                required
                rows={5}
                value={form.message}
                onChange={(event) =>
                  setForm({ ...form, message: event.target.value })
                }
                className="resize-none rounded-xl border bg-background px-3 py-2.5 font-normal outline-none focus:border-primary"
                placeholder={localize("web-support:share_a_little_more_detail_8c4583")}
              />
            </label>
            <button
              disabled={busy}
              className="rounded-xl bg-action px-4 py-3 text-sm font-semibold text-action-foreground disabled:opacity-60"
            >
              <LocalizedValue value={busy ? "common:sending" : "web-support:send_support_request_400cd4"} />
            </button>
          </div>
        </form>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold"><LocalizedValue value="web-support:common_questions_f07ac2" /></h2>
            <div className="mt-5 flex flex-col gap-5">
              <LocalizedValue value={faqs.map(([question, answer]) => (
                <div key={question}>
                  <p className="font-medium"><LocalizedValue value={question} /></p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    <LocalizedValue value={answer} />
                  </p>
                </div>
              ))} />
            </div>
          </div>
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="font-semibold"><LocalizedValue value="web-support:your_recent_requests_50ecfb" /></h2>
            <LocalizedValue value={tickets.length ? (
              <div className="mt-4 flex flex-col gap-3">
                <LocalizedValue value={tickets.slice(0, 3).map((ticket) => (
                  <div
                    className="flex items-start justify-between gap-3 border-t pt-3"
                    key={ticket._id}
                  >
                    <div>
                      <p className="text-sm font-medium"><LocalizedValue value={ticket.subject} /></p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <LocalizedValue value={ticket.category} />
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <Clock3 className="size-3" />
                      <LocalizedValue value={ticket.status} />
                    </span>
                  </div>
                ))} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                <LocalizedValue value="web-support:no_support_requests_yet_c5aeff" /></p>
            )} />
          </div>
        </div>
      </section>
    </main>
  );
}
