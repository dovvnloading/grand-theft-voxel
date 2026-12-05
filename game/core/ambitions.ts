import { AMBITIONS, AMBITION_DIALOGUE, isAmbition, type AmbitionId } from '../ambitions';
import { activeProtagonist } from '../protagonists';
import { rareDistance, rareRecord, type RareDirectorHooks, type RareHooks, type RareId,
  type RarePropView, type RareRecord, type RareRun, type RareView } from '../rare-types';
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
    meeting: { x: 40, z: -8 }, microphone: { x: 46, z: -16 },
    desk: { x: 45, z: -10 }, phone: { x: 46, z: -6 },
    home: { x: -99, z: -8 },
  },
} as const;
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
      outcome: 'The audition landed. A local ad session is waiting at Vesper Radio.', beats: [
        beat('meet', 'meeting', 'Talk to the casting agent', 'Meet the agent beside Vesper Radio.', 'amb_k_offer', true),
        beat('copy', 'desk', 'Pick up the audition copy', 'Take the short script from the recording table.'),
        beat('read', 'microphone', 'Give the line a try', 'Step to the microphone. Nobody needs a dock voice here.', 'amb_k_audition'),
        beat('card', 'desk', 'Keep the appointment card', 'Take the card. Come back after some time out in the city.'),
      ] },
    { title: 'The good take', payout: 120,
      outcome: 'Kian earned $120 for his first ad. The agent booked another session.', beats: [
        beat('session', 'meeting', 'Check in for the session', 'The agent has the copy and a paid booking.', 'amb_k_session', true),
        beat('take', 'microphone', 'Record the spot', 'Read the copy into the microphone.', 'amb_k_take'),
        beat('paid', 'desk', 'Collect the fee and demo', 'Pick up the envelope and your demo cassette.', 'amb_k_paid'),
      ] },
    { title: 'Something to take home', payout: 0,
      outcome: 'His brother died. Kian could not return to the booth. The job was recast; he kept the demo.', beats: [
        beat('call', 'phone', 'Return the family call', 'A family message is waiting by the studio telephone.', 'amb_k_call', true),
        beat('news', 'phone', 'Call Mara', 'You can call Mara before going anywhere.', 'amb_k_news'),
        beat('cancel', 'desk', 'Hand back the booking slip', 'Tell the agent. The session cannot wait for him.', 'amb_k_cancel'),
        beat('home', 'home', 'Put the demo away', 'Take the cassette to the table on the Flat 4 landing.', 'amb_k_home'),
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
      outcome: 'Mara finished her first set and earned $70. Nia asked her back.', beats: [
        beat('session', 'meeting', 'Meet Nia before the set', 'Nia has kept the opening slot.', 'amb_m_session', true),
        beat('song', 'microphone', 'Sing the opening number', 'Take your place at the microphone.', 'amb_m_song'),
        beat('paid', 'desk', 'Collect your first envelope', 'Go back to Nia by the set list.', 'amb_m_paid'),
      ] },
    { title: 'The first word', payout: 0,
      outcome: 'Her father called for money. Mara could not start the next set. The slot went to someone else.', beats: [
        beat('call', 'phone', 'Answer the message', 'Someone asked for Mara Venn at the club telephone.', 'amb_m_call', true),
        beat('stage', 'microphone', 'Try to start the set', 'The microphone is where she left it.', 'amb_m_stage'),
        beat('cancel', 'desk', 'Collect the marked set list', 'Nia has kept the sheet for you.', 'amb_m_cancel'),
        beat('home', 'home', 'Put the set list away', 'Bring the folded sheet to the table on the Flat 4 landing.', 'amb_m_home'),
      ] },
  ],
};

const definition = (id: AmbitionId) => AMBITIONS.find(event => event.id === id)!;
const visit = (id: AmbitionId, episode: number) => VISITS[id][Math.min(2, Math.max(0, episode))];
const currentBeat = (run: RareRun) => isAmbition(run.id) ? visit(run.id, run.episode).beats[run.stage] : undefined;
const cuePlayback = new WeakMap<RareRun, string>();
const labelFor = (id: AmbitionId, site: Site) => site === 'home' ? 'Flat 4 · landing table'
  : id === 'K13' ? 'Vesper Radio · recording table' : 'Saint Electric · side passage';

export function ambitionEligible(s: GameState, id: RareId): boolean {
  if (!isAmbition(id) || s.rare.records[id]?.completed || s.highWater?.beat !== 'done') return false;
  // The yard rescue, an unresolved confession and Founders' Night keep their own foreground.
  if (s.regional?.pendingStatement || s.regional?.storm || s.regional?.finale) return false;
  return !s.regional || !['shutter', 'chase', 'approach', 'satchel', 'winch', 'rescue', 'escape', 'decide', 'wet', 'leave'].includes(s.regional.beat);
}

