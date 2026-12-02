import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from '../game/audio';
import { WeaponSoundBank } from '../game/weapon-audio';
import { readFile } from 'node:fs/promises';
import type { GameEvent } from '../game/core/types';

class Parameter {
  value = 0; target = 0;
  cancelScheduledValues() {}
  setTargetAtTime(value: number) { this.target = value; }
  setValueAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
}
class AudioNodeStub {
  gain = new Parameter(); frequency = new Parameter(); Q = new Parameter(); pan = new Parameter();
  threshold = new Parameter(); knee = new Parameter(); ratio = new Parameter(); attack = new Parameter(); release = new Parameter();
  disconnected = false;
  connect(_node: unknown) {}
  disconnect() { this.disconnected = true; }
}
class SourceStub extends AudioNodeStub {
  stopped = false; buffer?: unknown; playbackRate = new Parameter(); scheduled = 0;
  onended: (() => void) | null = null;
  start(at = 0) { this.scheduled = at; }
  stop(at?: number) {
    if (at !== undefined) return;
    this.stopped = true; this.onended?.();
  }
}
class ContextStub {
  static last: ContextStub;
  state = 'running'; currentTime = 0; sampleRate = 8000;
  destination = new AudioNodeStub();
  gains: AudioNodeStub[] = []; sources: SourceStub[] = [];
  closed = 0;
  constructor() { ContextStub.last = this; }
  createGain() { const node = new AudioNodeStub(); this.gains.push(node); return node; }
  createDynamicsCompressor() { return new AudioNodeStub(); }
  createBiquadFilter() { return new AudioNodeStub(); }
  createStereoPanner() { return new AudioNodeStub(); }
  createOscillator() { const source = new SourceStub(); this.sources.push(source); return source; }
  createBufferSource() { return this.createOscillator(); }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; this.closed++; }
}

test('focus-loss audio pause silences without another render update and cleanup stops scheduled voices', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: ContextStub });
  const audio = new AudioEngine();
  try {
    audio.setVolume(.42);
    await audio.start();
    const context = ContextStub.last, master = context.gains[0];
    assert.equal(master.gain.target, .42);
    audio.play('complete'); // Includes notes scheduled in the future.
    const sourcesBeforePause = context.sources.length;
    audio.setPaused(true);
    assert.equal(master.gain.target, 0, 'a hidden tab may never deliver the next animation frame');
    audio.play('pager');
    assert.equal(context.sources.length, sourcesBeforePause, 'paused effects must not queue a burst on resume');
    audio.setVolume(.7);
    assert.equal(master.gain.target, 0, 'changing a setting must not unmute a paused game');
    audio.setPaused(false);
    assert.equal(master.gain.target, .7);
    audio.play('interact');
    assert.ok(context.sources.length > sourcesBeforePause);
    audio.dispose(); audio.dispose();
    assert.equal(context.closed, 1);
    assert.ok(context.sources.every(source => source.stopped && source.disconnected));
  } finally {
    audio.dispose();
    if (previous) Object.defineProperty(globalThis, 'AudioContext', previous);
    else Reflect.deleteProperty(globalThis, 'AudioContext');
  }
});

test('local weapon samples rotate, attenuate at the hit, and stop on silence', async () => {
  const ctx = new ContextStub(), bus = ctx.createGain(), panners: AudioNodeStub[] = [];
  const banks = new Set<ArrayBuffer>();
  Object.assign(ctx, {
    decodeAudioData: async (bytes: ArrayBuffer) => { banks.add(bytes); return bytes; },
    createStereoPanner: () => { const node = new AudioNodeStub(); panners.push(node); return node; },
  });
  const bank = new WeaponSoundBank(ctx as unknown as AudioContext, bus as unknown as GainNode);
  const oldFetch = globalThis.fetch;
  try {
    globalThis.fetch = async input => {
      const name = String(input).split('/').pop()!;
      const bytes = await readFile(new URL('../public/audio/arsenal/' + name, import.meta.url));
      assert.equal(bytes.subarray(0,4).toString('ascii'), 'OggS');
      return new Response(new Uint8Array(bytes));
    };
    await bank.preload();
    assert.equal(banks.size, 19);
    const listener = { x: 0, z: 0 }, point = { x: 18, z: 4 };
    const shot = { weapon: 'switchback', kind: 'shot', traces: [{ from: listener, to: point, surface: 'metal' }] } as const;
    assert.ok(bank.play({ ...shot, traces: [...shot.traces] }, listener, listener));
    const [report, impact] = ctx.sources;
    assert.ok(banks.has(report.buffer as ArrayBuffer));
    assert.ok(impact.scheduled > report.scheduled);
    assert.equal(panners[0].pan.value, 0);
    assert.ok(panners[1].pan.value > 0);
    assert.ok(bank.play({ weapon: 'switchback', kind: 'shot' }, listener, listener));
    assert.notEqual(ctx.sources[2].buffer, report.buffer);
    bank.silence();
    assert.ok(ctx.sources.every(source => source.stopped));
  } finally {
    globalThis.fetch = oldFetch;
    bank.dispose();
  }
});

test('catalog weapons use the recorded weapon takes, with the synth kept for suppressed and flame fire', async () => {
  const ctx = new ContextStub(), bus = ctx.createGain();
  Object.assign(ctx, { decodeAudioData: async (bytes: ArrayBuffer) => ({ name: new TextDecoder().decode(bytes) }) });
  const bank = new WeaponSoundBank(ctx as unknown as AudioContext, bus as unknown as GainNode);
  const oldFetch = globalThis.fetch;
  try {
    globalThis.fetch = async input => new Response(String(input).split('/').pop()!.replace('.ogg', ''));
    await bank.preload();
    const listener = { x: 0, z: 0 };
    let serial = 1;
    const fire = (weapon: string, hitKind = 'none') => ({ id: serial++, type: 'combat', key: 'weapon_fired',
      shot: { weapon, fromX: 0, fromZ: 0, toX: 9, toZ: 0, hitKind } }) as unknown as GameEvent;
    const last = () => (ctx.sources.at(-1)!.buffer as { name: string }).name;
    const cases: [string, RegExp][] = [['sidearm', /^pistol$/], ['automatic', /^automatic-\d$/], ['scattergun', /^shotgun-\d$/],
      ['heavy-sniper', /^pistol$/], ['minigun', /^automatic-\d$/], ['stun-pistol', /^arc$/], ['rocket-launcher', /^launch$/]];
    for (const [weapon, take] of cases) { assert.ok(bank.playCatalog(fire(weapon), listener), weapon); assert.match(last(), take, weapon); }
    const before = ctx.sources.length;
    assert.equal(bank.playCatalog(fire('suppressed-smg'), listener), false);
    assert.equal(bank.playCatalog(fire('flamethrower'), listener), false);
    assert.equal(ctx.sources.length, before, 'suppressed and flame fire stay synthesized');
    assert.ok(bank.playCatalog(fire('sidearm', 'metal'), listener)); assert.equal(last(), 'metal');
    assert.ok(bank.playCatalog({ id: serial++, type: 'combat', key: 'weapon_reload', x: 0, z: 0 } as GameEvent, listener)); assert.equal(last(), 'reload');
    assert.ok(bank.playCatalog({ id: serial++, type: 'combat', key: 'projectile_detonated', x: 4, z: 0,
      effect: { kind: 'explosion', weapon: 'grenade', radius: 5, duration: .3 } } as GameEvent, listener));
    assert.match(last(), /^blast-\d$/);
  } finally {
    globalThis.fetch = oldFetch;
    bank.dispose();
  }
});
