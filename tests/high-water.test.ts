import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetaliationChapter } from '../game/core/chapter';
import { restoreSave, serializeSave } from '../game/core/save';
import {
  interact,
  interactionPrompt,
  activeVehicle,
  captureCheckpoint,
  objectiveFor,
  EMPTY_INPUT,
  FIXED_STEP,
  stepGame,
} from '../game/core/simulation';
import { CROWN_SITES, BAY_PRICE, EXECUTIVE, EXECUTIVE_PRICE } from '../game/core/crown-access';
import { highImpact, inspectSedanHit, highView } from '../game/core/high-water';
import { rateCollisionWorld } from '../game/core/retaliation-rate';
import { SITES, freshHighWater, poolId, sedanId, type Beat, type Site } from '../game/high-water';
import type { GameState } from '../game/core/types';
import { WORLD } from '../game/world';
import { missionJournal } from '../game/mission-journal';

function settled() {
  const s = createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!, {
    stage: 'done',
    gate: 'south',
    lane: 'wide',
    share: 'wages',
    handedBack: true,
  });
  s.rewardLedger.push('m11_pay');
  captureCheckpoint(s, WORLD);
  return restoreSave(serializeSave(s), WORLD);
}
function carAt(s: GameState, site: Site, id = 'starter') {
  const car = s.vehicles.find((v) => v.id === id)!;
  for (const v of s.vehicles) if (v.driver === 'player') v.driver = null;
  Object.assign(car, {
    x: SITES[site].x + 1.8,
    z: SITES[site].z + 4,
    driver: 'player',
    health: 100,
    speed: 0,
    vx: 0,
    vz: 0,
  });
  Object.assign(s.player, { x: car.x, z: car.z, vehicleId: car.id, heading: car.heading });
  return car;
}
function foot(s: GameState, site: Site) {
  if (activeVehicle(s)) activeVehicle(s)!.driver = null;
  Object.assign(s.player, { x: SITES[site].x, z: SITES[site].z + 2.1, vehicleId: null });
}
function use(s: GameState) {
  assert.ok(interactionPrompt(s, WORLD));
  interact(s, WORLD);
  for (let i = 0; i < 360 && s.peds.some((p) => p.id.startsWith('hw-rider-')); i++) tick(s);
  assert.ok(!s.peds.some((p) => p.id.startsWith('hw-rider-')), 'Passenger must reach the car');
}
function tick(s: GameState) {
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
}
function reload(s: GameState, b: Beat | 'done') {
  assert.equal(s.highWater?.beat, b);
  const back = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(back.highWater, s.highWater);
  return back;
}
function start(b: Beat) {
  const s = settled();
  s.highWater = { ...freshHighWater(), beat: b };
  return s;
}
test('M12 starts on a settled M11 save, carries Kofi past the shutters and changes leads at the physical model', () => {
  let s = settled();
  assert.equal(objectiveFor(s, WORLD).mission, 'M12');
  foot(s, 'diner');
  interact(s, WORLD);
  assert.equal(s.highWater, undefined);
  carAt(s, 'diner');
  use(s);
  s = reload(s, 'shutters');
  foot(s, 'market');
  assert.match(objectiveFor(s, WORLD).title, /Get back/);
  carAt(s, 'market');
  tick(s);
  s = reload(s, 'hall');
  carAt(s, 'exhibit');
  use(s);
  const parkedMara=structuredClone(s.protagonists.poses.mara);
  s = reload(s, 'model');
  assert.deepEqual(s.protagonists.poses.mara,parkedMara);
  assert.ok(rateCollisionWorld(s, WORLD).obstacles.some((o) => o.id === 'hw-bay'));
  foot(s, 'bay');
  use(s);
  s = reload(s, 'parcel');
  foot(s, 'block');
  use(s);
  s = reload(s, 'dinner');
  assert.equal(objectiveFor(s, WORLD).mission, 'M13');
});
test('M13 retains the arrival car and Red Book through the dinner and valet exit', () => {
  let s = start('dinner');
  carAt(s, 'valet');
  use(s);
  s = reload(s, 'host');
  for (const [site, b] of [
    ['coat', 'meal'],
    ['table', 'bonds'],
    ['bond', 'offer'],
    ['contract', 'depart'],
  ] as const) {
    foot(s, site);
    use(s);
    s = reload(s, b);
  }
  carAt(s, 'garage', 'crown');
  tick(s);
  assert.equal(s.highWater?.beat, 'depart');
  carAt(s, 'garage');
  tick(s);
  s = reload(s, 'radio');
  assert.ok(s.rewardLedger.includes('m10_pay'));
});
for (const approach of ['badge', 'exit'] as const)
  test('M14 recovers a running chase and retrieves the tapes via ' + approach, () => {
    let s = start('radio');
    foot(s, 'booth');
    use(s);
    foot(s, approach);
    assert.equal(objectiveFor(s, WORLD).label, SITES[approach].label);
    use(s);
    s = reload(s, 'pursuit');
    assert.equal(s.highWater?.intervened, approach === 'badge');
    const target = s.vehicles.find((v) => v.id === sedanId)!;
    assert.ok(target.route.length);
    assert.equal(objectiveFor(s, WORLD).target, target);
    target.health = 0;
    tick(s);
    s = reload(s, 'case');
    assert.ok(
      s.vehicles.some((v) => v.id === sedanId),
      'The stopped sedan stays beside the tapes after reload'
    );
    const at = s.highWater!.kitAt!;
    Object.assign(s.player, { x: at.x, z: at.z + 1, vehicleId: null });
    use(s);
    s = reload(s, 'ada');
    carAt(s, 'booth');
    use(s);
    s = reload(s, 'cordon');
    carAt(s, 'barrier');
    tick(s);
    s = reload(s, 'clear');
    assert.equal(s.wanted.tier, s.highWater?.officerDown ? 3 : 2);
    s.wanted.phase = 'clear';
    tick(s);
    s = reload(s, 'reva');
    carAt(s, 'garage');
    use(s);
    reload(s, 'witness');
  });
