import * as THREE from 'three';
import { physicalRareViews, rareView } from '../core/rare-events';
import { maraRareView } from '../core/rare-mara';
import { maraRareAnchor } from '../rare-mara';
import { rareDefinition } from '../rare-events';
import { isAmbition } from '../ambitions';
import type { GameState, Vec2 } from '../core/types';
import type { RareCastView, RareId, RareRun, RareView } from '../rare-types';
import { createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, type StreetWardrobe } from './models';
import { armBox } from '../core/long-events/le10-load';
import { sculptureBlocks } from './le10-sculpture';

type Block = [number, number, number, number, number, number, number, number?];
const iron=0x354044, steel=0x9ba7a5, rubber=0x25292c, paper=0xe1d3af, wood=0x84634c, brass=0xc19a54, red=0xa94e43, ink=0x33494f;
const wardrobes:Partial<Record<RareId,StreetWardrobe>>={
  M01:'apron',M02:'overalls',M03:'coat',M04:'coat',M05:'overalls',M06:'coat',M07:'coat',M08:'apron',M09:'coat',M10:'coat',M11:'coat',M12:'overalls',M13:'apron',
  K01:'overalls',K02:'overalls',K03:'coat',K04:'overalls',K05:'coat',K06:'slicker',K07:'overalls',K08:'coat',K09:'overalls',K10:'coat',K11:'coat',K12:'overalls',
};
const complexions=[0xbc8e68,0x946848,0xd0a183,0xa97b59,0x825a40,0xc2a083];
const STREET_WARDROBES:readonly string[]=['slicker','clinic','fighter','headphones','coat','overalls','apron','suit','bomber','hood'];
/** Long-event cast members carry their authored wardrobe; original encounters keep their event-wide look. */
export function rareAppearance(id:RareId,name:string,wardrobe?:string){
  const seed=Array.from(name).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
  const authored=wardrobe&&STREET_WARDROBES.includes(wardrobe)?wardrobe as StreetWardrobe:undefined;
  return {wardrobe:authored??wardrobes[id]??'coat',skin:complexions[seed%complexions.length]};
}
type RareActorLook=RareCastView & {event:RareId};
const actorCache=new WeakMap<GameState,{tick:number;revision:number;cast:Map<string,RareActorLook>}>();
/** Cosmetic lookup for existing bodies; it does not stage an encounter or expose an interaction. */
function physicalCast(state:GameState):Map<string,RareActorLook>{
  const cast=new Map<string,RareActorLook>();
  for(const view of physicalRareViews(state))for(const actor of view.actors??[])cast.set(actor.id,{...actor,event:view.id});
  const events=new Set<RareId>();
  const living=new Map(state.peds.map(actor=>[actor.id,actor]));
  for(const actor of state.peds){
    const match=/^rare-((?:[mk]|le)\d{2})-/.exec(actor.id),id=match?.[1].toUpperCase();
    if(id&&rareDefinition(id))events.add(id as RareId);
  }
  for(const id of events){
    // Actor meshes can be created while their scenery is outside the camera's radius.
    // Resolve their identity directly so approaching later cannot reveal a generic LOCAL.
    for(const actor of rareView(state,id).actors??[])if(living.has(actor.id))cast.set(actor.id,{...actor,event:id});
    if(!id.startsWith('M')||isAmbition(id))continue;
    const active=state.rare.active?.id===id?state.rare.active:null;
    const record=state.rare.records[id],memory=active??record,definition=rareDefinition(id)!;
    if(!memory)continue;
    // Settled views change their set dressing. Read each authored visit using detached
    // memory and keep only real matching IDs; no synthetic body or target is rendered.
    for(let episode=0;episode<definition.episodes;episode++){
      const presentation:RareRun={id,owner:definition.owner,episode,stage:3,elapsed:0,stageTime:0,progress:1,
        origin:active?.origin??maraRareAnchor(id,episode,state.player),actors:[],vehicles:[],
        flags:{...memory.flags},values:{...memory.values},text:{...memory.text}};
      for(const authored of maraRareView(state,id,presentation,record).actors??[]){
        const actor=living.get(authored.id);if(!actor)continue;
        const existing=cast.get(actor.id);
        cast.set(actor.id,{...authored,event:id,x:actor.x,z:actor.z,heading:actor.heading,
          pose:actor.health<=0||actor.mode==='downed'?'down':existing?.pose??'standing'});
      }
    }
  }
  const ram=living.get('rare-k06-ram');
  if(ram)cast.set(ram.id,{id:ram.id,name:'Ram',event:'K06',color:0xc3bb9f,x:ram.x,z:ram.z,heading:ram.heading,pose:ram.health>0?'standing':'down'});
  return cast;
}
/** Live combat actors have one body. The set dresser only supplies their appearance. */
export function rareActor(state:GameState,id:string){
  if(!id.startsWith('rare-'))return undefined;
  let cache=actorCache.get(state);
  if(!cache||cache.tick!==state.tick||cache.revision!==state.rare.revision){
    cache={tick:state.tick,revision:state.rare.revision,cast:physicalCast(state)};actorCache.set(state,cache);
  }
  return cache.cast.get(id);
}
export function dressRareActor(body:THREE.Group,event:RareId,id:string){
  if(event!=='K12'||!id.startsWith('rare-k12-'))return;
  const root=(body.userData.characterRig as {root:THREE.Bone}|undefined)?.root??body;
  const helmet=new THREE.Mesh(new THREE.BoxGeometry(.76,.66,.69),new THREE.MeshStandardMaterial({color:paper,roughness:.75}));
  helmet.name='rare-orbit-helmet';
  helmet.position.set(0,1.79,0);helmet.castShadow=true;root.add(helmet);
  const visor=new THREE.Mesh(new THREE.BoxGeometry(.59,.33,.035),new THREE.MeshStandardMaterial({color:0x668b98,roughness:.22,metalness:.4}));
  visor.name='rare-orbit-visor';
  visor.position.set(0,1.79,-.365);root.add(visor);
  const pack=new THREE.Mesh(new THREE.BoxGeometry(.65,.73,.25),new THREE.MeshStandardMaterial({color:0xc4c0a9,roughness:.8}));
  pack.position.set(0,1.05,.38);root.add(pack);
}
export function updateRareActorEquipment(body:THREE.Group,state:GameState,event:RareId){
  if(event!=='K12')return;
  const memory=state.rare.active?.id==='K12'?state.rare.active:state.rare.records.K12;
  const visible=!memory?.flags.observing;
  const helmet=body.getObjectByName('rare-orbit-helmet'),visor=body.getObjectByName('rare-orbit-visor');
  if(helmet)helmet.visible=visible;if(visor)visor.visible=visible;
}

function sceneryWithRam(state:GameState):RareView[]{
  const views=physicalRareViews(state),ram=state.peds.find(actor=>actor.id==='rare-k06-ram');
  if(ram&&!views.some(view=>view.id==='K06'&&view.props.some(prop=>prop.kind==='ram'))){
    const memory=state.rare.active?.id==='K06'?state.rare.active:state.rare.records.K06;
    // The animal remains physical outside its original scene radius. This fallback
    // body carries no offer, target or reward for either protagonist.
    views.push({id:'K06',title:'',phase:'',accent:0xc3bb9f,progress:0,targets:[],props:[{
      id:'ram',kind:'ram',label:'Ram',x:ram.x,z:ram.z,heading:ram.heading,status:'idle',
      progress:ram.health/100,variant:memory?.flags.inPickup?'pickup':'ground'}]});
  }
  return views;
}

