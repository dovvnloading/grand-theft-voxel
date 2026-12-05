import { sign } from './ui-art';
import { holdupStatus } from './core/holdups';
import type { GameState } from './core/types';
import { WORLD } from './world';

const labels = {
  ready: 'CASH COUNTER', starting: 'DEMANDING CASH', collecting: 'POLICE CALLED',
  escape: 'POLICE RESPONSE', cooldown: 'TILL UNAVAILABLE', blocked: 'CASH COUNTER',
};

export const holdupHud = `<aside id="holdup-hud" class="holdup-hud" aria-label="Cash counter" hidden>
  <div class="holdup-eyebrow"><span class="till-readout">${sign('till')}<span id="holdup-state" role="status" aria-live="polite"></span></span><span id="holdup-time"></span></div>
  <div class="holdup-heading"><strong id="holdup-title"></strong><b id="holdup-amount"></b></div>
  <p id="holdup-detail"></p>
  <div id="holdup-progress" class="holdup-progress" role="progressbar" aria-label="Cash collection" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i id="holdup-fill"></i></div>
  <div id="holdup-controls" class="holdup-controls"><span><kbd id="holdup-key">Q</kbd><span id="holdup-control-label"> HOLD TO DEMAND CASH</span></span><button id="touch-holdup" data-drive="holdup" aria-label="Hold to demand the register cash">HOLD UP</button></div>
</aside>`;

/** Keep the warning readable after a demand, including when collection is cancelled. */
export function updateHoldupUI(refs: Record<string, HTMLElement>, state: GameState, playing: boolean, key: string): void {
  const status = playing ? holdupStatus(state, WORLD) : null;
  const card = refs['holdup-hud'];
  card.hidden = !status;
  if (!status) return;
  const active = status.phase === 'starting' || status.phase === 'collecting';
  card.dataset.phase = status.phase;
  card.classList.toggle('is-alarm', status.phase === 'collecting' || status.phase === 'escape');
  const label = labels[status.phase];
  if (refs['holdup-state'].textContent !== label) refs['holdup-state'].textContent = label;
  refs['holdup-title'].textContent = status.title;
  const pendingCash = state.holdups.pending?.cashTaken ?? 0;
  refs['holdup-amount'].textContent = status.phase === 'escape'
    ? pendingCash > 0 ? `$${pendingCash} AT RISK` : 'REPORTED'
    : `$${status.payout}`;
  refs['holdup-time'].textContent = active ? `${status.secondsLeft.toFixed(1)} s`
    : status.phase === 'cooldown' && status.secondsLeft > 0 ? `${Math.ceil(status.secondsLeft)} s` : '';
  refs['holdup-detail'].textContent = status.reason ?? (status.phase === 'ready'
    ? `${status.staff} is at the till. A demand will bring a police response.`
    : status.phase === 'starting' ? 'Keep holding to demand the cash. Release or move to stop.'
    : status.phase === 'collecting' ? 'The call is out. Keep holding for the cash; release or move to abandon it.'
    : status.phase === 'escape' ? state.venue
      ? 'Leave through the south door. Police are responding outside.'
      : 'Break the pursuit to secure the take. Arrest or recovery forfeits it.'
    : 'This counter is unavailable.');
  refs['holdup-progress'].hidden = !active;
  const percent = Math.max(0, Math.min(100, Math.round(status.progress * 100)));
  refs['holdup-progress'].setAttribute('aria-valuenow', String(percent));
  refs['holdup-fill'].style.width = `${percent}%`;
  refs['holdup-controls'].hidden = !status.canHold && !active;
  refs['holdup-key'].textContent = key;
  refs['holdup-control-label'].textContent = active ? ' KEEP HOLDING · MOVE TO CANCEL' : ' HOLD TO DEMAND CASH';
  refs['touch-holdup'].textContent = active ? 'KEEP HOLDING' : 'HOLD UP';
}
