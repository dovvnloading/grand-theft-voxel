import { NO_SCRIPT as T, NO_SCRIPT_VENUES, freshNoScript, insideNoScriptVenue, isNoScriptActor,
  noScriptActorDefinition, noScriptActorRecord, noScriptVenue, snapshotNoScript,
  type NoScriptActorRecord, type NoScriptBehavior, type NoScriptLoot,
  type NoScriptOutcome, type NoScriptStatus, type NoScriptVenue, type NoScriptVenueRecord } from '../no-script';
import { activeProtagonist } from '../protagonists';
import { createActor, walkTo } from './actors';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { partnerActor } from './partner';
import { officerCanSee } from './police-pursuit';
import { routeToPhone } from './street-report';
import { restoreNoScriptEvidence } from './no-script-evidence';
import { streetLineOfSight } from './street-senses';
import { pointVehicleContact } from './vehicle-footprint';
import type { GameEvent, GameInput, GameState, NpcState, Vec2, WorldDefinition } from './types';
import { CASH_LIMIT } from './cash';
export interface NoScriptHooks {
  capture(): void;
  reportCrime(tier: number, at: Vec2, observedAt: number, armed: boolean): void;
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
}
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const stateFor = (s: GameState) => s.noScript ??= freshNoScript();
const gunDrawn = (s: GameState) => s.arsenal.equipped !== 'unarmed' || !['unarmed', 'bat', 'crowbar'].includes(s.combat.equipped);
const actorFor = (s: GameState, id: string) => s.peds.find(actor => actor.id === id);
const venueAt = (s: GameState) => !s.venue && !s.safehouse.inside ? NO_SCRIPT_VENUES.find(venue => insideNoScriptVenue(venue, s.player)) : undefined;
/** Never steal a story actor, reward or checkpoint from another activity. A
 * running incident only ends for real scene ownership: swimming away or passing
 * an unrelated street crime during the escape must not erase the carried take. */
