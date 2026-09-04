"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function MayaIdPage() {
  const [member, setMember] = useState<Member | null>(getMember());
  const [loading, setLoading] = useState(!member);
  const [error, setError] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showMayaId, setShowMayaId] = useState(false);

  useEffect(() => {
    api<Member>("/members/me")
      .then((data) => setMember((current) => ({ ...current, ...data })))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const mayaId = member?.mayaId;

  const qrValue =
    typeof window !== "undefined" && mayaId
      ? `${window.location.origin}/hospital/member/${encodeURIComponent(
          mayaId,
        )}`
      : "";

  // Mask MayaID while keeping the beginning visible.
  const maskedMayaId = mayaId
    ? `${mayaId.slice(0, 5)}${"*".repeat(Math.max(mayaId.length - 5, 0))}`
    : "MAYA-*****";

  const firstInitial = member?.fullName?.trim().charAt(0).toUpperCase() || "M";

  return (
    <main className="mx-auto w-full max-w-4xl">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <span aria-hidden="true">←</span> Back to dashboard
      </Link>

      {/* MAYA ID CARD */}
      <section
        className="hero-card relative mt-10 overflow-hidden p-8 sm:p-12"
        aria-labelledby="maya-id-value-title"
      >
        <div className="relative z-10 flex min-h-30 flex-col justify-between">
          <div>
            <p
              id="maya-id-value-title"
              className="eyebrow text-muted-foreground"
            >
              Your MayaID
            </p>

            {loading ? (
              <div
                className="mt-4 h-12 w-64 animate-pulse rounded-md bg-muted"
                aria-label="Loading MayaID"
              />
            ) : (
              <div className="mt-4 flex items-center gap-3">
                <p className="break-all font-mono text-3xl font-semibold tracking-wider text-primary sm:text-4xl">
                  {showMayaId ? mayaId : maskedMayaId}
                </p>

                {mayaId && (
                  <button
                    type="button"
                    onClick={() => setShowMayaId((current) => !current)}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-background/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label={showMayaId ? "Hide MayaID" : "Show MayaID"}
                    title={showMayaId ? "Hide MayaID" : "Show MayaID"}
                  >
                    {showMayaId ? (
                      // Eye open
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      // Eye closed
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c5 0 8.73 3.11 9.94 6.5a1 1 0 0 1 0 .69 10.77 10.77 0 0 1-4.13 5.03" />
                        <path d="M6.61 6.61A10.76 10.76 0 0 0 2.06 11.5a1 1 0 0 0 0 .69C3.27 15.31 7 18.5 12 18.5c1.39 0 2.68-.27 3.83-.75" />
                        <line x1="2" x2="22" y1="2" y2="22" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                We couldn&apos;t refresh your MayaID. Showing your saved value.
              </p>
            )}
          </div>

          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            Keep this ID private. It helps MayaHealth connect your records to
            you securely across your care journey.
          </p>
        </div>

        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit-ring" />
          <div className="orbit-core">{firstInitial}</div>
        </div>
      </section>

      {/* QR SECTION */}
      <section className="mt-8 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        {!showQr ? (
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div>
              <p className="eyebrow text-primary">Hospital access</p>

              <h2 className="mt-2 font-serif text-2xl">Your MayaID QR code</h2>

              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                Show your QR code when visiting a hospital or authorized care
                provider.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              disabled={loading || !mayaId}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span aria-hidden="true">▣</span>
              Show QR Code
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-full text-center">
              <p className="eyebrow text-primary">Hospital access</p>

              <h2 className="mt-2 font-serif text-2xl">Show your MayaID QR</h2>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                Let an authorized hospital or care provider scan this code to
                identify your MayaHealth profile.
              </p>
            </div>

            {/* QR CODE */}
            <div className="mt-8 rounded-2xl border bg-white p-5 shadow-sm">
              <QRCodeSVG
                value={qrValue}
                size={240}
                level="H"
                includeMargin
                aria-label="MayaHealth QR code"
              />
            </div>

            <div className="mt-6 w-full max-w-lg rounded-xl bg-muted/50 p-4">
              <p className="text-sm font-semibold">
                Your information stays protected
              </p>

              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                The QR code identifies your MayaHealth profile. Medical
                information is not stored directly inside the QR code.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowQr(false)}
              className="mt-6 rounded-full border px-6 py-3 text-sm font-semibold transition-colors hover:bg-muted"
            >
              Hide QR Code
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
