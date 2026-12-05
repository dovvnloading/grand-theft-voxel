import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AudioEngine, type AudioCue } from '../game/audio';
import { WEAPON_CATALOG, WEAPONS } from '../game/weapon-catalog';
import { createCharacterMesh, createCharacterWeapon, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon } from '../game/render/models';
import { ARSENAL_EFFECT_LIMITS, ViolenceEffects, type ViolencePresentation } from '../game/render/violence-effects';
import { createGame } from '../game/core/simulation';
import type { GameEvent } from '../game/core/types';
import { WORLD } from '../game/world';

const options: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedFlashes: false, reducedMotion: false };
const world = { ...WORLD, bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, obstacles: [] };
function arena() {
  const game = createGame(WORLD, 129);
  game.player.x = 0; game.player.z = 0; game.player.vehicleId = null;
  game.crowd = []; game.peds = [];
  return game;
}
function matrixData(effects: ViolenceEffects) {
  const mesh = effects.root.getObjectByName('arsenal-projectiles-fields-and-status') as THREE.InstancedMesh;
  return Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16);
}

test('all equipment has finite, individually distinct voxel geometry within a one-mesh budget', () => {
  const signatures = new Map<string, string>();
  for (const weapon of WEAPON_CATALOG) {
    const model = createCharacterWeapon(weapon.id), signaturesForModel: string[] = [];
    let meshes = 0, vertices = 0;
    try {
      model.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        meshes++; vertices += object.geometry.attributes.position.count;
        for (const attribute of ['position', 'normal']) assert.ok(Array.from(object.geometry.attributes[attribute].array).every(Number.isFinite), `${weapon.id}: invalid ${attribute}`);
        signaturesForModel.push(Array.from(object.geometry.attributes.position.array).map(value => Number(value).toFixed(4)).join(','));
      });
      assert.equal(meshes, 1, `${weapon.id}: extra batches`);
      assert.ok(vertices >= 72 && vertices < (['sidearm', 'automatic', 'scattergun'].includes(weapon.id) ? 1500 : 1000), `${weapon.id}: empty or excessive geometry`);
      const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3());
      assert.ok(size.x <= .9 && size.y <= .9 && size.z <= 2, `${weapon.id}: held silhouette outside player scale`);
      if (['hitscan', 'beam', 'projectile'].includes(weapon.mode)) assert.ok(Math.abs((model.userData.muzzle as THREE.Vector3).z - bounds.min.z) < .001, `${weapon.id}: authored muzzle disagrees with the rendered barrel`);
      const signature = signaturesForModel.join(';');
      assert.ok(!signatures.has(signature), `${weapon.id} duplicates ${signatures.get(signature)}`);
      signatures.set(signature, weapon.id);
    } finally { disposeModel(model); }
  }
  assert.equal(signatures.size, WEAPON_CATALOG.length, 'color and labels do not count as silhouette variety');
});

test('melee, throwable and utility actions visibly animate held equipment and holster exactly one model', () => {
  const actor = createCharacterMesh();
  try {
    for (const id of ['bat', 'grenade', 'medkit', 'rocket-launcher'] as const) {
      const weapon = WEAPONS[id];
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: weapon.mode, equipmentAction: 0 });
      poseCharacterWeapon(actor, id, 0, false, 0);
      const held = actor.getObjectByName(`held-${id}`)!;
      held.updateMatrix(); const rest = held.matrix.toArray();
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: weapon.mode, equipmentAction: .5, recoil: .8 });
      poseCharacterWeapon(actor, id, .8, false, .5); held.updateMatrix();
      assert.notDeepEqual(held.matrix.toArray(), rest, `${id}: action has no motion`);
      assert.equal(actor.children.filter(child => child.name.startsWith('held-') && child.visible).length, 1);
    }
    poseCharacterWeapon(actor, 'unarmed');
    assert.ok(actor.children.filter(child => child.name.startsWith('held-')).every(child => !child.visible));
  } finally { disposeModel(actor); }
});

