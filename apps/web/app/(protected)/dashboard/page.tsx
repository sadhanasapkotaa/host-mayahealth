"use client";
import { useEffect, useState } from "react";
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
import {
  DashboardCards,
  TrustFooter,
} from "@/components/dashboard/dashboard-cards";
import type { HealthOverview, Member } from "@/types";
export default function DashboardPage() {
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
          setError("We couldn't load your health overview. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const firstName = member?.fullName?.split(" ")[0] || "there";
  return (
    <>
      <div className="dashboard-intro">
        <p className="eyebrow">Wednesday, September 4, 2026</p>
        <h1 className="mt-3 font-serif text-5xl tracking-tight text-balance">
          Good morning, {firstName}.
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
          Your MayaHealth, thoughtfully organized in one secure place.
        </p>
      </div>
      {member ? <MayaIdCard member={member} /> : <MayaIdSkeleton />}
      <div className="dashboard-section">
        {error ? (
          <div role="alert" className="panel p-6 text-sm text-destructive">
            {error}
          </div>
        ) : overview ? (
          <HealthOverviewCards overview={overview} />
        ) : (
          <HealthOverviewSkeleton />
        )}
      </div>
      {overview ? (
        <div className="dashboard-content-grid">
          <RecentActivity activities={overview.recentActivity || []} />
          <DashboardCards />
        </div>
      ) : (
        <div
          className="panel mt-8 h-64 animate-pulse"
          aria-label="Loading recent health activity"
        />
      )}
      <TrustFooter />
    </>
  );
}
