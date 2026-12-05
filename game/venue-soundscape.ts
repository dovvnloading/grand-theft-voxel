import type { VenueDefinition } from './venue-types';
import type { Vec2 } from './core/types';
import type { Weather } from './climate';
import { nightlifeNight, spotNightlife, type NightlifeSpotFrame } from './nightlife-events';
import { nightlifeActiveEvent, nightlifeDetailRecording, nightlifePerformanceMix } from './nightlife-soundscape';
import { CITY_SFX } from './city-sfx-manifest';

export interface VenueAudioFrame {
  venue: VenueDefinition; listener: Vec2; live: boolean; music: number; listening: boolean; speaking: boolean;
  time?: number; weather?: Weather;
}
const base = import.meta.env?.BASE_URL ?? './';
const selections: Partial<Record<VenueDefinition['style'], readonly string[]>> = {
  club: ['mus-sf-01', 'mus-sf-02', 'mus-sf-03'], disco: ['mus-sf-04', 'mus-sf-05', 'mus-sf-02'],
  cocktail: ['mus-bh-03', 'mus-bh-01', 'mus-bh-05'], pub: ['mus-ir-02', 'mus-ir-05', 'mus-ir-03'],
  diner: ['mus-bh-02', 'mus-bh-04'], hotel: ['mus-bh-05', 'mus-bh-03'], arcade: ['mus-sf-05', 'mus-da-03'],
  records: ['mus-bh-01', 'mus-da-02'], radio: ['mus-wc-01', 'mus-wc-03', 'mus-wc-05'],
  theater: ['mus-wc-02', 'mus-wc-04'], union: ['mus-bh-04', 'mus-bh-02'],
};

interface RoomCharacter { file: string; level: number; cutoff: number; source: Vec2; music: number; crowd: number }
function roomCharacter(venue: VenueDefinition, afterHours: boolean): RoomCharacter {
  const industrial = ['garage', 'freight', 'laundrette', 'clinic', 'archive', 'office', 'civic'].includes(venue.style);
  let file = `audio/safehouse/after-hours/${industrial ? 'ballast' : 'fridge'}.ogg`;
  let level = .048, cutoff = 6500, music = 1, crowd = 1, anchors = ['counter', 'desk'];
  if (afterHours) {
    if (['mercer-diner', 'lantern-noodle-bar', 'canal-kitchen', 'quay-fish-market', 'freight-exchange'].includes(venue.id)) {
      file = 'audio/sfx/loc-lantern-griddle.ogg'; level = .033; cutoff = 3800; anchors = ['counter'];
    } else if (venue.id === 'harbor-hotel') {
      level = .024; cutoff = 1200; music = .55; crowd = .6; anchors = ['reception'];
    } else if (venue.id === 'sutter-washhouse') {
      level = .06; cutoff = 1700; music = .65; crowd = .68; anchors = ['washer'];
    } else if (venue.id === 'vesper-radio') {
      file = 'audio/sfx/radio-am-hiss.ogg'; level = .012; cutoff = 2300; music = .72; crowd = .45; anchors = ['turntable'];
    } else if (venue.id === 'south-ferry') {
      file = 'audio/sfx/amb-breakwater.ogg'; level = .025; cutoff = 1100; crowd = .75; anchors = ['window', 'door'];
    }
  }
  const source = venue.props.find(prop => anchors.includes(prop.kind)) ?? { x: 0, z: -venue.depth / 2 + 1 };
  return { file, level, cutoff, source, music, crowd };
}

/** Four reusable streaming voices; only one local detail can play at a time. */
export class VenueSoundscape {
  private musicElement = new Audio(); private airElement = new Audio(); private crowdElement = new Audio(); private detailElement = new Audio();
  private musicSource: MediaElementAudioSourceNode; private airSource: MediaElementAudioSourceNode; private crowdSource: MediaElementAudioSourceNode; private detailSource: MediaElementAudioSourceNode;
  private filter: BiquadFilterNode; private musicGain: GainNode; private airGain: GainNode; private pan: StereoPannerNode;
  private crowdGain: GainNode; private airFilter: BiquadFilterNode; private airPan: StereoPannerNode;
  private detailGain: GainNode; private detailPan: StereoPannerNode;
  private character?: RoomCharacter; private characterKey = '';
  private venueId = ''; private tracks: readonly string[] = []; private track = 0; private roomTone = '';
  private programKey = ''; private crowdTone = '';
  private nextUpdate = 0; private musicPending = false; private airPending = false;
  private crowdPending = false; private crowdRetry = 0;
  private musicRetry = 0; private airRetry = 0; private disposed = false;
  private detailPending = false; private detailRetry = 0; private detailDue = 0; private detailAt = 0;
  private detailSequence = 0; private detailMoment = ''; private detailLevel = 0;
  // Source generations keep a late failure from a previous room or program
  // from delaying the stream that replaced it.
  private musicGen = 0; private airGen = 0; private crowdGen = 0; private detailGen = 0;
  private musicFailures = 0; private airFailures = 0; private crowdFailures = 0; private detailFailures = 0;

