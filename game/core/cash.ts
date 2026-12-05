import type { GameState } from './types';

/**
 * The one supported cash range for every activity (#74). Checkpoints accept a wider range,
 * so a balance held at this ceiling always saves.
 */
export const CASH_LIMIT = 10_000_000;

/** Cash the player can still take before the ceiling. */
export function cashRoom(s: GameState): number {
  return Number.isFinite(s.player.cash) ? Math.max(0, CASH_LIMIT - Math.floor(s.player.cash)) : 0;
}

/** Credits up to the ceiling and returns what was actually paid, so the ledger matches the notice. */
export function creditCash(s: GameState, amount: number): number {
  const paid = Math.max(0, Math.min(amount, cashRoom(s)));
  s.player.cash += paid;
  return paid;
}

/** Player-facing line for a payment the ceiling cut short. */
export function cappedPaymentNote(paid: number, owed: number): string {
  return `+$${paid} · $${owed - paid} left unpaid: you cannot carry more than $${CASH_LIMIT.toLocaleString('en-US')}.`;
}
