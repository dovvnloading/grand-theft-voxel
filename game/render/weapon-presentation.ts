import { WEAPONS, type WeaponId } from '../weapon-catalog';
import type { Equipment as ArsenalEquipment, WeaponId as ArsenalWeaponId } from '../arsenal';

export type WeaponMechanism = 'none' | 'slide' | 'bolt' | 'pump' | 'break' | 'revolver' | 'rotary' | 'launcher' | 'cell' | 'disc' | 'charge' | 'field';
export type WeaponGrip = 'one-hand' | 'long-gun' | 'heavy' | 'thrown';
interface PoseChannels {
  recoil: number; cycle: number; reload: number; magazine: number; chamber: number;
  support: number; shell: number; equip: number; swayX: number; swayY: number; roll: number;
  /** Shared carry-to-aim weight, including the brief ready hold after a shot. */
  aim: number;
  /** Normalized opening and bounded, continuous rotor phase. */
  open: number; spin: number; action: number;
  mechanism: WeaponMechanism; grip: WeaponGrip;
}
/** Presentation only: these curves never advance ammunition, damage or reload timers. */
export interface WeaponPose extends PoseChannels { weapon: WeaponId }
export interface ArsenalWeaponPose extends PoseChannels { weapon: ArsenalEquipment }
interface PresentationFrame {
  shotSerial: number;
  /** null when not reloading; otherwise 0 at the start and 1 at completion. */
  reloadProgress: number | null;
  /** The simulation's smoothed deliberate aim. Omitted by legacy ready-pose callers. */
  aimBlend?: number;
  /** Current weapon's discharge timer; disambiguates a shot and switch between render frames. */
  discharging?: boolean;
  dt: number; time: number; movement?: number; gaitPhase?: number; sprinting?: boolean; reducedMotion?: boolean;
}
export interface WeaponPresentationFrame extends PresentationFrame { equipped: WeaponId }
export interface ArsenalPresentationFrame extends PresentationFrame { equipped: ArsenalEquipment }

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const smooth = (start: number, end: number, value: number): number => {
  const t = clamp((value - start) / (end - start)); return t * t * (3 - 2 * t);
};
const envelope = (value: number, start: number, peak: number, end: number): number =>
  smooth(start, peak, value) * (1 - smooth(peak, end, value));
