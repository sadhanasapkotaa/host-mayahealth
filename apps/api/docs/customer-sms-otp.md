# Customer SMS verification

Customer web and mobile use the same passwordless flow: enter full name and Nepal mobile number, request an SMS code, then enter the six-digit code. A new member is created only after successful verification. Active enrolled members are claimed in place; existing names, Maya IDs, and health records are preserved. Inactive accounts and family profiles cannot sign in. Staff passwords are unaffected.

## Configuration

Set these values in `apps/api/.env` and the API deployment environment:

| Variable          | Value                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `SPARROW_TOKEN`   | Sparrow dashboard token; existing `SMS_API_TOKEN` is accepted as a fallback                        |
| `SPARROW_FROM`    | `test` for the requested local setup; sender identity must match Sparrow's dashboard configuration |
| `SPARROW_URL`     | `https://api.sparrowsms.com/v2/sms/`                                                               |
| `OTP_HMAC_SECRET` | A separate random 32-byte base64 secret, shared by all API instances                               |

The local `.env` has been configured with `SPARROW_FROM=test`, the HTTPS URL, and a generated HMAC secret. The existing `SMS_API_TOKEN` is retained. Boot fails when configuration is missing or malformed. Keep the HMAC secret stable across restarts to preserve outstanding codes and IP budgets.

The template lives in `src/modules/auth/otp-channel.ts`:

```text
Your MayaHealth verification code is {otp}. It expires in 5 minutes. Do not share this code.
```

Use the sender and wording approved by Sparrow. Tokens are sent only in POST form bodies. Redirects and automatic retries are disabled; a failed or timed-out send still consumes the cooldown and limits.

## API contract

- `POST /auth/otp/request`: `{ "phoneNumber": "98xxxxxxxx", "fullName": "Customer Name" }`. HTTP 200 returns `{ message, expiresIn, retryAfter }` for registered and unregistered numbers. The remaining durations are in seconds (up to 300 and 60 respectively). This means queued, not delivered.
- `POST /auth/otp/verify`: `{ "phoneNumber": "98xxxxxxxx", "otp": "012345" }`. HTTP 200 returns the existing `{ accessToken, refreshToken, member }` session shape, without an account-created indicator.
- Invalid/expired codes return HTTP 401. After five wrong attempts the code is burned. Rate limits return HTTP 429 with `retryAfter` in the body and `Retry-After` in the headers.
- Customer `/auth/login`, `/auth/register`, and `/members/me/change-password` return HTTP 410. Customer refresh/logout still work.

Phones accept only 97/98 followed by eight digits, optionally prefixed by `977` or `+977`. Outer whitespace is trimmed; other punctuation, embedded whitespace, letters, and leading zeroes are rejected. `phone_number` remains the unique normalized identity; profile contact numbers are separate. Verification updates `phoneVerified`, `phone_verified_at`, and `verified_via`.

SMS requests are limited to five per rolling hour per phone, plus 20/hour and five/minute per IP. Verification has a 60/minute IP budget. MongoDB stores atomic reservations and challenge digests; TTL cleanup retains hourly limiter state after the code's five-minute expiry. Resends invalidate the previous challenge. No plaintext OTP is stored.

## Existing identities and hosting

Boot checks identity normalization and unique-index readiness. Invalid legacy phone values produce masked `identity_migration_required` warnings without blocking startup; their member records and health data remain intact, and those numbers cannot use OTP login. Valid but non-normalized identities still block startup until normalized, preventing duplicate accounts under the same mobile number. Database and unique-index failures also remain fatal.

Before normalizing an existing database, stop account writes and audit it:

```bash
pnpm --filter api normalize:member-phones
pnpm --filter api normalize:member-phones --apply
```

The first command is read-only. The second applies normalization only when the audit finds no invalid identities or collisions. Neither merges accounts nor fabricates verification dates. Invalid records and collisions are reported with masked numbers and member IDs; resolve them before retrying.

