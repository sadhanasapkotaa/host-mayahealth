# MayaHealth

## Local setup

Requires Node.js 22, pnpm 10 and Docker Compose.

```powershell
pnpm install
docker compose up -d
```

Create missing app env files from their `.env.example` files. Keep existing populated files. Configure server credentials only in `apps/api/.env`.

| App                      | Purpose                                                    | Local address   |
| ------------------------ | ---------------------------------------------------------- | --------------- |
| `apps/api`               | Nest API, authentication, Gemini extraction, Groq Ask Maya | port 3001       |
| `apps/pharmacist-mobile` | Staff enrollment and prescription review                   | Metro port 8081 |
| `apps/mobile`            | Customer Expo app                                          | Metro port 8082 |
| `apps/web`               | Customer Next.js app                                       | port 3000       |

```powershell
pnpm dev
```

API and seed scripts use `apps/api/.env`. Docker exposes MongoDB at `mongodb://127.0.0.1:27017/mayahealth`. Compose preserves data in a named volume. Redis also runs in Compose but currently has no application env configuration.

## Environment files

- API: all three JWT secrets are required. Gemini enables prescription extraction; Groq enables Ask Maya. Keys belong only in the API env.
- Pharmacist app: `EXPO_PUBLIC_API_BASE_URL` and optional demo/streaming flags.
- Customer mobile: `EXPO_PUBLIC_API_URL`.
- Web: `NEXT_PUBLIC_API_BASE_URL`.
- Root env files are unnecessary. Deployments supply server settings through the deployment environment; deployment env overrides app-file values.
- For an Android emulator, use `http://10.0.2.2:3001`. For a physical phone, use the computer's LAN address. Restart API/Metro after changing env.
- Example files contain placeholders, never live credentials.

## Local demo accounts

After Docker is running and API env is configured:

```powershell
pnpm --filter api seed:local-pharmacist
pnpm --filter api seed:local-customer
```

Seed defaults:

| Account  | Identifier                                | Password             |
| -------- | ----------------------------------------- | -------------------- |
| Staff    | `maya-pharma-01`                          | `MayaLocal-2026!`    |
| Customer | `MAYA-LOCAL-CUSTOMER`, phone `9800000001` | `MayaCustomer-2026!` |

Optional `LOCAL_PHARMACIST_*` and `LOCAL_CUSTOMER_*` overrides belong in `apps/api/.env`. These accounts are local demo fixtures.

## Current demo

- Development enrollment skips OTP, creates a Maya ID and records optional vitals. Phone remains unverified. API requires `DEMO_ENROLLMENT_ENABLED=true`; production rejects this endpoint.
- Prescription review uses image upload in Expo Go. Native document scanning requires a development build.
- Every medicine needs pharmacist confirmation or rejection. Finish saves the review without billing or purchase creation.
- Gemini free-tier extraction uses synthetic prescriptions only. Real patient use requires a paid project and approved privacy arrangements.
- Price-only enrollment flow is still pending. Device behavior and end-to-end extraction latency remain unverified.

Detailed setup: [prescription workflow](apps/pharmacist-mobile/PRESCRIPTIONS.md). Evaluation: [API eval guide](apps/api/eval/README.md).

`AGENTS.md` files guide coding tools; they are not runtime dependencies. Keep the automatically managed guidance.
