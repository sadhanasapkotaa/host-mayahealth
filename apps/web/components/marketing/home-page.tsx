"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { SiteActionLink } from "@/components/marketing/design-system";
import { Menu, X, ChevronDown, MapPin, ShieldCheck, Clock3, HeartPulse, ArrowUpRight } from "lucide-react";

const navGroups = [
  { title: "PRESCRIPTIONS", links: ["Upload a prescription", "Order on WhatsApp", "Collect in store", "Refill reminders"] },
  { title: "HEALTH CHECKS", links: ["Free blood sugar check", "Talk to a pharmacist"] },
  { title: "EVERYDAY CARE", links: ["Skin care", "Mother and baby", "Health devices"] },
  { title: "YOUR ACCOUNT", links: ["Maya ID and family", "Maya Family Profile", "Track an order", "Consent and data"] },
];

const footerGroups = [
  { title: "Services", links: ["Upload prescription", "Order on WhatsApp", "Free health checks", "Refill reminders", "Maya ID and family profile"] },
  { title: "Our stores", links: ["Maitidevi", "Kamal Pokhari"] },
  { title: "Help", links: ["Track an order", "FAQs", "Contact us", "Our pricing promise", "Pharmacist careers"] },
  { title: "Your data", links: ["Privacy notice", "Terms of use", "Consent and data", "Download my data"] },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="home-header">
      <div className="home-announcement"><span>NOTICE</span><p>Pharmacist-checked prescriptions · Medicines are collected in store</p></div>
      <div className="home-nav-wrap">
        <div className="home-nav">
          <Link href="/" aria-label="Maya Pharmacy home"><BrandLogo className="home-logo" /></Link>
          <nav className="desktop-nav" aria-label="Main navigation">
            <button className="nav-trigger" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>Prescriptions <ChevronDown size={16} /></button>
            <a href="#care">Health services</a><a href="#stores">Our stores</a><a href="#maya-id">Maya ID</a><a href="#help">Help</a>
          </nav>
          <div className="nav-actions"><a className="language-link" href="#language">नेपाली</a><Link className="login-link" href="/login">Log in</Link><SiteActionLink className="nav-cta" href="/login">Upload prescription</SiteActionLink></div>
          <button className="mobile-menu-button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        </div>
        {menuOpen && <div className="mega-menu">
          <div className="mega-columns">{navGroups.map((group) => <div key={group.title}><h2>{group.title}</h2>{group.links.map((item) => <a href={item.includes("store") ? "#stores" : item.includes("Maya ID") ? "#maya-id" : "#care"} key={item} onClick={() => setMenuOpen(false)}>{item}</a>)}</div>)}</div>
          <a className="mega-promo" href="#stores" onClick={() => setMenuOpen(false)}><span>PROMOTION</span><strong>Find your nearest Maya store</strong><span className="mega-promo-link">See store hours <ArrowUpRight size={15} /></span></a>
        </div>}
      </div>
      {menuOpen && <button className="menu-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    </header>
  );
}

function Footer() {
  return <footer className="home-footer" id="help">
    <div className="footer-promo"><span>PROMOTION</span><p>Join Maya ID and get refill reminders by SMS</p><SiteActionLink variant="secondary" href="/login">Create Maya ID</SiteActionLink></div>
    <div className="footer-main">
      <div className="footer-brand"><BrandLogo inverse className="footer-logo" /><p>Your pharmacist, ready before you arrive. Send your prescription, then collect it at your nearest Maya store.</p></div>
      {footerGroups.map((group) => <div className="footer-group" key={group.title}><h2>{group.title}</h2>{group.links.map((item) => <a key={item} href={item.includes("store") || ["Maitidevi", "Kamal Pokhari"].includes(item) ? "#stores" : item.includes("Maya ID") ? "#maya-id" : "#care"}>{item}</a>)}</div>)}
    </div>
    <div className="footer-trust"><span><HeartPulse size={17} /> Free checkups available</span><span><ShieldCheck size={17} /> A pharmacist checks every prescription</span><span><Clock3 size={17} /> Controlled medicines: counter only</span><span><ShieldCheck size={17} /> Your data stays yours</span></div>
    <div className="footer-legal"><p>© 2026 Maya Pharmacy Pvt. Ltd., a Maya Healthcare company. All rights reserved.<br />Medicines are dispensed only in store after being verified by a licensed pharmacist. Pharmacy licence and head pharmacist details are shown at each store.</p><a href="#language">EN&nbsp; | नेपाली</a></div>
  </footer>;
}

