import { dispatchOffice } from './dispatch-office';
import { fridayObjective } from './core/friday-list';
import { fridayBusy, maraNextShift } from './friday-list';
import { FERRY_OPTIONS } from './regions/act-vi';
import { bookingPaper, custody, endTitle, endMission, ENDINGS, isDecember } from './regions/finale';
import { stormObjective } from './core/act-vi';
import { STORM_BEATS, STORM_TITLES } from './regions/act-vi';
import { actObjective, prepNotes } from './core/act-v';
import { ACT_V_TITLES } from './regions/act-v';
import { REGIONAL_TITLES, chapterNumber } from './regions/chapter';
import { regionalObjective } from './core/regional-campaign';
import { BEATS, BEAT_ORDER, HIGH_WATER, type HighMission } from './high-water';
import { highObjective } from './core/high-water';
import { PEOPLE_JOBS, STAGES, storyEntries, storyJob } from './people-like-us';
import { storyObjective } from './core/people-like-us';
import { rateObjective } from './core/retaliation-rate';
import { freightValue } from './retaliation-rate';
import { countyProgress, countyOpen, lockText } from './bellwether';
import { countyObjective } from './core/bellwether';
import { TEST_DONE, PUMP_STOP, SHOP_RETURN } from './siren-test';
import { cityContract } from './city-activities';
import { PROLOGUE_STAGES } from './content';
import { courtesyDebrief, courtesyTalking } from './core/mission05';
import type { GameState } from './core/types';
import { isAmbition } from './ambitions';
import { rareDefinition } from './rare-events';
import { rareView } from './core/rare-events';

const firstJob = [
  'Answer the Harbor Master payphone', 'Bring the Aster to Rook & Venn', 'Take Denny’s signed repo ticket',
  'Collect the Crown fleet sedan', 'Lose the tail', 'Bring the satchel back to the yard', 'Open the satchel with Denny',
];



