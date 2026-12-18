# MayaHealth — Technical Overview

| | |
| --- | --- |
| **Audience** | Engineers joining the project; technical reviewers (e.g. due diligence) |
| **Scope** | This monorepo at commit `a1cc613` (5 Nov 2026), verified against the code on 13 Nov 2026 |
| **Companions** | [flows.md](flows.md) diagrams every flow (35 diagrams) · [product-overview.md](product-overview.md) covers features and the Maya Points programme |
| **Conventions** | Statements are verified from code unless marked **Inferred** (reasoned from the code, not written down anywhere) or **Not defined in repo** (needs an owner decision) |

## Contents

1. [Overview and architecture](#1-overview-and-architecture)
2. [Repository layout](#2-repository-layout)
3. [Technology stack](#3-technology-stack)
4. [Clients](#4-clients)
5. [Backend](#5-backend)
6. [Security and privacy](#6-security-and-privacy)
7. [Infrastructure and deployment](#7-infrastructure-and-deployment)
8. [Testing and CI/CD](#8-testing-and-cicd)
9. [Design decisions and rationale](#9-design-decisions-and-rationale)
10. [Known gaps and recommended next steps](#10-known-gaps-and-recommended-next-steps)
- [Appendix A — Configuration reference](#appendix-a--configuration-reference)
- [Appendix B — Glossary](#appendix-b--glossary)

---

## 1. Overview and architecture

MayaHealth is a pharmacy-linked personal health record for Nepal. Customers keep a portable **Maya ID** with their vitals, medicines, reports, family connections, reward points and delivery tracking. Pharmacy staff enroll customers, run health checks, review AI-read prescriptions and record visits. Three clients share one REST API:

| Client | Users | Code |
| --- | --- | --- |
| Customer app | Customers (Android APK; Expo web build possible) | [apps/mobile](../apps/mobile) |
| Pharmacist app | Pharmacy staff | [apps/pharmacist-mobile](../apps/pharmacist-mobile) |
| Web portal | Customers in a browser | [apps/web](../apps/web) |

The API ([apps/api](../apps/api), NestJS) owns all business logic. It persists everything in MongoDB and calls three external services: **Google Gemini** (prescription and report extraction), **Groq** (the Ask Maya chat) and **Sparrow SMS** (one-time codes and family invitations).

### 1.1 System context

```text
        Customers                                     Pharmacy staff
            │                                                │
   ┌────────┴─────────┐   ┌──────────────────┐   ┌───────────┴────────────┐
   │ Customer app     │   │ Web portal       │   │ Pharmacist app         │
   │ Expo · Android   │   │ Next.js 16       │   │ Expo · Android         │
   │ apps/mobile      │   │ apps/web         │   │ apps/pharmacist-mobile │
   └────────┬─────────┘   └────────┬─────────┘   └───────────┬────────────┘
            │                      │                         │
            └──────────────────────┼─────────────────────────┘
                                   │
               ┌───────────────────┴───────────────────┐
               │ API · NestJS 12 · apps/api            │
               │ Modules: auth · identity · health ·   │
               │ rewards · staff · ai                  │
               └───────────────────┬───────────────────┘
                                   │
          ┌────────────────┬───────┴──────┬────────────────┐
          ▼                ▼              ▼                ▼
    ┌────────────┐   ┌────────────┐   ┌────────┐   ┌───────────────┐
    │ MongoDB 7  │   │ Gemini     │   │ Groq   │   │ Sparrow SMS   │
    └────────────┘   └────────────┘   └────────┘   └───────────────┘
    all state        Rx + reports     Ask Maya     OTP + invites
    (no Redis)       (multimodal)     (chat)       (SMS)
```

Customer app and web portal: HTTPS REST/JSON with a **member** JWT. Pharmacist app: HTTPS REST/JSON plus one **SSE** stream, with a **staff** JWT. Browser origins must be listed in `CORS_ORIGINS`; native apps are not subject to CORS.

### 1.2 How the clients talk to the API

Everything is request/response HTTPS against one base URL. There are **no WebSockets, push notifications, background sync or offline mode**, and no server-side rendering of user data.

| | Customer app | Pharmacist app | Web portal |
| --- | --- | --- | --- |
| HTTP client | Axios instance with interceptors ([client.ts](../apps/mobile/src/lib/api/client.ts)) | `fetch` wrapper class ([api-client.ts](../apps/pharmacist-mobile/src/lib/api-client.ts)); `expo/fetch` for streaming | `fetch` wrapper ([client.ts](../apps/web/lib/api/client.ts)) |
| Auth header | `Bearer <member access token>` | `Bearer <staff access token>` | `Bearer <member access token>` |
| On `401` | One shared `POST /auth/refresh`, replay once, else sign out | `POST /staff-auth/refresh`, replay once, else "session expired" | `POST /auth/refresh`, replay once, else `/login?session=expired` |
| Uploads | `multipart/form-data`: prescription JPEG ≤ 2 MB, report PDF/JPEG/PNG ≤ 10 MB | `multipart/form-data`: prescription JPEG ≤ 2 MB | same as customer app |
| Streaming | — | Server-Sent Events for prescription extraction | — |
| Freshness | TanStack Query (30 s stale time, refetch on screen focus); vitals polled every 15 s, delivery every 30 s | TanStack Query for the dashboard; vitals polled every 15 s | Fetch on page load; vitals polled every 15 s, delivery every 30 s |

### 1.3 Where SSE fits

Exactly one endpoint streams: `POST /health/prescriptions/extract`, used by the pharmacist app. When the request sends `Accept: text/event-stream`, the API forwards Gemini's structured output as it arrives, so the pharmacist can start reviewing the first medicines while later lines are still being read:

`accepted` → `header` (patient / doctor / date) → `line` (one per medicine, already catalog-matched and flagged) → `complete` (or `error`)

Without that header, or with `EXPO_PUBLIC_PRESCRIPTION_STREAMING=false`, the same endpoint returns one JSON envelope. The customer-facing equivalent, `POST /health/member-prescriptions/extract`, is JSON-only.

```mermaid
sequenceDiagram
    autonumber
    participant P as Pharmacist app
    participant A as API (PrescriptionController)
    participant G as Gemini
    participant M as MongoDB
    P->>A: POST /health/prescriptions/extract (JPEG, Accept text/event-stream)
    A->>M: reserve quota and lease, create draft (running)
    A-->>P: SSE accepted (requestId, model, catalogVersion)
    A->>G: generateContentStream (JSON schema, temperature 0)
    loop while chunks arrive
        G-->>A: partial JSON
        A-->>P: SSE header (patient, doctor or date)
        A-->>P: SSE line (raw, normalized, candidates, flags)
    end
    A->>M: seal result with AES-256-GCM, draft complete
    A-->>P: SSE complete (full result)
    P->>A: POST /health/prescriptions/requestId/corrections (batched edits)
    P->>A: POST /health/visits (reviewed lines and total price)
```

Implementation: the controller writes the stream by hand (`Content-Type: text/event-stream`, `Cache-Control: no-store`, `X-Accel-Buffering: no`) in [prescription.controller.ts](../apps/api/src/modules/health/prescription.controller.ts#L96-L161). An incremental parser ([prescription-parser.ts](../apps/api/src/modules/health/prescription-parser.ts)) turns partial JSON into events. The client reads the stream with `expo/fetch`, validates every event with Zod and drops out-of-order sequence numbers ([prescription-client.ts](../apps/pharmacist-mobile/src/lib/prescription-client.ts#L105-L160)).

### 1.4 Request lifecycle inside the API

```text
HTTP request
  → Express middleware: Cache-Control "private, no-store" on authenticated and auth routes
  → CORS allowlist (CORS_ORIGINS; requests without an Origin header are allowed)
  → Guard: JwtAuthGuard | StaffJwtGuard | MemberOrStaffAuthGuard (Passport strategies)
  → ValidationPipe: whitelist + forbidNonWhitelisted + transform (DTO-typed bodies)
  → Controller → Service(s) → Mongoose model → MongoDB
```

Configured in [app.setup.ts](../apps/api/src/app.setup.ts). Several handlers deliberately take an `unknown` body and validate it by hand in the service (vitals, delivery, visits); prescription reviews are validated with shared Zod schemas.

### 1.5 Is Redis used?

**No.** [docker-compose.yml](../docker-compose.yml) starts a `redis:7-alpine` container and the README calls it optional, but no code imports a Redis client. Everything usually given to Redis is handled in MongoDB:

| Concern | How it works today | Where |
| --- | --- | --- |
| OTP storage | `otp_challenges`: HMAC digest + salt, generation id, attempt counter, state; TTL index cleans up | [otp.service.ts](../apps/api/src/modules/auth/otp.service.ts), [otp.schema.ts](../apps/api/src/modules/auth/otp.schema.ts) |
| Rate limiting | Sliding windows stored as timestamp arrays, updated with conditional `findOneAndUpdate` aggregation pipelines (atomic per document); TTL cleanup | `otp_challenges`, `otp_ip_limits`, `family_send_limits`, `prescription_limits` |
| Concurrency leases | One in-flight AI extraction per user via a lease document with expiry | `prescription_limits` (`active:<actor>`) |
| Caching | In-process cache of each pharmacy's drug catalog (60 s, ≤ 100 pharmacies); client-side TanStack Query cache | [prescription-catalog.service.ts](../apps/api/src/modules/health/prescription-catalog.service.ts#L168-L185) |
| Queues and jobs | None. No workers or cron. Expiry is handled by TTL indexes and computed at read time (points) | — |

**Inferred:** Redis would earn its place for high-volume rate limiting across many API instances, a shared catalog cache, or a job queue (SMS retries, notifications). Until then, removing the container would avoid confusion.

---

## 2. Repository layout

```text
mayahealth/
├─ apps/
│  ├─ api/                     NestJS API (port 3001)
│  │  ├─ src/
│  │  │  ├─ server.ts          long-running server (pnpm dev, start:prod)
│  │  │  ├─ main.ts            serverless request handler (Vercel)
│  │  │  ├─ app.setup.ts       CORS, cache headers, global ValidationPipe
│  │  │  ├─ *.config.ts        boot-time environment validation
│  │  │  └─ modules/           auth · identity · health · rewards · staff · ai
│  │  ├─ scripts/              seeds, migrations, prescription evaluation tooling
│  │  ├─ eval/                 synthetic drug catalog + evaluation guide
│  │  └─ docs/                 SMS OTP and delivery API contracts
│  ├─ mobile/                  Customer app (Expo, Metro port 8082)
│  ├─ pharmacist-mobile/       Pharmacist app (Expo, Metro port 8081)
│  └─ web/                     Web portal (Next.js, port 3000)
├─ packages/
│  ├─ types/                   Shared TypeScript types + Zod schemas
│  ├─ api/                     API helpers for the Expo apps
│  ├─ store/                   Zustand auth-store factory
│  ├─ theme/                   Design tokens, fonts, RN primitives, generated theme.css
│  ├─ i18n/                    English/Nepali catalogs, i18next setup, localized components
│  └─ brand-assets/            Fonts, logos, illustrations, app icons
├─ scripts/                    env setup, theme build/guard, contrast, i18n catalogs, typography tests
├─ docs/                       cross-cutting docs (this file, points MVP, family, EAS, typography)
├─ .github/workflows/ci.yml    CI
├─ docker-compose.yml          MongoDB 7 (+ unused Redis 7)
├─ pnpm-workspace.yaml         workspaces: apps/*, packages/*
└─ turbo.json                  tasks: build · dev · lint · typecheck · test
```

### 2.1 Tooling

- **pnpm 10.13.1 workspaces** (pinned via `packageManager`). Internal packages are referenced as `workspace:*`.
- **Turborepo 2.11** runs `build`, `lint`, `typecheck` and `test` across workspaces with dependency ordering (`^task`) and caching (`.next/**`, `dist/**`). `dev` is uncached and persistent. Listed environment variables become part of the build cache key and are passed through in dev ([turbo.json](../turbo.json)).
- **Node 22** (`engines` in the API; EAS builds pin 22.23.3).
- No root `dev` script: run `pnpm dev` inside each app folder.

| Root script | What it does |
| --- | --- |
| `pnpm setup` | Copies each app's `.env.example` to `.env` (never overwrites) |
| `pnpm dev:infra` | `docker compose up -d` (MongoDB + Redis) |
| `pnpm build` / `lint` / `typecheck` / `test` | Turborepo across all workspaces |
| `pnpm contrast` | WCAG contrast report for the token palette |
| `pnpm theme:generate` / `theme:check` | Regenerate / verify `theme.css`; forbid raw colours in app code |
| `pnpm i18n:generate` / `i18n:check` | Regenerate typed catalogs / verify EN–NE parity and unused keys |
| `pnpm format` / `format:check` | Prettier |

### 2.2 Shared packages

| Package | Contents | Used by |
| --- | --- | --- |
| `@mayahealth/types` | Member, session, OTP, vitals, rewards and delivery types; Zod schemas for prescription extraction and review (also converted to the JSON Schema sent to Gemini); `normalizePhone` / `maskPhone`; medicine schedule helpers (`nextDose`, `validMedicineSchedule`); visit and family types | api, mobile, pharmacist-mobile, web |
| `@mayahealth/api` | `resolveApiBaseUrl` (requires `EXPO_PUBLIC_API_BASE_URL`; turns a bare host into `http://host:3001`), `createAppQueryClient` (30 s stale, 1 retry), `queryKeys`, `ApiResponseError` / `parseJsonResponse` | mobile, pharmacist-mobile |
| `@mayahealth/store` | `createAuthStore<TUser>()` Zustand factory | mobile, pharmacist-mobile |
| `@mayahealth/theme` | `tokens.ts` (colours, spacing, radius, typography), font asset map, RN `Screen` primitive, generated `theme.css`, Tailwind preset | mobile, pharmacist-mobile, web |
| `@mayahealth/i18n` | 62 namespaces of EN/NE JSON catalogs (1,021 keys each), generated typed `catalogs.ts`, i18next + ICU core with Latin digits, RN language provider with device + profile sync, localized `Text` / `TextInput` / `Pressable`, Devanagari typography resolver | mobile, pharmacist-mobile; web uses `core` only |
| `@mayahealth/brand-assets` | Gilroy, Noto Sans Devanagari and Aakriti fonts; logos; illustration icons; Android/iOS app icons; favicon | all clients |

```text
api ─────────────────► types
mobile ─────────────┬► types · api · store · theme · i18n · brand-assets
pharmacist-mobile ──┘
web ─────────────────► types · theme · i18n · brand-assets
i18n ────────────────► theme ─────► brand-assets
```

### 2.3 Conventions

- **ESM throughout the API** (`"type": "module"`, `nodenext` resolution): relative imports end in `.js` even in `.ts` files, and Jest runs with `--experimental-vm-modules`.
- **TypeScript strict mode** everywhere; each client uses an `@/` path alias.
- **No raw colours** or Tailwind palette classes in app code; [check-theme.mjs](../scripts/check-theme.mjs) enforces it.
- **Every user-facing string is a translation key** (`namespace:key`) resolved at render time; catalogs and their generated types must stay in sync.

---

## 3. Technology stack

Versions are the ones installed on 13 Nov 2026.

| Layer | Technology | Version | Purpose |
| --- | --- | --- | --- |
| **Monorepo** | Node.js | 22.x | Runtime for the API and tooling |
| | pnpm workspaces | 10.13.1 | Installs and workspace linking |
| | Turborepo | 2.11.6 | Cached task graph |
| | TypeScript | 6.0.3 (API, Expo apps) · 5.9.3 (web) | Static typing |
| | Prettier · ESLint · oxlint | 3.9.9 · 9.39 · 1.86 | Formatting; lint (Expo/Next configs; oxlint for the API) |
| **API** | NestJS (core, config, jwt, passport, mongoose, platform-express) | 12.1 | Modules, dependency injection, guards, pipes |
| | Express + Multer | Multer 2.4 | HTTP; multipart uploads (in-memory) |
| | MongoDB · Mongoose · Node driver | 7 (Docker) · 9.10 · 7.7 | Persistence |
| | passport-jwt · @nestjs/jwt · bcrypt | 4.0 · 12.0 · 6.0 | JWT strategies and signing; staff password hashing |
| | class-validator · class-transformer · Zod | 0.15 · 0.5 · 4.6 | DTO validation; shared AI and review schemas |
| | sharp · pdfjs-dist | 0.35.5 · 6.4.299 | Image checks and resizing; PDF text extraction |
| | @google/genai | 2.26.0 | Gemini SDK |
| | Groq Chat Completions (OpenAI-compatible REST) | — | Ask Maya |
| | Sparrow SMS REST (v2) | — | SMS delivery |
| | Jest · ts-jest · supertest · @nestjs/testing | 30.5 · 29.4 · 7.3 · 12 | Unit, integration and HTTP tests |
| **Expo apps** | Expo SDK · React Native · React | 58.0.21 · 0.88.0 · 19.3.0 | Cross-platform app runtime |
| | Expo Router (typed routes, React Compiler enabled) | 58.0.28 | File-based navigation |
| | TanStack Query | 5.104 | Server-state cache |
| | Zustand | 5.0.15 | Client state (session, enrollment flow) |
| | Axios (customer) · `fetch` / `expo/fetch` (pharmacist) | 1.20 | HTTP; streaming |
| | expo-secure-store | 58.0 | Token storage (Keychain/Keystore) |
| | expo-image-picker · expo-image-manipulator · expo-document-picker · expo-file-system | 58.x | Capture, resize, pick and clean up files |
| | react-native-document-scanner-plugin (pharmacist) | 2.0.4 | Native document scanning (development builds only) |
| | Reanimated · Gesture Handler · react-native-svg · react-native-qrcode-svg · react-native-markdown-display | 4.7 · 3.3 · 15.16 · 6.3 · 9.0 | Animation, gestures, QR card, Markdown answers |
| | react-native-web | 0.21.4 | Static web export |
| | EAS Build | CLI ≥ 24.12.1 | Android APK builds |
| **Web** | Next.js (App Router) · React | 16.3.4 · 19.2.8 | Web portal |
| | Tailwind CSS · tw-animate-css | 4.3.3 · 1.4 | Styling with generated design tokens |
| | shadcn/ui (base-nova style) on Base UI · lucide-react · react-icons | 4.21 · 1.8 · 1.50 · 5.7 | Component kit and icons |
| | react-markdown + remark-gfm · qrcode.react | 10.1 · 4.2 | Ask Maya answers; Maya ID QR |
| **Shared** | i18next · i18next-icu · react-i18next | 26.4 · 2.4 · 17.0 | Translations with ICU plurals/selects |
| | Zod | 4.6.5 | Shared runtime schemas |
| **Infra** | Docker Compose: `mongo:7`, `redis:7-alpine` (unused) | — | Local services |
| | GitHub Actions | — | CI |

---

## 4. Clients

### 4.1 Customer app — [apps/mobile](../apps/mobile)

Android APK built with EAS (package `com.mayahealth.mobile`, scheme `mobile`); also exports to static web. Metro runs on port 8082.

```text
/ (index.tsx)        reads the stored session → (app) or (auth)/login
(auth)/              welcome · login (SMS one-time code)
(app)/ tabs          Home · Vitals · Meds · Maya · More
   more/ (stack)     reports · family · delivery · rewards · health-details · profile · settings
typography-preview   development-only fixture
```

**State and data**
- Session (access token, refresh token, member) in SecureStore; `localStorage` on the Expo web build ([auth-storage.ts](../apps/mobile/src/lib/auth-storage.ts)). The current member is held in a Zustand store.
- TanStack Query keys include the member id (`["customer-portal", memberId, name]`) so caches never leak between accounts. Screens refetch on focus and writes invalidate the cache ([customer-query.ts](../apps/mobile/src/lib/customer-query.ts)).
- Axios interceptors add the bearer token except on public `/auth/*` routes, and share a single in-flight refresh across concurrent `401`s ([client.ts](../apps/mobile/src/lib/api/client.ts#L26-L100)).
- Language: device locale → saved choice → synced to the profile (`PATCH /members/me`).

**Key flows**

| Flow | Steps and endpoints |
| --- | --- |
| Sign in / register | `POST /auth/otp/request` → 6-digit SMS code (5-minute expiry, 60 s resend timer) → `POST /auth/otp/verify` → tokens saved → Home |
| Home | `GET /health/overview` and `GET /members/me` on focus; masked Maya ID with reveal; QR "Maya Card" |
| Vitals | `GET` / `PATCH /health/vitals`: partial updates, both blood-pressure values required together, each reading shows its source |
| Medicines | `GET` / `POST /health/medications`, `PATCH` / `DELETE /health/medications/:id`; next dose calculated in Nepal time |
| Prescription pre-fill | Capture or pick image → resize to ≤ 2000 px, JPEG ≤ 2 MB (quality 0.85 → 0.65 → 0.45) → `POST /health/member-prescriptions/extract` (synthetic flag) → editable drafts → one `POST` per medicine |
| Reports | Pick PDF/JPEG/PNG ≤ 10 MB → `POST /health/reports/extract` with a stable `clientRequestId` (safe to retry) → searchable list and full-text reader |
| Family | `GET /members/family`, `GET /members/family/invitations`; invite, accept, decline, cancel, resend; private labels; unlink |
| Delivery | Address CRUD and default address; `GET /delivery/orders` polled every 30 s |
| Rewards | `GET /health/rewards` (wallet, next expiry, profile sections, history) |
| Ask Maya | `POST /ai/ask`; answers rendered as Markdown |
| Settings | Language, app version, `POST /auth/logout`, `PATCH /members/me/deactivate` |

### 4.2 Pharmacist app — [apps/pharmacist-mobile](../apps/pharmacist-mobile)

Android APK built with EAS (package `com.mayahealth.pharmacist`, scheme `pharmacistmobile`); also exports to static web. Metro runs on port 8081. Camera scanning needs a development build; Expo Go falls back to gallery upload.

```text
AuthRouter (_layout.tsx), driven by authState:
  loading             → Splash
  unauthenticated     → Login (staff ID + password)
  needsPasswordChange → ChangePassword (forced)
  authenticated       → (app) stack:
      index (home) · activity · profile · lookup · service-select
      consent → otp → enrollment-vitals          enrollment
      health-check → health-snapshot             screening
      purchase → customer-record                 record medicines / visit
      redeem · add-staff · staff-list            UI placeholders, not wired to the API
```

**State and data**
- Session (tokens, staff profile, `mustChangePassword`) in SecureStore (`localStorage` on web). Silent refresh runs on boot and whenever the app returns to the foreground ([auth-context.tsx](../apps/pharmacist-mobile/src/lib/auth-context.tsx)).
- The enrollment flow keeps its own Zustand store: request id (UUID), phone, signed proof and its expiry, resend and code-expiry timers, and the form draft. It is cleared when the user leaves the flow or the signed-in staff member or pharmacy changes ([enrollment-store.ts](../apps/pharmacist-mobile/src/lib/enrollment-store.ts)).
- TanStack Query (keyed by staff id) for dashboard stats and activity.

**Key flows**

| Flow | Steps and endpoints |
| --- | --- |
| Login | `POST /staff-auth/login` → if `mustChangePassword`, `POST /staff-auth/change-password` (≥ 12 characters) |
| Dashboard | `GET /health/dashboard/stats` and `/activity`: today's purchases, enrollments and customers for this pharmacy, using Nepal day boundaries |
| Lookup | `GET /members/lookup?phone=` → `GET /staff-auth/member/:id/medications`; vitals panel via `GET` / `PATCH /health/members/:id/vitals` |
| Enrollment | Consent → `POST /members/enrollment/otp/request` (code sent to the customer's phone) → `POST /members/enrollment/otp/verify` → signed 30-minute `verificationProof` → `POST /members/enroll` (name, phone, optional vitals) → Maya ID |
| Health check | Hospital, doctor, vitals, notes → snapshot review → `POST /health/screenings` with `clinicalEligible` → updates current vitals, creates a health-check record, evaluates the 20-point award |
| Record medicines / visit | Optional prescription review: `POST /health/prescriptions/extract` (SSE) → confirm, reject or edit each line, with edits batched to `POST /health/prescriptions/:id/corrections` every 1.5 s → add manual or previously recorded medicines → total price (NPR) → `POST /health/visits` (idempotent `clientVisitId`) → `GET /health/members/:id/visits` |

**Review rules (enforced in the client and again on the server):** every extracted line must be confirmed or rejected; a rejection needs a reason; controlled or implausible lines need a reason plus a safety acknowledgement; a new safety flag returned after an edit cancels the confirmation; switching to manual entry while an extraction is pending needs a stated reason; scanned temporary files are deleted when the screen unmounts.

### 4.3 Web portal — [apps/web](../apps/web)

Next.js App Router on port 3000.

```text
/                    redirects to /dashboard
/login               (auth group) SMS one-time-code sign-in / registration
/family-invite       public landing page for SMS invitations; discloses no identity
/dashboard  /records  /medications  /delivery  /family  /rewards
/ask-maya  /settings  /profile  /support  /maya-id          (protected group)
```

**Rendering and state**
- The root layout is a server component. It reads the `maya_locale` cookie and `Accept-Language` to set `<html lang>` and localized metadata, and loads Gilroy and Noto Sans Devanagari with `next/font/local` ([layout.tsx](../apps/web/app/layout.tsx)).
- All member data is fetched client-side ("use client" pages) through a `fetch` wrapper. There is no React Query and no server-side data fetching.
- The auth guard is client-side: `(protected)/layout.tsx` redirects to `/login` when no tokens are present, and `(auth)/layout.tsx` does the reverse. Next.js middleware and server-side auth are not used.
- Session data lives in `sessionStorage` (`maya_access`, `maya_refresh`, `maya_member`), so it is per tab and cleared when the tab closes. Window events (`maya-session-changed`, `maya-profile-changed`) keep the shell in sync.
- Styling: Tailwind 4 `@theme inline` tokens generated from `@mayahealth/theme`, with shadcn/ui components on Base UI.

**Key flows:** sign-in (same OTP contract; `?next=family` returns to Family afterwards) · dashboard (`GET /members/me` + `GET /health/overview`) · records (client-side search across titles, notes and extracted text; report upload) · medications (browser canvas resize to ≤ 2000 px and JPEG ≤ 2 MB → member extraction → drafts → save) · family · delivery · rewards · Ask Maya (Enter to send; Markdown with GFM) · support tickets (`GET` / `POST /health/support/tickets`) · settings and profile · Maya ID (copy, card view, QR).

### 4.4 Client comparison

| | Customer app | Pharmacist app | Web portal |
| --- | --- | --- | --- |
| Framework | Expo 58 / React Native 0.88 | Expo 58 / React Native 0.88 | Next.js 16.3 |
| Routing | Expo Router tabs + stacks, redirect on launch | Expo Router stack behind an auth state machine | App Router route groups |
| HTTP | Axios + interceptors | `fetch` class; `expo/fetch` for SSE | `fetch` wrapper |
| Server state | TanStack Query | TanStack Query (dashboard) + local state | Component state |
| Token storage | SecureStore (`localStorage` on web build) | SecureStore (`localStorage` on web build) | `sessionStorage` |
| Sign-in | SMS one-time code | Staff ID + password | SMS one-time code |
| Streaming | — | SSE | — |
| i18n | `@mayahealth/i18n` provider | `@mayahealth/i18n` provider | Own provider on `@mayahealth/i18n/core` |

---

## 5. Backend

### 5.1 Runtime and boot

- **Two entry points** share `configureApp`: [server.ts](../apps/api/src/server.ts) listens on `PORT` (default 3001) and is used by `pnpm dev` and `start:prod`; [main.ts](../apps/api/src/main.ts) default-exports a request handler that creates one Nest app per serverless instance and reuses it on warm invocations (the Vercel entry point).
- **Configuration**: a global `ConfigModule` loads `apps/api/.env` and `/vercel/share/.env.project`. [prescription.config.ts](../apps/api/src/prescription.config.ts) and [otp.config.ts](../apps/api/src/otp.config.ts) refuse to boot on missing or malformed values: Sparrow settings, a 32-byte base64 `OTP_HMAC_SECRET`, Gemini settings when extraction is enabled, paid-pilot approval, and positive integer limits.
- **Boot checks** (`onModuleInit`): `AuthService` audits every member's phone identity, blocks boot if a valid but un-normalised number exists (logging masked warnings for invalid legacy numbers), and ensures unique indexes. `OtpService` and `FamilyService` build their indexes before serving, and `FamilyService` validates `FAMILY_INVITE_WEB_URL`.

### 5.2 Module map

```mermaid
flowchart TD
    App["AppModule (ConfigModule, MongooseModule)"] --> Identity[IdentityModule]
    App --> Auth[AuthModule]
    App --> Health[HealthModule]
    App --> Ai[AiModule]
    App --> Staff[StaffAuthModule]
    Identity --> Auth
    Identity --> Rewards[RewardsModule]
    Auth --> Rewards
    Health --> Identity
    Health --> Rewards
```

| Module | Controllers (base path) | Responsibilities |
| --- | --- | --- |
| `AuthModule` | `/auth` | Customer OTP request and verify, refresh, logout; `OtpService`; Sparrow SMS transport behind the `OTP_CHANNEL` token; member JWT strategy; refresh-token service |
| `IdentityModule` | `/members`, `/members/family` | Profile, deactivation, staff lookup, staff-assisted enrollment (OTP + signed proof), family invitations and connections; `VitalsService` |
| `HealthModule` | `/health`, `/health/reports`, `/health/prescriptions`, `/health/member-prescriptions`, `/delivery` | Vitals endpoints, overview, records, medicines, screenings, visits and purchases, pharmacy dashboard, support tickets, report extraction, prescription extraction, review and catalog matching, delivery |
| `RewardsModule` | — | Points ledger, transactional awards, wallet summary |
| `StaffAuthModule` | `/staff-auth` | Staff login, refresh, logout, password change, preferences, admin staff management, member medicines for staff; staff JWT strategy |
| `AiModule` | `/ai` | Ask Maya (Groq) |

### 5.3 API surface (71 routes)

Guard key: **Public** · **Member** (`JwtAuthGuard`) · **Staff** (`StaffJwtGuard`) · **Admin** (staff + role check in the service) · **Member or staff** (`MemberOrStaffAuthGuard`).

| Area | Routes | Guard |
| --- | --- | --- |
| Customer auth | `POST /auth/otp/request` · `POST /auth/otp/verify` · `POST /auth/refresh` · `POST /auth/logout` | Public (refresh/logout carry the refresh token) |
| Profile | `GET /members/me` · `PATCH /members/me` · `PATCH /members/me/deactivate` | Member |
| Staff lookup and enrollment | `GET /members/lookup?phone=` · `POST /members/enrollment/otp/request` · `POST /members/enrollment/otp/verify` · `POST /members/enroll` | Staff |
| Family | `GET /members/family` · `GET` / `POST /members/family/invitations` · `POST …/invitations/:id/resend\|accept\|decline\|cancel` · `PATCH` / `DELETE /members/family/connections/:id` | Member |
| Family (retired) | `POST /members/family` · `POST /members/family/:id/resend-invite` → `410 Gone` | Member |
| Vitals | `GET` / `PATCH /health/vitals` | Member |
| | `GET` / `PATCH /health/members/:memberId/vitals` | Staff |
| Overview and records | `GET /health/overview` · `GET /health/records` · `POST /health/records` (no client uses it) | Member |
| Medicines | `GET` / `POST /health/medications` · `PATCH` / `DELETE /health/medications/:id` | Member |
| Pharmacy operations | `POST /health/screenings` · `POST /health/visits` · `GET /health/members/:memberId/visits` · `GET /health/dashboard/stats` · `GET /health/dashboard/activity` | Staff |
| Rewards and support | `GET /health/rewards` · `GET` / `POST /health/support/tickets` | Member |
| Reports | `POST /health/reports/extract` | Member |
| Prescriptions | `POST /health/prescriptions/extract` (SSE or JSON) · `POST /health/prescriptions/:requestId/corrections` · `POST /health/prescriptions/:requestId/review` | Staff |
| | `POST /health/member-prescriptions/extract` (JSON) | Member |
| Delivery | `GET` / `POST /delivery/addresses` · `PATCH /delivery/addresses/:id` · `PATCH /delivery/addresses/:id/default` · `DELETE /delivery/addresses/:id` · `GET /delivery/orders` | Member |
| | `GET /delivery/staff/members/:memberId/addresses` · `GET` / `POST /delivery/staff/orders` · `PATCH /delivery/staff/orders/:id` | Staff |
| Staff auth | `POST /staff-auth/login` · `POST /staff-auth/refresh` · `POST /staff-auth/logout` | Public |
| | `POST /staff-auth/change-password` · `GET` / `PATCH /staff-auth/preferences` · `GET /staff-auth/member/:memberId/medications` | Staff |
| | `GET` / `POST /staff-auth/staff` | Admin |
| AI | `POST /ai/ask` | **Public** (see §6.5) |
| Legacy, no client callers | `POST /health/purchases` · `POST /health/medications/ocr` (member or staff, paid pilot only) · `POST /health/medications/parse-prescription` (staff, paid pilot only) · `GET /health/members/:memberId/recent-health-check` (staff) | as noted |
| Liveness | `GET /` → `"Hello World!"` | Public |

**Errors** use Nest's JSON shape (`statusCode`, `message`, `error`). Domain errors are codes in `message` (for example `EXTRACTION_DISABLED`, `REPORT_FILE_TOO_LARGE`, `REVIEW_EVERY_LINE`), which the clients map to translation keys. `429` responses carry `retryAfter` (and a `Retry-After` header).

### 5.4 Auth model

| | Customers (members) | Staff |
| --- | --- | --- |
| Credential | SMS one-time code. No passwords. | Staff ID + password (bcrypt, cost 12) |
| Issued by | `POST /auth/otp/verify` | `POST /staff-auth/login` |
| Access token | JWT (HS256), **15 min**, signed with `JWT_SECRET`. Claims: `sub` (member id), `mayaId`, `sessionId`, `passwordVersion` | JWT (HS256), **15 min**, signed with `JWT_ACCESS_SECRET`. Claims: `sub`/`staffId`, `pharmacyId`, `role`, `sessionId` |
| Refresh token | Opaque 64-byte random value, **30 days**; only its SHA-256 hash is stored (`refresh_tokens`) | JWT, **7 days**, signed with `JWT_REFRESH_SECRET`, unique `jti`; SHA-256 hash stored (`staff_refresh_tokens`) |
| Rotation | Every refresh revokes the presented token and records `replacedByTokenHash` | Same |
| Checked on every request | Strategy `jwt`: the session must still have a live refresh token, and the member must be active, not a legacy family profile, with a matching `passwordVersion`. Logout and revocation therefore take effect immediately. | Strategy `staff-jwt`: the staff member must still be active with the same pharmacy and role. An access token stays valid until it expires (≤ 15 min) after logout. |
| Concurrent sessions | A successful OTP sign-in revokes all earlier sessions (one active session per member) | Several allowed |
| Guard | `JwtAuthGuard` | `StaffJwtGuard`, plus role checks for admin routes |

**Keeping the two apart.** The strategies use different signing secrets and claim shapes, so a customer token fails the staff guard and vice versa. Only the legacy OCR route accepts either (`MemberOrStaffAuthGuard`). Staff authorization is **pharmacy-scoped** for dashboards, visit and purchase attribution, delivery orders and enrollment attribution. It is **network-wide** for member lookup by phone and for reading or editing a member's vitals, medicines, visits and saved addresses.

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer app or web
    participant A as API
    participant S as Sparrow SMS
    participant M as MongoDB
    C->>A: POST /auth/otp/request (phone, purpose, name when registering)
    A->>M: reserve IP and phone budgets, start a new challenge generation
    A->>S: send 6-digit code
    A->>M: keep only the HMAC digest (active, expires in 5 min)
    C->>A: POST /auth/otp/verify (phone, purpose, code)
    A->>M: timing-safe compare, consume challenge atomically
    A->>M: find or create member, revoke older sessions, store refresh-token hash
    A-->>C: access token (15 min), refresh token (30 days), member profile
    Note over C,A: later, a request returns 401 when the access token expires
    C->>A: POST /auth/refresh (refresh token)
    A->>M: revoke old hash, insert new hash
    A-->>C: new access token and refresh token
```

**One-time code lifecycle** ([otp.service.ts](../apps/api/src/modules/auth/otp.service.ts#L202-L430)). Codes are 6 digits from `crypto.randomInt`. Only `HMAC-SHA256(OTP_HMAC_SECRET, [phone, generation, salt, code])` is stored. Comparison is timing-safe, and a compare-and-swap on the attempt counter stops concurrent requests reusing a code. Unknown or blocked numbers get the same response as real ones but no SMS, so accounts can't be enumerated.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: request passes cooldown and hourly limits
    pending --> active: SMS accepted
    pending --> burned: ineligible number or send failure
    active --> consumed: correct code
    active --> burned: fifth wrong code
    active --> pending: resend after cooldown
    burned --> pending: new request
    consumed --> pending: new request
```

**Staff-assisted enrollment** ([enrollment-verification.service.ts](../apps/api/src/modules/identity/enrollment-verification.service.ts)):
1. Staff request a code for a new number; an existing number returns `409`.
2. The customer reads the SMS code to the staff member.
3. Verify returns `verificationProof = base64url(payload).HMAC`. The signing key is derived from `OTP_HMAC_SECRET`, and the payload binds staff id, pharmacy id, phone, request id, consent time and a 30-minute expiry.
4. `POST /members/enroll` creates the member with a verified phone, consent timestamp and staff/pharmacy attribution. Retries with the same request id return the same member.

The customer later signs in with their own SMS code; no credentials ever pass through staff.

**Rate limits**

| Scope | Limit | Stored in |
| --- | --- | --- |
| One-time codes per phone | 60 s cooldown; 5 requests/hour (shared across login, register, enrollment) | `otp_challenges` |
| Code sends per IP | 20/hour and 5/minute (IP is HMAC-keyed) | `otp_ip_limits` |
| Code verifications per IP | 60/minute | `otp_ip_limits` |
| Wrong guesses | 5 burns the code; a resend invalidates the previous code | `otp_challenges` |
| Family invitation SMS | 60 s per pair; 5 per pair/day; 20 per sender/day; 10 per recipient/day | `family_links`, `family_send_limits` |
| AI extraction (prescriptions and reports) | 6/min per user; 1 in flight per user; project-wide `PRESCRIPTION_RPM_LIMIT`/min (10) and `PRESCRIPTION_DAILY_LIMIT`/day (450, counted on Pacific time to match Gemini quotas) | `prescription_limits` |
| Correction audits | 40/min per staff member | `prescription_limits` |
| Ask Maya | **None** | — |

### 5.5 Data model

MongoDB with 23 collections. The only multi-document transactions are in the rewards engine. Everywhere else, consistency comes from unique indexes, single-document atomic updates (including aggregation-pipeline updates) and idempotency keys.

```text
members ─┬─< medicines               memberId (ObjectId)
         ├─< medical_records         memberId (ObjectId; legacy rows may be strings)
         ├─< purchases ◄── visits    memberId (string); a visit owns its purchaseId
         ├─< rewards                 memberId (string)
         ├── deliverybooks (1:1)     memberId (string); addresses embedded
         ├─< deliveryorders          memberId (string); address snapshot
         ├─< supporttickets          memberId (string)
         ├─< refresh_tokens          memberId (ObjectId)
         └─<> family_links <>─ members      pairwise; by phone until accepted
staff ──< staff_refresh_tokens
pharmacy_catalog (per pharmacyId) ──► prescription matching
```

| Collection | Owner | Purpose | Notable indexes / TTL |
| --- | --- | --- | --- |
| `members` | identity | Accounts and profile; embedded `allergies`, `currentVitals` (with per-reading `updatedAt` and `source`), enrollment attribution, points cohort flags | unique `mayaId`; unique sparse `phone_number`, `email`, `enrollmentRequestId` |
| `refresh_tokens` | auth | Customer sessions (hashed refresh tokens) | unique `tokenHash`; TTL on `expiresAt` |
| `otp_challenges` | auth | Per-phone challenge and limiter state | unique `phone`; TTL on `deleteAfter` |
| `otp_ip_limits` | auth | Per-IP sliding windows | unique `key`; TTL on `deleteAfter` |
| `staff` | staff | Staff accounts, role, pharmacy | unique `staffId`; unique `email`; unique `(pharmacyId, email)` |
| `staff_refresh_tokens` | staff | Staff sessions (hashed) | unique `tokenHash`; TTL on `expiresAt` |
| `family_links` | identity | Invitation and connection lifecycle in one document | unique `phonePair`, `invitationId`; unique sparse `memberPair` |
| `family_send_limits` | identity | Daily invitation SMS counters | TTL on `deleteAfter` |
| `medicines` | health | Member medicine list and dose schedule | `memberId` |
| `medical_records` | health | Health checks, uploaded reports (text only), manual records | `memberId`; unique partial `(memberId, reportRequestId)` |
| `allergies` | health | Legacy allergy documents (only counted on the overview) | `memberId` |
| `purchases` | health | Purchases with a sealed reference to the prescription review | `(memberId, createdAt)`, `(pharmacyId, createdAt)` |
| `visits` | health | Idempotent visit plans | unique `(staffId, pharmacyId, clientVisitId)` |
| `supporttickets` | health | Member support tickets | `(memberId, createdAt)` |
| `deliverybooks` | health | One address book per member plus default address | unique `memberId` |
| `deliveryorders` | health | Orders with address snapshot and status history | `(memberId, createdAt)`, `(pharmacyId, createdAt)` |
| `pharmacy_catalog` | health | Reviewed drug catalog per pharmacy | unique `(pharmacyId, name, strength, form)` |
| `prescription_drafts` | health | Extraction state and sealed result | unique `requestId`, `(staffId, clientRequestId)`; TTL 30 min |
| `prescription_corrections` | health | Sealed audits: corrections, final reviews, manual-entry reasons | TTL 90 days; unique partial `(staffId, requestId, batchId)` |
| `prescription_limits` | health | Rate-limit counters and leases | TTL on `expiresAt` |
| `rewards` | rewards | Points tranches (ledger rows) | unique sparse `referenceId`; `(memberId, createdAt)` |
| `points_policy` | rewards | Programme switch, clinical approvals, revision counter used as a lock | `_id: maya-points-mvp-v2` |
| `points_decisions` | rewards | Audit of suppressed awards | `_id: <referenceId>:<attemptId>` |

**Identifiers.** The Maya ID is `MAYA-` plus 12 uppercase hex characters (48 random bits) and is immutable. `phone_number` is the normalised 10-digit `97…`/`98…` number and is the unique identity. Member references are stored as an ObjectId in some collections and a string in others; record reads query both forms.

**Idempotency**

| Operation | Key | Behaviour on retry |
| --- | --- | --- |
| Enrollment | `requestId` + staff + pharmacy | Returns the same member |
| Report upload | `clientRequestId` + SHA-256 of the file | Same bytes → same record; different bytes → `409` |
| Prescription extraction | unique `(staffId, clientRequestId)` | Duplicate → `409` |
| Save visit | unique `(staffId, pharmacyId, clientVisitId)` + SHA-256 fingerprint of the payload | Resumes an incomplete visit; a different payload → `409` |
| Purchase points | unique `rewards.referenceId` (`purchase:<id>`) | Awarded at most once |
| Delivery status change | Conditional update on the current status | A concurrent change → `409` |

**Data lifecycle.** TTL indexes expire challenges, limiter state, refresh tokens, prescription drafts (30 min) and audits (90 days). There is **no retention policy for health data** (Not defined in repo). Deactivation sets `isActive=false` and keeps the data; there is no deletion or export endpoint.

**Operational scripts** ([apps/api/scripts](../apps/api/scripts)): `normalize:member-phones` (audit, then `--apply`), `backfill:current-vitals` (`--dry-run`), `migrate:points-mvp` (dry-run by default, `--apply`), `seed:local-pharmacist`, `seed:local-customer`, catalog import and prescription evaluation tooling.

### 5.6 External services

| Service | Role | Code | Data sent | On failure |
| --- | --- | --- | --- | --- |
| **Google Gemini** (`@google/genai`; model from `GEMINI_PRESCRIPTION_MODEL`, default `gemini-3.5-flash-lite`) | 1. Pharmacist prescription extraction (streamed structured JSON) · 2. Customer medicine pre-fill (same pipeline, not streamed) · 3. Report transcription for images and PDFs without a complete text layer · 4. Legacy OCR routes (paid pilot only) | [prescription.service.ts](../apps/api/src/modules/health/prescription.service.ts) · [report.service.ts](../apps/api/src/modules/health/report.service.ts) · [medication-ocr.service.ts](../apps/api/src/modules/health/medication-ocr.service.ts) | The image or PDF (base64 inline) plus a fixed prompt; temperature 0; JSON schema; minimal thinking (low for `gemini-3.8-flash`) | One attempt, no retries. Timeouts and provider errors map to `503`/`504` codes; the apps offer manual entry |
| **Groq** (OpenAI-compatible Chat Completions; `openai/gpt-oss-120b`, hard-coded) | Ask Maya general health Q&A | [ai.service.ts](../apps/api/src/modules/ai/ai.service.ts) | System prompt + the user's question (≤ 2,000 chars). No history, no health-record context. Temperature 0.7, max 1,500 tokens | `500` "Maya could not answer right now" |
| **Sparrow SMS** | One-time codes; family invitation SMS | [sparrow-sms.service.ts](../apps/api/src/modules/auth/sparrow-sms.service.ts) | Phone and message text; form POST, 5 s timeout, no redirects, no retries | OTP challenge burned or invite marked failed; credit exhaustion logs an ops alert |
| **MongoDB** | System of record | Mongoose | — | API refuses to boot |
| **Redis** | Not used | — | — | — |
| **Expo EAS** | Builds mobile binaries | CLI | Source + public `EXPO_PUBLIC_*` values | — |

**The two AI providers are not fallbacks for each other.** Gemini handles everything multimodal or structured; Groq handles free-text chat. Neither has a backup provider. Setting `PRESCRIPTION_ENABLED=false` turns off prescription extraction **and report uploads** (both return `503 EXTRACTION_DISABLED`), and the apps fall back to manual entry. Report uploads pass through the same quota guard even when a text-layer PDF never reaches Gemini.

### 5.7 AI pipelines

**Prescription extraction** (staff and member):
1. **Quota.** `reserve()` checks the per-user, project-per-minute and project-per-day counters and takes a 20 s lease, so one extraction runs per user at a time. Uploads must arrive within 5 s.
2. **Input checks.** JPEG magic bytes, ≤ 2 MB, ≤ 4,000 px on the long side, ≤ 12 MP (sharp). A synthetic flag is required unless `PRESCRIPTION_MODE=paid-pilot`.
3. **Draft.** A draft is created (`running`, 30-minute TTL) with a snapshot of the pharmacy's reviewed catalog (≤ 10,000 entries, cached 60 s).
4. **Gemini call.** The prompt treats image text as data, never instructions, and forbids guessing or inferring. The schema is `{patient, doctor, date, drugs[≤20]{n, s, f, d, fr, du, q}}` (name, strength, form, dose, frequency, duration, quantity).
5. **Per-medicine processing.** The incremental parser emits header fields and complete medicine objects. Each medicine has its strength split from the name and units normalised, then is matched against the catalog: exact match, else a trigram shortlist ranked by Levenshtein similarity with a phonetic boost; strength/form conflicts cap the score; candidates need ≥ 0.65 and the top 3 are kept. Flags: `unreadable`, `no-match`, `ambiguous-match`, `strength-form-conflict`, `controlled`, `implausible`, and always `dose-not-assessed` ([prescription-catalog.service.ts](../apps/api/src/modules/health/prescription-catalog.service.ts#L187-L255)).
6. **Final checks.** `finishReason` must be `STOP`, the whole output is re-validated with Zod, and the streamed lines must equal the final lines. The result is sealed (AES-256-GCM) into the draft.
7. **Review.** Pharmacist decisions are validated on the server against the sealed result: every line reviewed, reasons given, safety acknowledgements present, and lines re-matched against the current catalog. The sealed audit is kept 90 days. The visit links reviewed lines to medicines and a purchase.

**Report extraction:** a PDF with a complete text layer and no embedded images is read locally with pdf.js (≤ 20 pages, 15 s). Anything else goes to Gemini for verbatim transcription with no interpretation; images are first normalised by sharp (EXIF rotation, ≤ 2400 px, JPEG quality 90). Empty or incomplete output creates no record. Only the text and its provenance (provider, model, SHA-256 of the source) are saved.

**Ask Maya:** a single-turn completion with a system prompt that presents Maya as a non-doctor who points users to professionals. No member data is sent.

**Evaluation tooling** ([eval/README.md](../apps/api/eval/README.md)) covers:
- synthetic fixtures and catalog import;
- runs capped at 100 provider calls;
- metrics with grouped bootstrap confidence intervals;
- a hallucination gate that requires human adjudication;
- a matching benchmark on a 10,000-entry catalog.

The release gate stays blocked until mobile shutter-to-render traces and held-out pharmacist labels exist.

---

## 6. Security and privacy

### 6.1 Data handled

Name, phone, date of birth, address, blood group, allergies, vitals, medicines, prescriptions (synthetic only for now), report text, purchases and family connections. Identifiers are the Maya ID and phone number. No payment card data.

### 6.2 Controls in place

| Area | Control | Where |
| --- | --- | --- |
| Identity | SMS one-time codes only for customers; normalised phone as the unique identity; neutral responses against account enumeration | [auth.service.ts](../apps/api/src/modules/auth/auth.service.ts), [otp.service.ts](../apps/api/src/modules/auth/otp.service.ts) |
| Secrets at rest | Codes HMAC-hashed; refresh tokens SHA-256-hashed; staff passwords bcrypt(12); prescription drafts and audits sealed with AES-256-GCM | [prescription-crypto.ts](../apps/api/src/modules/health/prescription-crypto.ts) |
| API hygiene | CORS allowlist; `private, no-store` caching; DTO whitelisting against mass assignment, plus explicit allowlists for medicines, vitals and delivery; ownership always taken from the JWT subject, never the request body | [app.setup.ts](../apps/api/src/app.setup.ts), [medicine-details.ts](../apps/api/src/modules/health/medicine-details.ts) |
| Abuse | Rate limits in §5.4 | — |
| AI safety | Synthetic-only gate (patient mode needs `paid-pilot` plus an approval flag); prompts declare content as data; temperature 0 and schema validation; a pharmacist decision on every extracted line; explicit acknowledgement for controlled or implausible lines; dose safety deliberately not assessed | [prescription.service.ts](../apps/api/src/modules/health/prescription.service.ts) |
| Privacy by design | Family links share display names only, with private per-side labels; the public invite page discloses nothing; reports processed in memory (file bytes never stored); phones masked in logs; SMS text and credentials never logged; points cohort flags never shown to customers | [docs/family-connections.md](family-connections.md) |

### 6.3 Logging and PII

The API logs structured objects through Nest's `Logger`. Event names include `otp_send`, `otp_ops_alert` (outcomes `credits`, `provider_failure`, `storage_unavailable`, `identity_migration_required`), `family_invite_send` and `family_invite_ops_alert`. One exception to the masking discipline: **Ask Maya logs the complete Groq response at debug level**, so answers to users' health questions end up in logs.

### 6.4 Compliance posture

Not defined in repo: data-protection basis and consent text beyond the enrollment consent screen, retention periods, data export and deletion, breach process. The project's own docs state that real patient prescriptions require a paid Gemini project plus privacy approval before use.

### 6.5 Known security gaps (13 Nov 2026)

1. **`POST /ai/ask` is unauthenticated and unthrottled**, and there is no global guard. Anyone who finds the API URL can spend the Groq key.
2. **OTP IP limits use the socket address.** Behind a proxy or Vercel, every user shares one budget. A trusted client-IP policy is needed before deploying ([customer-sms-otp.md](../apps/api/docs/customer-sms-otp.md)).
3. **No HTTP security headers** (no helmet) and no Content-Security-Policy on the web portal, while web tokens sit in `sessionStorage` where any injected script can read them.
4. **Staff access to member data is network-wide**, and there is no audit trail of staff reads.
5. **No key versioning.** Rotating `OTP_HMAC_SECRET` invalidates live codes and proofs; rotating `PRESCRIPTION_AUDIT_KEY` makes existing sealed audits unreadable.
6. Staff access tokens survive logout until they expire (≤ 15 min).

---

## 7. Infrastructure and deployment

### 7.1 Environments

| Environment | Status | Notes |
| --- | --- | --- |
| Local development | Defined | Docker MongoDB; per-app `.env` from `.env.example`; ports 3001 / 3000 / 8081 / 8082; seeded demo staff and customer |
| Preview (mobile) | Defined | EAS `preview` build profile + EAS environment `preview` holding `EXPO_PUBLIC_API_BASE_URL` ([docs/eas-apk.md](eas-apk.md)) |
| Staging / production | **Not defined in repo** | No hostnames, infrastructure-as-code or deploy workflows; the README uses `https://your-api-host` as a placeholder |

### 7.2 Hosting per component

| Component | What the repo supports | Constraints |
| --- | --- | --- |
| API | Vercel ([vercel.json](../apps/api/vercel.json) runs `pnpm build`; [main.ts](../apps/api/src/main.ts) is the serverless handler), or any Node 22 host via `node dist/server.js` | Vercel caps request bodies at 4.5 MB, below the 10 MB report limit. Each cold start runs the member identity audit (a full scan of `members`). SSE needs streaming-capable hosting without proxy buffering |
| Web | `next build` / `next start`; host not defined | `NEXT_PUBLIC_API_BASE_URL` is baked in at build time; the origin must be in `CORS_ORIGINS`; `FAMILY_INVITE_WEB_URL` must point at its `/family-invite` |
| Mobile | EAS Build → signed Android APKs (internal distribution). Separate EAS projects and packages so both apps install side by side | The API URL is baked into the binary, so changing it needs a new build (no EAS Update/OTA). iOS and Play Store are out of scope |
| Database | Local Docker `mongo:7` (standalone, named volume) | Production needs a **replica set** for rewards transactions, e.g. a managed MongoDB service (Not defined in repo) |
| Redis | Container only | Unused |

### 7.3 Configuration and secrets

- Secrets live only in `apps/api/.env` locally and in the deployment's environment variables. Client variables (`EXPO_PUBLIC_*`, `NEXT_PUBLIC_*`) are public by design and carry only the API URL and a streaming flag.
- Missing or malformed secrets fail the boot (§5.1).
- Key material:
  - `JWT_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`: HMAC signing keys.
  - `OTP_HMAC_SECRET`: 32 bytes. It also derives the enrollment-proof key.
  - `PRESCRIPTION_AUDIT_KEY`: 32-byte AES-256 key.
- Generate keys with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
- **Not defined in repo:** a secret manager or KMS, a rotation schedule, per-environment key separation, an access policy.
- Every variable is listed in [Appendix A](#appendix-a--configuration-reference).

### 7.4 Logging and monitoring

- **Exists:** structured logs to stdout. The docs recommend alerting on `event=otp_ops_alert` (especially `outcome=credits`) and `family_invite_ops_alert`.
- **Not defined in repo:** log aggregation, metrics, tracing, uptime checks, error tracking (API, web) and crash reporting (mobile), cost monitoring for Gemini, Groq and Sparrow, alert routing.

### 7.5 Backups and recovery

Not defined in repo. The points migration guide requires a database backup before running. **Recommendation:** managed MongoDB with continuous backup and point-in-time restore, scheduled restore tests, and documented RPO/RTO targets.

### 7.6 Local development

```sh
pnpm install
pnpm setup                                # creates apps/*/.env from the examples
docker compose up -d mongodb
# fill apps/api/.env: JWT_* secrets, OTP_HMAC_SECRET (32-byte base64), Sparrow values
pnpm --filter api seed:local-pharmacist   # defaults: pharmacist01 / test@12345678
pnpm --filter api seed:local-customer     # LOCAL_CUSTOMER_PHONE accepts a single number or a JSON array
cd apps/api && pnpm dev                   # starts MongoDB too; http://localhost:3001
cd apps/web && pnpm dev                   # http://localhost:3000
cd apps/mobile && pnpm dev                # Metro on 8082
cd apps/pharmacist-mobile && pnpm dev     # Metro on 8081
```

- The API needs Sparrow variables even locally (`SPARROW_URL` must be HTTPS), and customer sign-in needs a real SMS to the seeded phone.
- Set `EXPO_PUBLIC_API_BASE_URL` for the device you run on: `http://localhost:3001` for the iOS simulator and web, `http://10.0.2.2:3001` for the Android emulator, `http://<LAN-IP>:3001` for a physical device.
- After changing it, restart Metro with `expo start -c`.

---

## 8. Testing and CI/CD

### 8.1 Test inventory

| Area | Files | Kind | Needs |
| --- | --- | --- | --- |
| API auth | `auth.service.spec`, `otp.service.spec`, `member-or-staff-auth.guard.spec` | Unit with mocks | — |
| API identity | `enrollment.spec`, `enrollment-http.spec`, `family.spec`, `member-profile.spec`, `vitals.spec`, `vitals-http.spec` | Unit and HTTP (supertest) | — |
| API family integration | `family-integration.spec` | Integration on a throwaway database, SMS mocked | `LOCAL_FAMILY_TEST=1` + local MongoDB |
| API health | `dashboard`, `delivery`, `medicine-details`, `member-prescription`, `prescription`, `report`, `visit` specs | Service and HTTP | — |
| API rewards | `points-policy.spec` (pure), `rewards.spec` (transactions) | Unit + integration | `POINTS_TEST_MONGODB_URI` pointing at a replica set (otherwise the DB suite is skipped) |
| API staff and app | `staff-preferences.spec`, `app.controller.spec`, `test/app.e2e-spec` | Unit / e2e | e2e boots the full `AppModule` |
| Tooling | `scripts/prescription-metrics.test.mjs`, `scripts/typography.test.mjs`, mobile `report-error` and `report-title` tests | Node test runner | — |

```sh
pnpm --filter api test                  # Jest (ESM)
pnpm --filter api test:cov
node scripts/typography.test.mjs
pnpm typecheck                          # all four workspaces through Turborepo
pnpm contrast && pnpm theme:check && pnpm i18n:check
```

### 8.2 Continuous integration

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs on pushes to `main`, pull requests and manual dispatch, and cancels superseded runs. Steps:
1. Checkout.
2. pnpm (version taken from `packageManager`) and Node 22 with pnpm cache.
3. `pnpm install --frozen-lockfile`.
4. `pnpm contrast` (WCAG report, non-strict).
5. `pnpm theme:check && pnpm i18n:check`.
6. `pnpm typecheck` (the web app runs `next typegen` first).

**Not in CI:** unit and integration tests, lint, builds, and formatting (deliberately off because of CRLF noise).

**Status on 13 Nov 2026:** `pnpm i18n:check` exits 1 locally with 24 unused translation keys, so CI would fail at that step.

### 8.3 Delivery

GitHub Actions submits Android APK builds for both mobile apps to EAS on every branch push and publishes compatible OTA updates to the `preview` channel on `main` ([workflow](../.github/workflows/eas-build.yml)); it requires the repository's `EXPO_TOKEN` Actions secret. The apps prompt users to install OTA updates. Local builds remain available with `pnpm --filter mobile build:apk` and `pnpm --filter pharmacist-mobile build:apk`. API and web deployment steps are not documented beyond the Vercel config.

---

## 9. Design decisions and rationale

The "Source" column says whether the reason is written down in the repo (**Documented**) or reasoned from the code (**Inferred**).

| Decision | Rationale | Trade-off | Source |
| --- | --- | --- | --- |
| pnpm + Turborepo monorepo | Three clients and an API share types, tokens and translations; strict linking and cached tasks keep installs and checks fast | Expo/Metro with pnpm needs care; no single "run everything" command | Inferred |
| NestJS | Modules and DI scale across six domains; guards and pipes centralise auth and validation; first-party Mongoose and Passport integrations | Decorator-heavy; ESM + Jest needs experimental flags | Inferred |
| MongoDB | Member documents evolve and embed naturally (vitals, allergies, address books); TTL indexes and atomic conditional updates cover OTP, rate limits and expiry without Redis | Cross-collection consistency relies on idempotency instead of transactions (except points, which need a replica set); mixed id types | Inferred |
| Visits as durable plans with pre-allocated ids | Multi-step writes (medicines, purchase, points) complete safely on a standalone MongoDB without transactions | Recovery logic lives in application code | Documented ([visit.schema.ts](../apps/api/src/modules/health/visit.schema.ts)) |
| SMS one-time codes, no customer passwords | The phone number is the practical identity; no password storage or resets; Sparrow is a local gateway | SMS cost and deliverability; SIM-swap risk | Inferred |
| Separate staff authentication | Different trust level and lifecycle (pharmacy, role, temporary passwords); distinct secrets prevent token confusion | Two session systems to maintain | Inferred |
| Expo for both apps | One TypeScript/React skill set; packages shared with the web; EAS builds without local native toolchains; web export for testing | Native modules (document scanner) need development builds; frequent SDK upgrades | Inferred |
| Next.js for the portal | App Router, server-side language and metadata, shadcn/ui ecosystem | Data is fetched client-side, so SSR adds little today | Inferred |
| Two LLM providers | Gemini: multimodal input and JSON-schema structured output for prescriptions and reports. Groq: fast, low-cost open-weight chat behind an OpenAI-compatible API | Two vendors and keys; no fallback; different data-processing terms | Inferred |
| Synthetic-only data + human review | Real patient data needs a paid tier and approval; extraction errors are clinically risky, so every line needs a pharmacist decision | Slower review; benefit not yet measured (evaluation gates) | Documented ([README](../README.md), [PRESCRIPTIONS.md](../apps/pharmacist-mobile/PRESCRIPTIONS.md)) |
| Shared Zod schemas | One schema validates model output, stream events and reviews, and generates the JSON Schema sent to Gemini | — | Inferred |
| One design-token source + CI checks | Same brand on React Native and web; contrast and raw-colour guards stop drift | Single light palette, no dark theme | Documented ([ci.yml](../.github/workflows/ci.yml)) |
| ICU i18n with Latin digits | Correct Nepali plurals and selects; clinical numbers stay unambiguous in both languages | All Nepali strings flagged "draft" pending review | Documented ([core.ts](../packages/i18n/src/core.ts)) |
| Family links share names only | Connections between independent accounts must never grant access to health data | No caregiver/proxy access (yet) | Documented ([family-connections.md](family-connections.md)) |
| Point expiry computed at read time | No scheduler or extra infrastructure; balances are always correct when read | Expiry history is derived, not stored | Documented ([maya-points-mvp.md](maya-points-mvp.md)) |

---

## 10. Known gaps and recommended next steps

Snapshot as of 13 Nov 2026, ordered by priority.

**P0 — security**
1. Require member auth and add a rate limit on `POST /ai/ask`.
2. Configure trusted client-IP handling before deploying behind any proxy, otherwise OTP IP limits are shared by all users.

**P1 — platform**
3. Define staging and production: API host (allowing 10 MB uploads), web host, MongoDB replica set, documented deploy steps, CD.
4. Move secrets to a secret manager; plan key rotation with key ids for AES and HMAC material.
5. Observability: centralised logs, alerts on `*_ops_alert` events, error tracking for API, web and mobile, AI and SMS cost monitoring.
6. Backups with tested restores.
7. CI: prune the 24 unused translation keys; add jobs for `pnpm test` and lint.

**P1 — product completeness**
8. Points redemption: the pharmacist "Redeem" screen exists but there is no API (FIFO tranches, OTP confirmation, 50 % bill cap).
9. Wire the Staff list and Add staff screens to the existing admin endpoints. Note that `addStaff` does not set the required `email` field, and the Staff schema does not declare `mustChangePassword`.
10. Web navigation below the `lg` breakpoint: the sidebar is hidden and there is no mobile menu.
11. A pharmacy-side UI for delivery orders (the API exists; no client uses it).

**P2 — hygiene**
12. Remove the unused `@google/generative-ai` dependency and the unused Redis container, or adopt Redis deliberately.
13. The home "allergies" count reads the legacy `allergies` collection, while profiles store allergies on the member document.
14. The mobile Maya Card QR encodes email/name rather than the Maya ID; the web QR links to `/hospital/member/<id>`, which no app implements.
15. The boot-time identity audit scans every member on each (cold) start.
16. Ask Maya logs full responses at debug level.
17. Four of 23 colour pairs fall below WCAG AA (muted text on cream and white, warning text on white, success badge).
18. Documentation drift:
    - The mobile and API READMEs still describe password sign-in.
    - The root README lists demo staff credentials (`maya-pharma-01`) that differ from the seed defaults (`pharmacist01`).
    - The root README mentions a retired `DEMO_ENROLLMENT_ENABLED` flag, which is still listed in `turbo.json`.
19. Retire or document the legacy routes with no client callers (§5.3).

---

## Appendix A — Configuration reference

**API — `apps/api/.env`**

| Variable | Required | Secret | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | no | no | `production` requires an HTTPS `FAMILY_INVITE_WEB_URL` |
| `PORT` | no (3001) | no | Listen port for `server.ts` |
| `CORS_ORIGINS` | for browser clients | no | Comma-separated allowed origins (web, Expo web) |
| `MONGODB_URI` | yes | yes | MongoDB connection string |
| `JWT_SECRET` | yes | yes | Signs customer access tokens |
| `JWT_ACCESS_SECRET` | yes | yes | Signs staff access tokens |
| `JWT_REFRESH_SECRET` | yes | yes | Signs staff refresh tokens |
| `SPARROW_TOKEN` | yes (boot) | yes | Sparrow SMS API token |
| `SPARROW_FROM` | yes | no | Sender identity registered with Sparrow |
| `SPARROW_URL` | yes | no | HTTPS endpoint without credentials, query or fragment |
| `OTP_HMAC_SECRET` | yes | yes | 32-byte base64 key: OTP digests, IP-limit keys, enrollment-proof key |
| `GROQ_API_KEY` | for Ask Maya | yes | Groq API key |
| `PRESCRIPTION_ENABLED` | no (`false`) | no | Enables Gemini extraction and report uploads |
| `GEMINI_API_KEY` | when enabled | yes | Gemini API key |
| `GEMINI_PRESCRIPTION_MODEL` | no | no | `gemini-3.5-flash-lite` (default), `gemini-3.1-flash-lite` or `gemini-3.8-flash`; also used for reports |
| `PRESCRIPTION_MODE` | no (`synthetic`) | no | `synthetic` or `paid-pilot` |
| `PRESCRIPTION_PATIENT_PILOT_APPROVED` | for `paid-pilot` | no | Must be `true` before patient samples are accepted |
| `PRESCRIPTION_AUDIT_KEY` | when enabled | yes | 32-byte base64 AES-256-GCM key for sealed drafts and audits |
| `PRESCRIPTION_MODEL_TIMEOUT_MS` | no (10000) | no | Staff (streaming) model timeout |
| `PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS` | no (20000) | no | Customer extraction timeout |
| `PRESCRIPTION_DAILY_LIMIT` | no (450) | no | Project-wide extractions per day |
| `PRESCRIPTION_RPM_LIMIT` | no (10) | no | Project-wide extractions per minute |
| `FAMILY_INVITE_WEB_URL` | in production | no | Public `/family-invite` URL included in invitation SMS |
| `LOCAL_PHARMACIST_*`, `LOCAL_CUSTOMER_*` | seeds only | test data | Override seed credentials and phone |
| `LOCAL_FAMILY_TEST`, `POINTS_TEST_MONGODB_URI` | tests only | — | Enable database-backed test suites |
| `EVAL_MAX_REQUESTS`, `EVAL_MOBILE_TRACES` | evaluation only | — | Prescription evaluation harness |

**Clients**

| Variable | App | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | mobile, pharmacist-mobile | API base URL. Required, public, baked into builds |
| `EXPO_PUBLIC_PRESCRIPTION_STREAMING` | pharmacist-mobile | `false` switches extraction to JSON mode |
| `NEXT_PUBLIC_API_BASE_URL` | web | API base URL. Required, public |

`DEMO_ENROLLMENT_ENABLED` still appears in `turbo.json` and the README but is no longer read by any code.

## Appendix B — Glossary

| Term | Meaning |
| --- | --- |
| **Maya ID** | Immutable member identifier `MAYA-XXXXXXXXXXXX`, shown on the Maya Card and QR |
| **Member / customer** | An individual account identified by a verified phone number |
| **Staff** | A pharmacy user (`pharmacist` or `admin`) bound to one pharmacy |
| **Enrollment proof** | HMAC-signed, 30-minute token proving a staff member verified a customer's phone with consent |
| **Synthetic sample** | A made-up prescription or report used for testing; required unless the paid pilot is approved |
| **Paid pilot** | `PRESCRIPTION_MODE=paid-pilot`, which allows patient samples once approved |
| **Catalog version** | Version label(s) of the reviewed pharmacy catalog used for matching |
| **Sealed** | JSON encrypted with AES-256-GCM (prescription drafts and audits) |
| **Tranche** | One points award with its own expiry date |
| **Holdout / control group** | The 20 % of members (by Maya ID hash) excluded from scoped point earning so the programme's effect can be measured |
| **SSE** | Server-Sent Events: a one-way HTTP stream from server to client |
