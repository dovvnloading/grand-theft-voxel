import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon } from '../game/render/models';
import { sampleWeaponPose, WeaponPresentation, type WeaponPresentationFrame } from '../game/render/weapon-presentation';
import { WEAPON_ORDER, type FirearmId } from '../game/weapon-catalog';

const frame = (extra: Partial<WeaponPresentationFrame> = {}): WeaponPresentationFrame => ({
  equipped: 'sidearm', shotSerial: 0, reloadProgress: null, dt: 1 / 60, time: 0, ...extra,
});

function heldBody(actor: THREE.Group, weapon: FirearmId): THREE.SkinnedMesh {
  const held = actor.getObjectByName(`held-${weapon}`)!;
  const body = held.getObjectByName('voxel-body');
  assert.ok(body instanceof THREE.SkinnedMesh);
  return body;
}

function vertexOnJoint(body: THREE.SkinnedMesh, joint: string): THREE.Vector3 {
  body.updateMatrixWorld(true);
  const bone = body.skeleton.getBoneByName(joint)!;
  const index = body.skeleton.bones.indexOf(bone), weights = body.geometry.attributes.skinIndex;
  const vertex = Array.from({ length: weights.count }, (_, i) => i).find(i => weights.getX(i) === index)!;
  assert.ok(Number.isFinite(vertex), `${joint} must control visible geometry`);
  return body.applyBoneTransform(vertex, new THREE.Vector3().fromBufferAttribute(body.geometry.attributes.position, vertex));
}

test('weapon recoil springs converge at 30, 60 and 144 Hz and settle without accumulating drift', () => {
  for (const weapon of ['sidearm', 'automatic', 'scattergun'] as const) {
    const values: number[] = [];
    for (const hz of [30, 60, 144]) {
      const presentation = new WeaponPresentation();
      presentation.update(frame({ equipped: weapon, dt: 0 }));
      let pose = presentation.update(frame({ equipped: weapon, shotSerial: 1, dt: 1 / hz }));
      assert.ok(pose.recoil > 0, `${weapon}: visible initial kick`);
      for (let i = 1; i < hz / 2; i++) pose = presentation.update(frame({ equipped: weapon, shotSerial: 1, dt: 1 / hz }));
      values.push(pose.recoil);
      for (let i = 0; i < hz * 2; i++) pose = presentation.update(frame({ equipped: weapon, shotSerial: 1, dt: 1 / hz }));
      assert.ok(Math.abs(pose.recoil) < 1e-10, `${weapon}: settled after the shot`);
      assert.equal(pose.cycle, 0);
    }
    assert.ok(Math.max(...values) - Math.min(...values) < 1e-9, `${weapon}: exact response across refresh rates`);
  }
});

test('pause freezes recoil and equip; resetting or reducing motion cannot replay stale shot impulses', () => {
  const presentation = new WeaponPresentation();
  presentation.update(frame({ equipped: 'unarmed' }));
  const drawing = presentation.update(frame());
  assert.ok(drawing.equip < 1);
  const paused = presentation.update(frame({ dt: 0 }));
  assert.equal(paused.equip, drawing.equip);
  const fired = presentation.update(frame({ shotSerial: 1 }));
  assert.ok(fired.recoil > 0);
  assert.equal(presentation.update(frame({ dt: 0, shotSerial: 1 })).recoil, fired.recoil);
  const reduced = presentation.update(frame({ reducedMotion: true, shotSerial: 1, reloadProgress: .5, movement: 1, gaitPhase: 1 }));
  assert.equal(reduced.recoil, 0); assert.equal(reduced.cycle, 0); assert.equal(reduced.swayX, 0);
  assert.equal(reduced.swayY, 0); assert.equal(reduced.roll, 0); assert.equal(reduced.equip, 1);
  assert.equal(reduced.reload, .55); assert.equal(reduced.magazine, 0);
  assert.equal(presentation.update(frame({ shotSerial: 1 })).recoil, 0);
  presentation.reset();
  const restored = presentation.update(frame({ shotSerial: 80 }));
  assert.equal(restored.recoil, 0); assert.equal(restored.equip, 1);
  assert.equal(presentation.update(frame({ shotSerial: 0 })).recoil, 0, 'checkpoint serial rewind resets presentation');
});

