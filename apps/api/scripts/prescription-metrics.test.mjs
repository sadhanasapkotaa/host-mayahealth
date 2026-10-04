import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePrescriptionRuns } from './prescription-metrics.mjs';

const raw = {
  n: 'Example brand',
  s: null,
  f: null,
  d: '1 tablet',
  fr: 'bd',
  du: null,
  q: '10',
};
const sample = {
  sampleId: 'one',
  model: 'test',
  split: 'held-out',
  tags: ['printed'],
  controlled: [true],
  expected: {
    patient: null,
    doctor: null,
    date: null,
    drugs: [{ ...raw, n: 'Example generic' }],
  },
  catalogIds: ['catalog-one'],
  unsupportedLineIds: [],
  apiMs: 3000,
  result: {
    lines: [
      {
        lineId: 'line-one',
        raw,
        candidates: [{ id: 'catalog-one', score: 1 }],
        flags: ['controlled'],
      },
    ],
    timings: { postProcessMs: 1 },
  },
};

test('catalog aliases count correct without falsely labeling a hallucination', () => {
  const report = evaluatePrescriptionRuns([sample])[0];
  assert.equal(report.drugNameAccuracy, 1);
  assert.equal(report.hallucinatedDrugRate, 0);
  assert.equal(report.unsupportedNameProxy, 0);
  assert.equal(report.controlledRecall, 1);
  assert.equal(report.releaseGate, false);
});
test('unadjudicated hallucinations and absent mobile traces cannot pass release', () => {
  const report = evaluatePrescriptionRuns([
    { ...sample, unsupportedLineIds: undefined },
  ])[0];
  assert.equal(report.hallucinatedDrugRate, null);
  assert.equal(report.gates.adjudicated, false);
  assert.equal(report.gates.mobileLatency, false);
});
test('omissions and failed requests lower name/dose/frequency accuracy', () => {
  const report = evaluatePrescriptionRuns([
    sample,
    { ...sample, sampleId: 'two', result: undefined, error: 'TIMEOUT' },
  ])[0];
  assert.equal(report.drugNameAccuracy, 0.5);
  assert.equal(report.doseExact, 0.5);
  assert.equal(report.frequencyExact, 0.5);
  assert.equal(report.failures, 1);
});
