import { COUNTY_ROADS } from '../bellwether';
import { lowerCounty, regionAt } from '../regions/world';
import { worldCollisionIndex } from '../navigation';
import { supportsMarineWorld } from '../marine-world';
import { POLICE_HUNT, type PoliceHuntEmit, type PoliceHuntEvidence, type PoliceHuntObservation,
  type PoliceHuntOrder, type PoliceHuntProgress, type PoliceHuntRole, type PoliceHuntSector,
  type PoliceHuntSectorKind, type PoliceHuntState, type PoliceHuntUnit } from '../police-hunt';
import { suspectSubjectKey, type SuspectObservation } from '../police-identification';
import { behaviorAction, behaviorCondition, behaviorSelector, behaviorSequence, tickBehaviorTree,
  type BehaviorTick } from './police-behavior';
import { clearFootSegment } from './foot-navigation';
import { marineWaterAt, nearestMarineWater } from './marine-navigation';
import { pursuitSearchDuration, responseProfile } from './police-response';
import { pointVehicleContact } from './vehicle-footprint';
import type { GameState, Vec2, WorldDefinition } from './types';

const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));
const finite = (p: Vec2): boolean => Number.isFinite(p.x) && Number.isFinite(p.z);
// Air consumers orbit at 39 metres. Leave the rotor and hull room inside the
// same horizontal bounds enforced by resolveHelicopterWorld.
const AIR_ORBIT_CLEARANCE = 46;
const SURFACE_SEARCH_SPACING = 6;
const ROLE_PRIORITY: Record<PoliceHuntRole, number> = { lead: 0, intercept: 1, contain: 2, sweep: 3 };
const sameSubject = (a: PoliceHuntEvidence, b: SuspectObservation): boolean => suspectSubjectKey(a.subject) === suspectSubjectKey(b.subject);

