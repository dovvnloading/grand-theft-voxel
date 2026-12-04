import { APRON, TEST_DONE } from '../siren-test';
import { DENNY_DESK } from '../content';
import { COURTESY_RULES as R, DENNY_HANDOFF_SECONDS, DENNY_SECONDS, M05_SITE, MARR_CAR, OFFER_SECONDS, OFFICER_IDS, SIDEARM_TEXT } from '../m05-content';
import { WEAPONS } from '../weapon-catalog';
import { clearFootSegment } from './foot-navigation';
import { createActor, walkTo } from './actors';
import { applyPlayerDamage, hasCombatStatus } from './combat';
import { equipWeapon } from './weapons';
import { distanceToVehicle } from './vehicle-footprint';
import { partnerPosition, searchWaypoint, seeOpponent, seesOpponent } from './enemy-attention';
import { streetLineOfSight } from './street-senses';
import { advanceTackle, footPursuit, subduePlayer, TACKLE_TIME } from './police-pursuit';
import type { CourtesyStage, GameEvent, GameState, NpcState, Objective, Vec2, WorldDefinition } from './types';

/** Simulation services M05 borrows. The mission owns its actors and its transitions. */
export interface Mission05Hooks {
  checkpoint(): void;
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  /** Preflights and places Marr's sedan. False while no vehicle slot is free. */
  placeCar(): boolean;
  route(from: Vec2, to: Vec2): Vec2[];
  pursuit(tier: number): void;
  cancelCity(): void;
}
export interface Mission05Interaction { action: 'm05_talk' | 'm05_denny'; prompt: string }

/** Transient scene state. A checkpoint retry clears it, so a retry starts with no grabs. */
interface Scene { talking: boolean; talk: number; grabs: number; debrief: number; handoff: boolean }
const scenes = new WeakMap<GameState, Scene>();
function scene(s: GameState): Scene {
  let current = scenes.get(s);
  if (!current) { current = { talking: false, talk: 0, grabs: 0, debrief: 0, handoff: false }; scenes.set(s, current); }
  return current;
}
export function resetCourtesyScene(s: GameState): void { scenes.delete(s); }
export function courtesyGrabs(s: GameState): number { return scenes.get(s)?.grabs ?? 0; }
export function courtesyTalking(s: GameState): boolean { return scenes.get(s)?.talking ?? false; }
/** True while Denny's pistol scene plays at the desk. */
export function courtesyDebrief(s: GameState): boolean { return s.campaign.courtesy === 'done' && (scenes.get(s)?.debrief ?? 0) > 0; }
/** The presentation ends the hold when the last line has played or been skipped. */
export function endCourtesyDebrief(s: GameState): void { const current = scenes.get(s); if (current) current.debrief = 0; }

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, -(to.z - from.z));
const position = (s: GameState): Vec2 => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const officers = (s: GameState) => s.peds.filter(actor => OFFICER_IDS.some(id => id === actor.id));
const standing = (actor: NpcState) => actor.health > 0 && actor.mode !== 'retreat' && actor.mode !== 'downed';
export const marrCar = (s: GameState) => s.vehicles.find(car => car.id === MARR_CAR);
/** Officers exist only while the trap is set or sprung; afterwards they are scenery on the way out. */
export const officersExpected = (stage: CourtesyStage) => stage === 'paged' || stage === 'seized';
/** The seizure, the chase, the drive home and Denny's scene are one story encounter: no tickets or city jobs start. */
export const courtesyBusy = (s: GameState) => ['seized', 'escape', 'return'].includes(s.campaign.courtesy) || courtesyDebrief(s);
/** Marr's trap is fists, feet and running: Mara has no gun yet. The simulation holsters and refuses weapons. */
export const courtesyUnarmed = (s: GameState) => s.campaign.courtesy === 'seized';

