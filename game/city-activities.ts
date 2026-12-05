import { DISTRICT_SHIFTS } from './regions/shifts';
import type { RegionId } from './regions/atlas';
import { REGIONS } from './regions/world';
import { CITY_LANDMARKS, type CityDistrictId } from './city-content';
import type { Vec2 } from './core/types';

export type CityContractKind = 'courier' | 'taxi' | 'circuit' | 'salvage';
export interface CityStop { position: Vec2; label: string; onFoot?: boolean }
export interface CityContract {
  id: string; title: string; kind: CityContractKind; districtId: CityDistrictId | RegionId;
  contact: string; description: string; start: Vec2; stops: readonly CityStop[];
  timeLimit: number; payout: number; bonus: number; bonusRule: 'clean' | 'fast';
}

const place = (id: string): Vec2 => {
  const landmark = CITY_LANDMARKS.find(item => item.id === id);
  if (!landmark) throw new Error(`Missing city landmark: ${id}`);
  return { ...landmark.position };
};
const stop = (id: string, onFoot = false): CityStop => {
  const landmark = CITY_LANDMARKS.find(item => item.id === id)!;
  return { position: place(id), label: landmark.name, onFoot };
};
const gate = (x: number, z: number, label: string): CityStop => ({ position: { x, z }, label });

