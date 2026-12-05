import { PARTNER_PEOPLE, PARTNER_PROMPTS, PARTNER_STATUS, PARTNER_TUNING as T } from '../partner-content';
import type { PartnerAction, PartnerCommandResult, PartnerHooks, PartnerProgress, PartnerResume, PartnerState, PartnerStatus, PartnerView } from '../partner-types';
import { activeProtagonist, protagonistSwitchReason } from '../protagonists';
import { inOpenLand } from '../regions/world';
import type { Protagonist, ProtagonistPose } from '../rare-types';
import { resolveVehicleModel } from '../vehicle-catalog';
import { cityContract } from '../city-activities';
import { actorSnapshots, createActor, createFootState, damageNpc, walkTo } from './actors';
import { syncAnimalInjury } from './animal-injuries';
import { cityCanStart } from './city-life';
import { hasCombatStatus, rayActor, traceShot } from './combat';
import { clearCombatTactics, stepCombatTactics } from './combat-tactics';
import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { crossesVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { clearWeaponLock } from './weapon-targeting';
import type { GameInput, GameState, NpcState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

export type { PartnerAction, PartnerHooks, PartnerProgress, PartnerState, PartnerView } from '../partner-types';

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const opposite = (lead: Protagonist): Protagonist => lead === 'mara' ? 'kian' : 'mara';
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const turnToward = (from: number, to: number, t: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
export const partnerActorId = (lead: Protagonist) => `partner-${lead}`;
export const isPartnerActor = (id: string) => id === 'partner-mara' || id === 'partner-kian';
const currentCar = (s: GameState) => s.vehicles.find(car => car.id === s.player.vehicleId);
const playerAt = (s: GameState): Vec2 => currentCar(s) ?? s.player;
export function partnerActor(s: GameState): NpcState | undefined {
  return s.partner?.lead && s.partner.phase !== 'idle' ? s.peds.find(actor => actor.id === partnerActorId(s.partner!.lead!)) : undefined;
}

/** A live incident can hand over only to the other lead's real, healthy body. */
export function incidentPartnerSwitchReason(s: GameState): string | null {
  if (!s.noScript?.active) return 'There is no shared incident to switch within.';
  const activityReason = protagonistSwitchReason(s);
  if (activityReason) return activityReason;
  const p = s.partner, actor = partnerActor(s);
  if (!p || p.phase !== 'together' || !p.lead || p.leader !== s.protagonists.active || !actor)
    return 'Head out together before switching during an incident.';
  if (s.player.vehicleId || actor.vehicleId || s.player.swimming)
    return 'Both characters must be on foot before switching during an incident.';
  if (s.safehouse.inside || s.venue || s.recoveryTimer > 0 || s.player.health <= 0 || actor.health <= 0)
    return 'Both characters need to be conscious in the street scene before switching.';
  if (s.foot.dodgeTimer > 0 || actor.stunTimer > 0 || actor.reaction ||
    hasCombatStatus(s, 'player', 'stun') || hasCombatStatus(s, actor.id, 'stun') ||
    hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, actor.id, 'burn'))
    return 'Finish the current reaction before switching characters.';
  return null;
}

/** Called only by NO SCRIPT after its activity/hostage gate. Neither person moves
 * in world space: control changes bodies, and the outgoing lead stays vulnerable.
 * Wanted evidence, cash, inventory, vehicles and the shared incident remain intact. */
export function switchIncidentPartner(s: GameState, w: WorldDefinition, h: PartnerHooks): boolean {
  const reason = incidentPartnerSwitchReason(s);
  if (reason) { h.emit('companion', 'protagonist_locked', { text: reason }); return false; }
  const p = s.partner!, actor = partnerActor(s)!;
  if (!clearGround(s, s.player, w) || !clearGround(s, actor, w)) {
    h.emit('companion', 'protagonist_locked', { text: 'Move both characters onto clear footing before switching.' });
    return false;
  }
  const from = s.protagonists.active, to = p.lead!, incomingId = actor.id, outgoingId = partnerActorId(from);
  const outgoing: ProtagonistPose = { x: s.player.x, z: s.player.z,
    heading: Math.atan2(Math.sin(s.player.heading), Math.cos(s.player.heading)), health: s.player.health, vehicleId: null };
  const incoming = poseOf(actor), incomingCooldown = actor.damageCooldown, outgoingCooldown = s.player.damageCooldown;
  // Preserve effects by person rather than leaving an effect attached to the
  // abstract controlled-player slot. This also protects future status additions.
  for (const effect of s.combat.statuses) {
    if (effect.targetId === 'player' && effect.targetKind === 'player') {
      effect.targetId = outgoingId; effect.targetKind = 'npc';
    } else if (effect.targetId === incomingId && effect.targetKind === 'npc') {
      effect.targetId = 'player'; effect.targetKind = 'player';
    }
  }
  for (const other of s.peds) {
    clearCombatTactics(other);
    if (other.attention?.subject === 'player') other.attention.subject = outgoingId;
    else if (other.attention?.subject === incomingId) other.attention.subject = 'player';
  }
  s.protagonists.poses[from] = { ...outgoing };
  s.protagonists.poses[to] = { ...incoming };
  s.protagonists.active = to; s.protagonists.switchedAt = s.time;
  Object.assign(s.player, incoming, { moving: false, sprinting: false, damageCooldown: incomingCooldown });
  Object.assign(actor, outgoing, { id: outgoingId, previous: { x: outgoing.x, z: outgoing.z, heading: outgoing.heading },
    moving: false, mode: 'waiting', awareness: 0, actionTimer: 0, stunTimer: 0, damageCooldown: outgoingCooldown,
    attackCooldown: Math.max(actor.attackCooldown, .3), reaction: undefined, attention: undefined,
    path: [], pathIndex: 0, repathTimer: 0, lastKnown: point(outgoing) });
  Object.assign(p, { lead: from, leader: to, order: 'hold', pose: { ...outgoing }, safePose: { ...outgoing }, tracked: true,
    rescue: 0, rescuePosition: null, commandHeld: true, lastEvent: s.eventSerial, threatId: null, threatUntil: 0,
    contributed: [], pathTarget: null, separatedWarned: false, downedAnnounced: false,
    resume: null, autoHold: false, travelHeading: incoming.heading, lastPlayer: point(incoming),
    hurryUntil: 0, hornHeld: true, nextResumeCheck: 0, nextThreatScan: s.time + .25,
    nextShotAt: Math.max(p.nextShotAt, s.time + .3), lastCapture: s.time });
  status(p, 'holding', `${PARTNER_PEOPLE[from].name} is holding their position. Both of you remain in the incident.`);
  syncAnimalInjury(s, to);
  s.foot = createFootState(); s.foot.attackHeld = true; s.foot.commandHeld = true; s.interactHeld = true;
  s.combat.burstRemaining = 0; s.combat.burstWeapon = null; s.combat.attackHeld = true;
  clearWeaponLock(s.combat.lock); clearWeaponLock(s.arsenal.lock);
  s.rare.offer = s.rare.offers[to];
  h.capture?.();
  h.emit('companion', 'protagonist_switched', { ref: to,
    text: `${PARTNER_PEOPLE[to].name} · Same incident. ${PARTNER_PEOPLE[from].name} is holding position.` });
  return true;
}

export function freshPartner(): PartnerState {
  return {
    version: 1, lead: null, leader: null, phase: 'idle', order: 'follow', stance: 'defensive', tracked: false,
    pose: null, safePose: null, stats: { outings: 0, togetherSeconds: 0, assists: 0, revives: 0 },
    lastMessage: '', recoveryUntil: 0, status: 'idle', reason: '', rescue: 0, rescueHealth: 0,
    rescuePosition: null, commandHeld: false, lastEvent: 0, threatId: null, threatUntil: 0,
    nextThreatScan: 0, rounds: T.magazine, reloadUntil: 0, contributed: [], separatedWarned: false,
    downedAnnounced: false, lastCapture: 0, nextPathAt: 0, pathTarget: null, resume: null,
    travelHeading: 0, lastPlayer: null, hurryUntil: 0, hornHeld: false, autoHold: false, nextResumeCheck: 0, nextShotAt: 0,
  };
}

const stateFor = (s: GameState) => s.partner ??= freshPartner();
function status(p: PartnerState, next: PartnerStatus, reason: string): void { p.status = next; p.reason = reason; }
/** Spoken lines carry a speaker and play as captions; the rest are game notices. */
function say(s: GameState, h: PartnerHooks, key: string, text: string, spoken = false): void {
  const p = stateFor(s), actor = partnerActor(s), name = PARTNER_PEOPLE[p.lead ?? p.resume?.lead ?? opposite(s.protagonists.active)].name;
  p.lastMessage = text.slice(0, 180);
  h.emit('companion', `partner_${key}`, { ref: actor?.id, speaker: spoken ? name.toUpperCase() : undefined, text, x: actor?.x, z: actor?.z });
}
function capture(s: GameState, h: PartnerHooks): void { stateFor(s).lastCapture = s.time; h.capture?.(); }
function poseOf(actor: NpcState): ProtagonistPose {
  return { x: actor.x, z: actor.z, heading: Math.atan2(Math.sin(actor.heading), Math.cos(actor.heading)),
    health: clamp(actor.health, 0, 100), vehicleId: actor.vehicleId };
}
function clearGround(s: GameState, at: Vec2, w: WorldDefinition, except?: VehicleState): boolean {
  return Number.isFinite(at.x) && Number.isFinite(at.z) && inOpenLand(w, at) &&
    at.x >= w.bounds.minX + .65 && at.x <= w.bounds.maxX - .65 &&
    at.z >= w.bounds.minZ + .65 && at.z <= w.bounds.maxZ - .65 && clearFootSegment(at, at, w) &&
    !s.vehicles.some(car => car !== except && pointVehicleContact(at, .64, car));
}
function clearWalk(s: GameState, from: Vec2, to: Vec2, w: WorldDefinition, except?: VehicleState): boolean {
  return clearGround(s, to, w, except) && clearFootSegment(from, to, w) &&
    !s.vehicles.some(car => car !== except && crossesVehicle(from, to, car, .6));
}
function meetingClear(s: GameState, at: Vec2, w: WorldDefinition, original?: NpcState): boolean {
  return clearGround(s, at, w) && (s.player.vehicleId !== null || gap(s.player, at) >= 1.1) &&
    !s.peds.some(ped => ped !== original && ped.mode !== 'riding' && ped.mode !== 'safe' && gap(ped, at) < 1.05) &&
    !s.crowd.some(ped => ped.health > 0 && gap(ped, at) < 1.05);
}
/** A short walkable search around a place. Every candidate is reached by a clear step from it, never through a wall. */
function nearbyClear(s: GameState, w: WorldDefinition, at: Vec2, accept: (spot: Vec2) => boolean): Vec2 | null {
  if (accept(at)) return point(at);
  for (const radius of [1.3, 2.4, 3.5]) for (let i = 0; i < 10; i++) {
    const angle = i / 10 * Math.PI * 2, spot = { x: at.x + Math.sin(angle) * radius, z: at.z + Math.cos(angle) * radius };
    if (clearWalk(s, at, spot, w) && accept(spot)) return spot;
  }
  return null;
}
/** A cab drop-off: a clear kerb near the player with a walkable line to them. */
function arrivalSpot(s: GameState, w: WorldDefinition): Vec2 | null {
  const from = playerAt(s);
  for (const radius of [11, 14, 8, 17]) for (let i = 0; i < 12; i++) {
    const angle = (i / 12 + radius * .013) * Math.PI * 2, spot = { x: from.x + Math.sin(angle) * radius, z: from.z + Math.cos(angle) * radius };
    if (meetingClear(s, spot, w) && clearFootSegment(spot, from, w)) return spot;
  }
  return null;
}
function claimLead(s: GameState, lead: Protagonist, original?: NpcState): void {
  const car = s.vehicles.find(v => v.id === s.protagonists.poses[lead].vehicleId);
  if (car?.driver === lead) car.driver = null;
  if (lead !== 'kian') return;
  if (original) s.checkpoint.peds = actorSnapshots(s);
  s.protagonists.companionRetired = true;
  s.peds = s.peds.filter(ped => ped.id !== 'm03-worker');
}
function beginOuting(s: GameState, w: WorldDefinition, lead: Protagonist, at: ProtagonistPose, phase: 'rendezvous' | 'together',
  keep: { order?: PartnerState['order']; stance?: PartnerState['stance'] } = {}): NpcState {
  const p = stateFor(s);
  Object.assign(p, freshPartner(), { stats: { ...p.stats }, stance: keep.stance ?? p.stance, recoveryUntil: p.recoveryUntil,
    lead, leader: s.protagonists.active, phase, order: keep.order ?? 'follow', pose: { ...at }, safePose: { ...at },
    tracked: phase === 'rendezvous', status: phase === 'rendezvous' ? 'rendezvous' : 'following',
    lastEvent: s.eventSerial, lastCapture: s.time, travelHeading: s.player.heading });
  s.peds = s.peds.filter(ped => !isPartnerActor(ped.id));
  const actor = createActor(partnerActorId(lead), 'incident-local', at, at.heading);
  actor.health = at.health; actor.mode = phase === 'together' ? 'following' : 'waiting';
  s.peds.push(actor); syncPose(s, w); return actor;
}

/** A driver bookmark is always a foot position while that lead is our passenger. */
function syncPose(s: GameState, w?: WorldDefinition): void {
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || !actor || p.lead === s.protagonists.active) return;
  p.pose = poseOf(actor);
  if (!actor.vehicleId && w && clearGround(s, actor, w)) p.safePose = { ...p.pose, vehicleId: null };
  const foot = p.safePose;
  if (foot) s.protagonists.poses[p.lead] = { ...foot, health: p.pose.health, vehicleId: null };
}

export function partnerAvailability(s: GameState): string | null {
  if (s.partner && s.partner.phase !== 'idle') return null;
  const unavailable = protagonistSwitchReason(s);
  if (unavailable) return unavailable;
  if (!cityCanStart(s) || s.yard || s.city.active || s.businesses.active || s.county.work)
    return 'Finish the current job before arranging an outing.';
  if (s.partner && s.partner.recoveryUntil > s.time)
    return `Your partner is resting after the injury. Check back in ${Math.ceil(s.partner.recoveryUntil - s.time)} seconds of play.`;
  const lead = opposite(s.protagonists.active), pose = s.protagonists.poses[lead];
  const car = pose.vehicleId ? s.vehicles.find(v => v.id === pose.vehicleId) : undefined;
  if (car?.marine || car?.flight && (!car.flight.grounded || car.flight.altitude > .35))
    return `${PARTNER_PEOPLE[lead].name} needs to return to the street before meeting up.`;
  if (car && Math.hypot(car.vx, car.vz) > T.boardSpeed) return 'Your partner needs to park before meeting up.';
  if (pose.health <= 0) return `${PARTNER_PEOPLE[lead].name} needs to recover before another outing.`;
  return null;
}

function safeCar(car: VehicleState): boolean {
  return !car.marine && !car.towedBy && car.health > 0 && !car.damage?.burning && !car.damage?.exploded &&
    (!car.flight || car.flight.grounded && car.flight.altitude <= .35);
}
function stopped(car: VehicleState): boolean { return Math.abs(car.speed) <= T.boardSpeed && Math.hypot(car.vx, car.vz) <= T.boardSpeed; }
function seatsUsed(s: GameState, car: VehicleState, actor?: NpcState): number {
  const people = new Set(s.peds.filter(ped => ped !== actor && ped.vehicleId === car.id && ped.health > 0).map(ped => ped.id));
  for (const member of car.policeCrew?.members ?? []) if (member.state === 'aboard' && member.health > 0) people.add(member.officerId);
  const crewDriver = car.policeCrew?.members.find(m => m.station === 'driver' && m.state === 'aboard' && m.health > 0);
  const fare = s.city.active?.vehicleId === car.id && cityContract(s.city.active.contractId)?.kind === 'taxi' ? 1 : 0;
  return people.size + fare + (car.driver || car.id === s.player.vehicleId ? crewDriver && people.has(crewDriver.officerId) ? 0 : 1 : 0);
}
function doorPositions(s: GameState, car: VehicleState, w: WorldDefinition, actor?: NpcState): Vec2[] {
  const places = vehicleExitPositions(car, 1.8, 3.5);
  [places[0], places[1]] = [places[1], places[0]];
  return places.filter(at => clearGround(s, at, w) && clearFootSegment(car, at, w) &&
    !s.peds.some(other => other !== actor && other.mode !== 'riding' && other.mode !== 'safe' && other.health > 0 && gap(other, at) < .9) &&
    (s.player.vehicleId !== null || gap(s.player, at) > 1.05));
}
function exitVehicle(s: GameState, actor: NpcState, w: WorldDefinition): boolean {
  if (!actor.vehicleId) return true;
  const car = s.vehicles.find(item => item.id === actor.vehicleId);
  if (!car || !stopped(car) || car.marine || car.flight && (!car.flight.grounded || car.flight.altitude > .35)) return false;
  const door = doorPositions(s, car, w, actor)[0];
  if (!door) return false;
  actor.x = door.x; actor.z = door.z; actor.heading = car.heading; actor.vehicleId = null;
  actor.previous = { ...door, heading: car.heading }; actor.mode = actor.health > 0 ? 'following' : 'downed';
  actor.path = []; actor.repathTimer = 0; syncPose(s, w); return true;
}

/** Invitations use the stored person's location, never a search around the player. */
function rendezvous(s: GameState, w: WorldDefinition, lead: Protagonist): ProtagonistPose | null {
  const saved = s.protagonists.poses[lead], car = saved.vehicleId ? s.vehicles.find(v => v.id === saved.vehicleId) : undefined;
  if (car) {
    if (!safeCar(car) || !stopped(car)) return null;
    const door = doorPositions(s, car, w).map(at => nearbyClear(s, w, at, spot => meetingClear(s, spot, w))).find(Boolean);
    return door ? { ...door, heading: car.heading, health: saved.health, vehicleId: null } : null;
  }
  const spot = nearbyClear(s, w, saved, at => meetingClear(s, at, w));
  return spot ? { ...saved, ...spot, vehicleId: null } : null;
}

export function partnerCommand(s: GameState, w: WorldDefinition, action: PartnerAction, h: PartnerHooks): PartnerCommandResult {
  const p = stateFor(s), actor = partnerActor(s);
  const refuse = (message: string): PartnerCommandResult => ({ ok: false, message });
  if (s.noScript?.active && (action === 'invite' || action === 'summon'))
    return refuse('Finish the incident before arranging another outing. The current participants stay in the scene.');
  if (action === 'dismiss' && p.lead && s.noScript?.active?.participants.includes(p.lead))
    return refuse('Resolve the shared incident before parting ways. Your partner must remain physically present.');
  if (action === 'invite' || action === 'summon') {
    if (p.phase !== 'idle') return refuse('Your partner is already waiting for you.');
    const lead = opposite(s.protagonists.active), name = PARTNER_PEOPLE[lead].name;
    if (p.resume?.mode === 'come') return refuse(`${name} is already on the way.`);
    const reason = partnerAvailability(s); if (reason) return refuse(reason);
    const original = lead === 'kian' && !s.protagonists.companionRetired
      ? s.peds.find(ped => ped.id === 'm03-worker' && ped.mode === 'safe' && ped.health > 0) : undefined;
    if (action === 'summon') {
      const from = original ? { ...poseOf(original), vehicleId: null } : { ...s.protagonists.poses[lead], vehicleId: null };
      const seconds = Math.round(clamp(gap(from, playerAt(s)) / T.cabSpeed, T.cabMinSeconds, T.cabMaxSeconds));
      claimLead(s, lead, original);
      s.protagonists.poses[lead] = from;
      p.resume = { lead, leader: s.protagonists.active, order: 'follow', stance: p.stance, at: s.time + seconds, mode: 'come' };
      p.nextResumeCheck = 0;
      const message = `${name} is taking a cab to you. About ${seconds} seconds.`;
      status(p, 'travelling', message); say(s, h, 'summoned', message);
      return { ok: true, message };
    }
    const found = original ? nearbyClear(s, w, original, at => meetingClear(s, at, w, original)) : null;
    const at = original ? found && { ...poseOf(original), ...found, vehicleId: null } : rendezvous(s, w, lead);
    if (!at) return refuse(`${name}’s meeting place is obstructed. Step clear, move the obstruction, or ask ${name} to come to you.`);
    claimLead(s, lead, original);
    beginOuting(s, w, lead, at, 'rendezvous');
    status(p, 'rendezvous', `Meet ${name} on foot at the marked location.`);
    say(s, h, 'invited', PARTNER_PEOPLE[lead].invitation, true); capture(s, h);
    return { ok: true, message: p.reason };
  }
  if (p.phase === 'idle' && p.resume && action === 'dismiss') {
    const name = PARTNER_PEOPLE[p.resume.lead].name;
    const message = p.resume.mode === 'come' ? `${name} turned the cab around. Arrange another outing any time.` : `${name} will catch you another time.`;
    say(s, h, 'ended', message); p.resume = null; status(p, 'idle', message);
    return { ok: true, message };
  }
  if (p.phase === 'idle' || !actor || !p.lead) return refuse('Arrange a meeting with your partner first.');
  const words = PARTNER_PEOPLE[p.lead];
  if (action === 'track') { p.tracked = !p.tracked; return { ok: true, message: p.tracked ? 'Route to your partner is active.' : 'Partner route cleared.' }; }
  if (action === 'dismiss') {
    if (actor.vehicleId && !exitVehicle(s, actor, w)) return refuse('Park on clear ground and leave room at the passenger door before parting ways.');
    syncPose(s, w);
    const message = actor.health <= 0 ? `${words.name} is getting medical help. Give them two minutes before arranging another outing.` : words.dismissed;
    suspendPartner(s, message, h, { spoken: actor.health > 0 }); capture(s, h); return { ok: true, message };
  }
  if (p.phase === 'rendezvous') return refuse(`Meet ${words.name} on foot before giving an order.`);
  if (actor.health <= 0) return refuse(`${words.name} needs help. Get close and hold USE to help them up.`);
  if (gap(playerAt(s), actor) > T.commandRange && !(actor.vehicleId !== null && actor.vehicleId === s.player.vehicleId))
    return refuse(`Get within ${T.commandRange} metres so ${words.name} can hear you.`);
  if (s.safehouse.inside || s.venue || s.player.swimming) return refuse('Return to the street to give your partner an order.');
  if (action === 'passive' || action === 'defensive') {
    p.stance = action; p.threatId = null; p.threatUntil = 0; clearCombatTactics(actor);
    say(s, h, action, words[action], true); return { ok: true, message: words[action] };
  }
  if (action === 'hold' && actor.vehicleId && !exitVehicle(s, actor, w))
    return refuse('Stop with a clear passenger exit before asking your partner to wait here.');
  p.order = action === 'hold' ? 'hold' : 'follow'; p.pathTarget = null; actor.path = []; actor.repathTimer = 0;
  clearCombatTactics(actor); p.separatedWarned = false; p.autoHold = false;
  const message = p.order === 'hold' ? words.holding : words.following;
  status(p, p.order === 'hold' ? 'holding' : 'following', p.order === 'hold' ? 'Your partner stays at this position.' : 'Your partner follows your route.');
  say(s, h, p.order, message, true); return { ok: true, message };
}

/** Forced releases use the last actual street position instead of dropping a passenger from an aircraft.
 * With `resume`, an unhurt partner stands by and rejoins once the player is back in free roam. */
export function suspendPartner(s: GameState, reason: string, h: PartnerHooks, options: { resume?: boolean; spoken?: boolean } = {}): void {
  const p = s.partner; if (!p || p.phase === 'idle') return;
  const actor = partnerActor(s); syncPose(s);
  const hurt = actor ? actor.health <= 0 : (p.pose?.health ?? 100) <= 0;
  const resume: PartnerResume | null = options.resume && !hurt && p.lead && p.leader && p.lead !== s.protagonists.active
    ? { lead: p.lead, leader: p.leader, order: p.order, stance: p.stance, at: s.time + 1, mode: 'stay' } : null;
  if (p.lead && p.lead !== s.protagonists.active) {
    const at = p.safePose ?? p.pose;
    if (at) {
      const released = { ...at, vehicleId: null, health: hurt ? T.revivedHealth : clamp(actor?.health ?? at.health, 0, 100) };
      s.protagonists.poses[p.lead] = released;
      // The inactive person's medical recovery persists without moving the controlled retry pose.
      if (s.checkpoint?.protagonists?.active === s.protagonists.active) {
        s.checkpoint.protagonists.poses[p.lead] = { ...released };
        s.checkpoint.protagonists.companionRetired = s.protagonists.companionRetired;
      }
    }
  }
  if (hurt) p.recoveryUntil = s.time + T.recoverySeconds;
  if (actor) clearCombatTactics(actor);
  say(s, h, 'ended', reason, options.spoken);
  s.peds = s.peds.filter(ped => !isPartnerActor(ped.id));
  s.combat.statuses = s.combat.statuses.filter(effect => !isPartnerActor(effect.targetId));
  p.phase = 'idle'; p.status = 'idle'; p.reason = reason; p.pose = null; p.safePose = null;
  p.lead = null; p.leader = null; p.tracked = false; p.rescue = 0; p.rescuePosition = null;
  p.threatId = null; p.contributed = []; p.pathTarget = null; p.autoHold = false;
  p.resume = resume; p.nextResumeCheck = 0;
  if (resume) status(p, 'standby', reason);
}

const HANDOFF = 'The outing ended at the character handoff. Both leads keep their own place.';
const handedOff = (s: GameState, leader = s.partner?.leader) =>
  leader !== s.protagonists.active || activeProtagonist(s) !== s.protagonists.active;
/** Situations that pause an outing. The partner stands by and rejoins afterwards. */
function sceneReason(s: GameState): string | null {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'The outing paused while you recovered. Your partner waits where you left them.';
  if (s.rail?.ride || s.county.ride) return 'Your partner stays behind for the trip and rejoins when you are back on the street.';
  if (s.lottery.vacation.trip) return 'Your partner stays on the mainland and rejoins when you are back.';
  if (s.yard || s.rampage?.active || s.racing?.active || s.rare.active || s.night.active || s.sideJob.active ||
    s.businesses.active || s.county.work || s.industrial?.active || !cityCanStart(s, false, true, true))
    return 'Your partner gives you room for the job and rejoins when it is finished.';
  return null;
}
function takeoverReason(s: GameState): string | null { return handedOff(s) ? HANDOFF : sceneReason(s); }

/** Bring a standing-by or travelling partner back once the player is free again. */
function resumePartner(s: GameState, w: WorldDefinition, h: PartnerHooks): void {
  const p = s.partner!, r = p.resume!;
  if (handedOff(s, r.leader) || r.lead === s.protagonists.active) { p.resume = null; status(p, 'idle', ''); return; }
  // A new arrival waits until the incident ends. Existing participants keep
  // their physical bodies through preparePartner's ordinary active-outing path.
  if (s.noScript?.active) return;
  if (s.time < r.at || s.time < p.nextResumeCheck) return;
  p.nextResumeCheck = s.time + 1;
  if (sceneReason(s) || s.safehouse.inside || s.venue || s.player.swimming || s.player.health <= 0) return;
  const pose = s.protagonists.poses[r.lead], car = currentCar(s), name = PARTNER_PEOPLE[r.lead].name;
  if (pose.health <= 0) { p.resume = null; status(p, 'idle', ''); return; }
  if (r.mode === 'come' && car && (!stopped(car) || car.marine || car.flight && !car.flight.grounded)) return;
  const spot = r.mode === 'come' ? arrivalSpot(s, w) : nearbyClear(s, w, pose, at => meetingClear(s, at, w));
  if (!spot) return;
  const toward = playerAt(s), near = gap(spot, toward) <= T.commandRange;
  const heading = r.mode === 'come' ? Math.atan2(toward.x - spot.x, spot.z - toward.z) : pose.heading;
  beginOuting(s, w, r.lead, { x: spot.x, z: spot.z, heading, health: pose.health, vehicleId: null }, 'together',
    { order: near && r.order === 'follow' ? 'follow' : 'hold', stance: r.stance });
  if (r.mode === 'come') p.stats.outings = Math.min(T.statsLimit, p.stats.outings + 1);
  const message = r.mode === 'come' ? `${name} is out of the cab and heading your way.`
    : near ? `${name} is back with you.` : `${name} is waiting where you left them. Use Locate to route there.`;
  status(p, p.order === 'hold' ? 'holding' : 'following', message);
  say(s, h, r.mode === 'come' ? 'arrived' : 'resumed', message); capture(s, h);
}

/** Run before early-return scene branches, even when street actors will not step. */
export function preparePartner(s: GameState, w: WorldDefinition, h: PartnerHooks): void {
  const p = s.partner; if (!p) return;
  if (p.phase === 'idle') { if (p.resume) resumePartner(s, w, h); return; }
  if (handedOff(s)) { suspendPartner(s, HANDOFF, h); return; }
  const reason = sceneReason(s);
  if (reason) { suspendPartner(s, reason, h, { resume: true }); return; }
  const actor = partnerActor(s);
  if (!actor) { suspendPartner(s, 'The outing ended when the scene changed. Your partner can meet you again.', h); return; }
  if (s.safehouse.inside || s.venue) {
    actor.moving = false; p.rescue = 0; p.rescuePosition = null; clearCombatTactics(actor);
    status(p, actor.health <= 0 ? 'downed' : 'waiting', actor.health <= 0 ? 'Your partner is still down outside.' : 'Your partner is waiting outside. Return through the same door.');
    return;
  }
  syncPose(s, w);
}

function nearby(s: GameState, actor: NpcState, w: WorldDefinition, radius: number): boolean {
  // Reaching a person does not require room to stand at their centre. A downed
  // partner can rest against a parked car after knockback and still be helped
  // from its clear side; solid walls and the vehicle body still block contact.
  return !s.player.vehicleId && !s.player.swimming && !s.safehouse.inside && !s.venue &&
    gap(s.player, actor) <= radius && clearFootSegment(s.player, actor, w, .15) && streetLineOfSight(s, s.player, actor, w);
}
export function partnerPrompt(s: GameState, w: WorldDefinition): string | null {
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || !actor || s.recoveryTimer > 0) return null;
  const prompts = PARTNER_PROMPTS[p.lead];
  if (actor.health <= 0 && nearby(s, actor, w, T.rescueRadius)) return prompts.rescue;
  if (p.phase === 'rendezvous' && nearby(s, actor, w, T.joinRadius)) return prompts.meet;
  return null;
}
export function interactPartner(s: GameState, w: WorldDefinition, h: PartnerHooks): boolean {
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || !actor || !partnerPrompt(s, w)) return false;
  if (actor.health <= 0) return true;
  p.phase = 'together'; p.order = 'follow'; p.tracked = false; p.lastEvent = s.eventSerial;
  p.stats.outings = Math.min(T.statsLimit, p.stats.outings + 1);
  actor.mode = 'following'; status(p, 'following', 'Your partner follows on foot and uses a free passenger seat.');
  say(s, h, 'joined', PARTNER_PEOPLE[p.lead].joined); syncPose(s, w); capture(s, h); return true;
}

