/** Original Vesper Bay props. Numbers tune the arcade simulation. */
export const WEAPON_IDS = [
  'kingfisher',
  'switchback',
  'coachlight',
  'relay',
  'dead-letter',
  'roman-candle',
  'depth-charge',
  'eventide',
] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];
export type Equipment = WeaponId | 'unarmed';
export interface WeaponSpec {
  name: string;
  category: string;
  imprint: string;
  description: string;
  finish: string;
  color: number;
  capacity: number;
  cycle: number;
  refill: number;
  range: number;
  damage: number;
  oneHanded?: boolean;
}
export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  kingfisher: {
    name: 'Mercer P9',
    category: 'Service pistol',
    imprint: 'Mercer Arms',
    description: 'A trade-in from the North Quay precinct. The old rack number is still visible on the slide. Fires from the driver’s seat.',
    finish: 'Blued steel / pressed grip',
    color: 0xc8c4b7,
    capacity: 9,
    cycle: 0.31,
    refill: 1.12,
    range: 39,
    damage: 25,
    oneHanded: true,
  },
  switchback: {
    name: 'Quay M12',
    category: 'Machine pistol',
    imprint: 'Port Authority',
    description: 'A stamped-steel automatic with a folding stock. Hold fire for a burst on foot or from a vehicle.',
    finish: 'Phosphate steel / ribbed rubber',
    color: 0xb4c2bd,
    capacity: 24,
    cycle: 0.095,
    refill: 1.39,
    range: 31,
    damage: 12,
    oneHanded: true,
  },
  coachlight: {
    name: 'Ward Double',
    category: 'Side-by-side shotgun',
    imprint: 'Ward & Sons',
    description: 'Two barrels, two shots. The walnut wrist has a binding repair where it once split.',
    finish: 'Oiled walnut / case steel',
    color: 0xd1ad87,
    capacity: 2,
    cycle: 0.38,
    refill: 1.36,
    range: 23,
    damage: 13,
  },
  relay: {
    name: 'Third Rail',
    category: 'Arc projector',
    imprint: 'Quay Electric',
    description: 'Salvaged switchyard gear. The discharge forks between nearby targets with a clear line between them.',
    finish: 'Fired porcelain / oxidized copper',
    color: 0xb6d0d3,
    capacity: 5,
    cycle: 0.57,
    refill: 1.58,
    range: 27,
    damage: 32,
  },
  'dead-letter': {
    name: 'Millwright',
    category: 'Disc launcher',
    imprint: 'Breakwater Machine Works',
    description: 'A yard tool with a bent return guard. Its spinning steel disc kicks off hard surfaces.',
    finish: 'Cast iron / olive paint',
    color: 0xc4c0a3,
    capacity: 5,
    cycle: 0.48,
    refill: 1.38,
    range: 48,
    damage: 35,
  },
  'roman-candle': {
    name: 'Marlowe R4',
    category: 'Rocket launcher',
    imprint: 'Marlowe Ordnance',
    description: 'A worn shoulder tube with a thermal seeker. Hold aim on a running vehicle until lock; fire early for a straight rocket. Cover breaks guidance.',
    finish: 'Olive laminate / woven canvas',
    color: 0xc9b997,
    capacity: 1,
    cycle: 0.82,
    refill: 1.9,
    range: 43,
    damage: 86,
  },
  'depth-charge': {
    name: 'Dock Charge',
    category: 'Thrown explosive',
    imprint: 'Breakwater Stores',
    description: 'A steel charge in a battered carrying case. Aim at the pavement and give it room to settle.',
    finish: 'Painted steel / webbing',
    color: 0xbeb9a1,
    capacity: 3,
    cycle: 0.55,
    refill: 1.68,
    range: 20,
    damage: 74,
  },
  eventide: {
    name: 'Undertow',
    category: 'Gravity mortar',
    imprint: 'Crown Special Projects',
    description: 'A sealed Crown prototype. Its field draws vehicles inward before the pressure collapses.',
    finish: 'Graphite casting / ceramic liner',
    color: 0xbcc3ca,
    capacity: 2,
    cycle: 0.95,
    refill: 2.05,
    range: 28,
    damage: 58,
  },
};
export function isWeapon(value: unknown): value is WeaponId {
  return WEAPON_IDS.includes(value as WeaponId);
}
export function weaponColor(id: WeaponId): string {
  return '#' + WEAPONS[id].color.toString(16).padStart(6, '0');
}
export const AMMO = {
  light: { name: 'Light rounds', unit: 'light round', cap: 96 },
  shells: { name: 'Shells', unit: 'shell', cap: 20 },
  cells: { name: 'Arc cells', unit: 'arc cell', cap: 15 },
  discs: { name: 'Mill discs', unit: 'mill disc', cap: 15 },
  rockets: { name: 'Rockets', unit: 'rocket', cap: 3 },
  charges: { name: 'Charges', unit: 'charge', cap: 5 },
  cores: { name: 'Field cores', unit: 'field core', cap: 2 },
} as const;
export type AmmoId = keyof typeof AMMO;
export function ammoQuantity(ammo: AmmoId, amount: number): string {
  return amount + ' ' + (amount === 1 ? AMMO[ammo].unit : AMMO[ammo].name.toLowerCase());
}
export const WEAPON_AMMO: Record<WeaponId, AmmoId> = {
  kingfisher: 'light', switchback: 'light', coachlight: 'shells', relay: 'cells',
  'dead-letter': 'discs', 'roman-candle': 'rockets', 'depth-charge': 'charges', eventide: 'cores',
};
export interface Loadout {
  owned: WeaponId[];
  equipped: Equipment;
  loaded: Record<WeaponId, number>;
  reserve: Record<AmmoId, number>;
  /** Earliest return in active simulation seconds, keyed by supply site. */
  restockAt: Record<string, number>;
  partialPacks: Record<string, number>;
}
export function freshLoadout(): Loadout {
  const loaded = Object.fromEntries(WEAPON_IDS.map(id => [id, 0])) as Loadout['loaded'];
  const reserve = Object.fromEntries(Object.keys(AMMO).map(id => [id, 0])) as Loadout['reserve'];
  return { equipped: 'unarmed', owned: [], loaded, reserve, restockAt: {}, partialPacks: {} };
}
export function snapshotLoadout(a: Loadout): Loadout {
  return { equipped: a.equipped, owned: [...a.owned], loaded: { ...a.loaded }, reserve: { ...a.reserve },
    restockAt: { ...a.restockAt }, partialPacks: { ...a.partialPacks } };
}
