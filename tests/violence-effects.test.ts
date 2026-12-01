import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ViolenceEffects, VIOLENCE_EFFECT_LIMITS, type ViolencePresentation } from '../game/render/violence-effects';
import { createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon } from '../game/render/models';
import type { GameEvent, GameState, WorldDefinition } from '../game/core/types';

const world: WorldDefinition = {
  bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  roads: { vertical: [0], horizontal: [0], width: 14 }, obstacles: [],
  locations: { yard: { x: 0, z: 0 }, starter: { x: 0, z: 0 }, target: { x: 0, z: 0 }, repair: { x: 0, z: 0 }, sideJob: { x: 0, z: 0 }, sideDrop: { x: 0, z: 0 } },
};
const options: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const state = () => ({ player: { x: 0, z: 0, health: 50, vehicleId: null }, peds: [], crowd: [], rng: 1998 } as unknown as GameState);
const hit = (id: number, fatal = false): GameEvent => ({ id, type: 'combat', key: 'damage_impact', x: 0, z: 0,
  impact: { source: 'firearm', targetId: 'player', targetKind: 'player', directionX: 1, directionZ: 0, damage: 30, fatal, strength: .5 } });
const shot = (id: number, key = 'weapon_fired'): GameEvent => ({ id, type: 'combat', key,
  shot: { weapon: 'sidearm', fromX: 0, fromZ: 0, toX: 15, toZ: 0, hitKind: 'none' } });
function mesh(effects: ViolenceEffects, name: string): THREE.InstancedMesh {
  const object = effects.root.getObjectByName(name); assert.ok(object instanceof THREE.InstancedMesh); return object;
}
function transforms(effects: ViolenceEffects): number[][] {
  return effects.root.children.map(object => {
    assert.ok(object instanceof THREE.InstancedMesh);
    return Array.from(object.instanceMatrix.array).slice(0, object.count * 16);
  });
}

test('impact presentation is deterministic, deduplicated and never mutates gameplay state', () => {
  const scene = new THREE.Scene(), a = new ViolenceEffects(scene, world), b = new ViolenceEffects(scene, world), game = state();
  const before = JSON.stringify(game);
  try {
    for (const effect of [a, b]) { effect.event(hit(4, true)); effect.event(shot(5)); effect.update(game, .016); }
    assert.deepEqual(transforms(a), transforms(b));
    assert.equal(JSON.stringify(game), before);
    const counts = a.stats(); a.event(hit(4, true)); a.event(shot(5)); assert.deepEqual(a.stats(), counts);
    assert.ok(counts.particles > 0 && counts.stains > 0 && counts.marks > 0);
  } finally { a.dispose(); b.dispose(); }
});

test('long bursts reuse a fixed GPU budget and low quality actively trims every pool', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world);
  try {
    for (let i = 1; i <= 1500; i++) effects.event(i % 2 ? hit(i, true) : shot(i));
    effects.update(state(), .016);
    const high = effects.stats();
    assert.ok(high.particles <= VIOLENCE_EFFECT_LIMITS.high.particles);
    assert.ok(high.stains <= VIOLENCE_EFFECT_LIMITS.high.stains);
    assert.ok(high.marks <= VIOLENCE_EFFECT_LIMITS.high.marks);
    assert.ok(high.trails <= VIOLENCE_EFFECT_LIMITS.high.trails);
    assert.ok(high.drawCalls <= 3);
    effects.configure({ ...options, quality: 'low' }); effects.update(state(), 0);
    const low = effects.stats();
    assert.ok(low.particles <= VIOLENCE_EFFECT_LIMITS.low.particles);
    assert.ok(low.stains <= VIOLENCE_EFFECT_LIMITS.low.stains);
    assert.ok(low.marks <= VIOLENCE_EFFECT_LIMITS.low.marks);
    assert.ok(low.trails <= VIOLENCE_EFFECT_LIMITS.low.trails);
  } finally { effects.dispose(); }
});