function walk(s: GameState, actor: NpcState, goal: Vec2, speed: number, stop: number, dt: number, w: WorldDefinition): void {
  const p = s.partner!;
  const direct = clearWalk(s, actor, goal, w);
  // Direct following stays responsive; obstructed routes update at most once per second.
  if (direct) p.pathTarget = point(goal);
  else if (!p.pathTarget || s.time >= p.nextPathAt) {
    p.pathTarget = point(goal); p.nextPathAt = s.time + 1;
    actor.repathTimer = 0;
  } else if (actor.path.length === 0) return;
  const before = point(actor);
  walkTo(actor, p.pathTarget, speed, dt, s, w, stop);
  if (!inOpenLand(w, actor)) {
    actor.x = before.x; actor.z = before.z; actor.moving = false;
    actor.path = []; p.pathTarget = null; p.nextPathAt = s.time + 1;
  }
}

function threatActor(actor: NpcState | undefined): actor is NpcState {
  return !!actor && actor.health > 0 && ['guard', 'officer', 'incident-hostile'].includes(actor.role) &&
    !['safe', 'riding', 'retreat', 'downed'].includes(actor.mode);
}
function readThreats(s: GameState, actor: NpcState): void {
  const p = s.partner!;
  if (p.lastEvent > s.eventSerial) p.lastEvent = s.eventSerial;
  for (const event of s.events) {
    if (event.id <= p.lastEvent) continue;
    const hit = event.impact, shot = event.shot;
    const defended = hit && (hit.targetId === 'player' || hit.targetId === actor.id ||
      !!s.player.vehicleId && hit.targetId === s.player.vehicleId);
    let id = defended ? hit!.instigatorId : undefined;
    // A miss can still be a threat, but the actual shot must pass close to one of us.
    if (!id && shot && (shot.instigatorId || event.ref)) {
      const dx = shot.toX - shot.fromX, dz = shot.toZ - shot.fromZ, length = Math.hypot(dx, dz);
      if (length > .05 && [actor, playerAt(s)].some(person => {
        const along = clamp(((person.x - shot.fromX) * dx + (person.z - shot.fromZ) * dz) / (length * length), 0, 1);
        return Math.hypot(person.x - shot.fromX - dx * along, person.z - shot.fromZ - dz * along) < 2.4;
      })) id = shot.instigatorId ?? event.ref;
    }
    const enemy = id ? s.peds.find(ped => ped.id === id) : undefined;
    if (threatActor(enemy) && gap(actor, enemy) <= T.threatRange + 8) { p.threatId = enemy.id; p.threatUntil = s.time + 9; }
  }
  p.lastEvent = s.eventSerial;
  for (const id of [...p.contributed]) {
    const enemy = s.peds.find(ped => ped.id === id);
    if (enemy && enemy.health <= 0) {
      p.stats.assists = Math.min(T.statsLimit, p.stats.assists + 1);
      p.contributed = p.contributed.filter(key => key !== id);
    } else if (!enemy) p.contributed = p.contributed.filter(key => key !== id);
  }
  if (s.time < p.nextThreatScan || p.threatId && s.time < p.threatUntil) return;
  p.nextThreatScan = s.time + .25;
  const imminent = s.peds.find(enemy => threatActor(enemy) && enemy.role !== 'officer' && enemy.mode === 'windup' &&
    (enemy.attention?.subject === 'player' || enemy.attention?.subject === actor.id) &&
    (gap(enemy, s.player) < 3.3 || gap(enemy, actor) < 3.3));
  if (imminent) { p.threatId = imminent.id; p.threatUntil = s.time + 6; }
}

