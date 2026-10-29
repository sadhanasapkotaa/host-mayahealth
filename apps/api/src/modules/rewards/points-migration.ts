import { expiresAfterYear, pointUnits } from './points-policy.js';

export function openingTranche(points: number, cutover: Date) {
  const units = pointUnits(points);
  if (Math.abs(points - units / 100) > 1e-8)
    throw new Error(
      'Legacy amount cannot be represented in hundredths of a point; reconcile before migration',
    );
  return {
    pointsUnits: units,
    remainingUnits: units,
    state: 'available' as const,
    expiresAt: expiresAfterYear(cutover),
    openingTrancheAt: cutover,
  };
}
