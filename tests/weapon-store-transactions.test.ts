import assert from 'node:assert/strict';
import test from 'node:test';
import { AMMO, WEAPON_AMMO, type WeaponId as StreetWeaponId } from '../game/arsenal';
import { CITY_CONTRACTS, CITY_FINDS } from '../game/city-activities';
import { createCombatState, refillCombat, STARTER_EQUIPMENT } from '../game/core/combat';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import { captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, resetCheckpoint, stepGame, weaponStoreCommand } from '../game/core/simulation';
import type { GameState, WorldDefinition } from '../game/core/types';
import { productOwned, storeAmmo, storeOffer, storeRouteReason, storeServiceOffer } from '../game/core/weapon-stores';
import { WEAPON_CATALOG, WEAPON_ORDER, WEAPONS, type EquipmentId } from '../game/weapon-catalog';
import { STORE_PRODUCTS, storeProduct, type StoreProduct } from '../game/weapon-store-stock';
import { WEAPON_STORES } from '../game/weapon-stores';
import { WORLD } from '../game/world';

const branch = WEAPON_STORES[0];
const initial = createGame(WORLD, 9149, 9149, 'starter');

/** A valid independent city save with the nine distinct jobs and records that release all stock. */
function customer(allClearance = true): GameState {
  const s = structuredClone(initial);
  s.city.freeRoam = true;
  if (allClearance) {
    for (const contract of CITY_CONTRACTS.slice(0, 9)) {
      s.city.completed[contract.id] = 1;
      s.city.totalEarned += contract.payout;
      s.rewardLedger.push(`city_job_${contract.id}_0`);
    }
    for (const find of CITY_FINDS.slice(0, 3)) {
      s.city.found.push(find.id); s.city.totalEarned += find.amount;
      s.rewardLedger.push(`city_find_${find.id}`);
    }
  }
  s.vehicles.forEach(car => { if (car.driver === 'player') car.driver = null; });
  Object.assign(s.player, branch.position, { vehicleId: null, cash: 100_000 });
  s.combat.owned = [];
  for (const ammo of Object.values(s.combat.ammo)) { ammo.magazine = 0; ammo.reserve = 0; }
  captureCheckpoint(s, WORLD);
  return s;
}

function command(s: GameState, product: StoreProduct, action: 'buy' | 'ammo' | 'fill' | 'equip') {
  return weaponStoreCommand(s, WORLD, branch.id, product.id, action);
}

function setAmmo(s: GameState, product: StoreProduct, loaded: number, reserve: number): void {
  if (product.kind === 'street') {
    const id = product.weaponId as StreetWeaponId;
    s.arsenal.loaded[id] = loaded; s.arsenal.reserve[WEAPON_AMMO[id]] = reserve;
  } else s.combat.ammo[product.weaponId as EquipmentId] = { magazine: loaded, reserve };
}

test('every counter item buys once, equips only one arsenal and survives both save reload and recovery', () => {
  for (const product of STORE_PRODUCTS) {
    const s = customer(), cash = s.player.cash;
    const receipt = command(s, product, 'buy');
    assert.equal(receipt.ok, true, `${product.id}: ${receipt.message}`);
    assert.equal(receipt.cost, product.price, product.id);
    assert.equal(s.player.cash, cash - product.price, product.id);
    assert.equal(productOwned(s, product), true, product.id);
    assert.equal(product.kind === 'street' ? s.arsenal.equipped : s.combat.equipped, product.weaponId, product.id);
    assert.equal(product.kind === 'street' ? s.combat.equipped : s.arsenal.equipped, 'unarmed', product.id);
    assert.equal(storeAmmo(s, product).loaded, storeAmmo(s, product).capacity, product.id);
    const persisted = serializeSave(s), restored = restoreSave(persisted, WORLD);
    assert.equal(restored.player.cash, s.player.cash, product.id);
    assert.equal(productOwned(restored, product), true, product.id);
    assert.deepEqual(storeAmmo(restored, product), storeAmmo(s, product), product.id);
    s.player.cash = 0; s.player.health = 0; resetCheckpoint(s, WORLD);
    assert.equal(s.player.cash, cash - product.price, product.id);
    assert.equal(productOwned(s, product), true, product.id);
    const beforeDuplicate = serializeSave(restored), duplicate = command(restored, product, 'buy');
    assert.equal(duplicate.ok, false, product.id);
    assert.equal(serializeSave(restored), beforeDuplicate, `${product.id}: refused duplicate changed its checkpoint`);
  }
});

