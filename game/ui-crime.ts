import type { GameState } from './core/types';
import { worldIncidentView } from './core/world-incidents';
import { crimeView } from './core/city-crime';
import { CRIME_GANGS, crimeDefinition, crimeGang } from './city-crime-content';
import { CITY_DISTRICTS, districtAt } from './city-content';
import { sign } from './ui-art';

/** This card describes a discovered scene. It never chooses, advances or resolves one. */
export const crimeHudMarkup = `<aside id="crime-card" class="crime-card" aria-labelledby="crime-title" hidden>
  <div class="crime-heading"><span>${sign('alert')} ON THIS BLOCK</span><strong id="crime-phase"></strong></div>
  <h3 id="crime-title"></h3><p id="crime-detail" class="crime-detail"></p>
  <div class="crime-meta"><span id="crime-faction"></span><strong id="crime-money"></strong></div>
  <p id="crime-hint" class="crime-hint"></p>
  <div class="crime-footer"><span id="crime-distance"></span><span id="crime-time"></span></div>
</aside><span id="crime-announcement" class="crime-announcement" role="status" aria-live="polite" aria-atomic="true"></span>`;

export const crimeAtlasMarkup = `<section class="crime-atlas" aria-labelledby="crime-atlas-title">
  <span class="modal-eyebrow">THE CITY REMEMBERS</span><h3 id="crime-atlas-title">Street activity</h3>
  <p id="crime-district-state" class="crime-district-state"></p><p id="crime-community" class="crime-community"></p>
  <div id="crime-record" class="crime-record"></div>
  <details class="crime-factions"><summary>CREWS &amp; FACTIONS</summary><div id="crime-faction-list"></div></details>
  <details class="crime-history"><summary>RECENT INCIDENTS <span id="crime-history-count">0</span></summary>
    <p id="crime-history-empty">No incidents recorded. What happens on the street depends on where you go and who you get involved with.</p>
    <ol id="crime-history-list" data-scroll-panel tabindex="0" aria-label="Recent city incidents, newest first"></ol>
  </details>
  <p class="crime-atlas-note">An alert marks a witnessed incident. A case marks property you can recover. Gang attention and police pursuit are separate.</p>
</section>`;

const atlasKeys = new WeakMap<HTMLElement, string>();
const announceKeys = new WeakMap<HTMLElement, string>();
const money = (amount: number) => '$' + Math.abs(Math.round(amount)).toLocaleString('en-US');
const districtName = (id: string) => CITY_DISTRICTS.find(district => district.id === id)?.name ?? id.replaceAll('-', ' ');
const readable = (text: string) => text.replaceAll('_', ' ').replaceAll('-', ' ').replace(/^\w/, char => char.toUpperCase());
function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

export function updateCrimeUI(refs: Record<string, HTMLElement>, state: GameState, playing: boolean, atlasOpen: boolean): void {
  const view = playing && !state.safehouse.inside && !state.recoveryTimer ? crimeView(state) : undefined;
  const card = refs['crime-card'];
  const incident = !view && playing && !state.safehouse.inside && !state.recoveryTimer ? worldIncidentView(state) : null;
  card.hidden = !view && !incident;
  if (incident) {
    const seconds = incident.secondsLeft === undefined ? undefined : Math.max(0, Math.ceil(incident.secondsLeft));
    setText(refs['crime-title'], incident.title);
    setText(refs['crime-phase'], incident.phase.toUpperCase());
    setText(refs['crime-detail'], incident.detail);
    setText(refs['crime-faction'], incident.label);
    setText(refs['crime-money'], incident.services);
    setText(refs['crime-hint'], incident.hint);
    setText(refs['crime-distance'], incident.distance <= 3 ? 'WITHIN REACH' : `${Math.round(incident.distance)} M · ${incident.phase.toUpperCase()}`);
    setText(refs['crime-time'], seconds === undefined ? '' : `HOLD · ${seconds} S`);
    card.classList.remove('crime-threatened');
    const announcement = `incident/${incident.id}/${incident.phase}`;
    if (announceKeys.get(card) !== announcement) {
      announceKeys.set(card, announcement);
      setText(refs['crime-announcement'], `${incident.title}. ${incident.phase}. ${incident.hint}`);
    }
  } else if (view) {
    const distance = Math.round(Math.hypot(view.target.x - state.player.x, view.target.z - state.player.z));
    setText(refs['crime-title'], view.title);
    setText(refs['crime-phase'], view.threatened ? 'YOU ARE THE TARGET' : view.phase.toUpperCase());
    setText(refs['crime-detail'], view.detail);
    setText(refs['crime-faction'], view.faction);
    setText(refs['crime-money'], view.moneyLabel);
    setText(refs['crime-hint'], view.hint);
    setText(refs['crime-distance'], distance <= 3 ? 'WITHIN REACH' : `${distance} M · ${view.phase.toUpperCase()}`);
    const scene = state.crime.scenes.find(scene => scene.id === view.id);
    const seconds = view.secondsLeft === undefined ? undefined : Math.max(0, Math.ceil(view.secondsLeft));
    const timer = scene?.reportTime !== null && scene?.reportTime !== undefined
      ? scene.responderArrived ? 'RESPONDER EN ROUTE' : seconds ? `DISPATCH · ${seconds} S` : 'RESPONSE PENDING'
      : seconds === undefined ? '' : `${scene?.phase === 'dropped' ? 'RECOVER' : 'WARNING'} · ${seconds} S`;
    setText(refs['crime-time'], timer);
    card.classList.toggle('crime-threatened', view.threatened);
    const announcement = `${view.id}/${view.phase}/${view.threatened}`;
    if (announceKeys.get(card) !== announcement) {
      announceKeys.set(card, announcement);
      setText(refs['crime-announcement'], `${view.title}. ${view.threatened ? 'You are the target. ' : ''}${view.phase}. ${view.hint}`);
    }
  } else if (announceKeys.has(card)) {
    announceKeys.delete(card);
    setText(refs['crime-announcement'], '');
  }
  if (atlasOpen) updateCrimeAtlas(refs, state);
}

