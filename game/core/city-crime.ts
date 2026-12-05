import { CRIME_DEFINITIONS, CRIME_GANGS, crimeDefinition, crimeGang, type CrimeFamily } from '../city-crime-content';
import { CITY_DISTRICTS, CITY_LANDMARKS, districtAt } from '../city-content';
import { CITY_SERVICES } from '../city-activities';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { HOME } from '../safehouse';
import { PLACES } from '../people-like-us';
import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { climateAt } from '../climate';
import { worldIncidentJob } from './world-incident-types';
import { findStreetRoute } from '../navigation';
import { createActor, damageNpc, walkTo as walkActorTo } from './actors';
import { applyPlayerDamage, hasCombatStatus, rayActor, traceShot } from './combat';
import { clearCombatTactics, stepCombatTactics } from './combat-tactics';
import { incomingFireHeights, playerCombatTarget } from './cover';
import { emitAnimalDamage } from './animal-targeting';
import { damageCivilian, panicCrowd } from './crowd';
import { cityCanStart } from './city-life';
import { courtesyBusy, courtesyTalking } from './mission05';
import { clearFootSegment } from './foot-navigation';
import { setFightingStyle } from './night-combat';
import { streetLineOfSight } from './street-senses';
import { impactStreetProp } from './street-damage';
import { pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { recordVehicleDamage } from './vehicle-damage';
import { bindRival, observeRivals, rivalForCast, rivalOperationBusy, rivalPowerWeight,
  rivalVehicleDodge, settleRivals, takeRivalLedger } from './rivals';
import { rivalMeeting } from '../rival-content';
import type { CrimeActorView, CrimeCast, CrimeMapMarker, CrimeOutcome, CrimeProgress, CrimeScene, CrimeState, CrimeView } from './crime-types';
import type { DamageImpact, GameEvent, GameInput, GameState, NpcState, Objective, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export type { CrimeActorView, CrimeMapMarker, CrimeOutcome, CrimeProgress, CrimeScene, CrimeState, CrimeView } from './crime-types';
export interface CrimeHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  reportCrime?(tier: number, at: Vec2): void;
  /** The simulation's authoritative weapon damage path, attributed to the NPC. */
  damageVehicle?(car: VehicleState, damage: number, dx: number, dz: number, instigatorId: string, hit: Vec2): void;
}
export const CRIME_LIMITS = Object.freeze({ scenes: 2, actors: 8, history: 24, recent: 8, cashFloor: 50,
  maximumLoss: 180, lossFraction: .15, victimCooldown: 240, grace: 45, victimGrace: 150 });
const PREFIX = 'incident-crime-';
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const playerPosition = (s: GameState) => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const isTheft = (family: CrimeFamily) => family === 'pickpocket' || family === 'snatch';
const demandFamily = (family: CrimeFamily) => family === 'mugging' || family === 'extortion' || family === 'scam';
const activeScenes = (s: GameState) => s.crime.scenes.filter(scene => scene.phase !== 'resolved');
/** An involved lead must resolve or get clear before handing control to the other protagonist. */
export function crimePlayerBusy(s: GameState): boolean {
  return rivalOperationBusy(s) || !!worldIncidentJob(s.worldIncidents?.scene) || !!s.crime?.scenes.some(scene => scene.phase !== 'resolved' && (scene.engaged || scene.assisted
    || scene.reportTime !== null || scene.playerTarget && scene.discovered));
}
const actorFor = (s: GameState, id: string) => s.peds.find(actor => actor.id === id);
const members = (s: GameState, scene: CrimeScene, role?: CrimeCast['role']) => scene.cast
  .filter(cast => !role || cast.role === role).flatMap(cast => { const actor = actorFor(s, cast.id); return actor ? [{ cast, actor }] : []; });
const standing = (actor: NpcState) => actor.health > 0 && actor.mode !== 'downed' && actor.mode !== 'safe';
const living = (s: GameState, scene: CrimeScene, role: CrimeCast['role']) => members(s, scene, role).filter(({actor}) => standing(actor));
const publicPhase = { approach: 'Approaching', warning: 'Threat', active: 'In progress', fleeing: 'Escaping', dropped: 'Property recovery', resolved: 'Aftermath' } as const;
const safePads: readonly Vec2[] = [HOME.keys, HOME.door, HOME.bay, DENNY_DESK, HARBOR_PHONE,
  ...CITY_SERVICES.map(service => service.position), ...Object.values(CAMPAIGN_CONTACTS), ...Object.values(PLACES)];

export function createCrimeState(seed: number, progress?: CrimeProgress): CrimeState {
  return { ...(progress ? snapshotCrime(progress) : {
    rng: (seed ^ 0x6c8e9cf5) >>> 0, serial: 0, cooldown: CRIME_LIMITS.grace, victimCooldown: CRIME_LIMITS.victimGrace,
    recent: [], gangHeat: Object.fromEntries(CRIME_GANGS.map(gang => [gang.id, 0])),
    districtPressure: Object.fromEntries(CITY_DISTRICTS.map(district => [district.id, 30])), communityGoodwill: 0,
    history: [], stats: { witnessed: 0, prevented: 0, escaped: 0, victimized: 0, cashLost: 0, cashRecovered: 0 },
  }), scenes: [], nextThink: 0 };
}
export function snapshotCrime(crime: CrimeProgress): CrimeProgress {
  return { rng: crime.rng, serial: crime.serial, cooldown: crime.cooldown, victimCooldown: crime.victimCooldown,
    recent: [...crime.recent].slice(-CRIME_LIMITS.recent), gangHeat: { ...crime.gangHeat },
    districtPressure: { ...crime.districtPressure }, communityGoodwill: crime.communityGoodwill,
    history: crime.history.slice(-CRIME_LIMITS.history).map(record => ({ ...record })), stats: { ...crime.stats } };
}
function roll(crime: CrimeState): number {
  crime.rng = (Math.imul(crime.rng, 1664525) + 1013904223) >>> 0;
  return crime.rng / 4294967296;
}
function choose<T>(crime: CrimeState, values: readonly T[]): T { return values[Math.floor(roll(crime) * values.length)]; }
function weighted<T>(crime: CrimeState, candidates: readonly T[], weight: (candidate: T) => number): T | undefined {
  const weights = candidates.map(value => Math.max(0, weight(value))), total = weights.reduce((sum, n) => sum + n, 0);
  if (!total) return;
  let cursor = roll(crime) * total;
  for (let i = 0; i < candidates.length; i++) { cursor -= weights[i]; if (cursor <= 0) return candidates[i]; }
  return candidates.at(-1);
}
function protectedPoint(p: Vec2, w: WorldDefinition): boolean {
  return gap(p, w.locations.yard) < 25 || gap(p, w.locations.repair) < 24 || safePads.some(pad => gap(p, pad) < 24);
}
/** Offers remain available; accepting authored work cancels uncommitted street risk. */
export function crimeAvailable(s: GameState): boolean {
  return !s.regional?.storm && !s.yard && !s.safehouse.inside && !s.recoveryTimer && s.player.health > 0 && !s.city.active &&
    !s.night.active && !s.county.ride && !courtesyBusy(s) && !courtesyTalking(s) && cityCanStart(s, false, true) &&
    (!s.retaliation || s.retaliation.stage === 'done' || s.city.freeRoam) &&
    (!s.palace || s.palace.phase === 'finished');
}
function safePlacement(s: GameState, p: Vec2, w: WorldDefinition): boolean {
  return p.x > w.bounds.minX + 3 && p.x < w.bounds.maxX - 3 && p.z > w.bounds.minZ + 3 && p.z < w.bounds.maxZ - 3 &&
    clearFootSegment(p, p, w, .7) && !s.vehicles.some(car => gap(car, p) < 9 && pointVehicleContact(p, .8, car)) &&
    !s.peds.some(actor => actor.health > 0 && gap(actor, p) < 1.3);
}
function outsideView(p: Vec2, view?: ViewBounds): boolean {
  return !view || p.x < view.minX - 3 || p.x > view.maxX + 3 || p.z < view.minZ - 3 || p.z > view.maxZ + 3;
}
function spawnPoint(s: GameState, w: WorldDefinition, view?: ViewBounds): Vec2 | undefined {
  const p = playerPosition(s), half = w.roads.width / 2 + 2.4;
  const vertical = w.roads.vertical.filter(x => Math.abs(x - p.x) < 85), horizontal = w.roads.horizontal.filter(z => Math.abs(z - p.z) < 85);
  for (let attempt = 0; attempt < 28; attempt++) {
    const verticalRoad = vertical.length && (!horizontal.length || roll(s.crime) < .5);
    if (!verticalRoad && !horizontal.length) return;
    const side = roll(s.crime) < .5 ? -1 : 1;
    const at = verticalRoad ? { x: choose(s.crime, vertical) + half * side, z: p.z + (roll(s.crime) * 2 - 1) * 85 }
      : { x: p.x + (roll(s.crime) * 2 - 1) * 85, z: choose(s.crime, horizontal) + half * side };
    const distance = gap(p, at);
    if (distance < 28 || distance > 92 || !districtAt(at.x, at.z) || protectedPoint(at, w) || !safePlacement(s, at, w)) continue;
    if (!outsideView(at, view) && streetLineOfSight(s, p, at, w)) continue;
    if (s.crime.scenes.some(scene => gap(scene.origin, at) < 35)) continue;
    return at;
  }
}
function escapePoint(s: GameState, origin: Vec2, w: WorldDefinition): Vec2 {
  const p = playerPosition(s), base = Math.atan2(origin.x - p.x, origin.z - p.z);
  for (let i = 0; i < 12; i++) {
    const angle = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 6;
    const at = { x: origin.x + Math.sin(angle) * 36, z: origin.z + Math.cos(angle) * 36 };
    if (safePlacement(s, at, w) && clearFootSegment(origin, at, w)) return at;
  }
  for (const distance of [18, 10, 5]) for (const axis of ['x', 'z'] as const) for (const sign of [-1, 1]) {
    const at = { ...origin, [axis]: origin[axis] + distance * sign };
    if (safePlacement(s, at, w) && clearFootSegment(origin, at, w)) return at;
  }
  return point(origin);
}
function eligibleCar(s: GameState, car: VehicleState, w: WorldDefinition, scene?: CrimeScene): boolean {
  return car.role === 'parked' && car.driver === null && car.health > 35 && car.speed < .5 &&
    (car.id.startsWith('city-parked-') || car.id === 'parked-coupe' || car.id === 'parked-van') &&
    car.id !== s.city.active?.vehicleId && car.id !== s.sideJob.carId && car.id !== s.player.vehicleId &&
    car.id !== s.safehouse.garage?.id && car.id !== s.checkpoint?.vehicle.id && !protectedPoint(car, w) &&
    !s.crime.scenes.some(other => other !== scene && other.carId === car.id);
}
function affordableLoss(s: GameState, demand: number): number {
  return Math.max(0, Math.floor(Math.min(demand, CRIME_LIMITS.maximumLoss,
    s.player.cash * CRIME_LIMITS.lossFraction, s.player.cash - CRIME_LIMITS.cashFloor)));
}
function slotsFor(family: CrimeFamily, playerTarget: boolean): number {
  if (family === 'gang-clash') return 4;
  if (family === 'extortion') return playerTarget ? 2 : 3;
  if (family === 'aftermath' || family === 'scam') return playerTarget ? 1 : 2;
  if (family === 'escort' || family === 'deal') return 3;
  return playerTarget ? 1 : 2;
}
function receipt(h: CrimeHooks, scene: CrimeScene, key: string, text: string, type: GameEvent['type'] = 'mission', speaker?: string) {
  h.emit(type, key, { ref: scene.definitionId, x: scene.origin.x, z: scene.origin.z, text, speaker });
}
function personalWarning(scene: CrimeScene): string {
  const family = crimeDefinition(scene.definitionId)!.family;
  if (family === 'pickpocket') return 'Someone keeps closing the distance to your pocket. Keep moving, or call them out before they reach you.';
  if (family === 'snatch') return 'A runner is watching your wallet and moving toward you. Keep clear of their hands.';
  if (family === 'scam') return 'Someone is approaching you with an offer that needs cash up front. You can walk away.';
  return 'The collectors are approaching you with a demand. You can leave, defend yourself, or choose to pay.';
}
function changePhase(scene: CrimeScene, phase: CrimeScene['phase']) { scene.phase = phase; scene.phaseTime = 0; }
function face(actor: NpcState, target: Vec2) { actor.heading = Math.atan2(target.x - actor.x, actor.z - target.z); actor.moving = false; }
function walkTo(actor: NpcState, target: Vec2, speed: number, dt: number, s: GameState, w: WorldDefinition, stop = .35) {
  if (!standing(actor) || actor.mode === 'riding' || hasCombatStatus(s, actor.id, 'stun')) return;
  if (actor.stunTimer > 0) { actor.mode = 'stunned'; return; }
  if (actor.mode === 'windup' && actor.actionTimer > 0) return;
  walkActorTo(actor, target, speed, dt, s, w, stop);
}

function spawnScene(s: GameState, w: WorldDefinition, h: CrimeHooks, view?: ViewBounds): boolean {
  const origin = spawnPoint(s, w, view);
  if (!origin) return false;
  const district = districtAt(origin.x, origin.z)!;
  const car = s.vehicles.filter(car => eligibleCar(s, car, w) && gap(car, origin) < 25)
    .sort((a, b) => gap(a, origin) - gap(b, origin))[0];
  const weather = climateAt(s.time, s.city.freeRoam).weather;
  const recentFamilies = s.crime.recent.slice(-3).map(id => crimeDefinition(id)?.family);
  const candidates = CRIME_DEFINITIONS.filter(definition => definition.districts.includes(district.id) &&
    (!definition.sites?.length || definition.sites.some(id => { const site = CITY_LANDMARKS.find(site => site.id === id); return site && gap(site.position, origin) <= 95; })) &&
    definition.gangs.some(id => !!crimeGang(id)) && (definition.family !== 'vehicle' || !!car));
  const definition = weighted(s.crime, candidates, definition => {
    const repeat = s.crime.recent.includes(definition.id) ? .08 : recentFamilies.includes(definition.family) ? .3 : 1;
    const pressure = s.crime.districtPressure[district.id] ?? 30;
    const climate = (weather === 'fog' || weather === 'rain') && isTheft(definition.family) ? 1.18 :
      weather === 'storm' && definition.family === 'aftermath' ? 1.35 : 1;
    const attention = definition.gangs.reduce((sum, id) => sum + Math.max(0, s.crime.gangHeat[id] ?? 0), 0) / Math.max(1, definition.gangs.length);
    const severity = clamp(1 + (pressure - 30) * (definition.danger - 1) / 100, .4, 2.4);
    const crewPower = definition.gangs.reduce((sum, id) => sum + rivalPowerWeight(s, id), 0) / definition.gangs.length;
    return definition.weight * repeat * climate * severity * (1 + attention / 400) * crewPower;
  });
  if (!definition) return false;
  const gangId = weighted(s.crime, definition.gangs, id => {
    const gang = crimeGang(id)!;
    return (gang.districts.includes(district.id) ? 2 : 1) * (1 + Math.max(0, s.crime.gangHeat[id] ?? 0) / 180) * rivalPowerWeight(s, id);
  })!;
  const playerTarget = !s.player.vehicleId && s.player.health >= 60 && s.crime.victimCooldown <= 0 &&
    !activeScenes(s).some(scene => scene.playerTarget || scene.engaged) && s.player.cash > CRIME_LIMITS.cashFloor &&
    definition.playerTargetChance > 0 && roll(s.crime) < Math.min(.2, definition.playerTargetChance);
  const count = slotsFor(definition.family, playerTarget);
  // Two slots remain available for visible responses to the two possible scenes.
  if (s.crime.scenes.reduce((sum, scene) => sum + scene.cast.length, 0) + count > CRIME_LIMITS.actors - 2) return false;
  const positions: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const options = i ? [{x:origin.x + i * 2.2,z:origin.z}, {x:origin.x,z:origin.z + i * 2.2},
      {x:origin.x - i * 2.2,z:origin.z}, {x:origin.x,z:origin.z - i * 2.2}] : [origin];
    const at = options.find(p => safePlacement(s, p, w) && clearFootSegment(origin, p, w) &&
      positions.every(other => gap(other, p) > 1.5) && (outsideView(p, view) || !streetLineOfSight(s, playerPosition(s), p, w)));
    if (!at) return false;
    positions.push(at);
  }
  const amount = Math.floor(definition.amount[0] + roll(s.crime) * (definition.amount[1] - definition.amount[0] + 1));
  const escape = escapePoint(s, origin, w);
  if (gap(escape, origin) < 8) return false;
  const scene: CrimeScene = {
    id: ++s.crime.serial, definitionId: definition.id, district: district.id, gangId, origin,
    escape, phase: 'approach', elapsed: 0, phaseTime: 0,
    limit: 38 + roll(s.crime) * 16, warningSeconds: 5 + roll(s.crime) * 3,
    amount: playerTarget ? affordableLoss(s, amount) : amount, playerTarget, engaged: false, discovered: false,
    grabbed: false, harmedLocal: false, cast: [], carId: car && (definition.family === 'vehicle' || definition.family === 'vandalism') ? car.id : undefined,
    carTaken: false, reportTime: null, responseDelay: 8 + roll(s.crime) * 6, responderArrived: false,
    assisted: false, cleanupTime: 0, lastBark: -20, lastDamage: -5,
  };
  if (definition.family === 'gang-clash' || definition.family === 'deal') {
    const rivals = definition.gangs.filter(id => id !== gangId && !!crimeGang(id));
    // A one-crew deal can be an internal dispute. Authored rivalries keep their identities.
    scene.rivalGangId = rivals.length ? choose(s.crime, rivals) : gangId;
  }
  for (let i = 0; i < count; i++) {
    const clash = definition.family === 'gang-clash', deal = definition.family === 'deal';
    const role: CrimeCast['role'] = definition.family === 'aftermath' ? 'victim' :
      !playerTarget && !clash && !deal && i === count - 1 ? 'victim' : 'offender';
    const side = clash ? Number(i >= 2) : deal ? Number(i === count - 1) : role === 'victim' ? 2 : 0;
    const actorGangId = side === 1 ? scene.rivalGangId! : gangId;
    const actorGang = crimeGang(actorGangId)!;
    const id = `${PREFIX}${scene.id}-${i}`, maxHealth = role === 'victim' ? 80 : 48 + definition.danger * 8 + Math.floor(roll(s.crime) * 12);
    const actor = createActor(id, role === 'victim' ? 'incident-local' : 'incident-hostile', positions[i], Math.PI * roll(s.crime) * 2);
    actor.health = maxHealth; actor.attackCooldown = 1.2;
    if (role === 'offender') setFightingStyle(actor, definition.danger >= 2 && i % 2 === 0 ? 'bruiser' : 'quick');
    const cast: CrimeCast = { id, role, side, gangId: actorGangId, name: role === 'victim' ? definition.family === 'aftermath' ? 'Shaken local' : 'Local resident' : actorGang.crew,
      maxHealth, armed: role === 'offender' && !playerTarget && definition.family === 'gang-clash' && definition.danger === 3 && i % 2 === 0,
      attackTarget: null };
    scene.cast.push(cast); bindRival(s, scene, cast, actor);
    s.peds.push(actor);
  }
  s.crime.scenes.push(scene);
  s.crime.recent.push(definition.id); s.crime.recent = s.crime.recent.slice(-CRIME_LIMITS.recent);
  s.crime.cooldown = (22 + roll(s.crime) * 20) / Math.max(.55, rivalPowerWeight(s, gangId));
  if (playerTarget) s.crime.victimCooldown = CRIME_LIMITS.victimCooldown;
  // Save the roll and cooldown, never a half-finished theft or live actor reference.
  h.capture();
  return true;
}

