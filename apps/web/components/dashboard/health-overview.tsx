"use client";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";
import Link from "next/link";
import type { HealthOverview } from "@/types";

export function HealthOverviewCards({
  overview,
}: {
  overview: HealthOverview;
}) {
  const familyNames = overview.family.map((member) => member.fullName);
  const metrics = [
    [
      "records",
      "web-health-overview:medical_records_4543b4",
      overview.records,
      "web-health-overview:across_3_partner_hospitals_90b2e7",
    ],
    [
      "medicines",
      "web-health-overview:active_medicines_5c8fd6",
      overview.medicines,
      "web-health-overview:1_course_ends_in_4_days_4befab",
    ],
    ["allergies", "web-health-overview:allergies_276d0e", overview.allergies, "web-health-overview:penicillin_severe_7a23bc"],
    [
      "family",
      "web-health-overview:family_members_575287",
      overview.family.length,
      familyNames.length ? familyNames.join(", ") : "web-health-overview:no_family_linked_yet_7a6a90",
    ],
  ] as const;
  return (
    <section aria-labelledby="health-overview-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow"><LocalizedValue value="web-health-overview:at_a_glance_fca77b" /></p>
          <h2 id="health-overview-title" className="mt-2 font-serif text-3xl">
            <LocalizedValue value="web-health-overview:health_overview_be1b20" /></h2>
        </div>
      </div>
      <div className="stats-grid">
        <LocalizedValue value={metrics.map(([key, label, value, description]) => (
          <article key={key} className="panel stat-card">
            <p className="text-sm text-muted-foreground"><LocalizedValue value={label} /></p>
            <p className="mt-4 font-serif text-5xl tracking-tight text-primary">
              <LocalizedValue value={value} />
            </p>
            <p className="mt-4 text-xs text-muted-foreground"><LocalizedValue value={description} /></p>
          </article>
        ))} />
      </div>
    </section>
  );
}
export function HealthOverviewSkeleton() {
  const { localize } = useLanguage();
  return (
    <div className="stats-grid" aria-label={localize("web-health-overview:loading_health_overview_9dc04c")}>
      <LocalizedValue value={[1, 2, 3, 4].map((item) => (
        <div key={item} className="panel h-40 animate-pulse" />
      ))} />
    </div>
  );
}
