import { PEOPLE_TIMES } from './people-cues';
import { dialogueFile, SCENE_TIMES, type OpeningScene } from './prologue-cues';
import type { Vec2 } from './core/types';

/** A scene keeps a single audio clock across all of its speaker turns. */
export class OpeningVoicePlayer {
  private buffers = new Map<string, AudioBuffer>();
  private requested = new Set<string>();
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
      if (!Object.hasOwn(PEOPLE_TIMES,scene)) this.prepare(scene, dialogueFile(scene));
    }
  }

  prepare(scene: string, file: string): void {
    if (this.requested.has(scene) || !this.context.decodeAudioData) return;
    this.requested.add(scene);
    const base = import.meta.env?.BASE_URL ?? './';
    void fetch(base + file, { signal: this.abort.signal })
      .then(async response => {
        if (!response.ok) { this.requested.delete(scene); return; }
        const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
        if (this.abort.signal.aborted) return;
        this.buffers.set(scene, buffer);
        if (scene === this.scene && !this.paused) this.startSource();
      }).catch(() => { this.requested.delete(scene); });
  }

  get time(): number | undefined {
    if (!this.scene || this.context.state !== 'running') return undefined;
    return this.paused ? this.offset : this.context.currentTime - this.origin;
  }

  prepareChapter(job:string):void {
    for (const key of Object.keys(PEOPLE_TIMES) as (keyof typeof PEOPLE_TIMES)[]) if (key.startsWith(job+'_')) this.prepare(key,dialogueFile(key));
  }

  play(scene: string, offset: number, at?: Vec2): void {
    if (Object.hasOwn(PEOPLE_TIMES,scene)) this.prepare(scene,dialogueFile(scene as OpeningScene));
    this.stop();
    this.scene = scene;
    this.at = at;
    this.offset = offset;
    this.origin = this.context.currentTime - offset;
    if (!this.paused) this.startSource();
  }

  private startSource(): void {
    const buffer = this.scene && this.buffers.get(this.scene);
    const offset = this.time ?? this.offset;
    if (!buffer || offset >= buffer.duration) return;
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
    node.start(0, offset);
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

  stop(): void { this.release(); this.scene = undefined; this.at = undefined; }
  dispose(): void { this.abort.abort(); this.stop(); this.buffers.clear(); }
}

