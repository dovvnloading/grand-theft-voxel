import type { PartnerProgress, PartnerResume } from '../partner-types';
import type { Protagonist, ProtagonistPose } from '../rare-types';
import { PARTNER_TUNING } from '../partner-content';
import { inOpenLand } from '../regions/world';
import { snapshotPartner } from './partner';
import type { Checkpoint, GameState, WorldDefinition } from './types';

type Reject = (message: string) => never;

/** Missing is a legacy checkpoint. A present record has bounded, explicit fields. */
export function readPartner(value: unknown, world: WorldDefinition, time: number, fail: Reject): PartnerProgress | undefined {
  if (value === undefined) return;
  const object = (raw: unknown, label: string): Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : fail(`Invalid ${label}.`);
  const number = (raw: unknown, label: string, min: number, max: number, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid ${label}.`);
  const keys = (raw: Record<string, unknown>, allowed: readonly string[], label: string): void => {
    if (Object.keys(raw).some(key => !allowed.includes(key))) fail(`Unknown ${label} field.`);
  };
  const lead = (raw: unknown): Protagonist | null => raw === null || raw === 'mara' || raw === 'kian'
    ? raw : fail('Unknown partner identity.');
  const pose = (raw: unknown, safe: boolean): ProtagonistPose | null => {
    if (raw === null) return null;
    const p = object(raw, 'partner position');
    keys(p, ['x', 'z', 'heading', 'health', 'vehicleId'], 'partner position');
    if (p.vehicleId !== null && (safe || typeof p.vehicleId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(p.vehicleId)))
      fail('Invalid partner passenger seat.');
    const result = {
      x: number(p.x, 'partner X', world.bounds.minX, world.bounds.maxX),
      z: number(p.z, 'partner Z', world.bounds.minZ, world.bounds.maxZ),
      heading: number(p.heading, 'partner heading', -Math.PI * 2, Math.PI * 2),
      health: number(p.health, 'partner health', 0, 100), vehicleId: p.vehicleId as string | null,
    };
    if (!result.vehicleId && !inOpenLand(world, result)) fail('Partner is outside accessible land.');
    return result;
  };
  const resume = (raw: unknown): PartnerResume | null => {
    if (raw === undefined || raw === null) return null;
    const r = object(raw, 'partner standby');
    keys(r, ['lead', 'leader', 'order', 'stance', 'at', 'mode'], 'partner standby');
    const lead = r.lead === 'mara' || r.lead === 'kian' ? r.lead : fail('Unknown partner standby identity.');
    const leader = r.leader === 'mara' || r.leader === 'kian' ? r.leader : fail('Unknown partner standby leader.');
    if (lead === leader) fail('A partner cannot stand by for themselves.');
    if (r.order !== 'follow' && r.order !== 'hold') fail('Unknown partner standby order.');
    if (r.stance !== 'defensive' && r.stance !== 'passive') fail('Unknown partner standby stance.');
    if (r.mode !== 'stay' && r.mode !== 'come') fail('Unknown partner standby mode.');
    return { lead, leader, order: r.order as PartnerResume['order'], stance: r.stance as PartnerResume['stance'],
      at: number(r.at, 'partner arrival', 0, time + PARTNER_TUNING.cabMaxSeconds + 1), mode: r.mode as PartnerResume['mode'] };
  };
  const p = object(value, 'partnership');
  keys(p, ['version', 'lead', 'leader', 'phase', 'order', 'stance', 'tracked', 'pose', 'safePose', 'stats', 'lastMessage', 'recoveryUntil', 'resume'], 'partnership');
  if (p.version !== 1) fail('Unknown partnership version.');
  if (p.phase !== 'idle' && p.phase !== 'rendezvous' && p.phase !== 'together') fail('Unknown partnership phase.');
  if (p.order !== 'follow' && p.order !== 'hold') fail('Unknown partner order.');
  if (p.stance !== 'defensive' && p.stance !== 'passive') fail('Unknown partner stance.');
  if (typeof p.tracked !== 'boolean') fail('Invalid partner route.');
  if (typeof p.lastMessage !== 'string' || p.lastMessage.length > 180) fail('Invalid partner message.');
  const stats = object(p.stats, 'partner records');
  keys(stats, ['outings', 'togetherSeconds', 'assists', 'revives'], 'partner records');
  const result: PartnerProgress = {
    version: 1, lead: lead(p.lead), leader: lead(p.leader), phase: p.phase as PartnerProgress['phase'],
    order: p.order as PartnerProgress['order'], stance: p.stance as PartnerProgress['stance'], tracked: p.tracked as boolean,
    pose: pose(p.pose, false), safePose: pose(p.safePose, true), lastMessage: p.lastMessage as string, resume: resume(p.resume),
    recoveryUntil: number(p.recoveryUntil, 'partner recovery', 0, time + PARTNER_TUNING.recoverySeconds + 1),
    stats: {
      outings: number(stats.outings, 'partner outings', 0, PARTNER_TUNING.statsLimit, true),
      togetherSeconds: number(stats.togetherSeconds, 'time together', 0, PARTNER_TUNING.secondsLimit),
      assists: number(stats.assists, 'partner assists', 0, PARTNER_TUNING.statsLimit, true),
      revives: number(stats.revives, 'partner rescues', 0, PARTNER_TUNING.statsLimit, true),
    },
  };
  if (result.phase !== 'idle' && (!result.lead || !result.leader || result.lead === result.leader || !result.pose || !result.safePose))
    fail('An active partnership needs two different protagonists and a safe meeting position.');
  if (result.phase === 'rendezvous' && result.pose?.vehicleId) fail('A partner meets on foot.');
  if (result.phase !== 'idle' && result.resume) fail('An active outing cannot also be standing by.');
  return result;
}

/** Records and injuries follow played time; spatial state follows the committed retry point. */
export function savePartner(state: GameState, checkpoint: Checkpoint): PartnerProgress {
  const live = snapshotPartner(state), committed = checkpoint.partner;
  let progress: PartnerProgress;
  if (live.phase === 'idle') progress = live;
  else if (!checkpoint.protagonists || checkpoint.protagonists.active !== live.leader) {
    progress = { version: 1, lead: null, leader: null, phase: 'idle', order: live.order, stance: live.stance,
      tracked: false, pose: null, safePose: null, stats: { ...live.stats }, recoveryUntil: live.recoveryUntil,
      lastMessage: 'Meet up again after the current chapter.' };
  } else {
    const sameOuting = committed?.phase !== 'idle' && committed?.lead === live.lead && committed?.leader === live.leader;
    progress = sameOuting ? structuredClone(committed!) : { ...live, phase: 'rendezvous', order: 'hold', pose: live.safePose && { ...live.safePose } };
    if (sameOuting) progress.phase = live.phase;
    progress.stats = { ...live.stats }; progress.order = live.order; progress.stance = live.stance;
    progress.tracked = live.tracked; progress.recoveryUntil = live.recoveryUntil; progress.lastMessage = live.lastMessage;
    progress.resume = null;
    const health = live.pose?.health;
    if (health !== undefined) {
      if (progress.pose) progress.pose.health = health;
      if (progress.safePose) progress.safePose.health = health;
    }
  }
  // Never attach the inactive lead to the driver's seat. Ending an outing also
  // persists its actual release point instead of reviving an old invitation.
  const inactive = live.lead ?? live.resume?.lead ?? committed?.lead;
  if (inactive && checkpoint.protagonists?.active === state.protagonists.active && inactive !== state.protagonists.active) {
    const footing = progress.phase === 'idle' ? state.protagonists.poses[inactive] : progress.safePose;
    if (footing && !footing.vehicleId) checkpoint.protagonists.poses[inactive] = { ...footing };
    if (state.protagonists.companionRetired) checkpoint.protagonists.companionRetired = true;
  }
  return progress;
}
