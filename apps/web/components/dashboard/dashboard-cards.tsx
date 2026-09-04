import Link from "next/link";
import { FiArrowUpRight, FiPlus } from "react-icons/fi";

export function DashboardCards() {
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
          <div className="medicine-row">
            <div>
              <p className="font-medium">Amoxicillin 500mg</p>
              <p className="text-xs text-muted-foreground">
                1 tablet · 3× daily
              </p>
            </div>
            <span className="medicine-alert">4 days left</span>
          </div>
          <div className="medicine-row">
            <div>
              <p className="font-medium">Vitamin D3</p>
              <p className="text-xs text-muted-foreground">
                1 capsule · weekly
              </p>
            </div>
            <span className="text-xs text-muted-foreground">Ongoing</span>
          </div>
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
          3 linked members
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          You have view access to Aashish and Sunita, and full access to Riya
          (dependent).
        </p>
        <div className="member-bubbles">
          <span>A</span>
          <span>S</span>
          <span>R</span>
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
      <Link href="/settings">
        Privacy & trust <span aria-hidden="true">→</span>
      </Link>
    </footer>
  );
}
