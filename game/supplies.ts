import { AMMO, ammoQuantity, WEAPONS, WEAPON_AMMO, type AmmoId, type WeaponId } from './arsenal';
import { districtAt } from './city-content';
import type { GameState, Vec2 } from './core/types';

type SupplyPoint = Vec2 & { id: string; place: string };
type Refill = { amount: number; interval: number };
export type SupplySite = SupplyPoint & (
  | { kind: 'case'; weapon: WeaponId; issue: number }
  | { kind: 'locker'; weapon: WeaponId; issue: number; refill: Refill }
  | { kind: 'ammo'; ammo: AmmoId; refill: Refill }
);

const looseCase = (weapon: WeaponId, place: string, x: number, z: number, issue: number): SupplySite =>
  ({ id: weapon, kind: 'case', weapon, place, x, z, issue });
const locker = (weapon: WeaponId, place: string, x: number, z: number, issue: number, interval: number): SupplySite =>
  ({ id: weapon, kind: 'locker', weapon, place, x, z, issue, refill: { amount: 1, interval } });
const tin = (id: string, ammo: AmmoId, place: string, x: number, z: number, amount: number, interval: number): SupplySite =>
  ({ id, kind: 'ammo', ammo, place, x, z, refill: { amount, interval } });

/** Each case has an address. Restricted weapons and their replenishments share a controlled locker. */
export const SUPPLY_SITES: readonly SupplySite[] = [
  looseCase('kingfisher', 'Harbor Master tow pull-off', -87, 92, 9),
  looseCase('coachlight', 'Sutter Court east stairwell', 52, -357, 2),
  looseCase('switchback', 'Grand Palace stage door', 310, -593, 18),
  looseCase('dead-letter', 'Union Garage workbench', 181, -275, 4),
  looseCase('relay', 'Vesper Radio equipment annex', 24, -506, 3),
  locker('depth-charge', 'Brine Ship Repair stores', 424, 46, 1, 300),
  locker('roman-candle', 'Quinn Scrapworks bonded store', 506, -208, 1, 420),
  locker('eventide', 'Crown Development project locker', -175, -675, 1, 600),
  tin('tow-stores', 'light', 'Harbor Master loading steps', -89, 99, 18, 120),
  tin('mercer-stores', 'light', 'Mercer Diner service lot', 27, 52, 12, 120),
  tin('canal-stores', 'light', 'Canal Street Market loading bay', -26, -192, 18, 120),
  tin('archive-stores', 'light', 'Dispatch Archive motor pool', -389, -433, 18, 120),
  tin('lantern-stores', 'light', 'Lantern Court delivery entrance', 507, -666, 24, 150),
  tin('ferry-stores', 'shells', 'South Ferry baggage apron', -375, 54, 6, 150),
  tin('sutter-stores', 'shells', 'Sutter Court service yard', 28, -333, 4, 150),
  tin('title-stores', 'shells', 'Crown Title receiving bay', 67, -677, 6, 150),
  tin('exchange-stores', 'discs', 'Freight Exchange machine shop', 376, -354, 5, 210),
  tin('arcade-stores', 'discs', 'Blue Hour service door', 423, -510, 4, 210),
  tin('radio-stores', 'cells', 'Vesper Radio equipment stores', 28, -493, 4, 210),
  tin('crown-stores', 'cells', 'Crown Development service bay', -212, -653, 5, 210),
];
export const WEAPON_SITES = Object.fromEntries(SUPPLY_SITES.filter(s => s.kind !== 'ammo').map(s => [s.weapon, s])) as Record<WeaponId, Exclude<SupplySite, { kind: 'ammo' }>>;

