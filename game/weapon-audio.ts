import type { WeaponId } from './arsenal';
import type { GameEvent, WeaponEffect, Vec2, WorldDefinition } from './core/types';
import { WEAPONS as CATALOG } from './weapon-catalog';
import { worldCollisionIndex } from './navigation';
import { seekerLineOfSight } from './core/weapon-targeting';

const reports: Record<WeaponId, string> = {
  kingfisher: 'pistol',
  switchback: 'automatic',
  coachlight: 'shotgun',
  relay: 'arc',
  'dead-letter': 'disc',
  'roman-candle': 'launch',
  'depth-charge': 'charge',
  eventide: 'gravity',
};
const takes: Record<string, readonly string[]> = {
  automatic: ['automatic-1', 'automatic-2'],
  shotgun: ['shotgun-1', 'shotgun-2'],
  blast: ['blast-1', 'blast-2'],
  stone: ['stone-1', 'stone-2'],
};
const levels: Record<string, number> = {
  pistol: 0.89,
  automatic: 0.59,
  shotgun: 1.05,
  arc: 0.62,
  disc: 0.74,
  launch: 0.94,
  charge: 0.38,
  gravity: 0.96,
  blast: 1.32,
  collapse: 1.17,
  well: 0.47,
  reload: 0.39,
  bounce: 0.46,
  stone: 0.51,
  metal: 0.62,
};
const base = (import.meta.env?.BASE_URL ?? './') + 'audio/arsenal/';

function nearbyFacade(world: WorldDefinition, at: Vec2): Vec2 | undefined {
  let best = 28 * 28,
    nearest: Vec2 | undefined;
  for (const box of worldCollisionIndex(world).query(at.x - 28, at.z - 28, at.x + 28, at.z + 28)) {
    if (box.height < 3) continue;
    const x = Math.max(box.x - box.width / 2, Math.min(at.x, box.x + box.width / 2));
    const z = Math.max(box.z - box.depth / 2, Math.min(at.z, box.z + box.depth / 2));
    const d = (x - at.x) ** 2 + (z - at.z) ** 2;
    if (d > 9 && d < best) {
      best = d;
      nearest = { x, z };
    }
  }
  return nearest;
}

/** Decoded one-shots share the game's effects bus and its master limiter. */
export class WeaponSoundBank {
  private buffers = new Map<string, AudioBuffer>();
  private turns = new Map<string, number>();
  private sources = new Set<AudioBufferSourceNode>();
  private loads = new AbortController();
  constructor(
    private context: AudioContext,
    private bus: GainNode,
  ) {}

  async preload(): Promise<void> {
    if (typeof this.context.decodeAudioData !== 'function') return;
    const files = Object.keys(levels).flatMap((key) => takes[key] ?? [key]);
    await Promise.all(
      files.map(async (file) => {
        try {
          const response = await fetch(base + file + '.ogg', { signal: this.loads.signal });
          if (!response.ok) return;
          const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
          if (!this.loads.signal.aborted) this.buffers.set(file, buffer);
        } catch {
          /* A missing asset leaves the immediate fallback available. */
        }
      }),
    );
  }

  play(fx: WeaponEffect, origin: Vec2, listener: Vec2, world?: WorldDefinition): boolean {
    const { weapon, kind } = fx;
    let cue: string;
    switch (kind) {
      case 'shot':
        cue = reports[weapon];
        break;
      case 'blast':
        cue = weapon === 'eventide' ? 'collapse' : 'blast';
        break;
      case 'well':
        cue = 'well';
        break;
      case 'reload':
        cue = weapon === 'depth-charge' || weapon === 'roman-candle' ? 'charge' : 'reload';
        break;
      default:
        cue = weapon === 'depth-charge' ? 'bounce' : fx.surface === 'metal' ? 'metal' : 'stone';
    }
    if (fx.surface === 'actor' && (kind === 'impact' || kind === 'bounce')) return true;
    const sounded = this.trigger(cue, origin, listener, 0, false, 1, world);
    if (sounded && world && (kind === 'blast' || (kind === 'shot' && ['pistol', 'automatic', 'shotgun', 'launch'].includes(cue)))) {
      const wall = nearbyFacade(world, origin);
      if (wall) this.trigger(cue, wall, listener, Math.hypot(wall.x - origin.x, wall.z - origin.z) / 340, true, 1, world);
    }
    if (kind === 'shot') {
      const contact = fx.traces?.find((t) => t.surface === 'metal') ?? fx.traces?.find((t) => t.surface === 'stone');
      if (contact?.surface) this.trigger(contact.surface, contact.to, listener, 0.032, false, 1, world);
    }
    return sounded;
  }