function defend(s: GameState, actor: NpcState, dt: number, w: WorldDefinition, h: PartnerHooks): boolean {
  const p = s.partner!;
  // A participant left holding the scene can still answer an actual attacker
  // when the controlled lead leaves on foot or takes a vehicle.
  const incidentHold = p.phase === 'together' && p.order === 'hold' && !!p.lead
    && actor.id === partnerActorId(p.lead) && !actor.vehicleId && actor.health > 0
    && !!s.noScript?.active?.participants.includes(p.lead);
  if (p.stance === 'passive' || !p.threatId || p.threatUntil < s.time ||
    !incidentHold && (s.player.vehicleId || s.player.swimming) ||
    p.order === 'follow' && gap(actor, s.player) > T.defendLeash) { clearCombatTactics(actor); return false; }
  const target = s.peds.find(enemy => enemy.id === p.threatId);
  if (!threatActor(target) || gap(actor, target) > T.threatRange ||
    !incidentHold && gap(target, s.player) > T.threatRange + 4) {
    p.threatId = null; clearCombatTactics(actor); return false;
  }
  const visible = streetLineOfSight(s, actor, target, w);
  status(p, 'defending', p.reloadUntil > s.time ? 'Reloading. Give your partner a moment.' : 'Responding to an actual attacker. Passive stance stops return fire.');
  actor.mode = 'chase';
  if (p.order !== 'hold' && stepCombatTactics(s, actor, target.id, visible ? target : null, dt, w)) return true;
  if (!visible) return false;
  actor.heading = Math.atan2(target.x - actor.x, actor.z - target.z); actor.mode = 'windup'; actor.moving = false;
  if (actor.attackCooldown > 0 || p.reloadUntil > s.time) return true;
  if (p.rounds === 0) { p.rounds = T.magazine; p.reloadUntil = s.time + T.reloadSeconds; actor.mode = 'chase'; return true; }
  const distance = gap(actor, target), dx = (target.x - actor.x) / Math.max(.01, distance), dz = (target.z - actor.z) / Math.max(.01, distance);
  // traceShot excludes the controlled player, so protect that body explicitly.
  if (rayActor(actor, dx, dz, s.player, Math.max(0, distance - .65))) return true;
  const trace = traceShot(s, actor, dx, dz, distance + .7, w, actor.id);
  if (trace.kind !== 'npc' || trace.id !== target.id) return true;
  const melee = distance < 2.2 && clearFootSegment(actor, target, w, .05);
  actor.attackCooldown = melee ? T.meleeInterval : T.shotInterval; actor.actionTimer = .2;
  if (!melee) p.rounds--;
  const hit = damageNpc(s, target, melee ? T.meleeDamage : T.shotDamage, melee ? 'melee' : 'firearm', dx, dz,
    melee ? .24 : .28, h.emit, w, actor.id);
  credit(p, target, hit);
  if (!melee) h.emit('combat', 'partner_shot', { ref: actor.id, x: actor.x, z: actor.z, shot: {
    weapon: 'sidearm', instigatorId: actor.id, originX: actor.x, originZ: actor.z,
    fromX: actor.x + dx * .45, fromZ: actor.z + dz * .45, toX: trace.x, toZ: trace.z, hitKind: 'flesh',
  } });
  return true;
}