function shape(kind:string,accent:number,variant=''):{base:Block[];moving:Block[];motion?:string;pivot:[number,number,number]}{
  const base:Block[]=[],moving:Block[]=[];let motion:string|undefined;
  const pivot:[number,number,number]=[0,0,0];
  const b=(...v:Block)=>base.push(v);
  const table=(w=2.4,d=1.4,y=.95)=>{b(0,y,0,w,.13,d,wood);for(const x of [-w*.4,w*.4])for(const z of [-d*.36,d*.36])b(x,y/2,z,.11,y,.11,iron);};
  // A folding chair; borrowed chairs are bare wood, sponsored ones padded with a plate, a remembered one carries only a name.
  const chair=(variant:string)=>{
    if(variant==='folded'){b(0,.55,0,.5,1.1,.08,steel,.12);b(0,.6,.04,.44,.8,.04,accent,.12);return;}
    const seat=variant==='plain'||variant==='name'?wood:variant==='sponsor'?0x3a3d48:accent;
    for(const x of [-.22,.22])for(const z of [-.2,.2])b(x,.22,z,.05,.44,.05,steel);b(0,.46,0,.5,.06,.48,seat);b(0,.78,.22,.5,.6,.05,seat);
    if(variant==='sponsor')b(0,.88,.19,.2,.07,.01,steel);
    if(variant==='name'){b(0,.84,.25,.34,.11,.01,paper);b(0,.84,.256,.24,.03,.005,rubber);}
  };
  // A plate, a knife and fork, and a glass at the diner's right hand; half portions after the counter went over.
  const setting=(variant:string,z=0,y=0)=>{
    b(0,y+.008,z,.25,.014,.25,0xf1ece0);b(0,y+.016,z,.17,.004,.17,0xe4ddcd);
    b(-.17,y+.006,z,.02,.008,.2,steel);b(.17,y+.006,z,.02,.008,.2,steel);b(.15,y+.06,z-.15,.06,.11,.06,0xd7dcd8);
    if(variant==='served'||variant==='half'){const half=variant==='half';
      b(-.03,y+.03,z+.02,half?.07:.1,.03,half?.06:.08,0x8e5236);b(.05,y+.028,z-.03,half?.05:.08,.025,half?.05:.07,0x6e8d54);if(!half)b(.04,y+.026,z+.05,.07,.02,.05,0xe0d6b8);}
  };
  const board=()=>{for(const x of [-.9,.9])b(x,.95,0,.12,1.9,.13,wood);b(0,1.65,0,2.1,1.3,.14,wood);b(0,1.66,-.08,1.95,1.15,.025,ink);for(let i=0;i<3;i++)b(-.16,1.94-i*.25,-.105,1.3,.055,.018,paper);b(.7,2.13,-.115,.25,.25,.02,accent);};
  switch(kind){
    case 'ambition-booth':{
      // Portable acoustic screens leave the player's approach and camera side open.
      const frame=0x9499a3,cloth=0x515363,lining=0x6d6478;
      b(0,.87,-1.2,3.2,1.6,.14,cloth);b(0,1.69,-1.2,3.28,.06,.19,frame);
      for(const x of [-1.6,1.6]){
        b(x,.87,-1,.14,1.6,.55,cloth);b(x,1.69,-1,.19,.06,.63,frame);
        for(const z of [-1.2,-.78]){b(x,.88,z,.055,1.65,.055,frame);b(x,.06,z,.36,.1,.23,0x353943);}
      }
      for(const x of [-1.06,-.53,0,.53,1.06])for(const y of [.45,.98,1.48])b(x,y,-1.12,.46,.4,.035,lining);
      b(1.13,.62,.23,.68,.08,.56,0x353943);for(const x of [.89,1.37])b(x,.32,.23,.04,.6,.4,frame);
      b(1.13,.73,.23,.57,.14,.43,0x353943);b(1.13,.81,.19,.4,.025,.22,0xe6dfcf);
      for(const x of [1.03,1.23])b(x,.83,.19,.1,.02,.1,0x515363);
      b(1.12,.83,.36,.3,.018,.035,0x8f789a);
      b(1.53,1.8,-1.15,.22,.16,.16,variant==='recording'?0xb95d57:0x5a3d43);
      b(-.92,1.31,-1.08,.57,.24,.035,0xe6dfcf);b(-.92,1.33,-1.055,.39,.035,.016,0x515363);
      break;}
    case 'ambition-riser':
      b(0,.008,0,3.2,.016,2.4,0x745e55);b(0,.019,0,3.02,.008,2.22,0x515363);
      for(const x of [-.2,.2])b(x,.026,.58,.11,.006,.27,0xe6dfcf);
      b(0,.026,1.08,.74,.006,.035,0xa26556);break;
    case 'ambition-monitor':
      b(0,.28,0,.68,.53,.46,0x353943);b(0,.29,.238,.55,.4,.023,0x25262e);
      b(0,.27,.254,.3,.3,.018,0x515363);b(0,.27,.269,.14,.14,.014,0x353943);
      b(0,.56,0,.28,.035,.08,0x9499a3);b(-.25,.1,-.3,.045,.025,.25,0x25262e);break;
    case 'ambition-stool':
      for(const x of [-.23,.23])for(const z of [-.23,.23])b(x,.22,z,.045,.44,.045,0x9499a3);
      b(0,.46,0,.6,.06,.6,0x745e55);b(0,.493,0,.53,.008,.53,0x6d6478);break;
    case 'ambition-mic':
      b(0,.06,0,.7,.1,.12,0x353943);b(0,.06,0,.12,.1,.7,0x353943);
      b(0,.84,0,.065,1.55,.065,0x9499a3);b(0,1.63,-.07,.1,.1,.34,0x353943);
      b(0,1.65,-.24,.15,.14,.25,0x25262e);b(0,1.65,-.12,.16,.15,.045,0x8f789a);
      b(.15,.08,.28,.34,.025,.04,0x25262e);b(.32,.08,.42,.04,.025,.3,0x25262e);break;
    case 'ambition-tape':
      table(1.1,.75,.72);
      if(variant==='empty')break;
      b(0,.84,0,.74,.12,.46,0x353943);b(0,.907,0,.6,.013,.33,0xe6dfcf);
      for(const x of [-.19,.19]){b(x,.92,0,.12,.012,.12,0x9499a3);b(x,.929,0,.045,.01,.045,0x353943);}
      b(0,.924,-.11,.32,.012,.018,0x8f789a);b(0,.925,.13,.42,.012,.022,0x353943);break;
    case 'ambition-setlist':
      table(1.05,.8,.72);
      if(variant==='empty')break;
      b(0,.8,0,.46,.016,.62,0xe6dfcf);b(0,.815,-.23,.32,.008,.025,0x353943);
      for(const z of [-.192,-.166])b(-.01,.819,z,.31,.008,.01,0x515363);
      for(let i=0;i<3;i++)b(-.015,.817,-.08+i*.09,.29-i*.025,.008,.012,0x515363);
      b(.17,.821,-.1,.035,.012,.04,0xa26556);b(.16,.821,.08,.055,.012,.04,0xa26556);
      b(.18,.825,-.27,.045,.018,.12,0x8f789a);break;
    case 'barber-chair':case 'chair':
      b(0,.13,0,1.25,.23,1.2,iron);b(0,.5,0,.23,.66,.23,steel);b(0,.91,0,1.2,.2,1.05,accent);b(0,1.49,.43,1.22,1.05,.18,accent);
      for(const x of [-.65,.65]){b(x,1.12,0,.12,.36,.72,steel);b(x,1.32,0,.2,.1,.83,rubber);}b(0,.53,-.68,.86,.09,.45,steel);b(0,1.98,.43,.69,.22,.24,rubber);break;
    case 'work-light':case 'lamp':case 'light-stand':
      b(0,.13,0,1.05,.18,.86,iron);b(0,1.2,0,.12,2.2,.12,steel);b(0,2.22,0,1.02,.56,.38,accent);b(0,2.22,-.21,.83,.4,.04,0xffe6a6);break;
    case 'traffic-cone':case 'cone':
      b(0,.08,0,.92,.13,.92,rubber);b(0,.26,0,.56,.32,.56,0xc77739);b(0,.52,0,.38,.2,.38,paper);b(0,.75,0,.25,.29,.25,0xc77739);break;
    case 'barricade':case 'barrier':case 'cordon':
      for(const x of [-1.25,1.25]){b(x,.1,0,.65,.14,.9,iron);b(x,.61,0,.13,1.1,.13,steel);}b(0,.98,0,2.92,.44,.18,paper);
      for(let i=0;i<5;i++)b(-1.11+i*.55,.98,-.11,.28,.43,.025,accent,-.25);b(0,.41,0,2.55,.14,.14,steel);break;
    case 'camera':
      for(const x of [-.49,.49])b(x,.61,0,.11,1.18,.13,steel,x*.26);b(0,.62,.46,.1,1.2,.11,steel);b(0,1.43,0,.91,.66,.67,iron);
      b(0,1.41,-.48,.55,.45,.41,rubber);b(0,1.41,-.71,.33,.31,.05,0x87b4ba);b(-.24,1.93,0,.39,.42,.22,iron);b(.24,1.93,0,.39,.42,.22,iron);break;
    case 'clapper':
      table(1.55,.9,.65);b(0,.94,0,1.2,.51,.09,ink);for(let i=0;i<4;i++)b(-.43+i*.29,1.25,0,.17,.14,.1,i%2?ink:paper);b(0,.98,-.052,.92,.045,.02,paper);break;
    case 'screen':
      for(const x of [-2.1,2.1])b(x,1.53,0,.14,3.05,.14,iron);b(0,2.1,0,4.5,2.55,.12,paper);b(0,2.1,-.075,4.17,2.24,.03,0x718782);
      if(variant==='abandoned'){b(0,2.1,-.095,4.18,2.25,.03,ink);b(0,2.1,-.12,2.8,.12,.025,paper,.55);b(0,2.1,-.14,2.8,.12,.025,paper,-.55);break;}
      b(-.9,1.65,-.1,1.2,.7,.025,ink);b(.7,1.43,-.11,1.65,.33,.025,variant==='messy'?0xa47659:accent);moving.push([0,2.85,-.115,4,.08,.03,0xb7c5ad]);motion='screen';break;
    case 'sale-board':case 'auction-board':case 'noticeboard':case 'missionboard':case 'mission-board':case 'sign':board();break;
    case 'inspection-mark':
      b(0,.045,0,1.25,.03,.12,accent);b(-.59,.046,.28,.11,.03,.62,accent);b(.59,.046,.28,.11,.03,.62,accent);break;
    case 'stretcher':
      for(const x of [-.5,.5])for(const z of [-.87,.87]){b(x,.22,z,.23,.31,.23,rubber);b(x,.55,z,.09,.57,.09,steel);}
      b(0,.88,0,1.13,.14,2.42,steel);b(0,1,0,.98,.17,2.14,0x708b80);b(0,1.12,-.72,.71,.1,.43,paper);
      for(const x of [-.56,.56])b(x,1.14,0,.06,.07,2.5,steel);b(0,1.11,.2,.96,.03,.13,accent);break;
    case 'phone':
      b(0,.16,0,1.03,.21,.83,iron);b(0,1.02,0,.23,1.66,.22,steel);b(0,1.65,0,.86,.98,.48,accent);b(0,1.72,-.26,.61,.61,.03,steel);
      b(-.23,1.73,-.32,.15,.61,.14,rubber);b(.13,1.9,-.29,.27,.13,.04,0x9db8a0);for(let i=0;i<6;i++)b(.07+(i%2)*.13,1.69-Math.floor(i/2)*.12,-.3,.07,.055,.04,ink);break;
    case 'report':
      table(1.3,.85,.8);b(0,.9,0,.87,.04,.64,paper);for(let i=0;i<4;i++)b(-.07,.925,-.2+i*.12,.56,.015,.025,ink);b(.44,.93,.12,.055,.035,.43,accent);break;
    case 'radio':case 'pager':
      table(1.15,.8,.76);b(0,1.01,0,.8,.38,.44,ink);b(-.2,1.03,-.25,.28,.21,.025,0xa7b99d);b(.21,1.04,-.26,.18,.18,.04,iron);
      if(kind==='radio')b(.26,1.5,.06,.035,.66,.035,steel);break;
    case 'queue-mark':
      for(const z of [-.5,.5])b(0,.032,z,1.1,.025,.09,paper);b(0,.04,0,.4,.025,.21,accent);break;
    case 'food-window':
      table(2.6,1.1);b(0,1.18,0,2.1,.32,.83,accent);b(-.58,1.39,-.04,.48,.06,.44,paper);b(-.57,1.46,-.04,.34,.08,.29,0xa97946);b(.52,1.47,.08,.5,.27,.47,steel);b(.52,1.63,.08,.55,.08,.52,iron);break;
    case 'cash-tin':
      table(1.3,.88,.84);b(0,1.04,0,.93,.28,.64,accent);b(0,1.19,0,.84,.045,.55,steel);for(const x of [-.23,.2])b(x,1.23,0,.3,.04,.39,paper);break;
    case 'appraisal-bench':
      table(2.1,1.35);b(0,1.34,0,1.22,.63,.85,iron);b(0,1.69,0,1.31,.16,.92,steel);for(const x of [-.45,-.15,.15,.45])b(x,1.83,.03,.16,.19,.56,accent);b(.77,1.15,.24,.31,.04,.63,paper);break;
    case 'key-board':case 'estate-keys':case 'keytray':
      table(1.7,1,.89);b(0,1.5,.24,1.45,1.1,.13,wood);for(const x of [-.42,0,.42]){b(x,1.72,.12,.19,.19,.07,brass);b(x+.04,1.48,.12,.09,.35,.08,steel);}b(0,1,-.2,.83,.04,.36,paper);break;
    case 'seat-cover':
      b(0,1.63,.48,1.28,.12,.69,accent);b(0,1.71,.56,1.23,.06,.46,paper);for(const x of [-.42,0,.42])b(x,1.75,.56,.06,.025,.45,accent);break;
    case 'miniature-table':
      table(3.3,2.3,.82);b(0,.93,0,3.1,.12,2.1,0x748b79);b(0,1.005,0,2.94,.03,.29,0x495054);b(0,1.01,0,.3,.03,1.95,0x495054);
      for(let i=0;i<8;i++){const x=(i%4-1.5)*.7,z=i<4?-.66:.66,h=.22+(i%3)*.17;b(x,1.02+h/2,z,.44,h,.45,i%2?0xae7c63:0xc4b18b);b(x,1.04+h,z,.5,.09,.51,ink);}
      if(variant!=='pristine'){b(.62,1.12,.12,.49,.17,.41,accent);if(variant==='awning')b(.62,1.33,.15,.57,.06,.59,paper);if(variant==='gate')b(.62,1.4,.12,.09,.51,.09,wood);}break;
    case 'miniature-ramp':case 'miniature-awning':case 'miniature-gate':
      table(1.1,.8,.73);b(0,.86,0,.81,.11,.62,paper);b(0,1,0,.6,.2,.43,accent);if(kind==='miniature-awning')b(0,1.25,0,.76,.06,.65,accent);if(kind==='miniature-gate')for(const x of [-.32,.32])b(x,1.14,0,.08,.51,.09,wood);break;
    case 'bonnet-grill':
      for(const x of [-.86,.86])for(const z of [-.65,.65])b(x,.29,z,.26,.54,.39,rubber);b(0,.64,0,1.84,.45,1.78,accent);b(0,.91,0,1.49,.12,1.44,iron);
      for(let i=0;i<8;i++)b(-.63+i*.18,.99,0,.055,.06,1.39,steel);b(0,1.67,.78,1.83,1.39,.1,accent);b(0,1.67,.715,1.54,1.1,.035,iron);
      for(let i=0;i<4;i++)b(-.47+i*.32,1.06,-.15,.21,.08,.5,variant==='spoiled'?0xc8c5ad:0x996335);break;
    case 'harvest-bin':
      b(0,.31,0,1.18,.58,1.02,wood);for(let i=0;i<9;i++)b((i%3-1)*.3,.65+Math.floor(i/3)*.035,(Math.floor(i/3)-1)*.26,.27,.26,.26,i%3?0xa4a052:0xb75c39);break;
    case 'produce':b(0,.2,0,.35,.35,.35,0xb75c39);b(0,.4,0,.13,.08,.14,0x6e8d54);motion='produce';break;
    case 'crown':
      b(0,.31,0,.78,.58,.73,0xd5c79b);b(0,.66,0,.39,.22,.33,0x6e8d54);b(0,.73,0,.79,.14,.79,brass);for(const x of [-.3,0,.3])b(x,.9,-.3,.13,.29,.13,brass);break;
    case 'pallet':case 'crate':
      for(const x of [-.68,0,.68])b(x,.13,0,.19,.23,1.55,wood);for(const z of [-.61,-.3,0,.3,.61])b(0,.29,z,1.7,.12,.19,wood);
      b(0,.81,0,1.35,.91,1.14,accent);b(.43,1.23,.26,.39,.16,.51,steel);for(const x of [-.49,.49])b(x,.83,0,.095,1.01,1.21,iron);motion='pallet';break;
    case 'reverse-bay':case 'parking-bay':
      for(const x of [-1.9,1.9])b(x,.032,0,.12,.018,6.1,paper);b(0,.033,2.95,3.9,.02,.12,paper);b(0,.035,-1,1.3,.02,.13,accent);break;
    case 'saw-machine':
      for(const x of [-1.3,1.3])for(const z of [-.66,.66])b(x,.58,z,.18,1.15,.18,iron);b(0,1.18,0,3.1,.18,1.65,steel);b(.15,1.43,0,1.25,.61,.2,rubber);
      for(let i=0;i<7;i++)moving.push([-.45+i*.2,1.57+(i%2)*.12,0,.15,.33,.23,steel]);b(1.16,1.58,.2,.64,.69,.66,accent);b(-.3,1.32,.5,2.25,.16,.42,wood);motion='saw';break;
    case 'saw-control':
      b(0,.17,0,.9,.24,.74,iron);b(0,.8,0,.17,1.2,.17,steel);b(0,1.34,0,.74,.61,.48,accent);b(0,1.43,-.28,.25,.24,.08,red);b(0,1.15,-.26,.48,.13,.04,paper);break;
    case 'ram':
      b(0,.9,0,.97,.9,1.6,0xd9d0b7);b(0,1.13,-.94,.59,.64,.61,0x8b7760);for(const x of [-.33,.33])for(const z of [-.53,.53])b(x,.32,z,.17,.6,.19,0x5a5144);
      for(const x of [-.46,.46]){b(x,1.37,-.87,.3,.45,.37,brass);b(x,1.1,-1.01,.2,.22,.24,brass);}b(0,1.53,-.64,.54,.08,.12,accent);motion='ram';break;
    case 'stock-gate':case 'allotment-gate':
      for(const x of [-1.5,1.5])b(x,.86,0,.22,1.7,.22,wood);pivot[0]=-1.5;
      for(const y of [.55,1.17])moving.push([1.5,y,0,2.85,.14,.14,steel]);for(const x of [-.96,0,.96])moving.push([x+1.5,.84,0,.1,.9,.1,steel]);motion='gate';break;
    case 'barrel':
      b(0,.66,0,.94,1.24,.94,accent);for(const y of [.25,.98])b(0,y,0,1,.09,1,iron);b(0,1.31,0,.88,.07,.88,0x718f94);b(.27,1.39,.18,.18,.12,.18,steel);break;
    case 'picnic-seat':
      table(2.8,1.18,.88);for(const z of [-1.04,1.04]){b(0,.53,z,2.83,.13,.4,wood);for(const x of [-1.05,1.05])b(x,.27,z,.13,.53,.14,iron);}
      b(-.59,1.01,-.06,.65,.06,.56,paper);b(-.57,1.09,-.06,.41,.12,.31,0xb7925b);break;
    case 'thermos':b(0,.3,0,.3,.55,.3,accent);b(0,.61,0,.32,.1,.32,steel);b(.48,.12,0,.23,.2,.24,paper);break;
    case 'utility-cabinet':
      b(0,.17,0,1.54,.24,1.04,iron);b(0,1.15,0,1.25,1.8,.82,accent);b(0,1.17,-.44,1.09,1.62,.05,steel);for(let i=0;i<6;i++)b(0,1.78-i*.13,-.48,.76,.035,.03,ink);
      b(.35,.77,-.49,.07,.27,.08,brass);b(-.16,.64,-.48,.38,.29,.025,0xd5ac55);break;
    case 'fen-bell':
      for(const x of [-.72,.72])b(x,1.24,0,.16,2.48,.16,wood);b(0,2.49,0,1.68,.17,.19,wood);
      pivot[1]=2.49;moving.push([0,-.55,0,.14,.78,.14,iron],[0,-.97,0,.68,.51,.65,brass],[0,-1.24,0,.91,.12,.84,brass],[0,-1.41,0,.11,.27,.11,steel]);motion='bell';break;
    case 'listen-marker':case 'orbit-marker':
      b(0,.04,0,1.2,.05,1.2,wood);b(0,.08,0,.93,.04,.93,accent);b(0,.11,0,.12,.03,.74,paper);b(0,.11,0,.74,.03,.12,paper);motion='pulse';break;
    case 'duel-marker':
      b(0,.04,0,.06,.035,4.8,paper);for(const z of [-2.5,2.5])b(0,.18,z,.21,.31,.2,wood);b(.72,.075,0,.93,.08,1.1,accent);break;
    case 'pistol':
      b(0,.16,0,.2,.18,.64,iron);b(0,.095,.18,.19,.16,.26,wood);b(0,.275,-.24,.1,.05,.06,steel);break;
    case 'space-sled':
      for(const x of [-.72,.72])b(x,.16,0,.15,.19,2.4,steel);b(0,.4,0,1.65,.35,1.95,paper);b(-.36,.79,-.34,.48,.57,.59,accent);b(.36,.79,-.34,.49,.57,.59,steel);b(0,.79,.45,1.19,.53,.55,paper);b(0,1.1,.45,.8,.12,.42,0x9cb5b7);break;
    case 'telescope':
      for(const x of [-.63,.63])b(x,.69,0,.11,1.35,.13,steel,x*.32);b(0,.69,.57,.11,1.35,.11,steel);b(0,1.36,0,.37,.42,.38,iron);b(0,1.68,0,.59,.52,1.65,paper);b(0,1.68,-.88,.63,.58,.16,iron);b(0,1.68,-.98,.44,.4,.04,0xa2c6c8);break;
    // ── Long events ─────────────────────────────────────────────────────────
    case 'generator':{
      const wrecked=variant==='wrecked';
      for(const x of [-.75,.75])b(x,.13,0,.2,.22,1.2,iron);b(0,.62,0,1.75,.8,1.18,wrecked?0x4b4a46:accent,wrecked?.12:0);
      b(0,1.08,0,1.6,.12,1.05,iron);b(-.5,1.24,.18,.42,.22,.42,steel);b(.38,.66,-.6,.62,.42,.04,rubber);
      // Load dial: a needle swings with the number of boards drawing power; tripped rigs show a red flag.
      b(.38,.66,-.63,.5,.05,.02,paper);moving.push([0,0,0,.05,.3,.025,variant==='tripped'?red:paper]);pivot[0]=.38;pivot[1]=.55;pivot[2]=-.64;
      b(-.55,.74,-.61,.18,.3,.06,red);if(variant==='running')b(-.15,1.35,0,.7,.08,.5,0x5a5e5f);
      if(wrecked){b(.3,1.25,.2,.5,.3,.4,0x2b2b2a,.6);b(-.4,.5,-.62,.4,.08,.03,0x1f1f1f);}
      motion='dial';break;}
    case 'cold-room':{
      const lit=variant==='lit';
      b(0,1.15,0,2.3,2.3,1.6,0xb9bdb6);b(0,1.15,-.81,2.1,2.1,.04,0xa6aca5);b(.62,1.2,-.84,.08,.5,.06,steel);
      b(0,2.34,0,2.4,.12,1.7,iron);b(-.75,2.05,-.83,.42,.24,.03,lit?0xd8e2e4:0x50585a);
      // Stenciled spare marking, legible from the court.
      b(-.55,.7,-.84,.6,.22,.02,red);b(-.55,.7,-.85,.5,.08,.02,paper);
      if(lit){b(-.35,1.15,-.86,.7,1.5,.03,0x3b4446);for(let i=0;i<3;i++)b(-.35,.6+i*.42,-.9,.62,.06,.12,0x8d7b62);}break;}
    case 'repair-table':{
      const lit=variant==='lit',cut=variant==='cut';
      table(2,1.1,.9);b(-.45,1.06,0,.55,.24,.38,0x4b5156);b(-.45,1.22,-.05,.12,.2,.12,steel);b(.4,.99,.1,.8,.04,.55,0x6f6a8a);
      b(.75,1.55,.35,.06,1.25,.06,steel);b(.75,2.12,.15,.36,.14,.36,lit?0xf2e3b8:0x545758);if(cut)b(0,1.4,.45,1.4,.6,.03,0x5f5f5f);break;}
    case 'meal-table':{
      table(2.8,1.2,.88);for(const z of [-1.02,1.02]){b(0,.5,z,2.8,.12,.38,wood);for(const x of [-1.05,1.05])b(x,.25,z,.12,.5,.12,iron);}
      if(variant==='lit'){for(const x of [-.8,0,.8])b(x,1.0,0,.32,.05,.32,paper);b(0,1.05,.25,.25,.14,.25,0x9a5b3d);}
      if(variant==='cut')b(0,.97,0,2.2,.04,.9,0x6a6e70);break;}
    case 'notice-light':{
      board();b(1.15,1.2,.1,.08,2.4,.08,steel);b(1.15,2.42,-.05,.5,.24,.32,iron);
      b(1.15,2.36,-.22,.4,.12,.03,variant==='lit'?0xf7e8c0:0x4a4d4e);if(variant==='cut')b(0,1.66,-.13,1.6,.06,.02,red,.35);break;}
    case 'string-lights':
      for(const x of [-7,7])b(x,1.6,0,.08,3.2,.08,iron);
      for(let i=0;i<13;i++){const x=-6+i,y=3.05-Math.sin(i/12*Math.PI)*.35;b(x,y,0,.95,.025,.025,rubber);b(x,y-.12,0,.12,.14,.12,variant==='lit'?0xf6e7bd:0x5c5e5c);}break;
    case 'cable-cover':
      b(0,.04,0,.55,.07,2.2,0x3c3f3c);for(const z of [-.8,-.3,.2,.7])b(0,.085,z,.45,.02,.12,0xc77739);break;
    case 'rotation-card':case 'lease-plate':
      for(const x of [-.4,.4])b(x,.7,0,.08,1.4,.08,wood);
      b(0,1.45,0,1.1,.75,.05,kind==='lease-plate'?0x3c3f46:paper);
      if(kind==='lease-plate'){b(0,1.5,-.03,.85,.12,.02,0x9aa0a6);b(0,1.32,-.03,.6,.08,.02,0x9aa0a6);}
      else for(let i=0;i<4;i++)b(-.12,1.68-i*.14,-.03,.7,.04,.02,rubber);break;
    case 'folding-chair':chair(variant);break;
    case 'table-place':{
      // One place at a banquet table: the chair, and the setting laid in front of it ("chair|setting|bare" when no cloth is on).
      const [seat='',laid='',bare='']=variant.split('|');chair(seat);if(laid)setting(laid,-.63,bare?.74:.76);break;}
    case 'folding-table':{
      // Two hired trestles end to end; the join shows until the good cloth goes over both.
      const top=0xb9ac90,linen=variant==='sponsored'?0x3a3d48:0xebe3d0;
      if(variant==='folded'){for(const z of [-.06,.06]){b(0,.47,z,1.72,.86,.045,top);b(0,.47,z*1.5,1.5,.05,.02,iron);}b(0,.6,0,.08,.9,.2,rubber);break;}
      for(const x of [-.86,.86]){b(x,.72,0,1.7,.04,.9,top);for(const lx of [-.7,.7])for(const z of [-.36,.36])b(x+lx,.36,z,.045,.7,.045,iron);b(x,.2,0,1.3,.03,.03,iron);}
      if(variant==='bare'){b(0,.745,0,.02,.012,.9,rubber);break;}
      b(0,.75,0,3.56,.02,1.04,linen);for(const z of [-.52,.52])b(0,.6,z,3.56,.3,.015,linen);for(const x of [-1.78,1.78])b(x,.6,0,.015,.3,1.04,linen);
      // Sponsored linen carries a pale band and a woven card; the approved evening carries a printed tent card.
      if(variant==='sponsored'){for(const z of [-.53,.53])b(0,.5,z,3.56,.035,.01,0xcfc8b8);b(0,.62,-.535,.36,.14,.01,0xcfc8b8);b(0,.62,-.54,.22,.04,.005,0x3a3d48);}
      if(variant==='small'){b(0,.82,0,.2,.12,.02,paper);b(0,.82,.012,.14,.02,.005,rubber);}
      break;}
    case 'supper-counter':{
      // A hired trestle counter: Coulter's hampers, covered dishes, and the plates stacked at the server's end.
      table(1.8,.62,.88);b(0,.6,-.33,1.8,.5,.02,0xebe3d0);
      const hamper=0x7a5a3c,spilled=variant==='spilled';
      b(-.5,1.08,.05,.5,.3,.4,hamper);b(-.5,1.24,.05,.52,.04,.42,0x5f452f);
      for(let i=0;i<6;i++)b(.62,.97+i*.025,.08,.26,.02,.26,0xf1ece0);
      if(!spilled){b(.15,1.03,-.05,.42,.16,.32,steel);b(.15,1.13,-.05,.3,.05,.22,steel);b(.15,1.17,-.05,.06,.03,.06,iron);}
      if(variant==='docket'){b(-.5,1.12,-.155,.16,.22,.01,paper);for(let i=0;i<3;i++)b(-.5,1.18-i*.05,-.162,.11,.012,.005,rubber);}
      if(spilled){
        b(.55,.2,-.75,.5,.3,.4,hamper,.55);b(.42,.08,-1,.3,.14,.22,steel,1.2);
        b(.15,.03,-.72,.38,.04,.26,0x8e5236);b(.7,.03,-.55,.22,.04,.18,0x6e8d54);b(-.1,.025,-.95,.26,.03,.2,0xe0d6b8);b(.3,.02,-1.15,.16,.02,.12,0x8e5236);
      }
      break;}
    case 'event-envelope':
      // The office envelope: cream stock, with Sabine Merrit's monogram pressed into the flap.
      b(0,.008,0,.24,.012,.13,0xe8dcc2);b(0,.016,-.02,.24,.004,.07,0xd9cbae);b(0,.019,-.01,.04,.004,.04,0x6a3c46);
      if(variant==='held'){b(0,.022,0,.03,.016,.135,rubber);for(let i=0;i<3;i++)b(.22,.006+i*.008,0,.16,.007,.07,0x9a9a84);}
      break;
    case 'hours-ledger':
      // Esther's hours book: cloth-bound, ruled in columns, in her own hand.
      if(variant==='open'){for(const x of [-.13,.13]){b(x,.012,0,.25,.02,.32,paper);for(let i=0;i<7;i++)b(x,.024,-.12+i*.04,.2,.003,.008,rubber);}b(0,.02,0,.012,.024,.32,0x4a3f52);}
      else{b(0,.02,0,.25,.04,.32,0x4a3f52);b(0,.042,0,.2,.004,.27,0x5a4f62);b(.08,.041,0,.03,.006,.3,paper);}
      break;
    case 'table-notice':{
      // A board on an easel beside the counter: hand-written by the staff, printed by a sponsor, or turned to postponed.
      for(const x of [-.32,.32])b(x,.55,.06,.05,1.1,.05,wood);b(0,.5,.22,.05,1,.05,wood);
      b(0,.95,0,.78,.56,.03,variant==='sponsor'?0x3a3d48:paper);
      if(variant==='staff')for(let i=0;i<5;i++)b(-.04+(i%2)*.06,1.13-i*.08,-.02,.5-(i%3)*.08,.018,.005,i%2?0x5a4a6a:rubber);
      if(variant==='sponsor'){b(0,1.08,-.02,.56,.05,.005,0xcfc8b8);b(0,.98,-.02,.42,.025,.005,0xcfc8b8);b(0,.84,-.02,.12,.12,.005,0xcfc8b8);}
      if(variant==='interrupted'){for(let i=0;i<3;i++)b(0,1.1-i*.09,-.02,.5,.02,.005,rubber);b(0,.86,-.022,.7,.09,.005,red,.18);}
      break;}
    case 'place-setting':setting(variant);break;
    case 'banquet-tray':
      // Esther's test tray: two plates and a jug, carried level at the waist.
      b(0,1.02,0,.52,.025,.36,steel);b(-.13,1.045,.02,.2,.02,.2,0xf1ece0);b(.12,1.045,.04,.2,.02,.2,0xf1ece0);b(.02,1.12,-.11,.09,.16,.09,0xd7dcd8);break;
    case 'armchair':{
      // Tamsin's chair: upholstered, with one arm rebuilt in bare wood and screwed back on.
      const cloth=variant==='worn'?0x6f4f4f:0x8c5a5a;
      for(const x of [-.42,.42])for(const z of [-.34,.34])b(x,.12,z,.1,.24,.1,wood);
      b(0,.36,0,1.0,.24,.86,cloth);b(0,.52,.02,.86,.1,.76,variant==='worn'?0x7d5f5c:0xa06c66);
      if(variant==='patched')b(.18,.58,.08,.32,.02,.3,0x5d6b8a);
      b(0,.86,.38,1.0,.76,.18,cloth);b(-.47,.66,0,.14,.36,.8,cloth);b(.47,.66,0,.14,.36,.8,0x6e4a35);b(.47,.86,-.1,.16,.04,.22,steel);
      if(variant==='worn'){b(-.2,.9,.28,.3,.22,.02,0x4a3936);b(.3,.36,-.44,.25,.12,.02,0x4a3936);}break;}
    case 'standard-lamp':
      b(0,.04,0,.5,.08,.5,iron);b(0,.9,0,.06,1.7,.06,steel);b(0,1.82,0,.56,.36,.56,variant==='on'?0xf3dfb4:0xcdbf9e);
      if(variant==='off'){b(.3,.03,.2,.5,.03,.04,rubber);b(.58,.04,.2,.08,.06,.12,iron);}break;
    case 'bundle':{
      const hurt=variant.endsWith('-worn');
      if(variant.startsWith('sewing')){
        b(0,.37,0,1.1,.06,.6,wood);for(const x of [-.48,.48])b(x,.18,0,.06,.36,.5,iron);
        const body=hurt?0x6b6f6e:0xd8d2c2;b(-.05,.55,0,.62,.3,.3,body);b(.18,.78,0,.26,.18,.26,body);b(-.32,.62,0,.06,.16,.2,iron);b(.42,.45,.1,.16,.12,.16,red);
        if(hurt){b(0,.6,-.16,.4,.03,.02,rubber);b(-.1,.7,.16,.04,.3,.04,rubber);}
      }else{
        b(-.3,.28,0,.7,.5,.6,0x7b6a8a);for(const z of [-.2,.2])b(-.3,.28,z,.72,.06,.06,0xd8c9a8);
        b(.38,.2,0,.56,.4,.5,wood);b(.38,.44,0,.5,.08,.44,steel);b(.36,.58,0,.22,.2,.18,iron);b(.5,.6,0,.06,.1,.04,0xc77739);
        if(hurt){b(.38,.25,-.26,.5,.03,.03,rubber);b(-.3,.5,.31,.4,.03,.02,0x4a3936);}
      }break;}
    case 'handcart':
      for(const z of [-.4,.4])b(.3,.22,z,.42,.42,.08,rubber);
      b(0,.34,0,1.2,.06,.8,steel);b(-.62,.85,0,.06,1.1,.06,steel);b(-.62,1.4,0,.06,.06,.8,rubber);break;
    case 'tarp':
      b(0,.08,0,5.2,.14,1.8,wood);b(0,.75,0,5,1.2,1.6,0x4f5a4a);for(const x of [-2.4,0,2.4])b(x,.5,-.82,.04,.9,.03,rubber);
      if(variant==='labeled')b(-1.5,.9,-.83,.62,.32,.02,paper);break;
    case 'chalk-layout':{
      const chalk=0xe8e4d8;for(const [x,z,w,d] of [[0,-.9,7,.07],[0,.9,7,.07],[-3.5,0,.07,1.8],[3.5,0,.07,1.8]] as const)b(x,.02,z,w,.012,d,chalk);
      b(-3.15,.02,.35,.07,.012,.5,chalk);b(-2.8,.02,.35,.07,.012,.5,chalk);b(-2.98,.02,.12,.4,.012,.07,chalk);
      b(-2.98,.02,variant==='a'?.38:.6,.4,.012,.07,chalk);if(variant==='b')b(-2.98,.02,.36,.4,.012,.07,chalk);break;}
    case 'spare-unit':
      if(variant==='cart'){for(const x of [-.5,.5])b(x,.18,0,.08,.32,.32,rubber);b(0,.4,0,1.3,.1,.9,steel);b(-.75,.9,0,.06,1.1,.06,steel);}
      b(0,variant==='cart'?.95:.55,0,1.1,.9,.8,0xb5b9b2);b(-.2,variant==='cart'?1.0:.6,-.41,.62,.24,.02,red);b(-.2,variant==='cart'?1.0:.6,-.42,.52,.08,.02,paper);
      b(.35,variant==='cart'?1.2:.8,-.41,.18,.18,.03,iron);break;
    case 'stop-board':{
      for(const x of [-.95,.95])b(x,1.1,0,.12,2.2,.12,iron);b(0,1.75,0,2.1,1.2,.1,variant==='operator_contract'?0x2e4a6b:paper);
      const lines=variant==='old'?6:variant==='limited_public_route'?4:variant==='community_lifts'?3:5;
      for(let i=0;i<lines;i++)b(-.15,2.15-i*.15,-.06,1.4,.05,.02,variant==='operator_contract'?paper:iron);
      if(variant==='old'||variant==='ordered')b(.75,1.45,-.07,.3,.3,.02,accent);if(variant==='community_lifts')b(.6,1.3,-.07,.55,.35,.02,0x9a6b4c);break;}
    case 'stop-sign':
      b(0,1.2,0,.1,2.4,.1,steel);b(0,2.35,0,.7,.7,.06,accent);b(0,2.35,-.04,.5,.12,.02,paper);b(0,.06,0,.5,.1,.5,iron);break;
    case 'stop-pad':
      b(0,.025,0,4.2,.02,2,0x6e706c);for(const x of [-1.8,1.8])b(x,.04,0,.1,.02,1.9,paper);b(0,.045,-.85,3.5,.02,.1,accent);break;
    case 'farebox':
      b(0,.35,0,.42,.7,.36,0x3f4446);b(0,.72,0,.46,.1,.4,steel);b(0,.6,-.19,.16,.04,.02,paper);break;
    case 'lost-counter':{
      // A covered pop-up counter: canvas roof on four poles, a lettered header, a hand bell and the fee ledger.
      b(0,.93,0,4.2,.1,.9,wood);b(0,.46,-.4,4.2,.9,.06,0x6b5444);b(0,.46,.4,4.2,.9,.04,0x5d4a3c);
      for(const x of [-2.02,2.02])for(const z of [-.42,.42])b(x,1.3,z,.08,2.6,.08,steel);
      b(0,2.62,0,4.5,.08,1.5,accent);b(0,2.5,-.74,4.5,.2,.03,accent);
      b(0,2.2,-.45,2.6,.36,.04,paper);for(let i=0;i<9;i++)b(-1.05+i*.26,2.2,-.475,.16,.18,.01,rubber);
      b(-1.8,1.03,-.1,.18,.1,.18,steel);b(-1.8,1.12,-.1,.13,.08,.13,steel);b(-1.8,1.2,-.1,.04,.1,.04,iron);
      b(1.85,.99,-.05,.42,.03,.32,paper);b(1.85,1.005,-.05,.3,.006,.02,rubber);b(1.7,1.0,-.18,.03,.02,.2,rubber);
      if(variant==='closed'){b(0,1.58,-.46,4.1,1.15,.04,0x7d7f7c);for(let i=0;i<6;i++)b(0,1.1+i*.19,-.485,4.05,.025,.01,rubber);}
      break;}
    case 'return-shelf':{
      const bays=[-1.575,-.525,.525,1.575];
      for(const x of [-2.1,-1.05,0,1.05,2.1])b(x,.65,0,.07,1.3,.6,wood);
      for(const y of [.42,1.0])b(0,y,0,4.27,.05,.6,wood);b(0,.65,.29,4.27,1.3,.03,0x6b5444);
      for(const x of bays)b(x,.93,-.31,.34,.09,.015,paper);
      if(variant==='numbered')bays.forEach((x,i)=>{b(x,.6,-.31,.22,.22,.015,paper);for(let j=0;j<=i;j++)b(x-.06+j*.04,.6,-.32,.02,.12,.01,rubber);});
      if(variant==='sold'){b(0,.75,-.31,.62,.3,.015,paper);for(let i=0;i<3;i++)b(0,.82-i*.07,-.32,.48,.02,.01,rubber);}
      break;}
    case 'held-bay':{
      b(0,.07,0,2.6,.1,2.2,wood);for(const x of [-1,0,1])b(x,.13,0,.12,.02,2.1,0x6b5444);
      for(const x of [-1.3,1.3])for(const z of [-1.1,1.1])b(x,.55,z,.09,1.1,.09,steel);
      for(const z of [-1.1,1.1])b(0,.95,z,2.6,.035,.035,red);for(const x of [-1.3,1.3])b(x,.95,0,.035,.035,2.2,red);
      b(0,1.18,-1.12,.8,.32,.02,paper);b(0,1.2,-1.135,.5,.07,.01,rubber);
      if(variant==='estate'){b(0,.78,-1.13,1.1,.2,.02,paper);b(0,.78,-1.145,.8,.05,.01,rubber);}
      break;}
    case 'lost-stock':
      b(0,.08,0,1.5,.12,1.1,wood);b(-.4,.43,.15,.55,.58,.5,0x9c8f7a);b(-.4,.73,.15,.5,.02,.45,0x7d725f);
      b(.32,.36,.22,.5,.44,.42,0x8b8f8c);b(.32,.6,.22,.3,.04,.22,iron);b(-.38,.26,-.33,.6,.24,.3,0xb3a68c);
      b(.36,.24,-.28,.34,.2,.22,steel);b(.36,.25,-.395,.24,.09,.01,paper);break;
    case 'dealer-cart':
      for(const x of [-.72,.72])for(const z of [-.48,.48])b(x,.15,z,.26,.26,.1,rubber);
      b(0,.32,0,1.8,.07,1.1,steel);for(const z of [-.53,.53])b(0,.42,z,1.8,.14,.04,iron);
      b(-.95,.82,0,.06,1.0,.06,iron);b(-.95,1.32,0,.06,.06,1.0,rubber);
      if(variant==='loaded'){b(-.4,.62,-.25,.62,.52,.48,0x9c8f7a);b(-.42,.56,.27,.58,.42,.44,0x8b8f8c);b(-.38,.98,-.2,.44,.3,.36,0xb3a68c);}
      break;
    case 'claim-table':
      table(2.2,1,.9);b(-.6,.975,.05,.42,.02,.3,paper);b(.6,.975,.05,.42,.02,.3,paper);
      b(-.45,.99,.05,.03,.02,.22,rubber);b(.75,.99,.05,.03,.02,.22,rubber);if(variant==='card')b(0,.975,-.25,.26,.02,.17,0xd8cdb6);break;
    case 'intake-board':
      for(const x of [-.85,.85])b(x,.95,0,.1,1.9,.1,wood);b(0,1.5,0,1.9,1.1,.08,iron);
      for(let i=0;i<3;i++){b(-.55+i*.55,1.55,-.05,.42,.62,.02,paper);for(let j=0;j<4;j++)b(-.55+i*.55,1.75-j*.12,-.065,.3,.025,.01,rubber);}break;
    case 'parcel':{
      // Three recognizable parcels: a grey player with its catch-fitted handle, a hand-labelled tape, a canvas tool roll, a repainted sign.
      const worn=variant.endsWith('-worn'),item=variant.replace('-worn','');
      if(item==='cassette'||item==='player'){
        b(0,.12,0,.46,.24,.15,worn?0x55585a:0x7c8082);b(0,.15,-.077,.22,.1,.01,0x2a2d2f);if(item==='cassette')b(0,.15,-.083,.14,.035,.006,paper);
        b(0,.28,0,.32,.04,.05,steel);for(const x of [-.15,.15])b(x,.255,0,.04,.05,.04,steel);
        b(.17,.06,-.078,.09,.06,.006,paper);b(-.15,.05,-.078,.08,.04,.006,iron);if(worn)b(.06,.2,-.08,.2,.018,.006,rubber,.5);
      }else if(item==='tape'){
        b(0,.022,0,.2,.04,.13,0x2a2d2f);b(0,.045,0,.15,.008,.075,paper);b(-.03,.05,0,.08,.004,.012,red);
      }else if(item==='tools'){
        b(0,.11,0,.74,.22,.22,worn?0x6d6450:0x8a7d5c);for(const x of [-.22,.22])b(x,.11,0,.06,.232,.232,0x5b4632);
        b(.4,.13,0,.08,.07,.14,steel);b(.4,.06,0,.08,.04,.1,steel);b(-.05,.11,-.116,.12,.08,.006,paper);
      }else{
        b(0,.47,0,.66,.92,.05,worn?0x34476c:0x3f5c94);b(.3,.07,0,.06,.12,.052,red);
        for(let i=0;i<3;i++)b(-.04,.72-i*.17,-.028,.46-i*.08,.05,.006,paper);b(0,.95,0,.2,.04,.06,steel);if(worn)b(-.1,.4,-.03,.3,.02,.006,rubber,.6);
      }break;}
    case 'shelf-outline':{
      const chalk=0xe8e4d8;for(const z of [-.17,.17])b(0,.004,z,.56,.006,.025,chalk);for(const x of [-.28,.28])b(x,.004,0,.025,.006,.34,chalk);break;}
    case 'intake-shelf':
      for(const x of [-.45,.45])b(x,.55,0,.05,1.1,.36,wood);for(const y of [.3,.75])b(0,y,0,.95,.04,.36,wood);
      b(0,1.02,-.17,.5,.14,.015,paper);b(0,1.02,-.18,.36,.04,.01,rubber);b(.1,.82,0,.3,.12,.22,0x9c8f7a);break;
    case 'bus-bay':{
      // Authored world-aligned (heading 0): the kerb runs along x, the pavement is at -z, the carriageway at +z.
      b(-5.3,1.3,-1,.1,2.6,.1,steel);b(-5.3,2.45,-1,.06,.62,.52,paper);b(-5.34,2.66,-1,.02,.14,.52,red);b(-5.3,1.55,-1,.05,.55,.36,rubber);
      for(const x of [6.4,2.4,-1.6,-5.6]){b(x,.015,-.25,.85,.012,.42,iron);for(let i=0;i<3;i++)b(x-.25+i*.25,.022,-.25,.06,.01,.36,rubber);}
      for(let i=0;i<6;i++)b(-4.5+i*.95,.012,.9,.5,.008,.55,paper);
      for(let i=0;i<8;i++)b(-7.4+i*2.1,.012,2.5,1.2,.008,.12,paper);break;}
    case 'street-marker':
      b(0,.04,0,.36,.08,.36,rubber);
      if(variant==='upright'){b(0,.58,0,.16,1.02,.16,paper);for(const y of [.66,.9])b(0,y,0,.17,.1,.17,red);}
      else{b(.56,.1,0,1.02,.16,.16,paper);for(const x of [.72,.95])b(x,.1,0,.1,.17,.17,red);b(.35,.012,.24,.75,.008,.2,rubber);}break;
    case 'cleaning-cart':
      for(const x of [-.36,.36])for(const z of [-.45,.45])b(x,.12,z,.08,.24,.24,rubber);b(0,.32,0,.72,.08,1.2,iron);
      for(const z of [-.3,.28]){b(0,.76,z,.62,.82,.5,0x58654a);b(0,1.2,z,.66,.06,.54,rubber);}b(0,.82,-.56,.4,.12,.01,paper);
      for(const x of [-.3,.3])b(x,.78,.62,.05,.9,.05,steel);b(0,1.2,.62,.66,.06,.06,steel);
      b(.4,.95,.42,.05,1.5,.05,wood);b(.4,.2,.42,.36,.12,.12,0x3b3530);b(-.42,.62,.5,.05,.7,.05,steel);b(-.42,.26,.62,.32,.04,.26,iron);break;
    case 'lay-by':
      for(const z of [-1.25,1.25])b(0,.014,z,6.4,.008,.1,paper);for(const x of [-3.2,3.2])b(x,.014,0,.1,.008,2.6,paper);
      b(0,.016,0,1.6,.008,.34,accent);b(-2.25,.016,0,.55,.008,.55,paper);b(-2.25,.018,0,.3,.008,.08,rubber);break;
    case 'wheel-marks':{
      // Two L-shaped chalk brackets at the kerb-side wheels; the faint variant has been half scrubbed.
      const faint=variant.endsWith('-faint'),van=variant.startsWith('van'),col=faint?0xb9b5aa:0xe8e4d8,t=faint?.04:.06;
      const side=van?1.2:1,axle=van?1.78:1.2;
      for(const z of [-axle,axle]){b(side,.012,z,t,.008,.7,col);b(side-.25,.012,z-.35,.5,.008,t,col);b(side-.25,.012,z+.35,.5,.008,t,col);}break;}
    case 'chalk-car':{
      const [slot,q]=variant.split('-'),van=slot==='van',w=van?2.3:1.9,l=van?5.05:3.8;
      const col=q==='form'?accent:0xe8e4d8,dashed=q==='unknown';
      const line=(x:number,z:number,lw:number,ld:number)=>{
        if(!dashed){b(x,.012,z,lw,.008,ld,col);return;}
        const along=ld>lw,len=along?ld:lw,n=Math.max(2,Math.round(len/.6));
        for(let i=0;i<n;i+=2){const o=-len/2+(i+.5)*len/n;b(along?x:x+o,.012,along?z+o:z,along?lw:len/n,.008,along?len/n:ld,col);}
      };
      line(-w/2,0,.07,l);line(w/2,0,.07,l);line(0,-l/2,w,.07);line(0,l/2,w,.07);
      b(0,.012,-l/2+.4,.9,.008,.07,col);b(0,.012,-l/2+.25,.07,.008,.3,col);
      if(q==='approximate'){b(0,.012,-.1,.55,.008,.06,col);b(0,.012,.12,.55,.008,.06,col);}
      if(q==='unknown'){b(0,.025,0,.75,.03,.52,red);for(const z of [-.12,.08])b(0,.045,z,.5,.01,.06,paper);}
      if(q==='form'){b(0,.025,0,.8,.03,.44,paper);b(0,.045,0,.55,.01,.08,accent);}break;}
    case 'claim-cone':{
      if(variant==='card'){for(const x of [-.28,.28])b(x,.22,0,.05,.44,.05,steel);b(0,.42,0,.66,.42,.05,paper);b(0,.42,-.03,.5,.08,.01,red);b(0,.3,-.03,.4,.04,.01,rubber);break;}
      if(variant==='stack'){b(0,.08,0,.92,.13,.92,rubber);b(0,.48,0,.56,.76,.56,0xc77739);b(0,.66,0,.5,.12,.5,paper);b(0,.95,0,.25,.22,.25,0xc77739);break;}
      b(0,.08,0,.92,.13,.92,rubber);b(0,.26,0,.56,.32,.56,0xc77739);b(0,.52,0,.38,.2,.38,paper);b(0,.75,0,.25,.29,.25,0xc77739);
      const card=variant==='unknown'?red:variant==='reported'?0xd8cdb6:paper;
      b(0,1.02,0,.03,.3,.03,steel);b(0,1.22,0,.46,.28,.03,card);b(0,1.25,-.02,.32,.04,.01,variant==='unknown'?paper:rubber);b(0,1.17,-.02,.24,.03,.01,variant==='unknown'?paper:rubber);break;}
    case 'account-board':{
      for(const x of [-1.05,1.05])b(x,.95,0,.12,1.9,.12,wood);b(0,1.6,0,2.3,1.35,.1,0x2c2f33);
      b(-.72,2.14,-.06,.6,.1,.01,paper);b(0,2.14,-.06,.6,.1,.01,0xd8cdb6);b(.72,2.14,-.06,.6,.1,.01,red);
      for(const x of [-.35,.35]){b(x-.25,1.55,-.06,.04,.42,.01,0xe8e4d8);b(x+.25,1.55,-.06,.04,.42,.01,0xe8e4d8);b(x,1.76,-.06,.54,.04,.01,0xe8e4d8);b(x,1.34,-.06,.54,.04,.01,0xe8e4d8);}
      if(variant==='orla'||variant==='both'){b(-.52,1.5,-.075,.95,.9,.01,0xece6d6);for(let i=0;i<4;i++)b(-.55,1.78-i*.17,-.085,.7,.03,.01,rubber);}
      if(variant==='galen'||variant==='both'){b(.52,1.5,-.075,.95,.9,.01,0xe4dcc6);for(let i=0;i<4;i++)b(.5,1.78-i*.17,-.085,.7,.03,.01,rubber);}break;}
    case 'stop-line':
      b(0,.014,0,.16,.008,2.7,paper);for(let i=0;i<4;i++)b(.75,.014,-.75+i*.5,.35,.008,.3,paper);break;
    case 'claims-desk':
      table(1.9,.85,.9);b(0,.5,-.4,1.9,.75,.04,accent);for(let i=0;i<3;i++)b(-.45+i*.45,.62,-.43,.3,.07,.01,paper);
      b(-.5,.99,.05,.42,.04,.3,paper);b(-.5,1.02,.05,.3,.01,.2,rubber);b(.25,1.0,.1,.14,.1,.14,rubber);b(.25,1.07,.1,.1,.06,.1,accent);
      b(.6,.98,0,.36,.05,.28,iron);b(.95,1.4,.25,.06,1.7,.06,steel);b(.95,2.18,.25,.72,.4,.04,accent);b(.95,2.2,.22,.5,.07,.01,paper);break;
    case 'scene-sketch':
      b(0,0,0,.32,.02,.42,wood);b(0,.015,0,.28,.01,.36,paper);b(0,.022,-.06,.18,.004,.02,rubber);b(-.04,.022,.05,.08,.004,.12,rubber);b(.06,.022,.08,.1,.004,.02,red);b(0,.025,-.19,.12,.02,.04,steel);break;
    case 'bumper-planter':
      for(const x of [-.72,.72])b(x,.1,0,.3,.2,.3,0x8c5a46);b(-.48,.33,0,.92,.24,.42,0x5c6066);b(.5,.335,0,.88,.24,.42,0x5c6066,.05);
      b(0,.46,0,1.78,.04,.34,0x4a3a2e);
      for(const [x,h,c] of [[-.62,.3,0x5f7d4a],[-.2,.22,0x6b8a52],[.24,.38,0x5f7d4a],[.68,.26,0x6b8a52]] as const)b(x,.48+h/2,0,.22,h,.2,c);
      b(.24,.9,0,.12,.1,.12,red);b(-.62,.82,0,.1,.08,.1,paper);b(.68,.8,0,.1,.08,.1,red);
      b(1.25,.15,.3,.3,.28,.18,steel);b(1.48,.22,.3,.24,.04,.05,steel);break;
    case 'claims-notice':{
      if(variant==='tag'){b(0,.5,0,.06,1,.06,steel);b(0,1.0,0,.42,.28,.03,paper);b(0,1.04,-.02,.3,.04,.01,red);b(0,.95,-.02,.24,.03,.01,rubber);break;}
      b(0,.8,0,.1,1.6,.1,steel);
      const face=variant==='polished'?0xf2efe8:variant==='unknown'?0xd8cdb6:paper;
      b(0,1.55,0,.96,.7,.06,variant==='polished'?rubber:wood);b(0,1.55,-.035,.88,.62,.01,face);
      if(variant==='polished'){b(0,1.78,-.045,.88,.12,.01,accent);for(let i=0;i<2;i++)b(0,1.56-i*.13,-.045,.66,.05,.01,rubber);}
      else{for(let i=0;i<4;i++)b(-.05,1.74-i*.12,-.045,.66,.03,.01,rubber);}
      if(variant==='public')b(0,1.32,-.045,.5,.07,.01,red);
      if(variant==='incomplete')b(0,1.55,-.05,.9,.08,.01,red,.55);break;}
    case 'photo-stand':{
      // Ellis on the east slips: a framed print on an easel. 'small' is the same print on a stand-back, for a table or a pair of hands.
      const frame=0x4a3a2e,print=0xbdb6a4,jacket=0x2f3440,face=0xb88f72;
      if(variant==='small'){b(0,.22,0,.38,.46,.04,frame);b(0,.23,-.022,.3,.36,.01,print);b(0,.17,-.03,.15,.17,.006,jacket);b(0,.3,-.03,.07,.075,.006,face);b(0,.11,.09,.05,.22,.04,frame);break;}
      for(const x of [-.32,.32])b(x,.78,-.06,.06,1.56,.06,wood,x>0?-.06:.06);b(0,.76,.3,.06,1.5,.06,wood);b(0,.92,-.1,.82,.05,.12,wood);
      b(0,1.38,-.08,.72,.92,.06,frame);b(0,1.39,-.115,.58,.76,.01,print);b(.17,1.56,-.121,.18,.24,.005,0x8f9aa0);
      b(0,1.26,-.122,.28,.34,.006,jacket);b(-.07,1.33,-.124,.1,.09,.004,0x1f2226);b(0,1.5,-.122,.13,.14,.006,face);
      if(variant==='display'){b(0,.66,-.09,.7,.34,.03,paper);[accent,steel,wood].forEach((c,i)=>b(-.22+i*.22,.66,-.11,.16,.09,.01,c));b(0,1.86,-.1,.24,.1,.05,0xeee4cc);}
      break;}
    case 'memorial-chair':{
      // Ellis's own folding chair, weathered wood; his donkey jacket over it, or hung on a length of quay rail.
      const seat=0x7a5c45,leg=0x5e4636,jacket=0x2f3440;
      const coat=(y:number,z:number)=>{b(0,y,z,.58,.66,.12,jacket);b(0,y+.27,z,.6,.12,.15,0x1f2226);for(const x of [-.31,.31])b(x,y-.12,z-.02,.11,.46,.12,jacket);b(-.31,y-.22,z-.085,.09,.07,.01,0xd9d4c8);};
      if(variant==='rail'){for(const x of [-.75,.75])b(x,.55,0,.08,1.1,.08,iron);b(0,1.1,0,1.6,.06,.06,iron);b(0,.62,0,1.6,.04,.04,iron);coat(.78,.05);break;}
      if(variant==='folded'){b(0,.55,0,.5,1.1,.07,seat,.1);b(0,.6,.045,.44,.8,.035,leg,.1);break;}
      for(const x of [-.22,.22])for(const z of [-.2,.2])b(x,.22,z,.05,.44,.05,leg);b(0,.46,0,.5,.06,.48,seat);b(0,.8,.22,.5,.56,.05,seat);
      for(const y of [.62,.96])b(0,y,.25,.46,.05,.02,leg);
      if(variant==='coat'){coat(.86,.27);b(0,.5,-.02,.5,.04,.4,jacket);}
      break;}
    case 'envelope-board':{
      // Lenora's board: envelopes, spare ribbon and the handwritten route. What is signed and agreed gets pinned on as it happens.
      const card=0xf2ead6,cream=0xeee4cc;
      const lines=(x:number,y:number,w:number,n:number)=>{for(let i=0;i<n;i++)b(x,y-i*.065,-.09,w,.018,.005,rubber);};
      for(const x of [-.98,.98])b(x,.95,0,.12,1.9,.13,wood);b(0,1.62,0,2.1,1.22,.12,0x8e6e52);b(0,2.25,0,2.2,.06,.16,wood);
      for(const x of [-.78,-.36]){b(x,1.24,-.07,.36,.24,.02,paper);b(x,1.3,-.085,.3,.025,.005,0xc9bc98);}
      for(const x of [.86,.94])b(x,1.55,-.07,.05,.72,.01,cream);b(.9,1.93,-.08,.18,.08,.03,cream);
      b(-.45,1.9,-.075,.62,.34,.01,card);lines(-.45,2.0,.48,4);
      if(variant==='returned'){for(const a of [.45,-.45])b(-.45,1.9,-.087,.7,.035,.005,red,a);b(.25,1.5,-.075,.5,.36,.01,card);lines(.25,1.62,.38,5);break;}
      if(variant!=='plain'){b(.12,2.08,-.076,.92,.12,.01,cream);b(.12,2.08,-.086,.72,.045,.005,0x2c2f33);}
      if(variant!=='plain'&&variant!=='ribbon'){b(.42,1.45,-.075,.44,.52,.01,card);lines(.42,1.62,.32,4);b(.42,1.28,-.086,.3,.03,.005,rubber,.3);}
      if(variant==='terms-quiet'){
        // A calendar page with one date circled: the last callout.
        b(-.36,1.45,-.076,.5,.44,.01,paper);for(let i=0;i<3;i++)b(-.36,1.55-i*.1,-.086,.44,.012,.004,rubber);for(let i=0;i<4;i++)b(-.54+i*.12,1.45,-.086,.012,.3,.004,rubber);
        for(const [x,y,w,h] of [[-.06,1.42,.12,.016],[-.06,1.31,.12,.016],[-.12,1.365,.016,.11],[0,1.365,.016,.11]] as const)b(x,y,-.09,w,h,.006,red);
      }
      if(variant==='terms-independent'){b(-.36,1.45,-.076,.5,.44,.01,card);lines(-.36,1.6,.38,5);b(-.18,1.3,-.086,.1,.06,.005,accent);}
      if(variant==='terms-sponsored'){b(-.36,1.45,-.076,.5,.2,.01,0x2c2f33);b(-.36,1.45,-.086,.4,.05,.005,paper);b(-.36,1.3,-.076,.5,.1,.01,red);}
      break;}
    case 'chair-stack':{
      // Garin's good chairs: padded, each with a small Hookline plate. Folded flat on a dolly once they are off the plan.
      const pad=0x3a3d48;
      if(variant==='folded'){
        for(const x of [-.5,.5])for(const z of [-.45,.45])b(x,.08,z,.14,.14,.14,rubber);b(0,.17,0,1.3,.05,1.1,steel);b(-.68,.7,0,.05,1.0,.05,steel);
        for(let i=0;i<5;i++){b(0,.24+i*.07,0,1.1,.06,.52,pad);b(.5,.24+i*.07,0,.06,.065,.5,steel);}break;
      }
      for(const x of [-.23,.23])for(const z of [-.21,.21])b(x,.24,z,.05,.48,.05,steel);
      for(let i=0;i<5;i++){const y=i*.08,z=i*.05;b(0,.48+y,z,.52,.08,.5,pad);b(0,.86+y,.25+z,.52,.6,.07,pad);b(0,.98+y,.21+z,.18,.07,.01,steel);}
      break;}
    case 'sponsor-banner':
      // HOOKLINE MARINE on two poles: charcoal cloth, ivory letters, a red hem.
      for(const x of [-1.85,1.85])b(x,1.2,0,.1,2.4,.1,steel);b(0,1.95,0,3.6,.74,.05,0x2c2f33);b(0,1.62,-.03,3.5,.06,.01,red);
      for(let i=0;i<15;i++)if(i!==8)b(-1.33+i*.19,2.0,-.032,.12,.3,.01,paper);break;
    case 'wash-bucket':
      b(0,.006,0,1.2,.004,.9,0x4a4f52);b(0,.19,0,.36,.36,.36,0x7c8082);b(0,.38,0,.4,.04,.4,steel);b(0,.36,0,.3,.01,.3,0xc9cdd0);
      b(.1,.41,-.06,.15,.08,.1,0xc77739);b(0,.5,0,.4,.025,.025,steel);break;
    case 'car-ribbon':{
      // Cream ribbon on each mirror and down the bonnet of a procession car. 'faded' is the one left knotted round a bollard.
      const cream=variant==='faded'?0xcdc5b2:0xeee4cc;
      if(variant==='faded'){b(0,.45,0,.3,.9,.3,iron);b(0,.92,0,.36,.06,.36,iron);b(0,.66,0,.33,.07,.33,cream);b(.08,.46,-.16,.05,.34,.01,cream,.18);b(.17,.48,-.16,.05,.28,.01,cream,-.12);break;}
      for(const s of [-1,1]){b(s*1.13,1.0,-.95,.16,.12,.07,cream);b(s*1.13,.84,-.93,.05,.26,.02,cream,s*.2);}
      b(0,.94,-1.8,.12,.012,1.4,cream);b(0,.96,-2.45,.24,.08,.08,cream);break;}
    case 'trestle-table':{
      // One long trestle at the quay edge, laid for everyone who came. 'sponsored' is Hookline's linen.
      const cloth=0xece6d6,sponsored=variant==='sponsored';
      b(0,.76,0,8.4,.06,.92,wood);for(const x of [-3.7,-1.25,1.25,3.7]){for(const z of [-.32,.32])b(x,.37,z,.08,.74,.08,wood);b(x,.2,0,.06,.06,.64,wood);}
      b(0,.795,0,8.5,.012,1.02,cloth);for(const z of [-.5,.5])b(0,.72,z,8.5,.15,.012,cloth);
      if(sponsored){b(0,.803,0,8.3,.006,.32,0x2c2f33);for(const z of [-.508,.508])b(0,.72,z,8.5,.03,.006,red);}
      for(let i=0;i<7;i++){const x=-3.6+i*1.2;b(x,.81,-.24,.26,.02,.26,0xf4f1ea);b(x+.2,.85,-.14,.07,.1,.07,paper);}
      for(const x of [-2.4,0,2.4]){b(x,.83,.16,.56,.05,.3,sponsored?steel:0xd8cdb6);b(x-.1,.88,.16,.18,.06,.14,0x9a5b3d);b(x+.14,.875,.16,.16,.05,.12,0x6e8d54);}
      break;}
    case 'harbor-lamp':
      // A cast harbor-board lamp: the plate on the post says whose it is, whatever Basil says.
      b(0,.14,0,.52,.28,.52,iron);b(0,.34,0,.36,.14,.36,iron);b(0,2.1,0,.15,3.6,.15,iron);b(0,3.92,0,.5,.07,.5,iron);
      b(0,4.17,0,.4,.44,.4,variant==='off'?0x5c5e5c:0xf3dfb4);for(const [x,z] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]] as const)b(x,4.17,z,.05,.46,.05,iron);
      b(0,4.43,0,.54,.08,.54,iron);b(0,4.52,0,.14,.12,.14,iron);b(0,1.62,-.085,.16,.1,.01,paper);b(0,1.62,-.092,.09,.035,.005,rubber);break;
    case 'lease-placard':{
      // Basil's lease placard on a post. 'amended' strikes PERMANENT and adds the rota; 'corrected' is the honest notice.
      b(0,.8,0,.1,1.6,.1,steel);b(0,1.75,0,1.16,.8,.06,wood);b(0,1.75,-.035,1.06,.7,.01,paper);
      if(variant==='corrected'){b(0,1.75,-.045,1.0,.64,.01,0xf2efe8);b(0,1.98,-.05,.86,.08,.01,rubber);for(let i=0;i<5;i++)b(-.06,1.85-i*.1,-.05,.76,.025,.008,rubber);break;}
      b(0,1.98,-.045,.96,.14,.01,accent);b(0,1.98,-.052,.7,.05,.006,paper);for(let i=0;i<3;i++)b(-.04,1.79-i*.11,-.045,.8,.035,.01,rubber);
      if(variant==='amended'){b(0,1.98,-.058,1.0,.035,.006,red,.12);b(0,1.5,-.05,.96,.2,.01,0xece6d6);for(let i=0;i<2;i++)b(-.05,1.54-i*.07,-.058,.72,.02,.005,rubber);}
      break;}
    case 'sales-desk':{
      // Basil's folding desk: clipboard, cash tin, a stand-up card. 'claims' lays every card and the open tin out to be counted.
      table(1.4,.7,.78);b(0,.45,.33,1.36,.5,.02,accent);b(-.2,.47,.345,.6,.12,.006,paper);
      b(-.42,.86,-.02,.3,.02,.4,0xd8cdb6);b(-.42,.88,-.18,.11,.03,.05,steel);
      if(variant==='claims'){
        for(const x of [-.12,.08,.28])b(x,.855,.16,.16,.008,.11,paper);b(.08,.86,.16,.12,.004,.03,red);b(.28,.86,.16,.12,.004,.03,red);
        b(.38,.9,-.1,.32,.12,.22,steel);b(.38,1.03,-.22,.32,.2,.02,steel,.25);b(.38,.97,-.1,.26,.02,.17,0x8a9a7a);
      }else{b(.36,.9,-.05,.32,.12,.22,accent);b(.36,.97,-.05,.3,.02,.2,steel);b(.05,.96,.15,.3,.2,.02,paper,.15);}
      break;}
    case 'pitch-mark':{
      // A painted bay: three solid sides and a dashed front edge to the walkway. 'numbered' adds the stencilled number.
      const paint=variant==='faded'?0xbdb8ab:0xe8e4d8;
      b(0,.012,-1.7,3.2,.008,.08,paint);for(const x of [-1.6,1.6])b(x,.012,0,.08,.008,3.4,paint);
      for(let i=0;i<4;i++)b(-1.2+i*.8,.012,1.7,.42,.008,.08,paint);
      if(variant==='numbered')b(0,.013,1.05,.42,.008,.56,paint);break;}
    case 'pitch-line':
      // Basil's painted boundary across the walkway: the ferry queue stands on it twice a day.
      b(0,.012,0,.1,.008,5,red);for(let i=0;i<4;i++)b(.22,.012,-1.8+i*1.2,.2,.008,.5,red);break;
    case 'pitch-board':{
      // A numbered plywood pitch board on two legs. Digits are painted seven-segment strokes.
      const face=0xece6d6,s=.24,t=.06;
      const digit=(n:number,x:number,y:number,z:number,color:number)=>{
        const on:Record<number,string>={1:'bc',2:'abged',3:'abgcd'},seg=on[n]??'';
        if(seg.includes('a'))b(x,y+2*s,z,s,t,.01,color);if(seg.includes('g'))b(x,y+s,z,s,t,.01,color);if(seg.includes('d'))b(x,y,z,s,t,.01,color);
        if(seg.includes('b'))b(x+s/2,y+1.5*s,z,t,s,.01,color);if(seg.includes('c'))b(x+s/2,y+.5*s,z,t,s,.01,color);
        if(seg.includes('e'))b(x-s/2,y+.5*s,z,t,s,.01,color);if(seg.includes('f'))b(x-s/2,y+1.5*s,z,t,s,.01,color);};
      if(variant==='stack'){for(let i=0;i<3;i++)b(0,.06+i*.06,0,.9,.05,1.1,i===2?face:wood);b(0,.1,.6,.9,.2,.08,wood);break;}
      if(variant==='down'){b(0,.55,.05,.9,1.1,.05,wood,0);b(0,.04,-.25,.9,.08,.5,iron);break;}
      for(const x of [-.38,.38])b(x,.7,.04,.07,1.4,.07,wood);b(0,1.05,0,.92,.92,.05,wood);
      if(variant==='turned'){b(0,1.05,-.03,.84,.84,.01,0xd8cdb6);b(0,1.32,-.04,.7,.12,.006,rubber);for(let i=0;i<3;i++)b(-.05,1.1-i*.12,-.04,.6,.03,.005,rubber);break;}
      if(variant==='gilt'){b(0,1.05,-.04,.96,.96,.02,0x2c2f33);b(0,1.33,-.052,.7,.1,.006,paper);for(let i=0;i<3;i++)b(0,1.12-i*.1,-.052,.6,.025,.005,0xd8cdb6);b(0,.62,-.052,.96,.04,.006,red);break;}
      b(0,1.05,-.03,.84,.84,.01,face);
      const n=variant.startsWith('n3')?3:variant==='n1'?1:2;
      if(variant==='n3-two'){digit(3,0,.78,-.04,0xc9c2b2);b(0,1.02,-.045,.42,.56,.006,0xf4f1ea);digit(2,0,.8,-.05,rubber);}
      else digit(n,0,.8,-.04,rubber);
      if(variant==='n1')b(0,1.4,-.045,.84,.1,.006,accent);
      if(variant==='rota'){b(.3,.82,-.05,.26,.32,.006,paper);for(let i=0;i<4;i++)b(.3,.94-i*.07,-.056,.2,.015,.004,rubber);}
      break;}
    case 'workbench':{
      // Iona's portable bench: vise at one end, a radio mid-repair, tools on the rail. 'worn' carries the dent it got.
      table(1.4,.7,.85);b(0,.32,0,1.3,.05,.6,wood);b(-.55,.99,-.18,.24,.2,.2,iron);b(-.55,1.02,-.32,.05,.05,.3,steel);
      b(.28,.96,.04,.36,.2,.24,0x6b5444);b(.28,.96,-.085,.24,.13,.01,0xd8cdb6);b(.4,1.09,.1,.02,.12,.02,steel);
      for(const x of [-.1,.02,.14])b(x,.93,.25,.03,.02,.16,x>0?steel:iron);
      if(variant==='worn'){b(.05,.925,-.05,.8,.01,.035,rubber,.45);b(-.3,.91,.18,.25,.03,.2,0x5f5f5f);}break;}
    case 'hand-trolley':{
      // A two-wheeled sack truck. 'wobbly' is Basil's, with a wheel on backwards; 'loaded' carries a crate.
      for(const x of [-.22,.22])b(x,.62,0,.05,1.24,.05,steel);b(0,.04,-.13,.52,.03,.26,steel);b(0,1.24,0,.5,.05,.05,rubber);b(0,.75,.02,.44,.03,.03,steel);
      b(-.29,.15,.1,.07,.3,.3,rubber,variant==='wobbly'?.55:0);b(.29,.15,.1,.07,.3,.3,rubber);
      if(variant==='loaded')b(0,.38,-.06,.42,.42,.3,0x9c8f7a);break;}
    case 'coffee-cart':
      // Teodor's coffee cart: urn, cups, an awning with a red hem, and a push handle.
      for(const x of [-.55,.55])b(x,.2,.3,.08,.4,.4,rubber);b(0,.72,0,1.3,.72,.72,0x7b5a44);b(0,.73,-.365,1.1,.5,.01,0xd8cdb6);b(0,1.1,0,1.36,.05,.78,wood);
      b(-.36,1.34,0,.3,.42,.3,steel);b(-.36,1.57,0,.2,.06,.2,iron);b(-.2,1.25,-.12,.08,.04,.04,iron);b(.26,1.2,.05,.32,.14,.26,paper);
      for(const x of [-.63,.63])b(x,1.62,-.32,.04,1.04,.04,steel);b(0,2.15,-.08,1.46,.05,.92,paper);b(0,2.08,-.54,1.46,.12,.02,red);
      b(.86,.98,0,.06,.06,.66,steel);for(const z of [-.3,.3])b(.76,.98,z,.2,.04,.04,steel);break;
    case 'grinding-barrow':
      // Hester's knife-grinder's barrow: one big wheel, a grindstone on its axle, treadle, toolbox and two handles.
      b(0,.36,.62,.08,.72,.72,rubber);b(0,.36,.62,.1,.2,.2,steel);b(0,.76,0,.72,.08,1.36,wood);
      b(0,1.08,.14,.14,.52,.52,0x9a9690);b(0,1.08,.14,.2,.08,.08,iron);b(0,1.36,.14,.34,.03,.24,iron);
      for(const x of [-.32,.32])b(x,.4,-.42,.06,.8,.06,wood);for(const x of [-.26,.26])b(x,.86,-.98,.05,.05,.62,wood);
      b(0,.2,-.18,.42,.04,.26,iron);b(.24,.88,-.36,.22,.12,.34,0x6b5444);b(-.22,.86,-.4,.12,.1,.2,steel);break;
    case 'gilt-board':
      // Gilt's fee board: charcoal face, ivory lettering, a red hem. No ownership implied, it says so.
      for(const x of [-.62,.62])b(x,.9,0,.08,1.8,.08,steel);b(0,1.55,0,1.42,.92,.06,0x2c2f33);
      b(0,1.88,-.035,1.2,.12,.01,paper);for(let i=0;i<4;i++)b(-.05,1.68-i*.11,-.035,1.0,.035,.01,0xd8cdb6);b(0,1.12,-.035,1.42,.04,.01,red);break;
    case 'drill-board':{
      // LE11's assembly board: a green running-figure sign, a roster with four tick boxes, the drill lamp on its post,
      // and whatever card is clipped under it. Variant: lamp|ticks|state.
      const [lamp,ticksText,state]=variant.split('|'),ticks=Number(ticksText)||0,white=0xf1ece0;
      for(const x of [-.58,.58]){b(x,1.08,0,.07,2.16,.07,steel);b(x,.03,0,.12,.06,.62,iron);}
      b(0,1.94,-.01,1.1,.34,.04,0x2e6a37);
      b(-.4,1.93,-.034,.045,.17,.004,white);b(-.4,2.04,-.034,.06,.06,.004,white);b(-.35,1.96,-.034,.09,.035,.004,white,-.55);
      b(-.45,1.86,-.034,.09,.035,.004,white,.7);b(-.36,1.86,-.034,.08,.035,.004,white,-.7);
      for(let i=0;i<2;i++)b(.12,1.99-i*.1,-.034,.62,.04,.004,white);
      b(0,1.32,-.01,1.1,.72,.03,white);b(0,1.62,-.028,.9,.05,.004,0x2f2c33);
      for(let i=0;i<4;i++){
        const y=1.48-i*.14;b(-.12,y,-.028,.6,.025,.004,0x5d6165);b(.38,y,-.028,.09,.09,.004,0x2f2c33);b(.38,y,-.031,.07,.07,.004,white);
        if(i<ticks){b(.365,y-.012,-.035,.045,.016,.004,red,-.8);b(.398,y+.008,-.035,.085,.016,.004,red,.95);}
      }
      b(-.58,2.26,-.02,.2,.18,.16,0x2b2d30);b(-.58,2.26,-.103,.15,.12,.01,lamp==='lit'?0xfff1d6:0x7d8388);
      if(lamp==='lit')b(-.58,2.26,-.11,.19,.16,.006,0xfff7e8);
      if(state==='signed'||state==='corrected'){b(0,.86,-.03,.5,.22,.006,paper);b(-.05,.9,-.034,.36,.02,.003,rubber);b(.06,.82,-.034,.24,.03,.003,rubber,.15);}
      if(state==='corrected'){b(0,.86,-.037,.56,.025,.003,red,.35);b(0,.55,-.03,.6,.28,.006,white);b(0,.65,-.034,.4,.03,.003,red);for(let i=0;i<3;i++)b(0,.59-i*.06,-.034,.46,.015,.003,rubber);}
      if(state==='clean'){b(0,.8,-.03,.56,.32,.006,0xf7f5ef);b(0,.92,-.034,.46,.06,.003,0x2f2c33);for(let i=0;i<2;i++)b(0,.82-i*.06,-.034,.36,.015,.003,0x5d6165);}
      if(state==='half')b(.52,1.02,-.045,.03,.16,.03,rubber,.4);
      break;}
    case 'tool-case':{
      // Crew cases and promoter stock. Fronts face local -z; a luggage tag hangs from the handle when tagged.
      const [what,tag]=variant.split('|');
      const corners=(w:number,h:number,d:number)=>{for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){b(x,.03,z,.07,.06,.07,steel);b(x,h-.03,z,.07,.06,.07,steel);}
        b(0,h*.62,-d/2-.003,w,.025,.012,steel);b(0,h*.62,d/2+.003,w,.025,.012,steel);};
      let top=0,front=0;
      if(what==='kit'){
        // Nev's grey case: red tape where the grip split, a meter rebuilt twice inside.
        b(0,.19,0,.62,.36,.42,0x6f7377);b(0,.375,0,.6,.015,.4,0x5d6165);corners(.62,.38,.42);
        for(const x of [-.18,.18])b(x,.24,-.215,.07,.05,.02,steel);
        b(0,.42,0,.22,.035,.05,rubber);for(const x of [-.12,.12])b(x,.4,0,.03,.05,.05,steel);b(0,.42,0,.08,.045,.06,red);top=.44;front=-.21;
      }else if(what==='trunk'){
        b(0,.22,0,.8,.36,.5,0x2b2d30);b(0,.405,0,.82,.03,.52,steel);corners(.8,.42,.5);
        for(const x of [-.3,.3])b(x,.035,.18,.09,.07,.09,rubber);for(const x of [-.25,.25])b(x,.3,-.255,.12,.04,.02,steel);
        b(0,.18,-.255,.26,.1,.008,paper);b(0,.18,-.26,.18,.02,.004,rubber);top=.42;front=-.25;
      }else if(what==='machine'){
        // Lidia's tall case: a sewing machine under a fabric cover with a stitched seam.
        b(0,.05,0,.5,.1,.42,0x3a3036);b(0,.47,0,.46,.74,.38,0x5e3d4a);b(0,.85,0,.48,.04,.4,0x4c3140);
        for(const y of [.12,.82])b(0,y,-.193,.42,.006,.004,0xd8cdb6);b(0,.9,0,.2,.04,.05,rubber);top=.92;front=-.19;
      }else if(what==='lamp'){
        // FOLLOW SPOT 2: a long barrel on a yoke, the touring stencil on its flank.
        b(0,.05,0,.5,.1,.5,0x222428);for(const x of [-.2,.2])b(x,.3,0,.04,.42,.06,0x222428);
        b(0,.48,0,.3,.3,.86,0x222428);b(0,.48,-.435,.24,.24,.02,0x8b9196);b(0,.48,-.445,.16,.16,.01,0xd9dcd8);
        b(0,.66,.18,.12,.08,.34,0x2b2d30);b(.152,.48,.05,.004,.1,.46,paper);b(.156,.48,.05,.002,.025,.38,rubber);b(0,.48,.45,.12,.12,.06,iron);top=.7;front=-.15;
      }else if(what==='house'){
        b(0,.21,0,.9,.4,.55,0x3c4250);corners(.9,.42,.55);
        for(let i=0;i<5;i++)b(-.3+i*.15,.28,-.28,.1,.02,.01,0x24282f);b(.26,.14,-.282,.28,.08,.006,paper);b(.26,.14,-.286,.2,.02,.004,rubber);top=.42;front=-.275;
      }else if(what==='basic'){
        b(0,.15,0,.6,.28,.32,0x2f2c33);b(0,.3,0,.62,.03,.34,0x3d3a42);b(0,.36,0,.36,.04,.05,rubber);for(const x of [-.2,.2])b(x,.33,0,.03,.06,.05,steel);
        b(0,.15,-.163,.4,.07,.006,paper);b(0,.15,-.167,.3,.018,.004,rubber);top=.38;front=-.16;
      }else if(what==='signal'){
        // A tabletop lamp that reads DRILL in red on a pale face.
        b(0,.02,0,.3,.04,.16,rubber);b(0,.12,0,.26,.16,.12,0xd9d4c8);b(0,.12,-.062,.22,.1,.006,0xf1ece0);
        for(const x of [-.08,-.04,0,.04,.08])b(x,.12,-.066,.025,.06,.004,red);b(0,.21,0,.08,.02,.08,rubber);
      }
      if(tag==='tag'){b(.07,top-.07,front-.008,.008,.14,.008,red);b(.08,top-.19,front-.012,.12,.075,.006,paper,.22);b(.08,top-.19,front-.016,.08,.012,.003,rubber,.22);}
      break;}
    case 'case-rack':
      // A steel equipment rack against the wall: shelves at .06, .52 and 1.02, lipped, with a label on the end post.
      for(const x of [-.9,.9])for(const z of [-.26,.26])b(x,.75,z,.05,1.5,.05,steel);
      for(const y of [.04,.5,1])b(0,y,0,1.84,.04,.56,0x5d6165);for(const y of [.04,.5,1])for(const z of [-.27,.27])b(0,y+.035,z,1.84,.03,.02,steel);
      b(0,1.47,.27,1.84,.04,.02,steel);for(const x of [-.9,.9])b(x,.75,0,.02,.03,.5,steel);
      b(-.88,1.25,-.285,.16,.1,.006,paper);b(-.88,1.25,-.289,.11,.02,.004,rubber);break;
    case 'stage-door':{
      // An exterior door in the wall with a lit running-figure sign over it; the dock adds a landing and steps.
      const [which,extra]=variant.split('|'),dock=which==='dock',white=0xf1ece0;
      const leaf=which==='stage'?0x3a3340:which==='wardrobe'?0x4b4f55:which==='box'?0x5a4a52:0x484c52;
      const w=dock?1.8:1,base=dock?.62:0;
      b(0,base+1.09,.02,w+.18,2.18,.06,0x5d6165);b(0,base+1.05,-.02,w,2.1,.05,leaf);
      if(dock)for(let i=0;i<9;i++)b(0,base+.2+i*.22,-.048,w-.06,.02,.01,0x3d4146);
      else{b(0,base+1,-.06,w*.8,.05,.04,steel);for(const x of [-w*.42,w*.42])b(x,base+1,-.05,.05,.1,.04,steel);b(w*.38,base+1.35,-.05,.05,.12,.03,steel);}
      b(0,base+2.45,-.04,.42,.16,.06,0xd9d4c8);b(0,base+2.45,-.074,.36,.11,.006,0x2e6a37);
      b(-.08,base+2.45,-.079,.035,.08,.004,white);b(-.08,base+2.5,-.079,.04,.03,.004,white);b(-.04,base+2.43,-.079,.06,.02,.004,white,-.6);b(.07,base+2.45,-.079,.1,.025,.004,white);
      if(which==='stage'){
        // The stage-door plate, and the wall phone used to call the beat.
        b(0,2.25,-.05,.6,.08,.01,paper);b(0,2.25,-.056,.44,.02,.004,rubber);
        b(.92,1.38,-.07,.22,.32,.12,0x2b2d30);b(.92,1.43,-.135,.06,.2,.04,rubber);b(.92,1.52,-.13,.14,.05,.02,0x6f7377);b(.86,1.15,-.13,.012,.3,.012,rubber,.2);
      }
      if(which==='box'){b(0,2.25,-.05,.6,.08,.01,paper);b(0,2.25,-.056,.4,.02,.004,red);}
      if(dock){
        b(0,base/2,-.45,w+.4,base,.9,0x6b6e70);b(0,.2,-1.05,w*.6,.4,.3,0x6b6e70);b(0,base+.005,-.88,w+.4,.01,.04,0xe8e4d8);
        for(const x of [-(w/2+.15),w/2+.15]){b(x,base+.5,-.45,.05,1,.05,steel);b(x,base+.98,-.45,.05,.05,.9,steel);}
      }
      if(extra==='notice'){b(0,base+1.5,-.05,.36,.48,.006,white);b(0,base+1.68,-.054,.26,.05,.004,red);for(let i=0;i<4;i++)b(0,base+1.56-i*.07,-.054,.26,.018,.003,rubber);}
      break;}
    case 'equipment-lane':{
      const white=0xeeeae0;
      if(variant==='clean'){
        // Edgar's crisp white loading bay, LOADING stencilled at the tail end.
        for(const x of [-1.35,1.35])b(x,.012,0,.1,.008,6.2,white);b(0,.012,3.05,2.8,.008,.1,white);b(0,.012,-3.05,2.8,.008,.1,white);
        for(let i=0;i<7;i++)b(-.9+i*.3,.013,2.45,.16,.008,.34,white);break;}
      // His taped lane: red and white tape both sides, cones at the loading end, and the sign that names it.
      for(const x of [-1.35,1.35])for(let i=0;i<15;i++)b(x,.012,-2.94+i*.42,.07,.006,.4,i%2?white:red);
      for(let i=0;i<7;i++)b(-1.26+i*.42,.012,3.08,.4,.006,.07,i%2?white:red);
      for(const x of [-1.35,1.35]){b(x,.06,3.1,.36,.06,.36,rubber);b(x,.3,3.1,.2,.42,.2,0xc77739);b(x,.34,3.1,.22,.07,.22,white);}
      b(1.62,.42,2.5,.05,.84,.5,iron,.18);b(1.7,.62,2.5,.006,.3,.44,white);b(1.704,.68,2.5,.004,.05,.36,red);for(let i=0;i<2;i++)b(1.704,.58-i*.07,2.5,.004,.02,.3,rubber);
      break;}
    case 'route-paint':
      // A painted walking arrow on the paving: the drill route, kept clear.
      b(0,.011,.3,.16,.006,.7,0xe8e4d8);for(const [w,z] of [[.56,-.1],[.42,-.2],[.28,-.3],[.14,-.4]] as const)b(0,.011,z,w,.006,.1,0xe8e4d8);break;
    case 'station':{
      // LE11 workstations. Variant: which|state|lamp|loan.
      const [which,raw='',lamp='',loan='']=variant.split('|'),labels=raw.endsWith('-labels'),state=raw.replace('-labels','');
      if(which==='promoter'){
        // Edgar's stand: a tall touring case on castors with a KEST TOURING header, and a clamp for his lamp.
        b(0,.06,0,.66,.06,.46,rubber);for(const x of [-.26,.26])for(const z of [-.16,.16])b(x,.04,z,.08,.08,.08,steel);
        b(0,.6,0,.62,1,.42,0x222428);b(0,1.12,0,.64,.04,.44,steel);b(0,.95,-.215,.56,.14,.006,0x2f2c33);b(0,.95,-.219,.44,.04,.004,paper);
        for(const x of [-.31,.31])for(const y of [.12,1.08])b(x,y,-.21,.06,.06,.02,steel);
        if(state==='lamp'){b(0,1.18,0,.12,.08,.12,iron);for(const x of [-.18,.18])b(x,1.36,0,.04,.34,.06,0x222428);b(0,1.5,0,.28,.28,.8,0x222428);b(0,1.5,-.405,.22,.22,.02,0x8b9196);b(.142,1.5,.05,.004,.1,.42,paper);}
        else b(0,1.18,0,.18,.08,.12,iron);
        break;}
      if(which==='electrics'){
        // Nev's bench: pegboard tools, or the painted outlines where they hung; a bench lamp that can be switched on.
        table(1.6,.6,.9);b(0,.35,0,1.5,.04,.5,wood);b(0,1.48,.31,1.6,1,.04,0xb59f84);
        for(let r=0;r<5;r++)for(let k=0;k<9;k++)b(-.72+k*.18,1.1+r*.18,.288,.015,.015,.004,0x8b765f);
        const slots:[number,number,number,number,number][]=[[-.6,1.58,.06,.34,red],[-.45,1.58,.05,.3,0x2b2d30],[-.27,1.64,.2,.08,steel],[-.05,1.53,.08,.42,0x6f7377],[.16,1.66,.06,.26,red],[.35,1.56,.24,.16,0x3d4146],[.58,1.6,.05,.32,steel]];
        const kept=state==='full'?slots.length:state==='reduced'?3:0;
        slots.forEach(([x,y,w,h,color],i)=>{
          if(i<kept){b(x,y,.28,w,h,.02,color);return;}
          b(x,y+h/2,.287,w,.012,.004,0xf1ece0);b(x,y-h/2,.287,w,.012,.004,0xf1ece0);b(x-w/2,y,.287,.012,h,.004,0xf1ece0);b(x+w/2,y,.287,.012,h,.004,0xf1ece0);});
        if(labels){b(-.45,2.03,.285,.36,.07,.004,paper);b(-.45,2.03,.281,.26,.018,.003,rubber);b(.38,2.03,.285,.5,.07,.004,0x2f2c33);b(.38,2.03,.281,.4,.018,.003,paper);}
        if(state==='basic'||loan==='loan'){b(.18,1.11,0,.6,.28,.32,0x2f2c33);b(.18,1.27,0,.36,.04,.05,rubber);b(.18,1.11,-.163,.4,.07,.006,paper);b(.18,1.11,-.167,.3,.018,.004,rubber);}
        b(.66,.99,.12,.14,.03,.14,0x2b2d30);b(.66,1.18,.14,.025,.36,.025,0x2b2d30,.25);b(.6,1.38,.04,.025,.3,.025,0x2b2d30,-.9);b(.5,1.42,-.04,.16,.1,.16,0x2b2d30);
        if(lamp==='lit'){b(.5,1.365,-.04,.1,.01,.1,0xfff1d6);b(.42,.968,-.1,.46,.004,.36,0xf3ead8);}
        break;}
      // Lidia's wardrobe station: a sewing table, a garment rail behind, and her machine, a borrowed one, or nothing.
      table(1.2,.6,.78);
      for(const x of [-.6,.6])b(x,.9,.45,.04,1.8,.04,steel);b(0,1.78,.45,1.24,.03,.03,steel);
      [0x4a3f5c,0x6a5a7a,0x55524a,0x7a5a6a,0x3d4a3f].forEach((color,i)=>{const x=-.44+i*.22;b(x,1.74,.45,.02,.06,.02,steel);b(x,1.38,.45,.18,.66,.12,color);});
      b(-.44,.885,-.12,.08,.08,.08,red);b(-.32,.85,-.1,.1,.02,.1,0xe8e4d8);
      if(state==='machine'||state==='borrowed'){
        const body=state==='machine'?0x2b2d30:0xb8bcbf;
        b(.05,.865,0,.5,.04,.24,body);b(.24,1.045,0,.1,.32,.14,body);b(.02,1.15,0,.46,.1,.14,body);b(-.18,1.0,0,.08,.18,.1,body);b(-.18,.89,0,.012,.05,.012,steel);
        if(state==='machine'){b(.02,1.15,-.072,.4,.012,.004,0xd8cdb6);b(0,1.06,.24,.5,.4,.04,0x5e3d4a,.1);b(0,1.08,.218,.22,.035,.004,0x3f7a4a,.1);}
        else{b(.02,1.15,-.072,.24,.035,.004,0x2f2c33);b(.02,1.15,-.075,.18,.01,.003,paper);}
      }
      break;}
    case 'garage-banner':
      // LE05: Alden Saye's sponsor banner over the bay, THE CAR THAT COULDN'T FAIL in tall letters, his name below.
      for(const x of [-2.75,2.75]){b(x,1.8,0,.1,3.6,.1,steel);b(x,.06,0,.36,.08,.36,iron);}
      b(0,3.06,0,5.4,.92,.04,0x2f3440);for(const y of [3.45,2.67])b(0,y,-.024,5.3,.07,.008,red);
      for(let i=0;i<14;i++)b(-2.31+i*.355,3.12,-.028,.22,.34,.006,paper);b(1.55,2.84,-.028,1.5,.1,.006,0xb9bcc0);
      for(const x of [-2.6,2.6])b(x,3.06,-.03,.06,.06,.01,steel);break;
    case 'garage-board':{
      // LE05: the shop's hand-painted board. READY in red brushwork, a routine, a smaller sign, or written offers.
      for(const x of [-.72,.72])b(x,.86,0,.08,1.72,.08,wood);
      b(0,1.25,0,1.62,1.02,.06,variant==='blank'?0x7f7a73:variant==='sold'?0x3b3f45:paper);
      if(variant==='ready'){for(let i=0;i<5;i++)b(-.56+i*.28,1.31,-.034,.19,.44,.006,red);b(0,.94,-.034,1.22,.035,.006,red);}
      else if(variant==='routine'){for(let i=0;i<4;i++)b(-.1,1.58-i*.17,-.034,1.18,.05,.006,iron);b(.62,1.6,-.035,.14,.14,.006,red);}
      else if(variant==='sold'){b(0,1.37,-.034,1.3,.13,.006,paper);b(0,1.12,-.034,.9,.07,.006,0xb9bcc0);}
      else if(variant==='taken'){for(let i=0;i<2;i++)b(0,1.42-i*.32,-.034,1.3,.16,.006,red);}
      else if(variant==='closed'){for(let i=0;i<3;i++)b(-.1,1.52-i*.2,-.034,1.15,.06,.006,iron);b(0,1.25,-.04,1.8,.11,.008,red,.42);}
      else if(variant==='offers'){for(const x of [-.4,.38]){b(x,1.3,-.034,.56,.74,.006,0xf1ece0);for(let i=0;i<4;i++)b(x,1.52-i*.13,-.039,.4,.03,.004,iron);b(x,1.66,-.04,.05,.05,.01,red);}}
      break;}
    case 'panel-rack':
      // LE05: a wall rack with two hooks; full while Mirek's brushed aluminium rear quarter waits on it.
      for(const x of [-.7,.7])b(x,1,0,.08,2,.3,iron);b(0,1.92,0,1.5,.08,.3,iron);b(0,.12,0,1.5,.06,.4,iron);
      for(const x of [-.4,.4])b(x,1.79,-.12,.04,.16,.04,steel);
      if(variant==='full'){b(0,1.22,-.14,1.16,.96,.04,0xa8b2bd,.05);for(const y of [1.0,1.22,1.44])b(0,y,-.163,1.0,.012,.004,0x939da8,.05);b(.42,.86,-.165,.24,.1,.006,paper);}
      break;
    case 'wall-panel':
      // LE05 aftermath: Mirek's panel hung on the garage wall like a photograph, a small card underneath.
      b(0,1.72,0,1.2,.96,.04,0xa8b2bd,.04);for(const y of [1.5,1.72,1.94])b(0,y,-.023,1.04,.012,.004,0x939da8,.04);
      for(const x of [-.4,.4])b(x,2.24,.02,.04,.12,.04,steel);b(.32,1.08,-.02,.32,.13,.006,paper);break;
    case 'trial-crate':{
      // LE05 brake-part crates: the marked one at the stop bay, split ones, and the pallet stack waiting in the yard.
      const crate=(x:number,y:number,z:number)=>{b(x,y+.21,z,.62,.42,.46,0x9c8f7a);b(x,y+.21,z-.232,.5,.05,.006,wood);b(x,y+.43,z,.64,.03,.48,wood);b(x+.18,y+.27,z-.234,.14,.08,.004,paper);};
      if(variant==='stack'){for(const x of [-.6,.6])b(x,.07,0,.19,.12,1,wood);b(0,.15,0,1.5,.05,1.05,wood);for(const x of [-.34,.34])for(const z of [-.25,.25])crate(x,.18,z);crate(-.34,.62,0);crate(.34,.62,0);break;}
      if(variant==='broken'){b(-.2,.12,0,.42,.24,.46,0x9c8f7a,.35);b(.26,.1,.05,.36,.2,.44,0x9c8f7a,-.5);b(-.05,.012,-.1,.6,.01,.34,0x6b6158);
        for(const [x,z] of [[0,-.36],[.45,-.3],[-.5,.3],[.1,.42],[-.32,-.28]] as const)b(x,.04,z,.12,.06,.08,steel);break;}
      crate(0,0,0);b(0,.452,0,.64,.012,.08,red);b(0,.452,0,.08,.012,.48,red);b(0,.26,-.236,.36,.1,.006,paper);break;}
    case 'trial-cone':
      // LE05 course cones: standing, knocked flat where a wing clipped it, or the tall forecourt marker.
      if(variant==='down'){b(0,.14,0,.56,.26,.26,0xc77739);b(-.3,.2,0,.07,.4,.4,rubber);b(.04,.14,0,.08,.27,.27,paper);break;}
      if(variant==='marker'){b(0,.06,0,.7,.1,.7,rubber);b(0,.56,0,.5,.92,.5,0xc77739);for(const y of [.42,.76])b(0,y,0,.52,.1,.52,paper);break;}
      b(0,.04,0,.5,.07,.5,rubber);b(0,.24,0,.32,.34,.32,0xc77739);b(0,.38,0,.22,.1,.22,paper);b(0,.5,0,.14,.16,.14,0xc77739);break;
    case 'cradle':{
      // LE05: Alden's collection cradle on the closed pad. Rails, chocks and four posts; the press head comes down.
      for(const x of [-1.5,1.5]){b(x,.09,0,.22,.16,5.6,iron);for(const z of [-2.6,2.6])b(x,1.86,z,.24,3.72,.24,iron);b(x,3.63,0,.26,.26,5.5,iron);}
      for(const z of [-2.6,2.6])b(0,3.63,z,3.2,.26,.26,iron);
      for(const z of [-1.9,1.9])b(0,.05,z,2.6,.06,.24,steel);for(const x of [-.85,.85])b(x,.14,-2.25,.34,.16,.22,red);
      for(const x of [-1.9,1.9])b(x,.012,0,.1,.008,6.2,paper);b(1.5,1.2,-2.74,.36,.24,.02,paper);
      moving.push([0,3.2,0,2.55,.26,4.9,steel],[0,3.36,0,2.2,.06,4.5,iron]);
      for(const z of [-1.6,0,1.6])moving.push([0,3.06,z,2.5,.04,.12,rubber]);
      for(const x of [-.8,.8])moving.push([x,3.52,0,.16,.38,.16,steel]);
      motion='press';break;}
    case 'plinth':
      // LE05 aftermath: where the car stood. Tyre-worn concrete and a small plaque, or one that says TAKEN, NOT SOLD.
      b(0,.1,0,2.6,.2,5,0x8d8a84);b(0,.205,0,2.5,.01,4.9,0x9a968f);for(const x of [-.8,.8])for(const z of [-1.4,1.5])b(x,.212,z,.3,.006,.6,0x5f5c58);
      b(0,.45,-2.62,.7,.42,.08,0x8d8a84);b(0,.5,-2.67,.5,.22,.01,variant==='taken'?red:paper);break;
    case 'dispatch-board':{
      // LE06: Rhea's wheeled dispatch whiteboard. Its face shows what the forecourt agreed, and in whose hand.
      const white=0xeceae2,ghost=0xd2cfc5,fz=-.048;
      for(const x of [-1.08,1.08]){b(x,.07,0,.1,.08,.66,iron);for(const z of [-.28,.28])b(x,.04,z,.08,.08,.1,rubber);b(x,.98,0,.07,1.8,.07,steel);}
      b(0,1.58,0,2.26,1.3,.06,steel);b(0,1.58,-.036,2.16,1.2,.012,white);b(0,.93,-.07,2,.04,.12,steel);
      for(const [x,c] of [[-.55,red],[-.35,rubber],[-.15,accent]] as const)b(x,.965,-.09,.15,.03,.03,c);
      const ln=(x:number,y:number,w:number,c:number=rubber,tilt=0)=>b(x,y,fz,w,.03,.006,c,tilt);
      const up=(x:number,y:number,h:number,c:number=rubber)=>b(x,y,fz,.03,h,.006,c);
      const box=(x:number,y:number,w:number,h:number,c:number=rubber)=>{ln(x,y+h/2,w,c);ln(x,y-h/2,w,c);up(x-w/2,y,h,c);up(x+w/2,y,h,c);};
      // Every face keeps the faint ghost of earlier wiping.
      for(const [x,y,w] of [[-.55,2.02,.7],[.42,1.8,.9],[-.18,1.32,1.1],[.6,1.12,.5]] as const)b(x,y,fz+.004,w,.08,.004,ghost);
      if(variant==='grey'||!variant)break;
      ln(-.62,2.08,.7);
      switch(variant){
        case 'order':for(const [i,y] of [[0,1.82],[1,1.42]] as const){up(-.88,y,.2,accent);if(i)ln(-.84,y+.08,.08,accent);ln(-.2,y+.05,1.05);ln(-.34,y-.06,.75);b(.68,y,fz,.24,.05,.006,accent);b(.8,y+.04,fz,.08,.05,.006,accent,.8);b(.8,y-.04,fz,.08,.05,.006,accent,-.8);}break;
        case 'tokens':for(const [i,x] of [[0,.3],[1,.58],[2,.86]] as const){b(x,2.06,-.07,.04,.04,.06,steel);b(x,1.93,-.06,.15,.15,.012,paper);up(x,1.93,.08,i===2?ghost:rubber);if(i===2){ln(x,1.93,.24,red,.75);ln(x,1.93,.24,red,-.75);}}for(let i=0;i<4;i++)ln(-.45,1.75-i*.14,.9-(i%2)*.3);break;
        case 'redrawn':box(-.6,1.55,.42,.75);box(-.1,1.55,.42,.75,red);for(let i=0;i<4;i++)ln(-.1,1.3+i*.17,.34,red);box(.45,1.55,.42,.75,accent);for(let i=0;i<5;i++)ln(.86,1.3+i*.12,.16);ln(-.1,1.06,.9);break;
        case 'rota':for(let r=0;r<5;r++)for(let k=0;k<4;k++)ln(-.72+k*.48,1.88-r*.17,r?.3+((r+k)%3)*.04:.36,r?rubber:accent);up(-.48,1.55,.8,ghost);break;
        case 'printed':b(0,1.52,fz+.002,1.5,.92,.004,paper);for(let i=0;i<6;i++){b(-.25,1.86-i*.13,fz-.002,.85,.025,.004,iron);b(.55,1.86-i*.13,fz-.002,.22,.025,.004,red);}b(0,1.97,fz-.002,1.3,.06,.004,accent);for(const x of [-.72,.72])for(const y of [1.08,1.96])b(x,y,fz-.004,.06,.06,.01,accent);break;
        case 'contract':b(0,1.5,fz+.002,1.4,.95,.004,paper);b(0,1.86,fz-.002,1.2,.14,.004,accent);for(let i=0;i<4;i++)b(-.1,1.66-i*.12,fz-.002,1.05,.025,.004,iron);box(.75,1.3,.22,.32,ghost);break;
        case 'actual':up(0,1.55,.95);ln(-.5,1.94,.5);ln(.5,1.94,.5,red);for(let i=0;i<3;i++){ln(-.5,1.74-i*.2,.75);ln(.5,1.74-i*.2,.75,red);}ln(.5,1.54,.85,red,.18);break;
        case 'closed':ln(0,1.58,1.9,red,.5);ln(0,1.58,1.9,red,-.5);ln(0,1.06,1.4,red);ln(.62,2.08,.5);break;
      }
      break;}
    case 'lane-bay':{
      // LE06 forecourt bays, long side along the vehicle: chalk to wait in, paint to load in, a stop line at the door, bumpers at the dock.
      const chalk=0xe8e4d8,paint=0xf1eee6,faded=0xbab6aa,painted=variant==='loading'||variant==='kept'||variant==='dock';
      const [w,l]=variant==='door'?[3,6]:variant==='dock'||variant==='kept'?[3.3,7.4]:variant==='mark'?[3,1]:[3.3,8];
      const line=variant==='outline'?faded:painted?paint:chalk,t=painted?.14:.09;
      if(variant==='pad'){for(const x of [-1,1])b(x,.02,0,.1,.012,1.6,paint);for(const z of [-.8,.8])b(0,.02,z,2.1,.012,.1,paint);b(0,.021,-.5,1.5,.012,.14,accent);for(const x of [-.3,.3])b(x,.022,.2,.24,.012,.5,paint);break;}
      if(variant==='mark'){b(0,.02,-.4,w,.012,.12,chalk);b(0,.02,.1,.1,.012,1,chalk);for(const x of [-w/2,w/2])b(x,.02,-.25,.1,.012,.4,chalk);break;}
      if(painted||variant==='door'){for(const x of [-w/2,w/2])b(x,.02,0,t,.012,l,line);b(0,.02,-l/2,w,.012,t*1.6,line);if(variant!=='door')b(0,.02,l/2,w,.012,t,line);}
      else{const n=Math.round(l/.9);for(const x of [-w/2,w/2])for(let i=0;i<n;i++)b(x,.02,-l/2+(i+.5)*l/n,t,.012,l/n*.6,line);for(const z of [-l/2,l/2])for(let i=0;i<3;i++)b(-w/2+(i+.5)*w/3,.02,z,w/3*.6,.012,t,line);}
      if(variant==='loading'){for(let i=0;i<5;i++)b(0,.021,-l/2+1.2+i*1.4,w-.5,.012,.14,red);b(0,.022,.5,2.1,.012,.42,paint);for(let i=0;i<7;i++)b(-.78+i*.26,.024,.5,.14,.012,.28,rubber);}
      if(variant==='dock'||variant==='kept')for(const x of [-.8,.8])b(x,.16,-l/2-.3,.46,.3,.24,rubber);
      if(variant==='kept')b(0,.022,l/2-.7,.9,.012,.5,accent);
      if(variant==='shared')b(0,.021,0,.16,.012,l*.7,accent);
      if(variant==='reserved'){b(0,.18,-l/2+.6,.6,.32,.04,paper);b(0,.2,-l/2+.578,.5,.07,.01,accent);b(0,.03,-l/2+.6,.5,.06,.24,iron);}
      if(variant==='door')b(0,.022,-l/2-.25,.9,.012,.12,red);
      break;}
    case 'lane-crossing':{
      // LE06: Joy's zebra from the canteen hatch to the kerb. Stripes run with the traffic, across the walk.
      const n=15,len=14.4;for(let i=0;i<n;i++)b(0,.018,-len/2+.25+i*(len-.5)/(n-1),2.3,.012,.5,0xefece4);break;}
    case 'steel-stillage':{
      // LE06: Pike Steel's stillage, the welded rack the forklift loads rebar from; fuller before Lenny loads.
      const rust=0x6e4a3a,n=variant==='full'?3:variant==='empty'?0:1;
      for(const x of [-1.1,1.1])for(const z of [-.45,.45])b(x,.55,z,.1,1.1,.1,iron);
      for(const x of [-1.1,1.1])b(x,.1,0,.12,.1,1,iron);b(0,.1,0,2.3,.1,.12,iron);for(const z of [-.45,.45])b(0,1.08,z,2.3,.08,.08,iron);
      for(let k=0;k<n;k++){for(let j=0;j<5;j++)b(0,.24+k*.17,-.32+j*.16,2.6,.07,.07,rust);for(const x of [-.6,.6])b(x,.25+k*.17,0,.06,.1,.86,red);}
      b(.9,.72,-.505,.36,.2,.012,paper);b(.9,.75,-.512,.26,.03,.004,rubber);break;}
    case 'rebar':{
      // LE06: Lenny's rebar on the flatbed, on timber bearers; half-strapped when it leaves early.
      const rust=0x6e4a3a,n=variant==='part'?2:3;
      for(const z of [-1.4,0,1.4])b(0,.05,z,1.9,.1,.16,wood);
      for(let k=0;k<n;k++)for(let j=0;j<6;j++)b(-.45+j*.18,.15+k*.1,0,.08,.08,3.9,rust);
      for(let i=0;i<(variant==='part'?1:3);i++)b(0,.08+n*.06,-1.2+i*1.2,1.16,.06+n*.11,.05,red);
      if(variant==='part'){b(.62,.12,.7,.04,.02,.9,red);b(.66,.06,1.2,.05,.1,.04,red);}
      break;}
    case 'tile-boxes':{
      // LE06: Pascal's tiles, carried in by hand through the tile door: boxes stacked on a pallet.
      for(const x of [-.5,.5])b(x,.06,0,.14,.12,1,wood);b(0,.14,0,1.2,.05,1,wood);
      for(let k=0;k<3;k++)for(const x of [-.28,.28])for(const z of [-.22,.22])b(x,.27+k*.2,z,.52,.18,.4,0xa8977f);
      b(0,.86,0,.4,.012,.3,paper);break;}
    case 'sculpture':case 'sculpture-skid':{
      // LE10: Veda Hask's piece as it stands, on Grant's plinth or on its skid by the Title Office: the flatbed's own model.
      const lift=kind==='sculpture-skid'?.25:0;
      if(lift){for(const x of [-.8,0,.8])b(x,.05,0,.14,.1,2.5,0x6a5442);b(0,.2,0,2.2,.1,2.3,0x7a5c45);for(const z of [-1.05,1.05])b(0,.13,z,2.2,.06,.12,0x6a5442);}
      for(const [x,y,z,w,h,d,color,angle] of sculptureBlocks(variant))b(x,y+lift,z,w,h,d,color,angle);
      break;}
    case 'sculpture-plinth':{
      // LE10: Grant Orsell's plinth in the Crown Development side yard, and whatever plaque ends up on its yard face (+x).
      const concrete=0x8f8c86,course=0x7a7772,dark=0x2b2c2f,chalk=0xe6e2da,plate=0xa3a6aa,slate=0x3e3f42,navy=0x283a5c,white=0xecebe6,face=.905;
      b(0,.08,0,1.9,.16,2.9,course);b(0,.6,0,1.8,1.0,2.8,concrete);b(0,1.14,0,1.86,.12,2.86,course);
      const lines=(y:number,w:number,n:number,c:number,step=.07)=>{for(let i=0;i<n;i++)b(face+.012,y-i*step,0,.004,.022,w-(i%2)*.12,c);};
      switch(variant){
        case 'wrapped':b(0,.62,0,1.86,1.26,2.86,0xc4c7c9);for(const z of [-.9,.9])b(0,.62,z,1.88,1.27,.06,0x8a8f93);break;
        case 'date':for(const [y,z,h,d] of [[.7,-.32,.2,.03],[.7,-.2,.2,.03],[.8,-.08,.03,.12],[.7,.05,.2,.03],[.6,.14,.03,.12],[.7,.26,.2,.03]] as const)b(face+.004,y,z,.004,h,d,chalk);break;
        case 'returned':b(face,.74,0,.02,.36,.72,slate);lines(.86,.6,3,chalk);b(face+.012,.66,-.2,.004,.09,.09,chalk);b(face+.012,.64,.12,.004,.03,.3,chalk);break;
        case 'paid':b(face,.74,0,.02,.42,.8,plate);lines(.89,.68,5,dark,.06);break;
        case 'commission':b(face,.8,0,.02,.2,.5,plate);lines(.84,.38,2,dark);break;
        case 'gift':b(face,.76,0,.024,.5,.92,navy);b(face+.008,.76,0,.004,.44,.86,0xb8bcc2);b(face+.01,.76,0,.004,.4,.82,navy);b(face+.016,.92,0,.004,.07,.5,white);lines(.82,.66,3,white);break;
        default:for(const x of [-.3,.3])for(const z of [-.3,.3])b(x,1.205,z,.06,.006,.06,dark);
      }
      break;}
    case 'banner-stand':{
      // LE10: Grant's roll-up banners at his yard mouth, Crown Development navy on weighted feet. Knocked over, face-down.
      const navy=0x283a5c,foot=0x2b2d31,pole=0xa7abb0,white=0xecebe6,silver=0xb8bcc2;
      b(0,.07,0,.9,.14,.4,foot);
      if(variant==='down'){b(0,.05,1.05,.78,.03,1.55,navy);for(const x of [-.38,.38])b(x,.04,1.1,.04,.04,1.9,pole);b(0,.04,2.06,.82,.04,.04,pole);break;}
      for(const x of [-.38,.38])b(x,1.1,0,.04,1.95,.04,pole);b(0,2.06,0,.82,.04,.04,pole);
      b(0,1.27,-.03,.78,1.55,.012,navy);b(0,1.86,-.04,.56,.1,.006,white);for(let i=0;i<3;i++)b(0,1.62-i*.12,-.04,.62-(i%2)*.14,.035,.006,silver);b(0,.62,-.04,.78,.05,.006,silver);
      break;}
    case 'load-envelope':{
      // LE10: chalk on the ground. The load's real footprint by the gate (body solid, the arm's overhang dashed), or a kerbside stop.
      const chalk=0xe6e2da,line=(x:number,z:number,w:number,d:number)=>b(x,.02,z,w,.012,d,chalk);
      const dashed=(x0:number,x1:number,z0:number,z1:number)=>{
        const nx=Math.max(2,Math.round((x1-x0)/.35)),nz=Math.max(2,Math.round((z1-z0)/.35));
        for(const z of [z0,z1])for(let i=0;i<nx;i+=2)line(x0+(i+.5)*(x1-x0)/nx,z,(x1-x0)/nx,.06);
        for(const x of [x0,x1])for(let i=0;i<nz;i+=2)line(x,z0+(i+.5)*(z1-z0)/nz,.06,(z1-z0)/nz);
      };
      if(variant==='stop'){dashed(-1.4,1.4,-3.6,3.6);line(0,-3.85,2.8,.12);line(0,-3.45,.07,.7);line(2.5,1,.5,.07);line(2.5,1,.07,.5);break;}
      const [form,pose]=variant.split('|');
      for(const z of [-3.4,3.4])line(0,z,2.52,.07);for(const x of [-1.225,1.225])line(x,0,.07,6.8);line(0,-3.1,.07,.6);line(0,-3.7,.5,.07);
      const arm=armBox(form==='open'?'open':'full',pose==='trail'?'trail':pose==='fold'?'fold':'reach');
      if(arm)dashed(arm.x0,arm.x1,arm.z0,arm.z1);
      break;}
    case 'gauge-bench':{
      // LE10: Tavian's bench fixture, a steel stand with a test bore. His gauge reads in it, or lies on it bent through.
      const frame=0x3d3f43,top=0x6d7075,bore=0x2a2b2e,dial=0xe9e6df,ash=0x8a6c50,coat=0x7d3a35;
      for(const x of [-.38,.38])for(const z of [-.24,.24])b(x,.42,z,.06,.84,.06,frame);
      b(0,.86,0,.9,.05,.6,top);b(0,.2,0,.8,.04,.5,frame);
      b(.12,.99,0,.24,.22,.24,bore);b(.12,1.105,0,.16,.012,.16,0x1c1d1f);b(-.25,.92,0,.18,.08,.12,frame);
      if(variant==='gauge'){b(.12,1.33,0,.04,.46,.04,coat);b(.12,1.6,0,.15,.15,.06,coat);b(.12,1.6,-.032,.11,.11,.004,dial);b(.12,1.62,-.035,.01,.07,.003,0x26272a);b(.12,1.2,0,.07,.12,.07,ash);}
      if(variant==='broken'){b(-.12,.905,.08,.5,.04,.04,coat,.1);b(.22,.91,.12,.36,.04,.04,coat,-.35);b(-.33,.95,.08,.14,.14,.06,coat);b(.4,.91,.12,.12,.06,.06,ash);}
      break;}
    case 'handover-bench':{
      // LE10: a trestle bench by the plinth. Veda's case opens on it, and each tool waits there for the hands it belongs in.
      const timber=0x7a5c45,leg=0x3d3f43,shell=0x4a4c50,foam=0x2f3033,alu=0xb4b8bc,coat=0x7d3a35,dial=0xe9e6df,has=new Set(variant.split(',').filter(Boolean));
      for(const x of [-.7,.7])b(x,.37,0,.06,.74,.5,leg);b(0,.76,0,1.7,.05,.55,timber);
      if(has.has('case')){b(-.25,.92,0,1.0,.26,.46,shell);b(-.25,1.055,0,.94,.012,.4,foam);b(-.25,1.28,.24,1.0,.46,.03,shell);}
      if(has.has('gauge')){b(-.45,1.075,-.08,.5,.04,.04,coat);b(-.12,1.08,-.08,.14,.06,.14,coat);b(-.12,1.115,-.08,.1,.004,.1,dial);}
      if(has.has('level'))b(-.25,1.075,.1,.9,.06,.08,alu);
      break;}
    case 'veda-case':
      b(0,0,0,1.0,.42,.46,0x4a4c50);b(0,.22,0,1.02,.03,.48,0x3b3c3f);b(0,.26,0,.26,.05,.06,0x2e2f33);break;
    case 'plaque-easel':{
      // LE10: Grant's printed plaque on an easel, brought out for an approval it does not need.
      const leg=0x3d3f43,navy=0x283a5c,white=0xecebe6;
      for(const x of [-.4,.4])b(x,.75,.1,.05,1.5,.05,leg,x<0?-.08:.08);b(0,.72,.3,.05,1.44,.05,leg);b(0,.74,0,.95,.04,.12,leg);
      b(0,1.03,-.02,.9,.5,.03,navy);b(0,1.03,-.036,.82,.42,.004,0xb8bcc2);b(0,1.03,-.04,.78,.38,.004,navy);
      b(0,1.18,-.044,.5,.06,.004,white);for(let i=0;i<3;i++)b(0,1.06-i*.08,-.044,.66-(i%2)*.12,.025,.004,white);
      break;}
    case 'lane-table':{
      // LE12: Mavis Dorr's three-lane token table: plum felt in a timber rim, chalked lanes A, B and C (local x -1.2, 0, 1.2) running
      // from the house edge (local -z) to the player's. Variant state|house|player|extras: set, folded, or marks (its chalked
      // footprint on the paving); each side's tokens as three digits for lanes A to C, or empty while they wait in their tray;
      // extras trays, stub (a card stub on the prize tray), envelope, loose (the player's edge rim hanging off at the east end).
      const [state='set',house='',player='',extraRaw='']=variant.split('|'),extra=new Set(extraRaw.split(',').filter(Boolean));
      const top=0x6b5444,rim=0x58432f,felt=0x4b2f45,frame=0x3a3836,chalk=0xd9d2c4,plum=0x6d3f5c,ivory=0xe6e0d6,pip=0x2e2d2f,tray=0x4a3a2f,foot=0x222224;
      const lanes=[-1.2,0,1.2],W=3.2,D=1.3,F=.792,laid=(t:string)=>/^[123]{3}$/.test(t);
      const mark=(x:number,z:number,w:number,d:number)=>b(x,.012,z,w,.01,d,chalk);
      if(state==='marks'){
        for(const sx of [-1,1])for(const sz of [-1,1]){mark(sx*(W/2-.15),sz*D/2,.3,.04);mark(sx*W/2,sz*(D/2-.15),.04,.3);}
        for(const x of lanes)mark(x,D/2+.2,.04,.2);
        break;}
      if(state==='folded'){
        // Folded in half and stood on its long edge, the trestle legs strapped flat against the timber.
        b(0,.75,0,1.6,1.3,.15,top);b(0,1.41,0,1.62,.04,.17,rim);b(0,.09,0,1.62,.04,.17,rim);for(const x of [-.8,.8])b(x,.75,0,.04,1.3,.17,rim);
        for(const z of [-.085,.085]){for(const x of [-.42,.42])b(x,.75,z,.05,1.05,.02,frame);b(0,.75,z,.9,.04,.02,frame);}
        b(0,1.5,0,.3,.06,.06,frame);for(const x of [-.6,.6])b(x,.04,0,.12,.08,.2,foot);
        break;}
      for(const x of [-1.3,1.3]){for(const z of [-.5,.5])b(x,.38,z,.05,.76,.05,frame);b(x,.04,0,.06,.05,1.15,frame);b(x,.5,0,.04,.04,1.0,frame);}
      b(0,.755,0,W,.05,D,top);b(0,F-.006,0,W-.12,.012,D-.12,felt);
      b(0,.8,-D/2+.03,W,.04,.06,rim);for(const x of [-W/2+.03,W/2-.03])b(x,.8,0,.06,.04,D,rim);
      if(extra.has('loose')){b(-.5,.8,D/2-.03,2.2,.04,.06,rim);b(1.1,.755,D/2-.01,1.0,.04,.06,rim,-.1);b(1.56,.775,D/2-.06,.03,.03,.03,0x5b5d60);}
      else b(0,.8,D/2-.03,W,.04,.06,rim);
      // Chalk: the lane dividers, the line between the house's half and the player's, and one, two, three dots naming each lane.
      for(const x of [-.6,.6])b(x,F+.002,0,.025,.004,D-.16,chalk);b(0,F+.002,0,W-.16,.004,.025,chalk);
      lanes.forEach((x,i)=>{for(let k=0;k<=i;k++)b(x+(k-i/2)*.06,F+.002,.05,.03,.004,.03,chalk);});
      const token=(x:number,z:number,n:number,face:number,dot:number,s=.16)=>{
        b(x,F+.015,z,s,.03,s,face);const o=s*.28;
        for(const [dx,dz] of n===1?[[0,0]]:n===2?[[-o,-o],[o,o]]:[[-o,-o],[0,0],[o,o]])b(x+dx,F+.032,z+dz,s*.2,.006,s*.2,dot);
      };
      if(laid(house))lanes.forEach((x,i)=>token(x,-.21,+house[i],plum,ivory));
      if(laid(player))lanes.forEach((x,i)=>token(x,.21,+player[i],ivory,pip));
      if(extra.has('trays')){
        // The house tray, the player tray and the prize tray. A side's tokens wait in its tray, 1, 2, 3, until they are laid.
        const trayAt=(x:number,z:number,lining:number)=>{b(x,F+.012,z,.6,.024,.2,tray);b(x,F+.025,z,.54,.004,.14,lining);};
        trayAt(1.2,-.47,felt);trayAt(1.2,.47,felt);trayAt(0,-.47,plum);
        if(!laid(house))for(let k=0;k<3;k++)token(1.02+k*.18,-.47,k+1,plum,ivory,.13);
        if(!laid(player))for(let k=0;k<3;k++)token(1.02+k*.18,.47,k+1,ivory,pip,.13);
      }
      if(extra.has('stub')){b(0,F+.03,-.47,.22,.006,.1,ivory);b(-.07,F+.034,-.47,.05,.003,.1,plum);b(.04,F+.034,-.45,.1,.003,.012,pip);}
      if(extra.has('envelope')){b(0,F+.006,.47,.26,.01,.15,0xe9e4d8);b(0,F+.012,.42,.26,.003,.03,0xcfc8b8);}
      break;}
    case 'claim-board':{
      // LE12: the open claim board behind the table: the rules in chalk across the top, the account cards pinned below in order
      // C1, C2, C3 from the players' left (local x .65, 0, -.65; the board faces local -z). Variant head|cards: head rules, blank,
      // or folded (stood against a wall, legs folded); each card k:holder:n|m. A card out of the house's hands leaves its pin and a
      // chalk outline; a struck card carries a red cross, a held one a red band, a settled one a grey stamp; masked names are taped.
      const [head='',cardRaw='']=variant.split('|'),folded=head==='folded',dy=folded?-.62:0,fz=-.04;
      const frame=0x3a3836,slate=0x2f3134,chalk=0xd9d2c4,ivory=0xe6e0d6,plum=0x6d3f5c,red=0x9a3b34,pip=0x2e2d2f,pin=0x8e9093,grey=0xb9b4aa;
      if(folded)for(const x of [-.95,.95])b(x,.82,.06,.07,1.6,.05,frame);
      else for(const x of [-.95,.95]){b(x,1.05,0,.07,2.1,.07,frame);b(x,.03,0,.08,.06,.7,frame);}
      b(0,1.55+dy,0,2.0,1.2,.06,frame);b(0,1.55+dy,-.035,1.9,1.1,.01,slate);
      const ln=(x:number,y:number,w:number)=>b(x,y+dy,fz,w,.022,.004,chalk);
      if(head==='rules'){
        ln(-.55,2.0,.6);ln(0,1.93,1.6);ln(-.1,1.87,1.4);ln(.05,1.81,1.5);
        for(const [i,x] of [[1,.52],[2,.68],[3,.84]] as const){b(x,2.0+dy,fz,.11,.11,.004,chalk);for(let k=0;k<i;k++)b(x+(k-(i-1)/2)*.03,2.0+dy,fz-.003,.02,.02,.003,slate);}
      }else{ln(0,2.0,.7);for(const [i,x] of [[1,.65],[2,0],[3,-.65]] as const)for(let k=0;k<i;k++)b(x+(k-(i-1)/2)*.05,1.78+dy,fz,.025,.025,.004,chalk);}
      for(const entry of cardRaw.split(',').filter(Boolean)){
        const [k,holder='house',mask='n']=entry.split(':'),x=k==='c1'?.65:k==='c3'?-.65:0,y=1.38+dy;
        b(x,y+.27,fz-.012,.035,.035,.02,pin);
        if(holder==='mara'||holder==='claudia'||holder==='felix'){for(const [ox,oy,w,h] of [[0,.24,.42,.018],[0,-.24,.42,.018],[-.21,0,.018,.5],[.21,0,.018,.5]] as const)b(x+ox,y+oy,fz,w,h,.004,chalk);continue;}
        const settled=holder==='settled';
        b(x,y,fz-.006,.42,.5,.008,settled?grey:ivory);b(x,y+.2,fz-.012,.42,.07,.004,plum);
        b(x,y+.09,fz-.012,mask==='m'?.34:.3,mask==='m'?.06:.022,.004,pip);b(x-.04,y-.02,fz-.012,.22,.02,.004,pip);b(x,y-.09,fz-.012,.3,.02,.004,pip);
        if(holder==='void'){b(x,y,fz-.016,.56,.03,.004,red,.88);b(x,y,fz-.016,.56,.03,.004,red,-.88);}
        if(holder==='held')b(x,y+.02,fz-.016,.48,.05,.004,red);
        if(settled){b(x+.06,y-.15,fz-.016,.2,.08,.004,0x55575b);b(x+.06,y-.15,fz-.018,.16,.04,.003,grey);}
      }
      break;}
    case 'signal-lamp':{
      // LE12: the table's signal lamp on its post at the end of the table. Variant empty (the hook and a bare flex), lit, off, or
      // loose: Claudia's repaired lamp on its own, flex coiled beside it.
      const post=0x3a3836,cap=0x2e2d2f,cage=0x55575b,flex=0x262628;
      const lamp=(x:number,y:number,z:number,glass:number)=>{
        b(x,y,z,.26,.06,.26,cap);b(x,y+.05,z,.06,.06,.06,cap);b(x,y-.15,z,.19,.24,.19,glass);
        for(const dx of [-.1,.1])for(const dz of [-.1,.1])b(x+dx,y-.15,z+dz,.02,.26,.02,cage);
        b(x,y-.29,z,.22,.04,.22,cap);
      };
      if(variant==='loose'){lamp(0,.31,0,0xd8d3c8);b(.17,.02,.06,.16,.03,.12,flex);break;}
      b(0,1.18,0,.08,2.36,.08,post);b(0,.04,0,.34,.08,.34,cap);b(0,2.3,-.27,.05,.05,.58,post);b(0,2.24,-.52,.02,.08,.02,cap);
      if(variant==='empty'){b(0,2.06,-.52,.015,.3,.015,flex);break;}
      lamp(0,2.14,-.52,variant==='lit'?0xf4efe4:0x8f8b84);
      break;}
    case 'prize-book':{
      // LE12: Mavis's collection book, a cloth-bound ledger as thick as the accounts still open in it. Variant full, worn, thin or
      // heavy, then breach: a red ribbon marks the page with the broken promise.
      const [look='full',...marks]=variant.split(','),t=look==='thin'?.025:look==='worn'?.045:look==='heavy'?.1:.07;
      const cover=0x4a3340,pages=0xe6e0d6,band=0x2a2a2c;
      b(0,t/2,0,.25,t-.01,.33,pages);b(0,t-.004,0,.27,.008,.35,cover);b(0,.004,0,.27,.008,.35,cover);b(-.13,t/2,0,.014,t,.35,cover);
      b(.07,t/2,0,.018,t+.006,.355,band);
      if(look==='heavy')for(const [x,z] of [[.04,-.19],[-.02,.17]] as const)b(x,t*.55,z,.2,.004,.08,pages);
      if(marks.includes('breach'))b(-.04,t*.45,.19,.03,.004,.1,0x9a3b34);
      break;}
    case 'collector-chair':{
      // LE12: the collector's chair at the end of Mavis's table: a heavy carver in dark timber with a plum seat and back panel.
      const timber=0x58432f,dark=0x3a2e26,cushion=0x6d3f5c;
      for(const x of [-.25,.25])for(const z of [-.22,.22])b(x,.22,z,.06,.44,.06,dark);
      b(0,.46,0,.58,.06,.54,timber);b(0,.51,-.01,.5,.05,.46,cushion);
      b(0,.9,.25,.58,.82,.06,timber);b(0,.88,.215,.44,.52,.012,cushion);b(0,1.33,.25,.46,.07,.08,dark);
      for(const x of [-.28,.28]){b(x,.7,0,.06,.05,.5,dark);b(x,.6,-.22,.05,.22,.05,dark);}
      break;}
    case 'court-bench':{
      // LE12: a slatted bench in the alley off Lantern Court.
      const slat=0x6b5444,end=0x3a3836;
      for(const x of [-.68,.68]){b(x,.22,0,.06,.44,.38,end);b(x,.66,.2,.05,.48,.05,end);}
      for(const z of [-.13,0,.13])b(0,.46,z,1.6,.04,.11,slat);
      for(const y of [.66,.82])b(0,y,.2,1.6,.1,.04,slat);
      break;}
    case 'card-ledge':{
      // LE12: a standing ledge outside Blue Hour Arcade with the three claim cards laid along it, C1 to C3 from the reader's left
      // (local x .9, 0, -.9). Variant: the cards already turned face up, comma-separated; the rest still show their plum backs.
      const top=0x58432f,leg=0x3a3836,ivory=0xe6e0d6,plum=0x6d3f5c,pip=0x2e2d2f,read=new Set(variant.split(',').filter(Boolean));
      for(const x of [-1.0,1.0]){b(x,.5,0,.06,1.0,.06,leg);b(x,.03,0,.08,.06,.4,leg);}b(0,.6,0,2.0,.04,.04,leg);
      b(0,1.02,0,2.2,.04,.36,top);
      for(const [k,x] of [['c1',.9],['c2',0],['c3',-.9]] as const){
        if(read.has(k)){b(x,1.044,-.04,.32,.006,.22,ivory);b(x,1.048,-.12,.32,.003,.04,plum);b(x,1.048,-.04,.22,.003,.015,pip);b(x-.03,1.048,.01,.16,.003,.015,pip);}
        else{b(x,1.044,-.04,.32,.006,.22,plum);b(x,1.048,-.04,.06,.003,.06,ivory);}
      }
      break;}
    case 'change-machine':{
      // LE12: the arcade's change machine. Open: its front door swung right round on the hinge for Claudia's repair.
      const body=0x4b4d52,dark=0x2a2b2e,trim=0x8e9093,coin=0xb3aea4,pcb=0x3f4a3c;
      b(0,.85,0,.7,1.7,.5,body);b(0,1.72,0,.74,.04,.54,dark);
      if(variant==='open'){
        b(0,.9,-.245,.6,1.4,.01,dark);b(.37,.9,-.5,.03,1.4,.5,body);b(.385,1.2,-.62,.01,.2,.14,trim);
        b(0,1.38,-.24,.46,.28,.02,pcb);for(const x of [-.16,0,.16])b(x,.82,-.23,.09,.5,.05,coin);b(0,.45,-.23,.5,.14,.04,trim);
      }else{b(0,1.2,-.252,.3,.2,.004,trim);b(0,.7,-.252,.14,.05,.004,dark);b(0,.45,-.26,.3,.12,.03,dark);}
      break;}
    case 'terms-placard':{
      // LE12: Mavis's fair-terms placard on its own stand: credits against claims, payments counted, nothing charged twice.
      const leg=0x3a3836,card=0xe6e0d6,plum=0x6d3f5c,pip=0x2e2d2f;
      b(0,.03,0,.36,.06,.3,leg);b(0,.5,0,.05,1.0,.05,leg);b(0,1.12,0,.62,.46,.03,card);b(0,1.12,.018,.64,.48,.01,leg);
      b(0,1.29,-.017,.46,.05,.004,plum);for(let i=0;i<4;i++)b(-.02+(i%2)*.04,1.2-i*.07,-.017,.5-(i%2)*.1,.02,.004,pip);
      break;}
    case 'approach-lamp':{
      // LE13: one of Cora Fenwick's three approach lamps on Salt Lane, its lens facing the way the prop is headed (local -z).
      // Variant shape|state: post (the lane bends), hood (go the way it points) or low (swinging slow: pull in and stop);
      // dark, steady, slow, broken, or empty (the low lamp's bracket with nothing on the hook).
      const [form='post',state='dark']=variant.split('|'),on=state==='steady'||state==='slow';
      const post=0x5e4a38,postDark=0x3f342b,housing=0x2f3133,trim=0x5a5d5f,band=0xe8e2d4;
      const lens=on?0xf7efd9:0x4a4d4d,shard=0x8f9597,beam=0xe6dcc2,beamFar=0xd4ccb6;
      if(form==='post'){
        b(0,.05,0,.46,.1,.46,postDark);b(0,1.3,0,.16,2.6,.16,post);b(0,1.12,0,.17,.1,.17,band);b(0,1.42,0,.17,.1,.17,band);
        b(0,2.5,-.13,.07,.07,.26,housing);
        if(state==='broken'){b(0,2.46,-.3,.28,.3,.28,housing,.5);for(const [x,z] of [[-.25,-.4],[.18,-.55],[.05,-.2]] as const)b(x,.02,z,.08,.02,.06,shard);}
        else{b(0,2.56,-.3,.28,.34,.28,housing);b(0,2.76,-.3,.34,.06,.34,trim);b(0,2.56,-.445,.2,.22,.02,lens);}
        // The chevron board under the lantern: the lane bends here.
        b(0,2.08,-.09,.42,.24,.02,band);b(-.03,2.13,-.102,.2,.05,.012,rubber,-.5);b(-.03,2.03,-.102,.2,.05,.012,rubber,.5);
      }else if(form==='hood'){
        b(0,.03,0,.62,.06,.62,housing);for(const x of [-.22,.22])b(x,.1,0,.08,.08,.5,trim);b(0,.9,0,.08,1.74,.08,trim);
        if(state==='broken'){b(0,1.7,-.1,.36,.3,.48,housing,.35);for(const [x,z] of [[-.3,-.5],[.25,-.7],[.1,-.35]] as const)b(x,.02,z,.08,.02,.06,shard);}
        else{
          b(0,1.76,-.05,.36,.3,.46,housing);b(0,1.93,-.33,.42,.05,.26,housing);for(const x of [-.2,.2])b(x,1.8,-.33,.03,.22,.26,housing);
          b(0,1.74,-.29,.28,.2,.02,lens);b(0,1.76,.19,.2,.14,.03,trim);
          // Its throw along the ground, so the way it points reads from the lane.
          if(on){b(0,.012,-1.45,.7,.008,1.5,beam);b(0,.012,-3.1,1.1,.008,1.8,beamFar);}
        }
      }else{
        b(.36,.62,0,.1,1.24,.1,post);b(.36,.05,0,.34,.1,.34,postDark);b(.18,1.2,0,.46,.06,.06,post);b(.02,1.16,0,.04,.08,.04,trim);
        if(state==='broken'){b(.05,.1,-.2,.2,.2,.2,housing,.9);for(const [x,z] of [[-.15,-.35],[.18,-.5]] as const)b(x,.02,z,.07,.02,.05,shard);}
        else if(state!=='empty'){
          // The lantern hangs from the hook and swings from it when it is set slow.
          pivot[0]=.02;pivot[1]=1.13;
          moving.push([0,-.06,0,.02,.12,.02,trim],[0,-.13,0,.22,.04,.22,housing],[0,-.31,0,.15,.2,.15,lens],[0,-.43,0,.2,.04,.2,housing]);
          for(const x of [-.09,.09])for(const z of [-.09,.09])moving.push([x,-.28,z,.03,.26,.03,housing]);
          motion='swing';
        }
      }
      break;}
    case 'route-diagram':{
      // LE13: Cora's route diagram on its easel by the turnout: the three lamp shapes and what each one tells a stranger.
      const ply=0x6b5a47,leg=0x3f342b,mark=0xa94e43;
      for(const x of [-.46,.46])b(x,.62,.04,.06,1.24,.06,leg);b(0,.55,.36,.05,1.1,.05,leg);b(0,.3,.2,.9,.04,.04,leg);
      b(0,1.24,0,1.12,.76,.04,ply);b(0,1.24,-.024,1.0,.66,.008,paper);
      b(-.32,1.36,-.03,.035,.3,.004,rubber);b(-.32,1.53,-.03,.09,.07,.004,mark);
      b(0,1.42,-.03,.16,.1,.004,rubber);b(.13,1.42,-.03,.1,.025,.004,mark);b(.17,1.44,-.03,.04,.025,.004,mark,.7);b(.17,1.4,-.03,.04,.025,.004,mark,-.7);
      b(.32,1.52,-.03,.12,.02,.004,rubber);b(.32,1.4,-.03,.07,.1,.004,mark);b(.24,1.38,-.03,.02,.07,.004,rubber,.4);b(.4,1.38,-.03,.02,.07,.004,rubber,-.4);
      for(const x of [-.32,0,.32])for(let i=0;i<2;i++)b(x,1.12-i*.07,-.03,.24-i*.06,.018,.004,rubber);
      break;}
    case 'covered-machine':{
      // LE13: the machines Joss brings into the landing yard. Variant type|cover|plate: a Varn 300 compact track loader or a
      // Brennan plate compactor; under a roped tarp or open; its maker's plate ground off (stripped) or carrying a return tag.
      const [type='loader',cover='covered',plate='stripped']=variant.split('|');
      const grey=0x6d706c,greyDark=0x4b4e4c,blue=0x3e5c8c,tarp=0x58564a,fold=0x4a483e,rope=0x7d776d,bare=0xc3c7c8,hire=0xb5552e,tag=0xe8e2d4;
      if(type==='loader'){
        for(const x of [-.62,.62])b(x,.2,.05,.36,.4,2.3,rubber);
        if(cover==='covered'){
          b(0,1.02,.05,1.78,1.64,2.7,tarp);b(.9,.62,.3,.03,.8,2.1,fold);b(-.9,.7,-.2,.03,.9,1.8,fold);b(0,1.85,.05,1.5,.04,2.4,fold);
          for(const z of [-.75,.85]){b(0,1.85,z,1.82,.03,.05,rope);for(const x of [-.905,.905])b(x,1.1,z,.03,1.5,.05,rope);}
          b(0,.22,-1.45,1.72,.32,.32,greyDark);b(0,.08,-1.62,1.72,.06,.1,steel);
        }else{
          for(const x of [-.63,.63])for(const z of [-.8,.05,.9])b(x,.2,z,.3,.24,.24,greyDark);
          // Grey over the factory blue: the stripe shows where the new paint is thin.
          b(0,.78,.3,1.2,.76,1.7,grey);b(0,.86,.3,1.214,.07,1.714,blue);b(0,1.0,1.12,1.1,.5,.18,greyDark);
          for(const x of [-.5,.5])for(const z of [-.5,.4])b(x,1.6,z,.06,.86,.06,greyDark);b(0,2.05,-.05,1.12,.06,1.04,greyDark);
          b(0,1.24,.05,.5,.1,.5,rubber);b(0,1.5,.28,.5,.5,.08,rubber);
          for(const x of [-.7,.7])b(x,1.12,-.4,.12,.16,1.9,grey);b(0,.36,-1.42,1.74,.48,.5,greyDark);b(0,.13,-1.66,1.74,.06,.12,steel);
          // The maker's plate on the right flank: ground back to bright metal, or carrying a paper return tag.
          if(plate==='stripped')b(.606,.92,.6,.012,.16,.26,bare);else{b(.606,.92,.6,.012,.16,.26,0x2f3133);b(.615,.74,.6,.006,.13,.09,tag);}
        }
      }else if(cover==='covered'){b(0,.42,.05,.68,.8,1.05,tarp);b(0,.83,.05,.7,.03,.05,rope);b(0,.42,.05,.7,.03,1.07,rope);b(.345,.3,.2,.02,.5,.6,fold);}
      else{
        // Plate, engine and handle; the hire firm's stencil along both sides of the frame.
        b(0,.06,0,.56,.08,.86,0x5b5f60);b(0,.3,.02,.48,.34,.56,hire);b(0,.5,.06,.3,.22,.32,greyDark);b(.1,.64,.1,.08,.05,.08,rubber);
        for(const x of [-.243,.243])b(x,.3,.02,.006,.07,.42,tag);
        for(const x of [-.18,.18])b(x,.62,.58,.04,.6,.04,iron);b(0,.94,.6,.44,.05,.05,rubber);
        if(plate==='tagged'){b(.2,.8,.6,.006,.11,.08,red);b(.2,.87,.6,.01,.03,.01,rope);}
      }
      break;}
    case 'hitch-pin':
      // LE13: a Varn 300 quick-hitch pin on an oily rag by the hood lamp's stand.
      b(0,.012,0,.5,.016,.36,0x7a3a30);b(0,.05,0,.06,.06,.42,steel);b(0,.05,-.23,.13,.13,.04,iron);b(.07,.04,.2,.12,.02,.12,steel);break;
    case 'chalk-pad':{
      // LE13: a return pad chalked in the corner of the landing yard: an outline, a centre cross and a tick at each corner.
      const chalk=0xe4dfd4;
      for(const z of [-1.2,1.2])b(0,.02,z,3.0,.012,.07,chalk);for(const x of [-1.5,1.5])b(x,.02,0,.07,.012,2.4,chalk);
      b(0,.02,0,.6,.012,.07,chalk);b(0,.02,0,.07,.012,.6,chalk);
      for(const x of [-1.25,1.25])for(const z of [-.95,.95])b(x,.02,z,.25,.012,.06,chalk);
      break;}
    case 'root-tree':{
      // LE15: one of Wren Orchard's three boxed nursery trees, its canopy leaning along local -x. Variant tree|lost|flags:
      // brace (a mended branch on a steel brace), graft (an old graft union and its tin tag) or frame (Dev Ravel's crooked
      // chestnut training frame with his burned mark); branches lost on the road (0-3, each one a snapped stub); flags tag
      // (the release tag on the box), objection (Dev's red slip beside it), open (the brace split opened again) and credit
      // (Dev's name plate on the box).
      const [tree='brace',lostRaw='0',flagRaw='']=variant.split('|'),gone=Math.min(3,Number(lostRaw)||0),flags=flagRaw.split(',');
      const box=0x7a5a40,slat=0x5c4330,soil=0x3f3226,bark=0x6a5644,barkDark=0x54453a,chestnut=0x8b6b4b,stub=0xa48c6c;
      const leaf=0x5b7a3c,leafDeep=0x4a6631,leafLight=0x6d8a45,split=0x2a2320;
      // The root box: slatted sides, two steel bands, soil on top.
      b(0,.4,0,1.04,.8,1.04,box);for(const y of [.16,.64])b(0,y,0,1.06,.05,1.06,steel);
      for(const x of [-.26,.26])b(x,.4,-.522,.02,.78,.012,slat);for(const z of [-.26,.26])b(.522,.4,z,.012,.78,.02,slat);
      b(0,.81,0,.96,.04,.96,soil);
      // Trunk and leader, leaning toward local -x.
      b(-.04,1.32,0,.17,1.02,.17,bark,.06);b(-.2,2.12,0,.13,.82,.13,barkDark,.26);
      // Canopy: the core mass stays; the outer masses go one by one as branches are lost, each leaving a pale stub.
      const outer:Block[]=[[-.95,2.46,.3,.86,.56,.72,leafDeep,.18],[.14,2.42,-.24,.72,.5,.66,leafLight,-.1],[-.64,3.06,-.2,.8,.5,.72,leafLight,.12]];
      b(-.4,2.72,0,1.14,.74,1.02,leaf);outer.slice(0,3-gone).forEach(block=>base.push(block));
      for(let i=0;i<gone;i++)b([-.6,.02,-.42][i],[2.3,2.22,2.62][i],[.22,-.2,-.12][i],.26,.07,.07,stub,[.42,-.5,.3][i]);
      if(tree==='frame'){
        // Three chestnut stakes, none of them quite straight, and two lashed rails; Dev's mark burned into the front stake.
        b(.3,1.6,.3,.06,1.62,.06,chestnut,-.08);b(-.32,1.66,.28,.06,1.72,.06,chestnut,.14);b(.04,1.6,-.36,.06,1.62,.06,chestnut,.05);
        b(-.02,1.95,.29,.66,.05,.05,chestnut,.12);b(.06,1.32,-.04,.05,.05,.7,chestnut);b(.17,1.32,.12,.36,.05,.05,chestnut,-.1);
        b(.04,1.24,-.394,.15,.07,.008,rubber);b(.04,1.24,-.399,.1,.018,.004,stub);
      }else if(tree==='graft'){
        // The graft union: a knuckle in the trunk, its old wrap, paler bark above, and a tin tag wired to the lowest limb.
        b(-.01,1.06,0,.25,.13,.25,barkDark);b(-.01,1.15,0,.21,.04,.21,0x8f8a7a);b(-.06,1.56,0,.15,.62,.15,0x7d6752,.06);
        b(.22,1.5,0,.34,.07,.07,bark,-.5);b(.32,1.36,-.04,.006,.12,.006,steel);b(.32,1.27,-.04,.08,.1,.006,steel);
      }else{
        // The mended branch on the lean side, a steel rod from collar to collar and a rubber strap over the old split;
        // opened again, the branch hangs lower and the split shows dark at the crotch.
        const open=flags.includes('open'),droop=open?-.1:-.38;
        b(-.58,open?1.62:1.78,0,.66,.1,.1,bark,droop);b(-.08,1.72,0,.21,.06,.21,steel);
        b(-.52,open?1.6:1.84,0,.15,.13,.15,steel);b(-.3,open?1.72:1.86,0,.44,.03,.03,steel,open?.05:-.12);
        b(-.32,open?1.68:1.75,0,.13,.15,.15,rubber,droop);
        if(open){b(-.15,1.64,0,.09,.24,.2,split,.2);b(-.6,1.52,.1,.05,.18,.05,stub,.6);}
      }
      // Paper on the box front: the release tag, Dev's red slip beside it, or his name plate once he is credited.
      if(flags.includes('tag')){b(.3,.6,-.528,.17,.23,.008,paper);b(.3,.74,-.53,.01,.07,.004,rubber);}
      if(flags.includes('objection'))b(.1,.57,-.531,.13,.19,.008,red);
      if(flags.includes('credit')){b(-.24,.42,-.528,.38,.13,.01,paper);b(-.24,.42,-.534,.27,.026,.004,rubber);b(-.24,.38,-.534,.18,.018,.004,accent);}
      break;}
    case 'tree-pad':{
      // LE15: where a root box stood, or a prepared pad waiting for one: a square of pressed earth and a peg at each corner.
      const earth=0x4b3d2f,edge=0x5d4d3c;
      b(0,.012,0,1.2,.016,1.2,earth);for(const z of [-.62,.62])b(0,.02,z,1.26,.02,.05,edge);for(const x of [-.62,.62])b(x,.02,0,.05,.02,1.26,edge);
      for(const x of [-.66,.66])for(const z of [-.66,.66])b(x,.12,z,.05,.24,.05,wood);
      break;}
    case 'display-fence':{
      // LE15: Odile Senn's low painted display fence along local x in front of the grove, a name board in the gap at its middle.
      // Variant credit: the board carries a second line, Dev Ravel's name for the frame tree.
      const paint=0xd9d4c8,cap=0x8d887c,boardWood=0x5a4a3c;
      for(let i=0;i<7;i++){const x=-3.3+i*1.1;b(x,.55,0,.09,1.1,.09,paint);b(x,1.12,0,.12,.05,.12,cap);}
      for(const y of [.35,.85])b(0,y,.06,6.7,.07,.04,paint);
      for(let i=0;i<31;i++){const x=-3.25+i*.217;if(Math.abs(x)>.5)b(x,.55,.09,.07,.9,.02,paint);}
      b(0,.76,-.02,.9,.5,.04,boardWood);b(0,.86,-.045,.74,.08,.005,paper);
      if(variant==='credit'){b(0,.72,-.045,.6,.06,.005,paper);b(0,.62,-.045,.3,.025,.005,accent);}
      break;}
    default:table(1.35,.85,.75);b(0,.88,0,.91,.12,.56,paper);b(0,1.01,.1,.32,.18,.23,accent);
  }
  return {base,moving,motion,pivot};
}

