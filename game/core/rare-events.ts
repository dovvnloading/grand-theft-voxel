import { RARE_EVENTS, rareDefinition } from '../rare-events';
import { maraRareAnchor } from '../rare-mara';
import { activeProtagonist } from '../protagonists';
import { isAmbition } from '../ambitions';
import { countyOpen } from '../bellwether';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { clearFootSegment } from './foot-navigation';
import { vehicleExitPositions, pointVehicleContact } from './vehicle-footprint';
import { startMaraRare, stepMaraRare, stepMaraRareWorld, suspendMaraRare, useMaraRare, maraRareView, maraRareEligible } from './rare-mara';
import { startCountyRare, stepCountyRare, useCountyRare, countyRareView, countyRareEligible } from './rare-county';
import { ambitionEligible, ambitionAnchor, ambitionView, ambitionAftercarePrompt, visitAmbitionAftercare,
  startAmbition, stepAmbition, useAmbition, suspendAmbition, ambitionBillSeen, ambitionContentNote, ambitionDue,
  ambitionMorningAfter, introduceAmbition } from './ambitions';
import { isLongId, rareDistance, rarePlayer, rareRecord, rareTargetAt } from '../rare-types';
import {
  announceLongOffer, declineLongOffer, interruptLong, isLong, longAftercarePrompt, longAnchor, longDepartureAnchor, longEligible,
  longInvitation, longOfferCue, longReady, longView, resumeLong, settleLongRecord, startLong, stepLong, stepLongWorld, suspendLong,
  useLong, visitLongAftercare, withdrawLong,
} from './long-events/director';
import type { RareDirectorHooks, RareHooks, RareId, RareRun, RareState, RareView } from '../rare-types';
import type { GameInput, GameState, NpcSnapshot, Objective, VehicleSnapshot, VehicleState, WorldDefinition } from './types';

export function createRareState(seed: number): RareState {
  const rng = (seed ^ 0x7a8b41d3) >>> 0;
  return { version: 2, rng, eligibleTime: 0, cooldown: 1200 + rng % 901, streak: 0,
    offer: null, offers: { mara: null, kian: null }, active: null, records: {}, wrecks: [], actors: [], vehicles: [], revision: 0 };
}
function roll(state: RareState): number {
  state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}
