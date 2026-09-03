"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { tokenStore } from "@/lib/api/client";
export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    if (!tokenStore.access && !tokenStore.refresh) router.replace("/login");
  }, [router]);
  if (
    typeof window !== "undefined" &&
    !tokenStore.access &&
    !tokenStore.refresh
  )
    return null;
  return <AppShell>{children}</AppShell>;
}
