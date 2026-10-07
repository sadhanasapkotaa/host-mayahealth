# Maya Points MVP v2: scoped implementation

Source: `Maya_Points_MVP_v2.md`. This change implements Health Check/profile earning and wallet safeguards. It does **not** establish full MVP launch readiness.

## Implemented behavior

- Eligible, staff-recorded Health Checks earn 20 points, at most once per rolling 30 days. The check must have BP, pulse, random blood sugar, SpO₂ and weight, explicit clinical eligibility, and a signed-off store/staff protocol. Additional checks remain recordable without rewards. Member-created records cannot earn Health Check points.
- Profile sections earn 10 points once each: verified identity (name and verified sign-in number), date of birth, address, blood group (including Unknown), and explicitly confirmed allergies (including none). The allergy list's default empty value is not confirmation. Editing a list clears confirmation unless explicitly reconfirmed in the same update.
- New family, hospital-record and manually added medication rewards are disabled. Those product functions remain available.
- Available/pending/redeemed/expired balances, full signed history, and the next expiring tranche replace tiers on web/mobile. `100 Maya Points = NPR 100`. Expiry is enforced from stored dates at read time, so no scheduler is required for balances to expire. Expiry history entries derive deterministically from each tranche and do not duplicate ledger issuance.
- New tranches expire after 12 calendar months (February 29 anniversaries use February 28). All scoped arithmetic uses integer hundredths of a point. No customer endpoint can create or change a tranche's state.
- SHA-256 of the complete Maya ID, interpreted as an unsigned integer modulo 100, assigns values 0–19 to control. Maya ID and cohort fields are immutable in the member schema. Cohort flags are visible through staff member lookup, never customer wallet/profile responses. Services are not withheld.
- A transaction serializes every Health Check/profile award against a global policy revision. Projected gross points issued must be at most 2% of trailing 90-day member-linked revenue; zero revenue permits no issuance. Revenue uses recorded customer-paid purchase amounts. Historical purchase/legacy awards count toward cost; expiry does not reduce gross issuance. Costs without integer-unit metadata round up to a hundredth for conservative budget checking.
- Suppressed attempts are retained in `points_decisions`, with source, member, time and reason. Suppressed checks are not replayed later. A new profile save or verified login can reevaluate a complete, not-yet-rewarded section; there is no queued/replayed earning job.

## Interfaces

`GET /health/rewards` returns `available`, `pending`, `redeemed`, `expired`, `nextExpiry: { points, expiresAt } | null`, `profileSections` and `activities`. `points` remains an alias for `available`. Web/mobile consume the shared `Rewards` type. Tier fields are removed; older client builds that require them need updating alongside this deployment.

`PATCH /members/me` accepts `allergiesConfirmed: boolean`. Profile/session responses include the resulting confirmation flag. `POST /health/screenings` accepts `clinicalEligible: boolean`; staff/store provenance comes from the authenticated staff session, never the request body. A missing/false flag allows recording but earns nothing. Approved clinical criteria remain the Head Pharmacist's responsibility; this change does not invent clinical thresholds or implement escalation.

## Migration and rollout

1. Use a MongoDB replica set/sharded deployment for scoped earning transactions. The repository's current standalone Docker Compose MongoDB is insufficient for enabled scoped issuance. Do not enable it there without configuring replication.
2. Deploy with `points_policy.enabled` false (a missing policy also denies scoped earning). Stop purchase, profile and screening writers for migration. Take a database backup and record the database target. No live migration was performed during implementation.
3. From `apps/api`, run `pnpm migrate:points-mvp --dry-run` against the intended `MONGODB_URI`, review the counts and total, then run `pnpm migrate:points-mvp --apply`. The script defaults to dry-run without `--apply`. It rejects enabled issuance, cohort mismatches and legacy amounts that cannot be represented exactly in hundredths; those amounts need explicit reconciliation before applying.
4. The migration annotates original legacy reward records with opening tranche units/state/expiry; it preserves IDs, timestamps, titles, reference IDs and point amounts. Opening tranches expire 12 months from the persisted cutover. Reruns preserve the same dates and amounts. Existing 50-point profile awards exhaust all five lifetime entitlements, and existing Health Check awards count toward the first 30-day window.
5. Verify the output's zero variance and reconcile member balances. Backfilled members with old rewards carry `pointsPreviouslyExposed: true`; they cannot be treated as a pristine randomized launch cohort.
6. Record actual Head Pharmacist sign-offs in the policy's `clinicalApprovals` before enabling rewarded checks. The document uses this shape (dates must be BSON Dates):

   ```js
   {
     _id: "maya-points-mvp-v2",
     revision: 0, // maintained by the engine; do not reset
     migratedAt: ISODate("<migration-completion-time>"), // set by migration
     enabled: false,
     clinicalApprovals: [{
       pharmacyId: "<approved-store>",
       staffIds: ["<competency-signed-off-staff>"],
       signedOffAt: ISODate("<actual-sign-off-time>"),
       signedOffBy: "<Head-Pharmacist-identifier>",
       protocolVersion: "<approved-protocol-version>"
     }]
   }
   ```

7. Enable scoped issuance by updating the existing policy document's `enabled` field to true after the migration and deployment checks. Change policies through this same document so concurrent earning transactions conflict/retry against the updated policy. Remove a clinical approval or set `enabled` false to close the gate. Reads and service recording continue when issuance is disabled.

## Explicit limitations and remaining launch gaps

Purchase earning, purchase eligibility, redemption, exchanges/refunds and POS/bill integrations are excluded at the user's request. The existing purchase earning rule remains active, preserving its original fractional point precision and existing lack of cohort/budget checks. Wallet tranche metadata adds expiry without changing the calculated purchase award. Unmigrated/excluded purchase records retain their numeric precision until converted, while scoped awards use integer units. Therefore this change enforces the cap and holdout **only for Health Check/profile awards**, and cannot guarantee an aggregate programme cap while excluded purchase awards can bypass it. Purchase awards appear in history but are not advertised as an MVP-aligned earning method.

Remaining full-MVP work: purchase category controls, FIFO/OTP redemption and the refund/reversal matrix; counter enrolment and SMS keyword/notifications; receipt and Health Snapshot printing; clinical thresholds, escalation/referrals and training records; the six family consent schema rules; finance treatment, breakage and reconciliation export; CFO alerting/burn dashboard; and both-cohort success reporting. Existing family features have not been converted to the document's consent model. All document launch gates still require separate confirmation before commercial rollout.

## Verification

Run API typechecking and the affected web, customer-mobile and pharmacist-mobile typechecks, plus `node scripts/i18n-catalogs.mjs` from the root. Transactional tests use a disposable database and drop only that database:

```sh
cd apps/api
POINTS_TEST_MONGODB_URI='mongodb://127.0.0.1:27018/?directConnection=true' \
  node --experimental-vm-modules node_modules/jest/bin/jest.js \
  --watchman=false --runInBand src/modules/rewards/points-policy.spec.ts src/modules/rewards/rewards.spec.ts
```

The supplied URI must connect to a test replica set. Tests cover duplicate/concurrent requests, cooldown boundaries, clinical gates, lifetime sections, control suppression/immutability, zero revenue, the exact shared cap, wallet/expiry arithmetic, legacy entitlements, and migration dry-run/rerun preservation. Without the URI, the database suite is skipped; the policy/wallet unit suite still runs.
