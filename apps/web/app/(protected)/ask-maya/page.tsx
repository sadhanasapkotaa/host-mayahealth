"use client";

import { FormEvent, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  id: string;
  role: "user" | "maya";
  content: string;
};

export default function AskMayaPage() {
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
      id: crypto.randomUUID(),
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
        id: crypto.randomUUID(),
        role: "maya",
        content: response.answer,
      };

      setMessages((current) => [...current, mayaMessage]);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Maya could not answer right now. Please try again.",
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
    <main className="flex min-h-[calc(100vh-8rem)] min-w-0 flex-col">
      {/* Chat area */}
      <section className="surface flex min-h-[600px] flex-1 flex-col overflow-hidden">
        {/* Chat header */}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          {messages.length === 0 ? (
            <EmptyState onQuestion={startQuestion} />
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}

              {loading && <TypingIndicator />}

              {error && (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Composer */}
        <div className=" bg-background/40 p-4 sm:p-5">
          <form onSubmit={askMaya} className="mx-auto max-w-3xl">
            <div className="relative rounded-2xl border border-input bg-card shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
              <textarea
                ref={textareaRef}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Maya anything about your health..."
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
                Press Enter to send · Shift + Enter for a new line
              </div>

              <button
                type="submit"
                disabled={!question.trim() || loading}
                aria-label="Ask Maya"
                className="
                  absolute bottom-3 right-3
                  inline-flex size-9 items-center justify-center
                  rounded-xl bg-primary
                  text-primary-foreground
                  transition-all
                  hover:-translate-y-0.5
                  hover:shadow-sm
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                  disabled:hover:translate-y-0
                "
              >
                {loading ? (
                  <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
                ) : (
                  <ArrowUpIcon />
                )}
              </button>
            </div>

            <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">
              Maya provides general health information and is not a replacement
              for professional medical advice.
            </p>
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
  const suggestions = [
    "What should I know about my medications?",
    "How can I prepare for my next appointment?",
    "Help me understand my health information.",
  ];

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-primary/10">
        <span className="font-display text-2xl text-primary">M</span>
      </div>

      <h2 className="mt-6 font-display text-2xl tracking-tight sm:text-3xl">
        How can I help you today?
      </h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        Ask Maya a question about your health and I&apos;ll help you understand
        it in simple terms.
      </p>

      <div className="mt-7 flex max-w-2xl flex-wrap justify-center gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onQuestion(suggestion)}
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
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   MESSAGE
============================================================ */

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          M
        </div>
      )}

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
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="prose prose-sm max-w-none dark:prose-invert prose-table:my-2 prose-th:border prose-th:border-border prose-th:px-2 prose-th:py-1 prose-td:border prose-td:border-border prose-td:px-2 prose-td:py-1 prose-p:my-2 prose-p:first:mt-0 prose-p:last:mb-0">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          </div>
        )}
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
