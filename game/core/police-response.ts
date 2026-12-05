/** Response pacing is shared by dispatch, pursuit driving and the wanted HUD.
 * Times are simulation seconds and distances are world metres. */
export interface PoliceResponseProfile {
  groundUnits: number;
  dispatchDelay: number;
  backupInterval: number;
  driveSpeed: number;
  searchSpeed: number;
  spawnDistance: number;
  searchDuration: number;
  lostSightDelay: number;
}

const PROFILES: readonly Readonly<PoliceResponseProfile>[] = [
  { groundUnits: 1, dispatchDelay: 8, backupInterval: 14, driveSpeed: 14, searchSpeed: 8, spawnDistance: 110, searchDuration: 11, lostSightDelay: 4 },
  { groundUnits: 2, dispatchDelay: 7, backupInterval: 12, driveSpeed: 16, searchSpeed: 9, spawnDistance: 120, searchDuration: 14, lostSightDelay: 4.5 },
  { groundUnits: 3, dispatchDelay: 6, backupInterval: 10, driveSpeed: 18, searchSpeed: 10, spawnDistance: 130, searchDuration: 17, lostSightDelay: 5 },
  { groundUnits: 4, dispatchDelay: 5, backupInterval: 8, driveSpeed: 20, searchSpeed: 11, spawnDistance: 140, searchDuration: 20, lostSightDelay: 5.5 },
  { groundUnits: 4, dispatchDelay: 4, backupInterval: 7, driveSpeed: 22, searchSpeed: 12, spawnDistance: 150, searchDuration: 23, lostSightDelay: 6 },
];

export function responseProfile(tier: number): Readonly<PoliceResponseProfile> {
  const level = Number.isFinite(tier) ? Math.floor(tier) : 1;
  return PROFILES[Math.max(0, Math.min(PROFILES.length - 1, level - 1))];
}

/** Systemic hunts allow time to travel, inspect and change tactics. Authored
 * missions retain their existing clocks; no coverage result extends a hunt. */
export function pursuitSearchDuration(tier: number, coordinated: boolean): number {
  if (!coordinated) return responseProfile(tier).searchDuration;
  const level = Number.isFinite(tier) ? Math.floor(tier) : 1;
  return [24, 32, 40, 48, 56][Math.max(0, Math.min(4, level - 1))];
}