/** Denny's father's pistol is the catalog Rook Sidearm: a full magazine and at least a starting box behind it. */
function loadRookSidearm(s: GameState): void {
  s.safehouse.stowed = s.safehouse.stowed.filter(id => id !== 'sidearm');
  const pistol = WEAPONS.sidearm, ammo = s.combat.ammo.sidearm;
  ammo.magazine = pistol.magazineSize; ammo.reserve = Math.max(ammo.reserve, pistol.startingReserve);
}
/** "Here." The pistol goes into her hand. Any street weapon is put away first. */
function drawRookSidearm(s: GameState, hooks: Pick<Mission05Hooks, 'emit'>): void {
  if (s.arsenal.equipped !== 'unarmed') equipWeapon(s, 'unarmed');
  const combat = s.combat;
  if (combat.equipped !== 'sidearm') {
    combat.equipped = 'sidearm'; combat.reloadTimer = 0; combat.reloadWeapon = null; combat.burstRemaining = 0; combat.burstWeapon = null;
    combat.cooldown = Math.max(combat.cooldown, .18);
  }
  hooks.emit('mission', 'm05_sidearm', { text: SIDEARM_TEXT });
}

export function spawnOfficers(s: GameState): void {
  OFFICER_IDS.forEach((id, index) => {
    if (s.peds.some(actor => actor.id === id)) return;
    const spot = M05_SITE.officers[index];
    s.peds.push(createActor(id, 'officer', spot, headingTo(spot, M05_SITE.car)));
  });
}

/** Trouble near Marr springs the trap; the encounter, not a passer-by, owns the response. */
export function courtesyOwnsHeat(s: GameState, at: Vec2): boolean {
  const stage = s.campaign.courtesy;
  return stage === 'seized' || stage === 'paged' && distance(at, M05_SITE.car) < 60;
}
export function alarmCourtesy(s: GameState): void {
  if (s.campaign.courtesy !== 'paged') return;
  for (const actor of officers(s)) if (standing(actor)) actor.awareness = 1;
}

export function courtesyInteraction(s: GameState, w: WorldDefinition): Mission05Interaction | null {
  const c = s.campaign;
  if (!s.mission.completed || s.player.vehicleId || s.recoveryTimer > 0) return null;
  if (c.courtesy === 'paged' && c.testGate === TEST_DONE && !courtesyTalking(s)) {
    const car = marrCar(s);
    if (car && distanceToVehicle(s.player, car) < R.talkRange && clearFootSegment(s.player, car, w, .1)) return { action: 'm05_talk', prompt: 'Talk to Marr · Courtesy Call' };
  }
  if (c.courtesy === 'return' && distance(s.player, DENNY_DESK) < 3.1 && clearFootSegment(s.player, DENNY_DESK, w, .14)) return { action: 'm05_denny', prompt: 'Talk to Denny' };
  return null;
}

export function performCourtesy(s: GameState, action: Mission05Interaction['action'], hooks: Mission05Hooks): void {
  if (action === 'm05_talk') {
    const current = scene(s); current.talking = true; current.talk = 0;
    s.player.heading = headingTo(s.player, marrCar(s) ?? M05_SITE.car);
    hooks.emit('mission', 'm05_offer'); return;
  }
  const current = scene(s); current.debrief = DENNY_SECONDS; current.handoff = true;
  s.campaign.courtesy = 'done'; s.stats.completedJobs++; loadRookSidearm(s);
  hooks.checkpoint(); hooks.emit('mission', 'm05_denny'); hooks.emit('mission', 'm05_completed');
}

function seize(s: GameState, hooks: Mission05Hooks): void {
  if (s.city.active) hooks.cancelCity();
  const current = scene(s); current.talking = false; current.talk = 0; current.grabs = 0;
  s.campaign.courtesy = 'seized';
  for (const actor of officers(s)) if (standing(actor)) {
    if (actor.mode === 'waiting') actor.mode = 'chase';
    actor.awareness = 1; actor.lastKnown = point(s.player); actor.path = []; actor.repathTimer = 0;
  }
  // Two taps on the roof and he pulls away. He is never on the battlefield.
  const car = marrCar(s);
  if (car) { car.route = hooks.route(car, M05_SITE.exit); car.routeIndex = 0; car.aiTimer = 0; }
  hooks.checkpoint(); hooks.emit('mission', 'm05_seize');
}

