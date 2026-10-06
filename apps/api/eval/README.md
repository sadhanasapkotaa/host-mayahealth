# Prescription evaluation

Run from `apps/api`. No real patient images.

1. Copy `.env.example` to `.env`; configure Mongo, Gemini, extraction enabled, synthetic mode and a base64 32-byte audit key.
2. `pnpm build`.
3. `node scripts/prescription-fixtures.mjs` creates 12 printed smoke fixtures locally.
4. Optional: `node scripts/prescription-catalog-import.mjs eval/catalog.synthetic.json synthetic-eval`.
5. `node scripts/prescription-eval.mjs eval/synthetic-smoke/samples.jsonl eval/results.jsonl synthetic-eval`.

Default run cap: 100 provider calls. `EVAL_MAX_REQUESTS` lowers/raises it within project quota. Do not run several harnesses against the same daily quota concurrently.

API-only measurements exclude capture/upload/render; release gate is blocked until mobile traces and held-out pharmacist labels exist. Results are synthetic-only but still stay out of version control.

For actual catalog scoring, replace each catalogIds null with the imported Mongo catalog ID. Labels must distinguish readable, absent and unreadable fields. Review unfamiliar names and every unsupported-name proxy before calculating hallucinated-drug rate.

The example catalog is fictitious and must never be used as a clinical formulary. Patient mode rejects imports explicitly labeled synthetic.

Adjudicate each result with `unsupportedLineIds: []` or the IDs of genuinely invented lines; omitted adjudication blocks the hallucination gate. Add per-line `controlled` booleans to the labeled dataset. The summary includes grouped bootstrap confidence intervals and quality-tag slices.

Optional EVAL_MOBILE_TRACES points to JSONL: `{sampleId,model,repetition,network:"mobile",startBoundary:"shutter",completed,shutterToRenderMs}`. Only shutter-based mobile traces count toward the gate. API latency never substitutes for those measurements.

`node scripts/prescription-report.mjs results.jsonl [mobile-traces.jsonl]` recomputes adjudicated metrics offline; exits 2 while release gates remain unmet.

`node scripts/prescription-match-benchmark.mjs` checks warmed matching against 10,000 synthetic catalog entries, 20 lines per prescription, 30 repetitions. This is a local processing check, not a mobile end-to-end benchmark.
