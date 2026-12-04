import type { GameState, Vec2 } from './core/types';
import { streetRaceView } from './core/street-racing';
import { STREET_RACES, STREET_RIVALS, streetRaceDefinition } from './street-racing-content';
import type { StreetRaceResult, StreetRaceView } from './street-racing-types';
import './racing.css';

const money = (value: number) => '$' + Math.round(Math.abs(value)).toLocaleString('en-US');
const signedMoney = (value: number) => (value < 0 ? '−' : value > 0 ? '+' : '') + money(value);
export function raceClock(seconds: number): string {
  const hundredths = Math.floor(Math.max(0, seconds) * 100);
  return `${Math.floor(hundredths / 6000)}:${String(Math.floor(hundredths / 100) % 60).padStart(2, '0')}.${String(hundredths % 100).padStart(2, '0')}`;
}
const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const hex = (color: number) => '#' + color.toString(16).padStart(6, '0');
const ordinal = (place: number) => ['—', '1st', '2nd', '3rd', '4th'][place] ?? `${place}th`;
const outcomeTitle = (result: StreetRaceResult) => result.outcome === 'won' ? 'You took the pot.'
  : result.outcome === 'placed' ? `${ordinal(result.place)} across the line.`
    : result.outcome === 'lost' ? 'Next time, drive faster.'
      : result.outcome === 'disqualified' ? 'You are out.'
        : result.outcome === 'interrupted' ? 'The run broke up.' : 'Race retired.';

/** A timing slip and a crew ledger. This view never accepts an entry or advances a race. */
export class RacingUI {
  private readonly abort = new AbortController();
  private readonly touch = window.matchMedia('(pointer: coarse)');
  private readonly hud: HTMLElement;
  private readonly card = document.createElement('aside');
  private readonly countdown = document.createElement('div');
  private readonly announcement = document.createElement('span');
  private readonly pause = document.createElement('section');
  private readonly records = document.createElement('section');
  private readonly refs: Record<string, HTMLElement> = {};
  private lastAnnouncement = '';
  private lastRecord = '';
  private lastRun = '';
  private lastStandings = '';

