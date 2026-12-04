import { activeProtagonist } from './protagonists';
import type { GameState, Vec2 } from './core/types';
import type { Protagonist } from './rare-types';

/** Arcade nutrition follows play time, not the wall clock or real-world dietary advice. */
export interface BodyCondition {
  weightKg: number;
  /** A short-term appetite meter. It never damages the player when empty. */
  fullness: number;
  /** Food energy available for activity; sustained excess is converted gradually. */
  reserve: number;
  /** Remaining simulation seconds; saving or switching characters cannot bypass it. */
  mealCooldown: number;
  mealsEaten: number;
  distanceWalked: number;
}
export type NutritionState = Record<Protagonist, BodyCondition>;
export interface FoodNutrition {
  id: string; name: string; price: number; heal: number; calories: number; fullness: number;
}

export const NUTRITION = {
  baselineKg: { mara: 64, kian: 82 } as const,
  minimumOffsetKg: -6,
  maximumOffsetKg: 30,
  maximumReserve: 6000,
  surplusThreshold: 1800,
  mealCooldown: 6,
  fullnessPerSecond: .12,
  passiveCaloriesPerSecond: .38,
  walkCaloriesPerMetre: .14,
  sprintCaloriesPerMetre: .24,
  danceCaloriesPerSecond: 1.25,
  caloriesPerKg: 900,
  maximumGainPerSecond: 1 / 300,
} as const;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function freshBody(protagonist: Protagonist): BodyCondition {
  return { weightKg: NUTRITION.baselineKg[protagonist], fullness: 0, reserve: 650,
    mealCooldown: 0, mealsEaten: 0, distanceWalked: 0 };
}
export function freshNutrition(): NutritionState {
  return { mara: freshBody('mara'), kian: freshBody('kian') };
}
export function snapshotNutrition(nutrition: NutritionState): NutritionState {
  return { mara: { ...nutrition.mara }, kian: { ...nutrition.kian } };
}
/** Render-only fixtures and older in-memory states have the same original silhouette. */
export function getNutrition(state: GameState, protagonist = activeProtagonist(state)): BodyCondition {
  return state.nutrition?.[protagonist] ?? freshBody(protagonist);
}
export function bodyCondition(body: BodyCondition, protagonist: Protagonist = 'mara'): string {
  const difference = body.weightKg - NUTRITION.baselineKg[protagonist];
  return difference < -3 ? 'Lean' : difference < 6 ? 'Regular' : difference < 15 ? 'Broad' : 'Heavy';
}
export function fullnessLabel(body: BodyCondition): string {
  return body.fullness < 20 ? 'Light' : body.fullness < 55 ? 'Satisfied' : body.fullness < 85 ? 'Full' : 'Very full';
}
export function weightTrend(body: BodyCondition): 'Gaining' | 'Steady' | 'Losing' {
  return body.reserve > NUTRITION.surplusThreshold + .01 ? 'Gaining' : body.reserve <= .01 ? 'Losing' : 'Steady';
}
/** Shape changes width/depth only; height, reach, collision and mission timing stay stable. */
export function bodyShape(state: GameState, protagonist = activeProtagonist(state)): number {
  const difference = getNutrition(state, protagonist).weightKg - NUTRITION.baselineKg[protagonist];
  return clamp(difference / (difference < 0 ? -NUTRITION.minimumOffsetKg : 20), -1, 1);
}
export function nutritionReadout(state: GameState) {
  const protagonist = activeProtagonist(state), body = getNutrition(state, protagonist);
  const atFloor = body.weightKg <= NUTRITION.baselineKg[protagonist] + NUTRITION.minimumOffsetKg + .001;
  const atCeiling = body.weightKg >= NUTRITION.baselineKg[protagonist] + NUTRITION.maximumOffsetKg - .001;
  const trend = weightTrend(body);
  return { weightKg: body.weightKg, baselineKg: NUTRITION.baselineKg[protagonist],
    condition: bodyCondition(body, protagonist), fullness: body.fullness, fullnessLabel: fullnessLabel(body),
    trend: atFloor && trend === 'Losing' || atCeiling && trend === 'Gaining' ? 'Steady' as const : trend,
    shape: bodyShape(state, protagonist), mealCooldown: body.mealCooldown,
    mealsEaten: body.mealsEaten, distanceWalked: body.distanceWalked };
}