function factionState(heat: number): string {
  return heat >= 60 ? 'Active grudge' : heat >= 25 ? 'Holding a grudge' : heat > 0 ? 'Watching you' : heat < 0 ? 'Standing down' : 'Unremarked';
}

function updateCrimeAtlas(refs: Record<string, HTMLElement>, state: GameState): void {
  const crime = state.crime;
  if (!crime) return;
  const district = districtAt(state.player.x, state.player.z);
  const signature = JSON.stringify([district?.id, crime.gangHeat, crime.districtPressure, crime.communityGoodwill, crime.stats, crime.history]);
  const record = refs['crime-record'];
  if (atlasKeys.get(record) === signature) return;
  atlasKeys.set(record, signature);
  const pressure = district ? crime.districtPressure[district.id] ?? 0 : 0;
  const condition = pressure >= 65 ? 'Tensions are running high.' : pressure >= 35 ? 'Crews are making themselves felt.' : 'The block has room to breathe.';
  setText(refs['crime-district-state'], `${district?.name ?? 'Beyond the city'} · ${condition}`);
  const goodwill = crime.communityGoodwill;
  setText(refs['crime-community'], goodwill >= 30 ? 'Neighbors remember you standing up for them.' : goodwill > 0 ? 'Word of your help is getting around.' : goodwill <= -30 ? 'Neighbors are wary of getting involved with you.' : goodwill < 0 ? 'Your reputation on the street has taken a knock.' : 'Your reputation with the neighborhood is still unwritten.');
  const stats = crime.stats;
  record.replaceChildren(...[
    ['Witnessed', stats.witnessed], ['Prevented', stats.prevented], ['Escaped', stats.escaped], ['Victimized', stats.victimized],
    ['Cash lost', money(stats.cashLost)], ['Property secured', money(stats.cashRecovered)],
  ].map(([label, value]) => {
    const row = document.createElement('div'), term = document.createElement('span'), number = document.createElement('strong');
    term.textContent = String(label); number.textContent = String(value); row.append(term, number); return row;
  }));
  refs['crime-faction-list'].replaceChildren(...CRIME_GANGS.map(gang => {
    const article = document.createElement('article'); article.className = 'crime-faction';
    article.style.setProperty('--crew-color', '#' + gang.color.toString(16).padStart(6, '0'));
    const heading = document.createElement('h4'), reaction = document.createElement('strong'), copy = document.createElement('p'), place = document.createElement('small');
    heading.textContent = gang.crew;
    reaction.textContent = factionState(crime.gangHeat[gang.id] ?? 0);
    copy.textContent = gang.description;
    place.textContent = `${gang.name} · ${gang.districts.map(districtName).join(' · ')}`;
    article.append(heading, reaction, copy, place); return article;
  }));
  const history = [...crime.history].reverse();
  setText(refs['crime-history-count'], String(history.length));
  refs['crime-history-empty'].hidden = history.length > 0;
  refs['crime-history-list'].hidden = history.length === 0;
  refs['crime-history-list'].replaceChildren(...history.map(incident => {
    const item = document.createElement('li'), title = document.createElement('strong'), location = document.createElement('span'), outcome = document.createElement('p');
    title.textContent = crimeDefinition(incident.definitionId)?.title ?? 'Street incident';
    location.textContent = `${districtName(incident.district)} · ${crimeGang(incident.gangId)?.crew ?? 'Unidentified crew'}`;
    outcome.textContent = readable(incident.outcome) + (incident.cash ? ` · ${incident.cash < 0 ? 'Lost ' : 'Secured '}${money(incident.cash)}` : '');
    item.append(title, location, outcome); return item;
  }));
}
