import { RACING_LINES, racingLine, type RacingLine } from './street-racing-content';
import type { GameEvent, Vec2 } from './core/types';

/** Reused intact, with verbatim captions. Other authored lines remain caption-only.
 * Original performers and source files are documented in docs/street-racing-audio.md. */
export const RACING_RECORDINGS: Readonly<Record<string, string>> = {
  'contact-switch': 'audio/pedestrians/reactions/eggs/bump.ogg',
  'contact-dime': 'audio/pedestrians/reactions/cab/warning.ogg',
  warning: 'audio/pedestrians/reactions/carpet/warning.ogg',
  'violence-dime': 'audio/pedestrians/reactions/cab/aim.ogg',
  'violence-fuse': 'audio/pedestrians/reactions/carpet/aim.ogg',
};
export type RacingCaption = (text?: string, speaker?: string) => void;
interface QueuedLine { line: RacingLine; caption: RacingCaption; expires: number; at?: Vec2 }
interface ActiveLine extends QueuedLine { elapsed: number; duration: number }
interface VoiceNodes {
  source: AudioBufferSourceNode; gain: GainNode;
  highpass: BiquadFilterNode; lowpass: BiquadFilterNode; started: number;
}

/** One CB channel, two waiting lines maximum. Physics never waits for audio. */
export class RacingVoicePlayer {
  private context?: AudioContext;
  private output?: AudioNode;
  private buffers = new Map<string, AudioBuffer>();
  private pending = new Set<string>();
  private failed = new Set<string>();
  private abort = new AbortController();
  private queue: QueuedLine[] = [];
  private active?: ActiveLine;
  private nodes?: VoiceNodes;
  private lastHeard = new Map<string, number>();
  private clock = 0;
  private previous = 0;
  private paused = false;
  private blocked = false;
  private enabled = true;
  private disposed = false;

  get busy(): boolean { return !!this.active || this.queue.length > 0; }
  get speaking(): boolean { return !!this.nodes; }
  attach(context: AudioContext, output: AudioNode): void {
    if (this.disposed) return;
    this.context = context; this.output = output;
  }
  /** Load the small reaction bank on discovery, never on initial startup. */
  prepare(): void {
    // A later meet is a sensible retry point after an offline first encounter.
    this.failed.clear();
    for (const id of Object.keys(RACING_RECORDINGS)) this.load(id);
  }

  private load(id: string): void {
    const context = this.context, file = RACING_RECORDINGS[id];
    if (!context?.decodeAudioData || !file || this.buffers.has(id) || this.pending.has(id) || this.failed.has(id) || this.disposed) return;
    this.pending.add(id);
    const base = import.meta.env?.BASE_URL ?? './';
    void fetch(base + file, { signal: this.abort.signal }).then(response => {
      if (!response.ok) throw new Error('Race reaction unavailable');
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).then(buffer => {
      if (this.disposed || this.abort.signal.aborted) return;
      this.buffers.set(id, buffer);
      // A late response must not restart a caption the player has already read.
      if (this.active?.line.id === id && this.active.elapsed < .4 && !this.nodes) this.startVoice();
    }).catch(() => {
      if (!this.abort.signal.aborted) this.failed.add(id);
    }).finally(() => this.pending.delete(id));
  }

  play(event: Pick<GameEvent, 'key' | 'ref' | 'speaker' | 'text'>, caption: RacingCaption, at?: Vec2): boolean {
    const choices = RACING_LINES[event.key];
    const selected = choices?.find(line => line.id === event.ref)
      ?? choices?.find(line => line.text === event.text) ?? racingLine(event.key);
    if (!selected) return false;
    if (this.disposed || this.blocked) return true;
    if (this.active?.line.id === selected.id || this.queue.some(item => item.line.id === selected.id)) return true;
    if (this.clock - (this.lastHeard.get(selected.id) ?? -Infinity) < 9) return true;
    this.load(selected.id);
    const queued = { line: selected, caption, expires: this.clock + selected.lifetime, at };
    if (selected.priority >= 5) this.queue = [];
    if (this.active && selected.priority > this.active.line.priority) this.finish();
    this.queue.push(queued);
    this.queue.sort((a, b) => b.line.priority - a.line.priority);
    if (this.queue.length > 2) this.queue.length = 2;
    this.advance();
    return true;
  }

  /** Runs without Web Audio as well, so muted/unsupported devices retain captions. */
  update(blocked: boolean, enabled: boolean): void {
    const now = typeof performance === 'undefined' ? Date.now() / 1000 : performance.now() / 1000;
    const dt = this.previous ? Math.min(.1, Math.max(0, now - this.previous)) : 0;
    this.previous = now; this.enabled = enabled;
    if (!enabled) this.releaseVoice();
    if (blocked) {
      if (!this.blocked) this.clear();
      this.blocked = true;
      return;
    }
    this.blocked = false;
    if (this.paused || this.disposed) return;
    this.clock += dt;
    if (this.active) {
      this.active.elapsed += dt;
      if (this.nodes && this.context) this.active.elapsed = Math.max(this.active.elapsed, this.context.currentTime - this.nodes.started);
      if (this.active.elapsed >= this.active.duration) this.finish();
    }
    this.advance();
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      if (this.active && this.nodes && this.context) this.active.elapsed = Math.max(this.active.elapsed, this.context.currentTime - this.nodes.started);
      this.releaseVoice();
    } else {
      this.previous = 0;
      if (this.active) this.startVoice(); else this.advance();
    }
  }

