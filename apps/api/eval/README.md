# Prescription evaluation

Run from `apps/api`. Synthetic data only, no real patient images. Results stay out of git.

1. `.env`: Mongo, Gemini, extraction enabled, synthetic mode, base64 32-byte audit key.
2. `pnpm build`
3. `node scripts/prescription-fixtures.mjs` → 12 printed smoke fixtures.
4. Optional: `node scripts/prescription-catalog-import.mjs eval/catalog.synthetic.json synthetic-eval`
5. `node scripts/prescription-eval.mjs eval/synthetic-smoke/samples.jsonl eval/results.jsonl synthetic-eval`

- Cap: 100 provider calls; `EVAL_MAX_REQUESTS` changes it within quota. Don't run harnesses concurrently on one daily quota.
- Real catalog scoring: replace each `catalogIds` null with the imported Mongo ID. Labels must separate readable / absent / unreadable fields.
- Example catalog is fictitious, never a formulary. Patient mode rejects imports labeled synthetic.
- Adjudicate each result: `unsupportedLineIds: []` or IDs of invented lines. Missing adjudication blocks the hallucination gate. Add per-line `controlled` booleans. Summary has grouped bootstrap CIs and quality-tag slices.
- `EVAL_MOBILE_TRACES`: JSONL `{sampleId,model,repetition,network:"mobile",startBoundary:"shutter",completed,shutterToRenderMs}`. Only shutter-based traces count; API latency never substitutes.
- Release gate blocked until mobile traces + held-out pharmacist labels exist. API-only numbers exclude capture/upload/render.
- `node scripts/prescription-report.mjs results.jsonl [mobile-traces.jsonl]` recomputes metrics offline; exit 2 = gates unmet.
- `node scripts/prescription-match-benchmark.mjs`: warm matching, 10,000 catalog entries, 20 lines, 30 reps. Local processing only.
