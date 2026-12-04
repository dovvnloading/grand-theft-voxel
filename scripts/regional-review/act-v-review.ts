import { createRetaliationChapter } from '../../game/core/chapter';
import { captureCheckpoint } from '../../game/core/simulation';
import { restoreSave, serializeSave } from '../../game/core/save';
import { freshRegional } from '../../game/regions/chapter';
import { A, ACT_OWNER, ACT_STEPS, freshAct, type ActBeat, type ActProgress } from '../../game/regions/act-v';
import { freshHighWater } from '../../game/high-water';
import { REGIONAL_REVIEW_PREFIX, storeCheckpoint } from '../../game/storage';
import { WORLD } from '../../game/world';
if(!import.meta.env.DEV||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Local review only');
const entries:[string,ActBeat,keyof typeof A][]=[
  ['M26 · Netmarket manifest','manifest','ice'],['M26 · Co-op van, ready to board','clinicBoard','iceBay'],['M26 · Clinic curb, loaded van','clinicUnload','clinicBay'],
  ['M27 · Cross at the Exchange','appointment','exchange'],['M27 · Crown Title exhibits','exhibits','title'],
  ['M27 · Ada’s archive','copies','ada'],['M28 · Enter the union hall','hallDoor','hall'],
  ['M28 · Inez at the table','terms','table'],['M28 · The empty chair','termsChoice','refuse'],
  ['M29 · Roz at Freight Exchange','books','bay'],['M29 · Raise the crew shutter','openCrew','shiftLine'],
  ['M29 · Denny’s telephone','dennyOffer','phone'],['M29 · Mill Road approach','millLodge','millCurb'],
  ['M29 · Company Row approach','upperLodge','upperCurb'],['M30 · Private booth entrance','boothDoor','studio'],
  ['M30 · Recorder and exhibits','record','desk'],
];
const select=document.querySelector('select')!;
entries.forEach(([n],i)=>select.add(new Option(n,String(i))));
document.querySelector('button')!.onclick=()=>{
 try {
  const [,beat,where]=entries[Number(select.value)],s=createRetaliationChapter(WORLD),mission=ACT_STEPS[beat].mission;
  const n=Number(mission.slice(1)),owner=ACT_OWNER[mission];
  Object.assign(s.retaliation!,{stage:'done',lane:'wide',gate:'south',share:'wages',handedBack:true});s.rewardLedger.push('m11_pay');
  s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  const act:ActProgress={...freshAct(),beat,extra:n>26?'delivered':null,originals:n>27||beat==='copies',copies:n>27,
    titleExit:n>27||beat==='copies'?'staff':null,inez:n>28?'cooperating':null,lease:n>29||n===29&&beat!=='books'?'crew':null,
    bairdPublic:n>=29?false:null,denny:n>29||['millLodge','upperLodge'].includes(beat)?'accepted':null,
    millLodged:n>29||beat==='upperLodge',upperLodged:n>29,masterSealed:false};
  const r=s.regional={...freshRegional(),beat:'done' as const,act,saleStarted:true,sale:'shutter' as const,copies:true,pass:'service' as const,tenants:'public' as const,denny:'spared' as const};
  const p=A[where],drive=ACT_STEPS[beat].method==='unload'||beat==='clinicBoard';
  s.protagonists.active=owner;s.protagonists.companionRetired=true;s.county.visited=s.county.announced=true;
  s.player.cash=0;s.county.east=p.x>=724;
  const car=s.vehicles.find(v=>v.id==='starter')!;
  if(drive){
    // Use a real window van and approach the door under normal vehicle input.
    Object.assign(car,{modelId:'union-window',kind:'van',driver:'player',x:p.x-(beat==='clinicBoard'?2:8.7),z:p.z,heading:Math.PI/2});
    if(beat!=='clinicBoard'){r.ride=car.id;r.cargo=beat==='clinicUnload'?'Clinic passengers and cold boxes':beat==='millLodge'?'Switchyard household':'Heron household';}
  } else {Object.assign(car,{driver:null,x:p.x+10,z:p.z+9,heading:Math.PI/2});}
  Object.assign(car.previous,{x:car.x,z:car.z,heading:car.heading});
  Object.assign(s.player,{x:drive?car.x:p.x,z:drive?car.z:p.z+(beat==='record'?-.3:.8),heading:drive?car.heading:Math.PI,vehicleId:drive?car.id:null});
  captureCheckpoint(s,WORLD);restoreSave(serializeSave(s),WORLD);storeCheckpoint(localStorage,s,WORLD,REGIONAL_REVIEW_PREFIX);
  const next = new URL('/?review=regional&mix=act-v', location.origin);
  const limit = new URLSearchParams(location.search).get('limitFps');
  if (limit) next.searchParams.set('limitFps', limit);
  if (new URLSearchParams(location.search).has('roadReview')) next.searchParams.set('roadReview','1');
  location.assign(next.href);
 }catch(e){document.querySelector('output')!.textContent=String(e);}
};