function escape(s: GameState, hooks: Mission05Hooks): void {
  s.campaign.courtesy = 'escape';
  for (const actor of officers(s)) if (actor.health > 0 && actor.mode !== 'downed') { actor.mode = 'retreat'; actor.actionTimer = 0; actor.path = []; }
  hooks.checkpoint(); hooks.pursuit(R.unmarkedTier); hooks.emit('mission', 'm05_dispatch');
}

/** Called from the pursuit model once dispatch goes quiet. */
export function courtesyPursuitCleared(s: GameState, hooks: Pick<Mission05Hooks, 'checkpoint' | 'emit'>): void {
  if (s.campaign.courtesy !== 'escape') return;
  s.campaign.courtesy = 'return'; hooks.checkpoint(); hooks.emit('mission', 'm05_clear');
}

function grab(s: GameState, officer: NpcState, hooks: Mission05Hooks): void {
  const current = scene(s); current.grabs++;
  const damage = applyPlayerDamage(s, R.grabDamage); s.player.damageCooldown = .8;
  const gap = Math.max(.1, distance(s.player, officer));
  hooks.emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: damage, impact: { source: 'melee', targetId: 'player', targetKind: 'player', instigatorId: officer.id,
    directionX: (s.player.x - officer.x) / gap, directionZ: (s.player.z - officer.z) / gap, damage, fatal: s.player.health === 0, strength: .2 } });
  const left = R.grabsToTake - current.grabs;
  hooks.emit('mission', 'm05_grabbed', { value: current.grabs, x: s.player.x, z: s.player.z,
    text: left > 0 ? `Strike or dodge when they reach for you. ${left === 1 ? 'One more and they have you.' : 'Two more and they have you.'}` : 'Cuffs on.' });
  if (current.grabs >= R.grabsToTake) subduePlayer(s, officer, true, hooks.emit);
}

/** Where each man stands by the end of Marr's offer: behind her shoulders, on the side away from the car. */
function flank(s: GameState, index: number): Vec2 {
  const car = marrCar(s) ?? M05_SITE.car, gap = Math.max(.1, distance(car, s.player));
  const ax = (s.player.x - car.x) / gap, az = (s.player.z - car.z) / gap, side = index === 0 ? -1 : 1;
  return { x: s.player.x + ax * R.flankBehind - az * side * R.flankSide, z: s.player.z + az * R.flankBehind + ax * side * R.flankSide };
}