  constructor(root: HTMLElement, leave: () => void) {
    this.hud = root.querySelector<HTMLElement>('#hud')!;
    this.card.className = 'racing-card'; this.card.hidden = true;
    this.card.setAttribute('aria-labelledby', 'race-title');
    this.card.innerHTML = `<div class="racing-eyebrow"><span id="race-status"></span><i class="racing-checks" aria-hidden="true"></i></div>
      <h2 id="race-title"></h2>
      <div id="race-meet"><p id="race-description" class="racing-description"></p><div class="racing-meta"><span id="race-format"></span><span id="race-length"></span></div>
        <dl class="racing-stakes"><div><dt>ENTRY</dt><dd id="race-entry"></dd></div><div><dt>FIRST</dt><dd id="race-first"></dd></div><div><dt>SECOND</dt><dd id="race-second"></dd></div></dl><p id="race-other-prizes" class="racing-payout-tail"></p>
        <p class="racing-rules">Take every gate in order. Ramming draws payback. Weapons forfeit the pot.</p><p id="race-join-hint" class="racing-instruction"></p></div>
      <div id="race-live" hidden><div class="racing-timing"><div class="racing-position"><span id="race-place"></span><small id="race-field"></small></div><div><div id="race-lap" class="racing-lap"></div><div id="race-time" class="racing-time"></div><span id="race-time-label" class="racing-time-label"></span></div></div>
        <div class="racing-guidance"><strong id="race-turn"></strong><span id="race-gate"></span></div><div id="race-progress" class="racing-course-progress" role="progressbar" aria-label="Race distance completed" aria-valuemin="0" aria-valuemax="100"><i id="race-progress-fill"></i></div>
        <ol id="race-standings" class="racing-rivals" aria-label="Race standings"></ol><p id="race-warning" class="racing-warning" hidden></p></div>
      <div id="race-result" hidden><strong id="race-result-title" class="racing-result-title"></strong><p id="race-result-reason" class="racing-result-reason"></p><dl class="racing-receipt"><div><dt>Finish</dt><dd id="race-result-finish"></dd></div><div><dt>Stake paid</dt><dd id="race-result-entry"></dd></div><div><dt>Cash returned</dt><dd id="race-result-payout"></dd></div><div><dt>Clean bonus</dt><dd id="race-result-bonus"></dd></div><div class="racing-net"><dt>Net result</dt><dd id="race-result-net"></dd></div></dl></div>
      <p id="race-conduct" class="racing-conduct"></p>`;
    this.countdown.className = 'racing-countdown'; this.countdown.hidden = true; this.countdown.setAttribute('aria-hidden', 'true');
    this.countdown.innerHTML = '<strong id="race-countdown-number"></strong><span id="race-countdown-label"></span>';
    this.announcement.className = 'racing-announcement'; this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite'); this.announcement.setAttribute('aria-atomic', 'true');
    this.hud.append(this.card, this.countdown, this.announcement);
    this.pause.className = 'racing-pause'; this.pause.hidden = true; this.pause.setAttribute('aria-label', 'Current street race');
    this.pause.innerHTML = '<strong id="race-pause-title"></strong><p id="race-pause-detail"></p><button id="race-leave" type="button">Retire from race</button><div id="race-leave-confirm" hidden><p id="race-leave-warning"></p><div class="racing-confirm-buttons"><button id="race-leave-yes" type="button">Forfeit entry</button><button id="race-leave-no" type="button">Keep racing</button></div></div>';
    root.querySelector('.shift-links')?.after(this.pause);
    this.records.className = 'racing-record'; this.records.hidden = true;
    this.records.setAttribute('aria-labelledby', 'race-record-heading');
    this.records.innerHTML = '<h3 id="race-record-heading">After hours · Street racing</h3><p id="race-record-summary"></p><p id="race-record-reputation"></p><p id="race-record-result" class="racing-last-result"></p><ol id="race-record-list"></ol>';
    root.querySelector('#night-record-section')?.after(this.records);
    for (const element of [this.card, this.countdown, this.pause, this.records]) element.querySelectorAll<HTMLElement>('[id]').forEach(node => this.refs[node.id] = node);
    this.refs['race-leave'].addEventListener('click', () => {
      this.refs['race-leave-confirm'].hidden = false; this.refs['race-leave'].hidden = true; this.refs['race-leave-no'].focus();
    }, { signal: this.abort.signal });
    this.refs['race-leave-no'].addEventListener('click', () => {
      this.refs['race-leave-confirm'].hidden = true; this.refs['race-leave'].hidden = false; this.refs['race-leave'].focus();
    }, { signal: this.abort.signal });
    this.refs['race-leave-yes'].addEventListener('click', () => { this.refs['race-leave-confirm'].hidden = true; leave(); }, { signal: this.abort.signal });
  }

