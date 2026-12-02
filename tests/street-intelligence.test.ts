import assert from 'node:assert/strict';
import test from 'node:test';
import { actorSnapshots, createActor, stepActors } from '../game/core/actors';
import { createM03ChapterState } from '../game/core/chapter';
import { panicCrowd, stepCrowd, type CrowdPedestrian } from '../game/core/crowd';
import { seeOpponent } from '../game/core/enemy-attention';
import { clearFootSegment } from '../game/core/foot-navigation';
import { fight, setFightingStyle } from '../game/core/night-combat';
import { patrolDestination, recordPatrolSighting } from '../game/core/patrol-search';
import { createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { streetLineOfSight } from '../game/core/street-senses';
import type { GameState, Vec2, WorldDefinition } from '../game/core/types';
import { HARBOR_PHONE } from '../game/content';
import { countySurface, openCountyWorld } from '../game/bellwether';
import { WORLD } from '../game/world';

const dt = FIXED_STEP, silent = () => {};
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const xy = (p: Vec2) => ({x: p.x, z: p.z});
const evidence = (p: CrowdPedestrian) => p.alarm?.evidence;
function lot() {
  const s = createGame(WORLD), w: WorldDefinition = { ...WORLD, obstacles: [], roads: {vertical:[0], horizontal:[0], width:14} };
  s.peds = []; s.vehicles = [];
  Object.assign(s.player, {x:1, z:18, vehicleId:null});
  return {s, w};
}
function residents(s: GameState, positions: Vec2[]) {
  s.crowd = positions.map(({x, z}, i) => {
    const p = s.crowd[i];
    const route = {a:{x,z:z-10}, b:{x,z:z+10}, length:20};
    Object.assign(p, {id:'resident-' + i, x, z, friend:undefined, mode:'idle', idleTimer:30, heading:-Math.PI/2,
      previous:{x,z,heading:-Math.PI/2}, route, itinerary:{legs:[route],slots:1,closed:false}, leg:0, progress:10});
    return p;
  });
  return s.crowd;
}
function tickCrowd(s: GameState, w: WorldDefinition, frames: number, inspect?: () => void) {
  for (let i = 0; i < frames; i++) { s.time += dt; stepCrowd(s, dt, w, silent); inspect?.(); }
}

test('harbor regulars trade gestures, then walk together at the slower pace on separate strips of sidewalk', () => {
  const s = createGame(WORLD);
  const pair = s.crowd.filter(p => gap(p, HARBOR_PHONE) < 12 && p.friend);
  assert.equal(pair.length, 2);
  const [a,b] = pair;
  assert.equal(a.friend, b.id); assert.equal(b.friend, a.id);
  const speakers = new Set<string>();
  let strolling = 0;
  tickCrowd(s, WORLD, 850, () => {
    for (const p of pair) if (p.activity?.pose === 'talk') speakers.add(p.id);
    if (a.activity?.kind === 'stroll' && b.activity?.kind === 'stroll' && a.moving && b.moving) {
      strolling++;
      assert.ok(Math.abs(gap(a,a.previous) - gap(b,b.previous)) < .015);
    }
    assert.ok(gap(a, b) > .8, 'friends keep separate footing');
  });
  assert.deepEqual([...speakers].sort(), [a.id,b.id].sort());
  assert.ok(strolling > 70);
});

test('an alarm travels through a visible neighbor once and masonry muffles a distant noise', () => {
  const {s,w} = lot();
  const [witness, neighbor, distant] = residents(s, [{x:2,z:4},{x:13,z:4},{x:25,z:4}]);
  panicCrowd(s, {x:0,z:4}, 6, w);
  assert.equal(witness.alarm?.evidence, 'saw'); assert.equal(neighbor.alarm, undefined);
  tickCrowd(s, w, 77);
  assert.equal(evidence(neighbor), 'neighbor'); assert.equal(distant.alarm, undefined);
  assert.notDeepEqual(neighbor.panicFrom, witness.panicFrom);

  const remote = lot();
  const [behind] = residents(remote.s, [{x:16,z:1}]);
  remote.w.obstacles = [{id:'masonry',x:8,z:1,width:2,depth:16,height:4}];
  panicCrowd(remote.s, {x:0,z:1}, 19, remote.w);
  assert.equal(behind.alarm, undefined);
  panicCrowd(remote.s, {x:5,z:1}, 27, remote.w);
  assert.equal(evidence(behind), 'heard');
});

test('a tap on the horn earns one wave, then the conversation resumes even if the horn stays down', () => {
  const s = createGame(WORLD);
  const locals = s.crowd.filter(p => gap(p,HARBOR_PHONE) < 12);
  stepGame(s,EMPTY_INPUT,dt,WORLD);
  const now = s.time;
  const input = {...EMPTY_INPUT,horn:true};
  stepGame(s,input,dt,WORLD);
  assert.equal(locals.filter(p=>p.glance?.wave).length,1);
  assert.ok(locals.every(p => p.activity?.kind === 'company' && p.mode === 'idle'));
  for (let i=0;i<115;i++) stepGame(s,input,dt,WORLD);
  assert.ok(s.time > now + 1.8);
  assert.ok(locals.every(p => !p.glance && p.activity?.kind === 'company'));
  assert.equal(s.wanted.phase,'clear');
});

test('a civilian goes around an actual screen, ducks out of sight, then returns to their sidewalk', () => {
  const {s,w} = lot(), [p] = residents(s, [{x:1,z:-3.7}]);
  const origin = {x:-7,z:-2};
  w.obstacles = [{id:'kiosk',x:3,z:0,width:2,depth:4,height:3}];
  panicCrowd(s, origin, 18, w);
  let hidden = false, moved = false;
  tickCrowd(s, w, 400, () => {
    moved ||= p.moving;
    assert.ok(clearFootSegment(p,p,w,.48));
    if (p.alarm?.sheltered) { assert.equal(streetLineOfSight(s, origin, p, w), false); hidden = true; }
  });
  assert.ok(moved && hidden); assert.equal(p.alarm, undefined);
  tickCrowd(s, w, 500);
  assert.ok(Math.abs(p.x - p.route.a.x) < .15);
});

test('one passerby kneels beside an injured neighbor and breaks off when danger returns', () => {
  const {s,w} = lot(), [injured, ...walkers] = residents(s,[{x:5,z:4},{x:7.7,z:4},{x:7.8,z:6}]);
  Object.assign(injured,{health:28,mode:'downed',knockdownTimer:15});
  let helper: CrowdPedestrian | undefined;
  tickCrowd(s,w,130, () => {
    const attending = walkers.filter(p => p.activity?.kind === 'attend');
    assert.ok(attending.length <= 1);
    if (attending[0]?.activity?.pose === 'kneel') helper = attending[0];
  });
  assert.ok(helper); assert.ok(gap(helper,injured) < 1.5); assert.equal(injured.health,28);
  panicCrowd(s, {x:4,z:3}, 18, w);
  assert.equal(helper.activity, undefined); assert.equal(helper.mode,'panic');
});

test('a resident walks to a free noticeboard, reads it, then leaves when startled', () => {
  const {s,w} = lot(), [p] = residents(s,[{x:5,z:4}]);
  w.obstacles = [Object.assign({id:'union-board',x:8,z:4,width:.5,depth:2,height:2.2},{detailKind:'noticeboard'})];
  tickCrowd(s,w,230);
  assert.equal(p.activity?.subject,'union-board'); assert.equal(p.activity?.pose,'read');
  assert.ok(p.x > 6 && clearFootSegment(p,p,w));
  panicCrowd(s,{x:5,z:5},12,w); assert.equal(p.activity,undefined);
});

test('friends find each other again after sheltering on the same side of a wall', () => {
  const {s,w}=lot(), [a,b]=residents(s,[{x:6,z:3},{x:6,z:6}]);
  a.friend=b.id; b.friend=a.id;
  w.obstacles=[{id:'brick',x:4,z:4,width:1,depth:16,height:4}];
  tickCrowd(s,w,5);
  assert.equal(a.activity?.kind,'company');
  panicCrowd(s,{x:1,z:4},22,w);
  assert.ok(a.missingFriend && b.missingFriend);
  tickCrowd(s,w,320);
  assert.equal(a.activity?.subject,b.id); assert.equal(b.activity?.subject,a.id);
  assert.equal(a.missingFriend,false);
});

function loseTarget(hidden: Vec2) {
  const {s,w} = lot();
  const enemy = createActor('collector', 'incident-hostile', {x:0,z:0}, Math.PI/2);
  setFightingStyle(enemy,'bruiser'); s.peds = [enemy];
  w.obstacles = [{id:'lockup',x:9,z:0,width:2,depth:27,height:4}];
  Object.assign(s.player,{x:6,z:0}); fight(s,enemy,[],dt,w,silent);
  Object.assign(s.player, hidden);
  const actions = new Set<string>();
  for (let i=0; i<220; i++) {
    s.time += dt; stepActors(s,dt,w,silent); fight(s,enemy,[],dt,w,silent);
    if (enemy.attention) actions.add(enemy.attention.action);
  }
  return {s,w,enemy,actions};
}
test('a searching enemy follows its last sighting and cannot distinguish two routes behind the same building', () => {
  const a = loseTarget({x:13,z:-7}), b = loseTarget({x:15,z:6});
  assert.deepEqual(a.enemy.lastKnown, {x:6,z:0});
  assert.deepEqual(xy(a.enemy), xy(b.enemy)); assert.equal(a.enemy.heading,b.enemy.heading);
  assert.ok(a.actions.has('investigate') && a.actions.has('scan')); assert.equal(a.s.player.health,100);
  Object.assign(a.s.player, {x:a.enemy.x+1.2,z:a.enemy.z});
  fight(a.s,a.enemy,[],dt,a.w,silent);
  assert.equal(a.enemy.mode,'windup'); assert.deepEqual(a.enemy.lastKnown,xy(a.s.player));
});

test('a call shares a location with an ally in earshot and expires without relaying a new sighting', () => {
  const {s,w} = lot();
  const [observer,close,far] = [0,14,33].map((x,i) => createActor('guard-'+i,'guard',{x,z:5},0));
  s.peds=[observer,close,far];
  seeOpponent(observer,{x:2,z:3},'player',s,w,true);
  assert.equal(close.attention?.cue,'call'); assert.equal(close.attention?.subject,undefined);
  assert.deepEqual(close.lastKnown,{x:2,z:3}); assert.equal(far.attention,undefined);
  assert.ok(actorSnapshots(s).every(p => !('attention' in p)));
});

test('a Crown guard keeps looking long enough to confirm, then the two guards retain different evidence around a shipping container', () => {
  const s = createM03ChapterState(WORLD);
  stepGame(s,{...EMPTY_INPUT,interact:true},dt,WORLD);
  Object.assign(s.player,{x:201,z:42,vehicleId:null});
  const [lead,partner] = s.peds.filter(p=>p.role==='guard');
  Object.assign(lead,{x:188,z:41,heading:Math.PI/2}); Object.assign(partner,{x:176,z:36,heading:-Math.PI/2});
  for (let i=0;i<65;i++) stepGame(s,EMPTY_INPUT,dt,WORLD);
  assert.equal(lead.mode,'chase'); assert.equal(partner.attention?.cue,'call');
  for (let i=0;i<105;i++) stepGame(s,{...EMPTY_INPUT,moveZ:1,sprint:true},dt,WORLD);
  for (let i=0;i<64;i++) stepGame(s,{...EMPTY_INPUT,moveX:-1,sprint:true},dt,WORLD);
  assert.equal(lead.attention?.action,'investigate');
  assert.deepEqual(partner.lastKnown,{x:201,z:42}); assert.ok(gap(lead.lastKnown,partner.lastKnown)>1);
  assert.ok(gap(lead.lastKnown,s.player)>12); assert.equal(s.player.health,100);
});

test('two collectors exchange the lead and telegraph separate commitments against one target', () => {
  const {s,w}=lot();
  Object.assign(s.player,{x:0,z:0});
  s.peds=[createActor('left','incident-hostile',{x:3,z:-.7},-Math.PI/2),createActor('right','incident-hostile',{x:4,z:1},-Math.PI/2)];
  for (const p of s.peds) setFightingStyle(p,'bruiser');
  const leads = new Set<string>();
  let circled = false;
  for (let i=0;i<430;i++) {
    s.time += dt; stepActors(s,dt,w,silent);
    for (const p of s.peds) fight(s,p,[],dt,w,silent);
    const attacking = s.peds.filter(p=>p.mode==='windup');
    assert.ok(attacking.length <= 1);
    if (attacking.length) leads.add(attacking[0].id);
    circled ||= s.peds.some(p=>p.attention?.action==='circle' && p.moving);
  }
  assert.ok(circled); assert.equal(leads.size,2);
});

test('search cars split at the junction and keep their assigned streets when Mara moves unseen', () => {
  const s = createGame(WORLD);
  const patrols = s.vehicles.slice(0,2);
  for (const p of patrols) Object.assign(p,{driver:'police',role:'police',x:5,z:3});
  Object.assign(s.wanted,{phase:'search',tier:2,timer:7,lastKnown:{x:0,z:0}});
  recordPatrolSighting(s.wanted,{x:1,z:1},1); recordPatrolSighting(s.wanted,{x:2,z:1},1.1);
  const goals = patrols.map(p=>patrolDestination(s,p,WORLD));
  assert.ok(gap(goals[0],goals[1])>15);
  Object.assign(s.player,{x:180,z:37});
  assert.deepEqual(patrols.map(p=>patrolDestination(s,p,WORLD)),goals);
  s.wanted.lastKnown = {x:921,z:-289};
  const countyGoals = patrols.map(p=>patrolDestination(s,p,openCountyWorld(WORLD)));
  assert.ok(gap(countyGoals[0],countyGoals[1]) > 10);
  assert.ok(countyGoals.every(p=>countySurface(p) !== 'field'));
});