function credit(p: PartnerState, target: NpcState, hit: boolean): void {
  if (hit && target.health <= 0) {
    p.stats.assists = Math.min(T.statsLimit, p.stats.assists + 1);
    p.contributed = p.contributed.filter(id => id !== target.id);
  } else if (hit && !p.contributed.includes(target.id)) p.contributed = [...p.contributed, target.id].slice(-24);
}

/** A passenger on Watch my back answers an actual attacker through the window while the car is slow enough to aim. */
function rideDefense(s: GameState, actor: NpcState, w: WorldDefinition, h: PartnerHooks): void {
  const p = s.partner!, car = currentCar(s);
  if (p.stance === 'passive' || !car || actor.vehicleId !== car.id || actor.health <= 0 || car.flight || car.marine ||
    !p.threatId || p.threatUntil < s.time || Math.hypot(car.vx, car.vz) > T.driveByMaxSpeed) return;
  const target = s.peds.find(enemy => enemy.id === p.threatId);
  if (!threatActor(target) || gap(car, target) > T.threatRange) { p.threatId = null; return; }
  status(p, 'defending', p.reloadUntil > s.time ? 'Reloading in the passenger seat.'
    : 'Answering an actual attacker from the passenger seat. Passive stance stops return fire.');
  if (s.time < p.nextShotAt || p.reloadUntil > s.time) return;
  if (p.rounds === 0) { p.rounds = T.magazine; p.reloadUntil = s.time + T.reloadSeconds; return; }
  const spec = resolveVehicleModel(car).spec, distance = gap(car, target), lean = Math.hypot(spec.length, spec.width) / 2 + .3;
  if (distance <= lean + .5) return;
  const dx = (target.x - car.x) / distance, dz = (target.z - car.z) / distance;
  const from = { x: car.x + dx * lean, z: car.z + dz * lean };
  if (!streetLineOfSight(s, from, target, w)) return;
  // Starting outside the body keeps the shared car from stopping its own passenger's shot.
  const trace = traceShot(s, from, dx, dz, distance - lean + .7, w, actor.id);
  if (trace.kind !== 'npc' || trace.id !== target.id) return;
  p.nextShotAt = s.time + T.shotInterval * 1.3; p.rounds--;
  credit(p, target, damageNpc(s, target, T.shotDamage, 'firearm', dx, dz, .28, h.emit, w, actor.id));
  h.emit('combat', 'partner_shot', { ref: actor.id, x: from.x, z: from.z, shot: {
    weapon: 'sidearm', instigatorId: actor.id, originX: from.x, originZ: from.z,
    fromX: from.x, fromZ: from.z, toX: trace.x, toZ: trace.z, hitKind: 'flesh',
  } });
}

