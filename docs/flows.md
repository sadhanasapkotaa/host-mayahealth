# MayaHealth — Flow Diagrams

| | |
| --- | --- |
| **Audience** | Engineers and technical reviewers |
| **Scope** | Every user-facing and system flow in this monorepo, verified against the code on 13 Nov 2026 (commit `a1cc613`) |
| **Companions** | [technical-overview.md](technical-overview.md) (architecture, stack, security, infrastructure) · [product-overview.md](product-overview.md) (features, Maya Points) |
| **Rendering** | Diagrams are [Mermaid](https://mermaid.js.org/). GitHub renders them natively; in VS Code install the *Markdown Preview Mermaid Support* extension |

**Reading the sequence diagrams:** a solid arrow is a request or call, a dashed arrow is a response, and numbered steps follow the order in the code. Endpoints are written as `METHOD /path`. "App or web" means the customer app and the web portal behave the same way.

## Contents

1. Platform — [1.1 System context](#11-system-context-and-data-flows) · [1.2 Authenticated request and token refresh](#12-authenticated-request-and-token-refresh) · [1.3 API boot](#13-api-boot)
2. Navigation — [2.1 Customer app](#21-customer-app-screen-map) · [2.2 Pharmacist app](#22-pharmacist-app-screen-map) · [2.3 Web portal](#23-web-portal-route-map)
3. Identity and access — [3.1 Customer sign-in](#31-customer-sign-in-and-registration-sms-code) · [3.2 One-time code states](#32-one-time-code-states) · [3.3 Customer sessions](#33-customer-session-lifecycle) · [3.4 Staff sign-in](#34-staff-sign-in-forced-password-change-and-silent-refresh) · [3.5 Assisted enrollment](#35-pharmacist-assisted-enrollment)
4. Customer features — [4.1 Home](#41-home-and-dashboard) · [4.2 Vitals](#42-vitals) · [4.3 Medicines](#43-medicines) · [4.4 Prescription photo](#44-prescription-photo-to-medicine-drafts) · [4.5 Reports](#45-report-upload-and-extraction) · [4.6 Family invitation](#46-family-invitation-and-connection) · [4.7 Family states](#47-family-link-states) · [4.8 Delivery](#48-delivery-addresses-and-order-tracking) · [4.9 Order states](#49-delivery-order-states) · [4.10 Ask Maya](#410-ask-maya) · [4.11 Support](#411-support-tickets-web) · [4.12 Profile and settings](#412-profile-health-details-language-and-deactivation) · [4.13 Rewards wallet](#413-rewards-wallet)
5. Pharmacist features — [5.1 Serving a customer](#51-serving-a-customer-at-the-counter) · [5.2 Dashboard](#52-dashboard-and-todays-activity) · [5.3 Health check](#53-health-check-and-screening) · [5.4 Prescription extraction](#54-prescription-extraction-streaming) · [5.5 Line review](#55-reviewing-an-extracted-line) · [5.6 Saving a visit](#56-saving-a-visit) · [5.7 Redeem points](#57-redeem-points-ui-only)
6. Maya Points — [6.1 Award decision](#61-award-decision-for-health-checks-and-profile-sections) · [6.2 Tranche states](#62-points-tranche-states)
7. Engineering — [7.1 Continuous integration](#71-continuous-integration) · [7.2 Android tester builds](#72-android-tester-builds)

---

## 1. Platform

### 1.1 System context and data flows

```mermaid
flowchart LR
    subgraph clients ["Clients"]
        CA["Customer app<br/>Expo · apps/mobile"]
        WEB["Web portal<br/>Next.js · apps/web"]
        PA["Pharmacist app<br/>Expo · apps/pharmacist-mobile"]
    end
    subgraph api ["API · NestJS · apps/api"]
        AUTH["AuthModule<br/>/auth"]
        IDN["IdentityModule<br/>/members"]
        HLT["HealthModule<br/>/health · /delivery"]
        RWD["RewardsModule"]
        STF["StaffAuthModule<br/>/staff-auth"]
        AIM["AiModule<br/>/ai"]
    end
    DB[("MongoDB 7")]
    GEM["Google Gemini"]
    GRQ["Groq"]
    SMS["Sparrow SMS"]
    CA -->|"REST · member JWT"| AUTH
    CA --> IDN
    CA --> HLT
    CA --> AIM
    WEB -->|"REST · member JWT"| AUTH
    WEB --> IDN
    WEB --> HLT
    WEB --> AIM
    PA -->|"REST · staff JWT"| STF
    PA --> IDN
    PA -->|"REST + SSE · staff JWT"| HLT
    AUTH -->|"OTP codes"| SMS
    IDN -->|"family invitations"| SMS
    HLT -->|"prescriptions and reports"| GEM
    AIM -->|"chat"| GRQ
    AUTH --> RWD
    IDN --> RWD
    HLT --> RWD
    AUTH --> DB
    IDN --> DB
    HLT --> DB
    RWD --> DB
    STF --> DB
```

Redis appears in `docker-compose.yml` but no code uses it; OTP state, rate limits and leases live in MongoDB with TTL indexes.

### 1.2 Authenticated request and token refresh

```mermaid
sequenceDiagram
    autonumber
    participant U as Client (app, web or pharmacist app)
    participant A as API
    participant M as MongoDB
    U->>A: request with Authorization Bearer access token
    A->>A: guard verifies JWT signature and expiry
    A->>M: strategy checks the account (members also need a live session)
    alt token accepted
        A-->>U: 200 response
    else access token expired or session revoked
        A-->>U: 401
        Note over U: concurrent 401s share one refresh call
        U->>A: POST /auth/refresh or /staff-auth/refresh with refresh token
        A->>M: find token by SHA-256 hash, not revoked, not expired
        alt refresh token valid
            A->>M: revoke the old token, store the new hash (rotation)
            A-->>U: new access token and refresh token
            U->>A: replay the original request once
            A-->>U: 200 response
        else refresh token invalid
            A-->>U: 401
            U->>U: clear stored session and caches, go to sign-in
        end
    end
```

Code: [mobile client.ts](../apps/mobile/src/lib/api/client.ts#L63-L100) · [web client.ts](../apps/web/lib/api/client.ts#L105-L155) · [pharmacist api-client.ts](../apps/pharmacist-mobile/src/lib/api-client.ts#L188-L227) · [jwt.strategy.ts](../apps/api/src/modules/auth/strategies/jwt.strategy.ts) · [refresh-token.service.ts](../apps/api/src/modules/auth/refresh-token.service.ts#L68-L90)

### 1.3 API boot

```mermaid
sequenceDiagram
    autonumber
    participant H as Entry (server.ts or main.ts)
    participant N as Nest application
    participant M as MongoDB
    H->>N: NestFactory.create(AppModule)
    N->>N: ConfigModule loads .env and runs validateEnvironment
    alt invalid or missing configuration
        N-->>H: throws, boot fails
    end
    N->>M: Mongoose connects with MONGODB_URI
    H->>N: configureApp (cache headers, CORS allowlist, ValidationPipe)
    H->>N: init or listen
    N->>M: onModuleInit hooks
    Note over N,M: AuthService audits every member phone identity and builds unique indexes
    Note over N,M: OtpService and FamilyService build indexes, FamilyService validates FAMILY_INVITE_WEB_URL
    alt server.ts
        N-->>H: listening on PORT (default 3001)
    else main.ts (serverless)
        N-->>H: Express instance cached for warm invocations
    end
```

Code: [server.ts](../apps/api/src/server.ts) · [main.ts](../apps/api/src/main.ts) · [app.module.ts](../apps/api/src/app.module.ts) · [prescription.config.ts](../apps/api/src/prescription.config.ts) · [auth.service.ts](../apps/api/src/modules/auth/auth.service.ts#L30-L65)

---

## 2. Navigation

### 2.1 Customer app screen map

```mermaid
flowchart TD
    subgraph tabs ["Bottom tabs"]
        Home["Home<br/>Maya ID · overview · recent activity"]
        Vitals["Vitals"]
        Meds["Meds<br/>list · add · prescription photo"]
        Maya["Ask Maya"]
        More["More"]
    end
    subgraph moremenu ["More menu"]
        Reports["Reports<br/>upload · search · reader"]
        Family["Family<br/>invitations · connections"]
        Delivery["Delivery<br/>addresses · orders"]
        Rewards["Rewards<br/>Maya Points"]
        Health["Health details<br/>blood group · allergies"]
        Profile["Profile<br/>name · DOB · phone · address"]
        Settings["Settings<br/>language · logout · deactivate"]
    end
    Launch(["App launch"]) --> Session{"Stored session?"}
    Session -->|"no"| Welcome["Welcome"]
    Welcome --> Login["Sign in or register<br/>SMS code"]
    Session -->|"yes"| Home
    Login -->|"verified"| Home
    Home --> Card["Maya Card QR"]
    Home -->|"avatar"| Settings
    More --> Reports
    More --> Family
    More --> Delivery
    More --> Rewards
    More --> Health
    More --> Profile
    More --> Settings
    Settings -->|"logout or deactivate"| Login
```

Code: [app/_layout.tsx](../apps/mobile/src/app/_layout.tsx) · [app/index.tsx](../apps/mobile/src/app/index.tsx) · [(app)/_layout.tsx](../apps/mobile/src/app/(app)/_layout.tsx) · [more/index.tsx](../apps/mobile/src/app/(app)/more/index.tsx)

### 2.2 Pharmacist app screen map

```mermaid
flowchart TD
    Start(["App launch"]) --> AuthState{"authState"}
    AuthState -->|"loading"| Splash["Splash"]
    AuthState -->|"unauthenticated"| Login["Staff login"]
    AuthState -->|"needsPasswordChange"| ChangePw["Change temporary password"]
    AuthState -->|"authenticated"| Home["Home<br/>today's stats · quick actions"]
    Login --> AuthState
    ChangePw --> AuthState
    Home --> Lookup["Find customer<br/>search by phone"]
    Home --> Activity["Today's activity<br/>purchases · enrollments · customers"]
    Home --> Profile["Staff profile<br/>language · change password · logout"]
    Home --> Redeem["Redeem points<br/>UI only"]
    Lookup -->|"member found"| Service["Choose service"]
    Lookup -->|"recorded medicine or Record medicines"| Purchase
    Lookup -->|"no member, enroll"| Consent["Consent"]
    Consent --> Otp["Verify customer phone<br/>SMS code"]
    Otp --> Enroll["Customer details<br/>optional vitals"]
    Enroll -->|"Maya ID created"| Service
    Service --> Check["Health check"]
    Service --> Purchase["Record medicines<br/>prescription review · total price"]
    Check --> Snapshot["Health snapshot"]
    Snapshot -->|"record medicines"| Purchase
    Snapshot -->|"skip"| Home
    Purchase -->|"view customer"| Record["Customer record<br/>medicines · purchases"]
    Purchase -->|"done"| Home
    Profile -->|"logout"| Login
```

Add staff and Staff list screens are registered in the router but nothing links to them and they do not call the API.

Code: [app/_layout.tsx](../apps/pharmacist-mobile/src/app/_layout.tsx) · [auth-context.tsx](../apps/pharmacist-mobile/src/lib/auth-context.tsx#L193-L199) · [(app)/_layout.tsx](../apps/pharmacist-mobile/src/app/(app)/_layout.tsx)

### 2.3 Web portal route map

```mermaid
flowchart LR
    subgraph authgroup ["(auth) group · signed-in users go to /dashboard"]
        Login["/login"]
    end
    subgraph protected ["(protected) group · signed-out users go to /login"]
        Dash["/dashboard"]
        Records["/records"]
        Meds["/medications"]
        Delivery["/delivery"]
        FamilyPage["/family"]
        Rewards["/rewards"]
        Ask["/ask-maya"]
        Support["/support"]
        Profile["/profile"]
        Settings["/settings"]
        MayaId["/maya-id"]
    end
    Root["/"] -->|"redirect"| Dash
    Invite["/family-invite<br/>public landing page"] -->|"sign in or register"| Login
    Invite -->|"review invitations"| FamilyPage
    Login -->|"verified"| Dash
    Login -->|"verified with next=family"| FamilyPage
    Dash --> MayaId
    Dash --> Rewards
    Dash --> Records
    Dash --> Meds
```

The sidebar links every protected page but is hidden below the `lg` breakpoint. Guards run in the browser (`sessionStorage` tokens); there is no Next.js middleware.

Code: [app/page.tsx](../apps/web/app/page.tsx) · [(auth)/layout.tsx](../apps/web/app/(auth)/layout.tsx) · [(protected)/layout.tsx](../apps/web/app/(protected)/layout.tsx) · [app-shell.tsx](../apps/web/components/layout/app-shell.tsx)

---

## 3. Identity and access

### 3.1 Customer sign-in and registration (SMS code)

```mermaid
sequenceDiagram
    autonumber
    actor P as Customer
    participant C as App or web
    participant A as API (AuthController)
    participant O as OtpService
    participant M as MongoDB
    participant S as Sparrow SMS
    P->>C: phone number (and full name when registering)
    C->>C: normalizePhone (97 or 98 plus 8 digits, optional 977 prefix)
    C->>A: POST /auth/otp/request (phoneNumber, purpose, fullName)
    A->>M: is the number eligible for this purpose?
    A->>O: request(input, socket IP, eligible)
    O->>M: reserve IP budget (20 per hour, 5 per minute)
    O->>M: reserve phone budget (60 s cooldown, 5 per hour), new generation, pending
    alt a limit is exceeded
        O-->>C: 429 with retryAfter
    else not eligible (unknown on login, inactive, legacy family profile)
        O->>M: challenge burned
        O-->>C: same neutral message, no SMS sent
    else eligible
        O->>M: store salt and HMAC digest of a random 6-digit code
        O->>S: send code
        O->>M: challenge active, expires in 5 minutes
        O-->>C: message, expiresIn 300, retryAfter 60
    end
    S-->>P: SMS with the code
    P->>C: 6-digit code
    C->>A: POST /auth/otp/verify (phoneNumber, purpose, otp)
    A->>O: verify(input, socket IP)
    O->>M: reserve verify budget (60 per minute per IP)
    O->>M: timing-safe digest compare, compare-and-swap on attempts
    alt wrong or expired code
        O-->>C: 401 (the fifth miss burns the code)
    else correct code
        O->>M: challenge consumed
        A->>M: mark phone verified, or create member with a new Maya ID (register)
        A->>M: revoke all earlier sessions, store new refresh-token hash
        A->>M: evaluate profile points
        A-->>C: accessToken, refreshToken, member
        C->>C: save session, open Home or Dashboard
    end
```

Code: [auth.controller.ts](../apps/api/src/modules/auth/auth.controller.ts) · [otp.service.ts](../apps/api/src/modules/auth/otp.service.ts#L202-L430) · [auth.service.ts](../apps/api/src/modules/auth/auth.service.ts#L71-L161) · [mobile login.tsx](../apps/mobile/src/app/(auth)/login.tsx) · [web auth-form.tsx](../apps/web/components/auth/auth-form.tsx)

### 3.2 One-time code states

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: request passes IP and phone limits
    pending --> active: SMS accepted by Sparrow
    pending --> burned: ineligible number or SMS failure
    active --> consumed: correct code before expiry
    active --> burned: fifth wrong code
    active --> pending: new request after the 60 s cooldown
    burned --> pending: new request after the cooldown
    consumed --> pending: new request after the cooldown
    note right of active
        expires 5 minutes after the request
        only an HMAC digest of the code is stored
    end note
```

One `otp_challenges` document per phone holds the challenge and the limiter state; a TTL index removes it an hour after the last request.

### 3.3 Customer session lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant D1 as Device 1
    participant D2 as Device 2
    participant A as API
    participant M as MongoDB (refresh_tokens)
    D1->>A: verify SMS code
    A->>M: revoke all sessions of the member, insert token T1 for session S1
    A-->>D1: access JWT (S1, 15 min) and T1 (30 days)
    D1->>A: POST /auth/refresh (T1)
    A->>M: revoke T1, insert T2 for S1 with replacedByTokenHash
    A-->>D1: new access JWT (S1) and T2
    D2->>A: verify SMS code on another device
    A->>M: revoke every live token including T2, insert T3 for session S2
    A-->>D2: access JWT (S2) and T3
    D1->>A: any request with an access JWT for S1
    A->>M: session S1 has no live token
    A-->>D1: 401, refresh also fails, device 1 is signed out
    D2->>A: POST /auth/logout (T3)
    A->>M: revoke T3
    Note over D2,A: access JWTs for S2 stop working immediately
```

Staff sessions differ: several can coexist, and a staff access token stays valid until it expires (15 min) even after logout.

### 3.4 Staff sign-in, forced password change and silent refresh

```mermaid
sequenceDiagram
    autonumber
    actor St as Staff member
    participant PA as Pharmacist app (AuthProvider)
    participant A as API (/staff-auth)
    participant M as MongoDB
    PA->>PA: on launch read stored tokens
    alt tokens stored
        PA->>A: POST /staff-auth/refresh
        A->>M: verify refresh JWT, find its hash, staff still active
        A->>M: revoke the old hash, store the new hash
        A-->>PA: new tokens
        PA->>PA: restore staff profile, authenticated or needsPasswordChange
    else no tokens or refresh rejected
        PA->>PA: unauthenticated
    end
    St->>PA: staff ID and password
    PA->>A: POST /staff-auth/login
    A->>M: find staff, bcrypt compare (cost 12)
    A-->>PA: access JWT (15 min), refresh JWT (7 days), staff profile
    alt mustChangePassword
        PA->>St: forced Change password screen
        St->>PA: current password and a new one (12 or more characters)
        PA->>A: POST /staff-auth/change-password
        A->>M: verify current password, store new bcrypt hash
    end
    PA->>PA: authenticated, show Home
    Note over PA,A: the provider refreshes again whenever the app returns to the foreground
```

Code: [auth-context.tsx](../apps/pharmacist-mobile/src/lib/auth-context.tsx) · [api-client.ts](../apps/pharmacist-mobile/src/lib/api-client.ts#L115-L142) · [staff-auth.service.ts](../apps/api/src/modules/staff/staff-auth.service.ts) · [staff-jwt.strategy.ts](../apps/api/src/modules/staff/staff-jwt.strategy.ts)

### 3.5 Pharmacist-assisted enrollment

```mermaid
sequenceDiagram
    autonumber
    actor St as Staff member
    actor Cu as Customer
    participant PA as Pharmacist app
    participant A as API (/members)
    participant M as MongoDB
    participant S as Sparrow SMS
    St->>PA: search the phone in Find customer
    PA->>A: GET /members/lookup?phone=
    A-->>PA: member null
    St->>PA: Enroll new customer
    PA->>Cu: consent screen in customer view
    Cu->>PA: Yes, I agree
    PA->>PA: beginEnrollment, new requestId (UUID)
    PA->>A: POST /members/enrollment/otp/request (phone, requestId, consentAccepted)
    alt number already belongs to a member
        A-->>PA: 409 use customer lookup
    else new number
        A->>M: challenge with purpose enrollment, bound to staff, pharmacy and requestId
        A->>S: send code to the customer
        A-->>PA: expiresIn, retryAfter
    end
    S-->>Cu: SMS code
    Cu->>St: reads the code aloud
    St->>PA: enter the code
    PA->>A: POST /members/enrollment/otp/verify
    A->>M: verify and consume (same staff, pharmacy and requestId only)
    A-->>PA: verificationProof (HMAC-signed, valid 30 min)
    St->>PA: customer name and optional vitals
    PA->>A: POST /members/enroll (proof, requestId, fullName, phone, vitals)
    A->>A: check signature, staff, pharmacy, phone, requestId and expiry
    alt proof invalid or expired
        A-->>PA: 401, the app returns to the code step
    else valid
        A->>M: create member (Maya ID, verified phone, consent time, staff and pharmacy, vitals)
        A-->>PA: memberId, mayaId
        PA->>St: Customer enrolled, continue to services
    end
    Note over PA,A: retrying with the same requestId returns the same member, the customer signs in later with their own SMS code
```

Code: [consent.tsx](../apps/pharmacist-mobile/src/app/(app)/consent.tsx) · [otp.tsx](../apps/pharmacist-mobile/src/app/(app)/otp.tsx) · [enrollment-vitals.tsx](../apps/pharmacist-mobile/src/app/(app)/enrollment-vitals.tsx) · [enrollment-store.ts](../apps/pharmacist-mobile/src/lib/enrollment-store.ts) · [enrollment-verification.service.ts](../apps/api/src/modules/identity/enrollment-verification.service.ts) · [members.service.ts](../apps/api/src/modules/identity/members.service.ts#L36-L112)

---

## 4. Customer features

### 4.1 Home and dashboard

```mermaid
sequenceDiagram
    autonumber
    participant C as App Home or web Dashboard
    participant A as API (HealthService.getOverview)
    participant M as MongoDB
    C->>A: GET /health/overview
    Note over A,M: seven reads run in parallel
    A->>M: count records, active medicines, legacy allergies
    A->>M: latest 5 records excluding check-ins
    A->>M: reward tranches (available balance)
    A->>M: accepted family connections, medicine list
    A-->>C: records, medicines, allergies, recentActivity, rewardPoints, family, medications
    C->>A: GET /members/me
    A-->>C: profile with Maya ID and computed age
    C->>C: update cached member, render Maya ID card, metrics and activity
    opt Show Maya Card
        C->>C: app shows a QR modal, web shows a card modal with QR and vitals
    end
```

The app refetches both on every screen focus; the web fetches once per page load.

### 4.2 Vitals

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer (app Vitals tab or web Records)
    participant P as Pharmacist app (lookup, health check)
    participant A as API
    participant M as MongoDB (members.currentVitals)
    loop every 15 s while visible
        C->>A: GET /health/vitals
        A-->>C: values with metadata (updatedAt, source)
    end
    C->>A: PATCH /health/vitals (only the changed readings)
    A->>A: validateVitals (known keys, positive numbers, both BP values, SpO2 at most 100)
    A->>M: set currentVitals and its metadata, source customer
    A-->>C: updated snapshot
    P->>A: PATCH /health/members/:memberId/vitals
    A->>M: same partial update, source pharmacist
    A-->>P: updated snapshot
    Note over C,M: no history is kept, a new reading overwrites the previous value
```

Code: [vitals.service.ts](../apps/api/src/modules/identity/vitals.service.ts) · [health.controller.ts](../apps/api/src/modules/health/health.controller.ts#L51-L73) · [mobile vitals-panel.tsx](../apps/mobile/src/components/vitals-panel.tsx)

### 4.3 Medicines

```mermaid
flowchart TD
    List["GET /health/medications<br/>sorted by status, refill date, name"] --> View["Medicine list<br/>next dose · refill · instructions"]
    View -->|"Add"| Form["Medicine form<br/>name · strength · form · dose · frequency · duration<br/>dose times · dates · quantity · refills · prescriber · notes"]
    View -->|"Edit"| Form
    Form --> ClientCheck{"validMedicineSchedule<br/>HH:mm times · ISO dates · start before end"}
    ClientCheck -->|"invalid"| Form
    ClientCheck -->|"valid, new"| Create["POST /health/medications"]
    ClientCheck -->|"valid, existing"| Update["PATCH /health/medications/:id"]
    Create --> ServerCheck{"validateMedicineDetails<br/>field allowlist · types · dates"}
    Update --> ServerCheck
    ServerCheck -->|"400"| Form
    ServerCheck -->|"ok"| Store[("medicines")]
    View -->|"Pause or reactivate"| Status["PATCH status active or inactive"]
    View -->|"Delete"| Del["DELETE /health/medications/:id"]
    Status --> Store
    Del --> Store
    Store --> Refresh["invalidate queries and refetch"]
    Refresh --> View
    View -.->|"every minute"| Next["nextDose recalculated in Nepal time"]
```

Every write is scoped to the member id from the JWT (`{ _id, memberId }`). Code: [medicine-details.ts](../apps/api/src/modules/health/medicine-details.ts) · [medication.ts](../packages/types/src/medication.ts) · [medications.tsx](../apps/mobile/src/app/(app)/medications.tsx) · [Medications.tsx](../apps/web/components/medications/Medications.tsx)

### 4.4 Prescription photo to medicine drafts

```mermaid
sequenceDiagram
    autonumber
    actor P as Customer
    participant C as App or web
    participant A as API (/health/member-prescriptions)
    participant G as Gemini
    participant M as MongoDB
    P->>C: take a photo or choose an image
    C->>C: preview, require the synthetic-sample confirmation
    C->>C: resize to 2000 px, JPEG quality 0.85, 0.65 or 0.45 until it is 2 MB or less
    C->>A: POST extract (file, clientRequestId, sampleKind synthetic)
    A->>M: reserve quota (6 per minute per member, project limits, one in flight)
    alt extraction disabled or a limit is hit
        A-->>C: 503 EXTRACTION_DISABLED or 429
        C->>P: offer manual entry
    else reserved
        A->>A: JPEG bytes, size and dimensions checked with sharp
        A->>M: draft running, catalog snapshot
        A->>G: structured extraction (JSON schema, temperature 0, 20 s timeout)
        G-->>A: patient, doctor, date, up to 20 medicine lines
        A->>A: split strength, normalise units, match catalog, set flags
        A->>M: seal the result, draft complete
        A-->>C: requestId and lines
        C->>P: editable drafts, flagged lines marked for review
        P->>C: edit, remove or add medicines, then Save
        loop each draft
            C->>A: POST /health/medications
        end
    end
    Note over A,M: members use the catalog of the virtual pharmacy member-portal, which is normally empty, so lines usually carry a no-match flag
```

Code: [member-prescription.controller.ts](../apps/api/src/modules/health/member-prescription.controller.ts) · [prescription.service.ts](../apps/api/src/modules/health/prescription.service.ts#L119-L304) · [mobile prescription.service.ts](../apps/mobile/src/services/prescription.service.ts) · [web prescription-upload.ts](../apps/web/lib/prescription-upload.ts)

### 4.5 Report upload and extraction

```mermaid
flowchart TD
    Pick["Choose PDF, JPEG or PNG"] --> Size{"10 MB or less?"}
    Size -->|"no"| TooBig["Size error"]
    Size -->|"yes"| Confirm{"Synthetic sample confirmed?"}
    Confirm -->|"no"| Cancel(["Cancelled"])
    Confirm -->|"yes"| Key["Reuse the clientRequestId for the same file<br/>otherwise a new UUID"]
    Key --> Post["POST /health/reports/extract<br/>file · clientRequestId · sampleKind"]
    Post --> Guard{"Extraction enabled<br/>and quota free?"}
    Guard -->|"no"| Busy["503 or 429"]
    Guard -->|"yes"| Seen{"Record with this clientRequestId?"}
    Seen -->|"same SHA-256"| Existing["Return the existing record"]
    Seen -->|"different file"| Conflict["409 REPORT_REQUEST_CONFLICT"]
    Seen -->|"none"| Kind{"File type"}
    Kind -->|"PDF"| Pdf["pdf.js text layer<br/>max 20 pages · 15 s"]
    Pdf --> Complete{"Every page has text<br/>and no embedded images?"}
    Complete -->|"yes"| Text["Extracted text"]
    Complete -->|"no"| Gem["Gemini verbatim transcription<br/>temperature 0 · 30 s"]
    Kind -->|"JPEG or PNG"| Sharp["sharp: verify format, auto-rotate,<br/>resize to 2400 px, JPEG 90"]
    Sharp --> Gem
    Kind -->|"other"| Unsupported["415 unsupported type"]
    Gem -->|"complete"| Text
    Gem -->|"timeout or incomplete"| Failed["502 or 504, nothing saved"]
    Text --> Empty{"Empty or over 500,000 characters?"}
    Empty -->|"yes"| Rejected["400, nothing saved"]
    Empty -->|"no"| Save[("medical_records<br/>type report · extractedText · provider · model · hash")]
    Save --> Show["Reports list · search · full-text reader"]
    Existing --> Show
```

The file bytes are processed in memory and never stored. Code: [report.controller.ts](../apps/api/src/modules/health/report.controller.ts) · [report.service.ts](../apps/api/src/modules/health/report.service.ts) · [mobile reports.tsx](../apps/mobile/src/app/(app)/more/reports.tsx) · [web records page](../apps/web/app/(protected)/records/page.tsx)

### 4.6 Family invitation and connection

```mermaid
sequenceDiagram
    autonumber
    actor In as Inviter
    actor Re as Recipient
    participant C1 as Inviter app or web
    participant A as API (/members/family)
    participant M as MongoDB (family_links)
    participant S as Sparrow SMS
    participant W as Web /family-invite
    participant C2 as Recipient app or web
    In->>C1: recipient phone and an optional private label
    C1->>A: POST invitations (phone, relationship)
    A->>M: upsert the link for the phone pair, new invitationId, expires in 7 days
    A->>M: reserve SMS budgets (pair 60 s and 5 per day, sender 20, recipient 10)
    A->>S: SMS with a link to /family-invite?invitation=id
    A->>M: delivery queued or failed
    A-->>C1: outgoing invitation (masked phone, delivery status)
    S-->>Re: invitation SMS
    Re->>W: open the link (the page shows no inviter details)
    W->>C2: sign in or register with their own SMS code
    C2->>A: GET invitations
    A->>M: pending invitations addressed to the verified phone
    A-->>C2: incoming invitation with the inviter's display name
    alt accept
        Re->>C2: accept with an optional private label
        C2->>A: POST invitations/:id/accept
        A->>M: accepted, recipientId, memberPair
    else decline
        C2->>A: POST invitations/:id/decline
    end
    Note over C1,C2: connected people see each other's display name and their own label, never health data
```

Code: [family.service.ts](../apps/api/src/modules/identity/family.service.ts) · [family.schema.ts](../apps/api/src/modules/identity/family.schema.ts) · [family-invite/page.tsx](../apps/web/app/family-invite/page.tsx) · [family-screen.tsx](../apps/mobile/src/screens/family-screen.tsx) · [docs/family-connections.md](family-connections.md)

### 4.7 Family link states

```mermaid
stateDiagram-v2
    [*] --> pending: invite (new invitationId)
    pending --> pending: resend after 60 s
    pending --> accepted: recipient accepts
    pending --> declined: recipient declines
    pending --> cancelled: inviter cancels
    pending --> expired: 7 days pass (computed when read)
    accepted --> accepted: either side edits their private label
    accepted --> unlinked: either side unlinks
    declined --> pending: invite again (new invitationId)
    cancelled --> pending: invite again (new invitationId)
    expired --> pending: invite again (new invitationId)
    unlinked --> pending: invite again (new invitationId)
```

A new invitationId per generation means stale links in old SMS messages cannot accept or unlink a later connection.

### 4.8 Delivery addresses and order tracking

```mermaid
sequenceDiagram
    autonumber
    participant C as App or web (Delivery)
    participant A as API (/delivery)
    participant M as MongoDB
    participant Ph as Pharmacy system (staff token)
    C->>A: POST /delivery/addresses (label, recipient, phone, street, city, landmark, instructions)
    A->>A: validateAddress (required fields, lengths, Nepal mobile)
    A->>M: append to the address book, the first address becomes default (one atomic update)
    A-->>C: addresses and defaultAddressId
    C->>A: PATCH addresses/:id/default or DELETE addresses/:id
    Note over A,M: deleting the default promotes the first remaining address
    Ph->>A: GET /delivery/staff/members/:memberId/addresses
    Ph->>A: POST /delivery/staff/orders (memberId, addressId, pharmacyName, items)
    A->>M: copy the address into the order, status placed, first history entry
    loop every 30 s while visible
        C->>A: GET /delivery/orders
        A-->>C: newest 100 orders with history and estimate
    end
    Ph->>A: PATCH /delivery/staff/orders/:id (next status, note, estimatedDelivery)
    A->>M: update only if the status is unchanged since it was read, push history
    alt another update won the race
        A-->>Ph: 409 refresh and try again
    end
    Note over Ph,A: there is no pharmacist UI for orders yet, staff endpoints are for pharmacy systems
```

Code: [delivery.service.ts](../apps/api/src/modules/health/delivery.service.ts) · [delivery.controller.ts](../apps/api/src/modules/health/delivery.controller.ts) · [apps/api/docs/delivery.md](../apps/api/docs/delivery.md)

### 4.9 Delivery order states

```mermaid
stateDiagram-v2
    direction LR
    state "out-for-delivery" as out_for_delivery
    [*] --> placed: staff creates the order
    placed --> confirmed
    confirmed --> preparing
    preparing --> out_for_delivery
    out_for_delivery --> delivered
    placed --> cancelled
    confirmed --> cancelled
    preparing --> cancelled
    delivered --> [*]
    cancelled --> [*]
```

Every transition appends `{status, at, note}` to the order's history; terminal states cannot change.

### 4.10 Ask Maya

```mermaid
sequenceDiagram
    autonumber
    actor P as Customer
    participant C as App or web
    participant A as API (/ai/ask)
    participant G as Groq
    P->>C: question or a suggested prompt
    C->>A: POST /ai/ask (question, up to 2,000 characters)
    Note over A: no auth guard and no rate limit today
    A->>G: chat completion with model openai/gpt-oss-120b
    Note over A,G: system prompt says Maya is not a doctor, temperature 0.7, at most 1,500 tokens, no history, no health data
    alt answer returned
        G-->>A: choices[0].message.content
        A-->>C: answer
        C->>P: render as Markdown
    else Groq error or missing key
        A-->>C: 500 Maya could not answer right now
        C->>P: show the error, keep the question for a retry
    end
```

Code: [ai.service.ts](../apps/api/src/modules/ai/ai.service.ts) · [maya.tsx](../apps/mobile/src/app/(app)/maya.tsx) · [ask-maya page](../apps/web/app/(protected)/ask-maya/page.tsx)

### 4.11 Support tickets (web)

```mermaid
sequenceDiagram
    autonumber
    participant W as Web /support
    participant A as API (/health/support/tickets)
    participant M as MongoDB (supporttickets)
    W->>A: GET tickets
    A->>M: the member's tickets, newest first
    A-->>W: tickets
    W->>A: POST (subject, message, category, priority)
    A->>M: create the ticket with status open
    A-->>W: ticket
    Note over W,M: categories are account, health-records, medications, family, rewards and other, priority is normal or urgent, there is no staff tooling in this repo
```

### 4.12 Profile, health details, language and deactivation

```mermaid
sequenceDiagram
    autonumber
    participant C as App or web
    participant A as API (/members/me)
    participant M as MongoDB
    participant R as RewardsService
    C->>A: PATCH /members/me (name, DOB, contact phone, address, language, blood group, allergies, allergiesConfirmed)
    A->>A: DTO validation, DOB not in the future in Nepal time, contact phone normalised
    Note over A: changing the allergy list clears the confirmation unless allergiesConfirmed is sent again
    A->>M: update the member
    A->>R: evaluateProfile (identity, DOB, address, blood group, confirmed allergies)
    A-->>C: profile with computed age
    Note over C: the language choice is also kept on the device (app) or in the maya_locale cookie (web)
    C->>A: PATCH /members/me/deactivate
    A->>M: isActive false
    C->>A: POST /auth/logout
    C->>C: clear the session, back to sign-in
    Note over A,M: inactive accounts cannot request codes, their data is kept
```

Code: [members.service.ts](../apps/api/src/modules/identity/members.service.ts#L120-L238) · [update-profile.dto.ts](../apps/api/src/modules/auth/dto/update-profile.dto.ts) · [health-details.tsx](../apps/mobile/src/app/(app)/more/health-details.tsx) · [web profile page](../apps/web/app/(protected)/profile/page.tsx)

### 4.13 Rewards wallet

```mermaid
sequenceDiagram
    autonumber
    participant C as App or web (Rewards)
    participant A as API (/health/rewards)
    participant M as MongoDB
    C->>A: GET /health/rewards
    A->>M: all reward tranches of the member, member profile
    A->>A: walletSummary at the current time
    Note over A: a tranche past expiresAt counts as expired and adds an expiry entry to the history
    A-->>C: available, pending, redeemed, expired, nextExpiry, profileSections, activities
    C->>C: balance (100 points = NPR 100), next expiry, earning rules, section status, history
```

Code: [wallet-summary.ts](../apps/api/src/modules/rewards/wallet-summary.ts) · [rewards.service.ts](../apps/api/src/modules/rewards/rewards.service.ts#L366-L392)

---

## 5. Pharmacist features

### 5.1 Serving a customer at the counter

```mermaid
flowchart TD
    Arrive(["Customer at the counter"]) --> Search["Find customer by phone"]
    Search --> Found{"Member found?"}
    Found -->|"no"| Enroll["Enrollment<br/>consent · SMS code · details · Maya ID"]
    Found -->|"yes"| Review["Maya ID, vitals, recorded medicines"]
    Enroll --> Choose{"Service"}
    Review --> Choose
    Choose -->|"Health check"| HC["Measure BP, pulse, sugar, SpO2, weight<br/>hospital and doctor"]
    HC --> Snap["Review the snapshot with the customer<br/>confirm clinical eligibility if approved"]
    Snap --> SaveHC["Save screening"]
    SaveHC --> Next{"Record medicines now?"}
    Next -->|"no"| Done(["Back to home"])
    Next -->|"yes"| RM["Record medicines"]
    Choose -->|"Record medicines"| RM
    RM --> Rx{"Prescription to read?"}
    Rx -->|"yes"| Scan["Scan or upload a synthetic prescription<br/>review every line"]
    Rx -->|"no"| Manual["Add medicines by hand<br/>or include recorded ones"]
    Scan --> Price["Total price in NPR"]
    Manual --> Price
    Price --> SaveVisit["Save visit<br/>medicines · purchase · points"]
    SaveVisit --> Record["View the customer record"]
    SaveVisit --> Done
```

### 5.2 Dashboard and today's activity

```mermaid
sequenceDiagram
    autonumber
    participant PA as Pharmacist app (Home and Activity)
    participant A as API (/health/dashboard)
    participant M as MongoDB
    PA->>A: GET stats
    A->>A: today's bounds in Asia/Kathmandu (UTC+5:45)
    A->>M: purchases today at this pharmacy
    A->>M: members enrolled today at this pharmacy
    A->>M: distinct customers with a purchase or health check today
    A-->>PA: purchasesToday, newEnrollmentsToday, customersToday
    PA->>A: GET activity
    A->>M: today's purchases, enrollments and customer names
    A-->>PA: lists for the Purchases, Enrollments and Customers tabs
    Note over PA,A: pharmacyId always comes from the staff token, never from the request
```

Code: [health.service.ts](../apps/api/src/modules/health/health.service.ts#L98-L182) · [index.tsx](../apps/pharmacist-mobile/src/app/(app)/index.tsx) · [activity.tsx](../apps/pharmacist-mobile/src/app/(app)/activity.tsx)

### 5.3 Health check and screening

```mermaid
sequenceDiagram
    autonumber
    actor St as Staff member
    participant PA as Pharmacist app
    participant A as API
    participant M as MongoDB
    participant R as RewardsService
    PA->>A: GET /health/members/:memberId/vitals (previous readings for reference)
    St->>PA: hospital, doctor, readings, diagnostic notes
    PA->>PA: hospital and doctor required, at least one reading, BP pair, positive values, SpO2 at most 100
    PA->>St: health snapshot to review with the customer
    St->>PA: optionally confirm clinical eligibility, then continue
    PA->>A: POST /health/screenings (memberId, vitals, clinicalEligible, hospital, doctor, notes)
    A->>A: validateVitals
    A->>M: update currentVitals with source pharmacist
    A->>M: create a health-check record with staffId and pharmacyId
    A->>R: awardHealthCheck(member, record)
    R-->>A: 20 points awarded, or suppressed with a reason
    A-->>PA: saved record
    PA->>St: Health check complete, record medicines or go home
```

Code: [health-check.tsx](../apps/pharmacist-mobile/src/app/(app)/health-check.tsx) · [health-snapshot.tsx](../apps/pharmacist-mobile/src/app/(app)/health-snapshot.tsx) · [health.controller.ts](../apps/api/src/modules/health/health.controller.ts#L194-L253)

### 5.4 Prescription extraction (streaming)

```mermaid
sequenceDiagram
    autonumber
    actor St as Staff member
    participant PA as Pharmacist app (review panel)
    participant A as API (PrescriptionController)
    participant Q as Quotas and lease (prescription_limits)
    participant G as Gemini
    participant M as MongoDB
    St->>PA: confirm a synthetic sample, scan with the camera or pick an image
    PA->>PA: resize to 1500 px, JPEG quality 0.8
    PA->>A: POST /health/prescriptions/extract (Accept text/event-stream)
    A->>Q: 6 per minute per staff member, project per minute and per day, one active lease
    alt a limit is hit or extraction is disabled
        A-->>PA: 429 or 503 JSON error
        PA->>St: message and the manual entry option
    else reserved
        A->>A: JPEG magic bytes, 2 MB, 4,000 px and 12 MP checks
        A->>M: draft running (30 min TTL), catalog snapshot for the pharmacy
        A-->>PA: SSE accepted
        A->>G: generateContentStream with the JSON schema
        loop while chunks arrive
            G-->>A: partial JSON
            A->>A: incremental parser emits header fields and complete medicines
            A-->>PA: SSE header (patient, doctor, date)
            A->>A: split strength, normalise units, match catalog, set flags
            A-->>PA: SSE line
            PA->>St: the line appears and can be edited while reading continues
        end
        alt finishReason STOP and the final JSON matches the streamed lines
            A->>M: seal the result (AES-256-GCM), draft complete
            A-->>PA: SSE complete
        else timeout, invalid or incomplete output
            A->>M: draft failed
            A-->>PA: SSE error (code, retryable)
        end
        A->>Q: release the lease on finish or disconnect
    end
    Note over PA,A: after 4 s without completion the panel shows a still-reading notice, the client gives up after 20 s
```

Code: [prescription.controller.ts](../apps/api/src/modules/health/prescription.controller.ts) · [prescription.service.ts](../apps/api/src/modules/health/prescription.service.ts) · [prescription-parser.ts](../apps/api/src/modules/health/prescription-parser.ts) · [prescription-catalog.service.ts](../apps/api/src/modules/health/prescription-catalog.service.ts) · [prescription-client.ts](../apps/pharmacist-mobile/src/lib/prescription-client.ts) · [prescription-review.tsx](../apps/pharmacist-mobile/src/components/prescription-review.tsx)

### 5.5 Reviewing an extracted line

```mermaid
stateDiagram-v2
    [*] --> Unreviewed: line streamed in
    Unreviewed --> Editing: Edit
    Editing --> Unreviewed: Save edits (confirmation reset, correction recorded)
    Editing --> Unreviewed: Cancel (values kept)
    Unreviewed --> Confirmed: Confirm (name required)
    Unreviewed --> NeedsAcknowledgement: Confirm a controlled or implausible line
    NeedsAcknowledgement --> Confirmed: reason and safety acknowledgement
    Unreviewed --> Rejected: Reject with a reason
    Confirmed --> Unreviewed: edited, or the server returns a new safety flag
    Rejected --> Unreviewed: edited
    Confirmed --> [*]
    Rejected --> [*]
    note right of Confirmed
        Finish is enabled only when extraction is complete
        and every line is Confirmed or Rejected
    end note
```

Corrections are batched to `POST /health/prescriptions/:requestId/corrections` every 1.5 s, and the server re-matches edited lines against the catalog. The same rules are checked again on the server when the review is submitted.

### 5.6 Saving a visit

```mermaid
flowchart TD
    Start["Save visit"] --> Ready{"Customer selected and at least one medicine?<br/>Review finished if a prescription was read?"}
    Ready -->|"no"| Msg["Show what is missing"]
    Ready -->|"yes"| Price{"Total price in NPR,<br/>at most 2 decimals?"}
    Price -->|"no"| Msg
    Price -->|"yes"| Sched{"Dose times, dates and quantities valid?"}
    Sched -->|"no"| Msg
    Sched -->|"yes"| Post["POST /health/visits<br/>clientVisitId fixed for this screen"]
    Post --> Exists{"Visit with this clientVisitId?"}
    Exists -->|"yes, different payload"| Conflict["409 visit already started with different details"]
    Exists -->|"yes, same fingerprint"| IsDone{"Already complete?"}
    IsDone -->|"yes"| Result
    IsDone -->|"no"| Apply
    Exists -->|"no"| Attached{"Prescription review attached?"}
    Attached -->|"yes"| Validate["Validate the review against the sealed draft<br/>every line · reasons · safety acknowledgements"]
    Attached -->|"no, but an extraction is pending"| Reason{"Manual entry reason given?"}
    Reason -->|"no"| Manual["400 explicit manual mode required"]
    Reason -->|"yes"| Plan
    Attached -->|"no extraction"| Plan
    Validate --> Plan["Store the plan<br/>items with pre-allocated ids · sealed review and audit · purchaseId"]
    Plan --> Apply["Apply the plan"]
    Apply --> Meds["Create or update the member's medicines"]
    Meds --> Audit["Persist the sealed audit (90 days)"]
    Audit --> Purchase["Upsert the purchase"]
    Purchase --> Points["Award purchase points: total price / 100"]
    Points --> Finish["Expire the prescription draft"]
    Finish --> Complete["Mark the visit complete"]
    Complete --> Result["Return visit, purchase, points earned, balance"]
```

Every step is an upsert keyed by a pre-allocated id, so a retry after a crash resumes the same visit without a transaction. Code: [visit.service.ts](../apps/api/src/modules/health/visit.service.ts) · [visit.schema.ts](../apps/api/src/modules/health/visit.schema.ts) · [purchase.tsx](../apps/pharmacist-mobile/src/app/(app)/purchase.tsx)

### 5.7 Redeem points (UI only)

```mermaid
flowchart LR
    Start["Redeem points screen"] --> Phone{"Phone has 7 or more digits?"}
    Phone -->|"no"| Err1["Enter a valid phone"]
    Phone -->|"yes"| Verified["Marked verified on the device<br/>no SMS sent"]
    Verified --> Input["Bill total and points"]
    Input --> Rules{"Multiples of 100, at least 100,<br/>at most 50 % of the bill?"}
    Rules -->|"no"| Err2["Validation message"]
    Rules -->|"yes"| Stub["Message: ready when the redemption API is connected"]
    Stub -.->|"not built"| Future["Future API<br/>FIFO tranches · customer OTP · ledger entry"]
```

Code: [redeem.tsx](../apps/pharmacist-mobile/src/app/(app)/redeem.tsx) · remaining work in [docs/maya-points-mvp.md](maya-points-mvp.md)

---

## 6. Maya Points

### 6.1 Award decision for Health Checks and profile sections

```mermaid
flowchart TD
    Trigger(["Profile save · SMS sign-in · staff health check"]) --> Kind{"Award type"}
    Kind -->|"profile"| Sections["Each completed section<br/>identity · DOB · address · blood group · confirmed allergies"]
    Kind -->|"health check"| Check["The health-check record"]
    Sections --> Policy{"points_policy migrated and enabled?"}
    Check --> Policy
    Policy -->|"no"| Suppress["Record the reason in points_decisions<br/>no points"]
    Policy -->|"yes"| Prior{"Decision already recorded for this attempt?"}
    Prior -->|"yes"| Earlier(["Return the earlier outcome"])
    Prior -->|"no"| Txn["Start a transaction<br/>increment the policy revision as a lock"]
    Txn --> Dup{"Reward with this referenceId exists?"}
    Dup -->|"yes"| Earlier
    Dup -->|"no"| Control{"Member in the 20 % control cohort?"}
    Control -->|"yes"| Suppress
    Control -->|"no"| Rule{"Rule check"}
    Rule -->|"profile: section incomplete or a legacy 50-point award"| Suppress
    Rule -->|"health check: missing vitals, not eligible, no approved protocol, or rewarded in the last 30 days"| Suppress
    Rule -->|"passes"| Budget{"Points issued in the last 90 days plus this award<br/>at most 2 % of member revenue?"}
    Budget -->|"no"| Suppress
    Budget -->|"yes"| Award["Create a tranche<br/>10 or 20 points · available · expires in 12 months"]
```

Purchase points follow a separate legacy rule (total price / 100, awarded once per purchase) outside this gate. The transaction requires MongoDB running as a replica set. Code: [rewards.service.ts](../apps/api/src/modules/rewards/rewards.service.ts#L116-L364) · [points-policy.ts](../apps/api/src/modules/rewards/points-policy.ts) · [docs/maya-points-mvp.md](maya-points-mvp.md)

### 6.2 Points tranche states

```mermaid
stateDiagram-v2
    direction LR
    [*] --> available: award created (profile, health check or purchase)
    available --> expired: expiresAt passed, evaluated when the wallet is read
    available --> redeemed: redemption (not built yet)
    expired --> [*]
    redeemed --> [*]
    note right of available
        100 points = NPR 100
        expires 12 months after the award
    end note
```

---

## 7. Engineering

### 7.1 Continuous integration

```mermaid
flowchart LR
    Trigger(["Push to main, pull request or manual run"]) --> Install["pnpm install --frozen-lockfile"]
    Install --> Contrast["pnpm contrast<br/>WCAG report, non-strict"]
    Contrast --> Theme["pnpm theme:check<br/>generated CSS and raw-colour guard"]
    Theme --> I18n["pnpm i18n:check<br/>EN/NE parity, unused keys"]
    I18n --> Types["pnpm typecheck<br/>api · mobile · pharmacist · web"]
    Types --> Pass(["Checks pass"])
```

Tests, lint and builds are not part of CI. As of 13 Nov 2026 the `i18n:check` step fails locally (24 unused keys). Code: [ci.yml](../.github/workflows/ci.yml)

### 7.2 Android tester builds

```mermaid
flowchart LR
    Dev["Developer"] --> Build["pnpm --filter mobile build:apk<br/>or pharmacist-mobile"]
    Env["EAS environment preview<br/>EXPO_PUBLIC_API_BASE_URL"] --> EAS
    Build --> EAS["EAS Build, preview profile<br/>Node 22.23.3 · pnpm 10.13.1"]
    EAS --> APK["Signed APK<br/>com.mayahealth.mobile or com.mayahealth.pharmacist"]
    APK --> Testers["Install link shared with testers"]
```

The API URL is compiled into each APK; pointing at a different API needs a new build. Code: [eas.json](../apps/mobile/eas.json) · [docs/eas-apk.md](eas-apk.md)
