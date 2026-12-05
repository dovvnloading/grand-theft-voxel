import {
  TRANSIT_ROUTE_LENGTH, TRANSIT_STATIONS, TRANSIT_CAR_LENGTH, TRANSIT_CAR_SPACING,
  TRANSIT_CAR_COUNT, TRANSIT_SEGMENTS, sampleTransitPose,
} from '../rail-transit';
import { betweenJobs } from './safehouse';
import { fridayBusy } from '../friday-list';
import { crimePlayerBusy } from './city-crime';
import { clearFootSegment, FOOT_RADIUS } from './foot-navigation';
import { pointVehicleContact } from './vehicle-footprint';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

/** Service persists while the application runs. A passenger's checkpoint stays
 * on the street; a seat aboard a moving train is never written into a save. */
export interface RailTransitState {
  version: 1;
  trains: RailTrainState[];
  ride: RailRide | null;
  waypoint: string | null;
}
export interface RailRide {
  trainId: string;
  originStationId: string;
  boardedAt: number;
  exitRequested: boolean;
  carIndex: number;
}
export type RailPhase = 'running' | 'opening' | 'dwelling' | 'closing';
export interface RailTrainState {
  id: string;
  /** Unwrapped arc length keeps interpolation across the loop seam continuous. */
  distance: number;
  previousDistance: number;
  speed: number;
  acceleration: number;
  phase: RailPhase;
  stationIndex: number | null;
  nextStationIndex: number;
  dwellRemaining: number;
  doors: number;
  previousDoors: number;
}
export interface RailCarPose extends Vec2 {
  index: number;
  distance: number;
  /** Absolute railhead height; the model supplies its own wheel radius. */
  y: number;
  heading: number;
  bogieFrontHeading: number;
  bogieRearHeading: number;
  bank: number;
}
export interface RailHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  checkpoint(): void;
  world?: WorldDefinition;
}
export interface RailStationService {
  trainId: string;
  stationId: string;
  seconds: number;
  boarding: boolean;
  arriving: boolean;
  phase: RailPhase;
  nextStationName: string;
}

export const RAIL_CRUISE_SPEED = 22;
export const RAIL_ACCELERATION = 1.05;
export const RAIL_SERVICE_BRAKE = 1.45;
export const RAIL_DWELL_SECONDS = 13;
export const RAIL_DOOR_SECONDS = 1.15;
export const RAIL_CABIN_FLOOR = 1.375;
export const RAIL_BOGIE_OFFSET = 3.8;
const CONSIST_LENGTH = (TRANSIT_CAR_COUNT - 1) * TRANSIT_CAR_SPACING + TRANSIT_CAR_LENGTH;
const SIGNAL_CLEARANCE = CONSIST_LENGTH + 24;
const BOARDING_REACH = 3.2;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const forwardDistance = (from: number, to: number) => ((to - from) % TRANSIT_ROUTE_LENGTH + TRANSIT_ROUTE_LENGTH) % TRANSIT_ROUTE_LENGTH;
const nextIndex = (index: number) => (index + 1) % TRANSIT_STATIONS.length;
const stationById = (id: string) => TRANSIT_STATIONS.find(station => station.id === id);

function trainAtStation(id: string, index: number, dwell: number): RailTrainState {
  const distance = TRANSIT_STATIONS[index].distance;
  return { id, distance, previousDistance: distance, speed: 0, acceleration: 0,
    phase: 'dwelling', stationIndex: index, nextStationIndex: nextIndex(index),
    dwellRemaining: dwell, doors: 1, previousDoors: 1 };
}
export function createRailTransit(): RailTransitState {
  return { version: 1, trains: [
    trainAtStation('baylink-101', 0, RAIL_DWELL_SECONDS),
    trainAtStation('baylink-102', Math.floor(TRANSIT_STATIONS.length / 2), RAIL_DWELL_SECONDS + 4),
  ], ride: null, waypoint: null };
}
export function ensureRailTransit(s: GameState): RailTransitState {
  return s.rail ??= createRailTransit();
}
export const railRiding = (s: GameState): boolean => !!s.rail?.ride;
export function railTrain(s: GameState): RailTrainState | undefined {
  const ride = s.rail?.ride;
  return ride ? s.rail?.trains.find(train => train.id === ride.trainId) : undefined;
}

