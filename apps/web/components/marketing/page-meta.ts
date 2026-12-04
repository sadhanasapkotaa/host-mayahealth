import type { Metadata } from "next";
import type { MarketingPage } from "./copy-types";
import { editorialPreview } from "./publication";

export function marketingMetadata(page: MarketingPage): Metadata {
  return {
    title: page.title,
    description: page.description,
    keywords: page.keywords.split(";").map(term => term.trim()),
    robots: editorialPreview ? { index: false, follow: false } : undefined,
  };
}

export function structuredData(page: MarketingPage) {
  if (page.faqs?.length) return {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: page.faqs.map(faq => ({
      "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
  if (page.path.startsWith("/stores/")) return {
    "@context": "https://schema.org", "@type": "Pharmacy",
    name: page.heading, url: page.path,
    address: { "@type": "PostalAddress", addressLocality: "Kathmandu", addressCountry: "NP" },
    areaServed: page.label,
  };
}

