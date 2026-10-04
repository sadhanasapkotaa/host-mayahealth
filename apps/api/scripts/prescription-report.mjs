import { readFile, writeFile } from 'node:fs/promises';
import { evaluatePrescriptionRuns } from './prescription-metrics.mjs';
const [path, tracesPath] = process.argv.slice(2);
if (!path)
  throw new Error(
    'usage: node scripts/prescription-report.mjs results.jsonl [mobile-traces.jsonl]',
  );
const lines = async (file) =>
  (await readFile(file, 'utf8'))
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
const reports = evaluatePrescriptionRuns(
  await lines(path),
  tracesPath ? await lines(tracesPath) : [],
);
await writeFile(`${path}.summary.json`, JSON.stringify(reports, null, 2));
process.stdout.write(JSON.stringify(reports, null, 2) + '\n');
if (!reports.length || reports.some((r) => !r.releaseGate))
  process.exitCode = 2;