/** A deliberate target uses the existing actor budget and waits for an unseen, clear street. */
function stageRivalMeeting(s: GameState, w: WorldDefinition, h: CrimeHooks, view?: ViewBounds): boolean {
  const op = s.rivals?.operation;
  if (!op || op.phase !== 'marked' || !h.reportCrime || s.wanted.phase !== 'clear' ||
    s.trafficLaw?.stop || s.street.scene || s.street.ride || s.street.aid || s.worldIncidents?.scene ||
    activeScenes(s).some(scene => scene.engaged || scene.assisted || scene.playerTarget && scene.discovered) ||
    s.crime.scenes.length >= CRIME_LIMITS.scenes || s.crime.serial >= 999_999 ||
    s.crime.scenes.reduce((sum, scene) => sum + scene.cast.length, 0) + 3 > CRIME_LIMITS.actors - 2) return false;
  const origin = op.meeting, distance = gap(playerPosition(s), origin), captain = s.rivals.crews[op.gangId].captain;
  if (distance < 34 || distance > 115 || protectedPoint(origin, w) || captain.status === 'dead' || captain.recoverUntil > s.time ||
    s.crime.scenes.some(scene => scene.cast.some(cast => cast.rivalId === captain.id))) return false;
  const positions: Vec2[] = [];
  for (const offset of [-4, 4, 8]) {
    const at = [{ x: origin.x, z: origin.z + offset }, { x: origin.x + 1.6, z: origin.z + offset },
      { x: origin.x - 1.6, z: origin.z + offset }].find(at => safePlacement(s, at, w) &&
      clearFootSegment(origin, at, w, .5) && positions.every(other => gap(other, at) > 1.8) &&
      (outsideView(at, view) || !streetLineOfSight(s, playerPosition(s), at, w)));
    if (!at) return false;
    positions.push(at);
  }
  if (!safePlacement(s, origin, w)) return false;
  const definition = CRIME_DEFINITIONS.find(def => def.gangs.includes(op.gangId) && def.family === 'evidence')
    ?? CRIME_DEFINITIONS.find(def => def.gangs.includes(op.gangId) && def.family === 'extortion');
  if (!definition) return false;
  const escape = escapePoint(s, origin, w);
  if (gap(origin, escape) < 8) return false;
  const scene: CrimeScene = { id: ++s.crime.serial, definitionId: definition.id, district: op.district, gangId: op.gangId,
    origin: point(origin), escape, phase: 'active', elapsed: 0, phaseTime: 0, limit: 240, warningSeconds: 0,
    amount: 0, playerTarget: false, engaged: false, discovered: false, grabbed: false, harmedLocal: false,
    cast: [], carTaken: false, reportTime: null, responseDelay: 10, responderArrived: false, assisted: false,
    cleanupTime: 0, lastBark: -20, lastDamage: -5, drop: point(origin), rivalOperationId: op.id };
  for (const [index, at] of positions.entries()) {
    const id = `${PREFIX}${scene.id}-${index}`, actor = createActor(id, 'incident-hostile', at, -Math.PI / 2);
    const maxHealth = index === 0 ? 72 : 58;
    actor.health = maxHealth; actor.attackCooldown = 1.4; setFightingStyle(actor, index === 0 ? 'bruiser' : 'quick');
    const cast: CrimeCast = { id, role: 'offender', side: 0, gangId: op.gangId,
      name: index === 0 ? crimeGang(op.gangId)!.crew : 'Collection lookout', maxHealth,
      armed: index === 2, attackTarget: null };
    scene.cast.push(cast); if (index === 0) bindRival(s, scene, cast, actor);
    s.peds.push(actor);
  }
  s.crime.scenes.push(scene); op.phase = 'meeting'; op.sceneId = scene.id; op.captainId = captain.id;
  s.rivals.revision = Math.min(1_000_000_000, s.rivals.revision + 1); h.capture();
  return true;
}