/** Each car joins its own bogie pivots, while the two bogies independently
 * follow the rail tangent. The trailing cars never rotate around the cab. */
export function railCars(train: RailTrainState, alpha = 1): RailCarPose[] {
  const distance = train.previousDistance + (train.distance - train.previousDistance) * clamp(alpha, 0, 1);
  return Array.from({ length: TRANSIT_CAR_COUNT }, (_, index) => {
    const at = distance - index * TRANSIT_CAR_SPACING;
    const center = sampleTransitPose(at);
    const front = sampleTransitPose(at + RAIL_BOGIE_OFFSET), rear = sampleTransitPose(at - RAIL_BOGIE_OFFSET);
    return { index, distance: at, x: (front.x + rear.x) / 2, z: (front.z + rear.z) / 2,
      y: center.y, heading: Math.atan2(front.x - rear.x, rear.z - front.z),
      bogieFrontHeading: front.heading, bogieRearHeading: rear.heading,
      bank: clamp(-center.curvature * train.speed * train.speed * .012, -.035, .035) };
  });
}
export function railRidePose(s: GameState, alpha = 1): RailCarPose | undefined {
  const train = railTrain(s), ride = s.rail?.ride;
  if (!train || !ride) return;
  const pose = railCars(train, alpha)[ride.carIndex];
  return { ...pose, y: pose.y + RAIL_CABIN_FLOOR };
}
export function railCheckpointPose(s: GameState): (Vec2 & { heading: number; vehicleId: null }) | undefined {
  const ride = s.rail?.ride, station = ride && stationById(ride.originStationId);
  return station ? { ...station.exit, heading: station.heading, vehicleId: null } : undefined;
}
/** Call before checkpoint restoration; the saved ground pose then wins. */
export function resetRailRide(s: GameState): void {
  if (!s.rail) return;
  const ground = railCheckpointPose(s);
  s.rail.ride = null;
  if (ground) Object.assign(s.player, ground, { moving: false, sprinting: false });
}

