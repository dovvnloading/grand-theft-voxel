import { sign } from './ui-art';
import { RADIO_STATIONS } from './radio-content';


export const radioPanel = `
<section id="radio-screen" class="modal radio-panel" role="dialog" aria-modal="true" aria-labelledby="radio-title" hidden>
 <div class="modal-top"><span class="modal-eyebrow">VESPER BAY / AM &amp; FM</span><button class="close-button" data-action="close" aria-label="Close radio dial">${sign('close')}</button></div>
 <h2 id="radio-title">Radio dial</h2>
 <div class="radio-display"><div><strong id="radio-dial-name"></strong><span id="radio-dial-track" role="status" aria-live="polite"></span></div><button class="text-button" id="radio-dial-power" data-action="radio" aria-pressed="true"></button></div>
 <div class="radio-presets" aria-label="Station presets">
  ${RADIO_STATIONS.map(station => `
  <button class="radio-preset" data-action="radio-station" data-value="${station.id}" style="--station-color:${station.color}" aria-pressed="false">
   <i class="station-print" aria-hidden="true" data-station="${station.id}"></i><span class="radio-frequency">${station.frequency}<small>${station.band}</small></span>
   <span class="radio-preset-copy"><strong>${station.name}</strong><span>${station.format}</span><small>${station.description}</small></span>
   <span class="radio-preset-state" data-radio-label aria-hidden="true">${sign('right')}</span>
  </button>`).join('')}
 </div>
 <p class="fine-print">[ / ] or D-pad left / right tunes while driving. R or X switches the radio on or off.</p>
</section>`;
