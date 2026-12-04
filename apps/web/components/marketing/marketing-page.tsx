import { notFound } from "next/navigation";
import { SiteActionLink, SiteButton, SiteCard, SiteHeading, SiteLink, SiteSubheading } from "./design-system";
import type { ContentSection, MarketingPage } from "./copy-types";
import { needsLegalReview, editorialPreview } from "./publication";
import { ServiceForm } from "./service-form";
import { SiteShell } from "./site-shell";

function Section({ section, index }: { section: ContentSection; index: number }) {
  return <section id={section.heading === "How to apply" ? "apply" : undefined} className={section.safety ? "ph-block ph-safety" : "ph-block"} key={section.heading + index}>
    <h2>{section.heading}</h2>
    {section.text && <p>{section.text}</p>}
    {section.items && (section.ordered ? <ol>{section.items.map(item => <li key={item}>{item}</li>)}</ol>
      : <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>)}
    {section.links && <div className="ph-content-links">{section.links.map(link => <SiteLink href={link.href} key={link.href}>{link.label}</SiteLink>)}</div>}
  </section>;
}

function JsonLd({ page }: { page: MarketingPage }) {
  const data = page.faqs?.length ? {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: page.faqs.map(faq => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
  } : page.path.startsWith("/stores/") ? {
    "@context": "https://schema.org", "@type": "Pharmacy", name: page.heading,
    address: { "@type": "PostalAddress", addressLocality: "Kathmandu", addressCountry: "NP" },
  } : null;
  return data ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} /> : null;
}

export function MarketingPageView({ page }: { page: MarketingPage }) {
  if (needsLegalReview(page.path) && !editorialPreview) notFound();
  const isOverview = page.path === "/free-health-checks";
  const formKind = page.path === "/book-a-health-check" ? "booking"
    : page.path === "/upload-prescription" ? "upload"
    : page.path === "/track-order" ? "tracking"
    : page.path === "/contact" ? "contact"
    : page.path === "/refill-reminders" ? "reminder"
    : page.path === "/consent-and-data" ? "consent" : null;
  const formLabel = formKind === "booking" ? "Review booking details"
    : formKind === "upload" ? "Review files" : formKind === "tracking" ? "Check status"
    : formKind === "contact" ? "Review message" : formKind === "reminder" ? "Review reminder"
    : "Review permissions";
  return <SiteShell path={page.path}>
    <JsonLd page={page}/>
    <article className={isOverview ? "ph-page ph-overview" : "ph-page"}>
      <header className="ph-page-hero ph-width">
        <p className="ph-kicker">{page.label}</p><SiteHeading>{page.heading}</SiteHeading>
        {page.intro && <p className="ph-lead">{page.intro}</p>}
        {needsLegalReview(page.path) && <p className="ph-review-banner">Editorial preview. This page requires counsel approval before publication.</p>}
        {page.path === "/order-on-whatsapp"
          ? <><SiteButton disabled>{page.cta.label}</SiteButton><p className="ph-lead">WhatsApp ordering will open when Operations confirms the store number and opening hours.</p></>
          : <SiteActionLink href={page.cta.href}>{page.cta.label}</SiteActionLink>}
      </header>
      {page.path === "/stores" && <div className="ph-width ph-locations" id="locations">{page.sections[0].links?.map(location =>
        <SiteCard key={location.href}><h2>{location.label}</h2><p>Kathmandu · Opening soon</p><SiteLink href={location.href}>View store information</SiteLink></SiteCard>)}</div>}
      {isOverview && <div className="ph-width ph-check-list">{page.sections[0].links?.map((check, index) =>
        <SiteCard key={check.href}><span className="ph-icon">{index + 1}</span><h2>{check.label}</h2><SiteLink href={check.href}>About this check</SiteLink></SiteCard>)}</div>}
      <div className="ph-width ph-content">
        {formKind && <ServiceForm kind={formKind} label={formLabel} preview={editorialPreview}/>}
        {(page.path === "/stores" ? page.sections.slice(1) : page.sections).map((section, index) =>
          <Section section={section} index={index} key={section.heading + index}/>)}
        {page.faqs?.length ? <section className="ph-faqs"><SiteSubheading>Frequently asked questions</SiteSubheading>
          {page.faqs.map(({ question, answer }) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </section> : null}
        {page.path === "/about" && <p className="ph-closing">We would like to know you. Come in and say hello.</p>}
        {page.path === "/upload-prescription" && <div id="whatsapp" className="ph-extra-actions"><h2>General questions on WhatsApp</h2><p>Do not include prescription photos in a general WhatsApp message. Use the prescription flow above so a pharmacist can review it.</p></div>}
        {page.reviewNotes?.length && editorialPreview ? <aside className="ph-editor-notes"><h2>Editorial items to confirm</h2><ul>{page.reviewNotes.map(note => <li key={note}>{note}</li>)}</ul></aside> : null}
        <nav className="ph-related" aria-label="Related Maya Pharmacy pages">
          {page.path !== "/free-health-checks" && <SiteLink href="/free-health-checks">Free health checks</SiteLink>}
          {page.path !== "/stores" && <SiteLink href="/stores">Our stores</SiteLink>}
          {page.path !== "/faqs" && <SiteLink href="/faqs">Frequently asked questions</SiteLink>}
        </nav>
      </div>
    </article>
  </SiteShell>;
}
