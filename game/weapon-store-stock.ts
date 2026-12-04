import { AMMO, WEAPONS as STREET_WEAPONS, WEAPON_IDS as STREET_IDS, WEAPON_AMMO, type WeaponId as StreetWeaponId } from './arsenal';
import { WEAPON_CATALOG, WEAPON_CATEGORIES, type EquipmentId, type WeaponDefinition } from './weapon-catalog';

export interface StoreProduct {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly description: string;
  readonly price: number;
  readonly ammoPrice: number;
  readonly ammoPack: number;
  readonly kind: 'catalog' | 'street';
  readonly weaponId: string;
}

/** Prices are authored arcade economy values, shared by every branch and receipt. */
const catalogPrices: Record<EquipmentId, number> = {
  sidearm: 180, automatic: 420, scattergun: 320,
  knife: 35, bat: 45, crowbar: 65, baton: 95, hammer: 125, machete: 110, hatchet: 90,
  'service-pistol': 280, 'pocket-pistol': 160, 'heavy-pistol': 450, revolver: 390, 'burst-pistol': 540, 'stun-pistol': 650,
  'micro-smg': 480, 'machine-pistol': 450, 'suppressed-smg': 850, 'drum-smg': 780,
  carbine: 950, 'assault-rifle': 1150, 'burst-rifle': 1250, bullpup: 1350, 'battle-rifle': 1450,
  'sawn-off': 280, 'auto-shotgun': 1150, 'slug-shotgun': 780,
  marksman: 1450, 'scout-rifle': 1750, 'heavy-sniper': 2800,
  lmg: 2200, minigun: 5200, 'rocket-launcher': 3500, flamethrower: 2400,
  grenade: 95, 'impact-grenade': 135, molotov: 55, 'smoke-grenade': 75, flashbang: 95, 'shock-charge': 180,
  medkit: 65, 'armor-kit': 120, 'repair-kit': 85, extinguisher: 90,
};
const streetPrices: Record<StreetWeaponId, number> = {
  kingfisher: 140, coachlight: 260, switchback: 580, 'dead-letter': 850,
  relay: 1250, 'depth-charge': 950, 'roman-candle': 3200, eventide: 6500,
};
const streetAmmo: Record<keyof typeof AMMO, readonly [number, number]> = {
  light: [24, 18], shells: [6, 22], cells: [5, 65], discs: [5, 45],
  rockets: [1, 160], charges: [2, 95], cores: [1, 240],
};

function ammunition(weapon: WeaponDefinition): readonly [number, number] {
  if (weapon.mode === 'melee') return [0, 0];
  // A continuous spray consumes many simulation charges per canister. Pricing
  // each charge as an individual field kit makes a refill cost more than a gun.
  if (weapon.effect === 'extinguish') return [weapon.magazineSize, 30];
  if (weapon.category === 'utility') return [1, weapon.effect === 'armor' ? 60 : weapon.effect === 'repair' ? 35 : weapon.effect === 'heal' ? 25 : 15];
  if (weapon.category === 'throwable') return [3, weapon.id === 'molotov' ? 30 : weapon.id === 'shock-charge' ? 105 : 60];
  if (weapon.id === 'rocket-launcher') return [1, 140];
  if (weapon.id === 'flamethrower') return [50, 55];
  if (weapon.id === 'stun-pistol') return [6, 24];
  if (weapon.category === 'heavy') return [weapon.magazineSize, weapon.id === 'minigun' ? 120 : 85];
  if (weapon.category === 'precision') return [Math.max(5, weapon.magazineSize), weapon.id === 'heavy-sniper' ? 75 : 45];
  if (weapon.category === 'shotgun') return [Math.max(6, weapon.magazineSize), 24];
  if (weapon.category === 'rifle') return [weapon.magazineSize, 36];
  if (weapon.category === 'smg') return [weapon.magazineSize, 25];
  return [Math.max(12, weapon.magazineSize), 16];
}

export const STORE_PRODUCTS: readonly StoreProduct[] = Object.freeze([
  ...WEAPON_CATALOG.map(weapon => {
    const [ammoPack, ammoPrice] = ammunition(weapon);
    return Object.freeze({ id: 'catalog:' + weapon.id, name: weapon.name,
      category: WEAPON_CATEGORIES.find(category => category.id === weapon.category)!.name,
      description: weapon.description, price: catalogPrices[weapon.id], ammoPack, ammoPrice,
      kind: 'catalog' as const, weaponId: weapon.id });
  }),
  ...STREET_IDS.map(id => {
    const weapon = STREET_WEAPONS[id], [ammoPack, ammoPrice] = streetAmmo[WEAPON_AMMO[id]];
    return Object.freeze({ id: 'street:' + id, name: weapon.name, category: 'Street collection',
      description: weapon.description, price: streetPrices[id], ammoPack, ammoPrice,
      kind: 'street' as const, weaponId: id });
  }),
]);
const productsById = new Map(STORE_PRODUCTS.map(product => [product.id, product]));
export function storeProduct(id: string): StoreProduct | undefined { return productsById.get(id); }
