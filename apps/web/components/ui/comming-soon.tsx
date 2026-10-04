"use client";
import { LocalizedValue } from "@/components/language/language-provider";
import { Sparkles } from "lucide-react";

export function ComingSoon({
  title,
  copy,
  label = "web-comming-soon:coming_soon_e4115b",
}: {
  title: string;
  copy: string;
  label?: string;
}) {
  return (
    <article
      className="
        relative overflow-hidden rounded-2xl border border-border/60
        bg-card/80 p-6 shadow-sm backdrop-blur-sm
        transition-all duration-300
        hover:-translate-y-0.5 hover:shadow-md
        sm:p-8
      "
    >
      {/* Decorative background */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute -right-16 -top-16
          h-40 w-40 rounded-full
          bg-primary/10 blur-3xl
        "
      />

      <div className="relative z-10">
        {/* Icon / status */}
        <div className="flex items-center justify-between">
          <span
            className="
              inline-flex items-center gap-2 rounded-full
              border border-primary/20 bg-primary/5
              px-3 py-1.5 text-xs font-semibold
              text-primary
            "
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>

            <LocalizedValue value={label} />
          </span>

          <div
            className="
              flex h-10 w-10 items-center justify-center
              rounded-xl bg-primary/10 text-primary
            "
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        {/* Content */}
        <div className="mt-7 max-w-xl">
          <h2 className="font-serif text-2xl tracking-tight sm:text-3xl">
            <LocalizedValue value={title} />
          </h2>

          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            <LocalizedValue value={copy} />
          </p>
        </div>

        {/* Footer */}
        <div className="mt-7 flex items-center gap-3 border-t border-border/50 pt-5">
          <div className="flex -space-x-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-card bg-primary/40" />
            <span className="h-2.5 w-2.5 rounded-full border-2 border-card bg-primary/60" />
            <span className="h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
          </div>

          <p className="text-xs font-medium text-muted-foreground">
            <LocalizedValue value="web-comming-soon:we_re_carefully_preparing_this_for_you_4f74e1" /></p>
        </div>
      </div>
    </article>
  );
}
