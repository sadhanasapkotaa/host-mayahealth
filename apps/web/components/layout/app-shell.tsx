"use client";
import { LocalizedValue } from "@/components/language/language-provider";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
import { useLanguage } from "@/components/language/language-provider";
import { BrandLogo } from "@/components/brand-logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, UserRound } from "lucide-react";

const items = [
  ["dashboard", "common:overview"],
  ["records", "web-app-shell:health_records_8061bb"],
  ["medications", "web-app-shell:medications_d917c7"],
  ["delivery", "delivery:title"],
  ["family", "web-app-shell:family_4efb6c"],
  ["rewards", "web-app-shell:rewards_2f4f4b"],
  ["ask-maya", "web-app-shell:ask_maya_0c5fdc"],
  ["settings", "web-app-shell:settings_c7f73b"],
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { localize } = useLanguage();
  const path = usePathname();
  const router = useRouter();
  const [member, setMember] = useState(() => getMember());
  useEffect(() => {
    const refresh = () => setMember(getMember());
    window.addEventListener("maya-profile-changed", refresh);
    window.addEventListener("maya-session-changed", refresh);
    return () => {
      window.removeEventListener("maya-profile-changed", refresh);
      window.removeEventListener("maya-session-changed", refresh);
    };
  }, []);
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
          <BrandLogo inverse compact />
        </Link>

        <div className="topbar-actions">
          <div
            className="language-toggle"
            role="group"
            aria-label={localize("web-app-shell:language_selection_4715fc")}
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
              <LocalizedValue value="common:englishShort" />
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
              <LocalizedValue value="common:nepali" />
            </button>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="profile-button relative "
                  aria-label={localize(
                    "web-app-shell:open_profile_menu_369758",
                  )}
                />
              }
            >
              <span className="avatar">
                <LocalizedValue value={initials} />
              </span>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="] bg-card min-w-44">
              <DropdownMenuItem onClick={() => router.push("/profile")}>
                <UserRound />
                <LocalizedValue value="web-app-shell:profile_ff4fc0" />
              </DropdownMenuItem>

              <DropdownMenuItem
                variant="destructive"
                onClick={async () => {
                  await logout();
                  router.push("/login");
                }}
              >
                <LogOut />
                <LocalizedValue value="web-app-shell:sign_out_dc1649" />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* =========================
          APP BODY
      ========================== */}
      <div className="flex min-h-0 w-full flex-1">
        {/* =========================
            SIDEBAR
        ========================== */}
        <aside className="care-sidebar hidden shrink-0 overflow-y-auto lg:block">
          <p className="eyebrow mb-5">
            <LocalizedValue value="web-app-shell:your_care_space_b284a6" />
          </p>

          <nav className="flex flex-col gap-1">
            <LocalizedValue
              value={items.map(([slug, label]) => (
                <Link
                  key={slug}
                  href={`/${slug}`}
                  className={`nav-item ${
                    path.startsWith(`/${slug}`) ? "nav-item-active" : ""
                  }`}
                >
                  <span className="nav-dot" aria-hidden="true" />
                  <LocalizedValue value={label} />
                </Link>
              ))}
            />
          </nav>

          <div className="support-card">
            <p className="font-sans text-lg">
              <LocalizedValue value="web-app-shell:need_a_hand_864a19" />
            </p>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              <LocalizedValue value="web-app-shell:our_care_team_answers_in_nepali_or_english_every_day_7am_9pm_9901f6" />
            </p>

            <Link
              href="/support"
              className="mt-4 inline-block text-sm font-semibold text-primary"
            >
              <LocalizedValue value="web-app-shell:contact_support_0b1384" />
            </Link>
          </div>
        </aside>

        {/* =========================
            ONLY SCROLLABLE AREA
        ========================== */}
        <main className="min-w-0 flex-1 overflow-y-auto px-5 py-8 pb-24 lg:px-10 lg:py-14">
          <LocalizedValue value={children} />
        </main>
      </div>
    </div>
  );
}