test('reload envelopes meet the ready pose at both endpoints and expose weapon-specific mechanical phases', () => {
  for (const weapon of ['sidearm', 'automatic', 'scattergun'] as const) {
    for (const progress of [0, 1]) {
      const pose = sampleWeaponPose(weapon, 10, 0, 1, progress, 0);
      for (const key of ['reload', 'magazine', 'chamber', 'support', 'shell'] as const) assert.equal(pose[key], 0, `${weapon} ${key} endpoint ${progress}`);
    }
    for (let i = 0; i <= 100; i++) {
      const pose = sampleWeaponPose(weapon, i / 100, .5, 1, i / 100, i / 100, 1, i / 3);
      assert.ok(Object.values(pose).filter(value => typeof value === 'number').every(Number.isFinite));
    }
    const removed = sampleWeaponPose(weapon, 10, 0, 1, .35, 0);
    assert.equal(removed.magazine, weapon === 'scattergun' ? 0 : 1);
    assert.equal(sampleWeaponPose(weapon, 10, 0, 1, .84, 0).chamber, 1);
  }
  for (const insertion of [.22, .43, .64]) assert.equal(sampleWeaponPose('scattergun', 10, 0, 1, insertion, 0).shell, 1);
  assert.equal(sampleWeaponPose('scattergun', .31, 0, 1, null, 0).cycle, 1);
  assert.equal(sampleWeaponPose('sidearm', .31, 0, 1, null, 0).cycle, 0);
});

test('toggling reduced motion during a paused draw retires the equip animation permanently', () => {
  for (const equipped of ['sidearm', 'automatic', 'scattergun'] as const) {
    const presentation = new WeaponPresentation();
    presentation.update(frame({ equipped: 'unarmed', dt: 0 }));
    const drawing = presentation.update(frame({ equipped, dt: .016 }));
    assert.ok(drawing.equip > 0 && drawing.equip < .1);
    assert.equal(presentation.update(frame({ equipped, dt: 0, reducedMotion: true })).equip, 1);
    assert.equal(presentation.update(frame({ equipped, dt: 0, reducedMotion: false })).equip, 1,
      'disabled draw motion must not return when the preference is changed while paused');
    assert.equal(presentation.update(frame({ equipped, dt: .016 })).equip, 1);
  }
});

test('slide, bolt, pump and reload magazine animate actual vertices while each firearm stays one mesh', () => {
  const actor = createCharacterMesh();
  try {
    for (const [weapon, mechanism, peak] of [
      ['sidearm', 'weapon-slide', .026], ['automatic', 'weapon-bolt', .026], ['scattergun', 'weapon-pump', .31],
    ] as const) {
      const idle = sampleWeaponPose(weapon, 10, 0, 1, null, 0);
      poseCharacterWeapon(actor, weapon, 0, false, idle);
      const body = heldBody(actor, weapon), resting = vertexOnJoint(body, mechanism);
      const active = sampleWeaponPose(weapon, peak, .6, 1, null, 0);
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponPose: active });
      poseCharacterWeapon(actor, weapon, active.recoil, false, active);
      assert.ok(vertexOnJoint(body, mechanism).distanceTo(resting) > (weapon === 'sidearm' ? .025 : weapon === 'automatic' ? .04 : .05), `${weapon}: mechanism drives skin weights`);
      const held = actor.getObjectByName(`held-${weapon}`)!;
      let meshes = 0; held.traverse(object => { if (object instanceof THREE.Mesh) meshes++; });
      assert.equal(meshes, 1); assert.ok(body.geometry.attributes.position.count < 1500);
      if (weapon !== 'scattergun') {
        poseCharacterWeapon(actor, weapon, 0, false, idle);
        const magazine = vertexOnJoint(body, 'weapon-magazine');
        const reload = sampleWeaponPose(weapon, 10, 0, 1, .35, 0);
        poseCharacterWeapon(actor, weapon, 0, true, reload);
        assert.ok(vertexOnJoint(body, 'weapon-magazine').distanceTo(magazine) > .3);
      }
      poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponPose: idle });
      poseCharacterWeapon(actor, weapon, 0, false, idle);
      assert.ok(vertexOnJoint(body, mechanism).distanceTo(resting) < 1e-8);
      actor.updateMatrixWorld(true);
      const muzzle = held.localToWorld((held.userData.muzzle as THREE.Vector3).clone());
      const hand = actor.getObjectByName('right-hand')!;
      const palmMuzzle = (held.userData.muzzle as THREE.Vector3).clone().sub(held.userData.weaponSockets.grip).applyMatrix4(hand.matrixWorld);
      assert.ok(muzzle.distanceTo(palmMuzzle) < 1e-8, `${weapon}: tracer attachment follows the right-palm frame at rest`);
      for (let i = 0; i <= 10; i++) {
        const reload = sampleWeaponPose(weapon, i / 20, .7, i / 10, i / 10, 0);
        poseCharacterWeapon(actor, weapon, reload.recoil, true, reload);
        actor.updateMatrixWorld(true);
        actor.traverse(object => assert.ok(object.matrixWorld.elements.every(Number.isFinite)));
      }
    }
    poseCharacterWeapon(actor, 'unarmed');
    assert.ok(actor.children.filter(child => child.name.startsWith('held-')).every(child => !child.visible));
  } finally { disposeModel(actor); }
});

