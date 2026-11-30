import type { Checkpoint, Collider, GameEvent, GameInput, GameState, MissionStage, Objective, Vec2, VehicleKind, VehicleRole, VehicleSnapshot, VehicleSpec, VehicleState, ViewBounds, WorldDefinition } from './types';

export const FIXED_STEP = 1 / 60;
export const EMPTY_INPUT: GameInput = { throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false };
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
function spawnTraffic(s: GameState, w: WorldDefinition) {
  const xs = w.roads.vertical, zs = w.roads.horizontal;
  const loops = [makeLoop(xs[0], zs[0], xs[1], zs[1]), makeLoop(xs[1], zs[0], xs[2], zs[1]), makeLoop(xs[0], zs[1], xs[1], zs[2]), makeLoop(xs[1], zs[1], xs[2], zs[2])];
  const kinds: VehicleKind[] = ['sedan', 'compact', 'van', 'coupe', 'sedan', 'compact', 'van', 'sedan'];
  const paints = [0x5b7778, 0xa66b49, 0x60795f, 0xb2a99a, 0x384454, 0x8b535e, 0xc4a45e, 0x728084];
  for (let i = 0; i < kinds.length; i++) {
    const route = loops[i % loops.length], leg = Math.floor(i / 2) % 4, a = route[leg], b = route[(leg + 1) % 4];
    const t = 0.23 + random(s) * 0.45;
    const car = vehicle(`traffic-${i}`, kinds[i], 'traffic', { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, Math.atan2(b.x - a.x, -(b.z - a.z)));
    car.route = route.map(copyPoint); car.routeIndex = (leg + 1) % route.length; car.color = paints[i]; car.speed = 8;
    car.vx = Math.sin(car.heading) * 8; car.vz = -Math.cos(car.heading) * 8; s.vehicles.push(car);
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
    mission: { id: 'P00', stage: 'delivery', completed: false, elapsed: 0, stageTime: 0, deliveryRewarded: false, rewarded: false, evidence: false, satchelRecovered: false, targetWrecked: false, failures: 0 },
    sideJob: { active: false, carId: null, completed: 0, payout: 175 }, events: [], eventSerial: 0, rewardLedger: [], checkpoint: null as unknown as Checkpoint,
    stats: { distance: 0, collisions: 0, topSpeed: 0, pursuitsEscaped: 0, completedJobs: 0 }, interactHeld: false, recoveryTimer: 0, recoveryReason: null,
    disturbance: { incidents: [], lastIncidentAt: -10 },
  };
  spawnTraffic(s, w); captureCheckpoint(s, w); emit(s, 'dialogue', 'welcome'); return s;
}
export function activeVehicle(s: GameState): VehicleState | undefined { return s.vehicles.find(car => car.id === s.player.vehicleId); }
export function activePosition(s: GameState): Vec2 { return activeVehicle(s) ?? s.player; }
export function captureCheckpoint(s: GameState, w: WorldDefinition) {
  const car = activeVehicle(s), crown = s.vehicles.find(v => v.id === 'crown');
  s.checkpoint = { mission: { ...s.mission }, cash: s.player.cash, health: s.player.health,
    vehicle: car && car.health > 0 ? snapshotVehicle(car, 35)
      : { id: 'starter', kind: 'compact', ...copyPoint(w.locations.yard), heading: Math.PI / 2, health: 100, color: VEHICLE_SPECS.compact.color },
    targetVehicle: crown ? snapshotVehicle(crown) : undefined,
    rewardLedger: [...s.rewardLedger], sideCompleted: s.sideJob.completed };
}
/** Transaction boundaries preserve cash and evidence across retries. */
export function resetCheckpoint(s: GameState, w: WorldDefinition) {
  const cp = structuredClone(s.checkpoint), events = s.events, serial = s.eventSerial, time = s.time, tick = s.tick, stats = s.stats, failures = s.mission.failures + 1;
  Object.assign(s, createGame(w, s.seed)); s.mission = { ...cp.mission, failures }; s.rewardLedger = [...cp.rewardLedger];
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
  s.sideJob.completed = cp.sideCompleted; if (s.mission.completed) ensureSideVehicle(s, w);
  s.checkpoint = cp; s.checkpoint.mission.failures = failures; s.events = events; s.eventSerial = serial;
  s.time = time; s.tick = tick; s.stats = stats; s.wanted = clearWanted(restored);
  if (s.mission.stage === 'escape') beginPursuit(s);
  emit(s, 'recovery', 'checkpoint_recovered', { text: 'Back on the road. Your progress is safe.' });
}
function rewardOnce(s: GameState, id: string, amount: number) {
  if (s.rewardLedger.includes(id)) return false;
  s.rewardLedger.push(id); s.player.cash += amount; emit(s, 'reward', id, { value: amount }); return true;
}
function setStage(s: GameState, stage: MissionStage) { s.mission.stage = stage; s.mission.stageTime = 0; }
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
function blocked(p: Vec2, r: number, w: WorldDefinition) {
  const b = w.bounds;
  return p.x < b.minX + r || p.x > b.maxX - r || p.z < b.minZ + r || p.z > b.maxZ - r || w.obstacles.some(box => circleBox(p, r, box) !== null);
}
function resolveFoot(p: Vec2, w: WorldDefinition) {
  const b = w.bounds; p.x = clamp(p.x, b.minX + 0.6, b.maxX - 0.6); p.z = clamp(p.z, b.minZ + 0.6, b.maxZ - 0.6);
  for (let pass = 0; pass < 2; pass++) for (const box of w.obstacles) { const hit = circleBox(p, 0.6, box); if (hit) { p.x += hit.nx * hit.depth; p.z += hit.nz * hit.depth; } }
}

function damageVehicle(s: GameState, car: VehicleState, impulse: number, x: number, z: number) {
  if (impulse < 4.5 || car.damageCooldown > 0 || car.health <= 0) return;
  const damage = Math.min(36, (impulse - 4) * 1.65);
  car.health = Math.max(0, car.health - damage); car.damageCooldown = 0.45;
  if (car.id === s.player.vehicleId) { s.stats.collisions++; s.player.health = Math.max(0, s.player.health - damage * 0.09); emit(s, 'collision', 'collision', { value: impulse, x, z }); }
  if (car.health <= 0 && car.id === 'crown' && !s.mission.evidence) {
    s.mission.targetWrecked = true;
    if (s.mission.stage !== 'delivery') emit(s, 'mission', 'target_wrecked', { text: 'The sedan is finished. Get out and recover the satchel.' });
  }
  if (car.health <= 0 && car.role === 'police') { car.role = 'parked'; car.driver = null; car.siren = false; }
}

function recordWitnessedCollision(s: GameState, impulse: number, point: Vec2, w: WorldDefinition) {
  // P00 teaches driving without punishment for exploratory collisions. Sandbox heat
  // requires three separate, hard vehicle impacts, each observed by a living driver.
  if (!s.mission.completed || s.mission.stage !== 'complete' || impulse <= 9 || s.time - s.disturbance.lastIncidentAt < 1.2) return;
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
function integrateCar(s: GameState, car: VehicleState, input: GameInput, dt: number, w: WorldDefinition) {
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
  car.heading += car.steering * spec.turnRate * clamp(forward / 6.5, -1, 1) / (1 + Math.abs(forward) / spec.topSpeed * 0.55) * dt * (input.handbrake ? 1.28 : 1);
  car.heading = Math.atan2(Math.sin(car.heading), Math.cos(car.heading));
  const nx = Math.sin(car.heading), nz = -Math.cos(car.heading), rx = -nz, rz = nx;
  let longitudinal = car.vx * nx + car.vz * nz, lateral = car.vx * rx + car.vz * rz;
  const offroad = !w.roads.vertical.some(x => Math.abs(car.x - x) < w.roads.width / 2) && !w.roads.horizontal.some(z => Math.abs(car.z - z) < w.roads.width / 2);
  lateral *= Math.exp(-(input.handbrake ? 1.45 : spec.grip) * (offroad ? 0.83 : 1) * dt);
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
    for (const box of w.obstacles) {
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
  for (let i = 0; i < s.vehicles.length; i++) for (let j = i + 1; j < s.vehicles.length; j++) {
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
  // Contact impulses change velocity after integration. Publish that same speed to
  // capture checks, exit checks, damage effects and the HUD in this simulation tick.
  for (const car of s.vehicles) car.speed = Math.hypot(car.vx, car.vz);
}
function nearestRoad(p: Vec2, w: WorldDefinition): Vec2 {
  let best = { x: w.roads.vertical[0], z: p.z }, score = Infinity;
  for (const x of w.roads.vertical) { const v = { x, z: clamp(p.z, w.roads.horizontal[0], w.roads.horizontal.at(-1)!) }, d = distance(p, v); if (d < score) { score = d; best = v; } }
  for (const z of w.roads.horizontal) { const v = { x: clamp(p.x, w.roads.vertical[0], w.roads.vertical.at(-1)!), z }, d = distance(p, v); if (d < score) { score = d; best = v; } }
  return best;
}
function nearestIntersection(p: Vec2, w: WorldDefinition): Vec2 {
  return { x: w.roads.vertical.reduce((a, b) => Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a), z: w.roads.horizontal.reduce((a, b) => Math.abs(b - p.z) < Math.abs(a - p.z) ? b : a) };
}
/** Road intersections form a navigation graph; arbitrary goals attach to its nearest lane. */
export function routeTo(start: Vec2, end: Vec2, w: WorldDefinition): Vec2[] {
  if (distance(start, end) < 28 && hasLineOfSight(start, end, w)) return [copyPoint(end)];
  const a = nearestRoad(start, w), b = nearestRoad(end, w), paths: Vec2[][] = [];
  const av = w.roads.vertical.includes(a.x), bv = w.roads.vertical.includes(b.x);
  const ah = w.roads.horizontal.includes(a.z), bh = w.roads.horizontal.includes(b.z);
  if ((a.x === b.x && av) || (a.z === b.z && ah)) paths.push([a, b]);
  if (av && bh) paths.push([a, { x: a.x, z: b.z }, b]);
  if (ah && bv) paths.push([a, { x: b.x, z: a.z }, b]);
  if (av && bv) for (const z of w.roads.horizontal) paths.push([a, { x: a.x, z }, { x: b.x, z }, b]);
  if (ah && bh) for (const x of w.roads.vertical) paths.push([a, { x, z: a.z }, { x, z: b.z }, b]);
  const length = (path: Vec2[]) => path.reduce((sum, p, i) => sum + distance(i ? path[i - 1] : start, p), 0);
  paths.sort((left, right) => length(left) - length(right));
  const points = [...(paths[0] ?? [a, b]), copyPoint(end)];
  return points.filter((p, i) => distance(i === 0 ? start : points[i - 1], p) > 2);
}
function aiInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput {
  const c = { ...EMPTY_INPUT }; if (car.health <= 0) return c; car.aiTimer -= dt;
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
  let desiredSpeed = (car.role === 'police' ? 20 : 10.5) * clamp(1 - Math.abs(turn) * 0.45, 0.28, 1);
  if (car.role === 'police' && car.routeIndex === car.route.length - 1 && distance(car, target) < 5) desiredSpeed = 2;
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  for (const other of s.vehicles) {
    if (other === car || (car.role === 'police' && other.id === s.player.vehicleId)) continue;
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

function spawnPursuit(s: GameState, w: WorldDefinition, viewBounds?: ViewBounds) {
  const p = activePosition(s), candidates: Vec2[] = [];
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
  const roadDistance = (v: Vec2) => { const route = routeTo(v, p, w); return route.reduce((sum, point, i) => sum + distance(i ? route[i - 1] : v, point), 0); };
  const available = candidates.filter(v => offCamera(v) && !blocked(v, 2.5, w) && s.vehicles.every(car => distance(car, v) > 7)).sort((a, b) => roadDistance(a) - roadDistance(b));
  let added = 0;
  for (const position of available) {
    if (added >= desired - active) break;
    if (s.vehicles.some(car => distance(car, position) < 8)) continue;
    if (s.vehicles.length >= 19) {
      const disposable = s.vehicles.findIndex(car => car.id !== s.player.vehicleId && car.id !== 'crown' && car.id !== s.sideJob.carId
        && car.role !== 'police' && offCamera(car));
      if (disposable < 0) break;
      s.vehicles.splice(disposable, 1);
    }
    const id = `patrol-${s.tick}-${added}`;
    const car = vehicle(id, 'patrol', 'police', position, Math.atan2(p.x - position.x, -(p.z - position.z)));
    car.siren = true; car.route = routeTo(position, p, w); s.vehicles.push(car); added++;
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
  return s.vehicles.filter(car => car.health > 0 && car.speed < 5 && car.driver !== 'police' && distance(car, s.player) < 5 && hasLineOfSight(s.player, car, w)).sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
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
  const safe = candidates.find(p => !blocked(p, 0.65, w) && hasLineOfSight(car, p, w) && s.vehicles.every(other => other === car || distance(p, other) > 2.5));
  if (!safe) { if (!quiet) emit(s, 'vehicle', 'exit_blocked', { text: 'The door is blocked. Move into open space.' }); return false; }
  s.player.vehicleId = null; s.player.x = safe.x; s.player.z = safe.z; s.player.heading = car.heading; car.driver = null;
  if (car.role === 'traffic') car.role = 'parked'; emit(s, 'vehicle', 'exit_vehicle'); return true;
}
function enterVehicle(s: GameState, car: VehicleState) {
  if (car.id === 'crown' && s.mission.stage === 'delivery') { emit(s, 'vehicle', 'finish_delivery', { text: 'Finish Denny’s delivery first.' }); return; }
  s.player.vehicleId = car.id; car.driver = 'player'; s.player.x = car.x; s.player.z = car.z; s.player.heading = car.heading;
  if (car.role === 'traffic') car.role = 'parked'; emit(s, 'vehicle', 'enter_vehicle', { text: car.name });
  if (car.id === 'crown' && s.mission.stage === 'collect') { setStage(s, 'escape'); emit(s, 'mission', 'target_entered'); beginPursuit(s); }
  if (s.mission.completed && car.id === s.sideJob.carId && !s.sideJob.active) { s.sideJob.active = true; emit(s, 'mission', 'courier_started'); }
}
function ensureSideVehicle(s: GameState, w: WorldDefinition) {
  const id = `side-${s.sideJob.completed}`; s.sideJob.carId = id; if (s.vehicles.some(car => car.id === id)) return;
  const kind: VehicleKind = s.sideJob.completed % 2 ? 'coupe' : 'van';
  const car = vehicle(id, kind, 'mission', w.locations.sideJob, Math.PI); car.name = s.sideJob.completed % 2 ? 'Repo contract · Vandal GT' : 'Repo contract · Union Panel'; s.vehicles.push(car);
  while (s.vehicles.length > 19) {
    let disposable = s.vehicles.findIndex(v => v.id !== s.player.vehicleId && v.id !== id && v.role === 'parked' && distance(v, activePosition(s)) > 70);
    if (disposable < 0) disposable = s.vehicles.findIndex(v => v.id !== s.player.vehicleId && v.id !== id && v.id.startsWith('side-'));
    if (disposable < 0) break; s.vehicles.splice(disposable, 1);
  }
}
function canDeliver(s: GameState, w: WorldDefinition) { const car = activeVehicle(s); return near(activePosition(s), w.locations.yard, 10) && (!car || car.speed < 3.5); }
function canFinishOpeningDelivery(s: GameState, w: WorldDefinition): boolean {
  const starter = s.vehicles.find(car => car.id === 'starter');
  return !!starter && starter.health > 0 && starter.speed < 1 && near(starter, w.locations.yard, 10)
    && (s.player.vehicleId === starter.id || (!s.player.vehicleId && near(s.player, starter, 6)));
}
export function interactionPrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.recoveryTimer > 0) return null;
  const car = activeVehicle(s), p = activePosition(s), crown = s.vehicles.find(v => v.id === 'crown');
  if (s.mission.stage === 'delivery' && canFinishOpeningDelivery(s, w)) return 'Finish the delivery';
  if (canDeliver(s, w)) {
    if (s.mission.stage === 'return' && (car?.id === 'crown' || s.mission.satchelRecovered)) return s.wanted.phase === 'clear' ? 'Bring it inside' : 'Lose the tail before handover';
  }
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, w.locations.yard, 10) && car.speed < 3.5) return s.wanted.phase === 'clear' ? 'Hand over the repo' : 'Lose the tail before handover';
  if (!car && crown && crown.health <= 0 && s.mission.stage !== 'delivery' && !s.mission.satchelRecovered && near(s.player, crown, 6) && hasLineOfSight(s.player, crown, w)) return 'Recover the satchel';
  if (car) {
    if (car.speed > 8) return 'Slow down to exit';
    if (near(p, w.locations.repair, 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && car.health < 98) return s.mission.completed ? `Repair vehicle · $${Math.min(60, s.player.cash)}` : 'Repair vehicle · on the house';
    return 'Exit vehicle';
  }
  const nearest = nearestEnterable(s, w);
  return nearest ? nearest.id === 'crown' && s.mission.stage === 'delivery' ? 'Finish Denny’s delivery first' : `Enter ${nearest.name}` : null;
}
export function interact(s: GameState, w: WorldDefinition) {
  if (s.recoveryTimer > 0) return;
  const car = activeVehicle(s), p = activePosition(s);
  if (s.mission.stage === 'delivery' && canFinishOpeningDelivery(s, w)) {
    const starter = s.vehicles.find(vehicle => vehicle.id === 'starter')!;
    starter.vx = 0; starter.vz = 0; starter.speed = 0;
    rewardOnce(s, 'delivery_pay', 80); s.mission.deliveryRewarded = true; setStage(s, 'collect'); captureCheckpoint(s, w); emit(s, 'mission', 'delivery_completed'); return;
  }
  if (canDeliver(s, w)) {
    if (s.mission.stage === 'return' && (car?.id === 'crown' || s.mission.satchelRecovered)) {
      if (s.wanted.phase !== 'clear') { emit(s, 'vehicle', 'handover_blocked', { text: 'Lose the tail before bringing it inside.' }); return; }
      if (car) { car.vx = 0; car.vz = 0; car.speed = 0; }
      s.mission.evidence = true; s.mission.satchelRecovered = true; rewardOnce(s, 'p00_pay', 450); s.mission.rewarded = true; s.mission.completed = true;
      setStage(s, 'complete'); s.stats.completedJobs++; ensureSideVehicle(s, w); captureCheckpoint(s, w); emit(s, 'mission', 'p00_completed'); return;
    }
  }
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, w.locations.yard, 10) && car.speed < 3.5) {
    if (s.wanted.phase !== 'clear') { emit(s, 'vehicle', 'handover_blocked', { text: 'Lose the tail before bringing it inside.' }); return; }
    rewardOnce(s, `repo_pay_${s.sideJob.completed}`, s.sideJob.payout); s.sideJob.active = false; s.sideJob.completed++; s.stats.completedJobs++;
    car.role = 'parked'; car.vx = 0; car.vz = 0; car.speed = 0; ensureSideVehicle(s, w); captureCheckpoint(s, w); emit(s, 'mission', 'courier_completed', { value: s.sideJob.payout }); return;
  }
  const crown = s.vehicles.find(v => v.id === 'crown');
  if (!car && crown && crown.health <= 0 && s.mission.stage !== 'delivery' && !s.mission.satchelRecovered && near(s.player, crown, 6) && hasLineOfSight(s.player, crown, w)) {
    s.mission.satchelRecovered = true; s.mission.evidence = true;
    if (s.mission.stage === 'collect') { setStage(s, 'escape'); beginPursuit(s); }
    captureCheckpoint(s, w); emit(s, 'mission', 'evidence_recovered', { text: 'Satchel secured. Find another car and get back to the yard.' }); return;
  }
  if (car) {
    if (near(p, w.locations.repair, 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && car.health < 98) {
      const cost = s.mission.completed ? Math.min(60, s.player.cash) : 0; s.player.cash -= cost; car.health = 100; s.player.health = 100;
      captureCheckpoint(s, w); emit(s, 'repair', 'vehicle_repaired', { value: cost }); return;
    }
    exitVehicle(s, w); return;
  }
  const nearest = nearestEnterable(s, w); if (nearest) enterVehicle(s, nearest);
}
export function objectiveFor(s: GameState, w: WorldDefinition): Objective {
  const crown = s.vehicles.find(car => car.id === 'crown');
  if (s.mission.stage !== 'delivery' && s.mission.targetWrecked && !s.mission.satchelRecovered && crown) return { title: 'Recover the satchel', detail: 'Leave the wreck. Press E beside the sedan, then find another ride.', target: copyPoint(crown), label: 'THE SATCHEL', progress: 0.55 };
  switch (s.mission.stage) {
    case 'delivery': {
      const starter = s.vehicles.find(car => car.id === 'starter');
      if (!starter || starter.health <= 0) return { title: 'Delivery vehicle disabled', detail: 'Open the pause menu and recover your checkpoint to restart this delivery.', target: null, label: 'CHECKPOINT RECOVERY', progress: 0.05 };
      if (s.player.vehicleId !== starter.id && !canFinishOpeningDelivery(s, w)) return { title: 'Retrieve the Aster', detail: 'The delivery is the Aster Hatch. Return to it, then drive it into the yard.', target: copyPoint(starter), label: 'ASTER HATCH', progress: 0.05 };
      return { title: 'One last delivery', detail: s.player.vehicleId ? 'Return to Rook & Venn. Stop in the yard and press E.' : 'The Aster is in the yard. Press E beside it to hand over the repo.', target: w.locations.yard, label: 'ROOK & VENN', progress: 0.05 };
    }
    case 'collect': return { title: 'The wrong car', detail: 'Find the Crown fleet sedan in Blackglass. Get out and press E beside it.', target: crown ? copyPoint(crown) : w.locations.target, label: 'CROWN FLEET SEDAN', progress: 0.25 };
    case 'escape': return { title: s.wanted.phase === 'search' || s.wanted.phase === 'cooldown' ? 'Stay out of sight' : 'Lose the tail', detail: s.wanted.phase === 'search' ? 'Keep moving. Break sightlines and wait for the search to end.' : 'Use the blocks and waterfront road. Keep the sedan in one piece.', target: null, label: 'BREAK LINE OF SIGHT', progress: 0.5 };
    case 'return':
      if (!s.mission.satchelRecovered && s.player.vehicleId !== 'crown' && crown) return { title: 'Retrieve the Crown', detail: 'The sedan is still marked. Return to it and drive it to Rook & Venn.', target: copyPoint(crown), label: 'CROWN FLEET SEDAN', progress: 0.8 };
      return { title: 'Bring it home', detail: s.mission.satchelRecovered ? 'The satchel is safe. Return to the yard and press E.' : 'Bring the Crown sedan to Rook & Venn. Stop and press E.', target: w.locations.yard, label: 'ROOK & VENN', progress: 0.8 };
    case 'complete': {
      const side = s.vehicles.find(car => car.id === s.sideJob.carId);
      if (side && side.health <= 0) return { title: 'Repo vehicle disabled', detail: 'Open the pause menu and recover your checkpoint to try this job again.', target: null, label: 'CHECKPOINT RECOVERY', progress: 0.5 };
      if (s.sideJob.active && side && s.player.vehicleId !== side.id) return { title: 'Retrieve the repo', detail: 'Your contract vehicle is still marked. Bring it back to Rook & Venn.', target: copyPoint(side), label: 'REPO VEHICLE', progress: 0.5 };
      return s.sideJob.active ? { title: 'Night work', detail: 'Deliver the repossessed vehicle to Rook & Venn. Stop and press E.', target: w.locations.yard, label: 'ROOK & VENN · $175', progress: 0.5 }
        : { title: 'The city is yours', detail: 'Explore Vesper Bay, or collect the marked repo for another $175.', target: side ? copyPoint(side) : w.locations.sideJob, label: 'OPTIONAL REPO · $175', progress: 1 };
    }
  }
}
/** Mutates only its state argument. Run at FIXED_STEP; render previous/current transforms. */
export function stepGame(s: GameState, input: GameInput, dt: number, w: WorldDefinition, viewBounds?: ViewBounds) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++; s.mission.elapsed += s.mission.completed ? 0 : dt; s.mission.stageTime += dt;
  s.disturbance.incidents = s.disturbance.incidents.filter(time => s.time - time <= 15);
  s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
  if (s.recoveryTimer > 0) { s.recoveryTimer = Math.max(0, s.recoveryTimer - dt); if (s.recoveryTimer === 0) resetCheckpoint(s, w); return; }
  if (input.interact && !s.interactHeld) interact(s, w); s.interactHeld = input.interact;
  const controlled = activeVehicle(s);
  for (const car of s.vehicles) integrateCar(s, car, car === controlled ? input : car.driver === 'traffic' || car.driver === 'police' ? aiInput(s, car, dt, w) : EMPTY_INPUT, dt, w);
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
    const length = Math.hypot(input.moveX, input.moveZ), magnitude = Math.min(1, length), mx = length ? input.moveX / length : 0, mz = length ? input.moveZ / length : 0, speed = input.sprint ? 8 : 4.5;
    s.player.x += mx * speed * magnitude * dt; s.player.z += mz * speed * magnitude * dt; s.player.moving = magnitude > 0.05; s.player.sprinting = input.sprint && s.player.moving;
    if (s.player.moving) s.player.heading = Math.atan2(mx, -mz); resolveFoot(s.player, w); s.stats.distance += speed * magnitude * dt;
    for (const car of s.vehicles) if (distance(car, s.player) < 1.65 && car.speed > 7 && s.player.damageCooldown === 0) {
      s.player.health = Math.max(0, s.player.health - Math.min(26, car.speed * 0.75)); s.player.damageCooldown = 1.2;
      const dx = s.player.x - car.x, dz = s.player.z - car.z, d = Math.max(0.01, Math.hypot(dx, dz)); s.player.x += dx / d * 2; s.player.z += dz / d * 2; resolveFoot(s.player, w);
      emit(s, 'collision', 'collision', { value: car.speed, x: s.player.x, z: s.player.z });
    }
  }
  updatePursuit(s, dt, w, viewBounds);
  if (s.player.health <= 0 && s.recoveryTimer === 0) { s.recoveryTimer = 1.4; s.recoveryReason = 'hurt'; emit(s, 'recovery', 'hurt', { text: 'Back to the checkpoint. Essential evidence is safe.' }); }
  if (s.wanted.phase === 'clear') s.vehicles = s.vehicles.filter(car => car.role !== 'police' || distance(car, activePosition(s)) < 100 || (viewBounds && !outsideView(car, viewBounds)));
}
