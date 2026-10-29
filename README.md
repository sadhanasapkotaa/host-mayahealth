# MayaHealth

## Local setup

Requires Node.js 22, pnpm 10 and Docker Compose.

```powershell
pnpm install
docker compose up -d mongodb
```

Create missing app env files from their `.env.example` files. Keep existing populated files. Configure server credentials only in `apps/api/.env`.

| App                      | Purpose                                                    | Local address   |
| ------------------------ | ---------------------------------------------------------- | --------------- |
| `apps/api`               | Nest API, authentication, Gemini extraction, Groq Ask Maya | port 3001       |
| `apps/pharmacist-mobile` | Staff enrollment and prescription review                   | Metro port 8081 |
| `apps/mobile`            | Customer Expo app                                          | Metro port 8082 |
| `apps/web`               | Customer Next.js app                                       | port 3000       |

Start each server manually from its app directory in a separate terminal. Normally, run the API and only the frontend you are working on to keep RAM usage lower. There is no root `pnpm dev` command.

Run these commands from the repository root in each terminal:

```powershell
# API
cd apps/api
pnpm dev
```

```powershell
# Customer mobile
cd apps/mobile
pnpm dev
```

```powershell
# Pharmacist mobile
cd apps/pharmacist-mobile
pnpm dev
```

```powershell
# Web
cd apps/web
pnpm dev
```

Press `Ctrl+C` in a server's terminal to stop it.

API and seed scripts use `apps/api/.env`. Docker exposes MongoDB at `mongodb://127.0.0.1:27017/mayahealth`. Compose preserves data in a named volume. Redis currently has no application env configuration; start it only if needed with `docker compose up -d redis` from the repository root. The root `pnpm dev:infra` command starts both MongoDB and Redis.

## Environment files

- API: all three JWT secrets are required. Gemini enables prescription extraction; Groq enables Ask Maya. Keys belong only in the API env.
- Pharmacist app: `EXPO_PUBLIC_API_BASE_URL` and optional demo/streaming flags.
- Customer mobile: `EXPO_PUBLIC_API_URL`.
- Web: `NEXT_PUBLIC_API_BASE_URL`.
- Root env files are unnecessary. Deployments supply server settings through the deployment environment; deployment env overrides app-file values.
- Leave mobile API URL variables unset or blank for local development: both apps detect the Expo server host and use API port 3001. Android loopback hosts map to `10.0.2.2`; iPhone Expo Go uses the computer's LAN address. Keep the phone and computer on the same Wi-Fi and use Expo's LAN connection. Expo tunnels require an explicit reachable API URL. Restart API/Metro after changing env or Wi-Fi networks.
- Example files contain placeholders, never live credentials.

## Local demo accounts

After Docker is running and API env is configured:

```powershell
pnpm --filter api seed:local-pharmacist
pnpm --filter api seed:local-customer
```

Seed defaults:

| Account  | Identifier                                               | Sign-in method                                                    |
| -------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| Staff    | `maya-pharma-01`                                         | `MayaLocal-2026!`                                                 |
| Customer | `MAYA-LOCAL-CUSTOMER`, phone from `LOCAL_CUSTOMER_PHONE` | SMS verification for login and registration |

Optional `LOCAL_PHARMACIST_*` and `LOCAL_CUSTOMER_*` overrides belong in `apps/api/.env`. These accounts are local demo fixtures.

## Current demo

- Development enrollment skips OTP, creates a Maya ID and records optional vitals. Phone remains unverified. API requires `DEMO_ENROLLMENT_ENABLED=true`; production rejects this endpoint.
- Prescription review uses image upload in Expo Go. Native document scanning requires a development build.
- Every medicine needs pharmacist confirmation or rejection. Finish saves the review without billing or purchase creation.
- Gemini free-tier extraction uses synthetic prescriptions only. Real patient use requires a paid project and approved privacy arrangements.
- Price-only enrollment flow is still pending. Device behavior and end-to-end extraction latency remain unverified.

Detailed setup: [prescription workflow](apps/pharmacist-mobile/PRESCRIPTIONS.md). Evaluation: [API eval guide](apps/api/eval/README.md).

`AGENTS.md` files guide coding tools; they are not runtime dependencies. Keep the automatically managed guidance.

### Shared current vitals

Customer web/mobile Health Records and pharmacist customer lookup use the same `Member.currentVitals` snapshot. Visible vitals screens refresh every 15 seconds. Edits update only changed measurements; both blood pressure values must be supplied together. Direct edits do not create history or award screening points.

For existing databases, run `pnpm --filter api backfill:current-vitals --dry-run`, then `pnpm --filter api backfill:current-vitals`. The backfill only initializes missing measurements from valid enrollment/screening data and can be run repeatedly. Existing medical records remain intact.

### Report text uploads

Members can upload PDF, JPEG, or PNG reports from web/mobile health records (10 MB, up to 20 PDF pages). `POST /health/reports/extract` accepts multipart `file`, UUID `clientRequestId`, and `sampleKind=synthetic`, then returns the saved health record. MongoDB `medical_records` stores `extractedText` and extraction provenance; source files are processed in memory and are never stored by the API. Mobile picker cache copies are removed after each attempt.

Report extraction shares `PRESCRIPTION_ENABLED`, `GEMINI_API_KEY`, `GEMINI_PRESCRIPTION_MODEL`, and the existing prescription upload/rate limits. Enable extraction using the existing prescription configuration above; synthetic samples only. Digital PDFs with a complete text layer are read locally; scanned/image-containing PDFs and photos use Gemini. Empty, failed, and truncated extractions create no record. Retry an upload with the same request ID and bytes to return the saved record without duplicates; the record schema declares a unique member/request index. `GET /health/records` includes the saved text for display and search. The customer mobile app has a dedicated Reports page for uploading and browsing saved text, with a full-screen selectable text reader. Reports is available under More; the Vitals tab contains current measurements and editing controls only. New reports use a title derived from the filename. Clinical interpretation, original-file retrieval, and file hosting are not included.

Deployment note: the API currently includes Vercel configuration. Vercel Functions impose a [4.5 MB request-body limit](https://vercel.com/docs/functions/limitations), including multipart overhead, so the 10 MB application limit applies when hosting the API on a server that accepts that size. Larger uploads cannot reach this endpoint on Vercel without a future upload architecture change.
