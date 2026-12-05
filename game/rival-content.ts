import { CRIME_GANGS, crimeGang } from './city-crime-content';
import { FENCE } from './armored';
import type { CityDistrictId } from './city-content';
import type { Vec2 } from './core/types';
import type { RivalCaptain, RivalMethod } from './rival-types';

export const RIVAL_LIMITS = Object.freeze({ archive: 18, history: 30, scars: 3, intel: 6,
  operationIntel: 2, recovery: 180, operationCooldown: 240, suppression: 600, payout: 2600,
  generations: 999_999, records: 999_999 });
export const RIVAL_RANKS = ['Collector', 'Enforcer', 'Lieutenant', 'Captain'] as const;
export const RIVAL_METHODS: Record<RivalMethod, { title: string; detail: string }> = {
  firearm: { title: 'Keeps cover', detail: 'Returns armed, uses physical cover and keeps a shooting distance.' },
  melee: { title: 'Watches your hands', detail: 'Returns with a quicker counter and a shorter recovery between punches. Dodge or circle them.' },
  vehicle: { title: 'Watches the road', detail: 'Sidesteps an approaching car when a clear pavement route exists.' },
  reported: { title: 'Leaves at the siren', detail: 'Starts escaping as soon as a reported incident brings a response.' },
};
export interface RivalMeetingSite { gangId: string; district: CityDistrictId; name: string; at: Vec2 }
/** Public street-edge addresses, validated against physical clearance before a mark is accepted. */
export const RIVAL_MEETINGS: readonly RivalMeetingSite[] = [
  { gangId: 'hookline', district: 'breakwater', name: 'Hookline · West Quay collection', at: { x: -310, z: 40 } },
  { gangId: 'velvet-ledger', district: 'blackglass', name: 'Velvet Ledger · Theatre Row collection', at: { x: 330, z: -600 } },
  { gangId: 'spur-dogs', district: 'switchyard', name: 'Spur Dogs · East Freight collection', at: { x: 490, z: -280 } },
  { gangId: 'gilt-security', district: 'crown-hill', name: 'Gilt Security · Terrace Road collection', at: { x: -230, z: -680 } },
  { gangId: 'after-hours', district: 'municipal-core', name: 'After-Hours · Records Lane collection', at: { x: -310, z: -440 } },
  { gangId: 'cutwater', district: 'low-ward', name: 'Cutwater · Canal Street collection', at: { x: -150, z: -200 } },
];
export const RIVAL_FENCE = { name: FENCE.name, place: FENCE.place, at: { ...FENCE.drop } };
export const RIVAL_EXPOSE = { name: 'Community Radio', place: 'Vesper Community Radio · public letter slot', at: { x: 40, z: -495 } };
export const rivalMeeting = (gangId: string) => RIVAL_MEETINGS.find(site => site.gangId === gangId);
const NAMES: Record<string, readonly [string, string][]> = {
  hookline: [['Rafe Kells', 'The Dues Man'], ['Marta Sloane', 'Low Tide'], ['Evan Pike', 'Two Shifts']],
  'velvet-ledger': [['Nico Voss', 'Last Call'], ['Celia Marris', 'The Guest List'], ['Leon Vale', 'Soft Voice']],
  'spur-dogs': [['Dax Mercer', 'Scrap King'], ['Ruth Senn', 'Cold Start'], ['Cal Baines', 'The Spare']],
  'gilt-security': [['Vera Holt', 'Terms Apply'], ['Otis Dane', 'The Clause'], ['Milo Rusk', 'Final Notice']],
  'after-hours': [['Edwin Cross', 'Overtime'], ['Anita Greer', 'The Receipt'], ['Harlan Vick', 'No Record']],
  cutwater: [['Kit Bellamy', 'Loose Change'], ['Tessa Quill', 'The Favor'], ['Joel Wick', 'Quick Hands']],
};
const SUCCESSOR_FIRST = ['Sal', 'Erin', 'Vince', 'Lena', 'Oscar', 'Rosa', 'Dean', 'Noelle', 'Isaac', 'Mavis', 'Felix', 'Bess', 'Anton', 'Sylvie', 'Gus', 'Mina'] as const;
const SUCCESSOR_LAST = ['Dray', 'Finch', 'Carver', 'Renn', 'Harker', 'Ash', 'Bishop', 'Sayer', 'Doyle', 'Marsh', 'Graves', 'Hale', 'Pell', 'Frost', 'Wells', 'Wren'] as const;
/** A successor is a new identity, never a resurrection of a defeated actor. */
export function newRivalCaptain(gangId: string, generation: number, seed: number): RivalCaptain {
  const names = NAMES[gangId] ?? NAMES.cutwater, roster = CRIME_GANGS.findIndex(gang => gang.id === gangId);
  const pick = (Math.abs(seed % names.length) + Math.max(0, roster) + generation) % names.length;
  const [baseName, epithet] = names[pick];
  const successor = generation - names.length;
  const first = SUCCESSOR_FIRST[(Math.max(0, successor) + seed % 16 + Math.max(0, roster) * 3) % 16];
  const last = SUCCESSOR_LAST[(Math.floor(Math.max(0, successor) / 16) + Math.max(0, roster) * 2 + Math.floor(seed / 16) % 16) % 16];
  const name = successor >= 0 ? `${first} ${last}${successor >= 256 ? ` · ${Math.floor(successor / 256) + 1}` : ''}` : baseName;
  return { id: `${gangId}-${generation}`, gangId, name, epithet, generation,
    discovered: false, encounters: 0, wins: 0, defeats: 0, rank: 0, grudge: 0, method: null, scars: [],
    lastMemory: generation ? 'A new collector has taken the empty chair.' : `${crimeGang(gangId)?.crew ?? 'The crew'} keeps its names off the books.`,
    recoverUntil: 0, status: 'active' };
}