function speedLimit(train: RailTrainState): number {
  let limit = RAIL_CRUISE_SPEED;
  // Anticipate bends, and retain their speed until the final bogie clears them.
  // Visiting the small authored set of analytic curves directly avoids dense
  // geometry sampling both at 60 Hz and while forecasting arrival boards.
  for (const segment of TRANSIT_SEGMENTS) {
    if (segment.kind !== 'arc') continue;
    const curveLimit = Math.sqrt(.80 * segment.radius);
    const pastStart = forwardDistance(segment.distance, train.distance);
    const ahead = pastStart <= segment.length + CONSIST_LENGTH ? 0 : forwardDistance(train.distance, segment.distance);
    limit = Math.min(limit, Math.sqrt(curveLimit * curveLimit + 2 * RAIL_SERVICE_BRAKE * Math.max(0, ahead - 7)));
  }
  return limit;
}
function emitAt(hooks: RailHooks, train: RailTrainState, key: string, text: string): void {
  const pose = sampleTransitPose(train.distance);
  hooks.emit('vehicle', key, { text, ref: train.id, x: pose.x, z: pose.z, y: pose.y });
}
function updateTrain(rail: RailTransitState, train: RailTrainState, dt: number, hooks: RailHooks): void {
  const riding = rail.ride?.trainId === train.id;
  if (train.phase !== 'running') {
    train.acceleration = 0; train.speed = 0;
    if (train.phase === 'opening') {
      train.doors = Math.min(1, train.doors + dt / RAIL_DOOR_SECONDS);
      if (train.doors >= 1) { train.phase = 'dwelling'; train.dwellRemaining = RAIL_DWELL_SECONDS; }
    } else if (train.phase === 'dwelling') {
      train.dwellRemaining = Math.max(0, train.dwellRemaining - dt);
      if (train.dwellRemaining <= 0) {
        train.phase = 'closing';
        if (riding) emitAt(hooks, train, 'rail_doors_closing', 'Stand clear of the doors. Next: ' + TRANSIT_STATIONS[train.nextStationIndex].name + '.');
      }
    } else {
      train.doors = Math.max(0, train.doors - dt / RAIL_DOOR_SECONDS);
      if (train.doors <= 0) {
        train.phase = 'running'; train.stationIndex = null;
        if (riding) emitAt(hooks, train, 'rail_departed', 'Next station: ' + TRANSIT_STATIONS[train.nextStationIndex].name + '. Press USE to request your stop.');
      }
    }
    return;
  }
  const next = TRANSIT_STATIONS[train.nextStationIndex];
  let remaining = forwardDistance(train.distance, next.distance);
  if (remaining > TRANSIT_ROUTE_LENGTH - .001) remaining = 0;
  const followingGap = rail.trains.reduce((nearest, other) => other === train ? nearest
    : Math.min(nearest, forwardDistance(train.distance, other.distance)), Infinity);
  const clearDistance = Math.max(0, followingGap - SIGNAL_CLEARANCE);
  const target = Math.min(speedLimit(train), Math.sqrt(2 * RAIL_SERVICE_BRAKE * Math.max(0, remaining - .02)),
    Math.sqrt(2 * RAIL_SERVICE_BRAKE * clearDistance));
  const oldSpeed = train.speed;
  train.speed = Math.max(0, train.speed + clamp(target - train.speed, -RAIL_SERVICE_BRAKE * dt, RAIL_ACCELERATION * dt));
  train.acceleration = (train.speed - oldSpeed) / dt;
  const travel = Math.min((oldSpeed + train.speed) * .5 * dt, clearDistance);
  if ((remaining < .12 && train.speed < .7) || travel >= remaining) {
    train.distance += remaining; train.speed = 0; train.acceleration = 0;
    train.stationIndex = train.nextStationIndex; train.nextStationIndex = nextIndex(train.nextStationIndex);
    train.phase = 'opening'; train.doors = 0; train.dwellRemaining = RAIL_DWELL_SECONDS;
    if (riding) emitAt(hooks, train, 'rail_arrived', next.name + '. Doors opening on the platform side.');
  } else train.distance += travel;
}

/** Only active simulation time advances service. A menu or suspended browser
 * cannot roll a train beneath a passenger or silently skip their station. */
export function stepRailTransit(s: GameState, dt: number, hooks: RailHooks): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const rail = ensureRailTransit(s);
  for (const train of rail.trains) { train.previousDistance = train.distance; train.previousDoors = train.doors; }
  let remaining = Math.min(dt, .25);
  while (remaining > 1e-8) {
    const step = Math.min(1 / 60, remaining);
    for (const train of rail.trains) updateTrain(rail, train, step, hooks);
    remaining -= step;
  }
  const train = railTrain(s);
  if (rail.ride && !train) { resetRailRide(s); return; }
  if (!train || !rail.ride) return;
  const pose = railRidePose(s)!;
  Object.assign(s.player, { x: pose.x, z: pose.z, heading: pose.heading, vehicleId: null, moving: false, sprinting: false });
  if (rail.ride.exitRequested && train.phase === 'dwelling' && train.doors >= .98) leaveTrain(s, train, hooks);
}

/** A rider cannot also fire a street weapon, dodge or steer a retained car. */
export function railPassengerInput(input: GameInput): GameInput {
  return { ...input, throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0,
    sprint: false, attack: false, dodge: false, sneak: false, command: false, holdup: false,
    reload: false, deliberateAim: false, aimX: 0, aimZ: 0, equip: undefined,
    weaponCycle: false, weaponSlot: undefined, horn: false, lift: 0 };
}

