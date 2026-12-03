import lines from './pedestrian-dialogue.json';
import type { NeighborLine } from './neighbor-voice';
import type { CrowdPedestrian } from './core/crowd';
import type { Vec2 } from './core/types';

export type StreetSpeaker = Pick<CrowdPedestrian, 'id' | 'mode' | 'x' | 'z' | 'encounter'>;
const scripts = new Map(lines.map(line => [line.pedestrian, line.key]));
const root = (import.meta.env?.BASE_URL ?? './') + 'audio/pedestrians/';
const range = 18;

/** Each street extra owns a single line. Once heard, it retires for this session. */
export class PedestrianVoices {
  private reaction?: { ped: StreetSpeaker; cancel: AbortController; reposition?: (distance: number) => void; stop?: () => void };
  async react(ped: StreetSpeaker, cue: string | NeighborLine, caption: (active: boolean) => void): Promise<void> {
    const key = scripts.get(ped.id);
    if (typeof cue === 'string' && (!key || (cue === 'witness' && this.reaction))) return;
    const file = typeof cue === 'string' ? 'reactions/' + key + '/' + cue : cue.file;
    this.silence();
    const reaction: NonNullable<typeof this.reaction> = { ped, cancel: new AbortController() };
    this.reaction = reaction;
    try {
      const response = await fetch(root + file + '.ogg', { signal: reaction.cancel.signal });
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      if (reaction.cancel.signal.aborted) return;
      const source = this.context.createBufferSource(), pan = this.context.createStereoPanner(), gain = this.context.createGain();
      source.buffer = buffer; source.connect(gain); gain.connect(pan); pan.connect(this.destination);
      reaction.reposition = distance => this.position({ped,source,pan,gain},distance);
      reaction.reposition(Math.hypot(ped.x-this.listener.x,ped.z-this.listener.z));
      reaction.stop = () => { source.stop(); caption(false); };
      source.onended = () => {
        source.disconnect(); gain.disconnect(); pan.disconnect();
        if(this.reaction === reaction){ this.reaction=undefined; caption(false); }
      };
      source.start(); caption(true); this.nextCheck=this.context.currentTime+buffer.duration+4;
    } catch {
      if(this.reaction===reaction) this.reaction=undefined;
    }
  }
  private heard = new Set<string>();
  private nextCheck = 0;
  private failedUntil = new Map<string, number>();
  private pending?: { ped: StreetSpeaker; cancel: AbortController };
  private playing?: { ped: StreetSpeaker; source: AudioBufferSourceNode; pan: StereoPannerNode; gain: GainNode };
  private listener: Vec2 = { x: 0, z: 0 };

  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(crowd: readonly StreetSpeaker[] | undefined, listener: Vec2, quiet: boolean, ambientQuiet = false): void {
    this.listener = listener;
    if (quiet || !crowd?.length) { this.silence(); return; }
    if (this.reaction) {
      const {ped}=this.reaction;
      const distance = Math.hypot(ped.x-listener.x,ped.z-listener.z);
      if (!crowd.includes(ped) || ped.mode==='dead' || ped.mode==='downed' || distance>25) this.silence();
      else this.reaction.reposition?.(distance);
      return;
    }
    if(ambientQuiet){ this.silence(); return; }
    const now = this.context.currentTime;
    const active = this.playing ?? this.pending;
    if (active) {
      const { ped } = active;
      const distance = Math.hypot(ped.x - listener.x, ped.z - listener.z);
      if ((ped.mode !== 'walk' && ped.mode !== 'idle') || distance >= range + 4 || !crowd.includes(ped)) this.silence();
      else if (this.playing) this.position(this.playing, distance);
      return;
    }
    if (now < this.nextCheck) return;
    this.nextCheck = now + .35;
    let nearest: StreetSpeaker | undefined, best = range * range;
    for (const ped of crowd) {
      const d = (ped.x - listener.x) ** 2 + (ped.z - listener.z) ** 2;
      if (d >= best || ped.encounter?.until || (ped.mode !== 'walk' && ped.mode !== 'idle') || !scripts.has(ped.id) ||
        this.heard.has(ped.id) || (this.failedUntil.get(ped.id) ?? 0) > now) continue;
      nearest = ped; best = d;
    }
    if (nearest) void this.start(nearest);
  }

  private async start(ped: StreetSpeaker): Promise<void> {
    const cancel = new AbortController();
    this.pending = { ped, cancel };
    try {
      const response = await fetch(root + scripts.get(ped.id) + '.ogg', { signal: cancel.signal });
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      const distance = Math.hypot(ped.x - this.listener.x, ped.z - this.listener.z);
      if (cancel.signal.aborted || distance >= range || (ped.mode !== 'walk' && ped.mode !== 'idle')) return;
      const source = this.context.createBufferSource(), pan = this.context.createStereoPanner(), gain = this.context.createGain();
      source.buffer = buffer;
      source.connect(gain); gain.connect(pan); pan.connect(this.destination);
      const playing = { ped, source, pan, gain };
      this.playing = playing;
      gain.gain.value = 0;
      this.position(playing, distance);
      source.onended = () => {
        source.disconnect(); gain.disconnect(); pan.disconnect();
        if (this.playing === playing) this.playing = undefined;
      };
      source.start();
      this.heard.add(ped.id);
      this.nextCheck = this.context.currentTime + buffer.duration + 4;
    } catch {
      if (!cancel.signal.aborted) this.failedUntil.set(ped.id, this.context.currentTime + 30);
    } finally {
      if (this.pending?.cancel === cancel) this.pending = undefined;
    }
  }

  private position(voice: NonNullable<PedestrianVoices['playing']>, distance: number): void {
    const now = this.context.currentTime;
    voice.gain.gain.setTargetAtTime(Math.max(0, 1 - (distance / (range + 4)) ** 2), now, .055);
    voice.pan.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, (voice.ped.x - this.listener.x) / 14)), now, .08);
  }

  silence(): void {
    const reaction=this.reaction; this.reaction=undefined; reaction?.cancel.abort(); reaction?.stop?.();
    this.pending?.cancel.abort();
    this.pending = undefined;
    if (this.playing) {
      this.playing.source.stop();
      this.playing = undefined;
    }
  }
}
