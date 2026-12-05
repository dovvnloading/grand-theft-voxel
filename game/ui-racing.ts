import { setSign, sign, type Sign } from './ui-art';
import type { GameState, Vec2 } from './core/types';
import { streetRacePrompt, streetRaceView } from './core/street-racing';
import { STREET_RACES, streetRaceDefinition } from './street-racing-content';
import type { StreetRaceResult, StreetRaceView } from './street-racing-types';
import { WORLD } from './world';
import './racing.css';

const money = (value: number) => '$' + Math.round(Math.abs(value)).toLocaleString('en-US');
const signedMoney = (value: number) => (value < 0 ? '−' : value > 0 ? '+' : '') + money(value);
export function raceClock(seconds: number): string {
  const hundredths = Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0) * 100);
  return `${Math.floor(hundredths / 6000)}:${String(Math.floor(hundredths / 100) % 60).padStart(2, '0')}.${String(hundredths % 100).padStart(2, '0')}`;
}
const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const ordinal = (place: number) => ['—', '1st', '2nd', '3rd', '4th'][place] ?? `${place}th`;
const placedResult = (result: StreetRaceResult | null | undefined): boolean => !!result && ['won', 'placed', 'lost'].includes(result.outcome);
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
  private readonly urgentAnnouncement = document.createElement('span');
  private readonly pause = document.createElement('section');
  private readonly records = document.createElement('section');
  private readonly refs: Record<string, HTMLElement> = {};
  private lastAnnouncement = '';
  private lastImportantAnnouncement = '';
  private lastAnnouncementAt = -Infinity;
  private lastRecord = '';
  private lastRun = '';
  private lastStandings = '';

  constructor(root: HTMLElement, leave: () => void) {
    this.hud = root.querySelector<HTMLElement>('#hud')!;
    this.card.className = 'racing-card'; this.card.hidden = true;
    this.card.setAttribute('aria-labelledby', 'race-title');
    this.card.innerHTML = `<div class="racing-eyebrow"><span id="race-status"></span>${sign('flag', 'racing-flag')}</div>
      <h2 id="race-title"></h2>
      <div id="race-meet"><p id="race-description" class="racing-description"></p><div class="racing-meta"><span id="race-format"></span><span id="race-length"></span></div>
        <dl class="racing-stakes"><div><dt>ENTRY</dt><dd id="race-entry"></dd></div><div><dt>FIRST</dt><dd id="race-first"></dd></div><div><dt>SECOND</dt><dd id="race-second"></dd></div></dl><p id="race-other-prizes" class="racing-payout-tail"></p>
        <p class="racing-rules">Every gate in order. Cuts and ramming add time or forfeit entry. Weapons end the race. Rivals retaliate.</p><p id="race-join-hint" class="racing-instruction"></p></div>
      <div id="race-live" hidden><div class="racing-timing"><div class="racing-position"><span id="race-place"></span><small id="race-field"></small></div><div><div id="race-lap" class="racing-lap"></div><div id="race-time" class="racing-time"></div><span id="race-time-label" class="racing-time-label"></span></div></div>
        <div class="racing-guidance"><span class="racing-turn"><span id="race-guide-mark" aria-hidden="true"></span><strong id="race-turn"></strong></span><span id="race-gate"></span></div><div id="race-progress" class="racing-course-progress" role="progressbar" aria-label="Race distance completed" aria-valuemin="0" aria-valuemax="100"><i id="race-progress-fill"></i></div>
        <p id="race-warning" class="racing-warning" hidden></p><ol id="race-standings" class="racing-rivals" aria-label="Race standings"></ol></div>
      <div id="race-escape" hidden><strong class="racing-escape-title">Get clear of the crew.</strong><p id="race-escape-detail" class="racing-result-reason"></p><p id="race-escape-threats" class="racing-instruction"></p><p class="racing-rules">Put distance between you and the rivals. Any police pursuit continues separately.</p></div>
      <div id="race-result" hidden><strong id="race-result-title" class="racing-result-title"></strong><p id="race-result-reason" class="racing-result-reason"></p><dl class="racing-receipt"><div><dt>Finish</dt><dd id="race-result-finish"></dd></div><div><dt>Stake paid</dt><dd id="race-result-entry"></dd></div><div><dt>Cash returned</dt><dd id="race-result-payout"></dd></div><div><dt>Clean bonus</dt><dd id="race-result-bonus"></dd></div><div class="racing-net"><dt>Net result</dt><dd id="race-result-net"></dd></div></dl></div>
      <p id="race-conduct" class="racing-conduct"></p>`;
    this.countdown.className = 'racing-countdown'; this.countdown.hidden = true; this.countdown.setAttribute('aria-hidden', 'true');
    this.countdown.innerHTML = `${sign('race-grid')}<strong id="race-countdown-number"></strong><span id="race-countdown-label"></span>`;
    this.announcement.className = 'racing-announcement'; this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite'); this.announcement.setAttribute('aria-atomic', 'true');
    this.urgentAnnouncement.className = 'racing-announcement'; this.urgentAnnouncement.setAttribute('role', 'alert');
    this.urgentAnnouncement.setAttribute('aria-live', 'assertive'); this.urgentAnnouncement.setAttribute('aria-atomic', 'true');
    this.hud.append(this.card, this.countdown, this.announcement, this.urgentAnnouncement);
    this.pause.className = 'racing-pause'; this.pause.hidden = true; this.pause.setAttribute('aria-label', 'Current street race');
    this.pause.innerHTML = `<header>${sign('race-time')}<strong id="race-pause-title"></strong></header><p id="race-pause-detail"></p><button id="race-leave" type="button" aria-controls="race-leave-confirm" aria-expanded="false">${sign('incident-exit')} Retire from race</button><div id="race-leave-confirm" hidden><p id="race-leave-warning"></p><div class="racing-confirm-buttons"><button id="race-leave-yes" type="button">${sign('pool-stake')}<span id="race-forfeit-label">Forfeit entry</span></button><button id="race-leave-no" type="button">${sign('flag')} Keep racing</button></div></div>`;
    root.querySelector('.shift-links')?.after(this.pause);
    this.records.className = 'racing-record'; this.records.hidden = true;
    this.records.setAttribute('aria-labelledby', 'race-record-heading');
    this.records.innerHTML = `<h3 id="race-record-heading">${sign('race-podium')} After hours · Street racing</h3><p id="race-record-summary"></p><p id="race-record-reputation"></p><p id="race-record-result" class="racing-last-result"></p><ol id="race-record-list"></ol>`;
    root.querySelector('#night-record-section')?.after(this.records);
    for (const element of [this.card, this.countdown, this.pause, this.records]) element.querySelectorAll<HTMLElement>('[id]').forEach(node => this.refs[node.id] = node);
    this.refs['race-leave'].addEventListener('click', () => {
      this.refs['race-leave-confirm'].hidden = false; this.refs['race-leave'].hidden = true; this.refs['race-leave'].setAttribute('aria-expanded', 'true'); this.refs['race-leave-no'].focus();
    }, { signal: this.abort.signal });
    this.refs['race-leave-no'].addEventListener('click', () => {
      this.refs['race-leave-confirm'].hidden = true; this.refs['race-leave'].hidden = false; this.refs['race-leave'].setAttribute('aria-expanded', 'false'); this.refs['race-leave'].focus();
    }, { signal: this.abort.signal });
    this.refs['race-leave-yes'].addEventListener('click', () => { this.refs['race-leave-confirm'].hidden = true; leave(); }, { signal: this.abort.signal });
  }

  update(state: GameState, screen: string, interactionKey = 'E', available = true): void {
    const view = streetRaceView(state), run = view?.run;
    const useKey = interactionKey === 'Y' ? 'Y' : this.touch.matches ? 'USE' : interactionKey;
    const playerCar = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId), at = playerCar ?? state.player;
    const meetDistance = view ? Math.hypot(view.definition.meet.x - at.x, view.definition.meet.z - at.z) : Infinity;
    const nearby = meetDistance < 105;
    const visible = !!view && (!!run || nearby) && available && screen === 'game' && !state.safehouse.inside && !state.recoveryTimer;
    this.card.hidden = !visible; this.hud.classList.toggle('has-racing-view', visible);
    this.countdown.hidden = true;
    this.updateRecords(state, screen);
    if (!view || !visible) {
      this.lastAnnouncement = ''; this.lastImportantAnnouncement = '';
      setText(this.announcement, ''); setText(this.urgentAnnouncement, ''); return;
    }
    const definition = view.definition, result = run?.result;
    this.card.dataset.hostility = view.hostility;
    const phase = run?.phase ?? 'meet'; this.card.dataset.phase = phase;
    setText(this.refs['race-title'], definition.title);
    const afterFinish = !!run?.violence && placedResult(result);
    setText(this.refs['race-status'], phase === 'meet' ? 'UNLISTED / NIGHT MEET' : phase === 'countdown' ? 'AFTER HOURS / STARTING GRID' : phase === 'escape' ? afterFinish ? 'AFTER THE FINISH / RETALIATION' : 'RACE OVER / CREW RETALIATION' : phase === 'finished' ? result ? 'AFTER HOURS / RESULT' : 'AFTER HOURS / TIMING' : 'AFTER HOURS / LIVE');
    this.refs['race-meet'].hidden = !!run;
    this.refs['race-live'].hidden = !run || phase === 'escape' || phase === 'finished' && !!result;
    this.refs['race-escape'].hidden = phase !== 'escape';
    this.refs['race-result'].hidden = !result || phase !== 'finished';
    let entryPrompt = '';
    if (!run) {
      setText(this.refs['race-description'], definition.description);
      setText(this.refs['race-format'], `4 DRIVERS · ${definition.laps} ${definition.laps === 1 ? 'LAP' : 'LAPS'}`);
      const length = definition.route.reduce((sum, p, i, route) => sum + Math.hypot(p.x - route[(i + 1) % route.length].x, p.z - route[(i + 1) % route.length].z), 0) * definition.laps;
      setText(this.refs['race-length'], `${(length / 1000).toFixed(1)} KM`);
      setText(this.refs['race-entry'], money(definition.buyIn));
      setText(this.refs['race-first'], money(definition.purse[0]));
      setText(this.refs['race-second'], money(definition.purse[1]));
      setText(this.refs['race-other-prizes'], `3rd ${money(definition.purse[2])} · 4th ${money(definition.purse[3])} · returns include stake`);
      // Use the same eligibility text as the actual interaction. An expired
      // confirmation, moving car or distant approach must never promise entry.
      entryPrompt = streetRacePrompt(state, WORLD) ?? '';
      setText(this.refs['race-join-hint'], view.hostility === 'banned' ? 'The crew will not take your entry right now.'
        : entryPrompt.startsWith('Confirm entry') ? `Press ${useKey} again to pay ${money(definition.buyIn)}. Leaving forfeits your stake.`
          : entryPrompt.startsWith('Hear the stakes') ? `Press ${useKey} to hear the terms. No entry is charged yet.`
            : entryPrompt || (meetDistance > 34 ? `Pull alongside the grid · ${Math.round(meetDistance)} m away.` : 'Pull alongside the waiting cars and wait for the interaction prompt.'));
    } else if (phase === 'escape') {
      setText(this.refs['race-escape-detail'], afterFinish ? `Your race result stands: ${money(result!.payout)} returned. The violence after the finish brought a crew ban and police response.`
        : result?.reason ?? run.warning ?? 'The crew has called off the race. Your paid entry stays in the pot.');
      const nearbyRivals = run.rivals.filter(rival => {
        const car = state.vehicles.find(vehicle => vehicle.id === rival.vehicleId);
        return !rival.retired && rival.anger > .65 && !!car && car.health > 0 && Math.hypot(car.x - at.x, car.z - at.z) < 55;
      }).length;
      setText(this.refs['race-escape-threats'], `${nearbyRivals} hostile ${nearbyRivals === 1 ? 'car' : 'cars'} nearby${state.wanted.phase !== 'clear' ? ' · police heat active' : ''}`);
    } else if (phase !== 'finished' || !result) this.updateRun(state, view);
    if (result && phase === 'finished') this.updateResult(result, afterFinish);
    setText(this.refs['race-conduct'], afterFinish ? 'AFTER THE FINISH · VIOLENCE REPORTED · CREW BAN'
      : phase === 'finished' && result ? `CREW RESPECT ${result.reputationDelta < 0 ? '−' : '+'}${Math.abs(result.reputationDelta)}${result.penalty > 0 ? ` · ${result.penalty.toFixed(0)}s PENALTY` : result.clean ? ' · CLEAN RUN' : ''}`
      : phase === 'escape' ? view.hostility === 'banned' ? 'CREW STANDING · BARRED' : 'THE CREW REMEMBERS HOW YOU DRIVE'
      : view.hostility === 'banned' ? 'CREW STANDING · BARRED'
        : view.hostility === 'hostile' ? 'CREW STANDING · EXPECT PAYBACK'
          : view.hostility === 'warned' ? 'CREW STANDING · WATCH YOUR LINE' : 'CLEAN DRIVING EARNS RESPECT');
    this.announce(state, view, entryPrompt, afterFinish);
  }

  private updateRun(state: GameState, view: StreetRaceView): void {
    const run = view.run!, definition = view.definition;
    setText(this.refs['race-place'], String(view.position));
    this.refs['race-place'].setAttribute('aria-label', `Position ${view.position} of ${view.total}`);
    setText(this.refs['race-field'], '/' + view.total);
    setText(this.refs['race-lap'], `LAP ${Math.min(view.lap, view.laps)}/${view.laps}`);
    const provisional = run.phase === 'finished' && !run.result;
    setText(this.refs['race-time'], raceClock(provisional ? (run.playerFinishTime ?? run.elapsed) + run.penalty : run.elapsed));
    setText(this.refs['race-time-label'], provisional ? 'PENALTY ADJUSTED · PROVISIONAL' : run.penalty > 0 ? `+${run.penalty.toFixed(0)}s penalty · elapsed time` : 'ELAPSED TIME');
    const car = state.vehicles.find(vehicle => vehicle.id === run.vehicleId);
    const returning = (run.phase === 'racing' || run.phase === 'countdown') && state.player.vehicleId !== run.vehicleId;
    const at: Vec2 = car ?? state.player;
    const target = view.nextGate;
    const distance = target ? Math.round(Math.hypot(target.x - at.x, target.z - at.z)) : 0;
    const lastGate = run.passed === definition.route.length * definition.laps - 1;
    setText(this.refs['race-gate'], returning ? `${Math.max(0, Math.ceil(10 - run.leaveTime))} S LEFT · ${Math.round(Math.hypot(at.x - state.player.x, at.z - state.player.z))} M`
      : provisional ? `UP TO ${Math.max(0, Math.ceil((run.playerFinishTime ?? run.elapsed) + run.penalty - run.elapsed))} S TO RESULT`
        : `${lastGate ? 'FINISH' : `GATE ${(run.passed % definition.route.length) + 1}/${definition.route.length}`} · ${distance} M`);
    let turn = 'Stay on the line';
    let turnSign: Sign = 'race-gate';
    let turnRight = false;
    if (target) {
      const index = run.gate % definition.route.length;
      const before = definition.route[(index + definition.route.length - 1) % definition.route.length];
      const after = definition.route[(index + 1) % definition.route.length];
      const ix = target.x - before.x, iz = target.z - before.z, ox = after.x - target.x, oz = after.z - target.z;
      const cross = ix * oz - iz * ox;
      const cosine = (ix * ox + iz * oz) / Math.max(1, Math.hypot(ix, iz) * Math.hypot(ox, oz));
      turnRight = cross > 0;
      turnSign = cosine > .75 ? 'continue-straight' : cosine < -.5 ? 'turn-around' : 'turn-left';
      turn = cosine > .75 ? 'Straight through' : cosine < -.5 ? 'Tight turn ahead' : cross > 0 ? 'Right at the gate' : 'Left at the gate';
    }
    const guideSign = returning ? 'car' : provisional ? 'race-time' : run.phase === 'countdown' ? 'race-grid' : run.wrongWay ? 'turn-around' : lastGate ? 'arrival' : turnSign;
    const guideMark = this.refs['race-guide-mark'];
    setSign(guideMark, guideSign);
    guideMark.classList.toggle('mirror-sign', guideSign === 'turn-left' && turnRight);
    setText(this.refs['race-turn'], returning ? 'Return to your entered car' : provisional ? 'Awaiting official time' : run.phase === 'countdown' ? 'Hold the starting line' : run.wrongWay ? 'Wrong way · turn back' : lastGate ? 'Finish through the line' : turn);
    const progress = Math.round(Math.min(1, Math.max(0, view.progress)) * 100);
    this.refs['race-progress-fill'].style.width = progress + '%';
    this.refs['race-progress'].setAttribute('aria-valuenow', String(progress));
    const timeLeft = Math.max(0, Math.ceil(definition.timeLimit - run.elapsed)), progressLeft = Math.max(0, Math.ceil(60 - run.elapsed + run.lastProgressAt));
    const deadline = run.phase === 'racing' && !returning ? timeLeft <= 30 ? `${timeLeft}s before the timing crew closes.`
      : progressLeft <= 15 ? `Take the next gate within ${progressLeft}s to avoid retirement.` : '' : '';
    const warning = returning ? 'Stay within 25 m of your entered car. Leaving it forfeits your stake.' : [run.warning, deadline].filter(Boolean).join(' ');
    setText(this.refs['race-warning'], warning); this.refs['race-warning'].hidden = !warning;
    this.refs['race-warning'].dataset.urgent = String(returning || !!deadline || run.wrongWay);
    const standingsKey = view.standings.map(driver => [driver.id, driver.place, driver.finished, driver.retired, driver.anger >= .68].join(':')).join('/');
    if (standingsKey !== this.lastStandings) {
      this.lastStandings = standingsKey;
      this.refs['race-standings'].replaceChildren(...view.standings.map(driver => {
        const row = document.createElement('li'), name = document.createElement('span'), chip = document.createElement('i'), status = document.createElement('small');
        row.dataset.player = String(driver.player); row.dataset.angry = String(driver.anger >= .68);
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
      setText(this.refs['race-countdown-label'], returning ? 'RETURN TO YOUR ENTERED CAR' : starting ? run.countdown > 3 ? 'WAIT FOR THE LIGHTS' : 'HOLD YOUR LINE' : 'MAKE IT COUNT');
    }
  }

  private announce(state: GameState, view: StreetRaceView, entryPrompt: string, afterFinish: boolean): void {
    const { definition, run, result } = view, phase = run?.phase ?? 'meet';
    const returning = !!run && (phase === 'countdown' || phase === 'racing') && state.player.vehicleId !== run.vehicleId;
    const timeLeft = run ? definition.timeLimit - run.elapsed : Infinity;
    const progressLeft = run ? 60 - run.elapsed + run.lastProgressAt : Infinity;
    // Result arrival and safety instructions are immediate. Position-only
    // changes are limited so a close pack cannot flood the live region.
    const deadline = phase === 'racing' ? timeLeft <= 30 ? `time:${Math.ceil(timeLeft / 10)}` : progressLeft <= 15 ? `progress:${Math.ceil(progressLeft / 5)}` : '' : '';
    const important = [definition.id, phase, run?.passed, run?.lap, run?.warning, run?.wrongWay, view.hostility,
      returning ? Math.ceil((10 - run!.leaveTime) / 3) : '', Math.min(4, Math.ceil(run?.countdown ?? 0)), deadline,
      result && [result.outcome, result.place, result.payout, result.reason].join(':'), afterFinish, entryPrompt].join('/');
    const key = important + '/' + view.position;
    if (key === this.lastAnnouncement || important === this.lastImportantAnnouncement && state.time < this.lastAnnouncementAt + 2.5) return;
    this.lastAnnouncement = key; this.lastImportantAnnouncement = important; this.lastAnnouncementAt = state.time;
    let text: string;
    if (phase === 'finished' && result) {
      text = `${definition.title}. ${outcomeTitle(result)} ${this.refs['race-result-reason'].textContent} Cash returned ${money(result.payout)}. Net ${signedMoney(result.payout - result.buyIn)}.`;
    } else if (phase === 'escape') {
      text = `Get clear of the crew. ${this.refs['race-escape-detail'].textContent} Any police pursuit continues separately.`;
    } else if (returning) {
      text = `Return to your entered car within ${Math.max(0, Math.ceil(10 - run!.leaveTime))} seconds or forfeit your entry.`;
    } else if (phase === 'countdown') {
      text = run!.countdown > 3 ? 'Get ready. Wait for the lights.' : String(Math.max(1, Math.ceil(run!.countdown)));
    } else if (run) {
      text = phase === 'finished' ? `Across the line. Position ${view.position} of ${view.total} is provisional. Official timing includes ${run.penalty} seconds in penalties.`
        : `${run.elapsed < 1.1 ? 'Go. ' : ''}Position ${view.position} of ${view.total}. Lap ${view.lap} of ${view.laps}. ${this.refs['race-gate'].textContent?.replace(/\bM\b/g, 'metres')}. ${this.refs['race-turn'].textContent}. ${this.refs['race-warning'].textContent}`;
    } else {
      text = `${definition.title}. Entry ${money(definition.buyIn)}. First place ${money(definition.purse[0])}. ${this.refs['race-join-hint'].textContent}`;
    }
    const urgent = phase === 'countdown' || phase === 'escape' || returning || !!run?.wrongWay || !!deadline
      || phase === 'finished' && !!result || phase === 'racing' && run!.elapsed < 1.1;
    setText(urgent ? this.announcement : this.urgentAnnouncement, '');
    setText(urgent ? this.urgentAnnouncement : this.announcement, text);
  }

  private updateResult(result: StreetRaceResult, afterFinish: boolean): void {
    setText(this.refs['race-result-title'], outcomeTitle(result));
    setText(this.refs['race-result-reason'], result.reason + (afterFinish ? ' After the finish: a crew ban and police response for violence. This paid result stands.' : ''));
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
    this.pause.hidden = !run;
    this.refs['race-leave'].setAttribute('aria-expanded', String(!this.refs['race-leave-confirm'].hidden));
    const race = run && streetRaceDefinition(run.raceId);
    if (run && race) {
      const escape = run.phase === 'escape', finished = run.phase === 'finished', afterFinish = run.violence && placedResult(run.result);
      setText(this.refs['race-pause-title'], `${race.title} · ${escape ? 'Crew retaliation' : finished ? run.result ? 'Official result' : 'Timing pending' : 'Race in progress'}`);
      setText(this.refs['race-pause-detail'], escape ? afterFinish ? `Your race result stands: ${money(run.result!.payout)} returned. Get clear of the crew and lose any police. Violence brought a crew ban.`
        : 'The race is over. Your paid entry stays in the pot. Put distance between you and the crew; lose any police.'
          : finished ? run.result ? `${outcomeTitle(run.result)} ${money(run.result.payout)} returned; net ${signedMoney(run.result.payout - run.result.buyIn)}.${afterFinish ? ' Violence after the finish brought a crew ban and police response.' : ''}`
            : `Your finish is recorded. Officials are applying ${run.penalty}s in penalties. Resume to settle the official placing.`
          : `Entry paid: ${money(race.buyIn)}. Every gate must be taken in order. Retirement forfeits your entry; damage and crew grudges remain.`);
      this.refs['race-leave'].hidden = escape || finished || !this.refs['race-leave-confirm'].hidden;
      setText(this.refs['race-leave-warning'], `Retire from ${race.title}? Your ${money(race.buyIn)} entry is forfeited. Damage and crew grudges remain.`);
      setText(this.refs['race-forfeit-label'], `Forfeit ${money(race.buyIn)}`);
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
    this.abort.abort(); this.card.remove(); this.countdown.remove(); this.announcement.remove(); this.urgentAnnouncement.remove(); this.pause.remove(); this.records.remove();
    this.hud.classList.remove('has-racing-view');
  }
}
