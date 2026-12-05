import type { AudioEngine } from './audio';
import type { CityDistrictId } from './city-content';
import { PUBLIC_NUISANCE, type RadioStation } from './radio-content';
import { radioLines } from './content';

export type RadioLibrary = Readonly<Record<string, number>>;
type RadioClip = { id: string; duration: number };
type OnAir = RadioClip & { title: string; offset: number; spoken?: true };
type RadioTrack = readonly [id: string, title: string];
type Break = { clip?: RadioClip; caption?: string; duration: number; elapsed: number; spot?: string; label?: string };

export interface RadioFrame {
  dt: number;
  station: RadioStation;
  volume: number;
  enabled: boolean;
  paused: boolean;
  inVehicle: boolean;
  priority: boolean;
  score?: boolean;
  district?: CityDistrictId | import('./regions/atlas').RegionId;
  /** A story spot that joins this session's station breaks, once per station. */
  extraSpot?: { id: string; label: string; text: string };
}

export interface RadioStatus {
  station: RadioStation;
  nowPlaying: string;
  musicAudible: boolean;
  speechLevel: number;
  caption?: string;
  /** The story spot on air, if any. */
  spot?: string;
}

const TUNE_TIME = .27;
const SPOT_INTERVAL = 240;
const stationOffsets = { 'blue-hour': 12, 'saint-fm': 27, 'iron-radio': 18, 'wvb-civic': 7, 'dead-air': 34, 'shift-change':24,'cut-creek':11,'soundings':32,'charter-stereo':18 };

function inLibrary(library: RadioLibrary, id: string): boolean {
  return Number.isFinite(library[id]) && library[id] > 0;
}

function atOffset(tracks: readonly RadioTrack[], library: RadioLibrary, offset: number): OnAir | undefined {
  for (const [id, title] of tracks) {
    const duration = library[id];
    if (offset < duration) return { id, title, duration, offset };
    offset -= duration;
  }
}

function hasTalkShow(station: RadioStation, library: RadioLibrary): boolean {
  return station.id === 'dead-air' && PUBLIC_NUISANCE.every(([id]) => inLibrary(library, id));
}

/** The dial shares a clock, so other frequencies remain on air between visits. */
export function onAir(station: RadioStation, library: RadioLibrary, clock: number): OnAir | undefined {
  const records = station.tracks.filter(([id]) => inLibrary(library, id));
  const musicLength = records.reduce((sum, [id]) => sum + library[id], 0);
  const episodeLength = hasTalkShow(station, library)
    ? PUBLIC_NUISANCE.reduce((sum, [id]) => sum + library[id], 0) : 0;
  const length = musicLength + episodeLength * Math.max(1, records.length);
  if (length <= 0) return;
  let offset = (Math.max(0, clock) + (episodeLength ? 0 : stationOffsets[station.id])) % length;
  if (!episodeLength) return atOffset(records, library, offset);
  for (const [id, title] of records) {
    if (offset < episodeLength) break;
    offset -= episodeLength;
    const duration = library[id];
    if (offset < duration) return { id, title, duration, offset };
    offset -= duration;
  }
  const scene = atOffset(PUBLIC_NUISANCE, library, offset);
  if (scene) return { ...scene, spoken: true };
}

export class RadioSchedule {
  clock = 0;
  private stationId: RadioStation['id'] | undefined;
  private tuning = 0;
  private listening = 0;
  private nextSpot = 0;
  private heard = new Set<string>();
  private interruption?: Break;
  private previous?: OnAir;

  constructor(private alternate = 1) {}

