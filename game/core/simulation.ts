import { APRON, CIRCUIT, PUMP_STOP, RELAY, SHOP_RETURN, TEST_CAR, TEST_DONE } from '../siren-test';
import type { Checkpoint, Collider, GameEvent, GameInput, GameState, MissionStage, Objective, Vec2, VehicleKind, VehicleRole, VehicleSnapshot, VehicleSpec, VehicleState, ViewBounds, WorldDefinition } from './types';
import { clearRouteSegment, clearIndexedRouteSegment, findStreetRoute, routeDistance, worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import { campaignDestination, campaignObjective, CAMPAIGN_VEHICLE_IDS, createCampaign, currentCampaignVehicle } from './campaign';
import { CAMPAIGN_CONTACTS, CAMPAIGN_LOCATIONS, CAMPAIGN_MISSIONS, CAMPAIGN_RIVAL_ROUTE } from '../campaign-content';
import { actorSnapshots, companionExitVehicle, createFootState, restoreActors, stepActors, stepFootActions } from './actors';
import { interactMission03, mission03Interaction, updateMission03, type Mission03Hooks } from './mission03';
import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { awaitingTicket, canRecoverBag, interactPrologue, prologueInteraction, prologueObjective } from './prologue';
import { clearFootSegment } from './foot-navigation';
import { createArsenal, equipWeapon, stepArsenal } from './weapons';
import { snapshotLoadout } from '../arsenal';
import { supplyLead } from '../supplies';
import { claimNearbyLocker, lockerPrompt, nearbyLocker, stepSupplies } from './supplies';
import { createCityState, snapshotCity, cityInteractionPrompt, interactCity, stepCity, cityObjective, recordCityVehicleDamage, type CityHooks } from './city-life';

export const FIXED_STEP = 1 / 60;
export const EMPTY_INPUT: GameInput = { throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false, attack: false, dodge: false, sneak: false, command: false, aimX: 0, aimZ: 0 };
export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  compact: { name: 'Aster Hatch', acceleration: 14.5, topSpeed: 29, reverseSpeed: 8, grip: 9.4, turnRate: 2.5, brakeForce: 26, mass: 1, width: 1.9, length: 3.8, color: 0xd6a348 },
  sedan: { name: 'Crown Regent', acceleration: 13.5, topSpeed: 34, reverseSpeed: 8.5, grip: 8.2, turnRate: 2.02, brakeForce: 25, mass: 1.45, width: 2.1, length: 4.8, color: 0xd7d4c3 },
  coupe: { name: 'Vandal GT', acceleration: 19, topSpeed: 40, reverseSpeed: 10, grip: 6.7, turnRate: 2.18, brakeForce: 27, mass: 1.18, width: 2, length: 4.25, color: 0x9a3f35 },
  van: { name: 'Union Panel', acceleration: 10, topSpeed: 25, reverseSpeed: 7, grip: 8, turnRate: 1.62, brakeForce: 22, mass: 2.1, width: 2.3, length: 5.05, color: 0x61776b },
  patrol: { name: 'Vesper Patrol', acceleration: 15, topSpeed: 32, reverseSpeed: 8, grip: 8.7, turnRate: 2.14, brakeForce: 28, mass: 1.6, width: 2.1, length: 4.8, color: 0x24383f },
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const copyPoint = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const near = (a: Vec2, b: Vec2, r: number) => distance(a, b) < r;
const outsideView = (p: Vec2, view: ViewBounds, margin = 8) => p.x < view.minX - margin || p.x > view.maxX + margin || p.z < view.minZ - margin || p.z > view.maxZ + margin;
const snapshotVehicle = (car: VehicleState, minimumHealth = 0): VehicleSnapshot => ({ id: car.id, kind: car.kind, x: car.x, z: car.z, heading: car.heading, health: Math.max(minimumHealth, car.health), color: car.color });
function random(s: GameState) { s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0; return s.rng / 4294967296; }
function emit(s: GameState, type: GameEvent['type'], key: string, extra: Partial<GameEvent> = {}) {
  s.events.push({ ...extra, id: ++s.eventSerial, type, key });
  if (s.events.length > 80) s.events.splice(0, s.events.length - 80);
}
function vehicle(id: string, kind: VehicleKind, role: VehicleRole, p: Vec2, heading = 0): VehicleState {
  return { id, kind, role, name: VEHICLE_SPECS[kind].name, ...copyPoint(p), heading, vx: 0, vz: 0, speed: 0, health: 100,
    previous: { ...copyPoint(p), heading }, color: VEHICLE_SPECS[kind].color, steering: 0, wheelSpin: 0, brakeLight: false, siren: false,
    driver: role === 'traffic' ? 'traffic' : role === 'police' ? 'police' : null,
    route: [], routeIndex: 0, aiTimer: 0, stuckTimer: 0, reverseTimer: 0, damageCooldown: 0, wreckTimer: 0 };
}
function clearWanted(p: Vec2): GameState['wanted'] { return { phase: 'clear', tier: 0, timer: 0, elapsed: 0, lostTimer: 0, captureTimer: 0, lastKnown: copyPoint(p), spawned: false }; }
function makeLoop(x0: number, z0: number, x1: number, z1: number): Vec2[] {
  return [{ x: x0 + 3, z: z0 + 3 }, { x: x1 - 3, z: z0 + 3 }, { x: x1 - 3, z: z1 - 3 }, { x: x0 + 3, z: z1 - 3 }];
}
function populationTargets(w: WorldDefinition) {
  const blocks = Math.max(0, w.roads.vertical.length - 1) * Math.max(0, w.roads.horizontal.length - 1);
  return { traffic: blocks ? Math.min(56, Math.max(8, Math.ceil(blocks * .45))) : 0,
    parked: blocks > 12 ? Math.min(30, Math.floor(blocks / 4)) : 0 };
}
/** Ambient cars plus reserved room for contracts, player cars and two responders. */
export function vehiclePopulationLimit(w: WorldDefinition): number {
  const targets = populationTargets(w); return Math.max(19, targets.traffic + targets.parked + 16);
}
function spawnTraffic(s: GameState, w: WorldDefinition) {
  const xs = [...w.roads.vertical].sort((a, b) => a - b), zs = [...w.roads.horizontal].sort((a, b) => a - b);
  const index = worldCollisionIndex(w), targets = populationTargets(w);
  const kinds: VehicleKind[] = ['sedan', 'compact', 'van', 'coupe', 'sedan', 'compact', 'van', 'sedan'];
  const paints = [0x5b7778, 0xa66b49, 0x60795f, 0xb2a99a, 0x384454, 0x8b535e, 0xc4a45e, 0x728084];
  const originalGrid = [-80, 0, 80].every(n => xs.includes(n) && zs.includes(n));
  const coreLoops = originalGrid ? [makeLoop(-80, -80, 0, 0), makeLoop(0, -80, 80, 0), makeLoop(-80, 0, 0, 80), makeLoop(0, 0, 80, 80)] : [];
  const outerLoops: Vec2[][] = [];
  for (let x = 0; x < xs.length - 1; x++) for (let z = 0; z < zs.length - 1; z++) {
    if (originalGrid && [-80, 0].includes(xs[x]) && [-80, 0].includes(zs[z])) continue;
    const loop = makeLoop(xs[x], zs[z], xs[x + 1], zs[z + 1]);
    if (loop.every((p, i) => clearIndexedRouteSegment(p, loop[(i + 1) % loop.length], w, index, 1.4))) outerLoops.push(loop);
  }
  const coreCount = originalGrid ? Math.min(8, targets.traffic) : 0;
  const extraCount = targets.traffic - coreCount;
  for (let i = 0; i < targets.traffic; i++) {
    const route = i < coreCount ? coreLoops[i % coreLoops.length]
      : outerLoops[Math.floor((i - coreCount) * outerLoops.length / Math.max(1, extraCount))];
    if (!route) continue;
    const leg = Math.floor(i / 2) % 4, a = route[leg], b = route[(leg + 1) % 4];
    const t = .23 + random(s) * .45;
    const car = vehicle(`traffic-${i}`, kinds[i % kinds.length], 'traffic', { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, Math.atan2(b.x - a.x, -(b.z - a.z)));
    if (i >= coreCount && s.vehicles.some(other => distance(car, other) < 8)) continue;
    car.route = route.map(copyPoint); car.routeIndex = (leg + 1) % route.length; car.color = paints[i % paints.length]; car.speed = 8;
    car.vx = Math.sin(car.heading) * 8; car.vz = -Math.cos(car.heading) * 8; s.vehicles.push(car);
  }
  // Curbside cars outside the original mission cluster provide rides throughout the city.
  const spaces: Vec2[] = [];
  for (const x of xs) for (let z = 0; z < zs.length - 1; z++) {
    const point = { x: x + 5.1, z: (zs[z] + zs[z + 1]) / 2 };
    if (point.x > -140 && point.x < 300 && point.z > -140) continue;
    if (clearIndexedRouteSegment(point, point, w, index, 2.7)
      && Object.values(w.locations).every(p => distance(p, point) > 14)) spaces.push(point);
  }
  for (let i = 0; i < targets.parked && spaces.length; i++) {
    const point = spaces[Math.floor(i * spaces.length / targets.parked)];
    if (s.vehicles.some(car => distance(car, point) < 8)) continue;
    const car = vehicle(`city-parked-${i}`, kinds[(i + 1) % kinds.length], 'parked', point, i % 2 ? Math.PI : 0);
    car.color = paints[(i + 3) % paints.length]; s.vehicles.push(car);
  }
}
export function createGame(w: WorldDefinition, seed = 1998): GameState {
  const starter = vehicle('starter', 'compact', 'parked', w.locations.starter); starter.driver = 'player';
  const target = vehicle('crown', 'sedan', 'mission', w.locations.target, Math.PI / 2); target.name = 'Crown fleet sedan';
  const s: GameState = {
    time: 0, tick: 0, seed: seed >>> 0, rng: seed >>> 0,
    vehicles: [starter, target, vehicle('parked-coupe', 'coupe', 'parked', { x: -90, z: 34 }), vehicle('parked-van', 'van', 'parked', { x: 15, z: 91 }, Math.PI / 2)],
    player: { ...copyPoint(starter), heading: 0, vehicleId: starter.id, health: 100, cash: 250, moving: false, sprinting: false, damageCooldown: 0 },
    wanted: clearWanted(starter),
    mission: { id: 'P00', stage: 'offer', completed: false, elapsed: 0, stageTime: 0, deliveryRewarded: false, rewarded: false, evidence: false, satchelRecovered: false, targetWrecked: false, failures: 0 },
    campaign: createCampaign(), city: createCityState(),
    peds: [], foot: createFootState(), arsenal: createArsenal(),
    sideJob: { active: false, carId: null, completed: 0, payout: 175 }, events: [], eventSerial: 0, rewardLedger: [], checkpoint: null as unknown as Checkpoint,
    stats: { distance: 0, collisions: 0, topSpeed: 0, pursuitsEscaped: 0, completedJobs: 0 }, interactHeld: false, recoveryTimer: 0, recoveryReason: null,
    disturbance: { incidents: [], lastIncidentAt: -10 },
  };
  spawnTraffic(s, w); captureCheckpoint(s, w); emit(s, 'dialogue', 'welcome'); return s;
}
export function activeVehicle(s: GameState): VehicleState | undefined { return s.vehicles.find(car => car.id === s.player.vehicleId); }
export function activePosition(s: GameState): Vec2 { return activeVehicle(s) ?? s.player; }
export function captureCheckpoint(s: GameState, w: WorldDefinition) {
  if (s.recoveryTimer > 0) return;
  const car = activeVehicle(s), crown = s.vehicles.find(v => v.id === 'crown');
  const starter = s.vehicles.find(v => v.id === 'starter');
  if (!s.city.freeRoam && s.mission.stage === 'delivery' && (!starter || starter.health <= 0)) return;
  if (s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE && !s.vehicles.some(v => v.id === TEST_CAR && v.health > 0)) return;
  const sideCar = s.sideJob.active ? s.vehicles.find(v => v.id === s.sideJob.carId) : undefined;
  if (s.sideJob.active && (!sideCar || sideCar.health <= 0)) return;
  const jobCar = s.city.active?.vehicleId ? s.vehicles.find(v => v.id === s.city.active!.vehicleId) : undefined;
  // A paused map action can arrive before the next simulation tick reports a
  // wrecked contract. Keep the last valid recovery point until failure commits.
  if (s.city.active?.vehicleId && (!jobCar || jobCar.health <= 0)) return;
  refreshCampaignCondition(s);
  const campaignCar = (id: string) => CAMPAIGN_VEHICLE_IDS.some(value => value === id);
  const actorsPresent = s.peds.length > 0;
  const cityPresent = s.city.freeRoam || !!s.city.active || !!s.city.trackedContractId || s.mission.completed && s.city.discovered.length > 0
    || s.city.found.length > 0 || Object.keys(s.city.completed).length > 0;
  recordCityVehicleDamage(s);
  const citySnapshot = snapshotCity(s.city), cityVehicle = jobCar ? snapshotVehicle(jobCar, 1) : undefined;
  // Minimum viable checkpoint condition belongs only to the snapshot. Applying
  // it to live lastHealth would count the same sub-1 damage on every save.
  if (citySnapshot.active && cityVehicle) citySnapshot.active.lastHealth = cityVehicle.health;
  const onFoot = s.player.vehicleId === null;
  const retainedCar = car ?? (onFoot || actorsPresent || cityPresent ? s.vehicles.filter(v => v.health > 0 && v.driver === null)
    .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0] : undefined);
  const passenger = s.peds.find(ped => ped.mode === 'riding'), companionCar = passenger ? s.vehicles.find(v => v.id === passenger.vehicleId) : undefined;
  s.checkpoint = { mission: { ...s.mission }, cash: s.player.cash, health: s.player.health,
    vehicle: retainedCar && retainedCar.health > 0 ? snapshotVehicle(retainedCar, actorsPresent || cityPresent || retainedCar === starter || retainedCar === crown || retainedCar === sideCar || campaignCar(retainedCar.id) ? 1 : 35)
      : { id: 'starter', kind: 'compact', ...copyPoint(w.locations.yard), heading: Math.PI / 2, health: 100, color: VEHICLE_SPECS.compact.color },
    targetVehicle: crown ? snapshotVehicle(crown) : undefined,
    deliveryVehicle: !s.city.freeRoam && starter && starter.health > 0 && (awaitingTicket(s.mission.stage) || s.mission.stage === 'collect') ? snapshotVehicle(starter, 1) : undefined,
    sideVehicle: sideCar ? snapshotVehicle(sideCar, 1) : undefined,
    loadout: snapshotLoadout(s.arsenal),
    campaign: { ...s.campaign },
    campaignVehicles: s.vehicles.filter(v => campaignCar(v.id)).map(v => snapshotVehicle(v, (v === retainedCar || v === companionCar) && v.health > 0 ? 1 : 0)),
    playerPose: onFoot || actorsPresent || cityPresent || car?.health === 0 ? { ...copyPoint(car ?? s.player), heading: car?.heading ?? s.player.heading, vehicleId: car && car.health <= 0 ? null : s.player.vehicleId } : undefined,
    peds: actorsPresent ? actorSnapshots(s) : undefined,
    companionVehicle: companionCar ? snapshotVehicle(companionCar, companionCar.health > 0 ? 1 : 0) : undefined,
    city: citySnapshot, cityVehicle,
    rewardLedger: [...s.rewardLedger], sideCompleted: s.sideJob.completed };
}
/** Transaction boundaries preserve cash and evidence across retries. */
export function resetCheckpoint(s: GameState, w: WorldDefinition) {
  const inventoryRevision = s.arsenal.inventoryRevision;
  const cp = structuredClone(s.checkpoint), events = s.events, serial = s.eventSerial, time = s.time, tick = s.tick, stats = s.stats, failures = s.mission.failures + 1;
  Object.assign(s, createGame(w, s.seed)); s.mission = { ...cp.mission, failures }; s.rewardLedger = [...cp.rewardLedger];
  s.campaign = cp.campaign ? { ...cp.campaign } : createCampaign();
  s.city = cp.city ? snapshotCity(cp.city) : createCityState();
  s.arsenal = createArsenal(cp.loadout);
  s.arsenal.inventoryRevision = inventoryRevision;
  ensureCampaignVehicles(s);
  for (const snapshot of cp.campaignVehicles ?? []) {
    const car = s.vehicles.find(v => v.id === snapshot.id);
    if (car) Object.assign(car, snapshot, { previous: { x: snapshot.x, z: snapshot.z, heading: snapshot.heading } });
  }
  for (const snapshot of [cp.deliveryVehicle, cp.companionVehicle, cp.cityVehicle].filter((v): v is VehicleSnapshot => !!v)) {
    let car = s.vehicles.find(v => v.id === snapshot.id);
    if (!car) { car = vehicle(snapshot.id, snapshot.kind, 'parked', snapshot, snapshot.heading); s.vehicles.push(car); }
    Object.assign(car, snapshot, { previous: { x: snapshot.x, z: snapshot.z, heading: snapshot.heading }, driver: null, vx: 0, vz: 0, speed: 0 });
  }
  s.player.cash = cp.cash; s.player.health = Math.max(60, cp.health);
  if (cp.targetVehicle) {
    const crown = s.vehicles.find(car => car.id === 'crown')!;
    Object.assign(crown, cp.targetVehicle, { previous: { x: cp.targetVehicle.x, z: cp.targetVehicle.z, heading: cp.targetVehicle.heading } });
  }
  let restored = s.vehicles.find(car => car.id === cp.vehicle.id);
  if (!restored) { restored = vehicle(cp.vehicle.id, cp.vehicle.kind, 'parked', cp.vehicle, cp.vehicle.heading); s.vehicles.push(restored); }
  const v = cp.vehicle;
  Object.assign(restored, v, { vx: 0, vz: 0, speed: 0, driver: 'player', previous: { x: v.x, z: v.z, heading: v.heading } });
  for (const car of s.vehicles) if (car !== restored && car.driver === 'player') car.driver = null;
  s.player.vehicleId = restored.id; s.player.x = restored.x; s.player.z = restored.z; s.player.heading = restored.heading;
  if (cp.playerPose) {
    Object.assign(s.player, cp.playerPose);
    if (cp.playerPose.vehicleId === null) restored.driver = null;
  }
  restoreActors(s, cp.peds ?? []);
  s.sideJob.completed = cp.sideCompleted; if (s.mission.completed) ensureSideVehicle(s, w);
  if (cp.sideVehicle) {
    const side = s.vehicles.find(v => v.id === cp.sideVehicle!.id)!;
    Object.assign(side, cp.sideVehicle, { previous: { x: cp.sideVehicle.x, z: cp.sideVehicle.z, heading: cp.sideVehicle.heading } });
    s.sideJob.active = true;
  }
  s.checkpoint = cp; s.checkpoint.mission.failures = failures; s.events = events; s.eventSerial = serial;
  s.time = time; s.tick = tick; s.stats = stats; s.wanted = clearWanted(restored);
  if (s.mission.stage === 'escape') beginPursuit(s);
  emit(s, 'recovery', 'checkpoint_recovered', { text: 'Back on the road. Your progress is safe.' });
}
function rewardOnce(s: GameState, id: string, amount: number) {
  if (s.rewardLedger.includes(id)) return false;
  s.rewardLedger.push(id); s.player.cash += amount; emit(s, 'reward', id, { value: amount }); return true;
}
function mission03Hooks(s: GameState, w: WorldDefinition): Mission03Hooks {
  return { checkpoint: () => captureCheckpoint(s, w), rewardOnce: (id, amount) => rewardOnce(s, id, amount), emit: (type, key, extra) => emit(s, type, key, extra) };
}
function cityHooks(s: GameState, w: WorldDefinition): CityHooks {
  return { reward: (id, amount) => rewardOnce(s, id, amount), emit: (type, key, extra) => emit(s, type, key, extra), capture: () => {
    if (s.city.active?.vehicleId && !s.vehicles.some(v => v.id === s.city.active!.vehicleId && v.health > 0)) return;
    captureCheckpoint(s, w);
  } };
}
function setStage(s: GameState, stage: MissionStage) { s.mission.stage = stage; s.mission.stageTime = 0; }
function ensureCampaignVehicles(s: GameState) {
  const ensure = (id: string, kind: VehicleKind, point: Vec2, name: string, heading: number, health = 100, color = VEHICLE_SPECS[kind].color) => {
    let car = s.vehicles.find(v => v.id === id);
    if (!car) { car = vehicle(id, kind, 'mission', point, heading); car.name = name; car.health = health; car.color = color; s.vehicles.push(car); }
    return car;
  };
  if (s.campaign.testGate >= 0) ensure(TEST_CAR, 'coupe', APRON, 'Bell Vandal GT', -Math.PI / 2, 100, 0x387eac);
  if (s.campaign.stage !== 'm01_offer') ensure('m01-recovery', 'compact', CAMPAIGN_LOCATIONS.dockPickup, 'Tess’s customer car', -Math.PI / 2, 62, 0xcfb369);
  if (!['m01_offer', 'm01_collect', 'm01_return', 'm02_offer'].includes(s.campaign.stage)) {
    ensure('m02-freight', 'van', CAMPAIGN_LOCATIONS.freightPickup, 'Breakwater freight van', Math.PI / 2, 100, 0x557b78);
    if (!s.campaign.m02Complete) {
      const rival = ensure('m02-rival', 'coupe', CAMPAIGN_LOCATIONS.rivalStart, 'Rival courier', Math.PI, 100, 0x943d3a);
      rival.route = CAMPAIGN_RIVAL_ROUTE.map(copyPoint);
      if (s.campaign.pressureTriggered && !s.campaign.partnerRescued && rival.driver !== 'player') rival.driver = 'rival';
      ensure('m02-partner', 'van', CAMPAIGN_LOCATIONS.partner, 'Lou’s disabled van', Math.PI, 0, 0xb98d4f);
    }
  }
}
function refreshCampaignCondition(s: GameState) {
  if (!['m01_collect', 'm01_return'].includes(s.campaign.stage) || !s.campaign.carefulDelivery) return;
  const car = s.vehicles.find(v => v.id === 'm01-recovery');
  if (car && car.health < s.campaign.m01StartHealth - 5) {
    s.campaign.carefulDelivery = false;
    emit(s, 'mission', 'm01_bonus_lost', { text: 'The condition bonus is gone. Tess’s base payment is still safe.' });
  }
}
type CampaignAction = 'test_accept' | 'test_relay' | 'test_finish' | 'test_setup' | 'test_trial' | 'm01_accept' | 'm01_finish' | 'm02_accept' | 'm02_help' | 'm02_finish' | 'workshop' | 'blocked';
function campaignInteraction(s: GameState, w: WorldDefinition): { action: CampaignAction; prompt: string } | null {
  if (!s.mission.completed) return null;
  const c = s.campaign, car = activeVehicle(s), p = activePosition(s), contract = currentCampaignVehicle(s);
  if (contract && contract.health <= 0) return { action: 'blocked', prompt: 'Contract recovery in progress' };
  if (car && car.speed >= 3.5) return null;
  let action: CampaignAction | null = null, prompt = '';
  if (c.stage === 'm01_offer' && !car && near(p, CAMPAIGN_CONTACTS.tess, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.tess, w, .12)) { action = 'm01_accept'; prompt = 'Accept Tess’s recovery job'; }
  if (c.stage === 'm01_return' && car?.id === 'm01-recovery' && near(p, w.locations.yard, 10)) { action = 'm01_finish'; prompt = 'Hand over Tess’s customer car'; }
  if (c.stage === 'm02_offer' && !car && near(p, CAMPAIGN_CONTACTS.vince, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.vince, w, .12)) { action = 'm02_accept'; prompt = 'Meet Vince · accept the freight'; }
  if ((c.stage === 'm02_choice' || c.stage === 'm02_assist') && car?.id === 'm02-freight' && near(p, CAMPAIGN_LOCATIONS.partner, 10)) { action = 'm02_help'; prompt = 'Leave bonus cargo · give Lou a ride'; }
  if ((c.stage === 'm02_choice' || c.stage === 'm02_deliver') && car?.id === 'm02-freight'
    && near(p, c.stage === 'm02_choice' ? CAMPAIGN_LOCATIONS.cargoDropoff : campaignDestination(s), 10)) {
    action = 'm02_finish'; prompt = c.partnerRescued ? 'Drop off Lou and the freight' : 'Deliver freight · keep the cargo bonus';
  }
  if (c.m03Complete) {
    if (c.testGate === -1 && !car && near(p, CAMPAIGN_CONTACTS.tess, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.tess, w, .12)) { action = 'test_accept'; prompt = 'Talk to Tess · Siren Test'; }
    if (car?.id === TEST_CAR) {
      if (c.testGate === PUMP_STOP && near(p, RELAY, 4.5)) { action = 'test_relay'; prompt = 'Let Tess replace the pump relay'; }
      if (c.testGate === SHOP_RETURN && near(p, APRON, 8)) { action = 'test_finish'; prompt = 'Park at Bell Auto'; }
      if (c.testGate === TEST_DONE && near(p, APRON, 8)) { action = 'test_setup'; prompt = c.testSport ? 'Fit road setup' : 'Fit sport setup'; }
      if (c.testGate === TEST_DONE && near(p, CIRCUIT[0], 7)) { action = 'test_trial'; prompt = 'Start a timed lap · best ' + c.testBest.toFixed(1) + ' s'; }
    }
  }
  if (!action && c.workshopUnlocked && car && car.health < 98 && near(p, CAMPAIGN_LOCATIONS.workshop, 10)) {
    action = 'workshop'; prompt = `Tess’s repair · $${Math.min(35, s.player.cash)}`;
  }
  if (!action) return null;
  if (s.sideJob.active) return { action: 'blocked', prompt: s.campaign.freightUnlocked ? 'Finish the current freight job first' : 'Finish the current repo first' };
  if (s.wanted.phase !== 'clear') return { action: 'blocked', prompt: 'Lose the tail before meeting' };
  return { action, prompt };
}
function performCampaignInteraction(s: GameState, w: WorldDefinition): boolean {
  const interaction = campaignInteraction(s, w); if (!interaction) return false;
  const c = s.campaign, car = activeVehicle(s);
  if (interaction.action === 'blocked') { emit(s, 'vehicle', 'campaign_blocked', { text: interaction.prompt }); return true; }
  if (car) { car.vx = 0; car.vz = 0; car.speed = 0; }
  switch (interaction.action) {
    case 'test_accept':
      c.testGate = 0; ensureCampaignVehicles(s); captureCheckpoint(s,w); emit(s,'mission','m04_started'); break;
    case 'test_relay':
      c.testGate = SHOP_RETURN; captureCheckpoint(s,w); emit(s,'mission','m04_relay'); break;
    case 'test_finish':
      c.testGate = TEST_DONE; c.testBest = c.testTime; s.stats.completedJobs++; captureCheckpoint(s,w); emit(s,'mission','m04_completed'); break;
    case 'test_setup':
      c.testSport = !c.testSport; captureCheckpoint(s,w); emit(s,'mission','m04_setup',{text:c.testSport?'Sport setup fitted':'Road setup fitted'}); break;
    case 'test_trial':
      c.testGate = 1; c.testTime = 0; captureCheckpoint(s,w); emit(s,'mission','m04_split',{text:'Flying lap started'}); break;
    case 'm01_accept':
      c.stage = 'm01_collect'; ensureCampaignVehicles(s); captureCheckpoint(s, w); emit(s, 'mission', 'm01_started'); break;
    case 'm01_finish': {
      refreshCampaignCondition(s);
      const amount = CAMPAIGN_MISSIONS.M01.baseReward + (c.carefulDelivery ? CAMPAIGN_MISSIONS.M01.bonus : 0);
      rewardOnce(s, 'm01_pay', CAMPAIGN_MISSIONS.M01.baseReward);
      if (c.carefulDelivery) rewardOnce(s, 'm01_bonus', CAMPAIGN_MISSIONS.M01.bonus);
      c.m01Complete = true; c.workshopUnlocked = true; c.lastPayout = amount; c.stage = 'm02_offer'; s.stats.completedJobs++;
      captureCheckpoint(s, w); emit(s, 'mission', 'm01_stranger'); emit(s, 'mission', 'm01_completed', { value: amount }); break;
    }
    case 'm02_accept':
      c.stage = 'm02_collect'; ensureCampaignVehicles(s); captureCheckpoint(s, w); emit(s, 'mission', 'm02_started'); break;
    case 'm02_help':
      if (c.stage === 'm02_choice') { c.m02Choice = 'partner'; emit(s, 'mission', 'm02_choice_partner'); }
      c.partnerRescued = true; c.stage = 'm02_deliver';
      captureCheckpoint(s, w); emit(s, 'mission', 'm02_partner_rescued'); break;
    case 'm02_finish': {
      if (c.stage === 'm02_choice') { c.m02Choice = 'cargo'; emit(s, 'mission', 'm02_choice_cargo'); }
      const cargo = c.m02Choice === 'cargo';
      const amount = CAMPAIGN_MISSIONS.M02.baseReward + (cargo ? CAMPAIGN_MISSIONS.M02.bonus : 0);
      rewardOnce(s, 'm02_pay', CAMPAIGN_MISSIONS.M02.baseReward);
      if (cargo) rewardOnce(s, 'm02_cargo_bonus', CAMPAIGN_MISSIONS.M02.bonus);
      c.m02Complete = true; c.freightUnlocked = true; c.lastPayout = amount; c.stage = 'm03_offer';
      c.breakwaterTrust = cargo ? CAMPAIGN_MISSIONS.M02.cargoTrust : CAMPAIGN_MISSIONS.M02.partnerTrust;
      s.stats.completedJobs++; ensureSideVehicle(s, w); captureCheckpoint(s, w);
      emit(s, 'mission', cargo ? 'm02_completed_cargo' : 'm02_completed_help'); emit(s, 'mission', 'm02_completed', { value: amount }); break;
    }
    case 'workshop': {
      recordCityVehicleDamage(s);
      const cost = Math.min(35, s.player.cash); s.player.cash -= cost; car!.health = 100; s.player.health = 100;
      captureCheckpoint(s, w); emit(s, 'repair', 'workshop_repaired', { value: cost }); break;
    }
  }
  return true;
}
function updateCampaign(s: GameState, dt: number, w: WorldDefinition) {
  if (!s.mission.completed) return;
  const c = s.campaign, test = s.vehicles.find(v => v.id === TEST_CAR);
  if (test && c.testGate >= 0 && c.testGate < TEST_DONE && test.health <= 0 && s.recoveryTimer === 0) {
    s.recoveryTimer = 2; s.recoveryReason = 'contract_wrecked'; emit(s,'recovery','campaign_vehicle_wrecked',{text:'Test coupe disabled. Returning to the last driving checkpoint.'}); return;
  }
  if (c.testGate > 0 && c.testGate < PUMP_STOP) c.testTime += dt;
  if (test && s.player.vehicleId === TEST_CAR && c.testGate >= 0 && c.testGate < PUMP_STOP && near(test,CIRCUIT[c.testGate],6)) {
    c.testGate++;
    if (c.testGate === PUMP_STOP && c.testBest > 0) {
      c.testBest = Math.min(c.testBest,c.testTime); c.testGate = TEST_DONE;
      emit(s,'mission','m04_split',{text:'Lap '+c.testTime.toFixed(1)+' s · best '+c.testBest.toFixed(1)+' s'});
    } else if (c.testGate === PUMP_STOP) emit(s,'mission','m04_siren');
    else if (c.testGate === 1) emit(s,'mission','m04_line');
    else emit(s,'mission','m04_split',{text:'Gate '+(c.testGate-1)+' · '+c.testTime.toFixed(1)+' s'});
    captureCheckpoint(s,w);
  }
  refreshCampaignCondition(s);
  const car = currentCampaignVehicle(s);
  if (car && car.health <= 0 && s.recoveryTimer === 0) {
    s.recoveryTimer = 2; s.recoveryReason = 'contract_wrecked';
    emit(s, 'recovery', 'campaign_vehicle_wrecked', { text: 'The contract vehicle is disabled. Retrying from the last safe job checkpoint.' }); return;
  }
  if (s.campaign.stage === 'm02_drive' && car?.id === s.player.vehicleId) {
    s.campaign.distance += car.speed * dt;
    if (s.campaign.distance >= 85 || near(car, CAMPAIGN_LOCATIONS.cargoDropoff, 45)) {
      s.campaign.pressureTriggered = true; s.campaign.stage = 'm02_choice';
      const rival = s.vehicles.find(v => v.id === 'm02-rival'); if (rival && rival.health > 0 && rival.driver !== 'player') rival.driver = 'rival';
      captureCheckpoint(s, w); emit(s, 'mission', 'm02_pressure');
    }
  }
}
export function hasLineOfSight(a: Vec2, b: Vec2, w: WorldDefinition): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const box of w.obstacles) {
    if (box.height < 1.6) continue;
    let lo = 0, hi = 1, hit = true;
    const axes: [number, number, number, number][] = [[a.x, dx, box.x - box.width / 2, box.x + box.width / 2], [a.z, dz, box.z - box.depth / 2, box.z + box.depth / 2]];
    for (const [p, d, min, max] of axes) {
      if (Math.abs(d) < 1e-8) { if (p < min || p > max) hit = false; }
      else { const t1 = (min - p) / d, t2 = (max - p) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
    }
    if (hit && lo < hi && hi > 0.005 && lo < 0.995) return false;
  }
  return true;
}
function circleBox(p: Vec2, radius: number, box: Collider): { nx: number; nz: number; depth: number } | null {
  const minX = box.x - box.width / 2, maxX = box.x + box.width / 2, minZ = box.z - box.depth / 2, maxZ = box.z + box.depth / 2;
  const dx = p.x - clamp(p.x, minX, maxX), dz = p.z - clamp(p.z, minZ, maxZ), length = Math.hypot(dx, dz);
  if (length >= radius) return null;
  if (length > 0.00001) return { nx: dx / length, nz: dz / length, depth: radius - length };
  const sides = [{ nx: -1, nz: 0, depth: p.x - minX + radius }, { nx: 1, nz: 0, depth: maxX - p.x + radius }, { nx: 0, nz: -1, depth: p.z - minZ + radius }, { nx: 0, nz: 1, depth: maxZ - p.z + radius }];
  return sides.reduce((best, side) => side.depth < best.depth ? side : best);
}
function blocked(p: Vec2, r: number, w: WorldDefinition, index = worldCollisionIndex(w)) {
  const b = w.bounds;
  return p.x < b.minX + r || p.x > b.maxX - r || p.z < b.minZ + r || p.z > b.maxZ - r || index.query(p.x - r, p.z - r, p.x + r, p.z + r).some(box => circleBox(p, r, box) !== null);
}
function resolveFoot(p: Vec2, w: WorldDefinition, index = worldCollisionIndex(w)) {
  const b = w.bounds; p.x = clamp(p.x, b.minX + 0.6, b.maxX - 0.6); p.z = clamp(p.z, b.minZ + 0.6, b.maxZ - 0.6);
  for (let pass = 0; pass < 2; pass++) for (const box of index.query(p.x - .6, p.z - .6, p.x + .6, p.z + .6)) { const hit = circleBox(p, 0.6, box); if (hit) { p.x += hit.nx * hit.depth; p.z += hit.nz * hit.depth; } }
}

