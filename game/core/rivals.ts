import { CRIME_GANGS, crimeGang } from '../city-crime-content';
import { districtAt } from '../city-content';
import { CITY_SERVICES } from '../city-activities';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { HOME } from '../safehouse';
import { PLACES } from '../people-like-us';
import { RIVAL_EXPOSE, RIVAL_FENCE, RIVAL_LIMITS, RIVAL_METHODS, newRivalCaptain, rivalMeeting } from '../rival-content';
import type { RivalAction, RivalCaptain, RivalHooks, RivalMethod, RivalProgress, RivalRecord, RivalState } from '../rival-types';
import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { setFightingStyle } from './night-combat';
import { streetLineOfSight } from './street-senses';
import { pointVehicleContact } from './vehicle-footprint';
import type { CrimeCast, CrimeOutcome, CrimeScene } from './crime-types';
import type { DamageImpact, GameState, NpcState, Objective, Vec2, WorldDefinition } from './types';
import { CASH_LIMIT } from './cash';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const position = (s: GameState) => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const bump = (s: RivalState) => { s.revision = Math.min(1_000_000_000, s.revision + 1); };
const count = (n: number) => Math.min(1_000_000, n + 1);
const safePads: readonly Vec2[] = [HOME.keys, HOME.door, HOME.bay, DENNY_DESK, HARBOR_PHONE,
  ...CITY_SERVICES.map(service => service.position), ...Object.values(CAMPAIGN_CONTACTS), ...Object.values(PLACES)];

export function createRivals(seed: number, progress?: RivalProgress): RivalState {
  if (progress) return snapshotRivals(progress);
  return { version: 1, seed: seed >>> 0, serial: 0, revision: 0, crews: Object.fromEntries(CRIME_GANGS.map(gang => [gang.id,
    { captain: newRivalCaptain(gang.id, 0, seed >>> 0), power: 40, intel: 0, suppressedUntil: 0, operationCooldownUntil: 0 }])),
    archive: [], history: [], operation: null };
}
/** Actors never enter a save. Unescaped raids restart at the mark, with no refund or payout. */
export function snapshotRivals(state: RivalState): RivalProgress {
  const saved = structuredClone(state);
  saved.archive = saved.archive.slice(-RIVAL_LIMITS.archive);
  saved.history = saved.history.slice(-RIVAL_LIMITS.history);
  if (saved.operation) {
    saved.operation.sceneId = null;
    if (saved.operation.phase !== 'carried' || !saved.operation.secured) {
      saved.operation.phase = 'marked'; saved.operation.reported = false; saved.operation.secured = false;
    }
  }
  return saved;
}
function record(s: GameState, captain: RivalCaptain, kind: RivalRecord['kind'], text: string) {
  if (s.rivals.serial < RIVAL_LIMITS.records) s.rivals.history.push({ id: ++s.rivals.serial,
    gangId: captain.gangId, captainId: captain.id, at: s.time, kind, text });
  s.rivals.history = s.rivals.history.slice(-RIVAL_LIMITS.history); bump(s.rivals);
}
export function rivalOperationBusy(s: GameState): boolean { return !!s.rivals?.operation && s.rivals.operation.phase !== 'marked'; }
export function rivalPowerWeight(s: GameState, gangId: string): number {
  const crew = s.rivals?.crews[gangId];
  return crew ? (.65 + crew.power / 100) * (crew.suppressedUntil > s.time ? .2 : 1) : 1;
}
export function rivalForCast(s: GameState, cast: CrimeCast): RivalCaptain | undefined {
  if (!cast.rivalId) return;
  const current = s.rivals?.crews[cast.gangId]?.captain;
  return current?.id === cast.rivalId ? current : s.rivals?.archive.find(captain => captain.id === cast.rivalId);
}

