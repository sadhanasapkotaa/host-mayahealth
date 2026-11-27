# E3 · Data with MongoDB and Mongoose

> **Epic goal:** read and design Mongoose schemas, and use indexes and atomic updates, not hope, to keep data correct under concurrency.
>
> **CTO note:** this codebase runs on a standalone MongoDB without transactions for most features. Correctness comes from unique indexes, single-document atomic updates and idempotency keys. Learn those three tools and you can reason about every write in the API.

[← Board](README.md) · Previous: [E2](02-nestjs.md) · Next: [E4 · Auth](04-auth.md)

---

### MHL-301 · Read the Member schema like a database engineer

`Spike` · 2 pts · After: MHL-205 · Labels: mongodb, modelling

**CTO brief:** `members` is the most important collection we have. Every field option in it is a decision about identity, privacy or correctness.

**Predict first** (open [member.schema.ts](../../apps/api/src/modules/identity/member.schema.ts) only after writing these)
1. Why is `phone_number` `unique` *and* `sparse`?
2. Why does `passwordHash` have `select: false` when customers no longer use passwords?
3. What does the `set` function on `phone_number` do with `"+9779800000001"`, and with `"hello"`?
4. Why is `mayaId` `immutable`?

**1. Field options**
- *Learn:* `@Prop()` options become Mongoose SchemaType options: `required`, `unique`, `sparse`, `enum`, `default`, `immutable`, `select`, `set`, `match`. → [Mongoose SchemaTypes](https://mongoosejs.com/docs/schematypes.html)
- *Do:* write one line per field of `Member` in your notes: what it stores and what the options enforce.

**2. Indexes on disk**
- *Learn:* a **unique** index rejects duplicates; a **sparse** index skips documents without the field, so many members can lack an email while emails stay unique. → [Unique indexes](https://www.mongodb.com/docs/manual/core/index-unique/) · [Sparse indexes](https://www.mongodb.com/docs/manual/core/index-sparse/)
- *Do:* `db.members.getIndexes()` in `mongosh`. Match each index to a `@Prop`.

**3. Embed or reference?**
- *Learn:* embed data that is read together and owned by one parent; reference data that grows without bound or is queried on its own. → [MongoDB data modeling](https://www.mongodb.com/docs/manual/data-modeling/)
- *Do:* explain in two sentences why `currentVitals` and `allergies` are embedded in the member while medicines live in their own collection.

**4. A default computed from another field**
- *Do:* read the `pointsControlGroup` default and `isControlMember` in [points-policy.ts](../../apps/api/src/modules/rewards/points-policy.ts#L14-L20). Run `db.members.findOne({}, { mayaId: 1, pointsControlGroup: 1 })`.

**Done when**
- [ ] Four predictions answered, each with the line that proves it
- [ ] Index list matched to schema options

<details><summary>Senior's notes</summary>

- `sparse` lets legacy and family-profile documents exist without a phone while real phone identities stay unique.
- `select: false` keeps a sensitive field out of every query unless explicitly requested (`.select('+passwordHash')`). Defence in depth outlives the feature that needed it.
- The setter normalises `+977…` to the 10-digit form and *throws* on invalid input, so a bad phone can never be stored, whichever code path writes it.
- The Maya ID is printed on cards and encoded in QR codes, and drives the points cohort hash. Changing it would break all three, so the schema forbids it.

</details>

---

### MHL-302 · Feature: emergency contact on the profile

`Story` · 3 pts · After: MHL-301 · Labels: mongodb, api, fullstack

**As** a customer, **I want** to store an emergency contact name and phone, **so that** a pharmacist knows whom to call.

**Predict first**
1. Do existing member documents need a migration when you add an optional field?
2. Which layer should normalise the phone number: the DTO, the service or the schema? (Hint: this codebase does it in more than one place. Why?)

**1. Schema**
- *Learn:* MongoDB is schema-flexible. A new optional field needs no migration; old documents simply lack it. Code must treat it as optional. → Kleppmann, *Designing Data-Intensive Applications*, ch. 4 (schema evolution)
- *Do:* add `emergencyContactName?: string` and `emergencyContactPhone?: string` to `Member`. Reuse the normalising `set` pattern from `phone_number`, but allow `undefined`.

**2. Input**
- *Learn:* the DTO validates shape and length; the service applies business rules (trim, normalise, return a friendly 400).
- *Do:* add both fields to [update-profile.dto.ts](../../apps/api/src/modules/auth/dto/update-profile.dto.ts) (`@IsOptional() @IsString() @MaxLength(...)`), then handle them in `updateProfile` in [members.service.ts](../../apps/api/src/modules/identity/members.service.ts#L120-L196), following the contact `phone` example.

**3. Output**
- *Learn:* response mappers decide what leaves the server. Never return raw documents.
- *Do:* add the fields to [member-profile.ts](../../apps/api/src/modules/identity/member-profile.ts) and to the shared `Member` type in [packages/types/src/customer.ts](../../packages/types/src/customer.ts#L1-L17).

**4. Try it**
- *Do:* send a `PATCH /members/me` with the new fields (adapt *Update profile* in [requests.http](requests.http)), then *Who am I*.
- *Check:* a valid phone comes back normalised; `"12345"` returns 400.

**5. Stretch:** add the two inputs to the web profile page.

**Done when**
- [ ] Round trip works, invalid phone rejected
- [ ] `pnpm typecheck` green across workspaces

<details><summary>Senior's notes</summary>

- No migration needed. Only reads that assume the field exists would break, and TypeScript's optional type stops that.
- The schema setter is the last line of defence (no invalid value can ever be stored); the service gives users a clean error message. Both are intentional.

</details>

---

### MHL-303 · Uniqueness under concurrency

`Spike` · 2 pts · After: MHL-301 · Labels: mongodb, concurrency

**CTO brief:** "check, then insert" is a race. Two pharmacists enrolling the same phone at the same moment must not create two accounts.

**Predict first**
1. `enroll()` calls `exists({ phone_number })` before `create()`. Why does it *also* catch error code `11000`?
2. The network drops after the server created the member, and the app retries. What should happen?

**1. Spot the race**
- *Learn:* a **time-of-check to time-of-use** race occurs when two requests both pass the check before either writes. Only the database can arbitrate, through a unique index. → Kleppmann, *DDIA*, ch. 7 (race conditions)
- *Do:* read [members.service.ts](../../apps/api/src/modules/identity/members.service.ts#L68-L111) and [auth.service.ts](../../apps/api/src/modules/auth/auth.service.ts#L114-L137).

**2. Make the database say no**
- *Do:* in `mongosh`, run twice: `db.members.insertOne({ mayaId: 'MAYA-RACE-' + Math.random(), fullName: 'Race', phone_number: '9811111111', isActive: true })`. Then remove the test document.
- *Check:* the second insert fails with `E11000 duplicate key`.

**3. Retries without duplicates**
- *Learn:* an **idempotency key** lets a client retry safely: the same key returns the same result. → Stripe, [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency)
- *Do:* find how `enrollmentRequestId` makes `POST /members/enroll` safe to retry.

**Done when**
- [ ] Duplicate key reproduced and explained
- [ ] A five-line explanation of the retry behaviour

<details><summary>Senior's notes</summary>

- The `exists()` check gives a friendly message in the common case; the `11000` catch handles the race. You need both.
- A retry with the same `requestId`, staff and pharmacy finds the first member and returns it. With a *different* phone it returns 409, so a key cannot be reused for another person.

</details>

---

### MHL-304 · Atomic updates and compare-and-swap

`Spike` · 3 pts · After: MHL-303 · Labels: mongodb, concurrency

**CTO brief:** two people updating the same order must never silently overwrite each other. We get that guarantee without transactions.

**Predict first**
1. Two pharmacy systems move the same order from `confirmed` to `preparing` at the same time. What should each receive?
2. Why does adding a first address need only *one* database update to also set the default?

**1. Single-document atomicity**
- *Learn:* MongoDB applies an update to one document atomically. If the filter includes the state you *expect*, the update succeeds only if nobody changed it first: **compare-and-swap**, the core of optimistic concurrency control. → [Atomicity and transactions](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/) · Kung & Robinson, [On Optimistic Methods for Concurrency Control](https://doi.org/10.1145/319566.319567) (ACM TODS, 1981)
- *Do:* read `updateOrder` in [delivery.service.ts](../../apps/api/src/modules/health/delivery.service.ts#L240-L276). Find the expected-state condition.

**2. Produce a 409**
- *Do:* with the delivery requests in [requests.http](requests.http), create an order, then send *Advance the order* from two editor tabs as close together as you can (or run two `curl` commands joined with `&`).
- *Check:* one `200`, one `409 Order changed; refresh and try again`.

**3. Read-modify-write in one step**
- *Learn:* an update can be an **aggregation pipeline** that computes new values from the current document (`$concatArrays`, `$filter`, `$cond`), so no separate read is needed. → [Updates with aggregation pipeline](https://www.mongodb.com/docs/manual/tutorial/update-documents-with-aggregation-pipeline/)
- *Do:* read `saveAddress` and `deleteAddress` ([delivery.service.ts](../../apps/api/src/modules/health/delivery.service.ts#L82-L161)). Explain how the default address is chosen atomically in both.

**Done when**
- [ ] A 409 produced and explained
- [ ] Both pipeline updates explained in plain words

<details><summary>Senior's notes</summary>

- Exactly one request wins; the other receives 409 and must re-read. That is optimistic concurrency: no locks, conflicts are detected at write time.
- `$ifNull: ['$defaultAddressId', newId]` keeps an existing default and otherwise uses the new address, all inside one atomic update.
- The OTP service uses the same technique for rate limits ([otp.service.ts](../../apps/api/src/modules/auth/otp.service.ts#L237-L266)), so you will see it again in E4.

</details>

---

### MHL-305 · Let the database clean up after itself (TTL)

`Task` · 1 pt · After: MHL-301 · Labels: mongodb

**CTO brief:** temporary data such as codes, drafts and counters must disappear on its own, without a cron job someone forgets to deploy.

**Predict first**
1. Codes expire after 5 minutes, but `otp_challenges` documents live for an hour after the last request. Why?
2. How precise is a TTL deletion: to the second, or roughly?

**1. Find the TTL indexes**
- *Learn:* a TTL index with `expireAfterSeconds: 0` deletes a document once the date stored in the indexed field has passed. A background task runs every 60 seconds. → [TTL indexes](https://www.mongodb.com/docs/manual/core/index-ttl/)
- *Do:* find every TTL index: [otp.schema.ts](../../apps/api/src/modules/auth/otp.schema.ts#L50-L56), [refresh-token.schema.ts](../../apps/api/src/modules/auth/refresh-token.schema.ts#L34-L39) (`expires: 0`), [prescription.schema.ts](../../apps/api/src/modules/health/prescription.schema.ts), [family.schema.ts](../../apps/api/src/modules/identity/family.schema.ts#L36-L44).

**2. Watch one expire**
- *Do:* in `mongosh`:
  ```js
  db.ttl_demo.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 })
  db.ttl_demo.insertOne({ expireAt: new Date(Date.now() + 30000) })
  ```
  Wait about 90 seconds and run `db.ttl_demo.countDocuments()`. Then `db.ttl_demo.drop()`.
- *Check:* the count drops to 0.

**Done when**
- [ ] TTL demo observed
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- The challenge document also holds the hourly rate-limit history. If it disappeared with the code, a sender could reset the limit just by waiting 5 minutes (see the comment in `otp.schema.ts`).
- TTL deletion is approximate (up to about a minute late, more under load). Never rely on it for correctness: the code also checks `expiresAt > now` itself.

</details>