  private advance(): void {
    if (this.active || this.paused || this.blocked || this.disposed) return;
    this.queue = this.queue.filter(item => item.expires >= this.clock);
    const next = this.queue.shift();
    if (!next) return;
    const duration = Math.max(2.2, Math.min(6.5, 1.25 + next.line.text.length * .049));
    this.active = { ...next, elapsed: 0, duration: next.line.id === 'go' ? 1.1 : duration };
    this.lastHeard.set(next.line.id, this.clock);
    next.caption(next.line.text, next.line.speaker);
    this.startVoice();
  }

  private startVoice(): void {
    const active = this.active, context = this.context, output = this.output;
    const buffer = active && this.buffers.get(active.line.id);
    if (!active || !buffer || !context || !output || this.paused || this.blocked || !this.enabled || this.disposed || context.state !== 'running') return;
    if (active.elapsed >= buffer.duration) return;
    this.releaseVoice();
    const source = context.createBufferSource(), gain = context.createGain();
    const highpass = context.createBiquadFilter(), lowpass = context.createBiquadFilter();
    source.buffer = buffer;
    // Cabin CB treatment distinguishes these takes from open-air pedestrians.
    highpass.type = 'highpass'; highpass.frequency.value = 270; highpass.Q.value = .6;
    lowpass.type = 'lowpass'; lowpass.frequency.value = 3900; lowpass.Q.value = .7;
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(.92, context.currentTime + .012);
    source.connect(highpass).connect(lowpass).connect(gain).connect(output);
    const nodes = { source, gain, highpass, lowpass, started: context.currentTime - active.elapsed };
    this.nodes = nodes; active.duration = buffer.duration + .2;
    source.onended = () => {
      source.disconnect(); highpass.disconnect(); lowpass.disconnect(); gain.disconnect();
      if (this.nodes === nodes) this.nodes = undefined;
    };
    source.start(0, active.elapsed);
  }

  private releaseVoice(): void {
    const nodes = this.nodes; this.nodes = undefined;
    if (!nodes) return;
    const now = this.context?.currentTime ?? 0;
    nodes.gain.gain.cancelScheduledValues(now);
    nodes.gain.gain.setTargetAtTime(0, now, .003);
    try { nodes.source.stop(now + .015); } catch { /* The previous take already ended. */ }
  }
  private finish(): void {
    this.releaseVoice();
    const active = this.active; this.active = undefined;
    active?.caption();
  }
  clear(): void { this.queue = []; this.finish(); }
  dispose(): void {
    this.disposed = true; this.abort.abort(); this.clear();
    this.buffers.clear(); this.pending.clear(); this.failed.clear(); this.lastHeard.clear();
  }
}
