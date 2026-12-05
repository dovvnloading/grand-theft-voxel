import { menuHeading } from './ui-menu-print';
import { sign } from './ui-art';
import { ALL_STATIONS } from './radio-content';


export const radioPanel = `
<section id="radio-screen" class="modal radio-panel" role="dialog" aria-modal="true" aria-labelledby="radio-title" hidden>
 ${menuHeading('receiver', 'radio-title', 'Radio dial', 'Vesper Bay / AM &amp; FM', 'Close radio dial')}
 <div class="radio-display"><div><strong id="radio-dial-name"></strong><span id="radio-dial-track" role="status" aria-live="polite"></span></div><button class="text-button" id="radio-dial-power" data-action="radio" aria-pressed="true">${sign('radio-power')}<span id="radio-dial-power-label"></span></button></div>
 <div class="radio-presets" aria-label="Station presets">
  ${ALL_STATIONS.map(station => `
  <button class="radio-preset" data-action="radio-station" data-value="${station.id}" aria-pressed="false">
   <i class="station-print" aria-hidden="true" data-station="${station.id}"></i><span class="radio-frequency">${station.frequency}<small>${station.band}</small></span>
   <span class="radio-preset-copy"><strong>${station.name}</strong><span>${station.format}</span><small>${station.description}</small></span>
   <span class="radio-preset-state" data-radio-label aria-hidden="true">${sign('right')}</span>
  </button>`).join('')}
 </div>
 <p class="fine-print">[ / ] or D-pad left / right tunes while driving. R or X switches the radio on or off.</p>
</section>`;