export function poseRareActor(body:THREE.Group,pose:RareCastView['pose'],time:number,reduced:boolean,seatHeight=.53){
  if(pose==='down'){poseCharacterAction(body,{downed:true});return;}
  const rig=body.userData.characterRig as {root:THREE.Bone;leftArm:THREE.Bone;rightArm:THREE.Bone;leftLeg:THREE.Bone;rightLeg:THREE.Bone}|undefined;
  if(!rig)return;
  if(pose==='sitting'){
    rig.root.position.y=seatHeight-.78;rig.leftLeg.rotation.x=rig.rightLeg.rotation.x=1.32;rig.leftArm.rotation.x=.48;rig.rightArm.rotation.x=.57;
  }else if(pose==='working'){
    rig.root.rotation.x=-.09;rig.leftArm.rotation.x=1;rig.rightArm.rotation.x=1.14+(reduced?0:Math.sin(time*2.2)*.13);
  }
}

export class RareEventSet {
  readonly root=new THREE.Group();
  private unit=new THREE.BoxGeometry();
  private material=new THREE.MeshStandardMaterial({roughness:.83,metalness:.14});
  private live=new Map<string,{group:THREE.Group;moving:THREE.Group;signature:string;motion?:string;pivot:[number,number,number]}>();
  private cast=new Map<string,{body:THREE.Group;signature:string}>();
  private targets=new Map<string,{group:THREE.Group;ring:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;label:THREE.Sprite;signature:string}>();
  private materials=new Map<string,THREE.SpriteMaterial>();
  private matrix=new THREE.Object3D();
  private color=new THREE.Color();
  private cameraSpace=new THREE.Vector3();
  constructor(scene:THREE.Scene){this.root.name='rare-encounters';scene.add(this.root);}
  private blocks(pieces:Block[],parent:THREE.Group){
    if(!pieces.length)return;
    const mesh=new THREE.InstancedMesh(this.unit,this.material,pieces.length);
    pieces.forEach(([x,y,z,w,h,d,color,angle=0],i)=>{
      this.matrix.position.set(x,y,z);this.matrix.scale.set(w,h,d);this.matrix.rotation.set(0,0,angle);this.matrix.updateMatrix();
      mesh.setMatrixAt(i,this.matrix.matrix);mesh.setColorAt(i,this.color.setHex(color));
    });
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  private label(text:string,accent:number){
    const key=text+'/'+accent;let material=this.materials.get(key);if(material)return material;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=80;
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='rgba(24,30,31,.94)';ctx.fillRect(0,0,512,80);
    ctx.fillStyle='#'+accent.toString(16).padStart(6,'0');ctx.fillRect(0,0,6,80);
    ctx.font='600 25px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f3e9d4';ctx.fillText(text,260,40,476);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false});this.materials.set(key,material);return material;
  }
  private removeProp(key:string){
    const prop=this.live.get(key);if(!prop)return;
    prop.group.traverse(object=>{if(object instanceof THREE.InstancedMesh)object.dispose();});
    prop.group.removeFromParent();this.live.delete(key);
  }
  clear(){
    for(const key of this.live.keys())this.removeProp(key);
    for(const actor of this.cast.values())disposeModel(actor.body);this.cast.clear();
    for(const target of this.targets.values()){target.ring.geometry.dispose();target.ring.material.dispose();target.group.removeFromParent();}this.targets.clear();
  }
  update(state:GameState,focus:Vec2,title:boolean,reduced:boolean,metresPerPixel:number,camera:THREE.Camera){
    this.root.visible=!title&&!state.safehouse.inside;
    if(!this.root.visible)return;
    const seen=new Set<string>(),people=new Set<string>(),marks=new Set<string>(),livingIds=new Set(state.peds.map(p=>p.id));
    const labelRects:{left:number;right:number;top:number;bottom:number}[]=[];
    for(const actor of state.peds){
      if(!actor.id.startsWith('rare-')||actor.health<=0)continue;
      this.cameraSpace.set(actor.x,3.3,actor.z).applyMatrix4(camera.matrixWorldInverse);
      const w=metresPerPixel*90,h=metresPerPixel*25;
      labelRects.push({left:this.cameraSpace.x-w/2,right:this.cameraSpace.x+w/2,bottom:this.cameraSpace.y,top:this.cameraSpace.y+h});
    }
    for(const view of sceneryWithRam(state)){
      for(const prop of view.props){
        if(Math.hypot(prop.x-focus.x,prop.z-focus.z)>110)continue;
        const key=view.id+'/'+prop.id;seen.add(key);
        const kind=prop.kind.toLowerCase().replace(/[_\s]+/g,'-'),signature=[kind,prop.color??view.accent,prop.variant??''].join('/');
        let mesh=this.live.get(key);
        if(mesh?.signature!==signature){this.removeProp(key);mesh=undefined;}
        if(!mesh){
          const group=new THREE.Group(),moving=new THREE.Group(),model=shape(kind,prop.color??view.accent,prop.variant);
          group.name=key;group.add(moving);this.blocks(model.base,group);this.blocks(model.moving,moving);this.root.add(group);
          mesh={group,moving,signature,motion:model.motion,pivot:model.pivot};this.live.set(key,mesh);
        }
        mesh.group.position.set(prop.x,.045+(prop.y??0),prop.z);mesh.group.rotation.set(0,-(prop.heading??0),0);mesh.group.scale.setScalar(prop.scale??1);
        mesh.moving.position.set(...mesh.pivot);mesh.moving.rotation.set(0,0,0);
        const progress=THREE.MathUtils.clamp(prop.progress??(prop.status==='spent'?1:0),0,1),time=state.time;
        if(mesh.motion==='gate')mesh.moving.rotation.y=-progress*Math.PI*.46;
        else if(mesh.motion==='saw')mesh.moving.position.x=reduced||progress>=1?0:Math.sin(time*31)*.055;
        else if(mesh.motion==='bell'&&!reduced)mesh.moving.rotation.z=Math.sin(time*7)*progress*.18;
        else if(mesh.motion==='screen')mesh.moving.position.y=reduced?0:Math.sin(time*.7)*.26;
        else if(mesh.motion==='pallet')mesh.group.position.y+=progress*.85;
        else if(mesh.motion==='dial')mesh.moving.rotation.z=(.5-progress)*1.6+(prop.variant==='tripped'&&!reduced?Math.sin(time*9)*.05:0);
        else if(mesh.motion==='produce')mesh.group.position.y+=Math.sin(progress*Math.PI)*1.8;
        else if(mesh.motion==='press')mesh.moving.position.y-=(prop.variant==='pressed'?1:progress)*1.6;
        else if(mesh.motion==='swing')mesh.moving.rotation.x=reduced?0:Math.sin(time*1.6)*.36*progress;
        else if(mesh.motion==='ram'){
          if(prop.variant==='pickup')mesh.group.position.y+=1.05;
          if(prop.progress===0){mesh.group.rotation.z=Math.PI/2;mesh.group.position.y+=.43;}
        }
      }
      for(const actor of view.actors??[]){
        if(livingIds.has(actor.id)||Math.hypot(actor.x-focus.x,actor.z-focus.z)>90)continue;
        const key=view.id+'/'+actor.id;people.add(key);
        const look=rareAppearance(view.id,actor.name,actor.wardrobe),signature=actor.name+'/'+actor.color+'/'+look.wardrobe;
        let rendered=this.cast.get(key);
        if(rendered?.signature!==signature){if(rendered)disposeModel(rendered.body);rendered=undefined;}
        if(!rendered){
          const body=createCharacterMesh(actor.color,'civilian',look.wardrobe,look.skin);body.name=actor.id;dressRareActor(body,view.id,actor.id);this.root.add(body);
          rendered={body,signature};this.cast.set(key,rendered);
        }
        const body=rendered.body;body.position.set(actor.x,0,actor.z);body.rotation.set(0,-(actor.heading??Math.atan2(state.player.x-actor.x,actor.z-state.player.z)),0);
        poseCharacter(body,0,0);poseRareActor(body,actor.pose,state.time,reduced,view.id==='M01'?.91:.53);
        updateRareActorEquipment(body,state,view.id);
      }
      if(state.rare.active?.id!==view.id)continue;
      for(const target of view.targets){
        const distance=Math.hypot(target.x-state.player.x,target.z-state.player.z);if(distance>34)continue;
        const key=view.id+'/target/'+target.id;marks.add(key);
        const signature=target.label+'/'+view.accent;let marker=this.targets.get(key);
        if(!marker){
          const group=new THREE.Group();group.name=key;
          const ring=new THREE.Mesh(new THREE.RingGeometry(.76,.84,4),new THREE.MeshBasicMaterial({color:view.accent,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));
          ring.rotation.x=-Math.PI/2;ring.rotation.z=Math.PI/4;ring.position.y=.12;
          const label=new THREE.Sprite(this.label(target.label,view.accent));label.center.set(.5,0);label.position.y=1.7;label.renderOrder=12;
          group.add(ring,label);this.root.add(group);marker={group,ring,label,signature};this.targets.set(key,marker);
        }
        if(marker.signature!==signature){marker.label.material=this.label(target.label,view.accent);marker.signature=signature;}
        marker.group.position.set(target.x,.05,target.z);marker.label.visible=distance<22;
        marker.ring.scale.setScalar(target.inVehicle?2.1:1);marker.ring.material.opacity=distance<(target.radius??3.5)? .93:.48;
        if(marker.label.visible){
          const height=Math.max(.52,metresPerPixel*22),width=height*6.4;marker.label.scale.set(width,height,1);
          this.cameraSpace.set(target.x,1.75,target.z).applyMatrix4(camera.matrixWorldInverse);
          const rect={left:this.cameraSpace.x-width/2,right:this.cameraSpace.x+width/2,bottom:this.cameraSpace.y,top:this.cameraSpace.y+height};
          labelRects.sort((a,b)=>a.bottom-b.bottom);
          for(const other of labelRects){if(rect.left>=other.right||rect.right<=other.left||rect.bottom>=other.top||rect.top<=other.bottom)continue;rect.bottom=other.top+metresPerPixel*3;rect.top=rect.bottom+height;}
          marker.label.center.y=(this.cameraSpace.y-rect.bottom)/height;labelRects.push(rect);
        }
      }
    }
    for(const key of this.live.keys())if(!seen.has(key))this.removeProp(key);
    for(const [key,actor]of this.cast)if(!people.has(key)){disposeModel(actor.body);this.cast.delete(key);}
    for(const [key,target]of this.targets)if(!marks.has(key)){target.ring.geometry.dispose();target.ring.material.dispose();target.group.removeFromParent();this.targets.delete(key);}
    if(this.materials.size>80){
      const used=new Set([...this.targets.values()].map(t=>t.label.material));
      for(const [key,material]of this.materials)if(!used.has(material)){material.map?.dispose();material.dispose();this.materials.delete(key);}
    }
  }
  dispose(){this.clear();for(const material of this.materials.values()){material.map?.dispose();material.dispose();}this.materials.clear();this.unit.dispose();this.material.dispose();this.root.removeFromParent();}
}