function stepRivalMeeting(s: GameState, scene: CrimeScene, dt: number, w: WorldDefinition, h: CrimeHooks): void {
  const op = s.rivals?.operation;
  if (!op || op.id !== scene.rivalOperationId) {
    resolve(s, scene, 'dispersed', h, 'The collection breaks up.'); return;
  }
  const offenders = living(s, scene, 'offender'), p = playerPosition(s);
  // Walking away before taking the book costs no extra lead. The same mark waits for another approach.
  if (gap(p, scene.origin) > 135 || op.phase === 'carried' && gap(p, scene.origin) > 75) {
    if (op.phase === 'carried') settleRivals(s, scene, 'prevented');
    scene.phase = 'resolved'; scene.phaseTime = 0; scene.cleanupTime = scene.elapsed + 8; h.capture(); return;
  }
  for (const { cast, actor } of offenders) {
    if (rivalVehicleDodge(s, cast, actor, w, (at, speed, stop) => walkTo(actor, at, speed, dt, s, w, stop))) continue;
    const distance = gap(actor, p), sees = distance < 23 && streetLineOfSight(s, actor, p, w);
    if (!scene.engaged) {
      const direction = (p.x - actor.x) * Math.sin(actor.heading) - (p.z - actor.z) * Math.cos(actor.heading);
      const close = s.foot.sneaking && !s.player.vehicleId ? 4 : 13;
      if (sees && (distance < 2.5 || distance < close && direction > distance * .25)) {
        scene.engaged = true;
        receipt(h, scene, 'rival_spotted', 'The lookout has seen you. Take the book or break contact; the ledger is still at the meeting.');
      } else {
        actor.moving = false; actor.mode = 'waiting';
        actor.heading = -Math.PI / 2 + Math.sin(scene.elapsed * .45 + scene.cast.indexOf(cast) * 2) * .7;
      }
    }
    if (scene.engaged) fightTarget(s, scene, cast, actor, s.player, dt, w, h);
  }
  if (op.phase === 'carried' && !offenders.length) {
    settleRivals(s, scene, 'prevented'); scene.phase = 'resolved'; scene.cleanupTime = scene.elapsed + 8; h.capture();
  }
}