  constructor(private ctx: AudioContext, ambienceOutput: AudioNode, musicOutput: AudioNode) {
    this.musicElement.preload = this.airElement.preload = this.crowdElement.preload = this.detailElement.preload = 'none'; this.airElement.loop = this.crowdElement.loop = true;
    this.musicSource = ctx.createMediaElementSource(this.musicElement); this.airSource = ctx.createMediaElementSource(this.airElement);
    this.crowdSource = ctx.createMediaElementSource(this.crowdElement);
    this.detailSource = ctx.createMediaElementSource(this.detailElement);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = .6;
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0;
    this.airGain = ctx.createGain(); this.airGain.gain.value = 0; this.pan = ctx.createStereoPanner();
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0;
    this.airFilter = ctx.createBiquadFilter(); this.airFilter.type = 'lowpass'; this.airFilter.Q.value = .45;
    this.airPan = ctx.createStereoPanner();
    this.detailGain = ctx.createGain(); this.detailGain.gain.value = 0; this.detailPan = ctx.createStereoPanner();
    this.musicSource.connect(this.filter).connect(this.musicGain).connect(this.pan).connect(musicOutput);
    this.airSource.connect(this.airFilter).connect(this.airGain).connect(this.airPan).connect(ambienceOutput);
    this.crowdSource.connect(this.crowdGain).connect(ambienceOutput);
    this.detailSource.connect(this.detailGain).connect(this.detailPan).connect(ambienceOutput);
    this.musicElement.onended = () => {
      if (!this.tracks.length || this.disposed) return;
      this.musicFailures = 0; this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    };
    this.musicElement.onerror = () => { if (!this.disposed && this.musicElement.error) this.musicFailed(); };
    this.airElement.onerror = () => { if (!this.disposed && this.airElement.error) this.airFailed(); };
    this.crowdElement.onerror = () => { if (!this.disposed && this.crowdElement.error) this.crowdFailed(); };
    this.detailElement.onerror = () => { if (!this.disposed && this.detailElement.error) this.detailFailed(); };
  }
  private loadTrack(): void {
    this.musicGen++; this.musicElement.pause(); this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, .02);
    this.musicElement.src = `${base}radio/${this.tracks[this.track]}.mp3`; this.musicRetry = 0;
  }
  /** A failed track advances to the next; two failed passes leave this program silent. */
  private musicFailed(): void {
    if (!this.tracks.length || this.disposed || this.musicRetry === Infinity) return;
    if (++this.musicFailures >= this.tracks.length * 2) { this.musicGen++; this.musicRetry = Infinity; return; }
    this.track = (this.track + 1) % this.tracks.length; this.loadTrack();
    this.musicRetry = this.ctx.currentTime + (this.musicFailures >= this.tracks.length ? 20 : 2);
  }
  /** Each atmosphere source retries at most three times per tone and visit. */
  private airFailed(): void {
    this.airGen++; this.airRetry = ++this.airFailures >= 3 ? Infinity : this.ctx.currentTime + 30;
  }
  private crowdFailed(): void {
    this.crowdGen++; this.crowdRetry = ++this.crowdFailures >= 3 ? Infinity : this.ctx.currentTime + 30;
  }

  private detailFailed(): void {
    if (this.disposed || this.detailRetry === Infinity) return;
    this.detailGen++; this.detailElement.pause();
    this.detailRetry = ++this.detailFailures >= 3 ? Infinity : this.ctx.currentTime + 30;
  }

  private updateDetail(night: NightlifeSpotFrame | undefined, frame: VenueAudioFrame, now: number): void {
    this.detailGain.gain.setTargetAtTime(this.detailLevel * (frame.speaking ? .18 : 1), now, .08);
    if (!night || night.energy <= .04) {
      if (!this.detailElement.paused) { this.detailGen++; this.detailElement.pause(); }
      this.detailGain.gain.setTargetAtTime(0, now, .1); return;
    }
    if (frame.speaking || this.detailPending || !this.detailElement.paused || now < this.detailRetry) return;
    const moment = night.moment;
    const freshMoment = moment && moment.strength > .35 && moment.id !== this.detailMoment && now - this.detailAt >= 7;
    if (now < this.detailDue && !freshMoment) return;
    const id = nightlifeDetailRecording(night, this.detailSequence);
    if (!id) return;
    const files = CITY_SFX[id].files, { venue, listener } = frame;
    const anchors = id === 'loc-radio-reel' ? ['turntable', 'desk'] : id === 'loc-blue-hour-pinball' ? ['arcade', 'cabinet']
      : id === 'loc-title-forms' ? ['reception', 'desk', 'counter'] : ['table', 'counter'];
    const source = id === 'street-shop-door' || id === 'street-crowd-detail-walk-by' ? { x: venue.entry.x, z: venue.depth / 2 - 1 }
      : venue.props.find(prop => anchors.includes(prop.kind)) ?? { x: 0, z: 0 };
    const distance = Math.hypot(source.x - listener.x, source.z - listener.z);
    this.detailGen++; const gen = this.detailGen;
    this.detailElement.src = `${base}audio/sfx/${files[this.detailSequence % files.length]}.ogg`;
    this.detailLevel = (.055 + night.energy * .085) * (this.character?.crowd ?? 1) / (1 + distance * .075);
    this.detailGain.gain.setValueAtTime(this.detailLevel, now);
    this.detailPan.pan.setTargetAtTime(Math.tanh((source.x - listener.x) / 6) * .65, now, .06);
    this.detailAt = now; this.detailMoment = moment?.id ?? ''; this.detailSequence = (this.detailSequence + 1) % 96;
    this.detailDue = now + 18 + (this.detailSequence * 7 % 15); this.detailPending = true;
    void this.detailElement.play().catch(error => {
      if (this.disposed || gen !== this.detailGen) return;
      if (this.detailElement.error && error?.name !== 'NotAllowedError') this.detailFailed();
      else this.detailRetry = this.ctx.currentTime + 20;
    }).finally(() => { this.detailPending = false; });
  }

  update(frame: VenueAudioFrame): void {
    if (this.disposed) return;
    const { venue, listener, live, music, listening, speaking } = frame, now = this.ctx.currentTime;
    const night = frame.time === undefined ? undefined : spotNightlife(venue.id, frame.time, frame.weather);
    const event = nightlifeActiveEvent(night);
    const nightNumber = frame.time === undefined ? 0 : nightlifeNight(frame.time);
    if (this.venueId !== venue.id) {
      this.pause(); this.venueId = venue.id; this.tracks = selections[venue.style] ?? []; this.track = 0;
      this.musicFailures = 0; this.musicGen++; this.musicRetry = 0;
      this.characterKey = '';
      this.crowdGen++; this.crowdFailures = 0; this.crowdRetry = 0;
      if (this.crowdTone && this.crowdElement.error) this.crowdElement.load();
      this.detailGen++; this.detailFailures = 0; this.detailRetry = 0;
      this.detailDue = now + 3; this.detailAt = now; this.detailMoment = ''; this.detailLevel = 0;
    }
    const characterKey = `${venue.id}:${!!night}`;
    if (characterKey !== this.characterKey) {
      this.characterKey = characterKey; this.character = roomCharacter(venue, !!night);
      this.airGen++; this.airFailures = 0; this.airRetry = 0;
      if (this.character.file !== this.roomTone) {
        this.airElement.pause(); this.roomTone = this.character.file; this.airElement.src = `${base}${this.roomTone}`;
      } else if (this.airElement.error) this.airElement.load();
    }
    const programKey = `${venue.id}:${nightNumber}:${event?.id ?? 'residents'}`;
    if (programKey !== this.programKey) {
      this.programKey = programKey; this.musicFailures = 0;
      this.tracks = event?.kind === 'live-music' ? venue.style === 'pub' ? ['mus-ir-02', 'mus-ir-05', 'mus-ir-03'] : ['mus-wc-02', 'mus-wc-04']
        : event?.kind === 'dance' ? ['mus-sf-03', 'mus-sf-05', 'mus-sf-01']
        : event?.kind === 'records' ? ['mus-bh-01', 'mus-da-02', 'mus-bh-04'] : selections[venue.style] ?? [];
      this.track = this.tracks.length ? Math.max(0, nightNumber) % this.tracks.length : 0;
      if (this.tracks.length) this.loadTrack();
      else { this.musicGen++; this.musicElement.pause(); }
    }
    if (now < this.nextUpdate) return; this.nextUpdate = now + .065;
    const character = this.character!, performance = nightlifePerformanceMix(night);
    const source = venue.props.find(prop => prop.kind === 'dj-booth' || prop.kind === 'turntable')
      ?? venue.props.find(prop => prop.kind === 'speaker') ?? { x: 0, z: -venue.depth / 2 + 1 };
    const distance = Math.hypot(source.x - listener.x, source.z - listener.z), dance = venue.style === 'club' || venue.style === 'disco';
    const program = (venue.liveHours ? live ? night ? .55 + night.energy * .45 : 1 : .10 : 1)
      * (event ? 1.08 : 1) * performance.music * character.music;
    const level = Math.max(0, Math.min(1, music)) * program * (speaking ? .3 : 1)
      * (dance ? .66 : listening ? .5 : .30) / (1 + distance * (dance ? .035 : .07));
    this.musicGain.gain.setTargetAtTime(this.tracks.length ? level : 0, now, .25);
    this.pan.pan.setTargetAtTime(Math.tanh((source.x - listener.x) / 7) * .55, now, .14);
    this.filter.frequency.setTargetAtTime((dance ? 16000 : 9400) / (1 + distance * .045), now, .18);
    const airDistance = Math.hypot(character.source.x - listener.x, character.source.z - listener.z);
    this.airGain.gain.setTargetAtTime(character.level * (speaking ? .52 : 1) / (1 + airDistance * .035), now, .3);
    this.airPan.pan.setTargetAtTime(Math.tanh((character.source.x - listener.x) / 9) * .4, now, .25);
    this.airFilter.frequency.setTargetAtTime(character.cutoff / (1 + airDistance * .025), now, .3);
    const crowdLevel = night ? (.006 + night.energy * .10) * performance.crowd * character.crowd * (speaking ? .22 : 1) : 0;
    const crowdTone = night && night.energy > .5 && performance.busy > .5 ? 'street-walla-busy' : 'street-walla-small';
    if (crowdLevel > .01 && crowdTone !== this.crowdTone) {
      this.crowdElement.pause(); this.crowdTone = crowdTone; this.crowdRetry = 0;
      this.crowdGen++; this.crowdFailures = 0;
      this.crowdElement.src = `${base}audio/sfx/${crowdTone}.ogg`;
    }
    this.crowdGain.gain.setTargetAtTime(crowdLevel, now, .7);
    if (crowdLevel > .01 && this.crowdElement.paused && !this.crowdPending && now >= this.crowdRetry) {
      if (this.crowdElement.error) this.crowdElement.load();
      this.crowdPending = true; const gen = this.crowdGen;
      void this.crowdElement.play().catch(error => {
        if (gen !== this.crowdGen || this.disposed) return;
        if (this.crowdElement.error && error?.name !== 'NotAllowedError') this.crowdFailed();
        else this.crowdRetry = this.ctx.currentTime + 30;
      }).finally(() => { this.crowdPending = false; });
    } else if (crowdLevel <= .01 && !this.crowdElement.paused) { this.crowdGen++; this.crowdElement.pause(); }
    if (level > .001 && this.tracks.length && this.musicElement.paused && !this.musicPending && now >= this.musicRetry) {
      this.musicPending = true; const gen = this.musicGen;
      void this.musicElement.play().catch(error => {
        if (gen !== this.musicGen || this.disposed) return;
        if (this.musicElement.error && error?.name !== 'NotAllowedError') this.musicFailed();
        else this.musicRetry = this.ctx.currentTime + 12;
      }).finally(() => { this.musicPending = false; });
    } else if (!level && !this.musicElement.paused) { this.musicGen++; this.musicElement.pause(); }
    if (this.airElement.paused && !this.airPending && now >= this.airRetry) {
      if (this.airElement.error) this.airElement.load();
      this.airPending = true; const gen = this.airGen;
      void this.airElement.play().catch(error => {
        if (gen !== this.airGen || this.disposed) return;
        if (this.airElement.error && error?.name !== 'NotAllowedError') this.airFailed();
        else this.airRetry = this.ctx.currentTime + 30;
      }).finally(() => { this.airPending = false; });
    }
    this.updateDetail(night, frame, now);
  }
  pause(): void {
    this.musicGen++; this.airGen++; this.crowdGen++; this.detailGen++;
    this.musicElement.pause(); this.airElement.pause(); this.crowdElement.pause(); this.detailElement.pause(); const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now); this.musicGain.gain.setValueAtTime(0, now);
    this.airGain.gain.cancelScheduledValues(now); this.airGain.gain.setValueAtTime(0, now); this.nextUpdate = 0;
    this.crowdGain.gain.cancelScheduledValues(now); this.crowdGain.gain.setValueAtTime(0, now);
    this.detailGain.gain.cancelScheduledValues(now); this.detailGain.gain.setValueAtTime(0, now);
    this.detailDue = Math.max(this.detailDue, now + 2);
  }
  dispose(): void {
    this.disposed = true; this.pause();
    for (const element of [this.musicElement, this.airElement, this.crowdElement, this.detailElement]) {
      element.onended = null; element.onerror = null; element.removeAttribute('src'); element.load();
    }
    for (const node of [this.musicSource, this.airSource, this.crowdSource, this.detailSource, this.filter, this.musicGain, this.airGain,
      this.crowdGain, this.pan, this.airFilter, this.airPan, this.detailGain, this.detailPan]) node.disconnect();
  }
}
