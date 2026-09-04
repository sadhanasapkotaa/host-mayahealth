import Link from "next/link";
import type { HealthActivityItem } from "@/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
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
      className="panel p-6 sm:p-8"
      aria-labelledby="recent-activity-title"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your timeline</p>
          <h2 id="recent-activity-title" className="mt-2 font-serif text-2xl">
            Recent health activity
          </h2>
        </div>
        <Link
          href="/records"
          className="hidden text-sm font-semibold text-primary hover:opacity-70 sm:block"
        >
          View medical records <span aria-hidden="true">→</span>
        </Link>
      </div>
      {activities.length ? (
        <div className="mt-6 flex flex-col gap-1">
          {activities.map((activity) => (
            <div
              key={activity._id}
              className="flex items-center justify-between gap-4 border-t border-border py-4"
            >
              <div>
                <h3 className="font-medium">{activity.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {activity.type}
                </p>
              </div>
              <time
                dateTime={activity.recordDate}
                className="shrink-0 text-right text-xs text-muted-foreground"
              >
                {formatDate(activity.recordDate)}
              </time>
            </div>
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
      <Link
        href="/records"
        className="mt-6 inline-flex text-sm font-semibold text-primary hover:opacity-70 sm:hidden"
      >
        View medical records <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
