# E12 · Quality, CI and shipping

> **Epic goal:** test like the team does, make CI enforce what matters, harden the API against the OWASP API Top 10, and design the path to a staging environment.
>
> **CTO note:** this is the epic that turns "it works on my machine" into "we can ship it". Finish it and you can own a release.

[← Board](README.md) · Previous: [E11](11-design-i18n.md)

---

### MHL-1201 · The test pyramid in this repo

`Task` · 3 pts · After: MHL-203, MHL-403 · Labels: testing

**CTO brief:** fast, focused tests catch most bugs; a few slower integration tests catch the rest. Know which kind to write for which risk.

**Predict first**
1. `vitals-http.spec.ts` starts a real HTTP server, but no MongoDB. How?
2. Which kind of test would have caught the Ask Maya auth gap (MHL-403)?

**1. The pyramid**
- *Learn:* many unit tests (pure logic), fewer integration tests (modules together, real HTTP), very few end-to-end tests. → Martin Fowler, [Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html) · [NestJS testing](https://docs.nestjs.com/fundamentals/testing) · [Jest ECMAScript modules](https://jestjs.io/docs/ecmascript-modules)
- *Do:* run `pnpm --filter api test`. Then classify five spec files in [apps/api/src](../../apps/api/src) as unit, integration or HTTP.

**2. Read the best template**
- *Do:* read [vitals-http.spec.ts](../../apps/api/src/modules/identity/vitals-http.spec.ts) lines 58–112:
  - a small test module with the real controller and the real Passport strategies;
  - fake models via `getModelToken`;
  - real test tokens signed with `JwtService`;
  - the app listening on port 0 and called with `fetch`.

**3. Test your work**
- *Do:* write `status.service.spec.ts` (fake a connection with `readyState` 1, then 0). Then write `ai-http.spec.ts` following the vitals template, with `AiController`, `JwtStrategy`, a fake `AiService` and a fake limits model:
  - no token → 401;
  - member token → 200;
  - the sixth question in a minute → 429.
- *Check:* `pnpm --filter api test -- status ai-http` passes.

**Done when**
- [ ] Two new spec files passing
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- Every dependency that would touch MongoDB is replaced with a fake through Nest's providers; the guards and strategies are real. That combination tests the security wiring without a database.
- An HTTP test asserting "no token → 401" per route. One such test on `/ai/ask` would have flagged the gap the day the controller was written.

</details>

---

### MHL-1202 · Feature: make CI run the tests

`Story` · 2 pts · After: MHL-1201, MHL-1103 · Labels: ci

**As** the team, **I want** every pull request to run the API tests, **so that** regressions are caught before review rather than in production.

**Predict first**
1. CI deliberately does not check formatting. Why?
2. Two suites need a database. What happens to them in CI if you add `pnpm --filter api test` as-is?

**1. Read the workflow**
- *Learn:* GitHub Actions runs jobs of steps on events (push, pull request, manual dispatch). `--frozen-lockfile` fails on lockfile drift; the `concurrency` group cancels outdated runs. → [GitHub Actions](https://docs.github.com/en/actions)
- *Do:* read [ci.yml](../../.github/workflows/ci.yml), including its comments.

**2. Reproduce locally**
- *Do:* run each CI command from the root in order (`pnpm contrast`, `pnpm theme:check && pnpm i18n:check`, `pnpm typecheck`).
- *Check:* after MHL-1103, all pass.

**3. Add the tests**
- *Do:* on a branch, add a step `pnpm --filter api test` after the typecheck. Optionally add `pnpm --filter api lint` (oxlint is fast).
- *Check:* push the branch, open a draft pull request and read the run. Do not push to `main`.

**Done when**
- [ ] A green CI run that includes the API tests

<details><summary>Senior's notes</summary>

- Prettier would flag about 245 files because of CRLF line endings. A permanently red check teaches people to ignore CI, which is worse than no check. Fix the line endings in a dedicated pull request first, then gate formatting.
- They skip: the family integration suite needs `LOCAL_FAMILY_TEST=1` and the points suite needs `POINTS_TEST_MONGODB_URI`. Running them would need a MongoDB service container (a replica set for points). That is a good follow-up ticket.

</details>

---

### MHL-1203 · Security hardening capstone

`Story` · 5 pts · After: MHL-403, MHL-1002 · Labels: security

**As** the CTO preparing for a security review, **I want** a mapped, prioritised view of our API risks with the first fixes shipped, **so that** we can answer reviewers with evidence.

**Predict first**
1. Which OWASP API risk does MHL-403 address? Which does the medicine ownership check (MHL-502) address?
2. Behind a proxy, why is `request.socket.remoteAddress` the wrong IP for OTP rate limits, and why is blindly trusting `X-Forwarded-For` also wrong?

**1. Map the Top 10**
- *Learn:* → [OWASP API Security Top 10 (2023)](https://api-security.owasp.org/editions/2023/en/0x11-t10) · [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
- *Do:* make a table: each risk, where it applies in MayaHealth, its status (handled, partial, open) and the fix. Use [technical-overview §6](../technical-overview.md#6-security-and-privacy) as a starting point.

**2. Ship security headers**
- *Learn:* an API that serves JSON still benefits from `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and blocking framing (`X-Frame-Options: DENY`).
- *Do:* add them in the middleware in [app.setup.ts](../../apps/api/src/app.setup.ts#L8-L16). (The `helmet` package is the usual choice; adding a dependency is a team decision, so put that in your write-up.)
- *Check:* the headers appear on any response.

**3. Trusted proxies**
- *Learn:* behind a load balancer, every request arrives from the proxy's IP. Express can trust specific proxies and read the client IP from `X-Forwarded-For`, but only for proxies you control; otherwise clients can forge it. → [Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html) · [customer-sms-otp.md](../../apps/api/docs/customer-sms-otp.md) ("Existing identities and hosting")
- *Do:* write an ADR: which setting, configured from which environment variable, how `request.ip` replaces `socket.remoteAddress` in the OTP controllers, and how you would test it.

**Done when**
- [ ] Risk table complete
- [ ] Headers shipped with a test
- [ ] Proxy ADR reviewed with me

<details><summary>Senior's notes</summary>

- MHL-403: API2 Broken Authentication and API4 Unrestricted Resource Consumption. MHL-502: API1 Broken Object Level Authorization.
- Socket IP behind a proxy is the proxy's IP, so all customers share one OTP budget and one attacker can lock everyone out. Trusting `X-Forwarded-For` from anyone lets attackers rotate fake IPs and bypass the limit. Trust only your proxy's hops.

</details>

---

### MHL-1204 · Design spike: ship to staging

`Spike` · 3 pts · After: MHL-1203 · Labels: infrastructure, adr

**CTO brief:** the repository defines local development and tester APKs, but not staging or production. Design the first shared environment.

**Predict first**
1. Which features break if the API runs on a platform with a 4.5 MB request limit?
2. Which managed-database feature is required for Maya Points, and which one would you want for backups?

**1. Constraints from the code**
- *Learn:* the Twelve-Factor principles for config, backing services and dev/prod parity. → [The Twelve-Factor App](https://12factor.net/) · [technical-overview §7](../technical-overview.md#7-infrastructure-and-deployment)
- *Do:* list every constraint the code imposes:
  - 10 MB uploads;
  - SSE streaming without buffering;
  - a MongoDB replica set;
  - HTTPS `FAMILY_INVITE_WEB_URL` in production;
  - `CORS_ORIGINS`;
  - required secrets;
  - the cold-start identity audit;
  - the trusted-proxy issue from MHL-1203.

**2. Write the ADR**
- *Do:* in `docs/learning/notes/adr-staging.md` choose:
  - hosting for the API, the web portal and MongoDB, with backups and point-in-time restore;
  - secret storage;
  - log aggregation and the alerts from the docs (`otp_ops_alert`, `family_invite_ops_alert`);
  - the EAS `preview` environment URL;
  - how to run migrations safely (dry-run first, backup before `--apply`).

  → [MongoDB backups](https://www.mongodb.com/docs/manual/core/backups/)

**3. Review**
- *Do:* "Review MHL-1204". I will play the investor's technical reviewer.

**Done when**
- [ ] ADR reviewed and revised once

<details><summary>Senior's notes</summary>

- Report uploads up to 10 MB (the README warns about this) and possibly large prescription photos. Either use a host with higher limits for the API, or upload directly to object storage and pass a reference.
- Transactions require a replica set; backups want continuous backup with point-in-time restore, plus a tested restore procedure.

</details>

---

**You finished the board.** You can now trace any request, change any layer, reason about concurrency, security and AI safety, and explain the platform to a reviewer. Send me "Review board" for a retrospective and a plan for what to own next.
