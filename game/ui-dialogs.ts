import { menuHeading } from './ui-menu-print';
import { pagerDialog } from './ui-pager';
import { partnerDialog } from './ui-partner';
import { guideDialog, settingsDialog } from './ui-handbook';
import { sign } from './ui-art';
import { armoryDialog } from './ui-armory';
import { performanceDialog } from './ui-performance';
import { pausePanel } from './ui-pause';
import { radioPanel } from './ui-radio';
import { cabinetDialog } from './ui-safehouse';
import { crimeAtlasMarkup } from './ui-crime';
import { businessesDialog } from './ui-businesses';
import { weaponStoreDialog } from './ui-weapon-store';
import { weaponStoreDirectory } from './ui-store-atlas';
import { clothingDialog } from './ui-clothing';
import { workshopDialog } from './ui-workshop';
import { classifiedsDialog } from './ui-classifieds';
import { saveArchivePanel } from './ui-save-archive';
import { clothingStoreDirectory } from './ui-clothing-atlas';
import { clothingSign } from './clothing-sign';
import { venuesDialog } from './ui-venues';
import { restaurantDialog } from './ui-restaurants';
import { lotteryDialog } from './ui-lottery';
import { VENUES } from './venues';
import { restaurantSign } from './restaurant-sign';
import { venueSign } from './venue-sign';
import { HELIPADS } from './helicopter-content';
export const dialogs = `${pagerDialog}${partnerDialog}${performanceDialog}${radioPanel}${armoryDialog}
${pausePanel}
${guideDialog}
${settingsDialog}
${cabinetDialog}
${businessesDialog}
${weaponStoreDialog}
${clothingDialog}
${workshopDialog}
${classifiedsDialog}
${saveArchivePanel}
${venuesDialog}
${restaurantDialog}
${lotteryDialog}
<section id="map-screen" class="modal map-panel" role="dialog" aria-modal="true" aria-labelledby="map-title" hidden>${menuHeading('chart', 'map-title', 'Street atlas', 'Vesper Bay / Survey office', 'Close city map')}<div class="full-map-layout"><div class="full-map-frame"><canvas id="full-map" width="800" height="700" aria-label="City street atlas with current mission route"></canvas><span class="map-north" aria-label="North">${sign('compass')} N</span><span class="map-scale">1.06 KM × 0.88 KM / SIX DISTRICTS</span></div><aside><div class="atlas-key" aria-label="Map legend"><span>${sign('heading')} Mara</span><span>${sign('diamond')} Objective</span><span>${sign('cash')} Job</span><span>${sign('key')} Business</span><span>${sign('car')} Personal car</span><span>${sign('anvil')} Gun store</span><span>${clothingSign} Clothing</span><span>${venueSign} Open doors</span><span>${restaurantSign} Restaurants</span><span>${sign('repair')} Repair</span><span>${sign('clinic')} Clinic</span><span>${sign('bus')} Bus stop</span><span>${sign('alert')} Incident</span><span>${sign('case')} Recovery</span><span>${sign('helicopter')} Helipad</span><span>${sign('anchor')} Marina</span><span>${sign('hoist')} Work board</span></div><span class="modal-eyebrow">CURRENT OBJECTIVE</span><h3 id="journal-title">The Wrong Car</h3><p id="journal-text"></p><div class="journal-rule"></div><button id="map-clear-supply" class="text-button" data-action="clear-supply" hidden>Clear supply route</button><section id="map-home" class="map-home" hidden><span class="modal-eyebrow">WEST TENEMENTS</span><h3>Flat 4</h3><p id="home-record"></p><button id="home-route" class="text-button" data-action="home-route">Route home</button><button class="text-button" data-action="home-replay">Replay Tess’s call</button></section><button class="business-atlas-link venues-atlas-link" data-action="venues">${venueSign} Open doors · ${VENUES.length} places to visit</button><button class="business-atlas-link venues-atlas-link" data-action="restaurants">${restaurantSign} Restaurants &amp; food</button><button id="map-clear-venue" class="text-button" data-action="venue-clear-route" hidden>Clear place route</button><button class="business-atlas-link" data-action="businesses">${sign('key')} Local businesses &amp; investments</button><button class="business-atlas-link" data-action="workshop">${sign('bell-auto')} Bell Auto · Personal garage</button><button id="map-clear-workshop" class="text-button" data-action="workshop-clear-route" hidden>Clear workshop route</button><button class="business-atlas-link" data-action="classifieds">${sign('motor-ads')} Evening Register · Motor classifieds</button><button id="map-clear-classifieds" class="text-button" data-action="classifieds-clear-route" hidden>Clear classifieds route</button><button id="map-clear-store" class="text-button" data-action="store-clear-route" hidden>Clear store route</button><details class="city-services helipad-directory"><summary>HELICOPTERS / TWO LANDING SITES</summary><p>Helicopter symbols mark the city's two permanent pickup locations. Both aprons have street access.</p>${HELIPADS.map(pad => `<section><h4>${pad.name}</h4><small id="helipad-status-${pad.id}" class="helipad-availability">LANDING SITE</small><p>${pad.description}</p><button class="text-button" data-action="helipad-route" data-value="${pad.id}">Route to ${pad.shortName.toLowerCase()}</button></section>`).join('')}<button id="map-clear-helipad" class="text-button" data-action="helipad-clear-route" hidden>Clear helicopter route</button></details>${clothingStoreDirectory}${weaponStoreDirectory}<span class="modal-eyebrow">CITY RECORD</span><div id="city-progress" class="city-progress"></div><button id="city-cancel" class="text-button city-cancel" data-action="city-cancel" hidden>ABANDON CURRENT CITY JOB ${sign('right')}</button><details class="city-services"><summary>REPAIRS, CLINICS & DISCOVERIES</summary><div id="city-service-list"></div><p>Look for pale blue record boxes near landmarks. Get out and investigate on foot. Every find is saved.</p></details>${crimeAtlasMarkup}<div class="journal-rule"></div><span class="modal-eyebrow">LAST WORDS</span><p id="journal-dialogue" class="journal-dialogue">Another night in Vesper Bay.</p><details class="transmission-archive"><summary>RECENT TRANSMISSIONS <span id="transcript-count">0</span></summary><ol id="transcript-log" class="transcript-log" data-scroll-panel tabindex="0" aria-label="Recent dialogue, newest first"></ol></details></aside></div></section>
`;
