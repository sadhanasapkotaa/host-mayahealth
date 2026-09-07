"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FiCopy,
  FiEye,
  FiEyeOff,
  FiGrid,
  FiX,
  FiDroplet,
  FiPhone,
  FiMapPin,
  FiCalendar,
} from "react-icons/fi";
import type { Member } from "@/types";

export function MayaIdCard({ member }: { member: Member | null }) {
  const [showMayaId, setShowMayaId] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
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
          <button
            type="button"
            className="button-primary"
            onClick={() => setShowCardModal(true)}
          >
            <FiGrid aria-hidden="true" /> Show your Maya Card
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

      {showCardModal && (
        <MayaPhysicalCardModal
          member={member}
          mayaId={mayaId}
          onClose={() => setShowCardModal(false)}
        />
      )}
    </section>
  );
}

function MayaPhysicalCardModal({
  member,
  mayaId,
  onClose,
}: {
  member: Member | null;
  mayaId: string;
  onClose: () => void;
}) {
  const fullName = member?.fullName || "Member Name";
  const dob = member?.dob || "—";
  const age = member?.age ?? "—";
  const address = member?.address || "—";
  const bloodGroup = member?.bloodGroup || "—";
  const phone = member?.phone || "—";
  const firstInitial = fullName.trim().charAt(0).toUpperCase() || "M";

  return (
    <div
      className="maya-card-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maya-physical-card-title"
      onClick={onClose}
    >
      <div
        className="maya-physical-card"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="maya-physical-card-close"
          onClick={onClose}
          aria-label="Close"
        >
          <FiX aria-hidden="true" />
        </button>

        <div className="maya-physical-card-band">
          <div className="maya-physical-card-brand">
            <span className="maya-physical-card-logo">M</span>
            <span className="maya-physical-card-brand-name">MayaHealth</span>
          </div>
          <p className="maya-physical-card-tag">Member ID</p>
        </div>

        <div className="maya-physical-card-panel">
          <div className="maya-physical-card-top">
            <div className="maya-physical-card-avatar">{firstInitial}</div>
            <div>
              <h3
                id="maya-physical-card-title"
                className="maya-physical-card-name"
              >
                {fullName}
              </h3>
              <p className="maya-physical-card-id">{mayaId}</p>
            </div>
          </div>

          <dl className="maya-physical-card-details">
            <div>
              <dt>
                <FiCalendar aria-hidden="true" /> Date of birth
              </dt>
              <dd>{dob}</dd>
            </div>
            <div>
              <dt>Age</dt>
              <dd>{age}</dd>
            </div>
            <div>
              <dt>
                <FiDroplet aria-hidden="true" /> Blood group
              </dt>
              <dd>{bloodGroup}</dd>
            </div>
            <div>
              <dt>
                <FiPhone aria-hidden="true" /> Phone
              </dt>
              <dd>{phone}</dd>
            </div>
            <div className="maya-physical-card-detail-full">
              <dt>
                <FiMapPin aria-hidden="true" /> Address
              </dt>
              <dd>{address}</dd>
            </div>
          </dl>
        </div>

        <div className="maya-physical-card-footer">
          <p className="maya-physical-card-note">
            Show this card at any partner hospital for check-in and your member
            discount.
          </p>
        </div>
      </div>
    </div>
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
