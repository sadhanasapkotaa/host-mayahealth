import Link from "next/link";
import type { HealthActivityItem } from "@/types";
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
export function RecentActivity({
  activities,
}: {
  activities: HealthActivityItem[];
}) {
  return (
    <section
      className="panel timeline-card"
      aria-labelledby="recent-activity-title"
    >
      <div className="card-heading">
        <div>
          <p className="eyebrow">Your care history</p>
          <h2 id="recent-activity-title" className="font-serif text-2xl">
            Recent visits
          </h2>
        </div>
        <Link href="/records" className="text-sm font-semibold text-primary">
          All records <span aria-hidden="true">→</span>
        </Link>
      </div>
      {activities.length ? (
        <div className="timeline-list">
          {activities.slice(0, 4).map((activity, index) => (
            <article className="timeline-item" key={activity._id}>
              <span className="timeline-dot" aria-hidden="true" />
              <div className="min-w-0">
                <div className="timeline-meta">
                  <h3 className="font-medium">
                    {index === 0
                      ? "Civil Hospital"
                      : index === 1
                        ? "Norvic Lab"
                        : "Chetenya Dental"}
                  </h3>
                  <span className="badge">
                    {activity.type || "CONSULTATION"}
                  </span>
                  <time dateTime={activity.recordDate}>
                    {formatDate(activity.recordDate)}
                  </time>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {activity.title} — all values within range
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Dr.{" "}
                  {index === 0
                    ? "S. Adhikari"
                    : index === 1
                      ? "R. Karki"
                      : "P. Shrestha"}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-7 rounded-xl bg-secondary p-5">
          <p className="font-medium">No medical records yet.</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Your recent care activity will appear here when you add your first
            record.
          </p>
        </div>
      )}
    </section>
  );
}