function rescue(s: GameState, actor: NpcState, input: GameInput, dt: number, w: WorldDefinition, h: PartnerHooks): void {
  const p = s.partner!; actor.mode = 'downed'; actor.moving = false; clearCombatTactics(actor);
  if (!p.downedAnnounced) {
    p.downedAnnounced = true; p.tracked = true;
    say(s, h, 'downed', `${PARTNER_PEOPLE[p.lead!].name} is down. Get close and hold USE to help them up.`); capture(s, h);
  }
  const held = input.interactDown ?? input.interact;
  const canHelp = held && nearby(s, actor, w, T.rescueRadius) && Math.hypot(input.moveX, input.moveZ) < .12 &&
    !input.attack && !input.dodge && s.player.damageCooldown <= 0 && !hasCombatStatus(s, 'player', 'stun') &&
    !hasCombatStatus(s, actor.id, 'burn') && !hasCombatStatus(s, actor.id, 'stun');
  if (!canHelp || p.rescuePosition && (gap(s.player, p.rescuePosition) > .18 || s.player.health < p.rescueHealth)) {
    p.rescue = 0; p.rescuePosition = null;
    status(p, 'downed', 'Stand close and hold USE for three uninterrupted seconds. Move, attack or take a hit to cancel.'); return;
  }
  if (!p.rescuePosition) { p.rescuePosition = point(s.player); p.rescueHealth = s.player.health; }
  p.rescue = Math.min(T.rescueSeconds, p.rescue + dt);
  status(p, 'reviving', 'Stay still and keep holding USE.');
  if (p.rescue < T.rescueSeconds) return;
  actor.health = T.revivedHealth; actor.mode = 'following'; actor.stunTimer = 0; actor.reaction = undefined;
  actor.damageCooldown = 2; actor.path = []; actor.repathTimer = 0;
  p.stats.revives = Math.min(T.statsLimit, p.stats.revives + 1); p.rescue = 0; p.rescuePosition = null;
  p.downedAnnounced = false; p.tracked = false; p.threatId = null; p.threatUntil = 0;
  say(s, h, 'revived', PARTNER_PEOPLE[p.lead!].rescued); syncPose(s, w); capture(s, h);
}

