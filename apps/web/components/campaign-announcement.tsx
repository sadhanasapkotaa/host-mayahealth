"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import type { CampaignOffer } from "@mayahealth/types/campaign";
import { useLanguage } from "@/components/language/language-provider";
import { api } from "@/lib/api/client";

export function CampaignAnnouncement() {
  const { language, localize: t } = useLanguage();
  const [offer, setOffer] = useState<CampaignOffer>();

  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      if (document.visibilityState !== "visible") return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void api<CampaignOffer[]>("/members/me/offers", { signal: controller.signal, cache: "no-store" })
        .then(([first]) => {
          if (!controller.signal.aborted) setOffer(first);
        })
        .catch(() => {
          if (!controller.signal.aborted) setOffer(undefined);
        });
    }

    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      request?.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (!offer) return null;

  return (
    <aside className="mb-6" aria-label={t("common:campaign_offers")}>
      <Link href="/rewards#campaign-offers"
        className="flex flex-wrap items-center gap-4 rounded-2xl bg-primary p-4 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:p-5">
        <span className="shrink-0 rounded-xl bg-secondary p-3 text-secondary-foreground">
          <Gift className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{t("common:campaign_offers")}</span>
          <span className="block text-lg font-semibold wrap-break-word">{offer.title[language]}</span>
        </span>
        <span className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">
          {t("common:view_campaign_offers")} <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </aside>
  );
}
