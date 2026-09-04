import Link from "next/link";
import type { HealthOverview } from "@/types";

export function HealthOverviewCards({
  overview,
}: {
  overview: HealthOverview;
}) {
  const metrics = [
    [
      "records",
      "Medical records",
      overview.records,
      "Across 3 partner hospitals",
    ],
    [
      "medicines",
      "Active medicines",
      overview.medicines,
      "1 course ends in 4 days",
    ],
    ["allergies", "Allergies", overview.allergies, "Penicillin — severe"],
    ["points", "Maya points", "1,840", "Silver tier · 660 to Gold"],
  ] as const;
  return (
    <section aria-labelledby="health-overview-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">At a glance</p>
          <h2 id="health-overview-title" className="mt-2 font-serif text-3xl">
            Health overview
          </h2>
        </div>
        <Link href="/records" className="text-sm font-semibold text-primary">
          View all <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="stats-grid">
        {metrics.map(([key, label, value, description]) => (
          <article key={key} className="panel stat-card">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-4 font-serif text-5xl tracking-tight text-primary">
              {value}
            </p>
            <p className="mt-4 text-xs text-muted-foreground">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
export function HealthOverviewSkeleton() {
  return (
    <div className="stats-grid" aria-label="Loading health overview">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="panel h-40 animate-pulse" />
      ))}
    </div>
  );
}
