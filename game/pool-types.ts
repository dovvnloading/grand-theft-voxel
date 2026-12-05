/** Shared shapes for the Union Taproom eight-ball table. Table frame: metres, x along the length, y across. */
export type PoolSide = 'player' | 'opponent';
export type PoolGroup = 'solids' | 'stripes';
export type PoolRegularId = 'clive' | 'irene' | 'teo' | 'lou';
export const POOL_REGULAR_IDS: readonly PoolRegularId[] = ['clive', 'irene', 'teo', 'lou'];

export interface PoolBall {
  /** 0 is the cue ball; 1–7 solids, 8 the eight, 9–15 stripes. */
  n: number;
  x: number; y: number;
  vx: number; vy: number;
  /** Angular velocity, rad/s, in the table frame (z up). */
  wx: number; wy: number; wz: number;
  on: boolean;
  /** Pocket index once the ball has dropped, otherwise -1. */
  pocket: number;
  /** Simulation time of the drop, for the falling animation. */
  droppedAt: number;
  /** Presentation-only orientation quaternion, advanced from the simulated spin. */
  qx: number; qy: number; qz: number; qw: number;
}

export type PoolContact =
  | { kind: 'ball'; a: number; b: number; speed: number; x: number; y: number }
  | { kind: 'cushion'; ball: number; speed: number; x: number; y: number; jaw: boolean }
  | { kind: 'pocket'; ball: number; pocket: number; speed: number; x: number; y: number };

export interface PoolShotLog {
  isBreak: boolean;
  /** The shooter's legal first contacts before the stroke, and whether they were on the eight. */
  targets: number[];
  onEight: boolean;
  firstContact: number | null;
  /** Any ball reached a cushion after the cue ball's first contact. */
  cushionAfterContact: boolean;
  /** Distinct object balls that touched a cushion; the break needs four or a pot. */
  cushionBalls: number[];
  pocketed: { ball: number; pocket: number }[];
  called: number | null;
}

export interface PoolRules { open: boolean; groups: Record<PoolSide, PoolGroup | null> }

export interface PoolVerdict {
  foul: string | null;
  continues: boolean;
  assign?: PoolGroup;
  winner?: PoolSide;
  reason?: string;
  respotEight?: boolean;
  rerack?: boolean;
  ballInHand?: boolean;
  summary: string;
}

/** Union Taproom keeps the only playable table. */
export const POOL_VENUE_ID = 'union-taproom';

/** Cue tip offset in ball radii: spinX is English (right positive), spinY follow (positive) or draw (negative). */
export interface PoolStroke { angle: number; power: number; spinX: number; spinY: number }
/** What the shooter meant to do; only presentation and table talk read it. */
export type PoolIntent = 'player' | 'break' | 'pot' | 'bank' | 'safety' | 'kick';
/** Everything the table accepts from the panel, the player's controls and the opponent's planner. */
export type PoolCommand =
  | { kind: 'start'; opponent: PoolRegularId | null; stake: number }
  | { kind: 'rematch'; offer?: boolean }
  | { kind: 'place'; side: PoolSide; x: number; y: number }
  | { kind: 'shoot'; side: PoolSide; stroke: PoolStroke; called: number | null; intent?: PoolIntent }
  | { kind: 'concede' }
  | { kind: 'leave' };
export interface PoolImpact { serial: number; kind: 'ball' | 'cushion' | 'jaw' | 'pocket' | 'cue'; speed: number; x: number; y: number; at: number }

/** What the client wants drawn this frame. The match itself is read from the simulation. */
export interface PoolPresentation {
  /** Who has the table. Everyone else waits by the walls. */
  shooter: PoolSide | null;
  /** The shooter is down on the shot, rather than standing where they are. */
  down: boolean;
  /** Cue direction in the table frame. */
  angle: number;
  /** Cue tip distance behind the cue ball's surface, table metres. Negative is follow-through. */
  gap: number;
  /** Where the tip meets the ball, in ball radii. */
  spinX: number; spinY: number;
  /** The player's guide: 0 off, 1 short, 2 full. Null hides it. */
  guide: 0 | 1 | 2 | null;
  /** Ball in hand: the spot the player wants, and whether it is legal. */
  placing: { x: number; y: number; legal: boolean; zone: 'kitchen' | 'table' } | null;
  /** Pocket markers for calling the eight. */
  pockets: { show: boolean; called: number | null; hover: number | null };
  /** Balls the player may hit first. */
  targets: readonly number[];
  /** Where the cue ball stood when the stroke began; the cue and stance stay there through the follow-through. */
  anchor: { x: number; y: number } | null;
}
export interface PoolLine { serial: number; speaker: string; text: string; at: number }

export interface PoolMatch {
  /** Null is a solo practice rack. */
  opponent: PoolRegularId | null;
  stake: number;
  /** Irene has her own cue out and is playing her real game. */
  serious: boolean;
  seed: number;
  rng: number;
  /** Racks started this session, from 1. */
  rack: number;
  breaker: PoolSide;
  turn: PoolSide;
  phase: 'aim' | 'rolling' | 'over';
  /** Ball in hand. The kitchen applies to the break. */
  inHand: 'kitchen' | 'table' | null;
  /** Match clock in seconds. It advances with the simulation and stops while the game is paused. */
  clock: number;
  /** Ball physics time. It trails the clock by less than one substep while the balls roll. */
  physics: number;
  phaseAt: number;
  rules: PoolRules;
  balls: PoolBall[];
  isBreak: boolean;
  log: PoolShotLog | null;
  shots: number;
  stroke: (PoolStroke & { side: PoolSide; at: number; intent: PoolIntent }) | null;
  called: number | null;
  verdict: string;
  verdictSerial: number;
  /** The last verdict was a foul. */
  foul: boolean;
  result: { winner: PoolSide; reason: string; amount: number } | null;
  line: PoolLine | null;
  lineSerial: number;
  lastLineAt: number;
  /** Lines waiting for their moment, already resolved to text. */
  pending: { speaker: string; text: string; at: number }[];
  /** Rotation through each line set, and one-per-rack remarks. */
  barks: Record<string, number>;
  impacts: PoolImpact[];
  impactSerial: number;
  session: { racks: number; won: number; net: number };
  /** A counter-offer for the next rack, shown on the result card. */
  offer: { stake: number; serious: boolean; text: string } | null;
  /** Object balls pocketed in the current practice rack. */
  practicePots: number;
  /** Where the player stood at the cue rack; stepping away returns them there. */
  origin: { x: number; z: number; heading: number };
}