/** Marr's men want her alive: they close, reach and hold. They never strike to hurt. */
function stepOfficer(officer: NpcState, s: GameState, dt: number, w: WorldDefinition, hooks: Mission05Hooks): void {
  if (officer.mode === 'downed' || s.recoveryTimer > 0 || hasCombatStatus(s, officer.id, 'stun')) { officer.moving = false; return; }
  const index = Math.max(0, OFFICER_IDS.indexOf(officer.id as typeof OFFICER_IDS[number])), home = M05_SITE.officers[index];
  if (officer.mode === 'waiting') {
    // They watch her, not the street. That is the tell. While Marr talks they drift in behind her.
    if (courtesyTalking(s)) walkTo(officer, flank(s, index), R.driftSpeed, dt, s, w, .6);
    else officer.moving = false;
    if (!officer.moving && distance(officer, s.player) < 30 && streetLineOfSight(s, officer, s.player, w)) officer.heading = headingTo(officer, s.player);
    return;
  }
  if (!officersExpected(s.campaign.courtesy) && officer.mode !== 'retreat') officer.mode = 'retreat';
  if (officer.mode === 'retreat') { if (officer.stunTimer === 0) walkTo(officer, home, 3.2, dt, s, w, 1); return; }
  if (officer.mode === 'stunned') { if (officer.stunTimer > 0) return; officer.mode = 'chase'; officer.pursuit = undefined; }
  if (officer.mode === 'windup') {
    if (officer.pursuit?.action === 'tackle') {
      if (officer.actionTimer > 0 && !s.player.vehicleId) {
        if (advanceTackle(s, officer, dt, w) && s.player.damageCooldown === 0) grab(s, officer, hooks);
        return;
      }
      officer.pursuit = undefined; officer.mode = 'chase'; officer.attackCooldown = R.grabCooldown;
      return;
    }
    if (officer.actionTimer > 0) return;
    if (courtesyGrabs(s) >= R.grabsToTake - 1 && !s.player.vehicleId) {
      officer.pursuit = footPursuit(); officer.pursuit.action = 'tackle'; officer.actionTimer = TACKLE_TIME;
      if (advanceTackle(s, officer, dt, w) && s.player.damageCooldown === 0) grab(s, officer, hooks);
      return;
    }
    const gap = distance(officer, s.player);
    const facing = ((s.player.x - officer.x) * Math.sin(officer.heading) - (s.player.z - officer.z) * Math.cos(officer.heading)) / Math.max(.1, gap);
    if (!s.player.vehicleId && gap < R.reach && facing > .2 && s.foot.dodgeTimer === 0 && s.player.damageCooldown === 0
      && clearFootSegment(officer, s.player, w, 0) && streetLineOfSight(s, officer, s.player, w)) grab(s, officer, hooks);
    officer.mode = 'chase'; officer.attackCooldown = R.grabCooldown; return;
  }
  if (!seesOpponent(officer, s.player, s, w, 38, Math.PI)) {
    const goal = officer.searchTimer > 0 ? searchWaypoint(officer, s, w, dt) : home;
    if (goal) walkTo(officer, goal, 3.2, dt, s, w, .5);
    return;
  }
  seeOpponent(officer, s.player, 'player', s, w, true);
  const spacing = partnerPosition(officer, s.player, 'player', s, w);
  if (spacing) {
    walkTo(officer, spacing, R.officerSpeed, dt, s, w);
    officer.heading = headingTo(officer, s.player); return;
  }
  if (!s.player.vehicleId && distance(officer, s.player) < R.reachStart && officer.attackCooldown === 0 && clearFootSegment(officer, s.player, w, 0)) {
    officer.mode = 'windup'; officer.actionTimer = R.windup; officer.heading = headingTo(officer, s.player);
    hooks.emit('combat', 'officer_reach', { x: officer.x, z: officer.z }); return;
  }
  walkTo(officer, s.player, R.officerSpeed, dt, s, w, 1.4);
}

function pageReady(s: GameState): boolean {
  const c = s.campaign, at = position(s);
  return c.courtesy === 'locked' && c.stage === 'complete' && c.testGate === TEST_DONE && c.testBest > 0
    && !s.sideJob.active && !s.city.active && !s.businesses?.active && !s.night.active && s.wanted.phase === 'clear'
    && distance(at, APRON) > R.pageFromBell && distance(at, M05_SITE.car) > R.pageFromSite;
}

