import { RIVAL_LIMITS } from '../rival-content';
import { streetDamageWorldSource } from '../street-damage';
import { districtAt } from '../city-content';
import { crimeGang } from '../city-crime-content';
import { OPEN_FILE as T, OPEN_FILE_DEAL, OPEN_FILE_INVESTIGATORS, OPEN_FILE_KIND_LABELS, OPEN_FILE_OUTCOMES, openFileInvestigator, openFileNumber } from '../open-file';
import { suspectDescriptionLabel, suspectSubjectKey, type SuspectObservation } from '../police-identification';
import type { OpenFileAction, OpenFileCase, OpenFileHooks, OpenFileKind, OpenFileMarker, OpenFileOutcome, OpenFileProgress, OpenFileReport, OpenFileRuntime, OpenFileSource, OpenFileState, OpenFileTransfer, OpenFileView } from '../open-file-types';
import { createActor } from './actors';
import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { snapshotSuspect, recordSuspectEvidence, createPoliceIdentification } from './police-identification';
import { trafficControlDecision } from './traffic-controls';
import { officerCanSee, patrolCanSee } from './police-pursuit';
import { streetLineOfSight } from './street-senses';
import { driving, footClear, forgetDrive, gap, incidentDriveInput, laneSide, modelPose, placeName, playerPosition, point, poseClear, protectedPoint, roadPoint, startDrive, stopDrive, travelHeading, unseen, sees, footSpot }  from './world-incident-kit';
import { vehicleObstacleContact } from './vehicle-footprint';
import type { GameInput, GameState, Objective, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export const OPEN_FILE_CAR_PREFIX = 'open-file-transfer-';
export const OPEN_FILE_INVESTIGATOR_ID = 'open-file-liaison-';
const COURIER_PREFIX = 'open-file-courier-';
const courierId = (id: string | null) => id?.replace(OPEN_FILE_CAR_PREFIX, COURIER_PREFIX) ?? '';
const liaisonId = (s: GameState) => OPEN_FILE_INVESTIGATOR_ID + s.openFile.active?.id;
const KINDS: readonly string[] = ['robbery', 'violence', 'gunfire'];
const freshRuntime = (): OpenFileRuntime => ({ resumePending: false, carId: null, started: false, elapsed: 0, lostSeconds: 0, lastSeen: null, lastSeenAt: 0, nextStageAt: 0, observerId: null, recognitionKey: null, recognitionSeconds: 0, warningShown: false });
const bump = (state: OpenFileState) => { state.revision = Math.min(1_000_000_000, state.revision + 1); };
const finitePoint = (at: Vec2) => Number.isFinite(at.x) && Number.isFinite(at.z);
const detached = (seen: SuspectObservation): SuspectObservation => ({ subject: { ...seen.subject }, at: point(seen.at), observedAt: seen.observedAt });
export function createOpenFile(seed: number, progress?: OpenFileProgress): OpenFileState {
  const saved: OpenFileProgress = progress ? structuredClone(progress) : { version: 1, seed: seed >>> 0, serial: 0, revision: 0, active: null, archive: [], operation: null, tracked: null, graceSeconds: 0 };
  if (saved.operation) saved.operation.phase = 'marked';
  return { ...saved, runtime: { ...freshRuntime(), resumePending: !!progress && saved.active?.phase === 'pending' } };
}
/** Physical controllers restage; evidence and settled outcomes never roll back. */
export function snapshotOpenFile(state: OpenFileState): OpenFileProgress {
  const saved: OpenFileProgress = structuredClone({ version: state.version, seed: state.seed, serial: state.serial, revision: state.revision, active: state.active, archive: state.archive.slice(-T.archive), operation: state.operation, tracked: state.tracked, graceSeconds: state.graceSeconds });
  if (saved.operation) saved.operation.phase = 'marked';
  return saved;
}
function reportAvailable(s: GameState): boolean {
  return !s.recoveryTimer && s.player.health > 0 && !s.safehouse.inside && !s.yard && !s.city.active && (!!s.noScript?.active || cityCanStart(s, false, true, true));
}
export function openFileBusy(s: GameState): boolean { return !!s.openFile?.operation && s.openFile.operation.phase !== 'marked'; }
export function openFileAvailable(s: GameState): boolean {
  return !s.recoveryTimer && s.player.health > 0 && !s.noScript?.active && !s.safehouse.inside && !s.venue && !s.yard && !s.player.swimming && !s.city.active && !(s.rivals?.operation && s.rivals.operation.phase !== 'marked') && !s.trafficLaw?.stop && cityCanStart(s, false, true, true);
}
function addEvidence(state: OpenFileState, file: OpenFileCase, seen: SuspectObservation, kind: OpenFileKind, source: OpenFileSource, tier: number, force = false): boolean {
  const subject = seen.subject, key = suspectSubjectKey(subject), previous = file.receipts.at(-1);
  const newPerson = subject.kind === 'person' && !file.people.includes(subject.protagonist);
  const newCar = subject.kind === 'vehicle' && !file.vehicles.some(car => car.vehicleId === subject.vehicleId);
  if (!force && !newPerson && !newCar && previous && suspectSubjectKey(previous.observation.subject) === key && previous.kind === kind && previous.source === source && seen.observedAt - previous.observation.observedAt < T.reportGap) return false;
  if (file.receiptSerial >= T.serial || file.receipts.some(receipt => receipt.kind === kind && receipt.source === source && receipt.observation.observedAt === seen.observedAt && suspectSubjectKey(receipt.observation.subject) === key)) return false;
  if (subject.kind === 'person') { if (newPerson) file.people.push(subject.protagonist); }
  else { const index = file.vehicles.findIndex(car => car.vehicleId === subject.vehicleId); if (index >= 0) file.vehicles.splice(index, 1); file.vehicles.push({ ...subject }); file.vehicles = file.vehicles.slice(-T.vehicles); }
  file.receipts.push({ id: ++file.receiptSerial, kind, source, tier, observation: detached(seen) });
  file.receipts = file.receipts.slice(-T.receipts); bump(state); return true;
}
/** Called only after an actual witness call or police sight dispatches an incident. */
export function recordOpenFileReport(s: GameState, report: OpenFileReport, source: OpenFileSource): boolean {
  const state = s.openFile, seen = report.suspect;
  if (!state || !reportAvailable(s) || state.graceSeconds > 0 || !Number.isFinite(report.tier) || report.tier < 2 || !KINDS.includes(report.kind) || !seen || !finitePoint(seen.at) || !Number.isFinite(seen.observedAt) || seen.observedAt < 0 || seen.observedAt > s.time + .01) return false;
  const district = districtAt(seen.at.x, seen.at.z); if (!district) return false;
  if (!state.active) {
    if (state.serial >= T.serial) return false;
    const id = ++state.serial;
    state.active = { id, investigator: OPEN_FILE_INVESTIGATORS[(state.seed + id - 1) % OPEN_FILE_INVESTIGATORS.length].id, openedAt: s.time, origin: point(seen.at), district: district.id, phase: 'pending', quietSeconds: 0, renewed: false, contactUnavailable: false, people: [], vehicles: [], receipts: [], receiptSerial: 0 };
  }
  const added = addEvidence(state, state.active, seen, report.kind as OpenFileKind, source, Math.min(5, Math.floor(report.tier)));
  if (added) { state.active.phase = 'pending'; state.active.quietSeconds = 0; }
  return added;
}
/** Enrich existing files only from observations already acquired by real police sight. */
export function observeOpenFileEvidence(s: GameState): void {
  const state = s.openFile, file = state?.active, identity = s.wanted.identity;
  if (!file || !identity || s.wanted.phase === 'clear' || !reportAvailable(s) || !['police', 'identification', 'transfer'].includes(identity.source)) return;
  const seen = identity.lastConfirmed;
  if (seen.observedAt < file.openedAt || !finitePoint(seen.at) || !districtAt(seen.at.x, seen.at.z)) return;
  addEvidence(state, file, seen, file.receipts.at(-1)?.kind ?? 'violence', 'police', Math.max(2, Math.min(5, s.wanted.tier)));
}
/** Loading an unresolved report does not fabricate a successful escape. */
export function restoreOpenFilePending(s: GameState, hooks: OpenFileHooks): void {
  const file = s.openFile?.active, receipt = file?.receipts.at(-1);
  if (file?.phase !== 'pending' || !receipt) return;
  if (!reportAvailable(s)) { s.openFile.runtime.resumePending = true; return; }
  // The robbery checkpoint can prove that the shared pursuit already cleared
  // even while its shop departure still owns the activity.
  if (s.wanted.phase === 'clear' && s.noScript?.active?.evidence?.tier === 0) {
    s.openFile.runtime.resumePending = false; file.phase='open'; bump(s.openFile); return;
  }
  const newest=file.receipts.reduce((latest,item)=>item.observation.observedAt>=latest.observation.observedAt?item:latest,receipt);
  if (s.wanted.phase === 'clear') hooks.reportCrime(receipt.tier, newest.observation.at, detached(newest.observation));
  else s.wanted.identity ??= createPoliceIdentification(newest.observation, newest.source);
  s.openFile.runtime.resumePending = false;
  const identity = s.wanted.identity;
  if (identity) {
    for (const evidence of file.receipts) recordSuspectEvidence(s, evidence.observation, evidence.source);
    identity.knownVehicleIds = [...new Set([...identity.knownVehicleIds, ...file.vehicles.map(car => car.vehicleId)])].slice(0,256);
  }
}
type TransferSite = Omit<OpenFileTransfer, 'caseId' | 'phase' | 'retrySeconds'>;
const transferSites = new WeakMap<WorldDefinition, Map<string, TransferSite | undefined>>();
/** Deterministic road addresses depend only on the recorded crime, never on hidden player position. */
export function openFileTransferSite(origin: Vec2, w: WorldDefinition): Omit<OpenFileTransfer, 'caseId' | 'phase' | 'retrySeconds'> | undefined {
  w=streetDamageWorldSource(w);
  let cache=transferSites.get(w); if(!cache) { cache=new Map(); transferSites.set(w,cache); }
  const key=`${origin.x}/${origin.z}`; if(cache.has(key)) { const site=cache.get(key); return site ? structuredClone(site) : undefined; }
  const xs = [...new Set(w.roads.vertical)].sort((a,b) => a-b), zs = [...new Set(w.roads.horizontal)].sort((a,b) => a-b);
  const candidates: { site: Omit<OpenFileTransfer, 'caseId' | 'phase' | 'retrySeconds'>; score: number }[] = [];
  for (const [axis, lines, crossings] of [['x', zs, xs], ['z', xs, zs]] as const) {
    if (crossings.length < 3) continue;
    for (const line of lines) for (let i = 0; i < crossings.length - 1; i++) for (const direction of [1, -1] as const) {
      const along = (crossings[i] + crossings[i+1]) / 2, finish = along + direction * 160;
      if (finish < crossings[0] + 24 || finish > crossings.at(-1)! - 24) continue;
      const road = { axis, line }, side = laneSide(axis, direction), heading = travelHeading(axis, direction);
      const start = roadPoint(road, along, side * 3), stop = roadPoint(road, finish, side * (w.roads.width / 2 - 1.8));
      const packet = roadPoint(road, finish + direction * 3.5, side * (w.roads.width / 2 + 1.5));
      if (!districtAt(start.x,start.z) || !districtAt(stop.x,stop.z) || protectedPoint(start,w,20) || protectedPoint(packet,w,18)) continue;
      if (![start,stop,packet].every(at => at.x > w.bounds.minX + 4 && at.x < w.bounds.maxX - 4 && at.z > w.bounds.minZ + 4 && at.z < w.bounds.maxZ - 4)) continue;
      candidates.push({ site: { start, stop, packet, heading, axis, line, direction }, score: gap(origin,start) + gap(origin,stop) * .12 });
    }
  }
  candidates.sort((a,b) => a.score-b.score || a.site.start.x-b.site.start.x || a.site.start.z-b.site.start.z || a.site.direction-b.site.direction);
  // Sorting before collision checks chooses the same nearest valid site while
  // avoiding a full world-geometry scan for every discarded road candidate.
  const site=candidates.find(({site}) => {
    if(!clearFootSegment(site.packet,site.packet,w,.65) || !clearFootSegment(site.stop,site.packet,w,.35)) return false;
    const departure=modelPose(T.modelId,site.start,site.heading),arrival=modelPose(T.modelId,site.stop,site.heading);
    return !w.obstacles.some(box=>vehicleObstacleContact(departure,box,.2) || vehicleObstacleContact(arrival,box,.2));
  })?.site;
  if(cache.size>=24) cache.delete(cache.keys().next().value!); cache.set(key,site);
  return site ? structuredClone(site) : undefined;
}
function protectedVehicle(s: GameState, id: string): boolean {
  return s.player.vehicleId === id || s.checkpoint?.vehicle.id === id || s.safehouse.garage?.id === id ||
    Object.values(s.protagonists.poses).some(pose => pose.vehicleId === id) ||
    s.peds.some(actor => actor.vehicleId === id) || !!s.vehicles.find(car => car.id === id)?.workshop;
}
function releaseRuntime(s: GameState): void {
  const state = s.openFile, car = s.vehicles.find(item => item.id === state.runtime.carId);
  if (car) { forgetDrive(car); if (car.driver === 'traffic') stopDrive(car); car.role = 'parked'; car.siren = false; }
  const actor = s.peds.find(item => item.id === liaisonId(s));
  if (actor && actor.health > 0) { actor.mode = 'retreat'; actor.awareness = 0; actor.vehicleId = null; }
  const courier=s.peds.find(item=>item.id===courierId(state.runtime.carId));
  if(courier && courier.health>0) { courier.mode='retreat';courier.moving=false; }
  state.runtime = freshRuntime();
}
function finishCase(s: GameState, hooks: OpenFileHooks, outcome: OpenFileOutcome, gangId: string | null = null): void {
  const state = s.openFile, file = state.active; if (!file) return;
  releaseRuntime(s);
  state.archive.push({ ...structuredClone(file), outcome, closedAt: s.time, gangId });
  state.archive = state.archive.slice(-T.archive); state.active = null; state.operation = null; state.tracked = null;
  state.graceSeconds = T.graceSeconds; bump(state); hooks.capture();
  hooks.emit('mission', 'open_file_closed', { text: `${openFileNumber(file.id)} · ${OPEN_FILE_OUTCOMES[outcome].title}. ${OPEN_FILE_OUTCOMES[outcome].detail}`, ref: String(file.id) });
}
function restage(s: GameState, hooks: OpenFileHooks, text: string, retry = true): void {
  const state = s.openFile, op = state.operation; if (!op) return;
  releaseRuntime(s); op.phase = 'marked'; op.retrySeconds = retry ? T.retrySeconds : 0;
  bump(state); hooks.capture(); hooks.emit('mission', 'open_file_retry', { text, ref: String(op.caseId) });
}
/** Arrest resolves the case; injury/abandonment cannot erase acquired evidence. */
export function interruptOpenFile(s: GameState, hooks: OpenFileHooks, reason: string): void {
  if (!s.openFile?.active) return;
  if (reason === 'arrested' || reason === 'custody') { finishCase(s,hooks,'custody'); return; }
  if (s.openFile.operation?.phase !== 'marked' && s.openFile.operation)
    restage(s,hooks,'The transfer changed hands. Its departure address remains on file; another attempt will become available.');
  else releaseRuntime(s);
}
export function openFileActionReason(s: GameState, w: WorldDefinition, action: OpenFileAction, gangId?: string): string | null {
  const state = s.openFile, file = state?.active;
  if (!file) return 'There is no active investigation.';
  if (action === 'cancel') return state.operation ? null : 'There is no transfer to leave.';
  if (file.phase !== 'open') return 'Escape the current pursuit before following the investigation.';
  if (!openFileAvailable(s)) return 'Finish or leave the current activity, then return to the public street.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before making a move on the file.';
  if (action === 'trace') {
    if (state.operation) return 'Follow or cancel the transfer already marked.';
    return openFileTransferSite(file.origin,w) ? null : 'No clear road transfer is available from this district. The contact or quiet time can still close the case.';
  }
  if (state.operation) return 'Finish or cancel the transfer before arranging a deal.';
  if (file.contactUnavailable) return 'The liaison is unavailable. Follow the transfer or let quiet street time cool the case.';
  if (action === 'route-deal') return null;
  if (action !== 'inform') return 'This action is unavailable.';
  const crew = gangId && s.rivals.crews[gangId];
  if (!crew || !crew.captain.discovered || crew.captain.status === 'dead') return 'Choose a discovered crew with a living collector.';
  if (crew.intel < T.informIntel) return `You need ${T.informIntel} real leads on this crew.`;
  if (s.player.vehicleId || gap(s.player,OPEN_FILE_DEAL.at) > 3.5 || !clearFootSegment(s.player,OPEN_FILE_DEAL.at,w,.25)) return `Meet the liaison on foot at ${OPEN_FILE_DEAL.place}.`;
  const actor = s.peds.find(item => item.id === liaisonId(s));
  if (!actor || actor.health <= 0 || actor.mode === 'downed' || gap(actor,OPEN_FILE_DEAL.at)>3) return 'The liaison has not arrived. Step away from the meeting place, then return.';
  return null;
}
export function performOpenFileAction(s: GameState, w: WorldDefinition, hooks: OpenFileHooks, action: OpenFileAction, gangId?: string): boolean {
  const reason = openFileActionReason(s,w,action,gangId);
  if (reason) { hooks.emit('mission','open_file_blocked',{text:reason}); return false; }
  const state=s.openFile, file=state.active!;
  if (action==='cancel') {
    releaseRuntime(s); state.operation=null; state.tracked=null; bump(state); hooks.capture();
    hooks.emit('mission','open_file_cancelled',{text:'Transfer left. The investigation, its evidence and any police pursuit remain.'}); return true;
  }
  if (action==='trace') {
    state.operation={caseId:file.id,phase:'marked',...openFileTransferSite(file.origin,w)!,retrySeconds:0};
    state.tracked='transfer'; bump(state); hooks.capture();
    hooks.emit('mission','open_file_traced',{text:`A field copy leaves ${placeName(state.operation.start)}. Approach from another block. Follow the unmarked Marlow to its handoff; the file can be taken without hurting anyone.`,ref:String(file.id)}); return true;
  }
  if (action==='route-deal') {
    state.tracked='deal'; bump(state); hooks.capture();
    hooks.emit('mission','open_file_contact',{text:`${openFileInvestigator(file.investigator)!.name} has a liaison at the Archive. Bring ${T.informIntel} real leads on a living, discovered crew. Nothing changes hands until you choose a name in person.`}); return true;
  }
  const crew=s.rivals.crews[gangId!];
  crew.intel-=T.informIntel; crew.power=Math.max(0,crew.power-T.informPower);
  crew.suppressedUntil=Math.max(crew.suppressedUntil,s.time+T.informSuppression);
  crew.captain.grudge=Math.min(100,crew.captain.grudge+T.informGrudge);
  crew.captain.lastMemory='Their collection route reached a detective through your deal. They remember who profited from the silence.';
  if(s.rivals.serial<RIVAL_LIMITS.records) s.rivals.history.push({id:++s.rivals.serial,gangId:gangId!,captainId:crew.captain.id,at:s.time,kind:'exposed',text:`${crimeGang(gangId!)!.crew}: ${T.informIntel} leads traded to close ${openFileNumber(file.id)}. The collection is under pressure; the grudge remains.`});
  s.rivals.history=s.rivals.history.slice(-RIVAL_LIMITS.history); s.rivals.revision=Math.min(1_000_000_000,s.rivals.revision+1);
  finishCase(s,hooks,'informed',gangId!); return true;
}
function resetRecognition(state: OpenFileState): void {
  const r=state.runtime; r.recognitionSeconds=0; r.recognitionKey=null; r.observerId=null; r.warningShown=false;
}
function stepRecognition(s: GameState,dt: number,w: WorldDefinition,hooks: OpenFileHooks): void {
  const state=s.openFile,file=state.active!,r=state.runtime;
  if(file.renewed || file.phase!=='open' || s.wanted.phase!=='clear' || !openFileAvailable(s) || openFileBusy(s)) { resetRecognition(state); return; }
  const ride=s.vehicles.find(car=>car.id===s.player.vehicleId),target=ride??s.player;
  const known=ride ? file.vehicles.some(car=>car.vehicleId===ride.id) : file.people.includes(s.protagonists.active);
  if(!known) { resetRecognition(state); return; }
  const officer=s.peds.find(actor=>gap(actor,target)<=T.recognitionRange && officerCanSee(s,actor,target,w));
  const patrol=officer?undefined:s.vehicles.find(car=>gap(car,target)<=T.recognitionRange && patrolCanSee(s,car,target,w));
  const id=officer?.id??patrol?.id;
  if(!id) { resetRecognition(state); return; }
  const key=ride?`vehicle:${ride.id}`:`person:${s.protagonists.active}`;
  if(r.recognitionKey!==key) resetRecognition(state);
  r.recognitionKey=key; r.observerId=id; r.recognitionSeconds=Math.min(T.recognitionSeconds,r.recognitionSeconds+dt);
  if(!r.warningShown) {
    r.warningShown=true;
    hooks.emit('mission','open_file_warning',{text:`A patrol is checking the open file. Break its sightline before it confirms ${ride?'this car':'your face'}.`,ref:String(file.id)});
  }
  if(r.recognitionSeconds<T.recognitionSeconds) return;
  file.renewed=true; file.phase='pending'; const observation=snapshotSuspect(s);
  addEvidence(state,file,observation,file.receipts.at(-1)?.kind??'violence','police',2,true);
  bump(state); resetRecognition(state);
  hooks.reportCrime(2,observation.at,observation); hooks.capture();
  hooks.emit('mission','open_file_reopened',{text:`${openFileNumber(file.id)} matched a real sighting. A two-star follow-up has begun. This case cannot call another follow-up after you escape.`,ref:String(file.id)});
}
function stageLiaison(s: GameState,w:WorldDefinition,hooks:OpenFileHooks,view?:ViewBounds): void {
  const state=s.openFile,file=state.active!,actor=s.peds.find(item=>item.id===liaisonId(s));
  if(actor && (actor.health<=0 || actor.mode==='downed')) {
    if(!file.contactUnavailable) { file.contactUnavailable=true; bump(state); hooks.capture(); hooks.emit('mission','open_file_contact_lost',{text:'The liaison cannot make this deal. The transfer and quiet street time remain available.'}); }
    return;
  }
  if(file.phase!=='open' || state.operation || !openFileAvailable(s) || s.wanted.phase!=='clear') {
    if(actor && unseen(s,actor,view,w,80)) s.peds=s.peds.filter(item=>item!==actor);
    return;
  }
  if(file.contactUnavailable) return;
  if(actor) { actor.mode='waiting'; actor.moving=false; actor.heading=Math.atan2(s.player.x-actor.x,actor.z-s.player.z); return; }
  const distance=gap(playerPosition(s),OPEN_FILE_DEAL.at);
  if(distance>T.stagingFar || !unseen(s,OPEN_FILE_DEAL.at,view,w,T.stagingNear) || !footClear(s,OPEN_FILE_DEAL.at,w)) return;
  const person=createActor(liaisonId(s),'incident-local',OPEN_FILE_DEAL.at,Math.PI/2);
  person.mode='waiting'; person.awareness=0; s.peds.push(person);
}
export function openFileVehicleInput(s:GameState,car:VehicleState,dt:number,w:WorldDefinition):GameInput|undefined {
  if (car.id !== s.openFile?.runtime.carId) return;
  const input=incidentDriveInput(s,car,dt,w) ?? { throttle:0, steer:0, brake:1, handbrake:false, moveX:0, moveZ:0, sprint:false, interact:false };
  if(car.driver==='traffic') {
    const authority=trafficControlDecision(s,car,w,dt),forward=car.vx*Math.sin(car.heading)-car.vz*Math.cos(car.heading);
    if(authority.speedLimit<.15 || forward>authority.speedLimit+.2) { input.throttle=0; input.brake=Math.max(input.brake,Math.min(1,Math.max(.12,(forward-authority.speedLimit)*.4))); }
  }
  return input;
}
function transferRoute(op:OpenFileTransfer): Vec2[] {
  const along=op.axis==='x'?op.stop.x:op.stop.z,side=laneSide(op.axis,op.direction);
  return [point(op.start),roadPoint(op,along-op.direction*18,side*3),point(op.stop)];
}
function stageTransfer(s:GameState,w:WorldDefinition,hooks:OpenFileHooks,view?:ViewBounds): void {
  const state=s.openFile,op=state.operation!,r=state.runtime,at=playerPosition(s),distance=gap(at,op.start);
  if(r.carId || op.retrySeconds>0 || s.wanted.phase!=='clear' || distance>T.stagingFar || distance<T.stagingNear || s.time<r.nextStageAt) return;
  r.nextStageAt=s.time+2;
  if(!unseen(s,op.start,view,w,T.stagingNear)) return;
  const prefix=OPEN_FILE_CAR_PREFIX+op.caseId+'-';
  for(const old of [...s.vehicles]) if(old.id.startsWith(OPEN_FILE_CAR_PREFIX) && old.id!==r.carId && !protectedVehicle(s,old.id) && old.driver!=='player' && unseen(s,old,view,w,100)) {
    forgetDrive(old); s.vehicles=s.vehicles.filter(car=>car!==old);
  }
  if(!poseClear(s,modelPose(T.modelId,op.start,op.heading),w)) return;
  let n=0; while(s.vehicles.some(car=>car.id===prefix+n)) n++;
  const id=prefix+n;
  const car=hooks.spawn(id,T.modelId,op.start,op.heading); if(!car) return;
  car.color=T.carColor; car.name='Unmarked Marlow · records transfer'; car.role='mission'; car.driver=null; car.route=[]; car.siren=false;
  r.carId=id; r.started=false; r.elapsed=0; r.lostSeconds=0;
}
function stepTransfer(s:GameState,dt:number,w:WorldDefinition,hooks:OpenFileHooks,view?:ViewBounds): void {
  const state=s.openFile,op=state.operation!,r=state.runtime;
  if(op.phase==='carried') {
    if(s.wanted.phase==='clear' && gap(playerPosition(s),op.packet)>=T.escapeDistance) finishCase(s,hooks,'intercepted');
    return;
  }
  if(op.phase==='marked') {
    stageTransfer(s,w,hooks,view);
    const car=s.vehicles.find(item=>item.id===r.carId);
    if(!car) return;
    if(car.health<=0 || car.damage?.burning || car.driver==='player' || protectedVehicle(s,car.id)) {
      restage(s,hooks,'The transfer car cannot complete its run. Another dispatch will use the same departure; the case remains open.'); return;
    }
    if(gap(playerPosition(s),car)>T.acquireRange || !streetLineOfSight(s,playerPosition(s),car,w)) return;
    if(!startDrive(s,car,transferRoute(op),'arrive',w,T.cruiseSpeed)) { restage(s,hooks,'The courier cannot reach the handoff. Retry the transfer after the road clears.'); return; }
    op.phase='tailing'; r.started=true; r.lastSeen=point(car); r.lastSeenAt=s.time; bump(state); hooks.capture();
    hooks.emit('mission','open_file_tail',{text:'The unmarked Marlow is moving. Keep it in sight. Follow the actual car to the handoff; there is no need to attack it.',ref:String(op.caseId)}); return;
  }
  const car=s.vehicles.find(item=>item.id===r.carId);
  if(!car || car.health<=0 || car.damage?.burning || car.damage?.exploded || s.player.vehicleId===car.id || car.driver==='player') {
    restage(s,hooks,'The field copy did not reach its handoff. The case survives; another transfer becomes available shortly.'); return;
  }
  r.elapsed+=dt;
  if(op.phase==='handoff') {
    if(r.elapsed>T.handoffSeconds && gap(playerPosition(s),op.packet)>50) restage(s,hooks,'The uncollected copy reached the next desk. Trace the next transfer when ready.');
    return;
  }
  const visible=gap(playerPosition(s),car)<=T.sightRange && streetLineOfSight(s,playerPosition(s),car,w);
  if(visible) { r.lastSeen=point(car); r.lastSeenAt=s.time; r.lostSeconds=0; }
  else r.lostSeconds+=dt;
  if(r.lostSeconds>=T.loseSeconds || r.elapsed>T.transferTimeout) {
    restage(s,hooks,'The courier slipped away. Its next departure stays marked; wait briefly and try again.'); return;
  }
  if(!driving(car)?.arrived && (gap(car,op.stop)>3 || car.speed>1.2)) return;
  // Arrival is a physical event; learning its address still requires sight.
  // A lost courier cannot reveal the destination through a remote map update.
  if(!visible) return;
  const along=op.axis==='x'?op.stop.x:op.stop.z,side=laneSide(op.axis,op.direction);
  const exit=footSpot(s,op,along,side*(w.roads.width/2+1.5),w,[op.packet]);
  if(!exit || !footClear(s,op.packet,w,[car.id]) ) return;
  // One optional adult: a still-visible contact leaves this pouch unattended.
  if(!s.peds.some(actor=>actor.id.startsWith(OPEN_FILE_INVESTIGATOR_ID) || actor.id.startsWith(COURIER_PREFIX))) {
    const courier=createActor(courierId(car.id),'incident-local',exit,Math.atan2(op.packet.x-exit.x,exit.z-op.packet.z));
    courier.mode='waiting';courier.awareness=0;s.peds.push(courier);
  }
  stopDrive(car); op.phase='handoff'; r.elapsed=0; bump(state); hooks.capture();
  hooks.emit('mission','open_file_handoff',{text:'The field copy is on the pavement at the handoff. Reach the document pouch on foot and take it. Nobody has to die for a piece of paper.',ref:String(op.caseId)});
}
export function stepOpenFile(s:GameState,dt:number,w:WorldDefinition,hooks:OpenFileHooks,view?:ViewBounds): void {
  const state=s.openFile;if(!state || !Number.isFinite(dt) || dt<=0) return;
  const available=openFileAvailable(s);
  const activeCourier=courierId(state.runtime.carId), activeLiaison=state.active&&available&&!state.operation?liaisonId(s):'';
  const removed=new Set(s.peds.filter(actor=>(actor.id.startsWith(COURIER_PREFIX)||actor.id.startsWith(OPEN_FILE_INVESTIGATOR_ID)) && actor.id!==activeCourier && actor.id!==activeLiaison && unseen(s,actor,view,w,90)).map(actor=>actor.id));
  if(removed.size) { s.peds=s.peds.filter(actor=>!removed.has(actor.id));s.combat.statuses=s.combat.statuses.filter(status=>!removed.has(status.targetId)); }
  if(!state.active) {
    if(available && s.wanted.phase==='clear' && state.graceSeconds>0) {
      const previous=Math.ceil(state.graceSeconds); state.graceSeconds=Math.max(0,state.graceSeconds-dt);
      if(Math.ceil(state.graceSeconds)!==previous) bump(state);
    }
    return;
  }
  const file=state.active;
  if(s.recoveryTimer>0 || s.player.health<=0) { interruptOpenFile(s,hooks,s.recoveryReason==='arrested'?'custody':'recovery'); return; }
  if(!available) {
    resetRecognition(state);
    if(state.operation && (openFileBusy(s) || state.runtime.carId)) restage(s,hooks,'The transfer waits while the current assignment has the street. Its departure remains available.',false);
    return;
  }
  if(state.runtime.resumePending && file.phase==='pending') { restoreOpenFilePending(s,hooks); if(state.runtime.resumePending) return; }
  stageLiaison(s,w,hooks,view);
  if(file.phase==='pending' && s.wanted.phase==='clear') {
    file.phase='open'; bump(state); hooks.capture();
    hooks.emit('mission','open_file_opened',{text:`The chase is over. ${openFileInvestigator(file.investigator)!.name} kept ${openFileNumber(file.id)} open. Trace its field copy, trade real crew intelligence, or let twelve minutes of quiet free roam cool it.`,ref:String(file.id)});
  }
  if(state.operation) {
    if(state.operation.retrySeconds>0) {
      const previous=Math.ceil(state.operation.retrySeconds); state.operation.retrySeconds=Math.max(0,state.operation.retrySeconds-dt);
      if(Math.ceil(state.operation.retrySeconds)!==previous) bump(state);
    }
    if (file.phase === 'open') stepTransfer(s,dt,w,hooks,view); if(!state.active) return;
  }
  stepRecognition(s,dt,w,hooks);
  if(s.wanted.phase==='clear' && file.phase==='open' && !openFileBusy(s)) {
    const previous=Math.floor(file.quietSeconds); file.quietSeconds=Math.min(T.quietSeconds,file.quietSeconds+dt);
    if(Math.floor(file.quietSeconds)!==previous) bump(state);
    if(file.quietSeconds>=T.quietSeconds) finishCase(s,hooks,'cold');
  }
}
export function openFilePrompt(s:GameState,w:WorldDefinition): string|null {
  const state=s.openFile,op=state?.operation;
  if(!state?.active || !openFileAvailable(s) || s.player.vehicleId) return null;
  if(op?.phase==='handoff' && gap(s.player,op.packet)<=T.pickupRadius && clearFootSegment(s.player,op.packet,w,.2)) return 'Take the field copy';
  const actor=s.peds.find(item=>item.id===liaisonId(s));
  if(!op && state.active.phase==='open' && s.wanted.phase==='clear' && actor && actor.health>0 && actor.mode!=='downed' && gap(s.player,actor)<3.5 && clearFootSegment(s.player,actor,w,.25)) return 'Review a deal · choose whose name goes on record';
  return null;
}
export function interactOpenFile(s:GameState,w:WorldDefinition,hooks:OpenFileHooks):boolean {
  if(!openFilePrompt(s,w)) return false;
  const state=s.openFile,op=state.operation;
  if(op?.phase==='handoff') {
    op.phase='carried'; bump(state);
    const courier=s.peds.find(actor=>actor.id===courierId(state.runtime.carId));
    if(courier && courier.health>0 && courier.mode!=='downed' && sees(s,courier,s.player,w)) { const seen=snapshotSuspect(s);state.active!.phase='pending';addEvidence(state,state.active!,seen,'robbery','witness',2,true);hooks.reportCrime(2,seen.at,seen); }
    hooks.capture();
    hooks.emit('mission','open_file_taken',{text:'Field copy taken. Leave the handoff and lose any actual police pursuit. The original evidence stays in the archive when this case closes.',ref:String(op.caseId)});
  } else hooks.emit('mission','open_file_deal',{text:'Choose a living crew you have actually investigated. The information is spent only after your confirmed handoff.'});
  return true;
}
export function openFileMapMarkers(s:GameState):OpenFileMarker[] {
  const state=s.openFile;if(!state?.active || state.active.phase!=='open') return [];
  const op=state.operation,markers:OpenFileMarker[]=[];
  if(op && op.phase!=='carried') {
    const at=op.phase==='marked'?op.start:op.phase==='handoff'?op.packet:state.runtime.lastSeen??op.start;
    markers.push({id:`open-file-transfer-${op.caseId}`,at:point(at),label:op.phase==='marked'?'FILE TRANSFER':op.phase==='handoff'?'FIELD COPY':'COURIER · LAST SEEN',kind:op.phase==='handoff'?'packet':'transfer',selected:state.tracked==='transfer'});
  }
  if(!op && !state.active.contactUnavailable) markers.push({id:'open-file-deal',at:point(OPEN_FILE_DEAL.at),label:'ARCHIVE LIAISON',kind:'deal',selected:state.tracked==='deal'});
  return markers;
}
const filePendingLead=(state:OpenFileState)=>state.active?.phase==='pending' && (!state.operation || state.operation.phase==='marked');
export function openFileObjective(s:GameState):Objective|null {
  const state=s.openFile,op=state?.operation;if(!state?.active || !openFileAvailable(s)) return null;
  if(filePendingLead(state)) return null;
  if(op) return {title:op.phase==='marked'?'Trace the field copy':op.phase==='tailing'?'Follow the unmarked Marlow':op.phase==='handoff'?'Take the field copy':'Get out with the file',
    detail:op.phase==='marked'?'Approach the recorded departure from another block. The courier starts when you acquire it.':op.phase==='tailing'?'Keep the real courier in sight. The marker is its last observed location.':op.phase==='handoff'?'Reach the document pouch on foot. Taking it may bring a real pursuit.':'Leave the handoff and lose police contact. Recovery loses the copy, not the case.',
    target:op.phase==='carried'?null:op.phase==='marked'?point(op.start):op.phase==='handoff'?point(op.packet):state.runtime.lastSeen,
    label:op.phase==='carried'?'GET CLEAR WITH THE COPY':'OPEN FILE',progress:op.phase==='marked'?0:op.phase==='tailing'?.25:op.phase==='handoff'?.6:.8};
  if(state.tracked==='deal') return {title:'A name for a name',detail:`Meet the Archive liaison on foot. Trade ${T.informIntel} real leads on a discovered living crew, or walk away.`,target:point(OPEN_FILE_DEAL.at),label:'ARCHIVE LIAISON',progress:0};
  return null;
}
export function openFileView(s:GameState):OpenFileView {
  const state=s.openFile,file=state?.active??null,op=state?.operation??null;
  const investigator=file?openFileInvestigator(file.investigator)??null:null;
  const phase=file?.phase==='pending' && (!op || op.phase==='marked')?'pending':op?.phase??file?.phase??'none',recognition=Math.min(1,(state?.runtime.recognitionSeconds??0)/T.recognitionSeconds);
  const title=phase==='none'?'No active investigation':phase==='pending'?'The report is still live':phase==='marked'?'Follow the paper':phase==='tailing'?'Stay with the courier':phase==='handoff'?'The field copy is within reach':phase==='carried'?'Get clear with the copy':'The chase ended. The file did not.';
  const detail=phase==='none'?'Serious witnessed street crimes can leave a case after the chase. Unseen actions do not create a file.':phase==='pending'?'Finish the real police pursuit. The record keeps what witnesses actually saw.':phase==='marked'?op!.retrySeconds>0?`The next departure is ready in ${Math.ceil(op!.retrySeconds)} seconds of free roam.`:'A field copy leaves the marked street. Approach from another block and acquire the unmarked Marlow.':phase==='tailing'?'Follow its actual drive to a curbside handoff. A lost sightline leaves only the last observed address.':phase==='handoff'?'The document pouch can be taken on foot. Nobody has to be harmed.':phase==='carried'?'Leave the handoff by at least 38 metres and clear the actual pursuit. The original case history remains.':file!.renewed?'This case has spent its one follow-up. Intercept it, trade intelligence, or keep playing quietly until it cools.':'Recorded people and vehicles can be checked by a real patrol. Four seconds of sight triggers at most one follow-up. An unseen new car stays unknown.';
  return {active:file,archive:state?.archive??[],investigator,phase,title,detail,quietRemaining:file?Math.max(0,T.quietSeconds-file.quietSeconds):0,
    recognition,warning:recognition>0?`PATROL CHECK · ${Math.max(0,T.recognitionSeconds-(state?.runtime.recognitionSeconds??0)).toFixed(1)}s · BREAK SIGHT`: '',
    operation:op,packetVisible:op?.phase==='handoff',target:openFileObjective(s)?.target??null,
    knownPeople:file?.people.length?file.people.map(person=>person==='mara'?'Mara Venn':'Kian').join(' / '):'Driver not identified',
    knownVehicles:file?.vehicles.map(suspectDescriptionLabel)??[]};
}