test('all ammunition-bearing items refill depleted magazines, charge exact partial packs and refuse full reserves', () => {
  for (const product of STORE_PRODUCTS.filter(item => item.ammoPack > 0)) {
    const s = customer(); assert.equal(command(s, product, 'buy').ok, true, product.id);
    setAmmo(s, product, 0, 0);
    const before = s.player.cash, quote = storeOffer(s, product, 'fill');
    assert.equal(quote.allowed, true, product.id);
    assert.equal(command(s, product, 'fill').ok, true, product.id);
    const full = storeAmmo(s, product);
    assert.equal(full.loaded, full.capacity, product.id); assert.equal(full.reserve, full.maxReserve, product.id);
    assert.equal(s.player.cash, before - quote.price, product.id);
    const saved = serializeSave(s);
    assert.equal(command(s, product, 'fill').ok, false, product.id);
    assert.equal(command(s, product, 'ammo').ok, false, product.id);
    assert.equal(serializeSave(s), saved, product.id);
    setAmmo(s, product, full.loaded, full.maxReserve - 1);
    const partial = storeOffer(s, product, 'ammo'), paid = s.player.cash;
    assert.equal(partial.quantity, 1, product.id);
    assert.equal(partial.price, Math.ceil(product.ammoPrice / product.ammoPack), product.id);
    assert.equal(command(s, product, 'ammo').ok, true, product.id);
    assert.equal(s.player.cash, paid - partial.price, product.id);
    assert.equal(storeAmmo(s, product).reserve, full.maxReserve, product.id);
    assert.deepEqual(storeAmmo(restoreSave(serializeSave(s), WORLD), product), storeAmmo(s, product), product.id);
  }
});

test('shared street ammunition is billed once without refilling a different weapon magazine', () => {
  const s = customer(), kingfisher = storeProduct('street:kingfisher')!, switchback = storeProduct('street:switchback')!;
  assert.equal(command(s, kingfisher, 'buy').ok, true);
  assert.equal(command(s, switchback, 'buy').ok, true);
  s.arsenal.loaded.kingfisher = 1; s.arsenal.loaded.switchback = 2; s.arsenal.reserve.light = AMMO.light.cap - 1;
  const quote = storeOffer(s, kingfisher, 'fill');
  assert.equal(command(s, kingfisher, 'fill').cost, quote.price);
  assert.equal(s.arsenal.reserve.light, AMMO.light.cap); assert.equal(s.arsenal.loaded.switchback, 2);
  assert.equal(storeOffer(s, switchback, 'ammo').allowed, false);
  assert.equal(storeOffer(s, switchback, 'fill').quantity, storeAmmo(s, switchback).capacity - 2);
});

test('prices are canonical and a stale affordable quote cannot charge a reduced balance', () => {
  const s = customer(), product = storeProduct('catalog:carbine')!;
  assert.equal(storeOffer(s, { ...product, price: 1, ammoPrice: 0 }, 'buy').price, product.price);
  assert.equal(storeOffer(s, product, 'buy').allowed, true);
  s.player.cash = product.price - 1;
  const checkpoint = structuredClone(s.checkpoint), inventory = structuredClone(s.combat);
  assert.equal(command(s, product, 'buy').ok, false);
  assert.equal(s.player.cash, product.price - 1);
  assert.deepEqual(s.combat, inventory); assert.deepEqual(s.checkpoint, checkpoint);
});

