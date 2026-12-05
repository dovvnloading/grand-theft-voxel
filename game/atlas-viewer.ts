import './style.css';
import './interface.css';
import './menu-print.css';
import './atlas.css';
import { createGame } from './core/simulation';
import { WORLD } from './world';
import { AtlasController } from './ui-atlas';
import { InputController } from './input';
import { interfaceArt, sign } from './ui-art';

/** Public visitor edition: no campaign loading, engine, simulation or checkpoint writes. */
const root = document.querySelector<HTMLElement>('#app')!;
root.classList.add('atlas-viewer');
root.innerHTML = `<header class="atlas-viewer-header">
  <div><span class="eyebrow">RISING TIDES: SYNDICATE</span><h1>Vesper Survey &amp; Travel</h1></div>
  <a class="atlas-viewer-game">Play Rising Tides <span aria-hidden="true">↗</span></a>
</header>
<section class="atlas-viewer-notice" aria-label="About this atlas">
  <strong>Visitor edition · Browse only</strong>
  <p>Explore public city destinations and preview routes from the opening starting point. Your campaign is not loaded.</p>
  <small>Starting-point routes · Saved places shared with the game</small>
</section>
<main id="map-screen" class="modal map-panel" aria-labelledby="map-title">
  <header class="menu-mast">
    <img class="mast-art" src="${interfaceArt('display/menus/chart.webp')}" alt="">
    <div class="mast-type"><span class="mast-imprint">VESPER BAY / VISITOR EDITION</span><h2 id="map-title">The city is yours to explore.</h2></div>
  </header>
  <div class="full-map-layout">
    <div class="full-map-frame"><canvas id="full-map" width="800" height="700" aria-label="Interactive Vesper Bay visitor atlas"></canvas><span class="map-north">N<br>${sign('heading')}</span></div>
    <aside><h3>A few good addresses.</h3><p>Find shops, restaurants, repair points, local work, public transport and waterfront stops. Select a place to inspect its route, or click open ground to keep your own pin.</p><h3>A visitor’s starting point.</h3><p>Routes begin at the opening car in Vesper Bay. This edition shows the public city at the start of the game; it does not read a campaign or reveal undiscovered encounters. Live navigation and newly opened regions are available while playing.</p><h3>Your travel notebook.</h3><p>Favorites and named pins are kept in this browser and shared with the game. Only places available in the current map appear. Campaign checkpoints are separate.</p></aside>
  </div>
</main>
<p id="atlas-viewer-status" class="atlas-viewer-status" role="status" aria-live="polite"></p>
<div class="map-cluster" hidden></div>`;

const gameUrl = new URL(location.href); gameUrl.searchParams.delete('atlas'); gameUrl.hash = '';
const gameLink = root.querySelector<HTMLAnchorElement>('.atlas-viewer-game')!;
gameLink.href = gameUrl.href;
const status = root.querySelector<HTMLElement>('#atlas-viewer-status')!;
const state = createGame(WORLD, 1998, 1998, 'starter');
const atlas = new AtlasController(root, {
  changed: () => {},
  follow: () => {},
  notify: message => { status.textContent = message; },
}, { browseOnly: true });
root.querySelector('.atlas-records > summary')!.textContent = 'About this visitor atlas';

// Native Tab follows the page's controls; only the canvas takes the arrow keys.
// The controller adapter remains disabled, so it can only issue menu commands.
const input = new InputController();
const lifecycle = new AbortController();
let disposed = false, frameHandle = 0, lastPaint = -Infinity;
const controls = () => [...root.querySelectorAll<HTMLElement>('button,input,select,a[href],summary,[data-atlas-map]')]
  .filter(element => !element.matches(':disabled') && !element.closest('[hidden],[inert]') && element.getClientRects().length > 0);
input.onAtlasInput = (x, y, zoom, center, pin) => atlas.gamepad(x, y, zoom, center, pin);
input.onNavigate = direction => {
  const elements = controls(); if (!elements.length) return;
  root.classList.add('menu-controller');
  const index = elements.indexOf(document.activeElement as HTMLElement), delta = direction === 'up' || direction === 'left' ? -1 : 1;
  const next = index < 0 ? delta < 0 ? elements.length - 1 : 0 : (index + delta + elements.length) % elements.length;
  elements[next].focus({ preventScroll: true }); elements[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
input.onActivate = () => {
  const element = controls().find(element => element === document.activeElement);
  if (!element) { root.querySelector<HTMLInputElement>('.atlas-search input')?.focus(); return; }
  if (element.matches('canvas')) root.querySelector<HTMLButtonElement>('[data-atlas-tool="pin"]')?.click();
  else element.click();
};
const focusGame = () => { gameLink.focus(); gameLink.scrollIntoView({ block: 'nearest' }); };
input.onBack = focusGame;
input.onPause = focusGame;
input.onMap = () => { root.querySelector<HTMLCanvasElement>('#full-map')!.focus(); return true; };
root.addEventListener('pointerdown', () => root.classList.remove('menu-controller'), { signal: lifecycle.signal });

atlas.show(state, []);

function frame(now: number): void {
  if (disposed) return;
  frameHandle = requestAnimationFrame(frame);
  if (document.hidden) return;
  input.sample();
  // A slow redraw also replaces the initial symbol placeholders when the two
  // shared icon sheets arrive. The visitor's game state never advances.
  if (now - lastPaint >= 500) { lastPaint = now; atlas.draw(state, []); }
}
frameHandle = requestAnimationFrame(frame);

function dispose(): void {
  if (disposed) return;
  disposed = true; cancelAnimationFrame(frameHandle); lifecycle.abort(); input.dispose(); atlas.dispose();
}
// A bfcache entry keeps its handlers so browser Back restores a working map.
window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal: lifecycle.signal });
if (import.meta.hot) import.meta.hot.dispose(dispose);
