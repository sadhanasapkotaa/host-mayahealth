"use client";

import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Hospital,
  Pill,
  UserRound,
  UsersRound,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { RewardSummary, RewardType } from "@/types";

const actions: {
  type: RewardType;
  title: string;
  description: string;
  points: number;
  icon: typeof Award;
}[] = [
  {
    type: "profile",
    title: "Complete your profile",
    description: "Add your health details to make Maya more useful.",
    points: 50,
    icon: UserRound,
  },
  {
    type: "family",
    title: "Add a family member",
    description: "Build your care circle and support the people you love.",
    points: 50,
    icon: UsersRound,
  },
  {
    type: "hospital",
    title: "Log a hospital visit",
    description: "Keep your care history complete after every visit.",
    points: 100,
    icon: Hospital,
  },
  {
    type: "medication",
    title: "Add a medication",
    description: "Keep your medication list current for safer care.",
    points: 5,
    icon: Pill,
  },
];

export default function RewardPage() {
  const [summary, setSummary] = useState<RewardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  async function loadRewards() {
    try {
      const data = await api<RewardSummary>("/health/rewards");

      console.log("1. API DATA:", data);
      console.log("2. API POINTS:", data.points);
      console.log("3. API TYPE:", typeof data.points);

      setSummary(data);

      console.log("4. AFTER SET:", data);
    } catch (err) {
      console.error("Failed to load rewards", err);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRewards();
  }, []);

  return (
    <main className="flex flex-col gap-8">
      <section>
        <p className="eyebrow">Maya Rewards</p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          Your healthy actions add up
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Earn loyalty points for staying engaged with your care journey,
          supporting family, and keeping your health record up to date.
        </p>
      </section>
      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="overflow-hidden rounded-2xl border border-primary/20 bg-primary text-primary-foreground">
          <div className="flex items-start justify-between p-6">
            <div>
              <p className="text-sm text-primary-foreground/75">
                Current loyalty balance
              </p>

              <p className="mt-2 text-5xl font-semibold">{summary?.points}</p>

              <p className="mt-2 text-sm">{summary?.tier ?? "Starter"} tier</p>
            </div>

            <div className="rounded-full bg-primary-foreground/15 p-4">
              <Award className="size-8" />
            </div>
          </div>
          <div className="px-6 pb-6">
            <div className="flex justify-between text-sm">
              <span>Progress to {summary?.nextTier ?? "Wellness Builder"}</span>
              <span>{summary?.nextTierAt ?? 100} points</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-primary-foreground/20">
              <div
                className="h-full rounded-full bg-primary-foreground"
                style={{
                  width: `${Math.min(100, ((summary?.points ?? 0) / (summary?.nextTierAt || 100)) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-6">
          <h2 className="text-lg font-semibold">How to earn</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Points are linked to your Maya ID and saved in your rewards history.
            Complete meaningful health actions to grow your loyalty balance.
          </p>
          <span className="mt-4 inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-medium">
            Secure member balance
          </span>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Ways to earn points</h2>
          <p className="text-sm text-muted-foreground">
            Points are added automatically when you complete each action.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <div
                className="flex flex-col rounded-2xl border bg-card p-5"
                key={action.type}
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-secondary p-3 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <span className="font-semibold text-primary">
                    +{action.points}
                  </span>
                </div>
                <h3 className="mt-5 font-semibold">{action.title}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">
                  {action.description}
                </p>
                <p className="mt-5 border-t pt-4 text-xs font-medium text-muted-foreground">
                  Automatically awarded
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Recent activity</h2>
        <div className="mt-4 overflow-hidden rounded-2xl border bg-card">
          {summary?.activities?.length ? (
            summary.activities.map((activity) => (
              <div
                className="flex items-center justify-between border-b px-6 py-4 last:border-0"
                key={activity._id}
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 text-primary" />
                  <div>
                    <p className="font-medium">{activity.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {activity.description}
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-primary">
                  +{activity.points}
                </span>
              </div>
            ))
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Your earned points will appear here.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
