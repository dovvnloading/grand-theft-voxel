import {createRetaliationChapter} from '../../game/core/chapter';
import {captureCheckpoint,stepGame,FIXED_STEP,EMPTY_INPUT} from '../../game/core/simulation';
import {freshRegional} from '../../game/regions/chapter';
import {freshHighWater} from '../../game/high-water';
import {A,freshAct} from '../../game/regions/act-v';
import {F,freshStorm,STORM_BEATS,stormOwner,rideFor,type StormBeat} from '../../game/regions/act-vi';
import {WORLD} from '../../game/world';
export function stormReviewState(crew:boolean,guest:boolean,cooperating:boolean,beat:StormBeat|'preparation'='preparation',roster=false){
  const s=createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!,{stage:'done',lane:'wide',gate:'south',share:'wages',handedBack:true});s.rewardLedger.push('m11_pay');
  s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  const r=s.regional={...freshRegional(),beat:'done',copies:true,saleStarted:true,sale:'shutter',denny:'spared',tenants:'public',pass:guest?'invited':'service',
    act:{...freshAct(),beat:'preparation',extra:'delivered',titleExit:'staff',originals:true,copies:true,inez:cooperating?'cooperating':'excluded',
    lease:crew?'crew':'financed',bairdPublic:false,denny:'declined',millLodged:true,upperLodged:true,masterSealed:true}} as ReturnType<typeof freshRegional>;
  s.player.cash=0;s.protagonists.companionRetired=true;
  Object.assign(s.player,A.street,{vehicleId:null});Object.assign(s.protagonists.poses.kian,crew?F.crew:F.financed,{vehicleId:null});
  const car=s.vehicles.find(v=>v.id==='starter')!;
  Object.assign(car,{driver:null,x:365,z:-557});Object.assign(car.previous,{x:car.x,z:car.z});
  if(roster)r.stormPrep={active:null,clinic:6,union:6,gate:true};
  if(beat!=='preparation'){
    const q=r.storm=freshStorm('review-'+beat,{supplies:true,workers:roster&&cooperating,crewGate:roster,medic:roster,memorial:false,deferredMemorial:null});
    q.beat=beat;const mission=STORM_BEATS[beat].mission;
    if(mission>='M33'){q.exhibit='carbon';q.heard=3;}
    if(mission>='M34'){q.driver='mara';q.exit='quay';}
    if(mission==='M35'){q.fleet=crew?'crew':'network';q.first='company';q.received=['company','mill'];q.optionalClinic='covered';}
    if(mission==='M34'&&beat!=='fleet')q.fleet=crew?'crew':cooperating?'shuttle':'network';
    if(['knock','board','unload','check','clinicOffer'].includes(beat))q.first='mill';
    if(beat==='clinicOffer')q.received=['mill','company'];
    const at=beat==='open'?(crew?F.crew:F.financed):beat==='admit'?(guest?F.guest:F.service):F[STORM_BEATS[beat].site];
    s.protagonists.active=stormOwner(q);Object.assign(s.player,at);Object.assign(s.protagonists.poses[s.protagonists.active],at,{vehicleId:null});
    if(beat==='escape'){
      q.beat='seat';Object.assign(s.player,F.getaway);
      stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      const van=s.vehicles.find(v=>v.id==='storm-lamps')!;
      if(!van)throw Error('Relief van could not enter the assembly apron.');
      q.beat='escape';q.driver=crew?'kian':'mara';q.pursuitTier=2;
      Object.assign(s.wanted,{phase:'alert',tier:2,lastKnown:{x:van.x,z:van.z}});
      s.protagonists.active=q.driver;Object.assign(van,{driver:'player'});
      Object.assign(s.player,{x:van.x,z:van.z,heading:van.heading,vehicleId:van.id});
      Object.assign(s.protagonists.poses[q.driver==='kian'?'mara':'kian'],{x:van.x,z:van.z,vehicleId:null});
      r.cargo='Both leads';r.ride=van.id;
    }
    if(beat==='unload'){
      q.received=['mill'];q.first='mill';
      const fleet=rideFor(q);q.beat='knock';Object.assign(s.player,fleet.park);
      stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      const assigned=s.vehicles.find(v=>v.id===fleet.id);
      if(!assigned)throw Error('Assigned review vehicle could not enter the loading lane.');
      Object.assign(assigned,F.eastCurb,{driver:'player',heading:Math.PI/2});Object.assign(assigned.previous,F.eastCurb,{heading:assigned.heading});
      Object.assign(s.player,F.eastCurb,{vehicleId:assigned.id,heading:assigned.heading});q.beat='unload';
      r.cargo='Company Row household';r.ride=assigned.id;
    }
    if(beat==='admit')Object.assign(s.protagonists.poses.kian,F.getaway);
    if(mission==='M34')Object.assign(s.protagonists.poses.mara,F.sideExit);
  }
  captureCheckpoint(s,WORLD);return s;
}
