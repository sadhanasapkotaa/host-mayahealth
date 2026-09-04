"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
const items = [
  ["dashboard", "Overview"],
  ["records", "Health records"],
  ["medications", "Medications"],
  ["family", "Family"],
  ["rewards", "Rewards"],
  ["ask-maya", "Ask Maya"],
  ["settings", "Settings"],
];
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const member = getMember();
  const initials =
    member?.fullName
      ?.split(" ")
      .map((x) => x[0])
      .join("")
      .slice(0, 2) || "MH";
  return (
    <div className="min-h-screen bg-background">
      <header className="topbar">
        <Link href="/dashboard" className="flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="font-serif text-xl">MayaHealth</span>
        </Link>
        <div className="topbar-actions">
          <div className="language-toggle">
            <span>EN</span>
            <span>नेपाली</span>
          </div>
          <button
            className="profile-button"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
            aria-label="Sign out"
          >
            <span className="avatar">{initials}</span>
          </button>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        <aside className="care-sidebar">
          <p className="eyebrow mb-5">Your care space</p>
          <nav className="flex flex-col gap-1">
            {items.map(([slug, label]) => (
              <Link
                key={slug}
                href={`/${slug}`}
                className={`nav-item ${path.startsWith(`/${slug}`) ? "nav-item-active" : ""}`}
              >
                <span className="nav-dot" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="support-card">
            <p className="font-serif text-lg">Need a hand?</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Our care team answers in Nepali or English, every day 7am–9pm.
            </p>
            <button
              type="button"
              className="mt-4 text-sm font-semibold text-primary"
            >
              Contact support →
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-5 py-8 pb-24 lg:px-10 lg:py-14">
          {children}
        </main>
      </div>
      {/* <nav className="mobile-nav lg:hidden">
        {items.slice(0, 4).map(([slug, label]) => (
          <Link
            key={slug}
            href={`/${slug}`}
            className={
              path.startsWith(`/${slug}`)
                ? "text-primary"
                : "text-muted-foreground"
            }
          >
            {label}
          </Link>
        ))}
      </nav> */}
    </div>
  );
}