export function rareAvailable(s: GameState): boolean {
  // A hold-up demand or its unresolved report owns the foreground until pursuit or recovery resolves it.
  return !s.rare.active && !s.holdups?.active && !s.holdups?.pending && !s.yard && !s.night.active && !s.city.active && !s.safehouse.inside && !crimePlayerBusy(s)
    && (!s.palace || s.palace.phase === 'finished') && s.recoveryTimer <= 0 && s.player.health > 0 && s.wanted.phase === 'clear' && cityCanStart(s);
}
export function rareEligible(s: GameState, id: RareId): boolean {
  const event = rareDefinition(id);
  if (!event || event.owner !== activeProtagonist(s) || event.region === 'county' && !countyOpen(s)) return false;
  if (isAmbition(id)) return ambitionEligible(s, id);
  return event.long ? longEligible(s, id) : event.owner === 'mara' ? maraRareEligible(s, id) : countyRareEligible(s, id);
}
export function rareView(s: GameState, id: RareId): RareView {
  const run = s.rare.active?.id === id ? s.rare.active : null, record = s.rare.records[id];
  if (isAmbition(id)) return ambitionView(s, id, run, record);
  if (isLong(id)) return longView(s, id, run, record);
  return id[0] === 'M' ? maraRareView(s, id, run, record) : countyRareView(s, id, run, record);
}
export function rareAnchor(s: GameState, id: RareId) {
  const def = rareDefinition(id)!, record = s.rare.records[id];
  if (isAmbition(id)) return ambitionAnchor(s, id);
  if (def.long) return longAnchor(s, id);
  return def.owner === 'mara' ? maraRareAnchor(id, record?.episode ?? 0, rarePlayer(s), !!record?.completed) : def.at;
}
/** The notebook and renderer see discovered content only, for its owning protagonist. */
export function rareViews(s: GameState): RareView[] {
  const owner = activeProtagonist(s), at = rarePlayer(s);
  return RARE_EVENTS.filter(event => event.owner === owner && (s.rare.active?.id === event.id
    || s.rare.offer === event.id || s.rare.records[event.id]?.known))
    .map(event => rareView(s, event.id)).filter(view => rareViewNearby(s, view, at));
}
function rareViewNearby(s: GameState, view: RareView, at: { x: number; z: number }): boolean {
  return s.rare.active?.id === view.id || rareDistance(at, rareAnchor(s, view.id)) < rareDefinition(view.id)!.radius + 135
    || view.props.some(prop => rareDistance(at, prop) < 135)
    || s.peds.some(actor => actor.id.startsWith(`rare-${view.id.toLowerCase()}-`) && rareDistance(at, actor) < 135);
}
/** Consequences inhabit one world; only invitations and interaction targets belong to one lead. */
export function physicalRareViews(s: GameState): RareView[] {
  const owner = activeProtagonist(s), at = rarePlayer(s);
  return RARE_EVENTS.filter(event => {
    const prefix = `rare-${event.id.toLowerCase()}-`, record = s.rare.records[event.id];
    const physical = (record?.visits ?? 0) > 0 || s.peds.some(p => p.id.startsWith(prefix));
    return physical || event.owner === owner && record?.known || s.rare.active?.id === event.id;
  }).map(event => {
    const view = rareView(s, event.id);
    if (event.owner === owner) return view;
    return { ...view, targets: [], actors: view.actors?.filter(actor => s.peds.some(p => p.id === actor.id)) };
  }).filter(view => rareViewNearby(s, view, at));
}
function vehicleSnapshot(v: VehicleState): VehicleSnapshot {
  return { id: v.id, kind: v.kind, modelId: v.modelId, x: v.x, z: v.z, heading: v.heading, health: v.health,
    color: v.color, ...(v.damage ? { damage: structuredClone(v.damage) } : {}) };
}
export function snapshotRare(s: GameState, snapshot = vehicleSnapshot): RareState {
  const rare = structuredClone(s.rare);
  const ids = new Set(rare.active?.actors ?? []);
  rare.actors = s.peds.filter(p => p.id.startsWith('rare-') || ids.has(p.id)).map(p => ({
    id: p.id, role: p.role, x: p.x, z: p.z, heading: p.heading, health: p.health, mode: p.mode,
    awareness: p.awareness, attackCooldown: p.attackCooldown, actionTimer: p.actionTimer, stunTimer: p.stunTimer,
    searchTimer: p.searchTimer, damageCooldown: p.damageCooldown, patrolIndex: p.patrolIndex,
    lastKnown: { ...p.lastKnown }, vehicleId: p.vehicleId,
  }));
  const vehicles = new Set([...(rare.active?.vehicles ?? []), ...rare.vehicles.map(v => v.id)]);
  rare.vehicles = s.vehicles.filter(v => v.id.startsWith('rare-') || vehicles.has(v.id)).map(snapshot);
  return rare;
}
export function restoreRareActors(s: GameState): void {
  const ids = new Set(s.rare.actors.map(actor => actor.id));
  s.peds = s.peds.filter(p => !ids.has(p.id));
  s.peds.push(...s.rare.actors.map(p => ({ ...structuredClone(p), previous: { x: p.x, z: p.z, heading: p.heading },
    moving: false, path: [], pathIndex: 0, repathTimer: 0 })));
}
function commit(s: GameState, h: RareDirectorHooks): void {
  s.rare.revision++;
  const recovery = s.recoveryTimer; s.recoveryTimer = 0;
  h.capture(); s.recoveryTimer = recovery;
  h.emit('mission', 'rare_checkpoint');
}
function settle(s: GameState, h: RareDirectorHooks, outcome: string, payout = 0, followup = false, w?: WorldDefinition): void {
  const run = s.rare.active;
  if (!run) return;
  const def = rareDefinition(run.id)!, record = rareRecord(s.rare, run.id);
  if (w && run.id !== 'M05') for (const actor of s.peds.filter(p => run.actors.includes(p.id) && p.mode === 'riding' && p.health > 0)) {
    const car = s.vehicles.find(v => v.id === actor.vehicleId);
    const exit = car && vehicleExitPositions(car, 3, 4).find(at => clearFootSegment(car, at, w, .35)
      && s.vehicles.every(v => !pointVehicleContact(at, .6, v))
      && (s.player.vehicleId !== null || rareDistance(at, s.player) > 1.1)
      && s.peds.every(other => other === actor || other.health <= 0 || other.mode === 'riding' || rareDistance(at, other) > 1.1));
    if (exit) Object.assign(actor, exit, { mode: 'waiting', vehicleId: null, moving: false, path: [], pathIndex: 0,
      previous: { ...exit, heading: actor.heading } });
  }
  const amount = Math.max(0, Math.floor(payout));
  if (def.long) settleLongRecord(s, run, record, def, outcome, amount);
  else {
    record.flags = { ...run.flags }; record.values = { ...run.values }; record.text = { ...run.text };
    record.outcome = outcome; record.known = true; record.visits++;
    record.episode = Math.min(def.episodes, run.episode + 1);
    record.completed = !followup || record.episode >= def.episodes;
    record.nextAt = s.rare.eligibleTime + 180; record.leftSite = false;
    if (isAmbition(run.id)) {
      const departure = rarePlayer(s);
      record.values.ambitionDepartureX = departure.x; record.values.ambitionDepartureZ = departure.z;
      // A booking is another day. The paid work gets a day in the city before the next page.
      record.values.ambitionReadyAt = ambitionMorningAfter(s.time);
    }
  }
  // One receipt per visit, including zero-cash outcomes: a reload cannot pay twice.
  h.reward(`rare_pay_${run.id.toLowerCase()}_${run.episode}`, amount);
  for (const car of s.vehicles) car.workLights = false;
  s.rare.active = null; s.rare.offer = null; s.rare.offers[run.owner] = null;
  // Ambitions keep their own short appointments without postponing unrelated street encounters.
  // Only a long story's first settlement establishes the shared quiet interval.
  if (!isAmbition(run.id) && (!def.long || run.episode === 0)) s.rare.cooldown = Math.max(s.rare.cooldown, 1200 + roll(s.rare) * 900);
  // Only their paid work is a completed job. A family loss is not a career achievement.
  if (!isAmbition(run.id) || amount > 0) s.stats.completedJobs++;
  commit(s, h);
  h.emit('mission', 'rare_settled', { ref: run.id, text: outcome, value: amount });
}
function sceneHooks(s: GameState, h: RareDirectorHooks, w: WorldDefinition): RareHooks {
  return { ...h, capture: () => commit(s, h),
    finish: (outcome, payout, followup) => settle(s, h, outcome, payout, followup, w),
    fail: reason => settle(s, h, reason, 0, false, w),
  };
}
/** Leaving or recovering suspends the visit; only its authored ending can close an ambition. */
function pauseAmbition(s: GameState, run: RareRun, h: RareDirectorHooks): boolean {
  if (!suspendAmbition(s, run)) return false;
  s.rare.offer = run.id; s.rare.offers[run.owner] = run.id;
  commit(s, h);
  h.emit('mission', 'rare_notice', { ref: run.id, text: 'Pick this up when you are ready.' });
  return true;
}
function offeredRareAt(s: GameState, w: WorldDefinition) {
  const event = s.rare.offer ? rareDefinition(s.rare.offer) : undefined;
  return event && rareAvailable(s) && rareEligible(s, event.id) && !s.player.vehicleId
    && rareDistance(s.player, rareAnchor(s, event.id)) < 4.2 && clearFootSegment(s.player, rareAnchor(s, event.id), w, .12)
    ? event : undefined;
}
export function rareInteractionPrompt(s: GameState, w: WorldDefinition): string | null {
  const run = s.rare.active;
  if (run) return rareTargetAt(s, rareView(s, run.id))?.label ?? null;
  const event = offeredRareAt(s, w);
  const record = event && s.rare.records[event.id];
  const invitation = event && isAmbition(event.id) ? record?.flags.ambitionPaused ? 'Resume this visit'
    : record && record.episode > 0 ? 'Continue this ambition' : event.invitation
    : event?.long ? longInvitation(s, event.id) : event?.owner === 'mara' && record && (record.episode > 0 || record.flags.modelPaused)
    ? rareView(s, event.id).phase : event?.invitation;
  if (event) return `${invitation}${ambitionContentNote(s, event.id) ? ' (content note: suicide)' : ''} · ${event.title}`;
  const memory = rareAvailable(s) ? ambitionAftercarePrompt(s) : null;
  if (memory) return `Look at keepsake · ${rareDefinition(memory)!.title}`;
  const aftercare = !s.rare.offer && rareAvailable(s) ? longAftercarePrompt(s) : null;
  if (aftercare) return `Look in · ${rareDefinition(aftercare)!.title}`;
  return null;
}
export function interactRare(s: GameState, w: WorldDefinition, h: RareDirectorHooks): boolean {
  if (s.rare.active) {
    const run = s.rare.active, target = rareTargetAt(s, rareView(s, run.id));
    if (!target || !clearFootSegment(rarePlayer(s), target, w, .1)) return false;
    if (isAmbition(run.id)) return useAmbition(s, run, target.id, w, sceneHooks(s, h, w));
    else if (isLong(run.id)) useLong(s, run, target.id, w, sceneHooks(s, h, w));
    else if (run.owner === 'mara') useMaraRare(s, run, target.id, w, sceneHooks(s, h, w));
    else useCountyRare(s, run, target.id, w, sceneHooks(s, h, w));
    commit(s, h); return true;
  }
  if (!rareInteractionPrompt(s, w)) return false;
  const def = offeredRareAt(s, w);
  if (!def) {
    const memory = ambitionAftercarePrompt(s);
    if (memory) return visitAmbitionAftercare(s, memory, { ...h, capture: () => commit(s, h) });
    const aftercare = longAftercarePrompt(s);
    return !!aftercare && visitLongAftercare(s, aftercare, h);
  }
  const record = rareRecord(s.rare, def.id);
  if (def.long && record.long?.suspended) {
    if (s.retaliation?.stage === 'done') s.retaliation.handedBack = true;
    record.known = true;
    const resumed = resumeLong(s, def.id, w, sceneHooks(s, h, w));
    commit(s, h);
    return resumed || true;
  }
  const run: RareRun = { id: def.id, owner: def.owner, episode: record.episode, stage: 0, elapsed: 0, stageTime: 0,
    progress: 0, origin: { ...rareAnchor(s, def.id) }, actors: [], vehicles: [], flags: { ...record.flags }, values: { ...record.values }, text: { ...record.text } };
  if (s.retaliation?.stage === 'done') s.retaliation.handedBack = true;
  s.protagonists.active = def.owner;
  s.rare.active = run; s.rare.offer = null; s.rare.offers[def.owner] = null;
  record.known = true;
  const hooks = sceneHooks(s, h, w);
  const existingActors = new Set(s.peds.map(actor => actor.id)), existingVehicles = new Set(s.vehicles.map(car => car.id));
  hooks.fail = reason => {
    // A blocked setup is still an invitation, not a story outcome or a forfeited reward.
    s.peds = s.peds.filter(actor => existingActors.has(actor.id));
    s.vehicles = s.vehicles.filter(car => existingVehicles.has(car.id));
    s.rare.active = null; s.rare.offer = def.id; s.rare.offers[def.owner] = def.id;
    commit(s, h); h.emit('mission', 'rare_notice', { ref: def.id, text: reason });
  };
  if (isAmbition(run.id)) startAmbition(s, run, w, hooks);
  else if (def.long) startLong(s, run, w, hooks);
  else if (run.owner === 'mara') startMaraRare(s, run, w, hooks); else startCountyRare(s, run, w, hooks);
  commit(s, h);
  if (s.rare.active) h.emit('mission', 'rare_started', { ref: def.id, text: def.title });
  return true;
}
/** 'pause' keeps a long chapter for later when its stage allows; 'leave' commits the authored withdrawal. */
export function leaveRareActivity(s: GameState, w: WorldDefinition, h: RareDirectorHooks, mode: 'pause' | 'leave' = 'leave'): boolean {
  const run = s.rare.active;
  if (!run) return false;
  if (isAmbition(run.id)) return pauseAmbition(s, run, h);
  if (isLong(run.id)) {
    if (mode === 'pause') return suspendLong(s, run, w, sceneHooks(s, h, w));
    withdrawLong(s, run, w, sceneHooks(s, h, w));
    return true;
  }
  if (run.owner === 'mara' && suspendMaraRare(s, run, h)) return true;
  run.flags.left = true;
  // A committed choice remains the outcome. Leaving never resurrects a casualty or returns money.
  settle(s, h, run.text.outcome || run.text.committedOutcome || 'You left. The people here carried on without you.', 0, false, w);
  return true;
}
export function rareObjective(s: GameState): Objective | null {
  const run = s.rare.active;
  if (!run) return null;
  const view = rareView(s, run.id), at = rarePlayer(s);
  const next = [...view.targets].sort((a, b) => rareDistance(at, a) - rareDistance(at, b))[0];
  // A suspended exchange has no use target, but still needs a route back to its microphone or phone.
  const conversation = !next && isAmbition(run.id) ? rareAnchor(s, run.id) : null;
  return { chapter: isLongId(run.id) ? run.id : undefined, title: view.title, detail: view.phase + (view.pressure ? ` ${view.pressure}` : ''),
    target: next ? { x: next.x, z: next.z } : conversation,
    label: next?.label ?? (conversation ? 'CONVERSATION' : 'ACTIVITY IN PROGRESS'), progress: view.progress };
}
export function stepRareDirector(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: RareDirectorHooks): void {
  const state = s.rare, run = state.active;
  // Background staging shares the free-roam checkpoint boundary. Never replace a story's recovery pose.
  if (rareAvailable(s)) stepMaraRareWorld(s, w, { ...h, capture: () => commit(s, h) });
  stepLongWorld(s, w, h);
  if (run) {
    run.elapsed += dt; run.stageTime += dt;
    if (s.player.health <= 0 || s.recoveryTimer > 0) {
      if (isAmbition(run.id)) pauseAmbition(s, run, h);
      else if (isLong(run.id)) interruptLong(s, run, w, sceneHooks(s, h, w));
      else settle(s, h, 'The encounter ended when you were taken out.', 0, false, w);
      return;
    }
    if (isAmbition(run.id)) stepAmbition(s, run, input, w, dt, sceneHooks(s, h, w));
    else if (isLong(run.id)) stepLong(s, run, input, dt, w, sceneHooks(s, h, w));
    else if (run.owner === 'mara') stepMaraRare(s, run, input, dt, w, sceneHooks(s, h, w));
    else stepCountyRare(s, run, input, dt, w, sceneHooks(s, h, w));
    if (s.rare.active && Math.floor(run.elapsed / 8) !== Math.floor((run.elapsed - dt) / 8)) commit(s, h);
    return;
  }
  const owner = activeProtagonist(s);
  state.offer = state.offers[owner];
  if (!rareAvailable(s)) return;
  state.eligibleTime += dt; state.cooldown = Math.max(0, state.cooldown - dt);
  if (Math.floor(state.eligibleTime / 30) !== Math.floor((state.eligibleTime - dt) / 30)) commit(s, h);
  const at = rarePlayer(s);
  for (const event of RARE_EVENTS) {
    const record = state.records[event.id];
    const departure = isAmbition(event.id) && record?.values.ambitionDepartureX !== undefined && record.values.ambitionDepartureZ !== undefined
      ? { x: record.values.ambitionDepartureX, z: record.values.ambitionDepartureZ }
      : event.long ? longDepartureAnchor(s, event.id) : rareAnchor(s, event.id);
    if (record && !record.leftSite && rareDistance(at, departure) > Math.max(65, event.radius + 30)) record.leftSite = true;
  }
  // Ambitions are never announced on the street. Eligibility notes a later city morning, and the
  // pager introduces each story in an ordinary slot (ambitionNextPage).
  for (const event of RARE_EVENTS) if (isAmbition(event.id) && !state.records[event.id]?.known && rareEligible(s, event.id)) introduceAmbition(s, event.id);
  const bill = ambitionBillSeen(s);
  if (bill) { commit(s, h); h.emit('mission', 'ambition_bill', { ref: 'M14', text: bill }); }
  if (state.offer) {
    const event = rareDefinition(state.offer)!;
    if (rareEligible(s, event.id) && rareDistance(at, rareAnchor(s, event.id)) < event.radius + 65) return;
    // Leaving an invitation never consumes the story. Its discovered visit can be picked up on return.
    if (event.long) declineLongOffer(s, event.id, h);
    state.offers[owner] = null; state.offer = null; commit(s, h);
  }
  // Follow-ups are promised appointments: no second rarity lottery after the first visit.
  // Ready appointments are ranked by how long they have waited, never by catalog order, and an
  // original encounter is offered after two consecutive long-event invitations kept it waiting.
  const ready = RARE_EVENTS.map((event, index) => ({ event, index, record: state.records[event.id] })).filter(({ event, record }) =>
    record?.known && !record.completed && (event.long ? longReady(s, event.id) : isAmbition(event.id) ? ambitionDue(s, record)
      : record.episode === 0 || record.leftSite && state.eligibleTime >= record.nextAt)
      && rareEligible(s, event.id) && rareDistance(at, rareAnchor(s, event.id)) < event.radius)
    .sort((a, b) => (a.event.long ? a.record!.long?.readyAt ?? 0 : a.record!.nextAt) - (b.event.long ? b.record!.long?.readyAt ?? 0 : b.record!.nextAt) || a.index - b.index);
  const waitingOriginal = ready.find(entry => !entry.event.long);
  const chosen = state.streak >= 2 && waitingOriginal ? waitingOriginal : ready[0];
  if (chosen && waitingOriginal) state.streak = chosen.event.long ? state.streak + 1 : 0;
  const followup = chosen?.event;
  const candidates = state.cooldown <= 0 ? RARE_EVENTS.filter(event => !isAmbition(event.id) && !state.records[event.id]?.known
    && rareEligible(s, event.id) && rareDistance(at, rareAnchor(s, event.id)) < event.radius
    && clearFootSegment(rareAnchor(s, event.id), rareAnchor(s, event.id), w)) : [];
  const event = followup ?? (candidates.length ? candidates[Math.floor(roll(state) * candidates.length)] : undefined);
  if (!event) return;
  state.offer = event.id; state.offers[owner] = event.id; rareRecord(state, event.id).known = true;
  if (!isAmbition(event.id) && (!event.long || !followup)) state.cooldown = Math.max(720, state.cooldown);
  commit(s, h);
  const anchor = rareAnchor(s, event.id);
  const invitation = isAmbition(event.id) ? rareView(s, event.id).phase : event.long ? longOfferCue(s, event.id) : event.cue;
  h.emit('mission', 'rare_offer', { ref: event.id, text: invitation, x: anchor.x, z: anchor.z });
  if (event.long) announceLongOffer(s, event.id, h);
}

