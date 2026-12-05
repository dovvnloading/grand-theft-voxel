import { CITY_DISTRICTS, districtAt, type CityDistrictId } from './city-content';
import type { GameState, Vec2 } from './core/types';
import { worldClock } from './world-clock';
import { HEIST_BUSY_STAGES } from './heist-types';
import { storyBusy } from './people-like-us';
import { fridayBusy } from './friday-list';
import { TEST_DONE } from './siren-test';
import { surveyActive } from './county-places';
import { worldIncidentJob } from './core/world-incident-types';

export type GridNodeId = CityDistrictId;
export interface PowerNode extends Vec2 {
  id: GridNodeId; district: CityDistrictId; name: string; short: string;
  console: Vec2; capacity: number; demand: number; neighbors: readonly GridNodeId[];
  serves: string; number: string;
}
/** Cabinets occupy clear existing utility verges, never a mission doorway or a traffic lane. */
export const POWER_NODES: readonly PowerNode[] = [
  { id: 'breakwater', district: 'breakwater', name: 'Breakwater', short: 'BW', number: '01', x: -120, z: -70,
    console: { x: -120, z: -67.2 }, capacity: 112, demand: 64, neighbors: ['low-ward', 'switchyard'], serves: 'Dock lamps · cold stores · workshop streets' },
  { id: 'low-ward', district: 'low-ward', name: 'Low Ward', short: 'LW', number: '02', x: -121, z: -230,
    console: { x: -121, z: -227.2 }, capacity: 92, demand: 70, neighbors: ['breakwater', 'municipal-core', 'switchyard'], serves: 'Tenements · clinic streets · Canal Market' },
  { id: 'switchyard', district: 'switchyard', name: 'Switchyard', short: 'SY', number: '03', x: 374, z: -308,
    console: { x: 374, z: -305.2 }, capacity: 138, demand: 76, neighbors: ['breakwater', 'low-ward', 'blackglass'], serves: 'Freight yards · workshops · service roads' },
  { id: 'municipal-core', district: 'municipal-core', name: 'Municipal Core', short: 'MC', number: '04', x: -120, z: -468,
    console: { x: -120, z: -465.2 }, capacity: 116, demand: 57, neighbors: ['low-ward', 'crown-hill', 'blackglass'], serves: 'Civic streets · dispatch blocks · public offices' },
  { id: 'crown-hill', district: 'crown-hill', name: 'Crown Hill', short: 'CH', number: '05', x: -280, z: -626,
    console: { x: -280, z: -623.2 }, capacity: 156, demand: 64, neighbors: ['municipal-core', 'blackglass'], serves: 'Private terraces · formal gardens · Crown offices' },
  { id: 'blackglass', district: 'blackglass', name: 'Blackglass', short: 'BG', number: '06', x: 440, z: -626,
    console: { x: 440, z: -623.2 }, capacity: 110, demand: 85, neighbors: ['switchyard', 'municipal-core', 'crown-hill'], serves: 'Theater lights · late shops · Lantern Court' },
];
export const GRID = Object.freeze({ repairSeconds: 8, serviceSeconds: 210, tripSeconds: 55,
  firstFaultSeconds: 150, faultInterval: 660, historyLimit: 18, repairPay: 120, maxSerial: 100000,
  reach: 3.1, minimumCondition: .3 });
export type GridFeed = 'mains' | 'isolated' | GridNodeId;
export interface GridCircuit {
  feed: GridFeed; condition: number; heat: number; tripRemaining: number; recoveryRemaining: number;
  conserved: boolean; fault: 'wear' | 'impact' | 'overload' | null; rewardEligible: boolean;
}
export interface GridHistory { text: string; at: number; node: GridNodeId }
export interface PowerGridState {
  version: 1; nodes: Record<GridNodeId, GridCircuit>; clock: number; nextFault: number;
  revision: number; serial: number; introduced: boolean; history: GridHistory[];
  repaired: number; earnings: number;
  /** Work is physical and transient; resuming never completes an unattended repair. */
  work?: { node: GridNodeId; progress: number; health: number };
}
export type PowerGridCommand = { type: 'isolate' | 'restore' | 'repair' | 'conserve'; node: GridNodeId }
  | { type: 'route'; node: GridNodeId; source: GridNodeId };
export function powerNode(id: string): PowerNode | undefined { return POWER_NODES.find(node => node.id === id); }
export function freshPowerGrid(): PowerGridState {
  return { version: 1, nodes: Object.fromEntries(POWER_NODES.map(node => [node.id,
    { feed: 'mains', condition: 1, heat: 0, tripRemaining: 0, recoveryRemaining: 0, conserved: false,
      fault: null, rewardEligible: false }])) as Record<GridNodeId, GridCircuit>,
    clock: 0, nextFault: GRID.firstFaultSeconds, revision: 0, serial: 0, introduced: false, history: [], repaired: 0, earnings: 0 };
}
export function snapshotPowerGrid(value: PowerGridState | undefined): PowerGridState {
  const result = structuredClone(value ?? freshPowerGrid()); delete result.work; return result;
}