function evidenceFrom(observation: SuspectObservation, receivedAt: number, source: PoliceHuntEvidence['source'],
  previous?: PoliceHuntEvidence, observerId?: string): PoliceHuntEvidence {
  const elapsed = previous ? observation.observedAt - previous.observedAt : 0;
  let velocity = { x: 0, z: 0 }, speed = 0, bearing: number | undefined;
  if (previous && sameSubject(previous, observation) && elapsed > .0001 && elapsed <= 1.6) {
    const dx = observation.at.x - previous.at.x, dz = observation.at.z - previous.at.z;
    const measured = Math.hypot(dx, dz) / elapsed;
    if (measured < 75) {
      // Only consecutive observed positions imply motion. A teleport, changed
      // subject or stale caller cannot provide a hidden vehicle's velocity.
      const blend = previous.speed > .2 ? .65 : 1;
      velocity = { x: dx / elapsed * blend + previous.velocity.x * (1 - blend),
        z: dz / elapsed * blend + previous.velocity.z * (1 - blend) };
      speed = Math.hypot(velocity.x, velocity.z);
      bearing = speed > .8 ? Math.atan2(velocity.x, -velocity.z) : previous.heading;
    }
  } else if (previous && sameSubject(previous, observation) && elapsed === 0) {
    velocity = point(previous.velocity); speed = previous.speed; bearing = previous.heading;
  }
  return { at: point(observation.at), observedAt: observation.observedAt, receivedAt,
    source, observerId, subject: { ...observation.subject }, velocity, speed, heading: bearing };
}
function ensureHunt(s: GameState): PoliceHuntState | undefined {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear') return;
  if (s.wanted.hunt) return s.wanted.hunt;
  const evidence = evidenceFrom(identity.lastConfirmed, s.time, identity.source === 'witness' ? 'witness' : 'police');
  return s.wanted.hunt = { stage: 'investigate', contact: false, evidence,
    trail: [evidence], units: [], sectors: [], clues: [], generation: 0, serial: 0,
    sectorOrigin: point(evidence.at), nextPlanAt: 0, nextRadioAt: s.time, lastStepTick: -1,
    lastInputAt: identity.lastConfirmed.observedAt, uncertainty: 14, confidence: .8,
    tactic: 'Units are checking the last reported position.', announcement: '', announcementUntil: 0,
    nextAnnouncementAt: 0, lastClearAnnouncement: 0, announcedClues: [] };
}
function validObservation(s: GameState, observation: PoliceHuntObservation): observation is PoliceHuntObservation & { suspect: SuspectObservation } {
  return observation.visible && !!observation.suspect && finite(observation.suspect.at)
    && Number.isFinite(observation.suspect.observedAt) && observation.suspect.observedAt <= s.time + .001
    && s.time - observation.suspect.observedAt < .25;
}
function relocateSearch(hunt: PoliceHuntState, at: Vec2): void {
  hunt.generation++; hunt.sectors = []; hunt.sectorOrigin = point(at); hunt.nextPlanAt = 0;
  for (const unit of hunt.units) releaseClaim(hunt, unit);
}
function acceptEvidence(hunt: PoliceHuntState, evidence: PoliceHuntEvidence): void {
  if (evidence.observedAt < hunt.evidence.observedAt) return;
  const prior = hunt.evidence; hunt.evidence = evidence;
  // A later confirmed position supersedes earlier noise, even when the new
  // report is too close to move the search origin. This frame's normal clue
  // cleanup releases any investigator still assigned to that older sound.
  if (evidence.observedAt > prior.observedAt)
    hunt.clues = hunt.clues.filter(clue => clue.heardAt > evidence.observedAt);
  for (const sector of hunt.sectors) if (sector.status === 'cleared' && evidence.observedAt > (sector.clearedAt ?? -Infinity)
    && gap(sector.at, evidence.at) < sector.radius + 10) {
    sector.status = 'pending'; sector.clearedAt = undefined; sector.failedUntil = 0;
  }
  if (gap(prior.at, evidence.at) > 1.4 || evidence.observedAt - prior.observedAt > .4 ||
    suspectSubjectKey(prior.subject) !== suspectSubjectKey(evidence.subject)) {
    hunt.trail.push(evidence);
    if (hunt.trail.length > POLICE_HUNT.maxTrail) hunt.trail.splice(0, hunt.trail.length - POLICE_HUNT.maxTrail);
  }
  if (gap(hunt.sectorOrigin, evidence.at) >= (hunt.contact ? 24 : 8)
    || suspectSubjectKey(prior.subject) !== suspectSubjectKey(evidence.subject)) relocateSearch(hunt, evidence.at);
}
function announce(s: GameState, hunt: PoliceHuntState, key: string, text: string, emit?: PoliceHuntEmit): void {
  if (s.time < hunt.nextAnnouncementAt) return;
  hunt.announcement = text; hunt.announcementUntil = s.time + 6; hunt.nextAnnouncementAt = s.time + 6;
  emit?.(key, { text, x: hunt.evidence.at.x, z: hunt.evidence.at.z });
}
/** Pure consumers share dispatch evidence, not the currently occupied vehicle. */
export function policeHuntEvidence(s: GameState): Readonly<PoliceHuntEvidence> | undefined {
  return s.wanted.identity && s.wanted.phase !== 'clear' ? s.wanted.hunt?.evidence : undefined;
}
export function policeHuntOrder(s: GameState, unitId: string): Readonly<PoliceHuntOrder> | undefined {
  if (!s.wanted.identity || s.wanted.phase === 'clear') return;
  return s.wanted.hunt?.units.find(unit => unit.id === unitId)?.order;
}
export function recordPoliceHuntBehavior(s: GameState, unitId: string, execution: BehaviorTick): void {
  const unit = s.wanted.hunt?.units.find(candidate => candidate.id === unitId);
  if (unit) { unit.execution = execution; unit.executionAt = s.time; }
}
function releaseClaim(hunt: PoliceHuntState, unit: PoliceHuntUnit, failedUntil = 0): void {
  const previousSector = unit.sectorId;
  const sector = hunt.sectors.find(candidate => candidate.id === unit.sectorId);
  if (sector && sector.assignedTo === unit.id && sector.status !== 'cleared') {
    sector.status = 'pending'; sector.assignedTo = undefined; sector.leaseUntil = 0;
    sector.failedUntil = Math.max(sector.failedUntil, failedUntil);
  }
  unit.sectorId = undefined; unit.scanFor = 0; unit.arrived = false; unit.leaseUntil = 0;
  unit.lastDistance = 1e9; unit.bestDistance = 1e9; unit.stalledFor = 0; unit.projectedTarget = undefined;
  unit.lastProgressPosition = undefined;
  if (previousSector && unit.order?.sectorId === previousSector) unit.order = undefined;
}
export function policeHuntRouteFailed(s: GameState, unitId: string): void {
  const hunt = s.wanted.hunt, unit = hunt?.units.find(candidate => candidate.id === unitId);
  if (!hunt || !unit) return;
  releaseClaim(hunt, unit, s.time + POLICE_HUNT.assignmentFailure);
  unit.blockedUntil = s.time + 1.4;
  unit.order = { role: unit.role, action: 'contain', target: point(unit.at), lookAt: point(hunt.evidence.at),
    speed: 0, direct: false, evidenceAt: hunt.evidence.observedAt, permitDismount: false };
  hunt.nextPlanAt = Math.min(hunt.nextPlanAt, s.time + .15);
}
function arrivalRange(unit: PoliceHuntUnit): number {
  return unit.kind === 'foot' ? 1.8 : unit.kind === 'air' ? 65 : unit.kind === 'marine' ? 9 : 7;
}
function scanDuration(unit: PoliceHuntUnit): number {
  return unit.kind === 'foot' ? POLICE_HUNT.footScanSeconds : unit.kind === 'air' ? POLICE_HUNT.airScanSeconds
    : unit.kind === 'marine' ? POLICE_HUNT.marineScanSeconds : POLICE_HUNT.groundScanSeconds;
}
function movementSpeed(unit: PoliceHuntUnit, tier: number, searching: boolean): number {
  const profile = responseProfile(tier);
  return unit.kind === 'foot' ? searching ? 3.8 : 6 : unit.kind === 'air' ? searching ? 24 : 39
    : unit.kind === 'marine' ? searching ? profile.searchSpeed + 4 : tier <= 2 ? 16 + tier * 2 : 31
      : searching ? profile.searchSpeed : profile.driveSpeed;
}
/** A destination becomes negative evidence only after physical arrival and
 * examination. Each consumer may contribute progress once per simulation tick. */
export function reportPoliceHuntProgress(s: GameState, unitId: string, progress: PoliceHuntProgress): void {
  const hunt = s.wanted.hunt, unit = hunt?.units.find(candidate => candidate.id === unitId);
  if (!hunt || !unit || !unit.order || !finite(progress.at) || !Number.isFinite(progress.dt) || progress.dt <= 0
    || unit.progressTick === s.tick) return;
  unit.progressTick = s.tick; unit.progressAt = s.time;
  if (progress.blocked) { policeHuntRouteFailed(s, unitId); return; }
  const sector = hunt.sectors.find(candidate => candidate.id === unit.sectorId);
  if (!sector || sector.status === 'cleared') return;
  if (progress.target && finite(progress.target) && gap(progress.target, sector.at) < Math.max(24, sector.radius + 16))
    unit.projectedTarget = point(progress.target);
  const target = unit.projectedTarget ?? unit.order.target, distance = gap(progress.at, target);
  const arrived = distance <= arrivalRange(unit) && progress.arrived !== false;
  const dt = Math.min(.1, progress.dt), moved = unit.lastProgressPosition ? gap(progress.at, unit.lastProgressPosition) : 0;
  const approaching = distance < unit.lastDistance - .015 || moved > .025;
  const progressed = distance < unit.bestDistance - .75;
  if (progressed) unit.bestDistance = distance;
  unit.lastProgressPosition = point(progress.at); unit.lastDistance = distance; unit.arrived = arrived;
  // Movement can be a legitimate detour, but circles and reversing must not
  // reserve a sector forever. The full lease allows a detour; only a useful
  // new closest approach or valid arrival renews that reservation.
  if (arrived || progressed) unit.leaseUntil = sector.leaseUntil = s.time + POLICE_HUNT.assignmentLease;
  if (arrived || approaching) unit.stalledFor = 0;
  else unit.stalledFor += dt;
  if (arrived && progress.scanning) unit.scanFor = Math.min(scanDuration(unit), unit.scanFor + dt);
  else if (!arrived) unit.scanFor = Math.max(0, unit.scanFor - dt);
  if (unit.stalledFor >= POLICE_HUNT.stalledSeconds) policeHuntRouteFailed(s, unitId);
}
/** A heard shot is an uncertain lead. It never identifies a car, changes last
 * confirmed position or resets the pursuit's finite countdown. */