  update(frame: RadioFrame, library: RadioLibrary) {
    const { station, paused } = frame;
    const priority = frame.priority || frame.score;
    const dt = paused ? 0 : Math.max(0, frame.dt);
    this.clock += dt;
    if (station.id !== this.stationId) {
      this.tuning = this.stationId ? TUNE_TIME : 0;
      this.stationId = station.id;
      this.listening = 0;
      this.interruption = undefined;
      this.previous = undefined;
    }

    const audible = frame.enabled && frame.inVehicle && frame.volume > 0 && !paused;
    const track = onAir(station, library, this.clock);
    const boundary = !!track && !!this.previous && (track.id !== this.previous.id || track.offset + .2 < this.previous.offset);
    this.previous = track;
    if (!audible || priority) this.interruption = undefined;
    if (!audible) return { track, level: 0, secondaryLevel: 0, offset: 0, secondary: undefined, caption: undefined, spot: undefined, label: undefined };
    this.tuning = Math.max(0, this.tuning - dt);
    if (this.tuning > 0 && !priority) {
      const secondary = library['radio-tune'] ? { id: 'radio-tune', duration: library['radio-tune'] } : undefined;
      return { track, level: 0, secondaryLevel: frame.volume * .47, secondary, offset: TUNE_TIME - this.tuning, caption: undefined, spot: undefined, label: undefined };
    }

    this.listening += dt;
    if (this.interruption) {
      this.interruption.elapsed += dt;
      if (this.interruption.elapsed >= this.interruption.duration) this.interruption = undefined;
    }
    // The show carries its own IDs and station breaks in the broadcast audio.
    if (hasTalkShow(station, library)) this.interruption = undefined;
    else if (!priority && !this.interruption) {
      const localWindow = frame.district === station.spot.district || this.listening >= 42;
      const extra = frame.extraSpot && !this.heard.has(`${station.id}:${frame.extraSpot.id}`) ? frame.extraSpot : undefined;
      if (extra && this.clock >= this.nextSpot && this.listening >= 14 && (localWindow || boundary)) {
        this.interruption = { caption: extra.text, label: extra.label, spot: extra.id, duration: 6, elapsed: 0 };
        this.heard.add(`${station.id}:${extra.id}`);
        this.nextSpot = this.clock + SPOT_INTERVAL;
      } else if (!this.heard.has(station.id) && this.clock >= this.nextSpot && this.listening >= 14 && (localWindow || boundary)) {
        const direct=station.spot.id.startsWith('at-the-desk-');
        const id = direct ? station.spot.id : `${station.spot.id}-${this.alternate}`;
        const backup = `${station.spot.id}-1`;
        const clip = library[id] ? { id, duration: library[id] } : library[backup] ? { id: backup, duration: library[backup] } : undefined;
        const caption = !clip && station.id === 'blue-hour'
          ? radioLines[Math.floor(this.clock / 12) % radioLines.length].text : station.spot.text;
        this.interruption = { clip, caption, duration: clip?.duration ?? 6, elapsed: 0 };
        this.heard.add(station.id);
        this.nextSpot = this.clock + SPOT_INTERVAL;
      } else if (boundary && library[`id-${station.id}`]) {
        const id = `id-${station.id}`;
        this.interruption = { clip: { id, duration: library[id] }, duration: library[id], elapsed: 0 };
      }
    }

    const announcement = this.interruption;
    return {
      track,
      level: frame.volume * (priority ? .33 : announcement?.clip ? .22 : 1),
      secondaryLevel: frame.volume,
      secondary: announcement?.clip,
      offset: announcement?.elapsed ?? 0,
      caption: announcement?.caption,
      spot: announcement?.spot,
      label: announcement?.label,
    };
  }
}

/** A reused streaming element and Web Audio gain for each playback layer. */
class Deck {
  private element?: HTMLAudioElement;
  private gain?: (volume: number) => void;
  private key = '';
  private token = 0;
  private attempting = false;
  private blocked = false;
  // A clip that failed: Infinity for a permanent fault (unsupported or
  // undecodable source), otherwise the time a transient fault may retry.
  private failed = new Map<string, number>();

  constructor(private engine: AudioEngine,private layer:'music'|'announcer') {}

  private prepare(): boolean {
    if (this.gain) return true;
    this.element ??= new Audio();
    this.element.preload = 'auto';
    this.gain = this.engine.connectRadio(this.element,this.layer);
    return !!this.gain;
  }

  update(clip: RadioClip | undefined, offset: number, volume: number, base?: URL): boolean {
    if (!base || !clip || !volume || this.unavailable(clip.id) || this.blocked || !this.prepare()) {
      this.pause();
      return false;
    }
    const element = this.element!;
    const change = this.key !== clip.id;
    if (change) {
      this.pause();
      this.key = clip.id;
      element.src = new URL(`${encodeURIComponent(clip.id)}.mp3`, base).href;
    }
    if (!change && element.error) {
      this.fail(clip.id, element.error.code === MediaError.MEDIA_ERR_NETWORK);
      return false;
    }
    if (element.readyState >= 1 && (change || Math.abs(element.currentTime - offset) > 1.35)) {
      element.currentTime = Math.min(offset, Math.max(0, clip.duration - .05));
    }
    if (element.paused && !this.attempting) {
      const token = this.token;
      this.attempting = true;
      void element.play().catch(error => {
        if (this.token !== token) return;
        if (error?.name === 'NotAllowedError') this.blocked = true;
        else if (error?.name !== 'AbortError') this.fail(clip.id, error?.name !== 'NotSupportedError');
      }).finally(() => { if (this.token === token) this.attempting = false; });
    }
    const playing = !element.paused && element.readyState >= 2;
    this.gain!(playing ? volume : 0);
    return playing;
  }

