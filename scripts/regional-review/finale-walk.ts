import type {GameInput,GameState,Vec2} from '../../game/core/types';
import { END_BEATS, END_SITES as L } from '../../game/regions/finale';
import {finaleObjective} from '../../game/core/finale';
import {findFootRoute,clearFootSegment} from '../../game/core/foot-navigation';
import {playableWorld} from '../../game/bellwether';
import {WORLD} from '../../game/world';
import {gap} from '../../game/regions/atlas';
import {vehicleExitPositions} from '../../game/core/vehicle-footprint';
/** Opt-in rehearsal: the walker supplies ordinary directional input and stops for each interaction. */
export function finaleWalkPanel(panel:HTMLElement,state:()=>GameState){
  const button=document.createElement('button'),select=document.createElement('select'),out=document.createElement('output');
  button.textContent='Walk to next interaction';button.type='button';select.setAttribute('aria-label','Walking review target');out.setAttribute('aria-label','Walking review progress');
  for(const el of [select,button,out]){el.style.display='block';panel.append(el);}
  const transfer=document.createElement('output');transfer.style.display='block';transfer.setAttribute('aria-label','Passenger and checkpoint review');panel.append(transfer);
  let path:Vec2[]=[],beat='',key='',last:Vec2={x:0,z:0},stuck=0;
  const options:Record<string,Array<[string,keyof typeof L]>>={aFile:[['Mara’s estate','ferryCar']],aCounsel:[['Mara’s estate','studioParking']],aOrder:[['Engineers first','staff'],['Transmitter first','equipment']],bOrder:[['Booking desk','sign'],['Crew desk','refer'],['Returns tray','refuse']],bCrew:[['Put the amendment to the buyer','refer'],['Decline the booking','refuse']]};
  button.onclick=()=>{
    const s=state(),f=s.regional?.finale,o=finaleObjective(s);if(!f||!o?.target||s.player.vehicleId){out.textContent='Get out or switch to the lead on this objective.';return;}
    const world=playableWorld(s,WORLD),offerCar=(f.beat==='aFile'||f.beat==='aCounsel')&&!!select.value;
    const target=(offerCar?s.vehicles.find(v=>v.id==='end-runner'):null)??(select.value?L[select.value as keyof typeof L]:o.target);
    const vehicle=s.vehicles.find(v=>gap(v,target)<.1);
    const dest=vehicle?vehicleExitPositions(vehicle,1.75).filter(v=>clearFootSegment(v,v,world,.5)).sort((a,b)=>gap(a,s.player)-gap(b,s.player))[0]:target;
    if(!dest){out.textContent='The door is blocked.';return;}
    path=findFootRoute(s.player,dest,world,.5).slice(1);beat=f.beat;last={x:s.player.x,z:s.player.z};stuck=0;out.textContent=path.length?'Walking to '+o.title:'Already at the interaction';
  };
  return (s:GameState,input:GameInput,dt:number):GameInput=>{
    const f=s.regional?.finale,b=f?.beat??'';
    if(f&&s.tick%30===0){
      const events=s.events.filter(e=>e.key==='regional_notice'||e.key==='story_passenger_door'||e.type==='recovery'||e.key==='disturbance_reported'||e.type==='pursuit'&&e.text).slice(-3);
      const walkers=s.peds.filter(p=>p.id.startsWith('act-transfer-')).length;
      transfer.textContent=[b,'('+Math.round(s.player.x)+', '+Math.round(s.player.z)+')',s.wanted.phase,walkers+' walking',s.recoveryTimer>0?s.recoveryReason:'',events.map(e=>e.key==='story_passenger_door'?'door':e.key==='checkpoint_recovered'?'restored':e.text??e.key).join(' / ')].filter(Boolean).join(' · ');
    }
    if(key!==b){select.replaceChildren(new Option('Current objective',''));for(const [label,id] of options[b]??[])select.add(new Option(label,id));select.style.display=options[b]?'block':'none';key=b;}
    if(!f||b!==beat||s.player.vehicleId||input.moveX||input.moveZ||input.interact){path=[];return input;}
    while(path.length&&gap(s.player,path[0])<(path.length===1?.95:.65))path.shift();
    if(!path.length){if(beat===b&&out.textContent?.startsWith('Walking'))out.textContent='Arrived on foot';return input;}
    const p=path[0],d=gap(p,s.player);stuck=gap(s.player,last)<dt*.2?stuck+dt:0;last={x:s.player.x,z:s.player.z};
    if(stuck>2.4){path=[];out.textContent='Path blocked. Take manual control.';return input;}
    return {...input,moveX:(p.x-s.player.x)/d,moveZ:(p.z-s.player.z)/d,sprint:d>3};
  };
}
