import './style.css';
import './interface.css';
import './menu-print.css';
import './save-archive.css';
import { ArchiveController } from './archive-controller';
import { activateArchive, selectArchiveCampaign } from './save-archive';
import { getCurrentArchivePrefix } from './storage';
import { saveArchivePanel } from './ui-save-archive';
import { InputController } from './input';
import { WORLD } from './world';

/** Save recovery must remain available when WebGL or the audio engine cannot
 * initialize. This entry point never creates or steps a game. */
const root = document.querySelector<HTMLElement>('#app')!;
root.classList.add('archive-standalone');
root.innerHTML = saveArchivePanel;
const panel = root.querySelector<HTMLElement>('#save-archive-screen')!;
panel.hidden = false;
const target = new URL(location.href);
target.search = ''; target.hash = '';
const leave = () => location.assign(target.href);
const archive = new ArchiveController(root, {
  storage: () => localStorage, world: WORLD, context: () => 'standalone',
  sourcePrefix: () => getCurrentArchivePrefix(localStorage, WORLD),
  saveReason: () => null,
  prepareCheckpoint: () => {}, prepareSwitch: () => {},
  load: (bundle, expectedSelection) => {
    activateArchive(localStorage, WORLD, bundle, expectedSelection);
    leave();
  },
  resume: (prefix, expectedSelection) => {
    selectArchiveCampaign(localStorage, WORLD, prefix, expectedSelection);
    leave();
  },
  close: leave,
});

const controls = () => [...panel.querySelectorAll<HTMLElement>('button,input,select,a[href],[data-scroll-panel]')]
  .filter(element => !element.matches(':disabled') && !element.closest('[hidden],[inert]') && element.tabIndex >= 0 && element.getClientRects().length > 0);
const input = new InputController();
const lifecycle = new AbortController();
input.enabled = false;
root.addEventListener('pointerdown', () => root.classList.remove('menu-controller'), { signal: lifecycle.signal });
window.addEventListener('keydown', () => root.classList.remove('menu-controller'), { signal: lifecycle.signal });
input.onPause = input.onBack = () => { if (!archive.cancel()) leave(); };
input.onNavigate = direction => {
  root.classList.add('menu-controller');
  const items = controls();
  if (!items.length) return;
  const selected = document.activeElement as HTMLElement | null;
  const change = direction === 'left' || direction === 'up' ? -1 : 1;
  if (selected instanceof HTMLSelectElement && (direction === 'left' || direction === 'right')) {
    selected.selectedIndex = Math.max(0, Math.min(selected.options.length - 1, selected.selectedIndex + change));
    selected.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (selected?.hasAttribute('data-scroll-panel') && (direction === 'up' || direction === 'down')) {
    const maximum = selected.scrollHeight - selected.clientHeight;
    if (change < 0 && selected.scrollTop > 0 || change > 0 && selected.scrollTop < maximum - 1) {
      selected.scrollTop = Math.max(0, Math.min(maximum, selected.scrollTop + change * 90));
      return;
    }
  }
  const index = selected ? items.indexOf(selected) : -1;
  const next = items[index < 0 ? change < 0 ? items.length - 1 : 0 : (index + change + items.length) % items.length];
  next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' });
};
input.onActivate = () => {
  root.classList.add('menu-controller');
  const items = controls();
  const selected = items.find(element => element === document.activeElement) ?? items[0];
  if (selected instanceof HTMLSelectElement) {
    selected.selectedIndex = (selected.selectedIndex + 1) % selected.options.length;
    selected.dispatchEvent(new Event('input', { bubbles: true }));
  } else selected?.click();
};
archive.open();
requestAnimationFrame(() => controls()[0]?.focus({ preventScroll: true }));
let frame = 0, disposed = false;
const poll = () => {
  if (disposed) return;
  // Only controller navigation; no renderer, audio or simulation is started.
  if (!document.hidden) input.sample();
  frame = requestAnimationFrame(poll);
};
frame = requestAnimationFrame(poll);
const dispose = () => {
  disposed = true; cancelAnimationFrame(frame); archive.dispose(); input.dispose(); lifecycle.abort();
};
window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, { signal: lifecycle.signal });
window.addEventListener('pageshow', event => {
  if (!event.persisted || disposed) return;
  // Loading closes the view before navigation. Back must reopen it and read the
  // newly selected Continue even when the browser restores this document intact.
  archive.open();
  requestAnimationFrame(() => controls()[0]?.focus({ preventScroll: true }));
}, { signal: lifecycle.signal });
if (import.meta.hot) import.meta.hot.dispose(dispose);
