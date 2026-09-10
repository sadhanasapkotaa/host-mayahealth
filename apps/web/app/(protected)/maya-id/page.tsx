"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function MayaIdPage() {
  const [member, setMember] = useState<Member | null>(() => getMember());
  const [loading, setLoading] = useState(() => !getMember());
  const [error, setError] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api<Member>("/members/me")
      .then((data) => {
        if (!cancelled) setMember((current) => ({ ...current, ...data }));
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const mayaId = member?.mayaId;

  const qrValue = useMemo(() => {
    if (!mayaId || typeof window === "undefined") return "";
    return `${window.location.origin}/hospital/member/${encodeURIComponent(
      mayaId,
    )}`;
  }, [mayaId]);

  const firstInitial = member?.fullName?.trim().charAt(0).toUpperCase() || "M";

  const canShowQr = !loading && Boolean(mayaId);

  return (
    <main className="mx-auto w-full max-w-4xl">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <span aria-hidden="true">←</span> Back to dashboard
      </Link>

      <section
        className="hero-card relative mt-10 overflow-hidden p-8 sm:p-12"
        aria-labelledby="maya-id-value-title"
      >
        <div className="relative z-10 flex min-h-[7.5rem] flex-col justify-between">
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
              <p className="mt-4 break-all font-mono text-3xl font-semibold tracking-wider text-primary sm:text-4xl">
                {mayaId || "MAYA-ID"}
              </p>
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

      <section className="mt-8 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        {!showQr || !canShowQr ? (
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
              disabled={!canShowQr}
              title={!canShowQr ? "Your MayaID is still loading" : undefined}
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

            <div className="mt-8 rounded-2xl border bg-white p-5 shadow-sm">
              <QRCodeSVG
                value={qrValue}
                size={240}
                level="H"
                marginSize={4}
                role="img"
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
