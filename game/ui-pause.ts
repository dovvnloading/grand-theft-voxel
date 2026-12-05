import { sign, type Sign, interfaceArt } from './ui-art';
import { campaignDialog } from './ui-campaign';

const commands: [string, Sign, string][] = [
  ['save-archive', 'save-index', 'Save / Load'],
  ['map', 'map', 'Street atlas'],
  ['pager', 'belt-pager', 'Pager · messages'],
  ['partner', 'ride-crew', 'Ride Together · Partner'],
  ['rivals', 'rival-ledger', 'Underworld Rivals · Crew dossiers'],
  ['open-file', 'case-file', 'OPEN FILE · Criminal investigations'],
  ['workshop', 'bell-auto', 'Bell Auto · Personal garage'],
  ['classifieds', 'motor-ads', 'Evening Register · Motor classifieds'],
  ['rail-directory', 'train', 'Baylink · City rail'],
  ['armory', 'case', 'Street locker'],
  ['store-locations', 'hanger', 'Stores & clothing'],
  ['venues', 'door', 'Open doors · Places'],
  ['nightlife', 'vinyl', 'Tonight in Vesper · Nightlife'],
  ['restaurants', 'dining', 'Restaurants & food'],
  ['lottery', 'ticket', 'Lottery & island holidays'],
  ['radio-menu', 'radio', 'Radio dial'],
  ['guide', 'controller', 'Field guide'],
  ['settings', 'settings', 'Settings'],
  ['performance', 'gauge', 'Performance'],
];

export const pausePanel = `<section id="pause-screen" class="modal shift-menu" role="dialog" aria-modal="true" aria-label="Pause menu" hidden>
  <header class="shift-header">
    <div class="shift-heading"><h2 id="pause-title">Paused</h2><button type="button" class="shift-businesses" data-action="businesses" aria-controls="businesses-screen">${sign('key')}<span>Local businesses</span></button></div>
    <div class="pause-tabs" role="tablist" aria-label="Pause menu sections">
      <button type="button" role="tab" id="pause-overview-tab" data-action="pause" aria-controls="pause-overview" aria-selected="true">Overview</button>
      <button type="button" role="tab" id="pause-journal-tab" data-action="campaign" aria-controls="campaign-screen" aria-selected="false" tabindex="-1">Missions &amp; Objectives</button>
    </div>
  </header>
  <div id="pause-overview" class="shift-overview" role="tabpanel" aria-labelledby="pause-overview-tab">
    <section class="shift-mission">
      <img id="pause-art" class="shift-art" src="${interfaceArt('display/payphone.webp')}" alt="" loading="lazy">
      <div class="shift-brief"><span class="shift-label">Current objective</span><h3 id="pause-objective"></h3><p id="pause-detail"></p></div>
    </section>
    <nav class="shift-commands" aria-label="Game actions">
      <button class="shift-resume" data-action="resume">Resume game ${sign('right')}</button>
      <div class="shift-links">${commands.map(([action, icon, label]) => `<button data-action="${action}">${sign(icon)}<span>${label}</span></button>`).join('')}</div>
      <div class="shift-exits"><button data-action="recover">${sign('reset')} <span id="recover-label">Restore checkpoint</span></button><button data-action="quit">${sign('left')} Main menu</button></div>
    </nav>
    <figure class="shift-map"><canvas id="pause-map" width="600" height="250" aria-label="Streets and route near your position"></canvas><figcaption>${sign('compass')} <span id="pause-district"></span></figcaption></figure>
  </div>
  ${campaignDialog}
</section>`;