/** Assign only one active actor to a real identity; ordinary crew fill the remaining slots. */
export function bindRival(s: GameState, scene: CrimeScene, cast: CrimeCast, actor: NpcState): void {
  if (cast.role !== 'offender' || scene.cast.some(other => other !== cast && other.gangId === cast.gangId && other.rivalId)) return;
  const captain = s.rivals?.crews[cast.gangId]?.captain;
  if (!captain || captain.status === 'dead' || captain.recoverUntil > s.time ||
    s.crime.scenes.some(other => other.cast.some(member => member.rivalId === captain.id))) return;
  if (captain.status === 'recovering') { captain.status = 'active'; bump(s.rivals); }
  cast.rivalId = captain.id;
  cast.name = captain.discovered ? `${captain.name} · ${captain.epithet}` : crimeGang(cast.gangId)?.crew ?? 'Collector';
  cast.armed ||= captain.method === 'firearm';
  // A personal grudge shortens the negotiation, never removes its warning window.
  if (scene.warningSeconds > 0) scene.warningSeconds = Math.max(4, scene.warningSeconds - captain.grudge / 65);
  if (captain.method === 'melee') setFightingStyle(actor, 'bruiser');
}

/** A scene being visible does not reveal a captain concealed behind its wall. */
export function observeRivals(s: GameState, scene: CrimeScene, w: WorldDefinition, h: Pick<RivalHooks, 'emit' | 'capture'>): void {
  const observer = position(s);
  for (const cast of scene.cast) {
    if (!cast.rivalId || cast.rivalObserved) continue;
    const actor = s.peds.find(ped => ped.id === cast.id), captain = rivalForCast(s, cast);
    if (!actor || !captain || gap(observer, actor) > 36 || !streetLineOfSight(s, observer, actor, w)) continue;
    cast.rivalObserved = true; captain.encounters = count(captain.encounters);
    const first = !captain.discovered;
    captain.discovered = true; cast.name = `${captain.name} · ${captain.epithet}`;
    if (first) {
      const crew = s.rivals.crews[cast.gangId]; crew.intel = Math.min(RIVAL_LIMITS.intel, crew.intel + 1);
      record(s, captain, 'identified', `${captain.name}, “${captain.epithet}”, identified with ${crimeGang(cast.gangId)?.crew}.`);
      h.emit('mission', 'rival_identified', { ref: captain.id, x: actor.x, z: actor.z,
        text: `${captain.name} · ${captain.epithet}. A face for the dossier. Challenge the crew to learn their collection route.` });
    } else {
      bump(s.rivals);
      if (captain.lastMemory && captain.encounters > 1) h.emit('mission', 'rival_returned', { ref: captain.id,
        text: `${captain.name} is back. ${captain.lastMemory}${captain.method ? ` ${RIVAL_METHODS[captain.method].title}.` : ''}` });
    }
    h.capture();
  }
}
function impactMethod(impact: DamageImpact): RivalMethod | null {
  if (impact.source === 'vehicle') return 'vehicle';
  if (impact.source === 'melee') return 'melee';
  if (impact.source === 'firearm' || impact.source === 'explosion') return 'firearm';
  return null;
}