test('equipped weapon resources are private and dispose once with the actor, including bone textures', () => {
  const actors = [createCharacterMesh(), createCharacterMesh()];
  for (const actor of actors) for (const weapon of ['sidearm', 'automatic', 'scattergun'] as const) poseCharacterWeapon(actor, weapon);
  const owned = actors.map(actor => {
    const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
    actor.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      resources.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) resources.add(material);
      if (object instanceof THREE.SkinnedMesh) {
        object.skeleton.computeBoneTexture(); resources.add(object.skeleton.boneTexture!);
      }
    });
    return resources;
  });
  assert.ok([...owned[0]].every(resource => !owned[1].has(resource)));
  let first = 0, second = 0;
  for (const resource of owned[0]) resource.addEventListener('dispose', () => first++);
  for (const resource of owned[1]) resource.addEventListener('dispose', () => second++);
  disposeModel(actors[0]); disposeModel(actors[0]);
  assert.equal(first, owned[0].size); assert.equal(second, 0);
  disposeModel(actors[1]); assert.equal(second, owned[1].size);
});

test('crouch and dodge carry the held weapon with the right palm without cumulative transform drift', () => {
  const actor = createCharacterMesh(), pose = sampleWeaponPose('automatic', 10, 0, 1, null, 0);
  try {
    poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponPose: pose });
    poseCharacterWeapon(actor, 'automatic', 0, false, pose);
    const held = actor.getObjectByName('held-automatic')!, ready = held.position.clone();
    const hand = actor.getObjectByName('right-hand')!;
    const grip = held.userData.weaponSockets.grip as THREE.Vector3;
    for (const action of [{ sneaking: true }, { dodge: 1 }]) {
      for (let i = 0; i < 20; i++) {
        poseCharacter(actor, 0, 0); poseCharacterAction(actor, { ...action, armed: true, weaponPose: pose });
        poseCharacterWeapon(actor, 'automatic', 0, false, pose);
        actor.updateMatrixWorld(true);
        const expected = hand.getWorldPosition(new THREE.Vector3());
        assert.ok(held.localToWorld(grip.clone()).distanceTo(expected) < 1e-8);
        assert.ok(held.getWorldQuaternion(new THREE.Quaternion()).angleTo(hand.getWorldQuaternion(new THREE.Quaternion())) < 1e-8);
      }
    }
    poseCharacter(actor, 0, 0); poseCharacterAction(actor, { armed: true, weaponPose: pose });
    poseCharacterWeapon(actor, 'automatic', 0, false, pose);
    assert.ok(held.position.distanceTo(ready) < 1e-8);
  } finally { disposeModel(actor); }
});


test('every arsenal selection is safe for the legacy presentation controller', () => {
  const presentation = new WeaponPresentation();
  for (const equipped of WEAPON_ORDER) {
    presentation.update(frame({ equipped, shotSerial: 0, dt: 0 }));
    for (const reducedMotion of [false, true]) {
      const pose = presentation.update(frame({ equipped, shotSerial: 1, reloadProgress: .5, reducedMotion }));
      assert.ok(Object.values(pose).filter(value => typeof value === 'number').every(Number.isFinite), equipped);
    }
  }
});