export function noScriptAvailable(s: GameState, continuing = false): boolean {
  return !s.yard && !s.venue && !s.safehouse.inside
    && (continuing || !s.player.swimming && s.recoveryTimer <= 0 && s.player.health > 0 && !crimePlayerBusy(s))
    && !s.rail?.ride && !s.county.ride && !s.county.work && !s.lottery.vacation.trip
    && !s.city.active && !s.sideJob.active && !s.businesses.active && !s.night.active && !s.rare.active
    && !s.racing.active && !s.rampage.active && !s.industrial.active && !s.classifiedVisit
    && !s.holdups.active && !s.holdups.pending && (!s.armored.run || s.armored.run.phase === 'route') && !s.armored.bags.length
    && !s.trafficLaw?.stop && cityCanStart(s)
    && (!s.palace || s.palace.phase === 'finished');
}
function freshRecord(venue: NoScriptVenue): NoScriptVenueRecord {
  return { attempts: 0, cooldownUntil: 0, lastIncidentId: '', outcome: null,
    items: Object.fromEntries(venue.loot.map(item => [item.id, 'available' as const])),
    actors: venue.occupants.map(actor => ({ id: actor.id, ...actor.position, heading: actor.heading, health: 60,
      behavior: 'ambient' as const, since: 0 })) };
}
function recordFor(s: GameState, venue: NoScriptVenue): NoScriptVenueRecord {
  return stateFor(s).records[venue.id] ??= freshRecord(venue);
}
function behavior(record: NoScriptActorRecord, next: NoScriptBehavior, time: number): void {
  if (record.behavior !== next) { record.behavior = next; record.since = time; }
}
export function syncNoScriptActors(s: GameState): void {
  let injured = false;
  for (const record of Object.values(s.noScript?.records ?? {})) for (const saved of record.actors) {
    const actor = actorFor(s, saved.id); if (!actor) continue;
    injured ||= saved.health !== actor.health;
    Object.assign(saved, point(actor), { heading: actor.heading, health: actor.health });
    if (actor.health <= 0) behavior(saved, 'downed', s.time);
  }
  if (injured && s.noScript) s.noScript.revision = Math.min(1_000_000_000, s.noScript.revision + 1);
}
function venueRecovering(record: NoScriptVenueRecord | undefined, time: number): boolean {
  return !!record && (record.cooldownUntil > time || !!record.outcome &&
    (record.actors.some(actor => actor.behavior !== 'ambient') || Object.values(record.items).some(phase => phase !== 'available')));
}
/** announce writes browser storage now; persist lets the ordinary autosave cadence pick it up. */
function commit(s: GameState, h: NoScriptHooks, announce = false, persist = true): void {
  const ns = stateFor(s); syncNoScriptActors(s); ns.lastCaptureAt = s.time;
  if (persist) { ns.revision = Math.min(1_000_000_000, ns.revision + 1); ns.lastPersistAt = s.time; }
  h.capture(); if (s.checkpoint) s.checkpoint.noScript = snapshotNoScript(ns);
  if (announce) h.emit('mission', 'no_script_saved');
}
function say(s: GameState, h: NoScriptHooks, key: string, text: string, speaker?: string, at?: Vec2): void {
  h.emit('mission', `no_script_${key}`, { text, speaker, ...(at ? point(at) : {}) });
}
function castClear(s: GameState, at: Vec2, w: WorldDefinition, except?: string): boolean {
  return clearFootSegment(at, at, w, .45) && !s.vehicles.some(car => pointVehicleContact(at, .5, car))
    && !s.peds.some(actor => actor.id !== except && actor.health > 0 && actor.mode !== 'riding' && gap(actor, at) < .7)
    && (s.player.vehicleId !== null || gap(s.player, at) > .7);
}
function streamCast(s: GameState, w: WorldDefinition): void {
  const ns = stateFor(s); if (s.time < ns.nextCastAt) return; ns.nextCastAt = s.time + .5;
  for (const venue of NO_SCRIPT_VENUES) {
    const distance = gap(venue.center, s.player), active = ns.active?.venueId === venue.id, record = ns.records[venue.id];
    if (!active && record?.outcome && record.cooldownUntil <= s.time && distance > 45 &&
      (record.actors.some(actor => actor.behavior !== 'ambient') || Object.values(record.items).some(phase => phase !== 'available'))) {
      s.peds = s.peds.filter(actor => noScriptActorDefinition(actor.id)?.venueId !== venue.id);
      ns.records[venue.id] = { ...freshRecord(venue), attempts: record.attempts,
        cooldownUntil: record.cooldownUntil, lastIncidentId: record.lastIncidentId, outcome: record.outcome }; ns.revision++;
    }
    if (!active && distance > T.unloadDistance) {
      syncNoScriptActors(s); s.peds = s.peds.filter(actor => noScriptActorDefinition(actor.id)?.venueId !== venue.id); continue;
    }
    if (distance > T.castDistance && !active || !noScriptAvailable(s) && !active) continue;
    for (const saved of recordFor(s, venue).actors) {
      if (actorFor(s, saved.id) || !castClear(s, saved, w, saved.id)) continue;
      const actor = createActor(saved.id, 'incident-local', saved, saved.heading);
      actor.health = saved.health; actor.mode = saved.health <= 0 ? 'downed' : 'waiting'; s.peds.push(actor);
    }
  }
}
function pointedAt(s: GameState, actor: NpcState, input: GameInput, w: WorldDefinition): boolean {
  if (!gunDrawn(s) || !input.deliberateAim || gap(s.player, actor) > T.threatRange || actor.health <= 0) return false;
  const dx = actor.x - s.player.x, dz = actor.z - s.player.z, length = Math.hypot(dx, dz);
  const ax = input.aimX ?? s.foot.aimX, az = input.aimZ ?? s.foot.aimZ, aim = Math.hypot(ax, az);
  return length > .01 && aim > .1 && (dx * ax + dz * az) / (length * aim) > .91 && streetLineOfSight(s, s.player, actor, w);
}
function start(s: GameState, venue: NoScriptVenue, h: NoScriptHooks, sameFrameCrime = false): boolean {
  const ns = stateFor(s), record = recordFor(s, venue);
  if (ns.active || !noScriptAvailable(s) || venueRecovering(record, s.time) || s.player.vehicleId || ns.serial >= 100_000_000
    || s.wanted.phase !== 'clear' && !(sameFrameCrime && ns.initiationTick === s.tick)) return false;
  if ((s.holdups.records[`clothing:${venue.id}`]?.cooldownUntil ?? 0) > s.time) return false;
  const id = `no-script-${++ns.serial}-${venue.id}`, lead = activeProtagonist(s);
  record.attempts = Math.min(1_000_000, record.attempts + 1); record.lastIncidentId = id;
  record.outcome = null; record.cooldownUntil = s.time + venue.recoverySeconds;
  ns.active = { id, venueId: venue.id, phase: 'robbery', startedAt: s.time, report: 'calling', reportAt: s.time + venue.reportDelay,
    lastThreatAt: s.time, lastViolenceAt: -1, carried: 0, carriers: { mara: 0, kian: 0 }, hostage: null,
    releasedAt: -1, policeObservedAt: -1, nextDialogueAt: s.time + T.dialogueGap, surrenderSeconds: 0,
    outsideSince: -1, participants: [lead] };
  const partner = partnerActor(s);
  if (partner && s.partner?.phase === 'together' && s.partner.lead && gap(partner, venue.center) < 100)
    ns.active.participants.push(s.partner.lead);
  for (const saved of record.actors) {
    if (saved.health <= 0) continue;
    const definition = noScriptActorDefinition(saved.id)!;
    behavior(saved, definition.role === 'security' ? 'resist' : 'freeze', s.time);
    const actor = actorFor(s, saved.id); if (actor) { actor.path = []; actor.moving = false; actor.mode = 'waiting'; }
  }
  s.foot.commandHeld = true; s.foot.attackTimer = 0; s.combat.burstRemaining = 0; s.combat.burstWeapon = null;
  say(s, h, 'started', `${venue.name} · people are reacting. Take what you can reach, back away, or let everyone go.`, undefined, venue.center);
  commit(s, h, true); return true;
}
function nearbyHostage(s: GameState, w: WorldDefinition): NpcState | undefined {
  const incident = s.noScript?.active; if (!incident || incident.hostage || s.player.vehicleId) return;
  return s.peds.filter(actor => {
    const definition = noScriptActorDefinition(actor.id), saved = noScriptActorRecord(s, actor.id);
    return definition?.venueId === incident.venueId && definition.adult === true && definition.hostageEligible
      && actor.health > 0 && !actor.vehicleId && actor.stunTimer <= 0 && !actor.reaction
      && !hasCombatStatus(s, actor.id, 'burn') && !hasCombatStatus(s, actor.id, 'stun')
      && saved && ['freeze', 'surrender'].includes(saved.behavior) && gap(actor, s.player) <= T.grabReach
      && clearFootSegment(s.player, actor, w, .2) && streetLineOfSight(s, s.player, actor, w);
  }).sort((a, b) => gap(a, s.player) - gap(b, s.player))[0];
}
function nearbyLoot(s: GameState, w: WorldDefinition): NoScriptLoot | undefined {
  const active = s.noScript?.active, venue = noScriptVenue(active?.venueId);
  if (!active || !venue || active.hostage || s.player.vehicleId || active.surrenderSeconds > 0) return;
  const record = recordFor(s, venue);
  return venue.loot.filter(item => ['available', 'exposed'].includes(record.items[item.id])
    && gap(s.player, item.interaction) <= T.lootReach && clearFootSegment(s.player, item.interaction, w, .2))
    .sort((a, b) => gap(s.player, a.interaction) - gap(s.player, b.interaction))[0];
}
function visiblePolice(s: GameState, w: WorldDefinition): NpcState[] {
  return s.peds.filter(actor => actor.role === 'officer' && officerCanSee(s, actor, s.player, w));
}
function canSurrender(s: GameState, w: WorldDefinition): boolean {
  return !!s.noScript?.active && !s.player.vehicleId && !s.player.swimming && s.player.health > 0 && s.recoveryTimer <= 0
    && s.wanted.phase !== 'clear' && visiblePolice(s, w).length > 0;
}
export function releaseNoScriptHostage(s: GameState, h: NoScriptHooks, immediate = false, interrupted = false): boolean {
  const ns = s.noScript, incident = ns?.active, held = incident?.hostage;
  if (!ns || !incident || !held) return false;
  const actor = actorFor(s, held.actorId), saved = noScriptActorRecord(s, held.actorId);
  if (!immediate && held.phase === 'releasing') return true;
  ns.playerAction = { kind: 'release', since: s.time };
  if (immediate) {
    incident.hostage = null; incident.releasedAt = s.time;
    if (saved) behavior(saved, actor && actor.health > 0 ? 'released' : 'downed', s.time);
    if (actor) { actor.path = []; actor.moving = false; actor.mode = actor.health <= 0 ? 'downed' : 'waiting'; }
  } else { held.phase = 'releasing'; held.since = s.time; }
  if (!interrupted) say(s, h, 'released', 'Let them walk clear. You can leave or surrender.', undefined, actor);
  commit(s, h, true); return true;
}
function grab(s: GameState, actor: NpcState, w: WorldDefinition, h: NoScriptHooks): void {
  const ns = stateFor(s), incident = ns.active!;
  const heading = Math.atan2(actor.x - s.player.x, s.player.z - actor.z);
  const next = heldPosition(s.player, heading);
  if (!clearFootSegment(actor, next, w, .42) || !clearFootSegment(s.player, next, w, .25)
    || s.vehicles.some(car => pointVehicleContact(next, .48, car))) {
    say(s, h, 'blocked', 'Give them room before taking hold.'); return;
  }
  s.player.heading = heading; s.foot.cover = undefined; s.foot.coverCandidate = undefined;
  ns.previousPlayer = { ...point(s.player), heading };
  s.foot.attackTimer = 0; s.foot.dodgeTimer = 0; s.combat.burstRemaining = 0;
  incident.hostage = { actorId: actor.id, phase: 'grabbing', since: s.time, playerHealth: s.player.health, actorHealth: actor.health };
  incident.surrenderSeconds = 0; ns.playerAction = { kind: 'grab', since: s.time };
  actor.path = []; actor.moving = false; behavior(noScriptActorRecord(s, actor.id)!, 'held', s.time);
  say(s, h, 'held', `${noScriptActorDefinition(actor.id)!.name} is held. Release is always available.`, undefined, actor);
  commit(s, h, true);
}
function heldPosition(at: Vec2, heading: number): Vec2 {
  return { x: at.x + Math.sin(heading) * T.heldForward + Math.cos(heading) * T.heldSide,
    z: at.z - Math.cos(heading) * T.heldForward + Math.sin(heading) * T.heldSide };
}
/** Before movement, each semantic input has one owner for the entire frame. */
export function prepareNoScript(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: NoScriptHooks): GameInput {
  const ns = stateFor(s); streamCast(s, w); ns.previousPlayer = { ...point(s.player), heading: s.player.heading };
  ns.initiationTick = !ns.active && s.wanted.phase === 'clear' && noScriptAvailable(s) && venueAt(s) ? s.tick : -1;
  if (ns.playerAction && s.time - ns.playerAction.since > .55) ns.playerAction = null;
  const command = !!input.command, pressed = command && !ns.commandHeld; ns.commandHeld = command;
  let incident = ns.active;
  if (!incident) {
    const venue = venueAt(s);
    if (!venue || !noScriptAvailable(s)) { ns.threatActorId = null; ns.threatSeconds = 0; return input; }
    const targets = s.peds.filter(actor => noScriptActorDefinition(actor.id)?.venueId === venue.id && actor.health > 0);
    const threatened = targets.find(actor => pointedAt(s, actor, input, w));
    if (threatened) { ns.threatSeconds = ns.threatActorId === threatened.id ? ns.threatSeconds + dt : dt; ns.threatActorId = threatened.id; }
    else { ns.threatActorId = null; ns.threatSeconds = 0; }
    const demanded = pressed && gunDrawn(s) && targets.some(actor => gap(actor, s.player) < 9 && streetLineOfSight(s, s.player, actor, w));
    if ((demanded || ns.threatSeconds >= T.threatSeconds) && start(s, venue, h)) {
      incident = ns.active; input = { ...input, command: false, holdup: false, interact: false };
    } else return input;
  }
  if (!incident) return input;
  if (!noScriptAvailable(s, true)) { interruptNoScript(s, 'interrupted', h); return input; }
  let consumedCommand = false;
  const moving = Math.hypot(input.moveX, input.moveZ) > .05 || !!input.dodge || !!s.player.vehicleId;
  if (incident.surrenderSeconds >= T.surrenderSeconds && !moving && !input.attack) {
    s.combat.equipped = 'unarmed'; s.arsenal.equipped = 'unarmed';
    return { ...input, moveX: 0, moveZ: 0, command: false, holdup: false, interact: false, attack: false, dodge: false, sprint: false,
      reload: false, equip: undefined, weaponSlot: undefined, weaponCycle: false };
  }
  if ((moving || input.attack) && incident.surrenderSeconds >= T.surrenderSeconds)
    say(s, h, 'surrender_withdrawn', 'Surrender withdrawn. Officers will treat you as an active threat again.');
  if (moving || input.attack) incident.surrenderSeconds = 0;
  if (input.noScriptSurrender && !moving && !input.attack && canSurrender(s, w)) {
    incident.surrenderSeconds = Math.min(T.surrenderSeconds, incident.surrenderSeconds + dt);
    ns.playerAction = { kind: 'surrender', since: s.time - incident.surrenderSeconds };
    s.foot.attackTimer = 0; s.foot.dodgeTimer = 0; s.combat.burstRemaining = 0; s.combat.burstWeapon = null;
    if (incident.surrenderSeconds >= T.surrenderSeconds) {
      releaseNoScriptHostage(s, h, true); s.combat.equipped = 'unarmed'; s.arsenal.equipped = 'unarmed';
      say(s, h, 'surrender', 'Hands up. Stay still while an officer approaches. Moving or attacking cancels surrender.'); commit(s, h, true);
    }
    return { ...input, moveX: 0, moveZ: 0, command: false, holdup: false, interact: false, attack: false, dodge: false, sprint: false,
      reload: false, equip: undefined, weaponSlot: undefined, weaponCycle: false };
  }
  if (incident.surrenderSeconds < T.surrenderSeconds) incident.surrenderSeconds = 0;
  if (pressed && !input.noScriptSurrender && input.command) {
    if (incident.hostage) { releaseNoScriptHostage(s, h); consumedCommand = true; }
    else { const target = nearbyHostage(s, w); if (target) { grab(s, target, w, h); consumedCommand = true; } }
  }
  if (incident.hostage) {
    const transition = incident.hostage.phase !== 'held';
    const scale = T.heldSpeed / 4.5 / Math.max(1, Math.hypot(input.moveX, input.moveZ));
    return { ...input, command: false, holdup: false, attack: false, dodge: false, sprint: false,
      moveX: transition ? 0 : input.moveX * scale, moveZ: transition ? 0 : input.moveZ * scale,
      reload: false, equip: undefined, weaponSlot: undefined, weaponCycle: false, sneak: false };
  }
  return { ...input, command: consumedCommand ? false : input.command, holdup: false };
}
export function noScriptInteractionPrompt(s: GameState, w: WorldDefinition): string | null {
  const active = s.noScript?.active; if (!active || s.recoveryTimer > 0) return null;
  if (active.hostage) return 'Release the hostage';
  if (active.surrenderSeconds >= T.surrenderSeconds) return 'Hands up · wait for the officer';
  const item = nearbyLoot(s, w); if (!item) return null;
  const venue = noScriptVenue(active.venueId)!;
  return item.kind === 'case' && recordFor(s, venue).items[item.id] === 'available'
    ? `Break display · ${item.name}` : `Take ${item.name} · $${item.value}`;
}
/** Release consumes USE, so the same press cannot also enter a vehicle. */
export function interactNoScript(s: GameState, w: WorldDefinition, h: NoScriptHooks): boolean {
  const ns = s.noScript, active = ns?.active; if (!ns || !active) return false;
  if (active.hostage) { releaseNoScriptHostage(s, h); return true; }
  if (active.surrenderSeconds > 0) return true;
  const venue = noScriptVenue(active.venueId)!, item = nearbyLoot(s, w);
  if (!item) return insideNoScriptVenue(venue, s.player);
  if (ns.playerAction && s.time - ns.playerAction.since < .32) return true;
  const record = recordFor(s, venue);
  s.player.heading = Math.atan2(item.position.x - s.player.x, s.player.z - item.position.z);
  if (item.kind === 'case' && record.items[item.id] === 'available') {
    record.items[item.id] = 'exposed'; ns.playerAction = { kind: 'break', since: s.time };
    say(s, h, 'glass', `${item.name} exposed. The noise carries.`, undefined, item.position); active.lastThreatAt = s.time;
  } else {
    record.items[item.id] = 'taken'; active.carried += item.value; active.carriers[activeProtagonist(s)] += item.value;
    ns.playerAction = { kind: 'collect', since: s.time };
    h.emit('mission', 'no_script_collected', { value: item.value, ref: item.id, ...item.position,
      text: `${item.name} collected. $${active.carried} carried; leave and lose any pursuit to keep it.` });
  }
  commit(s, h, true); return true;
}
function settle(s: GameState, outcome: NoScriptOutcome, h: NoScriptHooks): void {
  const ns = s.noScript, active = ns?.active, venue = noScriptVenue(active?.venueId); if (!ns || !active || !venue) return;
  const record = recordFor(s, venue);
  if (record.lastIncidentId !== active.id || record.outcome !== null || ns.history.some(receipt => receipt.id === active.id)) {
    ns.active = null; return; // Already settled or inconsistent: close it without paying twice.
  }
  const id = active.id, carried = active.carried;
  const value = outcome === 'escaped' ? Math.max(0, Math.min(carried, CASH_LIMIT - Math.floor(s.player.cash))) : 0;
  // Install the terminal guard before any save or presentation callback can re-enter.
  ns.active = null;
  const heldActor = active.hostage && actorFor(s, active.hostage.actorId);
  if (heldActor) { heldActor.path = []; heldActor.moving = false; heldActor.mode = heldActor.health <= 0 ? 'downed' : 'waiting'; }
  active.hostage = null;
  record.outcome = outcome; record.cooldownUntil = Math.max(record.cooldownUntil, s.time + venue.recoverySeconds);
  ns.history.push({ id, venueId: venue.id, outcome, value, at: s.time });
  if (ns.history.length > T.maxHistory) ns.history.splice(0, ns.history.length - T.maxHistory);
  for (const saved of record.actors) if (saved.health > 0) behavior(saved, 'recover', s.time);
  // Receipt and depleted goods are committed before a callback can see the cash.
  ns.playerAction = null; ns.threatActorId = null; ns.threatSeconds = 0;
  s.player.cash += value; s.checkpoint.cash = s.player.cash; commit(s, h, true);
  say(s, h, 'resolved', outcome === 'escaped' ? `$${value} secured. ${venue.name} is recovering.`
    : outcome === 'abandoned' ? `You walked away. ${venue.name} will need time to recover.`
    : `${outcome === 'surrendered' ? 'Surrender accepted' : outcome === 'arrested' ? 'Arrested' : outcome === 'defeated' ? 'Taken out' : 'Encounter interrupted'}. ${carried ? 'The carried goods are lost. ' : ''}The venue keeps its aftermath.`);
}
export function interruptNoScript(s: GameState, outcome: NoScriptOutcome, h: NoScriptHooks): void {
  if (outcome === 'arrested' && (s.noScript?.active?.surrenderSeconds ?? 0) >= T.surrenderSeconds) outcome = 'surrendered';
  settle(s, outcome, h);
}
function stepHeld(s: GameState, dt: number, w: WorldDefinition, h: NoScriptHooks): void {
  const ns = s.noScript!, incident = ns.active, held = incident?.hostage; if (!incident || !held) return;
  const actor = actorFor(s, held.actorId);
  if (!actor || actor.health < held.actorHealth || s.player.health < held.playerHealth || actor.reaction || actor.stunTimer > 0
    || s.player.vehicleId || s.player.swimming || hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, 'player', 'stun')
    || hasCombatStatus(s, held.actorId, 'burn') || hasCombatStatus(s, held.actorId, 'stun') || s.foot.dodgeTimer > 0) {
    releaseNoScriptHostage(s, h, true, true); return;
  }
  if (held.phase === 'releasing') {
    if (s.time - held.since >= T.releaseSeconds) releaseNoScriptHostage(s, h, true, true);
    return;
  }
  const old = ns.previousPlayer ?? { ...point(s.player), heading: s.player.heading };
  // Aim and movement set heading instantly; a held person swings at a bounded rate instead of orbiting through the lead.
  const turn = Math.atan2(Math.sin(s.player.heading - old.heading), Math.cos(s.player.heading - old.heading));
  const maxTurn = T.heldTurnRate * dt;
  if (Math.abs(turn) > maxTurn) s.player.heading = old.heading + Math.sign(turn) * maxTurn;
  const desired = heldPosition(s.player, s.player.heading);
  const canMove = clearFootSegment(actor, desired, w, .42) && clearFootSegment(s.player, desired, w, .2)
    && !s.vehicles.some(car => pointVehicleContact(desired, .48, car))
    && !s.peds.some(other => other !== actor && other.health > 0 && other.mode !== 'riding' && gap(other, desired) < .65);
  if (!canMove) {
    // Keep both bodies on their last valid footing. No through-wall attachment correction.
    s.player.x = old.x; s.player.z = old.z; s.player.heading = old.heading; s.player.moving = false;
    if (gap(s.player, actor) > 1.8) releaseNoScriptHostage(s, h, true, true);
    return;
  }
  const blend = held.phase === 'grabbing' ? Math.min(1, dt * 12) : 1;
  actor.x += (desired.x - actor.x) * blend; actor.z += (desired.z - actor.z) * blend;
  actor.heading = s.player.heading; actor.moving = s.player.moving; actor.mode = 'waiting'; actor.path = [];
  if (held.phase === 'grabbing' && s.time - held.since >= T.grabSeconds) { held.phase = 'held'; commit(s, h); }
}
function stepCast(s: GameState, input: GameInput, dt: number, w: WorldDefinition): void {
  const ns = stateFor(s);
  for (const venue of NO_SCRIPT_VENUES) {
    const record = ns.records[venue.id]; if (!record) continue;
    const incident = ns.active?.venueId === venue.id ? ns.active : null;
    for (const saved of record.actors) {
      const actor = actorFor(s, saved.id), definition = noScriptActorDefinition(saved.id)!; if (!actor) continue;
      if (actor.health <= 0) { behavior(saved, 'downed', s.time); actor.mode = 'downed'; continue; }
      if (incident?.hostage?.actorId === actor.id || actor.stunTimer > 0 || actor.reaction || hasCombatStatus(s, actor.id, 'stun')) continue;
      const aimed = !!incident && pointedAt(s, actor, input, w);
      if (aimed) incident!.lastThreatAt = s.time;
      if (saved.behavior === 'freeze' && s.time - saved.since > .45 + definition.courage * .6)
        behavior(saved, aimed || definition.role === 'staff' || definition.courage >= .3 ? 'surrender' : 'flee', s.time);
      if (saved.behavior === 'resist' && s.time - saved.since > 1.6)
        behavior(saved, aimed ? 'surrender' : 'flee', s.time);
      if (saved.behavior === 'surrender' && definition.role === 'customer' && !aimed && incident && s.time - incident.lastThreatAt > 3)
        behavior(saved, 'flee', s.time);
      if (['released', 'recover'].includes(saved.behavior) && s.time - saved.since > .4) behavior(saved, 'flee', s.time);
      if (saved.behavior === 'flee') {
        const leaving = actor.z < venue.entrance.z - .8;
        if (incident && incident.report !== 'reported' && !incident.witnessCall && !leaving && s.tick % 30 === 0) {
          const route = routeToPhone(actor, w);
          if (route) { incident.witnessCall = { actorId: actor.id, phone: route.phone, arrivedAt: -1 }; ns.revision++; }
        }
        const call = incident?.witnessCall?.actorId === actor.id ? incident.witnessCall : undefined;
        const goal = leaving ? venue.entrance : call?.phone ?? venue.escape;
        if (gap(actor, goal) > .8) {
          if (call) call.arrivedAt = -1;
          actor.mode = 'following'; walkTo(actor, goal, definition.role === 'staff' ? 2.7 : 3.8, dt, s, w, .6);
        } else {
          actor.mode = 'waiting'; actor.moving = false;
          if (call && call.arrivedAt < 0) { call.arrivedAt = s.time; ns.revision++; }
        }
      } else if (saved.behavior === 'ambient') {
        // Small authored browsing movement leaves counters and circulation clear.
        const target = definition.role === 'customer' ? { x: definition.position.x, z: definition.position.z + Math.sin((s.time + definition.courage * 8) / 8) * .65 } : definition.position;
        if (gap(actor, target) > .25) walkTo(actor, target, .85, dt, s, w, .2);
        else { actor.mode = 'waiting'; actor.moving = false; }
      } else {
        actor.mode = 'waiting'; actor.moving = false;
        if (incident && streetLineOfSight(s, actor, s.player, w)) actor.heading = Math.atan2(s.player.x - actor.x, actor.z - s.player.z);
      }
    }
  }
  syncNoScriptActors(s);
}
function observeEvents(s: GameState, w: WorldDefinition, h: NoScriptHooks): void {
  const ns = stateFor(s), events = s.events.filter(event => event.id > ns.lastEvent);
  ns.lastEvent = s.eventSerial;
  for (const event of events) {
    if (event.key.startsWith('no_script_')) continue;
    const shot = event.shot, impact = event.impact;
    const playerShot = shot?.instigatorId === 'player' || event.weaponFx?.kind === 'shot' && (!event.ref || event.ref === 'player');
    const playerHit = impact?.instigatorId === 'player' || !!s.player.vehicleId && impact?.instigatorId === s.player.vehicleId;
    const companionHit = !!s.partner?.lead && impact?.instigatorId === `partner-${s.partner.lead}`;
    if (!ns.active && (playerShot || playerHit && isNoScriptActor(impact!.targetId))) {
      const venue = venueAt(s); if (venue) start(s, venue, h, true);
    }
    const active = ns.active, venue = noScriptVenue(active?.venueId); if (!active || !venue) continue;
    if (playerShot || (playerHit || companionHit) && (impact?.damage ?? 0) > 0) {
      active.lastViolenceAt = s.time; active.lastThreatAt = s.time;
    }
    if (impact && (impact.targetId === active.hostage?.actorId || impact.targetId === 'player') && impact.damage > 0)
      releaseNoScriptHostage(s, h, true, true);
    const hits: Vec2[] = [];
    if (playerShot && shot) hits.push({ x: shot.toX, z: shot.toZ });
    if (playerShot && event.weaponFx?.traces) for (const trace of event.weaponFx.traces) if (trace.hit) hits.push(trace.to);
    if (playerHit && event.x !== undefined && event.z !== undefined) hits.push({ x: event.x, z: event.z });
    for (const item of venue.loot) {
      const record = recordFor(s, venue), phase = record.items[item.id];
      if (phase === 'taken' || phase === 'destroyed' || !hits.some(at => gap(at, item.position) <= 1.05)) continue;
      record.items[item.id] = item.kind === 'case' && phase === 'available' ? 'exposed' : 'destroyed';
      say(s, h, item.material === 'glass' ? 'glass' : 'prop_hit', record.items[item.id] === 'exposed'
        ? `${item.name} exposed.` : `${item.name} damaged beyond recovery.`, undefined, item.position);
      commit(s, h, true);
    }
  }
}
function report(s: GameState, w: WorldDefinition, h: NoScriptHooks): void {
  const active = s.noScript?.active, venue = noScriptVenue(active?.venueId);
  if (!active || !venue || active.report === 'reported' || s.time < active.reportAt) return;
  const staff = venue.occupants.find(actor => actor.role === 'staff'), staffActor = staff && actorFor(s, staff.id);
  const alarm = staffActor && staffActor.health > 0 && !staffActor.reaction && staffActor.stunTimer <= 0
    && active.hostage?.actorId !== staffActor.id && gap(staffActor, staff!.position) < 2;
  const call = active.witnessCall, caller = call && actorFor(s, call.actorId);
  if (call && (!caller || caller.health <= 0 || caller.stunTimer > 0 || caller.reaction || active.hostage?.actorId === caller.id))
    active.witnessCall = undefined;
  const phoneReport = call && active.witnessCall === call && caller && gap(caller, call.phone) <= .8
    && call.arrivedAt >= 0 && s.time - call.arrivedAt >= 11.4;
  if (!alarm && !phoneReport) return;
  active.report = 'reported';
  // Address and observed time come from the encounter. A delayed alarm does not learn the player's new vehicle or outfit.
  h.reportCrime(active.lastViolenceAt >= 0 ? 3 : 2, venue.reportPosition, active.startedAt, active.lastViolenceAt >= 0);
  say(s, h, 'reported', alarm ? `${venue.name} alarm received. Patrols are responding to the address.`
    : `A witness reached a telephone. Patrols are responding to ${venue.name}.`, 'POLICE DISPATCH', venue.reportPosition);
  commit(s, h, true);
}
/** After ordinary damage, police and contacts: the director cannot pay before an arrest lands. */
export function stepNoScript(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: NoScriptHooks): void {
  const ns = stateFor(s);
  observeEvents(s, w, h);
  if (s.recoveryTimer > 0 || s.player.health <= 0) {
    interruptNoScript(s, s.recoveryReason === 'arrested' ? 'arrested' : 'defeated', h); return;
  }
  stepHeld(s, dt, w, h); stepCast(s, input, dt, w); report(s, w, h);
  const active = ns.active, venue = noScriptVenue(active?.venueId); if (!active || !venue) return;
  if (!noScriptAvailable(s, true)) { interruptNoScript(s, 'interrupted', h); return; }
  const partner = partnerActor(s), partnerLead = s.partner?.lead;
  if (active.participants.length > 1 && (!partner || !partnerLead || !active.participants.includes(partnerLead))) {
    interruptNoScript(s, 'interrupted', h); return;
  }
  const participated = partner && partnerLead && active.participants.includes(partnerLead)
    && (active.carriers[partnerLead] > 0 || s.protagonists.switchedAt >= active.startedAt);
  if (participated && partner.health <= 0 && active.carriers[partnerLead] > 0) {
    // Fallen carrier's goods remain lost; switching cannot move their bag onto the other body.
    active.carried -= active.carriers[partnerLead]; active.carriers[partnerLead] = 0; commit(s, h, true);
    say(s, h, 'bag_lost', 'Your partner went down. Their carried goods are lost.');
  }
  const standoff = !!active.hostage && s.time - active.policeObservedAt <= T.policeMemorySeconds;
  const outside = gap(s.player, venue.center) > T.departureDistance
    && (!participated || partner.health <= 0 || gap(partner, venue.center) > T.departureDistance);
  const phase = standoff ? 'standoff' : outside || !insideNoScriptVenue(venue, s.player, 5) ? 'escape' : 'robbery';
  if (phase !== active.phase) { active.phase = phase; commit(s, h); }
  if (outside && !active.hostage) {
    if (active.outsideSince < 0) active.outsideSince = s.time;
    const known = active.report === 'reported' || s.wanted.phase !== 'clear' || !!s.disturbance.call;
    if (s.wanted.phase === 'clear' && !s.disturbance.call && s.time - active.outsideSince >= (known ? 1 : T.unreportedDepartureSeconds)) {
      settle(s, active.carried > 0 ? 'escaped' : 'abandoned', h); return;
    }
  } else active.outsideSince = -1;
  if (s.time - ns.lastCaptureAt >= 2) commit(s, h, false, s.time - (ns.lastPersistAt ?? 0) >= T.persistSeconds);
}
/** Restored attachments are released; goods, injuries and the report retain their receipt. */
export function restoreNoScript(s: GameState, w: WorldDefinition, h: NoScriptHooks): void {
  const ns = stateFor(s); ns.lastEvent = s.eventSerial; ns.nextCastAt = 0; ns.lastCaptureAt = ns.lastPersistAt = s.time;
  const active = ns.active;
  if (active) {
    const partner = partnerActor(s);
    if (active.participants.length > 1 && (!partner || !s.partner?.lead || !active.participants.includes(s.partner.lead))) {
      interruptNoScript(s, 'interrupted', h); streamCast(s, w); return;
    }
    const held = active.hostage;
    if (held) { const record = noScriptActorRecord(s, held.actorId); if (record && record.health > 0) behavior(record, 'released', s.time); }
    active.hostage = null; active.policeObservedAt = -1; active.surrenderSeconds = 0; active.nextDialogueAt = s.time + T.dialogueGap;
    active.phase = 'escape';
    const venue = noScriptVenue(active.venueId)!;
    const evidence = active.evidence;
    if (active.report === 'reported') h.reportCrime(active.lastViolenceAt >= 0 ? 3 : 2, venue.reportPosition, active.startedAt, active.lastViolenceAt >= 0);
    active.evidence = evidence; restoreNoScriptEvidence(s);
  }
  streamCast(s, w);
  if (active) commit(s, h);
}
export function noScriptStatus(s: GameState, w: WorldDefinition): NoScriptStatus | null {
  if (s.recoveryTimer > 0 || s.venue || s.safehouse.inside) return null;
  const ns = s.noScript, active = ns?.active, venue = noScriptVenue(active?.venueId) ?? venueAt(s);
  if (!venue || !active && (!noScriptAvailable(s) || s.player.vehicleId)) return null;
  const record = ns?.records[venue.id], legacyLock = s.holdups.records[`clothing:${venue.id}`]?.cooldownUntil ?? 0;
  const recovering = !active && (venueRecovering(record, s.time) || legacyLock > s.time);
  // An unarmed shopping visit is ordinary: no robbery card, and Q stays the companion shortcut.
  if (!active && !recovering && !gunDrawn(s)) return null;
  const hostage = active?.hostage ? noScriptActorDefinition(active.hostage.actorId) : undefined;
  const target = active ? nearbyHostage(s, w) : undefined;
  const surrendering = (active?.surrenderSeconds ?? 0) >= T.surrenderSeconds;
  return { venueId: venue.id, title: venue.name, phase: recovering ? 'recovering' : active?.phase ?? 'ready',
    detail: recovering ? 'Staff are recovering. The stock and damage remain until the shop reopens.'
      : !active ? 'An ordinary shop. Aim at an occupant or make a demand to start a confrontation.'
      : surrendering ? 'Stay still. An officer must approach to take you into custody. Move to withdraw your surrender.'
      : hostage ? active.phase === 'standoff' ? 'Police are containing the scene. Let them go or surrender.' : 'Move carefully. Release is available at any time.'
      : active.phase === 'escape' ? `${active.participants.length > 1 ? 'Leave with your partner' : 'Get clear of the shop'}${
        active.carried > 0 ? ' and lose any pursuit to secure the carried goods.' : ' and lose any pursuit to walk away.'}`
      : active.report === 'reported' ? 'Police are responding. Goods stay at risk until you get away.'
      : 'People are reacting. Take reachable valuables, let people go, or walk away.',
    carried: active?.carried ?? 0, interaction: active ? noScriptInteractionPrompt(s, w) : null,
    command: recovering || surrendering ? null : hostage ? 'Release hostage' : target ? `Hold ${noScriptActorDefinition(target.id)!.name}` : active ? null : 'Make a demand',
    canSurrender: !!active && (surrendering || canSurrender(s, w)),
    surrenderProgress: Math.min(1, (active?.surrenderSeconds ?? 0) / T.surrenderSeconds), hostageName: hostage?.name ?? null };
}