/** Central damage receipts include rival crossfire; only player-attributed damage trains a response. */
export function recordRivalImpact(s: GameState, impact: DamageImpact): void {
  if (!s.rivals || impact.damage <= 0) return;
  if (impact.targetKind === 'player' && impact.fatal) {
    const scene = s.crime?.scenes.find(scene => scene.cast.some(cast => cast.id === impact.instigatorId));
    const cast = scene?.cast.find(cast => cast.id === impact.instigatorId), captain = cast && rivalForCast(s, cast);
    if (scene && cast && captain && captain.status !== 'dead' && !cast.rivalSettled && cast.rivalObserved) {
      cast.rivalSettled = true; captain.wins = count(captain.wins);
      captain.rank = Math.max(captain.rank, Math.min(3, Math.floor(captain.wins / 2)));
      s.rivals.crews[cast.gangId].power = Math.min(100, s.rivals.crews[cast.gangId].power + 8);
      captain.lastMemory = 'They put you on the pavement. The crew has heard their version of it.';
      record(s, captain, 'promoted', `${captain.name} won the fight against you. Their standing in the crew increased.`);
    }
    return;
  }
  const scene = s.crime?.scenes.find(scene => scene.cast.some(cast => cast.id === impact.targetId));
  const cast = scene?.cast.find(cast => cast.id === impact.targetId);
  if (!scene || !cast?.rivalId || cast.rivalFatal) return;
  const captain = rivalForCast(s, cast);
  if (!captain || captain.status === 'dead') return;
  const personal = impact.instigatorId === 'player' || !!s.player.vehicleId && impact.instigatorId === s.player.vehicleId;
  const method = personal ? impactMethod(impact) : null;
  if (method && !cast.rivalMethod) { cast.rivalMethod = method; captain.method = method; captain.grudge = clamp(captain.grudge + 12, 0, 100); bump(s.rivals); }
  if (impact.fatal) {
    cast.rivalFatal = true; cast.rivalSettled = true; captain.status = 'dead'; captain.recoverUntil = 0;
    captain.lastMemory = personal ? 'Killed in a clash with you. This person will not return.' : 'Killed in street crossfire. This person will not return.';
    const crew = s.rivals.crews[cast.gangId]; crew.power = Math.max(0, crew.power - 14);
    if (captain.discovered) record(s, captain, 'killed', `${captain.name} died. ${personal ? 'Your attack ended this rivalry.' : 'The street settled its own score.'}`);
    else bump(s.rivals);
    if (captain.generation < RIVAL_LIMITS.generations) {
      s.rivals.archive.push(structuredClone(captain)); s.rivals.archive = s.rivals.archive.slice(-RIVAL_LIMITS.archive);
      crew.captain = newRivalCaptain(cast.gangId, captain.generation + 1, s.rivals.seed);
      crew.captain.recoverUntil = s.time + 90; crew.captain.status = 'recovering';
    }
    return;
  }
  const actor = s.peds.find(actor => actor.id === cast.id);
  if (actor && actor.health <= 0 && !cast.rivalInjured) {
    cast.rivalInjured = true; captain.status = 'recovering'; captain.recoverUntil = s.time + RIVAL_LIMITS.recovery;
    const scar = method === 'melee' ? 'A crooked nose' : method === 'vehicle' ? 'A stiff shoulder' : 'A scar across the brow';
    if (!captain.scars.includes(scar)) captain.scars = [...captain.scars, scar].slice(-RIVAL_LIMITS.scars);
    captain.lastMemory = personal ? 'You left them alive on the pavement. They remember how.' : 'Survived a street beating and is recovering.';
    bump(s.rivals);
  }
}

