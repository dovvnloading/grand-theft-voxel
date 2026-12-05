import { AMBITIONS, AMBITION_DIALOGUE, isAmbition, type AmbitionId } from '../ambitions';
import { activeProtagonist } from '../protagonists';
import { rareDistance, rareRecord, type Protagonist, type RareDirectorHooks, type RareHooks, type RareId,
  type RareMemory, type RarePropView, type RareRecord, type RareRun, type RareView } from '../rare-types';
import { clearFootSegment } from './foot-navigation';
import type { GameState, Vec2, WorldDefinition } from './types';

/** Street-side recording setups use the existing open forecourts, not closed building interiors. */
const SITES = {
  K13: {
    meeting: { x: 51, z: -492 }, microphone: { x: 55, z: -492 },
    desk: { x: 55, z: -487 }, phone: { x: 59, z: -487 },
    home: { x: -106, z: -8 },
  },
  M14: {
    meeting: { x: 46, z: -10.2 }, microphone: { x: 46, z: -16 },
    desk: { x: 45, z: -10 }, phone: { x: 46, z: -6 },
    home: { x: -99, z: -8 },
  },
} as const;
const CONTACTS = { K13: { x: 52.3, z: -489.9 }, M14: { x: 47.7, z: -12.6 } } as const;
type Site = keyof typeof SITES.K13;
interface Beat {
  key: string; site: Site; action: string; detail: string; cue?: string; automatic?: boolean;
}
interface Visit { title: string; beats: readonly Beat[]; outcome: string; payout: number }
const beat = (key: string, site: Site, action: string, detail: string, cue?: string, automatic = false): Beat =>
  ({ key, site, action, detail, cue, automatic });

/** These are brief jobs with an authored ending. No off-screen deadline can lose an opportunity. */
const VISITS: Record<AmbitionId, readonly Visit[]> = {
  K13: [
    { title: 'A voice worth hearing', payout: 0,
      outcome: 'Lena kept Kian’s audition. The client still has to choose.', beats: [
        beat('meet', 'meeting', 'Talk to the casting agent', 'Meet the agent beside Vesper Radio.', 'amb_k_offer', true),
        beat('copy', 'desk', 'Pick up the audition copy', 'Take the short script from the recording table.'),
        beat('read', 'microphone', 'Give the line a try', 'Step to the microphone. Nobody needs a dock voice here.', 'amb_k_audition'),
        beat('card', 'desk', 'Keep Lena’s card', 'Take her number. She will call if the client picks your read.'),
      ] },
    { title: 'The good take', payout: 120,
      outcome: 'Kian earned $120 for his first ad. Lena booked him for the rest of the spots.', beats: [
        beat('session', 'meeting', 'Check in for the session', 'The agent has the copy and a paid booking.', 'amb_k_session', true),
        beat('take', 'microphone', 'Record the spot', 'Read the copy into the microphone.', 'amb_k_take'),
        beat('brother', 'phone', 'Call Ash', 'Tell your brother about the good take.', 'amb_k_brother'),
        beat('paid', 'desk', 'Collect the fee and demo', 'Pick up the envelope and your demo cassette.', 'amb_k_paid'),
      ] },
    { title: 'Something to take home', payout: 0,
      outcome: 'Ash died. Kian tried the next read, then let the booking go.', beats: [
        beat('call', 'phone', 'Return the family call', 'A family message is waiting by the studio telephone.', 'amb_k_call', true),
        beat('news', 'phone', 'Call Mara', 'You can call Mara before going anywhere.', 'amb_k_news'),
        beat('try_again', 'microphone', 'Try the next read', 'The next spot is still on the stand.', 'amb_k_try_again'),
        beat('cancel', 'desk', 'Hand back the booking slip', 'Tell Lena what you need.', 'amb_k_cancel'),
        beat('home', 'home', 'Keep the demo', 'Bring the cassette home. Keep it by your things, or leave it for Mara to hold.', 'amb_k_home'),
      ] },
  ],
  M14: [
    { title: 'Just one room', payout: 0,
      outcome: 'Nia offered Mara a short opening set. Mara kept the rehearsal sheet.', beats: [
        beat('meet', 'meeting', 'Talk to Nia', 'Nia is waiting beside Saint Electric.', 'amb_m_offer', true),
        beat('rehearse', 'microphone', 'Try the opening line', 'Join Nia at the microphone in the side passage.', 'amb_m_rehearsal'),
        beat('sheet', 'desk', 'Keep the rehearsal sheet', 'Take Nia’s marked sheet. Come back after some time in the city.'),
      ] },
    { title: 'A room listening', payout: 70,
      outcome: 'Mara finished her first set and earned $70. They asked her back for the rest of the run.', beats: [
        beat('session', 'meeting', 'Meet Nia before the set', 'Nia has kept the opening slot.', 'amb_m_session', true),
        beat('song', 'microphone', 'Sing the opening number', 'Take your place at the microphone.', 'amb_m_song'),
        beat('paid', 'desk', 'Collect your first envelope', 'Go back to Nia by the set list.', 'amb_m_paid'),
      ] },
    { title: 'The first word', payout: 0,
      outcome: 'Mara refused her father. She could not finish the song; the venue gave the run to its regular.', beats: [
        beat('call', 'phone', 'Answer the message', 'Someone asked for Mara Venn at the club telephone.', 'amb_m_call', true),
        beat('stage', 'microphone', 'Try to start the set', 'The microphone is where she left it.', 'amb_m_stage'),
        beat('cancel', 'desk', 'Collect the marked set list', 'Nia has kept the sheet for you.', 'amb_m_cancel'),
        beat('home', 'home', 'Keep the set list', 'Bring the folded sheet home. Keep it by your things, or leave it for Kian to hold.', 'amb_m_home'),
      ] },
  ],
};

