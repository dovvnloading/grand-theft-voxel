import { countyOpen, openCountyWorld } from '../bellwether';
import { HOLDUP_COOLDOWN, HOLDUP_REACH, HOLDUP_REPORT_SECONDS, HOLDUP_SECONDS, HOLDUP_TARGETS,
  holdupTarget, snapshotHoldups, type HoldupTarget } from '../holdups';
import { venueById, venueEntrance } from '../venues';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { venueCanStand } from './venues';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';
import { CASH_LIMIT } from './cash';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export interface HoldupHooks {
  canCapture(): boolean;
  capture(): void;
  reportCrime(tier: number, at: Vec2): void;
  emit(key: string, extra?: Partial<GameEvent>): void;
}
export interface HoldupStatus {
  target: HoldupTarget;
  targetId: string;
  title: string;
  staff: string;
  payout: number;
  phase: 'ready' | 'starting' | 'collecting' | 'escape' | 'cooldown' | 'blocked';
  progress: number;
  reason: string | null;
  secondsLeft: number;
  canHold: boolean;
}

function customerPoint(target: HoldupTarget, position: Vec2): Vec2 {
  if (!target.counterEnd) return target.position;
  const dx = target.counterEnd.x - target.position.x, dz = target.counterEnd.z - target.position.z;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared ? Math.max(0, Math.min(1,
    ((position.x - target.position.x) * dx + (position.z - target.position.z) * dz) / lengthSquared)) : 0;
  return { x: target.position.x + dx * t, z: target.position.z + dz * t };
}

function atCounter(s: GameState, target: HoldupTarget, world: WorldDefinition): boolean {
  if (s.player.vehicleId || s.safehouse.inside) return false;
  if (target.kind !== 'venue') {
    const point = customerPoint(target, s.player);
    return !s.venue && (!target.county || countyOpen(s))
      && distance(s.player, point) <= HOLDUP_REACH
      && clearFootSegment(s.player, point, world, .28);
  }
  const visit = s.venue, venue = venueById(target.venueId);
  if (!visit || !venue || visit.venueId !== target.venueId || distance(visit, target.position) > HOLDUP_REACH) return false;
  // Proximity alone must not let the command reach through a booth or a partition.
  const steps = Math.max(1, Math.ceil(distance(visit, target.position) / .15));
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    if (!venueCanStand(venue, { x: visit.x + (target.position.x - visit.x) * t,
      z: visit.z + (target.position.z - visit.z) * t }, .04)) return false;
  }
  return true;
}

function nearestCounter(s: GameState, world: WorldDefinition): HoldupTarget | undefined {
  const position = s.venue ?? s.player;
  // Clothing interiors use physical NO SCRIPT goods. Old pending till reports still resolve normally.
  return HOLDUP_TARGETS.filter(target => target.kind !== 'clothing' && !s.noScript?.active && atCounter(s, target, world))
    .sort((a, b) => distance(position, customerPoint(a, position)) - distance(position, customerPoint(b, position)))[0];
}

function unavailable(s: GameState, target: HoldupTarget): string | null {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear' || s.holdups.pending) return 'Lose the police before approaching another till.';
  // A running story chapter owns the foreground: pause or leave it before demanding a till.
  if (s.rare.active) return 'Pause or leave the current activity before starting a hold-up.';
  if (s.yard || s.city.active || crimePlayerBusy(s) || !cityCanStart(s)
    || s.palace && s.palace.phase !== 'finished') return 'Finish the current job before starting a hold-up.';
  if (hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, 'player', 'stun')
    || s.combat.projectiles.length || s.arsenal.flights.length) return 'Wait until the immediate danger has passed.';
  if (!Number.isFinite(s.player.cash) || s.player.cash + target.payout > CASH_LIMIT) return 'You cannot carry any more cash.';
  return null;
}