function travel(s: GameState, actor: NpcState, dt: number, w: WorldDefinition, h: PartnerHooks): void {
  const p = s.partner!, car = currentCar(s);
  if (actor.vehicleId) {
    const ride = s.vehicles.find(item => item.id === actor.vehicleId);
    if (!ride) { suspendPartner(s, 'The shared vehicle is no longer available. Your partner returned to their last street stop.', h); return; }
    actor.x = ride.x; actor.z = ride.z; actor.heading = ride.heading; actor.mode = 'riding';
    if (ride.damage?.exploded) actor.health = 0;
    const crowded = resolveVehicleModel(ride).seats <= seatsUsed(s, ride, actor);
    if (ride.health <= 0 || ride.damage?.burning || ride.id !== car?.id || p.order === 'hold' || crowded) {
      if (exitVehicle(s, actor, w)) {
        if (crowded) { p.order = 'hold'; p.autoHold = true; }
        if (actor.health <= 0) status(p, 'downed', 'Your partner needs help beside the vehicle.');
        else status(p, p.order === 'hold' ? 'holding' : 'following', crowded ? 'The passenger seat is needed for the fare. Your partner is waiting here.' : 'Your partner has stepped out.');
      } else status(p, 'riding', ride.flight && !ride.flight.grounded ? 'Land on clear ground before your partner can get out.' : 'Stop and leave a clear passenger exit.');
    } else status(p, 'riding', 'Your partner is aboard. Stop before getting out.');
    return;
  }
  if (s.player.swimming || car?.marine) {
    actor.mode = 'waiting'; clearCombatTactics(actor);
    status(p, 'waiting', 'Your partner stays on land. Return to this spot after the crossing.'); return;
  }
  if (p.order === 'hold') {
    const fare = s.city.active && cityContract(s.city.active.contractId)?.kind === 'taxi';
    if (!p.autoHold || fare) {
      actor.mode = 'waiting';
      status(p, 'holding', p.autoHold ? 'Your partner waits until the fare is done, then follows again.' : 'Your partner stays at this position.');
      return;
    }
    // The seat was only lent to a fare: pick the partner back up without another order.
    p.autoHold = false; p.order = 'follow'; p.separatedWarned = false;
    say(s, h, 'follow', PARTNER_PEOPLE[p.lead!].following, true);
  }
  const distance = gap(actor, playerAt(s));
  if (distance > T.separationDistance) {
    actor.mode = 'waiting'; actor.path = []; p.pathTarget = null;
    status(p, 'separated', 'Circle back to the marked position. Your partner will not teleport or chase a moving car across the city.');
    if (!p.separatedWarned) { p.separatedWarned = true; p.tracked = true; say(s, h, 'separated', PARTNER_PEOPLE[p.lead!].separated); }
    return;
  }
  if (p.separatedWarned && distance < 12) { p.separatedWarned = false; p.tracked = false; }
  if (car) {
    if (!safeCar(car)) { actor.mode = 'waiting'; status(p, 'waiting', 'Bring a safe road vehicle, or land the helicopter on clear ground.'); return; }
    if (resolveVehicleModel(car).seats <= seatsUsed(s, car, actor)) {
      actor.mode = 'waiting'; status(p, 'waiting', 'This vehicle has no free passenger seat. Bring room for both of you.'); return;
    }
    if (!stopped(car)) { actor.mode = 'waiting'; status(p, 'boarding', 'Stop the vehicle so your partner can reach a passenger door.'); return; }
    const doors = doorPositions(s, car, w, actor).sort((a, b) => gap(actor, a) - gap(actor, b)), door = doors[0];
    if (!door) { actor.mode = 'waiting'; status(p, 'boarding', 'The passenger doors are obstructed. Move the vehicle into clear space.'); return; }
    status(p, 'boarding', 'Hold the car still while your partner walks to the door.'); actor.mode = 'following';
    if (gap(actor, door) <= T.boardReach && clearWalk(s, actor, door, w)) {
      syncPose(s, w); actor.vehicleId = car.id; actor.mode = 'riding'; actor.x = car.x; actor.z = car.z;
      actor.heading = car.heading; actor.path = []; p.pathTarget = null;
      say(s, h, 'boarded', `${PARTNER_PEOPLE[p.lead!].name} is in. You can go.`); syncPose(s, w); return;
    }
    const reach = gap(actor, door);
    walk(s, actor, door, reach > 9 || s.time < p.hurryUntil ? T.runSpeed : reach > 3 ? T.jogSpeed : T.walkSpeed, .35, dt, w); return;
  }
  actor.mode = 'following';
  // The slot follows the smoothed direction of travel, not the aim cursor.
  const side = p.lead === 'kian' ? 1 : -1, facing = p.travelHeading;
  const formation = { x: s.player.x - Math.sin(facing) * 2.7 + Math.cos(facing) * 1.25 * side,
    z: s.player.z + Math.cos(facing) * 2.7 + Math.sin(facing) * 1.25 * side };
  const goal = clearGround(s, formation, w) && clearFootSegment(s.player, formation, w) ? formation : s.player;
  const stop = goal === s.player ? 2.2 : .6;
  status(p, 'following', s.foot.sneaking ? 'Moving quietly with you.' : 'Your partner follows your route and keeps a little room.');
  const close = gap(actor, s.player);
  // Standing comfortably near a stationary player is enough; do not chase an exact slot.
  if (!s.player.moving && close >= T.comfortNear && close <= T.comfortFar) { actor.path = []; p.pathTarget = null; actor.moving = false; return; }
  const speed = s.foot.sneaking && distance < 9 ? T.sneakSpeed
    : distance > T.catchUpDistance || s.player.sprinting || s.time < p.hurryUntil ? T.runSpeed : distance > 9 ? T.jogSpeed : T.walkSpeed;
  if (gap(actor, goal) > stop + .15)
    walk(s, actor, goal, speed, stop, dt, w);
  else { actor.path = []; p.pathTarget = null; actor.moving = false; }
}