function damageVehicle(s: GameState, car: VehicleState, impulse: number, x: number, z: number) {
  if (impulse < 4.5 || car.damageCooldown > 0 || car.health <= 0) return;
  const damage = Math.min(36, (impulse - 4) * 1.65);
  car.damageCooldown = 0.45;
  if (car.id === s.player.vehicleId) { s.stats.collisions++; s.player.health = Math.max(0, s.player.health - damage * 0.09); emit(s, 'collision', 'collision', { value: impulse, x, z }); }
  applyVehicleDamage(s, car, damage);
}
function applyVehicleDamage(s: GameState, car: VehicleState, amount: number): void {
  if (car.health <= 0) return;
  car.health = Math.max(0, car.health - amount);
  if (!s.city.freeRoam && car.health <= 0 && car.id === 'crown' && !s.mission.evidence) {
    s.mission.targetWrecked = true;
    if (canRecoverBag(s.mission.stage)) emit(s, 'mission', 'target_wrecked', { text: 'The sedan is finished. Get out and recover the satchel.' });
  }
  if (car.health <= 0 && car.role === 'police') { car.role = 'parked'; car.driver = null; car.siren = false; }
}

function reportDischarge(s: GameState, w: WorldDefinition): void {
  for (const guard of s.peds) {
    if (guard.role !== 'guard' || guard.health <= 0 || guard.mode === 'retreat' || distance(guard,s.player) > 28) continue;
    guard.lastKnown = copyPoint(s.player); guard.searchTimer = 3.5; guard.awareness = 1;
    if (s.campaign.m03Approach !== 'confront' && !s.campaign.m03Complete && s.campaign.stage !== 'm03_return') {
      s.campaign.m03Approach = 'confront'; emit(s,'mission','m03_alarm');
    }
    if (guard.mode !== 'stunned') guard.mode = 'chase';
  }
  if ((!s.city.freeRoam && !s.mission.completed && s.mission.stage !== 'offer') || s.wanted.tier >= 2 || s.time-s.disturbance.lastIncidentAt < 1.2) return;
  if (!s.vehicles.some(car => car.health > 0 && (car.driver === 'traffic' || car.driver === 'police') && distance(car,s.player)<42 && hasLineOfSight(car,s.player,w))) return;
  s.disturbance.lastIncidentAt = s.time;
  if (s.wanted.phase === 'clear') {
    beginPursuit(s,1);
    emit(s,'pursuit','disturbance_reported',{text:'Gunfire reported. A patrol is responding.'});
  } else {
    s.wanted.tier=2; s.wanted.spawned=false; s.wanted.lastKnown=copyPoint(s.player); s.wanted.lostTimer=0;
    if (s.wanted.phase==='search' || s.wanted.phase==='cooldown') s.wanted.phase='pursuit';
    emit(s,'pursuit','pursuit_escalated',{text:'Multiple discharges reported. Additional patrol requested.'});
  }
}

