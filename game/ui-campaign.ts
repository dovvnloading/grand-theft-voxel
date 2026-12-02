import { sign } from './ui-art';
export const campaignDialog = `
<section id="campaign-screen" class="pause-journal" role="tabpanel" aria-labelledby="pause-journal-tab" hidden>
  <h2 id="campaign-title">Missions &amp; Objectives</h2>
  <section class="campaign-next"><span id="mission-state" class="modal-eyebrow"></span><h3 id="campaign-next-title"></h3><p id="campaign-next-detail"></p><small id="mission-contact"></small></section>
  <section id="mission-log-section"><h3 class="modal-eyebrow">JOB RECORD</h3><ol id="mission-log" class="job-record" tabindex="0" data-scroll-panel aria-label="Received objectives and completed jobs"></ol></section>
  <section id="night-record-section" hidden><h3 class="modal-eyebrow">NIGHT WORK · <span id="night-record-count"></span></h3><ol id="night-record" class="job-record" tabindex="0" data-scroll-panel aria-label="Completed street encounters and outcomes"></ol></section>
  <button class="text-button" data-action="close">${sign('left')} BACK TO PAUSE</button>
</section>`;
