# Prescription capture and review

## Decisions and repository baseline

- host: `apps/pharmacist-mobile`, Expo 57 / React Native 0.86; no `apps/pharmacist-app` exists.
- `apps/mobile`: customer app; no new capture workflow. `apps/web`: member medication upload; retain legacy response shape.
- API: Nest 12, Express, Mongoose, Multer; Gemini Node SDK pinned to 2.26.0.
- schema: Zod in existing `@mayahealth/types/prescription`; JavaScript runtime plus TypeScript declarations, independent of Expo.
- one vision call; no separate OCR; image first; temperature 0; structured JSON; 2,048 output tokens; explicit SDK retry attempts=1.
- model IDs: `gemini-3.5-flash-lite` default, `gemini-3.1-flash-lite`, `gemini-3.8-flash` benchmarks; no latest aliases.
- default `config.thinkingConfig.thinkingLevel=ThinkingLevel.MINIMAL`; 3.8 requires LOW. 3.1 minimal support remains a live capability check.
- free demo: synthetic only; approved paid project before patient use; every extracted line needs pharmacist confirmation/rejection.
- target: shutter-to-complete-render p95 <=4s; product ceiling 5s. Exclude human scan adjustments, record them separately.
- four-second fallback keeps connected review screen editable; no durable background job on suspension/disconnect.

