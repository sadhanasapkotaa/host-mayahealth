import { describe, expect, it, jest } from '@jest/globals';
import {
  VitalsService,
  validateVitals,
  vitalSnapshot,
} from './vitals.service.js';
import { legacyVitals } from './legacy-vitals.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';
const id = '507f1f77bcf86cd799439011';
describe('shared current vitals', () => {
  it.each([
    {},
    { pulse: '70' },
    { pulse: 0 },
    { pulse: -5 },
    { pulse: NaN },
    { spo2: 101 },
    { systolic: 120 },
    { diastolic: 80 },
    { notes: 'unknown' },
    { pulse: null },
  ])('rejects invalid measurements %j', (input) => {
    expect(() => validateVitals(input)).toThrow(BadRequestException);
  });
  it('accepts partial readings and paired BP', () => {
    expect(
      validateVitals({ systolic: 120, diastolic: 80, weight: 63.5 }),
    ).toEqual({ systolic: 120, diastolic: 80, weight: 63.5 });
  });
  it('timestamps only provided measurements', () => {
    const snapshot = vitalSnapshot(
      { pulse: 75 },
      'customer',
      new Date('2026-01-01'),
    );
    expect(snapshot.metadata).toEqual({
      pulse: { source: 'customer', updatedAt: '2026-01-01T00:00:00.000Z' },
    });
  });
  it('patches only changed fields, leaving unrelated values intact', async () => {
    const update = jest
      .fn<any>()
      .mockReturnValue({
        select: () => ({
          lean: async () => ({ currentVitals: { pulse: 80, weight: 65 } }),
        }),
      });
    const service = new VitalsService({ findByIdAndUpdate: update } as never);
    expect(await service.update(id, { pulse: 80 }, 'pharmacist')).toEqual({
      pulse: 80,
      weight: 65,
    });
    const set = (update.mock.calls[0][1] as any).$set;
    expect(Object.keys(set).sort()).toEqual([
      'currentVitals.metadata.pulse',
      'currentVitals.pulse',
    ]);
    expect(set['currentVitals.metadata.pulse'].source).toBe('pharmacist');
    expect(update.mock.calls[0][0]).toBe(id);
  });
  it('rejects a nonexistent member', async () => {
    const service = new VitalsService({
      findById: () => ({ select: () => ({ lean: async () => null }) }),
    } as never);
    await expect(service.get(id)).rejects.toThrow(NotFoundException);
  });
  it('rejects invalid member IDs before querying', async () => {
    const service = new VitalsService({} as never);
    await expect(service.get('wrong')).rejects.toThrow(BadRequestException);
  });
});
describe('legacy vitals recovery', () => {
  const older = {
    recordDate: '2025-01-01',
    systolic: 110,
    diastolic: 70,
    pulse: 65,
    weight: 60,
    type: 'health-check',
  };
  it('chooses the latest valid value separately for each measurement', () => {
    const values = legacyVitals({}, [
      older,
      { recordDate: '2026-01-01', pulse: 80, spo2: 200 },
    ]);
    expect(values.pulse).toBe(80);
    expect(values.weight).toBe(60);
    expect(values.spo2).toBeUndefined();
    expect(values.metadata?.weight?.updatedAt).toBe('2025-01-01T00:00:00.000Z');
  });
  it('recovers the old combined blood pressure format', () => {
    expect(
      legacyVitals({}, [
        {
          recordDate: '2026-01-01',
          notes: 'bloodPressure: 120/80 mmHg; pulse: 75 bpm',
        },
      ]),
    ).toEqual(expect.objectContaining({ systolic: 120, diastolic: 80 }));
  });
  it('does not guess from unrecognized BP notes', () => {
    expect(
      legacyVitals({}, [
        { recordDate: '2026-01-01', notes: 'bloodPressure: unclear/80 mmHg' },
      ]).systolic,
    ).toBeUndefined();
  });
  it('does not overwrite current readings and remains idempotent', () => {
    const current = { pulse: 90, systolic: 125, diastolic: 85 };
    const recovered = legacyVitals(current, [older]);
    expect(recovered.pulse).toBeUndefined();
    expect(recovered.systolic).toBeUndefined();
    expect(legacyVitals({ ...current, ...recovered }, [older])).toEqual({
      metadata: {},
    });
  });
  it('never recovers half a blood pressure pair', () => {
    expect(
      legacyVitals({}, [{ recordDate: '2026-01-01', systolic: 120 }]),
    ).toEqual({ metadata: {} });
  });
});
