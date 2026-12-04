import type { GameState } from './core/types';
import { weaponDefinition } from './weapon-catalog';
import { vehicleSpec } from './vehicle-catalog';

type Projection = (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean };
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** One HUD reads the authoritative hand, recoil recovery and seeker in either arsenal. */
export function updateWeaponFeedback(refs: Record<string, HTMLElement>, state: GameState, playing: boolean,
  gamepad: boolean, project: Projection): void {
  const a = state.arsenal, c = state.combat, street = a.equipped !== 'unarmed';
  const weapon = street ? undefined : weaponDefinition(c.equipped);
  const seeker = street ? a.equipped === 'roman-candle' : c.equipped === 'rocket-launcher';
  const lock = street ? a.lock : c.lock, bloom = street ? a.bloom : c.bloom;
  const aiming = street ? a.aimBlend : c.aimBlend;
  const reloading = street ? a.reloadLeft > 0 : c.reloadTimer > 0;
  const reticle = refs['aim-reticle'];
  const ballistic = street || weapon?.mode === 'hitscan' || weapon?.mode === 'projectile' || weapon?.mode === 'beam';
  reticle.classList.toggle('ballistic', !!ballistic);
  reticle.classList.toggle('precision', weapon?.category === 'precision');
  reticle.classList.toggle('seeker', seeker);
  reticle.classList.toggle('reloading', reloading);
  reticle.dataset.lock = lock?.locked ? 'locked' : lock?.occluded ? 'lost' : 'tracking';
  const spread = street ? a.equipped === 'coachlight' ? 7 : 1 : Math.min(7, (weapon?.spread ?? 0) * 35);
  const gap = 4 + spread + (bloom ?? 0) * 11 + (state.player.moving ? 3 : 0) - (aiming ?? 0) * 1.7;
  reticle.style.setProperty('--aim-gap', `${gap.toFixed(2)}px`);

  const readout = refs['aim-readout'], bracket = refs['weapon-lock'];
  if (!readout || !bracket) return;
  const loaded = street && a.equipped !== 'unarmed' ? a.loaded[a.equipped] : weapon ? c.ammo[weapon.id].magazine : 0;
  readout.textContent = reloading ? 'RELOADING' : !loaded ? 'EMPTY' : lock?.locked ? 'LOCKED · FIRE'
    : lock?.occluded ? 'SIGNAL LOST' : lock?.targetId ? `ACQUIRING ${Math.round(lock.progress * 100)}%`
      : (aiming ?? 0) > .15 ? 'SEEKING ENGINE HEAT' : gamepad ? 'HOLD RS ON VEHICLE' : 'HOLD AIM TO LOCK';
  bracket.hidden = !seeker || !playing || !lock?.targetId || reloading || !!state.player.vehicleId
    || state.player.health <= 0 || state.recoveryTimer > 0 || !!state.safehouse.inside;
  if (bracket.hidden) return;
  const point = project(lock.x, lock.z, lock.altitude ?? 1.15);
  bracket.hidden = !point.visible;
  if (!point.visible) return;
  const target = state.vehicles.find(car => car.id === lock.targetId);
  const size = target ? vehicleSpec(target) : { width: 2, length: 4 };
  // Only the last visible center is read when occluded: the HUD never tracks through cover.
  const corner = project(lock.x + size.width * .65, lock.z + size.length * .55, lock.altitude ?? 1.15);
  const width = clamp(Math.abs(corner.x - point.x) * 2 + 14, 32, 100);
  const height = clamp(Math.abs(corner.y - point.y) * 2 + 20, 32, 90);
  bracket.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
  bracket.style.setProperty('--lock-width', `${width.toFixed(1)}px`);
  bracket.style.setProperty('--lock-height', `${height.toFixed(1)}px`);
  bracket.style.setProperty('--lock-scale', String(1.18 - lock.progress * .18));
  bracket.style.setProperty('--lock-progress', String(lock.progress));
  bracket.dataset.state = lock.occluded ? 'lost' : lock.locked ? 'locked' : 'tracking';
  const label = refs['weapon-lock-label'];
  if (label) label.textContent = `${lock.occluded ? 'SIGNAL LOST' : lock.locked ? 'LOCKED' : 'TRACKING'} · ${Math.round(lock.distance)} M`;
}