export function recordHuntClue(s: GameState, clue: { at: Vec2; heardAt: number; observerId: string; radius: number; kind: 'gunshot' }): void {
  const hunt = ensureHunt(s);
  if (!hunt || s.wanted.phase === 'cooldown' || !finite(clue.at) || !Number.isFinite(clue.heardAt)
    || s.time - clue.heardAt > 1 || clue.heardAt > s.time + .01) return;
  const radius = clamp(Number.isFinite(clue.radius) ? clue.radius : 18, 8, 45), grid = 8;
  const at = { x: Math.round(clue.at.x / grid) * grid, z: Math.round(clue.at.z / grid) * grid };
  if (hunt.clues.some(candidate => clue.heardAt - candidate.heardAt < .5 && gap(candidate.at, at) < radius)) return;
  hunt.clues.push({ ...clue, at, radius, id: `hunt-clue-${++hunt.serial}`, expiresAt: s.time + POLICE_HUNT.clueSeconds });
  if (hunt.clues.length > POLICE_HUNT.maxClues) hunt.clues.shift();
  hunt.nextPlanAt = 0;
}

function project(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x, dz = b.z - a.z, square = dx * dx + dz * dz;
  const t = square > .001 ? clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / square, 0, 1) : 0;
  return { x: a.x + dx * t, z: a.z + dz * t };
}
/** Projection uses finite road geometry, never the suspect's hidden route. */
function roadPoint(p: Vec2, w: WorldDefinition): Vec2 | undefined {
  const roads = regionAt(p)?.roads ?? (lowerCounty(p) ? COUNTY_ROADS : undefined);
  let best: Vec2 | undefined, distance = Infinity;
  if (roads) {
    for (const road of roads) for (let i = 1; i < road.nodes.length; i++) {
      const candidate = project(p, road.nodes[i - 1], road.nodes[i]), d = gap(candidate, p);
      if (d < distance && clearFootSegment(candidate, candidate, w, 1.35)) { best = candidate; distance = d; }
    }
  } else {
    for (const x of w.roads.vertical) {
      const candidate = { x, z: p.z };
      if (Math.abs(x - p.x) < distance && clearFootSegment(candidate, candidate, w, 1.35)) { best = candidate; distance = Math.abs(x - p.x); }
    }
    for (const z of w.roads.horizontal) {
      const candidate = { x: p.x, z };
      if (Math.abs(z - p.z) < distance && clearFootSegment(candidate, candidate, w, 1.35)) { best = candidate; distance = Math.abs(z - p.z); }
    }
  }
  return best && distance < 65 ? point(best) : undefined;
}
function bounded(p: Vec2, w: WorldDefinition, margin = 2, kind?: PoliceHuntSectorKind): boolean {
  if (!finite(p)) return false;
  if (kind === 'water') return supportsMarineWorld(w) && marineWaterAt(p, margin);
  if (kind === 'air') margin = Math.max(margin, AIR_ORBIT_CLEARANCE);
  const inside = (bounds: typeof w.bounds) => p.x >= bounds.minX + margin && p.x <= bounds.maxX - margin
    && p.z >= bounds.minZ + margin && p.z <= bounds.maxZ - margin;
  return inside(w.bounds);
}
function desiredEvidence(hunt: PoliceHuntState, unit: PoliceHuntUnit, now: number): PoliceHuntEvidence {
  return unit.localEvidence && unit.localEvidence.observedAt > hunt.evidence.observedAt
    && now - unit.localEvidence.observedAt < 3 ? unit.localEvidence : hunt.evidence;
}
function populateSectors(s: GameState, hunt: PoliceHuntState, w: WorldDefinition): void {
  const evidence = hunt.evidence, at = evidence.at, yaw = evidence.heading ?? 0;
  const add = (candidate: Vec2, kind: PoliceHuntSectorKind, priority: number, radius = 15, role: PoliceHuntRole = 'sweep', id?: string) => {
    const domainLimit = kind === 'road' ? 10 : kind === 'foot' ? 6 : kind === 'air' ? 3 : 4;
    if (hunt.sectors.length >= POLICE_HUNT.maxSectors || !bounded(candidate, w, 2, kind) ||
      hunt.sectors.filter(sector => sector.kind === kind).length >= domainLimit ||
      hunt.sectors.some(sector => sector.kind === kind && gap(sector.at, candidate) < 10
        || (kind === 'road' || kind === 'foot') && (sector.kind === 'road' || sector.kind === 'foot')
          && gap(sector.at, candidate) < 1)) return;
    if ((kind === 'road' || kind === 'foot' || kind === 'clue') && !clearFootSegment(candidate, candidate, w, kind === 'road' ? 1.35 : .65)) return;
    if ((kind === 'foot' || kind === 'clue') && s.vehicles.some(car => !car.flight && pointVehicleContact(candidate, .7, car))) return;
    hunt.sectors.push({ id: id ?? `hunt-${hunt.generation}-${++hunt.serial}`, at: point(candidate), radius, kind,
      status: 'pending', role, generation: hunt.generation, priority, leaseUntil: 0, failedUntil: 0 });
  };
  for (const clue of hunt.clues) {
    if (!hunt.sectors.some(sector => sector.id === clue.id)) add(clue.at, 'clue', -18, clue.radius, 'sweep', clue.id);
  }
  // Later-arriving air/marine units need compatible assignments even after the
  // original ground sectors were planned.
  if (hunt.units.some(unit => unit.kind === 'air') && !hunt.sectors.some(sector => sector.kind === 'air')) for (let i = 0; i < 3; i++) {
    const angle = yaw + i * Math.PI * 2 / 3;
    const vantage = {
      x: clamp(at.x + Math.sin(angle) * 32, w.bounds.minX + AIR_ORBIT_CLEARANCE, w.bounds.maxX - AIR_ORBIT_CLEARANCE),
      z: clamp(at.z - Math.cos(angle) * 32, w.bounds.minZ + AIR_ORBIT_CLEARANCE, w.bounds.maxZ - AIR_ORBIT_CLEARANCE),
    };
    // Coastal reports can produce a reachable shore-side vantage. Open-water
    // reports beyond useful aerial range remain the marine units' search.
    if (gap(vantage, at) <= 125) add(vantage, 'air', 8 + i, 38);
  }
  if (hunt.units.some(unit => unit.kind === 'marine') && !hunt.sectors.some(sector => sector.kind === 'water') &&
    (evidence.subject.kind === 'vehicle' && evidence.subject.body === 'watercraft' || marineWaterAt(at))) {
    for (let i = 0; i < 4; i++) {
      const angle = yaw + i * Math.PI / 2, water = nearestMarineWater({ x: at.x + Math.sin(angle) * 36, z: at.z - Math.cos(angle) * 36 }, 4);
      if (gap(water, at) < 95) add(water, 'water', 5 + i, 22);
    }
  }
  if (hunt.sectors.some(sector => sector.generation === hunt.generation && (sector.kind === 'road' || sector.kind === 'foot'))) return;
  const onRoad = roadPoint(at, w);
  if (onRoad) add(onRoad, 'road', -12, 17, 'lead');
  add(at, 'foot', -10, 11, 'lead');
  if (!hunt.sectors.some(sector => sector.kind === 'foot' && sector.role === 'lead')) {
    for (const angle of [yaw + Math.PI / 2, yaw - Math.PI / 2, yaw, yaw + Math.PI]) {
      add({ x: at.x + Math.sin(angle) * 4, z: at.z - Math.cos(angle) * 4 }, 'foot', -8, 11, 'lead');
      if (hunt.sectors.some(sector => sector.kind === 'foot' && sector.role === 'lead')) break;
    }
  }
  const distances = [26, 46, 70];
  for (let ring = 0; ring < distances.length; ring++) for (const turn of [0, -Math.PI / 2, Math.PI / 2, Math.PI]) {
    const direction = yaw + turn, reach = distances[ring];
    const candidate = roadPoint({ x: at.x + Math.sin(direction) * reach, z: at.z - Math.cos(direction) * reach }, w);
    if (candidate && gap(candidate, at) < 100)
      add(candidate, 'road', ring * 7 + (turn === 0 ? 0 : turn === Math.PI ? 8 : 3), 18, ring === 2 ? 'contain' : 'sweep');
  }
  // Local corners become physical searches; movement consumers validate the route.
  const boxes = worldCollisionIndex(w).query(at.x - 35, at.z - 35, at.x + 35, at.z + 35)
    .filter(box => box.height >= 1.4).sort((a, b) => gap(a, at) - gap(b, at)).slice(0, 8);
  let corners = 0;
  for (const box of boxes) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    if (corners >= 6) break;
    const corner = { x: box.x + x * (box.width / 2 + 1.05), z: box.z + z * (box.depth / 2 + 1.05) };
    if (gap(corner, at) < 43 && bounded(corner, w) && clearFootSegment(corner, corner, w, .65)) {
      add(corner, 'foot', 5 + gap(corner, at) * .1, 11); corners++;
    }
  }
}
function compatible(unit: PoliceHuntUnit, sector: PoliceHuntSector, hunt: PoliceHuntState, now: number): boolean {
  if (sector.status !== 'pending' || sector.failedUntil > now || sector.generation !== hunt.generation) return false;
  if (sector.kind === 'clue') {
    if (hunt.contact) return false;
    if (hunt.sectors.some(other => other.kind === 'clue' && other.status === 'assigned' && other.assignedTo !== unit.id)) return false;
    const clue = hunt.clues.find(candidate => candidate.id === sector.id);
    return !!clue && (unit.kind === 'ground' || unit.kind === 'foot')
      && (clue.observerId === unit.id || now >= clue.heardAt + POLICE_HUNT.radioDelay);
  }
  return unit.kind === 'ground' ? sector.kind === 'road' : unit.kind === 'foot'
    ? sector.kind === 'foot' || sector.kind === 'road' : unit.kind === 'air' ? sector.kind === 'air' : sector.kind === 'water';
}
function takeSector(s: GameState, hunt: PoliceHuntState, unit: PoliceHuntUnit, sector: PoliceHuntSector, projected?: Vec2): void {
  sector.status = 'assigned'; sector.assignedTo = unit.id; sector.leaseUntil = s.time + POLICE_HUNT.assignmentLease;
  unit.sectorId = sector.id; unit.leaseUntil = sector.leaseUntil; unit.arrived = false; unit.scanFor = 0;
  unit.lastDistance = 1e9; unit.bestDistance = gap(unit.at, projected ?? sector.at);
  unit.stalledFor = 0; unit.projectedTarget = projected; unit.lastProgressPosition = undefined;
  const clue = hunt.clues.find(candidate => candidate.id === sector.id);
  if (clue) clue.taskedAt ??= s.time;
}
/** A road waypoint and a foot waypoint can describe the same physical place.
 * Reserve space across both ground types; aircraft and boats inspect separate
 * domains and may cover the same horizontal area. */
