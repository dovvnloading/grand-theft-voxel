import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { freshNoScript, NO_SCRIPT_VENUES, snapshotNoScript } from '../game/no-script';
import type { GameState } from '../game/core/types';
import { NoScriptSet } from '../game/render/no-script';

function props() {
  const scene = new THREE.Scene(), set = new NoScriptSet(scene), venue = NO_SCRIPT_VENUES[0];
  const state = { time: 20, player: { ...venue.center }, noScript: freshNoScript() } as GameState;
  state.noScript!.records[venue.id] = { attempts: 1, cooldownUntil: 0, lastIncidentId: '', outcome: null,
    items: { till: 'available', stock: 'available', display: 'available' }, actors: [] };
  const stock = scene.getObjectByName(`no-script:${venue.id}:stock:stock`)!;
  const debris = scene.getObjectByName('display-glass-debris') as THREE.InstancedMesh;
  const update = (reducedMotion = false) => set.update(state, venue.center, false, reducedMotion);
  update();
  return { scene, set, state, venue, stock, debris, update };
}

test('loading taken stock and a broken case does not replay a collection or airborne glass effect', () => {
  const { scene, set, state, venue, stock, debris, update } = props();
  try {
    const saved = snapshotNoScript(state.noScript!);
    saved.records[venue.id].items.stock = 'taken'; saved.records[venue.id].items.display = 'exposed';
    state.noScript = freshNoScript(saved); update();
    assert.equal(stock.visible, false, 'recorded goods stay absent on an active checkpoint load');
    assert.equal(debris.visible, true);
    const fragment = new THREE.Matrix4();
    for (let index = 0; index < debris.count; index++) {
      debris.getMatrixAt(index, fragment);
      assert.ok(Math.abs(fragment.elements[13] - .145) < .001, 'restored glass is already on the shop floor');
    }
  } finally { set.dispose(); }
  assert.equal(scene.children.length, 0);
});

test('fresh collection animates once, while reduced motion removes the stock immediately', () => {
  const { set, state, venue, stock, update } = props();
  try {
    const items = state.noScript!.records[venue.id].items;
    items.stock = 'taken'; update();
    assert.equal(stock.visible, true, 'the fresh pickup has a short physical transfer');
    state.time += .14; update();
    assert.ok(stock.scale.x < 1);
    state.time += .2; update(); assert.equal(stock.visible, false);
    items.stock = 'available'; update();
    items.stock = 'taken'; update(true); assert.equal(stock.visible, false);
  } finally { set.dispose(); }
});
