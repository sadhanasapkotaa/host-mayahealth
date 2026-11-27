# E4 · Passwordless auth, sessions and guards

> **Epic goal:** explain how SMS codes, JWT access tokens and rotating refresh tokens work together, and ship two real fixes.
>
> **CTO note:** authentication bugs are the most expensive bugs we can have. Two tickets here (MHL-403, MHL-404) fix real issues found in the code review. Do them carefully and they become your first production pull requests.

[← Board](README.md) · Previous: [E3](03-mongodb.md) · Next: [E5 · Health features](05-health-features.md)

---

### MHL-401 · One-time codes: how they are kept safe

`Spike` · 3 pts · After: MHL-205 · Labels: auth, security

**CTO brief:** a 6-digit code is only a million possibilities. The surrounding design (hashing, limits, single use) is what makes it safe.

**Predict first**
1. Why store an HMAC with a server secret instead of a plain SHA-256 of the code?
2. Requesting a login code for a number that has no account returns "success". Why?
3. What attack does the `generation` id prevent?

**1. Hashing with a key**
- *Learn:* HMAC is a hash keyed with a secret. A plain hash of a 6-digit code can be brute-forced offline in milliseconds if the database leaks; an HMAC cannot without the key. → [RFC 2104: HMAC](https://datatracker.ietf.org/doc/html/rfc2104) · [NIST SP 800-63B](https://pages.nist.gov/800-63-3/sp800-63b.html) (out-of-band authenticators)
- *Do:* read `digest()` in [otp.service.ts](../../apps/api/src/modules/auth/otp.service.ts#L119-L123).

**2. Comparing without leaking time**
- *Learn:* comparing secrets byte by byte with `===` can leak how many leading bytes matched through response timing. `timingSafeEqual` takes the same time regardless. → [Node.js crypto.timingSafeEqual](https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b)
- *Do:* find the comparison in [otp.service.ts](../../apps/api/src/modules/auth/otp.service.ts#L392-L395).

**3. Not revealing who has an account**
- *Learn:* **account enumeration** lets attackers discover which phone numbers are customers. Neutral responses close that door. → [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- *Do:* request a login code for `9811111111` (no account). Compare the response and the API log with a real request.
- *Check:* identical response, and no "DEVELOPMENT ONLY" log line for the unknown number.

**4. Rate limits as sliding windows**
- *Learn:* a sliding-window limiter keeps recent request times and counts those inside the window. This code does it inside one conditional update, so it is atomic. → Stripe, [Scaling your API with rate limiters](https://stripe.com/blog/rate-limiters) · [RFC 6585 (429 Too Many Requests)](https://datatracker.ietf.org/doc/html/rfc6585)
- *Do:* request a code for `9800000001` twice within a minute. Inspect `db.otp_challenges.findOne({ phone: '9800000001' })`. Then, spacing requests just over a minute apart, find out where the hourly limit kicks in.
- *Check:* the second request returns `429` with `retryAfter` close to 60 (the per-phone cooldown); the document shows the `requestedAt` timestamps and `state`; the sixth request in an hour is refused even after the cooldown.

**5. Single use under concurrency**
- *Do:* read the verify loop ([otp.service.ts](../../apps/api/src/modules/auth/otp.service.ts#L365-L429)). Explain why the update filter includes `attempts: challenge.attempts`.

**Done when**
- [ ] Three predictions answered with line references
- [ ] Neutral response and 429 observed
- [ ] You can draw the state diagram from [flows.md §3.2](../flows.md#32-one-time-code-states) from memory

<details><summary>Senior's notes</summary>

- With an HMAC, a leaked `otp_challenges` collection is useless without `OTP_HMAC_SECRET`, which never touches the database.
- Neutral responses stop enumeration, and the attempt still consumes the IP and phone budgets, so attackers cannot probe for free.
- `generation` is a fresh UUID per request. A verify only counts against the generation it read, so a code from an older SMS can never satisfy a newer challenge, and two requests racing on different generations cannot confuse each other.
- `attempts: challenge.attempts` in the filter is compare-and-swap (MHL-304): two parallel guesses cannot both be counted as the first attempt.

</details>

---

### MHL-402 · Sessions: access tokens and rotating refresh tokens

`Spike` · 3 pts · After: MHL-401 · Labels: auth, jwt

**CTO brief:** short-lived access tokens limit damage; refresh tokens keep users signed in; rotation and revocation decide how fast we can cut off a stolen session.

**Predict first**
1. Why store only the SHA-256 hash of a refresh token?
2. An attacker steals a refresh token and uses it once. What happens to the victim's next refresh?
3. Why do customer access tokens stop working the moment the customer logs out, while staff access tokens keep working for up to 15 minutes?

**1. JWT anatomy**
- *Learn:* a JWT carries claims (`sub`, `exp`, custom fields) signed with HMAC-SHA256 here. Anyone can read it; only the server can create a valid one. → [RFC 7519: JWT](https://datatracker.ietf.org/doc/html/rfc7519) · [RFC 8725: JWT Best Current Practices](https://datatracker.ietf.org/doc/html/rfc8725)
- *Do:* sign in as a customer and decode the access token (MHL-104 step 3). Note `sub`, `mayaId`, `sessionId` and `exp`.

**2. Rotation**
- *Learn:* **refresh token rotation** issues a new refresh token on every use and revokes the old one. Reuse of an old token signals theft. → [RFC 9700: OAuth 2.0 Security BCP](https://datatracker.ietf.org/doc/html/rfc9700), §4.14
- *Do:* read `rotate` in [refresh-token.service.ts](../../apps/api/src/modules/auth/refresh-token.service.ts#L68-L90). Send *Customer refresh* twice in [requests.http](requests.http).
- *Check:* the second call returns 401.

**3. Server-side session checks**
- *Learn:* stateless JWTs cannot be revoked by themselves. This API checks on every request that the token's `sessionId` still has a live refresh token. That costs a database read and buys instant logout. → [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- *Do:* *Customer logout*, then *Who am I* with the old access token.
- *Check:* 401 immediately.

**4. Staff do it differently**
- *Do:* log out a staff session, then call *Dashboard stats* with its access token. Read [staff-jwt.strategy.ts](../../apps/api/src/modules/staff/staff-jwt.strategy.ts#L29-L42).
- *Check:* it still works. In five lines, propose how you would close this gap.

**Done when**
- [ ] Rotation and instant revocation observed
- [ ] Staff revocation gap explained with a proposal

<details><summary>Senior's notes</summary>

- Hashing means a database leak does not hand out live sessions; a token is a password that happens to be random.
- Today a reused (already revoked) refresh token just fails. RFC 9700 recommends going further: treat reuse as theft and revoke the whole token family (`sessionId`), so the attacker and the victim are both signed out and the victim signs in again.
- Customer strategy: `validateSession(sub, sessionId)`. Staff strategy: only "is this staff member still active". Fix: store `sessionId` checks for staff the same way, or shorten staff access tokens.

</details>

---

### MHL-403 · Feature: protect Ask Maya

`Story` · 3 pts · After: MHL-402 · Labels: security, api · **Real fix**

**As** the business, **I want** only signed-in customers to use Ask Maya, within a per-person limit, **so that** nobody can run up our Groq bill or abuse the model through our key.

**Predict first**
1. Which existing guard should protect the route, and do you need to import `AuthModule` into `AiModule` to use it?
2. Where in this codebase is there already a pattern for counting requests per minute?

**1. Require sign-in**
- *Learn:* guards can be applied per controller or per method. → [NestJS guards](https://docs.nestjs.com/guards)
- *Do:* add `@UseGuards(JwtAuthGuard)` to [ai.controller.ts](../../apps/api/src/modules/ai/ai.controller.ts) (import from `../auth/guards/jwt-auth.guard.js`).
- *Check:* *Ask Maya without a token* → 401; the web Ask Maya page still works when signed in, because it already sends the token.

**2. Limit per member**
- *Learn:* unbounded calls to a paid API are a top API risk. Reuse the repo's own pattern, a counter document per actor per minute with a TTL ([prescription.service.ts](../../apps/api/src/modules/health/prescription.service.ts#L107-L117)), rather than adding a dependency without team agreement. → [OWASP API4:2023 Unrestricted Resource Consumption](https://api-security.owasp.org/editions/2023/en/0x11-t10)
- *Do:* add an `ai_limits` schema (`_id: string`, `count`, `expiresAt` with a TTL index) to `AiModule`, and in the service:
  ```ts
  const minute = Math.floor(Date.now() / 60_000);
  const counter = await this.limits.findOneAndUpdate(
    { _id: `ask:${memberId}:${minute}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 120_000) } },
    { upsert: true, returnDocument: 'after' },
  );
  if (counter.count > 5) throw new HttpException('Too many questions. Try again in a minute.', 429);
  ```
  Pass `request.user.memberId` from the controller.

**3. Test it**
- *Do:* send *Ask Maya* six times within a minute (a `GROQ_API_KEY` is not needed to see the limit; without one the first five return 500).
- *Check:* the sixth returns 429.

**4. Logging**
- *Learn:* logs are a data store too, and health questions and answers are sensitive. → [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- *Do:* read the `debug` logs in [ai.service.ts](../../apps/api/src/modules/ai/ai.service.ts#L76-L122). Propose what to keep: model, finish reason and token usage, but not the answer text.

**Done when**
- [ ] 401 without a token, 429 after five questions a minute
- [ ] A pull-request description: problem, fix, how you tested, risks

<details><summary>Senior's notes</summary>

- `JwtAuthGuard` works anywhere because the `'jwt'` Passport strategy is registered globally once `AuthModule` boots. No module import is needed.
- Per-minute counters are simple and good enough here. Under heavy multi-instance load you would move counters to Redis or use a sliding window; this is a valid reason to finally use the Redis container.
- The guard alone fixes the open-proxy problem; the limit fixes cost abuse by signed-in users. Ship both.

</details>

---

### MHL-404 · Feature: fix staff creation and forced password change

`Story` · 3 pts · After: MHL-402 · Labels: auth, staff · **Real fix**

**As** a pharmacy admin, **I want** `POST /staff-auth/staff` to create a working account that must change its temporary password on first sign-in, **so that** I can onboard staff safely.

**Predict first** (read [staff.schema.ts](../../apps/api/src/modules/staff/staff.schema.ts) first)
1. Will `POST /staff-auth/staff` work today? Look at which fields the schema requires.
2. `addStaff` sets `mustChangePassword: true`. Will that value reach the database?

**1. Password hashing**
- *Learn:* bcrypt is deliberately slow and salted; the cost factor doubles the work per step. → Provos & Mazières, [A Future-Adaptable Password Scheme](https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf) (USENIX 1999) · [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- *Do:* from `apps/api`, time hashing at cost 10, 12 and 14:
  `node -e "const b=require('bcrypt');for(const c of [10,12,14]){const t=Date.now();b.hashSync('x',c);console.log(c,Date.now()-t,'ms')}"`

**2. Roles**
- *Learn:* authorization asks *what may you do*, after authentication has established *who you are*. Here the service checks the role (`requireAdmin`); a `RolesGuard` with a decorator is the common Nest alternative. → [NestJS authorization](https://docs.nestjs.com/security/authorization)
- *Do:* send *Staff list* as `pharmacist01`. Then make yourself admin locally (`db.staff.updateOne({ staffId: 'pharmacist01' }, { $set: { role: 'admin' } })`) and sign in again. Send *Add staff* twice: once as written (with `email`), once with the `email` line removed.
- *Check:* 403 as a pharmacist. As an admin: `400 property email should not exist` (the DTO does not accept it yet), and without `email` a `500` from Mongoose because the schema requires it. Two layers, two different failures: read both errors.

**3. Fix it**
- *Learn:* Mongoose's **strict mode** silently drops fields that are not in the schema, and `required` fields must be present. → [Mongoose guide: strict](https://mongoosejs.com/docs/guide.html#strict)
- *Do:*
  - add `@IsEmail() email: string` to `AddStaffDto` ([staff-auth.dto.ts](../../apps/api/src/modules/staff/dto/staff-auth.dto.ts#L8-L12)) and pass it to `create`;
  - add `@Prop({ default: false }) mustChangePassword: boolean` to `Staff`;
  - remove the `as any` cast in `addStaff` ([staff-auth.service.ts](../../apps/api/src/modules/staff/staff-auth.service.ts#L109-L159)).

**4. End to end**
- *Do:* create a staff member, then sign in with the temporary password in the pharmacist app.
- *Check:* the forced *Change password* screen appears; after changing, the new password works and the screen does not return.

**Done when**
- [ ] New staff can be created and are forced to change the temporary password
- [ ] A pull-request description including how the bug was found

<details><summary>Senior's notes</summary>

- Today the create call fails validation on the missing `email`, and even with an email, `mustChangePassword` would be dropped by strict mode because the schema does not declare it. The `as any` was hiding both problems from TypeScript: casts that silence the compiler deserve suspicion.
- Admin promotion through `mongosh` is fine locally. In production, role changes need an audited path.

</details>

---

### MHL-405 · Signed tokens without a database: the enrollment proof

`Spike` · 2 pts · After: MHL-401 · Labels: auth, crypto

**CTO brief:** proving "this phone was verified, with consent, by this staff member, just now" between two requests, without storing anything, is a pattern you will reuse.

**Predict first**
1. The proof is never stored. How can the server trust it ten minutes later?
2. Why does the proof include `pharmacyId` and `requestId`, not just the phone?

**1. MAC-signed tokens**
- *Learn:* `base64url(payload) + "." + HMAC(key, payload)` is the core idea of a JWT. A key derived with a label (`HMAC(secret, 'mayahealth:pharmacist-enrollment:v1')`) keeps this signature from being valid anywhere else. → [RFC 2104](https://datatracker.ietf.org/doc/html/rfc2104)
- *Do:* read [enrollment-verification.service.ts](../../apps/api/src/modules/identity/enrollment-verification.service.ts) lines 35–41 (key), 72–86 (issue) and 87–118 (verify).

**2. Capture one**
- *Do:* run the *Staff-assisted enrollment* requests in [requests.http](requests.http) (code from the API log), then decode the payload part of `verificationProof` with `Buffer.from(part, 'base64url').toString()`.
- *Check:* you see staff, pharmacy, phone, request id and expiry.

**3. Tamper with it**
- *Do:* change one character of the payload and send *Enroll with the signed proof*.
- *Check:* 401 "Enrollment verification expired or invalid".

**Done when**
- [ ] Decoded and tampered proof observed
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- The server recomputes the HMAC; only the holder of `OTP_HMAC_SECRET` can produce a matching signature, and the expiry is inside the signed payload.
- Binding to staff, pharmacy and request stops replay: a proof captured at one pharmacy cannot enroll at another, and cannot be reused for a second enrollment.

</details>
