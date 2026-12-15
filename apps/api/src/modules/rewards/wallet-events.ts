import { BadRequestException, ConflictException } from '@nestjs/common';

export const WALLET_SCALE = 10000;
export function walletUnits(points: number) {
  const units = Math.round(points * WALLET_SCALE);
  if (
    !Number.isSafeInteger(units) ||
    units < 0 ||
    Math.abs(units / WALLET_SCALE - points) > 1e-12
  )
    throw new BadRequestException(
      'Points must be representable to four decimal places',
    );
  return units;
}
export interface Allocation {
  creditId: string;
  units: number;
}
export interface Lot {
  available: number;
  expiresAt?: Date;
  expired: number;
  reversed: number;
  source?: string;
}
export interface Hold {
  amount: number;
  expiresAt: Date;
  status: 'held' | 'captured' | 'released';
  allocations: Allocation[];
  invalidated: Allocation[];
  refunded: number;
}
export interface WalletState {
  lots: Record<string, Lot>;
  holds: Record<string, Hold>;
  recoveries: Record<string, number>;
  spent: number;
}
export interface WalletChange {
  lots?: Record<string, Lot>;
  holds?: Record<string, Hold>;
  recoveries?: Record<string, number>;
  spent?: number;
}
export const initialWallet = (): WalletState => ({
  lots: {},
  holds: {},
  recoveries: {},
  spent: 0,
});
export function replay(state: WalletState, change: WalletChange) {
  Object.assign(state.lots, change.lots);
  Object.assign(state.holds, change.holds);
  Object.assign(state.recoveries, change.recoveries);
  state.spent += change.spent ?? 0;
}
export function availableLots(state: WalletState, now: Date) {
  return Object.entries(state.lots)
    .filter(
      ([, lot]) => lot.available && (!lot.expiresAt || now < lot.expiresAt),
    )
    .sort(
      ([a, left], [b, right]) =>
        (left.expiresAt?.getTime() ?? Infinity) -
          (right.expiresAt?.getTime() ?? Infinity) || a.localeCompare(b),
    );
}
export function allocate(
  state: WalletState,
  amount: number,
  now: Date,
  changes: Record<string, Lot>,
) {
  const allocations: Allocation[] = [];
  let left = amount;
  for (const [creditId, original] of availableLots(state, now)) {
    if (!left) break;
    const lot = changes[creditId] ?? original;
    const units = Math.min(left, lot.available);
    if (!units) continue;
    changes[creditId] = { ...lot, available: lot.available - units };
    allocations.push({ creditId, units });
    left -= units;
  }
  return { allocations, left };
}
export function reserve(
  state: WalletState,
  amount: number,
  deadline: Date,
  now: Date,
) {
  if (amount <= 0 || !(deadline > now))
    throw new BadRequestException('Invalid points hold');
  const lots: Record<string, Lot> = {};
  const { allocations, left } = allocate(state, amount, now, lots);
  if (left) throw new ConflictException('Insufficient available points');
  for (const { creditId } of allocations) {
    const expiry = lots[creditId].expiresAt;
    if (expiry && expiry < deadline) deadline = expiry;
  }
  const hold: Hold = {
    amount,
    expiresAt: deadline,
    status: 'held',
    allocations,
    invalidated: [],
    refunded: 0,
  };
  return { lots, hold };
}
export function payRecovery(
  state: WalletState,
  units: number,
  recoveries: Record<string, number>,
) {
  let left = units;
  for (const [id, balance] of Object.entries({
    ...state.recoveries,
    ...recoveries,
  })) {
    const paid = Math.min(left, balance);
    if (paid) recoveries[id] = balance - paid;
    left -= paid;
    if (!left) break;
  }
  return left;
}
