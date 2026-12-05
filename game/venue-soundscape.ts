import type { VenueDefinition } from './venue-types';
import type { Vec2 } from './core/types';

export interface VenueAudioFrame {
  venue: VenueDefinition; listener: Vec2; live: boolean; music: number; listening: boolean; speaking: boolean;
}
const base = import.meta.env?.BASE_URL ?? './';
const selections: Partial<Record<VenueDefinition['style'], readonly string[]>> = {
  club: ['mus-sf-01', 'mus-sf-02', 'mus-sf-03'], disco: ['mus-sf-04', 'mus-sf-05', 'mus-sf-02'],
  cocktail: ['mus-bh-03', 'mus-bh-01', 'mus-bh-05'], pub: ['mus-ir-02', 'mus-ir-05', 'mus-ir-03'],
  diner: ['mus-bh-02', 'mus-bh-04'], hotel: ['mus-bh-05', 'mus-bh-03'], arcade: ['mus-sf-05', 'mus-da-03'],
  records: ['mus-bh-01', 'mus-da-02'], radio: ['mus-wc-01', 'mus-wc-03', 'mus-wc-05'],
  theater: ['mus-wc-02', 'mus-wc-04'], union: ['mus-bh-04', 'mus-bh-02'],
};

/** Two reusable streaming voices; twenty visits never retain twenty soundscapes. */
export class VenueSoundscape {
  private musicElement = new Audio(); private airElement = new Audio();
  private musicSource: MediaElementAudioSourceNode; private airSource: MediaElementAudioSourceNode;
  private filter: BiquadFilterNode; private musicGain: GainNode; private airGain: GainNode; private pan: StereoPannerNode;
  private venueId = ''; private tracks: readonly string[] = []; private track = 0; private roomTone = '';
  private nextUpdate = 0; private musicPending = false; private airPending = false;
  private musicRetry = 0; private airRetry = 0; private disposed = false;
  // Each source gets a generation so a late play() result or error from an
  // earlier track or visit can never back off the current one.
  private musicGen = 0; private airGen = 0; private musicFailures = 0; private airFailures = 0;

  constructor(private ctx: AudioContext, ambienceOutput: AudioNode, musicOutput: AudioNode) {
    this.musicElement.preload = this.airElement.preload = 'none'; this.airElement.loop = true;
    this.musicSource = ctx.createMediaElementSource(this.musicElement); this.airSource = ctx.createMediaElementSource(this.airElement);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = .6;
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0;
    this.airGain = ctx.createGain(); this.airGain.gain.value = 0; this.pan = ctx.createStereoPanner();
    this.musicSource.connect(this.filter).connect(this.musicGain).connect(this.pan).connect(musicOutput);
    this.airSource.connect(this.airGain).connect(ambienceOutput);
    this.musicElement.onended = () => {
      if (!this.tracks.length || this.disposed) return;
      this.musicFailures = 0; this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    };
    this.musicElement.onerror = () => { if (!this.disposed && this.musicElement.error) this.musicFailed(); };
    this.airElement.onerror = () => { if (!this.disposed && this.airElement.error) this.airFailed(); };
  }
  private loadTrack(): void {
    this.musicGen++; this.musicElement.pause(); this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, .02);
    this.musicElement.src = `${base}radio/${this.tracks[this.track]}.mp3`; this.musicRetry = 0;
  }
  /** A failed track advances to the next; two failed passes leave the visit silent. */
  private musicFailed(): void {
    if (!this.tracks.length) return;
    if (++this.musicFailures >= this.tracks.length * 2) { this.musicGen++; this.musicRetry = Infinity; return; }
    this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    this.musicRetry = this.ctx.currentTime + (this.musicFailures >= this.tracks.length ? 20 : 2);
  }
  /** The room tone reloads after a delay, at most three times per tone and visit. */
  private airFailed(): void {
    this.airGen++; this.airRetry = ++this.airFailures >= 3 ? Infinity : this.ctx.currentTime + 30;
  }

  update(frame: VenueAudioFrame): void {
    if (this.disposed) return;
    const { venue, listener, live, music, listening, speaking } = frame, now = this.ctx.currentTime;
    if (this.venueId !== venue.id) {
      this.pause(); this.venueId = venue.id; this.tracks = selections[venue.style] ?? []; this.track = 0;
      this.musicFailures = 0; this.musicGen++; this.musicRetry = 0;
      if (this.tracks.length) this.loadTrack();
      const tone = ['garage', 'freight', 'laundrette', 'clinic', 'archive', 'office', 'civic'].includes(venue.style) ? 'ballast' : 'fridge';
      this.airGen++; this.airFailures = 0; this.airRetry = 0;
      if (tone !== this.roomTone) {
        this.roomTone = tone; this.airElement.src = `${base}audio/safehouse/after-hours/${tone}.ogg`;
      } else if (this.airElement.error) this.airElement.load();
    }
    if (now < this.nextUpdate) return; this.nextUpdate = now + .065;
    const source = venue.props.find(prop => prop.kind === 'dj-booth' || prop.kind === 'turntable')
      ?? venue.props.find(prop => prop.kind === 'speaker') ?? { x: 0, z: -venue.depth / 2 + 1 };
    const distance = Math.hypot(source.x - listener.x, source.z - listener.z), dance = venue.style === 'club' || venue.style === 'disco';
    const program = venue.liveHours ? live ? 1 : .10 : 1;
    const level = Math.max(0, Math.min(1, music)) * program * (speaking ? .3 : 1)
      * (dance ? .66 : listening ? .5 : .30) / (1 + distance * (dance ? .035 : .07));
    this.musicGain.gain.setTargetAtTime(this.tracks.length ? level : 0, now, .25);
    this.pan.pan.setTargetAtTime(Math.tanh((source.x - listener.x) / 7) * .55, now, .14);
    this.filter.frequency.setTargetAtTime((dance ? 16000 : 9400) / (1 + distance * .045), now, .18);
    this.airGain.gain.setTargetAtTime(speaking ? .025 : .048, now, .3);
    if (level > .001 && this.tracks.length && this.musicElement.paused && !this.musicPending && now >= this.musicRetry) {
      this.musicPending = true; const gen = this.musicGen;
      void this.musicElement.play().catch(error => {
        if (gen !== this.musicGen || this.disposed) return;
        if (this.musicElement.error && error?.name !== 'NotAllowedError') this.musicFailed();
        else this.musicRetry = this.ctx.currentTime + 12;
      }).finally(() => { this.musicPending = false; });
    } else if (!level) this.musicElement.pause();
    if (this.airElement.paused && !this.airPending && now >= this.airRetry) {
      if (this.airElement.error) this.airElement.load();
      this.airPending = true; const gen = this.airGen;
      void this.airElement.play().catch(error => {
        if (gen !== this.airGen || this.disposed) return;
        if (this.airElement.error && error?.name !== 'NotAllowedError') this.airFailed();
        else this.airRetry = this.ctx.currentTime + 30;
      }).finally(() => { this.airPending = false; });
    }
  }
  pause(): void {
    this.musicElement.pause(); this.airElement.pause(); const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now); this.musicGain.gain.setValueAtTime(0, now);
    this.airGain.gain.cancelScheduledValues(now); this.airGain.gain.setValueAtTime(0, now); this.nextUpdate = 0;
  }
  dispose(): void {
    this.disposed = true; this.pause();
    for (const element of [this.musicElement, this.airElement]) {
      element.onended = null; element.onerror = null; element.removeAttribute('src'); element.load();
    }
    for (const node of [this.musicSource, this.airSource, this.filter, this.musicGain, this.airGain, this.pan]) node.disconnect();
  }
}
