import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCombatState, stepCombat, type CombatEmit, type CombatHooks } from '../game/core/combat';
import { createArsenal, equipWeapon, stepArsenal } from '../game/core/weapons';
import { createGame, EMPTY_INPUT, VEHICLE_SPECS } from '../game/core/simulation';
import type { GameEvent, GameInput, GameState, WorldDefinition } from '../game/core/types';
import { WEAPONS as CATALOG, WEAPON_ORDER, type FirearmId } from '../game/weapon-catalog';
import { WEAPONS as STREET, type WeaponId as StreetWeaponId } from '../game/arsenal';
import { ArsenalWeaponPresentation, WeaponPresentation, type ArsenalWeaponPose, type WeaponPose,
  type WeaponMechanism, type WeaponPresentationFrame } from '../game/render/weapon-presentation';
import { createCharacterMesh, disposeModel, poseCharacterWeapon } from '../game/render/models';
import { createWeaponModel, disposeWeaponModel, poseArsenalWeapon } from '../game/render/weapon-models';
import { WORLD } from '../game/world';

type Arsenal = 'catalog' | 'street';
const initial = createGame(WORLD, 4829);
const arena: WorldDefinition = { ...WORLD, bounds: { minX: -250, maxX: 250, minZ: -250, maxZ: 250 }, obstacles: [] };
const noTargets: CombatHooks = { damageNpc() {}, damageCivilian() {}, damageVehicle() {}, noise() {} };

/** Run the real handlers in an empty lot: aim/spread comparisons share the same random and shot history. */
function handling(arsenal: Arsenal, source?: GameState) {
  const s = structuredClone(source ?? initial), events: GameEvent[] = [];
  if (!source) {
    Object.assign(s.player, { x: 0, z: 0, heading: 0, vehicleId: null, health: 100, moving: false, sprinting: false });
    s.peds = []; s.crowd = []; s.vehicles = []; s.recoveryTimer = 0;
    s.foot.aimX = 0; s.foot.aimZ = -1; s.foot.dodgeTimer = 0;
    s.combat = createCombatState(4829); s.arsenal = createArsenal();
    if (arsenal === 'catalog') s.combat.equipped = 'automatic';
    else {
      s.arsenal.owned.push('switchback'); s.arsenal.loaded.switchback = STREET.switchback.capacity;
      equipWeapon(s, 'switchback');
    }
  }
  const emit: CombatEmit = (type, key, extra) => events.push({ id: events.length + 1, type, key, ...extra });
  const step = (input: Partial<GameInput> = {}, dt = 1 / 60) => {
    const controls = { ...EMPTY_INPUT, aimX: 0, aimZ: -1, ...input };
    if (arsenal === 'catalog') stepCombat(s, controls, dt, arena, emit, noTargets);
    else stepArsenal(s, controls, dt, arena, { sizes: VEHICLE_SPECS, emit, hitCar() {}, report() {} });
  };
  const advance = (seconds: number, input: Partial<GameInput> = {}) => {
    for (let elapsed = 0; elapsed < seconds - 1e-9;) {
      const dt = Math.min(1 / 60, seconds - elapsed); step(input, dt); elapsed += dt;
    }
  };
  const stats = () => arsenal === 'catalog'
    ? { bloom: s.combat.bloom, aim: s.combat.aimBlend, shots: s.combat.shotSerial,
      ammo: s.combat.ammo.automatic.magazine, cooldown: s.combat.cooldown }
    : { bloom: s.arsenal.bloom, aim: s.arsenal.aimBlend, shots: s.arsenal.shots,
      ammo: s.arsenal.loaded.switchback, cooldown: s.arsenal.cooldown };
  const fireDeviation = (input: Partial<GameInput> = {}) => {
    const before = stats().shots, start = events.length;
    step({ ...input, attack: true });
    assert.equal(stats().shots, before + 1, 'the measured trigger must fire exactly one round');
    const event = events.slice(start).find(event => event.key === 'weapon_fired' || event.weaponFx?.kind === 'shot');
    assert.ok(event, 'the simulation must emit the fired trajectory');
    const ray = event.weaponFx?.traces?.[0], shot = event.shot;
    const dx = shot ? shot.toX - shot.fromX : ray!.to.x - ray!.from.x;
    const dz = shot ? shot.toZ - shot.fromZ : ray!.to.z - ray!.from.z;
    return Math.abs(Math.atan2(dx, -dz));
  };
  const holster = () => arsenal === 'catalog' ? step({ weaponSlot: 0 }) : equipWeapon(s, 'unarmed');
  const draw = () => arsenal === 'catalog'
    ? step({ weaponSlot: WEAPON_ORDER.indexOf('automatic') }) : equipWeapon(s, 'switchback');
  return { s, step, advance, stats, fireDeviation, holster, draw };
}