test('blood off clears existing blood, prevents new stains, and leaves firearm feedback available', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world);
  try {
    effects.event(hit(1, true)); effects.update(state(), .016); assert.ok(effects.stats().stains > 0);
    effects.configure({ ...options, bloodIntensity: 'off' }); effects.event(hit(2, true)); effects.update(state(), 0);
    assert.equal(effects.stats().stains, 0); assert.equal(effects.stats().particles, 0); assert.equal(effects.stats().trails, 0);
    effects.event(shot(3)); effects.update(state(), .016); assert.ok(effects.stats().marks > 0);
    effects.configure(options); effects.update(state(), 0); assert.equal(effects.stats().stains, 0, 'disabled blood must never return');
  } finally { effects.dispose(); }
});

test('reduced blood, motion and flashes retain readable static hit feedback with fewer effects', () => {
  const full = new ViolenceEffects(new THREE.Scene(), world), reduced = new ViolenceEffects(new THREE.Scene(), world);
  try {
    full.event(hit(1, true)); full.update(state(), 0);
    reduced.configure({ ...options, bloodIntensity: 'reduced', reducedMotion: true, reducedFlashes: true });
    reduced.event(hit(1, true)); reduced.event(shot(2)); reduced.update(state(), 0);
    assert.equal(reduced.stats().particles, 0); assert.equal(reduced.stats().trails, 0);
    assert.ok(reduced.stats().stains > 0 && reduced.stats().stains < full.stats().stains);
    assert.equal(reduced.stats().marks, 1, 'the tracer survives without the muzzle flash');
  } finally { full.dispose(); reduced.dispose(); }
});

test('lowering blood intensity reduces an existing paused scene without accumulating scale changes', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world);
  try {
    effects.event(hit(1, true)); effects.update(state(), 0); const before = effects.stats();
    effects.configure({ ...options, bloodIntensity: 'reduced' }); effects.update(state(), 0);
    assert.ok(effects.stats().stains < before.stains); assert.ok(effects.stats().particles < before.particles);
    const first = transforms(effects);
    for (let i = 0; i < 10; i++) { effects.configure({ ...options, bloodIntensity: 'reduced' }); effects.update(state(), 0); }
    assert.deepEqual(transforms(effects), first);
  } finally { effects.dispose(); }
});

test('pause freezes particles, pools, casings and trails; old effects expire after resuming', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world), game = state();
  try {
    effects.event(hit(1, true)); effects.event(shot(2)); effects.update(game, .016);
    const paused = transforms(effects), counts = effects.stats();
    for (let i = 0; i < 120; i++) effects.update(game, 0);
    assert.deepEqual(transforms(effects), paused); assert.deepEqual(effects.stats(), counts);
    for (let i = 0; i < 1100; i++) effects.update(game, .1);
    assert.deepEqual(effects.stats(), { particles: 0, stains: 0, marks: 0, trails: 0, drawCalls: 0 });
  } finally { effects.dispose(); }
});

test('settling pools follow a displaced victim and wound trails stop after healing', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world), game = state();
  try {
    effects.configure({ ...options, reducedMotion: true }); effects.event(hit(1, true)); effects.update(game, .1);
    const stains = mesh(effects, 'blood-splats-and-pools'), matrix = new THREE.Matrix4(), position = new THREE.Vector3();
    const poolIndex = stains.count - 1;
    game.player.x = 3; game.player.z = 2; effects.update(game, .1);
    stains.getMatrixAt(poolIndex, matrix); position.setFromMatrixPosition(matrix);
    assert.equal(position.x, 3); assert.equal(position.z, 2);
    effects.clear(); effects.event(hit(2)); effects.update(game, .1);
    game.player.health = 100; effects.update(game, .1); assert.equal(effects.stats().trails, 0);
  } finally { effects.dispose(); }
});

