import { BadRequestException } from '@nestjs/common';

export const medicineFields = [
  'name',
  'dosage',
  'form',
  'dose',
  'frequency',
  'duration',
  'times',
  'instructions',
  'quantity',
  'refillsRemaining',
  'refillDate',
  'startDate',
  'endDate',
  'prescriber',
  'pharmacy',
  'notes',
  'status',
] as const;
export const supplementalFields = [
  'times',
  'instructions',
  'refillDate',
  'startDate',
  'endDate',
  'prescriber',
  'pharmacy',
  'notes',
  'refillsRemaining',
] as const;

export function validateMedicineDetails(
  data: unknown,
  fields: readonly string[] = medicineFields,
) {
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new BadRequestException('INVALID_MEDICINE');
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!fields.includes(key) || value === undefined) continue;
    if (
      value === null &&
      key !== 'name' &&
      key !== 'times' &&
      key !== 'status'
    ) {
      result[key] = null;
      continue;
    }
    if (key === 'times') {
      if (
        !Array.isArray(value) ||
        value.length > 24 ||
        value.some(
          (time) =>
            typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time),
        )
      )
        throw new BadRequestException('INVALID_DOSE_TIMES');
      result[key] = [...new Set(value)].sort();
    } else if (key === 'quantity' || key === 'refillsRemaining') {
      if (!Number.isSafeInteger(value) || Number(value) < 0)
        throw new BadRequestException('INVALID_MEDICINE_QUANTITY');
      result[key] = value;
    } else {
      if (typeof value !== 'string' || value.length > 2000)
        throw new BadRequestException('INVALID_MEDICINE');
      const text = value.trim();
      if (key.endsWith('Date')) {
        if (!text) {
          result[key] = null;
          continue;
        }
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
          !Number.isFinite(new Date(text).getTime()) ||
          new Date(text).toISOString().slice(0, 10) !== text
        )
          throw new BadRequestException('INVALID_MEDICINE_DATE');
      }
      if (key === 'name' && !text)
        throw new BadRequestException('MEDICINE_NAME_REQUIRED');
      if (key === 'status' && !['active', 'inactive'].includes(text))
        throw new BadRequestException('INVALID_MEDICINE_STATUS');
      result[key] = text;
    }
  }
  if (result.startDate && result.endDate && result.startDate > result.endDate)
    throw new BadRequestException('INVALID_TREATMENT_DATES');
  return result;
}