const definition = (id: AmbitionId) => AMBITIONS.find(event => event.id === id)!;
const visit = (id: AmbitionId, episode: number) => VISITS[id][Math.min(2, Math.max(0, episode))];
const cuePlayback = new WeakMap<RareRun, string>();
const memoryPlayback = new WeakMap<RareRecord, { cue: string; hooks: RareDirectorHooks }>();
const resumeValues = ['resumeStage', 'resumeElapsed', 'resumeStageTime', 'resumeProgress'];
const otherLead = (id: AmbitionId): Protagonist => id === 'K13' ? 'mara' : 'kian';
const leadName = (owner: Protagonist) => owner === 'kian' ? 'Kian' : 'Mara';
const entrustCue = (id: AmbitionId) => id === 'K13' ? 'amb_k_entrust' : 'amb_m_entrust';
const labelFor = (id: AmbitionId, site: Site) => site === 'home' ? 'Flat 4 · landing table'
  : id === 'K13' ? 'Vesper Radio · recording table' : 'Saint Electric · side passage';

function keepsakeOwner(id: AmbitionId, memory?: RareMemory): Protagonist {
  const owner = memory?.text.keepsakeWith;
  return owner === 'mara' || owner === 'kian' ? owner : definition(id).owner;
}
function keepsakeAt(id: AmbitionId, memory?: RareMemory, owner = keepsakeOwner(id, memory)): Vec2 {
  const at = SITES[owner === 'kian' ? 'K13' : 'M14'].home;
  // Each lead can keep both objects without overlapping the two landing tables.
  return owner === definition(id).owner ? at : { x: at.x + (owner === 'mara' ? 1.4 : -1.4), z: at.z };
}
function beatAt(id: AmbitionId, current: Beat, memory?: RareMemory): Vec2 {
  const at = SITES[id][current.site];
  return current.site === 'home' ? keepsakeAt(id, memory)
    : current.site === 'microphone' ? { x: at.x, z: at.z + .8 } : at;
}
const beatRadius = (current: Beat) => current.site === 'microphone' ? 1.1 : 2.6;
function acceptsCue(id: AmbitionId, current: Beat, cue: string): boolean {
  return cue === current.cue || current.key === 'home' && cue === entrustCue(id)
    || id === 'M14' && current.key === 'meet' && cue === 'amb_m_offer_guarded';
}
function beatIndex(id: AmbitionId, episode: number, memory: RareMemory, fallback: number): number {
  const beats = visit(id, episode).beats;
  const named = beats.findIndex(current => current.key === memory.text.ambitionBeat);
  if (named >= 0) return named;
  const speaking = memory.text.pendingCue && beats.findIndex(current => acceptsCue(id, current, memory.text.pendingCue));
  if (typeof speaking === 'number' && speaking >= 0) return speaking;
  // Earlier snapshots stored only an index. A closed booking already belongs
  // to the homeward step, even when a new beat was inserted before it.
  if (episode === 2 && memory.flags.bookingClosed) return beats.findIndex(current => current.key === 'home');
  return fallback;
}
function currentBeat(run: RareRun): Beat | undefined {
  return isAmbition(run.id) ? visit(run.id, run.episode).beats[beatIndex(run.id, run.episode, run, run.stage)] : undefined;
}
function alignBeat(run: RareRun): Beat | undefined {
  if (!isAmbition(run.id)) return;
  run.stage = beatIndex(run.id, run.episode, run, run.stage);
  const current = currentBeat(run);
  if (!current) return;
  run.text.ambitionBeat = current.key;
  run.progress = run.stage / visit(run.id, run.episode).beats.length;
  if (run.text.pendingCue && !acceptsCue(run.id, current, run.text.pendingCue)) {
    delete run.text.pendingCue;
    delete run.flags.ambitionSceneFinished;
    cuePlayback.delete(run);
  }
  return current;
}

