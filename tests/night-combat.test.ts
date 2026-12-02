import assert from 'node:assert/strict';
import test from 'node:test';
import { createActor, damageNpc, type ActorEmit } from '../game/core/actors';
import { fight, setFightingStyle } from '../game/core/night-combat';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import type { DamageSource } from '../game/core/types';
import { NIGHT_JOBS, nightPoint, nightSite } from '../game/night-work';
import { WORLD } from '../game/world';

const silent: ActorEmit = () => {};

test('the final guard window absorbs frontal punches and leaves rear hits and other damage intact', () => {
  const s = createGame(WORLD), site = nightSite(NIGHT_JOBS[0]);
  Object.assign(s.player, {x: site.x, z: site.z - 1.5, vehicleId: null});
  function hit(source: DamageSource, dz: number, time = .2, local = false) {
    const actor = createActor('sparring', local ? 'incident-local' : 'incident-hostile', site, 0);
    setFightingStyle(actor, local ? 'local' : 'bruiser');
    actor.mode = 'windup'; actor.actionTimer = time;
    const health = actor.health, events: string[] = [];
    damageNpc(s, actor, 22, source, 0, dz, .35, (_type, key) => events.push(key));
    return {damage: health-actor.health, actor, events};
  }
  const block = hit('melee', 1);
  assert.equal(block.damage, 0);
  assert.equal(block.actor.mode, 'windup');
  assert.deepEqual(block.events, ['night_guard']);
  assert.equal(hit('melee', -1).damage, 22);
  assert.equal(hit('melee', 1, .6).damage, 22);
  assert.equal(hit('melee', 1, .2, true).damage, 22);
  for (const source of ['firearm','electric','explosion','vehicle','fire'] as const) {
    const impact = hit(source, 1);
    assert.equal(impact.damage, 22, source);
    assert.equal(impact.actor.mode, 'stunned', source);
  }
});

test('a quick fighter steps across the approach while a bruiser holds the direct line', () => {
  const s = createGame(WORLD), site = nightSite(NIGHT_JOBS[0]);
  Object.assign(s.player, {x: site.x + 4, z: site.z, vehicleId: null});
  const lateral = (style: 'quick' | 'bruiser') => {
    const actor = createActor('sparring', 'incident-hostile', site, 0);
    setFightingStyle(actor, style); s.peds = [actor];
    for (let i = 0; i < 18; i++) fight(s, actor, [], FIXED_STEP, WORLD, silent);
    return Math.abs(actor.z - site.z);
  };
  assert.ok(lateral('quick') > 1.4);
  assert.ok(lateral('bruiser') < .1);
});

test('standing still in the ring can drop Mara and restores the unpaid contact', () => {
  const job = NIGHT_JOBS.find(job => job.id === 'house-rule')!, s = createGame(WORLD);
  activeVehicle(s)!.driver = null;
  Object.assign(s.player, nightSite(job), {vehicleId:null});
  s.night.offer = {id:job.id};
  stepGame(s, {...EMPTY_INPUT, interact:true}, FIXED_STEP, WORLD);
  const bell = nightPoint(job, job.props.find(p => p.id === 'bell')!);
  Object.assign(s.player, bell);
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  stepGame(s, {...EMPTY_INPUT, interact:true}, FIXED_STEP, WORLD);
  for (let i = 0; i < 60*50 && !s.recoveryTimer; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.recoveryReason, 'hurt');
  for (let i = 0; i < 120 && s.recoveryTimer; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.night.active, null);
  assert.equal(s.night.offer?.id, job.id);
  assert.equal(s.rewardLedger.length, 0);
});