export function railBoardingReason(s: GameState, allowDrivingRoute = false): string | null {
  if (s.rampage?.active) return 'Finish or abandon the Rampage before boarding.';
  if (s.player.vehicleId && !allowDrivingRoute) return 'Park and walk to the station entrance.';
  if (s.player.swimming || s.venue || s.safehouse.inside || s.lottery.vacation.trip) return 'Return to the street to board the train.';
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear' || s.disturbance.call) return 'Lose the pursuit and let the street report clear before boarding.';
  if (s.industrial.active || s.racing.active || s.rare.active || s.businesses.active || s.city.active
    || s.night.active || s.sideJob.active || s.county.ride || s.county.work || s.yard
    || s.holdups.active || fridayBusy(s) || s.crownAccess?.ticket
    || s.regional?.cargo || s.regional?.pendingStatement || s.regional?.memorial?.active || s.regional?.stormPrep?.active
    || s.regional?.saleStarted && !s.regional.sale
    || crimePlayerBusy(s) || s.peds.some(ped => ped.role === 'worker' && (ped.mode === 'following' || ped.mode === 'riding')))
    return 'Finish the current activity or passenger escort before boarding.';
  if (!s.city.freeRoam && (!betweenJobs(s) && s.mission.stage !== 'offer' || s.highWater && s.highWater.beat !== 'done'
    || s.regional?.storm || s.regional?.finale)) return 'The train is available between assignments.';
  return null;
}

export function nearbyRailStation(s: GameState, world?: WorldDefinition) {
  if (s.player.vehicleId || s.player.swimming || s.venue || s.safehouse.inside || s.lottery.vacation.trip || railRiding(s)) return;
  return TRANSIT_STATIONS.find(station => Math.hypot(station.entrance.x - s.player.x, station.entrance.z - s.player.z) <= BOARDING_REACH
    && (!world || clearFootSegment(s.player, station.entrance, world, .2)));
}
function boardingTrain(s: GameState, stationId: string): RailTrainState | undefined {
  const stationIndex = TRANSIT_STATIONS.findIndex(station => station.id === stationId);
  return s.rail?.trains.find(train => train.stationIndex === stationIndex && train.phase === 'dwelling'
    && train.speed < .01 && train.doors >= .98 && train.dwellRemaining > 1.5);
}
interface RailForecast { time: number; phase: string; arrivals: Map<string, { seconds: number; trainId: string }> }
const forecasts = new WeakMap<RailTransitState, RailForecast>();
const quietHooks: RailHooks = { emit() {}, checkpoint() {} };
function forecastServices(s: GameState): RailForecast {
  const rail = ensureRailTransit(s), phase = rail.trains.map(train => train.phase + train.nextStationIndex).join('/');
  const cached = forecasts.get(rail);
  if (cached && cached.phase === phase && s.time >= cached.time && s.time - cached.time < 1) return cached;
  const forecast: RailForecast = { time: s.time, phase, arrivals: new Map() };
  const copy: RailTransitState = { version: 1, ride: null, waypoint: null,
    trains: rail.trains.map(train => ({ ...train })) };
  // Use the same acceleration, curve limits, doors and signal spacing as the
  // actual service. A once-per-second bounded preview avoids optimistic boards
  // that count bends at straight-line speed. It never mutates live trains.
  for (let elapsed = .25; elapsed <= 720 && forecast.arrivals.size < TRANSIT_STATIONS.length; elapsed += .25) {
    for (const train of copy.trains) {
      const previous = train.phase;
      updateTrain(copy, train, .25, quietHooks);
      if (previous !== 'opening' || train.phase !== 'dwelling' || train.stationIndex === null) continue;
      const id = TRANSIT_STATIONS[train.stationIndex].id;
      if (!forecast.arrivals.has(id)) forecast.arrivals.set(id, { seconds: elapsed, trainId: train.id });
    }
  }
  forecasts.set(rail, forecast); return forecast;
}

/** Live estimates include curvature, acceleration, braking, intermediate dwell,
 * doors and train separation. An occupied station exit can still delay service. */