function sceneReady(s: GameState): boolean {
  return !s.player.vehicleId && !s.player.swimming && !s.venue && !s.safehouse.inside
    && s.wanted.phase === 'clear' && s.player.health > 0 && s.recoveryTimer <= 0;
}
function sceneNear(s: GameState, run: RareRun, current: Beat, w: WorldDefinition): boolean {
  if (!isAmbition(run.id) || !sceneReady(s)) return false;
  const at = beatAt(run.id, current, run);
  return rareDistance(s.player, at) <= 5 && clearFootSegment(s.player, at, w, .12);
}
function sceneCue(s: GameState, run: RareRun, current: Beat): string | undefined {
  if (!isAmbition(run.id)) return;
  if (current.key === 'home' && keepsakeOwner(run.id, run) === otherLead(run.id)) return entrustCue(run.id);
  if (run.id === 'M14' && current.key === 'meet' && s.story.privacy === 'sold') return 'amb_m_offer_guarded';
  return current.cue;
}

export function ambitionEligible(s: GameState, id: RareId): boolean {
  if (!isAmbition(id) || s.rare.records[id]?.completed || s.highWater?.beat !== 'done') return false;
  const regional = s.regional;
  // Storm and December own the controls. Postgame free roam removes both states
  // and lets unfinished visits continue in its separate campaign copy.
  if (regional?.pendingStatement || regional?.storm || regional?.finale || regional?.cargo
    || regional?.memorial?.active || regional?.stormPrep?.active) return false;
  return !regional || !['shutter', 'chase', 'approach', 'satchel', 'winch', 'rescue', 'escape', 'decide', 'wet', 'leave'].includes(regional.beat);
}

export function ambitionAnchor(s: GameState, id: AmbitionId): Vec2 {
  const record = s.rare.records[id], run = s.rare.active?.id === id ? s.rare.active : null;
  const current = run && currentBeat(run);
  if (current) return beatAt(id, current, run!);
  if (record?.completed) return keepsakeAt(id, record);
  if (record?.flags.ambitionPaused) {
    const saved = visit(id, record.episode).beats[beatIndex(id, record.episode, record, record.values.resumeStage ?? 0)];
    if (saved) return beatAt(id, saved, record);
  }
  return SITES[id][(record?.episode ?? 0) === 2 ? 'phone' : 'meeting'];
}

function describe(run: RareRun): void {
  const current = alignBeat(run);
  if (current && isAmbition(run.id)) run.text.where = labelFor(run.id, current.site);
}

function queueScene(s: GameState, run: RareRun, cue: string, h: RareHooks): void {
  const current = currentBeat(run);
  if (!isAmbition(run.id) || !current || !acceptsCue(run.id, current, cue) || !AMBITION_DIALOGUE[cue]?.length) return;
  run.text.pendingCue = cue;
  delete run.flags.ambitionSceneFinished;
  cuePlayback.set(run, cue);
  h.emit('dialogue', 'ambition_scene', { ref: cue, x: s.player.x, z: s.player.z });
  h.capture();
}

