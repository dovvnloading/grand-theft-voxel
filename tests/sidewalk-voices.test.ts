import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import cast from '../game/pedestrian-dialogue.json' with { type: 'json' };
import book from '../game/sidewalk-dialogue.json' with { type: 'json' };
import { createCrowd, type CrowdPedestrian } from '../game/core/crowd.ts';
import { WORLD } from '../game/world.ts';
import { chooseStreetLine, opportunityPriority, sidewalkCast, type StreetTake } from '../game/sidewalk-voices.ts';
import { PedestrianVoices } from '../game/pedestrian-voices.ts';
import type { CityAudioFrame } from '../game/city-audio.ts';

const crowd = createCrowd(WORLD);
function frame(listener: CrowdPedestrian): CityAudioFrame {
  return { listener, crowd, rain: 0, wet: 0, wind: 0, speed: 0, throttle: 0, handbrake: false,
    inVehicle: false, vehicleHealth: 100, pursuit: 'clear', traffic: [], radioOn: false, speaking: false,
    sidewalk: { fog: 0, musicAudible: false, canSee: () => true, canHear: () => true, caption() {} } };
}
const named = (key: string) => crowd.find(p => p.id === cast.find(c => c.key === key)!.pedestrian)!;

test('every recorded opportunity has a distinct take, an established speaker, and a reachable situation at their venue', () => {
  assert.equal(new Set(book.map(row => row.key)).size, cast.length);
  assert.equal(new Set(book.map(row => row.text)).size, book.length);
  const audio = new Set<string>();
  for (const row of book) {
    const ped = {...named(row.key)};
    assert.ok(ped.post, row.key);
    const take = sidewalkCast.get(ped.id)!.extra!;
    assert.equal(take.text, row.text);
    const ogg = readFileSync(new URL('../public/audio/pedestrians/' + take.file + '.ogg', import.meta.url));
    assert.equal(ogg.subarray(0,4).toString(), 'OggS');
    assert.ok(ogg.subarray(0,256).includes(Buffer.from('OpusHead')));
    audio.add(createHash('sha256').update(ogg).digest('hex'));
    const scene = frame(ped);
    scene.inVehicle = ['horn','radio','wreck'].includes(row.when);
    scene.rain = .8; scene.snowCover = .8; scene.vehicleHealth = 30;
    scene.sidewalk!.fog = 1; scene.sidewalk!.musicAudible = true;
    scene.sidewalk!.gait = row.when === 'sneak' ? 'sneak' : 'sprint';
    const musician = crowd.find(other => other.post?.activity === 'play');
    if (musician) scene.musician = {x:musician.x,z:musician.z,pulse:0};
    const marks = ped.post.circuit ?? [ped.post];
    assert.ok(marks.some((mark,i) => {
      Object.assign(ped,{x:mark.x,z:mark.z,stopIndex:i,mode:'idle'});
      return opportunityPriority(row.when,ped,scene,true) > 0;
    }), row.key + ' cannot reach ' + row.when);
  }
  assert.equal(audio.size,book.length);
});

test('a passing stranger responds only to conditions they can perceive', () => {
  const ped = named('laundry'), scene = frame(ped);
  const street = scene.sidewalk!;
  for (const when of ['horn','sprint','sneak','rain','snow','fog','wreck','radio','busker']) {
    assert.equal(opportunityPriority(when,ped,scene,false),0,when);
  }
  street.gait = 'sneak'; street.canSee = () => false;
  assert.equal(opportunityPriority('sneak',ped,scene,false),0);
  street.canSee = () => true;
  assert.ok(opportunityPriority('sneak',ped,scene,false)>0);
  scene.listener = {x:ped.x+9,z:ped.z};
  assert.equal(opportunityPriority('sneak',ped,scene,false),0);
  scene.inVehicle=true; scene.vehicleHealth=20; scene.speed=12;
  assert.equal(opportunityPriority('wreck',ped,scene,false),0);
  scene.speed=0; assert.ok(opportunityPriority('wreck',ped,scene,false)>0);
  scene.crowd=[ped]; street.canHear=()=>false;
  assert.equal(chooseStreetLine(scene,true,()=>true),undefined);
});

test('random choices preserve physical speakers, priority and per-take repeat suppression', () => {
  const a = named('urn'), b = {...named('seagull'),x:a.x,z:a.z};
  const scene=frame(a);
  scene.crowd=[a,b];
  const all=()=>true;
  assert.equal(chooseStreetLine(scene,false,all,()=>.01)?.ped,b);
  assert.equal(chooseStreetLine(scene,false,all,()=>.99)?.ped,a);
  scene.inVehicle=true;scene.rain=.8;
  assert.equal(chooseStreetLine(scene,true,all)?.take.file,'sidewalk/urn');
  assert.equal(chooseStreetLine(scene,false,all)?.take.file,'sidewalk/seagull');
  const unheard = (_:CrowdPedestrian,take:StreetTake) => !take.file.startsWith('sidewalk/');
  assert.equal(chooseStreetLine(scene,true,unheard,()=>.01)?.take.file,'seagull');
  assert.equal(chooseStreetLine(scene,true,()=>false),undefined);
});

test('late takes drop on changing conditions, and story speech clears an active caption', async t => {
  const ped=named('seagull'), scene=frame(ped);
  scene.crowd=[ped];scene.rain=.8;
  const captions:(string|undefined)[]=[], files:string[]=[];
  scene.sidewalk!.caption = text=>captions.push(text);
  let finish!: (buffer:object)=>void, started=0, stopped=0;
  t.mock.method(globalThis,'fetch',async(url:string)=>{files.push(url);return new Response(new Uint8Array([1]));});
  const param={setTargetAtTime(){}};
  const ctx={currentTime:1,decodeAudioData:()=>new Promise(r=>{finish=r;}),
    createBufferSource:()=>({connect(){},disconnect(){},start(){started++;},stop(){stopped++;}}),
    createGain:()=>({gain:param,connect(){},disconnect(){}}),createStereoPanner:()=>({pan:param,connect(){},disconnect(){}})};
  const voices=new PedestrianVoices(ctx as unknown as AudioContext,{} as AudioNode);
  const flush=()=>new Promise<void>(r=>setImmediate(r));
  voices.update(scene);await flush();
  scene.rain=0;voices.update(scene);finish({duration:2});await flush();
  assert.equal(started,0);
  ctx.currentTime=2;scene.rain=.8;voices.update(scene);await flush();finish({duration:2});await flush();
  assert.equal(started,1);assert.deepEqual(captions,[book.find(r=>r.key==='seagull')!.text]);
  scene.speaking=true;voices.update(scene);
  assert.equal(stopped,1);assert.equal(captions.at(-1),undefined);
  scene.speaking=false;ctx.currentTime=25;voices.update(scene);await flush();
  assert.match(files.at(-1)!,/pedestrians\/seagull\.ogg$/);
});
