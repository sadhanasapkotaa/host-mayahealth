"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api/client";
import { getMember } from "@/lib/auth/session";
const items = [
  ["dashboard", "Overview"],
  ["profile", "My profile"],
  ["settings", "Settings"],
];
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const member = getMember();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="font-serif text-xl font-semibold">MayaHealth</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:block">
              {member?.fullName}
            </span>
            <button
              className="avatar"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              aria-label="Sign out"
            >
              {member?.fullName
                ?.split(" ")
                .map((x) => x[0])
                .join("")
                .slice(0, 2) || "MH"}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <aside className="hidden w-60 shrink-0 border-r border-border px-5 py-8 lg:block">
          <p className="eyebrow mb-4">Your care space</p>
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
          <div className="mt-16 rounded-2xl bg-secondary p-5">
            <p className="text-sm font-medium">Need a hand?</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Our care team is here when you need us.
            </p>
            <button className="mt-4 text-xs font-semibold text-primary">
              Contact support →
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-5 py-8 pb-24 lg:px-12 lg:py-12">
          {children}
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-card px-3 py-2 lg:hidden">
        {items.map(([slug, label]) => (
          <Link
            key={slug}
            href={`/${slug}`}
            className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs ${path.startsWith(`/${slug}`) ? "font-semibold text-primary" : "text-muted-foreground"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
