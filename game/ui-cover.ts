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

interface CoverRect { left: number; top: number; right: number; bottom: number }
interface CoverSize { width: number; height: number }
interface CoverPlacement {
  home: HTMLElement;
  next: ChildNode | null;
  fieldConsole: HTMLElement | null;
  panels: HTMLElement[];
  consoleChildren: HTMLElement[];
  obstacles: CoverRect[];
  width: number;
  height: number;
  nextMeasure: number;
  signature: string;
  content: string;
  full?: CoverSize;
  compact?: CoverSize;
  docked: boolean;
  canDock: boolean;
  visible: boolean;
}
const placements = new WeakMap<HTMLElement, CoverPlacement>();

function coverPlacement(refs: Record<string, HTMLElement>, hud: HTMLElement): CoverPlacement {
  let placement = placements.get(hud);
  if (!placement) {
    const fieldConsole = refs['vehicle-cluster'].closest<HTMLElement>('.field-console');
    placement = {
      home: hud.parentElement!, next: hud.nextSibling, fieldConsole,
      // Resolve the small, fixed set of HUD surfaces once. Hidden panels have no
      // collision rectangle; the console's children handle its desktop display:contents.
      panels: Array.from(refs.hud.querySelectorAll<HTMLElement>(
        '.rampage-card, .game-header, .wanted, .objective-panel, .encounter-panel, .map-cluster, .notification, .mission-banner')),
      consoleChildren: fieldConsole ? Array.from(fieldConsole.children).filter((node): node is HTMLElement => node instanceof HTMLElement) : [],
      obstacles: [], width: 0, height: 0, nextMeasure: 0, signature: '', content: '',
      docked: false, canDock: false, visible: false,
    };
    placements.set(hud, placement);
  }
  return placement;
}

function undockCover(hud: HTMLElement, placement: CoverPlacement): void {
  if (!placement.docked) return;
  placement.home.insertBefore(hud, placement.next?.parentNode === placement.home ? placement.next : null);
  placement.docked = false;
  delete hud.dataset.docked;
}

function clearCoverPlacement(hud: HTMLElement): void {
  const placement = placements.get(hud);
  if (!placement) return;
  placement.visible = false;
  undockCover(hud, placement);
}

function visibleRect(node: HTMLElement, origin: DOMRect, width: number, height: number): CoverRect | undefined {
  if (node.hidden) return;
  const rect = node.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(node).visibility === 'hidden') return;
  const result = {
    left: Math.max(0, rect.left - origin.left), top: Math.max(0, rect.top - origin.top),
    right: Math.min(width, rect.right - origin.left), bottom: Math.min(height, rect.bottom - origin.top),
  };
  if (result.right > result.left && result.bottom > result.top) return result;
}

function coverPosition(size: CoverSize, x: number, y: number, placement: CoverPlacement): { x: number; y: number } | undefined {
  const gap = 8, edge = 10;
  const maxX = placement.width - size.width - edge, maxY = placement.height - size.height - edge;
  if (maxX < edge || maxY < edge) return;
  const wantedX = clamp(x - size.width / 2, edge, maxX), wantedY = clamp(y + 23, edge, maxY);
  const clear = (left: number, top: number) => !placement.obstacles.some(rect =>
    left < rect.right + gap && left + size.width > rect.left - gap
    && top < rect.bottom + gap && top + size.height > rect.top - gap);
  if (clear(wantedX, wantedY)) return { x: wantedX, y: wantedY };

  // Obstacle edges describe every available rectangular gap. Prefer the closest
  // clear position to the player's feet instead of jumping to a fixed screen corner.
  const xs = [wantedX, edge, maxX], ys = [wantedY, edge, maxY];
  for (const rect of placement.obstacles) {
    xs.push(clamp(rect.left - size.width - gap, edge, maxX), clamp(rect.right + gap, edge, maxX));
    ys.push(clamp(rect.top - size.height - gap, edge, maxY), clamp(rect.bottom + gap, edge, maxY));
  }
  let best: { x: number; y: number } | undefined, distance = Infinity;
  for (const left of xs) for (const top of ys) {
    const score = (left - wantedX) ** 2 + (top - wantedY) ** 2;
    if (score < distance && clear(left, top)) { best = { x: left, y: top }; distance = score; }
  }
  return best;
}

function positionCover(refs: Record<string, HTMLElement>, hud: HTMLElement, x: number, y: number, content: string): void {
  const placement = coverPlacement(refs, hud), viewport = refs.viewport;
  const width = viewport.clientWidth, height = viewport.clientHeight;
  const signature = `${width}/${height}/${placement.panels.map(panel => `${panel.hidden}/${panel.dataset.phase ?? ''}`).join('/')}`;
  const geometryChanged = signature !== placement.signature || !placement.visible;
  const contentChanged = content !== placement.content;
  placement.visible = true;
  // A docked row stays stable through aiming/reload changes. The mobile console
  // owns its height; Rampage's existing ResizeObserver reserves that exact space.
  if (placement.docked && !geometryChanged) return;
  if (geometryChanged) undockCover(hud, placement);
  const now = performance.now();
  if (geometryChanged || now >= placement.nextMeasure) {
    const origin = viewport.getBoundingClientRect();
    placement.width = width; placement.height = height;
    placement.signature = signature; placement.nextMeasure = now + 150;
    placement.obstacles = [];
    for (const panel of placement.panels) {
      const rect = visibleRect(panel, origin, width, height);
      if (rect) placement.obstacles.push(rect);
    }
    const fieldConsole = placement.fieldConsole;
    const consoleRect = fieldConsole && visibleRect(fieldConsole, origin, width, height);
    placement.canDock = !!fieldConsole && getComputedStyle(fieldConsole).display === 'grid';
    if (consoleRect) placement.obstacles.push(consoleRect);
    else for (const child of placement.consoleChildren) {
      const rect = visibleRect(child, origin, width, height);
      if (rect) placement.obstacles.push(rect);
    }
  }

  if (geometryChanged || contentChanged || !placement.full) {
    hud.dataset.compact = 'false';
    placement.full = { width: hud.offsetWidth, height: hud.offsetHeight };
    placement.compact = undefined;
    placement.content = content;
  }
  let position = coverPosition(placement.full, x, y, placement);
  let compact = false;
  if (!position) {
    compact = true;
    if (!placement.compact) {
      hud.dataset.compact = 'true';
      placement.compact = { width: hud.offsetWidth, height: hud.offsetHeight };
    }
    position = coverPosition(placement.compact, x, y, placement);
  }
  hud.dataset.compact = String(compact);
  if (position) {
    hud.style.transform = `translate(${position.x.toFixed(1)}px, ${position.y.toFixed(1)}px)`;
    return;
  }
  if (placement.canDock && placement.fieldConsole) {
    placement.fieldConsole.prepend(hud);
    placement.docked = true;
    hud.dataset.docked = 'true';
    hud.style.transform = '';
    return;
  }
  // An exceptionally small viewport can have no free pixels between its panels.
  // Keep the live announcement and control feedback without covering another HUD.
  hud.hidden = true;
}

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
  if (!available) { clearCoverPlacement(hud); return; }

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
  if (!point.visible) { hud.hidden = true; clearCoverPlacement(hud); return; }
  positionCover(refs, hud, point.x, point.y, `${status}/${label}/${detail}/${coverKey}`);
}
