import { POOL_REGULAR_IDS, type PoolRegularId } from './pool-types';

/** Racks against one regular. Net is the player's winnings, negative when they lost money. */
export interface PoolRecord { racks: number; won: number; net: number }
/** Persistent after-hours progress. Additive checkpoint data; future games join this block. */
export interface NightlifeProgress {
  pool: {
    records: Partial<Record<PoolRegularId, PoolRecord>>;
    /** Practice racks cleared. */
    practice: number;
    /** Irene has brought out her own cue for this player; she no longer pretends. */
    ireneSerious: boolean;
  };
}

export const NIGHTLIFE_LIMITS = { racks: 1_000_000, net: 100_000_000, practice: 1_000_000 } as const;

export const freshNightlife = (): NightlifeProgress => ({ pool: { records: {}, practice: 0, ireneSerious: false } });

export function snapshotNightlife(source: NightlifeProgress): NightlifeProgress {
  const records: NightlifeProgress['pool']['records'] = {};
  for (const id of POOL_REGULAR_IDS) {
    const record = source.pool.records[id];
    if (record) records[id] = { racks: record.racks, won: record.won, net: record.net };
  }
  return { pool: { records, practice: source.pool.practice, ireneSerious: source.pool.ireneSerious } };
}

export const poolRecord = (progress: NightlifeProgress, id: PoolRegularId): PoolRecord =>
  progress.pool.records[id] ?? { racks: 0, won: 0, net: 0 };

/** Settle one finished rack into the record. */
export function recordRack(progress: NightlifeProgress, id: PoolRegularId, won: boolean, net: number): void {
  const record = { ...poolRecord(progress, id) };
  record.racks = Math.min(NIGHTLIFE_LIMITS.racks, record.racks + 1);
  record.won = Math.min(record.racks, record.won + (won ? 1 : 0));
  record.net = Math.max(-NIGHTLIFE_LIMITS.net, Math.min(NIGHTLIFE_LIMITS.net, record.net + net));
  progress.pool.records[id] = record;
}