function reservedSurfacePoints(hunt: PoliceHuntState, unit: PoliceHuntUnit): Vec2[] {
  if (unit.kind !== 'ground' && unit.kind !== 'foot') return [];
  const points: Vec2[] = [];
  for (const other of hunt.units) {
    if (other === unit || other.kind !== 'ground' && other.kind !== 'foot' || !other.sectorId) continue;
    const sector = hunt.sectors.find(candidate => candidate.id === other.sectorId
      && candidate.status === 'assigned' && candidate.assignedTo === other.id);
    if (sector) points.push(other.projectedTarget ?? sector.at);
  }
  return points;
}
function claimSector(s: GameState, hunt: PoliceHuntState, unit: PoliceHuntUnit, w: WorldDefinition): PoliceHuntSector | undefined {
  const reserved = reservedSurfacePoints(hunt, unit);
  const available = (target: Vec2) => reserved.every(at => gap(target, at) >= SURFACE_SEARCH_SPACING);
  const candidates = hunt.sectors.filter(sector => compatible(unit, sector, hunt, s.time) && available(sector.at))
    .sort((a, b) => {
      const cost = (sector: PoliceHuntSector) => gap(unit.at, sector.at) * .36 + sector.priority
        + (unit.role === 'contain' && sector.role !== 'contain' ? 20 : 0)
        + (unit.role === 'lead' && sector.role !== 'lead' ? 12 : 0);
      return cost(a) - cost(b) || a.id.localeCompare(b.id);
    });
  for (const sector of candidates.slice(0, 4)) {
    const projected = unit.kind === 'ground' && sector.kind === 'clue' ? roadPoint(sector.at, w) : undefined;
    if (unit.kind === 'ground' && sector.kind === 'clue' && (!projected || gap(projected, sector.at) > sector.radius + 9)) continue;
    if (projected && !available(projected)) continue;
    takeSector(s, hunt, unit, sector, projected); return sector;
  }
}
/** One fresh sound can redirect one responder. The rest keep their assignments;
 * distant recipients wait for the radio and sight always wins over sound. */
