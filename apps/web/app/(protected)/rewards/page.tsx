"use client";

import { useEffect, useState } from "react";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import type { CampaignOffer } from "@mayahealth/types/campaign";
import { api } from "@/lib/api/client";
import type { Rewards } from "@mayahealth/types/customer";
import styles from "./campaign-offer.module.css";

const sectionLabels = {
  identity: "common:points_section_identity",
  dateOfBirth: "common:points_section_date_of_birth",
  address: "common:points_section_address",
  bloodGroup: "common:points_section_blood_group",
  allergies: "common:points_section_allergies",
};

function SpendPointsCard({ rows }: { rows: { minPaisa: number; maxPaisa: number; points: number }[] }) {
  const money = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 0 });
  return (
    <section className={styles.rewardCard}>
      <h3 className={styles.cardTitle}><LocalizedValue value="common:campaign_rate" /></h3>
      <table className={styles.rewardTable}>
        <thead><tr>
          <th scope="col"><LocalizedValue value="common:campaign_spend_limit" /></th>
          <th scope="col"><LocalizedValue value="common:campaign_points" /></th>
        </tr></thead>
        <tbody>{rows.map((row, index) => (
          <tr key={`${row.minPaisa}-${row.maxPaisa}-${index}`}>
            <td>NPR {money.format(row.minPaisa / 100)} – {money.format(row.maxPaisa / 100)}</td>
            <td>{row.points}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}

function CampaignRewards({ offer }: { offer: CampaignOffer }) {
  const rule = offer.rule;
  const uses = offer.voucherRestrictions?.map((scope) => scope.maxUsesPerMember);
  return (
    <div className={styles.rewardGrid}>
      {rule?.kind === "bands" && <SpendPointsCard rows={rule.bands} />}
      {rule?.kind === "band" && <SpendPointsCard rows={[rule]} />}
      {rule?.kind === "multiplier" && (
        <section className={styles.rewardCard}>
          <h3 className={styles.cardTitle}><LocalizedValue value="common:campaign_rate_multiplier" /></h3>
          <p className={styles.multiplier}>{rule.factor}×</p>
        </section>
      )}
      {rule?.kind === "grant" && (
        <section className={styles.rewardCard}>
          <h3 className={styles.cardTitle}><LocalizedValue value="common:campaign_fixed_points" /></h3>
          <p className={styles.multiplier}>{rule.points} <LocalizedValue value="common:campaign_points" /></p>
          {rule.maxAwardsPerMember && <p className={styles.note}>
            <LocalizedValue value="common:campaign_member_limit" />: {rule.maxAwardsPerMember}
          </p>}
        </section>
      )}
      {offer.voucherOffer && (
        <section className={styles.rewardCard}>
          <h3 className={styles.cardTitle}><LocalizedValue value="common:campaign_voucher_based" /></h3>
          {offer.voucherRestrictions?.map((scope, index) => <div className={styles.note} key={index}>
            {scope.requiresMembership && <p>{scope.organizationGroups.map((group) => group.join(" / ")).join(" + ") ||
              <LocalizedValue value="common:voucher_membership" />}</p>}
            {scope.pharmacyIds.length > 0 && <p>
              <LocalizedValue value="common:voucher_pharmacies" />: {scope.pharmacyIds.join(", ")}
            </p>}
          </div>)}
          {uses?.length ? uses.map((limit, index) => (
            <p className={styles.voucherValue} key={index}>
              {limit === null ? <LocalizedValue value="common:campaign_unlimited_uses" /> : limit ?? 1}
              <span className={styles.note}> <LocalizedValue value="common:campaign_uses_per_member" /></span>
            </p>
          )) : <p className={styles.note}><LocalizedValue value="common:campaign_voucher_details_at_checkout" /></p>}
        </section>
      )}
    </div>
  );
}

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
      <h1 className="scroll-mt-24 text-3xl font-semibold" id="campaign-offers">
        <LocalizedValue value="common:maya_points" />
      </h1>
      {offerError && (
        <p role="alert">
          <LocalizedValue value="common:retry_error" />
        </p>
      )}
      {offers.length > 0 && <h2 className="text-xl font-semibold"><LocalizedValue value="common:campaign_offers" /></h2>}
      {offers.map((offer) => (
        <article className={styles.offer} key={offer.id}>
          <header className={styles.offerHeader}>
            <div>
              <h2>{offer.title[language]}</h2>
              <p>{offer.terms[language]}</p>
            </div>
            <p className={styles.dateRange}>
              {offer.earning.from}{offer.earning.fromTime && ` · ${offer.earning.fromTime}`}
              {" – "}
              {offer.earning.through}{offer.earning.throughTime && ` · ${offer.earning.throughTime}`}
            </p>
          </header>
          <p className={styles.note}>
            <LocalizedValue value={offer.voucherOffer ? "common:campaign_use_voucher" :
              offer.rule?.kind === "grant" ? "common:campaign_use_grant" : "common:campaign_use_purchase"} />
          </p>
          {!offer.voucherOffer && offer.pharmacyIds.length > 0 && <p className={styles.note}>
            <LocalizedValue value="common:voucher_pharmacies" /> {offer.pharmacyIds.join(", ")}
          </p>}
          <CampaignRewards offer={offer} />
        </article>
      ))}      <p className="text-muted-foreground">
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
