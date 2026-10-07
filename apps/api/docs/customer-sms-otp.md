# Customer passwords and SMS verification

Customer web and mobile sign in with a normalized Nepal mobile number and password. SMS OTP is used only for registration, first-time password setup, and password reset. Staff authentication and managed family profiles are unchanged. Invitation delivery, WhatsApp consent, and family account activation are deferred until the future WhatsApp flow; this release sends no invitation SMS.

New registration creates an account only after phone verification **and** password completion. Active enrolled customers and existing passwordless customers are claimed in place, preserving their name, member ID, Maya ID and health records. Inactive accounts and managed family profiles cannot authenticate. OTP verification alone never returns access or refresh tokens.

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

- `POST /auth/login`: `{ phoneNumber, password }` → `{ accessToken, refreshToken, member }`. Routine login never calls the SMS provider. Unknown numbers, incorrect passwords, missing credentials, unverified phones and blocked accounts have the same credential error.
- `POST /auth/otp/request`: `{ phoneNumber, purpose, fullName? }`. `purpose` is required: `register`, `password_setup`, or `password_reset`. Only registration requires a name. HTTP 200 returns `{ message, expiresIn, retryAfter }`. Ineligible numbers receive a neutral response without an SMS send; requests still consume SMS limiter reservations.
- `POST /auth/otp/verify`: `{ phoneNumber, purpose, otp }` → `{ actionToken, expiresIn: 600 }`. The OTP must match the requested purpose. No customer session is issued here.
- `POST /auth/register`, `POST /auth/password/setup`, and `POST /auth/password/reset` accept `{ actionToken, password }`. The endpoint must match the verified purpose. Registration/setup return a session after successful completion; reset returns `{ success: true }` and requires a fresh password login. Setup/reset never create accounts, and registration/setup never overwrite an established verified password.
- `POST /auth/password/change`: authenticated `{ currentPassword, newPassword }` → `{ success: true }`. `/members/me/change-password` remains an authenticated alias. No OTP is sent. Successful changes require a fresh login.
- Customer refresh/logout keep their existing interfaces. Existing sessions remain valid until expiry or a password operation. Customers with no password choose **Set up your first password** at their next login. Existing valid bcrypt credentials remain usable even if shorter than the new-password minimum; unverified customers must complete phone verification first.

New passwords require at least 12 Unicode characters and at most 72 UTF-8 bytes, allow spaces, and are never trimmed. Confirmation is checked in the customer UI. Passwords are bcrypt-hashed with cost 12 and excluded from member responses. Both web and mobile support showing/hiding passwords and password-manager/autofill fields.

Action tokens are random 32-byte values; MongoDB stores only SHA-256 hashes with a ten-minute TTL. Each token is bound to the verified phone, purpose, existing member (if any), and credential snapshot. Atomic consumption prevents replay and concurrent completion; conditional account updates prevent an older reset grant overwriting a newer password. If a completion fails after consuming its token, verify the phone again or use password login if credentials were already saved.

Password setup, reset and changes revoke refresh sessions and increment the member's credential version. Access-token validation and refresh compare this version, rejecting old credentials even when password login overlaps a reset. Existing accounts/tokens without a version are treated as version zero, requiring no data migration.

OTP codes expire after five minutes and are burned after five wrong attempts. Resends invalidate the previous challenge, including when the purpose changes. Phone reservations remain shared across purposes: 60-second cooldown and five requests/hour. Send IP budgets remain 20/hour and five/minute; verification remains 60/minute. Codes are stored only as HMAC digests, never plaintext. Invalid/expired codes return HTTP 401; rate limits return HTTP 429 with `retryAfter` and `Retry-After`.

Password login and current-password changes use separate database-backed rolling 15-minute budgets: 10 attempts per phone (or authenticated member for changes), and 30 per IP. These budgets do not spend SMS credits. All public authentication failures bypass customer API clients' automatic refresh/retry logic; current-password failures are also never replayed.

Phones accept only 97/98 followed by eight digits, optionally prefixed by `977` or `+977`. Outer whitespace is trimmed; other punctuation, embedded whitespace, letters and leading zeroes are rejected. `phone_number` remains the unique normalized identity; profile contact numbers are separate. Verified password completion updates `phoneVerified`, `phone_verified_at` and `verified_via`.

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

## Validation and rollout

Deploy the API and updated customer web/mobile clients together. Older clients expecting `/auth/otp/verify` to return a session require an update; do not preserve an OTP-only login fallback.

Automated auth tests use mocked SMS delivery, real bcrypt and mocked storage. They cover purpose isolation, OTP expiry/attempt limits, resend invalidation, single-use grants, concurrent completion, enrolled-account preservation, password login, reset/change revocation, credential-version checks, blocked family/inactive accounts, password validation and limiter responses. No live SMS is sent by these tests.

Implementation validation: 53 auth/family tests and 14 authenticated HTTP regressions pass; API, web and mobile TypeScript checks pass. Browser checks with mocked responses pass login, registration, first-time setup and reset on web and the mobile web preview, including confirmation validation and no-session-before-password checks. Native device/live-provider checks remain manual. The complete API suite reports 140 passing, 21 skipped and six failing tests; those six failures were reproduced against the original code (demo enrollment/profile phone fixtures and prescription environment validation). Full frontend lint also has existing effect-rule errors; new authentication screens pass lint.

For manual checks on both clients, use a number you own: register → verify → set password; sign out → password login without SMS; reset → verify → set password → log in again. Repeat with an existing passwordless/enrolled account through first-time setup, and check mismatched passwords, incorrect/expired codes, resend cooldown, expired setup tokens and incorrect current-password errors. Confirm reset/change invalidates another device's session.

The local customer seed script takes `LOCAL_CUSTOMER_PHONE`; use an owned number to claim that profile through first-time password setup. It does not issue credentials or send an SMS.
