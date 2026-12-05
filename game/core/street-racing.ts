import { STREET_RACES, STREET_RIVALS, racingLine, streetRaceDefinition } from '../street-racing-content';
import { worldClock } from '../world-clock';
import { regionalMorning } from '../regions/chapter';
import { activeProtagonist } from '../protagonists';
import { vehicleSpec, resolveVehicleModel } from '../vehicle-catalog';
import { worldCollisionIndex, clearIndexedRouteSegment } from '../navigation';
import type { StreetRaceDefinition, StreetRaceHooks, StreetRaceMeet, StreetRaceResult, StreetRaceRival, StreetRaceRun, StreetRaceView, StreetRacingProgress, StreetRacingState } from '../street-racing-types';
import type { GameEvent, GameInput, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { clearFootSegment } from './foot-navigation';
import { buildTrafficPath, sampleTrafficPath, trafficAngle, type TrafficPath } from './traffic-routing';
import { senseTraffic, trafficManeuverClear } from './traffic-perception';
import { vehicleContact, vehicleBounds, vehicleObstacleContact } from './vehicle-footprint';
import { streetLineOfSight } from './street-senses';
import { ensureTrafficDriver, provokeTrafficDriver } from './traffic-personality';

const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));
const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const carFor = (s: GameState): VehicleState | undefined => s.vehicles.find(car => car.id === s.player.vehicleId);
const position = (s: GameState): Vec2 => carFor(s) ?? s.player;
const idle = (): GameInput => ({ throttle: 0, steer: 0, brake: 1, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false });
const PREFIX = 'street-race-';
const START_GRACE = 6, MEET_LIFETIME = 165, RESULT_LIFETIME = 14, MAX_PURSUIT = 18;

