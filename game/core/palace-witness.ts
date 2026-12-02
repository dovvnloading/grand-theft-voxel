import type { CrowdPedestrian } from './crowd';
import type { GameEvent, GameState, WorldDefinition } from './types';
import { WEAPONS } from '../weapon-catalog';
import { streetLineOfSight } from './street-encounters';

export const DOORMAN = 'civilian-488', CLUBGOER = 'civilian-572';
const entrance = { x: 291, z: -575 };
type Suspect = 'player' | 'bouncer';
export interface PalaceIncident {
  phase: 'watching' | 'running' | 'calling' | 'finished';
  first?: Suspect;
  observed?: Suspect;
  since: number;
  brandishUntil: number;
}
type Emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
export const palaceLines = {
  player: [
    {speaker:'CLUBGOER',text:'Get the phone. The woman outside pulled a gun on the doorman. I saw her draw it.'},
    {speaker:'BARTENDER',text:'Police? Grand Palace, side entrance. Woman with a gun. My doorman is outside.'}
  ],
  bouncer: [
    {speaker:'CLUBGOER',text:'It was our doorman! He pulled his gun first. Get the cops down here.'},
    {speaker:'BARTENDER',text:'Grand Palace, side entrance. Our own bouncer has a gun. Yes, I mean the bouncer.'}
  ]
};
export function hasDrawnGun(s: GameState) {
  const id=s.combat.equipped;
  return s.arsenal.equipped!=='unarmed' || id!=='unarmed' && ['hitscan','beam','projectile'].includes(WEAPONS[id].mode);
}
// Give the cast short marks on the walkable Palace frontage, using ordinary crowd navigation.
export function placePalaceCast(crowd: CrowdPedestrian[]) {
  const regular=crowd.find(p=>p.id===CLUBGOER);
  if(!regular || Math.hypot(regular.route.a.x-entrance.x,regular.route.a.z-entrance.z)>1) return;
  for(const [id,x] of [[DOORMAN,294],[CLUBGOER,299]] as const) {
    const p=crowd.find(p=>p.id===id);
    if(!p)continue;
    p.route={a:{x:x-.65,z:entrance.z},b:{x:x+.65,z:entrance.z},length:1.3};
    Object.assign(p,{x,z:entrance.z,progress:.65,previous:{x,z:entrance.z,heading:p.heading}});
  }
}
export function stepPalace(s: GameState,dt:number,w:WorldDefinition,wasArmed:boolean,emit:Emit,
  move:(p:CrowdPedestrian,dx:number,dz:number)=>boolean,report:(suspect:Suspect)=>void) {
  let scene=s.palace;
  if(!scene && (s.player.vehicleId || Math.hypot(s.player.x-entrance.x,s.player.z-entrance.z)>17))return;
  const b=s.crowd.find(p=>p.id===DOORMAN), witness=s.crowd.find(p=>p.id===CLUBGOER);
  if(!b || !witness || witness.health<=0 || witness.mode==='downed'){s.palace=undefined;return;}
  const distance=Math.hypot(s.player.x-b.x,s.player.z-b.z);
  if(!scene){
    if(!b.encounter?.touches || distance>5 || Math.hypot(b.x-entrance.x,b.z-entrance.z)>12 ||
      !streetLineOfSight(s,witness,b,w))return;
    scene=s.palace={phase:'watching',since:s.time,brandishUntil:0};
    if(wasArmed)scene.first='player'; // Arrived already carrying: the witness never saw that draw.
    emit('mission','palace_watching');
  }
  if(scene.phase==='finished'){
    if(distance>22 || !b.encounter?.touches && s.time-scene.since>20)s.palace=undefined;
    return;
  }
  if(scene.phase==='watching'){
    if(distance>7 || !b.health || s.time-scene.since>25 || s.player.vehicleId){
      scene.phase='finished';scene.since=s.time;emit('mission','palace_stood_down');return;
    }
    const armed=hasDrawnGun(s);
    const drawn:Suspect|undefined=!wasArmed && armed?'player':
      b.encounter?.pose==='draw' && !scene.first?'bouncer':undefined;
    if(!drawn || scene.first)return;
    scene.first=drawn;
    const actor=drawn==='player'?s.player:b;
    if(Math.hypot(witness.x-actor.x,witness.z-actor.z)>16 || !streetLineOfSight(s,witness,actor,w))return;
    scene.observed=drawn;scene.phase='running';scene.since=s.time;
  }
  if(scene.phase==='running'){
    const dx=entrance.x-witness.x,dz=entrance.z-witness.z,d=Math.hypot(dx,dz);
    if(d>.55){
      if(s.time-scene.since>15){scene.phase='finished';return;}
      const step=Math.min(3.6*dt,d);
      move(witness,dx/d*step,dz/d*step);return;
    }
    scene.phase='calling';scene.since=s.time;
    emit('dialogue','palace_call',{ref:scene.observed,x:witness.x,z:witness.z});
  }
  if(scene.phase==='calling' && s.time-scene.since>=11.4){
    scene.phase='finished';scene.since=s.time;report(scene.observed!);
  }
}