/** Once per actual encounter. Watching two crews fight grants no invented personal victory. */
export function settleRivals(s: GameState, scene: CrimeScene, outcome: CrimeOutcome): void {
  const contributed = scene.engaged || scene.assisted || scene.reportTime !== null || scene.playerTarget;
  for (const cast of scene.cast) {
    const captain = rivalForCast(s, cast);
    if (!captain || cast.rivalSettled || captain.status === 'dead') continue;
    cast.rivalSettled = true;
    if (!cast.rivalObserved || !contributed) continue;
    const crew = s.rivals.crews[cast.gangId];
    if (!scene.rivalOperationId) crew.intel = Math.min(RIVAL_LIMITS.intel, crew.intel + 1);
    const actor = s.peds.find(actor => actor.id === cast.id);
    if (cast.rivalMethod && actor && actor.health > 0 && actor.health < cast.maxHealth * .6) {
      const scar = cast.rivalMethod === 'firearm' ? 'A pale bullet scar' : cast.rivalMethod === 'vehicle' ? 'A stiff shoulder' : 'A split eyebrow';
      if (!captain.scars.includes(scar)) captain.scars = [...captain.scars, scar].slice(-RIVAL_LIMITS.scars);
      captain.status = 'recovering'; captain.recoverUntil = s.time + RIVAL_LIMITS.recovery;
    }
    if (scene.reportTime !== null) { captain.method = 'reported'; captain.grudge = clamp(captain.grudge + 5, 0, 100); }
    const defeated = !scene.harmedLocal && ['prevented', 'recovered', 'reported'].includes(outcome) || cast.rivalInjured;
    const won = outcome === 'paid' || outcome === 'lost' && scene.grabbed;
    if (defeated) {
      captain.defeats = count(captain.defeats); captain.grudge = clamp(captain.grudge + 8, 0, 100); crew.power = Math.max(0, crew.power - 7);
      captain.lastMemory = scene.reportTime !== null ? 'Your report brought patrols to their collection. They now leave earlier.'
        : cast.rivalInjured ? 'You beat them and left them alive. They have had time to prepare.' : 'You stopped their take in front of the street. They remember the interruption.';
      record(s, captain, 'defeated', `${captain.name} lost the encounter. ${captain.lastMemory}`);
    } else if (won) {
      captain.wins = count(captain.wins); crew.power = Math.min(100, crew.power + 6);
      const rank = Math.min(3, Math.floor(captain.wins / 2)), promoted = rank > captain.rank; captain.rank = Math.max(captain.rank, rank);
      captain.lastMemory = outcome === 'paid' ? 'You paid their demand. The crew calls that good business.' : 'They got away with the take while you were there.';
      record(s, captain, promoted ? 'promoted' : 'survived', `${captain.name} ${promoted ? 'rose through the crew after another successful collection.' : 'kept the take and their place in the crew.'}`);
    } else {
      captain.lastMemory = cast.rivalMethod ? 'Both of you got out alive. They remember what you used.' : 'You crossed paths and walked away. The street remembers the meeting.';
      record(s, captain, 'survived', `${captain.name} survived your encounter.`);
    }
  }
}

