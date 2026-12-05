import { AMMO, ammoQuantity, WEAPONS } from '../arsenal';
import { offerName, siteOffer, supplyAmmo, SUPPLY_SITES, type SupplySite } from '../supplies';
import { clearFootSegment } from './foot-navigation';
import { commitInventory, equipWeapon } from './weapons';
import type { GameState, WorldDefinition } from './types';

type PickupNotice = (text: string, isWeapon: boolean) => void;
function inReach(s: GameState, site: SupplySite, world: WorldDefinition, radius: number): boolean {
  return Math.hypot(s.player.x - site.x, s.player.z - site.z) <= radius && clearFootSegment(s.player, site, world, .12);
}
export function nearbyLocker(s: GameState, world: WorldDefinition): SupplySite | undefined {
  if (s.player.vehicleId || s.player.health <= 0 || s.recoveryTimer > 0) return;
  return SUPPLY_SITES.find(site => site.kind === 'locker' && inReach(s, site, world, 2.8) && siteOffer(s, site));
}
export function lockerPrompt(s: GameState, site: SupplySite): string {
  const offer = siteOffer(s, site), ammo = supplyAmmo(site);
  if (offer === 'ammo' && s.arsenal.reserve[ammo] >= AMMO[ammo].cap) return AMMO[ammo].name + ' · reserve full';
  return offer === 'weapon' ? 'Claim ' + offerName(s, site) : 'Draw ' + ammoQuantity(ammo, 1);
}
function collect(s: GameState, site: SupplySite, notify: PickupNotice): void {
  const offer = siteOffer(s, site), a = s.arsenal;
  if (offer === 'weapon' && site.kind !== 'ammo') {
    const first = !a.owned.length;
    a.owned.push(site.weapon);
    a.loaded[site.weapon] = site.issue;
    // The first find is drawn at once, through the same path that holsters a catalog weapon.
    if (first) equipWeapon(s, site.weapon);
    if (site.kind === 'locker') a.restockAt[site.id] = s.time + site.refill.interval;
    commitInventory(s);
    notify(`${WEAPONS[site.weapon].name} · ${site.issue} loaded. ${first ? 'Equipped.' : 'Added to your locker.'}`, true);
  } else if (offer === 'ammo' && site.kind !== 'case') {
    const ammo = supplyAmmo(site), stock = a.partialPacks[site.id] ?? site.refill.amount;
    const amount = Math.min(stock, AMMO[ammo].cap - a.reserve[ammo]);
    if (amount <= 0) return;
    a.reserve[ammo] += amount;
    if (amount < stock) a.partialPacks[site.id] = stock - amount;
    else {
      delete a.partialPacks[site.id];
      a.restockAt[site.id] = s.time + site.refill.interval;
    }
    commitInventory(s);
    notify(`+${ammoQuantity(ammo, amount)} · ${a.reserve[ammo]}/${AMMO[ammo].cap} in reserve.`, false);
  }
}
export function claimNearbyLocker(s: GameState, world: WorldDefinition, notify: PickupNotice): boolean {
  const site = nearbyLocker(s, world);
  if (!site) return false;
  collect(s, site, notify);
  return true;
}
export function stepSupplies(s: GameState, world: WorldDefinition, notify: PickupNotice): void {
  for (const site of SUPPLY_SITES) {
    const due = s.arsenal.restockAt[site.id];
    if (due !== undefined) {
      if (s.time >= due && Math.hypot(s.player.x - site.x, s.player.z - site.z) > 28) {
        delete s.arsenal.restockAt[site.id];
        commitInventory(s);
      }
      continue;
    }
    if (!s.player.vehicleId && s.player.health > 0 && site.kind !== 'locker' &&
      Math.abs(s.player.x - site.x) <= 1.65 && Math.abs(s.player.z - site.z) <= 1.65 &&
      siteOffer(s, site) && inReach(s, site, world, 1.65)) collect(s, site, notify);
  }
}
