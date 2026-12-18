"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Award } from "lucide-react";
import { api } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import {
  MayaIdCard,
  MayaIdSkeleton,
} from "@/components/dashboard/maya-id-card";
import {
  HealthOverviewCards,
  HealthOverviewSkeleton,
} from "@/components/dashboard/health-overview";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { CampaignAnnouncement } from "@/components/campaign-announcement";
import {
  DashboardCards,
  TrustFooter,
} from "@/components/dashboard/dashboard-cards";
import type { HealthOverview, Member } from "@/types";
export default function DashboardPage() {
  const { localize } = useLanguage();
  const [member, setMember] = useState<Member | null>(getMember());
  const [overview, setOverview] = useState<HealthOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<Member>("/members/me"),
      api<HealthOverview>("/health/overview"),
    ])
      .then(([memberData, overviewData]) => {
        if (cancelled) return;
        setMember((current) =>
          current ? { ...current, ...memberData } : memberData,
        );
        setOverview(overviewData);
      })
      .catch(() => {
        if (!cancelled)
          setError("web-dashboard:we_couldn_t_load_your_health_overview_please_try_again_d8980e");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const firstName = member?.fullName?.split(" ")[0] || "common:friend";
  return (
    <>
      <div className="dashboard-intro flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><LocalizedValue value="web-dashboard:wednesday_september_4_2026_f12e8a" /></p>
          <h1 className="mt-3 font-sans text-5xl tracking-tight text-balance"><LocalizedValue value={uiMessage("web-dashboard:good_morning_value_5da530", { v0: firstName })} /></h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            <LocalizedValue value="web-dashboard:your_mayahealth_thoughtfully_organized_in_one_secure_place_71db70" /></p>
        </div>
        <Link
          href="/rewards"
          className="flex shrink-0 items-center gap-3 rounded-2xl border bg-card px-5 py-4"
        >
          <span className="rounded-full bg-secondary p-2 text-primary">
            <Award className="size-5" />
          </span>
          <span>
            <span className="block text-2xl font-semibold">
              <LocalizedValue value={overview?.rewardPoints} />
            </span>
            <span className="block text-xs text-muted-foreground">
              <LocalizedValue value="web-dashboard:reward_points_58f8d5" /></span>
          </span>
        </Link>
      </div>
      <CampaignAnnouncement />
      <LocalizedValue value={member ? <MayaIdCard member={member} /> : <MayaIdSkeleton />} />
      <div className="dashboard-section">
        <LocalizedValue value={error ? (
          <div role="alert" className="panel p-6 text-sm text-destructive">
            <LocalizedValue value={error} />
          </div>
        ) : overview ? (
          <HealthOverviewCards overview={overview} />
        ) : (
          <HealthOverviewSkeleton />
        )} />
      </div>
      <LocalizedValue value={overview ? (
        <div className="dashboard-content-grid">
          <RecentActivity activities={overview.recentActivity || []} />
          <DashboardCards
            medications={overview.medications}
            family={overview.family}
          />
        </div>
      ) : (
        <div
          className="panel mt-8 h-64 animate-pulse"
          aria-label={localize("web-dashboard:loading_recent_health_activity_c7c011")}
        />
      )} />
      <TrustFooter />
    </>
  );
}
