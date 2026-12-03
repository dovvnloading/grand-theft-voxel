import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CITY_SFX, type CitySfxId } from '../game/city-sfx-manifest';
import { CITY_EMITTERS, CitySoundBank, DRAIN_GRATES, RAIL_LINES, engineFamilyFor, engineFor, surfaceAt, type CityAudioFrame } from '../game/city-audio';
import { VEHICLE_CATALOG } from '../game/vehicle-catalog';
import { CITY_LANDMARKS } from '../game/city-content';
import { WORLD } from '../game/world';
import { RAILWAYS, railwayAt, railwayCrossings } from '../game/rail-network';
import { drivewayAt } from '../game/street-plan';
import { streetDetailPlan } from '../game/render/street-details';

const briefs = [...readFileSync(new URL('../docs/18-audio-asset-list.md', import.meta.url), 'utf8')
  .matchAll(/^\| `sfx-([a-z0-9-]+)` \| \w+ \| [\d.]+ s (Loop|One-shot) \|/gm)].map(m => ({ id: m[1], loop: m[2] === 'Loop' }));

test('every ElevenLabs brief ships as an encoded game asset with its loop shape', () => {
  assert.ok(briefs.length >= 83, 'the original production briefs are parsed');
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
  // Tyre clunks come from the drains the city draws, not a separate list.
  const drawn = streetDetailPlan(WORLD, (x, z, margin) => railwayAt(x, z, margin) || drivewayAt(x, z, margin)).drains;
  assert.ok(drawn.length > 0);
  assert.deepEqual(DRAIN_GRATES.map(({ x, z }) => [x, z]), drawn.map(({ x, z }) => [x, z]));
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

test('two-wheelers, the horn, held weapon streams and a panicking crowd each drive their own recording', async () => {
  assert.equal(engineFor('compact', 'motorcycle'), 'car-bike-engine');
  assert.equal(engineFor('compact', 'scooter'), 'car-scooter-engine');
  assert.equal(engineFor('van'), 'car-engine-diesel');
  assert.equal(engineFor('sedan'), 'car-engine-petrol');
  const previous = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, arrayBuffer: async () => ({ url }) })) as unknown as typeof fetch;
  const context = new Context();
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: new Node() as unknown as AudioNode, vehicle: new Node() as unknown as AudioNode, effects: new Node() as unknown as AudioNode });
  const looping = (pattern: RegExp) => context.sources.filter(source => source.loop && pattern.test(source.buffer!.url) && !source.stopped);
  try {
    await bank.preload(); await settle(); await settle();
    const riding = frame({ inVehicle: true, vehicleKind: 'compact', vehicleBody: 'scooter', speed: 12, throttle: .6, horn: true, rain: 0,
      flame: { x: -198, z: -300 }, panic: { x: -190, z: -300, count: 4 } });
    bank.update(riding, 1 / 60);
    assert.equal(looping(/car-scooter-engine/).length, 1, 'the scooter runs its own engine');
    assert.equal(looping(/car-engine-petrol/).length, 0, 'the car engine stays silent on a scooter');
    assert.equal(looping(/car-horn-player/).length, 1, 'the horn loops while held');
    assert.equal(looping(/wpn-flame/).length, 1, 'the flame stream loops while it runs');
    const voices = () => context.sources.filter(source => !source.loop && /crowd-panic/.test(source.buffer?.url ?? '')).length;
    assert.equal(voices(), 1, 'a crowd breaking into a run is heard once');
    for (let i = 0; i < 30; i++) bank.update(riding, 1 / 60);
    assert.equal(voices(), 1, 'the same frightened crowd does not repeat every frame');
  } finally {
    bank.dispose();
    globalThis.fetch = previous;
  }
});