for (const arsenal of ['catalog', 'street'] as const) {
  test(`${arsenal}: sustained fire widens the next shot and release recovers accuracy without spending ammunition`, () => {
    const hot = handling(arsenal);
    hot.step({ attack: true });
    const first = hot.stats();
    hot.advance(.8, { attack: true });
    assert.ok(hot.stats().shots > first.shots + 3);
    assert.ok(hot.stats().bloom > first.bloom && hot.stats().bloom <= 1);
    hot.advance(Math.max(0, hot.stats().cooldown) + .025);
    assert.ok(hot.stats().bloom > 0, 'a short trigger release must preserve some accumulated bloom');
    const paused = hot.stats();
    for (let i = 0; i < 5; i++) hot.step({ attack: true, deliberateAim: true }, 0);
    assert.deepEqual(hot.stats(), paused, 'zero simulation time cannot recover bloom or fire');

    const recovered = handling(arsenal, hot.s), beforeRecovery = recovered.stats();
    let previous = beforeRecovery.bloom;
    for (let i = 0; i < 180; i++) {
      recovered.step();
      const bloom = recovered.stats().bloom;
      assert.ok(bloom >= 0 && bloom <= previous, 'released-trigger recovery must be monotonic and bounded');
      previous = bloom;
    }
    assert.equal(recovered.stats().bloom, 0);
    assert.equal(recovered.stats().shots, beforeRecovery.shots);
    assert.equal(recovered.stats().ammo, beforeRecovery.ammo);
    const hotDeviation = hot.fireDeviation(), recoveredDeviation = recovered.fireDeviation();
    assert.ok(recoveredDeviation > 0, 'the paired shot must not accidentally lie on the center ray');
    assert.ok(hotDeviation > recoveredDeviation * 1.05,
      'the same next random/serial sample must be less accurate before recovery');
  });

  test(`${arsenal}: deliberate aim tightens real trajectories while movement broadens them`, () => {
    const hip = handling(arsenal), aimed = handling(arsenal), moving = handling(arsenal);
    aimed.step({ deliberateAim: true });
    const startingAim = aimed.stats().aim;
    assert.ok(startingAim > 0 && startingAim < 1, 'aim readiness eases in instead of snapping');
    aimed.advance(.6, { deliberateAim: true });
    assert.ok(aimed.stats().aim > startingAim);
    moving.s.player.moving = true;
    const hipDeviation = hip.fireDeviation(), aimedDeviation = aimed.fireDeviation({ deliberateAim: true });
    const movingDeviation = moving.fireDeviation();
    assert.ok(hipDeviation > 0);
    assert.ok(aimedDeviation < hipDeviation * .95, 'deliberate aim must tighten the authoritative shot');
    assert.ok(movingDeviation > hipDeviation * 1.1, 'movement must broaden the authoritative shot');
    assert.equal(hip.stats().ammo, aimed.stats().ammo);
    assert.equal(hip.stats().ammo, moving.stats().ammo);
    const ready = aimed.stats().aim;
    aimed.step();
    assert.ok(aimed.stats().aim > 0 && aimed.stats().aim < ready, 'releasing aim also eases');
    aimed.advance(2);
    assert.ok(aimed.stats().aim < 1e-6);
  });

  test(`${arsenal}: holstering clears handling pressure without restoring ammunition or firing on redraw`, () => {
    const f = handling(arsenal);
    f.advance(.45, { deliberateAim: true }); f.fireDeviation({ deliberateAim: true });
    const fired = f.stats();
    assert.ok(fired.bloom > 0 && fired.aim > 0);
    f.holster();
    assert.equal(f.stats().bloom, 0); assert.equal(f.stats().aim, 0);
    f.draw(); f.advance(.3);
    assert.equal(f.stats().bloom, 0); assert.equal(f.stats().shots, fired.shots);
    assert.equal(f.stats().ammo, fired.ammo, 'holster/redraw must not refund the fired round');
    assert.ok(f.stats().ammo < (arsenal === 'catalog' ? CATALOG.automatic.magazineSize : STREET.switchback.capacity));
  });
}

type MechanismCase = ({ arsenal: 'catalog'; weapon: FirearmId } | { arsenal: 'street'; weapon: StreetWeaponId })
  & { mechanism: WeaponMechanism };
