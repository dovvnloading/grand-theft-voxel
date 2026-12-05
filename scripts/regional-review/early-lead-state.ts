import { createM03ChapterState, createMercerChapter } from '../../game/core/chapter';
import { actorSnapshots, spawnM03Actors } from '../../game/core/actors';
import { captureCheckpoint, interact } from '../../game/core/simulation';
import { M03_ENCOUNTER } from '../../game/m03-content';
import { PLACES } from '../../game/people-like-us';
import { FRIDAY, fridayTicket } from '../../game/friday-list';
import { WORLD } from '../../game/world';

export function rescueArrival(){
  const s=createM03ChapterState(WORLD);
  Object.assign(s.campaign,{stage:'m03_return',workerRecruited:true,m03Approach:'quiet'});
  spawnM03Actors(s);const worker=s.peds.find(p=>p.id==='m03-worker')!;
  Object.assign(worker,M03_ENCOUNTER.delivery,{mode:'following',vehicleId:null});
  for(const guard of s.peds.filter(p=>p.role==='guard'))guard.mode='retreat';
  Object.assign(s.player,{x:(M03_ENCOUNTER.contact.x+worker.x)/2,z:(M03_ENCOUNTER.contact.z+worker.z)/2,vehicleId:null});
  s.checkpoint.peds=actorSnapshots(s);captureCheckpoint(s,WORLD);
  return s;
}
export function earlyReviewState(start:string){
  if(start==='m07'){
    const s=createMercerChapter(WORLD);
    Object.assign(s.story,{stage:'m07_offer',mercer:'protected'});
    s.rewardLedger.push('m06_pay');s.player.cash+=340;s.stats.completedJobs++;
    Object.assign(s.player,PLACES.saint,{vehicleId:null});captureCheckpoint(s,WORLD);return s;
  }
  const s=rescueArrival();
  if(start==='rescue')return s;
  interact(s,WORLD);
  Object.assign(s.player,FRIDAY.phone,{vehicleId:null});interact(s,WORLD);
  if(start==='parking'){
    const car=s.vehicles.find(v=>v.id==='friday-runabout')!;
    const at={x:FRIDAY.visitorParking.x-32,z:-326,heading:Math.PI/2};
    Object.assign(car,at,{driver:'player'});Object.assign(car.previous,at);
    Object.assign(s.player,at,{vehicleId:car.id});captureCheckpoint(s,WORLD);
  }
  if(start==='freight'){
    Object.assign(s.player,fridayTicket(s),{vehicleId:null});captureCheckpoint(s,WORLD);
  }
  return s;
}
