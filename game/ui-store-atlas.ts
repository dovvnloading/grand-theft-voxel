import { sign } from './ui-art';
import { WEAPON_STORES } from './weapon-stores';

export const weaponStoreDirectory = `<section class="store-atlas" aria-labelledby="store-atlas-title">
  <div class="store-atlas-brand">${sign('handgun')}<div><span>WEAPONS · AMMUNITION · FIELD GEAR</span><h3 id="store-atlas-title">BRASS &amp; IRON</h3></div></div>
  <p id="map-store-count">6 city branches · 3 across the county bridge</p>
  <button id="map-store-nearest" class="store-nearest" data-action="store-nearest" aria-describedby="map-store-route-note">${sign('pin')} Route to nearest store</button>
  <button id="map-clear-store" class="text-button" data-action="store-clear-route" hidden>Clear store route</button>
  <details id="store-directory"><summary>All store locations <span>${WEAPON_STORES.length}</span></summary>
    <nav class="store-location-list" aria-label="Weapon store locations">${WEAPON_STORES.map(branch => `<button id="store-route-${branch.id}" data-action="store-route" data-value="${branch.id}" aria-pressed="false">
      <span><strong>${branch.name}</strong><small>${branch.district}</small></span><span id="store-distance-${branch.id}" class="store-location-distance">${branch.county ? 'County pass required' : 'Set route'}</span>
    </button>`).join('')}</nav>
  </details>
  <p id="map-store-route-note" class="store-atlas-note" role="status">Visit a counter on foot. All branches share your inventory. Lose any police pursuit before trading.</p>
</section>`;