/** These are optional street jobs, not replacements for authored campaign chapters. */
export const CITY_CONTRACTS: readonly CityContract[] = [
  {
    id: 'dock-prescriptions', title: 'Last Ferry Medicine', kind: 'courier', districtId: 'breakwater', contact: 'Ferry dispatcher',
    description: 'The clinic shipment missed the day truck. Get the sealed cases across town before the night desk closes.',
    start: place('ferry-terminal'), stops: [stop('low-ward-clinic')], timeLimit: 115, payout: 220, bonus: 70, bonusRule: 'clean',
  },
  {
    id: 'saltline-run', title: 'Salt on the Invoice', kind: 'courier', districtId: 'breakwater', contact: 'Brine night foreman',
    description: 'A ship cannot sail on a promise. Carry the repair docket through the freight exchange and municipal dispatch.',
    start: place('ship-repair'), stops: [stop('freight-exchange'), stop('dispatch-archive')], timeLimit: 190, payout: 380, bonus: 90, bonusRule: 'clean',
  },
  {
    id: 'last-orders', title: 'After the Market', kind: 'taxi', districtId: 'low-ward', contact: 'Market night crew',
    description: 'Two exhausted stallholders, two stops. Take the first home to Sutter Court, then bring the cook to Mercer.',
    start: place('canal-market'), stops: [stop('sutter-court'), stop('mercer-diner')], timeLimit: 150, payout: 250, bonus: 70, bonusRule: 'clean',
  },
  {
    id: 'tenants-tools', title: 'Borrowed Tools', kind: 'salvage', districtId: 'low-ward', contact: 'Ward repair collective',
    description: 'The tenants left a tool chest at Sutter Court. Collect it on foot and bring it back to the memorial repair crew.',
    start: place('long-night-memorial'), stops: [stop('sutter-court', true), stop('long-night-memorial', true)], timeLimit: 210, payout: 240, bonus: 60, bonusRule: 'fast',
  },
  {
    id: 'linehaul', title: 'Last Load Out', kind: 'courier', districtId: 'switchyard', contact: 'Exchange loader',
    description: 'Deliver the dock manifest to Brine, then the signed originals to Crown Title. Keep the load intact.',
    start: place('freight-exchange'), stops: [stop('ship-repair'), stop('title-office')], timeLimit: 210, payout: 430, bonus: 100, bonusRule: 'clean',
  },
  {
    id: 'scrap-recovery', title: 'Nothing Wasted', kind: 'salvage', districtId: 'switchyard', contact: 'Quinn weighbridge',
    description: 'Union Garage has set aside a rebuildable alternator. Leave the car to collect it, then return to the scrapworks scale.',
    start: place('scrapworks'), stops: [stop('union-garage', true), stop('scrapworks', true)], timeLimit: 190, payout: 260, bonus: 70, bonusRule: 'fast',
  },
  {
    id: 'civic-circuit', title: 'The Night Bus Loop', kind: 'circuit', districtId: 'municipal-core', contact: 'Off-duty bus mechanic',
    description: 'A clean lap around the municipal blocks. Pass every gate in order; shortcuts do not count.',
    start: place('civic-hall'), stops: [gate(-240, -480, 'West steps'), gate(-240, -560, 'North service road'), gate(80, -560, 'Radio north'), gate(80, -400, 'South bus lane'), gate(-240, -400, 'Archive turn'), stop('civic-hall')],
    timeLimit: 105, payout: 320, bonus: 100, bonusRule: 'fast',
  },
  {
    id: 'night-transmission', title: 'The Late Show', kind: 'taxi', districtId: 'municipal-core', contact: 'Community radio producer',
    description: 'The midnight host needs a record from Blue Hour, then a lift to Lantern Court. Stop properly at both doors.',
    start: place('vesper-radio'), stops: [stop('blue-hour-arcade'), stop('lantern-court')], timeLimit: 165, payout: 310, bonus: 80, bonusRule: 'clean',
  },
  {
    id: 'highwater-fare', title: 'Down to the Water', kind: 'taxi', districtId: 'crown-hill', contact: 'Gardens attendant',
    description: 'An office worker needs papers from Crown Development, then the last south ferry. The meter is your problem.',
    start: place('highwater-gardens'), stops: [stop('crown-headquarters'), stop('ferry-terminal')], timeLimit: 210, payout: 390, bonus: 100, bonusRule: 'clean',
  },
  {
    id: 'paper-trail', title: 'Carbon Copies', kind: 'salvage', districtId: 'crown-hill', contact: 'Title office courier',
    description: 'Pick up a box of public duplicate records from the dispatch counter and return it to Crown Title. Both handoffs are on foot.',
    start: place('title-office'), stops: [stop('dispatch-archive', true), stop('title-office', true)], timeLimit: 240, payout: 330, bonus: 90, bonusRule: 'fast',
  },
  {
    id: 'blackglass-circuit', title: 'Neon After Hours', kind: 'circuit', districtId: 'blackglass', contact: 'Palace projectionist',
    description: 'Run the Blackglass perimeter beneath the marquees. Six gates and a finish back at the Palace forecourt.',
    start: place('blackglass-palace'), stops: [gate(240, -560, 'Palace approach'), gate(240, -720, 'North neon'), gate(560, -720, 'Lantern north'), gate(560, -400, 'East avenue'), gate(160, -400, 'West theater road'), gate(160, -560, 'Palace west'), stop('blackglass-palace')],
    timeLimit: 145, payout: 410, bonus: 120, bonusRule: 'fast',
  },
  {
    id: 'all-city', title: 'All City, One Night', kind: 'circuit', districtId: 'blackglass', contact: 'Blue Hour regular',
    description: 'A long route through all six districts: Crown Hill, the civic blocks, Low Ward, the working waterfront and Switchyard.',
    start: place('blue-hour-arcade'), stops: [gate(400, -560, 'Blackglass'), gate(80, -640, 'Crown Hill'), gate(-320, -480, 'Municipal Core'), gate(-320, -240, 'Low Ward'), gate(-240, 80, 'Breakwater west'), gate(480, 80, 'East slips'), gate(480, -320, 'Switchyard'), stop('blue-hour-arcade')],
    timeLimit: 270, payout: 800, bonus: 200, bonusRule: 'fast',
  },
];