/** Vehicle provenance is recorded only after the controlling character actually damages it. */
export function rememberRareWreck(s: GameState, car: VehicleState): void {
  const owner = activeProtagonist(s);
  if (car.role === 'mission' || car.health >= 85 || car.id.startsWith('rare-') || car.id === 'starter' || car.id === 'crown'
    || car.workshop || s.workshop.cars.some(owned => owned.id === car.id) || s.lottery.ownedCars.includes(car.id)
    || s.safehouse.garage?.id === car.id || s.protagonists.poses[owner === 'mara' ? 'kian' : 'mara'].vehicleId === car.id) return;
  const damage = s.rare.records.M04?.text[`damage-${car.id}`];
  if (damage !== owner) return;
  s.rare.wrecks = s.rare.wrecks.filter(v => v.id !== car.id);
  s.rare.wrecks.push({ ...vehicleSnapshot(car), owner, abandonedAt: s.time, radio: '' });
  s.rare.wrecks = s.rare.wrecks.slice(-6); s.rare.revision++;
}
export function recordRareVehicleDamage(s: GameState, car: VehicleState): void {
  if (car.id !== s.player.vehicleId || car.workshop || s.workshop.cars.some(owned => owned.id === car.id)) return;
  const memory = rareRecord(s.rare, 'M04');
  memory.text[`damage-${car.id}`] = activeProtagonist(s);
  const keys = Object.keys(memory.text).filter(key => key.startsWith('damage-'));
  for (const key of keys.slice(0, Math.max(0, keys.length - 12))) delete memory.text[key];
}