const mechanisms: MechanismCase[] = [
  { arsenal: 'catalog', weapon: 'revolver', mechanism: 'revolver' },
  { arsenal: 'catalog', weapon: 'sawn-off', mechanism: 'break' },
  { arsenal: 'catalog', weapon: 'scout-rifle', mechanism: 'bolt' },
  { arsenal: 'catalog', weapon: 'minigun', mechanism: 'rotary' },
  { arsenal: 'catalog', weapon: 'rocket-launcher', mechanism: 'launcher' },
  { arsenal: 'catalog', weapon: 'stun-pistol', mechanism: 'cell' },
  { arsenal: 'street', weapon: 'kingfisher', mechanism: 'slide' },
  { arsenal: 'street', weapon: 'switchback', mechanism: 'bolt' },
  { arsenal: 'street', weapon: 'coachlight', mechanism: 'break' },
  { arsenal: 'street', weapon: 'relay', mechanism: 'cell' },
  { arsenal: 'street', weapon: 'dead-letter', mechanism: 'disc' },
  { arsenal: 'street', weapon: 'roman-candle', mechanism: 'launcher' },
  { arsenal: 'street', weapon: 'depth-charge', mechanism: 'charge' },
  { arsenal: 'street', weapon: 'eventide', mechanism: 'field' },
];
type MotionFrame = Omit<WeaponPresentationFrame, 'equipped'> & { holstered: boolean };
function motion(subject: MechanismCase) {
  const catalog = new WeaponPresentation(), street = new ArsenalWeaponPresentation();
  let current: MotionFrame = { shotSerial: 0, reloadProgress: null, dt: 0, time: 0, holstered: false };
  const update = (patch: Partial<MotionFrame> = {}): WeaponPose | ArsenalWeaponPose => {
    const dt = patch.dt ?? 1 / 60;
    current = { ...current, ...patch, dt, time: patch.time ?? current.time + dt };
    return subject.arsenal === 'catalog'
      ? catalog.update({ ...current, equipped: current.holstered ? 'unarmed' : subject.weapon })
      : street.update({ ...current, equipped: current.holstered ? 'unarmed' : subject.weapon });
  };
  const advance = (seconds: number, hz: number) => {
    let pose = update({ dt: 0 });
    for (let elapsed = 0; elapsed < seconds - 1e-9;) {
      const dt = Math.min(1 / hz, seconds - elapsed); pose = update({ dt }); elapsed += dt;
    }
    return pose;
  };
  return { update, advance };
}

test('extended weapon mechanisms recover consistently at 30, 60 and 144 Hz and freeze while paused', () => {
  for (const subject of mechanisms) {
    const responses: number[] = [];
    for (const hz of [30, 60, 144]) {
      const f = motion(subject);
      f.update({ dt: 0 }); f.update({ shotSerial: 1, dt: 0 });
      const kicked = f.advance(.125, hz);
      assert.equal(kicked.mechanism, subject.mechanism, subject.weapon);
      assert.ok(Math.abs(kicked.recoil) > 1e-5, `${subject.weapon}: firing must have a visible response`);
      for (let i = 0; i < 3; i++) assert.deepEqual(f.update({ dt: 0 }), kicked, `${subject.weapon}: paused pose`);
      responses.push(f.advance(.375, hz).recoil);
      const settled = f.advance(2, hz);
      assert.ok(Math.abs(settled.recoil) < 1e-8, `${subject.weapon}: recoil must settle`);
      assert.equal(settled.cycle, 0); assert.equal(settled.action, 0);
    }
    assert.ok(Math.max(...responses) - Math.min(...responses) < 1e-9,
      `${subject.weapon}: the same elapsed shot time must give the same spring response`);
  }
});