/** Shared by HUD and controls; a ready prompt always describes an actionable till. */
export function holdupStatus(s: GameState, world: WorldDefinition): HoldupStatus | null {
  // HUD and input callers carry the base city world. Match stepGame's unlocked
  // collision world so county counter prompts and their held controls agree.
  if (countyOpen(s)) world = openCountyWorld(world);
  const active = s.holdups.active, pending = s.holdups.pending;
  const target = holdupTarget(active?.targetId ?? pending?.targetId) ?? nearestCounter(s, world);
  if (!target) return null;
  const base = { target, targetId: target.id, title: target.name, staff: target.staff, payout: target.payout };
  if (active) return { ...base, phase: active.reported ? 'collecting' : 'starting',
    progress: Math.min(1, active.elapsed / HOLDUP_SECONDS), secondsLeft: Math.max(0, HOLDUP_SECONDS - active.elapsed),
    reason: active.reported ? 'Police called. Keep holding and stay at the counter for the cash.' : 'Keep holding to threaten the clerk. Release now to back out.', canHold: true };
  if (pending) return { ...base, payout: pending.cashTaken, phase: 'escape', progress: pending.cashTaken > 0 ? 1 : 0,
    secondsLeft: 0, reason: s.venue ? 'Police called. Leave through the marked exit and lose the pursuit.'
      : pending.cashTaken ? 'Police called. Lose the pursuit to secure the take.' : 'Police called. Lose the pursuit; the till remains locked.', canHold: false };
  const reason = unavailable(s, target);
  if (reason) return { ...base, phase: 'blocked', progress: 0, secondsLeft: 0, reason, canHold: false };
  const remaining = Math.max(0, (s.holdups.records[target.id]?.cooldownUntil ?? 0) - s.time);
  if (remaining > 0) return { ...base, phase: 'cooldown', progress: 0, secondsLeft: remaining,
    reason: `The till is locked after the report. Try again in ${Math.ceil(remaining / 60)} min.`, canHold: false };
  return { ...base, phase: 'ready', progress: 0, secondsLeft: HOLDUP_SECONDS,
    reason: 'Hold to demand the till. Police will be called.', canHold: true };
}

export function holdupServiceReason(s: GameState, targetId?: string): string | null {
  const active = s.holdups.active?.targetId, pending = s.holdups.pending?.targetId;
  return (active && (!targetId || targetId === active) || pending && (!targetId || targetId === pending))
    ? 'Service is suspended. The staff are responding to a hold-up.' : null;
}

export function holdupObjective(s: GameState, world: WorldDefinition): Objective | undefined {
  if (!s.holdups.active && !s.holdups.pending) return;
  const status = holdupStatus(s, world);
  if (!status) return;
  return { title: status.phase === 'escape' ? 'Lose the police' : `Hold-up · ${status.title}`,
    detail: status.reason ?? '', target: null,
    label: s.holdups.pending ? 'HOLD-UP · POLICE CALLED' : 'HOLD-UP · KEEP HOLDING', progress: status.progress };
}

function cancel(s: GameState, hooks: HoldupHooks, reason: string): void {
  const active = s.holdups.active;
  if (!active) return;
  s.holdups.active = null;
  const text = active.reported ? `${reason} No cash taken. The police report still stands.` : `${reason} No cash taken; no report made.`;
  hooks.emit('holdup_cancelled', { ref: active.targetId, text });
}

