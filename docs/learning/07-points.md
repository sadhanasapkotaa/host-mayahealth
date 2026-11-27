# E7 · Maya Points: ledgers, transactions, experiments

> **Epic goal:** understand how a loyalty programme is built like a small financial system: integer ledgers, transactions, deterministic experiment cohorts and budget caps. Then design the missing redemption feature.
>
> **CTO note:** points are a liability on our balance sheet. Bugs here cost money and trust, so this code is the most defensive in the repo.

[← Board](README.md) · Previous: [E6](06-ai.md) · Next: [E8 · Customer app](08-customer-app.md) · Product rules: [product-overview §5](../product-overview.md#5-maya-points-programme)

---

### MHL-701 · Ledger maths and read-time expiry

`Task` · 3 pts · After: MHL-303 · Labels: ledger, testing

**CTO brief:** a wallet that is off by a fraction of a point, or that needs a nightly job to stay correct, will eventually be wrong in production.

**Predict first**
1. Why store `pointsUnits` (hundredths, integers) instead of `points` as a decimal?
2. There is no scheduled job that expires points. How do balances stay correct?
3. A tranche awarded on 29 February: when does it expire?

**1. Never use floats for money**
- *Learn:* binary floating point cannot represent most decimals exactly (`0.1 + 0.2 !== 0.3`). Store amounts as integers in the smallest unit. → Martin Fowler, [Money](https://martinfowler.com/eaaCatalog/money.html) · Modern Treasury, [Accounting for Developers, Part I](https://www.moderntreasury.com/journal/accounting-for-developers-part-i)
- *Do:* run `node -e "console.log(0.1 + 0.2)"`. Then read [wallet-summary.ts](../../apps/api/src/modules/rewards/wallet-summary.ts) and find where units become points.

**2. Expiry as a pure function of time**
- *Learn:* a **tranche** is one award with its own expiry. If the balance is computed from stored rows and the current time, expiry needs no scheduler, and every read is correct by construction. `walletSummary(rows, now)` takes `now` as a parameter so tests can control time.
- *Do:* create `apps/api/src/modules/rewards/wallet-summary.learning.spec.ts`:
  ```ts
  import { describe, expect, it } from '@jest/globals';
  import { walletSummary } from './wallet-summary.js';

  const now = new Date('2026-06-01T00:00:00Z');
  const rows = [
    { _id: 'a', type: 'profile', title: 't', points: 10, pointsUnits: 1000, remainingUnits: 1000,
      state: 'available', expiresAt: new Date('2026-05-01T00:00:00Z'), createdAt: new Date('2025-05-01T00:00:00Z') },
    { _id: 'b', type: 'healthCheck', title: 't', points: 20, pointsUnits: 2000, remainingUnits: 2000,
      state: 'available', expiresAt: new Date('2027-01-01T00:00:00Z'), createdAt: new Date('2026-01-01T00:00:00Z') },
  ];

  describe('wallet', () => {
    it('expires at read time and reports the next expiry', () => {
      const wallet = walletSummary(rows as never, now);
      expect(wallet.available).toBe(20);
      expect(wallet.expired).toBe(10);
      expect(wallet.nextExpiry?.points).toBe(20);
      expect(wallet.activities.some((a) => a.type === 'expiry' && a.points === -10)).toBe(true);
    });
  });
  ```
  Run `pnpm --filter api test -- wallet-summary.learning`.

**3. Calendar edge cases**
- *Do:* add a test for `expiresAfterYear` from [points-policy.ts](../../apps/api/src/modules/rewards/points-policy.ts#L29-L36): 29 Feb 2028 should expire on 28 Feb 2029.

**Done when**
- [ ] Both tests pass
- [ ] Three predictions answered

<details><summary>Senior's notes</summary>

- Integers in hundredths make sums exact and comparisons safe. The legacy purchase rule still stores fractional `points`; `walletSummary` converts both into units.
- Read-time expiry: the stored data never changes when points expire; the *view* changes with `now`. That removes a whole class of "the cron didn't run" incidents.
- 28 Feb 2029. `setUTCFullYear` rolls 29 Feb into March in a non-leap year, and the code steps back to the last day of February.

</details>

---

### MHL-702 · Transactions on a replica set

`Task` · 3 pts · After: MHL-701 · Labels: mongodb, transactions

**CTO brief:** scoped awards must respect a global budget cap even when many awards happen at once. That needs real transactions, and real transactions need a replica set.

**Predict first**
1. Why can't the Docker Compose MongoDB run these transactions?
2. Every award first does `$inc: { revision: 1 }` on one policy document. What does that achieve?

**1. Start a single-node replica set**
- *Learn:* MongoDB supports multi-document transactions only on replica sets (or sharded clusters). A one-node replica set is enough for development. → [Deploy a replica set for testing](https://www.mongodb.com/docs/manual/tutorial/deploy-replica-set-for-testing/) · [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- *Do:*
  ```sh
  docker run -d --name maya-rs -p 27018:27017 mongo:7 --replSet rs0
  docker exec maya-rs mongosh --quiet --eval "rs.initiate()"
  ```

**2. Run the transactional test suites**
- *Learn:* Mongoose's `session.withTransaction()` retries the callback on transient write conflicts. → [Mongoose transactions](https://mongoosejs.com/docs/transactions.html)
- *Do:* from `apps/api` in Git Bash:
  ```sh
  POINTS_TEST_MONGODB_URI='mongodb://127.0.0.1:27018/?directConnection=true' \
    node --experimental-vm-modules node_modules/jest/bin/jest.js --watchman=false --runInBand src/modules/rewards
  ```
  (PowerShell: `$env:POINTS_TEST_MONGODB_URI='mongodb://127.0.0.1:27018/?directConnection=true'` first.) Then run it once *without* the variable.
- *Check:* with the variable the database suite runs; without it, it is skipped.

**3. The lock document**
- *Learn:* two concurrent transactions that each read the issued total and then insert can both pass the cap (**write skew**). Making every award *write* the same document first forces a conflict, so one retries and sees the other's award. → Kleppmann, *DDIA*, ch. 7 ("Write skew and phantoms", materialising conflicts)
- *Do:* read [rewards.service.ts](../../apps/api/src/modules/rewards/rewards.service.ts#L148-L170) and explain the lock in your own words.

**4. Clean up:** `docker rm -f maya-rs`.

**Done when**
- [ ] Transactional suites ran green on the replica set
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- A standalone `mongod` has no oplog, so it cannot provide transactions. The production database must be a replica set (a managed service gives you one).
- The shared write turns write skew into a write conflict. MongoDB aborts one transaction, `withTransaction` retries it, and the retry reads the updated totals. Correctness from one extra write.

</details>

---

### MHL-703 · Experiments: control cohort and budget cap

`Spike` · 2 pts · After: MHL-701 · Labels: experimentation, maths

**CTO brief:** we hold 20 % of members out of point earning so we can measure whether points change behaviour. Assignment must be random, stable and impossible to game.

**Predict first**
1. Is `SHA-256(mayaId) mod 100 < 20` really 20 %?
2. Why hash the Maya ID instead of calling `Math.random()` at sign-up?
3. With NPR 50,000 of member revenue in 90 days, how many scoped points can be issued?

**1. Deterministic bucketing**
- *Learn:* hashing a stable identifier gives every member a fixed, uniformly distributed bucket. No assignment table is needed and the result is reproducible. → Tang et al., [Overlapping Experiment Infrastructure](https://research.google/pubs/overlapping-experiment-infrastructure-more-better-faster-experimentation/) (Google, KDD 2010) · Kohavi, Tang & Xu, *Trustworthy Online Controlled Experiments* (Cambridge, 2020)
- *Do:* save and run this simulation (`node cohort.mjs`):
  ```js
  import { createHash, randomBytes } from "node:crypto";
  let control = 0;
  const N = 10_000;
  for (let i = 0; i < N; i++) {
    const mayaId = `MAYA-${randomBytes(6).toString("hex").toUpperCase()}`;
    if (BigInt(`0x${createHash("sha256").update(mayaId).digest("hex")}`) % 100n < 20n) control++;
  }
  console.log(`${((control / N) * 100).toFixed(1)}% in control`);
  ```

**2. Budget cap**
- *Do:* read `budgetAllows` in [points-policy.ts](../../apps/api/src/modules/rewards/points-policy.ts#L93-L102) and work out prediction 3 by hand in units.

**3. Where the guarantees stop**
- *Do:* read "Explicit limitations" in [maya-points-mvp.md](../maya-points-mvp.md). Write one paragraph on the risk that purchase points bypass the cap, and two options to fix it.

**Done when**
- [ ] Simulation result near 20 %
- [ ] Cap calculation and limitation paragraph written

<details><summary>Senior's notes</summary>

- About 20 % (with 10,000 samples, expect roughly 19–21 %).
- `Math.random()` would need storing and could be re-rolled by re-registering; a hash of an immutable id cannot be gamed and survives any data loss. The member schema even makes the cohort fields immutable.
- 50,000 NPR = 5,000,000 units; 2 % = 100,000 units = 1,000 points (worth NPR 1,000).

</details>

---

### MHL-704 · Design spike: points redemption

`Spike` · 5 pts · After: MHL-702, MHL-703 · Labels: design, ledger, adr

**As** a pharmacist, **I want** to redeem a customer's points against a bill after they confirm with an SMS code, **so that** points have real value at the counter.

**CTO brief:** the Redeem screen exists ([redeem.tsx](../../apps/pharmacist-mobile/src/app/(app)/redeem.tsx)) but no API does. You will write the design I would review before anyone writes code.

**Predict first**
1. Two pharmacists redeem the same customer's last 100 points at the same moment. How do you prevent double spending?
2. Which tranches should be consumed first, and why?
3. A bill is refunded after redemption. What happens to the points?

**1. Gather the rules**
- *Do:* collect the constraints from the UI (multiples of 100, at least 100, at most 50 % of the bill), from [maya-points-mvp.md](../maya-points-mvp.md) ("FIFO/OTP redemption and the refund/reversal matrix"), and from the wallet code.

**2. Learn the building blocks**
- *Learn:* FIFO consumption across tranches; reversals as new ledger entries instead of edits; idempotency for retries; reuse of `OtpService` for customer confirmation. → Modern Treasury, [Accounting for Developers, Part I](https://www.moderntreasury.com/journal/accounting-for-developers-part-i) · Stripe, [idempotency](https://stripe.com/blog/idempotency)

**3. Write the ADR**
- *Learn:* an Architecture Decision Record captures context, decision and consequences in one page, so future engineers know *why*. → Michael Nygard, [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- *Do:* in `docs/learning/notes/adr-redemption.md` cover:
  - the endpoints (request, then confirm with the code);
  - the data model (redemption entries, `remainingUnits` decrements);
  - the FIFO algorithm;
  - concurrency control (a transaction plus a per-member lock document);
  - idempotency (a client redemption id);
  - the refund and reversal rules;
  - what the control cohort sees;
  - how you would test it.

**Done when**
- [ ] ADR written and reviewed with me ("Review MHL-704")

<details><summary>Senior's notes</summary>

- Double spend: decrement `remainingUnits` inside a transaction that first writes a per-member lock document, or use conditional decrements (`remainingUnits >= n`) per tranche inside the transaction. Never "read balance, then write".
- FIFO by expiry date: consume what expires soonest first, so customers lose as little as possible.
- Refunds: write a reversal entry that restores units, with its own expiry rule. Never edit history.

</details>