function retaskForClue(s: GameState, hunt: PoliceHuntState, w: WorldDefinition): void {
  if (hunt.contact || hunt.stage === 'release' || hunt.sectors.some(sector => sector.kind === 'clue' && sector.status === 'assigned')) return;
  for (const clue of [...hunt.clues].filter(candidate => candidate.taskedAt === undefined).sort((a, b) => b.heardAt - a.heardAt)) {
    const sector = hunt.sectors.find(candidate => candidate.id === clue.id && candidate.status === 'pending' && candidate.failedUntil <= s.time);
    if (!sector) continue;
    const candidates = hunt.units.filter(unit => !unit.fixed && !unit.direct && unit.blockedUntil <= s.time
      && (unit.kind === 'ground' || unit.kind === 'foot') && gap(unit.at, sector.at) < 110
      && (unit.id === clue.observerId || s.time >= clue.heardAt + POLICE_HUNT.radioDelay))
      .sort((a, b) => Number(b.id === clue.observerId) - Number(a.id === clue.observerId)
        || gap(a.at, sector.at) - gap(b.at, sector.at) || a.id.localeCompare(b.id));
    for (const unit of candidates) {
      const projected = unit.kind === 'ground' ? roadPoint(sector.at, w) : undefined;
      if (unit.kind === 'ground' && (!projected || gap(projected, sector.at) > sector.radius + 9)) continue;
      if (reservedSurfacePoints(hunt, unit).some(at => gap(projected ?? sector.at, at) < SURFACE_SEARCH_SPACING)) continue;
      releaseClaim(hunt, unit); takeSector(s, hunt, unit, sector, projected); return;
    }
  }
}
function synchronizeUnits(s: GameState, hunt: PoliceHuntState, observations: readonly PoliceHuntObservation[]): void {
  const committed = new Set((s.containment?.blocks ?? []).filter(block => block.phase !== 'withdrawing').flatMap(block => block.vehicleIds));
  const eligible = observations.filter(observation => {
    if (!finite(observation)) return false;
    const car = s.vehicles.find(candidate => candidate.id === observation.id);
    if (car) return car.driver === 'police' && car.health > 0 && !car.damage?.burning && !car.policeCrew?.detached
      && !car.flight?.retiring && !car.marine?.retiring;
    const officer = s.peds.find(candidate => candidate.id === observation.id);
    return !!officer?.pursuit && officer.health > 0 && !['downed', 'safe', 'riding', 'retreat'].includes(officer.mode);
  }).sort((a, b) => a.id.localeCompare(b.id)).slice(0, POLICE_HUNT.maxUnits);
  const present = new Set(eligible.map(observation => observation.id));
  for (const unit of hunt.units) if (!present.has(unit.id)) releaseClaim(hunt, unit);
  hunt.units = hunt.units.filter(unit => present.has(unit.id));
  for (const observation of eligible) {
    let unit = hunt.units.find(candidate => candidate.id === observation.id);
    if (!unit) {
      unit = { id: observation.id, kind: observation.kind, at: point(observation), role: 'sweep', direct: false,
        sharedAt: hunt.evidence.observedAt, fixed: committed.has(observation.id), nextOrderAt: 0,
        leaseUntil: 0, arrived: false, scanFor: 0,
        progressAt: s.time, progressTick: -1, lastDistance: 1e9, bestDistance: 1e9,
        stalledFor: 0, blockedUntil: 0, touchedAt: s.time };
      hunt.units.push(unit); hunt.nextPlanAt = 0;
    }
    unit.at = point(observation); unit.kind = observation.kind; unit.touchedAt = s.time; unit.fixed = committed.has(observation.id);
    unit.direct = validObservation(s, observation);
    if (validObservation(s, observation)) unit.localEvidence = evidenceFrom(observation.suspect, s.time, 'police', unit.localEvidence, unit.id);
    unit.sharedAt = hunt.evidence.observedAt;
  }
}
function assignRoles(s: GameState, hunt: PoliceHuntState): void {
  const mobile = hunt.units.filter(unit => !unit.fixed && (unit.kind === 'ground' || unit.kind === 'foot' || unit.kind === 'marine'));
  const previous = mobile.find(unit => unit.role === 'lead');
  const candidates = [...mobile].sort((a, b) => Number(b.direct) - Number(a.direct)
    || gap(a.at, hunt.evidence.at) - gap(b.at, hunt.evidence.at) || a.id.localeCompare(b.id));
  const lead = previous && (previous.direct || !candidates.some(unit => unit.direct)) && previous.blockedUntil <= s.time
    ? previous : candidates.find(unit => unit.blockedUntil <= s.time);
  let interceptor = false, perimeter = false;
  for (const unit of hunt.units) {
    const old = unit.role;
    if (unit.fixed) unit.role = 'contain';
    else if (unit === lead) unit.role = 'lead';
    else if (hunt.contact && unit.kind === 'ground' && hunt.evidence.speed > 5 && !interceptor && s.wanted.tier >= 2) {
      unit.role = 'intercept'; interceptor = true;
    } else if (unit.kind === 'ground' && !perimeter && s.wanted.tier >= 2) { unit.role = 'contain'; perimeter = true; }
    else unit.role = 'sweep';
    if (unit.role !== old && unit.sectorId) releaseClaim(hunt, unit);
  }
}
function contactOrder(s: GameState, hunt: PoliceHuntState, unit: PoliceHuntUnit, w: WorldDefinition): PoliceHuntOrder {
  if (unit.order && ['pursue', 'intercept'].includes(unit.order.action) && unit.order.role === unit.role
    && unit.order.direct === unit.direct && s.time < unit.nextOrderAt) return unit.order;
  unit.nextOrderAt = s.time + .3;
  const evidence = desiredEvidence(hunt, unit, s.time), profile = responseProfile(s.wanted.tier);
  const age = Math.max(0, s.time - evidence.observedAt);
  const leadSeconds = unit.role === 'intercept' ? clamp(gap(unit.at, evidence.at) / Math.max(9, profile.driveSpeed), 1.3, 3)
    : unit.direct ? .25 : Math.min(1, age);
  let target = { x: evidence.at.x + evidence.velocity.x * leadSeconds, z: evidence.at.z + evidence.velocity.z * leadSeconds };
  if (unit.kind === 'ground' && unit.role === 'sweep' && evidence.heading !== undefined) {
    const slot = Math.max(0, hunt.units.filter(other => other.kind === 'ground' && other.role === 'sweep').indexOf(unit));
    const spacing = 16 + slot * 10;
    target = { x: evidence.at.x - Math.sin(evidence.heading) * spacing,
      z: evidence.at.z + Math.cos(evidence.heading) * spacing };
  }
  if (unit.kind === 'ground') target = roadPoint(target, w) ?? roadPoint(evidence.at, w) ?? point(unit.at);
  return { role: unit.role, action: unit.role === 'intercept' ? 'intercept' : unit.role === 'contain' ? 'contain' : 'pursue',
    target, lookAt: point(evidence.at), speed: movementSpeed(unit, s.wanted.tier, false),
    direct: unit.direct, evidenceAt: evidence.observedAt, permitDismount: unit.kind === 'ground'
      && unit.role === 'lead' && (evidence.subject.kind === 'person' || evidence.speed < 1.2
        && evidence.subject.body !== 'helicopter' && evidence.subject.body !== 'watercraft') && age < 3 };
}

