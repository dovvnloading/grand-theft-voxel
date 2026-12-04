/** Fictional arcade equipment. Distances and damage tune game feel, not real equipment. */
export const WEAPON_IDS = Object.freeze(['sidearm', 'automatic', 'scattergun', 'knife', 'bat', 'crowbar', 'baton', 'hammer', 'machete', 'hatchet',
  'service-pistol', 'pocket-pistol', 'heavy-pistol', 'revolver', 'burst-pistol', 'stun-pistol', 'micro-smg', 'machine-pistol', 'suppressed-smg', 'drum-smg',
  'carbine', 'assault-rifle', 'burst-rifle', 'bullpup', 'battle-rifle', 'sawn-off', 'auto-shotgun', 'slug-shotgun', 'marksman', 'scout-rifle', 'heavy-sniper',
  'lmg', 'minigun', 'rocket-launcher', 'flamethrower', 'grenade', 'impact-grenade', 'molotov', 'smoke-grenade', 'flashbang', 'shock-charge',
  'medkit', 'armor-kit', 'repair-kit', 'extinguisher'] as const);
export type EquipmentId = typeof WEAPON_IDS[number];
/** Compatibility alias for the original ammunition and snapshot contracts. */
export type FirearmId = EquipmentId;
export type WeaponId = 'unarmed' | EquipmentId;
export type WeaponCategory = 'melee' | 'handgun' | 'smg' | 'rifle' | 'shotgun' | 'precision' | 'heavy' | 'throwable' | 'utility';
export type WeaponMode = 'hitscan' | 'melee' | 'projectile' | 'throwable' | 'beam' | 'utility';
export type WeaponEffect = 'burn' | 'stun' | 'smoke' | 'heal' | 'armor' | 'repair' | 'extinguish';
export type WeaponSilhouette = 'knife' | 'bat' | 'crowbar' | 'baton' | 'hammer' | 'machete' | 'hatchet' | 'pistol' | 'revolver' | 'smg' | 'rifle' | 'shotgun' | 'sniper' | 'lmg' | 'minigun' | 'launcher' | 'flamethrower' | 'grenade' | 'bottle' | 'canister' | 'medkit' | 'armor' | 'toolkit' | 'extinguisher';
export interface WeaponDefinition {
  readonly id: EquipmentId; readonly name: string; readonly shortName: string;
  readonly category: WeaponCategory; readonly mode: WeaponMode; readonly description: string;
  readonly color: number; readonly silhouette: WeaponSilhouette; readonly automatic: boolean;
  /** Forward visual muzzle distance from actor center, still clipped by physical cover. */
  readonly muzzleOffset: number;
  readonly magazineSize: number; readonly startingReserve: number; readonly maxReserve: number;
  readonly reloadTime: number; readonly interval: number; readonly range: number;
  readonly damage: number; readonly vehicleDamage: number; readonly pellets: number;
  /** Half-angle in radians; generated from a separate deterministic combat RNG. */
  readonly spread: number; readonly noiseRadius: number; readonly impactStrength: number;
  readonly burstCount?: number; readonly burstInterval?: number; readonly blastRadius?: number;
  readonly projectileSpeed?: number; readonly fuse?: number; readonly effect?: WeaponEffect;
  readonly effectDuration?: number; readonly meleeArc?: number;
}
export const WEAPON_CATEGORIES: readonly Readonly<{ id: WeaponCategory; name: string; shortName: string; color: number }>[] = Object.freeze([
  { id: 'melee', name: 'Close quarters', shortName: 'MELEE', color: 0xc5b493 },
  { id: 'handgun', name: 'Handguns', shortName: 'PISTOLS', color: 0xd7b77d },
  { id: 'smg', name: 'Compact automatics', shortName: 'SMGS', color: 0x87baa9 },
  { id: 'rifle', name: 'Rifles', shortName: 'RIFLES', color: 0x94b6bd },
  { id: 'shotgun', name: 'Shotguns', shortName: 'SHOTGUNS', color: 0xd49b75 },
  { id: 'precision', name: 'Precision', shortName: 'PRECISION', color: 0xa5a3cb },
  { id: 'heavy', name: 'Heavy weapons', shortName: 'HEAVY', color: 0xc98777 },
  { id: 'throwable', name: 'Throwables', shortName: 'THROWN', color: 0xb8bd79 },
  { id: 'utility', name: 'Field gear', shortName: 'GEAR', color: 0x78bcad },
].map(category => Object.freeze(category as { id: WeaponCategory; name: string; shortName: string; color: number })));
type Tuning = Partial<Omit<WeaponDefinition, 'id' | 'name' | 'shortName' | 'category' | 'description'>>;
function equipment(id: EquipmentId, name: string, shortName: string, category: WeaponCategory, description: string, tuning: Tuning): WeaponDefinition {
  const definition: WeaponDefinition = { id, name, shortName, category, description, color: WEAPON_CATEGORIES.find(item => item.id === category)!.color,
    mode: 'hitscan', silhouette: 'pistol', muzzleOffset: .65, automatic: false, magazineSize: 12, startingReserve: 48, maxReserve: 144,
    reloadTime: 1.4, interval: .3, range: 45, damage: 30, vehicleDamage: 6, pellets: 1, spread: .008, noiseRadius: 52, impactStrength: .35, ...tuning };
  return Object.freeze({ ...definition, muzzleOffset: visualMuzzleOffset(definition) });
}
/** Mirrors the authored rigid silhouette extents; no runtime Three.js dependency. */
function visualMuzzleOffset(weapon: WeaponDefinition): number {
  const shape = weapon.silhouette;
  if (shape === 'pistol' || shape === 'revolver') {
    let distance = .65 + (weapon.damage >= 48 ? .61 : .45) / 2;
    if (shape === 'revolver') distance = Math.max(distance, 1.01 + (weapon.damage >= 48 ? .35 : .2) / 2);
    if (weapon.effect === 'stun') distance = Math.max(distance, 1.01);
    else if (weapon.noiseRadius < 35) distance = Math.max(distance, 1.31);
    return distance;
  }
  if (shape === 'smg') return weapon.noiseRadius < 40 ? 1.65 : 1.37;
  if (shape === 'shotgun') return 1.52;
  if (shape === 'rifle' || shape === 'sniper' || shape === 'lmg') {
    const barrel = .4 + Math.max(0, Math.min(1, (weapon.range - 35) / 65)) * .3;
    return (weapon.noiseRadius < 40 ? 1.33 : 1.05) + barrel;
  }
  if (shape === 'minigun') return 1.725;
  if (shape === 'flamethrower') return 1.465;
  if (shape === 'launcher') return weapon.range > 50 ? 1.495 : 1.285;
  return .65;
}
const melee = (id: EquipmentId, name: string, short: string, description: string, tuning: Tuning) => equipment(id, name, short, 'melee', description,
  { mode: 'melee', silhouette: id as WeaponSilhouette, magazineSize: 1, startingReserve: 0, maxReserve: 0, reloadTime: 0,
    interval: .5, range: 2.3, damage: 30, vehicleDamage: 4, spread: 0, noiseRadius: 15, impactStrength: .55, meleeArc: .55, ...tuning });