export function HomePage() {
  return <div className="marketing-site"><Header /><main>
    <section className="home-hero">
      <div className="hero-copy"><span className="hero-kicker"><MapPin size={15} /> MAITIDEVI · KAMAL POKHARI</span><h1>Your pharmacist,<br /><em>ready before you arrive.</em></h1><p>Send your prescription, then collect it at your nearest Maya store. A pharmacist checks every order before you arrive.</p><div className="hero-buttons"><SiteActionLink href="https://wa.me/?text=Hello%20Maya%20Pharmacy%2C%20I%27d%20like%20to%20place%20an%20order." target="_blank" rel="noreferrer">Order on WhatsApp</SiteActionLink><SiteActionLink variant="secondary" href="/login">Upload prescription</SiteActionLink></div><div className="hero-store-links"><a href="#stores">Store: Maitidevi</a><a href="#stores">Store: Kamal Pokhari</a></div></div>
      <div className="hero-art" aria-hidden="true"><div className="art-sun" /><div className="art-cross">+</div><div className="art-pill art-pill-one" /><div className="art-pill art-pill-two" /><div className="art-label"><span>CARE, MADE SIMPLE</span><strong>Maya Pharmacy</strong><small>Here for your health</small></div></div>
    </section>
    <section className="steps-section" id="care"><div className="section-intro"><span className="section-kicker">PRESCRIPTION CARE</span><h2>Three steps, no waiting at the counter</h2></div><div className="steps-grid"><article><span className="step-number">01</span><h3>Send your prescription</h3><p>Photo upload or WhatsApp. Pick the store closest to you.</p></article><article><span className="step-number">02</span><h3>Pharmacist checks it</h3><p>Stock, price and prescription reviewed. You get the outcome by WhatsApp or SMS.</p></article><article><span className="step-number">03</span><h3>Collect and pay in store</h3><p>Walk in, skip the queue, and pay at the counter.</p></article></div></section>
    <section className="maya-id-section" id="maya-id"><div className="maya-id-copy"><span className="section-kicker">YOUR HEALTH, TOGETHER</span><h2>Maya ID: one profile for your whole family</h2><p>Register with your phone number. Add parents and children, and choose refill reminders only if you want them.</p><SiteActionLink href="/login">Register for Maya ID</SiteActionLink></div><div className="consent-card"><div className="consent-icon"><ShieldCheck size={23} /></div><h3>Your choices stay yours</h3><p>Consent is asked separately for each purpose and can be withdrawn any time.</p><div className="phone-field"><span>Phone number</span><strong>+977&nbsp; [98XXXXXXXX]</strong></div></div></section>
    <section className="stores-section" id="stores"><div className="section-intro"><span className="section-kicker">COME BY</span><h2>Find your Maya store</h2></div><div className="store-grid"><article className="store-card"><div className="store-marker"><MapPin /></div><div><h3>Maitidevi</h3><p>Pharmacist support and prescription collection.</p></div><a href="#help" aria-label="Maitidevi store details"><ArrowUpRight /></a></article><article className="store-card"><div className="store-marker"><MapPin /></div><div><h3>Kamal Pokhari</h3><p>Pharmacist support and prescription collection.</p></div><a href="#help" aria-label="Kamal Pokhari store details"><ArrowUpRight /></a></article></div></section>
  </main><Footer /></div>;
}