function removeScene(s: GameState, scene: CrimeScene, cancel = false) {
  const operation = s.rivals?.operation;
  if (operation?.sceneId === scene.id) {
    operation.sceneId = null;
    if (operation.phase === 'meeting') { operation.phase = 'marked'; operation.reported = false; operation.secured = false; }
    s.rivals.revision = Math.min(1_000_000_000, s.rivals.revision + 1);
  }
  const ids = new Set(scene.cast.map(actor => actor.id));
  s.peds = s.peds.filter(actor => !ids.has(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !ids.has(status.targetId));
  if (scene.carTaken) {
    const car = s.vehicles.find(car => car.id === scene.carId);
    if (car && car.driver === 'traffic') {
      car.driver = null; car.role = 'parked'; car.route = []; car.routeIndex = 0;
      if (cancel || car.speed < .8) { car.vx = 0; car.vz = 0; car.speed = 0; }
    }
  }
  s.crime.scenes = s.crime.scenes.filter(other => other !== scene);
}
export function clearCityCrime(s: GameState): void {
  if (!s.crime) return;
  for (const scene of [...s.crime.scenes]) removeScene(s, scene, true);
  s.peds = s.peds.filter(actor => !actor.id.startsWith(PREFIX));
  s.combat.statuses = s.combat.statuses.filter(status => !status.targetId.startsWith(PREFIX));
  s.crime.cooldown = Math.max(s.crime.cooldown, CRIME_LIMITS.grace);
  s.crime.victimCooldown = Math.max(s.crime.victimCooldown, 120);
}
function resolve(s: GameState, scene: CrimeScene, outcome: CrimeOutcome, h: CrimeHooks, text?: string) {
  if (scene.phase === 'resolved') return;
  const definition = crimeDefinition(scene.definitionId)!;
  if (!scene.discovered) {
    // Unseen traffic and expiry never manufacture player deeds or reveal remote crime in the journal.
    scene.outcome = 'dispersed'; changePhase(scene,'resolved'); scene.cleanupTime = scene.elapsed + 8;
    s.crime.cooldown = Math.max(s.crime.cooldown,18); return;
  }
  let cash = 0;
  if (scene.playerTarget && (outcome === 'lost' || outcome === 'paid')) {
    cash = -affordableLoss(s, scene.amount); s.player.cash += cash;
    s.crime.stats.cashLost = Math.min(10_000_000, s.crime.stats.cashLost - cash); s.crime.stats.victimized++;
  } else if (scene.playerTarget && outcome === 'recovered') {
    cash = scene.amount; s.crime.stats.cashRecovered = Math.min(10_000_000, s.crime.stats.cashRecovered + cash);
  }
  const contributed = scene.playerTarget || scene.engaged || scene.assisted || scene.reportTime !== null;
  const helped = contributed && !scene.harmedLocal && ['prevented', 'recovered', 'reported'].includes(outcome);
  if (helped) s.crime.stats.prevented++;
  if (outcome === 'escaped') s.crime.stats.escaped++;
  s.crime.communityGoodwill = clamp(s.crime.communityGoodwill + (scene.harmedLocal ? -8 : helped && !scene.playerTarget ? 3 : 0), -100, 100);
  s.crime.gangHeat[scene.gangId] = clamp((s.crime.gangHeat[scene.gangId] ?? 0) +
    (outcome === 'paid' ? -3 : helped ? 5 : scene.engaged ? 3 : outcome === 'escaped' ? 1 : 0), -100, 100);
  s.crime.districtPressure[scene.district] = clamp((s.crime.districtPressure[scene.district] ?? 30) +
    (scene.harmedLocal ? 6 : helped ? -5 : outcome === 'lost' ? 4 : 1), 0, 100);
  s.crime.history.push({ serial: scene.id, definitionId: scene.definitionId, district: scene.district,
    gangId: scene.gangId, outcome, cash, at: s.time });
  s.crime.history = s.crime.history.slice(-CRIME_LIMITS.history);
  scene.outcome = outcome; changePhase(scene, 'resolved'); scene.cleanupTime = scene.elapsed + 8;
  s.crime.cooldown = Math.max(s.crime.cooldown, 18);
  if (scene.playerTarget || scene.engaged) s.crime.victimCooldown = Math.max(s.crime.victimCooldown, CRIME_LIMITS.victimCooldown);
  settleRivals(s, scene, outcome);
  // Monetary consequences and their journal record enter one checkpoint transaction.
  h.capture();
  const personalTheft = scene.playerTarget && isTheft(definition.family);
  if (scene.discovered) receipt(h, scene, 'crime_resolved', text ?? (cash < 0 ? `${definition.title} · $${-cash} lost. $${CRIME_LIMITS.cashFloor} protected.` :
    outcome === 'escaped' ? 'You got clear. Nothing was taken.' : outcome === 'reported' ? 'The responding officer takes the scene. Your report is on record.' :
    personalTheft && outcome === 'recovered' ? `You secure your wallet. The $${scene.amount} at risk stays with you.` :
    personalTheft && outcome === 'prevented' ? 'You stopped the grab. Nothing was taken.' :
    personalTheft && outcome === 'lost' ? 'The runner gets clear, but no cash could be taken.' :
    outcome === 'lost' ? definition.failure : outcome === 'dispersed' ? 'The street settles. The people involved move on.' : definition.success));
}

/** Combat receipts establish responsibility; proximity alone never makes a bystander hostile. */
export function crimeImpact(s: GameState, impact: DamageImpact, _w: WorldDefinition): void {
  if (!s.crime || impact.instigatorId !== 'player' && impact.instigatorId !== s.player.vehicleId) return;
  const scene = s.crime.scenes.find(scene => scene.phase !== 'resolved' && scene.cast.some(cast => cast.id === impact.targetId));
  if (!scene) return;
  const cast = scene.cast.find(cast => cast.id === impact.targetId)!;
  scene.engaged = true;
  if (cast.role !== 'offender') scene.harmedLocal = true;
}
function discover(s: GameState, scene: CrimeScene, w: WorldDefinition, h: CrimeHooks) {
  if (scene.discovered) return;
  const visible = members(s, scene).some(({actor}) => gap(actor, playerPosition(s)) < 48 && streetLineOfSight(s, playerPosition(s), actor, w));
  if (!visible) return;
  scene.discovered = true; s.crime.stats.witnessed++; h.capture();
  receipt(h, scene, 'crime_started', scene.rivalOperationId ? 'The marked collection is here. The ledger lies between the lookouts. Its alarm calls the police when it is taken.'
    : scene.playerTarget ? personalWarning(scene) : crimeDefinition(scene.definitionId)!.telegraph);
}
function dropProperty(s: GameState, scene: CrimeScene, at: Vec2, h: CrimeHooks) {
  if (scene.phase === 'dropped' || scene.phase === 'resolved') return;
  scene.drop = point(at); changePhase(scene, 'dropped');
  receipt(h, scene, 'crime_dropped', scene.playerTarget ? 'Your wallet is on the pavement. Secure it before the recovery window closes; the cash is still at risk.' : 'Property lies on the pavement. Reach it on foot to return it.');
}
function playerHit(s: GameState, actor: NpcState, amount: number, source: 'melee' | 'firearm', h: CrimeHooks) {
  if (s.player.vehicleId || s.player.damageCooldown > 0 || s.foot.dodgeTimer > 0 || s.player.health <= 0) return;
  const distance = Math.max(.01, gap(actor, s.player)), damage = applyPlayerDamage(s, amount);
  s.player.damageCooldown = .65;
  h.emit('combat', 'crime_damage', { x: s.player.x, z: s.player.z, value: damage, impact: {
    source, targetId: 'player', targetKind: 'player', instigatorId: actor.id, damage, fatal: s.player.health <= 0,
    directionX: (s.player.x - actor.x) / distance, directionZ: (s.player.z - actor.z) / distance, strength: .38,
  } });
}
function shoot(s: GameState, actor: NpcState, target: Vec2, w: WorldDefinition, h: CrimeHooks, targetsPlayer: boolean) {
  const distance = gap(actor, target), dx = (target.x - actor.x) / Math.max(.01, distance), dz = (target.z - actor.z) / Math.max(.01, distance);
  const range = Math.min(25, distance + 1);
  const heights = targetsPlayer ? incomingFireHeights(s, actor, range) : { range, height: 1.25, endHeight: 1.25 };
  const trace = traceShot(s, actor, dx, dz, heights.range, w, actor.id, heights.height, heights.endHeight);
  const playerContact = !s.player.vehicleId && rayActor(actor, dx, dz, playerCombatTarget(s), trace.distance);
  const hitPlayer = !!playerContact && playerContact.distance < trace.distance - 1e-6;
  const hitDistance = hitPlayer && playerContact ? playerContact.distance : trace.distance;
  const end = { x: actor.x + dx * hitDistance, z: actor.z + dz * hitDistance };
  h.emit('combat', 'crime_shot', { x: actor.x, z: actor.z, ref: actor.id, shot: {
    weapon: 'sidearm', instigatorId: actor.id, originX: actor.x, originZ: actor.z,
    fromX: actor.x, fromZ: actor.z, toX: end.x, toZ: end.z,
    fromY: heights.height, toY: heights.height + (heights.endHeight - heights.height) * hitDistance / heights.range,
    hitKind: hitPlayer || trace.kind === 'npc' || trace.kind === 'civilian' || trace.kind === 'animal' ? 'flesh' : trace.kind === 'vehicle' ? 'metal' : trace.kind === 'world' ? 'concrete' : 'none',
  } });
  if (hitPlayer) playerHit(s, actor, 9, 'firearm', h);
  else if (trace.kind === 'npc') damageNpc(s, trace.target, 10, 'firearm', dx, dz, .35, h.emit, w, actor.id);
  else if (trace.kind === 'civilian') damageCivilian(s, trace.target, 9, 'firearm', dx, dz, .35, h.emit, actor.id, w);
  else if (trace.kind === 'animal') emitAnimalDamage(s, trace.id, 9, 'firearm', h.emit, actor.id, { x: dx, z: dz });
  else if (trace.kind === 'world') impactStreetProp(s, w, trace.id, {
    source: 'firearm', damage: 9, dx, dz, strength: .35, instigatorId: actor.id,
  }, h.emit);
  else if (trace.kind === 'vehicle') {
    if (h.damageVehicle) h.damageVehicle(trace.target, 4, dx, dz, actor.id, end);
    else {
      const damage = Math.min(trace.target.health, 4); trace.target.health -= damage;
      recordVehicleDamage(trace.target, damage, dx, dz, 'firearm');
    }
  }
  panicCrowd(s, actor, 36, w);
}

function fightTarget(s: GameState, scene: CrimeScene, cast: CrimeCast, actor: NpcState, target: NpcState | GameState['player'], dt: number, w: WorldDefinition, h: CrimeHooks) {
  if (!standing(actor) || actor.stunTimer > 0 || hasCombatStatus(s, actor.id, 'stun')) {
    clearCombatTactics(actor); return;
  }
  const targetsPlayer = !('id' in target);
  if (targetsPlayer && rivalVehicleDodge(s, cast, actor, w, (at, speed, stop) => walkTo(actor, at, speed, dt, s, w, stop))) return;
  const preparedMelee = rivalForCast(s, cast)?.method === 'melee';
  const aim = targetsPlayer ? playerCombatTarget(s) : target;
  const range = gap(actor, aim), visible = streetLineOfSight(s, actor, aim, w);
  const targetId = 'id' in target ? target.id : 'player';
  const ranged = cast.armed && range > 3.5;
  if (actor.mode === 'windup') {
    if (actor.actionTimer > 0) return;
    if (cast.attackTarget === targetId && visible) {
      if (ranged && range < 23) shoot(s, actor, aim, w, h, targetsPlayer);
      else if (range < 2.25 && clearFootSegment(actor, target, w, .08)) {
        if ('id' in target) damageNpc(s, target, 8, 'melee', target.x - actor.x, target.z - actor.z, .3, h.emit, w, actor.id);
        else playerHit(s, actor, 8, 'melee', h);
      }
    }
    actor.attackCooldown = ranged ? 2.4 : preparedMelee ? 1.1 : 1.35; actor.mode = 'chase';
    return;
  }
  if (visible && range <= 35) { actor.lastKnown = point(aim); actor.searchTimer = 3; }
  if (cast.armed) {
    if (stepCombatTactics(s, actor, targetId, visible && range <= 35 ? aim : null, dt, w)) return;
  } else clearCombatTactics(actor);
  if (range > 35 || !visible) {
    actor.mode = 'suspicious';
    if (actor.searchTimer > 0) walkTo(actor, actor.lastKnown, 2.8, dt, s, w, 1.5);
    else face(actor, scene.origin);
    return;
  }
  if ((ranged && range < 22 || range < 1.8) && actor.attackCooldown <= 0) {
    face(actor, aim); actor.mode = 'windup'; actor.actionTimer = ranged ? 1.1 : preparedMelee ? .65 : .8; cast.attackTarget = targetId;
    return;
  }
  actor.mode = 'chase';
  walkTo(actor, target, 3.4, dt, s, w, ranged ? 9 : 1.5);
}
function flee(s: GameState, scene: CrimeScene, actor: NpcState, dt: number, w: WorldDefinition) {
  clearCombatTactics(actor);
  if (!standing(actor) || actor.stunTimer > 0 || hasCombatStatus(s, actor.id, 'stun') || actor.mode === 'riding') return;
  actor.mode = 'retreat'; walkTo(actor, scene.escape, 4.1, dt, s, w, .8);
}
function response(s: GameState, scene: CrimeScene, dt: number, w: WorldDefinition, h: CrimeHooks, view?: ViewBounds) {
  if (scene.reportTime === null) return false;
  if (!scene.responderArrived && scene.elapsed - scene.reportTime >= scene.responseDelay) {
    const used = s.crime.scenes.reduce((sum, current) => sum + current.cast.length, 0);
    const at = [scene.escape, {x:scene.escape.x + 20,z:scene.escape.z}, {x:scene.escape.x,z:scene.escape.z + 20},
      {x:scene.escape.x - 20,z:scene.escape.z}, {x:scene.escape.x,z:scene.escape.z - 20}]
      .find(p => safePlacement(s, p, w) && gap(p, playerPosition(s)) > 18 && clearFootSegment(p,scene.origin,w) &&
        (outsideView(p,view) || !streetLineOfSight(s,playerPosition(s),p,w)));
    if (used >= CRIME_LIMITS.actors || !at) return false;
    const id = `${PREFIX}${scene.id}-response`, actor = createActor(id, 'incident-local', at, 0);
    actor.health = 100;
    scene.cast.push({ id, role: 'responder', side: 3, gangId: '', name: 'Patrol responder', maxHealth: 100, armed: false, attackTarget: null });
    s.peds.push(actor); scene.responderArrived = true;
    receipt(h, scene, 'crime_response', 'A patrol responder is approaching the reported incident.');
  }
  if (!scene.responderArrived) return false;
  const officer = living(s, scene, 'responder')[0]?.actor;
  if (!officer) return false;
  const at = scene.drop ?? living(s, scene, 'victim')[0]?.actor ?? scene.origin;
  walkTo(officer, at, 3.8, dt, s, w, 2.2);
  for (const {actor} of living(s, scene, 'offender')) flee(s, scene, actor, dt, w);
  if (gap(officer, at) < 5 || scene.elapsed - scene.reportTime! > scene.responseDelay + 18) {
    resolve(s, scene, scene.harmedLocal ? 'dispersed' : 'reported', h,
      scene.harmedLocal ? 'The officer secures the scene, including your violence against the people there.' : undefined);
  }
  return true;
}
function takeCar(s: GameState, scene: CrimeScene, actor: NpcState, w: WorldDefinition): boolean {
  const car = s.vehicles.find(car => car.id === scene.carId);
  if (!car || !eligibleCar(s, car, w, scene)) return false;
  const destination = point(scene.escape), axis = Math.abs(Math.cos(car.heading)) > .6 ? 'z' : 'x';
  destination[axis] = clamp(car[axis] + (roll(s.crime) < .5 ? -1 : 1) * 90, w.bounds[axis === 'x' ? 'minX' : 'minZ'] + 10, w.bounds[axis === 'x' ? 'maxX' : 'maxZ'] - 10);
  const route = findStreetRoute(car, destination, w).slice(1);
  if (!route.length) return false;
  car.driver = 'traffic'; car.role = 'traffic'; car.route = route; car.routeIndex = 0;
  actor.mode = 'riding'; actor.vehicleId = car.id; scene.carTaken = true;
  changePhase(scene, 'fleeing'); return true;
}

/** A getaway driver leaves the car with it: on fire, disabled, removed or taken by the player. */
function dismount(s: GameState, scene: CrimeScene, car: VehicleState | undefined, w: WorldDefinition) {
  for (const { actor } of members(s, scene)) {
    if (actor.mode !== 'riding' || actor.vehicleId !== scene.carId) continue;
    const door = car && vehicleExitPositions(car, 2.2).find(at => clearFootSegment(at, at, w));
    if (door) { actor.x = door.x; actor.z = door.z; }
    actor.mode = 'retreat'; actor.vehicleId = null; actor.moving = false;
  }
  if (car?.driver === 'traffic') { car.driver = null; car.role = 'parked'; car.route = []; car.routeIndex = 0; }
  scene.carTaken = false;
}

function stepScene(s: GameState, scene: CrimeScene, input: GameInput, dt: number, w: WorldDefinition, h: CrimeHooks, view?: ViewBounds) {
  scene.elapsed += dt; scene.phaseTime += dt;
  const definition = crimeDefinition(scene.definitionId);
  if (!definition) { removeScene(s, scene, true); return; }
  const family = definition.family, p = playerPosition(s);
  if (scene.phase === 'resolved') {
    for (const {actor} of members(s, scene)) flee(s, scene, actor, dt, w);
    if (scene.elapsed >= scene.cleanupTime && members(s, scene).every(({actor}) => gap(actor, p) > 34 || outsideView(actor, view))) removeScene(s, scene);
    return;
  }
  discover(s, scene, w, h);
  observeRivals(s, scene, w, h);
  if (scene.rivalOperationId) { stepRivalMeeting(s, scene, dt, w, h); return; }
  const offenders = living(s, scene, 'offender'), victim = living(s, scene, 'victim')[0]?.actor;
  const leader = offenders[0]?.actor;
  if (scene.cast.some(cast => cast.role === 'victim') && !victim) {
    resolve(s,scene,scene.harmedLocal ? 'dispersed' : 'lost',h, 'The resident is down. This intervention cannot be recorded as a rescue.'); return;
  }
  if (scene.carTaken) {
    const car = s.vehicles.find(car => car.id === scene.carId), driver = members(s, scene, 'offender')[0]?.actor;
    if (driver && car && driver.mode === 'riding') { driver.x = car.x; driver.z = car.z; }
    if (car && car.driver === 'player') {
      dismount(s, scene, car, w);
      resolve(s, scene, 'prevented', h, 'You take the getaway car. The driver bails out on foot.'); return;
    }
    if (!car || car.health <= 0 || car.damage?.burning || car.driver !== 'traffic') {
      dismount(s, scene, car, w);
      resolve(s, scene, 'lost', h, car?.damage?.burning && car.health > 0
        ? 'The getaway car catches fire. The driver bails out, and its owner has lost the vehicle.'
        : 'The getaway car is disabled, but its owner has lost the vehicle.'); return;
    }
  }
  if (scene.harmedLocal && victim) flee(s, scene, victim, dt, w);
  if (gap(scene.origin, p) > 145 || scene.elapsed > 130) {
    resolve(s, scene, scene.playerTarget && scene.grabbed ? 'lost' : scene.playerTarget ? 'escaped' : 'dispersed', h); return;
  }
  if (scene.reportTime !== null && !scene.responderArrived) {
    const prepared = offenders.filter(({ cast }) => rivalForCast(s, cast)?.method === 'reported');
    for (const { actor } of prepared) flee(s, scene, actor, dt, w);
    if (prepared.length && prepared.every(({ actor }) => gap(actor, scene.escape) < 2)) {
      resolve(s, scene, 'reported', h, 'The collector recognized the warning and left. Your report still stopped the collection.'); return;
    }
    if (prepared.length) { response(s, scene, dt, w, h, view); return; }
  }
  if (response(s, scene, dt, w, h, view)) return;
  if (scene.grabbed && scene.phase === 'fleeing' && !scene.carTaken &&
    members(s,scene,'offender').some(({actor}) => actor.stunTimer > 0 || !standing(actor)))
    dropProperty(s,scene,members(s,scene,'offender')[0]?.actor ?? scene.origin,h);
  if (!offenders.length && family !== 'aftermath') {
    if (scene.grabbed) dropProperty(s, scene, members(s, scene, 'offender')[0]?.actor ?? scene.origin, h);
    else if (family === 'evidence') { scene.drop ??= point(scene.origin); if (scene.phase !== 'dropped') changePhase(scene, 'dropped'); }
    else { resolve(s, scene, scene.harmedLocal || !victim && !scene.playerTarget ? 'dispersed' : 'prevented', h); return; }
  }
  if (scene.phase === 'dropped') {
    for (const {actor} of offenders) flee(s, scene, actor, dt, w);
    if (victim && !scene.harmedLocal) face(victim, p);
    if (scene.phaseTime > 35) resolve(s, scene, scene.playerTarget && scene.grabbed ? 'lost' : 'dispersed', h);
    return;
  }
  if (scene.playerTarget && (s.player.vehicleId || leader && gap(leader, p) > 30 && scene.phase !== 'approach')) {
    resolve(s, scene, scene.grabbed ? 'lost' : 'escaped', h); return;
  }
  if (scene.phase === 'approach') {
    if (family === 'aftermath' || family === 'evidence') {
      scene.drop = point(scene.origin); changePhase(scene, family === 'aftermath' ? 'active' : 'warning');
    } else if (leader) {
      const car = s.vehicles.find(car => car.id === scene.carId);
      const target = scene.playerTarget ? s.player : family === 'vehicle' && car ? vehicleExitPositions(car, 2.2).find(at => clearFootSegment(at, at, w)) ?? scene.origin : victim ?? scene.origin;
      if (victim) face(victim, leader);
      if (gap(leader, target) < (scene.playerTarget ? 7 : 4)) {
        changePhase(scene, 'warning');
        if (scene.discovered) receipt(h, scene, 'crime_warning', scene.playerTarget ? personalWarning(scene) : definition.description);
      } else { leader.mode = 'chase'; walkTo(leader, target, isTheft(family) ? 2.6 : 1.8, dt, s, w, 3); }
      if (scene.phaseTime > 35) resolve(s, scene, 'dispersed', h);
    }
    return;
  }
  if (scene.phase === 'warning') {
    if (leader) {
      const target = scene.playerTarget ? s.player : victim ?? scene.origin;
      face(leader, target);
      if (scene.playerTarget && isTheft(family) && scene.phaseTime > 2) walkTo(leader, target, family === 'snatch' ? 3.8 : 1.9, dt, s, w, 1.6);
    }
    if (scene.discovered && scene.elapsed - scene.lastBark > 14 && leader && definition.barks.length) {
      scene.lastBark = scene.elapsed;
      const lines = scene.playerTarget && isTheft(family) ? ['Just passing. Keep walking.', 'Easy. No trouble.', 'What are you looking at?'] : definition.barks;
      receipt(h, scene, 'crime_bark', choose(s.crime, lines), 'dialogue', 'Nearby voices');
    }
    if (scene.phaseTime >= scene.warningSeconds || scene.engaged) changePhase(scene, 'active');
    return;
  }
  if (scene.phase === 'fleeing') {
    if (scene.carTaken) {
      const car = s.vehicles.find(car => car.id === scene.carId);
      if (scene.phaseTime > 18 || car && gap(car, p) > 70) resolve(s, scene, 'lost', h);
      return;
    }
    for (const {actor} of offenders) flee(s, scene, actor, dt, w);
    if (leader && (gap(leader, scene.escape) < 2 || scene.phaseTime > 28)) resolve(s, scene, scene.grabbed ? 'lost' : scene.engaged ? 'prevented' : 'dispersed', h);
    return;
  }
  stepActive(s,scene,input,dt,w,h);
}

function stepActive(s: GameState, scene: CrimeScene, input: GameInput, dt: number, w: WorldDefinition, h: CrimeHooks) {
  const definition = crimeDefinition(scene.definitionId)!, family = definition.family;
  const offenders = living(s, scene, 'offender'), leader = offenders[0]?.actor, victim = living(s, scene, 'victim')[0]?.actor;
  // Being nearby is not hostility. Only a deliberate threat or intervention changes the target.
  if (scene.playerTarget && leader && !scene.engaged && input.deliberateAim &&
    (s.combat.equipped !== 'unarmed' || s.arsenal.equipped !== 'unarmed') && gap(leader, s.player) < 12 && streetLineOfSight(s, leader, s.player, w)) {
    const dx = leader.x - s.player.x, dz = leader.z - s.player.z, ax = input.aimX ?? 0, az = input.aimZ ?? 0;
    if (dx * ax + dz * az > 0 && Math.abs(dx * az - dz * ax) < 1.2) { resolve(s, scene, 'prevented', h, 'The offender backs down. Your cash stays with you.'); return; }
  }
  if (isTheft(family)) {
    if (!leader) return;
    const target = scene.playerTarget ? s.player : victim;
    if (!target) { resolve(s, scene, 'dispersed', h); return; }
    if (scene.engaged && (leader.health < 45 || leader.mode === 'stunned')) { resolve(s,scene,'prevented',h); return; }
    walkTo(leader, target, family === 'snatch' ? 5 : 2.8, dt, s, w, 1.15);
    if (gap(leader, target) < 1.65 && clearFootSegment(leader, target, w, .1) && scene.phaseTime > 2) {
      scene.grabbed = true; changePhase(scene, 'fleeing');
      receipt(h, scene, 'crime_warning', scene.playerTarget ? `A hand catches your wallet. $${scene.amount} at risk. Stop the runner or get to the dropped property.` : 'The thief has the property and is running.');
    } else if (scene.phaseTime > 18) resolve(s, scene, scene.playerTarget ? 'escaped' : 'dispersed', h);
  } else if (demandFamily(family)) {
    if (family === 'scam') {
      if (leader) face(leader, scene.playerTarget ? s.player : victim ?? scene.origin);
      if (scene.engaged || scene.phaseTime > 18) resolve(s, scene, scene.engaged ? 'prevented' : scene.playerTarget ? 'escaped' : 'lost', h);
    } else if (leader) {
      const target = scene.playerTarget ? s.player : victim;
      if (target) {
        for (const {cast,actor} of offenders) {
          if (scene.engaged || scene.playerTarget && scene.phaseTime > (family === 'extortion' ? 14 : 9))
            fightTarget(s, scene, cast, actor, scene.engaged ? s.player : target, dt, w, h);
          else face(actor,target);
        }
      }
      if (!scene.playerTarget && !scene.engaged && scene.phaseTime > (family === 'extortion' ? 24 : 18)) { scene.grabbed = true; changePhase(scene, 'fleeing'); }
      else if (scene.phaseTime > 30) resolve(s, scene, scene.playerTarget ? 'escaped' : 'dispersed', h);
    }
  } else if (family === 'vehicle') {
    const car = s.vehicles.find(car => car.id === scene.carId);
    if (!car || car.driver && car.driver !== 'traffic') { resolve(s, scene, 'prevented', h); return; }
    if (leader && !scene.engaged) {
      const door = vehicleExitPositions(car, 2.1).find(at => clearFootSegment(at, at, w));
      if (door) {
        walkTo(leader, door, 2.8, dt, s, w, .8);
        if (gap(leader, door) < 1.2 && scene.phaseTime > 7 && !takeCar(s, scene, leader, w)) resolve(s, scene, 'dispersed', h);
      }
    } else if (leader) fightTarget(s, scene, scene.cast.find(cast => cast.id === leader.id)!, leader, s.player, dt, w, h);
  } else if (family === 'escort') {
    if (!victim) { resolve(s, scene, 'lost', h); return; }
    if (scene.assisted && !scene.harmedLocal) {
      if (gap(s.player, victim) < 13) walkTo(victim, scene.escape, 2.2, dt, s, w, 1.2);
      if (gap(victim, scene.escape) < 2) { resolve(s, scene, 'prevented', h, 'The resident reaches a clear street. Your help is recorded.'); return; }
    } else face(victim, leader ?? s.player);
    for (const {cast, actor} of offenders) fightTarget(s, scene, cast, actor, scene.engaged ? s.player : victim, dt, w, h);
  } else if (family === 'evidence') {
    scene.drop ??= point(scene.origin);
    if (leader && scene.engaged) fightTarget(s, scene, scene.cast.find(cast => cast.id === leader.id)!, leader, s.player, dt, w, h);
    else if (leader) { walkTo(leader, scene.drop, 1.6, dt, s, w, 1.7); if (scene.phaseTime > 24) { scene.grabbed = true; changePhase(scene, 'fleeing'); } }
  } else if (family === 'deal' || family === 'gang-clash') {
    for (const {cast, actor} of offenders) {
      const rival = offenders.find(other => other.cast.side !== cast.side)?.actor;
      const target = scene.engaged ? s.player : rival;
      if (target) fightTarget(s, scene, cast, actor, target, dt, w, h);
    }
    const sides = new Set(offenders.map(({cast}) => cast.side));
    if (sides.size < 2 && !scene.engaged || scene.phaseTime > (family === 'deal' ? 12 : 24)) changePhase(scene, 'fleeing');
  } else if (family === 'vandalism') {
    if (leader && scene.engaged) fightTarget(s, scene, scene.cast.find(cast => cast.id === leader.id)!, leader, s.player, dt, w, h);
    else if (leader) {
      const car = s.vehicles.find(car => car.id === scene.carId);
      if (car && car.driver === null && car.role === 'parked') {
        const door = vehicleExitPositions(car, 2.2).find(at => clearFootSegment(at, at, w));
        if (door) walkTo(leader, door, 2.1, dt, s, w, 1);
        if (gap(leader, car) < 4 && scene.elapsed - scene.lastDamage > 2 && car.health > 40) {
          const damage = Math.min(4, car.health - 40); car.health -= damage; recordVehicleDamage(car, damage, car.x - leader.x, car.z - leader.z, 'melee');
          leader.mode = 'windup'; leader.actionTimer = .65; scene.lastDamage = scene.elapsed;
          h.emit('combat', 'crime_damage', { x:car.x,z:car.z,value:damage,impact:{source:'melee',targetId:car.id,targetKind:'vehicle',instigatorId:leader.id,
            damage,fatal:false,strength:.25,directionX:car.x-leader.x,directionZ:car.z-leader.z} });
        }
      } else { face(leader, scene.origin); if (leader.actionTimer <= 0) { leader.mode = 'windup'; leader.actionTimer = 1.2; } }
      if (scene.phaseTime > 16) changePhase(scene, 'fleeing');
    }
  } else if (family === 'aftermath') {
    for (const {actor} of living(s, scene, 'victim')) face(actor, playerPosition(s));
    if (!victim) { resolve(s, scene, 'dispersed', h); return; }
  }
  if (scene.phase === 'active' && scene.phaseTime > scene.limit) resolve(s, scene, scene.playerTarget ? 'escaped' : scene.harmedLocal ? 'dispersed' : 'lost', h);
}

export function stepCityCrime(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: CrimeHooks, view?: ViewBounds): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  if (!s.crime) s.crime = createCrimeState(s.seed);
  // Authored work and unavailable states still cancel street risk outright.
  if (!crimeAvailable(s)) {
    if (s.crime.scenes.length) clearCityCrime(s);
    return;
  }
  s.crime.cooldown = Math.max(0, s.crime.cooldown - dt);
  s.crime.victimCooldown = Math.max(0, s.crime.victimCooldown - dt);
  s.crime.nextThink = Math.max(0, s.crime.nextThink - dt);
  // A protected radius only suppresses new incidents. A live scene settles with
  // a recorded outcome, and its actors retire through the usual resolved cleanup.
  const sheltered = protectedPoint(playerPosition(s), w);
  if (sheltered) for (const scene of activeScenes(s)) {
    const lost = scene.playerTarget && scene.grabbed;
    if (scene.carTaken) dismount(s, scene, s.vehicles.find(car => car.id === scene.carId), w);
    resolve(s, scene, lost ? 'lost' : scene.playerTarget ? 'escaped' : 'dispersed', h,
      lost ? undefined : 'You reach a safe stretch. The street scene breaks off behind you.');
  }
  for (const scene of [...s.crime.scenes]) stepScene(s, scene, input, dt, w, h, view);
  if (sheltered || s.crime.nextThink > 0) return;
  s.crime.nextThink = 1;
  if (s.rivals?.operation) { if (!s.noScript?.active) stageRivalMeeting(s, w, h, view); return; }
  const district = districtAt(s.player.x, s.player.z);
  if (district) s.crime.districtPressure[district.id] = Math.max(0, (s.crime.districtPressure[district.id] ?? 30) - .015);
  if (s.noScript?.active || s.crime.cooldown > 0 || s.crime.scenes.length >= CRIME_LIMITS.scenes || s.wanted.phase !== 'clear' ||
    s.street.scene || s.street.ride || s.street.aid || !district || s.crime.serial >= 999_999 || !!s.worldIncidents?.scene) return;
  s.crime.cooldown = 4;
  spawnScene(s, w, h, view);
}