export function stepPartner(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: PartnerHooks): void {
  preparePartner(s, w, h);
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || !actor || p.phase === 'idle' || s.safehouse.inside || s.venue) return;
  if (p.lastPlayer) {
    const dx = s.player.x - p.lastPlayer.x, dz = s.player.z - p.lastPlayer.z;
    if (Math.hypot(dx, dz) > .01) p.travelHeading = turnToward(p.travelHeading, Math.atan2(dx, -dz), Math.min(1, dt * 5));
  }
  p.lastPlayer = point(s.player);
  if (p.phase === 'rendezvous') {
    actor.mode = actor.health <= 0 ? 'downed' : 'waiting'; actor.moving = false;
    if (actor.health <= 0) rescue(s, actor, input, dt, w, h);
    else status(p, 'rendezvous', `Meet ${PARTNER_PEOPLE[p.lead].name} on foot at the marked location.`);
    syncPose(s, w); return;
  }
  if (input.command && !p.commandHeld && !s.trafficLaw?.stop) {
    const result = partnerCommand(s, w, p.order === 'follow' ? 'hold' : 'follow', h);
    if (!result.ok) h.emit('companion', 'partner_notice', { text: result.message });
  }
  p.commandHeld = !!input.command;
  // The horn calls a partner on foot to the passenger door, and ends a Wait here.
  if (input.horn && !p.hornHeld && s.player.vehicleId && !actor.vehicleId && actor.health > 0 && gap(actor, playerAt(s)) <= T.commandRange) {
    if (p.order === 'hold') partnerCommand(s, w, 'follow', h);
    p.hurryUntil = s.time + T.hurrySeconds;
  }
  p.hornHeld = !!input.horn;
  if (actor.vehicleId) {
    travel(s, actor, dt, w, h); syncPose(s, w);
    if (s.partner?.phase === 'idle') return;
  }
  if (actor.health <= 0) {
    if (!actor.vehicleId) rescue(s, actor, input, dt, w, h);
    syncPose(s, w); return;
  }
  if (gap(actor, playerAt(s)) <= T.separationDistance)
    p.stats.togetherSeconds = Math.min(T.secondsLimit, p.stats.togetherSeconds + dt);
  readThreats(s, actor);
  if (actor.vehicleId) { rideDefense(s, actor, w, h); return; }
  if (actor.stunTimer > 0 || actor.reaction || hasCombatStatus(s, actor.id, 'stun')) {
    actor.moving = false; status(p, 'waiting', 'Your partner is recovering from the hit.'); syncPose(s, w); return;
  }
  if (!defend(s, actor, dt, w, h)) travel(s, actor, dt, w, h);
  syncPose(s, w);
}

export function snapshotPartner(s: GameState): PartnerProgress {
  syncPose(s);
  const p = s.partner ?? freshPartner();
  return { version: 1, lead: p.lead, leader: p.leader, phase: p.phase, order: p.order, stance: p.stance,
    tracked: p.tracked, pose: p.pose ? { ...p.pose } : null, safePose: p.safePose ? { ...p.safePose } : null,
    stats: { ...p.stats }, lastMessage: p.lastMessage, recoveryUntil: p.recoveryUntil, resume: p.resume ? { ...p.resume } : null };
}

/** Call after ordinary actor restoration. Active outings own exactly one additional actor. */
export function restorePartner(s: GameState, w: WorldDefinition, progress?: PartnerProgress): void {
  s.peds = s.peds.filter(actor => !isPartnerActor(actor.id));
  const p = s.partner = { ...freshPartner(), ...progress, stats: { ...(progress?.stats ?? freshPartner().stats) },
    pose: progress?.pose ? { ...progress.pose } : null, safePose: progress?.safePose ? { ...progress.safePose } : null,
    resume: progress?.resume ? { ...progress.resume } : null, lastEvent: s.eventSerial, lastCapture: s.time, travelHeading: s.player.heading };
  if (p.phase === 'idle') return;
  const at = p.pose, quiet: PartnerHooks = { emit() {} };
  if (!at || !p.lead || p.lead === s.protagonists.active || p.leader !== s.protagonists.active || takeoverReason(s)) {
    suspendPartner(s, 'The outing could not resume in this scene. Your partner rejoins between jobs.', quiet, { resume: true }); return;
  }
  let location = at;
  const car = at.vehicleId ? s.vehicles.find(v => v.id === at.vehicleId) : undefined;
  if (at.vehicleId && (!car || car.id !== s.player.vehicleId || car.marine || car.health <= 0 || car.damage?.burning ||
    resolveVehicleModel(car).seats <= seatsUsed(s, car))) {
    if (!p.safePose || !clearGround(s, p.safePose, w)) { suspendPartner(s, 'The shared vehicle is unavailable. Your partner rejoins on foot.', quiet, { resume: true }); return; }
    location = { ...p.safePose, health: at.health, vehicleId: null }; p.order = 'hold'; p.tracked = true;
  } else if (!at.vehicleId && !clearGround(s, at, w)) {
    suspendPartner(s, 'The saved meeting place is obstructed. Your partner rejoins from a clear spot nearby.', quiet, { resume: true }); return;
  }
  if (p.lead === 'kian') { s.protagonists.companionRetired = true; s.peds = s.peds.filter(actor => actor.id !== 'm03-worker'); }
  const actor = createActor(partnerActorId(p.lead), 'incident-local', location, location.heading);
  actor.health = location.health; actor.vehicleId = location.vehicleId;
  actor.mode = location.vehicleId ? 'riding' : location.health <= 0 ? 'downed' : 'waiting';
  s.peds.push(actor); p.status = actor.mode === 'riding' ? 'riding' : actor.health <= 0 ? 'downed' : p.phase === 'rendezvous' ? 'rendezvous' : p.order === 'hold' ? 'holding' : 'following';
  syncPose(s, w);
}

