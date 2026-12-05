import type {GameState,Objective,Vec2,WorldDefinition} from './types';
import {A} from '../regions/act-v';
import {F,preparationReady} from '../regions/act-vi';
import type {StormPreparation} from '../regions/chapter';
import {at,gap} from '../regions/atlas';
import {transferPassengers,updatePassengerTransfer,type ActHooks} from './act-v';

type Work=NonNullable<StormPreparation['active']>;
type Leg={title:string;point:Vec2;mode:'board'|'drop'|'load'|'deliver'|'foot';people?:number;door?:Vec2};
const JOBS:Record<Work,Leg[]>={
  clinic:[
    {title:'Collect the sealed supply boxes at Canal Market',point:F.market,mode:'load'},
    {title:'Deliver the supply boxes to the clinic bay',point:A.clinicBay,mode:'deliver'},
    {title:'Pick up Luis’s patient outside the union garage',point:A.switchCurb,mode:'board',people:1,door:at(198,-251)},
    {title:'Bring the patient to the clinic',point:A.clinicBay,mode:'drop',people:1,door:A.clinic},
    {title:'Collect the night staff at Breakwater Hall',point:A.hallCurb,mode:'board',people:2,door:A.hall},
    {title:'Get the night staff safely to Low Ward',point:A.clinicBay,mode:'drop',people:2,door:A.clinic}],
  union:[
    {title:'Meet the retired dockers at Union Garage',point:A.switchCurb,mode:'board',people:2,door:at(198,-251)},
    {title:'Bring the dockers to the Breakwater reunion',point:A.hallCurb,mode:'drop',people:2,door:A.hall},
    {title:'Meet the steward outside the hall',point:A.hall,mode:'foot'},
    {title:'Open the side entrance for the wage meeting',point:at(-287,51),mode:'foot'},
    {title:'Collect the signed minutes at the long table',point:A.table,mode:'foot'},
    {title:'Deliver the minutes to the independent mediator',point:at(34,-648),mode:'foot'}],
  gate:[{title:'Collect the emergency lanterns at Freight Exchange',point:F.bayVan,mode:'load'},
    {title:'Deliver Reva’s lanterns to the public dispatch curb',point:A.switchCurb,mode:'deliver'}]
};
const RIDE='storm-prep';
function leg(s:GameState){
  const p=s.regional?.stormPrep,k=p?.active;if(!p||!k)return;
  const n=k==='gate'?(p.lanterns?1:0):p[k];return JOBS[k][n];
}
export function startPreparation(s:GameState,job:Work|'defer'){
  if(s.rampage?.active||s.rail?.ride||s.regional?.storm||!preparationReady(s))return false;
  const r=s.regional!,p=r.stormPrep??={active:null,clinic:0,union:0,gate:false};
  if(job==='defer'){
    if(!p.active)return false;
    if(p.active==='gate')p.lanterns=false;
    else if(p[p.active]%2===1)p[p.active]--;
    p.active=null;r.ride=null;r.cargo=null;delete r.transport;return true;
  }
  if(p.active||r.memorial?.active||s.wanted.phase!=='clear'||s.sideJob.active||s.businesses.active||s.night.active||s.racing.active||s.rare.active||r.cargo)return false;
  if(job==='gate'?p.gate:p[job]>=JOBS[job].length)return false;
  p.active=job;return true;
}
function ready(s:GameState,l:Leg){
  if(s.recoveryTimer>0||s.wanted.phase!=='clear')return false;
  const car=s.vehicles.find(v=>v.id===s.player.vehicleId);
  return l.mode==='foot'?!car&&gap(s.player,l.point)<2.7:car?.id===RIDE&&Math.abs(car.speed)<.9&&gap(car,l.point)<8;
}
export function prepPrompt(s:GameState){const l=leg(s);return l&&ready(s,l)?l.title:null;}
export function prepObjective(s:GameState):Objective|null{
  const l=leg(s);if(!l)return null;
  const car=s.vehicles.find(v=>v.id===RIDE&&v.health>0);
  const pickup=l.mode!=='foot'&&s.player.vehicleId!==RIDE;
  return {mission:'M30',label:'OCTOBER 30 · STORM PREPARATION',title:pickup?'Collect the relief van':l.title,detail:pickup?l.title:'Return to the preparation journal when your shift is finished.',target:pickup?car??F.bayVan:l.point,progress:0};
}
export function prepUse(s:GameState,w:WorldDefinition,h:ActHooks){
  const l=leg(s);if(!l||!ready(s,l))return false;
  const p=s.regional!.stormPrep!,job=p.active!;
  const finish=()=>{
    if(p.active!==job)return;
    const r=s.regional!;
    if(l.mode==='board'||l.mode==='load'){r.ride=RIDE;r.cargo=l.mode==='board'?'Storm volunteers':'Storm supplies';}
    if(l.mode==='drop'||l.mode==='deliver'){r.ride=null;r.cargo=null;delete r.transport;}
    if(job==='gate'){if(p.lanterns){p.gate=true;p.lanterns=false;p.active=null;}else p.lanterns=true;}
    else {p[job]++;if(p[job]%2===0)p.active=null;}
    if(!p.active)h.notice(job==='gate'?'The yard crew will hold the gate on Founders’ Night.':'Shift finished. The journal has your remaining preparation work.');
    h.save();
  };
  if(l.mode==='board'||l.mode==='drop')transferPassengers(s,w,h,'preparation-'+job,l.door??l.point,l.mode==='board',l.people??1,finish);
  else {h.door();finish();}
  return true;
}
export function prepStep(s:GameState,h:ActHooks,dt:number){
  const l=leg(s);if(!l)return;
  if(updatePassengerTransfer(s,dt))return;
  const previous=s.vehicles.find(v=>v.id===RIDE);
  if(previous&&previous.health<=0){s.recoveryReason='regional_transport';s.recoveryTimer=1.4;return;}
  if(!previous&&gap(s.player,F.bayVan)<160)h.spawn(RIDE,'union-window',F.bayVan,Math.PI/2);
}
