# E10 · The web portal (Next.js)

> **Epic goal:** work in a Next.js App Router codebase (layouts, server vs client components, Tailwind tokens), fix a real responsive gap, and reason about browser session security.
>
> **CTO note:** the portal is often the first thing partners and investors open. It must work on a phone and be defensible in a security review.
>
> **Version warning:** this is Next.js 16.3. Read the docs bundled with the installed version at `apps/web/node_modules/next/dist/docs/` (start with `01-app/`), as [apps/web/AGENTS.md](../../apps/web/AGENTS.md) instructs. Older tutorials may not apply.

[← Board](README.md) · Previous: [E9](09-pharmacist-app.md) · Next: [E11 · Design and i18n](11-design-i18n.md)

**Run it:** `cd apps/web && pnpm dev`, open http://localhost:3000, sign in with the console code (MHL-205).

---

### MHL-1001 · Feature: mobile navigation for the web portal

`Story` · 3 pts · After: MHL-205 · Labels: nextjs, responsive, ui

**As** a customer on a phone browser, **I want** a menu to reach every page, **so that** I am not stuck on the dashboard.

**Predict first**
1. Which parts of this app run on the server, and which only in the browser?
2. Why does the protected layout render nothing until `mounted` is true?
3. Open the portal at 400 px width. How do you reach Delivery?