test('projectile, fire, smoke and status visuals are bounded, deterministic, pauseable and follow authoritative lifetimes', () => {
  const game = arena(), effects = new ViolenceEffects(new THREE.Scene(), world), other = new ViolenceEffects(new THREE.Scene(), world);
  game.combat.projectiles.push({ id: 1, weapon: 'rocket-launcher', x: 1, z: -3, y: 1.3, vx: 0, vy: 0, vz: -30, remaining: 2, travelled: 3, owner: 'player' });
  game.combat.hazards.push({ id: 2, weapon: 'molotov', kind: 'fire', x: -4, z: -4, radius: 3, remaining: 4, tickTimer: .2 },
    { id: 3, weapon: 'smoke-grenade', kind: 'smoke', x: 4, z: 4, radius: 5, remaining: 6, tickTimer: .2 });
  game.combat.statuses.push({ targetId: 'player', targetKind: 'player', kind: 'stun', weapon: 'flashbang', remaining: 2, tickTimer: .1 });
  const before = JSON.stringify(game);
  try {
    for (const fx of [effects, other]) fx.update(game, .016);
    assert.ok(effects.arsenalStats().instances > 30);
    assert.deepEqual(matrixData(effects), matrixData(other));
    assert.equal(JSON.stringify(game), before, 'GPU feedback must not change simulation');
    const pause = matrixData(effects);
    for (let i = 0; i < 30; i++) effects.update(game, 0);
    assert.deepEqual(matrixData(effects), pause);
    for (let i = 0; i < 80; i++) game.combat.hazards.push({ ...game.combat.hazards[0], id: i + 10 });
    effects.update(game, .016); assert.ok(effects.arsenalStats().instances <= ARSENAL_EFFECT_LIMITS.high && effects.arsenalStats().instances > 200);
    effects.configure({ ...options, quality: 'low', reducedMotion: true, reducedFlashes: true }); effects.update(game, 0);
    assert.ok(effects.arsenalStats().instances <= ARSENAL_EFFECT_LIMITS.low);
    const stable = matrixData(effects); effects.update(game, .016); assert.deepEqual(matrixData(effects), stable, 'reduced motion freezes ornamental movement');
    game.combat.projectiles.length = game.combat.hazards.length = game.combat.statuses.length = 0;
    effects.update(game, 0); assert.equal(effects.arsenalStats().instances, 0, 'extinguished fields must disappear immediately');
    effects.clear(); assert.equal(effects.arsenalStats().instances, 0);
  } finally { effects.dispose(); other.dispose(); }
});

test('electrical and burn feedback creates no blood while useful visual reactions survive accessibility options', () => {
  const effects = new ViolenceEffects(new THREE.Scene(), world), game = arena();
  try {
    for (const [index, source] of ['electric', 'fire'].entries()) effects.event({ id: index + 1, type: 'combat', key: 'damage_impact', x: 0, z: 0,
      impact: { source: source as 'electric' | 'fire', targetId: 'player', targetKind: 'player', directionX: 1, directionZ: 0, damage: 5, fatal: false, strength: .2 } });
    assert.equal(effects.stats().stains, 0); assert.equal(effects.stats().trails, 0);
    effects.configure({ ...options, bloodIntensity: 'off', reducedMotion: true, reducedFlashes: true });
    const event: GameEvent = { id: 3, type: 'combat', key: 'equipment_used', x: 0, z: 0, effect: { kind: 'heal', weapon: 'medkit', radius: 1, duration: .6 } };
    effects.event(event); effects.update(game, 0);
    assert.equal(effects.stats().particles, 0); assert.equal(effects.stats().stains, 0); assert.ok(effects.stats().marks > 0);
    const counts = effects.stats(); effects.event(event); assert.deepEqual(effects.stats(), counts);
    for (let i = 0; i < 20; i++) effects.update(game, .1);
    assert.equal(effects.stats().marks, 0);
  } finally { effects.dispose(); }
});

class CueRecorder extends AudioEngine {
  cues: AudioCue[] = [];
  override play(cue: AudioCue): void { this.cues.push(cue); }
}
test('audio uses distinct reports for equipment families, no pellet duplication and no electrical body thump', () => {
  const audio = new CueRecorder();
  let serial = 1;
  const fire = (weapon: keyof typeof WEAPONS, key = 'weapon_fired'): GameEvent => ({ id: serial++, type: 'combat', key,
    shot: { weapon, fromX: 0, fromZ: 0, toX: 5, toZ: 0, hitKind: 'none' } });
  for (const id of ['sidearm', 'automatic', 'scattergun', 'heavy-sniper', 'suppressed-smg', 'stun-pistol', 'flamethrower'] as const) audio.combatEvent(fire(id));
  assert.deepEqual(audio.cues, ['gunshot', 'automatic', 'scattergun', 'precision-shot', 'suppressed-shot', 'electric', 'flame']);
  audio.combatEvent(fire('scattergun', 'weapon_tracer')); assert.equal(audio.cues.length, 7);
  audio.combatEvent({ id: serial++, type: 'combat', key: 'damage_impact', impact: { source: 'electric', targetId: 'player', targetKind: 'player', directionX: 1, directionZ: 0, damage: 2, fatal: false, strength: .1 } });
  assert.equal(audio.cues.length, 7);
  const explosion: GameEvent = { id: serial++, type: 'combat', key: 'projectile_detonated', effect: { kind: 'explosion', weapon: 'grenade', radius: 5, duration: .3 } };
  audio.combatEvent(explosion); audio.combatEvent(explosion); assert.equal(audio.cues.filter(cue => cue === 'explosion').length, 1);
});