interface UnitContext { s: GameState; hunt: PoliceHuntState; unit: PoliceHuntUnit; world: WorldDefinition }
const unitTree = behaviorSelector<UnitContext>('unit-priorities', [
  behaviorSequence('hold-physical-roadblock', [
    behaviorCondition('committed-roadblock', c => c.unit.fixed),
    behaviorAction('maintain-roadblock', c => {
      releaseClaim(c.hunt, c.unit);
      c.unit.order = { role: 'contain', action: 'contain', target: point(c.unit.at), lookAt: point(c.hunt.evidence.at),
        speed: 0, direct: c.unit.direct, evidenceAt: c.hunt.evidence.observedAt, permitDismount: false }; return 'running';
    }),
  ]),
  behaviorSequence('release-assignment', [
    behaviorCondition('search-ended', c => c.hunt.stage === 'release'),
    behaviorAction('regroup', c => {
      releaseClaim(c.hunt, c.unit);
      c.unit.order = { role: c.unit.role, action: 'regroup', target: point(c.unit.at), speed: 0,
        direct: false, evidenceAt: c.hunt.evidence.observedAt, permitDismount: false }; return 'running';
    }),
  ]),
  behaviorSequence('confirmed-contact', [
    behaviorCondition('local-visual-contact', c => c.unit.direct && !(c.unit.kind === 'ground' && c.unit.role === 'contain')),
    behaviorAction('execute-contact-role', c => {
      releaseClaim(c.hunt, c.unit); c.unit.order = contactOrder(c.s, c.hunt, c.unit, c.world); return 'running';
    }),
  ]),
  behaviorSequence('recover-navigation', [
    behaviorCondition('route-retry-pending', c => !c.unit.direct && c.unit.blockedUntil > c.s.time),
    behaviorAction('hold-for-replan', c => {
      c.unit.order = { role: c.unit.role, action: 'contain', target: point(c.unit.at), lookAt: point(c.hunt.evidence.at),
        speed: 0, direct: false, evidenceAt: c.hunt.evidence.observedAt, permitDismount: false }; return 'running';
    }),
  ]),
  behaviorSequence('coordinate-interception', [
    behaviorCondition('fresh-shared-pursuit', c => c.hunt.contact && c.s.time - c.hunt.evidence.observedAt < 2
      && (c.unit.role === 'lead' || c.unit.role === 'intercept')),
    behaviorAction('approach-observed-route', c => {
      releaseClaim(c.hunt, c.unit); c.unit.order = contactOrder(c.s, c.hunt, c.unit, c.world); return 'running';
    }),
  ]),
  behaviorSequence('search-assigned-sector', [
    behaviorAction('claim-unsearched-sector', c => {
      let sector = c.hunt.sectors.find(candidate => candidate.id === c.unit.sectorId && candidate.status === 'assigned');
      if (!sector) sector = claimSector(c.s, c.hunt, c.unit, c.world);
      return sector ? 'success' : 'failure';
    }),
    behaviorAction('travel-to-sector', c => {
      const sector = c.hunt.sectors.find(candidate => candidate.id === c.unit.sectorId)!;
      c.unit.order = { role: c.unit.role, action: sector.role === 'lead' ? 'investigate' : c.unit.role === 'contain' ? 'contain' : 'sweep',
        target: point(c.unit.projectedTarget ?? sector.at), lookAt: point(c.hunt.evidence.at),
        speed: movementSpeed(c.unit, c.s.wanted.tier, true),
        direct: false, sectorId: sector.id, evidenceAt: c.hunt.evidence.observedAt,
        permitDismount: c.unit.kind === 'ground' && c.unit.role === 'lead' && sector.role === 'lead'
          && (c.hunt.evidence.subject.kind === 'person' || c.hunt.evidence.speed < 1.2
            && c.hunt.evidence.subject.body !== 'helicopter' && c.hunt.evidence.subject.body !== 'watercraft') };
      return c.unit.arrived ? 'success' : 'running';
    }),
    behaviorAction('scan-sector', c => {
      const sector = c.hunt.sectors.find(candidate => candidate.id === c.unit.sectorId)!;
      const yaw = (c.hunt.evidence.heading ?? 0) + Math.sin(c.unit.scanFor * 2.6) * 1.65;
      c.unit.order = { ...c.unit.order!, action: 'scan', speed: 0,
        lookAt: { x: sector.at.x + Math.sin(yaw) * 12, z: sector.at.z - Math.cos(yaw) * 12 } };
      return c.unit.scanFor >= scanDuration(c.unit) ? 'success' : 'running';
    }),
    behaviorAction('report-sector-clear', c => {
      const sector = c.hunt.sectors.find(candidate => candidate.id === c.unit.sectorId)!;
      sector.status = 'cleared'; sector.clearedAt = c.s.time; sector.assignedTo = undefined; sector.leaseUntil = 0;
      releaseClaim(c.hunt, c.unit);
      c.unit.order = { role: c.unit.role, action: 'contain', target: point(c.unit.at), speed: 0,
        direct: false, evidenceAt: c.hunt.evidence.observedAt, permitDismount: false };
      c.hunt.nextPlanAt = Math.min(c.hunt.nextPlanAt, c.s.time + .15); return 'success';
    }),
  ]),
  behaviorAction('hold-search-perimeter', c => {
    c.unit.order = { role: 'contain', action: 'contain', target: point(c.unit.at), lookAt: point(c.hunt.evidence.at),
      speed: 0, direct: false, evidenceAt: c.hunt.evidence.observedAt, permitDismount: false }; return 'running';
  }),
]);