IP limits currently use the socket address and ignore forwarded headers, matching the agreed local-first setup. Before deploying behind a proxy or to Vercel, configure a deployment-specific trusted client-IP policy and confirm outbound IP whitelisting with Sparrow. Socket-only limits behind a proxy will share a budget across customers.

Structured `otp_send` logs include only masked phone, outcome, channel, and response code. Configure production monitoring to alert on `event=otp_ops_alert`, especially `outcome=credits`, `provider_failure`, or storage/identity failures. Provider details never reach customer responses.

WhatsApp has no UI or consent handling yet. A future `OtpChannel` implementation can replace the SMS transport while keeping verification unchanged; WhatsApp consent must be implemented before enabling that channel.

## Manual UI verification

No automated tests or live SMS sends were run for this change, as requested. TypeScript compilation was checked without executing the application.

Start the API and customer web/mobile normally, open the customer sign-in screen, enter your name and owned phone number, and request the code. Verify the code from the SMS to create/claim/sign in to the account. You can manually exercise resend, incorrect codes, expiry, and limits through the same screen. There is no mock or test-code bypass in the UI.

The local customer seed script takes `LOCAL_CUSTOMER_PHONE`; use a number you own when you want to claim that seeded profile. It does not issue credentials or send an SMS.

## Changed files

The complete file list for this implementation is recorded below; local credentials remain untracked.

- `README.md`
- `apps/api/.env.example`
- `apps/api/README.md`
- `apps/api/docs/customer-sms-otp.md`
- `apps/api/package.json`
- `apps/api/scripts/normalize-member-phones.ts`
- `apps/api/scripts/seed-local-customer.ts`
- `apps/api/src/common/phone.util.ts`
- `apps/api/src/modules/auth/auth.controller.ts`
- `apps/api/src/modules/auth/auth.module.ts`
- `apps/api/src/modules/auth/auth.service.ts`
- `apps/api/src/modules/auth/dto/login.dto.ts`
- `apps/api/src/modules/auth/dto/otp.dto.ts`
- `apps/api/src/modules/auth/dto/register.dto.ts`
- `apps/api/src/modules/auth/otp-channel.ts`
- `apps/api/src/modules/auth/otp.schema.ts`
- `apps/api/src/modules/auth/otp.service.ts`
- `apps/api/src/modules/auth/sparrow-otp.channel.ts`
- `apps/api/src/modules/identity/create-family-member.dto.ts`
- `apps/api/src/modules/identity/member.schema.ts`
- `apps/api/src/modules/identity/members.controller.ts`
- `apps/api/src/modules/identity/members.service.ts`
- `apps/api/src/otp.config.ts`
- `apps/api/src/prescription.config.ts`
- `apps/mobile/README.md`
- `apps/mobile/src/app/(app)/more/settings.tsx`
- `apps/mobile/src/app/(auth)/login.tsx`
- `apps/mobile/src/lib/api/client.ts`
- `apps/mobile/src/services/auth.service.ts`
- `apps/pharmacist-mobile/src/app/(app)/enrollment-vitals.tsx`
- `apps/pharmacist-mobile/src/app/(app)/lookup.tsx`
- `apps/web/app/(protected)/settings/page.tsx`
- `apps/web/components/auth/auth-form.tsx`
- `apps/web/lib/api/client.ts`
- `apps/web/lib/validations/auth.ts`
- `packages/i18n/locales/en/common.json`
- `packages/i18n/locales/en/mobile-login.json`
- `packages/i18n/locales/en/web-auth-form.json`
- `packages/i18n/locales/en/web-settings.json`
- `packages/i18n/locales/ne/common.json`
- `packages/i18n/locales/ne/mobile-login.json`
- `packages/i18n/locales/ne/web-auth-form.json`
- `packages/i18n/locales/ne/web-settings.json`
- `packages/i18n/locales/review-status.json`
- `packages/i18n/src/core.ts`
- `packages/types/package.json`
- `packages/types/src/customer.ts`
- `packages/types/src/phone.ts`
- `apps/api/.env` (local configuration only; ignored by git)