/** The caption queue acknowledges the exact active run. Progress commits in the next simulation step. */
export function finishAmbitionScene(s: GameState, cue: string): boolean {
  const run = s.rare.active;
  const current = run && currentBeat(run);
  if (!run || !isAmbition(run.id) || !current || !acceptsCue(run.id, current, cue) || !sceneReady(s)
    || run.owner !== activeProtagonist(s) || run.text.pendingCue !== cue || cuePlayback.get(run) !== cue) return false;
  run.flags.ambitionSceneFinished = true;
  return true;
}

/** A replaced caption queue has not finished this exchange. Keep the saved cue available for replay. */
export function interruptAmbitionScene(s: GameState, cue: string): void {
  const run = s.rare.active;
  if (!run || !isAmbition(run.id) || run.text.pendingCue !== cue) return;
  delete run.flags.ambitionSceneFinished;
  cuePlayback.delete(run);
}

function advance(s: GameState, run: RareRun, h: RareHooks): void {
  if (!isAmbition(run.id) || s.rare.active !== run || run.owner !== activeProtagonist(s)
    || !sceneReady(s) || h.canCapture?.() === false) return;
  const plan = visit(run.id, run.episode), current = alignBeat(run);
  if (!current) return;
  if (run.text.pendingCue) run.flags[`heard:${run.text.pendingCue}`] = true;
  if (run.episode === 1 && current.key === 'paid') {
    run.flags.firstPaidJob = true;
    run.text.keepsake = run.id === 'K13' ? 'Demo cassette · the good take' : 'Set list · Mara Venn, in her own handwriting';
  }
  if (run.episode === 2 && current.key === 'cancel') run.flags.bookingClosed = true;
  if (current.site === 'home') {
    run.flags.keepsakeHome = true;
    run.text.keepsakeWith = keepsakeOwner(run.id, run);
  }
  delete run.text.pendingCue;
  delete run.text.ambitionBeat;
  delete run.flags.ambitionSceneFinished;
  cuePlayback.delete(run);
  run.stage++; run.stageTime = 0;
  run.progress = Math.min(1, run.stage / plan.beats.length);
  if (run.stage >= plan.beats.length) {
    run.text.where = labelFor(run.id, run.episode === 2 ? 'home' : 'meeting');
    const entrusted = current.site === 'home' && keepsakeOwner(run.id, run) === otherLead(run.id);
    const ending = current.site === 'home' ? entrusted
      ? ` ${leadName(otherLead(run.id))} is keeping ${run.id === 'K13' ? 'the demo' : 'the set list'} for ${run.id === 'K13' ? 'him' : 'her'}.`
      : ` ${run.id === 'K13' ? 'The demo' : 'Her set list'} is on the landing table.` : '';
    run.text.lastOutcome = plan.outcome + ending;
    h.finish(run.text.lastOutcome, plan.payout, run.episode < 2);
  } else {
    describe(run);
    h.capture();
  }
}

export function startAmbition(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks): void {
  if (!isAmbition(run.id)) return;
  if (h.canCapture?.() === false) {
    h.fail('The visit can wait. Finish the current trouble first.');
    return;
  }
  if (run.flags.ambitionPaused) {
    const plan = visit(run.id, run.episode);
    run.stage = Math.min(plan.beats.length - 1, Math.max(0, Math.floor(run.values.resumeStage ?? 0)));
    run.elapsed = Math.max(0, run.values.resumeElapsed ?? 0);
    run.stageTime = Math.min(run.elapsed, Math.max(0, run.values.resumeStageTime ?? 0));
    run.progress = run.stage / plan.beats.length;
  }
  delete run.flags.ambitionPaused;
  delete run.flags.ambitionSceneFinished;
  for (const key of resumeValues) delete run.values[key];
  // The active run becomes the single source of this unfinished visit.
  const record = rareRecord(s.rare, run.id);
  delete record.flags.ambitionPaused;
  delete record.flags.ambitionSceneFinished;
  delete record.text.pendingCue;
  delete record.text.ambitionBeat;
  for (const key of resumeValues) delete record.values[key];
  describe(run);
  const current = currentBeat(run);
  run.origin = { ...(current ? beatAt(run.id, current, run) : SITES[run.id].meeting) };
  // A pending exchange is replayed, never silently treated as heard by Continue or a voluntary pause.
  if (!current || !sceneNear(s, run, current, w)) return;
  const cue = run.text.pendingCue ?? (current.automatic ? sceneCue(s, run, current) : undefined);
  if (cue) queueScene(s, run, cue, h);
}

