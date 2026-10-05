import { describe, expect, it } from '@jest/globals';
import { validateMedicineDetails } from './medicine-details.js';

describe('medicine details', () => {
  it('normalizes dose times and permits clearing optional details', () => {
    expect(
      validateMedicineDetails({
        times: ['20:00', '08:00', '08:00'],
        dose: ' 1 tablet ',
        refillDate: null,
      }),
    ).toEqual({
      times: ['08:00', '20:00'],
      dose: '1 tablet',
      refillDate: null,
    });
  });
  it.each([
    { times: ['25:00'] },
    { times: ['8am'] },
    { times: '08:00' },
    { startDate: '2026-02-30' },
    { refillDate: 'tomorrow' },
    { startDate: '2026-10-10', endDate: '2026-10-01' },
    { refillsRemaining: -1 },
    { quantity: 1.5 },
    { name: ' ' },
  ])('rejects invalid details %j', (data) => {
    expect(() => validateMedicineDetails(data)).toThrow();
  });
  it('never accepts customer ownership or MongoDB operators from a form', () => {
    expect(
      validateMedicineDetails({
        memberId: 'other',
        $set: { memberId: 'other' },
        dose: '1 tablet',
      }),
    ).toEqual({ dose: '1 tablet' });
  });
});