type CrimeAction = { scene: CrimeScene; kind: 'pay' | 'interrupt' | 'recover' | 'report' | 'escort' | 'evidence' | 'assist' | 'ledger'; prompt: string };
function crimeAction(s: GameState, w: WorldDefinition): CrimeAction | undefined {
  if (!crimeAvailable(s) || s.player.vehicleId) return;
  const candidates = activeScenes(s).filter(scene => scene.discovered).sort((a,b) => Number(b.playerTarget) - Number(a.playerTarget) || gap(a.origin,s.player) - gap(b.origin,s.player));
  for (const scene of candidates) {
    const definition = crimeDefinition(scene.definitionId)!;
    const leader = living(s, scene, 'offender')[0]?.actor, victim = living(s, scene, 'victim')[0]?.actor;
    const reachable = (at: Vec2, distance = 3.2) => gap(s.player, at) <= distance && clearFootSegment(s.player, at, w, .12) && streetLineOfSight(s, s.player, at, w);
    if (scene.rivalOperationId) {
      if (scene.drop && s.rivals.operation?.id === scene.rivalOperationId && s.rivals.operation.phase === 'meeting' && reachable(scene.drop, 2.2))
        return { scene, kind: 'ledger', prompt: 'Take the collection ledger · alarm will call police' };
      continue;
    }
    if (scene.phase === 'dropped' && scene.drop && reachable(scene.drop)) return { scene, kind:'recover', prompt:scene.playerTarget ? 'Secure your wallet · prevent the loss' : 'Recover and return the stolen property' };
    if (definition.family === 'aftermath' && victim && reachable(victim)) return {scene,kind:'assist',prompt:'Check on the shaken resident'};
    if (definition.family === 'escort' && victim && reachable(victim) && !scene.assisted && !scene.harmedLocal) return {scene,kind:'escort',prompt:'Walk the resident to a clear street'};
    if (definition.family === 'evidence' && scene.drop && reachable(scene.drop)) return {scene,kind:'evidence',prompt:'Secure the papers for their owner'};
    if (leader && reachable(leader, 3.6) && scene.phase === 'fleeing' && scene.grabbed && !scene.carTaken)
      return {scene,kind:'interrupt',prompt:'Catch the runner · secure the property'};
    if (leader && reachable(leader, 3.6) && scene.phase !== 'fleeing') {
      if (scene.playerTarget && demandFamily(definition.family) && !scene.engaged) {
        const amount = affordableLoss(s, scene.amount);
        return amount > 0 ? {scene,kind:'pay',prompt:definition.family === 'scam' ? `Accept the dubious offer · pay $${amount}` : `Comply with the demand · pay $${amount}`} :
          {scene,kind:'interrupt',prompt:'Show empty pockets and back away'};
      }
      if (!scene.engaged && !scene.harmedLocal) return {scene,kind:'interrupt',prompt:isTheft(definition.family) ? 'Call out the thief' : definition.family === 'scam' ? 'Warn the customer' : 'Step in and challenge the demand'};
    }
    const at = scene.drop ?? victim ?? leader ?? scene.origin;
    if (!scene.playerTarget && scene.reportTime === null && reachable(at, 27) && gap(s.player, at) > 5)
      return {scene,kind:'report',prompt:'Report the incident · request a patrol'};
  }
}
export function crimePrompt(s: GameState, w: WorldDefinition): string | null { return crimeAction(s, w)?.prompt ?? null; }
export function interactCrime(s: GameState, w: WorldDefinition, h: CrimeHooks): boolean {
  const action = crimeAction(s, w);
  if (!action) return false;
  const {scene,kind} = action, definition = crimeDefinition(scene.definitionId)!;
  if (kind === 'ledger') {
    if (!h.reportCrime) return false;
    scene.assisted = true;
    takeRivalLedger(s, scene, { ...h, reportCrime: h.reportCrime });
  } else if (kind === 'pay') resolve(s, scene, 'paid', h, `${definition.title} · $${affordableLoss(s, scene.amount)} paid. The crew lets you go.`);
  else if (kind === 'report') {
    scene.reportTime = scene.elapsed;
    receipt(h, scene, 'crime_reported', 'Report taken. Keep a safe distance while a patrol responder approaches.');
  } else if (kind === 'escort') {
    scene.assisted = true; changePhase(scene, 'active');
    receipt(h, scene, 'crime_warning', 'Stay near the resident and keep the pursuers away. They are heading to a clear street.');
  } else if (kind === 'recover' || kind === 'evidence' || kind === 'assist') {
    scene.assisted = true;
    resolve(s, scene, scene.harmedLocal ? 'dispersed' : kind === 'recover' ? 'recovered' : 'prevented', h);
  } else if (scene.grabbed || definition.danger === 1 || isTheft(definition.family) || definition.family === 'scam') {
    scene.assisted = true;
    if (scene.grabbed) dropProperty(s, scene, living(s, scene, 'offender')[0]?.actor ?? scene.origin, h);
    else resolve(s, scene, 'prevented', h);
  } else {
    scene.engaged = true; changePhase(scene, 'active');
    receipt(h, scene, 'crime_warning', 'The crew turns toward you. Dodge, defend yourself, or get clear.');
  }
  return true;
}