export function suspendAmbition(s: GameState, run: RareRun): boolean {
  if (!isAmbition(run.id)) return false;
  describe(run);
  const record = rareRecord(s.rare, run.id);
  record.flags = { ...run.flags, ambitionPaused: true };
  delete record.flags.ambitionSceneFinished;
  record.values = { ...run.values, resumeStage: run.stage, resumeElapsed: run.elapsed,
    resumeStageTime: run.stageTime, resumeProgress: run.progress };
  record.text = { ...run.text };
  record.known = true; record.completed = false;
  record.outcome = run.text.lastOutcome || 'The visit is waiting where you left it.';
  record.nextAt = 0;
  cuePlayback.delete(run);
  s.rare.active = null;
  return true;
}

export function stepAmbition(s: GameState, run: RareRun, w: WorldDefinition, _dt: number, h: RareHooks): void {
  if (!isAmbition(run.id) || run.owner !== activeProtagonist(s)) return;
  const current = alignBeat(run);
  if (!current) return;
  // Pack the cancelled set away after the trip home has actually left it behind.
  if (current.site === 'home' && !run.flags.ambitionLeftStudio && rareDistance(s.player, SITES[run.id].desk) > 85)
    run.flags.ambitionLeftStudio = true;
  if (!sceneReady(s)) return;
  if (run.text.pendingCue) {
    if (run.flags.ambitionSceneFinished) advance(s, run, h);
    else if (cuePlayback.get(run) !== run.text.pendingCue && sceneNear(s, run, current, w)) queueScene(s, run, run.text.pendingCue, h);
    return;
  }
  const cue = sceneCue(s, run, current);
  if (current.automatic && cue && sceneNear(s, run, current, w)) queueScene(s, run, cue, h);
}

export function useAmbition(s: GameState, run: RareRun, target: string, w: WorldDefinition, h: RareHooks): boolean {
  if (!isAmbition(run.id) || s.rare.active !== run || run.owner !== activeProtagonist(s) || run.text.pendingCue || !sceneReady(s)) return false;
  const current = alignBeat(run);
  if (!current || target !== current.key && !(current.key === 'home' && target === 'entrust')) return false;
  const entrusted = current.key === 'home' && target === 'entrust';
  const owner = entrusted ? otherLead(run.id) : definition(run.id).owner;
  const at = current.site === 'home' ? keepsakeAt(run.id, run, owner) : beatAt(run.id, current, run);
  if (rareDistance(s.player, at) > beatRadius(current) || !clearFootSegment(s.player, at, w, .12)) return false;
  if (h.canCapture?.() === false) {
    h.emit('mission', 'rare_notice', { ref: run.id, text: 'This can wait. Finish the current trouble first.' });
    return true;
  }
  if (current.key === 'home') run.text.keepsakeWith = owner;
  if (current.site === 'microphone') {
    const mic = SITES[run.id].microphone;
    s.player.heading = Math.atan2(mic.x - s.player.x, s.player.z - mic.z);
  }
  const cue = sceneCue(s, run, current);
  if (cue) queueScene(s, run, cue, h);
  else advance(s, run, h);
  return true;
}

