import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { isAxiosError } from "axios";
import { api } from "@/lib/api/client";
import { Action } from "@/components/ui";
import { PortalPage } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { useCustomerSession } from "@/lib/session-store";

export default function CampaignLink() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const member = useCustomerSession((state) => state.user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const valid = typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
  const signIn = async () => {
    const { data } = await api.post<{ token: string }>("/campaign-links/handoff", { token });
    router.push({ pathname: "/(auth)/login", params: { campaignToken: data.token } });
  };
  async function claim() {
    setBusy(true);
    setError(false);
    try {
      if (!member) return await signIn();
      await api.post("/members/me/campaign-links/claim", { token, channel: "app" });
      router.replace("/(app)/more/rewards");
    } catch (cause) {
      if (member && isAxiosError(cause) && cause.response?.status === 401)
        await signIn().catch(() => setError(true));
      else setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <PortalPage title="common:campaign_link">
      {valid && <Action label="common:campaign_claim" disabled={busy} onPress={() => void claim()} />}
      {(!valid || error) && <Text>{"common:campaign_link_unavailable"}</Text>}
    </PortalPage>
  );
}