test('M15 restores the phone and pool car, fixes the signature, returns to June and grants E2 once', () => {
  let s = start('witness');
  foot(s, 'june');
  use(s);
  foot(s, 'carbon');
  use(s);
  s = reload(s, 'phone');
  assert.ok(s.vehicles.some((v) => v.id === poolId));
  foot(s, 'receiver');
  use(s);
  s = reload(s, 'signature');
  foot(s, 'receipt');
  use(s);
  s = reload(s, 'commute');
  carAt(s, 'home', poolId);
  use(s);
  s = reload(s, 'keep');
  assert.equal(s.player.vehicleId, null);
  assert.ok(!s.vehicles.some((v) => v.id === poolId));
  foot(s, 'carbon');
  use(s);
  s = reload(s, 'matriarch');
  assert.equal(
    missionJournal(s).entries.filter((x) => x.status === 'EVIDENCE' && x.text.startsWith('E2')).length,
    1
  );
});
for (const site of ['speak', 'leave'] as const)
  test('M16 records the admission before the ' + site + ' response and survives reload', () => {
    let s = start('matriarch');
    carAt(s, 'quay');
    use(s);
    s = reload(s, 'waterfront');
    carAt(s, 'slips');
    tick(s);
    s = reload(s, 'wages');
    carAt(s, 'payroll');
    use(s);
    foot(s, 'ledger');
    use(s);
    s = reload(s, 'response');
    foot(s, site);
    assert.equal(objectiveFor(s, WORLD).label, SITES[site].label);
    use(s);
    s = reload(s, 'done');
    assert.equal(s.highWater!.answer, site === 'speak' ? 'challenged' : 'walked');
    assert.ok(missionJournal(s).entries.some((x) => x.text.includes('Inez knew')));
    assert.ok(highView(s)?.props.every((prop) => prop.id.startsWith('crown-')));
  });
