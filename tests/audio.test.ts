import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_TRANSIENT_LIMIT, AudioEngine, type AudioFrame } from '../game/audio';
import { WEAPONS, type FirearmId } from '../game/weapon-catalog';
import { WeaponSoundBank } from '../game/weapon-audio';
import { OpeningVoicePlayer } from '../game/opening-voice';
import { readFile } from 'node:fs/promises';
import type { GameEvent } from '../game/core/types';

class Parameter {
  value = 0; target = 0;
  events: { kind: string; value: number; at: number }[] = [];
  cancelScheduledValues() {}
  setTargetAtTime(value: number) { this.target = value; }
  setValueAtTime(value: number, at: number) { this.value = value; this.events.push({ kind: 'set', value, at }); }
  linearRampToValueAtTime(value: number, at: number) { this.events.push({ kind: 'linear', value, at }); }
  exponentialRampToValueAtTime(value: number, at: number) { this.events.push({ kind: 'exponential', value, at }); }
}
class AudioNodeStub {
  gain = new Parameter(); frequency = new Parameter(); Q = new Parameter(); pan = new Parameter();
  threshold = new Parameter(); knee = new Parameter(); ratio = new Parameter(); attack = new Parameter(); release = new Parameter();
  disconnected = false;
  connect<T>(node: T): T { return node; }
  disconnect() { this.disconnected = true; }
}
class SourceStub extends AudioNodeStub {
  stopped = false; buffer?: unknown; playbackRate = new Parameter(); scheduled = 0;
  loop = false;
  startTime = 0; stopTime = Infinity; offset = 0;
  kind: 'tone' | 'noise' = 'tone';
  onended: (() => void) | null = null;
  start(at = 0, offset = 0) { this.startTime = at; this.scheduled = at; this.offset = offset; }
  stop(at?: number) {
    if (at !== undefined) { this.stopTime = at; return; }
    // Real Web Audio delivers ended asynchronously, so cleanup must not wait on it.
    this.stopped = true;
  }
}
class ContextStub {
  static last: ContextStub;
  state = 'running'; currentTime = 0; sampleRate = 8000;
  destination = new AudioNodeStub();
  gains: AudioNodeStub[] = []; sources: SourceStub[] = []; filters: AudioNodeStub[] = [];
  closed = 0;
  constructor() { ContextStub.last = this; }
  createGain() { const node = new AudioNodeStub(); this.gains.push(node); return node; }
  createDynamicsCompressor() { return new AudioNodeStub(); }
  createBiquadFilter() { const node = new AudioNodeStub(); this.filters.push(node); return node; }
  createStereoPanner() { return new AudioNodeStub(); }
  createOscillator() { const source = new SourceStub(); this.sources.push(source); return source; }
  createBufferSource() { const source = this.createOscillator(); source.kind = 'noise'; return source; }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; this.closed++; }
  advance(now: number) {
    this.currentTime = now;
    for (const source of this.sources) if (!source.stopped && source.stopTime <= now) {
      source.stopped = true; source.onended?.();
    }
  }
}

async function withAudio(run: (audio: AudioEngine, context: ContextStub) => void | Promise<void>): Promise<void> {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: ContextStub });
  const audio = new AudioEngine();
  try { await audio.start(); await run(audio, ContextStub.last); }
  finally {
    audio.dispose();
    if (previous) Object.defineProperty(globalThis, 'AudioContext', previous);
    else Reflect.deleteProperty(globalThis, 'AudioContext');
  }
}

const frame: AudioFrame = { speed: 0, throttle: 0, handbrake: false, inVehicle: false, pursuit: 'clear', paused: false };

test('spoken radio makes room in the cabin mix at the current radio volume', async () => {
  await withAudio((audio, context) => {
    const [, , ambience, vehicle] = context.gains;
    const driving = { ...frame, inVehicle: true, throttle: 1, speed: 60 };
    audio.update({ ...driving, radioSpeech: .48 });
    assert.ok(vehicle.gain.target < .62);
    assert.ok(ambience.gain.target < .50);
    const speechGain = vehicle.gain.target;
    audio.update({ ...driving, radioSpeech: .15 });
    assert.ok(vehicle.gain.target > speechGain);
    audio.update(driving);
    assert.equal(vehicle.gain.target, 1);
    assert.equal(ambience.gain.target, .70);
  });
});

