"use client";

import Link from "next/link";
import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import type { Member } from "@/types";

export function MayaIdCard({ member }: { member: Member | null }) {
  const [showMayaId, setShowMayaId] = useState(false);

  const mayaId = member?.mayaId;

  const maskedMayaId = mayaId
    ? `${mayaId.slice(0, 5)}${"*".repeat(Math.max(mayaId.length - 5, 0))}`
    : "MAYA-*****";

  return (
    <section
      className="hero-card overflow-hidden p-7 sm:p-9"
      aria-labelledby="maya-id-title"
    >
      <div className="relative z-10 flex min-h-52 flex-col justify-between">
        <div>
          <p className="eyebrow text-primary">Your digital identity</p>

          <h2
            id="maya-id-title"
            className="mt-4 font-serif text-3xl tracking-tight"
          >
            Your MayaID
          </h2>

          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
            One secure identity for your lifetime of care.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <p className="font-mono text-lg font-semibold tracking-wide text-primary">
            {showMayaId ? mayaId || "MAYA-ID" : maskedMayaId}
          </p>

          {mayaId && (
            <button
              type="button"
              onClick={() => setShowMayaId((current) => !current)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border bg-background/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={showMayaId ? "Hide MayaID" : "Show MayaID"}
              title={showMayaId ? "Hide MayaID" : "Show MayaID"}
            >
              {showMayaId ? (
                <FiEyeOff size={18} aria-hidden="true" />
              ) : (
                <FiEye size={18} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      <Link
        href="/maya-id"
        className="relative z-10 mt-6 inline-block text-sm font-semibold text-primary transition-opacity hover:opacity-70"
      >
        View MayaID <span aria-hidden="true">→</span>
      </Link>

      <div className="hero-orbit" aria-hidden="true">
        <div className="orbit-ring" />
        <div className="orbit-core">M</div>
      </div>
    </section>
  );
}

export function MayaIdSkeleton() {
  return (
    <div
      className="hero-card min-h-64 animate-pulse"
      aria-label="Loading your MayaID"
    />
  );
}
