import type { GameState, Vec2 } from './core/types';

/** Tactical equipment belongs to one live pursuit, never to a saved vehicle. */
export interface ContainmentSpike {
  /** Exact endpoints of the full strip; its live end follows extension. */
  a: Vec2; b: Vec2;
  active: boolean;
  extension: number;
}

export interface ContainmentBlock {
  id: string;
  phase: 'forming' | 'holding' | 'withdrawing';
  position: Vec2;
  /** The observed direction of travel. Right is (cos(heading), sin(heading)). */
  heading: number;
  roadWidth: number;
  roadName: string;
  vehicleIds: string[];
  spike: ContainmentSpike | null;
  /** The reserved gap is on this side of the observed direction of travel. */
  bypassSide: 1 | -1;
  bypassWidth: number;
  createdAt: number;
  armedAt: number;
  expiresAt: number;
  noticeUntil: number;
  withdrawAt?: number;
  /** A player crossing is announced once; unrelated traffic is still vulnerable. */
  playerHit: boolean;
}

export interface PoliceContainmentState {
  serial: number;
  nextPlanAt: number;
  eligibleTime: number;
  blocks: ContainmentBlock[];
}

export const CONTAINMENT = Object.freeze({
  minimumTier: 3,
  spikeTier: 4,
  minimumRoadWidth: 11.5,
  minimumGap: 3.3,
  stripWidth: .26,
  deploymentSeconds: 2.4,
  withdrawalSeconds: 1.4,
  lifetimeSeconds: 40,
  cooldownSeconds: 26,
  observationMaxAge: 2.5,
  minimumDistance: 104,
  maximumDistance: 184,
});

export function createPoliceContainment(): PoliceContainmentState {
  return { serial: 0, nextPlanAt: 0, eligibleTime: 0, blocks: [] };
}

/** Presentation reads the same segment as the contact solver. */
export function containmentStripEnd(spike: ContainmentSpike): Vec2 {
  const fraction = Math.max(0, Math.min(1, spike.extension));
  return { x: spike.a.x + (spike.b.x - spike.a.x) * fraction,
    z: spike.a.z + (spike.b.z - spike.a.z) * fraction };
}

export function containmentLocalPoint(block: ContainmentBlock, side: number, along = 0): Vec2 {
  return { x: block.position.x + Math.cos(block.heading) * side + Math.sin(block.heading) * along,
    z: block.position.z + Math.sin(block.heading) * side - Math.cos(block.heading) * along };
}

/** All lines are announced on deployment. No hidden block is exposed by this helper. */
export function nearestVisibleContainment(s: GameState, maximumDistance = 280): ContainmentBlock | undefined {
  return s.containment?.blocks.filter(block => block.phase !== 'withdrawing'
    && Math.hypot(block.position.x - s.player.x, block.position.z - s.player.z) <= maximumDistance)
    .sort((a, b) => Math.hypot(a.position.x - s.player.x, a.position.z - s.player.z)
      - Math.hypot(b.position.x - s.player.x, b.position.z - s.player.z))[0];
}
