import { RAMPAGES, RAMPAGE_LIMIT, RAMPAGE_RADIUS, RAMPAGE_RETURN_SECONDS, RAMPAGE_COMBO_WINDOW,
  RAMPAGE_OFFER_SECONDS, RAMPAGE_OFFER_COUNT, rampageDefinition, rampageLocation } from '../rampage-content';
import type { RampageDefinition, RampageHooks, RampageMetric, RampageOffer, RampageProgress, RampageResult, RampageRun, RampageState, RampageView } from '../rampage-types';
import { WEAPONS } from '../weapon-catalog';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { createActor, walkTo } from './actors';
import { fight, setFightingStyle } from './night-combat';
import { applyPlayerDamage, hasCombatStatus, rayActor, traceShot } from './combat';
import { clearCombatTactics, stepCombatTactics } from './combat-tactics';
import { incomingFireHeights, playerCombatTarget } from './cover';
import { clearFootSegment } from './foot-navigation';
import { hearOpponent, searchWaypoint, seeOpponent, seesOpponent } from './enemy-attention';
import { hearsAt } from './street-senses';
import { impactStreetProp } from './street-damage';
import { distanceToVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import type { GameEvent, GameState, NpcState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

const ACTOR_PREFIX = 'incident-rampage-';
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const position = (s: GameState): Vec2 => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const emptyRecord = () => ({ starts: 0, wins: 0, bestStreak: 0, bestTime: 0, bestScore: 0 });
const roll = (r: RampageState) => { r.rng = (Math.imul(r.rng, 1664525) + 1013904223) >>> 0; return r.rng / 4294967296; };

export function createRampage(seed: number): RampageState {
  return { version: 1, rng: ((seed >>> 0) ^ 0x72a4ce19) >>> 0, eligibleTime: 0, cooldown: 2,
    serial: 0, offerSerial: 0, known: [], lastOffered: [], records: {}, starts: 0, wins: 0,
    totalEarned: 0, bestStreak: 0, lastResult: null, entry: null, offers: [], active: null, resultUntil: 0 };
}
export function snapshotRampage(r: RampageProgress): RampageProgress {
  return { version: 1, rng: r.rng, eligibleTime: r.eligibleTime, cooldown: r.cooldown, serial: r.serial,
    offerSerial: r.offerSerial, known: [...r.known], lastOffered: [...r.lastOffered], records: structuredClone(r.records),
    starts: r.starts, wins: r.wins, totalEarned: r.totalEarned, bestStreak: r.bestStreak,
    lastResult: r.lastResult ? { ...r.lastResult } : null, entry: r.entry ? { ...r.entry } : null };
}
export function restoreRampage(progress: RampageProgress | undefined, seed: number): RampageState {
  const r = { ...createRampage(seed), ...(progress ? snapshotRampage(progress) : {}) };
  if (r.entry) {
    const def = rampageDefinition(r.entry.rampageId)!;
    r.lastResult = { ...r.entry, title: def.title, outcome: 'interrupted', reason: 'The contract ended when you left. No payout. Your own equipment is safe.',
      kills: 0, bestStreak: 0, score: 0, payout: 0, bonus: 0, time: 0 };
    r.entry = null; r.cooldown = Math.max(r.cooldown, 30);
  }
  return r;
}

export function rampageAvailable(s: GameState): boolean {
  return !!s.rampage && !s.rampage.active && s.rampage.serial < RAMPAGE_LIMIT && s.player.health > 0 && s.recoveryTimer <= 0
    && !s.city.active && !s.safehouse.inside && !s.venue && !s.yard && !s.player.swimming
    && !s.holdups.active && !s.holdups.pending && !crimePlayerBusy(s)
    && !(s.palace && s.palace.phase !== 'finished') && !s.crownAccess?.ticket
    && !(s.highWater && s.highWater.beat !== 'done')
    && !s.regional?.stormPrep?.active && !s.regional?.storm && !s.regional?.finale
    && cityCanStart(s);
}
export function nearestRampage(s: GameState): RampageOffer | null {
  if (!rampageAvailable(s)) return null;
  return s.rampage.offers.filter(offer => offer.expires > s.rampage.eligibleTime)
    .sort((a, b) => distance(position(s), rampageLocation(a.locationId)!.position) - distance(position(s), rampageLocation(b.locationId)!.position))[0] ?? null;
}
function contact(s: GameState, w: WorldDefinition): RampageOffer | null {
  if (s.player.vehicleId || !rampageAvailable(s)) return null;
  const offer = nearestRampage(s), location = offer && rampageLocation(offer.locationId);
  return offer && location && distance(s.player, location.position) <= 4.2 && clearFootSegment(s.player, location.position, w, .12) ? offer : null;
}
export function rampagePrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.rampage?.active) return null;
  const offer = contact(s, w), def = offer && rampageDefinition(offer.rampageId);
  return def ? `Start Rampage · ${def.title} · $${def.payout.toLocaleString('en-US')}` : null;
}

