import type { Vec2 } from './core/types';
import type { NightlifeFrame, NightlifeSpotFrame } from './nightlife-events';

const base = import.meta.env?.BASE_URL ?? './';
const selections = {
  dance: ['mus-sf-01', 'mus-sf-04', 'mus-sf-02', 'mus-sf-05'],
  music: ['mus-bh-03', 'mus-bh-01', 'mus-bh-05'],
  arcade: ['mus-sf-05', 'mus-da-03'],
  live: ['mus-wc-02', 'mus-wc-04', 'mus-wc-03'],
  session: ['mus-ir-02', 'mus-ir-05', 'mus-ir-03'],
  records: ['mus-bh-01', 'mus-da-02', 'mus-bh-04'],
} as const;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const hash = (value: string) => [...value].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 0);

function program(spot: NightlifeSpotFrame): readonly string[] | undefined {
  const event = spot.event && spot.event.intensity > .03 ? spot.event : undefined;
  if (event?.kind === 'cinema') return;
  if (event?.kind === 'live-music') return spot.kind === 'social' ? selections.session : selections.live;
  if (event?.kind === 'records') return selections.records;
  return spot.kind === 'music' || spot.kind === 'dance' || spot.kind === 'arcade' ? selections[spot.kind] : undefined;
}

/** One reusable music voice for the nearest room or stage. A street never starts fourteen players. */
export class NightlifeSoundscape {
  private readonly element = new Audio();
  private readonly source: MediaElementAudioSourceNode;
  private readonly filter: BiquadFilterNode;
  private readonly gain: GainNode;
  private readonly pan: StereoPannerNode;
  private selected = '';
  private programKey = '';
  private tracks: readonly string[] = [];
  private track = 0;
  private generation = 0;
  private failures = 0;
  private pending = false;
  private retry = 0;
  private nextUpdate = 0;
  private silentSince = 0;
  private disposed = false;

  constructor(private ctx: AudioContext, output: AudioNode) {
    this.element.preload = 'none';
    this.source = ctx.createMediaElementSource(this.element);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = .5;
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    this.pan = ctx.createStereoPanner();
    this.source.connect(this.filter).connect(this.gain).connect(this.pan).connect(output);
    this.element.onended = () => {
      if (!this.tracks.length || this.disposed) return;
      this.failures = 0;
      this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    };
    this.element.onerror = () => { if (!this.disposed && this.element.error) this.failed(); };
  }

  private loadTrack(): void {
    this.generation++;
    this.element.pause(); this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.element.src = `${base}radio/${this.tracks[this.track]}.mp3`; this.retry = 0;
  }

  private failed(): void {
    if (!this.tracks.length || this.disposed || this.retry === Infinity) return;
    // Try the rest of this program, then one delayed pass. A missing asset must
    // not produce a permanent request loop; the next room or night can retry.
    if (++this.failures >= this.tracks.length * 2) {
      this.generation++; this.retry = Infinity; this.element.pause();
      return;
    }
    this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    this.retry = this.ctx.currentTime + (this.failures >= this.tracks.length ? 20 : 2);
  }

  update(frame: NightlifeFrame | undefined, listener: Vec2, music: number, speaking: boolean, radioOn: boolean, altitude = 0): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    if (now < this.nextUpdate) return; this.nextUpdate = now + .09;
    let best: { spot: NightlifeSpotFrame; strength: number; distance: number; tracks: readonly string[] } | undefined;
    let current: typeof best;
    for (const spot of frame?.spots ?? []) {
      if (spot.energy <= .04) continue;
      const tracks = program(spot); if (!tracks) continue;
      const distance = Math.hypot(spot.x - listener.x, spot.z - listener.z, Math.max(0, altitude));
      const reach = spot.outdoors ? 72 : spot.kind === 'dance' ? 42 : 29;
      const strength = clamp(1 - distance / reach) ** 2 * spot.energy;
      if (strength <= .008) continue;
      const candidate = { spot, strength, distance, tracks };
      if (spot.id === this.selected) current = candidate;
      if (!best || strength > best.strength) best = candidate;
    }
    // Hold a room across its doorway instead of swapping songs at every tiny step.
    if (current && best && current.strength >= best.strength * .72) best = current;
    if (!best || music <= 0) {
      this.gain.gain.setTargetAtTime(0, now, .28);
      if (!this.silentSince) this.silentSince = now;
      if (now - this.silentSince > 1.3 && !this.element.paused) {
        this.generation++; this.element.pause();
      }
      return;
    }
    this.silentSince = 0;
    const { spot, strength, distance, tracks } = best;
    const activeEvent = spot.event && spot.event.intensity > .03 ? spot.event.id : 'residents';
    const key = `${spot.id}:${frame!.night}:${activeEvent}`;
    if (this.programKey !== key) {
      this.selected = spot.id; this.programKey = key; this.tracks = tracks;
      this.failures = 0;
      this.track = (hash(spot.id) + Math.max(0, frame!.night) + (activeEvent === 'residents' ? 0 : 1)) % tracks.length;
      this.loadTrack();
    }
    const level = clamp(music) * strength * (spot.outdoors ? .34 : .25) * (speaking ? .2 : 1) * (radioOn ? .43 : 1);
    this.gain.gain.setTargetAtTime(level, now, .28);
    this.pan.pan.setTargetAtTime(Math.tanh((spot.x - listener.x) / 20) * .78, now, .18);
    this.filter.frequency.setTargetAtTime((spot.outdoors ? 10500 : 2300) / (1 + distance * .045), now, .25);
    if (this.element.paused && !this.pending && now >= this.retry) {
      const generation = this.generation;
      this.pending = true;
      void this.element.play().catch(error => {
        if (this.disposed || generation !== this.generation) return;
        if (this.element.error && error?.name !== 'NotAllowedError') this.failed();
        else this.retry = this.ctx.currentTime + 15;
      }).finally(() => { this.pending = false; });
    }
  }

  pause(): void {
    this.generation++;
    this.element.pause(); const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now); this.gain.gain.setValueAtTime(0, now);
    this.nextUpdate = 0; this.silentSince = 0;
  }

  dispose(): void {
    this.disposed = true; this.pause(); this.element.onended = null; this.element.onerror = null;
    this.element.removeAttribute('src'); this.element.load();
    for (const node of [this.source, this.filter, this.gain, this.pan]) node.disconnect();
  }
}