test('held equipment follows the right-palm frame through stun, dodge and crouch without drift or neutral muzzle changes', () => {
  const actor = createCharacterMesh();
  const closeMatrix = (actual: THREE.Matrix4, expected: THREE.Matrix4, label: string) => actual.elements.forEach((value, i) => {
    assert.ok(Math.abs(value - expected.elements[i]) < 1e-6, `${label}: transform component ${i}`);
  });
  try {
    poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: 'hitscan' });
    poseCharacterWeapon(actor, 'sidearm'); actor.updateMatrixWorld(true);
    const held = actor.getObjectByName('held-sidearm')!;
    const hand = actor.getObjectByName('right-hand') as THREE.Bone;
    assert.ok(hand instanceof THREE.Bone);
    const grip = held.userData.weaponSockets.grip as THREE.Vector3;
    const gripFrame = new THREE.Matrix4().makeTranslation(-grip.x, -grip.y, -grip.z);
    closeMatrix(hand.matrixWorld.clone().invert().multiply(held.matrixWorld), gripFrame, 'neutral grip');
    const neutralBody = held.getObjectByName('voxel-body') as THREE.SkinnedMesh;
    neutralBody.geometry.computeBoundingBox();
    assert.ok(Math.abs(neutralBody.geometry.boundingBox!.min.z - (held.userData.muzzle as THREE.Vector3).z) < 1e-6, 'authored muzzle alignment must remain exact');
    actor.position.set(8, .2, -5); actor.rotation.y = .72; actor.scale.setScalar(1.1);
    for (const reaction of [{ stunned: true }, { dodge: .7 }, { sneaking: true }]) {
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: 'hitscan', ...reaction });
      poseCharacterWeapon(actor, 'sidearm'); actor.updateMatrixWorld(true);
      const frame = hand.matrixWorld.clone().invert().multiply(held.matrixWorld);
      closeMatrix(frame, gripFrame, JSON.stringify(reaction));
      const stable = held.matrixWorld.clone();
      for (let i = 0; i < 8; i++) {
        poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: 'hitscan', ...reaction });
        poseCharacterWeapon(actor, 'sidearm'); actor.updateMatrixWorld(true);
      }
      closeMatrix(held.matrixWorld, stable, 'reaction must not accumulate');
    }
    poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: 'hitscan' });
    poseCharacterWeapon(actor, 'sidearm'); actor.updateMatrixWorld(true);
    closeMatrix(hand.matrixWorld.clone().invert().multiply(held.matrixWorld), gripFrame, 'restored neutral grip');
  } finally { disposeModel(actor); }
});

test('throwables and field gear use the reload arm pose before their throw or use pose', () => {
  const actor = createCharacterMesh();
  const arms = () => ['left-arm', 'right-arm'].flatMap(name => {
    const bone = actor.getObjectByName(name) as THREE.Bone;
    assert.ok(bone instanceof THREE.Bone); return [bone.rotation.x, bone.rotation.y, bone.rotation.z];
  });
  try {
    poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: 'hitscan', reloading: true });
    const reloading = arms();
    for (const id of ['grenade', 'medkit', 'extinguisher'] as const) {
      const mode = WEAPONS[id].mode;
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: mode, equipmentAction: .5 });
      poseCharacterWeapon(actor, id, 0, false, .5);
      assert.notDeepEqual(arms(), reloading, `${id}: fixture must exercise a different family pose`);
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: mode, equipmentAction: 0, reloading: true });
      poseCharacterWeapon(actor, id, 0, true, 0);
      const left = actor.getObjectByName('left-arm') as THREE.Bone, right = actor.getObjectByName('right-arm') as THREE.Bone;
      const familyReload = [left.rotation.x, left.rotation.y, left.rotation.z, right.rotation.x, right.rotation.y, right.rotation.z];
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponMode: mode, equipmentAction: .5, reloading: true });
      poseCharacterWeapon(actor, id, 0, true, .5);
      assert.deepEqual(arms(), familyReload, `${id}: family action must not override reload`);
      const held = actor.getObjectByName(`held-${id}`)!;
      actor.updateMatrixWorld(true);
      const grip = held.localToWorld((held.userData.weaponSockets.grip as THREE.Vector3).clone());
      assert.ok(grip.distanceTo(actor.getObjectByName('right-hand')!.getWorldPosition(new THREE.Vector3())) < 1e-8, `${id}: equipment stays in the firing palm during reload`);
    }
  } finally { disposeModel(actor); }
});
