import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { pageByPath } from "./content";
import { canShowPage } from "./publication";
import { SiteHeader } from "./site-navigation";
import "./pharmacy.css";

const sections = [
  { name: "Pharmacy services", paths: ["/services", "/upload-prescription", "/order-on-whatsapp", "/refill-reminders", "/track-order"] },
  { name: "Health checks", paths: ["/free-health-checks", "/book-a-health-check", ...[...pageByPath.keys()].filter(key => key.startsWith("/free-health-checks/"))] },
  { name: "Your pharmacy", paths: ["/stores", "/stores/maitidevi", "/stores/kamal-pokhari", "/about", "/careers", "/pricing-promise"] },
  { name: "Membership & help", paths: ["/maya-id", "/maya-points", "/help", "/faqs", "/contact", "/consent-and-data", "/privacy", "/terms"] },
];
const groups = sections.map(group => ({
  name: group.name,
  links: group.paths.filter(canShowPage).map(path => ({ label: pageByPath.get(path)!.label, href: path })),
}));

export function SiteShell({ path, children }: { path: string; children: ReactNode }) {
  return <div className="marketing-site pharmacy" lang="en">
    <SiteHeader path={path} groups={groups} />
    <main id="main-content">{children}</main>
    <footer className="ph-footer">
      <div className="ph-width">
        <div className="ph-footer-brand"><Link aria-label="Maya Pharmacy home" href="/"><BrandLogo inverse className="ph-logo"/></Link><p>Remembers You.</p></div>
        <nav className="ph-groups" aria-label="Footer navigation">{groups.map(group =>
          <div key={group.name}><h2>{group.name}</h2>{group.links.map(link =>
            <Link aria-current={link.href === path ? "page" : undefined} href={link.href} key={link.href}>{link.label}</Link>)}</div>)}
        </nav>
        <small>© 2026 Maya Pharmacy Pvt. Ltd.</small>
      </div>
    </footer>
  </div>;
}

