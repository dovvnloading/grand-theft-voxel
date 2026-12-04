import { END_BEATS, isDecember, type FinaleState, type EndBeat, type Load, type Booking } from '../regions/finale';
import type { RegionalProgress } from '../regions/chapter';

export function readFinale(raw:unknown,r:RegionalProgress,fail:(message:string)=>never):FinaleState {
  if (!r.storm?.sealed || !raw || typeof raw!=='object' || Array.isArray(raw)) return fail('Finale requires a sealed South Ferry arrival.');
  const p=raw as Record<string,unknown>;
  if(typeof p.beat!=='string'||!Object.hasOwn(END_BEATS,p.beat))return fail('Unknown finale checkpoint.');
  const beat=p.beat as EndBeat,route=END_BEATS[beat].route;
  const yes=(v:unknown)=>typeof v==='boolean'?v:fail('Invalid finale flag.');
  if(p.route!==route||!['mara','studio','counsel','cross','gone'].includes(String(p.papers)))return fail('Invalid finale route or custody.');
  if(![null,'staff','equipment'].includes(p.first as null|Load)||!Array.isArray(p.delivered)||p.delivered.length>2||
    p.delivered.some(x=>x!=='staff'&&x!=='equipment')||new Set(p.delivered).size!==p.delivered.length||
    p.delivered.length>0&&p.delivered[0]!==p.first)return fail('Invalid studio load sheet.');
  if(![null,'exclusive','crew','declined'].includes(p.booking as Booking|null)||
    p.booking==='crew'&&(r.act?.lease!=='crew'||r.tenants!=='quiet')||p.booking==='exclusive'&&r.act?.lease!=='financed')return fail('Invalid waterfront booking.');
  const checkpoint=p.convoyCheckpoint;
  if(typeof checkpoint!=='number'||!Number.isInteger(checkpoint)||checkpoint<0||checkpoint>2)return fail('Invalid convoy rendezvous.');
  const f:FinaleState={route,beat,first:p.first as Load|null,delivered:[...p.delivered] as Load[],booking:p.booking as Booking|null,
    papers:p.papers as FinaleState['papers'],authorized:yes(p.authorized),outboundSafe:yes(p.outboundSafe),stayersSafe:yes(p.stayersSafe),credits:yes(p.credits),convoyCheckpoint:checkpoint,searchStarted:yes(p.searchStarted)};
  if(f.authorized&&(route!=='books'||f.delivered.length!==2)||f.stayersSafe&&!f.outboundSafe||
    route!=='books'&&(f.delivered.length||f.first!==null||f.papers==='studio'||f.papers==='counsel')||
    route!=='city'&&(f.booking!==null||f.papers==='cross')||route!=='dawn'&&(f.outboundSafe||f.stayersSafe||f.papers==='gone')||
    f.credits&&!['aLawyer','bAide','cPier'].includes(beat))return fail('Contradictory finale progress.');
  if(route==='books'){
    const beforeOrder=beat==='aFile'||beat==='aOrder',hauling=beat==='aLoad'||beat==='aDrop';
    const released=beat==='aCounsel'||isDecember(f);
    const expectedPapers=isDecember(f)?'counsel':released||beat==='aFile'?'mara':'studio';
    const validLoads=beforeOrder?f.first===null&&f.delivered.length===0:hauling?f.first!==null&&f.delivered.length<2:f.delivered.length===2;
    if(!validLoads||f.authorized!==released||f.papers!==expectedPapers)return fail('The studio load sheet and evidence handoff disagree.');
  }else if(route==='city'){
    const unbooked=['bConvoy','bTable','bOrder','bCrew'].includes(beat);
    const signed=beat==='bRefusal'||beat==='bLeave'||isDecember(f);
    if(unbooked!==(f.booking===null)||f.papers!==(signed?'cross':'mara')||
      beat==='bCrew'&&r.act?.lease!=='crew'||beat==='bClose'&&f.booking!=='declined'||beat==='bStage'&&f.booking==='declined')
      return fail('The waterfront booking and evidence handoff disagree.');
  }else{
    const firstHome=!['cList','cBoard','cFerry'].includes(beat);
    const bothHome=firstHome&&beat!=='cReturn'&&beat!=='cHome';
    const discarded=bothHome&&beat!=='cRail';
    if(f.outboundSafe!==firstHome||f.stayersSafe!==bothHome||f.papers!==(discarded?'gone':'mara'))
      return fail('The departure register and evidence handoff disagree.');
  }
  return f;
}