test('street progression remains enforced and Flat 4 equipment cannot be equipped or resupplied remotely', () => {
  const s = customer(false), restricted = storeProduct('street:eventide')!;
  const cash = s.player.cash;
  assert.equal(command(s, restricted, 'buy').ok, false); assert.equal(s.player.cash, cash);
  const gun = storeProduct('catalog:carbine')!;
  assert.equal(command(s, gun, 'buy').ok, true);
  s.combat.equipped = 'unarmed'; s.safehouse.stowed.push('carbine'); setAmmo(s, gun, 0, 0);
  for (const action of ['equip', 'ammo', 'fill'] as const) {
    const before = s.player.cash;
    assert.match(storeOffer(s, gun, action).reason, /Flat 4/);
    assert.equal(command(s, gun, action).ok, false); assert.equal(s.player.cash, before);
    assert.equal(s.combat.equipped, 'unarmed'); assert.equal(storeAmmo(s, gun).reserve, 0);
  }
});

test('stale menu commands cannot buy remotely, through walls, while driving, pursued, recovering or racing', () => {
  const product = storeProduct('catalog:carbine')!;
  const conditions: Array<[string, (s: GameState) => void]> = [
    ['remote', s => { s.player.x += 100; }],
    ['driving', s => { s.player.vehicleId = 'starter'; }],
    ['pursuit', s => { s.wanted.phase = 'pursuit'; }],
    ['search', s => { s.wanted.phase = 'search'; }],
    ['recovery', s => { s.recoveryTimer = 1; }],
    ['dead', s => { s.player.health = 0; }],
    ['race', s => { Object.assign(s.racing, { active: { phase: 'racing' } }); }],
    ['burning', s => { s.combat.statuses.push({ targetId: 'player', targetKind: 'player', weapon: 'molotov', kind: 'burn', remaining: 2, tickTimer: .5 }); }],
  ];
  for (const [name, prepare] of conditions) {
    const s = customer(); prepare(s); const checkpoint = structuredClone(s.checkpoint), cash = s.player.cash;
    assert.equal(command(s, product, 'buy').ok, false, name);
    assert.equal(s.player.cash, cash, name); assert.equal(productOwned(s, product), false, name);
    assert.deepEqual(s.checkpoint, checkpoint, name);
  }
  const s = customer(); s.player.x += 2;
  const blockedWorld: WorldDefinition = { ...WORLD, obstacles: [...WORLD.obstacles,
    { id: 'temporary-shop-obstruction', x: branch.position.x + 1, z: branch.position.z, width: .5, depth: 8, height: 3 }] };
  assert.equal(weaponStoreCommand(s, blockedWorld, branch.id, product.id, 'buy').ok, false);
  assert.equal(productOwned(s, product), false);
  assert.equal(weaponStoreCommand(s, WORLD, WEAPON_STORES[1].id, product.id, 'buy').ok, false);
});

test('armor and first aid charge only missing protection, persist it, and refuse repeated service', () => {
  for (const action of ['armor', 'health'] as const) {
    const s = customer(); if (action === 'armor') s.combat.armor = 99.5; else s.player.health = 99.5;
    const cash = s.player.cash, offer = storeServiceOffer(s, action);
    assert.equal(offer.price, 1); assert.equal(offer.quantity, 1);
    assert.equal(weaponStoreCommand(s, WORLD, branch.id, '', action).ok, true);
    assert.equal(s.player.cash, cash - 1);
    const restored = restoreSave(serializeSave(s), WORLD);
    assert.equal(action === 'armor' ? restored.combat.armor : restored.player.health, 100);
    assert.equal(weaponStoreCommand(restored, WORLD, branch.id, '', action).ok, false);
    assert.equal(restored.player.cash, cash - 1);
  }
});