export function ambitionAnchor(s: GameState, id: AmbitionId): Vec2 {
  const record = s.rare.records[id];
  if (record?.completed) return SITES[id].home;
  if (record?.flags.ambitionPaused) {
    const saved = visit(id, record.episode).beats[record.values.resumeStage ?? 0];
    if (saved) return SITES[id][saved.site];
  }
  return SITES[id][(record?.episode ?? 0) === 2 ? 'phone' : 'meeting'];
}

function describe(run: RareRun): void {
  const current = currentBeat(run);
  if (current && isAmbition(run.id)) run.text.where = labelFor(run.id, current.site);
}

function queueScene(s: GameState, run: RareRun, cue: string, h: RareHooks): void {
  if (!AMBITION_DIALOGUE[cue]?.length) return;
  run.text.pendingCue = cue;
  delete run.flags.ambitionSceneFinished;
  cuePlayback.set(run, cue);
  h.emit('dialogue', 'ambition_scene', { ref: cue, x: s.player.x, z: s.player.z });
  h.capture();
}

/** The caption queue acknowledges the exact active run. Progress commits in the next simulation step. */
export function finishAmbitionScene(s: GameState, cue: string): boolean {
  const run = s.rare.active;
  if (!run || !isAmbition(run.id) || run.text.pendingCue !== cue || cuePlayback.get(run) !== cue) return false;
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
  if (!isAmbition(run.id)) return;
  const plan = visit(run.id, run.episode), current = currentBeat(run);
  if (!current) return;
  if (current.cue) run.flags[`heard:${current.cue}`] = true;
  if (run.episode === 1 && current.key === 'paid') {
    run.flags.firstPaidJob = true;
    run.text.keepsake = run.id === 'K13' ? 'Demo cassette · the good take' : 'Set list · Mara Venn, in her own handwriting';
  }
  if (run.episode === 2 && current.key === 'cancel') run.flags.bookingClosed = true;
  if (current.site === 'home') run.flags.keepsakeHome = true;
  delete run.text.pendingCue;
  delete run.flags.ambitionSceneFinished;
  cuePlayback.delete(run);
  run.stage++; run.stageTime = 0;
  run.progress = Math.min(1, run.stage / plan.beats.length);
  if (run.stage >= plan.beats.length) {
    run.text.where = labelFor(run.id, run.episode === 2 ? 'home' : 'meeting');
    run.text.lastOutcome = plan.outcome;
    h.finish(plan.outcome, plan.payout, run.episode < 2);
  } else {
    describe(run);
    h.capture();
  }
}

export function startAmbition(s: GameState, run: RareRun, _w: WorldDefinition, h: RareHooks): void {
  if (!isAmbition(run.id)) return;
  if (run.flags.ambitionPaused) {
    const plan = visit(run.id, run.episode);
    run.stage = Math.min(plan.beats.length - 1, Math.max(0, Math.floor(run.values.resumeStage ?? 0)));
    run.elapsed = Math.max(0, run.values.resumeElapsed ?? 0);
    run.stageTime = Math.min(run.elapsed, Math.max(0, run.values.resumeStageTime ?? 0));
    run.progress = run.stage / plan.beats.length;
  }
  delete run.flags.ambitionPaused;
  delete run.flags.ambitionSceneFinished;
  for (const key of ['resumeStage', 'resumeElapsed', 'resumeStageTime', 'resumeProgress']) delete run.values[key];
  run.origin = { ...SITES[run.id][currentBeat(run)?.site ?? 'meeting'] };
  describe(run);
  // A pending exchange is replayed, never silently treated as heard by Continue or a voluntary pause.
  const current = currentBeat(run);
  if (run.text.pendingCue && current?.cue === run.text.pendingCue) queueScene(s, run, run.text.pendingCue, h);
  else if (current?.automatic && current.cue) queueScene(s, run, current.cue, h);
}

