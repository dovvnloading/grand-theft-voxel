import type { GameInput, GameState } from '../../game/core/types';
import {finaleWalkPanel} from './finale-walk';
import {earlyLeadPanel} from './early-lead-controls';
import {objectiveFor} from '../../game/core/simulation';
import {F} from '../../game/regions/act-vi';
import {stormObjective} from '../../game/core/act-vi';
import { activeAct } from '../../game/core/act-v';
import { rateCollisionWorld } from '../../game/core/retaliation-rate';
import { playableWorld } from '../../game/bellwether';
import { WORLD } from '../../game/world';
import { ACT_DRIVES } from './act-v-drives';
import { ActRoadDrive } from './act-v-driving';

/** Local review drives through the regular player input path. A manual control immediately takes the wheel. */
export function roadPanel(state:()=>GameState){
  const early=new URLSearchParams(location.search).has('earlyLeadReview');
  let drive:ActRoadDrive|undefined;
  let name='';
  const panel=document.createElement('aside'),button=document.createElement('button'),status=document.createElement('output');
  Object.assign(panel.style,{position:'fixed',right:'12px',top:'28%',zIndex:'28',padding:'7px',background:'#28262e',
    color:'#ede7e3',font:'12px sans-serif',maxWidth:'215px'});
  button.type='button';button.textContent='Drive current road leg';
  status.style.display='block';status.setAttribute('aria-label','Continuous driving review');panel.append(button,status);document.body.append(panel);
  const alternatives=document.createElement('select');alternatives.setAttribute('aria-label','Driving review route');
  let optionsFor='';
  const routes:Record<string,Array<[string,keyof typeof F]>>={
    escape:[['Public quay','quay'],['Depot road','depot'],['Rostered crew gate','cut']],
    search:[['Memorial road','westRoad'],['Market road','marketRoad']],
    shake:[['Waterfront loop','depot'],['Public memorial road','westRoad'],['Market return','marketRoad']],
    lastTail:[['Market turn','marketRoad'],['West return','westRoad'],['South Ferry approach','ferryPark']],
    unload:[['Receiving curb','curb'],['East curb','eastCurb']]
  };
  function refreshRoutes(s:GameState){
    const beat=s.regional?.storm?.beat??'',entries=routes[beat]??[],key=beat+'-'+!!s.regional?.storm?.support.crewGate;
    if(key===optionsFor)return;optionsFor=key;
    alternatives.replaceChildren(new Option('Current objective',''));
    for(const [name,site] of entries)if(site!=='cut'||s.regional?.storm?.support.crewGate)alternatives.add(new Option(name,site));
    alternatives.hidden=!entries.length;
  }
  alternatives.hidden=true;panel.prepend(alternatives);
  const stop=(text:string)=>{drive=undefined;button.textContent='Drive current road leg';status.textContent=text;};
  button.onclick=()=>{
    if(drive){stop('Back to manual driving.');return;}
    const s=state(),car=s.vehicles.find(v=>v.id===s.player.vehicleId),objective=early?objectiveFor(s,WORLD):stormObjective(s);
    const selected=alternatives.value as keyof typeof F;
    const leg=objective&&selected?{to:F[selected],label:alternatives.selectedOptions[0].text}:objective?.target?{to:objective.target,label:objective.title}:ACT_DRIVES.find(l=>l.beat===activeAct(s));
    if(!car||!leg){stop('Start a driving objective in its vehicle.');return;}
    name=leg.label;
    try{drive=new ActRoadDrive(car,leg.to,rateCollisionWorld(s,playableWorld(s,WORLD)));button.textContent='Return to manual driving';status.textContent=name;}
    catch(error){stop(String(error));}
  };
  const walk=early?earlyLeadPanel(panel,state):new URLSearchParams(location.search).has('finaleReview')?finaleWalkPanel(panel,state):undefined;
  let shown=-1;
  return (s:GameState,input:GameInput,dt:number):GameInput=>{
    refreshRoutes(s);
    const localControls=walk?.(s,input,dt)??input;
    if(!drive)return localControls;
    if(s.player.vehicleId!==drive.car.id||localControls.interact||input.throttle||input.steer||input.brake||input.handbrake){
      stop('Manual control.');return localControls;
    }
    const controls=drive.controls(s,input,dt);
    const m=Math.floor(drive.travelled/10)*10;
    if(m!==shown){shown=m;status.textContent=name+' · '+m+' m driven';}
    if(drive.arrived)stop(name+' · parked after '+Math.round(drive.travelled)+' m · vehicle '+Math.round(drive.car.health)+'%');
    return controls;
  };
}