/** Runs after the shared actor step, so reactions, timers and vehicle hits are already applied. */
export function updateCourtesy(s: GameState, dt: number, w: WorldDefinition, hooks: Mission05Hooks): void {
  const c = s.campaign, debrief = scenes.get(s);
  if (debrief && debrief.debrief > 0) debrief.debrief = Math.max(0, debrief.debrief - dt);
  // The handoff waits for "Here." or for the scene to end, whichever the presentation reaches first.
  if (debrief?.handoff && (debrief.debrief === 0 || DENNY_SECONDS - debrief.debrief >= DENNY_HANDOFF_SECONDS)) { debrief.handoff = false; drawRookSidearm(s, hooks); }
  if (!s.mission.completed || s.city.freeRoam || c.courtesy === 'locked' && !pageReady(s) || c.courtesy === 'done' && !officers(s).length && !marrCar(s)) return;
  const here = position(s), car = marrCar(s);
  // Marr leaves the frame on his own schedule; his men leave once Mara is gone.
  if (car && c.courtesy !== 'paged' && (distance(car, M05_SITE.exit) < 14 || distance(car, here) > 110)) s.vehicles = s.vehicles.filter(v => v !== car);
  if (!officersExpected(c.courtesy)) s.peds = s.peds.filter(actor => !OFFICER_IDS.some(id => id === actor.id) || distance(actor, here) < 70);
  // The trap springs before his men move, so a punch at a waiting man starts the chase rather than a retreat.
  if (c.courtesy === 'paged' && s.recoveryTimer === 0) {
    const current = scene(s);
    if (current.talking) current.talk += dt;
    const alarmed = officers(s).some(actor => actor.mode !== 'waiting' || actor.health < R.officerHealth || actor.stunTimer > 0 || actor.awareness > 0);
    const walkedOut = current.talking && (!!s.player.vehicleId || !car || distanceToVehicle(s.player, car) > R.walkAway);
    if (alarmed || walkedOut || current.talking && current.talk >= OFFER_SECONDS) seize(s, hooks);
  }
  for (const officer of officers(s)) stepOfficer(officer, s, dt, w, hooks);
  if (s.recoveryTimer > 0) return;
  if (c.courtesy === 'locked') {
    if (s.tick % 30 !== 0 || !hooks.placeCar()) return;
    spawnOfficers(s); c.courtesy = 'paged'; hooks.checkpoint(); hooks.emit('mission', 'm05_paged'); return;
  }
  if (c.courtesy === 'seized') {
    const vehicle = s.vehicles.find(v => v.id === s.player.vehicleId);
    const outran = !s.player.vehicleId && distance(s.player, M05_SITE.car) > R.escapeFromSite
      && officers(s).filter(standing).every(actor => distance(actor, s.player) > R.escapeFromOfficers);
    if (vehicle && vehicle.health > 0 || outran) escape(s, hooks);
  }
}

export function courtesyObjective(s: GameState): Objective | null {
  const c = s.campaign;
  if (courtesyDebrief(s)) return { title: 'Hear Denny out', detail: 'Stay at the dispatch desk while he talks.', target: DENNY_DESK, label: M05_SITE.labels.denny, progress: .95 };
  if (c.courtesy === 'locked' || c.courtesy === 'done') return null;
  if (c.courtesy === 'seized') {
    const ride = s.vehicles.filter(v => v.health > 0 && v.driver === null && v.speed < 5 && distance(v, s.player) < 80)
      .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
    return { title: 'Break free', detail: `Marr’s men want you alive. Strike or dodge when they reach for you, then take any car or outrun them. Grabs ${courtesyGrabs(s)}/${R.grabsToTake}.`,
      target: ride ? point(ride) : null, label: ride ? M05_SITE.labels.escape : 'OUTRUN THEM', progress: .4 };
  }
  if (c.courtesy === 'escape') return { title: 'Lose the unmarked cars', detail: 'Keep moving and break their line of sight. They’ll get out and chase if you stop.', target: null, label: M05_SITE.labels.pursuit, progress: .6 };
  if (s.sideJob.active || s.city.active || s.businesses?.active) return null;
  if (c.courtesy === 'return') return { title: 'Get back to Rook & Venn', detail: 'Denny is at the dispatch desk. Park and talk to him on foot.', target: DENNY_DESK, label: M05_SITE.labels.denny, progress: .85 };
  if (courtesyTalking(s)) return { title: 'Hear Marr out', detail: 'Stay by his car while he talks.', target: M05_SITE.car, label: M05_SITE.labels.talk, progress: .2 };
  return { title: 'Meet Marr at the Dispatch Archive', detail: 'Captain Leonard Marr paged you from the Municipal Core. Park nearby and walk up to his car.', target: M05_SITE.car, label: M05_SITE.labels.meet, progress: 0 };
}
