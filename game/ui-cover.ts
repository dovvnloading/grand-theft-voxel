import type { GameState } from './core/types';
import { keyLabel, type Bindings } from './input';

type Projection = (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean };

export const coverHud = `
 <div id="cover-guidance" class="cover-guidance" data-state="available" hidden>
  <div class="cover-heading"><span class="cover-emblem" aria-hidden="true"><i></i><b></b></span><strong id="cover-label">TAKE COVER</strong><kbd id="cover-key">C</kbd></div>
  <span id="cover-detail" class="cover-detail">Hold beside solid cover</span>
  <span class="cover-exposure" aria-hidden="true"><i id="cover-exposure-fill"></i></span>
 </div>
 <span id="cover-announcement" class="cover-announcement" role="status" aria-live="polite" aria-atomic="true"></span>
`;

const announcements = new WeakMap<HTMLElement, { attached: boolean; blocked: boolean; time: number }>();
let coarsePointer: MediaQueryList | undefined;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Reads simulation-owned cover. The HUD never invents a usable face or firing lane. */
export function updateCoverUI(refs: Record<string, HTMLElement>, state: GameState, playing: boolean,
  bindings: Bindings, gamepad: boolean, project: Projection): void {
  const hud = refs['cover-guidance'], announcement = refs['cover-announcement'];
  const cover = state.foot.cover, candidate = state.foot.coverCandidate;
  const available = playing && !state.player.vehicleId && !state.player.swimming && !state.rail?.ride
    && !state.safehouse.inside && !state.venue && !state.lottery.vacation.trip
    && state.player.health > 0 && state.recoveryTimer <= 0 && !!(cover || candidate);
  hud.hidden = !available;
  const touchButton = refs['touch-cover'];
  touchButton?.classList.toggle('active', playing && !!cover);
  refs['aim-reticle'].classList.toggle('cover-blocked', playing && !!cover?.blocked);

  const previous = announcements.get(hud);
  const attached = available && !!cover, blocked = attached && !!cover?.blocked;
  if (playing && (previous?.attached !== attached || previous?.blocked !== blocked)
    && (state.time < (previous?.time ?? 0) || state.time - (previous?.time ?? -10) > .65)) {
    announcement.textContent = blocked ? 'Firing line blocked. Move along cover to a clear edge.'
      : attached ? 'In cover. Aim or fire to peek; release the cover control to leave.'
        : previous?.attached ? 'Left cover.' : '';
    announcements.set(hud, { attached, blocked, time: state.time });
  }
  if (!available) return;

  coarsePointer ??= typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : undefined;
  const touch = !gamepad && !!coarsePointer?.matches;
  const coverKey = gamepad ? 'LT' : touch ? 'COVER' : keyLabel(bindings.sneak);
  const aimKey = gamepad ? 'RS' : touch ? 'Aim' : 'RMB';
  const reloading = state.combat.reloadTimer > 0 || state.arsenal.reloadLeft > 0;
  const exposure = cover ? clamp(cover.exposure, 0, 1) : 0;
  const status = !cover ? 'available' : cover.blocked ? 'blocked' : exposure > .12 ? 'exposed' : 'secured';
  const label = !cover ? 'TAKE COVER' : cover.blocked ? 'NO FIRING LINE' : exposure > .12 ? 'EXPOSED' : 'IN COVER';
  const detail = !cover ? candidate?.surface.kind === 'vehicle' ? 'Hold · stationary vehicle' : 'Hold · solid cover'
    : reloading ? 'Reloading · staying low'
      : cover.blocked ? cover.low ? 'Slide along cover to clear the shot' : 'Slide to a corner to clear the shot'
        : exposure > .12 ? 'Release aim and fire to tuck in'
          : cover.low ? `${aimKey} / fire to rise · release ${coverKey} to leave`
            : `Slide to a corner · ${aimKey} / fire to peek`;
  hud.dataset.state = status;
  hud.dataset.low = String(!!cover?.low);
  hud.dataset.input = gamepad ? 'controller' : touch ? 'touch' : 'keyboard';
  if (refs['cover-label'].textContent !== label) refs['cover-label'].textContent = label;
  if (refs['cover-detail'].textContent !== detail) refs['cover-detail'].textContent = detail;
  if (refs['cover-key'].textContent !== coverKey) refs['cover-key'].textContent = coverKey;
  refs['cover-exposure-fill'].style.transform = `scaleX(${exposure})`;
  const accessibleLabel = `${label}. ${detail}. ${coverKey} cover control.`;
  if (hud.getAttribute('aria-label') !== accessibleLabel) hud.setAttribute('aria-label', accessibleLabel);

  const point = project(state.player.x, state.player.z, .18);
  if (!point.visible) { hud.hidden = true; return; }
  // Keep the instrument close to the feet and out of the aiming lane. Screen
  // limits leave room for touch controls and prevent text clipping at an edge.
  const width = refs.viewport.clientWidth, height = refs.viewport.clientHeight;
  const half = Math.min(134, Math.max(84, width / 2 - 12));
  const bottom = touch ? 156 : 78;
  const x = clamp(point.x, half + 8, Math.max(half + 8, width - half - 8));
  const y = clamp(point.y + 23, 92, Math.max(92, height - bottom));
  hud.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
}