export function crimeActor(s: GameState, id: string): CrimeActorView | undefined {
  if (!id.startsWith(PREFIX)) return;
  const scene = s.crime?.scenes.find(scene => scene.cast.some(cast => cast.id === id)), cast = scene?.cast.find(cast => cast.id === id);
  if (!scene || !cast) return;
  const gang = crimeGang(cast.gangId), definition = crimeDefinition(scene.definitionId);
  const revealed = cast.role === 'responder' || scene.discovered && (scene.phase !== 'approach' || !definition || !isTheft(definition.family));
  return { name:cast.name,rivalId:cast.rivalId,color:cast.role === 'responder' ? 0x738ca7 : cast.role === 'victim' ? 0xb9ac93 : gang?.color ?? 0x81746c,
    maxHealth:cast.maxHealth,weapon:cast.armed && scene.phase === 'active' ? 'sidearm' : undefined,revealed,
    faction:cast.role === 'responder' ? 'Vesper patrol' : gang?.name ?? 'Local resident',gangId:cast.gangId,role:cast.role };
}
function sceneTarget(s: GameState, scene: CrimeScene): Vec2 {
  if (scene.assisted && crimeDefinition(scene.definitionId)?.family === 'escort') return point(scene.escape);
  if (scene.drop) return point(scene.drop);
  return point(living(s, scene, 'offender')[0]?.actor ?? living(s, scene, 'victim')[0]?.actor ?? scene.origin);
}
export function crimeView(s: GameState): CrimeView | undefined {
  if (!s.crime || s.safehouse.inside || s.recoveryTimer) return;
  const scene = [...s.crime.scenes].filter(scene => scene.discovered && scene.phase !== 'resolved' && gap(sceneTarget(s, scene), playerPosition(s)) < 95)
    .sort((a,b) => Number(b.playerTarget || b.engaged) - Number(a.playerTarget || a.engaged) || gap(sceneTarget(s,a),s.player) - gap(sceneTarget(s,b),s.player))[0];
  if (!scene) return;
  if (scene.rivalOperationId) return { id: scene.id, title: rivalMeeting(scene.gangId)?.name ?? 'Crew collection',
    phase: scene.drop ? 'Collection ledger' : 'Escape', detail: 'A captain, two lookouts and a collection book. The street is your approach.',
    hint: scene.drop ? 'Reach the ledger on foot. Sneak behind the lookouts or fight through. Taking it trips the collection alarm.'
      : 'The ledger is in your hands. Leave the crew behind and lose the police.',
    faction: crimeGang(scene.gangId)?.crew ?? 'Collection crew', target: sceneTarget(s, scene), threatened: scene.engaged,
    amount: 0, moneyLabel: scene.drop ? 'LEDGER · WIRED ALARM' : 'LEDGER TAKEN' };
  const definition = crimeDefinition(scene.definitionId)!, threatened = scene.playerTarget || scene.engaged;
  const hint = scene.reportTime !== null ? 'Keep clear. A patrol responder is on the way.' : scene.phase === 'dropped' ? 'Reach the property on foot and use the interaction prompt.' :
    scene.playerTarget && isTheft(definition.family) ? scene.grabbed ? 'Stop the runner and secure the property, or accept the capped loss.' : 'Keep your distance. Run, dodge, or call them out when close.' :
    scene.playerTarget ? definition.family === 'scam' ? 'Walk away to refuse. Paying accepts the risk.' : 'You can leave, defend yourself, or comply using the nearby prompt.' :
    scene.assisted ? 'Stay close to the resident until they reach a clear street.' : definition.family === 'aftermath' ? 'Approach the resident and use the prompt to check on them.' : 'Approach to intervene, or report from a safe distance.';
  const personalTheftDetail = scene.phase === 'dropped' ? 'Your wallet is on the pavement. Secure it before the recovery window closes.' :
    scene.grabbed ? 'The runner has your wallet. Stop them and secure it before the cash is lost.' : personalWarning(scene);
  const secondsLeft = scene.reportTime !== null ? Math.max(0, scene.responseDelay - (scene.elapsed - scene.reportTime)) :
    scene.phase === 'dropped' ? Math.max(0,35-scene.phaseTime) : scene.phase === 'warning' ? Math.max(0,scene.warningSeconds-scene.phaseTime) : undefined;
  return {id:scene.id,title:definition.title,phase:scene.reportTime !== null ? 'Police response' : publicPhase[scene.phase],
    detail:scene.playerTarget && isTheft(definition.family) ? personalTheftDetail : scene.playerTarget && demandFamily(definition.family) ? definition.demand : definition.description,hint,
    faction:crimeGang(scene.gangId)?.crew ?? 'Unidentified crew',target:sceneTarget(s,scene),threatened,secondsLeft,
    amount:scene.amount,moneyLabel:scene.playerTarget ? isTheft(definition.family) ? `$${scene.amount} at risk` : `Demand · $${affordableLoss(s,scene.amount)}` : ''};
}
export function crimeMapMarkers(s: GameState): CrimeMapMarker[] {
  if (!s.crime || s.safehouse.inside) return [];
  return activeScenes(s).filter(scene => scene.discovered && gap(sceneTarget(s,scene),playerPosition(s)) < 145).map(scene => ({id:scene.id,
    at:sceneTarget(s,scene),label:scene.rivalOperationId ? 'Collection ledger' : crimeDefinition(scene.definitionId)!.title,kind:scene.drop ? 'recovery' : scene.playerTarget || scene.engaged ? 'threat' : 'incident',
    color:crimeGang(scene.gangId)?.color ?? 0xb89875}));
}
export function crimeObjective(s: GameState): Objective | null {
  const view = crimeView(s);
  if (!view || !view.threatened && !s.crime.scenes.some(scene => scene.id === view.id && scene.assisted)) return null;
  return { crime:view.id,title:view.title,detail:view.hint,target:view.target,label:view.phase.toUpperCase(),progress:0 };
}
