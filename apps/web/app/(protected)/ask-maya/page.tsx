"use client";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

import { FormEvent, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import { newClientId } from "@/lib/client-id";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  id: string;
  role: "user" | "maya";
  content: string;
};

export default function AskMayaPage() {
  const { localize } = useLanguage();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function askMaya(e?: FormEvent) {
    e?.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || loading) {
      return;
    }

    setError("");

    const userMessage: Message = {
      id: newClientId(),
      role: "user",
      content: trimmedQuestion,
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await api<{ answer: string }>("/ai/ask", {
        method: "POST",
        body: JSON.stringify({
          question: trimmedQuestion,
        }),
      });

      const mayaMessage: Message = {
        id: newClientId(),
        role: "maya",
        content: response.answer,
      };

      setMessages((current) => [...current, mayaMessage]);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "web-ask-maya:maya_could_not_answer_right_now_please_try_again_aa1578",
      );
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      askMaya();
    }
  }

  function startQuestion(value: string) {
    setQuestion(value);
    textareaRef.current?.focus();
  }

  return (
    <main className="flex h-full min-h-0 min-w-0 flex-col">
      <section className="surface flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Messages */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <LocalizedValue value={messages.length === 0 ? (
            <EmptyState onQuestion={startQuestion} />
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              <LocalizedValue value={messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))} />

              <LocalizedValue value={loading && <TypingIndicator />} />

              <LocalizedValue value={error && (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  <LocalizedValue value={error} />
                </div>
              )} />
            </div>
          )} />
        </div>

        {/* Composer */}
        <div className="sticky bottom-0 z-20 shrink-0 border-t border-border bg-background/95 p-4 backdrop-blur-sm sm:p-5">
          <form onSubmit={askMaya} className="mx-auto max-w-3xl">
            <div className="relative rounded-2xl border border-input bg-card shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
              <textarea
                ref={textareaRef}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={localize("web-ask-maya:ask_maya_anything_about_your_health_ce3bc4")}
                rows={3}
                disabled={loading}
                className="
                min-h-[88px] w-full resize-none
                bg-transparent px-4 pb-14 pt-4
                text-sm outline-none
                placeholder:text-muted-foreground
                disabled:cursor-not-allowed
                disabled:opacity-60
              "
              />

              <div className="absolute bottom-3 left-4 text-xs text-muted-foreground">
                <LocalizedValue value="web-ask-maya:press_enter_to_send_shift_enter_for_a_new_line_b826aa" /></div>

              <button
                type="submit"
                disabled={!question.trim() || loading}
                aria-label={localize("web-ask-maya:ask_maya_0c5fdc")}
                className="
                absolute bottom-3 right-3
                inline-flex size-9 items-center justify-center
                rounded-xl bg-action
                text-action-foreground
                transition-all
                hover:-translate-y-0.5
                hover:shadow-sm
                disabled:cursor-not-allowed
                disabled:opacity-40
                disabled:hover:translate-y-0
              "
              >
                <LocalizedValue value={loading ? (
                  <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
                ) : (
                  <ArrowUpIcon />
                )} />
              </button>
            </div>

            <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">
              <LocalizedValue value="web-ask-maya:maya_provides_general_health_information_and_is_not_a_replacement_0a61b5" /></p>
          </form>
        </div>
      </section>
    </main>
  );
}

function EmptyState({
  onQuestion,
}: {
  onQuestion: (question: string) => void;
}) {
  const { localize } = useLanguage();
  const suggestions = [
    "web-ask-maya:what_should_i_know_about_my_medications_0f58fc",
    "web-ask-maya:how_can_i_prepare_for_my_next_appointment_6f4887",
    "web-ask-maya:help_me_understand_my_health_information_f62598",
  ];

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-primary/10">
        <span className="font-display text-2xl text-primary">M</span>
      </div>

      <h2 className="mt-6 font-display text-2xl tracking-tight sm:text-3xl">
        <LocalizedValue value="web-ask-maya:how_can_i_help_you_today_3a67ea" /></h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        <LocalizedValue value="web-ask-maya:ask_maya_a_question_about_your_health_and_i_ll_help_you_understan_01e185" /></p>

      <div className="mt-7 flex max-w-2xl flex-wrap justify-center gap-2">
        <LocalizedValue value={suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onQuestion(localize(suggestion))}
            className="
              rounded-full border border-border
              bg-card px-4 py-2.5
              text-xs font-medium
              text-muted-foreground
              transition-colors
              hover:border-primary/30
              hover:bg-primary/5
              hover:text-foreground
            "
          >
            <LocalizedValue value={suggestion} />
          </button>
        ))} />
      </div>
    </div>
  );
}

/* ============================================================
   MESSAGE
============================================================ */

function MessageBubble({ message }: { message: Message }) {
  const { localize } = useLanguage();
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      <LocalizedValue value={!isUser && (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          M
        </div>
      )} />

      <div
        className={`
          max-w-[85%] rounded-2xl px-4 py-3.5
          text-sm leading-6 sm:max-w-[75%]
          ${
            isUser
              ? "rounded-br-md bg-primary text-primary-foreground"
              : "rounded-bl-md bg-secondary text-foreground"
          }
        `}
      >
        <LocalizedValue value={isUser ? (
          <p className="whitespace-pre-wrap"><LocalizedValue value={message.content} /></p>
        ) : (
          <div className="prose prose-sm max-w-none dark:prose-invert prose-table:my-2 prose-th:border prose-th:border-border prose-th:px-2 prose-th:py-1 prose-td:border prose-td:border-border prose-td:px-2 prose-td:py-1 prose-p:my-2 prose-p:first:mt-0 prose-p:last:mb-0">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {localize(message.content)}
            </ReactMarkdown>
          </div>
        )} />
      </div>
    </div>
  );
}

/* ============================================================
   TYPING INDICATOR
============================================================ */

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
        M
      </div>

      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-secondary px-4 py-4">
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
      </div>
    </div>
  );
}

/* ============================================================
   ICON
============================================================ */

function ArrowUpIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="size-4"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 19V5m0 0-6 6m6-6 6 6"
      />
    </svg>
  );
}
