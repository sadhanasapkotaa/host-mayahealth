"use client";

import Link from "next/link";
import { useState } from "react";
import { FiCopy, FiEye, FiEyeOff, FiGrid } from "react-icons/fi";
import type { Member } from "@/types";

export function MayaIdCard({ member }: { member: Member | null }) {
  const [showMayaId, setShowMayaId] = useState(false);
  const [copied, setCopied] = useState(false);
  const mayaId = member?.mayaId || "MAYA-ID";
  const maskedMayaId = `${mayaId.slice(0, 5)}${"•".repeat(Math.max(mayaId.length - 5, 7))}`;
  const copyMayaId = async () => {
    await navigator.clipboard?.writeText(mayaId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const firstInitial = member?.fullName?.trim().charAt(0).toUpperCase() || "M";

  return (
    <section className="hero-card" aria-labelledby="maya-id-title">
      <div className="hero-copy">
        <p className="eyebrow text-primary">Your digital identity</p>
        <h2
          id="maya-id-title"
          className="mt-4 font-serif text-4xl tracking-tight"
        >
          Your MayaID
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-foreground/70">
          One secure identity for a lifetime of care. Show it at any partner
          hospital to unlock your records and your member discount.
        </p>
        <div className="maya-actions">
          <div className="maya-id-field">
            <span className="font-mono text-sm font-semibold tracking-[0.2em] text-primary">
              {showMayaId ? mayaId : maskedMayaId}
            </span>
            <button
              type="button"
              onClick={() => setShowMayaId((current) => !current)}
              aria-label={showMayaId ? "Hide MayaID" : "Show MayaID"}
            >
              {showMayaId ? (
                <FiEyeOff aria-hidden="true" />
              ) : (
                <FiEye aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={copyMayaId}
              aria-label="Copy MayaID"
              title={copied ? "Copied" : "Copy MayaID"}
            >
              <FiCopy aria-hidden="true" />
            </button>
          </div>
          <button type="button" className="button-primary">
            <FiGrid aria-hidden="true" /> Show QR at check-in
          </button>
        </div>
        <Link
          href="/maya-id"
          className="mt-4 inline-flex text-sm font-semibold text-primary"
        >
          Manage consent <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="hero-orbit" aria-hidden="true">
        <div className="orbit-ring orbit-ring-one" />
        <div className="orbit-ring orbit-ring-two" />
        <div className="orbit-ring orbit-ring-three" />
        <div className="orbit-core capitalize">{firstInitial}</div>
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
