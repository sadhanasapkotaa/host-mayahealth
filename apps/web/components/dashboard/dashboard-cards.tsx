"use client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import Link from "next/link";
import { FiPlus } from "react-icons/fi";
import type { HealthOverview } from "@/types";

type Medication = HealthOverview["medications"][number];
type FamilyMember = HealthOverview["family"][number];

export function DashboardCards({
  medications,
  family,
}: {
  medications: Medication[];
  family: FamilyMember[];
}) {
  const { localize } = useLanguage();
  const upcomingMedications = medications.slice(0, 2);

  return (
    <div className="dashboard-lower-grid">
      <section className="panel visits-card" aria-labelledby="taking-now-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">
              <LocalizedValue value="web-dashboard-cards:medication_36da83" />
            </p>
            <h2 id="taking-now-title" className="font-sans text-2xl">
              <LocalizedValue value="web-dashboard-cards:taking_now_fdfb4a" />
            </h2>
          </div>
          <Link
            href="/medications"
            className="text-sm font-semibold text-primary"
          >
            <LocalizedValue value="web-dashboard-cards:view_all_931e1a" />
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="medication-list">
          <LocalizedValue
            value={
              upcomingMedications.length ? (
                upcomingMedications.map((medication) => (
                  <div className="medicine-row" key={String(medication._id)}>
                    <div>
                      <p className="font-medium">
                        <LocalizedValue value={medication.name} />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <LocalizedValue
                          value={
                            [medication.dosage, medication.frequency]
                              .filter(Boolean)
                              .join(" · ") ||
                            "web-dashboard-cards:no_dosage_details_b2c858"
                          }
                        />
                      </p>
                    </div>
                    <span
                      className={
                        medication.status === "active"
                          ? "text-xs text-muted-foreground"
                          : "medicine-alert"
                      }
                    >
                      <LocalizedValue
                        value={
                          medication.status === "active"
                            ? "web-dashboard-cards:ongoing_2e0254"
                            : "common:inactive"
                        }
                      />
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  <LocalizedValue value="web-dashboard-cards:no_medications_added_yet_ee0208" />
                </p>
              )
            }
          />
        </div>
      </section>
      <section className="panel loyalty-card" aria-labelledby="loyalty-title">
        <div className="loyalty-top">
          <h2 id="loyalty-title" className="mt-2 font-sans text-2xl">
            <LocalizedValue value="common:maya_points" />
          </h2>
        </div>
        <div className="loyalty-body">
          <p className="text-sm">
            <LocalizedValue value="common:points_conversion" />
          </p>
          <Link
            href="/rewards"
            className="mt-3 inline-block text-sm font-semibold text-primary"
          >
            <LocalizedValue value="common:points_history" />
          </Link>
        </div>
      </section>
      <section className="panel family-card" aria-labelledby="family-title">
        <p className="eyebrow">
          <LocalizedValue value="web-dashboard-cards:family_4efb6c" />
        </p>
        <h2 id="family-title" className="mt-2 font-sans text-2xl">
          <LocalizedValue
            value={uiMessage(
              "web-dashboard-cards:value_linked_membervalue_22ca78",
              { count: family.length },
            )}
          />
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          <LocalizedValue
            value={
              family.length
                ? uiMessage("web-dashboard-cards:linked_value_abb6e7", {
                    v0: family.map((member) => member.fullName).join(", "),
                  })
                : "web-dashboard-cards:you_haven_t_linked_any_family_members_yet_d40844"
            }
          />
        </p>
        <div className="member-bubbles">
          <LocalizedValue
            value={family.map((member) => (
              <span key={String(member._id)}>
                <LocalizedValue
                  value={member.fullName.charAt(0).toUpperCase()}
                />
              </span>
            ))}
          />
          <button
            type="button"
            aria-label={localize(
              "web-dashboard-cards:link_another_family_member_d5ebfb",
            )}
          >
            <FiPlus aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}

export function TrustFooter() {
  return (
    <footer className="trust-footer">
      <span className="trust-lock" aria-hidden="true">
        ✓
      </span>
      <p>
        <LocalizedValue value="web-dashboard-cards:your_health_information_is_encrypted_and_private_mayahealth_never_16ebd9" />
      </p>
      {/* <Link href="/settings">
        Privacy & trust <span aria-hidden="true">→</span>
      </Link> */}
    </footer>
  );
}