  /** Catalog weapons reuse the recorded takes where one fits: the report, launch, blast, stun arc,
   * reload and the bullet's stone or metal contact. Returns false to keep the synthesized cue. */
  playCatalog(event: GameEvent, listener: Vec2, world?: WorldDefinition): boolean {
    const shot = event.shot;
    if (event.key === 'weapon_fired' && shot) {
      const weapon = CATALOG[shot.weapon];
      // Suppressed fire and the flame stream use the city bank's own recordings.
      if (weapon.mode === 'beam' || weapon.noiseRadius < 40 && weapon.effect !== 'stun') return false;
      const heavy = weapon.category === 'precision' || weapon.category === 'heavy' || weapon.damage >= 50;
      // Shotguns and slow heavy guns share the scattergun boom; precision rifles use a weighted pistol report.
      const boom = weapon.category === 'shotgun' || weapon.category === 'heavy' && !weapon.automatic;
      const cue = weapon.effect === 'stun' ? 'arc' : weapon.mode === 'projectile' ? 'launch' : boom ? 'shotgun'
        : weapon.automatic || weapon.burstCount ? 'automatic' : 'pistol';
      const muzzle = { x: shot.fromX, z: shot.fromZ };
      const rate = weapon.id === 'heavy-sniper' ? .74 : weapon.silhouette === 'revolver' ? .81
        : weapon.category === 'rifle' ? .91 : weapon.id === 'micro-smg' ? 1.13
          : weapon.id === 'auto-shotgun' ? .94 : heavy && cue !== 'shotgun' ? .84 : 1;
      const played = this.trigger(cue, muzzle, listener, 0, false, rate, world);
      if (played && world && weapon.effect !== 'stun') {
        const wall = nearbyFacade(world, muzzle);
        if (wall) this.trigger(cue, wall, listener, Math.hypot(wall.x - muzzle.x, wall.z - muzzle.z) / 340, true, rate, world);
      }
      if (played && shot.hitKind === 'metal') this.trigger('metal', { x: shot.toX, z: shot.toZ }, listener, .03, false, 1, world);
      else if (played && shot.hitKind === 'concrete') this.trigger('stone', { x: shot.toX, z: shot.toZ }, listener, .03, false, 1, world);
      return played;
    }
    const at = { x: event.x ?? listener.x, z: event.z ?? listener.z };
    if (event.key === 'weapon_reload') return this.trigger('reload', at, listener);
    if (event.effect?.kind === 'explosion') {
      const played = this.trigger('blast', at, listener, 0, false, 1, world);
      const wall = played && world ? nearbyFacade(world, at) : undefined;
      if (wall) this.trigger('blast', wall, listener, Math.hypot(wall.x - at.x, wall.z - at.z) / 340, true, .91, world);
      return played;
    }
    if (event.effect?.kind === 'stun') return this.trigger('arc', at, listener);
    return false;
  }

  private trigger(cue: string, at: Vec2, listener: Vec2, delay = 0, reflection = false, rate = 1, world?: WorldDefinition): boolean {
    const next = this.turns.get(cue) ?? 0;
    const turn = reflection ? Math.max(0, next - 1) : next;
    const group = takes[cue] ?? [cue];
    const buffer = this.buffers.get(group[turn % group.length]) ?? group.map((k) => this.buffers.get(k)).find(Boolean);
    if (!buffer) return false;
    if (this.sources.size >= 32) return true;
    if (!reflection) this.turns.set(cue, turn + 1);
    const dx = at.x - listener.x,
      distance = Math.hypot(dx, at.z - listener.z);
    const muffled = !!world && distance > 2 && !seekerLineOfSight(at, listener, world, 1.5);
    const source = this.context.createBufferSource(),
      gain = this.context.createGain();
    const filter = this.context.createBiquadFilter(),
      pan = this.context.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = [1, 0.979, 1.016, 0.989, 1.027][turn % 5] * rate;
    filter.type = 'lowpass';
    filter.Q.value = 0.58;
    filter.frequency.value = (muffled ? 1400 : reflection ? 2400 : 19000) / (1 + distance * 0.052);
    gain.gain.value = (levels[cue] * (reflection ? 0.17 : 1) * (muffled ? .38 : 1)) / (1 + distance * 0.042);
    pan.pan.value = Math.max(-0.78, Math.min(0.78, dx / (11 + distance)));
    source.connect(filter);
    filter.connect(pan);
    pan.connect(gain);
    gain.connect(this.bus);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      source.disconnect();
      filter.disconnect();
      pan.disconnect();
      gain.disconnect();
    };
    source.start(this.context.currentTime + delay + Math.min(distance / 340, 0.18));
    return true;
  }

  silence(): void {
    for (const source of this.sources) source.stop();
    this.sources.clear();
  }

  dispose(): void {
    this.loads.abort();
    this.silence();
    this.buffers.clear();
  }
}
