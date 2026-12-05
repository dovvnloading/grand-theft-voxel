import { STORM_BEATS, type StormState, type StormBeat, type StormSupport, type Household } from '../regions/act-vi';
import type { StormPreparation } from '../regions/chapter';
type Fail=(message:string)=>never;
function record(o:unknown,fail:Fail):Record<string,unknown> {
  return o!==null&&typeof o==='object'&&!Array.isArray(o)?o as Record<string,unknown>:fail('Invalid Founders’ Night record.');
}
function field<T extends string>(o:unknown,options:readonly T[],fail:Fail) {
  return o===null?null:options.includes(o as T)?o as T:fail('Invalid Founders’ Night decision.');
}
function flag(o:unknown,fail:Fail){return typeof o==='boolean'?o:fail('Invalid storm flag.');}
function count(o:unknown,max:number,fail:Fail){return typeof o==='number'&&Number.isInteger(o)&&o>=0&&o<=max?o:fail('Invalid storm progress.');}
export function readStormPrep(raw:unknown,fail:Fail):StormPreparation {
  const p=record(raw,fail);return {clinic:count(p.clinic,6,fail),union:count(p.union,6,fail),gate:flag(p.gate,fail),lanterns:p.lanterns===undefined?false:flag(p.lanterns,fail),active:field(p.active,['clinic','union','gate'] as const,fail)};
}
export function readStorm(raw:unknown,fail:Fail):StormState {
  const p=record(raw,fail),support=record(p.support,fail);
  if(typeof p.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(p.id)||typeof p.beat!=='string'||!Object.hasOwn(STORM_BEATS,p.beat))return fail('Invalid Founders’ Night checkpoint.');
  const help:StormSupport={supplies:flag(support.supplies,fail),medic:flag(support.medic,fail),workers:flag(support.workers,fail),crewGate:flag(support.crewGate,fail),memorial:flag(support.memorial,fail),
    deferredMemorial:field(support.deferredMemorial,['paint','wall','survivors','meeting','gathering','complete'],fail)};
  if(!Array.isArray(p.received)||p.received.length>2||p.received.some(h=>h!=='mill'&&h!=='company')||new Set(p.received).size!==p.received.length)return fail('Invalid shelter check-in.');
  const q:StormState={id:p.id,beat:p.beat as StormBeat,support:help,heard:count(p.heard,3,fail),exhibit:field(p.exhibit,['carbon','title'] as const,fail),
    driver:field(p.driver,['mara','kian'] as const,fail),exit:field(p.exit,['quay','depot','cut'] as const,fail),fleet:field(p.fleet,['shuttle','network','crew'] as const,fail),first:field(p.first,['mill','company'] as const,fail),
    received:[...p.received] as Household[],lastRoad:field(p.lastRoad,['market','west'] as const,fail),optionalClinic:field(p.optionalClinic,['covered','accepted','delivered'] as const,fail),
    vehicles:[],paradeCleared:p.paradeCleared===undefined?false:flag(p.paradeCleared,fail),pursuitTier:count(p.pursuitTier,5,fail),sealed:flag(p.sealed,fail)};
  const mission=STORM_BEATS[q.beat].mission;
  if(q.sealed!==(q.beat==='terminal')||q.received.length&&q.received[0]!==q.first||q.exit==='cut'&&!help.crewGate||
    mission>='M33'&&(!q.exhibit||q.heard!==3)||mission>='M34'&&(!q.driver||!q.exit)||mission==='M35'&&(q.received.length!==2||!q.fleet||!q.optionalClinic)||
    ['board','knock','unload','check'].includes(q.beat)&&(!q.fleet||!q.first))fail('Contradictory storm checkpoint.');
  return q;
}
export const STORM_MODELS:Record<string,string>={
 'storm-lamps':'union-window','storm-network':'union-window','storm-family':'union-family','storm-estate':'aster-estate',
 'end-runner':'aster-estate','end-station':'union-window','end-family':'union-window','end-booking':'union-courier','end-escort':'alder-executive','end-rival':'detective-unmarked',
 'storm-shuttle':'harbor-shuttle','storm-clinic':'union-window','storm-last-car':'aster-estate','storm-mara-loan':'aster-estate','storm-prep':'union-window'
};