export function ambitionView(s: GameState, id: AmbitionId, run: RareRun | null, record?: RareRecord): RareView {
  const def = definition(id), sites = SITES[id], memory = run ?? record;
  const plan = visit(id, run?.episode ?? record?.episode ?? 0);
  const paused = !run && !!record?.flags.ambitionPaused;
  const stage = run ? beatIndex(id, run.episode, run, run.stage)
    : paused ? beatIndex(id, record!.episode, record!, record!.values.resumeStage ?? 0) : 0;
  const current = run || paused ? plan.beats[stage] : undefined;
  const settled = !!record?.completed;
  const waiting = !run && !!record && record.episode > 0 && !record.flags.ambitionPaused
    && (!record.leftSite || s.rare.eligibleTime < record.nextAt);
  const ready = !settled && !waiting && ambitionEligible(s, id);
  // A paid room does not disappear while the player is still beside the envelope.
  const lingering = !run && !!record && !settled && record.episode > 0 && !record.leftSite && !paused;
  const showSetup = !settled && !!(run || ready || lingering)
    && (current?.site !== 'home' || !memory?.flags.ambitionLeftStudio);
  const shownEpisode = lingering ? record!.episode - 1 : run?.episode ?? record?.episode ?? 0;
  const props: RarePropView[] = [];
  const prop = (key: string, kind: string, label: string, site: Site, remembered = false) => props.push({
    id: `ambition-${key}`, kind, label, ...sites[site], color: def.accent,
    status: remembered ? 'spent' : run && current?.site === site && !run.text.pendingCue ? 'target' : 'idle',
  });
  if (showSetup) {
    props.push({ id: 'ambition-stage', kind: id === 'K13' ? 'ambition-booth' : 'ambition-riser',
      label: id === 'K13' ? 'Portable recording booth' : 'Courtyard set', ...sites.microphone,
      color: def.accent, status: 'idle', heading: 0,
      variant: run && current?.site === 'microphone' && run.text.pendingCue ? 'recording' : undefined });
    prop('mic', 'ambition-mic', id === 'K13' ? 'Recording microphone' : 'Nia’s microphone', 'microphone');
    prop('desk', id === 'K13' ? 'ambition-tape' : 'ambition-setlist', id === 'K13' ? 'Demo and booking copy' : 'Marked set list', 'desk');
    if (shownEpisode === 2 || id === 'K13' && shownEpisode === 1) prop('phone', 'phone', 'Telephone', 'phone');
    if (id === 'M14') props.push({ id: 'ambition-monitor', kind: 'ambition-monitor', label: 'Stage monitor',
      x: 48.2, z: -13.5, color: def.accent, status: 'idle', heading: -.5 });
  }
  const memoryKind = id === 'K13' ? 'ambition-tape' : 'ambition-setlist';
  const homeChoice = current?.site === 'home' && !memory?.text.pendingCue && !memory?.flags.keepsakeHome;
  if (homeChoice) for (const owner of [def.owner, otherLead(id)]) props.push({
    id: `ambition-place-${owner}`, kind: memoryKind, variant: 'empty', ...keepsakeAt(id, memory, owner),
    label: owner === def.owner ? current!.action : `Leave it for ${leadName(owner)}`, color: def.accent, status: 'choice',
  });
  else if (memory?.flags.keepsakeHome || current?.site === 'home') props.push({
    id: 'ambition-memory', kind: memoryKind, label: memory?.text.keepsake ?? 'Kept at home',
    ...keepsakeAt(id, memory), color: def.accent, status: memory?.flags.keepsakeHome ? 'spent' : 'idle',
  });
  const replayWaiting = run?.text.pendingCue && cuePlayback.get(run) !== run.text.pendingCue;
  const phase = run ? run.text.pendingCue ? replayWaiting
    ? `Return on foot · ${run.text.where ?? def.location}. The exchange is waiting.` : 'Listen. There is no hurry.' : current?.detail ?? plan.title
    : settled ? record!.outcome : paused ? `${current?.detail ?? 'The visit is waiting.'} · ${record!.text.where ?? def.location}`
    : waiting ? 'Take some time out in the city. The next visit will wait.'
    : `${plan.title} · ${def.location}`;
  const showContact = showSetup;
  const contactAt = CONTACTS[id];
  const audience: NonNullable<RareView['actors']> = id === 'M14' && showSetup && shownEpisode === 1 ? [
    { id: 'rare-m14-listener-a', name: 'Off-shift bartender', x: 47.5, z: -22, color: 0x6d7790, wardrobe: 'coat', heading: Math.PI, pose: 'sitting' },
    { id: 'rare-m14-listener-b', name: 'Local regular', x: 44.5, z: -22.5, color: 0x967583, wardrobe: 'bomber', heading: Math.PI, pose: 'sitting' },
  ] : [];
  for (const listener of audience) props.push({ id: listener.id + '-stool', kind: 'ambition-stool', label: 'Courtyard stool',
    x: listener.x, z: listener.z, color: def.accent, status: 'idle' });
  return { id, title: def.title, phase, accent: def.accent,
    progress: settled ? 1 : run || paused ? stage / plan.beats.length : 0,
    props,
    actors: [...(showContact ? [{ id: `rare-${id.toLowerCase()}-contact`, name: def.contact,
      ...contactAt, color: def.accent,
      wardrobe: id === 'K13' ? 'coat' : 'headphones' }] : []), ...audience],
    // Keep the home destination available to navigation while driving. The
    // director and useAmbition independently require an on-foot interaction.
    targets: run && current && !run.text.pendingCue && s.wanted.phase === 'clear'
      && s.player.health > 0 && s.recoveryTimer <= 0 && !s.venue && !s.safehouse.inside && !s.player.swimming
      ? current.site === 'home' ? [
        { id: 'home', label: current.action, ...keepsakeAt(id, run, def.owner), radius: 2.6 },
        { id: 'entrust', label: `Leave ${id === 'K13' ? 'the demo' : 'the set list'} for ${leadName(otherLead(id))}`,
          ...keepsakeAt(id, run, otherLead(id)), radius: 2.6 },
      ] : [{ id: current.key, label: current.action, ...beatAt(id, current, run), radius: beatRadius(current) }] : [],
    ...(run && s.wanted.phase !== 'clear' ? { pressure: 'Get clear of the trouble. This can wait.' } : {}),
  };
}