export interface GridFlow { load: number; capacity: number; demand: number; supply: number; path: GridNodeId[] }
type GridState = Pick<GameState, 'powerGrid'> & Partial<Pick<GameState, 'time'>>;
interface FlowCache { revision: number; second: number; flow: Record<GridNodeId, GridFlow> }
const flowCache = new WeakMap<PowerGridState, FlowCache>();
const fullGrid = freshPowerGrid();
/** Six-node flow solve, cached for every traffic/lighting/perception query in the frame. */
export function gridFlows(s: GridState): Record<GridNodeId, GridFlow> {
  const grid = s.powerGrid ?? fullGrid, second = Math.floor(s.time ?? 0);
  const cached = flowCache.get(grid);
  if (cached && cached.revision === grid.revision && cached.second === second) return cached.flow;
  const night = worldClock(second).darkness;
  const flow = Object.fromEntries(POWER_NODES.map(node => [node.id, { load: 0,
    capacity: Math.round(node.capacity * (.72 + .28 * grid.nodes[node.id].condition)),
    demand: Math.round(node.demand * (.84 + .16 * night) * (grid.nodes[node.id].conserved ? .44 : 1)),
    supply: 0, path: [] as GridNodeId[] }])) as Record<GridNodeId, GridFlow>;
  for (const node of POWER_NODES) {
    const path: GridNodeId[] = [], visited = new Set<GridNodeId>();
    let id = node.id, live = false;
    while (!visited.has(id)) {
      visited.add(id); path.push(id);
      const circuit = grid.nodes[id];
      if (!circuit || circuit.feed === 'isolated' || circuit.tripRemaining > 0) break;
      if (circuit.feed === 'mains') { live = circuit.condition >= GRID.minimumCondition; break; }
      id = circuit.feed;
    }
    if (!live) continue;
    flow[node.id].path = path;
    for (const upstream of path) flow[upstream].load += flow[node.id].demand;
  }
  for (const node of POWER_NODES) {
    const value = flow[node.id];
    if (!value.path.length) continue;
    const ratio = Math.min(...value.path.map(id => flow[id].capacity / Math.max(1, flow[id].load)));
    value.supply = ratio < .995 ? Math.max(.28, Math.min(.78, ratio * .72)) : 1;
    if (grid.nodes[node.id].conserved) value.supply = Math.min(value.supply, .48);
  }
  flowCache.set(grid, { revision: grid.revision, second, flow }); return flow;
}
export function invalidateGrid(grid: PowerGridState): void { flowCache.delete(grid); }
export function gridSupplyAt(s: GridState, x: number, z: number): number {
  if (!s.powerGrid) return 1;
  const district = districtAt(x, z); return district ? gridFlows(s)[district.id].supply : 1;
}
/** Shared by the fault director and cabinet controls: free roam never
 * overrides an accepted job or a scripted handoff. */
