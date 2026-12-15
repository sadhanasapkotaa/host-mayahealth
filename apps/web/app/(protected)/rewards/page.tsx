"use client";

import { useEffect, useState } from "react";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import type { CampaignOffer } from "@mayahealth/types/campaign";
import { api } from "@/lib/api/client";
import type { Rewards } from "@mayahealth/types/customer";

const sectionLabels = {
  identity: "common:points_section_identity",
  dateOfBirth: "common:points_section_date_of_birth",
  address: "common:points_section_address",
  bloodGroup: "common:points_section_blood_group",
  allergies: "common:points_section_allergies",
};

export default function RewardPage() {
  const [summary, setSummary] = useState<Rewards | null>(null);
  const { language } = useLanguage();
  const [offers, setOffers] = useState<CampaignOffer[]>([]);
  const [offerError, setOfferError] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    api<CampaignOffer[]>("/members/me/offers")
      .then((rows) => {
        if (active) {
          setOffers(rows);
          setOfferError(false);
        }
      })
      .catch(() => {
        if (active) {
          setOffers([]);
          setOfferError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [reload]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  async function loadRewards() {
    try {
      setSummary(await api<Rewards>("/health/rewards"));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    void api<Rewards>("/health/rewards")
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">
        <LocalizedValue value="common:maya_points" />
      </h1>
      {offerError && (
        <p role="alert">
          <LocalizedValue value="common:retry_error" />
        </p>
      )}
      {offers.map((offer) => (
        <article className="panel p-5" key={offer.id}>
          <h2 className="text-xl font-semibold">{offer.title[language]}</h2>
          <p>{offer.terms[language]}</p>
          {offer.voucherOffer && (
            <p>
              <LocalizedValue value="common:voucher_offer" />
            </p>
          )}
          {offer.voucherRestrictions?.map((scope, index) => (
            <div key={index} className="mt-2 text-sm">
              {scope.requiresMembership && (
                <p>
                  {scope.organizationGroups
                    .map((group) => group.join(" / "))
                    .join(" + ") || (
                    <LocalizedValue value="common:voucher_membership" />
                  )}
                </p>
              )}
              {scope.pharmacyIds.length > 0 && (
                <p>
                  <LocalizedValue value="common:voucher_pharmacies" /> ·{" "}
                  {scope.pharmacyIds.join(", ")}
                </p>
              )}
              <p>
                <LocalizedValue value="common:voucher_uses" /> ·{" "}
                {scope.maxUsesPerMember ?? (
                  <LocalizedValue value="common:voucher_unlimited" />
                )}
              </p>
            </div>
          ))}
          <p>
            {offer.earning.from} – {offer.earning.through}
          </p>
          <p>{offer.pharmacyIds.join(", ")}</p>
        </article>
      ))}
      <p className="text-muted-foreground">
        <LocalizedValue value="common:points_conversion" />
      </p>
      <button
        className="self-start rounded-lg border px-4 py-2"
        onClick={() => {
          setReload((v) => v + 1);
          setLoading(true);
          setFailed(false);
          void loadRewards();
        }}
        disabled={loading}
      >
        <LocalizedValue value="common:refresh" />
      </button>
      {failed && (
        <p role="alert">
          <LocalizedValue value="common:retry_error" />
        </p>
      )}
      {loading && !summary && (
        <p role="status">
          <LocalizedValue value="common:loading" />
        </p>
      )}
      {summary && (
        <>
          <section className="grid gap-4 sm:grid-cols-4">
            {(
              [
                ["common:points_available", summary.available],
                ["common:points_pending", summary.pending],
                ...(summary.held !== undefined
                  ? [["common:wallet_hold", summary.held]]
                  : []),
                ...(summary.outstandingRecovery !== undefined
                  ? [["common:wallet_recovery", summary.outstandingRecovery]]
                  : []),
                ["common:points_redeemed", summary.redeemed],
                ["common:points_expired", summary.expired],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl border p-5">
                <p className="text-sm text-muted-foreground">
                  <LocalizedValue value={label} />
                </p>
                <p className="mt-2 text-3xl font-semibold">{value}</p>
              </div>
            ))}
          </section>
          <section className="rounded-xl border p-5">
            <h2 className="font-semibold">
              <LocalizedValue value="common:points_next_expiry" />
            </h2>
            <p className="mt-2">
              {summary.nextExpiry ? (
                <>
                  {summary.nextExpiry.points} ·{" "}
                  {new Date(summary.nextExpiry.expiresAt).toLocaleDateString()}
                </>
              ) : (
                <LocalizedValue value="common:points_no_expiry" />
              )}
            </p>
          </section>
          <section className="rounded-xl border p-5">
            <h2 className="font-semibold">
              <LocalizedValue value="common:points_earning_rules" />
            </h2>
            <p className="mt-2">
              <LocalizedValue value="common:points_health_check_rule" />
            </p>
            <p className="mt-2">
              <LocalizedValue value="common:points_profile_rule" />
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              <LocalizedValue value="common:points_rules_conditions" />
            </p>
            <ul className="mt-4 space-y-2">
              {summary.profileSections.map((item) => (
                <li key={item.section} className="flex justify-between gap-4">
                  <LocalizedValue value={sectionLabels[item.section]} />
                  <LocalizedValue
                    value={
                      item.rewarded
                        ? "common:points_section_rewarded"
                        : item.completed
                          ? "common:points_section_complete"
                          : "common:points_section_incomplete"
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="text-xl font-semibold">
              <LocalizedValue value="common:points_history" />
            </h2>
            {summary.activities.length === 0 && (
              <p className="mt-3">
                <LocalizedValue value="common:empty" />
              </p>
            )}
            <ul className="mt-3 divide-y rounded-xl border">
              {summary.activities.map((activity) => (
                <li
                  key={activity._id}
                  className="flex justify-between gap-4 p-4"
                >
                  <div>
                    <p className="font-medium">
                      <LocalizedValue value={activity.title} />
                    </p>
                    {activity.profileSection && (
                      <p className="text-sm">
                        <LocalizedValue
                          value={sectionLabels[activity.profileSection]}
                        />
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground">
                      <LocalizedValue value={activity.description} />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(activity.createdAt).toLocaleDateString()}
                      {activity.pharmacyId ? ` · ${activity.pharmacyId}` : ""}
                    </p>
                    <p className="text-sm">
                      <LocalizedValue
                        value={`common:points_${activity.state}`}
                      />
                    </p>
                    {activity.expiresAt && (
                      <p className="text-sm text-muted-foreground">
                        <LocalizedValue value="common:points_expiry_date" /> ·{" "}
                        {new Date(activity.expiresAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold">
                    {activity.points > 0 ? "+" : ""}
                    {activity.points}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