test('positioned cues fade with distance, and interface clicks outlive the pause silence', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, arrayBuffer: async () => ({ url }) })) as unknown as typeof fetch;
  const context = new Context();
  const menu = new Node();
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: new Node() as unknown as AudioNode, vehicle: new Node() as unknown as AudioNode, effects: new Node() as unknown as AudioNode, interface: menu as unknown as AudioNode });
  try {
    await bank.preload(); await settle(); await settle();
    bank.update(frame({ listener: { x: 0, z: 0 }, rain: 0 }), 1 / 60);
    const before = context.sources.length;
    assert.equal(bank.play('wreck', 0, { x: 500, z: 0 }, 90), true, 'a wreck out of earshot is handled, not replaced by its stand-in');
    assert.equal(context.sources.length, before, 'and makes no sound');
    assert.equal(bank.play('wreck', 0, { x: 20, z: 0 }, 90), true);
    assert.match(context.sources.at(-1)!.buffer!.url, /car-wreck/);
    assert.equal(bank.play('ui-select'), true);
    const click = context.sources.at(-1)!;
    assert.match(click.buffer!.url, /ui-select/);
    bank.silence();
    assert.equal(click.stopped, false, 'the pause silence leaves the menu click playing');
  } finally {
    bank.dispose();
    globalThis.fetch = previous;
  }
});

test('a car clunks over the railway where it crosses a road, on the spine and at drawn drains only', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, arrayBuffer: async () => ({ url }) })) as unknown as typeof fetch;
  const context = new Context();
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: new Node() as unknown as AudioNode, vehicle: new Node() as unknown as AudioNode, effects: new Node() as unknown as AudioNode });
  const clunks = () => context.sources.filter(source => /car-(?:tire-grate|road-rail|road-bridge)/.test(source.buffer?.url ?? '')).length;
  const drive = (from: { x: number; z: number }, to: { x: number; z: number }) => {
    // Step out first, so the jump between test drives is not heard as a crossing.
    bank.update(frame({ listener: from, rain: 0 }), 1 / 60);
    for (let i = 0; i <= 10; i++) {
      const listener = { x: from.x + (to.x - from.x) * i / 10, z: from.z + (to.z - from.z) * i / 10 };
      bank.update(frame({ listener, inVehicle: true, speed: 14, throttle: .4, rain: 0 }), 1 / 60);
    }
  };
  try {
    await bank.preload(); await settle(); await settle();
    const crossings = railwayCrossings(WORLD.roads);
    const siding = crossings.find(crossing => crossing.axis === 'x')!, spine = crossings.find(crossing => crossing.axis === 'z')!;
    assert.ok(siding && spine, 'the network crosses both street directions');
    drive({ x: siding.x, z: siding.z - 8 }, { x: siding.x, z: siding.z + 8 });
    assert.equal(clunks(), 1, 'driving over a siding crossing clunks once');
    assert.match(context.sources.at(-1)!.buffer!.url, /car-road-rail/);
    drive({ x: spine.x - 8, z: spine.z }, { x: spine.x + 8, z: spine.z });
    assert.equal(clunks(), 2, 'the connecting spine clunks too');
    const road = WORLD.roads.vertical[3], z = (WORLD.roads.horizontal[2] + WORLD.roads.horizontal[3]) / 2;
    assert.ok(RAILWAYS.every(path => path.points.every(point => Math.abs(point.x - road) > 20 || Math.abs(point.z - z) > 20)));
    assert.ok(DRAIN_GRATES.every(grate => Math.hypot(grate.x - road, grate.z - z) > 8));
    drive({ x: road, z: z - 6 }, { x: road, z: z + 6 });
    assert.equal(clunks(), 2, 'open asphalt with no drain or rail is silent');
  } finally {
    bank.dispose();
    globalThis.fetch = previous;
  }
});


