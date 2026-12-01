/** Fictional arcade weapons. These values tune game feel, not real equipment. */
export type FirearmId = 'sidearm' | 'automatic' | 'scattergun';
export type WeaponId = 'unarmed' | FirearmId;

export interface WeaponDefinition {
  readonly id: FirearmId;
  readonly name: string;
  readonly shortName: string;
  readonly automatic: boolean;
  readonly magazineSize: number;
  readonly startingReserve: number;
  readonly maxReserve: number;
  readonly reloadTime: number;
  readonly interval: number;
  readonly range: number;
  readonly damage: number;
  readonly vehicleDamage: number;
  readonly pellets: number;
  /** Half-angle in radians; generated from a separate deterministic combat RNG. */
  readonly spread: number;
  readonly noiseRadius: number;
  readonly impactStrength: number;
}

export const WEAPON_CATALOG: readonly WeaponDefinition[] = Object.freeze([
  Object.freeze({ id: 'sidearm', name: 'Rook Sidearm', shortName: 'SIDEARM', automatic: false,
    magazineSize: 12, startingReserve: 72, maxReserve: 144, reloadTime: 1.25, interval: .27,
    range: 48, damage: 34, vehicleDamage: 7, pellets: 1, spread: .005, noiseRadius: 52, impactStrength: .35 }),
  Object.freeze({ id: 'automatic', name: 'Switch Compact', shortName: 'COMPACT', automatic: true,
    magazineSize: 30, startingReserve: 150, maxReserve: 300, reloadTime: 1.65, interval: .095,
    range: 42, damage: 18, vehicleDamage: 4, pellets: 1, spread: .028, noiseRadius: 58, impactStrength: .25 }),
  Object.freeze({ id: 'scattergun', name: 'Dock Scattergun', shortName: 'SCATTERGUN', automatic: false,
    magazineSize: 6, startingReserve: 30, maxReserve: 60, reloadTime: 2.1, interval: .78,
    range: 29, damage: 16, vehicleDamage: 3, pellets: 7, spread: .14, noiseRadius: 72, impactStrength: .7 }),
] satisfies WeaponDefinition[]);

export const WEAPONS: Readonly<Record<FirearmId, WeaponDefinition>> = Object.freeze(
  Object.fromEntries(WEAPON_CATALOG.map(weapon => [weapon.id, weapon])) as Record<FirearmId, WeaponDefinition>,
);
export const WEAPON_ORDER: readonly WeaponId[] = Object.freeze(['unarmed', 'sidearm', 'automatic', 'scattergun']);
export function weaponDefinition(id: WeaponId): WeaponDefinition | undefined {
  return id === 'unarmed' ? undefined : WEAPONS[id];
}
