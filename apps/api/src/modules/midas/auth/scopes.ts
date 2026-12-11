export const MIDAS_SCOPES = [
  'customers:create',
  'points:read',
  'points:earn',
  'points:redeem',
  'points:reverse',
] as const;
export type MidasScope = (typeof MIDAS_SCOPES)[number];
export function isMidasScope(value: string): value is MidasScope {
  return MIDAS_SCOPES.some((scope) => scope === value);
}
