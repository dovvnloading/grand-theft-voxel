import { CLOTHING_STORES } from './clothing-stores';
import { CLOTHING_OUTFITS } from './clothing-catalog';
import { clothingSign } from './clothing-sign';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const styles = { workwear: 'Workwear & vintage', streetwear: 'Streetwear & after hours', tailoring: 'Tailoring & ready to wear' };

export const clothingStoreDirectory = `<section id="clothing-directory" class="clothing-atlas" aria-labelledby="clothing-atlas-title">
  <header>${clothingSign}<div><span>THREE NEIGHBORHOODS. THREE POINTS OF VIEW.</span><h3 id="clothing-atlas-title">Clothing stores</h3></div></header>
  <p class="clothing-atlas-intro">Women's and men's collections. Three ways to wear the city.</p>
  <nav class="clothing-location-list" aria-label="Clothing store locations">${CLOTHING_STORES.map((store, index) => {
    const collection = CLOTHING_OUTFITS.filter(outfit => outfit.storeId === store.id);
    const prices = collection.map(outfit => outfit.price);
    return `<button type="button" id="clothing-route-${store.id}" class="clothing-location" data-action="clothing-route" data-value="${store.id}" data-store="${store.id}" aria-pressed="false" aria-describedby="map-clothing-route-note">
      <span class="clothing-location-number">0${index + 1}</span><span class="clothing-location-copy"><small>${escapeHtml(store.district)}</small><strong>${escapeHtml(store.name)}</strong><span>${styles[store.style]}</span><em>${prices.length} looks · $${Math.min(...prices)}–$${Math.max(...prices).toLocaleString('en-US')}</em><span class="clothing-location-edits">Mara's edit · Kian's edit · shared essentials</span><span id="clothing-distance-${store.id}" class="clothing-route-distance">Set route to storefront</span></span><span class="clothing-location-arrow" aria-hidden="true">↗</span>
    </button>`;
  }).join('')}</nav>
  <p id="map-clothing-route-note" class="clothing-atlas-note" role="status">Visit on foot to try on and buy. Your owned wardrobe is available at every clothing counter.</p>
</section>`;