export function missionJournal(s: GameState) {
  const entries: { text: string; status: string }[] = [];
  const ambition=s.rare.active;
  if(ambition&&isAmbition(ambition.id)){
    const definition=rareDefinition(ambition.id)!,view=rareView(s,ambition.id);
    entries.push({text:view.phase,status:'CURRENT'});
    const keepsake=ambition.text.keepsake??s.rare.records[ambition.id]?.text.keepsake;
    if(keepsake)entries.push({text:keepsake,status:'KEPT'});
    return {label:'AMBITIONS / '+definition.title.toUpperCase(),contact:definition.contact,entries};
  }
  const c = s.campaign, stage = s.mission.stage;
  const county=countyProgress(s), open=countyOpen(s);
  if (s.mission.completed || county.tasks) entries.push({text:open?'Bellwether County · County 8 and shift coach open':lockText(s),status:open?'OPEN':'LOCKED'});
  const work = cityContract(s.city.active?.contractId);
  const lead = !work && !s.sideJob.active && (stage === 'offer' || s.mission.completed && (c.stage.endsWith('_offer') || c.stage === 'complete' && (c.testGate < 0 || c.testGate === TEST_DONE)));
  const office=dispatchOffice(s.regional);
  let contact = office.clerk==='Denny'?'Denny Rook · Rook & Venn':'Tess Bell · Bell Auto';
  if (work) contact = work.contact + ' · ' + work.title;
  else if (stage === 'offer') contact = 'Harbor Master · Breakwater';
  else if (s.mission.completed && !s.sideJob.active) contact = c.stage.startsWith('m01') ? 'Tess Bell · Bell Auto' : c.stage.startsWith('m02') ? 'Vince · Freight Yard' : c.stage.startsWith('m03') ? 'Inez Calder · Mercer Diner' : office.name+' · Dispatch desk';
  if (stage !== 'offer' && !s.mission.completed) {
    const index = PROLOGUE_STAGES.indexOf(stage);
    for (let i = 0; i <= index; i++) {
      const text = i === 3 && s.mission.targetWrecked ? 'Recover Lark’s satchel from the wreck' : firstJob[i];
      entries.push({ text, status: i < index ? 'DONE' : 'CURRENT' });
    }
  }
  if (s.mission.completed) entries.push({ text: 'The Wrong Car · Red Book and callback cassette recovered', status: 'COMPLETE' });
  if (s.safehouse.stage !== 'waiting') entries.push({ text: s.safehouse.stage === 'keys' ? 'Tess’s keys · coffee tin behind Bell Auto' : 'West Tenements · Flat 4 and private garage', status: s.safehouse.stage === 'keys' ? 'PERSONAL LEAD' : 'KEYS HELD' });
  if (c.m01Complete) entries.push({ text: 'Outstanding Balance · Bell Auto reopened', status: 'COMPLETE' });
  if (c.m02Complete) entries.push({ text: c.partnerRescued ? 'Harbor Rate · Brought Lou home' : 'Harbor Rate · Delivered the bonus load', status: 'COMPLETE' });
  if (c.m03Complete) entries.push({ text: 'Everybody Eats · Kian is safe at Mercer', status: 'COMPLETE' });
  if(c.m03Complete&&!s.city.freeRoam){
    const f=s.friday;
    if(f?.payee){
      entries.push({text:'Friday List · '+(f.payee==='worker'?'The fourth worker was paid.':f.iouPaid?'Roz received the advance. The worker’s IOU was paid later.':'Roz received the advance. The fourth worker holds Kian’s IOU.')+' Roz released the dispatch key.',status:'COMPLETE'});
      if(s.protagonists.active==='kian'&&s.story.stage==='m06_offer')entries.push({text:maraNextShift(s),status:'MARA'});
    }else entries.push({text:'Friday List · Roz left a call for Kian at Mercer’s diner.',status:fridayBusy(s)?'IN PROGRESS':'PAGER'});
    const friday=fridayObjective(s);
    if(friday&&(fridayBusy(s)||friday.title==='Answer the diner phone')){entries.push({text:friday.detail,status:'CURRENT'});return {label:'ACT I / FRIDAY LIST',contact:friday.title,entries};}
  }
  if (c.testBest > 0) entries.push({text:'Siren Test · Best lap '+c.testBest.toFixed(1)+' s',status:'COMPLETE'});
  const debrief = courtesyDebrief(s);
  if (c.courtesy === 'done' && !debrief) entries.push({ text: 'Courtesy Call · Refused Marr. Denny’s pistol', status: 'COMPLETE' });
  if (c.m03Complete && c.testGate < TEST_DONE && !work && !s.sideJob.active) {
    contact = 'Tess Bell · Bell Auto';
    entries.push({text: c.testGate < 0 ? 'Speak to Tess at Bell Auto' : c.testGate === SHOP_RETURN ? 'Drive Tess home' : c.testGate === PUMP_STOP ? 'Deliver the spare relay' : 'Run the weighbridge circuit', status:'CURRENT'});
    return {label:c.testGate<0?'OFF DUTY / LOCAL LEAD':c.testBest > 0 ? 'BELL AUTO / TIMED LAP' : 'ACTIVE MISSION / SIREN TEST',contact,entries};
  }
  // Marr's seizure and chase outrank other work; his page waits like any other lead.
  const live = c.courtesy === 'seized' || c.courtesy === 'escape';
  if (s.mission.completed && c.courtesy !== 'locked' && (c.courtesy !== 'done' || debrief) && (live || !work && !s.sideJob.active)) {
    const step = debrief ? 5 : c.courtesy === 'paged' ? courtesyTalking(s) ? 1 : 0 : c.courtesy === 'seized' ? 2 : c.courtesy === 'escape' ? 3 : 4;
    const milestones = ['Meet Marr at the Dispatch Archive', 'Hear Marr out', 'Break free from Marr’s men', 'Lose the unmarked cars', 'Get back to Denny at Rook & Venn', 'Hear Denny out'];
    for (let i = 0; i <= step; i++) entries.push({ text: milestones[i], status: i < step ? 'DONE' : 'CURRENT' });
    contact = step >= 4 ? 'Denny Rook · Rook & Venn' : 'Leonard Marr · Blue Room';
    return { label: step === 0 ? 'OFF DUTY / LOCAL LEAD' : 'ACTIVE MISSION / COURTESY CALL', contact, entries };
  }
  if (s.mission.completed && !lead && !work && !s.sideJob.active) {
    const milestones = c.stage.startsWith('m01') ? ['Speak to Tess at Bell Auto', 'Collect the customer’s car', 'Deliver it to Rook & Venn']
      : c.stage.startsWith('m02') ? ['Meet Vince at the freight yard', 'Collect the freight van', 'Drive the load across town', 'Respond to Lou’s call', c.partnerRescued ? 'Bring Lou to Mercer' : 'Deliver the cargo']
      : ['Meet Inez at Mercer', 'Reach Kian at the east quay', 'Escort Kian out of the yard', 'Bring Kian home to Mercer'];
    const steps: Record<string, number> = { m01_collect: 1, m01_return: 2, m02_collect: 1, m02_drive: 2, m02_choice: 3, m02_assist: 3, m02_deliver: 4, m03_reach_worker: 1, m03_escort: 2, m03_return: 3 };
    const step = steps[c.stage] ?? 0;
    for (let i = 0; i <= step; i++) entries.push({ text: milestones[i], status: i < step ? 'DONE' : 'CURRENT' });
  }
  if (work && s.city.active) {
    for (let i = 0; i <= s.city.active.step; i++) entries.push({ text: work.stops[i].label, status: i === s.city.active.step ? 'CURRENT' : 'DONE' });
  }
  for (const [id, count] of Object.entries(s.city.completed)) {
    const job = cityContract(id);
    if (job && count) entries.push({ text: job.title, status: count > 1 ? 'COMPLETE ×' + count : 'COMPLETE' });
  }
  if (s.sideJob.completed) entries.push({ text: 'Recovery dispatch runs', status: 'COMPLETE ×' + s.sideJob.completed });
  if(s.county.survey==='filed')entries.push({text:'The Old Line · Heron flood path entered in the public minutes',status:'COMPLETE'});
  if(s.county.connection!=='waiting')entries.push({text:s.county.connection==='caught'?'Last Connection · Rosa caught the port coach':'Last Connection · Rosa arranged another lift',status:'CLOSED'});
  if(s.county.freightRuns)entries.push({text:'Orchard and dairy waybills',status:'DELIVERED ×'+s.county.freightRuns});
  if(s.county.recoveries)entries.push({text:'Latchford Motor roadside calls',status:'RETURNED ×'+s.county.recoveries});
  if(s.county.visited && !s.county.work){
    entries.push({text:'Waybills at Wren Packing and Rook Beck Dairy. Roadside calls at Latchford Motor.',status:'WORK'});
    if(s.county.connection==='waiting')entries.push({text:'Last Connection · Read the lift slip beside the county coach shelter.',status:'LEAD'});
  }
  entries.push(...storyEntries(s.story));
  const dock=rateObjective(s), q=s.retaliation;
  if(q && !['meeting','terms'].includes(q.stage)){
    entries.push({text:'Release unsigned. Lot 4 to Kian. Signed Artie Sloane, witnessed Roz Harker.',status:'MANIFEST'});
    if(q.gate)entries.push({text:`Crown entrance · ${q.gate}. ${q.alarm?'Alarm raised.':'Quiet passage.'}`,status:'ON RECORD'});
    if(q.lane)entries.push({text:`${q.lane==='wide'?'Wide loop':'Short turn'} · freight ${q.cargo}% · ${q.crewAboard}/2 called aboard`,status:'YARD'});
    if(q.share){
      entries.push({text:'Retaliation Rate · $'+freightValue(q)+(q.share==='wages'?' paid to the two dockers.':' credited to the lease. Both workers hold a claim.'),status:'COMPLETE'});
      if(q.alarm && !q.recognized)entries.push({text:'Kian — I still owe you Sunday. Leave it on the board.',status:'SHIFT ROTA'});
    }
  }
  if(dock){entries.push({text:dock.detail,status:'CURRENT'});return {label:'ACT II / RETALIATION RATE',contact:dock.label,entries};}
  if(s.rewardLedger.includes('m06_pay')) entries.push({text:s.story.mercer==='moved'?'Kofi’s night counter · hot plates $12 at East Quay':'Mercer Diner · the house feeds Mara. Yard repairs $15',status:'CONTACT'});
  if(s.rewardLedger.includes('m07_pay')) entries.push({text:'Reva · Union Garage repairs $'+(s.story.first==='kit'?10:30)+' / Sel · Saint Electric stage door',status:'CONTACTS'});
  if(s.story.stage==='done') entries.push({text:'Ada Kline · replay the Low Street archive at the Dead Air booth',status:'EVIDENCE'});
  const high=highObjective(s),progress=s.highWater;
  if(progress || high){
    const at=progress?.beat==='done'?BEAT_ORDER.length:BEAT_ORDER.indexOf(progress?.beat??'ride');
    for(const mission of Object.keys(HIGH_WATER) as HighMission[]){
      if(at>BEAT_ORDER.map(b=>BEATS[b].mission).lastIndexOf(mission))entries.push({text:HIGH_WATER[mission],status:'COMPLETE'});
    }
    if(at>BEAT_ORDER.indexOf('parcel'))entries.push({text:'Crown Title · access waybills. The motor pool offers a second bay for $400.',status:'ACCESS'});
    if(at>BEAT_ORDER.indexOf('depart'))entries.push({text:'Highwater Gardens · Alder Executive available for $5,000.'+(at<=BEAT_ORDER.indexOf('reva')?' Roz has Kian’s shift at Freight Exchange.':''),status:'ACCESS'});
    if(at>BEAT_ORDER.indexOf('reva'))entries.push({text:'Union Garage · Reva can arrange relief transport.',status:'CREW'});
    if(s.crownAccess?.kian==='settled')entries.push({text:s.retaliation?.share==='lease'?'Roz posted the lease credit to the bay.':'Both dockers signed the pay sheet.',status:'KIAN'});
    if(at>BEAT_ORDER.indexOf('keep')){
      const addressKnown=s.regional?.denny||s.regional?.beat==='decide'&&!s.regional.pendingStatement;
      entries.push({text:'E2 · June’s dispatch carbon. Mara signed a false completion. Engineer Ruth Baird.'+(addressKnown?' Netmarket Ice, 14 Fish Market Row.':' Address unknown.'),status:'EVIDENCE'});
    }
    if(progress?.answer)entries.push({text:'Inez knew after the flood and took reconstruction contracts. '+(progress.answer==='challenged'?'Mara challenged her.':'Mara walked out.'),status:'ON RECORD'});
    if(office.clerk==='Tess')entries.push({text:'Tess handles recovery slips at Bell Auto. Bring the vehicle back to her apron.',status:'DISPATCH'});
    if(s.regional?.denny||s.regional?.beat==='decide'&&!s.regional.pendingStatement)entries.push({text:'Denny confirmed the yard meeting to Marr in exchange for clearing the payroll debt.',status:'ON RECORD'});
    if(s.regional&&chapterNumber(s.regional)>=24&&!s.regional.pendingStatement)entries.push({text:'E3 · Ada holds Baird’s recorded testimony. Mara carries Baird’s signed order.',status:'EVIDENCE'});
    const act=actObjective(s);
    const actProgress=s.regional?.act;
    if(actProgress){
      const chapter=chapterNumber(s.regional);
      for(const [mission,title] of Object.entries(ACT_V_TITLES)){
        if(actProgress.beat==='preparation'||Number(mission.slice(1))<chapter)entries.push({text:mission+' · '+title,status:'COMPLETE'});
      }
    }
    if(s.regional?.storm){
      const q=s.regional.storm,m=STORM_BEATS[q.beat].mission,objective=stormObjective(s)!;
      for(const [id,title] of Object.entries(STORM_TITLES))if(id<m||id===m&&q.sealed)entries.push({text:id+' · '+title,status:'COMPLETE'});
      if(s.regional.finale){
        const ending=s.regional.finale;
        entries.unshift({text:custody(ending),status:'EVIDENCE'});
        if(ending.booking)entries.unshift({text:bookingPaper(ending),status:'WATERFRONT'});
        if(ending.delivered.length)entries.unshift({text:'Palace Street relay · '+ending.delivered.join(' and ')+' delivered.',status:'BROADCAST'});
        if(ending.outboundSafe)entries.unshift({text:ending.stayersSafe?'Passengers aboard. The people staying are safe in Low Ward.':'The outbound group reached the ferry.',status:'DEPARTURES'});
        if(isDecember(ending)){
          if(ending.route==='books'){
            entries.unshift({text:s.regional.act?.inez==='cooperating'?'Inez testified about the reconstruction contracts.':'Inez publicly denied involvement in the reconstruction contracts.',status:'HEARINGS'});
            entries.unshift({text:'Pike is under investigation. Crane’s bond deal has stalled. Marr is in custody awaiting proceedings.',status:'CITY DESK'});
          }else if(ending.route==='city'){
            entries.unshift({text:'The coalition retained Crane on reduced terms. Pike lost the chair. Marr was suspended pending inquiry. Ada is still reporting.',status:'HARBOR OFFICE'});
          }
          entries.unshift({text:ENDINGS[ending.route]+' · '+FERRY_OPTIONS[ending.route].title,status:'COMPLETE'});
        }
        return {label:endMission(ending)+' / '+endTitle(ending),contact:objective.title,entries};
      }
      entries.unshift({text:'Mara has the original exhibits. Ada holds her sealed tape. The Highwater vote is pending.',status:'ON RECORD'},
        {text:'Mill Row · '+(q.received.includes('mill')?'Sheltered':'At the lodging')+' / Company Row · '+(q.received.includes('company')?'Sheltered':'At the cottage'),status:'SHELTER'});
      if(q.exhibit)entries.push({text:q.exhibit==='carbon'?'June’s dispatch carbon cited in the gala room.':'Crown escrow exhibits cited in the gala room.',status:'GALA'});
      if(q.exit)entries.push({text:'Quay escape via '+({quay:'the public waterfront',depot:'the service depot',cut:'the crew yard gate'})[q.exit]+'.',status:'ESCAPE'});
      if(q.lastRoad)entries.push({text:'South Ferry approach via '+(q.lastRoad==='west'?'the Long Night Memorial.':'Canal Street Market.'),status:'LAST FARE'});
      return {label:m+' / '+STORM_TITLES[m],contact:objective.title,entries};
    }
    if(s.regional?.act?.beat==='preparation'){
      const sandbox=!!s.regional.sandboxFerry;
      const briefing=sandbox?[{text:'This separate pre-finale shift resumes the work you left open before Founders’ Night.',status:'FREE ROAM'}]:[{text:'South Ferry · Take the papers to Ada, deal with Cross or leave on the ferry. Mara can still choose any route.',status:'AHEAD'}];
      if(s.regional.memorial?.beat!=='complete')briefing.push({text:'The Long Night families are still gathering names. Visit the memorial before Founders’ Night.',status:'STILL OPEN'});
      const support=s.regional.stormPrep;
      briefing.push({text:'Clinic shifts '+Math.floor((support?.clinic??0)/2)+'/3 · Old Union '+Math.floor((support?.union??0)/2)+'/3 · Crew gate '+(support?.gate?'offered':'open to earn')+'.',status:'STORM SUPPORT'});
      briefing.push(...prepNotes(s.regional.act).map(text=>({text,status:'ON RECORD'})));
      entries.unshift(...briefing);
      if(act && !s.regional.memorial?.active){
        const pass=s.regional.pass==='invited'?'Sel’s invitation · Guest entrance':'Sel’s service pass · Staff entrance';
        return sandbox?{label:'PRE-FINALE FREE ROAM',contact:'Deferred shifts and local work',entries}:{label:act.label,contact:pass,entries};
      }
    }
    if(s.regional&&chapterNumber(s.regional)>=20)entries.push({text:'Long Night Memorial · Families are collecting paint and accounts from the flood.',status:s.regional.memorial?.beat==='complete'?'COMPLETE':'LOCAL LEAD'});
    if(act){entries.push({text:act.detail,status:'CURRENT'});return {label:(act.mission?act.mission+' / ':'')+act.label,contact:act.title,entries};}
    const region=regionalObjective(s);
    if(region?.mission && region.mission in REGIONAL_TITLES)return {label:region.mission+' / '+region.label,contact:region.title,entries};
    if(high?.mission && high.mission in HIGH_WATER)return {label:high.mission+' / '+HIGH_WATER[high.mission as HighMission],contact:high.label,entries};
  }
  const next=storyObjective(s), job=storyJob(s.story.stage);
  if(next && job) {
    entries.push({text:STAGES[s.story.stage][0]+' · '+next.detail,status:'CURRENT'});
    return {label:PEOPLE_JOBS[job].act+' / '+PEOPLE_JOBS[job].title.toUpperCase(),contact:PEOPLE_JOBS[job].contact,entries};
  }
  const rural=countyObjective(s);
  if(rural) {
    entries.push({text:rural.detail,status:'CURRENT'});
    return {label:'BELLWETHER COUNTY / '+rural.title.toUpperCase(),contact:rural.label,entries};
  }
  const current = !s.mission.completed ? 'THE WRONG CAR' : c.stage.startsWith('m01') ? 'OUTSTANDING BALANCE' : c.stage.startsWith('m02') ? 'HARBOR RATE' : 'EVERYBODY EATS';
  return { label: lead ? 'OFF DUTY / LOCAL LEAD' : work ? 'ACTIVE CITY JOB' : s.sideJob.active ? 'DISPATCH JOB' : 'ACTIVE MISSION / ' + current, contact, entries };
}