export function partnerObjective(s: GameState): Objective | null {
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || !actor || p.phase === 'idle' || !p.tracked) return null;
  if (actor.vehicleId && actor.vehicleId === s.player.vehicleId && actor.health > 0) return null;
  const name = PARTNER_PEOPLE[p.lead].name;
  const partner = actor.health <= 0 ? 'rescue' : p.phase === 'rendezvous' ? 'meet' : 'return';
  return { partner, title: partner === 'rescue' ? `Help ${name} up` : partner === 'meet' ? `Meet ${name}` : `Return to ${name}`,
    detail: actor.health <= 0 ? 'Stand close and hold USE for three seconds. Taking a hit or moving interrupts the rescue.' :
      p.phase === 'rendezvous' ? 'Meet on foot and use the interaction prompt to head out together.' : p.reason,
    target: point(actor), label: `${name.toUpperCase()} · RIDE TOGETHER`, progress: actor.health <= 0 ? p.rescue / T.rescueSeconds : 0 };
}

export function partnerView(s: GameState): PartnerView {
  const p = s.partner ?? freshPartner(), actor = partnerActor(s);
  const pending = p.phase === 'idle' && p.resume && p.resume.leader === s.protagonists.active ? p.resume.mode : null;
  const lead = p.lead ?? (pending ? p.resume!.lead : opposite(s.protagonists.active));
  const eta = pending === 'come' ? Math.max(0, Math.ceil(p.resume!.at - s.time)) : 0;
  const name = PARTNER_PEOPLE[lead].name, active = p.phase !== 'idle' && !!actor;
  const unavailableReason = pending === 'come' ? `${name} is already on the way.` : partnerAvailability(s);
  const shown: PartnerStatus = pending === 'come' ? 'travelling' : pending ? 'standby' : p.status;
  const distance = actor ? gap(playerAt(s), actor) : gap(playerAt(s), s.protagonists.poses[lead]);
  const joined = active && p.phase === 'together', downed = !!actor && actor.health <= 0;
  const tooFar = distance > T.commandRange && !(actor?.vehicleId && actor.vehicleId === s.player.vehicleId);
  const orderReason = !joined ? `Meet ${name} first.` : downed ? `${name} needs help first.` : tooFar ? `Get closer so ${name} can hear you.` : undefined;
  return { available: unavailableReason === null, unavailableReason, active, pending, eta, lead, name, phase: p.phase,
    status: shown, statusLabel: PARTNER_STATUS[shown], order: p.order, stance: p.stance,
    health: actor?.health ?? s.protagonists.poses[lead].health, distance: Math.round(distance),
    target: actor ? point(actor) : null, tracked: p.tracked, rescueProgress: p.rescue / T.rescueSeconds,
    detail: active ? p.reason : pending === 'come' ? `${name} is in a cab on the way to you. About ${eta} seconds.`
      : pending ? `${name} is standing by and rejoins when you are back in free roam.`
      : unavailableReason ?? `Meet ${name}, share a ride, and watch each other’s back between assignments.`,
    lastMessage: p.lastMessage, stats: { ...p.stats }, commands: [
      { action: 'invite', label: `Meet ${name}`, disabled: active || !!unavailableReason, reason: active ? 'An outing is already arranged.' : unavailableReason ?? undefined },
      { action: 'summon', label: `Ask ${name} to come to you`, disabled: active || !!unavailableReason, reason: active ? 'An outing is already arranged.' : unavailableReason ?? undefined },
      { action: 'follow', label: 'Come with me', disabled: !!orderReason || p.order === 'follow', reason: orderReason ?? (p.order === 'follow' ? 'Already following.' : undefined) },
      { action: 'hold', label: 'Wait here', disabled: !!orderReason || p.order === 'hold', reason: orderReason ?? (p.order === 'hold' ? 'Already holding this position.' : undefined) },
      { action: 'defensive', label: 'Watch my back', disabled: !!orderReason || p.stance === 'defensive', reason: orderReason ?? (p.stance === 'defensive' ? 'Already watching your back.' : undefined) },
      { action: 'passive', label: 'Keep it quiet', disabled: !!orderReason || p.stance === 'passive', reason: orderReason ?? (p.stance === 'passive' ? 'Already staying out of fights.' : undefined) },
      { action: 'track', label: p.tracked ? 'Clear partner route' : `Route to ${name}`, disabled: !active, reason: active ? undefined : 'Arrange an outing first.' },
      { action: 'dismiss', label: pending === 'come' ? 'Cancel the cab' : downed ? 'Call for medical help' : 'Part ways', disabled: !active && !pending, reason: active || pending ? undefined : 'No outing is active.' },
    ] };
}

export interface PartnerSwap { order: PartnerState['order']; stance: PartnerState['stance'] }
/** Before a character switch: a nearby partner on foot becomes the controlled lead and the outing continues. */
export function preparePartnerSwap(s: GameState): PartnerSwap | null {
  const p = s.partner, actor = partnerActor(s);
  if (!p?.lead || p.phase !== 'together' || !actor || actor.vehicleId || actor.health <= 0 || s.player.vehicleId ||
    s.player.swimming || gap(actor, s.player) > T.swapRange) return null;
  s.protagonists.poses[p.lead] = { ...poseOf(actor), vehicleId: null };
  const swap = { order: p.order, stance: p.stance };
  clearCombatTactics(actor);
  s.peds = s.peds.filter(ped => !isPartnerActor(ped.id));
  s.combat.statuses = s.combat.statuses.filter(effect => !isPartnerActor(effect.targetId));
  Object.assign(p, { phase: 'idle', lead: null, leader: null, pose: null, safePose: null, tracked: false, resume: null, threatId: null, contributed: [] });
  return swap;
}
/** After the switch: the previous lead stays beside the player as the companion. */
export function completePartnerSwap(s: GameState, w: WorldDefinition, swap: PartnerSwap, h: PartnerHooks): boolean {
  const lead = opposite(s.protagonists.active), pose = s.protagonists.poses[lead];
  const spot = pose.vehicleId || gap(pose, s.player) > T.swapRange + 6 ? null : nearbyClear(s, w, pose, at => meetingClear(s, at, w));
  if (!spot) {
    const message = `${PARTNER_PEOPLE[lead].name} stays here. Arrange another outing when you are ready.`;
    status(stateFor(s), 'idle', message); say(s, h, 'ended', message); return false;
  }
  beginOuting(s, w, lead, { ...pose, ...spot, vehicleId: null }, 'together', swap);
  const message = `${PARTNER_PEOPLE[s.protagonists.active].name} takes the lead. ${PARTNER_PEOPLE[lead].name} stays with you.`;
  status(stateFor(s), swap.order === 'hold' ? 'holding' : 'following', message); say(s, h, 'swapped', message);
  return true;
}
