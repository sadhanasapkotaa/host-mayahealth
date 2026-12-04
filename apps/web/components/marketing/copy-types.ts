export type SiteDestination = { label: string; href: string };

export type ContentSection = {
  heading: string;
  text?: string;
  items?: string[];
  ordered?: boolean;
  links?: SiteDestination[];
  safety?: boolean;
};

export type MarketingPage = {
  path: string;
  label: string;
  title: string;
  description: string;
  keywords: string;
  heading: string;
  intro: string;
  cta: SiteDestination;
  sections: ContentSection[];
  faqs?: { question: string; answer: string }[];
  reviewNotes?: string[];
};

