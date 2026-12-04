import { ClipboardCheck, FileUp, HeartPulse, MapPin, PackageCheck, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { SiteActionLink, SiteCard, SiteHeading, SiteLink, SiteSubheading } from "./design-system";
import { home, stores } from "./content";
import { SiteShell } from "./site-shell";

const steps = [
  { icon: FileUp, title: "Send your prescription", copy: "Upload a clear photo of every page of your prescription." },
  { icon: ClipboardCheck, title: "A pharmacist checks it", copy: "Our pharmacist reviews your prescription and may contact you with a question." },
  { icon: PackageCheck, title: "Collect at your store", copy: "Your pharmacist prepares and packs your medicines. Collect and pay at your chosen store." },
];
const reasons = [
  ["Pharmacists who know your name", "Our pharmacists take time to listen, explain your medicines, and remember what matters to you."],
  ["Free health checks", "Blood pressure, pulse, oxygen level, weight and blood sugar, with a trained medical professional to explain your readings."],
  ["Fair, clear prices", "Fair and honest pricing on every visit. Your pharmacist explains the options and the price before you pay."],
  ["Your choice, always", "Choose your neighbourhood store and speak with your pharmacist about collection."],
];

export function HomePage() {
  return <SiteShell path="/">
    <section className="ph-hero"><div className="ph-width ph-hero-grid">
      <div className="ph-hero-copy"><p className="ph-kicker"><MapPin size={16}/> Maitidevi · Kamal Pokhari</p>
        <SiteHeading>{home.heading}</SiteHeading><p className="ph-lead">{home.intro}</p>
        <div className="ph-actions"><SiteActionLink href={home.cta.href}>{home.cta.label}</SiteActionLink><SiteLink href="/free-health-checks">Explore free health checks</SiteLink></div>
      </div>
      <div className="ph-art" role="img" aria-label="Illustration of a Maya Pharmacy collection bag">
        <div className="ph-art-ring"/><div className="ph-bag"><i className="ph-handle"/><div className="ph-bag-face"><BrandLogo className="ph-bag-logo"/><div className="ph-bag-stripe"/></div></div>
        <span className="ph-art-cross" aria-hidden="true">+</span>
      </div>
    </div></section>
    <section className="ph-band"><div className="ph-width">
      <SiteSubheading>Send your prescription in three simple steps</SiteSubheading>
      <div className="ph-step-grid">{steps.map(({ icon: Icon, title, copy }, index) => <SiteCard key={title}><span className="ph-icon"><Icon aria-hidden="true"/></span><h3>{index + 1}. {title}</h3><p>{copy}</p></SiteCard>)}</div>
    </div></section>
    <section className="ph-band ph-white"><div className="ph-width"><SiteSubheading>Why Maya</SiteSubheading>
      <div className="ph-reasons">{reasons.map(([title, copy]) => <div key={title}><h3>{title}</h3><p>{copy}</p></div>)}</div>
      <div className="ph-member"><ShieldCheck aria-hidden="true" size={48}/><div><h2>One Maya ID for you and your family</h2><p>You choose what your pharmacist remembers.</p></div><SiteLink href="/maya-id">Explore Maya ID</SiteLink></div>
    </div></section>
    <section className="ph-band"><div className="ph-width"><SiteSubheading>Find your Maya store</SiteSubheading>
      <p>Opening soon in Maitidevi and Kamal Pokhari, Kathmandu.</p>
      <div className="ph-stores">{stores.map(store => <SiteCard key={store.slug}><MapPin/><h3>{store.name}</h3><p>Kathmandu</p><SiteLink href={"/stores/" + store.slug}>View store details</SiteLink></SiteCard>)}</div>
      <div className="ph-small-feature"><HeartPulse/><SiteLink href="/services">Explore all pharmacy services</SiteLink></div>
    </div></section>
  </SiteShell>;
}