/** The held command cannot pay twice, carry progress to a different counter, or cancel an existing report. */
export function stepHoldup(s: GameState, input: GameInput, dt: number, world: WorldDefinition, hooks: HoldupHooks): void {
  const held = !!input.holdup, pressed = held && !s.holdups.held;
  s.holdups.held = held;
  // Input already applies the controller deadzone. Any remaining analog movement
  // moves the feet, even when it is too small to turn the body or play a walk cycle.
  const moving = Math.hypot(input.moveX, input.moveZ) > 0 || !!input.dodge || s.foot.dodgeTimer > 0;
  if (!s.holdups.active) {
    if (!pressed) return;
    const status = holdupStatus(s, world);
    if (!status) return;
    const capturable = hooks.canCapture();
    if (!status.canHold || moving || !capturable) {
      hooks.emit('holdup_blocked', { ref: status.targetId, text: moving ? 'Stand still at the counter before starting a hold-up.'
        : !capturable ? 'Finish the current job before starting a hold-up.' : status.reason ?? 'The counter is unavailable.' });
      return;
    }
    s.holdups.active = { targetId: status.targetId, elapsed: 0, reported: false };
    s.foot.attackTimer = 0;
    s.combat.burstRemaining = 0; s.combat.burstWeapon = null;
    if (s.venue) { s.venue.activity = null; s.venue.activityTime = 0; s.venue.arcade = undefined; }
    hooks.emit('holdup_started', { ref: status.targetId, text: `Demanding the till from ${status.staff}. Keep holding; release to stop.` });
  }
  const active = s.holdups.active, target = holdupTarget(active.targetId);
  if (!held || moving || !target || !atCounter(s, target, world) || s.recoveryTimer > 0 || s.player.health <= 0
    || hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, 'player', 'stun')) {
    cancel(s, hooks, !held ? 'You backed off.' : 'You left the counter.'); return;
  }
  if (!hooks.canCapture()) { cancel(s, hooks, 'The hold-up was interrupted.'); return; }
  const position = s.venue ?? s.player;
  s.player.heading = Math.atan2(target.staffPosition.x - position.x, position.z - target.staffPosition.z);
  active.elapsed += Math.min(dt, .05);
  if (!active.reported && active.elapsed >= HOLDUP_REPORT_SECONDS) {
    const venue = target.venueId ? venueById(target.venueId) : undefined;
    // Patrols need a drivable response point. A clothing till is reachable on
    // foot but cannot be the endpoint of a vehicle route through its fixtures.
    const reportAt = venue ? venueEntrance(venue, world) : target.reportPosition ?? target.position;
    if (!reportAt) { cancel(s, hooks, 'The counter is unavailable.'); return; }
    active.reported = true;
    const previous = s.holdups.records[target.id];
    s.holdups.records[target.id] = { attempts: Math.min(1_000_000, (previous?.attempts ?? 0) + 1),
      reportedAt: s.time, cooldownUntil: s.time + HOLDUP_COOLDOWN };
    s.holdups.pending = { targetId: target.id, position: { ...reportAt }, reportedAt: s.time, tier: target.tier, cashTaken: 0 };
    hooks.reportCrime(target.tier, reportAt);
    hooks.capture();
    hooks.emit('holdup_reported', { ref: target.id, text: `${target.staff} has triggered the alarm. Police called to ${target.name}.`,
      x: reportAt.x, z: reportAt.z });
  }
  if (active.elapsed < HOLDUP_SECONDS || !s.holdups.pending) return;
  const cash = Math.max(0, Math.min(target.payout, CASH_LIMIT - Math.floor(s.player.cash)));
  s.player.cash += cash;
  s.holdups.pending.cashTaken = cash;
  s.holdups.active = null;
  hooks.capture();
  hooks.emit('holdup_paid', { ref: target.id, value: cash, text: `$${cash} taken. ${s.venue ? 'Get to the exit.' : 'Get out of the shop.'} Lose the police to keep it.` });
}

/** Resolve only when the normal pursuit actually clears, never when the player goes indoors. */
export function secureHoldup(s: GameState, hooks: HoldupHooks): void {
  const report = s.holdups.pending;
  if (!report || s.wanted.phase !== 'clear') return;
  s.holdups.pending = null; s.holdups.active = null;
  hooks.capture();
  hooks.emit('holdup_escaped', { ref: report.targetId, value: report.cashTaken,
    text: report.cashTaken ? `Pursuit lost. The $${report.cashTaken} take is yours.` : 'Pursuit lost. The till remains locked after the report.' });
}

/** Recovery forfeits unsecured proceeds but keeps the till lockout and attempt receipt. */
export function forfeitHoldup(s: GameState, hooks: Pick<HoldupHooks, 'emit'>): void {
  const report = s.holdups.pending;
  if (!report) { s.holdups.active = null; return; }
  s.player.cash = Math.max(0, s.player.cash - report.cashTaken);
  s.holdups.pending = null; s.holdups.active = null;
  s.checkpoint.cash = s.player.cash;
  s.checkpoint.holdups = snapshotHoldups(s.holdups);
  hooks.emit('holdup_forfeited', { ref: report.targetId, value: report.cashTaken,
    text: report.cashTaken ? `The $${report.cashTaken} take was lost during recovery. The till remains locked.`
      : 'The hold-up ended during recovery. The till remains locked.' });
}