function recordWitnessedCollision(s: GameState, impulse: number, point: Vec2, w: WorldDefinition) {
  // P00 teaches driving without punishment for exploratory collisions. Sandbox heat
  // requires three separate, hard vehicle impacts, each observed by a living driver.
  if ((!s.city.freeRoam && !s.mission.completed && s.mission.stage !== 'offer') || impulse <= 9 || s.time - s.disturbance.lastIncidentAt < 1.2) return;
  const witnessed = s.vehicles.some(car => car.id !== s.player.vehicleId && car.health > 0
    && (car.driver === 'traffic' || car.driver === 'police') && distance(car, point) < 42 && hasLineOfSight(car, point, w));
  if (!witnessed) return;
  s.disturbance.lastIncidentAt = s.time;
  s.disturbance.incidents = s.disturbance.incidents.filter(time => s.time - time <= 15);
  s.disturbance.incidents.push(s.time);
  if (s.disturbance.incidents.length < 3) return;
  s.disturbance.incidents = [];
  if (s.wanted.phase === 'clear') {
    beginPursuit(s, 1);
    emit(s, 'pursuit', 'disturbance_reported', { text: 'Repeated collisions reported. A patrol is responding.' });
  } else if (s.wanted.tier < 2) {
    s.wanted.tier = 2; s.wanted.spawned = false; s.wanted.lastKnown = copyPoint(activePosition(s));
    s.wanted.lostTimer = 0;
    if (s.wanted.phase === 'search' || s.wanted.phase === 'cooldown') { s.wanted.phase = 'pursuit'; s.wanted.timer = 0; }
    emit(s, 'pursuit', 'pursuit_escalated', { text: 'Second patrol dispatched.', value: 2 });
  }
}
function integrateCar(s: GameState, car: VehicleState, input: GameInput, dt: number, w: WorldDefinition, index: WorldCollisionIndex) {
  const spec = VEHICLE_SPECS[car.kind];
  car.previous.x = car.x; car.previous.z = car.z; car.previous.heading = car.heading; car.damageCooldown = Math.max(0, car.damageCooldown - dt);
  const throttle = car.health > 0 ? clamp(input.throttle, -1, 1) : 0, steering = clamp(input.steer, -1, 1);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), forward = car.vx * fx + car.vz * fz;
  let acceleration = 0;
  if (throttle > 0) acceleration = spec.acceleration * throttle * (1 - 0.38 * Math.min(1, Math.max(0, forward) / spec.topSpeed) ** 2);
  else if (throttle < 0) acceleration = forward > 1.3 ? -spec.brakeForce * -throttle : spec.acceleration * 0.65 * throttle;
  acceleration -= Math.sign(forward) * (0.45 + Math.abs(forward) * 0.022 + forward * forward * 0.004);
  const brake = clamp(input.brake, 0, 1);
  if (brake > 0) acceleration -= Math.sign(forward) * Math.min(Math.abs(forward) / dt, spec.brakeForce * brake);
  if (car.health <= 0) acceleration -= Math.sign(forward) * Math.min(Math.abs(forward) / dt, 5);
  car.vx += fx * acceleration * dt; car.vz += fz * acceleration * dt;
  car.steering += (steering - car.steering) * Math.min(1, 12 * dt);
  car.heading += car.steering * spec.turnRate * (car.id === TEST_CAR && s.campaign.testSport ? 1.14 : 1) * clamp(forward / 6.5, -1, 1) / (1 + Math.abs(forward) / spec.topSpeed * 0.55) * dt * (input.handbrake ? 1.28 : 1);
  car.heading = Math.atan2(Math.sin(car.heading), Math.cos(car.heading));
  const nx = Math.sin(car.heading), nz = -Math.cos(car.heading), rx = -nz, rz = nx;
  let longitudinal = car.vx * nx + car.vz * nz, lateral = car.vx * rx + car.vz * rz;
  const onWeighbridge = Math.abs(car.x + 200) <= 32 && Math.abs(car.z - 40) <= 32;
  const offroad = !onWeighbridge && !w.roads.vertical.some(x => Math.abs(car.x - x) < w.roads.width / 2) && !w.roads.horizontal.some(z => Math.abs(car.z - z) < w.roads.width / 2);
  lateral *= Math.exp(-(input.handbrake ? 1.45 : spec.grip * (car.id === TEST_CAR ? (s.campaign.testSport ? 1.05 : 1.25) : 1)) * (offroad ? 0.83 : 1) * dt);
  longitudinal = clamp(longitudinal, -spec.reverseSpeed, spec.topSpeed * (car.health < 20 ? 0.7 : 1));
  if (input.handbrake) longitudinal *= Math.exp(-0.5 * dt);
  if (!car.driver && Math.abs(throttle) < 0.01) longitudinal *= Math.exp(-0.8 * dt);
  car.vx = nx * longitudinal + rx * lateral; car.vz = nz * longitudinal + rz * lateral;
  if (Math.abs(car.vx) + Math.abs(car.vz) < 0.025) { car.vx = 0; car.vz = 0; }
  car.x += car.vx * dt; car.z += car.vz * dt;
  let maxImpulse = 0;
  const radius = spec.width * 0.48, separation = Math.max(0.7, (spec.length - spec.width) / 2);
  for (let pass = 0; pass < 2; pass++) for (const offset of [-separation, separation]) {
    const center = { x: car.x + nx * offset, z: car.z + nz * offset };
    for (const box of index.query(center.x - radius, center.z - radius, center.x + radius, center.z + radius)) {
      const hit = circleBox(center, radius, box); if (!hit) continue;
      car.x += hit.nx * hit.depth; car.z += hit.nz * hit.depth; center.x += hit.nx * hit.depth; center.z += hit.nz * hit.depth;
      const inward = car.vx * hit.nx + car.vz * hit.nz;
      if (inward < 0) { maxImpulse = Math.max(maxImpulse, -inward); car.vx -= hit.nx * inward * 1.12; car.vz -= hit.nz * inward * 1.12; car.vx *= 0.86; car.vz *= 0.86; }
    }
  }
  const b = w.bounds, bx = clamp(car.x, b.minX + 2.5, b.maxX - 2.5), bz = clamp(car.z, b.minZ + 2.5, b.maxZ - 2.5);
  if (bx !== car.x) { maxImpulse = Math.max(maxImpulse, Math.abs(car.vx)); car.x = bx; car.vx *= -0.15; }
  if (bz !== car.z) { maxImpulse = Math.max(maxImpulse, Math.abs(car.vz)); car.z = bz; car.vz *= -0.15; }
  damageVehicle(s, car, maxImpulse, car.x, car.z); car.speed = Math.hypot(car.vx, car.vz);
  car.wheelSpin += longitudinal * dt / 0.36; car.brakeLight = brake > 0.1 || throttle < -0.1 || input.handbrake;
}
function resolveVehiclePairs(s: GameState, w: WorldDefinition) {
  const cells = new Map<string, number[]>(), size = 16;
  s.vehicles.forEach((car, i) => {
    const key = `${Math.floor(car.x / size)}:${Math.floor(car.z / size)}`, cell = cells.get(key);
    if (cell) cell.push(i); else cells.set(key, [i]);
  });
  for (let i = 0; i < s.vehicles.length; i++) {
    const car = s.vehicles[i], cx = Math.floor(car.x / size), cz = Math.floor(car.z / size), candidates: number[] = [];
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) {
      for (const j of cells.get(`${x}:${z}`) ?? []) if (j > i) candidates.push(j);
    }
    for (const j of candidates.sort((a, b) => a - b)) {
    const a = s.vehicles[i], b = s.vehicles[j]; if (distance(a, b) > 6) continue;
    const as = VEHICLE_SPECS[a.kind], bs = VEHICLE_SPECS[b.kind];
    let best: { nx: number; nz: number; depth: number } | null = null;
    for (const ao of [-0.9, 0.9]) for (const bo of [-0.9, 0.9]) {
      const dx = a.x + Math.sin(a.heading) * ao - b.x - Math.sin(b.heading) * bo, dz = a.z - Math.cos(a.heading) * ao - b.z + Math.cos(b.heading) * bo;
      const length = Math.hypot(dx, dz), radius = (as.width + bs.width) * 0.49;
      if (length < radius && (!best || radius - length > best.depth)) best = { nx: length > 0.001 ? dx / length : 1, nz: length > 0.001 ? dz / length : 0, depth: radius - length };
    }
    if (!best) continue;
    const ia = 1 / as.mass, ib = 1 / bs.mass, total = ia + ib;
    a.x += best.nx * best.depth * ia / total; a.z += best.nz * best.depth * ia / total; b.x -= best.nx * best.depth * ib / total; b.z -= best.nz * best.depth * ib / total;
    const closing = (a.vx - b.vx) * best.nx + (a.vz - b.vz) * best.nz;
    if (closing < 0) { const impulse = -closing * 1.1 / total;
      a.vx += best.nx * impulse * ia; a.vz += best.nz * impulse * ia; b.vx -= best.nx * impulse * ib; b.vz -= best.nz * impulse * ib;
      if (a.id === s.player.vehicleId || b.id === s.player.vehicleId) recordWitnessedCollision(s, -closing, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, w);
      damageVehicle(s, a, -closing * 0.65, a.x, a.z); damageVehicle(s, b, -closing * 0.65, b.x, b.z); }
  }
  }
  // Contact impulses change velocity after integration. Publish that same speed to
  // capture checks, exit checks, damage effects and the HUD in this simulation tick.
  for (const car of s.vehicles) car.speed = Math.hypot(car.vx, car.vz);
}
/** Pursuers share the atlas's clear streets and authored driveway entrances. */
export function routeTo(start: Vec2, end: Vec2, w: WorldDefinition): Vec2[] {
  if (distance(start, end) < 28 && clearRouteSegment(start, end, w)) return [copyPoint(end)];
  return findStreetRoute(start, end, w).slice(1);
}
function aiInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput {
  const c = { ...EMPTY_INPUT }; if (car.health <= 0) return c; car.aiTimer -= dt;
  const rival = car.driver === 'rival', freight = s.vehicles.find(v => v.id === 'm02-freight');
  if (rival) {
    if (!freight || s.campaign.m02Complete || s.campaign.partnerRescued) { c.brake = .8; return c; }
    if (car.aiTimer <= 0) { car.route = routeTo(car, freight, w); car.routeIndex = 0; car.aiTimer = 1.25; }
  }
  if (car.role === 'police') {
    if (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown') { car.siren = false; c.brake = 0.45; return c; }
    if (car.aiTimer <= 0) { car.route = routeTo(car, s.wanted.lastKnown, w); car.routeIndex = 0; car.aiTimer = 1.25; }
  }
  if (!car.route.length) return c;
  let target = car.route[Math.min(car.routeIndex, car.route.length - 1)];
  let skipped = 0;
  while (distance(car, target) < (car.role === 'traffic' ? 8 : 10) && skipped++ < car.route.length) {
    if (car.role !== 'traffic' && car.routeIndex === car.route.length - 1) break;
    car.routeIndex = car.role === 'traffic' ? (car.routeIndex + 1) % car.route.length : Math.min(car.routeIndex + 1, car.route.length - 1);
    target = car.route[car.routeIndex];
  }
  const turn = angleDelta(Math.atan2(target.x - car.x, -(target.z - car.z)), car.heading); c.steer = clamp(turn * 1.65, -1, 1);
  let desiredSpeed = (rival ? 14 : car.role === 'police' ? 20 : 10.5) * clamp(1 - Math.abs(turn) * 0.45, 0.28, 1);
  if (car.role === 'police' && car.routeIndex === car.route.length - 1 && distance(car, target) < 5) desiredSpeed = 2;
  if (rival && freight && distance(car, freight) < 7) desiredSpeed = Math.min(8, freight.speed + 1);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  for (const other of s.vehicles) {
    if (other === car || (car.role === 'police' && other.id === s.player.vehicleId) || (rival && other === freight)) continue;
    const dx = other.x - car.x, dz = other.z - car.z, ahead = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx);
    if (ahead > 0 && ahead < 10 && across < 2.4) desiredSpeed = Math.min(desiredSpeed, Math.max(car.role === 'police' ? 4 : 0, ahead - 5) * 2);
  }
  if (!s.player.vehicleId && car.role === 'traffic' && distance(car, s.player) < 6) desiredSpeed = 0;
  const forwardSpeed = car.vx * fx + car.vz * fz; c.throttle = forwardSpeed < desiredSpeed ? 0.75 : 0; c.brake = forwardSpeed > desiredSpeed + 2 ? 0.65 : 0;
  car.stuckTimer = car.speed < 1 ? car.stuckTimer + dt : 0;
  if (car.stuckTimer > 2.4) { car.reverseTimer = 1.15; car.stuckTimer = 0; }
  if (car.reverseTimer > 0) { car.reverseTimer -= dt; c.throttle = -0.7; c.brake = 0; c.steer *= -0.7; }
  return c;
}