export function rivalMeetingPosition(gangId: string, w: WorldDefinition): Vec2 | undefined {
  const site = rivalMeeting(gangId); if (!site) return;
  for (const dz of [0, 4, -4, 8, -8, 12, -12, 16, -16]) for (const dx of [0, 1.5, -1.5, 3, -3]) {
    const at = { x: site.at.x + dx, z: site.at.z + dz };
    const inRoad = w.roads.vertical.some(x => Math.abs(at.x - x) < w.roads.width / 2 + .8) ||
      w.roads.horizontal.some(z => Math.abs(at.z - z) < w.roads.width / 2 + .8);
    if (!inRoad && gap(at, w.locations.yard) >= 25 && gap(at, w.locations.repair) >= 24 && safePads.every(pad => gap(at, pad) >= 24) &&
      districtAt(at.x, at.z)?.id === site.district && clearFootSegment(at, at, w, .8) &&
      clearFootSegment(at, { x: at.x, z: at.z + 8 }, w, .6) && clearFootSegment(at, { x: at.x, z: at.z - 8 }, w, .6)) return at;
  }
}
function publicFooting(s: GameState): string | null {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.safehouse.inside || s.venue || s.yard || s.player.swimming || s.rail?.ride || s.county.ride || s.lottery?.vacation.trip) return 'Return to a public city street.';
  if (s.trafficLaw?.stop) return 'Resolve the traffic stop first.';
  if (!cityCanStart(s, false, true) || s.city.active) return 'Finish the current assignment first.';
  return null;
}
export function rivalActionReason(s: GameState, w: WorldDefinition, gangId: string, action: RivalAction): string | null {
  const crew = s.rivals?.crews[gangId], op = s.rivals?.operation;
  if (!crew) return 'This crew is not in the dossier.';
  if (action === 'cancel') return op?.gangId === gangId ? null : 'No collection is marked for this crew.';
  if (action === 'route-sell' || action === 'route-expose') return op?.gangId === gangId && op.phase === 'carried' ? null : 'Take this crew’s ledger before choosing the handoff route.';
  const unavailable = publicFooting(s); if (unavailable) return unavailable;
  if (s.wanted.phase !== 'clear') return 'Lose the police before making a deal.';
  if (action === 'mark') {
    if (op) return 'Finish or cancel the collection already marked.';
    if (s.crime.scenes.some(scene => scene.phase !== 'resolved' && (scene.engaged || scene.assisted || scene.playerTarget && scene.discovered))) return 'Get clear of the current street encounter.';
    if (!crew.captain.discovered) return 'Identify the crew’s captain on the street first.';
    if (crew.intel < RIVAL_LIMITS.operationIntel) return `Need ${RIVAL_LIMITS.operationIntel} leads. Identify and challenge the crew on the street.`;
    if (crew.operationCooldownUntil > s.time) return `Their collection route is changing. Wait ${Math.ceil((crew.operationCooldownUntil - s.time) / 60)} min.`;
    if (crew.captain.recoverUntil > s.time || crew.captain.status === 'dead') return 'The crew is reorganizing. Its next collector is not on the street yet.';
    if (s.rivals.serial >= RIVAL_LIMITS.records - 2) return 'The dossier is full.';
    if (!rivalMeetingPosition(gangId, w)) return 'The collection approach is blocked. No lead has been spent.';
    return null;
  }
  if (op?.gangId !== gangId || op.phase !== 'carried') return 'Take this crew’s collection ledger first.';
  if (!op.secured) return 'Get clear of the collection and lose the pursuit first.';
  if (s.player.vehicleId) return 'Step out to make the handoff.';
  const destination = action === 'sell' ? RIVAL_FENCE : RIVAL_EXPOSE;
  if (gap(s.player, destination.at) > 3.6 || !clearFootSegment(s.player, destination.at, w, .12)) return `Visit ${destination.place} on foot.`;
  if (s.crime.scenes.some(scene => scene.phase !== 'resolved' && scene.rivalOperationId !== op.id && (scene.engaged || scene.playerTarget && scene.discovered))) return 'Get clear of the street threat before making the handoff.';
  if (action === 'sell' && (!Number.isFinite(s.player.cash) || s.player.cash + RIVAL_LIMITS.payout > CASH_LIMIT)) return 'There is no room for the ledger payment.';
  return null;
}
export function performRivalAction(s: GameState, w: WorldDefinition, h: RivalHooks, gangId: string, action: RivalAction): boolean {
  const reason = rivalActionReason(s, w, gangId, action);
  if (reason) { h.emit('mission', 'rival_blocked', { text: reason }); return false; }
  const crew = s.rivals.crews[gangId], captain = crew.captain;
  if (action === 'cancel') { forfeitRivalOperation(s, h, 'You abandoned the collection lead.'); return true; }
  if (action === 'route-sell' || action === 'route-expose') {
    s.rivals.operation!.handoff = action === 'route-sell' ? 'sell' : 'expose'; bump(s.rivals); h.capture(); return true;
  }
  if (action === 'mark') {
    const site = rivalMeeting(gangId)!, at = rivalMeetingPosition(gangId, w)!;
    crew.intel -= RIVAL_LIMITS.operationIntel;
    s.rivals.operation = { id: ++s.rivals.serial, gangId, captainId: captain.id, district: site.district, meeting: at,
      phase: 'marked', startedAt: s.time, reported: false, secured: false, handoff: 'sell', sceneId: null };
    record(s, captain, 'marked', `${site.name} marked. Two leads committed to the collection route.`);
    h.capture(); h.emit('mission', 'rival_marked', { ref: gangId, x: at.x, z: at.z,
      text: `${site.name}. Approach from another block. Take the ledger, escape, then sell it or expose the crew.` });
    return true;
  }
  const op = s.rivals.operation!;
  crew.operationCooldownUntil = s.time + RIVAL_LIMITS.operationCooldown;
  crew.captain.grudge = clamp(crew.captain.grudge + 15, 0, 100);
  let text: string;
  if (action === 'sell') {
    s.player.cash += RIVAL_LIMITS.payout; crew.power = Math.max(0, crew.power - 10);
    text = `Augie paid $${RIVAL_LIMITS.payout.toLocaleString('en-US')} for the ledger. ${crimeGang(gangId)?.crew} lost ten power; its street business continues.`;
  } else {
    crew.power = Math.max(0, crew.power - 30); crew.suppressedUntil = s.time + RIVAL_LIMITS.suppression;
    s.crime.communityGoodwill = clamp(s.crime.communityGoodwill + 8, -100, 100);
    s.crime.districtPressure[op.district] = Math.max(0, (s.crime.districtPressure[op.district] ?? 30) - 18);
    text = `The collection names reached Community Radio. ${crimeGang(gangId)?.crew} lost thirty power and most of its street operations for ten minutes. No cash paid.`;
  }
  const owner = crew.captain.id === op.captainId ? crew.captain : s.rivals.archive.find(entry => entry.id === op.captainId) ?? crew.captain;
  record(s, owner, action === 'sell' ? 'sold' : 'exposed', text);
  s.rivals.operation = null; bump(s.rivals); h.capture();
  h.emit('mission', action === 'sell' ? 'rival_sold' : 'rival_exposed', { ref: gangId, text, value: action === 'sell' ? RIVAL_LIMITS.payout : 0 });
  return true;
}