export function suspendAmbition(s: GameState, run: RareRun): boolean {
  if (!isAmbition(run.id)) return false;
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

export function stepAmbition(s: GameState, run: RareRun, _w: WorldDefinition, _dt: number, h: RareHooks): void {
  if (!isAmbition(run.id) || s.wanted.phase !== 'clear' || s.player.health <= 0 || s.recoveryTimer > 0) return;
  const current = currentBeat(run);
  if (!current) return;
  if (run.text.pendingCue) {
    if (run.flags.ambitionSceneFinished) advance(s, run, h);
    else if (cuePlayback.get(run) !== run.text.pendingCue) queueScene(s, run, run.text.pendingCue, h);
    return;
  }
  if (current.automatic && current.cue && !s.player.vehicleId && rareDistance(s.player, SITES[run.id][current.site]) <= 5)
    queueScene(s, run, current.cue, h);
}

export function useAmbition(s: GameState, run: RareRun, target: string, w: WorldDefinition, h: RareHooks): boolean {
  if (!isAmbition(run.id) || run.text.pendingCue || s.player.vehicleId || s.wanted.phase !== 'clear') return false;
  const current = currentBeat(run);
  if (!current || target !== current.key) return false;
  const at = SITES[run.id][current.site];
  if (rareDistance(s.player, at) > 2.6 || !clearFootSegment(s.player, at, w, .12)) return false;
  if (current.cue) queueScene(s, run, current.cue, h);
  else advance(s, run, h);
  return true;
}

export function ambitionView(s: GameState, id: AmbitionId, run: RareRun | null, record?: RareRecord): RareView {
  const def = definition(id), sites = SITES[id], memory = run ?? record;
  const plan = visit(id, run?.episode ?? record?.episode ?? 0), current = run && currentBeat(run);
  const settled = !!record?.completed;
  const waiting = !run && !!record && record.episode > 0 && !record.flags.ambitionPaused
    && (!record.leftSite || s.rare.eligibleTime < record.nextAt);
  const ready = !settled && !waiting && ambitionEligible(s, id);
  const props: RarePropView[] = [];
  const prop = (key: string, kind: string, label: string, site: Site, remembered = false) => props.push({
    id: `ambition-${key}`, kind, label, ...sites[site], color: def.accent,
    status: remembered ? 'spent' : current?.site === site && !run?.text.pendingCue ? 'target' : 'idle',
  });
  if (!settled && (run || ready)) {
    prop('mic', 'ambition-mic', id === 'K13' ? 'Recording microphone' : 'Nia’s microphone', 'microphone');
    prop('desk', id === 'K13' ? 'ambition-tape' : 'ambition-setlist', id === 'K13' ? 'Demo and booking copy' : 'Marked set list', 'desk');
    if ((run?.episode ?? record?.episode) === 2) prop('phone', 'phone', 'Telephone', 'phone');
  }
  if (memory?.flags.keepsakeHome || current?.site === 'home')
    prop('memory', id === 'K13' ? 'ambition-tape' : 'ambition-setlist', memory?.text.keepsake ?? 'Kept at home', 'home', !!memory?.flags.keepsakeHome);
  const phase = run ? run.text.pendingCue ? 'Listen. There is no hurry.' : current?.detail ?? plan.title
    : settled ? record!.outcome : record?.flags.ambitionPaused ? `Return when ready · ${record.text.where ?? def.location}`
    : waiting ? 'Take some time out in the city. The next visit will wait.'
    : `${plan.title} · ${def.location}`;
  const showContact = !settled && !waiting && (run || ready) && (!run || current?.site !== 'home');
  const contactAt = current ? sites[current.site === 'phone' ? 'desk' : current.site] : sites.meeting;
  const audience = id === 'M14' && run?.episode === 1 ? [
    { id: 'rare-m14-listener-a', name: 'Off-shift bartender', x: 47.5, z: -22, color: 0x6d7790, wardrobe: 'coat', heading: Math.PI },
    { id: 'rare-m14-listener-b', name: 'Local regular', x: 44.5, z: -22.5, color: 0x967583, wardrobe: 'bomber', heading: Math.PI },
  ] : [];
  return { id, title: def.title, phase, accent: def.accent,
    progress: settled ? 1 : run ? run.stage / plan.beats.length : 0,
    props,
    actors: [...(showContact ? [{ id: `rare-${id.toLowerCase()}-contact`, name: def.contact,
      x: contactAt.x - 1.5, z: contactAt.z - .3, color: def.accent,
      wardrobe: id === 'K13' ? 'coat' : 'headphones', heading: Math.PI / 2 }] : []), ...audience],
    targets: run && current && !run.text.pendingCue && s.wanted.phase === 'clear'
      ? [{ id: current.key, label: current.action, ...sites[current.site], radius: 2.6 }] : [],
    ...(run && s.wanted.phase !== 'clear' ? { pressure: 'Get clear of the trouble. This can wait.' } : {}),
  };
}

/** One quiet, optional recollection per keepsake; the object and notebook remain afterward. */
export function ambitionAftercarePrompt(s: GameState): AmbitionId | null {
  if (s.player.vehicleId || s.rare.active) return null;
  const def = AMBITIONS.find(event => event.owner === activeProtagonist(s));
  if (!def || !isAmbition(def.id)) return null;
  const record = s.rare.records[def.id];
  return record?.completed && record.flags.keepsakeHome && !record.flags.memoryHeard && record.leftSite
    && s.rare.eligibleTime >= record.nextAt && rareDistance(s.player, SITES[def.id].home) <= 2.6 ? def.id : null;
}

export function visitAmbitionAftercare(s: GameState, id: AmbitionId, h: RareDirectorHooks): boolean {
  if (ambitionAftercarePrompt(s) !== id) return false;
  const record = s.rare.records[id]!;
  record.flags.memoryHeard = true;
  h.emit('dialogue', 'ambition_scene', { ref: id === 'K13' ? 'amb_k_memory' : 'amb_m_memory', x: s.player.x, z: s.player.z });
  h.capture();
  return true;
}
