"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, tokenStore } from "@/lib/api/client";

export function ClaimCampaign({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!/^[a-f0-9]{64}$/.test(token)) return <main className="p-6">Campaign link unavailable.</main>;
  async function claim(signIn = false) {
    setBusy(true);
    setError("");
    try {
      if (signIn || (!tokenStore.access && !tokenStore.refresh)) {
        const handoff = await api<{ token: string }>("/campaign-links/handoff", {
          method: "POST", body: JSON.stringify({ token }),
        });
        router.push(`/login?campaignToken=${handoff.token}`);
        return;
      }
      await api("/members/me/campaign-links/claim", {
        method: "POST", body: JSON.stringify({ token, channel: "web" }),
      });
      router.replace("/rewards");
    } catch {
      setError("This campaign link is unavailable for your account.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto grid max-w-md gap-4 p-6">
      <h1 className="text-xl font-semibold">Campaign link</h1>
      <button type="button" className="rounded border p-3" disabled={busy} onClick={() => void claim()}>
        Claim for my account
      </button>
      <a className="rounded border p-3" href={`mobile://campaign-link?token=${token}`}>Open in the app</a>
      <button type="button" disabled={busy} onClick={() => void claim(true)}>Sign in to a different account</button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
