import { chooseStreetLine, opportunityPriority, sidewalkCast, type StreetTake } from './sidewalk-voices';
import type { CityAudioFrame } from './city-audio';
import type { NeighborLine } from './neighbor-voice';
import type { CrowdPedestrian } from './core/crowd';
import type { Vec2 } from './core/types';

export type StreetSpeaker = CrowdPedestrian;
const root = (import.meta.env?.BASE_URL ?? './') + 'audio/pedestrians/';
const range = 18;

/** A single spatial voice channel. Encounters can interrupt ambient speech; every audible ambient take retires independently. */
export class PedestrianVoices {
  private reaction?: { ped: StreetSpeaker; cancel: AbortController; reposition?: (distance: number) => void; stop?: () => void };
  async react(ped: StreetSpeaker, cue: string | NeighborLine, caption: (active: boolean) => void): Promise<void> {
    const key = sidewalkCast.get(ped.id)?.ambient.file;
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
  private lastSpoke = new Map<string, number>();
  private frame?: CityAudioFrame;
  private hornHeld = false;
  private hornUntil = -1;
  private failedUntil = new Map<string, number>();
  private pending?: { ped: StreetSpeaker; cancel: AbortController };
  private playing?: { ped: StreetSpeaker; source: AudioBufferSourceNode; pan: StereoPannerNode; gain: GainNode; caption?: (text?: string) => void };
  private listener: Vec2 = { x: 0, z: 0 };

  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(frame: CityAudioFrame): void {
    this.frame = frame;
    const { crowd, listener } = frame;
    const now = this.context.currentTime;
    const quiet = frame.speaking || frame.dialogueBusy || (frame.inVehicle && Math.abs(frame.speed) > 8);
    // Sidewalk barks need a listener at street level, not an aircraft or rail car overhead.
    const ambientQuiet = frame.pursuit !== 'clear' || !!frame.panic || (frame.listenerAltitude ?? 0) > 6;
    const horn = frame.inVehicle && !!frame.horn;
    const newHorn = horn && !this.hornHeld && !quiet && !ambientQuiet;
    if (newHorn) this.hornUntil = now + 1.25;
    this.hornHeld = horn;
    if (quiet || ambientQuiet) this.hornUntil = -1;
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
    const active = this.playing ?? this.pending;
    if (active) {
      const { ped } = active;
      const distance = Math.hypot(ped.x - listener.x, ped.z - listener.z);
      if ((ped.mode !== 'walk' && ped.mode !== 'idle') || distance >= range + 4 || !crowd.includes(ped)) this.silence();
      else if (this.playing) this.position(this.playing, distance);
      return;
    }
    const coolingDown = now < this.nextCheck;
    if (coolingDown && !newHorn) return;
    if (!coolingDown) this.nextCheck = now + .35;
    const selected = chooseStreetLine(frame, now < this.hornUntil, (ped, take) =>
      (!coolingDown || take.when === 'horn') && !this.heard.has(take.file) && (this.failedUntil.get(take.file) ?? 0) <= now &&
      (this.lastSpoke.get(ped.id) ?? -Infinity) + 20 <= now);
    if (selected) void this.start(selected.ped, selected.take);
  }

  private async start(ped: StreetSpeaker, take: StreetTake): Promise<void> {
    const cancel = new AbortController();
    this.pending = { ped, cancel };
    try {
      const response = await fetch(root + take.file + '.ogg', { signal: cancel.signal });
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      const distance = Math.hypot(ped.x - this.listener.x, ped.z - this.listener.z);
      const frame = this.frame;
      if (cancel.signal.aborted || !frame?.crowd?.includes(ped) || frame.sidewalk?.canHear(ped) === false || distance >= range || (ped.mode !== 'walk' && ped.mode !== 'idle') ||
          (take.when && !opportunityPriority(take.when, ped, frame, this.context.currentTime < this.hornUntil))) return;
      const source = this.context.createBufferSource(), pan = this.context.createStereoPanner(), gain = this.context.createGain();
      source.buffer = buffer;
      source.connect(gain); gain.connect(pan); pan.connect(this.destination);
      const playing = { ped, source, pan, gain, caption: frame.sidewalk?.caption };
      this.playing = playing;
      gain.gain.value = 0;
      this.position(playing, distance);
      source.onended = () => {
        source.disconnect(); gain.disconnect(); pan.disconnect();
        if (this.playing === playing) { this.playing = undefined; playing.caption?.(); }
      };
      source.start();
      playing.caption?.(take.text);
      this.heard.add(take.file);
      const end = this.context.currentTime + buffer.duration;
      this.lastSpoke.set(ped.id, end);
      this.nextCheck = end + 5 + Math.random() * 6;
    } catch {
      if (!cancel.signal.aborted) this.failedUntil.set(take.file, this.context.currentTime + 30);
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
      this.playing.caption?.();
      this.playing.source.stop();
      this.playing = undefined;
    }
  }
}