**1. App Router basics**
- *Learn:* in the App Router, folders are routes, `layout.tsx` wraps its subtree, route groups `(name)` organise without changing URLs, and components are **server components** unless marked `"use client"`. → bundled docs `01-app/` · [nextjs.org/docs/app](https://nextjs.org/docs/app)
- *Do:* read the root [layout.tsx](../../apps/web/app/layout.tsx#L40-L99) and find the server-only APIs it uses (`cookies()`, `headers()`).

**2. The client-side guard**
- *Learn:* `sessionStorage` exists only in the browser. Rendering protected content before the first client render would cause a hydration mismatch, or flash the page before redirecting.
- *Do:* read [(protected)/layout.tsx](../../apps/web/app/(protected)/layout.tsx).

**3. Build the menu**
- *Learn:* shadcn/ui components are copied into your repo (here `components/ui/`) and built on Base UI primitives, so you own and can edit them. → [shadcn/ui](https://ui.shadcn.com/docs) · [Base UI](https://base-ui.com/)
- *Do:* in [app-shell.tsx](../../apps/web/components/layout/app-shell.tsx), the sidebar is `hidden lg:block` (line 141). Add a menu button visible below `lg` (`lg:hidden`) that opens the existing [Sheet](../../apps/web/components/ui/sheet.tsx) with the same `items` and the support link. Close the sheet when a link is chosen.
- *Check:* at 400 px every page is reachable; keyboard focus is visible; from the repo root, `node scripts/check-theme.mjs apps/web` passes (no raw colours).

**Done when**
- [ ] Navigation works on phone widths and with the keyboard
- [ ] Three predictions answered

<details><summary>Senior's notes</summary>

- Server: the root layout (language from the cookie, metadata, fonts) and the `/` redirect. Everything with member data is a client component fetching in the browser.
- `mounted` avoids rendering protected UI on the server, where there are no tokens, and the mismatch with what the browser would render.
- Today, at 400 px you can only reach pages linked from the dashboard or the profile menu. That is the bug this ticket fixes.

</details>

---

### MHL-1002 · Browser sessions: threat model and ADR

`Spike` · 2 pts · After: MHL-402, MHL-1001 · Labels: security, adr

**CTO brief:** before an investor's security reviewer asks "where do you keep tokens in the browser, and why?", we should have a written answer.

**Predict first**
1. An XSS bug lets an attacker run JavaScript on the portal. What can they take today?
2. Does the portal need CSRF protection? Why or why not?

**1. Inventory**
- *Do:* read `tokenStore` in [client.ts](../../apps/web/lib/api/client.ts#L24-L50) and [session.ts](../../apps/web/lib/auth/session.ts). List every key stored and what it is worth to an attacker.

**2. Threats**
- *Learn:* `sessionStorage` is readable by any script on the page. **httpOnly cookies** are not readable by script but are sent automatically, which brings CSRF into scope. A **backend-for-frontend** (Next.js route handlers proxying to the API) keeps tokens on the server side of the browser. → [OWASP HTML5 Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html) · [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

**3. Write the ADR**
- *Do:* in `docs/learning/notes/adr-web-sessions.md` compare: keep `sessionStorage` + add a strict Content-Security-Policy, versus httpOnly cookies + BFF. Cover security, effort, impact on the Expo web build, and migration steps.

**Done when**
- [ ] ADR reviewed with me

<details><summary>Senior's notes</summary>

- Both tokens and the cached member profile. The refresh token is the prize: up to 30 days of access, and rotation only helps once the victim refreshes again.
- Not today: the API authenticates with an `Authorization` header that browsers never attach automatically. Moving to cookies would make CSRF protection mandatory (SameSite plus tokens or origin checks).

</details>

---

### MHL-1003 · Feature: points history as a table

`Story` · 2 pts · After: MHL-1001 · Labels: ui, tailwind

**As** a customer, **I want** my points history in a scannable table, **so that** I can compare dates, amounts and expiry at a glance.

**Predict first**
1. Where does the class `bg-action` get its colour? Trace it to a hex value.
2. Why does the repo forbid classes like `bg-red-500`?

**1. Trace the token pipeline**
- *Learn:* Tailwind v4 is configured in CSS. `@theme inline` maps `--color-*` variables to utilities, and here those variables are generated from `@mayahealth/theme`. → [Tailwind theme variables](https://tailwindcss.com/docs/theme)
- *Do:* follow `bg-action` from [globals.css](../../apps/web/app/globals.css) to [theme.css](../../packages/theme/src/theme.css) to `semanticColors.action` in [tokens.ts](../../packages/theme/src/tokens.ts#L252-L298) and on to `brandColors`.

**2. Build the table**
- *Do:* replace the history list in the [rewards page](../../apps/web/app/(protected)/rewards/page.tsx#L140-L192) with the [Table](../../apps/web/components/ui/table.tsx) component. Columns: date, activity, status, points (right-aligned, `tabular-nums`, positive and negative styled with semantic tokens), expires.
- *Check:* readable at 400 px (the table scrolls inside its own container), both languages, theme guard green.

**Done when**
- [ ] Table shipped
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- `bg-action` → `--color-action` → `var(--action)` → `semanticColors.action` → `LightTheme.accent` → `#DFA939` (brand gold).
- Raw palette classes bypass the brand tokens, the contrast checks and future theming. The guard keeps the design system honest.

</details>

---

### MHL-1004 · Images in the browser

`Task` · 1 pt · After: MHL-1001 · Labels: browser-apis

**CTO brief:** browser memory leaks and hung uploads are invisible in development and painful in production.

**1. Resize and encode**
- *Learn:* a canvas can resize an image and `toBlob(type, quality)` re-encodes it. Object URLs must be revoked or they leak memory. → [MDN: HTMLCanvasElement.toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)
- *Do:* read `preparePrescriptionImage` in [prescription-upload.ts](../../apps/web/lib/prescription-upload.ts#L11-L55).

**2. Timeouts that really cancel**
- *Learn:* `AbortController` cancels `fetch`; pairing it with a timer gives a real timeout instead of a spinner forever. → [MDN: AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- *Do:* read `continueToOcr` in [Medications.tsx](../../apps/web/components/medications/Medications.tsx#L228-L276). Find the three places it cleans up.

**Done when**
- [ ] Notes list every cleanup (object URL, timer, controller) and why each matters

<details><summary>Senior's notes</summary>

- Cleanups: `URL.revokeObjectURL` in `finally`, `clearTimeout(deadline)`, resetting the controller ref, plus the unmount effect that aborts an extraction in flight.

</details>