function loanWeapon(s: GameState, def: RampageDefinition): RampageRun['loan'] {
  const ammo = s.combat.ammo[def.weapon];
  const loan = { weapon: def.weapon, owned: s.combat.owned.includes(def.weapon), wasStowed: s.safehouse.stowed.includes(def.weapon), magazine: ammo.magazine, reserve: ammo.reserve,
    equipped: s.combat.equipped, legacyEquipped: s.arsenal.equipped };
  if (!loan.owned) s.combat.owned.push(def.weapon);
  s.safehouse.stowed = s.safehouse.stowed.filter(id => id !== def.weapon);
  ammo.magazine = WEAPONS[def.weapon].magazineSize;
  ammo.reserve = def.weapon === 'automatic' ? 300 : def.weapon === 'scattergun' ? 60 : 80;
  s.combat.equipped = def.weapon; s.arsenal.equipped = 'unarmed';
  s.combat.reloadTimer = 0; s.combat.reloadWeapon = null; s.combat.burstRemaining = 0; s.combat.burstWeapon = null;
  s.combat.cooldown = .2; s.combat.attackHeld = true;
  return loan;
}
function returnWeapon(s: GameState, run: RampageRun): void {
  const loan = run.loan;
  s.combat.ammo[loan.weapon] = { magazine: loan.magazine, reserve: loan.reserve };
  if (!loan.owned) s.combat.owned = s.combat.owned.filter(id => id !== loan.weapon);
  if (loan.wasStowed && !s.safehouse.stowed.includes(loan.weapon)) s.safehouse.stowed.push(loan.weapon);
  s.combat.equipped = loan.equipped; s.arsenal.equipped = loan.legacyEquipped;
  s.combat.reloadTimer = 0; s.combat.reloadWeapon = null; s.combat.burstRemaining = 0; s.combat.burstWeapon = null;
  s.combat.cooldown = .25; s.combat.attackHeld = true;
}
function removeCast(s: GameState, run: RampageRun): void {
  for (const id of run.actorIds) {
    if (s.street.history.people[id]) { delete s.street.history.people[id]; s.street.revision++; }
    delete s.street.history.lives[id];
  }
  s.peds = s.peds.filter(actor => !run.actorIds.includes(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !run.actorIds.includes(status.targetId) && !run.vehicleIds.includes(status.targetId));
  // Marked uninsured cars are transient set dressing, never personal ownership.
  s.vehicles = s.vehicles.filter(car => !run.vehicleIds.includes(car.id));
}
export function interactRampage(s: GameState, w: WorldDefinition, h: RampageHooks): boolean {
  const offer = contact(s, w), def = offer && rampageDefinition(offer.rampageId);
  if (!offer || !def) return false;
  h.capture();
  const r = s.rampage, serial = ++r.serial;
  r.starts++; (r.records[def.id] ??= emptyRecord()).starts++;
  if (!r.known.includes(def.id)) r.known.push(def.id);
  r.entry = { rampageId: def.id, locationId: offer.locationId, serial };
  r.active = { ...r.entry, phase: 'countdown', countdown: 3, elapsed: 0, startedAt: 0, kills: 0, streak: 0, bestStreak: 0,
    combo: 0, comboTime: 0, lastKillAt: -1e9, wrecks: 0, survived: 0, wave: 0, waveKills: 0, waveDelay: 0, outsideTime: 0,
    score: 0, actorIds: [], vehicleIds: [], credited: [], spawnSerial: 0, spawnTimer: 0, spawnBlocked: 0,
    playerCars: [], vehicleCauses: {}, lastShotWeapon: null, lastShotTick: -1, fatal: false, loan: loanWeapon(s, def) };
  r.offers = r.offers.filter(item => item.id !== offer.id); r.resultUntil = 0;
  h.capture();
  h.emit('mission', 'rampage_started', { ref: def.id, text: `${def.title} · ${def.briefing}` });
  return true;
}

function settle(s: GameState, h: RampageHooks, outcome: RampageResult['outcome'], reason: string): void {
  const r = s.rampage, run = r.active, def = run && rampageDefinition(run.rampageId);
  if (!run || !def) return;
  // A fatal hit wins even if the final required kill landed in the same frame.
  if (outcome === 'complete' && (run.fatal || s.player.health <= 0 || s.recoveryTimer > 0)) {
    outcome = 'failed'; reason = 'You went down before the contract could settle. No payout.';
  }
  const bonus = outcome === 'complete' && s.player.health >= 50 && run.elapsed <= def.timeLimit * .75 ? def.bonus : 0;
  let payout = 0;
  if (outcome === 'complete' && h.reward(`rampage_pay_${run.serial}`, def.payout + bonus)) {
    payout = def.payout + bonus; r.wins++; r.totalEarned += payout; s.stats.completedJobs++;
    const record = r.records[def.id]; record.wins++;
    record.bestTime = record.bestTime > 0 ? Math.min(record.bestTime, run.elapsed) : run.elapsed;
  }
  const record = r.records[def.id];
  record.bestStreak = Math.max(record.bestStreak, run.bestStreak); record.bestScore = Math.max(record.bestScore, run.score);
  r.bestStreak = Math.max(r.bestStreak, run.bestStreak);
  r.lastResult = { rampageId: def.id, locationId: run.locationId, serial: run.serial, title: def.title, outcome, reason,
    kills: run.kills, bestStreak: run.bestStreak, score: run.score, payout, bonus: payout ? bonus : 0, time: run.elapsed };
  returnWeapon(s, run); removeCast(s, run);
  r.active = null; r.entry = null; r.resultUntil = s.time + 12; r.cooldown = outcome === 'complete' ? 35 : 22;
  if (outcome === 'complete') h.clearHeat();
  h.capture(outcome !== 'complete');
  h.emit('mission', outcome === 'complete' ? 'rampage_completed' : outcome === 'abandoned' ? 'rampage_abandoned' : 'rampage_failed', {
    ref: def.id, value: payout, text: outcome === 'complete' ? `${def.title} · $${payout.toLocaleString('en-US')} paid. Wanted record burned.` : `${def.title} · ${reason}`,
  });
}
export function abortRampage(s: GameState, h: RampageHooks, reason = 'You walked away. No payout. The heat stays.'): boolean {
  if (!s.rampage?.active) return false;
  settle(s, h, s.player.health <= 0 || s.recoveryTimer > 0 ? 'failed' : 'abandoned', reason); return true;
}

/** Observe authoritative receipts only. Never settle from inside an impact callback. */
export function rampageImpact(s: GameState, event: GameEvent): void {
  const run = s.rampage?.active;
  if (!run) return;
  if (event.impact?.targetKind === 'player' && event.impact.fatal) run.fatal = true;
  if (run.phase !== 'active' || run.fatal) return;
  const def = rampageDefinition(run.rampageId)!;
  if (s.time - run.startedAt > def.timeLimit) return;
  if (event.shot?.instigatorId === 'player') { run.lastShotWeapon = event.shot.weapon; run.lastShotTick = s.tick; }
  const hit = event.impact;
  if (!hit || hit.damage <= 0) return;
  const source = hit.instigatorId;
  const direct = source === 'player' || !!source && (source === s.player.vehicleId || hit.source === 'vehicle' && run.playerCars.includes(source));
  const chain = (hit.source === 'explosion' || hit.source === 'fire') && !!source && run.vehicleCauses[source]?.player === true && s.time - run.vehicleCauses[source].at <= 35;
  const byPlayer = direct || chain;
  if (hit.targetKind === 'vehicle') {
    if (hit.source !== 'fire') run.vehicleCauses[hit.targetId] = { player: byPlayer, at: s.time };
    const victim = s.vehicles.find(car => car.id === hit.targetId), zone = rampageLocation(run.locationId)!.position;
    if (byPlayer && hit.fatal && victim && distance(victim, zone) <= RAMPAGE_RADIUS && distance(position(s), zone) <= RAMPAGE_RADIUS
      && run.vehicleIds.includes(hit.targetId) && !run.credited.includes(hit.targetId)) {
      run.credited.push(hit.targetId); run.wrecks++; run.score += 250;
    }
    return;
  }
  if (!byPlayer || hit.targetKind !== 'npc' || !hit.fatal || run.credited.includes(hit.targetId)) return;
  const actor = s.peds.find(item => item.id === hit.targetId);
  const own = run.actorIds.includes(hit.targetId);
  if (!own && !(actor?.role === 'officer' && !!actor.pursuit?.carId)) return;
  const location = rampageLocation(run.locationId)!;
  if (!actor || distance(actor, location.position) > RAMPAGE_RADIUS || distance(position(s), location.position) > RAMPAGE_RADIUS) return;
  if (def.mode === 'shotgun' && (s.player.vehicleId || hit.source !== 'firearm' || source !== 'player'
    || run.lastShotWeapon !== def.weapon || run.lastShotTick !== s.tick)) return;
  run.credited.push(hit.targetId); run.kills++; run.streak++; run.bestStreak = Math.max(run.bestStreak, run.streak);
  run.combo = s.time - run.lastKillAt <= RAMPAGE_COMBO_WINDOW ? run.combo + 1 : 1;
  run.lastKillAt = s.time; run.comboTime = RAMPAGE_COMBO_WINDOW;
  run.score += 100 * Math.min(4, 1 + Math.floor((run.combo - 1) / 3));
  if (def.mode === 'waves' && own) run.waveKills++;
}

interface FighterPresentation { color: number; maxHealth: number; weapon?: 'service-pistol' }
interface FighterBrain extends FighterPresentation {
  heavy: boolean;
  attack: { kind: 'shot' | 'vehicle'; targetId: string; heading: number } | null;
}
const cast = new WeakMap<NpcState, FighterBrain>();
export function rampageActor(s: GameState, id: string): FighterPresentation | undefined {
  if (!s.rampage?.active?.actorIds.includes(id)) return;
  const actor = s.peds.find(item => item.id === id); return actor && cast.get(actor);
}
function spawnActor(s: GameState, run: RampageRun, def: RampageDefinition, w: WorldDefinition): boolean {
  if (run.spawnSerial >= 160 || s.peds.length >= 110) return false;
  const center = rampageLocation(run.locationId)!.position, at = position(s);
  for (let attempt = 0; attempt < 36; attempt++) {
    const angle = (attempt / 36 + (run.spawnSerial % 7) / 7) * Math.PI * 2;
    const radius = 17 + (attempt % 3) * 7;
    const p = { x: center.x + Math.sin(angle) * radius, z: center.z + Math.cos(angle) * radius };
    if (distance(p, at) < 13 || !clearFootSegment(p, center, w, .4)
      || s.vehicles.some(car => pointVehicleContact(p, 1.1, car))
      || s.peds.some(actor => actor.health > 0 && distance(actor, p) < 2.2)) continue;
    const id = `${ACTOR_PREFIX}${run.serial}-${++run.spawnSerial}`, gun = run.spawnSerial % 3 === 0;
    const actor = createActor(id, 'incident-hostile', p, Math.atan2(at.x - p.x, p.z - at.z));
    actor.health = def.mode === 'waves' ? 55 + run.wave * 8 : def.mode === 'shotgun' ? 58 : 62;
    actor.mode = 'chase'; actor.attackCooldown = 1.5; actor.awareness = 1;
    // Crews know the contract street; only sight or noise reveals a hidden player.
    hearOpponent(actor, center, s.time, 'call');
    const heavy = !gun && run.spawnSerial % 4 === 0;
    if (!gun) setFightingStyle(actor, heavy ? 'bruiser' : 'quick');
    cast.set(actor, { color: def.accent, maxHealth: actor.health, heavy, attack: null, ...(gun ? { weapon: 'service-pistol' as const } : {}) });
    s.peds.push(actor); run.actorIds.push(id);
    // Old corpses leave only after the next wave arrives; the living cap stays small.
    const bodies = s.peds.filter(item => run.actorIds.includes(item.id) && item.health <= 0);
    if (bodies.length > 16) s.peds = s.peds.filter(item => item !== bodies[0]);
    return true;
  }
  return false;
}
function spawnFleet(s: GameState, run: RampageRun, def: RampageDefinition, h: RampageHooks): boolean {
  const center = rampageLocation(run.locationId)!.position;
  const viable = () => run.vehicleIds.filter(id => run.credited.includes(id) || s.vehicles.some(car => car.id === id && car.health > 0)).length;
  while (viable() < def.wrecks) {
    const slot = run.vehicleIds.length;
    if (slot >= 16) return false;
    let created = false;
    for (const dz of [-22, 22, -36, 36, -50, 50]) for (const dx of [-1.5, -9.5, 0]) {
      if (created) break;
      const p = { x: center.x + dx, z: center.z + dz };
      if (distance(p, position(s)) < 12 || s.vehicles.some(car => distance(car, p) < 7)) continue;
      const car = h.spawn({ id: `rampage-${run.serial}-car-${slot}`, modelId: 'vesper-fleetline', position: p, heading: dz < 0 ? Math.PI : 0 });
      if (!car) continue;
      car.color = def.accent; car.health = 55; car.driver = null; car.role = 'mission'; car.workLights = true;
      run.vehicleIds.push(car.id); created = true;
    }
    if (!created) return false;
  }
  return true;
}
function cancelAttack(actor: NpcState, brain: FighterBrain): void {
  brain.attack = null;
  if (actor.mode === 'windup') { actor.mode = 'chase'; actor.actionTimer = 0; }
}
function canAct(s: GameState, actor: NpcState, brain: FighterBrain): boolean {
  if (actor.health <= 0 || ['downed', 'safe', 'riding', 'retreat'].includes(actor.mode)
    || actor.stunTimer > 0 || hasCombatStatus(s, actor.id, 'stun')) {
    cancelAttack(actor, brain); return false;
  }
  // Damage reactions replace the windup. Staggering cannot discharge an old committed shot.
  if (brain.attack && actor.mode !== 'windup') brain.attack = null;
  return true;
}
function searchForPlayer(s: GameState, actor: NpcState, dt: number, w: WorldDefinition): void {
  if (s.player.sprinting && hearsAt(actor, position(s), 8, w)) hearOpponent(actor, position(s), s.time, 'sound');
  actor.mode = 'suspicious';
  if (actor.searchTimer > 0) {
    const goal = searchWaypoint(actor, s, w, dt);
    if (goal) walkTo(actor, goal, 3, dt, s, w, .5);
  } else { actor.attention = undefined; actor.heading += dt * .6; }
}
function fireCommittedShot(s: GameState, actor: NpcState, attack: NonNullable<FighterBrain['attack']>, w: WorldDefinition, h: RampageHooks): void {
  const dx = Math.sin(attack.heading), dz = -Math.cos(attack.heading);
  const heights = s.player.vehicleId ? { range: 27, height: 1.25, endHeight: 1.25 } : incomingFireHeights(s, actor, 27);
  const trace = traceShot(s, actor, dx, dz, heights.range, w, actor.id, heights.height, heights.endHeight);
  const contact = !s.player.vehicleId && rayActor(actor, dx, dz, playerCombatTarget(s), trace.distance);
  const hit = contact && contact.distance < trace.distance - 1e-6 ? contact : null;
  // Crossing people cancel the shot rather than feeding the player's streak.
  if (!hit && ['npc', 'civilian', 'animal'].includes(trace.kind)) return;
  const range = hit ? hit.distance : trace.distance;
  const target = { x: actor.x + dx * range, z: actor.z + dz * range };
  const muzzle = Math.min(.65, range);
  h.emit('combat', 'rampage_enemy_shot', { ...target, ref: actor.id,
    shot: { weapon: 'service-pistol', instigatorId: actor.id, originX: actor.x, originZ: actor.z,
      fromX: actor.x + dx * muzzle, fromZ: actor.z + dz * muzzle,
      fromY: heights.height + (heights.endHeight - heights.height) * muzzle / heights.range,
      toY: heights.height + (heights.endHeight - heights.height) * range / heights.range,
      toX: target.x, toZ: target.z, hitKind: hit ? 'flesh' : trace.kind === 'world' ? 'concrete' : trace.kind === 'vehicle' ? 'metal' : 'none' } });
  if (hit && s.foot.dodgeTimer <= 0 && s.player.damageCooldown <= 0) {
    const damage = applyPlayerDamage(s, 9); s.player.damageCooldown = .45;
    h.emit('combat', 'damage_impact', { ...point(s.player), value: damage,
      impact: { source: 'firearm', targetKind: 'player', targetId: 'player', instigatorId: actor.id,
        directionX: dx, directionZ: dz, damage, fatal: s.player.health <= 0, strength: .35 } });
  } else if (!hit && trace.kind === 'world') {
    impactStreetProp(s, w, trace.id, {
      source: 'firearm', damage: 9, dx, dz, strength: .35, instigatorId: actor.id,
    }, h.emit);
  } else if (!hit && trace.kind === 'vehicle' && trace.target.health > 0
    && (trace.target.id === attack.targetId || trace.target.id === s.player.vehicleId)) {
    h.damageVehicle(trace.target, 6, 'firearm', actor.id, { x: dx, z: dz });
  }
}
function stepGunman(s: GameState, actor: NpcState, brain: FighterBrain, dt: number, w: WorldDefinition, h: RampageHooks): void {
  if (!canAct(s, actor, brain)) { clearCombatTactics(actor); return; }
  if (brain.attack) {
    if (actor.actionTimer > 0) return;
    const attack = brain.attack;
    cancelAttack(actor, brain); actor.attackCooldown = 2.6;
    fireCommittedShot(s, actor, attack, w, h); return;
  }
  // Keep the original target object so low-cover sight can identify the player.
  const at = s.player.vehicleId ? position(s) : playerCombatTarget(s), gap = distance(actor, at);
  const visible = seesOpponent(actor, at, s, w, 34, actor.mode === 'suspicious' ? 1.8 : 2.35);
  if (visible) seeOpponent(actor, at, 'player', s, w, true);
  // Only an observed target can create or refresh a tactical plan. A committed
  // attack above owns its windup and firing position until resolved or cancelled.
  if (stepCombatTactics(s, actor, 'player', visible ? at : null, dt, w)) return;
  if (!visible) { searchForPlayer(s, actor, dt, w); return; }
  if (gap <= 24 && actor.attackCooldown <= 0) {
    actor.heading = Math.atan2(at.x - actor.x, actor.z - at.z); actor.mode = 'windup'; actor.actionTimer = .9;
    brain.attack = { kind: 'shot', targetId: s.player.vehicleId ?? 'player', heading: actor.heading };
    actor.moving = false; return;
  }
  actor.mode = 'chase';
  if (gap > 18) walkTo(actor, at, 3.4, dt, s, w, 16);
  else if (gap < 6) {
    // Keep space for the pistol without borrowing the melee system's incompatible windup.
    const dx = (actor.x - at.x) / Math.max(.01, gap), dz = (actor.z - at.z) / Math.max(.01, gap);
    const back = { x: actor.x + dx * 2.4, z: actor.z + dz * 2.4 };
    if (clearFootSegment(actor, back, w) && !s.vehicles.some(car => pointVehicleContact(back, .7, car))) walkTo(actor, back, 2.8, dt, s, w, .2);
  }
  actor.heading = Math.atan2(at.x - actor.x, actor.z - at.z);
}
function stepVehicleFighter(s: GameState, actor: NpcState, brain: FighterBrain, car: VehicleState, dt: number, w: WorldDefinition, h: RampageHooks): void {
  if (!canAct(s, actor, brain)) return;
  if (brain.attack) {
    if (brain.attack.targetId !== car.id) { cancelAttack(actor, brain); return; }
    if (actor.actionTimer > 0) return;
    const attack = brain.attack, dx = Math.sin(attack.heading), dz = -Math.cos(attack.heading);
    cancelAttack(actor, brain); actor.attackCooldown = brain.heavy ? 1.65 : 1.25;
    if (car.health <= 0 || distanceToVehicle(actor, car) > 1.7) return;
    const trace = traceShot(s, actor, dx, dz, distance(actor, car) + 1, w, actor.id, .9);
    if (trace.kind === 'vehicle' && trace.target === car) {
      h.damageVehicle(car, brain.heavy ? 7 : 4, 'melee', actor.id, { x: dx, z: dz });
      h.emit('combat', 'rampage_vehicle_strike', { x: trace.x, z: trace.z, ref: actor.id,
        effect: { kind: 'melee', weapon: 'bat', radius: 1, duration: .2, instigatorId: actor.id, directionX: dx, directionZ: dz } });
    }
    return;
  }
  if (!seesOpponent(actor, car, s, w, 34, actor.mode === 'suspicious' ? 1.8 : 2.35)) { searchForPlayer(s, actor, dt, w); return; }
  seeOpponent(actor, car, 'player', s, w, true);
  if (distanceToVehicle(actor, car) <= 1.5 && actor.attackCooldown <= 0) {
    actor.heading = Math.atan2(car.x - actor.x, actor.z - car.z); actor.mode = 'windup'; actor.actionTimer = brain.heavy ? .9 : .65;
    brain.attack = { kind: 'vehicle', targetId: car.id, heading: actor.heading }; actor.moving = false; return;
  }
  actor.mode = 'chase';
  const door = vehicleExitPositions(car, 1, 1).filter(at => clearFootSegment(at, at, w)
    && !s.vehicles.some(other => other !== car && pointVehicleContact(at, .7, other)))
    .sort((a, b) => distance(actor, a) - distance(actor, b))[0];
  if (door) walkTo(actor, door, brain.heavy ? 3.25 : 4.5, dt, s, w, .25);
}
function aliveCast(s: GameState, run: RampageRun): NpcState[] {
  return s.peds.filter(actor => run.actorIds.includes(actor.id) && actor.health > 0 && !['safe', 'riding', 'retreat', 'downed'].includes(actor.mode));
}
function replenishment(s: GameState, run: RampageRun, def: RampageDefinition, dt: number, w: WorldDefinition, h: RampageHooks): void {
  const living = aliveCast(s, run);
  if (def.mode === 'waves' && run.waveKills >= (def.waves[run.wave - 1] ?? Infinity)) {
    if (run.wave >= def.waves.length) return;
    if (run.waveDelay <= 0) {
      run.waveDelay = 3;
      h.emit('mission', 'rampage_wave_clear', { ref: def.id, text: `Wave ${run.wave} broken. Next crew in three seconds.` });
    } else {
      run.waveDelay = Math.max(0, run.waveDelay - dt);
      if (run.waveDelay === 0) {
        run.wave++; run.waveKills = 0; run.spawnTimer = 0;
        h.emit('mission', 'rampage_wave', { ref: def.id, value: run.wave, text: `Security wave ${run.wave} of ${def.waves.length}` });
      }
    }
    return;
  }
  run.spawnTimer = Math.max(0, run.spawnTimer - dt);
  if (run.spawnTimer > 0 || run.outsideTime > 0) return;
  const target = def.mode === 'waves' ? Math.max(0, def.waves[run.wave - 1] - run.waveKills)
    : def.mode === 'streak' ? 8 : def.mode === 'survival' ? 4 : 6;
  const needed = Math.max(0, target - living.length);
  if (!needed) { run.spawnBlocked = 0; run.spawnTimer = 1; return; }
  let spawned = 0;
  for (let i = 0; i < Math.min(needed, 3); i++) if (spawnActor(s, run, def, w)) spawned++;
  if (spawned) run.spawnBlocked = 0; else run.spawnBlocked += 1;
  run.spawnTimer = def.mode === 'streak' ? .65 : 1.5;
}
function director(s: GameState, dt: number, w: WorldDefinition, h: RampageHooks): void {
  if (!rampageAvailable(s)) return;
  const r = s.rampage;
  r.eligibleTime += dt; r.cooldown = Math.max(0, r.cooldown - dt);
  // Contacts do not disappear under a player reading the terms.
  for (const offer of r.offers) if (distance(position(s), rampageLocation(offer.locationId)!.position) < 18)
    offer.expires = Math.max(offer.expires, r.eligibleTime + 10);
  r.offers = r.offers.filter(offer => offer.expires > r.eligibleTime);
  for (const offer of r.offers) if (!offer.discovered && distance(position(s), rampageLocation(offer.locationId)!.position) < 105) {
    offer.discovered = true; if (!r.known.includes(offer.rampageId)) r.known.push(offer.rampageId);
    // Discovery changes only contract metadata, never the active recovery pose.
    s.checkpoint.rampage = snapshotRampage(r);
    const def = rampageDefinition(offer.rampageId)!;
    h.emit('mission', 'rampage_offer', { ref: def.id, ...rampageLocation(offer.locationId)!.position, text: `RAMPAGE · ${def.title} · ${def.district}` });
  }
  if (r.cooldown > 0) return;
  while (r.offers.length < RAMPAGE_OFFER_COUNT) {
    const candidates = RAMPAGES.filter(def => !r.offers.some(offer => offer.rampageId === def.id)
      && def.locations.some(location => clearFootSegment(location.position, location.position, w, .6)));
    if (!candidates.length) break;
    const fresh = candidates.filter(def => !r.lastOffered.includes(def.id));
    const pool = fresh.length ? fresh : candidates;
    // The first rotation keeps one contract within the nearest pair of districts.
    pool.sort((a, b) => Math.min(...a.locations.map(location => distance(position(s), location.position)))
      - Math.min(...b.locations.map(location => distance(position(s), location.position))));
    const def = pool[Math.floor(roll(r) * (r.offers.length === 0 ? Math.min(2, pool.length) : pool.length))];
    const locations = def.locations.filter(location => clearFootSegment(location.position, location.position, w, .6));
    const location = locations[Math.floor(roll(r) * locations.length)];
    r.offers.push({ id: ++r.offerSerial, rampageId: def.id, locationId: location.id, discovered: false,
      expires: r.eligibleTime + RAMPAGE_OFFER_SECONDS + Math.floor(roll(r) * 60) });
    r.lastOffered = [...r.lastOffered.filter(id => id !== def.id), def.id].slice(-3);
  }
  r.cooldown = 5;
}

export function stepRampage(s: GameState, dt: number, w: WorldDefinition, h: RampageHooks): void {
  if (!s.rampage) return;
  const run = s.rampage.active;
  if (!run) { director(s, dt, w, h); return; }
  const def = rampageDefinition(run.rampageId)!, location = rampageLocation(run.locationId)!;
  if (s.player.health <= 0 || s.recoveryTimer > 0 || run.fatal) {
    settle(s, h, 'failed', s.recoveryReason === 'arrested' || s.recoveryReason === 'taken' ? 'Busted. No payout. The contract is dead.' : 'You went down. No payout.'); return;
  }
  if (s.safehouse.inside || s.venue || s.rail?.ride || s.county.ride || s.player.swimming
    || s.vehicles.some(car => car.id === s.player.vehicleId && (car.flight || car.marine))) {
    settle(s, h, 'abandoned', 'You left the street contract. No payout. The heat stays.'); return;
  }
  if (s.player.vehicleId && !run.playerCars.includes(s.player.vehicleId)) run.playerCars.push(s.player.vehicleId);
  const outside = distance(position(s), location.position) > RAMPAGE_RADIUS;
  run.outsideTime = outside ? run.outsideTime + dt : 0;
  if (run.outsideTime >= RAMPAGE_RETURN_SECONDS) { settle(s, h, 'abandoned', 'You left the contract zone. No payout. The heat stays.'); return; }
  if (def.mode === 'shotgun' && s.player.vehicleId) { settle(s, h, 'failed', 'Last Call is on foot. Vehicle entry voided the contract.'); return; }
  if (run.phase === 'countdown') {
    run.countdown = Math.max(0, run.countdown - dt);
    if (run.countdown > 0) return;
    if (def.wrecks && !spawnFleet(s, run, def, h)) {
      settle(s, h, 'failed', 'The fleet could not reach the block. Your equipment has been returned. Try another contract.'); return;
    }
    run.phase = 'active'; run.startedAt = s.time; run.wave = def.mode === 'waves' ? 1 : 0;
    h.startHeat(def.heat);
    h.emit('mission', 'rampage_live', { ref: def.id, text: 'Contract live. Stay alive. Earn the wipe.' });
  }
  const previousElapsed = run.elapsed;
  run.elapsed = Math.max(0, s.time - run.startedAt);
  const activeDt = Math.min(dt, Math.max(0, run.elapsed - previousElapsed));
  run.comboTime = Math.max(0, run.lastKillAt + RAMPAGE_COMBO_WINDOW - s.time);
  if (run.comboTime === 0) run.combo = 0;
  if (run.elapsed > def.timeLimit) { settle(s, h, 'failed', 'Time expired. No payout. The heat stays.'); return; }
  if (!outside && def.mode === 'survival' && s.wanted.tier >= def.heat && s.wanted.phase !== 'clear') run.survived = Math.min(def.surviveSeconds, run.survived + activeDt);
  for (const [id, cause] of Object.entries(run.vehicleCauses)) if (s.time - cause.at > 35) delete run.vehicleCauses[id];
  // A thermal wreck retains the last attributable damage, including linked car blasts.
  for (const id of run.vehicleIds) {
    const car = s.vehicles.find(item => item.id === id), cause = run.vehicleCauses[id];
    if (car && car.health <= 0 && cause?.player && !run.credited.includes(id) && !outside && distance(car, location.position) <= RAMPAGE_RADIUS) {
      run.credited.push(id); run.wrecks++; run.score += 250;
    }
  }
  if (def.wrecks && run.spawnTimer <= dt) {
    const before = run.vehicleIds.length;
    spawnFleet(s, run, def, h);
    if (run.vehicleIds.length > before) h.emit('mission', 'rampage_fleet_replaced', { ref: def.id, text: 'An outsider destroyed a marked car. The fixer supplied a replacement; only your damage counts.' });
  }
  replenishment(s, run, def, dt, w, h);
  const occupiedCar = s.vehicles.find(car => car.id === s.player.vehicleId && car.health > 0);
  for (const actor of aliveCast(s, run)) {
    const brain = cast.get(actor); if (!brain) continue;
    if (brain.weapon) stepGunman(s, actor, brain, dt, w, h);
    else if (occupiedCar) stepVehicleFighter(s, actor, brain, occupiedCar, dt, w, h);
    else {
      if (brain.attack) cancelAttack(actor, brain);
      if (canAct(s, actor, brain)) fight(s, actor, [], dt, w, h.emit);
    }
  }
  if (run.fatal || s.player.health <= 0 || s.recoveryTimer > 0) { settle(s, h, 'failed', 'You went down before the payout. No contract, no second life.'); return; }
  const complete = def.mode === 'streak' ? run.combo >= def.streak
    : def.mode === 'waves' ? run.wave === def.waves.length && run.waveKills >= def.waves[run.wave - 1]
      : run.kills >= def.kills && run.wrecks >= def.wrecks && run.survived >= def.surviveSeconds;
  if (complete && !outside) settle(s, h, 'complete', 'Contract fulfilled. The fixer burned your wanted record.');
}

function metrics(def: RampageDefinition, run: RampageRun | null): RampageMetric[] {
  if (def.mode === 'streak') return [{ label: 'CHAINED KILLS', current: run?.combo ?? 0, target: def.streak }];
  if (def.mode === 'waves') {
    const completed = run ? Math.max(0, run.wave - 1) + (run.waveKills >= (def.waves[run.wave - 1] ?? Infinity) ? 1 : 0) : 0;
    return [{ label: 'WAVES BROKEN', current: completed, target: def.waves.length },
      { label: 'THIS WAVE', current: run?.waveKills ?? 0, target: def.waves[(run?.wave ?? 1) - 1] ?? def.waves[0] }];
  }
  const result: RampageMetric[] = [{ label: def.mode === 'shotgun' ? 'SHOTGUN KILLS' : 'HOSTILE KILLS', current: run?.kills ?? 0, target: def.kills }];
  if (def.wrecks) result.push({ label: 'MARKED WRECKS', current: run?.wrecks ?? 0, target: def.wrecks });
  if (def.surviveSeconds) result.push({ label: `SECONDS AT ${def.heat}-STAR HEAT`, current: Math.floor(run?.survived ?? 0), target: def.surviveSeconds });
  return result;
}
export function rampageView(s: GameState): RampageView | null {
  const r = s.rampage; if (!r) return null;
  const run = r.active, result = !run && r.resultUntil > s.time ? r.lastResult : null;
  const offer = !run && !result ? nearestRampage(s) : null;
  const id = run?.rampageId ?? result?.rampageId ?? offer?.rampageId;
  const locationId = run?.locationId ?? result?.locationId ?? offer?.locationId;
  const def = id && rampageDefinition(id), location = locationId && rampageLocation(locationId);
  if (!def || !location || offer && distance(position(s), location.position) > 110) return null;
  const rows = metrics(def, run);
  const waveProgress = def.mode === 'waves' && run ? (def.waves.slice(0, Math.max(0, run.wave - 1)).reduce((sum, count) => sum + count, 0) + run.waveKills) / def.waves.reduce((sum, count) => sum + count, 0) : null;
  const progress = result?.outcome === 'complete' ? 1 : waveProgress !== null ? Math.min(1, waveProgress) : Math.min(...rows.map(row => Math.min(1, row.current / Math.max(1, row.target))));
  const warning = run?.outsideTime ? `Return to the contract zone · ${Math.ceil(RAMPAGE_RETURN_SECONDS - run.outsideTime)}s`
    : run && def.mode === 'survival' && run.phase === 'active' && s.wanted.tier < def.heat ? `${def.heat}-star heat required. Pressure time is paused.`
      : run && def.mode === 'shotgun' && s.combat.equipped !== def.weapon ? 'Only the issued Dock Scattergun counts. Stay on foot.'
        : run && run.spawnBlocked > 3 ? 'Crew access blocked. Move back toward the marked street.' : null;
  return { definition: def, location, offer, run, result, metrics: rows, warning, progress };
}
export function rampageObjective(s: GameState): Objective | null {
  const view = rampageView(s); if (!view || !view.run) return null;
  return { title: `RAMPAGE · ${view.definition.title}`,
    detail: view.warning ?? view.metrics.map(row => `${row.label} ${row.current}/${row.target}`).join(' · '),
    target: view.run.outsideTime ? view.location.position : null,
    label: view.run.phase === 'countdown' ? 'GET READY' : 'STAY ALIVE', progress: view.progress };
}
