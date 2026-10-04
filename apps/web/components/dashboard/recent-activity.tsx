"use client";
import { message as uiMessage, formatDate as localizedDate, type AppLanguage } from "@mayahealth/i18n/core";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";
import Link from "next/link";
import type { HealthActivityItem } from "@/types";
function formatDate(value: string, language: AppLanguage) {
  return localizedDate(value, language, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function RecentActivity({
  activities,
}: {
  activities: HealthActivityItem[];
}) {
  const { language } = useLanguage();
  return (
    <section
      className="panel timeline-card"
      aria-labelledby="recent-activity-title"
    >
      <div className="card-heading">
        <div>
          <p className="eyebrow"><LocalizedValue value="web-recent-activity:your_care_history_e1cb2f" /></p>
          <h2 id="recent-activity-title" className="font-serif text-2xl">
            <LocalizedValue value="web-recent-activity:recent_visits_d94207" /></h2>
        </div>
        <Link href="/records" className="text-sm font-semibold text-primary">
          <LocalizedValue value="web-recent-activity:all_records_475181" /><span aria-hidden="true">→</span>
        </Link>
      </div>
      <LocalizedValue value={activities.length ? (
        <div className="timeline-list">
          <LocalizedValue value={activities.slice(0, 4).map((activity, index) => (
            <article className="timeline-item" key={activity._id}>
              <span className="timeline-dot" aria-hidden="true" />
              <div className="min-w-0">
                <div className="timeline-meta">
                  <h3 className="font-medium">
                    <LocalizedValue value={index === 0
                      ? "Civil Hospital"
                      : index === 1
                        ? "Norvic Lab"
                        : "Chetenya Dental"} />
                  </h3>
                  <span className="badge">
                    <LocalizedValue value={activity.type || "common:consultation"} />
                  </span>
                  <time dateTime={activity.recordDate}>
                    <LocalizedValue value={formatDate(activity.recordDate, language)} />
                  </time>
                </div>
                <p className="mt-2 text-sm text-muted-foreground"><LocalizedValue value={uiMessage("web-recent-activity:value_all_values_within_range_e25b7b", { v0: activity.title })} /></p>
                <p className="mt-2 text-xs text-muted-foreground"><LocalizedValue value={uiMessage("web-recent-activity:dr_value_value_93ccab", { v0: " ", v1: index === 0
                    ? "S. Adhikari"
                    : index === 1
                      ? "R. Karki"
                      : "P. Shrestha" })} /></p>
              </div>
            </article>
          ))} />
        </div>
      ) : (
        <div className="mt-7 rounded-xl bg-secondary p-5">
          <p className="font-medium"><LocalizedValue value="web-recent-activity:no_medical_records_yet_095292" /></p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-recent-activity:your_recent_care_activity_will_appear_here_when_you_add_your_firs_761ad2" /></p>
        </div>
      )} />
    </section>
  );
}