export type DetailedWeaponId = Exclude<WeaponId, 'unarmed'>;
/** Every carried firearm has a mechanical rig; melee and field gear retain action silhouettes. */
export function isDetailedWeapon(weapon: WeaponId): weapon is DetailedWeaponId {
  return weapon !== 'unarmed' && ['hitscan', 'projectile', 'beam'].includes(WEAPONS[weapon].mode);
}
interface Response { frequency: number; damping: number; impulse: number; cycle: number; draw: number; mechanism: WeaponMechanism; grip: WeaponGrip }
const RESPONSES = {
  none: { frequency: 29, damping: .7, impulse: 0, cycle: .1, draw: .24, mechanism: 'none', grip: 'one-hand' },
  sidearm: { frequency: 29, damping: .68, impulse: 27, cycle: .115, draw: .24, mechanism: 'slide', grip: 'one-hand' },
  automatic: { frequency: 37, damping: .72, impulse: 22, cycle: .082, draw: .24, mechanism: 'bolt', grip: 'long-gun' },
  scattergun: { frequency: 24, damping: .66, impulse: 35, cycle: .54, draw: .34, mechanism: 'pump', grip: 'long-gun' },
  heavy: { frequency: 23, damping: .71, impulse: 34, cycle: .16, draw: .34, mechanism: 'slide', grip: 'one-hand' },
  revolver: { frequency: 22, damping: .67, impulse: 36, cycle: .28, draw: .32, mechanism: 'revolver', grip: 'one-hand' },
  rifle: { frequency: 31, damping: .72, impulse: 26, cycle: .12, draw: .32, mechanism: 'bolt', grip: 'long-gun' },
  precision: { frequency: 23, damping: .70, impulse: 39, cycle: .76, draw: .43, mechanism: 'bolt', grip: 'long-gun' },
  break: { frequency: 22, damping: .66, impulse: 40, cycle: .14, draw: .33, mechanism: 'break', grip: 'long-gun' },
  rotary: { frequency: 32, damping: .82, impulse: 17, cycle: .08, draw: .53, mechanism: 'rotary', grip: 'heavy' },
  launcher: { frequency: 19, damping: .76, impulse: 38, cycle: .28, draw: .46, mechanism: 'launcher', grip: 'heavy' },
  cell: { frequency: 32, damping: .82, impulse: 17, cycle: .25, draw: .32, mechanism: 'cell', grip: 'long-gun' },
  disc: { frequency: 25, damping: .76, impulse: 25, cycle: .29, draw: .38, mechanism: 'disc', grip: 'long-gun' },
  charge: { frequency: 24, damping: .8, impulse: 10, cycle: .34, draw: .28, mechanism: 'charge', grip: 'thrown' },
  field: { frequency: 18, damping: .72, impulse: 35, cycle: .43, draw: .48, mechanism: 'field', grip: 'heavy' },
} as const satisfies Record<string, Response>;
// Mechanism and grip are independent: a powered pistol is still a pistol,
// and a tank-fed projector needs a supported heavy stance rather than a rifle pose.
const COMPACT_AUTOMATIC: Response = { ...RESPONSES.automatic, grip: 'one-hand' };
const AUTOMATIC_PISTOL: Response = { ...COMPACT_AUTOMATIC, mechanism: 'slide' };
const HANDHELD_CELL: Response = { ...RESPONSES.cell, grip: 'one-hand' };
const HEAVY_CELL: Response = { ...RESPONSES.cell, grip: 'heavy' };
const SUPPORT_WEAPON: Response = { ...RESPONSES.rifle, grip: 'heavy' };
function responseFor(weapon: WeaponId): Response {
  if (weapon === 'unarmed' || !isDetailedWeapon(weapon)) return RESPONSES.none;
  if (weapon === 'sidearm' || weapon === 'automatic' || weapon === 'scattergun') return RESPONSES[weapon];
  const definition = WEAPONS[weapon];
  if (definition.silhouette === 'minigun') return RESPONSES.rotary;
  if (definition.silhouette === 'launcher') return RESPONSES.launcher;
  if (definition.silhouette === 'revolver') return RESPONSES.revolver;
  if (definition.effect === 'stun') return HANDHELD_CELL;
  if (definition.mode === 'beam') return HEAVY_CELL;
  if (definition.silhouette === 'pistol') return definition.automatic ? AUTOMATIC_PISTOL
    : definition.damage >= 48 ? RESPONSES.heavy : RESPONSES.sidearm;
  if (definition.silhouette === 'shotgun') return definition.magazineSize <= 2 ? RESPONSES.break : definition.automatic ? RESPONSES.rifle : RESPONSES.scattergun;
  if (definition.silhouette === 'sniper' && !definition.automatic && definition.interval >= .9) return RESPONSES.precision;
  if (definition.silhouette === 'smg') return RESPONSES.automatic;
  if (definition.silhouette === 'lmg') return SUPPORT_WEAPON;
  return RESPONSES.rifle;
}
const ARSENAL_RESPONSES: Readonly<Record<ArsenalWeaponId, Response>> = {
  kingfisher: RESPONSES.sidearm, switchback: COMPACT_AUTOMATIC, coachlight: RESPONSES.break,
  relay: RESPONSES.cell, 'dead-letter': RESPONSES.disc, 'roman-candle': RESPONSES.launcher,
  'depth-charge': RESPONSES.charge, eventide: RESPONSES.field,
};
/** Shared by HUD phase text and mechanical foley; no rendering dependency. */
export function weaponMechanism(weapon: WeaponId): WeaponMechanism { return responseFor(weapon).mechanism; }
export function arsenalWeaponMechanism(weapon: ArsenalEquipment): WeaponMechanism {
  return weapon === 'unarmed' ? 'none' : ARSENAL_RESPONSES[weapon].mechanism;
}
function sampleChannels(response: Response, shotAge: number, recoil: number, equip: number,
  reloadProgress: number | null, time: number, movement: number, gaitPhase: number, reducedMotion: boolean, spin = 0, aimBlend = 1): PoseChannels {
  const isReloading = reloadProgress !== null, progress = clamp(reloadProgress ?? 0), kind = response.mechanism;
  const pump = kind === 'pump', hinged = kind === 'break' || kind === 'revolver';
  const reload = isReloading ? smooth(0, .14, progress) * (1 - smooth(.88, 1, progress)) : 0;
  const magazine = isReloading && !pump && !hinged ? smooth(.14, .28, progress) * (1 - smooth(.45, .62, progress)) : 0;
  const chamber = isReloading ? envelope(progress, .75, .84, .91) : 0;
  const shell = isReloading && pump
    ? Math.max(envelope(progress, .16, .22, .30), envelope(progress, .37, .43, .51), envelope(progress, .58, .64, .72))
    : isReloading && hinged ? envelope(progress, .35, .56, .76) : 0;
  const open = isReloading && hinged ? smooth(.08, .24, progress) * (1 - smooth(.73, .91, progress))
    : isReloading && ['launcher', 'rotary', 'cell', 'field', 'disc'].includes(kind) ? smooth(.1, .22, progress) * (1 - smooth(.68, .86, progress)) : 0;
  const cycle = kind === 'none' ? 0 : pump ? envelope(shotAge, .13, .31, .54)
    : response === RESPONSES.precision ? envelope(shotAge, .12, .36, .76)
    : envelope(shotAge, 0, kind === 'revolver' ? .07 : .026, response.cycle);
  const moving = clamp(movement), gait = Number.isFinite(gaitPhase) ? gaitPhase : 0;
  const walking = Math.sin(gait), clock = Number.isFinite(time) ? time : 0;
  return {
    recoil: reducedMotion ? 0 : clamp(recoil, -.12, 1.4), cycle: reducedMotion ? 0 : cycle,
    reload: reducedMotion ? (isReloading ? .55 : 0) : reload,
    magazine: reducedMotion ? 0 : magazine, chamber: reducedMotion ? 0 : chamber,
    support: reducedMotion ? 0 : pump || hinged ? shell : magazine,
    shell: reducedMotion ? 0 : shell, equip: reducedMotion ? 1 : clamp(equip),
    aim: clamp(aimBlend),
    swayX: reducedMotion ? 0 : Math.sin(clock * 1.7) * .004 + walking * .013 * moving,
    swayY: reducedMotion ? 0 : Math.sin(clock * 2.2) * .004 + Math.cos(gait * 2) * .008 * moving,
    roll: reducedMotion ? 0 : walking * .025 * moving,
    open: reducedMotion ? 0 : open, spin: reducedMotion ? 0 : spin,
    action: reducedMotion ? 0 : 1 - smooth(.04, kind === 'charge' ? .4 : .22, shotAge),
    mechanism: kind, grip: response.grip,
  };
}
/** Reload audio shares these normalized phase landmarks. No simulation state is changed. */
export function sampleWeaponPose(weapon: WeaponId, shotAge: number, recoil: number, equip: number,
  reloadProgress: number | null, time: number, movement = 0, gaitPhase = 0, reducedMotion = false, aimBlend = 1): WeaponPose {
  const response = responseFor(weapon);
  const aim = Math.max(clamp(aimBlend), response.mechanism === 'none' ? 0 : 1 - smooth(.12, .38, shotAge));
  return { weapon, ...sampleChannels(response, shotAge, recoil, equip, reloadProgress, time, movement, gaitPhase, reducedMotion, 0, aim) };
}

