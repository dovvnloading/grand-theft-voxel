import type { GameState, WantedPhase } from './core/types';

const directory = (import.meta.env?.BASE_URL ?? './') + 'audio/theme/';
const cues = {
  opening: { gain: .86, attack: .10 },
  pursuit: { gain: .90, attack: .16 },
  escape: { gain: .84, attack: .08 },
  success: { gain: .94, attack: .045 },
} as const;
type Cue = keyof typeof cues;
type Accent = Exclude<Cue, 'pursuit'>;
const priority: Record<Accent, number> = { opening: 0, escape: 1, success: 2 };
const pursuitGain: Record<WantedPhase, number> = { clear: 0, alert: 0, pursuit: 1, search: .46, cooldown: .22 };
const MUSIC_HANDOFF = .065;

export function setMusicMuted(gain: AudioParam, now: number, muted: boolean): void {
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(muted ? 0 : 1, now, muted ? .008 : .12);
  if (muted) gain.setValueAtTime(0, now + .04);
}

export function themeHeat(state: Pick<GameState, 'wanted' | 'campaign' | 'peds' | 'player'>): WantedPhase {
  if (state.wanted.phase === 'pursuit') return 'pursuit';
  const { campaign, player } = state;
  const extraction = campaign.m03Approach === 'confront' &&
    (campaign.stage === 'm03_reach_worker' || campaign.stage === 'm03_escort') &&
    state.peds.some(ped => ped.id.startsWith('m03-guard-') && (ped.mode === 'chase' || ped.mode === 'windup') &&
      (ped.x - player.x) ** 2 + (ped.z - player.z) ** 2 < 42 ** 2);
  return campaign.courtesy === 'seized' || extraction ? 'pursuit' : state.wanted.phase;
}

interface Voice {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  started: number;
  level: number;
  cutoff: number;
  dispose: () => void;
}

interface Playback {
  cue: Cue;
  offset: number;
  voice?: Voice;
}

/** The title streams the full master. The short gameplay edits share a single score voice. */
export class ThemeScore {
  private buffers = new Map<Cue, AudioBuffer>();
  private abort = new AbortController();
  private voices = new Set<Voice>();
  private prepared = false;
  private volume = 0;
  private enabled = true;
  private paused = false;
  private clock = 0;
  private pending?: { cue: Accent; starts: number; expires: number };
  private active?: Playback;
  private releaseUntil = 0;
  private title?: { element: HTMLAudioElement; source: MediaElementAudioSourceNode; gain: GainNode };
  private titleRequested = false;
  private titleTimer?: ReturnType<typeof setTimeout>;

  constructor(private context: AudioContext, private output: AudioNode, private menuOutput: AudioNode) {}

  prepare(): void {
    if (this.prepared || !this.context.decodeAudioData) return;
    this.prepared = true;
    for (const cue of Object.keys(cues) as Cue[]) {
      void fetch(directory + cue + '.ogg', { signal: this.abort.signal }).then(async response => {
        if (!response.ok) return;
        const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
        if (!this.abort.signal.aborted && buffer.duration > 0) this.buffers.set(cue, buffer);
      }).catch(() => { /* Effects and radio still provide feedback when a score asset is unavailable. */ });
    }
  }

  setVolume(volume: number): void {
    if (this.volume === volume) return;
    this.volume = volume;
    this.refreshTitleGain();
    if (this.titleRequested && volume > 0 && !document.hidden && document.hasFocus()) this.playTitle();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.refreshTitleGain();
    if (!enabled) this.clear();
  }

