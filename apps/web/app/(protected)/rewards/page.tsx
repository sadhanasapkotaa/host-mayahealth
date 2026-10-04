"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedValue } from "@/components/language/language-provider";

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
    title: "web-rewards:complete_your_profile_7a035d",
    description: "web-rewards:add_your_health_details_to_make_maya_more_useful_2d0ac5",
    points: 50,
    icon: UserRound,
  },
  {
    type: "family",
    title: "web-rewards:add_a_family_member_eb1cb7",
    description: "web-rewards:build_your_care_circle_and_support_the_people_you_love_3bff85",
    points: 50,
    icon: UsersRound,
  },
  {
    type: "hospital",
    title: "web-rewards:log_a_hospital_visit_808de8",
    description: "web-rewards:keep_your_care_history_complete_after_every_visit_b8e255",
    points: 100,
    icon: Hospital,
  },
  {
    type: "medication",
    title: "web-rewards:add_a_medication_ef7260",
    description: "web-rewards:keep_your_medication_list_current_for_safer_care_6b7dca",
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
        <p className="eyebrow"><LocalizedValue value="web-rewards:maya_rewards_173b58" /></p>
        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          <LocalizedValue value="web-rewards:your_healthy_actions_add_up_c6c80c" /></h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          <LocalizedValue value="web-rewards:earn_loyalty_points_for_staying_engaged_with_your_care_journey_su_379be9" /></p>
      </section>
      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="overflow-hidden rounded-2xl border border-primary/20 bg-primary text-primary-foreground">
          <div className="flex items-start justify-between p-6">
            <div>
              <p className="text-sm text-primary-foreground/75">
                <LocalizedValue value="web-rewards:current_loyalty_balance_358e82" /></p>

              <p className="mt-2 text-5xl font-semibold"><LocalizedValue value={summary?.points} /></p>

              <p className="mt-2 text-sm"><LocalizedValue value={uiMessage("web-rewards:value_tier_4b0fb5", { v0: summary?.tier ?? "common:starter" })} /></p>
            </div>

            <div className="rounded-full bg-primary-foreground/15 p-4">
              <Award className="size-8" />
            </div>
          </div>
          <div className="px-6 pb-6">
            <div className="flex justify-between text-sm">
              <span><LocalizedValue value={uiMessage("web-rewards:progress_to_value_4a253c", { v0: summary?.nextTier ?? "common:wellnessBuilder" })} /></span>
              <span><LocalizedValue value={uiMessage("web-rewards:value_points_f3a05b", { v0: summary?.nextTierAt ?? 100 })} /></span>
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
          <h2 className="text-lg font-semibold"><LocalizedValue value="web-rewards:how_to_earn_968c54" /></h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-rewards:points_are_linked_to_your_maya_id_and_saved_in_your_rewards_histo_878360" /></p>
          <span className="mt-4 inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-medium">
            <LocalizedValue value="web-rewards:secure_member_balance_57e22e" /></span>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold"><LocalizedValue value="web-rewards:ways_to_earn_points_b6c93e" /></h2>
          <p className="text-sm text-muted-foreground">
            <LocalizedValue value="web-rewards:points_are_added_automatically_when_you_complete_each_action_a80377" /></p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <LocalizedValue value={actions.map((action) => {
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
                    +<LocalizedValue value={action.points} />
                  </span>
                </div>
                <h3 className="mt-5 font-semibold"><LocalizedValue value={action.title} /></h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">
                  <LocalizedValue value={action.description} />
                </p>
                <p className="mt-5 border-t pt-4 text-xs font-medium text-muted-foreground">
                  <LocalizedValue value="web-rewards:automatically_awarded_ecf285" /></p>
              </div>
            );
          })} />
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold"><LocalizedValue value="web-rewards:recent_activity_72d561" /></h2>
        <div className="mt-4 overflow-hidden rounded-2xl border bg-card">
          <LocalizedValue value={summary?.activities?.length ? (
            summary.activities.map((activity) => (
              <div
                className="flex items-center justify-between border-b px-6 py-4 last:border-0"
                key={activity._id}
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 text-primary" />
                  <div>
                    <p className="font-medium"><LocalizedValue value={activity.title} /></p>
                    <p className="text-sm text-muted-foreground">
                      <LocalizedValue value={activity.description} />
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-primary">
                  +<LocalizedValue value={activity.points} />
                </span>
              </div>
            ))
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              <LocalizedValue value="web-rewards:your_earned_points_will_appear_here_03bc76" /></p>
          )} />
        </div>
      </section>
    </main>
  );
}