test('directional blood lands on the nearest facade with a finite surface transform', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), { ...world, obstacles: [
    { id: 'near-wall', x: 2, z: 0, width: 1, depth: 5, height: 4 },
    { id: 'far-wall', x: 4, z: 0, width: 1, depth: 5, height: 4 },
  ] });
  try {
    effects.configure({ ...options, reducedMotion: true }); effects.event(hit(1)); effects.update(state(), 0);
    const stains = mesh(effects, 'blood-splats-and-pools'), matrix = new THREE.Matrix4(), position = new THREE.Vector3();
    const walls: THREE.Vector3[] = [];
    for (let i = 0; i < stains.count; i++) {
      stains.getMatrixAt(i, matrix); assert.ok(matrix.elements.every(Number.isFinite)); position.setFromMatrixPosition(matrix);
      if (position.y > .5) walls.push(position.clone());
    }
    assert.equal(walls.length, 1); assert.ok(Math.abs(walls[0].x - 1.482) < .001);
  } finally { effects.dispose(); }
});

test('additional scattergun pellet traces do not duplicate casings or muzzle flashes', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world);
  try {
    effects.event(shot(1)); const first = effects.stats(); effects.event(shot(2, 'weapon_tracer'));
    assert.equal(effects.stats().particles, first.particles); assert.equal(effects.stats().marks, first.marks + 1);
  } finally { effects.dispose(); }
});

test('tracers preserve clipped muzzle endpoints and remain visible when crossing the camera', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world);
  try {
    effects.configure({ ...options, reducedFlashes: true, reducedMotion: true }); effects.event(shot(1));
    effects.update(state(), 0, { minX: -1, maxX: 2, minZ: -1, maxZ: 1 });
    const traces = mesh(effects, 'weapon-tracers-and-flashes'), matrix = new THREE.Matrix4();
    assert.equal(traces.count, 1); traces.getMatrixAt(0, matrix);
    const a = new THREE.Vector3(0, 0, -.5).applyMatrix4(matrix), b = new THREE.Vector3(0, 0, .5).applyMatrix4(matrix);
    assert.ok(Math.abs(a.x) < .0001); assert.ok(Math.abs(b.x - 15) < .0001);
  } finally { effects.dispose(); }
});

test('checkpoint clearing accepts a fresh event sequence and disposal releases every owned resource once', () => {
  const scene = new THREE.Scene(), effects = new ViolenceEffects(scene, world);
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  let batchesDisposed = 0;
  effects.root.traverse(object => {
    if (object instanceof THREE.InstancedMesh) object.addEventListener('dispose', () => batchesDisposed++);
    if (!(object instanceof THREE.Mesh)) return;
    resources.add(object.geometry); resources.add(object.material);
    if (object.material.map) resources.add(object.material.map);
  });
  let disposed = 0; resources.forEach(resource => resource.addEventListener('dispose', () => disposed++));
  effects.event(hit(200)); effects.clear(); effects.event(hit(1)); effects.update(state(), 0);
  assert.ok(effects.stats().stains > 0); effects.dispose(); effects.dispose();
  assert.equal(disposed, resources.size); assert.equal(batchesDisposed, 4); assert.equal(scene.children.length, 0);
});

test('firearm poses use distinct finite silhouettes, holster cleanly and keep one visible weapon batch', () => {
  const actor = createCharacterMesh();
  try {
    for (const weapon of ['sidearm', 'automatic', 'scattergun'] as const) {
      poseCharacter(actor, 1, 0); poseCharacterAction(actor, { armed: true, recoil: .7 }); poseCharacterWeapon(actor, weapon, .7);
      const held = actor.getObjectByName(`held-${weapon}`); assert.ok(held instanceof THREE.Group);
      assert.equal(held.visible, true);
      assert.ok(actor.children.filter(child => child.name.startsWith('held-') && child.visible).length === 1);
      let count = 0;
      held.traverse(object => {
        if (object instanceof THREE.Mesh) { count++; assert.ok(Array.from(object.geometry.attributes.position.array).every(Number.isFinite)); }
      });
      assert.equal(count, 1);
    }
    poseCharacterWeapon(actor, 'unarmed'); assert.ok(actor.children.filter(child => child.name.startsWith('held-')).every(child => !child.visible));
  } finally { disposeModel(actor); }
});