/** Fixed schedules consume a private stream, never the campaign or traffic RNG. */
export function createStreetRacing(seed: number): StreetRacingState {
  const rng = (seed ^ 0x4e494748) >>> 0;
  return { version: 1, rng, eligibleTime: 0, cooldown: 90 + rng % 91, serial: 0, known: [],
    reputation: 0, grudges: {}, bannedUntil: 0, starts: 0, wins: 0, cleanFinishes: 0, totalEarned: 0,
    records: {}, lastResult: null, entry: null, meet: null, active: null, departures: [] };
}
export function snapshotStreetRacing(racing: StreetRacingProgress): StreetRacingProgress {
  return { version: 1, rng: racing.rng, eligibleTime: racing.eligibleTime, cooldown: racing.cooldown,
    serial: racing.serial, known: [...racing.known], reputation: racing.reputation,
    grudges: { ...racing.grudges }, bannedUntil: racing.bannedUntil, starts: racing.starts,
    wins: racing.wins, cleanFinishes: racing.cleanFinishes, totalEarned: racing.totalEarned,
    records: Object.fromEntries(Object.entries(racing.records).map(([id, record]) => [id, { ...record }])),
    lastResult: racing.lastResult && { ...racing.lastResult }, entry: racing.entry && { ...racing.entry } };
}
/** Reload settles the committed entry, without resurrecting cars, attackers or a payout. */
export function restoreStreetRacing(progress?: StreetRacingProgress, seed = 1998): StreetRacingState {
  const racing = { ...createStreetRacing(seed), ...(progress ? snapshotStreetRacing(progress) : {}) };
  if (racing.entry) {
    const entry = racing.entry, def = streetRaceDefinition(entry.raceId);
    racing.lastResult = { raceId: entry.raceId, title: def?.title ?? 'Street race', place: 0, time: 0,
      payout: 0, buyIn: entry.buyIn, cleanBonus: 0, penalty: 0, reputationDelta: 0,
      outcome: 'interrupted', reason: 'The entry was already paid. Leaving the shift forfeited the stake; the meet has dispersed.', clean: false };
    racing.entry = null; racing.cooldown = Math.max(racing.cooldown, 360);
  }
  return racing;
}
function roll(racing: StreetRacingState): number {
  racing.rng = (Math.imul(racing.rng, 1664525) + 1013904223) >>> 0;
  return racing.rng / 4294967296;
}
export function streetRaceBusy(s: GameState): boolean { return !!s.racing?.active && s.racing.active.phase !== 'finished'; }
function available(s: GameState): boolean {
  if (!s.city.freeRoam && (s.regional?.storm || regionalMorning(s.regional))) return false;
  return activeProtagonist(s) === 'mara' && !s.racing.active && !s.safehouse.inside && !s.county.ride
    && !s.yard && !s.rare.active && !s.night.active && !s.city.active && !s.businesses.active
    && !crimePlayerBusy(s) && s.recoveryTimer <= 0 && s.player.health > 0 && s.wanted.phase === 'clear' && cityCanStart(s);
}
function bark(s: GameState, h: StreetRaceHooks, key: string, variation = 0, force = false): void {
  const run = s.racing.active;
  if (run && !force && s.time < run.barkAfter) return;
  const line = racingLine(key, variation); if (!line) return;
  if (run) run.barkAfter = s.time + (line.priority >= 4 ? 3 : 5.5);
  h.emit('dialogue', key, { speaker: line.speaker, text: line.text, ref: line.id, x: position(s).x, z: position(s).z });
}
function progressOnly(s: GameState): void {
  if (s.checkpoint) s.checkpoint.racing = snapshotStreetRacing(s.racing);
}
function checkpoint(s: GameState, h: StreetRaceHooks): void {
  progressOnly(s); h.capture(); h.emit('mission', 'racing_checkpoint');
}
function gridPoint(def: StreetRaceDefinition, slot: number): Vec2 {
  const fx = Math.sin(def.heading), fz = -Math.cos(def.heading), rx = -fz, rz = fx;
  // A staggered single-file grid leaves oncoming traffic a real escape lane.
  const behind = 4 + slot * 7.5, side = 2.35;
  return { x: def.start.x - fx * behind + rx * side, z: def.start.z - fz * behind + rz * side };
}
function routeClear(def: StreetRaceDefinition, w: WorldDefinition): boolean {
  const index = worldCollisionIndex(w);
  return def.route.length >= 4 && def.route.every((p, i) => clearIndexedRouteSegment(p, def.route[(i + 1) % def.route.length], w, index, 1.35));
}
function createMeet(s: GameState, def: StreetRaceDefinition, h: StreetRaceHooks): StreetRaceMeet | null {
  const ids: string[] = [], token = Math.floor(s.racing.eligibleTime * 1000).toString(36);
  for (let i = 0; i < STREET_RIVALS.length; i++) {
    const rival = STREET_RIVALS[i], id = `${PREFIX}${s.racing.serial + 1}-${token}-${rival.id}`;
    const car = h.spawn({ id, modelId: rival.modelId, context: { source: 'event', tag: 'street-circuit' }, position: gridPoint(def, i), heading: def.heading });
    if (!car) { s.vehicles = s.vehicles.filter(v => !ids.includes(v.id)); return null; }
    car.color = rival.color; car.driver = 'racer'; car.route = def.route.map(point); car.workLights = true; ids.push(car.id);
  }
  return { raceId: def.id, expires: s.racing.eligibleTime + MEET_LIFETIME, discovered: false, vehicleIds: ids, confirmUntil: 0 };
}
function protectedCars(s: GameState): Set<string> {
  const cp = s.checkpoint;
  const saved = cp ? [cp.vehicle, cp.targetVehicle, cp.deliveryVehicle, cp.companionVehicle, cp.cityVehicle,
    cp.businessVehicle, cp.businessServiceVehicle, cp.storyVehicle, cp.sideVehicle, cp.freightTruck,
    ...(cp.protagonistVehicles ?? []), ...(cp.campaignVehicles ?? [])] : [];
  return new Set([s.player.vehicleId, s.safehouse.garage?.id, cp?.safehouse?.garage?.id,
    ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId),
    ...Object.values(cp?.protagonists?.poses ?? {}).map(pose => pose.vehicleId), ...saved.map(car => car?.id),
  ].filter((id): id is string => !!id));
}
function releaseCars(s: GameState, ids: readonly string[], def: StreetRaceDefinition): void {
  const released: string[] = [], owned = protectedCars(s);
  for (const car of s.vehicles) {
    if (!ids.includes(car.id)) continue;
    car.workLights = false;
    if (owned.has(car.id) || car.driver !== 'racer' && (car.driver !== null || car.role !== 'mission' || car.health > 0 && !car.damage?.burning)) continue;
    if (car.health > 0 && !car.damage?.burning) {
      car.driver = 'traffic'; car.role = 'traffic'; car.route = def.route.map(point); car.routeIndex = 0; car.traffic = undefined;
    } else { car.driver = null; car.role = 'traffic'; }
    // The queued ID plus traffic role retain director ownership even if an explosion clears the driver profile.
    ensureTrafficDriver(s, car).raceDeparture = true;
    released.push(car.id);
  }
  if (released.length) s.racing.departures.push({ vehicleIds: released, until: s.time + 75 });
}
function dismissMeet(s: GameState): void {
  const meet = s.racing.meet, def = meet && streetRaceDefinition(meet.raceId);
  if (meet && def) releaseCars(s, meet.vehicleIds, def);
  s.racing.meet = null;
}
/** Acquisition transfers ownership immediately, even if entry and exit happen between simulation ticks. */
export function claimStreetRaceVehicle(s: GameState, vehicleId: string): void {
  if (!s.racing) return;
  for (const departure of s.racing.departures) departure.vehicleIds = departure.vehicleIds.filter(id => id !== vehicleId);
  s.racing.departures = s.racing.departures.filter(departure => departure.vehicleIds.length);
}
function cleanupDepartures(s: GameState): void {
  const at = position(s), owned = protectedCars(s);
  for (const departure of s.racing.departures) {
    departure.vehicleIds = departure.vehicleIds.filter(id => {
      const car = s.vehicles.find(v => v.id === id);
      const departing = car && (car.role === 'traffic' && car.driver === 'traffic' && car.traffic?.raceDeparture === true
        // Fire evacuates drivers and changes traffic to parked; the queued ID still belongs to the director.
        || (car.role === 'traffic' || car.role === 'parked') && car.driver === null && (car.health <= 0 || car.damage?.burning));
      return !owned.has(id) && (!car || departing);
    });
    if (s.time < departure.until) continue;
    const removed = departure.vehicleIds.filter(id => { const car = s.vehicles.find(v => v.id === id); return !car || distance(car, at) > 140; });
    s.vehicles = s.vehicles.filter(v => !removed.includes(v.id));
    departure.vehicleIds = departure.vehicleIds.filter(id => !removed.includes(id));
  }
  s.racing.departures = s.racing.departures.filter(departure => departure.vehicleIds.length);
}
function nearbyMeet(s: GameState, w: WorldDefinition): { meet: StreetRaceMeet; def: StreetRaceDefinition } | null {
  const meet = s.racing.meet, def = meet && streetRaceDefinition(meet.raceId);
  if (!meet || !def || !meet.discovered || !available(s) || !worldClock(s.time).night
    || distance(position(s), def.meet) > 34 || !clearFootSegment(position(s), def.meet, w, .1)) return null;
  return { meet, def };
}
function carProblem(car: VehicleState | undefined): string | null {
  if (!car) return 'Bring a car to the starting line';
  if (car.id.startsWith(PREFIX)) return 'The crew will not take an entry in a stolen rival car';
  if (car.health < 45 || car.damage?.burning || car.damage?.exploded) return 'Repair your car before risking the entry';
  const model = resolveVehicleModel(car), spec = vehicleSpec(car);
  const roadBody = ['hatchback', 'sedan', 'wagon', 'coupe', 'fastback', 'convertible', 'pickup', 'suv', 'van', 'buggy', 'limousine'].includes(model.visual.body);
  const service = ['motorcycle', 'commercial', 'transit', 'utility', 'police', 'fire', 'medical', 'rescue', 'tactical', 'military'].includes(model.category);
  if (!roadBody || service || model.availability.emergency || spec.length > 6.7 || spec.width > 2.65 || spec.topSpeed < 21)
    return 'Bring a road car: no service rigs or heavy vehicles';
  if (Math.abs(car.speed) > 1.5) return 'Stop beside the grid to talk stakes';
  return null;
}
export function streetRacePrompt(s: GameState, w: WorldDefinition): string | null {
  const run = s.racing?.active;
  if (run && run.phase !== 'finished') return !s.player.vehicleId && run.phase !== 'escape' ? 'Return to your entered car; the race clock is running' : null;
  const site = nearbyMeet(s, w); if (!site) return null;
  if (s.racing.bannedUntil > s.racing.eligibleTime) return 'The crew refuses your entry while the ban is active';
  const problem = carProblem(carFor(s)); if (problem) return problem;
  if (s.racing.serial >= 10000) return 'The street-racing record is full';
  if (s.player.cash < site.def.buyIn) return `${site.def.title} · bring $${site.def.buyIn} for the pot`;
  return site.meet.confirmUntil > s.time ? `Confirm entry · $${site.def.buyIn} stake · 1st $${site.def.purse[0]} · no refund if you leave`
    : `Hear the stakes · ${site.def.title} · $${site.def.buyIn} entry`;
}
function playerGridClear(s: GameState, car: VehicleState, p: Vec2, heading: number, w: WorldDefinition): boolean {
  const pose = { ...car, ...p, heading }, bounds = vehicleBounds(pose, .2);
  if (bounds.minX < w.bounds.minX || bounds.maxX > w.bounds.maxX || bounds.minZ < w.bounds.minZ || bounds.maxZ > w.bounds.maxZ) return false;
  return worldCollisionIndex(w).query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ).every(box => !vehicleObstacleContact(pose, box, .2))
    && s.vehicles.every(other => other === car || !vehicleContact(pose, other, .3))
    && s.peds.every(p => p.mode === 'riding' || p.health <= 0 || distance(p, pose) > 4)
    && s.crowd.every(p => p.health <= 0 || distance(p, pose) > 4);
}
export function interactStreetRace(s: GameState, w: WorldDefinition, h: StreetRaceHooks): boolean {
  const site = nearbyMeet(s, w); if (!site) return false;
  const { def, meet } = site, car = carFor(s); if (!car) return false;
  if (s.racing.bannedUntil > s.racing.eligibleTime) { bark(s, h, 'racing_banned', 0, true); return true; }
  const problem = carProblem(car);
  if (problem || s.player.cash < def.buyIn || s.racing.serial >= 10000) {
    h.emit('mission', 'racing_blocked', { text: problem ?? (s.racing.serial >= 10000 ? 'The street-racing record is full.' : `Entry costs $${def.buyIn}. Your cash stays with you.`) }); return true;
  }
  if (meet.confirmUntil <= s.time) {
    meet.confirmUntil = s.time + 12;
    h.emit('mission', 'racing_terms', { ref: def.id, text: `${def.title}: ${def.laps} lap${def.laps === 1 ? '' : 's'}, four cars. $${def.buyIn} entry; returns $${def.purse.join(' / $')} by place. Every marker in order. Ramming adds time; weapons forfeit the pot. Use again to enter.` }); return true;
  }
  const grid = gridPoint(def, 3);
  if (!playerGridClear(s, car, grid, def.heading, w)) { h.emit('mission', 'racing_grid_blocked', { text: 'The back of the grid is blocked. Give the traffic room and try again.' }); return true; }
  if (meet.vehicleIds.length !== STREET_RIVALS.length || meet.vehicleIds.some((id, i) => !s.vehicles.some(v => v.id === id
    && v.driver === 'racer' && v.health >= 45 && !v.damage?.burning && distance(v, gridPoint(def, i)) < 6 && Math.abs(trafficAngle(v.heading, def.heading)) < .8))) {
    h.emit('mission', 'racing_grid_blocked', { text: 'One of the cars cannot run. The crew is calling it off; no entry was charged.' });
    dismissMeet(s); s.racing.cooldown = 360; progressOnly(s); return true;
  }
  const racing = s.racing; racing.serial++; racing.starts++;
  const record = racing.records[def.id] ??= { starts: 0, wins: 0, bestTime: 0, lastPlace: 0 }; record.starts++;
  s.player.cash -= def.buyIn; racing.entry = { raceId: def.id, serial: racing.serial, buyIn: def.buyIn, vehicleId: car.id }; racing.lastResult = null;
  Object.assign(car, grid, { heading: def.heading, vx: 0, vz: 0, speed: 0, steering: 0, previous: { ...grid, heading: def.heading } });
  s.player.x = car.x; s.player.z = car.z; s.player.heading = car.heading;
  const run: StreetRaceRun = {
    raceId: def.id, serial: racing.serial, phase: 'countdown', vehicleId: car.id, elapsed: 0, countdown: START_GRACE,
    gate: 1, lap: 1, passed: 0, place: 4, rivals: STREET_RIVALS.map((rival, i) => ({
      id: rival.id, vehicleId: meet.vehicleIds[i], gate: 1, lap: 1, passed: 0, finishTime: null, retired: false,
      anger: Math.min(.44, racing.grudges[rival.id] ?? 0), provokedAt: -100, collisionAfter: 0,
      attackUntil: 0, attackAfter: s.time + START_GRACE + 4, pace: rival.pace, lastProgressAt: 0,
    })), penalty: 0, infractions: 0, dirty: 0, violence: false, offCourseTime: 0, wrongWay: false,
    warning: null, escapeTime: 0, result: null, cleanPasses: 0, lastPlace: 4, lastAhead: STREET_RIVALS.map(rival => rival.id), barkAfter: 0,
    lastProgressAt: 0, leaveTime: 0, courseWarningAt: 0, lastCountdown: 4, playerStart: grid,
    acceptedAt: s.time, playerFinishTime: null, settledAt: null, cruiseSpeed: clamp(vehicleSpec(car).topSpeed * .78, 19, 29),
  };
  racing.active = run; racing.meet = null;
  for (const rival of run.rivals) {
    const rivalCar = s.vehicles.find(v => v.id === rival.vehicleId)!;
    rivalCar.driver = 'racer'; rivalCar.workLights = true; rivalCar.vx = rivalCar.vz = rivalCar.speed = 0;
    rivalCar.stuckTimer = 0; rivalCar.reverseTimer = 0; motions.delete(rivalCar);
  }
  checkpoint(s, h);
  h.emit('mission', 'racing_entered', { ref: def.id, text: `${def.title} · $${def.buyIn} in the pot. Hold for the lights.`, value: -def.buyIn });
  bark(s, h, racing.grudges.switch || racing.grudges.dime || racing.grudges.fuse ? 'racing_forgiven' : 'racing_grid', 0, true);
  return true;
}
/** The opening hold applies pedals only. E and on-foot movement remain available. */
export function streetRacePlayerInput(s: GameState, input: GameInput): GameInput {
  const run = s.racing?.active;
  return run?.phase === 'countdown' && s.player.vehicleId === run.vehicleId ? { ...input, throttle: 0, steer: 0, brake: 1, handbrake: true } : input;
}
function leg(def: StreetRaceDefinition, gate: number) {
  const to = def.route[gate], from = def.route[(gate + def.route.length - 1) % def.route.length];
  const dx = to.x - from.x, dz = to.z - from.z;
  return { from, to, dx, dz, length: Math.hypot(dx, dz) };
}
function projection(p: Vec2, from: Vec2, to: Vec2): { t: number; gap: number } {
  const dx = to.x - from.x, dz = to.z - from.z, length2 = dx * dx + dz * dz;
  const t = length2 ? clamp(((p.x - from.x) * dx + (p.z - from.z) * dz) / length2, 0, 1) : 0;
  return { t, gap: Math.hypot(p.x - from.x - dx * t, p.z - from.z - dz * t) };
}
/** Swept in the correct travel direction; proximity at load cannot score a gate. */
/** Lateral offset of each gate post from the checkpoint point; the renderer
 * draws the posts here, and scoring accepts any car whose body reaches between them. */