test('the score carries a pursuit through search and pause, then resolves only on an earned cue', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([1])));
  await withAudio(async (audio, context) => {
    Object.assign(context, { decodeAudioData: async () => ({ duration: 12.8 }) });
    const score = audio.theme!;
    score.setVolume(.48);
    score.prepare();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(score.diagnostics().loaded, ['escape', 'opening', 'pursuit', 'success']);
    score.queue('opening');
    audio.setScorePlaying(score.update(.1, 'clear', false, false));
    assert.equal(score.diagnostics().cue, 'opening');
    const opening = context.sources.at(-1)!;
    const radio = context.gains.find(node => node.gain.events.some(event => event.value === 0 && event.at === .04))!;
    assert.ok(radio, 'the radio bus reaches exact silence before the cue begins');
    assert.ok(radio.gain.events.at(-1)!.at < opening.startTime);
    context.advance(1);
    score.update(.1, 'pursuit', false, false);
    const loop = context.sources.at(-1)!;
    assert.equal(loop.loop, true);
    assert.ok(loop.startTime >= opening.stopTime, 'the next cue starts after the previous one releases');
    assert.equal(score.diagnostics().cue, 'pursuit');
    assert.equal(score.diagnostics().gain, .48 * .9);
    context.advance(3);
    score.update(.1, 'search', true, false);
    assert.equal(context.sources.at(-1), loop);
    assert.equal(score.diagnostics().gain, .48 * .9 * .24 * .46);
    assert.equal(score.diagnostics().cutoff, 2500);
    const offset = score.diagnostics().offset;
    audio.setPaused(true);
    context.advance(10);
    assert.equal(score.update(.1, 'search', true, false), false);
    assert.equal(score.diagnostics().offset, offset);
    audio.setPaused(false);
    score.update(.1, 'pursuit', false, false);
    assert.equal(context.sources.at(-1)?.offset, offset);

    score.update(.1, 'clear', false, true);
    assert.equal(score.diagnostics().cue, undefined, 'checkpoint recovery clears the chase and any pending payoff');
    score.update(.1, 'clear', false, false);
    assert.equal(score.diagnostics().cue, undefined);
    score.queue('escape');
    score.update(.1, 'clear', true, false);
    assert.equal(score.diagnostics().cue, 'escape', 'relief can play quietly under the return call');

    assert.equal(score.success(), true);
    score.update(.1, 'clear', true, false);
    assert.equal(score.diagnostics().cue, 'escape', 'success waits for the voiced handoff');
    score.update(.1, 'clear', false, false);
    assert.equal(score.diagnostics().cue, 'success');
    const count = context.sources.length;
    assert.equal(score.success(), true);
    score.update(.1, 'clear', false, false);
    assert.equal(context.sources.length, count, 'back-to-back completion events share the accent');
    score.setVolume(0);
    assert.equal(score.success(), false, 'the ordinary completion sound covers music mute');
    context.advance(11);
    audio.setScorePlaying(score.update(.1, 'clear', false, false));
    assert.equal(score.diagnostics().gain, 0);
    assert.equal(radio.gain.target, 1, 'opening the radio bus restores the station after the score');
  });
});

test("June's street mic follows earned airtime through interference, menus, and leaving the scene", async t => {
  const starts = t.mock.method(OpeningVoicePlayer.prototype,'play');
  const prepares = t.mock.method(OpeningVoicePlayer.prototype,'prepare');
  await withAudio((audio, context) => {
    audio.prepareNight('house-rule');
    assert.ok(!prepares.mock.calls.some(call=>call.arguments[0]==='dead-air-testimony'));
    audio.prepareNight('dead-air');
    const mic = prepares.mock.calls.find(call=>call.arguments[0]==='dead-air-testimony')!.this;
    assert.ok(mic instanceof OpeningVoicePlayer);
    assert.notEqual(mic,audio.opening);
    assert.deepEqual(prepares.mock.calls.filter(call=>call.this===mic).map(call=>call.arguments[1]),['audio/street-jobs/dead-air-testimony.ogg']);
    const at={x:9,z:5};
    const tick = (time:number,live:boolean,paused=false) => audio.update({...frame,paused,broadcast:{time,live,at}});
    const heard = () => starts.mock.calls.filter(call=>call.this===mic).map(call=>call.arguments[1]);
    tick(.05,true);
    context.advance(.10); tick(.15,true);
    assert.deepEqual(heard(),[.05]);
    tick(.16,false); assert.equal(mic.scene,undefined);
    context.advance(2.1); tick(.16,false); assert.deepEqual(heard(),[.05]);
    tick(.16,true); assert.deepEqual(heard(),[.05,.16]);
    audio.setPaused(true); assert.equal(mic.scene,undefined);
    context.advance(5); tick(.20,true,true); assert.equal(mic.scene,undefined);
    tick(.20,true); assert.deepEqual(heard(),[.05,.16,.20]);
    context.advance(6); tick(.25,true); assert.deepEqual(heard(),[.05,.16,.20,.25]);
    assert.deepEqual(starts.mock.calls.at(-1)?.arguments[2],at);
    audio.update(frame); assert.equal(mic.scene,undefined);
    assert.equal(audio.opening?.scene,undefined);
  });
});
const reloadFrame = (weapon: FirearmId, progress: number): AudioFrame => ({ ...frame,
  combat: { equipped: weapon, reloadWeapon: weapon, reloadTimer: WEAPONS[weapon].reloadTime * (1 - progress) } });