  playTitle(): void {
    this.titleRequested = true;
    if (!this.volume || !this.enabled || !this.context.createMediaElementSource) return;
    if (!this.title) {
      const element = new Audio(directory + 'theme.mp3');
      const source = this.context.createMediaElementSource(element);
      const gain = this.context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.menuOutput);
      this.title = { element, source, gain };
    }
    const { element } = this.title;
    clearTimeout(this.titleTimer);
    this.refreshTitleGain();
    if (element.paused && !element.ended && !element.error) void element.play().catch(() => undefined);
  }

  setTitleFocus(focused: boolean): void {
    if (focused && this.titleRequested) this.playTitle();
    if (!focused) this.title?.element.pause();
  }

  leaveTitle(): void {
    this.titleRequested = false;
    this.refreshTitleGain();
    const title = this.title;
    if (!title) return;
    const { element, gain } = title;
    const now = this.context.currentTime;
    if (!element.paused && !element.ended) {
      gain.gain.setValueAtTime(0, now + .2);
      this.releaseUntil = Math.max(this.releaseUntil, now + .2);
    }
    clearTimeout(this.titleTimer);
    this.titleTimer = setTimeout(() => {
      element.pause();
      if (element.readyState > 0) element.currentTime = 0;
    }, 200);
  }

  private refreshTitleGain(): void {
    const gain = this.title?.gain.gain;
    if (!gain) return;
    const now = this.context.currentTime;
    const audible = this.enabled && this.titleRequested;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(audible ? this.volume : 0, audible ? Math.max(now + MUSIC_HANDOFF, this.releaseUntil) : now, .05);
  }

  /** Returns false when the caller needs to play its ordinary completion feedback. */
  success(delay = 0): boolean {
    if (!this.enabled || !this.volume || !this.buffers.has('success')) return false;
    this.queue('success', delay);
    return true;
  }

  queue(cue: Accent, delay = 0): void {
    if (this.active?.cue === cue || (this.pending && priority[this.pending.cue] >= priority[cue])) return;
    this.pending = { cue, starts: this.clock + delay, expires: this.clock + (cue === 'success' ? 8 : 4) };
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!paused || !this.active?.voice) return;
    this.active.offset = this.offset(this.active);
    this.release(this.active, .05);
  }

  clear(): void {
    this.pending = undefined;
    if (this.active) this.release(this.active, .18);
    this.active = undefined;
  }

  update(dt: number, heat: WantedPhase, speaking: boolean, recovering: boolean): boolean {
    if (recovering) this.clear();
    if (this.paused || !this.enabled || this.context.state !== 'running') return false;
    const now = this.context.currentTime;
    if (recovering) return this.volume > 0 && now < this.releaseUntil;
    this.clock += dt;
    const tension = pursuitGain[heat] > 0;
    if (this.pending && (this.pending.expires < this.clock ||
        (tension && this.pending.cue !== 'success'))) this.pending = undefined;

    if (tension && this.buffers.has('pursuit')) this.select('pursuit');
    else if (this.active?.cue === 'pursuit') this.select(undefined);

    const next = this.pending;
    if (next && !tension && (heat === 'clear' || next.cue === 'opening') &&
        this.clock >= next.starts && (!speaking || next.cue !== 'success') && this.buffers.has(next.cue)) {
      this.pending = undefined;
      if (this.active?.cue !== 'success') this.select(next.cue);
    }
    const active = this.active;
    if (active) this.mix(active, heat, speaking);
    return this.volume > 0 && (!!this.active?.voice || now < this.releaseUntil);
  }

  private select(cue: Cue | undefined): void {
    if (this.active?.cue === cue) return;
    if (this.active) {
      const fade = this.active.cue === 'pursuit' ? .52 : .35;
      this.release(this.active, fade);
    }
    this.active = cue ? { cue, offset: 0 } : undefined;
  }

  private mix(active: Playback, heat: WantedPhase, speaking: boolean): void {
    const search = active.cue === 'pursuit' && heat !== 'pursuit';
    const cutoff = speaking ? 2500 : search ? 4200 : 20000;
    const level = this.volume * cues[active.cue].gain * (speaking ? .24 : 1) *
      (active.cue === 'pursuit' ? pursuitGain[heat] : 1);
    const now = this.context.currentTime;
    const voice = active.voice;
    if (!voice) {
      const buffer = this.buffers.get(active.cue)!;
      if (active.offset >= buffer.duration && active.cue !== 'pursuit') {
        this.active = undefined;
        return;
      }
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.loop = active.cue === 'pursuit';
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = cutoff; filter.Q.value = .5;
      const gain = this.context.createGain();
      const startAt = Math.max(now + MUSIC_HANDOFF, this.releaseUntil);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(level, startAt, cues[active.cue].attack);
      source.connect(filter).connect(gain).connect(this.output);
      const started: Voice = { source, filter, gain, started: startAt, level, cutoff, dispose: () => {
        source.disconnect(); filter.disconnect(); gain.disconnect();
        this.voices.delete(started);
        if (this.active === active && active.voice === started) this.active = undefined;
      } };
      active.voice = started;
      this.voices.add(started);
      source.onended = started.dispose;
      source.start(startAt, active.offset);
      return;
    }
    if (voice.level !== level) {
      voice.gain.gain.setTargetAtTime(level, Math.max(now, voice.started), level < voice.level ? .095 : .38);
      voice.level = level;
    }
    if (voice.cutoff !== cutoff) {
      voice.filter.frequency.setTargetAtTime(cutoff, now, .15);
      voice.cutoff = cutoff;
    }
  }

  private offset(active: Playback): number {
    const time = active.offset + (active.voice ? Math.max(0, this.context.currentTime - active.voice.started) : 0);
    return active.cue === 'pursuit' ? time % this.buffers.get(active.cue)!.duration : time;
  }

  private release(active: Playback, fade: number): void {
    const voice = active.voice;
    if (!voice) return;
    const now = this.context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, fade / 5);
    const stop = now < voice.started ? now : now + fade;
    voice.source.stop(stop);
    this.releaseUntil = Math.max(this.releaseUntil, stop);
    active.voice = undefined;
  }

  diagnostics() {
    return { loaded: [...this.buffers.keys()].sort(), cue: this.active?.cue,
      offset: this.active && this.offset(this.active), gain: this.active?.voice?.level,
      cutoff: this.active?.voice?.cutoff, pending: this.pending?.cue, title: this.title?.element.currentTime,
      titlePlaying: !!this.title && !this.title.element.paused && !this.title.element.ended };
  }

  dispose(): void {
    this.abort.abort();
    this.clear();
    for (const voice of this.voices) { voice.source.onended = null; voice.source.stop(); voice.dispose(); }
    clearTimeout(this.titleTimer);
    if (this.title) {
      const { element, source, gain } = this.title;
      element.pause(); element.removeAttribute('src'); element.load();
      source.disconnect(); gain.disconnect();
    }
    this.buffers.clear();
  }
}
