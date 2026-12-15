"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useLanguage } from "@/components/language/language-provider";
import type { SiteDestination } from "./copy-types";

export type NavigationGroup = { name: string; links: SiteDestination[] };

export function SiteHeader({ groups, path }: { groups: NavigationGroup[]; path: string }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const desktop = useRef<HTMLButtonElement>(null);
  const mobile = useRef<HTMLButtonElement>(null);
  const { language, setLanguage } = useLanguage();
  useEffect(() => {
    if (!open) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        (mobile.current?.offsetWidth ? mobile : desktop).current?.focus();
      }
    }
    function outside(event: PointerEvent) {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  return <header className="ph-header" ref={panel}>
    <a className="ph-skip" href="#main-content">Skip to content</a>
    <div className="ph-notice">Opening soon in Maitidevi and Kamal Pokhari, Kathmandu !!!</div>
    <div className="ph-nav ph-width">
      <Link href="/" aria-label="Maya Pharmacy home"><BrandLogo className="ph-logo" /></Link>
      <nav aria-label="Main navigation" className="ph-nav-main">
        <button ref={desktop} type="button" aria-controls="ph-directory" aria-expanded={open} onClick={() => setOpen(!open)}>Explore <ChevronDown size={15}/></button>
        <Link href="/free-health-checks">Health checks</Link><Link href="/stores">Our stores</Link>
        <Link href="/maya-id">Maya ID</Link><Link href="/help">Help</Link>
      </nav>
      <div className="ph-nav-tools">
        <div className="ph-languages" aria-label="Language"><Globe size={16} aria-hidden="true"/>
          <button lang="en" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
          <button lang="ne" aria-pressed={language === "ne"} onClick={() => setLanguage("ne")}>नेपाली</button>
        </div>
        <Link href="/login" className="ph-login">Log in</Link>
        <button ref={mobile} type="button" className="ph-mobile-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="ph-directory" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      </div>
    </div>
    {language === "ne" && <p className="ph-language-note" lang="ne" role="status">नेपाली संस्करण सम्पादनपछि उपलब्ध हुनेछ। हाल यो पृष्ठ अंग्रेजीमा उपलब्ध छ।</p>}
    {open && <nav className="ph-directory" id="ph-directory" aria-label="Website directory"><div className="ph-width ph-groups">
      {groups.map(group => <div key={group.name}><strong>{group.name}</strong>{group.links.map(link =>
        <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined} onClick={() => setOpen(false)}>{link.label}</Link>)}</div>)}
      <Link className="ph-mobile-login" href="/login">Log in</Link>
    </div></nav>}
  </header>;
}