/** Exact damped spring and rotor inertia keep handling stable across refresh rates. */
class PresentationMotion {
  private initialized = false;
  private equipped = 'unarmed';
  private serial = 0;
  private displacement = 0;
  private velocity = 0;
  private shotAge = 10;
  private readyAge = 10;
  private equipAge = 10;
  private rotorSpeed = 0;
  private rotorAngle = 0;
  reset(): void {
    this.initialized = false; this.equipped = 'unarmed'; this.serial = 0;
    this.displacement = 0; this.velocity = 0; this.shotAge = 10; this.readyAge = 10; this.equipAge = 10;
    this.rotorSpeed = 0; this.rotorAngle = 0;
  }
  update(frame: PresentationFrame & { equipped: string }, response: Response): PoseChannels {
    const dt = clamp(frame.dt, 0, .1), changed = this.initialized && frame.equipped !== this.equipped;
    const newShots = this.initialized
      ? (!changed || frame.discharging ? Math.max(0, frame.shotSerial - this.serial) : 0)
      // A live discharge may precede the first rendered frame. Saved shot
      // counters alone still cannot replay recoil when loading a checkpoint.
      : frame.discharging && frame.shotSerial > 0 ? 1 : 0;
    if (!this.initialized || changed || frame.shotSerial < this.serial) {
      this.displacement = 0; this.velocity = 0; this.shotAge = 10; this.readyAge = 10; this.rotorSpeed = 0; this.rotorAngle = 0;
      this.equipAge = changed ? 0 : 10;
      this.serial = frame.shotSerial; this.equipped = frame.equipped; this.initialized = true;
    }
    if (newShots > 0 && response.mechanism !== 'none') {
      this.readyAge = 0;
      // A real discharge has already cleared the draw. Do not depict a shot
      // coming from a lowered prop when several fixed steps preceded this frame.
      this.equipAge = Math.max(this.equipAge, response.draw);
    }
    if (frame.reducedMotion || response.mechanism === 'none') {
      this.displacement = 0; this.velocity = 0; this.shotAge = 10; this.rotorSpeed = 0; this.rotorAngle = 0;
      if (frame.reducedMotion) this.equipAge = 10;
    } else if (newShots > 0) {
      this.velocity += response.impulse * Math.min(3, newShots);
      this.shotAge = 0;
    }
    this.serial = frame.shotSerial;
    this.shotAge += dt; this.readyAge += dt; this.equipAge += dt;
    if (response.mechanism !== 'none' && !frame.reducedMotion && dt > 0) {
      const { frequency, damping } = response;
      const decay = damping * frequency, oscillation = frequency * Math.sqrt(1 - damping * damping);
      const e = Math.exp(-decay * dt), c = Math.cos(oscillation * dt), s = Math.sin(oscillation * dt);
      const x = this.displacement, v = this.velocity, b = (v + decay * x) / oscillation;
      this.displacement = e * (x * c + b * s);
      this.velocity = e * (v * c - (decay * b + oscillation * x) * s);
      const spinning = response.mechanism === 'rotary' || response.mechanism === 'disc';
      const target = spinning && this.shotAge < .16 && frame.reloadProgress === null ? (response.mechanism === 'rotary' ? 43 : 29) : 0;
      const rate = target ? 17 : 3.8, fade = Math.exp(-rate * dt), before = this.rotorSpeed;
      this.rotorSpeed = target + (before - target) * fade;
      this.rotorAngle = (this.rotorAngle + target * dt + (before - target) * (1 - fade) / rate) % (Math.PI * 2);
    }
    const aim = Math.max(clamp(frame.aimBlend ?? 1), response.mechanism === 'none' ? 0 : 1 - smooth(.12, .38, this.readyAge));
    return sampleChannels(response, this.shotAge, this.displacement, smooth(0, response.draw, this.equipAge), frame.reloadProgress,
      frame.time, (frame.movement ?? 0) * (frame.sprinting ? 1.25 : 1), frame.gaitPhase ?? 0, frame.reducedMotion ?? false, this.rotorAngle, aim);
  }
}
export class WeaponPresentation {
  private motion = new PresentationMotion();
  reset(): void { this.motion.reset(); }
  update(frame: WeaponPresentationFrame): WeaponPose { return { weapon: frame.equipped, ...this.motion.update(frame, responseFor(frame.equipped)) }; }
}
export class ArsenalWeaponPresentation {
  private motion = new PresentationMotion();
  reset(): void { this.motion.reset(); }
  update(frame: ArsenalPresentationFrame): ArsenalWeaponPose {
    return { weapon: frame.equipped, ...this.motion.update(frame, frame.equipped === 'unarmed' ? RESPONSES.none : ARSENAL_RESPONSES[frame.equipped]) };
  }
}
