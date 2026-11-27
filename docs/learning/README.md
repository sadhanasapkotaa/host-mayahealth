# MayaHealth Engineering Onboarding — Learn by Rebuilding

You are going to learn this stack the way I would onboard a new engineer on my team: one small ticket at a time, each one either a real investigation of this codebase or a real feature you build in it. Nothing here is a generic tutorial. Every concept is introduced at the moment this repository needs it, every exercise touches real files, and every ticket ends with you able to explain something you could not explain before.

**Read these first (30 minutes):** [technical-overview.md](../technical-overview.md) sections 1–2, then skim the diagrams in [flows.md](../flows.md). Keep both open while you work.

---

## How the board works

Every ticket has the same shape:

| Part | What it is for |
| --- | --- |
| **CTO brief** | Why the business or the platform cares. Read it as the reason the ticket exists. |
| **Predict first** | Questions to answer *before* you open the code. Writing a guess and then checking it is how you build intuition fast. Wrong guesses are the point. |
| **Steps** | Small steps (15–45 minutes each). Each one opens with **Learn** (the concept and one reference), then **Do** (the action), then **Check** (how you know it worked). Do the Learn part first, every time. |
| **Done when** | Acceptance criteria. Tick them in your notes. |
| **Senior's notes** | Collapsed answers and gotchas. Open them only after you have tried. |
| **Go deeper** | Guides, specs and papers if you want the full story. |

**Ticket types:** **Spike** = investigate and explain, no product change · **Task** = hands-on practice · **Story** = build a feature. **Points** are relative effort: 1 point is roughly 1–2 focused hours for someone new to the stack.

### Working rules

1. **One branch per ticket:** `git switch -c learn/mhl-203`. Never commit to `main`, and never commit `.env` files (they are git-ignored; keep it that way).
2. **Notes:** keep your predictions and "explain back" paragraphs in `docs/learning/notes/`. To keep them out of commits without touching `.gitignore`, add `docs/learning/notes/` to `.git/info/exclude`.
3. **Commands:** shell commands are written for **Git Bash** (VS Code → Terminal → select "Git Bash"). For HTTP calls, install the VS Code *REST Client* extension and use [requests.http](requests.http): it already contains every request the tickets need, so you avoid curl quoting on Windows.
4. **Real fixes:** a few Stories fix real problems found during the review: MHL-403 secures Ask Maya, MHL-404 repairs staff creation, MHL-1102 fixes contrast, and MHL-1103 makes CI green. Those are worth turning into proper pull requests after review.

### How to work with me

- **"Review MHL-xxx"** + your predictions, notes and diff → I review it like a pull request: what is right, what is risky, what I would ask in a code review.
- **"Hint MHL-xxx step N"** → a nudge without the answer.
- **"Explain <concept> using this repo"** → a focused explanation with file references.
- Stuck for more than 30 minutes on setup? Ask immediately. Setup pain teaches nothing.

---

## MHL-000 · Calibrate with me

`Spike` · 0 pts

Before you start, send me your answers. I will reorder or trim the board to fit you.

1. Rate yourself (none / a little / comfortable) on: TypeScript, React, React Native or Expo, Next.js, Node.js and Express, NestJS, MongoDB, Docker, JWT and OAuth.
2. Your goal: maintain this codebase, add features to it, or build a similar product from scratch?
3. Hours per week you can give this.
4. Your machine: Windows only? Do you have an Android phone or emulator?
5. Do you have (or can you get) free-tier **Gemini** and **Groq** API keys? You do **not** need Sparrow SMS; MHL-205 builds a development SMS channel.

---

## Before you start: environment

| Need | Check | Notes |
| --- | --- | --- |
| Node.js | `node --version` | The repo targets Node 22 (CI and EAS use 22). Your machine has Node 26, which works for these tickets; if something odd happens, try Node 22. |
| pnpm 10 | `pnpm --version` | The repo pins pnpm 10.13.1 in `packageManager`. |
| Docker Desktop | `docker --version` | Runs MongoDB locally. |
| VS Code extensions | — | *REST Client* (requests.http) and *Markdown Preview Mermaid Support* (diagrams). |
| Optional | — | Android Studio emulator. Expo web (press `w` in Metro) is enough for almost every ticket. |

---

## Learning path