export interface CityService {
  id: string; title: string; kind: 'repair' | 'clinic'; position: Vec2; districtId: CityDistrictId; price: number;
}
export const CITY_SERVICES: readonly CityService[] = [
  { id: 'union-repair', title: 'Union Garage', kind: 'repair', position: place('union-garage'), districtId: 'switchyard', price: 65 },
  { id: 'brine-repair', title: 'Brine Motor Service', kind: 'repair', position: { x: 440, z: 86 }, districtId: 'breakwater', price: 65 },
  { id: 'blackglass-repair', title: 'Blue Hour Service Bay', kind: 'repair', position: { x: 440, z: -474 }, districtId: 'blackglass', price: 80 },
  { id: 'ward-first-aid', title: 'Low Ward Clinic', kind: 'clinic', position: place('low-ward-clinic'), districtId: 'low-ward', price: 30 },
  { id: 'civic-first-aid', title: 'Municipal Night Aid', kind: 'clinic', position: { x: -200, z: -474 }, districtId: 'municipal-core', price: 30 },
  { id: 'gardens-first-aid', title: 'Highwater First Aid', kind: 'clinic', position: { x: -350, z: -575 }, districtId: 'crown-hill', price: 40 },
];

export interface CityFind { id: string; title: string; description: string; position: Vec2; districtId: CityDistrictId; amount: number }
const find = (id: string, site: string, title: string, description: string, amount = 60): CityFind => {
  const landmark = CITY_LANDMARKS.find(item => item.id === site)!;
  return { id, title, description, position: { x: landmark.position.x - 3, z: landmark.position.z - 3 }, districtId: landmark.districtId, amount };
};
/** Small, authored street finds reward leaving the vehicle and learning the city. */
export const CITY_FINDS: readonly CityFind[] = [
  find('ferry-token', 'ferry-terminal', 'The Last Return', 'A brass return token, dated the night of the flood. A collector at the terminal pays for it.'),
  find('brine-ledger', 'ship-repair', 'Salt-Stained Ledger', 'A discarded repair ledger still carries the yard stamp. The foreman pays to have it back.'),
  find('ward-photo', 'long-night-memorial', 'Before the Water', 'A photograph of the old street, rescued from a damaged donation box.'),
  find('sutter-radio', 'sutter-court', 'Kitchen Radio', 'A repairable transistor radio. The neighborhood salvage fund buys useful parts.'),
  find('union-badge', 'union-garage', 'Union Brass', 'A lost mechanic badge found beneath a workbench outside the garage.'),
  find('freight-tin', 'freight-exchange', 'Night Shift Tin', 'A forgotten petty-cash tin. Dispatch records the return and pays a finder fee.'),
  find('archive-tape', 'dispatch-archive', 'Dispatch Tape', 'A duplicate training tape with a handwritten date. The archive pays for its return.'),
  find('radio-reel', 'vesper-radio', 'Local Voices', 'A station reel left with the recycling. The host is glad someone noticed.'),
  find('garden-key', 'highwater-gardens', 'Service Gate Key', 'A tagged brass key under the public noticeboard. The caretaker pays a small reward.'),
  find('title-stamp', 'title-office', 'Office Seal', 'A missing duplicate stamp turned up outside the mail entrance.'),
  find('palace-poster', 'blackglass-palace', 'Last Picture Show', 'An intact opening-night poster rolled behind the box-office shutter.'),
  find('lantern-record', 'lantern-court', 'B-Side', 'A scarce local single in a rain-soaked clearance crate. Blue Hour will buy it.'),
];

export const CITY_JOB_LIMIT = 1000;
export const ALL_CONTRACTS = [...CITY_CONTRACTS,...DISTRICT_SHIFTS];
export function contractsForStage(stage:number):readonly CityContract[]{return stage>0?ALL_CONTRACTS.filter(job=>REGIONS.findIndex(r=>r.id===job.districtId)<stage):CITY_CONTRACTS;}
export const cityContract = (id: string | null | undefined): CityContract | undefined => ALL_CONTRACTS.find(contract => contract.id === id);

/** The curbside position of the person who signs out the work. */
export function cityContactPoint(job: CityContract): Vec2 {
  return { x: job.start.x + 1.8, z: job.start.z - 1.8 };
}
