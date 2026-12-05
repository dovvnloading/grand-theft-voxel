import type { Vec2 } from './core/types';

/* Shared state shapes for Slack Water (docs/54). This module imports no game logic, so saves,
 * protagonists, the renderer and the interface can read it without import cycles. */

/** The crew's track record. Jobs write to it; later jobs, lines and the ending read from it. */
export interface SlackLedger {
  /** Job 1. 'blamed': the clean swap got Dale killed. 'talked': it went loud and he described Mara. */
  dale: '' | 'blamed' | 'talked';
  /** Job 2. Milo was cut in as crew or paid off as hired help. */
  milo: '' | 'crew' | 'hired';
  /** Job 3. Mara printed her brother's tenancy record, or logged out. */
  block: '' | 'taken' | 'left';
  miloFate: '' | 'alive' | 'drowned' | 'shot';
  iggy: '' | 'whole' | 'maimed';
  cards: '' | 'burned' | 'sold';
  /** Job 6. The man in the container. */
  box: '' | 'freed' | 'left' | 'silenced';
  /** Job 7. Nettie took the round because Milo was already dead. */
  nettieHit: boolean;
  /** Job 8. The job number Mara erased from the file, or 0. */
  erased: number;
  iggyFate: '' | 'carried' | 'finished' | 'hung';
  /** Job 10. What went out through the conduit. */
  carry: '' | 'bearer' | 'ledgers';
  nettieFate: '' | 'alive' | 'drowned';
  /** Job numbers that went loud. */
  loud: number[];
  /** People the crew killed, or let die. */
  dead: number;
  take: number;
}

/** 'idle': waiting for the next gate. 'paged': Nettie is on the wire. 'run': a job is open. 'cool': lying low. */
export type SlackPhase = 'idle' | 'paged' | 'run' | 'cool';

export interface SlackProgress {
  /** Jobs finished, 0 to 10. */
  done: number;
  phase: SlackPhase;
  /** Resume beat of the open job. Only beats marked as save points are ever stored. */
  beat: string;
  /** City time the next page or the end of a wait falls due. */
  readyAt: number;
  ledger: SlackLedger;
  /** Facts about the open job that must survive a checkpoint. */
  marks: string[];
}

export type SlackPropKind = 'phone' | 'bag' | 'body' | 'blood' | 'charge' | 'crawler' | 'box' | 'crate' | 'fire' | 'ring' | 'hung';
export interface SlackProp extends Vec2 { id: string; kind: SlackPropKind; heading?: number; tone?: number; live?: boolean }

export interface SlackMeter { label: string; value: number; tone: 'paper' | 'rose' | 'red' | 'green'; note?: string }

/** A sweeping needle and a window: trunks, splices, seals, charges. */
export interface PickBench {
  kind: 'pick'; title: string; hint: string; needle: number; dir: number; speed: number; center: number; width: number;
  hits: number; need: number; misses: number; allow: number;
  /** 0 to 1: how badly the hand shakes. Holding still (no input) brings it down. */
  shake: number; calm: number; held: boolean; flash: number; result: string;
}
/** Forty pairs on a block. One has voices on it. */
export interface TesterBench {
  kind: 'tester'; title: string; pair: number; target: number; lock: number; heard: string[]; said: number; result: string;
}
export interface TerminalBench {
  kind: 'terminal'; script: string; screen: string[]; input: string; mode: 'idle' | 'dial' | 'user' | 'pass' | 'shell';
  user: string; busy: number; queue: string[];
  /** 0 to 1. The far end notices; at 1 the line drops. */
  trace: number; tracing: boolean; flags: string[]; tries: number; result: string;
}
/** A tethered drain camera. The grid is the pipe: '#' wall, '.' pipe, 'B' the box, 'G' a grate, 'S' start. */
export interface CrawlerBench {
  kind: 'crawler'; title: string; map: string[]; x: number; y: number; face: number; move: number;
  seen: string[]; water: number; rate: number; found: boolean; cut: number; grates: string[];
  /** 'drive' the camera; then 'rope': a person is in the pipe and the player holds the winch. */
  phase: 'drive' | 'rope'; rope: number; depth: number; haul: number; hasBox: boolean; note: string; result: string;
}
/** Charges fired under siren blasts. */
export interface FireBench {
  kind: 'fire'; title: string; total: number; fired: number; heard: number; clock: number; period: number; blast: number;
  shake: number; needle: number; dir: number; held: boolean; flash: number; panic: boolean; result: string;
}
/** A yard crane seen from the cab: columns of boxes, one hook. */
export interface GantryBench {
  kind: 'gantry'; title: string; stacks: string[][]; hook: number; holding: string; travel: number; target: number;
  /** The other half of the job: patience running out while the crane works. */
  stall: number; stallRate: number; view: 'cab' | 'yard'; talk: number; moves: number; held: boolean; result: string;
  /** What the falling bar is, and what holding USE on the second view does. */
  stallLabel: string; yardLabel: string; yardHint: string; goal: string;
}
export type SlackBench = PickBench | TesterBench | TerminalBench | CrawlerBench | FireBench | GantryBench;

export interface SlackState extends SlackProgress {
  /** The beat being played. `beat` is the last save point behind it. */
  now: string;
  /** The ledger as it stood at that save point, for a blown attempt. */
  undo: SlackLedger;
  /** The job facts as they stood at that save point. */
  kept: string[];
  /** A checkpoint is owed for the current save point. */
  owed: boolean;
  /** The open beat is a lie-low: the player is free to switch leads and take other work. */
  resting: boolean;
  beatTime: number;
  entered: boolean;
  bench: SlackBench | null;
  meter: SlackMeter | null;
  /** Runtime scratch for the open beat. */
  vars: Record<string, number>;
  lines: Record<string, boolean>;
  props: SlackProp[];
  /** Mission cars spawned for the open job. */
  cars: string[];
  commandHeld: boolean;
  /** A pending choice the interface shows as E / Q. */
  choice: { e: string; q: string } | null;
}

export const SLACK_ACTOR_PREFIX = 'slack-';
export const SLACK_CAR_PREFIX = 'slack-car-';
export const SLACK_JOBS = 10;

export function freshLedger(): SlackLedger {
  return { dale: '', milo: '', block: '', miloFate: '', iggy: '', cards: '', box: '', nettieHit: false, erased: 0,
    iggyFate: '', carry: '', nettieFate: '', loud: [], dead: 0, take: 0 };
}
