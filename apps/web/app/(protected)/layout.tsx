"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { LanguageProvider } from "@/components/language/language-provider";
import { tokenStore } from "@/lib/api/client";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted(true);
    }, 0);

    if (!tokenStore.access && !tokenStore.refresh) {
      router.replace("/login");
    }

    return () => clearTimeout(timer);
  }, [router]);

  if (!mounted) {
    return null;
  }

  if (!tokenStore.access && !tokenStore.refresh) {
    return null;
  }

  return (
    <LanguageProvider>
      <AppShell>{children}</AppShell>
    </LanguageProvider>
  );
}