export function gridActivityReason(s: GameState): string | null {
  if (!s.mission.completed && !s.city.freeRoam) return 'Finish the opening job before working on the grid.';
  if (s.partner?.status === 'downed' || s.partner?.status === 'reviving')
    return 'Help your partner before working on the grid.';
  const regional = s.regional;
  if (!s.mission.completed && s.mission.stage !== 'offer' && s.mission.stage !== 'complete'
    || !s.campaign.stage.endsWith('_offer') && s.campaign.stage !== 'complete'
    || storyBusy(s) || fridayBusy(s)
    || s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE
    || ['seized', 'escape', 'return'].includes(s.campaign.courtesy)
    || s.highWater && s.highWater.beat !== 'done'
    || regional && regional.beat !== 'done'
    || regional?.act && regional.act.beat !== 'preparation'
    || regional?.storm || regional?.finale || regional?.pendingStatement
    || regional?.cargo || regional?.memorial?.active || regional?.stormPrep?.active || s.yard)
    return 'Finish the current story job before working on the grid.';
  if (s.rampage?.active || s.industrial?.active || s.racing?.active || s.rare?.active || s.businesses?.active
    || s.city.active || s.night.active || s.sideJob.active || s.rail?.ride || s.county.ride || s.county.work
    || !['available', 'growers', 'buyer'].includes(s.county.stage) || surveyActive(s.county.survey)
    || HEIST_BUSY_STAGES.includes(s.heist.stage) || s.armored.bags.length > 0
    || s.armored.run && s.armored.run.phase !== 'route' || s.classifiedVisit
    || s.holdups.active || s.holdups.pending || s.trafficLaw?.stop || worldIncidentJob(s.worldIncidents?.scene)
    || s.crime.scenes.some(scene => scene.phase !== 'resolved' && (scene.engaged || scene.assisted
      || scene.reportTime !== null || scene.playerTarget && scene.discovered)))
    return 'Finish the current activity before working on the grid.';
  return null;
}
export function gridAccessReason(s: GameState, id: GridNodeId): string | null {
  const node = powerNode(id); if (!node) return 'Unknown utility circuit.';
  if (s.player.health <= 0 || s.recoveryTimer > 0) return 'Recover before operating the cabinet.';
  const activity = gridActivityReason(s); if (activity) return activity;
  if (s.venue || s.safehouse.inside || s.lottery.vacation.trip || s.player.swimming || s.rail?.ride)
    return 'Visit the street cabinet to change this circuit.';
  if (s.player.vehicleId) return 'Park nearby and step out at the cabinet.';
  if (Math.hypot(s.player.x - node.console.x, s.player.z - node.console.z) > GRID.reach)
    return 'Visit this district’s cabinet to operate its switches.';
  return null;
}
export function gridNodeView(s: GameState, id: string) {
  const node = powerNode(id) ?? POWER_NODES[0], grid = s.powerGrid ?? fullGrid;
  const circuit = grid.nodes[node.id], flow = gridFlows(s)[node.id];
  const source = circuit.feed === 'mains' ? node.id : circuit.feed === 'isolated' ? null : circuit.feed;
  const ratio = flow.load / Math.max(1, flow.capacity);
  const restoration = [circuit.recoveryRemaining,
    circuit.feed !== 'isolated' && circuit.condition >= GRID.minimumCondition ? circuit.tripRemaining : 0].filter(seconds => seconds > 0);
  return { ...node, ...flow, status: flow.supply < .1 ? 'blackout' as const : flow.supply < .9 ? 'brownout' as const : 'online' as const,
    condition: circuit.condition, integrity: circuit.condition, heat: circuit.heat, source,
    sourceLabel: circuit.feed === 'mains' ? 'Local mains' : source ? `${powerNode(source)?.name} tie line` : 'Manually isolated',
    mode: circuit.tripRemaining > 0 ? 'tripped' : circuit.feed === 'isolated' ? 'isolated' : circuit.conserved ? 'essential' : circuit.feed === 'mains' ? 'local' : 'borrowed',
    isolated: circuit.feed === 'isolated', conserved: circuit.conserved,
    overloadSeconds: ratio > 1 ? Math.max(0, (1 - circuit.heat) / Math.max(.015, (ratio - 1) * .13)) : 0,
    recoverySeconds: restoration.length ? Math.min(...restoration) : 0,
    repairProgress: grid.work?.node === node.id ? grid.work.progress : 0,
    fault: circuit.fault, accessReason: gridAccessReason(s, node.id) };
}
export function gridOverview(s: GameState) {
  const flow = gridFlows(s), values = Object.values(flow), grid = s.powerGrid ?? fullGrid;
  const online = values.filter(value => value.supply >= .9).length, blackout = values.filter(value => value.supply < .1).length;
  return { powered: 6 - blackout, online, brownout: 6 - online - blackout, blackout,
    capacity: POWER_NODES.reduce((total, node) => total + (grid.nodes[node.id].feed === 'mains' && flow[node.id].supply > 0 ? flow[node.id].capacity : 0), 0),
    load: values.reduce((total, value) => total + value.demand, 0), history: grid.history, repaired: grid.repaired, earnings: grid.earnings };
}
export function gridRoutePreview(s: GameState, receiver: GridNodeId, source: GridNodeId): { safe: boolean; detail: string } {
  const node = powerNode(receiver);
  if (!node?.neighbors.includes(source)) return { safe: false, detail: 'No physical tie line connects these cabinets.' };
  const grid = snapshotPowerGrid(s.powerGrid); grid.nodes[receiver].feed = source; grid.nodes[receiver].tripRemaining = 0;
  const flow = gridFlows({ powerGrid: grid, time: s.time }), target = flow[receiver];
  if (!target.path.length) return { safe: false, detail: 'No live source, or this connection would close a loop. Choose another feed.' };
  const overloaded = target.path.filter(id => flow[id].load > flow[id].capacity);
  return overloaded.length ? { safe: false, detail: `${overloaded.map(id => powerNode(id)!.name).join(' / ')} would overload. Shed demand there first, or accept a timed brownout and trip.` }
    : { safe: true, detail: `Live reserve available · ${flow[source].load} / ${flow[source].capacity} load at ${powerNode(source)!.name}.` };
}
export const POWER_GRID_OBSTACLES = POWER_NODES.map(node => ({ id: `power-grid-${node.id}`, x: node.x, z: node.z,
  width: 3.6, depth: 2.4, height: 2.3, kind: 'utility' as const, color: 0x424c5d }));
export const powerDistrictBounds = CITY_DISTRICTS.map(district => district.bounds);
