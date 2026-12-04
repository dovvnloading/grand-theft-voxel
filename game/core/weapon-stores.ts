import { AMMO, WEAPONS as STREET_WEAPONS, WEAPON_AMMO, type WeaponId as StreetWeaponId } from '../arsenal';
import { countyOpen } from '../bellwether';
import { weaponReleased } from '../supplies';
import { WEAPONS, type EquipmentId } from '../weapon-catalog';
import { storeProduct, type StoreProduct } from '../weapon-store-stock';
import { WEAPON_STORES, weaponStore, type WeaponStore } from '../weapon-stores';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { combatOwns, hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { holdupServiceReason } from './holdups';
import { clearAnimalInjury } from './animal-injuries';
import type { GameState, WorldDefinition } from './types';

export type StoreAction = 'buy' | 'ammo' | 'fill' | 'equip' | 'armor' | 'health';
export type StoreProductAction = Exclude<StoreAction, 'armor' | 'health'>;
export interface StoreOffer { allowed: boolean; reason: string; price: number; quantity: number; label: string }
export interface StoreAmmo { loaded: number; reserve: number; capacity: number; maxReserve: number }
export interface StorePurchaseResult { ok: boolean; message: string; cost?: number }
export const STORE_REACH = 3.8;

const money = (value: number) => '$' + Math.ceil(value).toLocaleString('en-US');
const denied = (reason: string, label = 'Unavailable', price = 0, quantity = 0): StoreOffer => ({ allowed: false, reason, price, quantity, label });
const interactionPoints = (store: WeaponStore) => [store.position, store.counter];
const restockWording = {
  ammunition: { action: 'Fill magazine & reserve', full: 'Magazine and reserve full.', reserve: 'Reserve', ready: 'Loaded and ready.' },
  supplies: { action: 'Restock all supplies', full: 'Ready and spare supplies fully stocked.', reserve: 'Spare supplies', ready: 'Ready to use.' },
  throwables: { action: 'Restock all throwables', full: 'Ready and spare throwables fully stocked.', reserve: 'Spare throwables', ready: 'Ready to throw.' },
  spray: { action: 'Refill all spray charges', full: 'Spray and refill charges full.', reserve: 'Refill charges', ready: 'Filled and ready.' },
  fuel: { action: 'Refill tank & reserve', full: 'Fuel tank and reserve full.', reserve: 'Fuel reserve', ready: 'Fueled and ready.' },
} as const;
function restockCopy(product: StoreProduct) {
  if (product.kind === 'street') return product.weaponId === 'depth-charge' ? restockWording.throwables : restockWording.ammunition;
  const definition = WEAPONS[product.weaponId as EquipmentId];
  if (definition.effect === 'extinguish') return restockWording.spray;
  if (definition.mode === 'beam') return restockWording.fuel;
  if (definition.category === 'utility') return restockWording.supplies;
  return definition.category === 'throwable' ? restockWording.throwables : restockWording.ammunition;
}
function priced(s: GameState, price: number, quantity: number, label: string): StoreOffer {
  if (!Number.isFinite(s.player.cash)) return denied('Your cash balance is unavailable.', label, price, quantity);
  if (s.player.cash < price)
    return denied(`Not enough cash. You need ${money(price - s.player.cash)} more.`, label, price, quantity);
  return { allowed: true, reason: '', price, quantity, label };
}

export function productOwned(s: GameState, product: StoreProduct): boolean {
  const item = storeProduct(product.id);
  if (!item) return false;
  return item.kind === 'street' ? s.arsenal.owned.includes(item.weaponId as StreetWeaponId)
    : combatOwns(s.combat, item.weaponId as EquipmentId);
}

export function storeAmmo(s: GameState, product: StoreProduct): StoreAmmo {
  const item = storeProduct(product.id);
  if (!item) return { loaded: 0, reserve: 0, capacity: 0, maxReserve: 0 };
  if (item.kind === 'street') {
    const id = item.weaponId as StreetWeaponId, ammo = WEAPON_AMMO[id];
    return { loaded: s.arsenal.loaded[id], reserve: s.arsenal.reserve[ammo], capacity: STREET_WEAPONS[id].capacity, maxReserve: AMMO[ammo].cap };
  }
  const id = item.weaponId as EquipmentId, weapon = WEAPONS[id], ammo = s.combat.ammo[id];
  return { loaded: ammo.magazine, reserve: ammo.reserve, capacity: weapon.magazineSize, maxReserve: weapon.maxReserve };
}

/** A quote and its transaction use the same authored price and finite capacities. */
export function storeOffer(s: GameState, product: StoreProduct, action: StoreProductAction): StoreOffer {
  const item = storeProduct(product.id);
  if (!item || !['buy', 'ammo', 'fill', 'equip'].includes(action)) return denied('That item is not on this counter.');
  const owned = productOwned(s, item);
  if (item.kind === 'street' && !weaponReleased(s, item.weaponId as StreetWeaponId))
    return denied('Earn this street weapon’s clearance through story progress or city contracts. Check the Street Locker for its supply lead.', 'Clearance required', action === 'buy' ? item.price : 0);
  if (action === 'buy') {
    if (owned) return denied('You already own this item. Restock or equip it instead.', 'Owned');
    return priced(s, item.price, 1, 'Purchase & equip');
  }
  if (!owned) return denied('Purchase this item first.', 'Purchase required');
  if (s.safehouse.stowed.some(id => id === item.weaponId)) return denied('This item is in the steel cabinet at Flat 4. Retrieve it before equipping or resupplying.', 'Stored at Flat 4');
  if (action === 'equip') {
    const equipped = item.kind === 'street' ? s.arsenal.equipped === item.weaponId : s.combat.equipped === item.weaponId && s.arsenal.equipped === 'unarmed';
    return equipped ? denied('This item is already equipped.', 'Equipped') : priced(s, 0, 1, 'Equip');
  }
  if (!item.ammoPack) return denied('This item does not use ammunition.', 'No ammunition needed');
  const ammo = storeAmmo(s, item), missingReserve = Math.max(0, ammo.maxReserve - ammo.reserve);
  const quantity = action === 'ammo' ? Math.min(item.ammoPack, missingReserve)
    : missingReserve + Math.max(0, ammo.capacity - ammo.loaded);
  const copy = restockCopy(item);
  if (quantity <= 0) return denied(action === 'ammo' ? `${copy.reserve} full.` : copy.full, action === 'ammo' ? `${copy.reserve} full` : 'Fully stocked');
  const price = Math.max(1, Math.ceil(item.ammoPrice * quantity / item.ammoPack));
  return priced(s, price, quantity, action === 'ammo' ? `Buy ${quantity} ${storeAmmoNoun(item, quantity)}` : copy.action);
}

export function storeAmmoNoun(product: StoreProduct, quantity: number): string {
  if (product.kind === 'street') {
    const ammo = WEAPON_AMMO[product.weaponId as StreetWeaponId];
    return quantity === 1 ? AMMO[ammo].unit : AMMO[ammo].name.toLowerCase();
  }
  const definition = WEAPONS[product.weaponId as EquipmentId];
  if (definition.effect === 'extinguish') return quantity === 1 ? 'spray charge' : 'spray charges';
  if (definition.mode === 'beam') return quantity === 1 ? 'fuel unit' : 'fuel units';
  const plural = (unit: string) => unit + (quantity === 1 ? '' : 's');
  if (definition.effect === 'heal') return plural('medkit');
  if (definition.effect === 'armor') return plural('vest');
  if (definition.effect === 'repair') return plural('repair kit');
  if (definition.category === 'throwable') {
    if (definition.id === 'molotov') return plural('bottle');
    if (definition.id === 'shock-charge') return plural('charge');
    return plural(definition.silhouette === 'canister' ? 'canister' : 'grenade');
  }
  return definition.category === 'utility' ? quantity === 1 ? 'supply' : 'supplies' : plural('round');
}

export function storeServiceOffer(s: GameState, service: 'armor' | 'health'): StoreOffer {
  if (service !== 'armor' && service !== 'health') return denied('That counter service is unavailable.');
  const value = service === 'armor' ? s.combat.armor : s.player.health;
  if (!Number.isFinite(value) || value < 0 || value > 100 || s.player.health <= 0) return denied('Wait until recovery is complete.');
  const quantity = Math.ceil(100 - value);
  if (!quantity) return denied(service === 'armor' ? 'Your armor is already full.' : 'Your health is already full.', service === 'armor' ? 'Armor full' : 'Health full');
  const price = Math.max(1, Math.ceil((100 - value) * (service === 'armor' ? 1.2 : .35)));
  return priced(s, price, quantity, service === 'armor' ? 'Fit full armor' : 'First aid');
}

/** Directions never take ownership of a mission's destination or payment record. */
export function storeRouteReason(s: GameState): string | null {
  if (s.yard || s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete before setting a store route.';
  if (s.racing?.active) return 'Finish or retire from the race before routing to a store.';
  if (s.city.active || !cityCanStart(s) || crimePlayerBusy(s))
    return 'Finish or leave your current assignment before routing to a store. Your current destination is still selected.';
  return null;
}

/** Physical access and encounter ownership are rechecked for every counter action. */
export function storeAccessReason(s: GameState, store: WeaponStore): string | null {
  const holdup = holdupServiceReason(s, `weapon:${store.id}`); if (holdup) return holdup;
  if (store.county && !countyOpen(s)) return 'The county branches open when your county pass is ready.';
  if (s.yard || s.recoveryTimer > 0 || s.player.health <= 0) return 'The counter is unavailable during recovery.';
  if (s.player.vehicleId) return 'Park and approach the counter on foot.';
  if (s.safehouse.inside) return 'Step outside and visit a Brass & Iron branch.';
  if (s.wanted.phase !== 'clear') return 'Lose the police before shopping. The counter is closed during a pursuit.';
  if (s.city.active || !cityCanStart(s) || crimePlayerBusy(s)) return 'Finish or leave your current assignment before shopping.';
  if (hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, 'player', 'stun')) return 'Wait until you are out of danger before shopping.';
  if (!interactionPoints(store).some(point => Math.hypot(s.player.x - point.x, s.player.z - point.z) <= STORE_REACH)) return 'Visit this branch’s counter to make a purchase.';
  return null;
}

/** Returns proximity even when service is refused, so the entrance prompt can explain why. */
export function nearbyWeaponStore(s: GameState, world: WorldDefinition): WeaponStore | undefined {
  if (s.player.vehicleId || s.safehouse.inside || s.yard || s.player.health <= 0 || s.recoveryTimer > 0) return;
  return WEAPON_STORES.find(store => (!store.county || countyOpen(s))
    && interactionPoints(store).some(point => Math.hypot(s.player.x - point.x, s.player.z - point.z) <= STORE_REACH
      && clearFootSegment(s.player, point, world, .12)));
}

function equipPurchase(s: GameState, item: StoreProduct): void {
  Object.assign(s.combat, { equipped: 'unarmed', reloadTimer: 0, reloadWeapon: null, burstRemaining: 0,
    burstWeapon: null, burstTimer: 0, muzzleTimer: 0, actionTimer: 0, attackHeld: false });
  Object.assign(s.arsenal, { equipped: 'unarmed', reloadLeft: 0, emptyTriggerHeld: false, kick: 0, aiming: false });
  s.foot.attackTimer = 0;
  if (item.kind === 'street') s.arsenal.equipped = item.weaponId as StreetWeaponId;
  else s.combat.equipped = item.weaponId as EquipmentId;
}

/** The simulation wrapper owns checkpoint eligibility and capture; refused offers never partly debit cash. */
export function purchaseWeaponStore(s: GameState, storeId: string, productId: string, action: StoreAction): StorePurchaseResult {
  const store = weaponStore(storeId);
  if (!store) return { ok: false, message: 'This branch is unavailable.' };
  const access = storeAccessReason(s, store);
  if (access) return { ok: false, message: access };
  if (action === 'armor' || action === 'health') {
    const offer = storeServiceOffer(s, action);
    if (!offer.allowed) return { ok: false, message: offer.reason };
    s.player.cash -= offer.price;
    if (action === 'armor') s.combat.armor = 100; else { s.player.health = 100; clearAnimalInjury(s); }
    s.arsenal.inventoryRevision++;
    return { ok: true, cost: offer.price, message: `${action === 'armor' ? 'Armor fitted' : 'First aid complete'} · ${money(offer.price)} paid. ${action === 'armor' ? 'Armor' : 'Health'} restored to 100%.` };
  }
  const item = storeProduct(productId);
  if (!item) return { ok: false, message: 'Select an item from the counter.' };
  const offer = storeOffer(s, item, action);
  if (!offer.allowed) return { ok: false, message: offer.reason };
  s.player.cash -= offer.price;
  if (action === 'buy') {
    if (item.kind === 'street') {
      const id = item.weaponId as StreetWeaponId, ammo = WEAPON_AMMO[id];
      s.arsenal.owned.push(id); s.arsenal.loaded[id] = STREET_WEAPONS[id].capacity;
      s.arsenal.reserve[ammo] = Math.min(AMMO[ammo].cap, s.arsenal.reserve[ammo] + item.ammoPack);
    } else {
      const id = item.weaponId as EquipmentId, weapon = WEAPONS[id];
      s.combat.owned.push(id);
      s.combat.ammo[id] = { magazine: weapon.magazineSize, reserve: Math.min(weapon.maxReserve, item.ammoPack) };
    }
    equipPurchase(s, item);
  } else if (action === 'equip') equipPurchase(s, item);
  else if (item.kind === 'street') {
    const id = item.weaponId as StreetWeaponId, ammo = WEAPON_AMMO[id];
    if (action === 'fill') { s.arsenal.loaded[id] = STREET_WEAPONS[id].capacity; s.arsenal.reserve[ammo] = AMMO[ammo].cap; }
    else s.arsenal.reserve[ammo] += offer.quantity;
    if (s.arsenal.equipped === id) s.arsenal.reloadLeft = 0;
  } else {
    const id = item.weaponId as EquipmentId, ammo = s.combat.ammo[id], weapon = WEAPONS[id];
    if (action === 'fill') { ammo.magazine = weapon.magazineSize; ammo.reserve = weapon.maxReserve; }
    else ammo.reserve += offer.quantity;
    if (s.combat.reloadWeapon === id) { s.combat.reloadTimer = 0; s.combat.reloadWeapon = null; }
  }
  s.arsenal.inventoryRevision++;
  const copy = restockCopy(item);
  const message = action === 'buy' ? `${item.name} purchased and equipped. ${item.ammoPack ? copy.ready : 'Ready to use.'}`
    : action === 'equip' ? `${item.name} equipped.`
      : `${item.name} · +${offer.quantity} ${storeAmmoNoun(item, offer.quantity)}. ${action === 'fill' ? copy.full : `${copy.reserve} replenished.`}`;
  return { ok: true, cost: offer.price, message: message + (offer.price ? ` ${money(offer.price)} paid.` : '') };
}
