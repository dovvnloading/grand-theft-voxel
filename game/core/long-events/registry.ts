import type { GameInput, GameState, Vec2, WorldDefinition } from '../types';
import type {
  LongChapter, LongId, LongMeta, RareCastView, RareDefinition, RareDirectorHooks, RarePropView, RareRecord, RareRun, RareTarget,
} from '../../rare-types';
import type { LongCtx } from './kit';

/**
 * Interruption policy of the current stage:
 * suspend — planning or walking work that can pause safely;
 * withdraw — committed pressure; leaving commits the authored withdrawal;
 * atomic — a short transition that finishes before either is offered.
 */
export type LongPolicy = 'suspend' | 'withdraw' | 'atomic';

/** Read-only presentation context. The run is null for invitations, paused chapters and aftercare. */
export interface LongViewCtx {
  s: GameState; def: RareDefinition; meta: LongMeta; record: RareRecord | undefined;
  run: RareRun | null; chapter: LongChapter; episode: number; origin: Vec2;
  /** True when this view shows a paused chapter rather than a running one. */
  paused: boolean;
}
export interface LongScene {
  phase: string; progress: number; props: RarePropView[]; actors: RareCastView[]; targets: RareTarget[]; pressure?: string;
}
export interface LongHandler {
  /** Creates or re-materializes the chapter's cast and transport. Returns false when the scene is blocked. */
  setup(c: LongCtx, fresh: boolean): boolean;
  step(c: LongCtx, input: GameInput, dt: number): void;
  use(c: LongCtx, target: string): void;
  scene(v: LongViewCtx): LongScene;
  policy(c: LongCtx): LongPolicy;
  /** The specific consequence shown before the player confirms leaving. */
  warning(c: LongCtx): string;
  /**
   * Optional name for where the running chapter stands once it has moved on from its meeting place (a stop on a route,
   * a regroup bay). Without it the director names the chapter's own place, or another chapter's place the scene moved to.
   */
  where?(c: LongCtx): string | undefined;
  /** Commits the authored withdrawal: a terminal closure, or a compromised later chapter. */
  withdraw(c: LongCtx): void;
  /** Optional extra admission requirement (for example, a needed vehicle must exist). */
  eligible?(s: GameState, record: RareRecord | undefined): boolean;
  /** Slot names of named adults whose fates the director tracks for this chapter. */
  cast(c: LongCtx): readonly string[];
  /**
   * Optional free-roam set dressing for discovery, before the story is accepted: deterministic,
   * placed out of sight, never paying, recording a choice or starting a chapter.
   */
  world?(s: GameState, w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void;
}

const handlers = new Map<LongId, LongHandler>();
export function registerLong(id: LongId, handler: LongHandler): void { handlers.set(id, handler); }
export const longHandler = (id: string): LongHandler | undefined => handlers.get(id as LongId);