```mermaid
flowchart LR
    E1["E1 Run it, map it"] --> E2["E2 NestJS request flow"]
    E2 --> E3["E3 Data with MongoDB"]
    E2 --> E4["E4 Auth and sessions"]
    E3 --> E5["E5 Health features"]
    E4 --> E5
    E3 --> E7["E7 Maya Points"]
    E5 --> E6["E6 AI features"]
    E4 --> E8["E8 Customer app"]
    E4 --> E9["E9 Pharmacist app"]
    E4 --> E10["E10 Web portal"]
    E8 --> E11["E11 Design system and i18n"]
    E10 --> E11
    E6 --> E12["E12 Quality and shipping"]
    E7 --> E12
    E9 --> E12
    E11 --> E12
```

A realistic pace at ~10 hours a week: weeks 1–2 → E1–E3, weeks 3–4 → E4–E5, weeks 5–6 → E6–E7, weeks 7–9 → E8–E11, week 10 → E12.

---

## The board

Tick the box when every "Done when" item of the ticket is ticked.

### [E1 · Run it, map it](01-run-and-map.md) — 7 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-101 Map the monorepo | Spike | 1 | — |
| ☐ | MHL-102 Start MongoDB and look inside | Task | 1 | 101 |
| ☐ | MHL-103 Configure the API and watch it refuse bad config | Task | 2 | 102 |
| ☐ | MHL-104 Seed data and sign in as a pharmacist | Task | 1 | 103 |
| ☐ | MHL-105 Run the three clients | Task | 2 | 104 |

### [E2 · How a request travels through NestJS](02-nestjs.md) — 12 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-201 Trace `GET /members/me` end to end | Spike | 2 | 105 |
| ☐ | MHL-202 Read the module graph, then break DI on purpose | Task | 2 | 201 |
| ☐ | MHL-203 Feature: `GET /status` health endpoint | Story | 3 | 202 |
| ☐ | MHL-204 DTOs and the global ValidationPipe | Task | 2 | 201 |
| ☐ | MHL-205 Feature: development-only console SMS channel | Story | 3 | 202 |

### [E3 · Data with MongoDB and Mongoose](03-mongodb.md) — 11 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-301 Read the Member schema like a database engineer | Spike | 2 | 205 |
| ☐ | MHL-302 Feature: emergency contact on the profile | Story | 3 | 301 |
| ☐ | MHL-303 Uniqueness under concurrency | Spike | 2 | 301 |
| ☐ | MHL-304 Atomic updates and compare-and-swap | Spike | 3 | 303 |
| ☐ | MHL-305 Let the database clean up after itself (TTL) | Task | 1 | 301 |

### [E4 · Passwordless auth, sessions and guards](04-auth.md) — 14 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-401 One-time codes: how they are kept safe | Spike | 3 | 205 |
| ☐ | MHL-402 Sessions: access tokens and rotating refresh tokens | Spike | 3 | 401 |
| ☐ | MHL-403 Feature: protect Ask Maya | Story | 3 | 402 |
| ☐ | MHL-404 Feature: fix staff creation and forced password change | Story | 3 | 402 |
| ☐ | MHL-405 Signed tokens without a database: the enrollment proof | Spike | 2 | 401 |

### [E5 · Health features and domain rules](05-health-features.md) — 14 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-501 Feature: body temperature as a vital | Story | 5 | 302 |
| ☐ | MHL-502 Medicines: allowlists, ownership and time zones | Task | 3 | 403 |
| ☐ | MHL-503 Feature: a script that drives delivery orders | Story | 3 | 304 |
| ☐ | MHL-504 Family invitations: privacy by design | Task | 3 | 502 |

### [E6 · AI features](06-ai.md) — 18 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-601 Feature: multi-turn Ask Maya | Story | 3 | 403 |
| ☐ | MHL-602 Structured extraction with Gemini | Spike | 3 | 501 |
| ☐ | MHL-603 Streaming with Server-Sent Events | Task | 3 | 203, 602 |
| ☐ | MHL-604 Fuzzy drug matching | Spike | 3 | 602 |
| ☐ | MHL-605 Human review and sealed audits | Task | 2 | 602 |
| ☐ | MHL-606 Report extraction and idempotency keys | Task | 2 | 602 |
| ☐ | MHL-607 Evaluating an AI feature | Spike | 2 | 604 |

### [E7 · Maya Points: ledgers, transactions, experiments](07-points.md) — 13 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-701 Ledger maths and read-time expiry | Task | 3 | 303 |
| ☐ | MHL-702 Transactions on a replica set | Task | 3 | 701 |
| ☐ | MHL-703 Experiments: control cohort and budget cap | Spike | 2 | 701 |
| ☐ | MHL-704 Design spike: points redemption | Spike | 5 | 702, 703 |

