import type {GameState,Vec2,WorldDefinition} from './types';
import {createActor,walkTo} from './actors';
import type {StormBeat} from '../regions/act-vi';
import {at,gap} from '../regions/atlas';
import type {ActHooks} from './act-v';

const marks=[
  {id:'steward',start:at(204,-11),end:at(211,-2)},
  {id:'porter',start:at(217,-13),end:at(225,-15)},
  {id:'guest',start:at(192,-16),end:at(179,-9)},
  {id:'security',start:at(226,-3),end:at(230,-4)},
  {id:'blue-room',start:at(234,-7),end:at(233,-5)}
];
const rivalPassed=new WeakSet<GameState>();
export function stageStormStreet(s:GameState,w:WorldDefinition,h:ActHooks,b:StormBeat,dt:number){
  const near=gap(s.player,at(202,-14))<85;
  if(near&&['admit','floor','cross','challenge','demand','seat','escape'].includes(b)){
    const clearing=['demand','seat','escape'].includes(b);
    for(const m of marks){
      if(!clearing&&['security','blue-room'].includes(m.id))continue;
      const id='storm-floor-'+m.id;
      let npc=s.peds.find(p=>p.id===id);
      if(!npc){npc=createActor(id,'incident-local',m.start,0);s.peds.push(npc);}
      if(clearing&&npc.health>0)walkTo(npc,m.end,1.9,dt,s,w);
    }
  }else if(s.peds.some(p=>p.id.startsWith('storm-floor-')))s.peds=s.peds.filter(p=>!p.id.startsWith('storm-floor-'));
  const id='storm-quay-sedan',existing=s.vehicles.find(v=>v.id===id);
  if(b==='admit'&&s.protagonists.active==='mara'&&!rivalPassed.has(s)&&s.player.vehicleId&&gap(s.player,at(240,-57))<62){
    const car=existing??h.spawn(id,'detective-unmarked',at(242,-92),Math.PI);
    if(car){car.driver='traffic';car.route=[at(242,-38),at(242,4),at(268,4)];car.routeIndex=0;rivalPassed.add(s);}
  }
  if(existing&&existing.driver==='traffic'&&(b!=='admit'||gap(existing,at(268,4))<8)){
    existing.driver=null;existing.vx=0;existing.vz=0;existing.speed=0;
  }
}
export function knownStormPlace(p:Vec2){
  if(p.x>=180&&p.x<=224&&p.z>=-23&&p.z<=-5)return 'CROWN PROPERTY · GALA';
  if(p.x>=-355&&p.x<=-338&&p.z>=-274&&p.z<=-254)return 'LOW WARD · SHELTER';
}
