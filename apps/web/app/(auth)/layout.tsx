"use client";
import { LocalizedValue } from "@/components/language/language-provider";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { tokenStore } from "@/lib/api/client";

export default function AuthLayout({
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

    if (tokenStore.access || tokenStore.refresh) {
      router.replace("/dashboard");
    }

    return () => clearTimeout(timer);
  }, [router]);

  if (!mounted) {
    return null;
  }

  if (tokenStore.access || tokenStore.refresh) {
    return null;
  }

  return <><LocalizedValue value={children} /></>;
}
