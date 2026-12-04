import type { GameInput, GameState } from '../../game/core/types';
import { activeAct } from '../../game/core/act-v';
import { rateCollisionWorld } from '../../game/core/retaliation-rate';
import { playableWorld } from '../../game/bellwether';
import { WORLD } from '../../game/world';
import { ACT_DRIVES } from './act-v-drives';
import { ActRoadDrive } from './act-v-driving';

/** Local review drives through the regular player input path. A manual control immediately takes the wheel. */
export function roadPanel(state:()=>GameState){
  let drive:ActRoadDrive|undefined;
  let name='';
  const panel=document.createElement('aside'),button=document.createElement('button'),status=document.createElement('output');
  Object.assign(panel.style,{position:'fixed',right:'12px',top:'28%',zIndex:'28',padding:'7px',background:'#28262e',
    color:'#ede7e3',font:'12px sans-serif',maxWidth:'215px'});
  button.type='button';button.textContent='Drive current road leg';
  status.style.display='block';status.setAttribute('aria-label','Continuous driving review');panel.append(button,status);document.body.append(panel);
  const stop=(text:string)=>{drive=undefined;button.textContent='Drive current road leg';status.textContent=text;};
  button.onclick=()=>{
    if(drive){stop('Back to manual driving.');return;}
    const s=state(),car=s.vehicles.find(v=>v.id===s.player.vehicleId),leg=ACT_DRIVES.find(l=>l.beat===activeAct(s));
    if(!car||!leg){stop('Start a driving objective in its vehicle.');return;}
    name=leg.label;
    try{drive=new ActRoadDrive(car,leg.to,rateCollisionWorld(s,playableWorld(s,WORLD)));button.textContent='Return to manual driving';status.textContent=name;}
    catch(error){stop(String(error));}
  };
  let shown=-1;
  return (s:GameState,input:GameInput,dt:number):GameInput=>{
    if(!drive)return input;
    if(s.player.vehicleId!==drive.car.id||input.interact||input.throttle||input.steer||input.brake||input.handbrake){
      stop('Manual control.');return input;
    }
    const controls=drive.controls(s,input,dt);
    const m=Math.floor(drive.travelled/10)*10;
    if(m!==shown){shown=m;status.textContent=name+' · '+m+' m driven';}
    if(drive.arrived)stop(name+' · parked after '+Math.round(drive.travelled)+' m · vehicle '+Math.round(drive.car.health)+'%');
    return controls;
  };
}