const gates = {
  street: { contracts: 0, milestone: 'opening', story: '' },
  contact: { contracts: 2, milestone: 'prologue', story: 'Finish the prologue' },
  workshop: { contracts: 4, milestone: 'workshop', story: 'Finish Outstanding Balance' },
  bonded: { contracts: 6, milestone: 'extraction', story: 'Finish Everybody Eats' },
  project: { contracts: 9, milestone: 'extraction', story: 'Finish Everybody Eats' },
} as const;
const access: Record<WeaponId, keyof typeof gates> = {
  kingfisher: 'street', coachlight: 'street', switchback: 'contact', 'dead-letter': 'contact',
  relay: 'workshop', 'depth-charge': 'workshop', 'roman-candle': 'bonded', eventide: 'project',
};
type SupplyProgress = Pick<GameState, 'mission' | 'campaign' | 'city'>;
function distinctJobs(s: SupplyProgress): number {
  return Object.values(s.city.completed).filter(count => count > 0).length;
}
export function weaponReleased(s: SupplyProgress, id: WeaponId): boolean {
  const gate = gates[access[id]];
  if (!gate.contracts) return true;
  if (id === 'eventide' && s.city.found.length < 3) return false;
  if (!s.city.freeRoam && (gate.milestone === 'prologue' && s.mission.completed ||
    gate.milestone === 'workshop' && s.campaign.m01Complete || gate.milestone === 'extraction' && s.campaign.m03Complete)) return true;
  return distinctJobs(s) >= gate.contracts;
}
function accessLead(s: GameState, id: WeaponId): string {
  const gate = gates[access[id]], jobs = distinctJobs(s);
  const contracts = `${gate.contracts} different city contracts (${Math.min(jobs, gate.contracts)}/${gate.contracts})`;
  const requirement = (s.city.freeRoam ? 'Complete ' : gate.story + ' or complete ') + contracts + '.';
  return id === 'eventide' ? `${requirement} Also recover 3 city records (${Math.min(3, s.city.found.length)}/3).` : requirement;
}
export function supplyAmmo(site: SupplySite): AmmoId {
  return site.kind === 'ammo' ? site.ammo : WEAPON_AMMO[site.weapon];
}
export function siteOffer(s: GameState, site: SupplySite): 'weapon' | 'ammo' | undefined {
  if (site.kind === 'ammo') {
    if (site.ammo !== 'light' && site.ammo !== 'shells' && !s.arsenal.owned.some(id => WEAPON_AMMO[id] === site.ammo)) return;
  } else {
    if (!weaponReleased(s, site.weapon)) return;
    if (!s.arsenal.owned.includes(site.weapon)) return 'weapon';
    if (site.kind === 'case') return;
  }
  if (s.arsenal.restockAt[site.id] === undefined) return 'ammo';
}
export function supplyAddress(site: SupplySite): string {
  return site.place + ' · ' + districtAt(site.x, site.z)!.name;
}
export function supplyLead(s: GameState, id: WeaponId): { text: string; site?: SupplySite } {
  if (!s.arsenal.owned.includes(id)) {
    if (!weaponReleased(s, id)) return { text: accessLead(s, id) };
    const site = WEAPON_SITES[id];
    return { site, text: (site.kind === 'locker' ? 'Claim at ' : 'Find on foot at ') + supplyAddress(site) + '.' };
  }
  const ammo = WEAPON_AMMO[id];
  if (s.arsenal.reserve[ammo] === AMMO[ammo].cap) return { text: AMMO[ammo].name + ' reserve is full.' };
  const sites = SUPPLY_SITES.filter(site => site.kind !== 'case' && supplyAmmo(site) === ammo);
  const distance = (site: SupplySite) => Math.hypot(s.player.x - site.x, s.player.z - site.z);
  const ready = sites.filter(site => siteOffer(s, site) === 'ammo').sort((a, b) => distance(a) - distance(b))[0];
  if (ready && ready.kind !== 'case') {
    const amount = s.arsenal.partialPacks[ready.id] ?? ready.refill.amount;
    return { site: ready, text: `${ammoQuantity(ammo, amount)} · ${supplyAddress(ready)} (${Math.round(distance(ready))} m).` };
  }
  const next = sites.filter(site => s.arsenal.restockAt[site.id] !== undefined).sort((a, b) => s.arsenal.restockAt[a.id] - s.arsenal.restockAt[b.id])[0];
  if (!next) return { text: 'Resupply requires clearance at ' + WEAPON_SITES[id].place + '.' };
  const seconds = Math.ceil(Math.max(0, s.arsenal.restockAt[next.id] - s.time));
  return { text: seconds ? `${next.place} resupplies in ${Math.floor(seconds / 60)}m ${seconds % 60}s of play.` : `Leave the area and return to ${next.place} for resupply.` };
}
export function offerName(s: GameState, site: SupplySite): string {
  return site.kind !== 'ammo' && !s.arsenal.owned.includes(site.weapon) ? WEAPONS[site.weapon].name : AMMO[supplyAmmo(site)].name;
}
