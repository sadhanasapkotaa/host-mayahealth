"use client";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import type { Member } from "@/types";

export default function MayaIdPage() {
  const { localize } = useLanguage();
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
        <span aria-hidden="true">←</span> <LocalizedValue value="web-maya-id:back_to_dashboard_b3963d" /></Link>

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
              <LocalizedValue value="web-maya-id:your_mayaid_d19d39" /></p>

            <LocalizedValue value={loading ? (
              <div
                className="mt-4 h-12 w-64 animate-pulse rounded-md bg-muted"
                aria-label={localize("web-maya-id:loading_mayaid_bc85c0")}
              />
            ) : (
              <p className="mt-4 break-all font-mono text-3xl font-semibold tracking-wider text-primary sm:text-4xl">
                <LocalizedValue value={mayaId || "MAYA-ID"} />
              </p>
            )} />

            <LocalizedValue value={error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                <LocalizedValue value="web-maya-id:we_couldn_t_refresh_your_mayaid_showing_your_saved_value_4f58e4" /></p>
            )} />
          </div>

          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-maya-id:keep_this_id_private_it_helps_mayahealth_connect_your_records_to__2b36d7" /></p>
        </div>

        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit-ring" />
          <div className="orbit-core"><LocalizedValue value={firstInitial} /></div>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <LocalizedValue value={!showQr || !canShowQr ? (
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div>
              <p className="eyebrow text-primary"><LocalizedValue value="web-maya-id:hospital_access_180f99" /></p>

              <h2 className="mt-2 font-serif text-2xl"><LocalizedValue value="web-maya-id:your_mayaid_qr_code_d25b2d" /></h2>

              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                <LocalizedValue value="web-maya-id:show_your_qr_code_when_visiting_a_hospital_or_authorized_care_pro_4a9466" /></p>
            </div>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              disabled={!canShowQr}
              title={localize(!canShowQr ? "web-maya-id:your_mayaid_is_still_loading_fcbb70" : undefined)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-action px-6 py-3 text-sm font-semibold text-action-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span aria-hidden="true">▣</span>
              <LocalizedValue value="web-maya-id:show_qr_code_aac078" /></button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-full text-center">
              <p className="eyebrow text-primary"><LocalizedValue value="web-maya-id:hospital_access_180f99" /></p>

              <h2 className="mt-2 font-serif text-2xl"><LocalizedValue value="web-maya-id:show_your_mayaid_qr_0a339d" /></h2>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                <LocalizedValue value="web-maya-id:let_an_authorized_hospital_or_care_provider_scan_this_code_to_ide_2cc49b" /></p>
            </div>

            <div className="mt-8 rounded-2xl border bg-card p-5 shadow-sm">
              <QRCodeSVG
                value={qrValue}
                size={240}
                level="H"
                marginSize={4}
                role="img"
                aria-label={localize("web-maya-id:mayahealth_qr_code_502a48")}
              />
            </div>

            <div className="mt-6 w-full max-w-lg rounded-xl bg-muted/50 p-4">
              <p className="text-sm font-semibold">
                <LocalizedValue value="web-maya-id:your_information_stays_protected_79cba8" /></p>

              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                <LocalizedValue value="web-maya-id:the_qr_code_identifies_your_mayahealth_profile_medical_informatio_5aae4e" /></p>
            </div>

            <button
              type="button"
              onClick={() => setShowQr(false)}
              className="mt-6 rounded-full border px-6 py-3 text-sm font-semibold transition-colors hover:bg-muted"
            >
              <LocalizedValue value="web-maya-id:hide_qr_code_dd1d29" /></button>
          </div>
        )} />
      </section>
    </main>
  );
}
