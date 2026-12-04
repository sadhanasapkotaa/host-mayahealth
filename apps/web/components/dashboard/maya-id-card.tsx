"use client";
import { BrandLogo } from "@/components/brand-logo";
import { MayaVitals, useMayaVitals } from "@/components/maya-vitals";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  FiCopy,
  FiCreditCard,
  FiX,
  FiDroplet,
  FiPhone,
  FiMapPin,
  FiCalendar,
} from "react-icons/fi";
import type { Member } from "@/types";

export function MayaIdCard({ member }: { member: Member | null }) {
  const { localize } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const vitals = useMayaVitals(showCardModal && Boolean(member));
  const triggerRef = useRef<HTMLButtonElement>(null);

  const mayaId = member?.mayaId || "MAYA-ID";

  const copyMayaId = async () => {
    try {
      await navigator.clipboard.writeText(mayaId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable or permission denied — silently ignore.
    }
  };

  const firstInitial = member?.fullName?.trim().charAt(0).toUpperCase() || "M";

  const closeModal = () => {
    setShowCardModal(false);
    // Return focus to the trigger button for keyboard users.
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  return (
    <section className="hero-card" aria-labelledby="maya-id-title">
      <div className="hero-copy">
        <p className="eyebrow text-primary">
          <LocalizedValue value="web-maya-id-card:your_digital_identity_858889" />
        </p>

        <h2
          id="maya-id-title"
          className="mt-4 font-sans text-4xl tracking-tight"
        >
          <LocalizedValue value="web-maya-id-card:your_mayaid_d19d39" />
        </h2>

        <p className="mt-3 max-w-md text-sm leading-6 text-foreground/70">
          <LocalizedValue value="web-maya-id-card:one_secure_identity_for_a_lifetime_of_care_show_it_at_any_partner_d4ce9d" />
        </p>

        <div className="maya-actions">
          <div className="maya-id-field">
            <span className="font-mono text-sm font-semibold tracking-[0.2em] text-primary">
              <LocalizedValue value={mayaId} />
            </span>

            <button
              type="button"
              onClick={copyMayaId}
              aria-label={localize("web-maya-id-card:copy_mayaid_0b1bc1")}
              title={localize(
                copied
                  ? "common:copied"
                  : "web-maya-id-card:copy_mayaid_0b1bc1",
              )}
            >
              <FiCopy aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            ref={triggerRef}
            className="button-primary"
            onClick={() => setShowCardModal(true)}
          >
            <FiCreditCard aria-hidden="true" />{" "}
            <LocalizedValue value="web-maya-id-card:show_your_maya_card_a61b8a" />
          </button>
        </div>

        <Link
          href="/account/maya-id"
          className="mt-4 inline-flex text-sm font-semibold text-primary"
        >
          <LocalizedValue value="web-maya-id-card:manage_consent_1c63dd" />
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="hero-orbit" aria-hidden="true">
        <div className="orbit-ring orbit-ring-one" />
        <div className="orbit-ring orbit-ring-two" />
        <div className="orbit-ring orbit-ring-three" />
        <div className="orbit-core">
          <LocalizedValue value={firstInitial} />
        </div>
      </div>

      <LocalizedValue
        value={
          showCardModal && (
            <MayaPhysicalCardModal
              member={member}
              mayaId={mayaId}
              vitals={vitals}
              onClose={closeModal}
            />
          )
        }
      />
    </section>
  );
}

export function MayaPhysicalCardModal({
  vitals,
  member,
  mayaId,
  onClose,
}: {
  member: Member | null;
  mayaId: string;
  vitals: ReturnType<typeof useMayaVitals>;
  onClose: () => void;
}) {
  const { localize } = useLanguage();

  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape + lock body scroll while open.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move focus into the dialog on open.
    dialogRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  // Basic focus trap: keep Tab cycling within the dialog.
  const onKeyDownTrap = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;

    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="maya-card-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maya-physical-card-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="maya-physical-card"
        tabIndex={-1}
        onKeyDown={onKeyDownTrap}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="maya-physical-card-close"
          onClick={onClose}
          aria-label={localize("web-maya-id-card:close_bbfa77")}
        >
          <FiX aria-hidden="true" />
        </button>

        <MayaCardDetails member={member} mayaId={mayaId} vitals={vitals} />

        <div className="maya-physical-card-footer">
          <p className="maya-physical-card-note">
            <LocalizedValue value="web-maya-id-card:show_this_card_at_any_partner_hospital_for_check_in_and_your_memb_c06c7b" />
          </p>
        </div>
      </div>
    </div>
  );
}

export function MayaCardDetails({
  member,
  mayaId,
  vitals,
  titleId = "maya-physical-card-title",
}: {
  member: Member | null;
  mayaId: string;
  vitals?: ReturnType<typeof useMayaVitals>;
  titleId?: string;
}) {
  const fullName = member?.fullName || "web-maya-id-card:member_name_8cef8d";
  const dob = member?.dateOfBirth || member?.dob || "—";
  const age = member?.age ?? "—";
  const address = member?.address || "—";
  const bloodGroup = member?.bloodGroup || "—";
  const phone = member?.phone || "—";
  const firstInitial = fullName.trim().charAt(0).toUpperCase() || "M";

  return (
    <>
      <div className="maya-physical-card-band">
        <div className="maya-physical-card-brand">
          <BrandLogo inverse compact className="h-auto w-48" />
        </div>
        <p className="maya-physical-card-tag">
          <LocalizedValue value="web-maya-id-card:member_id_7a88b2" />
        </p>
      </div>

      <div className="maya-physical-card-panel">
        <div className="maya-physical-card-top">
          <div className="maya-physical-card-avatar">
            <LocalizedValue value={firstInitial} />
          </div>

          <div>
            <h3 id={titleId} className="maya-physical-card-name">
              <LocalizedValue value={fullName} />
            </h3>

            <p className="maya-physical-card-id">
              <LocalizedValue value={mayaId} />
            </p>
          </div>
        </div>

        <dl className="maya-physical-card-details">
          <div>
            <dt>
              <FiCalendar aria-hidden="true" />{" "}
              <LocalizedValue value="web-maya-id-card:date_of_birth_951842" />
            </dt>
            <dd>
              <LocalizedValue value={dob} />
            </dd>
          </div>

          <div>
            <dt>
              <LocalizedValue value="web-maya-id-card:age_ff9f1f" />
            </dt>
            <dd>
              <LocalizedValue value={age} />
            </dd>
          </div>

          <div>
            <dt>
              <FiDroplet aria-hidden="true" />{" "}
              <LocalizedValue value="web-maya-id-card:blood_group_d30510" />
            </dt>
            <dd>
              <LocalizedValue value={bloodGroup} />
            </dd>
          </div>

          <div>
            <dt>
              <FiPhone aria-hidden="true" />{" "}
              <LocalizedValue value="web-maya-id-card:phone_77064d" />
            </dt>
            <dd>
              <LocalizedValue value={phone} />
            </dd>
          </div>

          <div className="maya-physical-card-detail-full">
            <dt>
              <FiMapPin aria-hidden="true" />{" "}
              <LocalizedValue value="web-maya-id-card:address_d70f93" />
            </dt>
            <dd>
              <LocalizedValue value={address} />
            </dd>
          </div>
        </dl>
        {vitals ? <MayaVitals {...vitals} /> : null}
      </div>
    </>
  );
}

export function MayaIdSkeleton() {
  const { localize } = useLanguage();
  return (
    <div
      className="hero-card min-h-64 animate-pulse"
      aria-label={localize("web-maya-id-card:loading_your_mayaid_69f0f8")}
    />
  );
}