/** One quiet, optional recollection per keepsake; the object and notebook remain afterward. */
export function ambitionAftercarePrompt(s: GameState): AmbitionId | null {
  if (!sceneReady(s) || s.rare.active || s.regional?.storm || s.regional?.finale) return null;
  const def = AMBITIONS.find(event => event.owner === activeProtagonist(s));
  if (!def || !isAmbition(def.id)) return null;
  const record = s.rare.records[def.id];
  return record?.completed && record.flags.keepsakeHome && !record.flags.memoryHeard && !memoryPlayback.has(record) && record.leftSite
    && s.rare.eligibleTime >= record.nextAt && rareDistance(s.player, keepsakeAt(def.id, record)) <= 2.6 ? def.id : null;
}

export function visitAmbitionAftercare(s: GameState, id: AmbitionId, h: RareDirectorHooks): boolean {
  if (ambitionAftercarePrompt(s) !== id) return false;
  if (h.canCapture?.() === false) return false;
  const record = s.rare.records[id]!;
  const entrusted = keepsakeOwner(id, record) === otherLead(id);
  const cue = `${id === 'K13' ? 'amb_k_memory' : 'amb_m_memory'}${entrusted ? '_entrusted' : ''}`;
  if (!AMBITION_DIALOGUE[cue]?.length) return false;
  record.text.pendingMemoryCue = cue;
  memoryPlayback.set(record, { cue, hooks: h });
  h.emit('dialogue', 'ambition_scene', { ref: cue, x: s.player.x, z: s.player.z });
  h.capture();
  return true;
}

/** Hearing, not requesting, the recollection consumes its one optional playback. */
export function finishAmbitionMemory(s: GameState, cue: string): boolean {
  if (!sceneReady(s) || s.rare.active) return false;
  const def = AMBITIONS.find(event => event.owner === activeProtagonist(s));
  const record = def && s.rare.records[def.id];
  const playing = record && memoryPlayback.get(record);
  if (!record?.completed || record.flags.memoryHeard || record.text.pendingMemoryCue !== cue || playing?.cue !== cue
    || playing.hooks.canCapture?.() === false) return false;
  record.flags.memoryHeard = true;
  delete record.text.pendingMemoryCue;
  memoryPlayback.delete(record);
  playing.hooks.capture();
  return true;
}

/** The saved cue survives a queue replacement, recovery or character switch. E replays it. */
export function interruptAmbitionMemory(s: GameState, cue: string): void {
  for (const def of AMBITIONS) {
    const record = s.rare.records[def.id];
    if (record?.text.pendingMemoryCue === cue) memoryPlayback.delete(record);
  }
}
