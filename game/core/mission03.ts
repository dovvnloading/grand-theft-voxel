import { M03_ENCOUNTER, M03_MISSION } from '../m03-content';
import { clearRouteSegment } from '../navigation';
import { recruitWorker, spawnM03Actors } from './actors';
import type { GameEvent, GameState, Vec2, WorldDefinition } from './types';

export interface Mission03Hooks {
  checkpoint(): void;
  rewardOnce(id: string, amount: number): boolean;
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
}
export interface Mission03Interaction {
  action: 'm03_accept' | 'm03_recruit' | 'm03_finish' | 'blocked'; prompt: string;
}
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const workerFor = (s: GameState) => s.peds.find(actor => actor.id === 'm03-worker');
const nearbyThreat = (s: GameState, p: Vec2, range: number) => s.peds.some(actor => actor.role === 'guard'
  && actor.health > 0 && ['chase', 'windup'].includes(actor.mode) && distance(actor, p) < range);
const outsideYard = (p: Vec2, margin = 1.5) => {
  const b = M03_ENCOUNTER.bounds;
  return p.x < b.minX - margin || p.x > b.maxX + margin || p.z < b.minZ - margin || p.z > b.maxZ + margin;
};

/** Physical handoffs never substitute a nearby car or remote objective flag. */
export function mission03Interaction(s: GameState, w: WorldDefinition): Mission03Interaction | null {
  if (!s.mission.completed || !s.campaign.m02Complete || s.recoveryTimer > 0 || s.player.vehicleId) return null;
  const c = s.campaign, p = s.player, worker = workerFor(s);
  let action: Mission03Interaction | null = null;
  if (c.stage === 'm03_offer' && distance(p, M03_ENCOUNTER.contact) < 5
    && clearRouteSegment(p, M03_ENCOUNTER.contact, w, .35)) {
    action = { action: 'm03_accept', prompt: 'Meet Inez · Everybody Eats' };
  } else if (c.stage === 'm03_reach_worker' && worker && worker.health > 0 && worker.mode === 'waiting'
    && distance(p, worker) < 3.2 && clearRouteSegment(p, worker, w, .35)) {
    action = nearbyThreat(s, worker, 5)
      ? { action: 'blocked', prompt: 'Create some space from the guards first' }
      : { action: 'm03_recruit', prompt: 'Get Kian out · ask him to follow' };
  } else if (c.stage === 'm03_return' && worker && worker.health > 0 && worker.mode !== 'riding'
    && worker.mode !== 'downed' && distance(p, M03_ENCOUNTER.contact) < 6
    && distance(worker, p) < 6 && distance(worker, M03_ENCOUNTER.delivery) < 14
    && clearRouteSegment(p, worker, w, .35) && clearRouteSegment(p, M03_ENCOUNTER.contact, w, .35)) {
    action = { action: 'm03_finish', prompt: 'Bring Kian to Inez · collect $400' };
  }
  if (!action) return null;
  if (s.sideJob.active) return { action: 'blocked', prompt: 'Finish the current freight delivery first' };
  if (s.wanted.phase !== 'clear') return { action: 'blocked', prompt: 'Lose the tail before meeting Inez' };
  return action;
}

export function interactMission03(s: GameState, w: WorldDefinition, hooks: Mission03Hooks): boolean {
  const interaction = mission03Interaction(s, w);
  if (!interaction) return false;
  const c = s.campaign;
  if (interaction.action === 'blocked') { hooks.emit('mission', 'm03_blocked', { text: interaction.prompt }); return true; }
  if (interaction.action === 'm03_accept') {
    c.stage = 'm03_reach_worker'; spawnM03Actors(s); hooks.checkpoint(); hooks.emit('mission', 'm03_started');
  } else if (interaction.action === 'm03_recruit') {
    recruitWorker(s); c.workerRecruited = true; c.stage = 'm03_escort'; hooks.checkpoint(); hooks.emit('mission', 'm03_worker_recruited');
  } else {
    const worker = workerFor(s)!;
    worker.mode = 'safe'; worker.vehicleId = null; worker.moving = false; worker.path = []; worker.pathIndex = 0;
    c.workerSafe = true; c.m03Complete = true; c.yardProtected = true; c.stage = 'complete';
    if (hooks.rewardOnce('m03_pay', M03_MISSION.reward)) c.breakwaterTrust += M03_MISSION.trust;
    c.lastPayout = M03_MISSION.reward; s.stats.completedJobs++;
    hooks.checkpoint(); hooks.emit('mission', 'm03_worker_safe'); hooks.emit('mission', 'm03_completed', { value: M03_MISSION.reward });
  }
  return true;
}

/** Called after actor movement. Guards and companion movement remain actor-owned. */
export function updateMission03(s: GameState, _dt: number, _w: WorldDefinition, hooks: Mission03Hooks): void {
  const c = s.campaign, worker = workerFor(s);
  if (!['m03_reach_worker', 'm03_escort', 'm03_return'].includes(c.stage) || s.recoveryTimer > 0 || !worker || worker.health <= 0) return;
  const savedPose = s.checkpoint.playerPose;
  // Save arrival once, outside the compound, so retries do not repeat the drive.
  if (c.stage === 'm03_reach_worker' && c.m03Approach === null && !s.player.vehicleId
    && savedPose && distance(savedPose, M03_ENCOUNTER.contact) < 35 && outsideYard(s.player)
    && Math.min(distance(s.player, M03_ENCOUNTER.entry), distance(s.player, M03_ENCOUNTER.quietExit)) < 18) {
    hooks.checkpoint(); hooks.emit('mission', 'm03_arrived', { text: 'Extraction checkpoint. Find Kian inside the service yard.' });
  }
  if (c.stage === 'm03_escort' && c.workerRecruited && outsideYard(worker)
    && distance(worker, s.player) < 18 && !nearbyThreat(s, worker, 7)) {
    if (c.m03Approach === null) { c.m03Approach = 'quiet'; hooks.emit('mission', 'm03_quiet_exit'); }
    c.stage = 'm03_return'; hooks.checkpoint();
    hooks.emit('mission', 'm03_extracted', { text: 'Kian is clear. Find a ride or walk him back to Mercer.' });
  }
  const savedWorker = s.checkpoint.peds?.find(actor => actor.id === worker.id);
  if (worker.mode === 'riding' && (savedWorker?.mode !== 'riding' || savedWorker.vehicleId !== worker.vehicleId)) hooks.checkpoint();
  else if (c.stage === 'm03_return' && savedWorker?.mode === 'riding' && worker.mode === 'following'
    && !s.player.vehicleId && s.wanted.phase === 'clear' && s.player.health > 0) {
    hooks.checkpoint();
    hooks.emit('mission', 'm03_arrived', { text: distance(worker, M03_ENCOUNTER.delivery) < 25
      ? 'Mercer checkpoint. Bring Kian to Inez on foot.' : 'Transport checkpoint. Kian is out and following you.' });
  }
}
