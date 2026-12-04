import { healthPages } from "./copy-health";
import { membershipPages } from "./copy-membership";
import { ordersPages } from "./copy-orders";
import type { MarketingPage } from "./copy-types";

export const home: MarketingPage = {
  path: "/", label: "Home", title: "Maya Pharmacy | Your neighbourhood pharmacy in Kathmandu",
  description: "Licensed pharmacists, free health checks and a pharmacy that remembers you. Visit Maya Pharmacy in Maitidevi and Kamal Pokhari, Kathmandu.",
  keywords: "pharmacy Kathmandu; Maya Pharmacy", heading: "A pharmacy that remembers you.",
  intro: "Friendly, licensed pharmacists. Free health checks. Honest prices. Right in your neighbourhood in Kathmandu.",
  cta: { label: "Upload your prescription", href: "/upload-prescription" }, sections: [],
};

export const stores = [
  { name: "Maitidevi", slug: "maitidevi" },
  { name: "Kamal Pokhari", slug: "kamal-pokhari" },
];
const storeLinks = stores.map(store => ({ label: store.name, href: "/stores/" + store.slug }));
const storeServices = [
  "Prescription dispensing by a licensed pharmacist",
  "Free health checks for blood pressure, pulse, oxygen level, weight and blood sugar",
  "Everyday health and wellness products",
  "Optional Maya ID sign-up and Maya Points",
];
const storePages: MarketingPage[] = stores.map(({ name, slug }) => ({
  path: "/stores/" + slug, label: name, title: "Maya Pharmacy " + name + " | Pharmacy & Health Checks",
  description: "Maya Pharmacy in " + name + ", Kathmandu: licensed pharmacists, free health checks and everyday health products. See address and hours.",
  keywords: name === "Maitidevi" ? "pharmacy Maitidevi; Maitidevi pharmacy health check" : "pharmacy Kamal Pokhari; Kamalpokhari pharmacy health check",
  heading: "Maya Pharmacy, " + name, intro: "Your neighbourhood pharmacy in " + name + ". Come in to speak with a pharmacist, collect your medicines, or have a free health check.",
  cta: { label: "Book a health check at " + name, href: "/book-a-health-check?store=" + slug },
  sections: [
    { heading: "Plan your visit", text: "Opening soon in " + name + ", Kathmandu. We will share the address, directions, opening hours and contact details here." },
    { heading: "Services here", items: storeServices, links: [{ label: "Explore the free health checks", href: "/free-health-checks" }] },
  ],
  reviewNotes: ["Operations to confirm the street address, landmark, map, parking, hours, phone, WhatsApp and opening date."],
}));
const storeIndex: MarketingPage = {
  path: "/stores", label: "Our stores", title: "Our Stores | Maya Pharmacy Maitidevi & Kamal Pokhari",
  description: "Visit Maya Pharmacy in Maitidevi or Kamal Pokhari, Kathmandu. Find addresses, opening hours and the services at each store.",
  keywords: "pharmacy Maitidevi; pharmacy Kamal Pokhari; pharmacy near me Kathmandu",
  heading: "Find a Maya Pharmacy near you", intro: "Two neighbourhood stores in Kathmandu, with more to come. Each has licensed pharmacists and free health checks.",
  cta: { label: "Find your store", href: "#locations" }, sections: [
    { heading: "Our neighbourhoods", links: storeLinks, text: "Maitidevi and Kamal Pokhari, Kathmandu. Opening soon." },
    { heading: "Every store offers", items: storeServices },
  ],
};
const services: MarketingPage = {
  path: "/services", label: "Services", title: "Pharmacy Services in Kathmandu | Maya Pharmacy",
  description: "Prescription dispensing, free health checks, refill reminders, WhatsApp orders and Maya ID at Maya Pharmacy, Kathmandu.",
  keywords: "pharmacy services Kathmandu; prescription dispensing; free health check",
  heading: "Everything we do for you", intro: "A pharmacy should do more than hand over medicines. Here is how we help.",
  cta: { label: "Book a health check", href: "/book-a-health-check" },
  sections: [
    { heading: "Prescription dispensing", text: "Your prescription is checked and your medicines prepared by a licensed pharmacist.", links: [{ label: "Upload your prescription", href: "/upload-prescription" }] },
    { heading: "Pharmacist advice", text: "Ask about how to take your medicines, storage, or what to ask your doctor. We do not diagnose.", links: [{ label: "Find your store", href: "/stores" }] },
    { heading: "Free health checks", text: "Blood pressure, pulse, oxygen level, weight and blood sugar.", links: [{ label: "Explore the five checks", href: "/free-health-checks" }] },
    { heading: "Refill reminders", text: "A gentle reminder before your regular medicines run out, if you ask for it.", links: [{ label: "Set a refill reminder", href: "/refill-reminders" }] },
    { heading: "Order on WhatsApp", text: "Everyday health and wellness items, collected from your store.", links: [{ label: "How to order", href: "/order-on-whatsapp" }] },
    { heading: "Maya ID and Maya Points", text: "Optional for shopping, and needed for free health checks and to earn points. We remember you, and thank you for coming back.", links: [{ label: "Explore Maya ID", href: "/maya-id" }, { label: "Maya Points", href: "/maya-points" }] },
    { heading: "Scope of care", text: "We do not offer online sales of prescription medicines, diagnosis or treatment." },
  ],
};
export const pages = [home, services, storeIndex, ...storePages, ...healthPages, ...membershipPages, ...ordersPages];
export const pageByPath = new Map(pages.map(page => [page.path, page]));