test('weapon reports have distinct bodies and independent variations with bounded short tails', async () => {
  await withAudio((audio, context) => {
    const reports: SourceStub[][] = [];
    for (const [index, cue] of (['gunshot', 'automatic', 'scattergun', 'gunshot'] as const).entries()) {
      context.advance(index);
      const first = context.sources.length;
      audio.play(cue);
      const report = context.sources.slice(first); reports.push(report);
      assert.ok(report.length >= 6 && report.length <= 10);
      assert.ok(report.every(source => source.startTime >= index && source.stopTime < index + .65));
      assert.ok(report.some(source => source.startTime > index + .18), 'quiet casing texture follows the shot');
    }
    const body = (report: SourceStub[]) => report.find(source => source.kind === 'tone')!.frequency.value;
    assert.ok(body(reports[1]) > body(reports[0]) && body(reports[0]) > body(reports[2]), 'each fictional weapon has its own body pitch');
    assert.notEqual(body(reports[0]), body(reports[3]), 'repeat reports vary without consuming the gameplay random stream');
    assert.notEqual(reports[0][0].offset, reports[3][0].offset, 'noise texture does not repeat the same buffer slice');
    const count = context.sources.length;
    audio.play('gunshot');
    assert.equal(context.sources.length, count, 'duplicate cue delivery within a report is gated');
  });
});

test('sustained rapid fire honors the shared voice budget and releases every temporary node', async () => {
  await withAudio((audio, context) => {
    const sourcesAtStart = context.sources.length, gainsAtStart = context.gains.length, filtersAtStart = context.filters.length;
    for (let i = 0; i < 1000; i++) { context.currentTime += .096; audio.play('automatic'); }
    assert.equal(context.sources.length - sourcesAtStart, AUDIO_TRANSIENT_LIMIT, 'even delayed ended delivery cannot grow transient voices');
    context.advance(context.currentTime + 1);
    assert.ok(context.sources.slice(sourcesAtStart).every(node => node.disconnected));
    assert.ok(context.gains.slice(gainsAtStart).every(node => node.disconnected));
    assert.ok(context.filters.slice(filtersAtStart).every(node => node.disconnected));
    const count = context.sources.length;
    audio.play('automatic');
    assert.ok(context.sources.length > count, 'released capacity can be reused');
    audio.setEnabled(false);
    assert.ok(context.sources.slice(count).every(node => node.stopped && node.disconnected));
  });
});

test('reload handling sounds cross simulation phases once and cancel on holster or vehicle entry', async () => {
  await withAudio((audio, context) => {
    audio.play('reload', 0, undefined, { weapon: 'automatic' });
    const start = context.sources.length;
    context.advance(.15); audio.update(reloadFrame('automatic', .19));
    assert.equal(context.sources.length, start, 'elapsed audio time alone must not advance a reload');
    context.advance(.34); audio.update(reloadFrame('automatic', .21));
    const extracted = context.sources.length;
    assert.ok(extracted > start, 'magazine extraction aligns with the animation');
    audio.update(reloadFrame('automatic', .21));
    assert.equal(context.sources.length, extracted, 'the same paused simulation pose cannot replay a cue');
    audio.update({ ...frame, combat: { equipped: 'unarmed', reloadTimer: 0, reloadWeapon: null } });
    assert.ok(context.sources.slice(start).every(source => source.stopped && source.disconnected));
    context.advance(1); audio.play('reload', 0, undefined, { weapon: 'sidearm' });
    const first = context.sources.length;
    audio.update({ ...reloadFrame('sidearm', .21), inVehicle: true });
    assert.equal(context.sources.length, first);
    assert.ok(context.sources.filter(source => source.stopTime < Infinity).every(source => source.stopped));
  });
});

test('pause cancels future combat tails and resume never catches up stale reload stages', async () => {
  await withAudio((audio, context) => {
    const first = context.sources.length, gainsAtStart = context.gains.length;
    audio.play('scattergun'); audio.play('reload', 0, undefined, { weapon: 'scattergun' });
    audio.update(reloadFrame('scattergun', .10));
    assert.ok(context.sources.slice(first).some(source => source.startTime > .2));
    audio.setPaused(true);
    assert.ok(context.sources.slice(first).every(source => source.stopped && source.disconnected));
    assert.ok(context.gains.slice(gainsAtStart).every(node => node.disconnected), 'cancelled voices disconnect envelopes before ended dispatch');
    const count = context.sources.length;
    context.advance(.8); audio.setPaused(false); audio.update(reloadFrame('scattergun', .65));
    assert.equal(context.sources.length, count, 'missed shell insertions must not burst after resume');
    context.advance(.9); audio.update(reloadFrame('scattergun', .85));
    assert.ok(context.sources.length > count, 'the next live stage remains audible');
  });
});

test('metal, concrete and body contacts have separate feedback without adding extra weapon reports', async () => {
  await withAudio((audio, context) => {
    const lengths: number[] = [];
    for (const [index, cue] of (['metal-impact', 'concrete-impact', 'body-impact'] as const).entries()) {
      context.advance(index);
      const start = context.sources.length;
      audio.play(cue, 0, undefined, { strength: .6 });
      const sources = context.sources.slice(start); lengths.push(sources.length);
      assert.ok(sources.every(source => source.stopTime < index + .2));
    }
    assert.deepEqual(lengths, [3, 2, 3]);
  });
});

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