test('A slow touch leaves the moving sedan in play; a forceful player impact surrenders the case', () => {
  let s = start('inspection');
  foot(s, 'exit');
  use(s);
  const target = s.vehicles.find((v) => v.id === sedanId)!;
  const driver = carAt(s, 'getaway');
  inspectSedanHit(s, target, driver, 1.1);
  tick(s);
  assert.equal(s.highWater?.beat, 'pursuit');
  inspectSedanHit(s, target, driver, 12.1);
  tick(s);
  reload(s, 'case');
});
test('M14 lets a player box in the sedan without damaging it', () => {
  const s = start('inspection');
  foot(s, 'exit');
  use(s);
  const target = s.vehicles.find((v) => v.id === sedanId)!,
    v = carAt(s, 'getaway');
  Object.assign(target, { x: 80, z: -480, heading: Math.PI / 2, vx: 0, vz: 0, speed: 0 });
  Object.assign(v, { x: 84.5, z: -480, heading: Math.PI / 2 });
  Object.assign(s.player, { x: v.x, z: v.z });
  for (let i = 0; i < 300 && s.highWater?.beat === 'pursuit'; i++) tick(s);
  assert.equal(s.highWater?.beat, 'case');
  assert.ok(target.health > 80);
});
test('M14 officer report requires a fatal player hit and a living witness', () => {
  const s = start('inspection');
  foot(s, 'badge');
  use(s);
  const officer = s.peds.find((p) => p.id === 'm14-deputy-inspector')!;
  const hit = {
    targetKind: 'npc',
    targetId: officer.id,
    instigatorId: 'player',
    source: 'melee',
    fatal: false,
    directionX: 1,
    directionZ: 0,
    damage: 60,
    strength: 0.9,
  } as const;
  assert.equal(highImpact(s, hit, WORLD), false);
  s.crowd = [];
  s.peds = [officer];
  assert.equal(highImpact(s, { ...hit, fatal: true }, WORLD), false);
  const partner={...officer,id:'m14-deputy-1',x:officer.x+1,z:officer.z+1,health:80};
  s.peds.push(partner);
  const reportedHit={...hit,targetId:partner.id,fatal:true};

  assert.equal(highImpact(s, reportedHit, WORLD), true);
  assert.equal(highImpact(s, reportedHit, WORLD), false);
  assert.equal(s.highWater?.officerDown,false,'a witness still has to report the incident');
  captureCheckpoint(s, WORLD);
  for(const id of ['m14-deputy-inspector','m14-deputy--1','m14-deputy-1'])
    s.street.history.people[id]={deed:'hurt',visit:'away',after:s.time+45,repaid:false};
  const back=reload(s,'pursuit');
  assert.deepEqual(back.highWater?.lostOfficers,['m14-deputy-inspector','m14-deputy-1']);
  assert.deepEqual(back.street.history.people,s.street.history.people);
});
test('Crown Hill prices the second bay and executive at the campaign economy thresholds', () => {
  let s = start('radio');
  s.player.cash = BAY_PRICE + EXECUTIVE_PRICE;
  const stand = (at: { x: number; z: number }) =>
    Object.assign(s.player, { x: at.x, z: at.z + 2, vehicleId: null });
  stand(CROWN_SITES.bay);
  use(s);
  s = reload(s, 'radio');
  assert.equal(s.crownAccess?.bay, true);
  assert.equal(s.player.cash, EXECUTIVE_PRICE);
  stand(CROWN_SITES.showroom);
  use(s);
  s = reload(s, 'radio');
  assert.equal(s.player.cash, 0);
  assert.equal(s.vehicles.filter((v) => v.id === EXECUTIVE).length, 1);
});
test('Kian’s optional shift respects each M11 split, resumes after recovery, and returns control to Mara', () => {
  for (const share of ['lease', 'wages'] as const) {
    let s = start('radio');
    s.retaliation!.share = share;
    Object.assign(s.player, CROWN_SITES.roz, { vehicleId: null });
    use(s);
    s = reload(s, 'radio');
    assert.equal(s.crownAccess?.kian, 'work');
    assert.match(objectiveFor(s, WORLD).detail, share === 'lease' ? /lease credit/ : /envelopes/);
    Object.assign(s.player, CROWN_SITES.cart);
    use(s);
    s = reload(s, 'radio');
    assert.equal(s.crownAccess?.kian, 'settled');
    assert.equal(objectiveFor(s, WORLD).mission, 'M14');
  }
});
test('Inez boards at the live angled curb after the renderer has cached her waiting collider', () => {
  const s = start('matriarch'),
    car = carAt(s, 'quay');
  Object.assign(car, { x: 158.4134, z: 55.2171, heading: 2.5804 });
  Object.assign(s.player, { x: car.x, z: car.z, heading: car.heading });
  assert.ok(rateCollisionWorld(s, WORLD).obstacles.some((o) => o.id === 'hw-quay'));
  use(s);
  reload(s, 'waterfront');
});
test('The motor pool stores the actual vehicle, returns it once, and charges only for the lease', () => {
  let s = start('dinner');
  s.player.cash = 3000;
  Object.assign(s.player, CROWN_SITES.bay, { vehicleId: null });
  use(s);
  const v = carAt(s, 'valet');
  Object.assign(v, { x: CROWN_SITES.bay.x, z: CROWN_SITES.bay.z + 2, health: 73 });
  Object.assign(s.player, { x: v.x, z: v.z });
  use(s);
  s = reload(s, 'dinner');
  assert.equal(s.crownAccess?.stored?.id, 'starter');
  assert.ok(!s.vehicles.some((v) => v.id === 'starter'));
  Object.assign(s.player, { x: CROWN_SITES.bay.x - 2, z: CROWN_SITES.bay.z, vehicleId: null });
  use(s);
  s = reload(s, 'dinner');
  assert.equal(s.crownAccess?.stored, null);
  assert.equal(s.player.cash, 2600);
  assert.equal(s.vehicles.filter((v) => v.id === 'starter').length, 1);
  assert.equal(s.vehicles.find((v) => v.id === 'starter')?.health, 73);
});
test('Title waybills persist their destination and settle once, and Reva can send a relief car', () => {
  let s = start('witness');
  const at = (site: { x: number; z: number }) => {
    const v = carAt(s, 'valet');
    Object.assign(v, { x: site.x, z: site.z + 4 });
    Object.assign(s.player, { x: v.x, z: v.z });
  };
  const balance = s.player.cash;
  at(CROWN_SITES.office);
  use(s);
  s = reload(s, 'witness');
  assert.equal(s.crownAccess?.ticket, 'pickup');
  at(SITES.slips);
  use(s);
  s = reload(s, 'witness');
  assert.equal(s.crownAccess?.ticket, 'deliver');
  at(CROWN_SITES.office);
  use(s);
  s = reload(s, 'witness');
  assert.equal(s.crownAccess?.jobs, 1);
  assert.equal(s.player.cash, balance + 430);
  activeVehicle(s)!.driver = null;
  Object.assign(s.player, CROWN_SITES.support, { vehicleId: null });
  use(s);
  s = reload(s, 'witness');
  assert.ok(s.crownAccess?.support);
  assert.equal(s.vehicles.filter((v) => v.id === 'reva-relief').length, 1);
});
test('M15 keeps the present-day vehicle through the dispatch memory and disables unrelated interactions', () => {
  let s = start('witness');
  const v = carAt(s, 'june');
  v.x += 7;
  s.player.x = v.x;
  v.health = 71;
  interact(s, WORLD);
  assert.equal(s.player.vehicleId, null);
  foot(s, 'june');
  use(s);
  foot(s, 'carbon');
  use(s);
  s = reload(s, 'phone');
  assert.equal(s.highWater?.presentCar?.id, v.id);
  assert.equal(s.vehicles.find((c) => c.id === v.id)?.health, 71);
  foot(s, 'diner');
  interact(s, WORLD);
  assert.equal(s.highWater?.beat, 'phone');
});
test('The public exhibition and Crown dinner require a clean arrival', () => {
  for (const [b, site] of [
    ['hall', 'exhibit'],
    ['dinner', 'valet'],
  ] as const) {
    const s = start(b);
    carAt(s, site);
    if (b === 'hall') s.highWater!.ride = 'starter';
    s.wanted.phase = 'pursuit';
    assert.match(objectiveFor(s, WORLD).title, /Lose the police/);
    interact(s, WORLD);
    assert.equal(s.highWater?.beat, b);
  }
});
test('A disabled passenger car leaves a viable recovery checkpoint', () => {
  let s = settled();
  carAt(s, 'diner');
  use(s);
  const car = activeVehicle(s)!;
  car.health = 0;
  captureCheckpoint(s, WORLD);
  tick(s);
  assert.ok(s.recoveryTimer > 0);
  s = reload(s, 'shutters');
  assert.ok(activeVehicle(s)!.health > 0);
});