export function forfeitRivalOperation(s: GameState, h: Pick<RivalHooks, 'emit' | 'capture'>, reason: string): void {
  const op = s.rivals?.operation; if (!op) return;
  const crew = s.rivals.crews[op.gangId], owner = crew.captain.id === op.captainId ? crew.captain : s.rivals.archive.find(entry => entry.id === op.captainId) ?? crew.captain;
  crew.operationCooldownUntil = s.time + RIVAL_LIMITS.operationCooldown;
  record(s, owner, 'lost', `${reason} No payout; committed memories and casualties remain.`);
  s.rivals.operation = null; bump(s.rivals); h.capture();
  h.emit('mission', 'rival_lost', { ref: op.gangId, text: `${reason} ${op.phase === 'carried' ? 'The ledger is gone.' : 'The marked collection is released.'} No payout; the leads stay spent.` });
}
/** The collection alarm reports its address and the thief on foot, never a later getaway car. */
export function takeRivalLedger(s: GameState, scene: CrimeScene, h: RivalHooks): void {
  const op = s.rivals.operation;
  if (!op || op.id !== scene.rivalOperationId || op.phase !== 'meeting') return;
  op.phase = 'carried'; op.secured = false; op.reported = true; scene.drop = undefined; scene.engaged = true;
  h.reportCrime(scene.cast.some(cast => cast.rivalMethod) ? 3 : 2, op.meeting);
  const current = s.rivals.crews[op.gangId].captain;
  const owner = current.id === op.captainId ? current : s.rivals.archive.find(entry => entry.id === op.captainId) ?? current;
  record(s, owner, 'stolen', 'The ledger is in your hands. The alarm reported the collection address and a thief on foot; the handoff must wait for a real escape.');
  h.capture(); h.emit('mission', 'rival_stolen', { ref: op.gangId, text: 'Ledger taken. The wired collection alarm called the police. Get clear, lose the search, then choose Augie’s money or Community Radio.' });
}
export function stepRivalEscape(s: GameState, h: Pick<RivalHooks, 'emit' | 'capture'>): void {
  if (!s.rivals) return;
  let returned = false;
  for (const crew of Object.values(s.rivals.crews)) if (crew.captain.status === 'recovering' && crew.captain.recoverUntil <= s.time) {
    crew.captain.status = 'active'; crew.captain.recoverUntil = 0; returned = true;
  }
  // Recovery is world history only; it must not move an unrelated job's cash checkpoint.
  if (returned) bump(s.rivals);
  const op = s.rivals?.operation;
  if (!op || op.phase !== 'carried' || op.secured || !op.reported || s.wanted.phase !== 'clear' ||
    s.player.health <= 0 || s.recoveryTimer > 0 || gap(position(s), op.meeting) < 38) return;
  op.secured = true; bump(s.rivals); h.capture();
  h.emit('mission', 'rival_secured', { ref: op.gangId, text: 'Pursuit lost. The ledger is secure. Sell it at Brine Ship Repair, or expose the crew at Community Radio.' });
}
export function rivalObjective(s: GameState): Objective | null {
  const op = s.rivals?.operation; if (!op || s.safehouse.inside || s.venue) return null;
  const site = rivalMeeting(op.gangId);
  if (op.phase !== 'carried') return { title: 'Underworld · Take the collection ledger',
    detail: op.phase === 'marked' ? `${site?.name}. Approach from another block; the collection assembles out of sight.`
      : 'Watch the lookouts. Slip behind them or fight through. Take the ledger on foot. Its wired alarm calls the police.',
    target: point(op.meeting), label: op.phase === 'marked' ? 'COLLECTION MARKED' : 'LEDGER AT THE MEETING', progress: 0 };
  if (!op.secured) return { title: 'Underworld · Escape with the ledger', detail: 'Leave the collection behind and lose the actual police pursuit.',
    target: null, label: 'LEDGER · UNSECURED', progress: 0 };
  const destination = op.handoff === 'expose' ? RIVAL_EXPOSE : RIVAL_FENCE;
  return { title: op.handoff === 'expose' ? 'Underworld · Expose the collection' : 'Underworld · Sell the collection ledger',
    detail: op.handoff === 'expose' ? 'Bring the ledger to Community Radio on foot. Exposing the names costs the cash payment and suppresses this crew.'
      : `Bring the ledger to Augie at Brine Ship Repair on foot for $${RIVAL_LIMITS.payout.toLocaleString('en-US')}. The dossier can route you to Community Radio instead.`,
    target: point(destination.at), label: 'LEDGER SECURED · YOUR CHOICE', progress: 1 };
}
export function rivalPrompt(s: GameState, w: WorldDefinition): string | null {
  const op = s.rivals?.operation; if (!op || op.phase !== 'carried' || !op.secured || s.player.vehicleId) return null;
  for (const action of ['sell', 'expose'] as const) if (!rivalActionReason(s, w, op.gangId, action)) return 'Collection ledger · review this handoff';
  return null;
}
export function interactRivals(s: GameState, w: WorldDefinition, h: RivalHooks): boolean {
  if (!rivalPrompt(s, w)) return false;
  h.emit('mission', 'rival_handoff', { ref: s.rivals.operation!.gangId, text: 'Choose the ledger’s fate in the dossier.' });
  return true;
}