const throwable = (id: EquipmentId, name: string, short: string, description: string, tuning: Tuning) => equipment(id, name, short, 'throwable', description,
  { mode: 'throwable', silhouette: 'grenade', magazineSize: 1, startingReserve: 5, maxReserve: 15, reloadTime: .65,
    interval: .8, range: 22, damage: 95, vehicleDamage: 60, spread: 0, noiseRadius: 72, impactStrength: .85,
    blastRadius: 6, projectileSpeed: 16, fuse: 2, ...tuning });
const utility = (id: EquipmentId, name: string, short: string, description: string, tuning: Tuning) => equipment(id, name, short, 'utility', description,
  { mode: 'utility', silhouette: 'medkit', magazineSize: 1, startingReserve: 2, maxReserve: 8, reloadTime: .7,
    interval: 1.1, range: 0, damage: 0, vehicleDamage: 0, spread: 0, noiseRadius: 0, impactStrength: .1, ...tuning });
/** Every entry is carried, selectable and backed by a simulation mode. */
export const WEAPON_CATALOG: readonly WeaponDefinition[] = Object.freeze([
  equipment('sidearm', 'Rook Sidearm', 'SIDEARM', 'handgun', 'Reliable semi-auto. Accurate follow-up shots and a quick reload.',
    { magazineSize: 12, startingReserve: 72, maxReserve: 144, reloadTime: 1.25, interval: .27, range: 48, damage: 34, vehicleDamage: 7, spread: .005, noiseRadius: 52, impactStrength: .35 }),
  equipment('automatic', 'Switch Compact', 'COMPACT', 'smg', 'Hold to fire. Fast close-range pressure with a modest magazine.',
    { silhouette: 'smg', automatic: true, magazineSize: 30, startingReserve: 150, maxReserve: 300, reloadTime: 1.65, interval: .095, range: 42, damage: 18, vehicleDamage: 4, spread: .028, noiseRadius: 58, impactStrength: .25 }),
  equipment('scattergun', 'Dock Scattergun', 'SCATTERGUN', 'shotgun', 'Seven-pellet spread. Hits hard up close; effectiveness falls with distance.',
    { silhouette: 'shotgun', magazineSize: 6, startingReserve: 30, maxReserve: 60, reloadTime: 2.1, interval: .78, range: 29, damage: 16, vehicleDamage: 3, pellets: 7, spread: .14, noiseRadius: 72, impactStrength: .7 }),
  melee('knife', 'Wharf Knife', 'KNIFE', 'Fast, narrow strikes. Quiet and useful only at arm’s reach.', { range: 1.8, damage: 27, interval: .3, meleeArc: .32, impactStrength: .3, noiseRadius: 9 }),
  melee('bat', 'Boardwalk Bat', 'BAT', 'Wide sweeping strike. Pushes close targets back.', { range: 2.6, damage: 34, interval: .65, meleeArc: .95, impactStrength: .8, color: 0xb37c4f }),
  melee('crowbar', 'Yard Crowbar', 'CROWBAR', 'Measured swing with strong impact against vehicle panels.', { damage: 35, vehicleDamage: 13, interval: .62, meleeArc: .7, color: 0x9c6360 }),
  melee('baton', 'Watchman Baton', 'BATON', 'Low-damage strikes briefly stun a living target.', { range: 2.1, damage: 16, interval: .42, effect: 'stun', effectDuration: 1.1, meleeArc: .6, impactStrength: .4, color: 0x8b9eaf }),
  melee('hammer', 'Breaker Hammer', 'HAMMER', 'Slow overhead blow. Heavy knockback and strong vehicle damage.', { range: 2.6, damage: 66, vehicleDamage: 24, interval: 1.05, meleeArc: .4, impactStrength: 1, noiseRadius: 23, color: 0xbca483 }),
  melee('machete', 'Canal Machete', 'MACHETE', 'Long, broad sweep with a deliberate recovery window.', { range: 2.8, damage: 42, interval: .72, meleeArc: .85, impactStrength: .6, color: 0xb4c3bd }),
  melee('hatchet', 'Timber Hatchet', 'HATCHET', 'Compact, forceful strike. More damage, less reach than a bat.', { range: 2, damage: 47, interval: .7, meleeArc: .48, impactStrength: .78, color: 0xbc7151 }),
  equipment('service-pistol', 'Watch Service', 'SERVICE', 'handgun', 'Larger magazine and steadier range; lower damage than the Rook.',
    { magazineSize: 17, startingReserve: 68, maxReserve: 170, damage: 27, interval: .23, range: 55, spread: .006, color: 0x93a7ae }),
  equipment('pocket-pistol', 'Vesper Pocket', 'POCKET', 'handgun', 'Small magazine, quick handling and short reach. Quiet report.',
    { magazineSize: 8, startingReserve: 48, maxReserve: 96, damage: 23, interval: .2, range: 30, reloadTime: .8, noiseRadius: 28, spread: .012, color: 0xc6b392 }),
  equipment('heavy-pistol', 'Union Heavy', 'HEAVY PISTOL', 'handgun', 'Hard-hitting deliberate shots with a pronounced kick.',
    { magazineSize: 8, startingReserve: 40, maxReserve: 80, damage: 52, vehicleDamage: 11, interval: .48, range: 52, reloadTime: 1.7, impactStrength: .6, noiseRadius: 66, color: 0xa0a4b7 }),
  equipment('revolver', 'Mercer Six', 'REVOLVER', 'handgun', 'Six powerful shots. Slow cycling and a long reload demand care.',
    { silhouette: 'revolver', magazineSize: 6, startingReserve: 36, maxReserve: 72, damage: 64, vehicleDamage: 14, interval: .67, range: 60, reloadTime: 2.3, spread: .003, impactStrength: .7, noiseRadius: 68, color: 0xc5a282 }),
  equipment('burst-pistol', 'Triplet Pistol', 'BURST PISTOL', 'handgun', 'One press commits a three-round burst. Each round spends ammunition.',
    { magazineSize: 18, startingReserve: 72, maxReserve: 144, damage: 19, interval: .52, burstCount: 3, burstInterval: .08, range: 36, spread: .025, color: 0x98b8ad }),
  equipment('stun-pistol', 'Arc Stunner', 'STUNNER', 'handgun', 'Short electric pulse incapacitates living targets with minimal injury.',
    { magazineSize: 1, startingReserve: 12, maxReserve: 24, reloadTime: 1.65, interval: .8, range: 12, damage: 2, vehicleDamage: 0, spread: 0, effect: 'stun', effectDuration: 4, impactStrength: .2, noiseRadius: 14, color: 0x84d7e4 }),
  equipment('micro-smg', 'Alley Micro', 'MICRO SMG', 'smg', 'Very fast automatic fire. Wide spread and a short effective range.',
    { silhouette: 'smg', automatic: true, magazineSize: 24, startingReserve: 120, maxReserve: 240, interval: .065, damage: 13, vehicleDamage: 3, range: 28, spread: .06, reloadTime: 1.3, impactStrength: .2, color: 0xa4ad92 }),
  equipment('machine-pistol', 'Zip Machine Pistol', 'MACHINE PISTOL', 'smg', 'Pocket automatic. Fast reload, small magazine and sharp spread.',
    { silhouette: 'pistol', automatic: true, magazineSize: 20, startingReserve: 120, maxReserve: 240, interval: .08, damage: 16, vehicleDamage: 3, range: 31, spread: .046, reloadTime: 1.05, impactStrength: .2, color: 0xb2a690 }),
  equipment('suppressed-smg', 'Hush Compact', 'HUSH SMG', 'smg', 'Controlled automatic fire with reduced noise. Hits still draw witnesses.',
    { silhouette: 'smg', automatic: true, magazineSize: 24, startingReserve: 96, maxReserve: 192, interval: .12, damage: 20, vehicleDamage: 4, range: 40, spread: .014, reloadTime: 1.8, noiseRadius: 18, color: 0x6d9b98 }),
  equipment('drum-smg', 'Mariner Drum', 'DRUM SMG', 'smg', 'Sustained close-range fire. Large magazine, long reload and broad spread.',
    { silhouette: 'smg', automatic: true, magazineSize: 60, startingReserve: 120, maxReserve: 300, interval: .11, damage: 17, vehicleDamage: 4, range: 38, spread: .04, reloadTime: 2.75, noiseRadius: 62, color: 0xb49a6c }),
  equipment('carbine', 'Meridian Carbine', 'CARBINE', 'rifle', 'Balanced automatic rifle with tighter spread and useful street-length reach.',
    { silhouette: 'rifle', automatic: true, magazineSize: 30, startingReserve: 90, maxReserve: 240, interval: .14, damage: 28, vehicleDamage: 8, range: 72, spread: .012, reloadTime: 1.9, noiseRadius: 72, impactStrength: .4 }),
  equipment('assault-rifle', 'Foundry Assault', 'ASSAULT RIFLE', 'rifle', 'Heavy automatic fire. More punch and wider spread than the carbine.',
    { silhouette: 'rifle', automatic: true, magazineSize: 30, startingReserve: 90, maxReserve: 240, interval: .17, damage: 34, vehicleDamage: 10, range: 68, spread: .023, reloadTime: 2.1, noiseRadius: 78, impactStrength: .5, color: 0xb59a79 }),
  equipment('burst-rifle', 'Signal Three', 'BURST RIFLE', 'rifle', 'Precise three-round groups. A pause follows each committed burst.',
    { silhouette: 'rifle', magazineSize: 24, startingReserve: 96, maxReserve: 192, interval: .66, burstCount: 3, burstInterval: .09, damage: 27, vehicleDamage: 8, range: 80, spread: .01, reloadTime: 2, noiseRadius: 76, color: 0x8a9fc5 }),
  equipment('bullpup', 'Kestrel Bullpup', 'BULLPUP', 'rifle', 'Compact fast rifle. Trades per-shot damage for rate and a deeper magazine.',
    { silhouette: 'rifle', automatic: true, magazineSize: 36, startingReserve: 108, maxReserve: 252, interval: .115, damage: 23, vehicleDamage: 6, range: 61, spread: .022, reloadTime: 2.15, noiseRadius: 68, color: 0xa7b78a }),
  equipment('battle-rifle', 'Breakwater Battle', 'BATTLE RIFLE', 'rifle', 'Semi-auto heavy rifle. Strong precision hits with a limited magazine.',
    { silhouette: 'rifle', magazineSize: 12, startingReserve: 48, maxReserve: 96, interval: .46, damage: 61, vehicleDamage: 15, range: 90, spread: .004, reloadTime: 2.3, noiseRadius: 84, impactStrength: .65, color: 0xb79b7e }),
  equipment('sawn-off', 'Rivet Double', 'DOUBLE BARREL', 'shotgun', 'Two shells and a broad ten-pellet fan. Strongest at close range.',
    { silhouette: 'shotgun', magazineSize: 2, startingReserve: 24, maxReserve: 48, interval: .48, damage: 13, vehicleDamage: 3, pellets: 10, range: 18, spread: .24, reloadTime: 1.65, noiseRadius: 74, impactStrength: .85, color: 0xc19769 }),
  equipment('auto-shotgun', 'Breach Auto', 'AUTO SHOTGUN', 'shotgun', 'Hold for repeat six-pellet blasts. Lower damage and a lengthy reload.',
    { silhouette: 'shotgun', automatic: true, magazineSize: 10, startingReserve: 30, maxReserve: 70, interval: .36, damage: 10, vehicleDamage: 2, pellets: 6, range: 25, spread: .15, reloadTime: 2.8, noiseRadius: 80, impactStrength: .6, color: 0x8baca6 }),
  equipment('slug-shotgun', 'Channel Slug', 'SLUG GUN', 'shotgun', 'One heavy hit per shot. Narrow aim replaces the pellet spread.',
    { silhouette: 'shotgun', magazineSize: 5, startingReserve: 25, maxReserve: 50, interval: .88, damage: 81, vehicleDamage: 20, pellets: 1, range: 54, spread: .008, reloadTime: 2.35, noiseRadius: 80, impactStrength: .95, color: 0xc3ab8f }),
  equipment('marksman', 'Lookout Marksman', 'MARKSMAN', 'precision', 'Rapid semi-auto precision. Less stopping power than the long rifles.',
    { silhouette: 'sniper', magazineSize: 10, startingReserve: 40, maxReserve: 80, interval: .52, damage: 59, vehicleDamage: 16, range: 108, spread: .001, reloadTime: 2.2, noiseRadius: 85, impactStrength: .6 }),
  equipment('scout-rifle', 'Northline Scout', 'SCOUT RIFLE', 'precision', 'Accurate long-range shots with a clear recovery between trigger pulls.',
    { silhouette: 'sniper', magazineSize: 5, startingReserve: 25, maxReserve: 50, interval: 1.05, damage: 97, vehicleDamage: 23, range: 135, spread: 0, reloadTime: 2.6, noiseRadius: 90, impactStrength: .8, color: 0xb7a689 }),
  equipment('heavy-sniper', 'Seawall Heavy', 'HEAVY SNIPER', 'precision', 'Long-range, high-impact shot. Slow recovery, three-round magazine.',
    { silhouette: 'sniper', magazineSize: 3, startingReserve: 15, maxReserve: 36, interval: 1.6, damage: 135, vehicleDamage: 38, range: 160, spread: 0, reloadTime: 3.1, noiseRadius: 105, impactStrength: 1, color: 0x859aaf }),
  equipment('lmg', 'Dockwatch Support', 'SUPPORT MG', 'heavy', 'Sustained automatic fire. Long reload and a broad firing pattern.',
    { silhouette: 'lmg', automatic: true, magazineSize: 80, startingReserve: 160, maxReserve: 320, interval: .12, damage: 26, vehicleDamage: 8, range: 75, spread: .032, reloadTime: 3.8, noiseRadius: 92, impactStrength: .42, color: 0xa2997a }),
  equipment('minigun', 'Cyclone Rotary', 'ROTARY', 'heavy', 'High-volume automatic fire. Rapid ammo drain, broad spread and heavy noise.',
    { silhouette: 'minigun', automatic: true, magazineSize: 150, startingReserve: 150, maxReserve: 450, interval: .05, damage: 15, vehicleDamage: 5, range: 58, spread: .055, reloadTime: 4.2, noiseRadius: 105, impactStrength: .28, color: 0x9ea8ad }),
  equipment('rocket-launcher', 'Harbor Launcher', 'ROCKET', 'heavy', 'Hold aim on a running vehicle to acquire a heat lock. Locked rockets lead moving targets; cover breaks guidance. Fire immediately for an unguided shot. Mind the blast.',
    { mode: 'projectile', silhouette: 'launcher', magazineSize: 1, startingReserve: 4, maxReserve: 10, interval: 1.2, damage: 145, vehicleDamage: 95, range: 85, spread: 0, reloadTime: 2.5, noiseRadius: 110, impactStrength: 1, blastRadius: 8, projectileSpeed: 32, fuse: 0, color: 0xa5ad80 }),
  equipment('flamethrower', 'Furnace Projector', 'FLAME', 'heavy', 'Hold for a short fire stream. Ignites exposed targets and leaves a burning patch.',
    { mode: 'beam', silhouette: 'flamethrower', automatic: true, magazineSize: 60, startingReserve: 120, maxReserve: 240, interval: .12, damage: 5, vehicleDamage: 2, range: 10, spread: .035, reloadTime: 3, noiseRadius: 35, impactStrength: .15, effect: 'burn', effectDuration: 3.5, blastRadius: 1.3, color: 0xd98c58 }),
  throwable('grenade', 'Quay Grenade', 'GRENADE', 'Timed explosive. The fuse gives moving targets and the thrower time to escape.', {}),
  throwable('impact-grenade', 'Snap Grenade', 'IMPACT GRENADE', 'Detonates on impact. Smaller blast and lower damage than a timed grenade.', { damage: 74, vehicleDamage: 45, blastRadius: 4.5, fuse: 0, range: 24, projectileSpeed: 19, color: 0xc68960 }),
  throwable('molotov', 'Ember Bottle', 'FIRE BOTTLE', 'Shatters on contact and leaves a burning area. Fire can be extinguished.', { silhouette: 'bottle', damage: 18, vehicleDamage: 8, blastRadius: 3.8, fuse: 0, range: 20, effect: 'burn', effectDuration: 6, noiseRadius: 45, impactStrength: .3, color: 0xe1a263 }),
  throwable('smoke-grenade', 'Fog Canister', 'SMOKE', 'Temporary smoke screen interrupts sightlines. Does no damage.', { silhouette: 'canister', damage: 0, vehicleDamage: 0, blastRadius: 6, fuse: .6, effect: 'smoke', effectDuration: 9, noiseRadius: 12, impactStrength: .1, color: 0xb7c7c6 }),
  throwable('flashbang', 'Dazzle Canister', 'FLASHBANG', 'Brief area stun. Targets behind solid cover are protected.', { silhouette: 'canister', damage: 0, vehicleDamage: 0, blastRadius: 7, fuse: 1.2, effect: 'stun', effectDuration: 3.2, noiseRadius: 65, impactStrength: .15, color: 0xe3d6a0 }),
  throwable('shock-charge', 'Arc Charge', 'SHOCK CHARGE', 'Small contact burst deals modest damage and a longer electric stun.', { silhouette: 'canister', damage: 12, vehicleDamage: 8, blastRadius: 4, fuse: 0, effect: 'stun', effectDuration: 4.5, noiseRadius: 32, impactStrength: .35, color: 0x83d2dc }),
  utility('medkit', 'Field Medkit', 'MEDKIT', 'Restore 45 health. A full-health use does not consume a kit.', { effect: 'heal', damage: 45, color: 0xcf8174 }),
  utility('armor-kit', 'Ballistic Vest', 'ARMOR', 'Restore 75 armor. Armor absorbs part of incoming injury.', { silhouette: 'armor', effect: 'armor', damage: 75, color: 0x879bb4 }),
  utility('repair-kit', 'Roadside Tool Roll', 'REPAIR KIT', 'Restore 45 condition to a nearby damaged vehicle. Cannot revive a wreck.', { silhouette: 'toolkit', effect: 'repair', damage: 45, range: 5, color: 0xc5a471 }),
  utility('extinguisher', 'Safety Extinguisher', 'EXTINGUISHER', 'Hold for a cooling jet. Clears burning patches and burning targets.', { silhouette: 'extinguisher', effect: 'extinguish', automatic: true, magazineSize: 50, startingReserve: 100, maxReserve: 200, reloadTime: 2.4, interval: .12, range: 9, blastRadius: 2.4, color: 0xc97565 }),
]);
export const WEAPONS: Readonly<Record<EquipmentId, WeaponDefinition>> = Object.freeze(
  Object.fromEntries(WEAPON_CATALOG.map(weapon => [weapon.id, weapon])) as Record<EquipmentId, WeaponDefinition>,
);
/** Slots 0–3 preserve the previous release's direct shortcuts and saves. */
export const WEAPON_ORDER: readonly WeaponId[] = Object.freeze(['unarmed', ...WEAPON_IDS]);
export function weaponDefinition(id: WeaponId): WeaponDefinition | undefined { return id === 'unarmed' ? undefined : WEAPONS[id]; }
export function weaponActionLabel(weapon: WeaponDefinition | undefined): string {
  return !weapon || weapon.mode === 'melee' ? 'STRIKE' : weapon.mode === 'utility' ? weapon.effect === 'extinguish' ? 'SPRAY' : 'USE'
    : weapon.mode === 'throwable' ? 'THROW' : weapon.mode === 'beam' ? 'SPRAY' : 'FIRE';
}
export function weaponsInCategory(category: WeaponCategory): readonly WeaponId[] {
  const ids = WEAPON_CATALOG.filter(weapon => weapon.category === category).map(weapon => weapon.id);
  return category === 'melee' ? ['unarmed', ...ids] : ids;
}
