import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../game/world';
import { districtAt } from '../game/city-content';
import { createGame, EMPTY_INPUT, FIXED_STEP, interactionPrompt, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import { createActor, damageNpc } from '../game/core/actors';
import { damageCivilian, safeWalk } from '../game/core/crowd';
import { encounterCast } from '../game/core/street-encounters';
import { seeOpponent } from '../game/core/enemy-attention';
import { gap, remember, rememberNeighbors, residentName, stepFavor } from '../game/core/street-memory';
import { stepSamaritan, streetMark } from '../game/core/samaritan';
import type { GameInput, GameState, Vec2, WorldDefinition } from '../game/core/types';

const dt = FIXED_STEP, silent = () => {};
const clearBlock: WorldDefinition = {...WORLD, obstacles:[],roads:{vertical:[-80,0,80],horizontal:[-80,0,80],width:14}};
function block(kind: 'mugging' | 'carjacking') {
  const s = createGame(WORLD), pair = s.crowd.filter(p => !encounterCast.has(p.id)).slice(0,2);
  const car = s.vehicles.find(v => v.id === 'parked-coupe')!;
  Object.assign(car,{x:-5,z:0,heading:0,previous:{x:-5,z:0,heading:0}});
  s.vehicles = [car]; s.crowd = pair; s.peds = [];
  Object.assign(s.player,{x:-15,z:-2,vehicleId:null});
  for (const [i,p] of pair.entries()) {
    const x = -8, z = i ? 4 : 0;
    Object.assign(p,{x,z,heading:0,previous:{x,z,heading:0},post:undefined,friend:undefined,mode:'idle',idleTimer:80,routineAfter:200,
      route:{a:{x,z:z-6},b:{x,z:z+6},length:12},progress:6});
  }
  s.street.history.nextScene = 0;
  // The director itself casts the two nearby residents and selects a real car when the seed calls for it.
  s.street.history.rng = kind === 'mugging' ? 2 : 11;
  for (let i=0; i<420 && s.street.scene?.phase !== 'threat'; i++) tick(s);
  assert.equal(s.street.scene?.kind,kind); assert.equal(s.street.scene.phase,'threat');
  return s;
}
function tick(s: GameState,input: Partial<GameInput> = {},w = clearBlock) {
  stepGame(s,{...EMPTY_INPUT,...input},dt,w);
}
function approach(s: GameState,at: Vec2) { Object.assign(s.player,{x:at.x-1.2,z:at.z,vehicleId:null}); }
function use(s: GameState) { tick(s,{interact:true}); tick(s); }
function rescue(kind: 'mugging' | 'carjacking') {
  const s = block(kind), scene = s.street.scene!, {offender,victim} = scene, cash = s.player.cash;
  approach(s,scene.door ?? offender);
  assert.match(interactionPrompt(s,clearBlock)!,kind === 'mugging' ? /Step between/ : /door shut/);
  use(s); assert.equal(scene.phase,'dropped'); assert.ok(scene.drop);
  assert.equal(s.street.history.people[victim.id],undefined);
  approach(s,scene.drop); assert.match(interactionPrompt(s,clearBlock)!,/Pick up/);
  use(s); assert.equal(scene.phase,'return'); assert.equal(streetMark(s)?.text,residentName(victim));
  approach(s,victim); assert.match(interactionPrompt(s,clearBlock)!,/Return the/); use(s);
  assert.equal(s.street.scene,undefined); assert.equal(s.street.history.people[victim.id].deed,kind);
  assert.equal(s.street.history.people[offender.id].deed,'foiled');
  assert.equal(s.wanted.phase,'clear'); assert.equal(s.player.cash,cash);
  assert.equal(s.events.filter(e => e.key === 'neighbor_rescued').length,1);
  return {s,victim,offender};
}
for (const kind of ['mugging','carjacking'] as const) {
  test(kind + ' can be peacefully interrupted and the original resident gets their own property back', () => {
    const {s,victim} = rescue(kind);
    const continued = restoreSave(serializeSave(s),WORLD), same = continued.crowd.find(p=>p.id === victim.id)!;
    assert.equal(residentName(same),residentName(victim));
    assert.equal(continued.street.history.people[same.id].deed,kind);
    assert.equal(continued.street.scene,undefined);
    assert.equal(continued.checkpoint.mission.stage,'offer');
  });
}
test('an ignored carjacking puts the thief behind the wheel of the actual car, then back on foot', () => {
  const s = block('carjacking'), scene = s.street.scene!, car = scene.car!, start = {...car};
  s.time = scene.until + .01; tick(s);
  assert.equal(s.street.scene,undefined); assert.equal(s.street.ride?.driver,scene.offender);
  assert.equal(s.crowd.includes(scene.offender),false); assert.equal(car.driver,'traffic');
  for (let i=0;i<100;i++) tick(s);
  assert.ok(gap(car,start)>1); assert.equal(s.street.history.people[scene.victim.id],undefined);
  car.health = 0; tick(s);
  assert.equal(s.street.ride,undefined); assert.ok(s.crowd.includes(scene.offender));
  assert.ok(gap(scene.offender,car)<6);
});
test('injuring the owner ends the incident, and a stolen envelope cannot be returned through a wall', () => {
  const s = block('mugging'), scene = s.street.scene!;
  approach(s,scene.offender); use(s);
  const wall = {...clearBlock,obstacles:[{id:'partition',x:s.player.x+.6,z:s.player.z,width:.2,depth:8,height:3}]};
  assert.doesNotMatch(interactionPrompt(s,wall) ?? '',/Pick up/);
  approach(s,scene.victim); tick(s,{attack:true,aimX:1,aimZ:0});
  assert.equal(s.street.scene,undefined); assert.equal(s.street.history.people[scene.victim.id]?.deed,'hurt');
  assert.equal(s.events.some(e => e.key === 'neighbor_rescued'),false);
});
function reunion(rollSeed: number) {
  const {s,victim} = rescue('mugging');
  s.street.history.nextScene = 10000; s.street.history.rng = rollSeed;
  s.time += 60; Object.assign(s.player,{x:-80,z:-80,health:41});
  rememberNeighbors(s,clearBlock,silent);
  assert.equal(s.street.history.people[victim.id].visit,'away');
  Object.assign(victim,{mode:'idle',heading:0}); Object.assign(s.player,{x:victim.x,z:victim.z-5});
  s.time++; return {s,victim};
}
test('a saved neighbor must see Mara, walk to her and finish first aid before a favor is spent', () => {
  const {s,victim} = reunion(1972), m = s.street.history.people[victim.id];
  const wall = {...clearBlock,obstacles:[{id:'closed-door',x:victim.x,z:victim.z-2,width:8,depth:.4,height:4}]};
  rememberNeighbors(s,wall,silent); assert.equal(m.visit,'away'); assert.equal(Boolean(s.street.aid),false);
  s.time++; rememberNeighbors(s,clearBlock,silent);
  assert.equal(s.street.aid?.helper.id,victim.id); assert.equal(s.player.health,41);
  const from = {x:victim.x,z:victim.z};
  const walk = (p: typeof victim,dx:number,dz:number) => safeWalk(p,dx,dz,s,clearBlock);
  for (let i=0;i<160;i++) { s.time += dt; stepFavor(s,dt,clearBlock,silent,walk); }
  assert.ok(gap(victim,from)>3); assert.equal(s.player.health,65); assert.ok(m.repaid);
  resetCheckpoint(s,WORLD);
  assert.ok(s.street.history.people[victim.id].repaid);
  assert.ok(restoreSave(serializeSave(s),WORLD).street.history.people[victim.id].repaid);
});
test('a missed chance stays missed on the same visit and across save and reload', () => {
  const {s,victim} = reunion(2), m = s.street.history.people[victim.id];
  rememberNeighbors(s,clearBlock,silent); assert.equal(m.visit,'rolled'); assert.equal(s.street.aid,undefined);
  const rng = s.street.history.rng;
  for (let i=0;i<30;i++) { s.time+=2; rememberNeighbors(s,clearBlock,silent); }
  const continued = restoreSave(serializeSave(s),WORLD);
  assert.equal(continued.street.history.people[victim.id].visit,'rolled'); assert.equal(continued.street.history.rng,rng);
  assert.equal(s.player.health,41);
});
test('a healthy Mara can get a distraction from the same resident during a later fight', () => {
  const {s,victim} = reunion(1972); s.player.health=100;
  const enemy=createActor('m03-guard-1','guard',{x:s.player.x+2,z:s.player.z},-Math.PI/2);
  s.peds = [enemy]; enemy.mode='windup'; seeOpponent(enemy,s.player,'player',s,clearBlock,false);
  rememberNeighbors(s,clearBlock,silent); assert.equal(s.street.aid?.enemy,enemy);
  for (let i=0;i<30;i++) {s.time+=dt; stepFavor(s,dt,clearBlock,silent,(p,x,z)=>safeWalk(p,x,z,s,clearBlock));}
  assert.equal(enemy.mode,'stunned'); assert.ok(enemy.stunTimer>2);
  assert.equal(s.player.health,100); assert.equal(s.street.history.people[victim.id].repaid,true);
});
test('a retired resident and an unrelated traffic driver cannot pass a memory to the next person', () => {
  const {s,victim} = rescue('carjacking'), oldName = residentName(victim);
  damageCivilian(s,victim,120,'vehicle',1,0,1,silent,'traffic-2',clearBlock);
  assert.equal(s.street.history.people[victim.id],undefined);
  const continued = restoreSave(serializeSave(s),WORLD), next = continued.crowd.find(p=>p.id === victim.id)!;
  assert.notEqual(residentName(next),oldName); assert.equal(continued.street.history.people[next.id],undefined);
  damageCivilian(continued,next,5,'vehicle',1,0,.2,silent,'traffic-1',clearBlock);
  assert.equal(continued.street.history.people[next.id],undefined);
});
test('an enemy personally hurt by Mara calls on recognition and searches longer at the next sighting', () => {
  const s=createGame(WORLD); s.vehicles=[]; s.crowd=[]; Object.assign(s.player,{vehicleId:null,x:0,z:2});
  const guard=createActor('m03-guard-1','guard',{x:0,z:0},Math.PI);
  const partner=createActor('m03-guard-2','guard',{x:7,z:0},0); s.peds=[guard,partner];
  damageNpc(s,guard,10,'melee',0,-1,.2,silent,clearBlock);
  assert.equal(s.street.history.people[guard.id].deed,'hurt'); assert.equal(s.street.history.people[partner.id],undefined);
  Object.assign(s.player,{x:60,z:0}); s.time=50; rememberNeighbors(s,clearBlock,silent);
  Object.assign(s.player,{x:0,z:4}); seeOpponent(guard,s.player,'player',s,clearBlock,false);
  assert.ok(guard.searchTimer>9); assert.equal(partner.attention?.cue,'call');
  assert.deepEqual(partner.lastKnown,{x:0,z:4});
});
test('legacy saves start with no relationships and malformed memory cannot replace a valid shift', () => {
  const s=createGame(WORLD), raw=JSON.parse(serializeSave(s));
  delete raw.street; assert.deepEqual(restoreSave(JSON.stringify(raw),WORLD).street.history.people,{});
  remember(s,s.crowd[0].id,'hurt'); const bad=JSON.parse(serializeSave(s));
  bad.street.people[s.crowd[0].id].repaid=true;
  assert.throws(()=>restoreSave(JSON.stringify(bad),WORLD),SaveValidationError);
});

test('a grateful resident can lose trust and still remember the original rescue', () => {
  const {s,victim}=rescue('mugging');
  const at={x:victim.x,z:victim.z}; approach(s,at);
  damageCivilian(s,victim,12,'melee',1,0,.3,silent,'player',clearBlock);
  const m=s.street.history.people[victim.id];
  assert.equal(m.deed,'hurt'); assert.equal(m.rescue,'mugging');
  s.time+=150; Object.assign(s.player,{x:at.x+50,z:at.z,health:25});
  rememberNeighbors(s,clearBlock,silent);
  Object.assign(victim,{mode:'idle',heading:-Math.PI/2}); approach(s,at);s.time++;
  rememberNeighbors(s,clearBlock,silent);
  assert.equal(victim.mode,'panic'); assert.equal(s.street.aid,undefined);
  assert.equal(restoreSave(serializeSave(s),WORLD).street.history.people[victim.id].rescue,'mugging');
});

for (const site of [
  {kind:'mugging',district:'Municipal Core',x:-249.6,z:-438.08,seed:2},
  {kind:'carjacking',district:'Breakwater',x:310.4,z:33.261,seed:11},
] as const) {
  test('the director can cast a ' + site.kind + ' on real streets in ' + site.district, () => {
    const s=createGame(WORLD); s.vehicles[0].driver=null;
    const streets: Vec2[] = [{x:site.x,z:site.z}];
    if (site.kind === 'carjacking') {
      for (const car of s.vehicles) if (car.role==='parked' && districtAt(car.x,car.z)?.id==='breakwater')
        streets.push({x:car.x+4,z:car.z+9});
    }
    const walk=(p:GameState['crowd'][number],x:number,z:number)=>safeWalk(p,x,z,s,WORLD);
    for(const corner of streets) {
      Object.assign(s.player,corner,{vehicleId:null});
      s.street.history.rng=site.seed; s.street.history.nextScene=0;
      stepSamaritan(s,dt,WORLD,silent,walk);
      if(s.street.scene?.kind===site.kind) break;
      s.street.scene=undefined;
    }
    const scene=s.street.scene;
    assert.equal(scene?.kind,site.kind);
    assert.ok(s.crowd.includes(scene.victim) && s.crowd.includes(scene.offender));
    assert.ok(gap(scene.victim,s.player)<45 && gap(scene.offender,s.player)<45);
    if(scene.kind==='carjacking') assert.ok(scene.car && s.vehicles.includes(scene.car) && scene.ownerPath?.length && scene.thiefPath?.length);
    for(let i=0;i<1500 && scene.phase==='approach';i++) {
      s.time+=dt; stepSamaritan(s,dt,WORLD,silent,walk);
    }
    assert.equal(scene.phase,'threat');
  });
}