test('street Foley follows engine load, a single brake engagement, puddles and confirmed body contact', async t => {
  t.mock.method(globalThis, 'fetch', async (url: string) => ({ ok: true, arrayBuffer: async () => ({ url }) }));
  const context = new Context();
  const node = new Node() as unknown as AudioNode;
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: node, vehicle: node, effects: node });
  try {
    await bank.preload();
    await settle();
    const driving = frame({ inVehicle: true, speed: 16, wet: .9, engineFamily: 'compact' });
    bank.update(driving, .016);
    await settle();
    bank.update({ ...driving, speed: 14, braking: 1, puddle: .7 }, .016);
    bank.update({ ...driving, speed: 12, braking: 1, puddle: .7 }, .016);
    const count = (stem: string) => context.sources.filter(source => source.buffer?.url.includes(stem)).length;
    assert.equal(count('car-brake-hard-wet'), 1);
    assert.equal(count('car-road-puddle'), 1);
    assert.equal(count('car-engine-compact-coast'), 1);
    assert.equal(count('car-brake-hard-dry'), 0);
    assert.ok(bank.footstep(driving.listener, 'walk', .65));
    assert.equal(count('foot-puddle'), 1);

    const hit = { source: 'vehicle', targetKind: 'civilian', targetId: 'person', damage: 18, fatal: false,
      strength: .65, directionX: 1, directionZ: 0 } as const;
    assert.ok(bank.personImpact(hit, driving.listener, driving.listener));
    assert.equal(count('foot-contact-heavy'), 1);
    assert.equal(count('voice-contact-pain'), 1);
    assert.equal(count('voice-final-breath'), 0);
    context.currentTime = 1;
    assert.ok(bank.personImpact({ ...hit, fatal: true }, driving.listener, driving.listener));
    assert.equal(count('voice-final-breath'), 1);
    bank.personImpact(hit, { x: driving.listener.x + 80, z: driving.listener.z }, driving.listener);
    assert.equal(count('foot-contact-heavy'), 2, 'out-of-range contacts do not play a global thud');
  } finally {
    bank.dispose();
  }
});


test('the complete fleet resolves to nine recorded powertrains', () => {
  const families = new Set(VEHICLE_CATALOG.map(engineFamilyFor));
  assert.deepEqual([...families].sort(), ['compact', 'delivery-diesel', 'fleet-sedan', 'heavy-diesel', 'motorcycle',
    'muscle', 'scooter', 'sport-turbo', 'utility-petrol']);
});

test('vehicle state produces distinct engagement, braking and damage recordings', async t => {
  t.mock.method(globalThis, 'fetch', async (url: string) => ({ ok: true, arrayBuffer: async () => ({ url }) }));
  const context = new Context();
  const node = new Node() as unknown as AudioNode;
  const bank = new CitySoundBank(context as unknown as AudioContext, { ambience: node, vehicle: node, effects: node });
  try {
    await bank.preload();
    await settle();
    const driving = { id: 'citybus', body: 'bus', gear: '2', steering: 0 } as const;
    const state = frame({ inVehicle: true, engineFamily: 'heavy-diesel', engineRunning: true, speed: 11, driving });
    bank.update(state, .016);
    context.currentTime = 1;
    bank.update({ ...state, handbrake: true, driving: { ...driving, gear: '1', glassStress: .5 } }, .016);
    bank.update({ ...state, speed: 2 }, .016);
    bank.update({ ...state, braking: .8, speed: 1.5 }, .016);
    const heard = (stem: string) => context.sources.some(source => source.buffer?.url.includes(stem));
    for (const asset of ['car-handbrake-lever-pull', 'car-handbrake-lever-release', 'car-shift-down', 'car-glass-break', 'car-air-brake']) {
      assert.ok(heard(asset), asset);
    }
    assert.ok(bank.collision(7, state.listener, false, 'crate'));
    assert.ok(heard('car-hit-curbside-crate'));
    bank.footstep(state.listener, 'walk', 0, .2, .7);
    assert.ok(heard('foot-snow'));
  } finally {
    bank.dispose();
  }
});