const pursuitSearch = new WeakMap<GameState, { wanted: GameState['wanted']; offset: number }>();
function spawnPursuit(s: GameState, w: WorldDefinition, viewBounds?: ViewBounds) {
  const p = activePosition(s), candidates: Vec2[] = [], index = worldCollisionIndex(w);
  const offCamera = (point: Vec2) => viewBounds
    ? outsideView(point, viewBounds)
    : distance(p, point) > 95;
  const desired = Math.min(2, s.wanted.tier);
  const active = s.vehicles.filter(car => car.role === 'police' && car.health > 0).length;
  if (active >= desired) { s.wanted.spawned = true; return; }
  for (const x of w.roads.vertical) candidates.push({ x: x + 3, z: w.bounds.minZ + 10 }, { x: x - 3, z: w.bounds.maxZ - 10 });
  for (const z of w.roads.horizontal) candidates.push({ x: w.bounds.minX + 10, z: z - 3 }, { x: w.bounds.maxX - 10, z: z + 3 });
  for (const x of w.roads.vertical) for (let z = w.bounds.minZ + 10; z < w.bounds.maxZ - 10; z += 16) candidates.push({ x: x + 3, z });
  for (const z of w.roads.horizontal) for (let x = w.bounds.minX + 10; x < w.bounds.maxX - 10; x += 16) candidates.push({ x, z: z + 3 });
  const possible = candidates.filter(v => offCamera(v) && !blocked(v, 2.5, w, index) && s.vehicles.every(car => distance(car, v) > 7))
    .sort((a, b) => distance(a, p) - distance(b, p));
  let search = pursuitSearch.get(s);
  if (!search || search.wanted !== s.wanted) { search = { wanted: s.wanted, offset: 0 }; pursuitSearch.set(s, search); }
  if (search.offset >= possible.length) search.offset = 0;
  // A failed batch advances on the next tick, so an obstructed nearest road cannot
  // prevent a farther valid responder. Never build hundreds of routes in one frame.
  const batch = possible.slice(search.offset, search.offset + 24); search.offset += batch.length;
  const available = batch.map(position => ({ position, route: routeTo(position, p, w) }))
    .filter(candidate => candidate.route.length > 0)
    .sort((a, b) => routeDistance([a.position, ...a.route]) - routeDistance([b.position, ...b.route]));
  let added = 0;
  for (const { position, route } of available) {
    if (added >= desired - active) break;
    if (s.vehicles.some(car => distance(car, position) < 8)) continue;
    if (s.vehicles.length >= vehiclePopulationLimit(w)) {
      const disposable = s.vehicles.findIndex(car => car.id !== s.player.vehicleId && car.id !== 'starter' && car.id !== 'crown' && car.id !== s.sideJob.carId && car.id !== s.city.active?.vehicleId
        && !CAMPAIGN_VEHICLE_IDS.some(id => id === car.id) && !car.id.startsWith('m02-') && car.role !== 'police' && offCamera(car));
      if (disposable < 0) break;
      s.vehicles.splice(disposable, 1);
    }
    const id = `patrol-${s.tick}-${added}`;
    const car = vehicle(id, 'patrol', 'police', position, Math.atan2(p.x - position.x, -(p.z - position.z)));
    car.siren = true; car.route = route; s.vehicles.push(car); added++;
  }
  // A wide or zoomed-out camera may expose every valid lane. Retry later instead
  // of materializing a responder in view or claiming that a missing unit exists.
  s.wanted.spawned = active + added >= desired;
}
function beginPursuit(s: GameState, tier = 1) {
  s.wanted = { phase: 'alert', tier, timer: 3.25, elapsed: 0, lostTimer: 0, captureTimer: 0, lastKnown: copyPoint(activePosition(s)), spawned: false };
  emit(s, 'pursuit', 'pursuit_alert');
  for (const car of s.vehicles) if (car.role === 'police') car.siren = true;
}
function updatePursuit(s: GameState, dt: number, w: WorldDefinition, viewBounds?: ViewBounds) {
  const wanted = s.wanted; if (wanted.phase === 'clear') return;
  const p = activePosition(s);
  if (!wanted.spawned && wanted.phase !== 'cooldown') spawnPursuit(s, w, viewBounds);
  if (wanted.phase === 'alert' && !wanted.spawned) { wanted.lastKnown = copyPoint(p); return; }
  wanted.elapsed += dt;
  if (wanted.phase === 'alert') {
    wanted.lastKnown = copyPoint(p); wanted.timer = Math.max(0, wanted.timer - dt);
    if (wanted.timer <= 0) { wanted.phase = 'pursuit'; wanted.timer = 0; emit(s, 'pursuit', 'pursuit_active'); }
    return;
  }
  const police = s.vehicles.filter(car => car.role === 'police' && car.health > 0);
  const seen = police.some(car => distance(car, p) < 46 && hasLineOfSight(car, p, w));
  if (seen && wanted.phase !== 'cooldown') {
    wanted.lastKnown = copyPoint(p); wanted.lostTimer = 0;
    if (wanted.phase === 'search') { wanted.phase = 'pursuit'; wanted.timer = 0; emit(s, 'pursuit', 'pursuit_reacquired'); }
  } else wanted.lostTimer += dt;
  if (wanted.phase === 'pursuit') {
    if (wanted.lostTimer > 4 && wanted.elapsed > 11) { wanted.phase = 'search'; wanted.timer = 11; emit(s, 'pursuit', 'pursuit_searching'); }
    const speed = activeVehicle(s)?.speed ?? (s.player.moving ? 5 : 0);
    const held = speed < 2.5 && police.some(car => distance(car, p) < 5.8 && hasLineOfSight(car, p, w));
    wanted.captureTimer = held ? wanted.captureTimer + dt : Math.max(0, wanted.captureTimer - dt * 2);
    if (wanted.captureTimer >= 3.2 && s.recoveryTimer === 0) { s.recoveryTimer = 1.4; s.recoveryReason = 'arrested'; emit(s, 'recovery', 'arrested', { text: 'Busted. Returning to your last checkpoint.' }); }
  } else if (wanted.phase === 'search') {
    wanted.timer = Math.max(0, wanted.timer - dt); if (wanted.timer <= 0) { wanted.phase = 'cooldown'; wanted.timer = 2; }
  } else if (wanted.phase === 'cooldown') {
    wanted.timer = Math.max(0, wanted.timer - dt);
    if (wanted.timer <= 0) {
      s.wanted = clearWanted(p); s.stats.pursuitsEscaped++; for (const car of police) car.siren = false; emit(s, 'pursuit', 'pursuit_cleared');
      if (s.mission.stage === 'escape') { setStage(s, 'return'); captureCheckpoint(s, w); }
    }
  }
}
function nearestEnterable(s: GameState, w: WorldDefinition) {
  return s.vehicles.filter(car => car.health > 0 && car.speed < 5 && car.driver !== 'police' && distance(car, s.player) < 5 && clearFootSegment(s.player, car, w, .1)).sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
}
function exitVehicle(s: GameState, w: WorldDefinition, quiet = false) {
  const car = activeVehicle(s); if (!car) return false;
  if (car.speed > 8) { if (!quiet) emit(s, 'vehicle', 'slow_to_exit', { text: 'Slow down before getting out.' }); return false; }
  const rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  const candidates = [{ x: car.x - rx * 2.5, z: car.z - rz * 2.5 }, { x: car.x + rx * 2.5, z: car.z + rz * 2.5 },
    { x: car.x - Math.sin(car.heading) * 3.8, z: car.z + Math.cos(car.heading) * 3.8 }, { x: car.x + Math.sin(car.heading) * 3.8, z: car.z - Math.cos(car.heading) * 3.8 }];
  // A disabled vehicle cannot maneuver away from a blocked door. Search a bounded
  // ring for a nearby exit, while retaining line of sight so walls are not crossed.
  if (car.health <= 0) for (const radius of [3.2, 4.8, 6]) for (let i = 0; i < 12; i++) {
    const angle = car.heading + i * Math.PI / 6; candidates.push({ x: car.x + Math.sin(angle) * radius, z: car.z - Math.cos(angle) * radius });
  }
  const safe = candidates.find(p => !blocked(p, 0.65, w) && clearFootSegment(car, p, w, .1) && s.vehicles.every(other => other === car || distance(p, other) > 2.5));
  if (!safe) { if (!quiet) emit(s, 'vehicle', 'exit_blocked', { text: 'The door is blocked. Move into open space.' }); return false; }
  s.player.vehicleId = null; s.player.x = safe.x; s.player.z = safe.z; s.player.heading = car.heading; car.driver = null;
  if (!companionExitVehicle(s, car, w, (type, key, extra) => emit(s, type, key, extra))) {
    s.recoveryTimer = 1.4; s.recoveryReason = 'worker_trapped';
    emit(s, 'recovery', 'worker_down', { text: 'No safe exit for Kian. Returning both of you to the checkpoint.' });
  }
  if (car.role === 'traffic') car.role = 'parked'; emit(s, 'vehicle', 'exit_vehicle'); return true;
}
function enterVehicle(s: GameState, car: VehicleState, w: WorldDefinition) {
  if (!s.city.freeRoam && car.id === 'crown' && awaitingTicket(s.mission.stage) && s.city.active?.vehicleId !== 'crown') { emit(s, 'vehicle', 'finish_delivery', { text: 'You need Denny’s signed repo ticket.' }); return; }
  if (!s.city.freeRoam && car.id === s.sideJob.carId && !s.sideJob.active) { emit(s, 'vehicle', 'repo_ticket_needed', { text: 'Denny has the dispatch slip at Rook & Venn.' }); return; }
  if (!s.city.freeRoam && car.id === 'crown' && s.mission.stage === 'collect') captureCheckpoint(s, w);
  s.player.vehicleId = car.id; car.driver = 'player'; s.player.x = car.x; s.player.z = car.z; s.player.heading = car.heading;
  if (car.role === 'traffic') car.role = 'parked'; emit(s, 'vehicle', 'enter_vehicle', { text: car.name });
  if (!s.city.freeRoam && car.id === 'crown' && s.mission.stage === 'collect') { setStage(s, 'escape'); emit(s, 'mission', 'target_entered'); beginPursuit(s); }
  if (!s.city.freeRoam && car.id === 'm01-recovery' && s.campaign.stage === 'm01_collect') { s.campaign.stage = 'm01_return'; captureCheckpoint(s, w); emit(s, 'mission', 'm01_collected'); }
  if (!s.city.freeRoam && car.id === 'm02-freight' && s.campaign.stage === 'm02_collect') { s.campaign.stage = 'm02_drive'; captureCheckpoint(s, w); emit(s, 'mission', 'm02_collected'); }
}
function ensureSideVehicle(s: GameState, w: WorldDefinition) {
  const id = `side-${s.sideJob.completed}`; s.sideJob.carId = id;
  const existing = s.vehicles.find(car => car.id === id);
  if (existing) { if (s.campaign.freightUnlocked && !s.sideJob.active) existing.name = 'Breakwater freight contract'; return; }
  const kind: VehicleKind = s.campaign.freightUnlocked ? 'van' : s.sideJob.completed % 2 ? 'coupe' : 'van';
  const car = vehicle(id, kind, 'mission', w.locations.sideJob, Math.PI); car.name = s.campaign.freightUnlocked ? 'Breakwater freight contract' : s.sideJob.completed % 2 ? 'Repo contract · Vandal GT' : 'Repo contract · Union Panel'; s.vehicles.push(car);
  while (s.vehicles.length > vehiclePopulationLimit(w)) {
    let disposable = s.vehicles.findIndex(v => v.id !== s.player.vehicleId && v.id !== s.city.active?.vehicleId && v.id !== id && !CAMPAIGN_VEHICLE_IDS.some(key => key === v.id) && v.role === 'parked' && distance(v, activePosition(s)) > 70);
    if (disposable < 0) disposable = s.vehicles.findIndex(v => v.id !== s.player.vehicleId && v.id !== s.city.active?.vehicleId && v.id !== id && v.id.startsWith('side-'));
    if (disposable < 0) break; s.vehicles.splice(disposable, 1);
  }
}
function atDispatchSlip(s: GameState, w: WorldDefinition): boolean {
  return s.mission.completed && !s.city.freeRoam && !s.city.active && !s.sideJob.active && !s.player.vehicleId &&
    !(s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE) && s.wanted.phase === 'clear' && ['m01_offer', 'm02_offer', 'm03_offer', 'complete'].includes(s.campaign.stage) &&
    near(s.player, DENNY_DESK, 3.1) && clearFootSegment(s.player, DENNY_DESK, w, .14);
}
function supplyPickedUp(s: GameState, w: WorldDefinition, text: string, weapon: boolean): void {
  if ((s.city.freeRoam || s.mission.stage === 'offer') && !s.city.active && s.wanted.phase === 'clear') captureCheckpoint(s, w);
  emit(s, 'combat', weapon ? 'supply_weapon' : 'supply_ammo', { text });
}
export function interactionPrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.recoveryTimer > 0) return null;
  const opening = prologueInteraction(s, w); if (opening) return opening.prompt;
  if (atDispatchSlip(s, w)) return 'Take a dispatch slip from Denny';
  const city = cityInteractionPrompt(s, w); if (city) return city;
  if (!s.city.freeRoam && !s.city.active) {
    const extraction = mission03Interaction(s, w); if (extraction) return extraction.prompt;
    const campaign = campaignInteraction(s, w); if (campaign) return campaign.prompt;
  }
  const locker = nearbyLocker(s, w); if (locker) return lockerPrompt(s, locker);
  const car = activeVehicle(s), p = activePosition(s);
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, w.locations.yard, 10) && car.speed < 3.5) return s.wanted.phase === 'clear' ? s.campaign.freightUnlocked ? 'Hand over the freight' : 'Hand over the repo' : 'Lose the tail before handover';
  if (car) {
    if (car.speed > 8) return 'Slow down to exit';
    if (near(p, w.locations.repair, 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && car.health < 98) return s.mission.completed || s.city.freeRoam ? `Repair vehicle · $${Math.min(s.campaign.yardProtected ? 25 : 60, s.player.cash)}` : 'Repair vehicle · on the house';
    return 'Exit vehicle';
  }
  const nearest = nearestEnterable(s, w);
  if (!nearest) return null;
  if (!s.city.freeRoam && nearest.id === 'crown' && awaitingTicket(s.mission.stage) && s.city.active?.vehicleId !== 'crown') return 'Get the signed ticket from Denny';
  if (nearest.id === s.sideJob.carId && !s.sideJob.active) return 'Collect the dispatch slip at Rook & Venn';
  return `Enter ${nearest.name}`;
}
export function interact(s: GameState, w: WorldDefinition) {
  if (s.recoveryTimer > 0) return;
  if (interactPrologue(s, w, {
    checkpoint: () => captureCheckpoint(s, w), reward: (id, amount) => rewardOnce(s, id, amount), pursuit: () => beginPursuit(s),
    finish: () => ensureSideVehicle(s, w), emit: (type, key, extra) => emit(s, type, key, extra),
  })) return;
  if (atDispatchSlip(s, w)) { s.sideJob.active = true; captureCheckpoint(s, w); emit(s, 'mission', 'courier_started'); return; }
  if (interactCity(s, w, cityHooks(s, w))) return;
  if (!s.city.freeRoam && !s.city.active) {
    if (interactMission03(s, w, mission03Hooks(s, w))) return;
    if (performCampaignInteraction(s, w)) return;
  }
  if (claimNearbyLocker(s, w, (text, weapon) => supplyPickedUp(s, w, text, weapon))) return;
  const car = activeVehicle(s), p = activePosition(s);
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, w.locations.yard, 10) && car.speed < 3.5) {
    if (s.wanted.phase !== 'clear') { emit(s, 'vehicle', 'handover_blocked', { text: 'Lose the tail before bringing it inside.' }); return; }
    rewardOnce(s, `repo_pay_${s.sideJob.completed}`, s.sideJob.payout); s.sideJob.active = false; s.sideJob.completed++; s.stats.completedJobs++;
    car.role = 'parked'; car.vx = 0; car.vz = 0; car.speed = 0; ensureSideVehicle(s, w); captureCheckpoint(s, w); emit(s, 'mission', 'courier_completed', { value: s.sideJob.payout }); return;
  }
  if (car) {
    if (near(p, w.locations.repair, 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && car.health < 98) {
      recordCityVehicleDamage(s);
      const cost = s.mission.completed || s.city.freeRoam ? Math.min(s.campaign.yardProtected ? 25 : 60, s.player.cash) : 0; s.player.cash -= cost; car.health = 100; s.player.health = 100;
      captureCheckpoint(s, w); emit(s, 'repair', 'vehicle_repaired', { value: cost }); return;
    }
    exitVehicle(s, w); return;
  }
  const nearest = nearestEnterable(s, w); if (nearest) enterVehicle(s, nearest, w);
}
export function objectiveFor(s: GameState, w: WorldDefinition): Objective {
  const city = cityObjective(s, w); if (city) return city;
  const continuation = campaignObjective(s, w); if (continuation) return continuation;
  const opening = prologueObjective(s, w); if (opening) return opening;
  const side = s.vehicles.find(car => car.id === s.sideJob.carId);
  if (side && side.health <= 0) return { title: s.campaign.freightUnlocked ? 'Freight vehicle disabled' : 'Repo vehicle disabled', detail: 'Open the pause menu and recover your checkpoint to try this job again.', target: null, label: 'CHECKPOINT RECOVERY', progress: 0.5 };
  if (s.sideJob.active && side && s.player.vehicleId !== side.id) return { title: s.campaign.freightUnlocked ? 'Retrieve the freight van' : 'Retrieve the repo', detail: 'Your contract vehicle is still marked. Bring it back to Rook & Venn.', target: copyPoint(side), label: s.campaign.freightUnlocked ? 'FREIGHT VEHICLE' : 'REPO VEHICLE', progress: 0.5 };
  return s.sideJob.active ? { title: s.campaign.freightUnlocked ? 'Harbor work' : 'Night work', detail: s.campaign.freightUnlocked ? 'Bring the freight vehicle to Rook & Venn. Stop and press E.' : 'Deliver the repossessed vehicle to Rook & Venn. Stop and press E.', target: w.locations.yard, label: 'ROOK & VENN · $175', progress: 0.5 }
    : { title: 'The city is yours', detail: 'Denny keeps paid dispatch slips at the Rook & Venn workbench.', target: DENNY_DESK, label: 'DENNY · DISPATCH DESK', progress: 1 };
}
/** Mutates only its state argument. Run at FIXED_STEP; render previous/current transforms. */
export function stepGame(s: GameState, input: GameInput, dt: number, w: WorldDefinition, viewBounds?: ViewBounds) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++; s.mission.elapsed += s.mission.completed || s.mission.stage === 'offer' || s.city.freeRoam ? 0 : dt; s.mission.stageTime += dt;
  s.disturbance.incidents = s.disturbance.incidents.filter(time => s.time - time <= 15);
  s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
  if (s.recoveryTimer > 0) { s.recoveryTimer = Math.max(0, s.recoveryTimer - dt); if (s.recoveryTimer === 0) resetCheckpoint(s, w); return; }
  if (!s.city.freeRoam && !s.city.active && s.mission.stage === 'offer' && near(s.player, HARBOR_PHONE, 30) &&
    Math.floor((s.mission.stageTime + 3.7) / 4) !== Math.floor((s.mission.stageTime + 3.7 - dt) / 4)) emit(s, 'dialogue', 'harbor_phone_ring');
  if (!s.city.freeRoam && s.mission.stage === 'delivery' && s.vehicles.find(v => v.id === 'starter')?.health === 0) {
    s.recoveryTimer = 1.8; s.recoveryReason = 'delivery_lost';
    emit(s, 'recovery', 'p00_delivery_lost', { text: 'The Aster is disabled. Returning to the last checkpoint.' }); return;
  }
  if (input.interact && !s.interactHeld) interact(s, w); s.interactHeld = input.interact;
  if (input.equip && !equipWeapon(s, input.equip) && input.equip !== 'unarmed')
    emit(s, 'combat', 'weapon_unavailable', { text: supplyLead(s, input.equip).text });
  stepFootActions(s, input, dt, w, (type, key, extra) => emit(s, type, key, extra));
  stepArsenal(s,input,dt,w,{ sizes:VEHICLE_SPECS, emit:(type,key,extra)=>emit(s,type,key,extra),
    hitCar:(car,amount)=>applyVehicleDamage(s,car,amount), report:()=>reportDischarge(s,w) });
  const controlled = activeVehicle(s), collisionIndex = worldCollisionIndex(w);
  for (const car of s.vehicles) {
    if (!car.driver && Math.abs(car.vx) + Math.abs(car.vz) < .025) {
      car.previous = { x: car.x, z: car.z, heading: car.heading }; car.speed = 0;
      car.damageCooldown = Math.max(0, car.damageCooldown - dt); continue;
    }
    integrateCar(s, car, car === controlled ? input : car.driver === 'traffic' || car.driver === 'police' || car.driver === 'rival' ? aiInput(s, car, dt, w) : EMPTY_INPUT, dt, w, collisionIndex);
  }
  resolveVehiclePairs(s, w);
  if (controlled) {
    s.player.x = controlled.x; s.player.z = controlled.z; s.player.heading = controlled.heading; s.player.moving = controlled.speed > 0.25; s.player.sprinting = false;
    s.stats.distance += controlled.speed * dt; s.stats.topSpeed = Math.max(s.stats.topSpeed, controlled.speed);
    if (controlled.health <= 0) {
      controlled.wreckTimer += dt;
      if (controlled.wreckTimer > 1.25 && controlled.speed < 8 && !exitVehicle(s, w, true) && controlled.wreckTimer > 4) {
        s.recoveryTimer = 1.4; s.recoveryReason = 'stranded'; emit(s, 'recovery', 'vehicle_stranded', { text: 'No safe exit. Returning to your last checkpoint.' });
      }
    }
  } else {
    const length = Math.hypot(input.moveX, input.moveZ), dodging = s.foot.dodgeTimer > 0;
    const magnitude = dodging ? 1 : Math.min(1, length), mx = dodging ? s.foot.dodgeX : length ? input.moveX / length : 0, mz = dodging ? s.foot.dodgeZ : length ? input.moveZ / length : 0;
    const speed = dodging ? 13 : s.foot.sneaking ? 2.6 : input.sprint ? 8 : 4.5;
    s.player.x += mx * speed * magnitude * dt; s.player.z += mz * speed * magnitude * dt; s.player.moving = magnitude > 0.05; s.player.sprinting = input.sprint && s.player.moving && !s.foot.sneaking;
    if (Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > .12 || s.foot.attackTimer > 0) s.player.heading = Math.atan2(s.foot.aimX, -s.foot.aimZ);
    else if (s.player.moving) s.player.heading = Math.atan2(mx, -mz);
    resolveFoot(s.player, w, collisionIndex); s.stats.distance += speed * magnitude * dt;
    for (const car of s.vehicles) if (distance(car, s.player) < 1.65 && car.speed > 7 && s.player.damageCooldown === 0) {
      s.player.health = Math.max(0, s.player.health - Math.min(26, car.speed * 0.75)); s.player.damageCooldown = 1.2;
      const dx = s.player.x - car.x, dz = s.player.z - car.z, d = Math.max(0.01, Math.hypot(dx, dz)); s.player.x += dx / d * 2; s.player.z += dz / d * 2; resolveFoot(s.player, w);
      emit(s, 'collision', 'collision', { value: car.speed, x: s.player.x, z: s.player.z });
    }
  }
  stepSupplies(s, w, (text, weapon) => supplyPickedUp(s, w, text, weapon));
  updatePursuit(s, dt, w, viewBounds);
  if (!s.city.freeRoam && !s.city.active) updateCampaign(s, dt, w);
  stepActors(s, dt, w, (type, key, extra) => emit(s, type, key, extra));
  if (!s.city.freeRoam && !s.city.active) updateMission03(s, dt, w, mission03Hooks(s, w));
  stepCity(s, dt, w, cityHooks(s, w));
  if (s.player.health <= 0 && s.recoveryTimer === 0) { s.recoveryTimer = 1.4; s.recoveryReason = 'hurt'; emit(s, 'recovery', 'hurt', { text: 'Back to the checkpoint. Essential evidence is safe.' }); }
  if (s.wanted.phase === 'clear') s.vehicles = s.vehicles.filter(car => car.role !== 'police' || distance(car, activePosition(s)) < 100 || (viewBounds && !outsideView(car, viewBounds)));
}
