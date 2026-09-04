import type { HealthOverview } from "@/types";

const metrics = [
  ["records", "Medical records", "Your care history"],
  ["medicines", "Medicines", "Current medications"],
  ["allergies", "Allergies", "Known sensitivities"],
] as const;

export function HealthOverviewCards({
  overview,
}: {
  overview: HealthOverview;
}) {
  return (
    <section aria-labelledby="health-overview-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">At a glance</p>
          <h2 id="health-overview-title" className="mt-2 font-serif text-2xl">
            Health overview
          </h2>
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {metrics.map(([key, label, description]) => (
          <article key={key} className="panel p-6">
            <p className="text-sm font-medium">{label}</p>
            <p className="mt-5 font-serif text-5xl tracking-tight text-primary">
              {overview[key]}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function HealthOverviewSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-3"
      aria-label="Loading health overview"
    >
      {metrics.map(([key]) => (
        <div key={key} className="panel h-40 animate-pulse" />
      ))}
    </div>
  );
}
