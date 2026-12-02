# MayaHealth

Node 22, pnpm 10, Docker Compose.

## Setup

```sh
pnpm install
pnpm setup                    # copies .env.example -> .env per app, never overwrites
docker compose up -d mongodb  # redis optional; `pnpm dev:infra` starts both
```

Fill in `.env` values (below), then run `pnpm dev` inside each app dir you need (no root `dev`).

| App                      | Purpose                               | Port |
| ------------------------ | ------------------------------------- | ---- |
| `apps/api`               | Nest API, auth, Gemini, Groq Ask Maya | 3001 |
| `apps/pharmacist-mobile` | Staff enrollment, prescription review | 8081 |
| `apps/mobile`            | Customer Expo app                     | 8082 |
| `apps/web`               | Customer Next.js app                  | 3000 |

## Env

- **API** (`apps/api/.env`): 3 JWT secrets required. `GEMINI_API_KEY` enables prescription extraction, `GROQ_API_KEY` Ask Maya. Secrets only here.
- **Mobile**: `EXPO_PUBLIC_API_BASE_URL`. **Web**: `NEXT_PUBLIC_API_BASE_URL`.
- Required, no default, no auto-detect. Missing = startup error. Bare host normalized (`10.0.0.5` -> `http://10.0.0.5:3001`). After change: `expo start -c`.

  | Run on           | Value                       |
  | ---------------- | --------------------------- |
  | iOS sim / web    | `http://localhost:3001`     |
  | Android emulator | `http://10.0.2.2:3001`      |
  | Physical device  | `http://<your-LAN-IP>:3001` |
  | Deployed         | `https://your-api-host`     |

  LAN IP: `ip route get 1` (Linux), `ipconfig getifaddr en0` (macOS), `ipconfig` (Windows). Same network as device.

- **CORS**: browser origins (web, Expo web) must be in `CORS_ORIGINS` (`apps/api/.env`). Native apps unaffected.
- No root env. Deployment env overrides app files. Examples hold placeholders only.
- EAS builds: [docs/eas-apk.md](docs/eas-apk.md).

## Demo accounts

```sh
pnpm --filter api seed:local-pharmacist   # prints the local pharmacist's staff ID and password
pnpm --filter api seed:local-customer     # MAYA-LOCAL-CUSTOMER, phone LOCAL_CUSTOMER_PHONE, SMS login
```

Overrides: `LOCAL_PHARMACIST_*`, `LOCAL_CUSTOMER_*` in `apps/api/.env`.

On a development or test API with a dedicated test database, set `USE_SMS=false` and a private six-digit `LOCAL_TEST_OTP` in `apps/api/.env`, then restart the API. Request a code and enter the configured value for the local customer (`9800000001`) or at the local pharmacist's new customer enrollment prompt (`9800000002`). SMS is enabled by default. [OTP configuration and test accounts](apps/api/docs/customer-sms-otp.md)

## Notes

- Demo enrollment skips OTP (needs `DEMO_ENROLLMENT_ENABLED=true`; rejected in production).
- Prescription review: image upload in Expo Go; native scanning needs a dev build. Every medicine needs confirm/reject. Finish saves review only, no billing.
- Gemini free tier: synthetic prescriptions only. Real patients need paid project + privacy approval.
- Docs: [prescriptions](apps/pharmacist-mobile/PRESCRIPTIONS.md), [API eval](apps/api/eval/README.md).

### Current vitals

Web, mobile and pharmacist lookup share `Member.currentVitals`. Edits change only supplied fields; BP needs both values. No history, no points. Existing DBs: `pnpm --filter api backfill:current-vitals [--dry-run]` (idempotent).

### Report upload

`POST /health/reports/extract`: multipart `file` (PDF/JPEG/PNG, 10 MB, 20 PDF pages), UUID `clientRequestId`, `sampleKind=synthetic`. Returns saved record; same request ID + bytes is idempotent. Files processed in memory, never stored; `medical_records` keeps `extractedText` + provenance. Text-layer PDFs read locally, others via Gemini. Failed/empty/truncated = no record. Uses `PRESCRIPTION_*` / `GEMINI_*` config and limits.

The Vercel caps request bodies at 4.5 MB; 10 MB uploads need another host. 