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
import type { HealthOverview, Member } from "@/types";

const emptyOverview: HealthOverview = {
  records: 0,
  medicines: 0,
  allergies: 0,
  recentActivity: [],
};

export default function DashboardPage() {
  const [member, setMember] = useState<Member | null>(getMember());
  const [overview, setOverview] = useState<HealthOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const [memberData, overviewData] = await Promise.all([
          api<Member>("/members/me"),
          api<HealthOverview>("/health/overview"),
        ]);

        if (cancelled) return;

        setMember((current) =>
          current ? { ...current, ...memberData } : memberData,
        );

        setOverview(overviewData);
      } catch {
        if (!cancelled) {
          setError("We couldn't load your health overview. Please try again.");
        }
      }
    };

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = member?.fullName?.split(" ")[0] || "there";

  return (
    <>
      <div className="mb-10">
        <p className="eyebrow">Wednesday, September 4, 2026</p>

        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          Good morning, {firstName}.
        </h1>

        <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
          Your MayaHealth, thoughtfully organized in one secure place.
        </p>
      </div>

      {member ? <MayaIdCard member={member} /> : <MayaIdSkeleton />}

      <div className="mt-10">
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

      <div className="mt-10">
        {overview ? (
          <RecentActivity
            activities={overview.recentActivity || emptyOverview.recentActivity}
          />
        ) : (
          <div
            className="panel h-64 animate-pulse"
            aria-label="Loading recent health activity"
          />
        )}
      </div>
    </>
  );
}