  update(state: GameState, screen: string, interactionKey = 'E', available = true): void {
    const view = streetRaceView(state), run = view?.run;
    const useKey = interactionKey === 'Y' ? 'Y' : this.touch.matches ? 'USE' : interactionKey;
    const playerCar = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId), at = playerCar ?? state.player;
    const nearby = !!view && Math.hypot(view.definition.meet.x - at.x, view.definition.meet.z - at.z) < 105;
    const visible = !!view && (!!run || nearby) && available && screen === 'game' && !state.safehouse.inside && !state.recoveryTimer;
    this.card.hidden = !visible; this.hud.classList.toggle('has-racing-view', visible);
    this.countdown.hidden = true;
    this.updateRecords(state, screen);
    if (!view || !visible) { this.lastAnnouncement = ''; return; }
    const definition = view.definition, result = run?.result;
    this.card.style.setProperty('--race-ink', hex(definition.accent));
    this.card.dataset.hostility = view.hostility;
    const phase = run?.phase ?? 'meet'; this.card.dataset.phase = phase;
    setText(this.refs['race-title'], definition.title);
    setText(this.refs['race-status'], phase === 'meet' ? 'UNLISTED / NIGHT MEET' : phase === 'countdown' ? 'AFTER HOURS / STARTING GRID' : phase === 'escape' ? 'FORFEIT / CREW ON YOUR TAIL' : phase === 'finished' ? result ? 'AFTER HOURS / RESULT' : 'AFTER HOURS / TIMING' : 'AFTER HOURS / LIVE');
    this.refs['race-meet'].hidden = !!run;
    this.refs['race-live'].hidden = !run || phase === 'finished' && !!result;
    this.refs['race-result'].hidden = !result || phase !== 'finished';
    if (!run) {
      setText(this.refs['race-description'], definition.description);
      setText(this.refs['race-format'], `4 DRIVERS · ${definition.laps} ${definition.laps === 1 ? 'LAP' : 'LAPS'}`);
      const length = definition.route.reduce((sum, p, i, route) => sum + Math.hypot(p.x - route[(i + 1) % route.length].x, p.z - route[(i + 1) % route.length].z), 0) * definition.laps;
      setText(this.refs['race-length'], `${(length / 1000).toFixed(1)} KM`);
      setText(this.refs['race-entry'], money(definition.buyIn));
      setText(this.refs['race-first'], money(definition.purse[0]));
      setText(this.refs['race-second'], money(definition.purse[1]));
      setText(this.refs['race-other-prizes'], `3rd ${money(definition.purse[2])} · 4th ${money(definition.purse[3])} · returns include stake`);
      setText(this.refs['race-join-hint'], view.hostility === 'banned' ? 'The crew will not take your entry right now.'
        : view.meet && view.meet.confirmUntil > state.time ? `Press ${useKey} again to pay ${money(definition.buyIn)} and take the grid.`
          : `Pull up in a working car. Press ${useKey} to hear the terms.`);
    } else if (phase !== 'finished' || !result) this.updateRun(state, view);
    if (result && phase === 'finished') this.updateResult(result);
    setText(this.refs['race-conduct'], phase === 'finished' && result ? `CREW RESPECT ${result.reputationDelta < 0 ? '−' : '+'}${Math.abs(result.reputationDelta)}${result.penalty > 0 ? ` · ${result.penalty.toFixed(0)}s PENALTY` : result.clean ? ' · CLEAN RUN' : ''}`
      : phase === 'escape' ? 'Stay in the car and put distance between you.'
      : view.hostility === 'banned' ? 'CREW STANDING · BARRED'
        : view.hostility === 'hostile' ? 'CREW STANDING · EXPECT PAYBACK'
          : view.hostility === 'warned' ? 'CREW STANDING · WATCH YOUR LINE' : 'CLEAN DRIVING EARNS RESPECT');
    const announce = [definition.id, phase, run?.lap, run?.place, run?.warning, run?.wrongWay, Math.ceil(run?.countdown ?? 0), view.meet && view.meet.confirmUntil > state.time].join('/');
    if (announce !== this.lastAnnouncement) {
      this.lastAnnouncement = announce;
      setText(this.announcement, phase === 'finished' && result ? `${definition.title}. ${outcomeTitle(result)} ${result.reason} Cash returned ${money(result.payout)}.`
        : phase === 'countdown' ? run!.countdown > 3 ? 'Get ready. Hold the starting line.' : `${Math.ceil(run!.countdown)}. Hold the starting line.`
          : run ? `${definition.title}. Position ${view.position} of ${view.total}. Lap ${view.lap} of ${view.laps}. ${run.wrongWay ? 'Wrong way. Turn back. ' : ''}${run.warning ?? ''}`
            : `${definition.title}. Entry ${money(definition.buyIn)}. First place ${money(definition.purse[0])}. ${this.refs['race-join-hint'].textContent}`);
    }
  }

  private updateRun(state: GameState, view: StreetRaceView): void {
    const run = view.run!, definition = view.definition;
    setText(this.refs['race-place'], String(view.position));
    setText(this.refs['race-field'], '/' + view.total);
    setText(this.refs['race-lap'], `LAP ${Math.min(view.lap, view.laps)}/${view.laps}`);
    const provisional = run.phase === 'finished' && !run.result;
    setText(this.refs['race-time'], raceClock(provisional ? (run.playerFinishTime ?? run.elapsed) + run.penalty : run.elapsed));
    setText(this.refs['race-time-label'], provisional ? 'PENALTY ADJUSTED · PROVISIONAL' : run.penalty > 0 ? `+${run.penalty.toFixed(0)}s penalty · elapsed time` : 'ELAPSED TIME');
    const car = state.vehicles.find(vehicle => vehicle.id === run.vehicleId);
    const at: Vec2 = car ?? state.player;
    const target = view.nextGate;
    const distance = target ? Math.round(Math.hypot(target.x - at.x, target.z - at.z)) : 0;
    setText(this.refs['race-gate'], provisional ? `${Math.max(0, Math.ceil((run.playerFinishTime ?? run.elapsed) + run.penalty - run.elapsed))} S TO RESULT` : run.phase === 'escape' ? 'POT FORFEITED' : `GATE ${(run.passed % definition.route.length) + 1}/${definition.route.length} · ${distance} M`);
    let turn = 'Stay on the line';
    if (target) {
      const index = run.gate % definition.route.length;
      const before = definition.route[(index + definition.route.length - 1) % definition.route.length];
      const after = definition.route[(index + 1) % definition.route.length];
      const ix = target.x - before.x, iz = target.z - before.z, ox = after.x - target.x, oz = after.z - target.z;
      const cross = ix * oz - iz * ox;
      const cosine = (ix * ox + iz * oz) / Math.max(1, Math.hypot(ix, iz) * Math.hypot(ox, oz));
      turn = cosine > .75 ? 'Straight through' : cosine < -.5 ? 'Tight turn ahead' : cross > 0 ? 'Right at the gate' : 'Left at the gate';
    }
    setText(this.refs['race-turn'], provisional ? 'Awaiting official time' : run.phase === 'countdown' ? 'Hold the starting line' : run.phase === 'escape' ? 'Lose the crew' : run.wrongWay ? 'Wrong way · turn back' : turn);
    const progress = Math.round(Math.min(1, Math.max(0, view.progress)) * 100);
    this.refs['race-progress-fill'].style.width = progress + '%';
    this.refs['race-progress'].setAttribute('aria-valuenow', String(progress));
    setText(this.refs['race-warning'], run.warning ?? ''); this.refs['race-warning'].hidden = !run.warning;
    const standingsKey = view.standings.map(driver => [driver.id, driver.place, driver.finished, driver.retired, driver.anger >= .68].join(':')).join('/');
    if (standingsKey !== this.lastStandings) {
      this.lastStandings = standingsKey;
      this.refs['race-standings'].replaceChildren(...view.standings.map(driver => {
        const row = document.createElement('li'), name = document.createElement('span'), chip = document.createElement('i'), status = document.createElement('small');
        row.dataset.player = String(driver.player); row.dataset.angry = String(driver.anger >= .68);
        const rival = STREET_RIVALS.find(rival => rival.id === driver.id);
        row.style.setProperty('--driver-ink', driver.player ? '#ecd3a7' : hex(rival?.color ?? 0xaaa6ae));
        chip.setAttribute('aria-hidden', 'true');
        const shortName = driver.name.match(/[“\"]([^”\"]+)/)?.[1] ?? driver.name;
        name.append(chip, document.createTextNode(`${driver.place} · ${driver.player ? 'YOU' : shortName}`));
        row.setAttribute('aria-label', `${driver.name}, position ${driver.place}${driver.retired ? ', retired' : driver.finished ? ', finished' : driver.anger >= .68 ? ', hostile' : ''}`);
        status.textContent = driver.retired ? 'OUT' : driver.finished ? 'FINISHED' : driver.anger >= .68 ? 'HOSTILE' : driver.player ? 'RACING' : 'IN THE RUN';
        row.append(name, status); return row;
      }));
    }
    const starting = run.phase === 'countdown', go = run.phase === 'racing' && run.elapsed < 1.1;
    this.countdown.hidden = !starting && !go;
    if (starting || go) {
      setText(this.refs['race-countdown-number'], starting ? run.countdown > 3 ? 'READY' : String(Math.max(1, Math.ceil(run.countdown))) : 'GO');
      setText(this.refs['race-countdown-label'], starting ? run.countdown > 3 ? 'WAIT FOR THE LIGHTS' : 'HOLD YOUR LINE' : 'MAKE IT COUNT');
    }
  }

  private updateResult(result: StreetRaceResult): void {
    setText(this.refs['race-result-title'], outcomeTitle(result));
    setText(this.refs['race-result-reason'], result.reason);
    setText(this.refs['race-result-finish'], result.place > 0 ? `${ordinal(result.place)} · ${raceClock(result.time)}` : 'DNF');
    setText(this.refs['race-result-entry'], '−' + money(result.buyIn));
    setText(this.refs['race-result-payout'], money(result.payout));
    setText(this.refs['race-result-bonus'], result.cleanBonus > 0 ? `${money(result.cleanBonus)} incl.` : '—');
    setText(this.refs['race-result-net'], signedMoney(result.payout - result.buyIn));
  }

  private updateRecords(state: GameState, screen: string): void {
    const racing = state.racing, run = racing?.active;
    const runKey = run ? run.raceId + '/' + run.serial : '';
    if (runKey !== this.lastRun || screen !== 'pause') this.refs['race-leave-confirm'].hidden = true;
    this.lastRun = runKey;
    this.pause.hidden = !run || run.phase === 'finished';
    const race = run && streetRaceDefinition(run.raceId);
    if (run && race) {
      const escape = run.phase === 'escape';
      setText(this.refs['race-pause-title'], `${race.title} · ${escape ? 'Crew retaliation' : 'Race in progress'}`);
      setText(this.refs['race-pause-detail'], escape ? 'The pot is forfeited. Put distance between your car and the crew.'
        : `Entry paid: ${money(race.buyIn)}. Every gate must be taken in order. Retirement forfeits your entry; damage and crew grudges remain.`);
      this.refs['race-leave'].hidden = escape || !this.refs['race-leave-confirm'].hidden;
      setText(this.refs['race-leave-warning'], `Retire from ${race.title}? Your ${money(race.buyIn)} entry is forfeited. Damage and crew grudges remain.`);
    }
    if (!racing || screen !== 'campaign') return;
    const key = JSON.stringify([racing.known, racing.starts, racing.wins, racing.cleanFinishes, racing.totalEarned, racing.reputation, racing.bannedUntil > racing.eligibleTime, racing.records, racing.lastResult]);
    if (key === this.lastRecord) return;
    this.lastRecord = key;
    this.records.hidden = !racing.known.length && !racing.lastResult;
    setText(this.refs['race-record-summary'], `${racing.starts} starts · ${racing.wins} wins · ${racing.cleanFinishes} clean finishes · ${money(racing.totalEarned)} returned.`);
    const reputation = racing.reputation >= 40 ? 'The crew respects your driving.' : racing.reputation >= 10 ? 'Your name is getting around for the right reasons.'
      : racing.reputation <= -30 ? 'The crew remembers the trouble you brought.' : racing.reputation < 0 ? 'You have some ground to make up with the crew.' : 'Your name is still new on the line.';
    setText(this.refs['race-record-reputation'], racing.bannedUntil > racing.eligibleTime ? 'Barred for now. The crew has not forgotten the trouble.' : reputation);
    this.refs['race-record-result'].hidden = !racing.lastResult;
    if (racing.lastResult) {
      const result = racing.lastResult;
      setText(this.refs['race-record-result'], `${result.title}: ${outcomeTitle(result)} ${result.reason} Cash returned ${money(result.payout)}; net ${signedMoney(result.payout - result.buyIn)}.`);
    }
    this.refs['race-record-list'].replaceChildren(...STREET_RACES.filter(race => racing.known.includes(race.id)).map(race => {
      const record = racing.records[race.id], item = document.createElement('li'), name = document.createElement('strong'), stats = document.createElement('span'), description = document.createElement('p');
      name.textContent = race.title;
      stats.textContent = record ? `${record.starts} starts · ${record.wins} wins${record.bestTime > 0 ? ' · Best ' + raceClock(record.bestTime) : ''}` : 'MEET DISCOVERED';
      description.textContent = `${race.description} Entry ${money(race.buyIn)}; finish payouts ${race.purse.map(money).join(' / ')}. Meets appear after dark and move on.`;
      item.append(name, stats, description); return item;
    }));
  }

  dispose(): void {
    this.abort.abort(); this.card.remove(); this.countdown.remove(); this.announcement.remove(); this.pause.remove(); this.records.remove();
    this.hud.classList.remove('has-racing-view');
  }
}
