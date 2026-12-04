import type {GameInput,GameState,Vec2} from '../../game/core/types';
import {interactionPrompt,objectiveFor} from '../../game/core/simulation';
import {findFootRoute,clearFootSegment} from '../../game/core/foot-navigation';
import {vehicleExitPositions} from '../../game/core/vehicle-footprint';
import {FRIDAY as F} from '../../game/friday-list';
import {fridaySill} from '../../game/core/friday-list';
import {forkSocket} from '../../game/core/fork-pockets';
import {PLACES,relayCurb,passenger} from '../../game/people-like-us';
import {captureCheckpoint} from '../../game/core/simulation';
import {REGIONAL_REVIEW_PREFIX,storeCheckpoint} from '../../game/storage';
import {vehicleContact,vehicleObstacleContact} from '../../game/core/vehicle-footprint';
import {WORLD} from '../../game/world';

const gap=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Opt-in local review. Each assist supplies ordinary controller input. Manual input cancels it. */
export function earlyLeadPanel(panel:HTMLElement,state:()=>GameState){
  const select=document.createElement('select'),button=document.createElement('button'),act=document.createElement('button'),status=document.createElement('output');
  select.setAttribute('aria-label','Early story review action');button.textContent='Start selected action';act.textContent='Interact (E)';
  for(const el of [select,button,act,status]){el.style.display='block';panel.appendChild(el);}
  status.setAttribute('aria-label','Early story state');
  for(const [id,label] of [['goal','Walk to objective'],['phone','Diner receiver'],['runabout','Estate at diner'],['lift','Forklift step'],['worker','Worker at rota'],['roz','Roz’s dispatch cage'],['singerSlip','Nia’s escort slip'],['workerSlip','Kit’s escort slip'],['car','Current driver’s car'],['approach','Drive to fork pockets'],['raise','Raise the skid'],['dock','Drive to van sill'],['lower','Lower the skid'],['door','Clear the contested pickup']])select.add(new Option(label,id));
  let path:Vec2[]=[],mode='',pressed=false,needsRelease=false,frames=0,stationary=0,last:Vec2={x:0,z:0},result='';
  const curb=document.createElement('button');curb.textContent='Load checkpoint at fare curb';panel.appendChild(curb);
  curb.onclick=()=>{
    const s=state(),q=s.story,car=s.vehicles.find(v=>v.id===s.player.vehicleId);
    if(!car||!q.first||!['m07_pick','m07_ride'].includes(q.stage)){result='Choose a rider and enter the car first.';return;}
    const rider=passenger(q),key=q.stage==='m07_pick'?rider:rider==='nia'?'stageDoor':'garage',at=relayCurb(key);
    const legal=[0,1,-1,2,-2].map(dx=>({...car,x:at.x+dx,z:at.z,heading:Math.PI/2})).find(p=>!WORLD.obstacles.some(o=>vehicleObstacleContact(p,o,.2))&&!s.vehicles.some(v=>v!==car&&vehicleContact(v,p,.2)));
    if(!legal){result='This curb is occupied.';return;}
    Object.assign(car,{x:legal.x,z:legal.z,heading:legal.heading,vx:0,vz:0,speed:0});Object.assign(car.previous,{x:car.x,z:car.z,heading:car.heading});
    Object.assign(s.player,{x:car.x,z:car.z,heading:car.heading});
    captureCheckpoint(s,WORLD);storeCheckpoint(localStorage,s,WORLD,REGIONAL_REVIEW_PREFIX+'early-leads:');location.reload();
  };
  act.onclick=()=>{pressed=true;mode='';};
  button.onclick=()=>{
    const s=state(),id=select.value;path=[];mode=id;frames=0;stationary=0;last={...s.player};result='';
    if(['approach','raise','dock','lower','door'].includes(mode))return;
    const carId=id==='car'?(s.protagonists.active==='kian'?'m07-reva-wagon':'m07-house-car'):id==='runabout'?'friday-runabout':id==='lift'?F.lift.id:'';
    const vehicle=s.vehicles.find(v=>v.id===carId);
    const target=vehicle?vehicleExitPositions(vehicle,1.95).filter(p=>clearFootSegment(p,p,WORLD,.5)).sort((a,b)=>gap(s.player,a)-gap(s.player,b))[0]:
      id==='phone'?F.phone:id==='worker'?F.worker:id==='roz'?F.desk:id==='singerSlip'?PLACES.singerSlip:id==='workerSlip'?PLACES.workerSlip:id==='goal'?objectiveFor(s,WORLD).target:null;
    if(s.player.vehicleId||!target){mode='';result='Get out or select an available target.';return;}
    path=findFootRoute(s.player,target,WORLD,.5).slice(1);
  };
  return (s:GameState,input:GameInput,dt:number):GameInput=>{
    const car=s.vehicles.find(v=>v.id===s.player.vehicleId),f=s.friday;
    curb.hidden=!s.story.stage.startsWith('m07_')||!car;
    if(s.tick%12===0)status.textContent=[s.protagonists.active, s.story.stage.startsWith('m07')?s.story.stage+' · '+s.story.fares+' delivered':f?.stage??'rescue',car?.name??'on foot',Math.round(s.player.x)+', '+Math.round(s.player.z),f?.stage==='load'?'forks '+f.forks.toFixed(2)+' m · '+(f.load.attached?'carrying':'free'):'',interactionPrompt(s,WORLD)??objectiveFor(s,WORLD).title,result].filter(Boolean).join(' · ');
    if(pressed){pressed=false;needsRelease=true;return {...input,interact:true};}
    if(needsRelease){needsRelease=false;return {...input,interact:false};}
    if(input.interact||input.throttle||input.moveX||input.moveZ||input.steer||input.attack){mode='';path=[];}
    if(!mode)return input;
    frames++;
    if(mode==='door'){
      const enemy=s.peds.filter(p=>p.id.startsWith('story-')&&p.role==='incident-hostile'&&p.health>0&&p.mode!=='retreat').sort((a,b)=>gap(a,s.player)-gap(b,s.player))[0];
      if(car||!enemy||frames>750){mode='';return input;}
      const d=Math.max(.01,gap(s.player,enemy)),x=(enemy.x-s.player.x)/d,z=(enemy.z-s.player.z)/d;
      return {...input,weaponSlot:frames===1?0:undefined,moveX:d>1.48?x:0,moveZ:d>1.48?z:0,sprint:d>4,aimX:x,aimZ:z,deliberateAim:true,attack:d<2.6&&frames%22===0,dodge:enemy.mode==='windup'&&enemy.actionTimer<.18&&frames%7===0};
    }
    if(['approach','dock','raise','lower'].includes(mode)){
      if(!car||car.id!==F.lift.id||f?.stage!=='load'){mode='';return input;}
      if(mode==='raise'||mode==='lower'){
        if(mode==='raise'&&f.forks>1.22||mode==='lower'&&f.forks<=.001){mode='';return input;}
        return {...input,throttle:mode==='raise'?1:-1,yardWork:true};
      }
      const target=mode==='dock'?fridaySill(s):f.load,socket=forkSocket(car);
      const d=(target.x-socket.x)*Math.sin(car.heading)-(target.z-socket.z)*Math.cos(car.heading);
      if(Math.abs(d)<.11&&car.speed<.22){mode='';return {...input,brake:1};}
      const speed=car.vx*Math.sin(car.heading)-car.vz*Math.cos(car.heading),desired=Math.sign(d)*Math.min(2.6,Math.abs(d)*1.4);
      return Math.abs(speed)>Math.abs(desired)+.1?{...input,brake:.8}:{...input,throttle:Math.max(-.7,Math.min(.7,(desired-speed)*.8))};
    }
    while(path.length&&gap(s.player,path[0])<(path.length===1?1:.7))path.shift();
    if(!path.length||car){mode='';return input;}
    stationary=gap(s.player,last)<dt*.15?stationary+dt:0;last={x:s.player.x,z:s.player.z};
    if(stationary>2.5){mode='';result='Path blocked. Walk around the obstacle.';return input;}
    const p=path[0],d=gap(p,s.player);
    return {...input,moveX:(p.x-s.player.x)/d,moveZ:(p.z-s.player.z)/d,sprint:d>3};
  };
}
