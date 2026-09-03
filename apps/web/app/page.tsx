"use client";

import { useState } from "react";

const navItems = ["Overview", "MayaID", "My profile", "Security"];

export default function Home() {
  const [active, setActive] = useState("Overview");
  const [showId, setShowId] = useState(false);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <button className="flex items-center gap-3" onClick={() => setActive("Overview")} aria-label="Go to overview">
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span className="font-serif text-xl font-semibold tracking-tight">MayaHealth</span>
          </button>
          <div className="flex items-center gap-3">
            <button className="text-sm text-muted-foreground transition hover:text-foreground">Help center</button>
            <button className="avatar" aria-label="Open account menu">AK</button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col px-5 lg:flex-row lg:px-8">
        <aside className="hidden w-60 shrink-0 border-r border-border py-8 pr-8 lg:block">
          <p className="eyebrow mb-4">Your care space</p>
          <nav className="flex flex-col gap-1" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button key={item} onClick={() => setActive(item)} className={`nav-item ${active === item ? "nav-item-active" : ""}`}>
                <span className="nav-dot" aria-hidden="true" />{item}
              </button>
            ))}
          </nav>
          <div className="mt-16 rounded-2xl bg-secondary p-5">
            <p className="text-sm font-medium">Need a hand?</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Our care team is here when you need us.</p>
            <button className="mt-4 text-xs font-semibold text-primary">Contact support →</button>
          </div>
        </aside>

        <section className="min-w-0 flex-1 py-8 lg:pl-12 lg:py-12">
          <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Wednesday, September 3, 2026</p>
              <h1 className="mt-3 font-serif text-4xl leading-tight tracking-tight sm:text-5xl">Good morning, Alex.</h1>
              <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">Your health information, thoughtfully organized in one secure place.</p>
            </div>
            <button className="button-primary" onClick={() => setShowId(true)}>View my MayaID <span aria-hidden="true">↗</span></button>
          </div>

          <div className="grid gap-5 md:grid-cols-[1.35fr_1fr]">
            <article className="hero-card min-h-72 overflow-hidden p-7 sm:p-9">
              <div className="relative z-10 max-w-sm">
                <p className="eyebrow text-primary">Your digital identity</p>
                <h2 className="mt-5 font-serif text-3xl leading-tight tracking-tight">One identity.<br />A lifetime of care.</h2>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">Your MayaID connects your care journey securely wherever you go.</p>
                <button className="button-dark mt-7" onClick={() => setShowId(true)}>Open MayaID <span aria-hidden="true">→</span></button>
              </div>
              <div className="hero-orbit" aria-hidden="true"><div className="orbit-ring" /><div className="orbit-core">M</div></div>
            </article>
            <article className="panel flex flex-col justify-between p-7">
              <div className="flex items-start justify-between"><div><p className="eyebrow">Profile completeness</p><p className="mt-4 font-serif text-3xl">Getting started</p></div><span className="status-dot" aria-label="In progress" /></div>
              <div><div className="progress-track"><div className="progress-value" /></div><div className="mt-3 flex justify-between text-xs text-muted-foreground"><span>Keep your profile up to date</span><span>40%</span></div></div>
              <button className="button-quiet mt-6 self-start" onClick={() => setActive("My profile")}>Complete profile <span aria-hidden="true">→</span></button>
            </article>
          </div>

          <div className="mt-10 flex items-center justify-between"><div><p className="eyebrow">Quick access</p><h2 className="mt-2 font-serif text-2xl">Your account</h2></div><span className="text-xs text-muted-foreground">Everything in one place</span></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {[{title:"MayaID",copy:"Your secure health identity",action:"View identity",tab:"MayaID"},{title:"My profile",copy:"Personal details & preferences",action:"Manage profile",tab:"My profile"},{title:"Security",copy:"Password & account access",action:"Review security",tab:"Security"}].map((card) => <button key={card.title} onClick={() => setActive(card.tab)} className="panel account-card text-left"><span className="card-number">0{navItems.indexOf(card.tab) + 1}</span><h3 className="mt-12 font-serif text-xl">{card.title}</h3><p className="mt-2 min-h-10 text-sm leading-5 text-muted-foreground">{card.copy}</p><span className="mt-5 block text-sm font-semibold text-primary">{card.action} <span aria-hidden="true">→</span></span></button>)}
          </div>
          <p className="mt-16 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">MayaHealth keeps your information private and protected. Learn more about <button className="font-medium text-foreground underline underline-offset-4">how we protect your data</button>.</p>
        </section>
      </div>

      {showId && <div className="modal-backdrop" role="presentation" onClick={() => setShowId(false)}><div className="id-modal" role="dialog" aria-modal="true" aria-labelledby="mayaid-title" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setShowId(false)} aria-label="Close MayaID">×</button><p className="eyebrow text-primary">Your MayaID</p><h2 id="mayaid-title" className="mt-3 font-serif text-3xl">Ready when you are.</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Show this secure identity when checking in with a MayaHealth partner.</p><div className="qr-placeholder" aria-label="QR code for MayaID MH-2048-AX"><span>MH</span><small>MH-2048-AX</small></div><button className="button-primary w-full" onClick={() => setShowId(false)}>Done</button></div></div>}
    </main>
  );
}
