import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CITY_SFX, type CitySfxId } from '../game/city-sfx-manifest';
import { CITY_EMITTERS, CitySoundBank, DRAIN_GRATES, RAIL_LINES, surfaceAt, type CityAudioFrame } from '../game/city-audio';
import { CITY_LANDMARKS } from '../game/city-content';
import { WORLD } from '../game/world';

const briefs = [...readFileSync(new URL('../docs/18-audio-asset-list.md', import.meta.url), 'utf8')
  .matchAll(/^\| `sfx-([a-z0-9-]+)` \| \w+ \| [\d.]+ s (Loop|One-shot) \|/gm)].map(m => ({ id: m[1], loop: m[2] === 'Loop' }));

test('every ElevenLabs brief ships as an encoded game asset with its loop shape', () => {
  assert.equal(briefs.length, 58);
  for (const brief of briefs) {
    const asset = CITY_SFX[brief.id as CitySfxId];
    assert.ok(asset, `${brief.id} is missing from the manifest`);
    assert.equal(asset.loop, brief.loop, `${brief.id} loop flag`);
    for (const file of asset.files) assert.ok(existsSync(new URL(`../public/audio/sfx/${file}.ogg`, import.meta.url)), `${file}.ogg`);
  }
  assert.equal(Object.keys(CITY_SFX).length, briefs.length);
});

test('footstep surfaces and crossings come from mapped places', () => {
  const road = WORLD.roads.vertical[3], between = (WORLD.roads.horizontal[2] + WORLD.roads.horizontal[3]) / 2;
  assert.equal(surfaceAt({ x: road, z: between }), 'asphalt');
  assert.equal(surfaceAt({ x: road + WORLD.roads.width, z: between }), 'concrete');
  const garden = CITY_LANDMARKS.find(item => item.id === 'highwater-gardens')!.position;
  const yard = CITY_LANDMARKS.find(item => item.id === 'ship-repair')!.position;
  assert.equal(surfaceAt(garden), 'gravel');
  assert.equal(surfaceAt(yard), 'metal');
  assert.equal(DRAIN_GRATES.length, WORLD.roads.vertical.length * WORLD.roads.horizontal.length);
  assert.ok(RAIL_LINES.length > 0);
  for (const emitter of CITY_EMITTERS) assert.ok(CITY_SFX[emitter.id], emitter.id);
});

class Param {
  value = 0; target = 0;
  cancelScheduledValues() {}
  setTargetAtTime(value: number) { this.target = value; }
}
class Node {
  gain = new Param(); frequency = new Param(); pan = new Param(); Q = new Param();
  type = '';
  connect() {}
  disconnect() {}
}
class Source extends Node {
  buffer: { url: string; duration: number } | null = null;
  playbackRate = new Param(); loop = false; loopStart = 0; loopEnd = 0;
  started = false; stopped = false; onended: (() => void) | null = null;
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class Context {
  currentTime = 0; sources: Source[] = [];
  createGain() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createStereoPanner() { return new Node(); }
  createBufferSource() { const source = new Source(); this.sources.push(source); return source; }
  async decodeAudioData(data: { url: string }) { return { url: data.url, duration: 4 }; }
}

test('a missing or undecodable file is requested once, never every frame', async () => {
  const previous = globalThis.fetch;
  let requests = 0;
  // A dev server can answer a missing file with its HTML page and status 200.
  globalThis.fetch = (async () => { requests++; return { ok: true, arrayBuffer: async () => ({ url: 'index.html' }) }; }) as unknown as typeof fetch;
  const context = new Context();
  context.decodeAudioData = async () => { throw new Error('not audio'); };
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: new Node() as unknown as AudioNode, vehicle: new Node() as unknown as AudioNode, effects: new Node() as unknown as AudioNode });
  try {
    for (let i = 0; i < 5; i++) {
      bank.play('door');
      await settle(); await settle();
    }
    assert.equal(requests, CITY_SFX['car-door'].files.length);
    assert.equal(bank.ready('car-door'), false);
  } finally {
    bank.dispose();
    globalThis.fetch = previous;
  }
});

const frame = (patch: Partial<CityAudioFrame> = {}): CityAudioFrame => ({
  listener: { x: -200, z: -300 }, inVehicle: false, vehicleHealth: 100, speed: 0, throttle: 0, handbrake: false,
  rain: .6, wind: .3, wet: .8, pursuit: 'clear', traffic: [], radioOn: true, speaking: false, ...patch,
});
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('the city bank streams district beds, plays foley and frees loops on dispose', async () => {
  const previous = globalThis.fetch;
  const requested: string[] = [];
  globalThis.fetch = (async (url: string) => { requested.push(url); return { ok: true, arrayBuffer: async () => ({ url }) }; }) as unknown as typeof fetch;
  const context = new Context();
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: new Node() as unknown as AudioNode, vehicle: new Node() as unknown as AudioNode, effects: new Node() as unknown as AudioNode });
  try {
    await bank.preload();
    assert.equal(bank.play('door'), false, 'the first request only starts loading');
    await settle(); await settle();
    assert.ok(bank.ready('car-door'));
    assert.equal(bank.play('door'), true);
    assert.match(context.sources.at(-1)!.buffer!.url, /car-door/);

    bank.update(frame(), 1 / 60);
    await settle(); await settle();
    bank.update(frame(), 1 / 60);
    const bed = context.sources.find(source => source.loop && /amb-low-ward/.test(source.buffer!.url));
    assert.ok(bed?.started, 'Low Ward bed starts in Low Ward');
    assert.ok(bed!.loopEnd > 0 && bed!.loopEnd <= CITY_SFX['amb-low-ward'].duration);
    assert.ok(context.sources.some(source => source.loop && /wx-street-rain/.test(source.buffer!.url)), 'rain bed follows the weather');

    const road = { x: WORLD.roads.vertical[3], z: (WORLD.roads.horizontal[2] + WORLD.roads.horizontal[3]) / 2 };
    bank.footstep(road, 'walk');
    await settle(); await settle();
    assert.equal(bank.footstep(road, 'walk'), true);
    assert.match(context.sources.at(-1)!.buffer!.url, /foot-wet-asphalt/);
    assert.ok(!requested.some(url => /amb-blackglass/.test(url)), 'distant district beds are not fetched');

    bank.dispose();
    assert.ok(bed!.stopped);
  } finally {
    bank.dispose();
    globalThis.fetch = previous;
  }
});
