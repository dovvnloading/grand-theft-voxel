import { PEOPLE_TIMES } from './people-cues';
import { dialogueFile, dockExcerpt, shelterExcerpt, SCENE_TIMES, type OpeningScene } from './prologue-cues';
import type { Vec2 } from './core/types';

/** How long a line waits for its recording before captions run on their own clock. */
const DECODE_WAIT = 4;
const waitsForDecode=(key:string)=>key.startsWith('no-script-')||key.startsWith('late-drop-')||key.startsWith('ind-')||key.startsWith('hw_')||key.startsWith('av_')||key.startsWith('av6_')||key.startsWith('end_')||key.startsWith('witness_');

/** A scene keeps a single audio clock across all of its speaker turns. */
export class OpeningVoicePlayer {
  private buffers = new Map<string, AudioBuffer>();
  private requested = new Set<string>();
  /** Scenes whose recording failed to load or decode; their captions run on their own clock. */
  private failed = new Set<string>();
  private playedAt = 0;
  private captionClock = false;
  private sharedTakes=new Map<string,Promise<AudioBuffer>>();
  private abort = new AbortController();
  private source?: AudioBufferSourceNode;
  private envelope?: GainNode;
  private at?: Vec2;
  private listener?: Vec2;
  private inside = false;
  private bearing?: StereoPannerNode;
  private distanceGain?: GainNode;
  private air?: BiquadFilterNode;
  private origin = 0;
  private offset = 0;
  private paused = false;
  scene?: string;

  constructor(private context: AudioContext, private output: AudioNode, preloadCampaign = true) {
    if (!context.decodeAudioData || !preloadCampaign) return;
    for (const scene of Object.keys(SCENE_TIMES) as OpeningScene[]) {
      if (!Object.hasOwn(PEOPLE_TIMES,scene) && !scene.startsWith('m11_') && !scene.startsWith('hw_') && !scene.startsWith('av_') && !scene.startsWith('av6_') && !scene.startsWith('end_')) this.prepare(scene, dialogueFile(scene));
    }
  }

  prepare(scene: string, file: string): void {
    if (this.requested.has(scene) || !this.context.decodeAudioData) return;
    this.requested.add(scene); this.failed.delete(scene);
    const base = import.meta.env?.BASE_URL ?? './';
    const excerpt = dockExcerpt(scene)??shelterExcerpt(scene);
    const decode = async () => {
      const response = await fetch(base + file, { signal: this.abort.signal });
      if (!response.ok) throw new Error('Could not load dialogue');
      return this.context.decodeAudioData(await response.arrayBuffer());
    };
    const take = excerpt?(this.sharedTakes.get(file)??decode()):decode();
    if(excerpt)this.sharedTakes.set(file,take);
    void take.then(buffer => {
      if (this.abort.signal.aborted || !this.requested.has(scene)) return;
      this.buffers.set(scene, buffer);
      if (scene === this.scene && !this.paused) {
        // A late recording joins the line where the captions already are; it never restarts it.
        if ((excerpt || waitsForDecode(scene)) && !this.captionClock) this.origin = this.context.currentTime - this.offset;
        this.startSource();
      }
    }).catch(() => {
      this.requested.delete(scene); this.failed.add(scene);
      if (this.sharedTakes.get(file)===take)this.sharedTakes.delete(file);
    });
  }

  get time(): number | undefined {
    if (!this.scene || this.context.state !== 'running') return undefined;
    if (this.paused) return this.offset;
    const now = this.context.currentTime;
    // Loading holds the line at its start; a failed or overdue recording releases a
    // caption-only clock from that same point, so the line and its gates still advance.
    const waiting = (dockExcerpt(this.scene) || waitsForDecode(this.scene) && (this.requested.has(this.scene) || this.failed.has(this.scene)))
      && !this.buffers.has(this.scene);
    if (waiting && !this.captionClock) {
      if (!this.failed.has(this.scene) && now - this.playedAt <= DECODE_WAIT) return this.offset;
      this.captionClock = true; this.origin = now - this.offset;
    }
    return now - this.origin;
  }

