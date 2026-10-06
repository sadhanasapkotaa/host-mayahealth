import { PrescriptionCatalogService } from '../dist/modules/health/prescription-catalog.service.js';
import { percentile } from './prescription-metrics.mjs';
const service = new PrescriptionCatalogService({});
const entries = Array.from({ length: 10_000 }, (_, index) => ({
  _id: `synthetic-${index}`,
  name: `SyntheticMedicine${String(index).padStart(5, '0')}`,
  strength: '10 mg',
  form: 'tablet',
  controlled: index % 100 === 0,
}));
const drug = {
  n: entries[0].name,
  s: '10 mg',
  f: 'tablet',
  d: '1 tablet',
  fr: 'bd',
  du: null,
  q: '10',
};
service.match(drug, 'warmup', entries);
const times = [];
for (let repetition = 0; repetition < 30; repetition++) {
  const started = performance.now();
  for (let line = 0; line < 20; line++)
    service.match(
      { ...drug, n: `SyntheticMedicne${String(line * 137).padStart(5, '0')}` },
      `line-${line}`,
      entries,
    );
  times.push(performance.now() - started);
}
const p95Ms = percentile(times, 0.95);
process.stdout.write(
  JSON.stringify({
    catalogEntries: entries.length,
    linesPerPrescription: 20,
    repetitions: times.length,
    p50Ms: percentile(times, 0.5),
    p95Ms,
    passed: p95Ms < 50,
  }) + '\n',
);
if (p95Ms >= 50) process.exitCode = 2;
