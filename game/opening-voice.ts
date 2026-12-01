import { SCENE_TIMES, type OpeningScene } from './prologue-cues';

/** A scene keeps a single audio clock across all of its speaker turns. */
export class OpeningVoicePlayer {
  private buffers = new Map<OpeningScene, AudioBuffer>();
  private abort = new AbortController();
  private source?: AudioBufferSourceNode;
  private envelope?: GainNode;
  private origin = 0;
  private offset = 0;
  private paused = false;
  scene?: OpeningScene;

  constructor(private context: AudioContext, private output: AudioNode) {
    if (!context.decodeAudioData) return;
    const base = import.meta.env?.BASE_URL ?? './';
    for (const scene of Object.keys(SCENE_TIMES) as OpeningScene[]) {
      void fetch(base + 'audio/prologue/dialogue/' + scene + '.ogg', { signal: this.abort.signal })
        .then(async response => {
          if (!response.ok) return;
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          if (this.abort.signal.aborted) return;
          this.buffers.set(scene, buffer);
          if (scene === this.scene && !this.paused) this.startSource();
        }).catch(() => { /* The caption timeline also works without audio. */ });
    }
  }

  get time(): number | undefined {
    if (!this.scene || this.context.state !== 'running') return undefined;
    return this.paused ? this.offset : this.context.currentTime - this.origin;
  }

  play(scene: OpeningScene, offset: number): void {
    this.stop();
    this.scene = scene;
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
    node.connect(gain).connect(this.output);
    node.onended = () => { node.disconnect(); gain.disconnect(); };
    node.start(0, offset);
    this.source = node;
    this.envelope = gain;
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

  stop(): void { this.release(); this.scene = undefined; }
  dispose(): void { this.abort.abort(); this.stop(); this.buffers.clear(); }
}

