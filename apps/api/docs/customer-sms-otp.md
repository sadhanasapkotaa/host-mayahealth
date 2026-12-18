# Customer SMS authentication

Customer web and mobile use SMS codes for login and registration. No customer password login, setup, reset, or change endpoints are available. Staff authentication and managed family profiles remain separate.

Registration creates an account after successful phone verification. Existing active enrolled customers are verified in place, preserving their name, member ID, Maya ID and health records. Inactive accounts and managed family profiles cannot authenticate.

## Configuration

Set these values in `apps/api/.env` and the API deployment environment:

| Variable          | Value                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `USE_SMS`         | Defaults to `true`. Accepts only the exact lowercase strings `true` and `false`. |
| `SPARROW_TOKEN`   | Sparrow dashboard token                        |
| `SPARROW_FROM`    | `test` for the requested local setup; sender identity must match Sparrow's dashboard configuration |
| `SPARROW_URL`     | `https://api.sparrowsms.com/v2/sms/`                                                               |
| `OTP_HMAC_SECRET` | A separate random 32-byte base64 secret, shared by all API instances                               |

SMS mode requires the Sparrow settings. Both modes require `OTP_HMAC_SECRET`. Keep the secret stable across restarts to preserve outstanding codes and IP budgets.

Use a dedicated test database. Set `USE_SMS=false`, `NODE_ENV=development` or `test`, and a private six-digit `LOCAL_TEST_OTP` on the API, then restart it. Point both mobile preview builds (`EXPO_PUBLIC_API_BASE_URL`) and the web app (`NEXT_PUBLIC_API_BASE_URL`) at this API. Keep the code in API configuration only. In the customer app, request a code for a phone in `LOCAL_CUSTOMER_PHONE` (default `9800000001`) and enter the configured test code. Use Register the first time or sign in to an existing local fixture. Test sessions preserve the member's phone-verification status. Production and unknown environments reject `USE_SMS=false` at startup.

Both settings accept a single phone or a JSON array of phone strings. All entries use the same `LOCAL_TEST_OTP`.

```dotenv
LOCAL_CUSTOMER_PHONE=["9800000001","9800000003","9800000004","9800000005","9800000006"]
LOCAL_ENROLLMENT_PHONE=["9800000002","9800000007","9800000008","9800000009","9800000010"]
```

Partner enrollment uses the customer list. Staff enrollment uses the enrollment list. To sign in as a customer enrolled by staff, include that phone in both lists. An enrollment requires a phone that has no member record.

For staff enrollment with `USE_SMS=false`, use a superadmin bearer token for `POST /members/enrollment/otp/request`, `POST /members/enrollment/otp/verify`, and `POST /members/enroll`. Use an unused phone in `LOCAL_ENROLLMENT_PHONE` (default `9800000002`), record consent, and send the configured `LOCAL_TEST_OTP` to the verify endpoint. Use the same request ID throughout. A test enrollment saves the new customer with an unverified phone.

The template lives in `src/modules/auth/otp-channel.ts`:

```text
Your MayaHealth verification code is {otp}. It expires in 5 minutes. Do not share this code.
```

Use the sender and wording approved by Sparrow. Tokens are sent only in POST form bodies. Redirects and automatic retries are disabled; a failed or timed-out send still consumes the cooldown and limits.

## API contract

- `POST /auth/otp/request`: `{ phoneNumber, purpose, fullName? }`. Purpose is `login` or `register`; registration requires a name. Returns `{ message, expiresIn, retryAfter }`. Unknown login numbers and blocked accounts receive a neutral response without sending SMS, while still consuming rate limits.
- `POST /auth/otp/verify`: `{ phoneNumber, purpose, otp }`. Successful verification returns `{ accessToken, refreshToken, member }` directly. The purpose must match the requested challenge.
- Customer refresh/logout keep their existing interfaces. Successful SMS authentication revokes previous refresh sessions. Legacy credential-version fields remain for compatibility with existing sessions; stored passwords are never used for authentication.

Codes expire after five minutes and are burned after five wrong attempts. Resends invalidate the previous challenge, including when purpose changes. Verification atomically consumes codes to prevent replay and concurrent reuse. Phone limits are shared across purposes: a 60-second cooldown and five requests/hour. Send IP budgets are 20/hour and five/minute; verification is limited to 60/minute. Codes are stored as HMAC digests, never plaintext. Invalid/expired codes return HTTP 401; rate limits return HTTP 429 with `retryAfter` and `Retry-After`.

Public authentication failures bypass client session refresh/retry logic. Both clients support resend, expiry, countdowns and restarting verification.

Phones accept only 97/98 followed by eight digits, optionally prefixed by `977` or `+977`. Outer whitespace is trimmed; other punctuation, embedded whitespace, letters and leading zeroes are rejected. `phone_number` is the unique normalized identity; profile contact numbers are separate. SMS verification updates `phoneVerified`, `phone_verified_at` and `verified_via`.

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

## Validation and rollout

Deploy the API and customer web/mobile clients together. Older password clients require an update because the password endpoints have been removed and OTP verification now returns a session.

Automated tests mock SMS delivery and storage. They cover login and registration, enrolled-account preservation, blocked family/inactive accounts, purpose isolation, OTP expiry and attempts, resend invalidation, single-use verification, duplicate registration races and rate-limit responses. They send no live SMS.

For manual checks on both clients, use a number you own: register → verify SMS code → sign out → login → verify SMS code. Also check existing enrolled accounts, wrong/expired codes, resend cooldown and blocked accounts. Native device/live-provider checks remain manual.

The local customer seed script reads `LOCAL_CUSTOMER_PHONE` and seeds one login fixture per phone. Leave a phone unseeded if you plan to test enrollment with it. For SMS delivery tests, use a number you own.
