import { readFile, appendFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { evaluatePrescriptionRuns } from './prescription-metrics.mjs';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { extractionSchema } from '@mayahealth/types/prescription';
import { AppModule } from '../dist/app.module.js';
import { PrescriptionService } from '../dist/modules/health/prescription.service.js';

const [dataset, output = 'eval/results.jsonl', pharmacyId = 'synthetic-eval'] =
  process.argv.slice(2);
if (!dataset)
  throw new Error(
    'usage: node scripts/prescription-eval.mjs dataset.jsonl results.jsonl [pharmacyId]',
  );
const samples = (await readFile(dataset, 'utf8'))
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));
for (const sample of samples) {
  if (sample.provenance !== 'synthetic')
    throw new Error('synthetic samples only');
  extractionSchema.parse(sample.expected);
  if (
    !Array.isArray(sample.catalogIds) ||
    sample.catalogIds.length !== sample.expected.drugs.length
  )
    throw new Error('catalogIds must label every line');
}
await mkdir(dirname(resolve(output)), { recursive: true });
const existing = await readFile(output, 'utf8').catch(() => '');
const records = existing
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const done = new Set(
  records.map((r) => `${r.sampleId}:${r.model}:${r.repetition ?? 0}`),
);
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
const config = app.get(ConfigService);
if (
  config.get('PRESCRIPTION_MODE') !== 'synthetic' ||
  !config.get('PRESCRIPTION_ENABLED')
) {
  await app.close();
  throw new Error('eval requires enabled synthetic mode');
}
const service = app.get(PrescriptionService);
const models = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
];
const actor = { staffId: 'synthetic-eval', pharmacyId };
const maximum = Number(process.env.EVAL_MAX_REQUESTS ?? 100);
let calls = 0;
const jobs = samples.flatMap((sample, index) =>
  models.flatMap((model) =>
    Array.from({ length: index < 50 ? 3 : 1 }, (_, repetition) => ({
      sample,
      model,
      repetition,
    })),
  ),
);
// seeded ordering avoids correlating a model with a particular time window.
let seed = 42;
for (let i = jobs.length - 1; i > 0; i--) {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const j = seed % (i + 1);
  [jobs[i], jobs[j]] = [jobs[j], jobs[i]];
}
try {
  for (const { sample, model, repetition } of jobs) {
    if (done.has(`${sample.id}:${model}:${repetition}`) || calls >= maximum)
      continue;
    const buffer = await readFile(resolve(dirname(dataset), sample.image));
    config.set('GEMINI_PRESCRIPTION_MODEL', model);
    let lease;
    const started = performance.now();
    const record = {
      split: sample.split,
      writerGroup: sample.writerGroup,
      controlled: sample.controlled,
      imageHash: createHash('sha256').update(buffer).digest('hex'),
      sampleId: sample.id,
      model,
      repetition,
      tags: sample.tags,
      expected: sample.expected,
      catalogIds: sample.catalogIds,
      promptVersion: 1,
      capturedAt: new Date().toISOString(),
    };
    try {
      lease = await service.reserve(actor);
      calls++;
      record.result = await service.extract(
        { buffer, size: buffer.length, mimetype: 'image/jpeg' },
        actor,
        { clientRequestId: randomUUID(), sampleKind: 'synthetic' },
        AbortSignal.timeout(15_000),
        () => {},
      );
    } catch (error) {
      record.error = error instanceof Error ? error.message : 'FAILED';
    } finally {
      if (lease) await service.release(actor, lease);
    }
    record.apiMs = performance.now() - started;
    if (
      record.error === 'RATE_LIMITED' ||
      record.error === 'EXTRACTION_IN_PROGRESS'
    )
      break;
    records.push(record);
    await appendFile(output, `${JSON.stringify(record)}\n`);
    await new Promise((resolve) => setTimeout(resolve, 11_000));
  }
} finally {
  await app.close();
}
const tracesPath = process.env.EVAL_MOBILE_TRACES;
const traces = tracesPath
  ? (await readFile(tracesPath, 'utf8'))
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  : [];
const reports = evaluatePrescriptionRuns(records, traces);
await writeFile(`${output}.summary.json`, JSON.stringify(reports, null, 2));
process.stdout.write(JSON.stringify(reports, null, 2) + '\n');
