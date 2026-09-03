"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import { ComingSoon } from "@/components/ui/comming-soon";
import type { Member } from "@/types";
export default function DashboardPage() {
  const [member, setMember] = useState<Member | null>(getMember());
  useEffect(() => {
    api<Member>("/members/me")
      .then((data) => setMember((x) => ({ ...x, ...data })))
      .catch(() => null);
  }, []);
  return (
    <>
      <div className="mb-10">
        <p className="eyebrow">Wednesday, September 3, 2026</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          Good morning, {member?.fullName?.split(" ")[0] || "there"}.
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
          Your health information, thoughtfully organized in one secure place.
        </p>
      </div>
      <section className="hero-card overflow-hidden p-7 sm:p-9">
        <div className="relative z-10 max-w-lg">
          <p className="eyebrow text-primary">Your digital identity</p>
          <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight">
            One identity.
            <br />A lifetime of care.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Your MayaID connects your care journey securely wherever you go.
          </p>
          <p className="mt-7 font-mono text-sm font-semibold text-primary">
            {member?.mayaId || "MAYA-ID"}
          </p>
        </div>
        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit-ring" />
          <div className="orbit-core">M</div>
        </div>
      </section>
      <div className="mt-10 flex items-end justify-between">
        <div>
          <p className="eyebrow">Your care roadmap</p>
          <h2 className="mt-2 font-serif text-2xl">
            More, when you&apos;re ready
          </h2>
        </div>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <ComingSoon
          title="Appointments"
          copy="View and manage your upcoming care visits in one place."
        />
        <ComingSoon
          title="Health records"
          copy="Securely access the information that matters to your care."
        />
      </div>
    </>
  );
}