export function railStationService(s: GameState, stationId: string): RailStationService | undefined {
  const stationIndex = TRANSIT_STATIONS.findIndex(station => station.id === stationId);
  if (stationIndex < 0) return;
  const rail = ensureRailTransit(s);
  const here = rail.trains.find(train => train.stationIndex === stationIndex && (train.phase === 'opening'
    || train.phase === 'dwelling' && train.dwellRemaining > 1.5));
  if (here) return { trainId: here.id, stationId, seconds: here.phase === 'opening' ? Math.ceil((1 - here.doors) * RAIL_DOOR_SECONDS) : 0,
    boarding: here.phase === 'dwelling', arriving: here.phase === 'opening', phase: here.phase,
    nextStationName: TRANSIT_STATIONS[nextIndex(stationIndex)].name };
  const forecast = forecastServices(s), arrival = forecast.arrivals.get(stationId);
  if (arrival) {
    const train = rail.trains.find(item => item.id === arrival.trainId)!;
    const seconds = Math.max(0, Math.ceil(arrival.seconds - (s.time - forecast.time)));
    return { trainId: train.id, stationId, seconds, boarding: false,
      arriving: train.nextStationIndex === stationIndex && train.phase === 'running' && seconds < 18,
      phase: train.phase, nextStationName: TRANSIT_STATIONS[nextIndex(stationIndex)].name };
  }
}
export function railTimeLabel(seconds: number): string {
  const rounded = Math.max(0, Math.ceil(seconds));
  return Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0');
}

export function railPrompt(s: GameState, world?: WorldDefinition): string | null {
  const train = railTrain(s), ride = s.rail?.ride;
  if (train && ride) {
    if (train.phase === 'dwelling' && train.doors >= .98 && train.stationIndex !== null)
      return 'Leave train · ' + TRANSIT_STATIONS[train.stationIndex].name;
    if (train.phase === 'opening' && train.stationIndex !== null)
      return ride.exitRequested ? 'Leaving when doors open · cancel request'
        : 'Leave at ' + TRANSIT_STATIONS[train.stationIndex].name + ' · doors opening';
    return ride.exitRequested ? 'Stop requested · cancel request' : 'Request stop · ' + TRANSIT_STATIONS[train.nextStationIndex].name;
  }
  const station = nearbyRailStation(s, world);
  if (!station) return null;
  const reason = railBoardingReason(s);
  if (reason) return reason;
  if (boardingTrain(s, station.id)) return 'Board Baylink · next ' + TRANSIT_STATIONS[nextIndex(TRANSIT_STATIONS.indexOf(station))].name + ' · free';
  const service = railStationService(s, station.id);
  return station.name + ' · ' + (service?.arriving ? 'train arriving' : 'next train ~' + railTimeLabel(service?.seconds ?? 0));
}

function safeExit(s: GameState, station: (typeof TRANSIT_STATIONS)[number], world?: WorldDefinition): Vec2 | undefined {
  const clear = (p: Vec2) => (!world || clearFootSegment(p, p, world, FOOT_RADIUS))
    && !s.vehicles.some(car => (!car.flight || car.flight.altitude < 2) && pointVehicleContact(p, FOOT_RADIUS + .18, car));
  if (clear(station.exit)) return station.exit;
  // Keep the player in the entrance's walkable footprint. Do not eject them
  // across a building or into a moving lane because the nearest pad is blocked.
  for (const offset of [1, -1, 2, -2, 3, -3]) {
    const point = { x: station.exit.x + Math.sin(station.heading) * offset,
      z: station.exit.z - Math.cos(station.heading) * offset };
    if (clear(point) && (!world || clearFootSegment(station.exit, point, world, FOOT_RADIUS))) return point;
  }
}
function leaveTrain(s: GameState, train: RailTrainState, hooks: RailHooks): boolean {
  if (train.stationIndex === null || train.phase !== 'dwelling' || train.doors < .98 || train.speed > .01) return false;
  const rail = ensureRailTransit(s), station = TRANSIT_STATIONS[train.stationIndex];
  const exit = safeExit(s, station, hooks.world);
  if (!exit) {
    // Wait for the ground entrance to clear instead of carrying a requested
    // stop away or materializing the player inside a passing vehicle.
    train.dwellRemaining = Math.max(train.dwellRemaining, 3);
    return false;
  }
  rail.ride = null;
  if (rail.waypoint === station.id) rail.waypoint = null;
  Object.assign(s.player, exit, { heading: station.heading, vehicleId: null, moving: false, sprinting: false });
  if (s.protagonists) s.protagonists.poses[s.protagonists.active] = { ...exit, heading: station.heading,
    vehicleId: null, health: s.player.health };
  hooks.checkpoint();
  emitAt(hooks, train, 'rail_disembarked', station.name + ' · Back at street level. Baylink service runs continuously.');
  return true;
}

