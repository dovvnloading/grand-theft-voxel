import type { GameEvent, Vec2 } from './core/types';

/** Authored dialogue is text-first. Stable IDs are the future voice asset keys. */
export interface IndustrialCue {
  id: string;
  speaker: string;
  text: string;
  direction: string;
  trigger: string;
}
export interface IndustrialTarget extends Vec2 { id: string; label: string }
export interface IndustrialCast extends Vec2 {
  id: string;
  name: string;
  behavior: 'local' | 'quick' | 'bruiser';
  hp: number;
  color: number;
}
export interface IndustrialLoad {
  id: string;
  label: string;
  from: Vec2;
  to: Vec2;
  width?: number;
  depth?: number;
  weight?: number;
}
export interface IndustrialChoice extends IndustrialTarget {
  outcome: string;
  payout?: number;
  cues?: readonly string[];
}
interface IndustrialStageBase {
  id: string;
  title: string;
  detail: string;
  cues?: readonly string[];
  completeCues?: readonly string[];
  cast?: readonly IndustrialCast[];
}
export type IndustrialStage = IndustrialStageBase & (
  | { action: 'inspect' | 'use'; targets: readonly IndustrialTarget[]; seconds?: number }
  | { action: 'crane'; siteId: string; loads: readonly IndustrialLoad[] }
  | { action: 'carry'; cargo: { id: string; label: string; from: Vec2; to: Vec2 } }
  | { action: 'fight'; cast: readonly IndustrialCast[] }
  | { action: 'escort'; escort: string; destination: IndustrialTarget; cast: readonly IndustrialCast[] }
  | { action: 'choice'; choices: readonly IndustrialChoice[] }
);
export interface IndustrialMission {
  id: string;
  title: string;
  siteId: string;
  contact: string;
  summary: string;
  requires?: readonly string[];
  repeatable?: boolean;
  payout: number;
  briefing: readonly string[];
  completion: readonly string[];
  failure: readonly string[];
  stages: readonly IndustrialStage[];
}
export interface IndustrialResult {
  runs: number;
  bestCondition: number;
  lastPayout: number;
  outcome: string;
}
/** A checkpoint resumes at the current stage's setup, never half a suspended lift. */
export interface IndustrialAssignment { id: string; stage: number; condition: number }
export interface IndustrialProgress {
  version: 1;
  completed: Record<string, IndustrialResult>;
  totalEarned: number;
  tracked: string | null;
  active: IndustrialAssignment | null;
}
export interface IndustrialCargoState extends Vec2 {
  id: string;
  label: string;
  height: number;
  attached: boolean;
  condition: number;
  width?: number;
  depth?: number;
}
export interface IndustrialCraneState extends Vec2 {
  siteId: string;
  /** Absolute hook height; the cargo's height is its bottom above the apron. */
  height: number;
  swayX: number;
  swayZ: number;
  velocityX: number;
  velocityZ: number;
  swayVelocityX: number;
  swayVelocityZ: number;
  operating: boolean;
  cargo: IndustrialCargoState;
  loadIndex: number;
  totalLoads: number;
  grounded: number;
  fallSpeed: number;
}
export interface IndustrialRun extends IndustrialAssignment {
  stageTime: number;
  used: string[];
  work: number;
  working: string | null;
  crane: IndustrialCraneState | null;
  cargo: Vec2 | null;
  carrying: boolean;
  lastHealth: number;
  warningTime: number;
  controlInteractHeld: boolean;
  barks: string[];
  witnessHealth: number | null;
  /** The staged condition is the safe restart baseline for this challenge. */
  stageCondition: number;
}
export interface IndustrialState extends Omit<IndustrialProgress, 'active'> { active: IndustrialRun | null }
export interface IndustrialHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  reward(id: string, amount: number): boolean;
}
export interface IndustrialView {
  id: string;
  title: string;
  stage: string;
  detail: string;
  progress: number;
  targets: (IndustrialTarget & { status: 'target' | 'spent' | 'choice' })[];
  props: (IndustrialTarget & { kind: 'crate' | 'evidence' | 'body' | 'control' | 'marker'; active: boolean; height?: number })[];
  crane: IndustrialCraneState | null;
  pressure?: string;
}
