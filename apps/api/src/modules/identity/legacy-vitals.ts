import {
  VITAL_KEYS,
  type CurrentVitals,
  type VitalsUpdate,
} from '@mayahealth/types/customer';
import { vitalSnapshot } from './vitals.service.js';
export function legacyVitals(
  current: CurrentVitals,
  readings: Array<Record<string, any>>,
): CurrentVitals {
  const result: CurrentVitals = { metadata: {} };
  const sorted = [...readings].sort(
    (a, b) =>
      new Date(b.recordDate ?? b.createdAt ?? 0).getTime() -
      new Date(a.recordDate ?? a.createdAt ?? 0).getTime(),
  );
  for (const original of sorted) {
    const reading = { ...original };
    if (reading.systolic === undefined && typeof reading.notes === 'string') {
      const bp = reading.notes.match(
        /(?:^|;\s*)bloodPressure:\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(?:\s*mmHg)?(?:;|$)/,
      );
      if (bp) {
        reading.systolic = Number(bp[1]);
        reading.diastolic = Number(bp[2]);
      }
    }
    const date = new Date(reading.recordDate ?? reading.createdAt ?? 0);
    if (!Number.isFinite(date.getTime()) || date.getTime() === 0) continue;
    const valid = (key: string) =>
      typeof reading[key] === 'number' &&
      Number.isFinite(reading[key]) &&
      reading[key] > 0 &&
      (key !== 'spo2' || reading[key] <= 100);
    const values: VitalsUpdate = {};
    for (const key of VITAL_KEYS) {
      if (
        current[key] !== undefined ||
        result[key] !== undefined ||
        !valid(key)
      )
        continue;
      if (
        (key === 'systolic' || key === 'diastolic') &&
        (current.systolic !== undefined ||
          current.diastolic !== undefined ||
          !valid('systolic') ||
          !valid('diastolic'))
      )
        continue;
      values[key] = reading[key];
    }
    const snapshot = vitalSnapshot(
      values,
      reading.source === 'pharmacist' || reading.type === 'health-check'
        ? 'pharmacist'
        : 'legacy',
      date,
    );
    Object.assign(result, values);
    Object.assign(result.metadata!, snapshot.metadata);
  }
  return result;
}