test('directions preserve active assignments and remain available for ordinary driving or pursuit', () => {
  const conditions: Array<[string, (s: GameState) => void]> = [
    ['city contract', s => {
      s.city.active = { contractId: CITY_CONTRACTS[0].id, step: 0, elapsed: 1, vehicleId: 'starter', startHealth: 100, lastHealth: 100, damageTaken: 0 };
      s.city.trackedContractId = s.city.active.contractId;
    }],
    ['story encounter', s => { s.story.stage = 'm07_ride'; }],
    ['campaign job', s => { s.city.freeRoam = false; s.mission.stage = 'delivery'; }],
    ['dispatch job', s => { s.sideJob.active = true; }],
    ['business shift', s => { Object.assign(s.businesses, { active: { businessId: 'taxi', suspended: false } }); }],
    ['race', s => { Object.assign(s.racing, { active: { phase: 'racing' } }); }],
    ['crime encounter', s => { Object.assign(s.crime, { scenes: [{ phase: 'active', engaged: true, reportTime: null }] }); }],
    ['recovery', s => { s.recoveryTimer = 1; }],
  ];
  for (const [name, prepare] of conditions) {
    const s = customer(); prepare(s); const before = structuredClone(s);
    assert.ok(storeRouteReason(s), name); assert.deepEqual(s, before, `${name}: checking directions must be pure`);
  }
  const s = customer();
  assert.equal(storeRouteReason(s), null, 'free roam');
  s.player.vehicleId = 'starter'; assert.equal(storeRouteReason(s), null, 'driving');
  s.wanted.phase = 'pursuit'; assert.equal(storeRouteReason(s), null, 'planning a route during pursuit');
  s.city.freeRoam = false; assert.equal(storeRouteReason(s), null, 'unaccepted opening offer');
});

test('new-game equipment cannot be obtained through direct slots, cycling or free service refills', () => {
  const s = customer(); s.combat = createCombatState(s.seed, 'starter');
  const step = (input: Partial<typeof EMPTY_INPUT>) => stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
  step({ weaponSlot: WEAPON_ORDER.indexOf('carbine') });
  assert.equal(s.combat.equipped, 'unarmed'); assert.ok(s.events.some(event => event.key === 'weapon_unavailable'));
  for (let i = 0; i <= STARTER_EQUIPMENT.length; i++) {
    step({ weaponCycle: true });
    assert.ok(s.combat.equipped === 'unarmed' || STARTER_EQUIPMENT.includes(s.combat.equipped));
    step({});
  }
  refillCombat(s.combat);
  assert.deepEqual(s.combat.ammo.carbine, { magazine: 0, reserve: 0 });
  assert.equal(s.combat.owned.includes('carbine'), false);
});

test('starter ownership persists while pre-store saves keep the full catalog and invalid ownership is rejected', () => {
  const fresh = createGame(WORLD, 813, 813, 'starter');
  const restored = restoreSave(serializeSave(fresh), WORLD);
  assert.deepEqual(restored.combat.owned, STARTER_EQUIPMENT);
  for (const product of WEAPON_CATALOG.filter(item => !STARTER_EQUIPMENT.includes(item.id)))
    assert.deepEqual(restored.combat.ammo[product.id], { magazine: 0, reserve: 0 });
  const legacy = JSON.parse(serializeSave(fresh)); delete legacy.checkpoint.combat.owned;
  assert.equal(restoreSave(JSON.stringify(legacy), WORLD).combat.owned.length, WEAPON_CATALOG.length);
  for (const corrupt of [
    (s: any) => { s.checkpoint.combat.owned.push('sidearm'); },
    (s: any) => { s.checkpoint.combat.equipped = 'carbine'; },
    (s: any) => { s.checkpoint.combat.ammo.carbine.magazine = 1; },
  ]) {
    const save = JSON.parse(serializeSave(fresh)); corrupt(save);
    assert.throws(() => restoreSave(JSON.stringify(save), WORLD), SaveValidationError);
  }
});

test('extinguisher refills use canister-sized packs with a field-equipment price', () => {
  const product = storeProduct('catalog:extinguisher')!, s = customer();
  assert.equal(command(s, product, 'buy').ok, true);
  setAmmo(s, product, 0, 0);
  assert.equal(product.ammoPack, WEAPONS.extinguisher.magazineSize);
  assert.ok(product.ammoPrice <= product.price / 2, 'one refill should not cost as much as a complete extinguisher');
  assert.ok(storeOffer(s, product, 'fill').price <= product.price * 2, 'a full field reserve must stay within the item economy');
});