test('extended mechanisms cannot replay a shot or interrupted reload after holstering and redrawing', () => {
  for (const subject of mechanisms) for (const hz of [30, 60, 144]) {
    const f = motion(subject);
    f.update({ dt: 0 }); f.update({ shotSerial: 1, dt: 1 / hz });
    const reload = f.update({ reloadProgress: .5, dt: 1 / hz });
    assert.ok(reload.reload > 0, subject.weapon);
    assert.deepEqual(f.update({ dt: 0 }), reload, `${subject.weapon}: paused reload`);
    const holstered = f.update({ holstered: true, reloadProgress: null, dt: 0 });
    assert.equal(holstered.recoil, 0); assert.equal(holstered.cycle, 0); assert.equal(holstered.spin, 0);
    const drawing = f.update({ holstered: false, dt: 1 / hz });
    assert.ok(drawing.equip < 1, `${subject.weapon}: redraw must have an equip transition`);
    for (const key of ['recoil', 'cycle', 'reload', 'magazine', 'chamber', 'shell', 'open', 'spin', 'action'] as const)
      assert.equal(drawing[key], 0, `${subject.weapon}: stale ${key} after redraw`);
    const ready = f.advance(1, hz);
    assert.equal(ready.equip, 1); assert.equal(ready.recoil, 0);
    assert.ok(f.update({ shotSerial: 2, dt: 1 / hz }).recoil > 0, `${subject.weapon}: a new shot must still work`);
    const reduced = f.update({ reducedMotion: true, dt: 0 });
    assert.equal(reduced.recoil, 0); assert.equal(reduced.cycle, 0); assert.equal(reduced.spin, 0);
    const resumed = f.update({ reducedMotion: false, dt: 1 / hz });
    assert.equal(resumed.recoil, 0); assert.equal(resumed.cycle, 0);
  }
});

test('rotary and disc mechanisms coast after release, stop advancing in pause, and settle at every refresh rate', () => {
  for (const subject of mechanisms.filter(item => ['rotary', 'disc'].includes(item.mechanism))) {
    for (const hz of [30, 60, 144]) {
      const f = motion(subject); f.update({ dt: 0 });
      for (let i = 1; i <= hz / 2; i++) f.update({ shotSerial: i, dt: 1 / hz });
      const released = f.update({ dt: 0 }), coast = f.advance(.1, hz);
      const turn = (from: number, to: number) => (to - from + Math.PI * 2) % (Math.PI * 2);
      assert.ok(turn(released.spin, coast.spin) > .1, `${subject.weapon}: rotor must retain momentum`);
      assert.equal(f.update({ dt: 0 }).spin, coast.spin);
      const stopped = f.advance(5, hz), later = f.advance(.2, hz);
      assert.ok(turn(stopped.spin, later.spin) < 1e-6, `${subject.weapon}: coasting must decay rather than run forever`);
    }
  }
});

/** Observe weighted geometry in mesh-local space, so a moved grip cannot masquerade as a working mechanism. */
function articulatedVertices(group: THREE.Group): number[] {
  group.updateMatrixWorld(true);
  const positions: number[] = [], vertex = new THREE.Vector3();
  group.traverse(object => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    const coordinates = object.geometry.attributes.position, joints = object.geometry.attributes.skinIndex;
    for (let i = 0; i < coordinates.count; i++) {
      if (joints.getX(i) === 0) continue;
      object.applyBoneTransform(i, vertex.fromBufferAttribute(coordinates, i));
      positions.push(vertex.x, vertex.y, vertex.z);
    }
  });
  return positions;
}

test('extended reloads move actual mechanism vertices and interrupted reloads restore the ready geometry', () => {
  for (const subject of mechanisms) {
    const f = motion(subject), initialPose = f.update({ dt: 0 });
    const model = subject.arsenal === 'catalog' ? createCharacterMesh() : createWeaponModel(subject.weapon);
    const apply = (pose: WeaponPose | ArsenalWeaponPose) => {
      if (subject.arsenal === 'catalog') poseCharacterWeapon(model, subject.weapon, pose.recoil, pose.reload > 0, pose as WeaponPose);
      else poseArsenalWeapon(model, pose as ArsenalWeaponPose);
    };
    try {
      apply(initialPose);
      const geometry = subject.arsenal === 'catalog' ? model.getObjectByName(`held-${subject.weapon}`) as THREE.Group : model;
      const ready = articulatedVertices(geometry);
      assert.ok(ready.length > 0, `${subject.weapon}: mechanism must own visible vertices`);
      let movement = 0;
      for (let phase = 1; phase < 10; phase++) {
        apply(f.update({ reloadProgress: phase / 10, dt: 1 / 60 }));
        const reloading = articulatedVertices(geometry);
        for (let i = 0; i < ready.length; i++) movement = Math.max(movement, Math.abs(reloading[i] - ready[i]));
      }
      assert.ok(movement > .03, `${subject.weapon}: reload channels must articulate the skinned mechanism`);
      apply(f.update({ reloadProgress: null, dt: 0 }));
      const recovered = articulatedVertices(geometry);
      assert.equal(recovered.length, ready.length);
      assert.ok(recovered.every((value, i) => Number.isFinite(value) && Math.abs(value - ready[i]) < 1e-6),
        `${subject.weapon}: cancelled reload must restore every articulated vertex`);
    } finally {
      if (subject.arsenal === 'catalog') disposeModel(model); else disposeWeaponModel(model);
    }
  }
});
