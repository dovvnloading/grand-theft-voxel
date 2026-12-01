import type { WeaponId } from '../weapon-catalog';

/** Presentation only: these curves never advance ammunition, damage or reload timers. */
export interface WeaponPose {
  weapon: WeaponId;
  recoil: number;
  cycle: number;
  reload: number;
  magazine: number;
  chamber: number;
  support: number;
  shell: number;
  equip: number;
  swayX: number;
  swayY: number;
  roll: number;
}

export interface WeaponPresentationFrame {
  equipped: WeaponId;
  shotSerial: number;
  /** null when not reloading; otherwise 0 at the start and 1 at completion. */
  reloadProgress: number | null;
  dt: number;
  time: number;
  movement?: number;
  gaitPhase?: number;
  sprinting?: boolean;
  reducedMotion?: boolean;
}

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const smooth = (start: number, end: number, value: number): number => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const envelope = (value: number, start: number, peak: number, end: number): number =>
  smooth(start, peak, value) * (1 - smooth(peak, end, value));

export type DetailedWeaponId = 'sidearm' | 'automatic' | 'scattergun';
export function isDetailedWeapon(weapon: WeaponId): weapon is DetailedWeaponId {
  return weapon === 'sidearm' || weapon === 'automatic' || weapon === 'scattergun';
}

const RESPONSE: Readonly<Record<DetailedWeaponId, { frequency: number; damping: number; impulse: number; cycle: number }>> = {
  sidearm: { frequency: 29, damping: .68, impulse: 27, cycle: .115 },
  automatic: { frequency: 37, damping: .72, impulse: 22, cycle: .082 },
  scattergun: { frequency: 24, damping: .66, impulse: 35, cycle: .54 },
};

/** Reused by the model, tests and visual bench; reload audio shares these phase landmarks. */
export function sampleWeaponPose(weapon: WeaponId, shotAge: number, recoil: number, equip: number,
  reloadProgress: number | null, time: number, movement = 0, gaitPhase = 0, reducedMotion = false): WeaponPose {
  const isReloading = reloadProgress !== null, progress = clamp(reloadProgress ?? 0);
  const scattergun = weapon === 'scattergun';
  const reload = isReloading ? smooth(0, .14, progress) * (1 - smooth(.88, 1, progress)) : 0;
  const magazine = isReloading && !scattergun ? smooth(.14, .28, progress) * (1 - smooth(.45, .62, progress)) : 0;
  const chamber = isReloading ? envelope(progress, .75, .84, .91) : 0;
  const shell = isReloading && scattergun
    ? Math.max(envelope(progress, .16, .22, .30), envelope(progress, .37, .43, .51), envelope(progress, .58, .64, .72)) : 0;
  const cycle = !isDetailedWeapon(weapon) ? 0 : scattergun
    ? envelope(shotAge, .13, .31, .54)
    : envelope(shotAge, 0, .026, RESPONSE[weapon].cycle);
  const moving = clamp(movement), walking = Math.sin(gaitPhase);
  // Motion accessibility removes recoil, pumping, sway and draw flourishes. A static
  // lowered reload silhouette remains readable until the authoritative reload ends.
  return {
    weapon,
    recoil: reducedMotion ? 0 : clamp(recoil, -.12, 1.4),
    cycle: reducedMotion ? 0 : cycle,
    reload: reducedMotion ? (isReloading ? .55 : 0) : reload,
    magazine: reducedMotion ? 0 : magazine,
    chamber: reducedMotion ? 0 : chamber,
    support: reducedMotion ? 0 : scattergun ? shell : magazine,
    shell: reducedMotion ? 0 : shell,
    equip: reducedMotion ? 1 : clamp(equip),
    swayX: reducedMotion ? 0 : Math.sin(time * 1.7) * .004 + walking * .013 * moving,
    swayY: reducedMotion ? 0 : Math.sin(time * 2.2) * .004 + Math.cos(gaitPhase * 2) * .008 * moving,
    roll: reducedMotion ? 0 : walking * .025 * moving,
  };
}

/** An exact damped spring keeps the shot impulse/settle consistent at 30/60/144 Hz. */
export class WeaponPresentation {
  private initialized = false;
  private equipped: WeaponId = 'unarmed';
  private serial = 0;
  private displacement = 0;
  private velocity = 0;
  private shotAge = 10;
  private equipAge = 10;

  reset(): void {
    this.initialized = false; this.equipped = 'unarmed'; this.serial = 0;
    this.displacement = 0; this.velocity = 0; this.shotAge = 10; this.equipAge = 10;
  }

  update(frame: WeaponPresentationFrame): WeaponPose {
    const dt = clamp(frame.dt, 0, .1), changed = this.initialized && frame.equipped !== this.equipped;
    if (!this.initialized || changed || frame.shotSerial < this.serial) {
      this.displacement = 0; this.velocity = 0; this.shotAge = 10;
      this.equipAge = changed ? 0 : 10;
      this.serial = frame.shotSerial; this.equipped = frame.equipped; this.initialized = true;
    }
    if (frame.reducedMotion || !isDetailedWeapon(frame.equipped)) {
      this.displacement = 0; this.velocity = 0; this.shotAge = 10;
      // Accessibility changes retire a draw in progress, even while paused. Turning
      // motion back on must not resurrect the lowered pose from before the toggle.
      if (frame.reducedMotion) this.equipAge = 10;
    } else if (frame.shotSerial > this.serial) {
      const response = RESPONSE[frame.equipped];
      this.velocity += response.impulse * Math.min(3, frame.shotSerial - this.serial);
      this.shotAge = 0;
    }
    this.serial = frame.shotSerial;
    this.shotAge += dt; this.equipAge += dt;
    if (isDetailedWeapon(frame.equipped) && !frame.reducedMotion && dt > 0) {
      const { frequency, damping } = RESPONSE[frame.equipped];
      const decay = damping * frequency, oscillation = frequency * Math.sqrt(1 - damping * damping);
      const e = Math.exp(-decay * dt), c = Math.cos(oscillation * dt), s = Math.sin(oscillation * dt);
      const x = this.displacement, v = this.velocity, b = (v + decay * x) / oscillation;
      this.displacement = e * (x * c + b * s);
      this.velocity = e * (v * c - (decay * b + oscillation * x) * s);
    }
    const equip = smooth(0, frame.equipped === 'scattergun' ? .34 : .24, this.equipAge);
    return sampleWeaponPose(frame.equipped, this.shotAge, this.displacement, equip, frame.reloadProgress,
      frame.time, (frame.movement ?? 0) * (frame.sprinting ? 1.25 : 1), frame.gaitPhase ?? 0, frame.reducedMotion ?? false);
  }
}
