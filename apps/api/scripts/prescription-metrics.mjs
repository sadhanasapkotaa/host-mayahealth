const clean = (value) => (value ?? '').replace(/\s+/g, ' ').trim();
const ratio = (numerator, denominator) =>
  denominator ? numerator / denominator : null;
export function percentile(values, p) {
  return values.length
    ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1]
    : null;
}
function counts(run) {
  const actual = run.result?.lines ?? [],
    used = new Set();
  const count = {
    names: 0,
    readable: 0,
    doseCorrect: 0,
    doseTotal: 0,
    frequencyCorrect: 0,
    frequencyTotal: 0,
    nullCorrect: 0,
    nullTotal: 0,
    controlledCorrect: 0,
    controlledTotal: 0,
    predicted: actual.length,
    hallucinated: 0,
    proxyUnsupported: 0,
  };
  for (let index = 0; index < run.expected.drugs.length; index++) {
    const expected = run.expected.drugs[index];
    const matched = actual.findIndex((line, i) => {
      if (used.has(i)) return false;
      const candidate = line.candidates[0];
      if (run.catalogIds[index])
        return (
          candidate?.id === run.catalogIds[index] &&
          candidate.score >= 0.92 &&
          !line.flags.some((f) =>
            ['ambiguous-match', 'strength-form-conflict'].includes(f),
          )
        );
      return (
        expected.n !== null &&
        clean(line.raw.n).toLowerCase() === clean(expected.n).toLowerCase()
      );
    });
    const line =
      matched >= 0
        ? actual[matched]
        : expected.n === null
          ? actual[index]
          : undefined;
    if (matched >= 0) used.add(matched);
    if (expected.n !== null) {
      count.readable++;
      if (matched >= 0) count.names++;
    }
    if (expected.d !== null) {
      count.doseTotal++;
      if (line && clean(line.raw.d) === clean(expected.d)) count.doseCorrect++;
    }
    if (expected.fr !== null) {
      count.frequencyTotal++;
      if (line && clean(line.raw.fr) === clean(expected.fr))
        count.frequencyCorrect++;
    }
    for (const field of ['n', 's', 'f', 'd', 'fr', 'du', 'q'])
      if (expected[field] === null) {
        count.nullTotal++;
        if (line?.raw[field] === null) count.nullCorrect++;
      }
    if (run.controlled?.[index]) {
      count.controlledTotal++;
      if (line?.flags.includes('controlled')) count.controlledCorrect++;
    }
  }
  count.proxyUnsupported = actual.filter(
    (line) =>
      line.raw.n &&
      !run.expected.drugs.some(
        (expected, index) =>
          clean(expected.n).toLowerCase() === clean(line.raw.n).toLowerCase() ||
          (run.catalogIds[index] &&
            line.candidates.some((c) => c.id === run.catalogIds[index])),
      ),
  ).length;
  count.hallucinated = Array.isArray(run.unsupportedLineIds)
    ? actual.filter((line) => run.unsupportedLineIds.includes(line.lineId))
        .length
    : 0;
  return count;
}
function sum(values) {
  const totals = {};
  for (const value of values)
    for (const [key, n] of Object.entries(value))
      totals[key] = (totals[key] ?? 0) + n;
  return totals;
}
function confidenceInterval(runs, numerator, denominator) {
  const grouped = new Map();
  for (const run of runs)
    grouped.set(run.sampleId, [
      ...(grouped.get(run.sampleId) ?? []),
      counts(run),
    ]);
  const groups = [...grouped.values()].map(sum);
  if (groups.length < 2) return null;
  let seed = 73;
  const estimates = [];
  for (let iteration = 0; iteration < 1000; iteration++) {
    const picked = [];
    for (let i = 0; i < groups.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      picked.push(groups[seed % groups.length]);
    }
    const totals = sum(picked),
      estimate = ratio(totals[numerator], totals[denominator]);
    if (estimate !== null) estimates.push(estimate);
  }
  return estimates.length
    ? [percentile(estimates, 0.025), percentile(estimates, 0.975)]
    : null;
}
export function evaluatePrescriptionRuns(records, traces = []) {
  return [...new Set(records.map((r) => r.model))].map((model) => {
    const runs = records.filter((r) => r.model === model),
      totals = sum(runs.map(counts));
    const mobile = traces.filter(
      (t) =>
        t.model === model &&
        t.network === 'mobile' &&
        t.startBoundary === 'shutter',
    );
    const completedMobile = mobile.filter(
      (t) => t.completed && Number.isFinite(t.shutterToRenderMs),
    );
    const nameAccuracy = ratio(totals.names, totals.readable),
      doseExact = ratio(totals.doseCorrect, totals.doseTotal),
      frequencyExact = ratio(totals.frequencyCorrect, totals.frequencyTotal);
    const adjudicated =
      runs.length > 0 && runs.every((r) => Array.isArray(r.unsupportedLineIds));
    const hallucinatedRate = adjudicated
      ? ratio(totals.hallucinated, totals.predicted)
      : null;
    const nullPreservation = ratio(totals.nullCorrect, totals.nullTotal),
      controlledRecall = ratio(
        totals.controlledCorrect,
        totals.controlledTotal,
      );
    const mobileP95 = percentile(
      completedMobile.map((t) => t.shutterToRenderMs),
      0.95,
    );
    const completedWithin5s = ratio(
      completedMobile.filter((t) => t.shutterToRenderMs <= 5000).length,
      mobile.length,
    );
    const heldOut = new Set(
      runs.filter((r) => r.split === 'held-out').map((r) => r.sampleId),
    ).size;
    const labelsComplete = runs.every((r) =>
      r.expected.drugs.every(
        (d, i) => d.n === null || typeof r.catalogIds[i] === 'string',
      ),
    );
    const accuracyGate =
      nameAccuracy !== null &&
      nameAccuracy >= 0.95 &&
      hallucinatedRate !== null &&
      hallucinatedRate < 0.02 &&
      doseExact !== null &&
      doseExact >= 0.95 &&
      frequencyExact !== null &&
      frequencyExact >= 0.95 &&
      nullPreservation !== null &&
      nullPreservation >= 0.95 &&
      controlledRecall === 1;
    const latencyGate =
      mobileP95 !== null && mobileP95 <= 4000 && completedWithin5s >= 0.95;
    const postProcessP95 = percentile(
      runs.filter((r) => r.result).map((r) => r.result.timings.postProcessMs),
      0.95,
    );
    const postProcessGate = postProcessP95 !== null && postProcessP95 < 50;
    const slice = (tag) => {
      const selected = runs.filter((r) => r.tags?.includes(tag)),
        values = sum(selected.map(counts));
      return {
        samples: selected.length,
        nameAccuracy: ratio(values.names, values.readable),
        failures: selected.filter((r) => r.error).length,
      };
    };
    return {
      model,
      samples: runs.length,
      heldOutUnique: heldOut,
      failures: runs.filter((r) => r.error).length,
      drugNameAccuracy: nameAccuracy,
      drugNameAccuracy95CI: confidenceInterval(runs, 'names', 'readable'),
      doseExact,
      frequencyExact,
      nullPreservation,
      controlledRecall,
      hallucinatedDrugRate: hallucinatedRate,
      unsupportedNameProxy: ratio(totals.proxyUnsupported, totals.predicted),
      hallucination95CI: adjudicated
        ? confidenceInterval(runs, 'hallucinated', 'predicted')
        : null,
      apiP50Ms: percentile(
        runs.filter((r) => !r.error).map((r) => r.apiMs),
        0.5,
      ),
      apiP95Ms: percentile(
        runs.filter((r) => !r.error).map((r) => r.apiMs),
        0.95,
      ),
      postProcessP95Ms: postProcessP95,
      mobileSamples: mobile.length,
      mobileP50Ms: percentile(
        completedMobile.map((t) => t.shutterToRenderMs),
        0.5,
      ),
      mobileP95Ms: mobileP95,
      completedWithin5s,
      slices: Object.fromEntries(
        [...new Set(runs.flatMap((r) => r.tags ?? []))].map((tag) => [
          tag,
          slice(tag),
        ]),
      ),
      gates: {
        accuracy: accuracyGate,
        mobileLatency: latencyGate,
        postProcess: postProcessGate,
        labels: labelsComplete && heldOut >= 200,
        adjudicated,
      },
      releaseGate:
        accuracyGate &&
        latencyGate &&
        postProcessGate &&
        labelsComplete &&
        heldOut >= 200 &&
        mobile.length >= 200 &&
        runs.every((r) => !r.error),
    };
  });
}