  prepareChapter(job:string):void {
    for (const key of Object.keys(SCENE_TIMES) as OpeningScene[]) {
      if (key.startsWith(job + '_')) this.prepare(key, dialogueFile(key));
    }
  }

  play(scene: string, offset: number, at?: Vec2): void {
    if (Object.hasOwn(SCENE_TIMES, scene)) this.prepare(scene, dialogueFile(scene as OpeningScene));
    this.stop();
    this.scene = scene;
    this.at = at;
    this.offset = offset;
    this.origin = this.context.currentTime - offset;
    this.playedAt = this.context.currentTime; this.captionClock = false;
    if (!this.paused) this.startSource();
  }

  private startSource(): void {
    const buffer = this.scene && this.buffers.get(this.scene);
    const offset = this.time ?? this.offset;
    if (!buffer || !this.scene) return;
    const excerpt = dockExcerpt(this.scene)??shelterExcerpt(this.scene);
    const start = (excerpt?.start ?? 0) + offset;
    const end = Math.min(excerpt?.end ?? buffer.duration, buffer.duration);
    if (start >= end) return;
    const node = this.context.createBufferSource();
    const gain = this.context.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(1, this.context.currentTime + .005);
    node.buffer = buffer;
    node.connect(gain);
    const pan = this.at && this.context.createStereoPanner();
    const distance = this.at && this.context.createGain();
    const air = this.at && this.context.createBiquadFilter();
    if (pan && distance && air) {
      air.type = 'lowpass'; air.Q.value = .45;
      gain.connect(air).connect(distance).connect(pan).connect(this.output);
      this.bearing = pan; this.distanceGain = distance; this.air = air;
      this.position(true);
    } else gain.connect(this.output);
    node.onended = () => { node.disconnect(); gain.disconnect(); pan?.disconnect(); distance?.disconnect(); air?.disconnect(); };
    node.start(0, start, end - start);
    this.source = node;
    this.envelope = gain;
  }

  setListener(listener: Vec2, inside: boolean): void {
    this.listener = listener; this.inside = inside; this.position(false);
  }

  private position(immediate: boolean): void {
    if (!this.at || !this.bearing || !this.distanceGain || !this.air) return;
    const listener = this.listener ?? this.at;
    const dx = this.at.x - listener.x, distance = Math.hypot(dx, this.at.z - listener.z);
    const apply = (param: AudioParam, value: number) => {
      if (immediate) param.value = value;
      else param.setTargetAtTime(value, this.context.currentTime, .09);
    };
    apply(this.bearing.pan, Math.max(-.78,Math.min(.78, dx / 14)));
    apply(this.distanceGain.gain, Math.max(0, 1 - distance / 36) ** 1.5 * (this.inside ? .72 : 1));
    apply(this.air.frequency, this.inside ? 3100 : Math.max(3200, 12500 - distance * 225));
  }

  private release(): void {
    if (this.source && this.envelope) {
      const now = this.context.currentTime;
      this.envelope.gain.cancelScheduledValues(now);
      this.envelope.gain.setTargetAtTime(0, now, .002);
      this.source.stop(now + .012);
    }
    this.source = undefined;
    this.envelope = undefined;
    this.bearing = undefined; this.distanceGain = undefined; this.air = undefined;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    if (paused) this.offset = this.time ?? this.offset;
    this.paused = paused;
    if (paused) this.release();
    else {
      this.origin = this.context.currentTime - this.offset;
      this.startSource();
    }
  }

  /** Drops a decoded take that is not playing so occasional cues do not accumulate; it reloads on demand. */
  discard(scene: string): void {
    if (scene === this.scene) return;
    this.buffers.delete(scene); this.requested.delete(scene);
  }

  stop(): void { this.release(); this.scene = undefined; this.at = undefined; }
  /** Drops decoded takes that will not be heard again soon. The scene currently playing is kept. */
  forget(match: (scene: string) => boolean): void {
    for (const scene of [...this.requested]) {
      if (scene !== this.scene && match(scene)) { this.requested.delete(scene); this.buffers.delete(scene); }
    }
  }
  dispose(): void { this.abort.abort(); this.stop(); this.buffers.clear(); this.sharedTakes.clear(); }
}