interface DirectorContext { s: GameState; hunt: PoliceHuntState; world: WorldDefinition }
const directorTree = behaviorSelector<DirectorContext>('hunt-director', [
  behaviorSequence('stand-down', [
    behaviorCondition('cooldown', c => c.s.wanted.phase === 'cooldown'),
    behaviorAction('release-search', c => { c.hunt.stage = 'release'; return 'running'; }),
  ]),
  behaviorSequence('maintain-contact', [
    behaviorCondition('confirmed-observer', c => c.hunt.contact),
    behaviorAction('coordinate-contact', c => { c.hunt.stage = 'contact'; return 'running'; }),
  ]),
  behaviorSequence('fresh-report', [
    behaviorCondition('recent-contact', c => c.s.time - c.hunt.evidence.observedAt < 3.5),
    behaviorAction('investigate-last-contact', c => { c.hunt.stage = 'investigate'; return 'running'; }),
  ]),
  behaviorAction('expand-area-search', c => { c.hunt.stage = 'sweep'; return 'running'; }),
]);

/** One evidence/director update per frame. Physical consumers execute orders;
 * this function never moves actors, spawns, arrests or changes wanted clocks. */
export function stepPoliceHunt(s: GameState, dt: number, w: WorldDefinition,
  observations: readonly PoliceHuntObservation[], emit?: PoliceHuntEmit): void {
  if (!s.wanted.identity || s.wanted.phase === 'clear') { s.wanted.hunt = undefined; return; }
  if (!Number.isFinite(dt) || dt <= 0) return;
  const hunt = ensureHunt(s)!;
  if (hunt.lastStepTick === s.tick) return;
  hunt.lastStepTick = s.tick;
  const oldStage = hunt.stage;
  synchronizeUnits(s, hunt, observations);
  hunt.contact = hunt.units.some(unit => unit.direct);
  const contact = hunt.units.filter(unit => unit.direct && unit.localEvidence)
    .sort((a, b) => (b.localEvidence!.observedAt - a.localEvidence!.observedAt) || a.id.localeCompare(b.id))[0]?.localEvidence;
  if (contact && contact.observedAt >= hunt.evidence.observedAt) {
    if (!hunt.pending && s.time >= hunt.nextRadioAt)
      hunt.pending = { evidence: contact, deliverAt: s.time + POLICE_HUNT.radioDelay };
  }
  if (hunt.pending && s.time >= hunt.pending.deliverAt) {
    acceptEvidence(hunt, { ...hunt.pending.evidence, receivedAt: s.time });
    hunt.pending = undefined; hunt.nextRadioAt = s.time + POLICE_HUNT.radioInterval;
  }
  const identity = s.wanted.identity, incoming = identity.lastConfirmed;
  if (incoming.observedAt > hunt.lastInputAt) {
    hunt.lastInputAt = incoming.observedAt;
    // A caller cannot overwrite a newer visual report. Ordinary sight travels
    // through the actual observer's radio instead of an omniscient shared pose.
    if (identity.source === 'witness' || identity.source === 'crime' || identity.source === 'transfer') {
      if (incoming.observedAt >= Math.max(hunt.evidence.observedAt, hunt.pending?.evidence.observedAt ?? -Infinity))
        acceptEvidence(hunt, evidenceFrom(incoming, s.time, identity.source === 'witness' ? 'witness' : 'police', hunt.evidence));
    }
  }
  // Stop spreading around an earlier point once live contact is lost. The
  // final delivered sighting, including one delivered just before loss, owns
  // the search origin even when it moved less than the pursuit replan threshold.
  if (oldStage === 'contact' && !hunt.contact && gap(hunt.sectorOrigin, hunt.evidence.at) >= 8)
    relocateSearch(hunt, hunt.evidence.at);
  hunt.clues = hunt.clues.filter(clue => clue.expiresAt > s.time);
  const clueIds = new Set(hunt.clues.map(clue => clue.id));
  hunt.announcedClues = hunt.announcedClues.filter(id => clueIds.has(id));
  for (const unit of hunt.units) {
    const sector = hunt.sectors.find(candidate => candidate.id === unit.sectorId);
    if (!sector) continue;
    if (sector.leaseUntil < s.time) releaseClaim(hunt, unit, s.time + POLICE_HUNT.assignmentFailure);
    else if (sector.kind === 'clue' && (!clueIds.has(sector.id) || hunt.contact)) releaseClaim(hunt, unit);
  }
  hunt.sectors = hunt.sectors.filter(sector => sector.kind !== 'clue' || clueIds.has(sector.id));
  hunt.tree = tickBehaviorTree(directorTree, { s, hunt, world: w });
  const age = Math.max(0, s.time - hunt.evidence.observedAt);
  hunt.uncertainty = hunt.contact ? 6 : clamp((hunt.evidence.source === 'witness' ? 14 : 7)
    + age * (3 + Math.min(9, hunt.evidence.speed * .3)), 7, POLICE_HUNT.maximumUncertainty);
  hunt.confidence = hunt.contact ? 1 : clamp(1 - age / Math.max(12,
    (s.wanted.searchDuration ?? pursuitSearchDuration(s.wanted.tier, true)) + 4), .08, .95);
  if (s.time >= hunt.nextPlanAt) {
    populateSectors(s, hunt, w); assignRoles(s, hunt);
    // Prioritize fresh claims without disturbing any existing reservation.
    hunt.units.sort((a, b) => ROLE_PRIORITY[a.role] - ROLE_PRIORITY[b.role] || a.id.localeCompare(b.id));
    retaskForClue(s, hunt, w);
    hunt.nextPlanAt = s.time + POLICE_HUNT.planInterval;
  }
  for (const unit of hunt.units) {
    unit.sharedAt = hunt.evidence.observedAt;
    unit.tree = tickBehaviorTree(unitTree, { s, hunt, unit, world: w });
  }
  const hasIntercept = hunt.units.some(unit => unit.order?.action === 'intercept');
  const noiseSector = hunt.sectors.find(sector => sector.kind === 'clue' && sector.status === 'assigned');
  const investigatingNoise = !!noiseSector;
  const searched = hunt.sectors.filter(sector => sector.status === 'cleared').length;
  hunt.tactic = hunt.stage === 'release' ? 'The search is standing down.' : !hunt.units.length ? 'Dispatch is assigning available units.'
    : hunt.contact ? hasIntercept ? 'A lead unit follows while backup moves ahead along the observed route.' : 'Units have visual contact and are coordinating the approach.'
      : investigatingNoise ? 'A unit is investigating a reported gunshot; the area search continues.'
        : hunt.stage === 'investigate' ? 'Units are checking the last confirmed position.'
          : 'Units are checking separate streets, corners and exits.';
  if (oldStage === 'contact' && !hunt.contact) announce(s, hunt, 'police_hunt_search', 'Visual contact lost. Units are checking the last sighting and nearby exits.', emit);
  else if (oldStage !== 'contact' && hunt.contact) announce(s, hunt, 'police_hunt_contact', 'A unit has visual contact. Backup is taking separate approaches.', emit);
  else if (noiseSector && !hunt.announcedClues.includes(noiseSector.id) && s.time >= hunt.nextAnnouncementAt) {
    hunt.announcedClues.push(noiseSector.id);
    announce(s, hunt, 'police_hunt_noise', 'Patrol heard a shot. One unit is checking the area; suspect location remains unconfirmed.', emit);
  }
  else if (searched > hunt.lastClearAnnouncement && searched >= 2) {
    hunt.lastClearAnnouncement = searched;
    announce(s, hunt, 'police_hunt_sector_clear', 'A search sector is clear. Units are moving to the remaining approaches.', emit);
  } else if (oldStage !== hunt.stage && hunt.stage === 'sweep')
    announce(s, hunt, 'police_hunt_retask', 'No confirmed contact. Patrols are spreading the search across nearby streets and corners.', emit);
}
