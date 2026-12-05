import { CITY_LANDMARKS } from '../city-content';
import { activeProtagonist } from '../protagonists';
import { NIGHT_JOBS, nightSite } from '../night-work';
import { cityCanStart, type CityHooks } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { courtesyBusy, courtesyTalking } from './mission05';
import { clearNightWork, nightPrompt, startNightWork, stepNightWork, useNightWork } from './night-work';
import type { GameInput, GameState, NightProgress, NightState, Vec2, WorldDefinition } from './types';

const streets = NIGHT_JOBS.map(job => ({
  job, position: nightSite(job), landmark: CITY_LANDMARKS.find(site => site.id === job.site)!.name,
}));
const jobById = new Map(streets.map(street => [street.job.id as string, street]));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export function createNightState(seed: number): NightState {
  return { rng: seed >>> 0, cooldown: 1, offer: null, completed: {}, active: null };
}

export function snapshotNight({ rng, cooldown, offer, completed }: NightProgress): NightProgress {
  return { rng, cooldown, offer: offer && { ...offer }, completed: structuredClone(completed) };
}

export function nightAvailable(s: GameState): boolean {
  return activeProtagonist(s) === 'mara' && !s.rare?.active && !s.night.active && !s.city.active && s.recoveryTimer <= 0 && s.player.health > 0 &&
    s.wanted.phase === 'clear' && !courtesyBusy(s) && !courtesyTalking(s) && cityCanStart(s);
}

function roll(night: NightState): number {
  night.rng = (Math.imul(1664525, night.rng) + 1013904223) >>> 0;
  return night.rng / 4294967296;
}

function contact(s: GameState, w: WorldDefinition) {
  if (!s.night.offer || s.player.vehicleId || !nightAvailable(s)) return;
  const street = jobById.get(s.night.offer.id);
  if (street && distance(s.player, street.position) < 3.3 && clearFootSegment(s.player, street.position, w, .14)) return street;
}

export function nightInteractionPrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.night.active) return nightPrompt(s, w);
  const street = contact(s, w);
  return street ? `Step in · ${street.job.title}` : null;
}

function sceneHooks(s: GameState, hooks: CityHooks) {
  return {
    emit: hooks.emit,
    finish(id: string, outcome: string, payout: number) {
      const street = jobById.get(id);
      if (!street || !hooks.reward(`night_pay_${id}`, payout)) return;
      s.night.completed[id] = { outcome, payout };
      s.night.offer = null;
      s.night.cooldown = 18;
      s.stats.completedJobs++;
      hooks.capture();
      hooks.emit('mission', 'night_settled', { ref: id, value: payout, text: `${street.job.title} · ${outcome} · $${payout}` });
    },
    fail(id: string, reason: string) {
      s.night.offer = null;
      s.night.cooldown = 14;
      hooks.capture();
      hooks.emit('mission', 'night_failed', { ref: id, text: reason });
    },
  };
}

export function interactNight(s: GameState, w: WorldDefinition, hooks: CityHooks): boolean {
  if (s.night.active) return useNightWork(s, w, sceneHooks(s, hooks));
  const street = contact(s, w);
  if (!street) return false;
  // The contact and the approach are the retry point. Combat never overwrites it.
  hooks.capture();
  startNightWork(s, street.job.id, w, sceneHooks(s, hooks));
  if (s.night.active) {
    s.night.offer = null;
    hooks.emit('mission', 'night_accepted', { ref: street.job.id, text: street.job.title });
  }
  return true;
}

export function stepNightDirector(s: GameState, input: GameInput, dt: number, w: WorldDefinition, hooks: CityHooks): void {
  const night = s.night;
  if (s.recoveryTimer > 0 || s.player.health <= 0) return;
  if (night.active) {
    if (courtesyBusy(s)) {
      const id = night.active.id;
      clearNightWork(s);
      sceneHooks(s, hooks).fail(id, 'Marr’s crew cut the job short.');
    } else stepNightWork(s, input, dt, w, sceneHooks(s, hooks));
    return;
  }
  night.cooldown = Math.max(0, night.cooldown - dt);
  if (night.cooldown > 0 || !nightAvailable(s)) return;
  night.cooldown = 1;
  if (night.offer) {
    const current = jobById.get(night.offer.id);
    if (current && distance(s.player, current.position) <= 145) return;
    night.offer = null;
  }
  const candidates = streets.filter(({ job, position }) => !night.completed[job.id] && distance(s.player, position) <= 110 &&
    clearFootSegment(position, position, w));
  if (!candidates.length) return;
  // A car can cross a whole district in seconds. Roll often near unfinished work,
  // and retain the selected encounter while its street remains in reach.
  night.cooldown = 2 + roll(night) * 3;
  if (roll(night) > .74) return;
  const street = candidates[Math.floor(roll(night) * candidates.length)];
  night.offer = { id: street.job.id };
  // Discovery is notebook metadata. Keep the existing mission recovery pose until acceptance.
  s.checkpoint.night = snapshotNight(night);
  hooks.emit('mission', 'night_offer', { ref: street.job.id, x: street.position.x, z: street.position.z,
    text: `${street.job.title} · ${street.landmark}` });
}