Sources checked during planning: [models](https://ai.google.dev/gemini-api/docs/models), [thinking](https://ai.google.dev/gemini-api/docs/thinking), [Node configuration](https://googleapis.github.io/js-genai/release_docs/interfaces/types.GenerateContentConfig.html), [Expo 57 fetch](https://docs.expo.dev/versions/v57.0.0/sdk/expo/), [image manipulation](https://docs.expo.dev/versions/v57.0.0/sdk/imagemanipulator/), [Nest uploads](https://docs.nestjs.com/techniques/file-upload).

## Architecture

```mermaid
flowchart LR
  A[Native ML Kit / VisionKit scanner] --> B[Crop / deskew / JPEG q80 / long edge 1500px]
  B -->|Staff JWT / binary multipart| C[Nest validation / shared quota limits]
  C -->|Image first / one call| D[Gemini JSON stream]
  D --> E[Incremental parse / Zod]
  F[Reviewed pharmacy catalog / brand aliases] --> G[Local match / normalize / safety flags]
  E --> G
  G -->|SSE over POST fetch| H[Photo / zoom / editable form]
  H --> I[Confirm or reject every line]
  H --> J[Encrypted correction audit]
  I --> K[Server review validation / explicit purchase save]
```

### API contract

`POST /health/prescriptions/extract`

| Request         | Contract                                                                             |
| --------------- | ------------------------------------------------------------------------------------ |
| Authorization   | active staff bearer JWT; pharmacy and role verified against staff record             |
| Content-Type    | multipart/form-data; client sets boundary through fetch                              |
| file            | one JPEG, MIME plus decoded content validation, <=2 MiB; <=12M pixels; <=4000px edge |
| clientRequestId | UUID; duplicate request is rejected without another model call                       |
| sampleKind      | synthetic or patient; synthetic mode rejects patient                                 |
| Accept          | text/event-stream; application/json provides one final envelope                      |

Compact output: `{patient,doctor,date,drugs:[{n,s,f,d,fr,du,q}]}`.

| Field                   | Meaning                                                                 |
| ----------------------- | ----------------------------------------------------------------------- |
| n / s / f               | name / strength / dosage form                                           |
| d / fr / du / q         | dose / frequency verbatim / duration / quantity verbatim                |
| patient / doctor / date | text as written; never identify the selected member from extracted text |

- all scalar values are string or null; all keys required; <=20 lines and <=160 characters per scalar.
- preserve unreadable lines and raw quantities; no default quantity for extracted lines.
- client upload is binary; API-to-Gemini inline image uses SDK-required base64.
- SSE events: accepted, header, line, complete, error; each has v=1, requestId, monotonic seq.
- line includes raw/normalized fields, stable lineId, catalog candidates and flags.
- emit only closed values/objects; final STOP finish reason and whole-schema validation required.
- JSON response: `{v:1,requestId,result:{extraction,lines,timings,model,catalogVersion}}`.
- before stream starts: HTTP error JSON. After headers: terminal error event; partial values stay unconfirmed.
- errors: 400 malformed input, 401 revoked/expired staff, 403 unauthorized mode/pharmacy, 409 duplicate extraction, 413 upload size, 415 non-JPEG, 429 quota/concurrency, 502 invalid/truncated model output, 503 disabled/unavailable provider, 504 model deadline.
- limits: 6/staff/minute, one active extraction/staff, shared Mongo project RPM/RPD counters, Pacific-time daily reset ([quota documentation](https://ai.google.dev/gemini-api/docs/rate-limits)); tune to actual project limits.
- deadlines: upload 5s, model 10s, handler 15s; disconnect aborts local SDK work. Provider cancellation/billing is not guaranteed.
- streaming buffering disabled; physical-device and deployed proxy behavior unverified.
- JSON fallback uses the same endpoint; select before upload via EXPO_PUBLIC_PRESCRIPTION_STREAMING=false. Never automatically replay an uncertain upload.
- correction batches: authenticated `POST /health/prescriptions/:requestId/corrections`; request ownership checked, encrypted and idempotent batch IDs. Final review also carries correction history. Edited values are re-matched; original and current controlled/implausible flags both require acknowledgement.
- purchase API extends existing DTO with extractionReview and prescriptionLineId. Server requires one disposition per line and checks submitted items equal confirmed values.
- controlled/implausible confirmation requires extra acknowledgement and reason. Rejected lines require reason.
- incomplete extraction cannot save as reviewed; explicit manual switch requires a reason. No auto-submit.

### Client and catalog

- native scanner: react-native-document-scanner-plugin 2.0.4, Expo config plugin, prebuild/dev build; not Expo Go.
- native ML Kit/VisionKit performs crop/perspective correction; expo-image-manipulator resizes and compresses, not deskew.
- new panel fills closed lines as received; edits reset confirmation; incoming lines never overwrite prior edits.
- pending differs from received null. Amber: unreadable, missing/ambiguous match, strength/form conflict. Red: controlled candidate or implausible numeric value. Text labels accompany color.
- wide screen: photo/form columns; narrow: persistent photo preview with zoom/pan view.
- temporary source/compressed images deleted on panel disposal; no gallery save.
- existing patient Medicine collection is not inventory. Minimal pharmacy_catalog collection holds pharmacyId, names, generic, aliases, ingredients, strength/form, explicit controlled status, reviewed/source/version.
- reviewed catalog import script uses bulk upsert; empty catalog produces unknown warnings. Cache TTL 60s; only reviewed entries eligible. Exact/alias, trigram and phonetic indexes bound fuzzy candidates to 200.
- exact/alias matching then edit similarity and Latin phonetic candidates. Suggestions remain manual; initial strong-match threshold .92, runner-up gap .10.
- brand-to-generic aliases are catalog entries; no silent substitution of combinations or ingredients.
- unit normalization preserves raw data and written frequency.
- numeric impossible values flagged; dose-not-assessed always visible without clinical age/weight/route and reviewed rules. Full clinical dose ceilings are not implemented or claimed.

## Latency and evaluation

| Stage                  | Allocation | Measurement                                                                       |
| ---------------------- | ---------: | --------------------------------------------------------------------------------- |
| capture/crop/deskew    |      300ms | shutter to corrected file, native timestamps/external video; exclude human pauses |
| resize/compress        |      150ms | client monotonic timing                                                           |
| upload/auth/validation |      650ms | upload start to model start, correlated request ID                                |
| model                  |     2650ms | provider call to final validated output; first-token also recorded                |
| post-process           |       50ms | cumulative warm catalog matching/safety time                                      |
| delivery/render        |      200ms | final event to rendered complete form                                             |
| total                  |     4000ms | measured end to end; do not sum measured stage p95s                               |

- current SDK wrapper does not expose shutter timing; no shutter-to-form performance claim until device instrumentation.
- client fallback currently starts when accepted corrected scan returns, including compression/upload/model afterward; shutter-based fallback requires native timing integration.
- payload target <=350 KiB, hard upload limit 2 MiB. Keep JPEG settings; record larger payload effects.
- physical Android/iOS, representative Nepal mobile data; record carrier/device/payload/RTT/uplink/warmth.
- reproducible baseline 5Mbps uplink/100ms RTT; stressed 1Mbps/200ms separately reported.
- count failures and unfinished requests; partial fallback is not complete-form success.

### Sample set / harness

- intended set: 300 synthetic samples; 100 development, 200 held-out, writer/template-group split.
- include English/Nepali, handwriting, local brands, combinations, controlled drugs, unreadable/crossed-out lines, blur/glare/rotation/empty pages.
- JSONL: id, image path, provenance=synthetic, split, writerGroup, tags, expected compact extraction, per-line catalogIds. Two pharmacist annotators adjudicate.
- supplied generator creates 12 printed smoke samples only. These cannot satisfy clinical/handwriting or held-out gates.
- Node bake-off: same prompt/schema/catalog/settings, seeded model order, one attempt, quota-aware pacing, resumable JSONL output; default max 100 requests/run.
- repeat >=50 held-out samples three times for latency variability; across days when quota requires.
- runner reports API p50/p95, name accuracy, dose/frequency exact match, unsupported-name proxy, and errors. Mobile latency is explicitly unverified.
- hallucination adjudication must distinguish misspelled/transcribed drug names from invented lines; automated unsupported-name proxy alone cannot approve release.
- metrics tooling includes null preservation, controlled recall, sample-group bootstrap confidence intervals, quality slices, and optional device traces. Adjudicated unsupported-line labels and physical shutter-to-render traces must be supplied before gates can pass.

| Metric                                           | Proposed gate                      |
| ------------------------------------------------ | ---------------------------------- |
| drug-name accuracy after match, omissions wrong  | >=95%                              |
| adjudicated hallucinated drugs / predicted lines | <2%                                |
| readable dose/frequency exact match              | each >=95%                         |
| unreadable fields correctly null                 | >=95%                              |
| shutter-to-complete form                         | p95 <=4s; >=95% complete within 5s |
| warm post-process                                | p95 <50ms                          |
| controlled flag recall on reviewed catalog       | 100%                               |
| confirmation enforcement                         | 100%                               |

## Milestones and exit criteria

| Milestone         | Exit criteria                                                                                                                     | Current status                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| M0 eval/bake-off  | complete labeled held-out set, model/thinking capability probes, native compatibility and shutter timing, gates                   | tooling supplied; no live bake-off or pharmacist labels                              |
| M1 API            | bounded binary upload, single model attempt, stream/JSON, shared quotas, config/auth, contract checks, deployed stream validation | implemented; deployed validation outstanding                                         |
| M2 capture/form   | device scanner/compression/streaming, edit-safe review, zoom, fallback, mandatory confirmation                                    | implemented; native device verification outstanding                                  |
| M3 catalog/safety | reviewed Nepal catalog/aliases, encrypted correction audit, reviewed dose rules, match/safety/latency gates                       | minimal catalog/matching/audit implemented; clinical rules/source review outstanding |
| M4 shadow pilot   | paid project, local counsel/consent/retention approval, >=200 independently reviewed cases                                        | blocked; no patient pilot authorized/enabled by default                              |

Acceptance checks: malformed/oversized/spoofed JPEG, active staff and cross-pharmacy ownership, quota/concurrency, split SSE JSON/escaped strings, nulls/truncation/disconnect, duplicate/stale events, late arrival with dirty edits, wrong/controlled match, reviewed-item mismatch, explicit manual switch, correction encryption and deletion, legacy response shape, secrets absent from clients.

## Privacy, risks, open dependencies

- [ ] API-local GEMINI_API_KEY and audit encryption key; extraction disabled by default. Set all backend env in apps/api/.env or server environment; root env fallback removed.
- [ ] Free-tier synthetic provenance is an operator attestation, not automatic image classification; restrict demo access and training.
- [ ] Legacy member image/text extraction is disabled on free demo: those clients cannot attest synthetic provenance. Response adapter retained for approved paid pilot.
- [ ] Paid project and legal approval required; environment approval flag is an operator attestation, not independent billing proof.
- [ ] Nepal health information is sensitive; consent notice, purpose limitation, retention and patient rights need local counsel: [Privacy Act government copy](https://nic.gov.np/files/new_files/the-privacy-act-2075-2018.pdf).
- [ ] Cross-border transfer unresolved; paid tier does not establish Nepal residency: [Gemini service terms](https://ai.google.dev/gemini-api/terms).
- [ ] Server images memory only; drafts 30-minute TTL; audits 90-day TTL, AES-256-GCM. Mongo TTL deletion is asynchronous; API expiry checks remain necessary.
- [ ] Final reviewed prescription snapshot encrypted with purchase; clinical-record retention and encrypted backups need counsel approval.
- [ ] Corrections batched during review plus full history at save. Abrupt termination/offline delivery can lose unsent edits; do not claim offline audit durability.
- [ ] Operational errors contain codes only; no patient image/raw output/key in logs.
- [ ] Credential-shaped root example value removed; operator must rotate it if valid. Rotation not performed here.
- [ ] Confirm no unexpected scanner temp files/gallery exports; verify deployment stream buffering/cold starts.

Open dependencies: pharmacy catalog owner and reviewed Nepal sources; controlled/drug safety rule owner; real project RPM/TPM/RPD; 3.1 minimal endpoint support; native compatibility/shutter events; hosting region/runtime; consent/cross-border/retention counsel approval; physical-device test availability.

Top risks:

1. handwriting/hallucination: local held-out set, nulls, image review, mandatory confirmation.
2. mobile latency: one attempt, bounded payloads, device measurements, four-second partial fallback.
3. models/quotas: exact IDs, probes, shared counters, periodic regression evaluation.
4. missing clinical catalog/rules: reviewed sources, versioned aliases, unknown/not-assessed warnings.
5. patient privacy: synthetic free demo; paid project, encryption/deletion and counsel before pilot.

## Local validation

- API build and API/client type checks passed.
- 13 API tests (including 9 prescription tests) and 3 metric tests passed.
- fixture generator produced 12 synthetic smoke JPEGs and JSONL labels in ignored output.
- warmed local matching benchmark: 10,000 synthetic entries, 20 lines, 30 repetitions; p50 22.36ms, p95 26.35ms. Machine-specific, not a clinical catalog or mobile end-to-end result.
- no live Gemini bake-off, patient images, deployment, native builds, or physical-device verification performed.