export function interactRail(s: GameState, hooks: RailHooks): boolean {
  const rail = ensureRailTransit(s), train = railTrain(s);
  if (rail.ride && train) {
    if (train.phase === 'dwelling' && train.doors >= .98) {
      if (!leaveTrain(s, train, hooks)) {
        rail.ride.exitRequested = true;
        emitAt(hooks, train, 'rail_exit_wait', 'The station entrance is occupied. Doors will stay open while it clears.');
      }
    } else {
      rail.ride.exitRequested = !rail.ride.exitRequested;
      const destination = train.phase === 'opening' && train.stationIndex !== null
        ? train.stationIndex : train.nextStationIndex;
      emitAt(hooks, train, 'rail_stop_request', rail.ride.exitRequested
        ? 'Stop requested: ' + TRANSIT_STATIONS[destination].name + '. You will leave once the doors open.'
        : 'Stop request cancelled. Stay aboard for the next district.');
    }
    return true;
  }
  const station = nearbyRailStation(s, hooks.world);
  if (!station) return false;
  const reason = railBoardingReason(s);
  if (reason) { hooks.emit('vehicle', 'rail_boarding_blocked', { text: reason }); return true; }
  const waiting = boardingTrain(s, station.id);
  if (!waiting) {
    const service = railStationService(s, station.id);
    hooks.emit('vehicle', 'rail_service', { text: station.name + ' · Next Baylink train in approximately '
      + railTimeLabel(service?.seconds ?? 0) + '. Wait at the illuminated entrance; board when its doors open.' });
    return true;
  }
  hooks.checkpoint();
  if (rail.waypoint === station.id) rail.waypoint = null;
  rail.ride = { trainId: waiting.id, originStationId: station.id, boardedAt: s.time, exitRequested: false, carIndex: 1 };
  waiting.dwellRemaining = Math.max(waiting.dwellRemaining, 4);
  s.arsenal.equipped = 'unarmed'; s.combat.equipped = 'unarmed';
  s.foot.dodgeTimer = 0; s.foot.attackTimer = 0; s.foot.attackHeld = true;
  const pose = railRidePose(s)!;
  Object.assign(s.player, { x: pose.x, z: pose.z, heading: pose.heading, vehicleId: null, moving: false, sprinting: false });
  emitAt(hooks, waiting, 'rail_boarded', 'Baylink · Next: ' + TRANSIT_STATIONS[waiting.nextStationIndex].name
    + '. Ride through the districts. Press USE to request a stop; leave only when the doors are open.');
  return true;
}

export function railObjective(s: GameState): Objective | undefined {
  const train = railTrain(s), ride = s.rail?.ride;
  if (train && ride) {
    const stopped = train.stationIndex !== null && train.phase !== 'running';
    const station = TRANSIT_STATIONS[stopped ? train.stationIndex! : train.nextStationIndex];
    return { title: 'Vesper Circle · ' + (stopped ? station.name : 'Next: ' + station.name),
      detail: train.phase === 'dwelling' ? 'Doors open. Use to leave at street level, or stay aboard for the next district.'
        : ride.exitRequested ? 'Stop requested. You will leave at the next station after the doors open.'
          : 'Watch the city from the train. Use to request your next stop.',
      target: null, label: ride.exitRequested ? 'STOP REQUESTED' : 'BAYLINK · FREE CITY TRANSIT', progress: 0 };
  }
  const station = s.rail?.waypoint && stationById(s.rail.waypoint);
  // A station pin must never replace a mission, room visit, pursuit or recovery
  // objective that starts after the walking/driving route was selected.
  if (!station || railBoardingReason(s, true)) return;
  const service = railStationService(s, station.id);
  return { title: station.name + ' · Baylink', detail: 'Walk to the illuminated station entrance. '
    + (service?.boarding ? 'A train is boarding now.' : 'Next train in approximately ' + railTimeLabel(service?.seconds ?? 0) + '.'),
    target: station.entrance, label: 'STATION · ' + station.name.toUpperCase(), progress: 0 };
}
