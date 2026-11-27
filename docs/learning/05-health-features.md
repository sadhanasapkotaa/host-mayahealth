# E5 · Health features and domain rules

> **Epic goal:** change a feature across every layer (shared types, API, three clients, translations) and recognise the domain rules that keep health data trustworthy.
>
> **CTO note:** this is where you stop reading and start shipping. A feature here touches up to seven places; the compiler and the shared types are how you find them all.

[← Board](README.md) · Previous: [E4](04-auth.md) · Next: [E6 · AI](06-ai.md)

---

### MHL-501 · Feature: body temperature as a vital

`Story` · 5 pts · After: MHL-302 · Labels: fullstack, types, i18n

**As** a pharmacist, **I want** to record body temperature in °C with the other vitals, **so that** fever is captured at the counter and visible to the customer.

**Predict first**
1. How many files will you need to change? Write a number, then count at the end.
2. Should the API reject 47 °C? Who decides what is plausible?

**1. Change the contract first**
- *Learn:* `VITAL_KEYS` in `@mayahealth/types` is the single list every layer iterates over. Declared `as const`, it becomes a TypeScript union (`VitalKey`). Grow the union and the compiler points at every place that must handle the new key. → [TypeScript: `as const` and literal types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types)
- *Do:* add `"temperature"` to `VITAL_KEYS` in [customer.ts](../../packages/types/src/customer.ts#L170-L177). Run `pnpm typecheck`.
- *Check:* the errors are your to-do list. Copy them into your notes.

**2. Validate on the server**
- *Learn:* input validation (is it a sane number?) is different from clinical interpretation (is it a fever?). This codebase deliberately validates input and avoids clinical thresholds. A plausibility range catches typos without making medical claims.
- *Do:* in `validateVitals` ([vitals.service.ts](../../apps/api/src/modules/identity/vitals.service.ts#L15-L43)) reject temperature outside 30–45. Add a case to [vitals.spec.ts](../../apps/api/src/modules/identity/vitals.spec.ts) in the same style, then run `pnpm --filter api test -- vitals`.
- *Check:* 46 returns 400; 37.2 saves with `metadata.temperature.source`.

**3. Show it in three clients**
- *Learn:* each client keeps a label, icon and unit map per vital key, for example [mobile vitals-panel.tsx](../../apps/mobile/src/components/vitals-panel.tsx#L26-L54).
- *Do:* add `temperature` with unit `°C` in the customer app, the [pharmacist panel](../../apps/pharmacist-mobile/src/components/vitals-panel.tsx#L18-L38) and the [web panel](../../apps/web/components/vitals-panel.tsx). Search for `randomBloodSugar` across `apps/` to find places the compiler cannot see, such as hand-written reading lists.

**4. Translate**
- *Learn:* every visible string is a key resolved at render time (E11 covers this properly). Catalogs and their generated types must stay in sync.
- *Do:* add `"temperature"` to [en/common.json](../../packages/i18n/locales/en/common.json) and `ne/common.json` (`"शरीरको तापक्रम"`), then run `pnpm i18n:generate` and `pnpm i18n:check`.

**5. Decide what *not* to change**
- *Do:* read the Health Check points rule ([rewards.service.ts](../../apps/api/src/modules/rewards/rewards.service.ts#L221-L236)). Should temperature become required for points? Write down who should decide.

**Done when**
- [ ] Temperature saves and shows in all three clients, with its source
- [ ] Out-of-range values rejected, with a test
- [ ] `pnpm typecheck` and `pnpm --filter api test` green
- [ ] Your file count compared with your prediction

<details><summary>Senior's notes</summary>

- Expect around ten files: the type, the validator and its test, three panels, two catalogs, the generated catalog types, and optionally the pharmacist health-check form and the `MayaVitals` summaries.
- Plausibility bounds are an engineering decision; *clinical* thresholds (fever above X, escalate) belong to the Head Pharmacist, as the points documentation states. Points eligibility is a product decision: leave it as is.

</details>

---

### MHL-502 · Medicines: allowlists, ownership and time zones

`Task` · 3 pts · After: MHL-403 · Labels: api, security, time

**CTO brief:** medicine data must only be editable by its owner, only in known fields, and doses must be shown in Nepal time whatever the phone's clock says.

**Predict first**
1. A customer sends `PATCH /health/medications/:id` with `{ "memberId": "<someone else>" }`. What happens?
2. A phone set to UTC shows a dose time of 08:00. Which clock does `nextDose` use?

**1. Allowlists**
- *Learn:* copying only known fields from input (an **allowlist**) prevents mass assignment even when the body is untyped. → [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
- *Do:* read [medicine-details.ts](../../apps/api/src/modules/health/medicine-details.ts). Send the attack from prediction 1, then `GET /health/medications`.
- *Check:* the field was ignored.

**2. Ownership**
- *Learn:* **Broken Object Level Authorization** is the most common API flaw: an endpoint trusts an id from the URL without checking it belongs to the caller. Here every query is filtered by the member id from the JWT. → [OWASP API1:2023 BOLA](https://api-security.owasp.org/editions/2023/en/0x11-t10) · [OWASP IDOR Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html)
- *Do:* register a second customer (`9800000002`) with the *Register a second customer* request and add a medicine as them. Then, as the first customer, send *Ownership test* with that medicine's id.
- *Check:* `404 Medication not found`. The API does not even admit the id exists.

**3. Time zones**
- *Learn:* Nepal is UTC+5:45 with no daylight saving. `Intl.DateTimeFormat` with `timeZone: 'Asia/Kathmandu'` gives the local date on any device. → [MDN: Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
- *Do:* create `packages/types/src/medication.test.mjs` in the style of [report-title.test.mjs](../../apps/mobile/src/services/report-title.test.mjs):
  ```js
  import { test } from "node:test";
  import assert from "node:assert/strict";
  import { nextDose } from "./medication.ts";

  test("after the last dose, the next one is tomorrow morning in Nepal", () => {
    const now = new Date("2026-11-13T15:15:00Z"); // 21:00 in Kathmandu
    const next = nextDose({ times: ["08:00", "20:00"] }, now);
    assert.equal(next?.toISOString(), "2026-11-14T02:15:00.000Z"); // 08:00 +05:45
  });
  ```
  Run `node --experimental-strip-types --test packages/types/src/medication.test.mjs`. Then add a case at 00:05 Kathmandu time (18:20 UTC the previous day).
- *Check:* both pass. Explain why a UTC-based implementation fails the second case.

**Done when**
- [ ] Mass-assignment and ownership attempts fail as expected
- [ ] Two passing time-zone tests

<details><summary>Senior's notes</summary>

- The allowlist drops `memberId`, and the update filter is `{ _id, memberId }` from the JWT, two independent defences.
- At 00:05 in Kathmandu the UTC date is still yesterday. Code that used UTC dates would schedule the next dose on the wrong day for 5 hours 45 minutes every night.

</details>

---

### MHL-503 · Feature: a script that drives delivery orders

`Story` · 3 pts · After: MHL-304 · Labels: api, state-machine, dx

**As** a developer, **I want** a script that creates an order and moves it through every status, **so that** I can test the customer's tracking screen without a pharmacy system.

**Predict first**
1. Which transitions are illegal? List three.
2. The customer edits their address after ordering. Which address does the order show?

**1. The state machine**
- *Learn:* a **finite-state machine** is a set of states plus a table of allowed transitions; anything not in the table is rejected. → [flows.md §4.9](../flows.md#49-delivery-order-states) · Harel, [Statecharts: A Visual Formalism for Complex Systems](https://doi.org/10.1016/0167-6423(87)90035-9) (1987)
- *Do:* read `validateTransition` in [delivery.service.ts](../../apps/api/src/modules/health/delivery.service.ts#L45-L63) and list every allowed transition.

**2. Write the driver**
- *Learn:* Node 22+ has `fetch` built in, so a small API script needs no dependencies.
- *Do:* create `docs/learning/notes/deliver.mjs` (your notes folder is excluded from git):
  ```js
  const API = "http://localhost:3001";
  const memberId = process.argv[2];
  const json = { "Content-Type": "application/json" };
  const login = await fetch(`${API}/staff-auth/login`, { method: "POST", headers: json,
    body: JSON.stringify({ staffId: "pharmacist01", password: "test@12345678" }) }).then((r) => r.json());
  const auth = { ...json, Authorization: `Bearer ${login.accessToken}` };
  const book = await fetch(`${API}/delivery/staff/members/${memberId}/addresses`, { headers: auth }).then((r) => r.json());
  const order = await fetch(`${API}/delivery/staff/orders`, { method: "POST", headers: auth, body: JSON.stringify({
    memberId, addressId: book.defaultAddressId, pharmacyName: "Maya Pharmacy",
    items: [{ name: "Synthetic medicine A", quantity: 1 }] }) }).then((r) => r.json());
  for (const status of ["confirmed", "preparing", "out-for-delivery", "delivered"]) {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    const res = await fetch(`${API}/delivery/staff/orders/${order._id}`, { method: "PATCH", headers: auth,
      body: JSON.stringify({ status, note: `Moved to ${status}` }) });
    console.log(status, res.status);
  }
  ```
  Get your `memberId` from *Who am I*, and add an address on the web Delivery page first.

**3. Watch it**
- *Do:* open the web portal's Delivery page and run `node docs/learning/notes/deliver.mjs <memberId>`.
- *Check:* the status advances on screen; the page polls every 30 seconds.

**4. Snapshots**
- *Learn:* orders copy the address at creation (a snapshot), so history stays true even when the address book changes.
- *Do:* edit the address after ordering. The order keeps the old one.

**Done when**
- [ ] An order watched from `placed` to `delivered` in the UI
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- Illegal examples: `placed → delivered`, `delivered → cancelled`, `out-for-delivery → cancelled`. Terminal states never change.
- The order keeps the snapshot. That is the same reasoning as invoices: a historical record must not change when reference data changes.

</details>

---

### MHL-504 · Family invitations: privacy by design

`Task` · 3 pts · After: MHL-502 · Labels: privacy, state-machine

**CTO brief:** family connections are a growth feature that must never become a privacy incident. Study how the design makes leaks structurally impossible.

**Predict first**
1. Why does an outgoing invitation show a *masked phone*, while an incoming one shows the inviter's *name*?
2. What stops an SMS link from last month accepting this month's invitation?
3. Locally the invitation SMS fails. Should the invitation still exist?

**1. Read the design**
- *Learn:* **data minimisation** means sharing only what a feature needs. Here a connection shares display names only; each side keeps its own private label; health data is never reachable through a link. → [docs/family-connections.md](../family-connections.md)
- *Do:* read the doc, then [family.schema.ts](../../apps/api/src/modules/identity/family.schema.ts).

**2. Run the flow with two accounts**
- *Do:* as customer 1, invite `9800000002` (*Family: invite* in [requests.http](requests.http)). As customer 2, open Family on the web portal and accept with a label. Check both Family screens.
- *Check:* each side sees the other's name and only its own label.

**3. Watch the document change**
- *Learn:* one document owns the whole lifecycle, and every transition is a conditional update, so concurrent actions cannot corrupt it.
- *Do:* `db.family_links.find().pretty()` after inviting, accepting, unlinking and re-inviting. Note when `invitationId` changes.

**4. Rate limits that span days**
- *Do:* find the three `increment()` calls in [family.service.ts](../../apps/api/src/modules/identity/family.service.ts#L286-L292) and write down what each one limits.

**Done when**
- [ ] Invite, accept, label and unlink done with two accounts
- [ ] Three predictions answered

<details><summary>Senior's notes</summary>

- The inviter typed the phone (so a mask is enough to recognise it) but must not learn whether that number has an account until they accept. The recipient needs to know *who* is inviting them, by name, to decide.
- Every invitation generation gets a new UUID, and actions match on it. Old links therefore point at a generation that no longer exists.
- Yes. The invitation is stored first and the SMS is best-effort, so a failed SMS still leaves it in the recipient's inbox. Delivery status `failed` tells the inviter to resend.

</details>