export const GATE_POST_OFFSET = 6.15;
function crossesGate(car: VehicleState, def: StreetRaceDefinition, gate: number, dt: number): boolean {
  const segment = leg(def, gate), dx = car.x - car.previous.x, dz = car.z - car.previous.z;
  if (Math.hypot(dx, dz) > Math.max(5, vehicleSpec(car).topSpeed * dt * 1.7 + 1)) return false;
  // A gate is the line between its posts, square to the leg that arrives there. It is awarded only for a swept crossing from the
  // approach side to the exit side, for player and rivals alike; approaching it,
  // idling near it or backing over it never counts.
  const length = Math.max(1e-6, segment.length), nx = segment.dx / length, nz = segment.dz / length;
  const before = (car.previous.x - segment.to.x) * nx + (car.previous.z - segment.to.z) * nz;
  const after = (car.x - segment.to.x) * nx + (car.z - segment.to.z) * nz;
  if (!(before < 0 && after >= 0)) return false;
  const t = before / (before - after);
  const lateral = (car.previous.x + dx * t - segment.to.x) * -nz + (car.previous.z + dz * t - segment.to.z) * nx;
  return Math.abs(lateral) <= GATE_POST_OFFSET + vehicleSpec(car).width / 2;
}
function advanceGate(participant: Pick<StreetRaceRival, 'gate' | 'lap' | 'passed' | 'lastProgressAt'>, def: StreetRaceDefinition, elapsed: number): void {
  participant.passed++; participant.gate = (participant.gate + 1) % def.route.length;
  participant.lap = Math.min(def.laps, Math.floor(participant.passed / def.route.length) + 1); participant.lastProgressAt = elapsed;
}
function totalLength(def: StreetRaceDefinition): number { return def.route.reduce((sum, _, i) => sum + leg(def, i).length, 0); }
function progressDistance(def: StreetRaceDefinition, p: { passed: number; gate: number }, car: Vec2 | undefined): number {
  const n = def.route.length, fullLaps = Math.floor(p.passed / n); let result = fullLaps * totalLength(def);
  for (let i = 0; i < p.passed % n; i++) result += leg(def, (i + 1) % n).length;
  if (car && p.passed < n * def.laps) { const segment = leg(def, p.gate); result += projection(car, segment.from, segment.to).t * segment.length; }
  return Math.min(result, totalLength(def) * def.laps);
}
function standings(s: GameState, def: StreetRaceDefinition, run: StreetRaceRun): StreetRaceView['standings'] {
  const playerCar = s.vehicles.find(v => v.id === run.vehicleId);
  const racers = [{ id: 'player', name: 'Mara Venn', player: true, finished: run.playerFinishTime !== null,
    retired: !!run.result && !['won', 'placed', 'lost'].includes(run.result.outcome), anger: 0,
    time: run.playerFinishTime === null ? Infinity : run.playerFinishTime + run.penalty,
    distance: progressDistance(def, run, playerCar), tie: 3 },
  ...run.rivals.map((rival, index) => ({ id: rival.id, name: STREET_RIVALS.find(r => r.id === rival.id)?.name ?? rival.id,
    player: false, finished: rival.finishTime !== null, retired: rival.retired, anger: rival.anger,
    time: rival.finishTime ?? Infinity, distance: progressDistance(def, rival, s.vehicles.find(v => v.id === rival.vehicleId)), tie: index }))];
  racers.sort((a, b) => Number(a.retired) - Number(b.retired) || (a.finished || b.finished
    ? a.time - b.time || b.distance - a.distance || a.tie - b.tie : b.distance - a.distance || a.tie - b.tie));
  return racers.map(({ time: _time, distance: _distance, tie: _tie, ...racer }, index) => ({ ...racer, place: index + 1 }));
}
function finish(s: GameState, def: StreetRaceDefinition, h: StreetRaceHooks, outcome: StreetRaceResult['outcome'], reason: string, escape = false): void {
  const racing = s.racing, run = racing.active; if (!run || run.result) return;
  const placed = outcome === 'won' || outcome === 'placed' || outcome === 'lost';
  const place = placed ? standings(s, def, run).find(p => p.player)!.place : 0;
  const clean = placed && run.dirty < .28 && run.infractions === 0 && !run.violence;
  const cleanBonus = clean ? Math.round(def.buyIn * .2) : 0, awarded = placed ? def.purse[place - 1] + cleanBonus : 0;
  const reputationDelta = run.violence ? -18 : outcome === 'disqualified' ? -8 : placed ? clean ? 4 + (place === 1 ? 3 : 0) : -2 : -1;
  const paid = h.reward(`race_pay_${run.serial}`, awarded);
  const result: StreetRaceResult = { raceId: def.id, title: def.title, place,
    time: (run.playerFinishTime ?? run.elapsed) + run.penalty, payout: paid ? awarded : 0, buyIn: def.buyIn,
    cleanBonus: paid ? cleanBonus : 0, penalty: run.penalty, reputationDelta,
    outcome: placed ? place === 1 ? 'won' : place <= 3 ? 'placed' : 'lost' : outcome, reason, clean };
  run.result = result; run.settledAt = s.time; run.phase = escape ? 'escape' : 'finished'; run.escapeTime = 0;
  racing.lastResult = { ...result }; racing.entry = null; racing.reputation = clamp(racing.reputation + reputationDelta, -100, 100);
  racing.cooldown = 360 + roll(racing) * 240;
  const record = racing.records[def.id];
  if (record) { record.lastPlace = place; if (placed && (!record.bestTime || result.time < record.bestTime)) record.bestTime = result.time; if (place === 1 && paid) record.wins++; }
  if (paid) { racing.totalEarned += awarded; if (place === 1) racing.wins++; if (clean) racing.cleanFinishes++; if (placed) s.stats.completedJobs++; }
  for (const rival of run.rivals) { const prior = racing.grudges[rival.id] ?? 0; racing.grudges[rival.id] = clamp(clean ? prior - .2 : Math.max(prior, rival.anger * .8), 0, 1); }
  if (run.violence) racing.bannedUntil = Math.max(racing.bannedUntil, racing.eligibleTime + 900);
  else if (outcome === 'disqualified') racing.bannedUntil = Math.max(racing.bannedUntil, racing.eligibleTime + 300);
  checkpoint(s, h);
  h.emit('mission', 'racing_result', { ref: def.id, value: result.payout,
    text: `${def.title} · ${place ? `${place}/4 · ${result.time.toFixed(2)}s · $${result.payout} returned${cleanBonus ? ` (includes $${cleanBonus} clean bonus)` : ''}` : reason} · entry $${def.buyIn}.` });
  const finishLine = placed ? place === 1 ? 'racing_win' : place <= 3 ? 'racing_podium' : 'racing_loss'
    : outcome === 'disqualified' ? 'racing_disqualified' : /withdrew|left your entered car/i.test(reason) ? 'racing_abandoned' : null;
  if (!run.violence && finishLine) bark(s, h, finishLine, 0, true);
  if (result.cleanBonus > 0) bark(s, h, 'racing_clean_bonus', 0, true);
}
function endRun(s: GameState): void {
  const run = s.racing.active, def = run && streetRaceDefinition(run.raceId);
  if (run && def) releaseCars(s, run.rivals.map(r => r.vehicleId), def); s.racing.active = null;
}
export function abortStreetRace(s: GameState, _w: WorldDefinition, h: StreetRaceHooks, reason = 'You withdrew. The paid entry stays in the pot.'): boolean {
  const run = s.racing?.active; if (!run) return false; const def = streetRaceDefinition(run.raceId);
  if (def && !run.result) finish(s, def, h, 'retired', reason); endRun(s); progressOnly(s); return true;
}
function reactReleasedCrew(s: GameState, ids: readonly string[], at: Vec2, weapon = false): void {
  const target = carFor(s);
  for (let i = 0; i < ids.length; i++) {
    const car = s.vehicles.find(v => v.id === ids[i]);
    if (!car || car.driver !== 'traffic' || car.role !== 'traffic' || car.health <= 0 || car.damage?.burning) continue;
    const driver = ensureTrafficDriver(s, car), rival = STREET_RIVALS[i];
    driver.profile.temper = rival.temper; driver.profile.courage = rival.courage;
    // Brave drivers answer a vehicle threat; everybody disperses when the player is on foot.
    const answer = !!target && (!weapon || rival.courage >= .8);
    if (weapon && answer) driver.anger = .5;
    provokeTrafficDriver(s, car, { kind: answer ? 'collision' : 'weapon', offenderId: target?.id ?? 'player', severity: .9, at });
  }
}
function violenceLine(s: GameState, h: StreetRaceHooks, at: Vec2, bystander: boolean, gun: boolean): void {
  const ids = s.racing.active?.rivals.map(r => r.vehicleId) ?? s.racing.meet?.vehicleIds ?? [];
  const candidates = ids.flatMap(id => {
    const car = s.vehicles.find(v => v.id === id);
    const variant = id.endsWith('-dime') ? 0 : id.endsWith('-fuse') ? 1 : -1;
    return car && car.health > 0 && !car.damage?.burning && !car.damage?.exploded && car.driver === 'racer' && variant >= 0 && (variant !== 1 || gun)
      ? [{ variant, gap: distance(car, at) }] : [];
  }).sort((a, b) => (bystander ? a.variant - b.variant : a.gap - b.gap));
  if (candidates.length) bark(s, h, 'racing_violence', candidates[0].variant, true);
  else bark(s, h, 'racing_violence', 2, true);
}
const meetContacts = new WeakMap<StreetRaceMeet, { severity: number; count: number; after: number }>();
function meetCollision(s: GameState, a: VehicleState, b: VehicleState, nx: number, nz: number, closing: number, h: StreetRaceHooks): void {
  const meet = s.racing.meet;
  if (!meet || closing < 3.4 || a.id !== s.player.vehicleId && b.id !== s.player.vehicleId) return;
  const player = a.id === s.player.vehicleId ? a : b, victim = player === a ? b : a;
  if (!meet.vehicleIds.includes(victim.id)) return;
  const intoA = Math.max(0, -(a.vx * nx + a.vz * nz)), intoB = Math.max(0, b.vx * nx + b.vz * nz);
  const own = player === a ? intoA : intoB, theirs = victim === a ? intoA : intoB;
  if (own < 1.5 || own < theirs * 1.15 + .5) return;
  const contact = meetContacts.get(meet) ?? { severity: 0, count: 0, after: 0 };
  if (s.time < contact.after) return;
  contact.severity += clamp((closing - 3) / 13, .08, 1); contact.count++; contact.after = s.time + 1.8; meetContacts.set(meet, contact);
  const index = meet.vehicleIds.indexOf(victim.id), rival = STREET_RIVALS[index];
  s.racing.grudges[rival.id] = Math.min(1, (s.racing.grudges[rival.id] ?? 0) + contact.severity * .25);
  if (contact.severity < 1 && contact.count < 3) {
    bark(s, h, 'racing_contact', index, true);
    h.emit('mission', 'racing_meet_warning', { text: 'The crew is still on the grid. Give them room before somebody takes it personally.' }); progressOnly(s); return;
  }
  const ids = [...meet.vehicleIds]; s.racing.reputation = Math.max(-100, s.racing.reputation - 6);
  s.racing.bannedUntil = Math.max(s.racing.bannedUntil, s.racing.eligibleTime + 300); s.racing.cooldown = 360;
  bark(s, h, 'racing_dirty', index, true); dismissMeet(s);
  reactReleasedCrew(s, ids, player);
  if (closing >= 12) h.reportCrime(1, player);
  h.emit('mission', 'racing_meet_cancelled', { text: 'You broke up the meet. The crew refuses another entry and the hotheads are coming after your car.' }); checkpoint(s, h);
}
/** Incoming contact determines blame; rival-initiated contact cannot feed its own anger. */
export function streetRaceCollision(s: GameState, a: VehicleState, b: VehicleState, nx: number, nz: number, closing: number, h: StreetRaceHooks): void {
  const run = s.racing?.active;
  if (!run && s.racing?.meet) { meetCollision(s, a, b, nx, nz, closing, h); return; }
  if (!run || run.result || closing < 3.4 || (a.id !== run.vehicleId && b.id !== run.vehicleId)) return;
  const player = a.id === run.vehicleId ? a : b, victim = player === a ? b : a;
  const rival = run.rivals.find(r => r.vehicleId === victim.id);
  if (!rival || s.time < rival.collisionAfter || s.time < rival.attackUntil || s.player.vehicleId !== run.vehicleId) return;
  const intoA = Math.max(0, -(a.vx * nx + a.vz * nz)), intoB = Math.max(0, b.vx * nx + b.vz * nz);
  const playerInto = player === a ? intoA : intoB, rivalInto = victim === a ? intoA : intoB;
  if (playerInto < 1.5 || playerInto < rivalInto * 1.15 + .5) return;
  rival.collisionAfter = s.time + 1.5;
  const definition = STREET_RIVALS.find(r => r.id === rival.id)!, severity = clamp((closing - 3) / 13, .08, 1), prior = rival.anger;
  rival.anger = clamp(rival.anger + severity * (.5 + definition.temper * .7), 0, 1); rival.provokedAt = s.time; run.dirty += severity;
  if (closing >= 10 || run.dirty > 1.25 && closing > 6) {
    run.penalty += 3; run.infractions++; run.warning = `Deliberate contact · +3s · ${run.infractions}/3 strikes`;
    h.emit('mission', 'racing_penalty', { text: run.warning, value: 3 });
  } else run.warning = rival.anger >= .5 ? 'The crew is losing patience. Give them room.' : 'Contact warning. Racing room earns respect.';
  bark(s, h, rival.anger >= .68 ? 'racing_dirty' : rival.anger >= .42 && rival.id === 'fuse' ? 'racing_warning' : 'racing_contact', STREET_RIVALS.findIndex(r => r.id === rival.id), prior < .68 && rival.anger >= .68);
  s.racing.grudges[rival.id] = Math.max(s.racing.grudges[rival.id] ?? 0, rival.anger * .75); progressOnly(s);
  if (run.infractions >= 3 || run.dirty >= 2.8) finish(s, streetRaceDefinition(run.raceId)!, h, 'disqualified', 'Repeated deliberate contact. Stake forfeited; the crew refuses entries while tempers cool.', true);
}
function violence(s: GameState, h: StreetRaceHooks, at: Vec2, reason: string, bystander = false, gun = false): void {
  const run = s.racing.active;
  if (run && !run.violence) {
    run.violence = true; run.dirty += 3;
    for (const rival of run.rivals) { rival.anger = 1; rival.provokedAt = s.time; s.racing.grudges[rival.id] = 1; }
    violenceLine(s, h, at, bystander, gun); h.reportCrime(2, at);
    if (run.result) {
      s.racing.reputation = Math.max(-100, s.racing.reputation - 18); s.racing.bannedUntil = Math.max(s.racing.bannedUntil, s.racing.eligibleTime + 900);
      run.phase = 'escape'; run.escapeTime = 0;
      run.warning = `Violence after the result. Your $${run.result.payout} settlement stands; the crew bans you and police are responding.`;
      h.emit('mission', 'racing_aftermath', { text: run.warning }); checkpoint(s, h);
    } else finish(s, streetRaceDefinition(run.raceId)!, h, 'disqualified', reason, true);
    return;
  }
  const meet = s.racing.meet, def = meet && streetRaceDefinition(meet.raceId);
  if (!run && meet && def) {
    violenceLine(s, h, at, bystander, gun); s.racing.reputation = Math.max(-100, s.racing.reputation - 12);
    s.racing.bannedUntil = Math.max(s.racing.bannedUntil, s.racing.eligibleTime + 900); s.racing.cooldown = 420;
    for (const rival of STREET_RIVALS) s.racing.grudges[rival.id] = 1;
    const ids = [...meet.vehicleIds];
    h.reportCrime(2, at); dismissMeet(s); reactReleasedCrew(s, ids, at, true); checkpoint(s, h);
  }
}
export function streetRaceGunfire(s: GameState, at: Vec2, h: StreetRaceHooks, gun = true): void {
  const run = s.racing?.active, ids = run?.rivals.map(r => r.vehicleId) ?? s.racing?.meet?.vehicleIds ?? [];
  if (ids.some(id => { const car = s.vehicles.find(v => v.id === id); return !!car && distance(car, at) < 58; }))
    violence(s, h, at, gun ? 'Weapons at a street race. Entry forfeited, crew ban, police response.'
      : 'The race was attacked. Entry forfeited, crew ban, police response.', false, gun);
}
export function streetRaceImpact(s: GameState, event: GameEvent, h: StreetRaceHooks): void {
  const impact = event.impact; if (!impact || impact.damage <= 0 || !s.racing) return;
  const run = s.racing.active, ids = run?.rivals.map(r => r.vehicleId) ?? s.racing.meet?.vehicleIds ?? [];
  const own = impact.instigatorId === 'player' || !!run && impact.instigatorId === run.vehicleId || !!s.player.vehicleId && impact.instigatorId === s.player.vehicleId;
  if (!own) return;
  const at = { x: event.x ?? position(s).x, z: event.z ?? position(s).z };
  if (ids.includes(impact.targetId) && impact.source !== 'vehicle') violence(s, h, at, 'A rival was attacked with a weapon. The race and entry are forfeited.', false, impact.source === 'firearm');
  else if (run && impact.targetKind === 'civilian' && (impact.fatal || impact.damage >= 12)
    && ids.some(id => { const car = s.vehicles.find(v => v.id === id); return !!car && distance(car, at) < 65; }))
    violence(s, h, at, 'A bystander was seriously hurt. The crew stops the race and calls it in.', true, impact.source === 'firearm');
}

