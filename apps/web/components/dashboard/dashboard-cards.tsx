import Link from "next/link";
import { FiArrowUpRight, FiPlus } from "react-icons/fi";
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
  const upcomingMedications = medications.slice(0, 2);

  return (
    <div className="dashboard-lower-grid">
      <section className="panel visits-card" aria-labelledby="taking-now-title">
        <div className="card-heading">
          <div>
            <p className="eyebrow">Medication</p>
            <h2 id="taking-now-title" className="font-serif text-2xl">
              Taking now
            </h2>
          </div>
          <Link
            href="/medications"
            className="text-sm font-semibold text-primary"
          >
            View all <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="medication-list">
          {upcomingMedications.length ? (
            upcomingMedications.map((medication) => (
              <div className="medicine-row" key={String(medication._id)}>
                <div>
                  <p className="font-medium">{medication.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[medication.dosage, medication.frequency]
                      .filter(Boolean)
                      .join(" · ") || "No dosage details"}
                  </p>
                </div>
                <span
                  className={
                    medication.status === "active"
                      ? "text-xs text-muted-foreground"
                      : "medicine-alert"
                  }
                >
                  {medication.status === "active" ? "Ongoing" : "Inactive"}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No medications added yet.
            </p>
          )}
        </div>
      </section>
      <section className="panel loyalty-card" aria-labelledby="loyalty-title">
        <div className="loyalty-top">
          <p className="eyebrow">Loyalty</p>
          <h2 id="loyalty-title" className="mt-2 font-serif text-2xl">
            Silver member
          </h2>
        </div>
        <div className="loyalty-body">
          <div className="progress-track">
            <span />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            660 points to Gold — where your partner discount rises to 20%.
          </p>
        </div>
      </section>
      <section className="panel family-card" aria-labelledby="family-title">
        <p className="eyebrow">Family</p>
        <h2 id="family-title" className="mt-2 font-serif text-2xl">
          {family.length} linked member{family.length === 1 ? "" : "s"}
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          {family.length
            ? `Linked: ${family.map((member) => member.fullName).join(", ")}`
            : "You haven't linked any family members yet."}
        </p>
        <div className="member-bubbles">
          {family.map((member) => (
            <span key={String(member._id)}>
              {member.fullName.charAt(0).toUpperCase()}
            </span>
          ))}
          <button type="button" aria-label="Link another family member">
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
        Your health information is encrypted and private. MayaHealth never
        shares your data without your consent.
      </p>
      {/* <Link href="/settings">
        Privacy & trust <span aria-hidden="true">→</span>
      </Link> */}
    </footer>
  );
}