/** Anticipation is spatial, never invulnerability: an obstructed sidestep still gets hit. */
export function rivalVehicleDodge(s: GameState, cast: CrimeCast, actor: NpcState, w: WorldDefinition,
  move: (target: Vec2, speed: number, stop: number) => void): boolean {
  if (rivalForCast(s, cast)?.method !== 'vehicle' || actor.health <= 0 || actor.stunTimer > 0) return false;
  const car = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (!car || car.speed < 4 || gap(car, actor) > 17 || gap(car, actor) < 1) return false;
  const velocity = Math.hypot(car.vx, car.vz); if (velocity < 3) return false;
  const ux = car.vx / velocity, uz = car.vz / velocity, dx = actor.x - car.x, dz = actor.z - car.z;
  if (dx * ux + dz * uz < 0 || Math.abs(dx * uz - dz * ux) > 3.4 || !streetLineOfSight(s, actor, car, w)) return false;
  for (const side of [1, -1]) {
    const at = { x: actor.x - uz * side * 3, z: actor.z + ux * side * 3 };
    if (!clearFootSegment(actor, at, w, .5) || s.vehicles.some(vehicle => pointVehicleContact(at, .6, vehicle))) continue;
    actor.mode = 'retreat'; move(at, 5.2, .15); return true;
  }
  return false;
}