interface Motion {
  path: TrafficPath; cursor?: number; lane: number; passUntil: number; passSide: number; passLeader?: string; merging?: boolean;
  lastSense: number; hazard?: ReturnType<typeof senseTraffic>; recoverAfter: number; reverseTarget?: Vec2;
}
const motions = new WeakMap<VehicleState, Motion>();
function motion(car: VehicleState, def: StreetRaceDefinition, w: WorldDefinition): Motion {
  let entry = motions.get(car);
  if (!entry) { entry = { path: buildTrafficPath(car, def.route.map(point), true, w), lane: 0, passUntil: 0, passSide: 0, lastSense: 0, recoverAfter: 0 }; motions.set(car, entry); }
  return entry;
}
/** Same tires, brakes, steering and damage as the player. No warp or position rubber band. */
export function streetRaceInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput | null {
  if (car.driver !== 'racer') return null;
  const controls = idle(), run = s.racing?.active, meet = s.racing?.meet;
  if (meet?.vehicleIds.includes(car.id)) return controls;
  const rival = run?.rivals.find(r => r.vehicleId === car.id), def = run && streetRaceDefinition(run.raceId);
  if (!run || !rival || !def || car.health <= 0 || car.damage?.burning || rival.retired || run.phase === 'countdown') return controls;
  const personality = STREET_RIVALS.find(r => r.id === rival.id)!, spec = vehicleSpec(car), memory = motion(car, def, w);
  const lookahead = clamp(3 + car.speed * .38, 3.4, 9.6);
  let sample = sampleTrafficPath(memory.path, car, memory.cursor, lookahead, 1.03 + personality.pace * .09);
  if (sample && sample.distanceFromPath > 12) sample = sampleTrafficPath(memory.path, car, undefined, lookahead, 1.1);
  if (!sample) return controls;
  memory.cursor = sample.cursor; car.routeIndex = sample.routeIndex;
  let desired = Math.min(spec.topSpeed * .83, run.cruiseSpeed * rival.pace, sample.cornerSpeed * 1.08);
  if (run.elapsed < .16 + STREET_RIVALS.indexOf(personality) * .1) desired = 0;
  if (rival.finishTime !== null) desired = Math.min(desired, 11);
  if (run.phase === 'escape') desired = Math.min(spec.topSpeed * .7, desired * 1.15);
  if (sample.distanceFromPath > 6) desired = Math.min(desired, 7);
  const fx = Math.sin(sample.tangent), fz = -Math.cos(sample.tangent), rx = -fz, rz = fx;
  const player = s.vehicles.find(v => v.id === run.vehicleId), straight = sample.cornerSpeed > 16 && Math.abs(trafficAngle(sample.tangent, car.heading)) < .35;
  const onTrack = player && projection(player, leg(def, rival.gate).from, leg(def, rival.gate).to).gap < 9;
  const canTarget = !!player && s.player.vehicleId === run.vehicleId && player.health > 0 && !player.damage?.burning
    && straight && onTrack && distance(car, player) < 31 && streetLineOfSight(s, car, player, w)
    && (run.phase === 'racing' || run.phase === 'escape' && run.escapeTime < MAX_PURSUIT);
  // Brake before the bend while still holding the proper approach lane.
  const inBend = def.route.some((p, i) => {
    if (distance(car, p) >= 10) return false;
    const before = def.route[(i + def.route.length - 1) % def.route.length], after = def.route[(i + 1) % def.route.length];
    return Math.abs(trafficAngle(Math.atan2(p.x - before.x, before.z - p.z), Math.atan2(after.x - p.x, p.z - after.z))) > .2;
  });
  let targetId: string | undefined, targetOffset = inBend ? .47 : 2.35;
  if (canTarget && player && rival.anger >= .6) {
    const along = (player.x - car.x) * fx + (player.z - car.z) * fz;
    const across = (player.x - sample.point.x) * rx + (player.z - sample.point.z) * rz;
    if (along < -3 && along > -18) targetOffset = clamp(across, -2.5, 2.5);
    else if (along > 2 && along < 18 && personality.courage >= .72 && rival.anger > .72) {
      if (s.time >= rival.attackAfter && run.rivals.filter(r => s.time < r.attackUntil).length < 2) { rival.attackUntil = s.time + 1.05; rival.attackAfter = s.time + 8; }
      if (s.time < rival.attackUntil) { targetOffset = clamp(across, -2.5, 2.5); targetId = player.id; desired = Math.min(desired, player.speed + 3.2); }
    }
  }
  if (targetId) { memory.passLeader = undefined; memory.merging = false; memory.passUntil = s.time + 1; }
  if (!memory.hazard || s.time >= memory.lastSense + .10 || targetId) {
    const intent = { x: sample.aim.x + rx * memory.lane, z: sample.aim.z + rz * memory.lane };
    memory.lastSense = s.time; memory.hazard = senseTraffic(s, car, w, { desiredSpeed: desired, headway: .65, minGap: 1.1, comfortableBrake: 6.5, reactionTime: .14, intent, ignoreTargetId: targetId });
  }
  const hazard = memory.hazard, leader = hazard.leaderId && s.vehicles.find(v => v.id === hazard.leaderId);
  const passing = memory.passLeader && s.vehicles.find(v => v.id === memory.passLeader);
  if (memory.passLeader) {
    const clearBehind = !passing || (passing.x - car.x) * fx + (passing.z - car.z) * fz < -(spec.length + vehicleSpec(passing).length) / 2 - 2;
    const merge = { x: sample.aim.x + rx * targetOffset, z: sample.aim.z + rz * targetOffset };
    if (!memory.merging && (clearBehind || s.time > memory.passUntil || inBend)
      && trafficManeuverClear(s, car, w, { ...merge, heading: Math.atan2(merge.x - car.x, car.z - merge.z) }, .9)) memory.merging = true;
    const across = (car.x - sample.point.x) * rx + (car.z - sample.point.z) * rz;
    if (memory.merging && Math.abs(across - targetOffset) < .25 && Math.abs(trafficAngle(car.heading, sample.tangent)) < .2) {
      memory.passLeader = undefined; memory.merging = false; memory.passUntil = s.time + 1;
    }
  }
  const crossing = (Math.abs(fx) > Math.abs(fz) ? w.roads.vertical : w.roads.horizontal)
    .some(value => { const along = (value - (Math.abs(fx) > Math.abs(fz) ? car.x : car.z)) * (Math.abs(fx) > Math.abs(fz) ? fx : fz); return along > -8 && along < 18; });
  if (!targetId && !memory.passLeader && straight && !crossing && leader && (!hazard.emergency || hazard.reason === 'vehicle')
    && Math.cos(trafficAngle(leader.heading, sample.tangent)) > .65 && s.time >= memory.passUntil && (hazard.gap ?? 100) > 3.6 && (hazard.gap ?? 100) < 23 && leader.speed + 1 < desired) {
    const side = ((leader.x - sample.point.x) * rx + (leader.z - sample.point.z) * rz) > 0 ? -2.55 : 2.55;
    const ahead = { x: sample.aim.x + rx * side, z: sample.aim.z + rz * side };
    if (trafficManeuverClear(s, car, w, { ...ahead, heading: Math.atan2(ahead.x - car.x, car.z - ahead.z) }, .85)) {
      memory.passSide = side; memory.passLeader = leader.id; memory.merging = false; memory.passUntil = s.time + 9;
    }
  }
  if (memory.passLeader && !memory.merging && !targetId) targetOffset = memory.passSide;
  memory.lane += clamp(targetOffset - memory.lane, -dt * 2.1, dt * 2.1);
  const aim = { x: sample.aim.x + rx * memory.lane, z: sample.aim.z + rz * memory.lane };
  // memory.lane is measured from the route, not from this car. Sensing must
  // remain at the actual body as it enters and clears the passing lane.
  const drivingHazard = memory.passLeader ? senseTraffic(s, car, w, { desiredSpeed: desired, headway: .62, minGap: 1.1, comfortableBrake: 6.5, reactionTime: .14, intent: aim, ignoreTargetId: targetId }) : hazard;
  const passBlocked = !!memory.passLeader && !trafficManeuverClear(s, car, w, { ...aim, heading: Math.atan2(aim.x - car.x, car.z - aim.z) }, .85);
  desired = passBlocked ? 0 : Math.min(desired, drivingHazard.speedLimit);
  const turn = trafficAngle(Math.atan2(aim.x - car.x, car.z - aim.z), car.heading);
  controls.steer = clamp(turn * 1.95, -1, 1); desired *= clamp(1 - Math.abs(turn) * .38, .22, 1);
  if (!s.player.vehicleId && distance(car, s.player) < 10) {
    // A recovery reverse must not override the stop when somebody leaves their car.
    car.stuckTimer = 0; car.reverseTimer = 0; memory.reverseTarget = undefined; return controls;
  }
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  controls.throttle = forward < desired - .6 ? clamp((desired - forward) * .22, .22, 1) : 0;
  controls.brake = forward > desired + .4 ? clamp((forward - desired) * .25, .1, 1) : 0;
  if (drivingHazard.emergency || passBlocked) { controls.throttle = 0; controls.brake = 1; }
  car.stuckTimer = car.speed < .8 && (desired > 2 || drivingHazard.reason === 'vehicle' || drivingHazard.reason === 'junction' || passBlocked)
    ? car.stuckTimer + dt : Math.max(0, car.stuckTimer - dt * 2);
  if (car.stuckTimer > 2.6 && s.time > memory.recoverAfter && drivingHazard.reason !== 'pedestrian') {
    memory.recoverAfter = s.time + 4;
    for (const length of [2.8, 1.8, 1, .55]) {
      const behind = { x: car.x - Math.sin(car.heading) * length, z: car.z + Math.cos(car.heading) * length, heading: car.heading };
      if (!trafficManeuverClear(s, car, w, behind, Math.max(.5, length / 1.6))) continue;
      memory.reverseTarget = point(behind); car.reverseTimer = 2.4; car.stuckTimer = 0; memory.passLeader = undefined; memory.merging = false; break;
    }
  }
  if (car.reverseTimer > 0 && memory.reverseTarget) {
    const dx = memory.reverseTarget.x - car.x, dz = memory.reverseTarget.z - car.z;
    const remaining = -dx * Math.sin(car.heading) + dz * Math.cos(car.heading);
    const lateral = dx * Math.cos(car.heading) + dz * Math.sin(car.heading);
    const reverseSpeed = Math.max(0, -forward), brakingRoom = Math.max(.2, reverseSpeed * reverseSpeed / (2 * spec.brakeForce) + reverseSpeed * dt + .08);
    const behind = { ...memory.reverseTarget, heading: car.heading };
    car.reverseTimer = Math.max(0, car.reverseTimer - dt);
    if (remaining <= brakingRoom || Math.abs(lateral) > .14 || car.reverseTimer <= 0
      || !trafficManeuverClear(s, car, w, behind, Math.max(.3, remaining / 1.6))) {
      car.reverseTimer = 0; memory.reverseTarget = undefined; memory.cursor = undefined; controls.throttle = 0; controls.brake = 1;
    } else {
      // The checked retreat is straight, so execution keeps the wheels straight.
      controls.steer = 0; controls.throttle = forward > -1.8 ? -.4 : 0; controls.brake = forward < -2.2 ? .5 : 0;
    }
  }
  return controls;
}
function stepRivals(s: GameState, run: StreetRaceRun, def: StreetRaceDefinition, dt: number, h: StreetRaceHooks): void {
  for (const rival of run.rivals) {
    const car = s.vehicles.find(v => v.id === rival.vehicleId); if (rival.retired || rival.finishTime !== null) continue;
    if (!car || car.health <= 12 || car.damage?.burning || run.elapsed - rival.lastProgressAt > 65) {
      // Retired racers keep their driver identity until release; the race controller holds the brakes.
      rival.retired = true; if (car) car.workLights = false;
      if (car && distance(car, position(s)) < 50) bark(s, h, car.health <= 0 || car.damage?.exploded ? 'racing_rival_out' : 'racing_rival_retire', STREET_RIVALS.findIndex(r => r.id === rival.id)); continue;
    }
    if (s.time - rival.provokedAt > 12) rival.anger = Math.max(0, rival.anger - dt * .008);
    if (run.phase === 'countdown' || run.phase === 'escape' || rival.finishTime !== null) continue;
    if (crossesGate(car, def, rival.gate, dt)) { advanceGate(rival, def, run.elapsed); if (rival.passed >= def.route.length * def.laps) rival.finishTime = run.elapsed; }
  }
}
function courseDiscipline(s: GameState, car: VehicleState, run: StreetRaceRun, def: StreetRaceDefinition, dt: number, h: StreetRaceHooks): void {
  const segment = leg(def, run.gate), projected = projection(car, segment.from, segment.to);
  const forward = (car.vx * segment.dx + car.vz * segment.dz) / Math.max(1, segment.length);
  run.wrongWay = forward < -3.5;
  const offCourse = projected.gap > 21;
  run.offCourseTime = offCourse ? run.offCourseTime + dt : Math.max(0, run.offCourseTime - dt * 2);
  if (run.wrongWay && run.offCourseTime < 2) run.warning = 'Wrong way · turn back toward the next marker';
  else if (!offCourse && s.time > run.courseWarningAt + 6 && run.dirty < .3) run.warning = null;
  if (run.offCourseTime > 1.2 && run.offCourseTime < 6) {
    run.warning = 'Off course · return to the next marker. The clock is still running.';
    if (run.offCourseTime - dt <= 1.2) bark(s, h, 'racing_cut');
  }
  if (run.offCourseTime > 6 && s.time > run.courseWarningAt + 12) {
    run.courseWarningAt = s.time; run.infractions++; run.penalty += 5;
    run.warning = `Course cut · return to marker ${(run.passed % def.route.length) + 1} · +5s · ${run.infractions}/3 strikes`;
    for (const rival of run.rivals) {
      const temper = STREET_RIVALS.find(driver => driver.id === rival.id)?.temper ?? .5;
      rival.anger = clamp(rival.anger + .24 + temper * .18, 0, 1); rival.provokedAt = s.time;
    }
    bark(s, h, 'racing_cut', 0, true); h.emit('mission', 'racing_penalty', { text: run.warning, value: 5 });
    if (run.infractions >= 3) finish(s, def, h, 'disqualified', 'Three driving violations. Entry forfeited; return when the crew has cooled down.', true);
  }
}
export function stepStreetRacing(s: GameState, dt: number, w: WorldDefinition, h: StreetRaceHooks): void {
  if (!Number.isFinite(dt) || dt <= 0 || !s.racing) return;
  const racing = s.racing; racing.eligibleTime += dt; cleanupDepartures(s);
  const run = racing.active;
  if (run) {
    const def = streetRaceDefinition(run.raceId); if (!def) { endRun(s); return; }
    const car = s.vehicles.find(v => v.id === run.vehicleId);
    if (s.player.health <= 0 || s.recoveryTimer > 0) { abortStreetRace(s, w, h, 'Recovery ended the race. The paid entry stays in the pot.'); return; }
    if (run.phase === 'escape') {
      run.escapeTime += dt; stepRivals(s, run, def, dt, h);
      const close = car && s.player.vehicleId === run.vehicleId && run.rivals.some(rival => {
        const rivalCar = s.vehicles.find(v => v.id === rival.vehicleId);
        return !rival.retired && rival.anger > .65 && !!rivalCar && distance(rivalCar, car) < 55;
      });
      if (run.escapeTime >= MAX_PURSUIT || !close || !s.player.vehicleId) { run.phase = 'finished'; run.settledAt = s.time; }
      return;
    }
    if (run.phase === 'finished') {
      // The player's receipt is final, but the remaining cars still have a
      // physical finish to record while the timing crew remains on the road.
      run.elapsed += dt; stepRivals(s, run, def, dt, h);
      if (!run.result) {
        if (run.elapsed >= (run.playerFinishTime ?? run.elapsed) + run.penalty || run.rivals.every(r => r.finishTime !== null || r.retired))
          finish(s, def, h, 'placed', run.penalty ? `Official time includes ${run.penalty}s of penalties.` : 'All markers passed in order.');
      } else if (s.time - (run.settledAt ?? s.time) > RESULT_LIFETIME) { endRun(s); progressOnly(s); }
      return;
    }
    if (!car || car.health <= 0 || car.damage?.burning) { bark(s, h, 'racing_retire', 0, true); finish(s, def, h, 'retired', 'Your entered car cannot continue. Get clear of it.'); return; }
    if (s.player.vehicleId !== run.vehicleId) {
      run.leaveTime += dt;
      if (s.player.vehicleId || run.leaveTime > 10 || distance(s.player, car) > 25) { finish(s, def, h, 'retired', 'You left your entered car. The paid stake stays in the pot.'); return; }
    } else run.leaveTime = 0;
    if (s.wanted.phase === 'pursuit' || s.wanted.phase === 'alert' && s.wanted.tier > 0) {
      bark(s, h, 'racing_police', 0, true); finish(s, def, h, 'retired', 'Police broke up the race. No payout; lose the patrol.', true); return;
    }
    if (run.phase === 'countdown') {
      run.countdown = Math.max(0, run.countdown - dt);
      if (run.countdown <= 3 && run.lastCountdown > 3) bark(s, h, 'racing_countdown', 0, true);
      const whole = Math.ceil(run.countdown);
      if (whole < run.lastCountdown) { run.lastCountdown = whole; h.emit('vehicle', whole ? 'racing_light' : 'racing_start', { value: whole, ref: def.id }); }
      if (run.countdown === 0) { run.phase = 'racing'; run.elapsed = 0; bark(s, h, 'racing_go', 0, true); }
      return;
    }
    run.elapsed += dt; stepRivals(s, run, def, dt, h);
    if (s.player.vehicleId === run.vehicleId) {
      courseDiscipline(s, car, run, def, dt, h); if (run.result) return;
      if (crossesGate(car, def, run.gate, dt)) {
        advanceGate(run, def, run.elapsed); h.emit('vehicle', 'racing_gate', { value: run.passed, ref: def.id });
        if (run.passed >= def.route.length * def.laps) {
          run.playerFinishTime = run.elapsed; run.phase = 'finished';
          if (!run.penalty) finish(s, def, h, 'placed', 'All markers passed in order.');
          else h.emit('mission', 'racing_timing', { text: `Across the line. Waiting ${run.penalty}s for the penalty-adjusted result.` });
          return;
        }
      }
    }
    const table = standings(s, def, run);
    run.place = table.find(p => p.player)!.place;
    const ahead = table.filter(row => !row.player && row.place < run.place).map(row => row.id);
    const passed = run.rivals.filter(rival => run.lastAhead.includes(rival.id) && !ahead.includes(rival.id) && !rival.retired && rival.finishTime === null);
    if (passed.length && run.elapsed > 4 && run.dirty < .28 && s.player.vehicleId === run.vehicleId) {
      run.cleanPasses++;
      const speakers = [...passed, ...run.rivals].filter(rival => !rival.retired && ['switch', 'dime'].includes(rival.id)
        && s.vehicles.some(v => v.id === rival.vehicleId && v.driver === 'racer' && v.health > 0 && !v.damage?.burning && !v.damage?.exploded));
      if (speakers.length) bark(s, h, 'racing_clean_pass', speakers[0].id === 'dime' ? 1 : 0);
    }
    run.lastPlace = run.place; run.lastAhead = ahead;
    if (run.elapsed >= def.timeLimit) finish(s, def, h, 'retired', 'The timing crew packed up. Race time expired; entry forfeited.');
    else if (run.elapsed - run.lastProgressAt > 60) finish(s, def, h, 'retired', 'No course progress for a minute. The crew has called your retirement.');
    return;
  }
  const meet = racing.meet;
  if (meet) {
    const def = streetRaceDefinition(meet.raceId)!;
    const stolen = meet.vehicleIds.findIndex(id => {
      const car = s.vehicles.find(v => v.id === id);
      return car && car.health > 30 && !car.damage?.burning && car.driver !== 'racer';
    });
    if (stolen >= 0) {
      const ids = [...meet.vehicleIds];
      racing.reputation = Math.max(-100, racing.reputation - 8); racing.bannedUntil = Math.max(racing.bannedUntil, racing.eligibleTime + 600);
      racing.cooldown = 420;
      for (const rival of STREET_RIVALS) racing.grudges[rival.id] = Math.max(racing.grudges[rival.id] ?? 0, .65);
      bark(s, h, 'racing_theft', 0, true); dismissMeet(s); reactReleasedCrew(s, ids, position(s));
      h.emit('mission', 'racing_meet_theft', { text: 'You took a crew car. The meet is over; nobody is taking your entry. The theft and the car stay with you.' });
      h.reportCrime(1, position(s)); checkpoint(s, h); return;
    }
    const disabled = meet.vehicleIds.some(id => !s.vehicles.some(v => v.id === id && v.health >= 30 && !v.damage?.burning));
    if (disabled || !worldClock(s.time).night || racing.eligibleTime >= meet.expires || !available(s)) {
      dismissMeet(s); racing.cooldown = Math.max(racing.cooldown, 360 + roll(racing) * 240); progressOnly(s); return;
    }
    if (!meet.discovered && distance(position(s), def.meet) < 92 && clearFootSegment(position(s), def.meet, w, .05)) {
      meet.discovered = true; if (!racing.known.includes(def.id)) racing.known.push(def.id); progressOnly(s);
      h.emit('mission', 'racing_discovery', { ref: def.id, x: def.meet.x, z: def.meet.z,
        text: `After Hours · ${def.title}. Three engines waiting at ${def.district}. Pull alongside to hear the stakes.` });
      bark(s, h, racing.bannedUntil > racing.eligibleTime ? 'racing_banned' : 'racing_discovered', 0, true);
    }
    return;
  }
  if (!available(s) || !worldClock(s.time).night) return;
  racing.cooldown = Math.max(0, racing.cooldown - dt);
  if (racing.cooldown > 0 || racing.departures.reduce((n, d) => n + d.vehicleIds.length, 0) >= 6 || racing.serial >= 10000) return;
  const at = position(s);
  const candidates = STREET_RACES.filter(def => distance(at, def.meet) > 70 && distance(at, def.meet) < 230 && routeClear(def, w));
  racing.cooldown = 18 + roll(racing) * 17; if (!candidates.length) return;
  const def = candidates[Math.floor(roll(racing) * candidates.length)]; racing.meet = createMeet(s, def, h);
  if (racing.meet) racing.cooldown = 360 + roll(racing) * 240; progressOnly(s);
}
export function streetRaceView(s: GameState): StreetRaceView | null {
  const racing = s.racing; if (!racing) return null;
  const run = racing.active, meet = racing.meet?.discovered ? racing.meet : null;
  const def = streetRaceDefinition(run?.raceId ?? meet?.raceId ?? ''); if (!def) return null;
  const table = run ? standings(s, def, run) : [];
  return { definition: def, meet, run, position: run?.result?.place || table.find(p => p.player)?.place || 4,
    total: 4, nextGate: run && run.phase !== 'finished' && run.phase !== 'escape' ? def.route[run.gate] : null,
    lap: run?.lap ?? 1, laps: def.laps,
    progress: run ? progressDistance(def, run, s.vehicles.find(v => v.id === run.vehicleId)) / (totalLength(def) * def.laps) : 0,
    hostility: racing.bannedUntil > racing.eligibleTime ? 'banned' : run && (run.dirty > 1 || run.rivals.some(r => r.anger >= .68)) ? 'hostile'
      : run && (run.dirty >= .28 || run.infractions > 0) ? 'warned' : 'clean', result: run?.result ?? null, standings: table };
}
export function streetRaceObjective(s: GameState): Objective | null {
  const view = streetRaceView(s); if (!view) return null;
  const { definition: def, run, meet } = view;
  if (!run) return meet ? { title: `After Hours · ${def.title}`, detail: `Pull alongside the waiting cars. $${def.buyIn} entry; hear the rules before you pay.`, target: def.meet, label: 'RARE STREET RACE · NIGHT ONLY', progress: 0 } : null;
  const car = s.vehicles.find(v => v.id === run.vehicleId);
  const settledFinish = !!run.result && ['won', 'placed', 'lost'].includes(run.result.outcome);
  const away = (run.phase === 'countdown' || run.phase === 'racing') && s.player.vehicleId !== run.vehicleId;
  const detail = away ? `Return to your entered car within ${Math.max(0, Math.ceil(10 - run.leaveTime))}s.`
    : run.phase === 'countdown' ? `Hold for the lights · $${def.buyIn} in the pot · every marker in order.`
    : run.phase === 'escape' ? settledFinish ? `Your $${run.result!.payout} race settlement stands. Get clear of the crew and lose any police; the new violence carries a crew ban.`
      : 'The race is over. Get clear of the crew and lose any police. Your entry is forfeited.'
      : run.phase === 'finished' ? run.result ? `${run.result.reason} $${run.result.payout} returned; entry was $${def.buyIn}.`
        : `Timing includes ${run.penalty}s in penalties. Waiting for the official placing.`
        : run.warning ?? `Gate ${run.passed + 1}/${def.route.length * def.laps} · ${view.position}/4 · ${run.elapsed.toFixed(1)}s${run.penalty ? ` +${run.penalty}s` : ''}`;
  return { title: def.title, detail, target: run.phase === 'escape' || run.phase === 'finished' ? null : s.player.vehicleId !== run.vehicleId && car ? point(car) : view.nextGate,
    label: run.phase === 'countdown' ? 'AFTER HOURS · ON THE GRID' : run.phase === 'escape' ? settledFinish ? 'CREW RETALIATION · GET CLEAR' : 'RACE FORFEITED · GET CLEAR'
      : run.phase === 'finished' ? 'AFTER HOURS · RESULTS' : `AFTER HOURS · ${view.position}/4 · LAP ${view.lap}/${view.laps}`, progress: view.progress };
}
