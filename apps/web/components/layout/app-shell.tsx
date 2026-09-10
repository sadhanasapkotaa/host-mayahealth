"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import { useLanguage } from "@/components/language/language-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, UserRound } from "lucide-react";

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
  const { language, setLanguage } = useLanguage();

  const initials =
    member?.fullName
      ?.split(" ")
      .map((x) => x[0])
      .join("")
      .slice(0, 2) || "MH";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* =========================
          TOP NAVBAR
      ========================== */}
      <header className="topbar sticky top-0 z-50 shrink-0">
        <Link href="/dashboard" className="flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>

          <span className="font-serif text-xl">MayaHealth</span>
        </Link>

        <div className="topbar-actions">
          <div
            className="language-toggle"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              className={
                language === "en"
                  ? "font-semibold text-primary"
                  : "text-muted-foreground"
              }
              onClick={() => setLanguage("en")}
              aria-pressed={language === "en"}
            >
              EN
            </button>

            <button
              type="button"
              className={
                language === "ne"
                  ? "font-semibold text-primary"
                  : "text-muted-foreground"
              }
              onClick={() => setLanguage("ne")}
              aria-pressed={language === "ne"}
            >
              नेपाली
            </button>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="profile-button relative "
                  aria-label="Open profile menu"
                />
              }
            >
              <span className="avatar">{initials}</span>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="] bg-white min-w-44">
              <DropdownMenuItem onClick={() => router.push("/profile")}>
                <UserRound />
                Profile
              </DropdownMenuItem>

              <DropdownMenuItem
                variant="destructive"
                onClick={async () => {
                  await logout();
                  router.push("/login");
                }}
              >
                <LogOut />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* =========================
          APP BODY
      ========================== */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1">
        {/* =========================
            SIDEBAR
        ========================== */}
        <aside className="care-sidebar hidden shrink-0 overflow-y-auto lg:block">
          <p className="eyebrow mb-5">Your care space</p>

          <nav className="flex flex-col gap-1">
            {items.map(([slug, label]) => (
              <Link
                key={slug}
                href={`/${slug}`}
                className={`nav-item ${
                  path.startsWith(`/${slug}`) ? "nav-item-active" : ""
                }`}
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

            <Link
              href="/support"
              className="mt-4 inline-block text-sm font-semibold text-primary"
            >
              Contact support →
            </Link>
          </div>
        </aside>

        {/* =========================
            ONLY SCROLLABLE AREA
        ========================== */}
        <main className="min-w-0 flex-1 overflow-y-auto px-5 py-8 pb-24 lg:px-10 lg:py-14">
          {children}
        </main>
      </div>
    </div>
  );
}