### [E8 · The customer app (Expo)](08-customer-app.md) — 11 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-801 File-based routing and route groups | Task | 2 | 205 |
| ☐ | MHL-802 Feature: support tickets on mobile | Story | 3 | 801 |
| ☐ | MHL-803 Interceptors and single-flight refresh | Spike | 2 | 402, 801 |
| ☐ | MHL-804 Camera, files and image compression | Task | 2 | 801 |
| ☐ | MHL-805 (Optional) Build a tester APK with EAS | Task | 2 | 801 |

### [E9 · The pharmacist app](09-pharmacist-app.md) — 12 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-901 An auth state machine instead of route guards | Task | 2 | 404 |
| ☐ | MHL-902 Feature: code-expiry countdown in enrollment | Story | 2 | 405, 901 |
| ☐ | MHL-903 A review UI for AI output | Spike | 3 | 605 |
| ☐ | MHL-904 Feature: wire Staff list and Add staff | Story | 5 | 404, 901 |

### [E10 · The web portal (Next.js)](10-web.md) — 8 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-1001 Feature: mobile navigation for the web portal | Story | 3 | 205 |
| ☐ | MHL-1002 Browser sessions: threat model and ADR | Spike | 2 | 402, 1001 |
| ☐ | MHL-1003 Feature: points history as a table | Story | 2 | 1001 |
| ☐ | MHL-1004 Images in the browser | Task | 1 | 1001 |

### [E11 · Design system and i18n](11-design-i18n.md) — 8 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-1101 One palette, three apps | Task | 2 | 105 |
| ☐ | MHL-1102 Feature: fix the four contrast failures | Story | 3 | 1101 |
| ☐ | MHL-1103 Translations: ICU, generated types and a green CI | Story | 2 | 1101 |
| ☐ | MHL-1104 Devanagari typography | Spike | 1 | 1103 |

### [E12 · Quality, CI and shipping](12-quality-shipping.md) — 13 pts
| ☐ | Ticket | Type | Pts | After |
| --- | --- | --- | --- | --- |
| ☐ | MHL-1201 The test pyramid in this repo | Task | 3 | 203, 403 |
| ☐ | MHL-1202 Feature: make CI run the tests | Story | 2 | 1201, 1103 |
| ☐ | MHL-1203 Security hardening capstone | Story | 5 | 403, 1002 |
| ☐ | MHL-1204 Design spike: ship to staging | Spike | 3 | 1203 |

**Total: 56 tickets, 141 points.**

---

## Definition of Done (every ticket)

- [ ] Predictions written **before** reading the code
- [ ] Every "Done when" box ticked
- [ ] If you changed code: `pnpm typecheck` is green and the change lives on a `learn/` branch
- [ ] An "explain back" paragraph in your notes: what you did, why it works, and what surprised you
- [ ] No secrets committed

## Reading list

| Theme | Read |
| --- | --- |
| Architecture of this repo | [technical-overview.md](../technical-overview.md), [flows.md](../flows.md), [product-overview.md](../product-overview.md) |
| NestJS | [Request lifecycle](https://docs.nestjs.com/faq/request-lifecycle) · [Custom providers](https://docs.nestjs.com/fundamentals/custom-providers) · Martin Fowler, [Inversion of Control Containers and the Dependency Injection pattern](https://martinfowler.com/articles/injection.html) |
| Data | Martin Kleppmann, *Designing Data-Intensive Applications* (O'Reilly), chapters 2 and 7 · [MongoDB data modeling](https://www.mongodb.com/docs/manual/data-modeling/) |
| Auth | [NIST SP 800-63B](https://pages.nist.gov/800-63-3/sp800-63b.html) · [RFC 9700: OAuth 2.0 Security Best Current Practice](https://datatracker.ietf.org/doc/html/rfc9700) · [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) |
| APIs | [OWASP API Security Top 10 (2023)](https://api-security.owasp.org/editions/2023/en/0x11-t10) · Stripe, [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency) |
| AI | Agrawal et al., [Large Language Models are Few-Shot Clinical Information Extractors](https://arxiv.org/abs/2205.12689) · [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/) |
| Experiments | Tang et al., [Overlapping Experiment Infrastructure](https://research.google/pubs/overlapping-experiment-infrastructure-more-better-faster-experimentation/) · Kohavi, Tang & Xu, *Trustworthy Online Controlled Experiments* (Cambridge) |
| Front end | [Expo SDK 58 docs](https://docs.expo.dev/versions/v58.0.0/) · TkDodo, [Practical React Query](https://tkdodo.eu/blog/practical-react-query) · Next.js docs bundled at `apps/web/node_modules/next/dist/docs/` |
| Decisions | Michael Nygard, [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) |
