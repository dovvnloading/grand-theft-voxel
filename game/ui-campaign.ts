import { sign } from './ui-art';
export const campaignDialog = `
<section id="campaign-screen" class="pause-journal" role="tabpanel" aria-labelledby="pause-journal-tab" hidden>
  <header class="campaign-mast">${sign('city-edition')}<h2 id="campaign-title">Missions &amp; Objectives</h2></header>
  <section class="campaign-next"><span id="mission-state" class="modal-eyebrow"></span><h3 id="campaign-next-title"></h3><p id="campaign-next-detail"></p><small id="mission-contact"></small></section>
  <section id="storm-prep-panel" class="journal-slip storm-bulletin" hidden>
    <header><h3>${sign('squall')} <span id="storm-prep-title">October 31 · Founders’ Night</span></h3></header>
    <p>Starting freezes your support for the storm. Unfinished side stories are deferred to postgame free roam.</p>
    <div class="journal-actions"><button type="button" class="text-button" data-action="resume">${sign('left')} Keep preparing</button><button type="button" class="text-button journal-commit" data-action="storm-start">Start Founders’ Night ${sign('right')}</button></div>
    <div id="storm-help-actions" class="journal-choices">
      <button type="button" data-action="storm-help" data-value="clinic">${sign('medic')} Night Shift · Clinic</button>
      <button type="button" data-action="storm-help" data-value="union">${sign('companion')} The Old Union · Workers</button>
      <button type="button" data-action="storm-help" data-value="gate">${sign('hoist')} Switchyard · Storm roster</button>
      <button type="button" data-action="storm-help" data-value="defer">${sign('time')} Defer this shift</button>
    </div>
  </section>
  <section id="storm-ferry-panel" class="journal-slip ferry-bulletin" hidden>
    <header><h3>${sign('ferry')} South Ferry · Destinations</h3></header>
    <p>Your arrival is saved. Inspect a destination to see its terms.</p>
    <div id="storm-ferry-cards" class="journal-choices" role="group" aria-label="Ferry destinations">
      <button type="button" data-action="storm-destination" data-value="books" aria-controls="storm-destination-description" aria-pressed="false">${sign('journal')} Open the Books</button>
      <button type="button" data-action="storm-destination" data-value="city" aria-controls="storm-destination-description" aria-pressed="false">${sign('key')} Buy the City</button>
      <button type="button" data-action="storm-destination" data-value="dawn" aria-controls="storm-destination-description" aria-pressed="false">${sign('ferry')} Leave Before Dawn</button>
    </div>
    <p id="storm-destination-description" aria-live="polite"></p>
    <div class="journal-actions"><button type="button" id="ending-confirm" class="text-button journal-commit" data-action="ending-confirm" hidden>${sign('arrival')} Confirm destination</button>
      <button type="button" class="text-button" data-action="storm-map-back">${sign('itinerary')} Back to destinations</button>
      <button type="button" class="text-button" data-action="resume">${sign('ferry')} Return to the terminal</button></div>
  </section>
  <section id="ending-credits" class="ending-credits" hidden><header class="credits-mast"><small>${sign('city-edition')} December 12, 1998</small><h3 id="ending-credit-title"></h3></header><p id="ending-credit-outcome"></p><p id="ending-credit-work"></p><h4>Voices of Vesper Bay</h4><p>Mara Venn · Emma<br>Kian · Jesse<br>Ada Kline · Cameo<br>Evelyn Cross and WVB Civic · Hope<br>Reva Quinn · Andrea<br>Denny Rook · Boom Mike</p><p>Memorial callers · Caty, Rob and Ruthie Jo<br>Harbor office aide · Meaghan<br>Ferry clerk · Jason<br>Waterfront dispatcher · Rusty Malone</p><p>Vesper Bay and the regional stations · Original game soundtrack</p><p id="ending-record" aria-live="polite"></p><button class="text-button" data-action="ending-replay">${sign('ferry')} Return to the South Ferry choice</button> <button class="text-button" data-action="ending-sandbox">${sign('walk')} Pre-finale free roam</button></section>
  <section id="ending-free-roam" hidden><h3>${sign('walk')} Pre-finale free roam</h3><p>This is a separate copy of your October save. Deferred jobs are open.</p><button class="text-button" data-action="ending-leave-sandbox">${sign('city-edition')} Return to your completed ending</button></section>
  <section id="mission-log-section"><h3 class="modal-eyebrow">${sign('work-ticket')} JOB RECORD</h3><ol id="mission-log" class="job-record" tabindex="0" data-scroll-panel aria-label="Received objectives and completed jobs"></ol></section>
  <section id="night-record-section" hidden><h3 class="modal-eyebrow">${sign('shift-clock')} NIGHT WORK · <span id="night-record-count"></span></h3><ol id="night-record" class="job-record" tabindex="0" data-scroll-panel aria-label="Completed street encounters and outcomes"></ol></section>
  <button class="text-button" data-action="close">${sign('left')} BACK TO PAUSE</button>
</section>`;