function validFood(food: FoodNutrition): boolean {
  return !!food && typeof food.id === 'string' && typeof food.name === 'string'
    && Number.isFinite(food.price) && food.price >= 0 && Number.isFinite(food.heal) && food.heal >= 0
    && Number.isFinite(food.calories) && food.calories >= 0 && food.calories <= NUTRITION.maximumReserve
    && Number.isFinite(food.fullness) && food.fullness >= 0 && food.fullness <= 100;
}
export function nutritionPurchaseReason(state: GameState, food: FoodNutrition): string | null {
  if (!validFood(food)) return 'This item is unavailable.';
  const body = getNutrition(state);
  if (body.mealCooldown > .001) return 'Enjoy your order first. Take a moment in the room before ordering again.';
  if (body.fullness + food.fullness > 100 + .001)
    return 'Too full for this portion. Choose something lighter or come back after exploring.';
  return null;
}
/** Called at the counter's transaction boundary, alongside the cash and health receipt. */
export function consumeFood(state: GameState, food: FoodNutrition): boolean {
  if (nutritionPurchaseReason(state, food)) return false;
  state.nutrition ??= freshNutrition();
  const body = getNutrition(state);
  body.fullness = clamp(body.fullness + food.fullness, 0, 100);
  body.reserve = clamp(body.reserve + food.calories, 0, NUTRITION.maximumReserve);
  body.mealCooldown = NUTRITION.mealCooldown;
  if (food.calories > 0) body.mealsEaten = Math.min(1_000_000, body.mealsEaten + 1);
  return true;
}

export interface NutritionFrame extends Vec2 {
  time: number;
  protagonist: Protagonist;
  surface: string;
  onFoot: boolean;
  living: boolean;
}
/** Coordinate spaces are sampled separately so doors, rides and teleports are not exercise. */
export function nutritionFrame(state: GameState): NutritionFrame {
  const position = state.lottery?.vacation.trip ?? state.venue ?? state.safehouse.inside ?? state.player;
  return { x: position.x, z: position.z, time: state.time, protagonist: activeProtagonist(state),
    surface: state.lottery?.vacation.trip ? 'vacation' : state.venue ? `venue:${state.venue.venueId}` : state.safehouse.inside ? `home:${state.safehouse.inside.room}` : 'street',
    onFoot: !state.player.vehicleId && !state.county.ride,
    living: state.player.health > 0 && state.recoveryTimer <= 0 };
}
/** One bounded update after resolved movement, including every early-return interior path. */
export function stepNutrition(state: GameState, dt: number, before: NutritionFrame): void {
  if (!Number.isFinite(dt) || dt <= 0 || !before.living || state.player.health <= 0 || state.recoveryTimer > 0
    || activeProtagonist(state) !== before.protagonist) return;
  dt = Math.min(dt, .05);
  state.nutrition ??= freshNutrition();
  const body = getNutrition(state, before.protagonist), after = nutritionFrame(state);
  const displacement = Math.hypot(after.x - before.x, after.z - before.z);
  // The fastest ordinary foot action is a 13 m/s dodge. Larger jumps are scene changes.
  const traveled = before.onFoot && after.onFoot && before.surface === after.surface && state.player.moving
    && displacement <= 14 * dt + .02 ? displacement : 0;
  const dancing = state.venue?.activity === 'dance' && before.surface === after.surface;
  const calories = NUTRITION.passiveCaloriesPerSecond * dt
    + traveled * (state.player.sprinting ? NUTRITION.sprintCaloriesPerMetre : NUTRITION.walkCaloriesPerMetre)
    + (dancing ? NUTRITION.danceCaloriesPerSecond * dt : 0);
  const deficit = Math.max(0, calories - body.reserve);
  body.reserve = Math.max(0, body.reserve - calories);
  const gain = Math.min(Math.max(0, body.reserve - NUTRITION.surplusThreshold) / NUTRITION.caloriesPerKg,
    NUTRITION.maximumGainPerSecond * dt);
  body.reserve = Math.max(0, body.reserve - gain * NUTRITION.caloriesPerKg);
  const baseline = NUTRITION.baselineKg[before.protagonist];
  body.weightKg = clamp(body.weightKg + gain - deficit / NUTRITION.caloriesPerKg,
    baseline + NUTRITION.minimumOffsetKg, baseline + NUTRITION.maximumOffsetKg);
  body.fullness = Math.max(0, body.fullness - NUTRITION.fullnessPerSecond * dt);
  body.mealCooldown = Math.max(0, body.mealCooldown - dt);
  body.distanceWalked = Math.min(1e9, body.distanceWalked + traveled);
}