  pause(): void {
    this.gain?.(0);
    if (!this.element || (this.element.paused && !this.attempting)) return;
    this.token++;
    this.attempting = false;
    this.element.pause();
  }

  unavailable(id: string): boolean {
    const until = this.failed.get(id);
    if (until === undefined) return false;
    if (until > performance.now()) return true;
    this.failed.delete(id);
    return false;
  }

  /** An explicit play, retune or new shift retries autoplay and transient faults. */
  wake(): void {
    this.blocked = false;
    for (const [id, until] of this.failed) if (until !== Infinity) this.failed.delete(id);
  }

  private fail(id: string, transient: boolean): void {
    this.failed.set(id, transient ? performance.now() + 30_000 : Infinity);
    this.pause();
    // Forget the source so a retry reloads it instead of replaying the failed element.
    this.key = '';
  }

  dispose(): void {
    this.pause();
    this.element?.removeAttribute('src');
    this.element?.load();
  }
}

export class CarRadio {
  private tracks: Deck;
  private breaks: Deck;
  private schedule = new RadioSchedule();
  private library?: { base: URL; assets: RadioLibrary };
  private loading = false;
  private libraryRetryAt = 0;
  private libraryBackoff = 5_000;
  private stopped = false;

  constructor(private engine: AudioEngine) {
    this.tracks = new Deck(engine,'music');
    this.breaks = new Deck(engine,'announcer');
  }

  /** Called after an explicit play or tuning action. */
  wake(): void {
    this.tracks.wake();
    this.breaks.wake();
    this.requestLibrary(true);
  }

  /** Loads once; a failed load retries with bounded backoff, or at once on an explicit wake. */
  private requestLibrary(explicit: boolean): void {
    if (this.library || this.loading || this.stopped) return;
    if (!explicit && performance.now() < this.libraryRetryAt) return;
    this.loading = true;
    void this.loadLibrary().finally(() => {
      this.loading = false;
      if (this.library) return;
      this.libraryRetryAt = performance.now() + this.libraryBackoff;
      this.libraryBackoff = Math.min(120_000, this.libraryBackoff * 2);
    });
  }

  private async loadLibrary(): Promise<void> {
    const bases = [new URL('radio/', location.href)];
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      bases.unshift(new URL('/__radio/', location.href));
    }
    for (const base of bases) {
      try {
        const response = await fetch(new URL('manifest.json', base));
        if (this.stopped) return;
        if (!response.ok) continue;
        const manifest: unknown = await response.json();
        if (this.stopped) return;
        if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) continue;
        const assets = Object.fromEntries(Object.entries(manifest).filter(([id, length]) =>
          /^[a-z0-9-]+$/.test(id) && typeof length === 'number' && Number.isFinite(length) && length > 0));
        if (Object.keys(assets).length > 0) {
          this.library = { base, assets };
          return;
        }
      } catch {
        if (this.stopped) return;
      }
    }
  }

  newShift(alternate = Math.random() < .5 ? 1 : 2): void {
    this.pause();
    this.tracks.wake();
    this.breaks.wake();
    this.schedule = new RadioSchedule(alternate);
  }

  update(frame: RadioFrame): RadioStatus {
    if (frame.enabled && this.libraryRetryAt) this.requestLibrary(false);
    const program = this.schedule.update(frame, this.library?.assets ?? {});
    const recorded = this.tracks.update(program.track, program.track?.offset ?? 0, program.level, this.library?.base);
    const announced=this.breaks.update(program.secondary, program.offset, program.secondaryLevel, this.library?.base);
    this.engine.setRadioBed(frame.station.id, recorded || frame.score ? 0 : program.level);
    return {
      station: frame.station,
      musicAudible: !frame.score && program.level > .015 && !program.track?.spoken && !program.secondary && !program.caption,
      speechLevel: frame.priority || frame.score ? 0 : announced && program.caption ? program.secondaryLevel : recorded && program.track?.spoken ? program.level : 0,
      nowPlaying: !frame.enabled ? 'Radio off' : program.label ?? (program.caption ? 'On the mic'
        : program.track && !this.tracks.unavailable(program.track.id) ? program.track.title : 'Instrumental feed'),
      caption: program.caption,
      spot: program.spot,
    };
  }

  pause(): void {
    this.tracks.pause();
    this.breaks.pause();
  }

  dispose(): void {
    this.stopped = true;
    this.tracks.dispose();
    this.breaks.dispose();
  }
}
