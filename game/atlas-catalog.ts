import type { GameState, Vec2 } from './core/types';
import { partnerView } from './core/partner';
import { openFileMapMarkers } from './core/open-file';
import { RIVAL_EXPOSE, RIVAL_FENCE, RIVAL_LIMITS, rivalMeeting } from './rival-content';
import { investigationMarkerSigns, type Sign } from './ui-art';
import { clothierEmblems } from './clothing-sign';
import { venueEmblem } from './venue-sign';
import { islandStopSigns } from './atlas-map';
import { activePosition, objectiveFor } from './core/simulation';
import { CITY_DISTRICTS, CITY_LANDMARKS, districtAt } from './city-content';
import { CITY_FINDS, CITY_SERVICES, cityContactPoint, contractsForStage } from './city-activities';
import { COUNTY, COUNTY_EDGE, countyOpen, countyPlace, playableWorld } from './bellwether';
import { COUNTY_WORK } from './county-businesses';
import { BUSINESSES } from './business-content';
import { CLOTHING_STORES } from './clothing-stores';
import { WEAPON_STORES } from './weapon-stores';
import { restaurantByVenue } from './food';
import { lotteryRetailer } from './lottery-retailers';
import { VENUES, venueEntrance, venueIsLive } from './venues';
import { venueNightlifeEnabled, venueNightlifeReason } from './core/venues';
import { holdupServiceReason } from './core/holdups';
import { HOME, hasHomeKeys } from './safehouse';
import { WORKSHOP_LOCATION } from './workshop';
import { HELIPADS, HELIPAD_STATUS_LABEL, helipadStatus } from './helicopter-content';
import { MARINAS } from './marine-world';
import { isWatercraft } from './core/watercraft';
import { TRANSIT_STATIONS } from './rail-transit';
import { STREET_RACES } from './street-racing-content';
import { nightAvailable } from './core/night-director';
import { nightView } from './core/night-work';
import { RARE_EVENTS } from './rare-events';
import { encounterSign } from './chapter-sign';
import { isAmbition } from './ambitions';
import { ambitionContentNote, ambitionDue } from './core/ambitions';
import { rareAnchor, rareAvailable, rareEligible, rareView } from './core/rare-events';
import { activeProtagonist } from './protagonists';
import { industrialOffers } from './core/industrial';
import { INDUSTRIAL_SITES } from './industrial-world';
import { rampageAvailable } from './core/rampage';
import { rampageDefinition, rampageLocation } from './rampage-content';
import { SUPPLY_SITES, siteOffer } from './supplies';
import { vehicleExitPositions } from './core/vehicle-footprint';
import { clearFootSegment } from './core/foot-navigation';
import { resolveVehicleModel } from './vehicle-catalog';
import { chapterNumber } from './regions/chapter';
import { districtIn } from './regions/atlas';
import { REGIONS, regionAt, crossingAt, stageForChapter } from './regions/world';
import { END_SITES, isFarShore } from './regions/finale';
import { ISLAND_ATTRACTIONS, ISLAND_NAME } from './vacation-island';
import { WORLD } from './world';
import { nightlifeFrame, nightlifeHoursLabel } from './nightlife-events';
import { nightlifeEventStatus, nightlifeProgramNext, nightlifeSpotClosedReason, nightlifeSpotSigns, nightlifeSpotStatus } from './ui-nightlife';
import type { Weather } from './climate';

export type AtlasCategory = 'story' | 'services' | 'shops' | 'travel' | 'activities' | 'personal';

/** A destination is public ground or a real interaction threshold, never a roof.
 * Retail approaches preserve the same route geometry as their store directory. */
export interface AtlasPlace {
  id: string;
  name: string;
  category: AtlasCategory;
  position: Vec2;
  description: string;
  district: string;
  icon: Sign;
  status?: string;
  available: boolean;
  unavailableReason?: string;
  approach?: Vec2;
  approachPath?: Vec2[];
}

const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const districtName = (id: string): string => CITY_DISTRICTS.find(district => district.id === id)?.name
  ?? REGIONS.find(region => region.id === id)?.name ?? id;

function placeDistrict(at: Vec2): string {
  const region = regionAt(at);
  if (region) return `${region.name} · ${districtIn(region, at).name}`;
  const crossing = crossingAt(at);
  if (crossing) return crossing.name;
  if (at.x > COUNTY_EDGE) return countyPlace(at);
  return districtAt(at.x, at.z)?.name ?? 'Vesper Bay waterfront';
}

/** Presentation only: opening or filtering the atlas never discovers an event,
 * creates rail service, advances a director, or changes the current mission. */
export function atlasPlaces(state: GameState, rememberedPlaces: readonly string[] = [], weather?: Weather): AtlasPlace[] {
  const places: AtlasPlace[] = [];
  const add = (place: Omit<AtlasPlace, 'district' | 'available'> & Partial<Pick<AtlasPlace, 'district' | 'available'>>) => {
    places.push({ ...place, position: point(place.position), district: place.district ?? placeDistrict(place.position),
      available: place.available ?? true });
  };

  // These scenes use independent coordinates. Mainland pins must not appear on
  // their visitor maps simply because a coordinate happens to overlap.
  if (state.lottery.vacation.trip) {
    for (const attraction of ISLAND_ATTRACTIONS) add({ id: `island:${attraction.id}`, name: attraction.name,
      category: attraction.kind === 'return' ? 'travel' : attraction.kind === 'postcard' ? 'activities' : 'services',
      position: attraction, district: ISLAND_NAME, description: attraction.prompt,
      icon: islandStopSigns[attraction.kind],
      status: attraction.postcard && state.lottery.vacation.postcards.includes(attraction.postcard) ? 'POSTCARD COLLECTED' : 'VISITOR STOP' });
    return places;
  }

  const objective = objectiveFor(state, WORLD);
  // Room-local coordinates are not positions on the street map.
  if (objective.target && !state.safehouse.inside && !state.venue) add({ id: 'objective', name: objective.title,
    category: 'story', position: objective.target, description: objective.detail,
    icon: 'diamond', status: 'CURRENT OBJECTIVE' });

  if (isFarShore(state.regional?.finale)) {
    for (const [id, name, position, description, icon] of [
      ['house', 'Crossing House', END_SITES.room, 'Your room above the passenger quay.', 'home'],
      ['radio', 'Radio Repairs', END_SITES.islandRadio, 'The radio repair shop on the island street.', 'radio'],
      ['quay', 'Passenger Quay', END_SITES.pier, 'The public waterfront beyond Crossing House.', 'ferry'],
    ] as const) add({ id: `far-shore:${id}`, name, position, description, category: 'personal', district: 'Far Shore', icon });
    return places.map(place => ({ ...place, district: 'Far Shore' }));
  }

  const county = countyOpen(state), regionStage = stageForChapter(chapterNumber(state.regional));
  const vehicle = state.vehicles.find(car => car.id === state.player.vehicleId);
  const currentPosition = activePosition(state);
  const owner = activeProtagonist(state);

  // Case locations contain only known public addresses and acquired sightings.
  // Inspecting a symbol never spends intelligence or commits a handoff.
  for (const marker of openFileMapMarkers(state)) add({ id: `open-file:${marker.id}`,
    name: marker.label, category: 'activities', position: marker.at, icon: investigationMarkerSigns[marker.kind],
    status: marker.selected ? 'OPEN FILE · SELECTED LEAD' : 'OPEN FILE · KNOWN ADDRESS',
    description: marker.kind === 'deal'
      ? 'The investigator’s liaison meets on the Archive steps. Arrive on foot with pursuit clear, then use the contact or open the dossier to review a deal. Trading a crew’s intelligence has a lasting cost; choosing a route commits nothing.'
      : marker.kind === 'packet'
        ? 'The field copy is physically here. Reach it on foot and use the shown interaction, then leave and clear the police search.'
        : 'The evidence transfer’s known position. Follow the unmarked car through real traffic and stay within sight. An unseen vehicle is marked only where you last observed it.' });
  // Crew addresses require the corresponding earned intelligence lead.
  const collection = state.rivals?.operation;
  if (collection && !state.safehouse.inside && !state.venue) {
    if (collection.phase !== 'carried') add({ id:'rival:collection',
      name:rivalMeeting(collection.gangId)?.name ?? 'Crew collection', category:'activities',
      position:collection.meeting, icon:'rival-ledger', district:districtName(collection.district),
      status:collection.phase === 'marked' ? 'COLLECTION MARKED' : 'LEDGER AT THE MEETING',
      description:'Your accepted crew operation. Approach from another block, reach the physical ledger on foot, then get clear. Review the operation in Pause → Underworld Rivals.' });
    else {
      add({ id:'rival:sell', name:`Ledger buyer · ${RIVAL_FENCE.name}`, category:'activities',
        position:RIVAL_FENCE.at, icon:'rival-buyer', status:collection.handoff === 'sell' ? 'SELECTED HANDOFF' : 'ALTERNATIVE HANDOFF',
        description:`${RIVAL_FENCE.place}. Sell the stolen ledger for $${RIVAL_LIMITS.payout.toLocaleString('en-US')}. Choose Route to the buyer in Underworld Rivals, then arrive on foot with pursuit clear. This atlas entry does not sell the ledger.` });
      add({ id:'rival:expose', name:'Expose the ledger · Community Radio', category:'activities',
        position:RIVAL_EXPOSE.at, icon:'rival-radio', status:collection.handoff === 'expose' ? 'SELECTED HANDOFF' : 'ALTERNATIVE HANDOFF',
        description:`${RIVAL_EXPOSE.place}. Expose the accounts to weaken the crew and reduce its street activity for ${RIVAL_LIMITS.suppression / 60} minutes. No cash is paid. Choose Route to the radio in Underworld Rivals, then arrive on foot with pursuit clear.` });
    }
  }

  add({ id: 'workshop', name: WORKSHOP_LOCATION.name, category: 'services',
    position: vehicle ? WORKSHOP_LOCATION.bay : WORKSHOP_LOCATION.counter, icon: 'bell-auto',
    description: 'Personal vehicle collection, repairs, paint and mechanical setups. Park in the handover bay and visit the signed counter on foot.',
    status: `${state.workshop.cars.length} / ${state.workshop.slots} GARAGE SPACES` });

  for (const service of CITY_SERVICES) add({ id: `service:${service.id}`, name: service.title,
    category: 'services', position: service.position, district: districtName(service.districtId),
    icon: service.kind === 'repair' ? 'repair' : 'clinic',
    description: service.kind === 'repair' ? 'Bring a damaged road vehicle to the service point.' : 'Visit the public treatment point on foot.',
    status: `SERVICE · $${service.price}` });

  for (const store of WEAPON_STORES) {
    if (store.county && !county) continue;
    const reason = holdupServiceReason(state, `weapon:${store.id}`);
    add({ id: `weapon:${store.id}`, name: `Brass & Iron · ${store.name}`, category: 'shops', position: store.position,
      approach: point(store.approach), approachPath: store.approachPath.map(point), district: store.district, icon: 'anvil',
      description: `${store.address}. ${store.tagline} Visit ${store.clerk} on foot for equipment and ammunition.`,
      status: reason ? 'SERVICE SUSPENDED' : 'WEAPONS & SUPPLIES', available: !reason, ...(reason ? { unavailableReason: reason } : {}) });
  }
  for (const store of CLOTHING_STORES) {
    const reason = holdupServiceReason(state, `clothing:${store.id}`);
    add({ id: `clothing:${store.id}`, name: store.name, category: 'shops', position: store.position,
      approach: point(store.approach), approachPath: store.approachPath.map(point), district: store.district, icon: clothierEmblems[store.id],
      description: `${store.address}. ${store.description}`, status: reason ? 'SERVICE SUSPENDED' : 'CLOTHING & FITTING ROOM',
      available: !reason, ...(reason ? { unavailableReason: reason } : {}) });
  }
  const afterHoursBill = nightlifeFrame(state.time, weather);
  const nightlifeEnabled = venueNightlifeEnabled(state);
  for (const venue of VENUES) {
    const position = venueEntrance(venue, WORLD);
    if (!position) continue;
    const restaurant = restaurantByVenue(venue.id), retailer = lotteryRetailer(venue.id);
    const reason = venueNightlifeReason(state, venue);
    const hours = venue.liveHours?.map(hour => `${String(hour).padStart(2, '0')}:00`).join('–');
    const afterHours = nightlifeEnabled ? afterHoursBill.spots.find(spot => spot.venueId === venue.id) : undefined;
    const show = afterHours?.event;
    const venueNightNote = !reason && afterHours ? [show ? `Tonight: ${show.description}` : '',
      afterHours.moment && afterHours.moment.strength > .15 ? `${afterHours.moment.label}. ${afterHours.moment.description}` : '',
      show ? nightlifeProgramNext(show, state.time) : ''].filter(Boolean).join(' ') : '';
    const nightStatus = afterHours ? show && show.phase !== 'finished'
      ? `${nightlifeEventStatus(show)} · ${show.title} · ${nightlifeHoursLabel(show.hours)}`
      : `${nightlifeSpotStatus(afterHours)} · Night crowd ${nightlifeHoursLabel(afterHours.hours)}` : undefined;
    add({ id: `venue:${venue.id}`, name: venue.name, category: restaurant ? 'services' : retailer ? 'shops' : 'activities',
      position, district: districtName(venue.districtId), icon: venueEmblem(venue),
      description: `${venue.address}. ${restaurant ? `${restaurant.specialty}. ${restaurant.menu.length} choices from $${Math.min(...restaurant.menu.map(item => item.price))}.` : venue.description}${venueNightNote ? ` ${venueNightNote}` : ''}`,
      status: reason ? 'CLOSED' : nightStatus ?? (restaurant ? 'RESTAURANT · WALK IN' : retailer ? 'LOTTERY & LOCAL SHOP' : hours ? !nightlifeEnabled ? 'NIGHT PROGRAM PAUSED · ROOM OPEN' : venueIsLive(venue, state.time) ? `LIVE NOW · ${hours}` : `LIVE ${hours} · ROOM OPEN` : 'PUBLIC ROOM · OPEN'),
      available: !reason, ...(reason ? { unavailableReason: reason } : {}) });
  }

  for (const spot of afterHoursBill.spots) {
    if (spot.venueId) continue;
    const reason = nightlifeSpotClosedReason(state, spot);
    const show = nightlifeEnabled && !reason ? spot.event : undefined;
    const moment = nightlifeEnabled && !reason && spot.moment && spot.moment.strength > .15 ? spot.moment : undefined;
    const nextStage = show ? nightlifeProgramNext(show, state.time) : undefined;
    add({ id: `nightlife:${spot.id}`, name: spot.name, category: 'activities', position: spot,
      district: spot.district, icon: nightlifeSpotSigns[spot.kind],
      description: `${spot.description} Night crowd: ${nightlifeHoursLabel(spot.hours)}.${show ? ` Tonight: ${show.title}. ${show.description}` : ' Special performances rotate across the city.'}${moment ? ` ${moment.label}. ${moment.description}` : ''}${nextStage ? ` ${nextStage}.` : ''} Park on the city side and follow the promenade on foot.`,
      status: reason ? 'REGION NOT YET OPEN' : !nightlifeEnabled ? 'NIGHT PROGRAM PAUSED'
        : show && show.phase !== 'finished' ? `${nightlifeEventStatus(show)} · ${show.title} · ${nightlifeHoursLabel(show.hours)}`
        : `${nightlifeSpotStatus(spot)} · ${nightlifeHoursLabel(spot.hours)}`,
      available: !reason, ...(reason ? { unavailableReason: reason } : {}) });
  }

  for (const business of BUSINESSES) {
    const record = state.businesses.records[business.id];
    add({ id: `business:${business.id}`, name: business.name, category: record.owned ? 'personal' : 'activities',
      position: business.desk, district: districtName(business.districtId), icon: 'key',
      description: `${business.contact}: ${business.premise} Visit the dispatch desk on foot.`,
      status: record.owned ? record.treasury > 0 ? `OWNED · $${record.treasury} TO COLLECT` : `OWNED · CHAPTER ${record.chapter} / ${business.missions.length}` : `BUSINESS · $${business.price}` });
  }
  for (const contract of contractsForStage(regionStage)) add({ id: `job:${contract.id}`, name: contract.title,
    category: 'activities', position: cityContactPoint(contract), district: districtName(contract.districtId),
    icon: contract.kind === 'taxi' ? 'taxi' : contract.kind === 'circuit' ? 'flag' : contract.kind === 'salvage' ? 'case' : 'parcel',
    description: `${contract.contact}. ${contract.description}`,
    status: state.city.active?.contractId === contract.id ? 'CURRENT CITY JOB' : `${contract.kind.toUpperCase()} · $${contract.payout}` });

  for (const [index, station] of TRANSIT_STATIONS.entries()) {
    const train = state.rail?.trains.find(train => train.stationIndex === index && train.phase === 'dwelling' && train.doors > .8);
    add({ id: `rail:${station.id}`, name: `${station.name} · Baylink`, category: 'travel', position: station.entrance,
      district: districtName(station.districtId), icon: 'train', description: `${station.subtitle}. Free Vesper Circle service. Walk to the illuminated lift entrance to board.`,
      status: train ? 'TRAIN BOARDING' : 'FREE CITY RAIL' });
  }
  for (const [id, name, position] of [
    ['switchyard', 'Switchyard coach stop', COUNTY.switchyard], ['municipal', 'Municipal coach stop', COUNTY.municipal],
    ...(county ? [['latchford', 'Latchford coach stop', COUNTY.latchford] as const] : []),
  ] as const) add({ id: `bus:${id}`, name, category: 'travel', position, icon: 'bus',
    description: 'The Bellwether shift coach connects the city with Latchford. Wait at the signed stop.',
    status: county ? 'COUNTY COACH' : 'COUNTY CONNECTION LOCKED', available: county,
    ...(!county ? { unavailableReason: 'The county connection opens through the city story and local work.' } : {}) });

  for (const marina of MARINAS) {
    const present = state.vehicles.some(car => isWatercraft(car) && car.health > 0 && !car.driver
      && Math.hypot(car.x - marina.berth.x, car.z - marina.berth.z) < 15);
    add({ id: `marina:${marina.id}`, name: marina.name, category: 'travel', position: marina.access, icon: 'anchor',
      description: `${marina.description} Reach the quay access on land; the ladder connects to the berth.`,
      status: present ? 'VESSEL AT BERTH · DOCK LADDER' : 'PUBLIC DOCK LADDER' });
  }
  for (const pad of HELIPADS) {
    const status = helipadStatus(pad, state.vehicles);
    add({ id: `helipad:${pad.id}`, name: pad.name, category: 'travel', position: vehicle && !vehicle.flight ? pad.approach : pad,
      icon: 'helicopter', description: `${pad.description} Land access is open; aircraft availability follows its actual condition and location.`,
      status: HELIPAD_STATUS_LABEL[status] });
  }

  if (hasHomeKeys(state.safehouse)) add({ id: 'home', name: 'Flat 4 · West Tenements', category: 'personal',
    position: vehicle ? HOME.bay : HOME.door, icon: 'home', description: 'Your flat, steel weapon cabinet and private vehicle bay.', status: 'KEYS HELD' });
  const personalWorld = state.workshop.cars.some(record => record.status === 'out') ? playableWorld(state, WORLD) : WORLD;
  for (const record of state.workshop.cars) {
    if (record.status !== 'out' || record.id === state.player.vehicleId) continue;
    const car = state.vehicles.find(item => item.id === record.id);
    if (!car) continue;
    const region = regionAt(car), crossing = crossingAt(car);
    if (region && REGIONS.indexOf(region) >= regionStage || crossing && REGIONS.findIndex(region => region.id === crossing.region) >= regionStage
      || car.x > COUNTY_EDGE && !region && !crossing && !county) continue;
    const approaches = vehicleExitPositions(car);
    const access = approaches.find(at => clearFootSegment(at, at, personalWorld, .58));
    add({ id: `car:${car.id}`, name: `Your ${resolveVehicleModel(car).name}`, category: 'personal',
      position: access ?? car, icon: 'car', description: 'Your registered car stays where you left it. Bell Auto can recover it into storage.',
      status: car.health <= 0 ? 'WRECKED · WORKSHOP RECOVERY AVAILABLE' : car.driver ? 'IN USE' : `PARKED · ${Math.ceil(car.health)}% CONDITION` });
  }

  const partner = state.partner?.phase !== 'idle' ? partnerView(state) : null;
  if (partner?.active && partner.target) add({ id: `partner:${partner.lead}`, name: `${partner.name} · Ride Together`,
    category: 'personal', position: partner.target, icon: partner.health <= 0 ? 'ride-rescue' : 'ride-crew', description: partner.detail,
    status: partner.statusLabel, available: true });

  for (const race of STREET_RACES) {
    const run = state.racing.active?.raceId === race.id ? state.racing.active : null;
    const meet = state.racing.meet?.raceId === race.id && state.racing.meet.discovered ? state.racing.meet : null;
    if (!run && !meet && !state.racing.known.includes(race.id)) continue;
    add({ id: `race:${race.id}`, name: race.title, category: 'activities', position: race.meet,
      district: race.district, icon: 'flag', description: `${race.description} A race requires an actual crew at the meet.`,
      status: run ? 'RACE IN PROGRESS' : meet ? `CREW PRESENT · $${race.buyIn} ENTRY` : 'DISCOVERED COURSE · NO CREW PRESENT' });
  }
  const night = state.night.active || nightAvailable(state) ? nightView(state) : null;
  if (night) {
    const contact = night.props.find(prop => prop.status === 'target' || prop.status === 'choice');
    if (contact) add({ id: `night:${night.id}`, name: night.title, category: 'activities', position: contact,
      icon: 'alert', description: `${night.phase}. ${contact.label}.`, status: state.night.active ? 'NIGHT WORK IN PROGRESS' : 'LOCAL LEAD' });
  }
  for (const event of RARE_EVENTS) {
    const record = state.rare.records[event.id];
    if (event.owner !== owner || event.region === 'county' && !county || !record?.known) continue;
    const view = rareView(state, event.id), active = state.rare.active?.id === event.id, ambition=isAmbition(event.id);
    const memory=active?state.rare.active!:record;
    const target = active ? view.targets[0] : undefined;
    const ready = !record.completed && (ambition ? ambitionDue(state, record) : record.episode === 0 || record.leftSite && state.rare.eligibleTime >= record.nextAt)
      && rareEligible(state, event.id)&&(!ambition||rareAvailable(state));
    const note=ambition&&!active&&!record.flags.ambitionPaused?ambitionContentNote(state,event.id):null;
    const description=ambition&&(active||record.flags.ambitionPaused)?view.phase:(note?note+' ':'')+(record.outcome||event.cue);
    add({ id: `rare:${event.id}`, name: event.title, category: 'activities', position: target ?? rareAnchor(state, event.id),
      district: ambition?(memory.text.where||event.location):event.location, icon: encounterSign(event.id),
      description:ambition&&record.completed&&record.text.keepsake?description+' '+record.text.keepsake:description,
      status: ambition?(active?'AMBITIONS · IN PROGRESS':record.completed?'AMBITIONS · REMEMBERED':
        ready?record.flags.ambitionPaused?'AMBITIONS · RETURN WHEN READY':'AMBITIONS · READY · '+event.contact:'AMBITIONS · RETURN LATER'):
        active ? `IN PROGRESS · ${view.phase}` : record.completed ? 'PERSONAL MEMORY · CLOSED' : ready ? `KNOWN ENCOUNTER · ${event.contact}` : 'KNOWN ENCOUNTER · RETURN LATER' });
  }
  if (owner === 'mara') {
    const offers = industrialOffers(state);
    for (const id of new Set(offers.map(offer => offer.siteId))) {
      const site = INDUSTRIAL_SITES[id as keyof typeof INDUSTRIAL_SITES];
      if (!site) continue;
      const available = offers.filter(offer => offer.siteId === id);
      add({ id: `industrial:${id}`, name: site.name, category: 'activities', position: site.board,
        district: districtName(site.district), icon: 'hoist', description: available.map(offer => `${offer.title}: ${offer.summary}`).join(' '),
        status: `${available.length} WORK ${available.length === 1 ? 'OFFER' : 'OFFERS'}` });
    }
  }
  if (state.rampage.active || rampageAvailable(state)) {
    for (const offer of state.rampage.active ? [state.rampage.active] : state.rampage.offers) {
      const definition = rampageDefinition(offer.rampageId), location = rampageLocation(offer.locationId);
      if (!definition || !location) continue;
      add({ id: `rampage:${offer.locationId}`, name: definition.title, category: 'activities', position: location.position,
        district: definition.district, icon: 'contract', description: `${location.label}. ${definition.description}`,
        status: state.rampage.active ? 'ACTIVE CONTRACT' : `CONTRACT · $${definition.payout}` });
    }
  }

  if (county) for (const [id, name, position, description, category, icon] of [
    ['produce', 'Wren Packing', COUNTY_WORK.produceDesk, 'Collect produce waybills at the packing apron.', 'activities', 'parcel'],
    ['dairy', 'Rook Beck Dairy', COUNTY_WORK.milkDock, 'Milk deliveries leave from the signed dairy dock.', 'activities', 'parcel'],
    ['garage', 'Latchford Motor', COUNTY_WORK.garageDesk, 'Visit the garage desk for roadside recovery work.', 'activities', 'tow'],
    ['repair', 'Latchford service bay', COUNTY_WORK.repair, 'Bring your vehicle into the service yard for repairs.', 'services', 'repair'],
  ] as const) add({ id: `county:${id}`, name, position, description, category, icon });

  // Public landmarks are already named on the city map. Keep physical records
  // separate and list only records the player actually found.
  for (const landmark of CITY_LANDMARKS.filter(site => ['memorial', 'park', 'civic', 'radio', 'archive', 'market', 'housing'].includes(site.site)))
    add({ id: `landmark:${landmark.id}`, name: landmark.name, category: 'activities', position: landmark.position,
      district: districtName(landmark.districtId), icon: landmark.site === 'radio' ? 'radio' : 'pin',
      description: landmark.description, status: 'PUBLIC LANDMARK' });
  for (const find of CITY_FINDS) {
    if (!state.city.found.includes(find.id)) continue;
    add({ id: `record:${find.id}`, name: find.title, category: 'personal', position: find.position,
      district: districtName(find.districtId), icon: 'journal', description: find.description, status: 'DISCOVERED RECORD' });
  }
  for (const site of SUPPLY_SITES) {
    // An explicitly saved or followed stop remains known through a road detour.
    if (!rememberedPlaces.includes(`supply:${site.id}`) && Math.hypot(site.x - currentPosition.x, site.z - currentPosition.z) > 75) continue;
    const offer = siteOffer(state, site); if (!offer) continue;
    add({ id: `supply:${site.id}`, name: site.place, category: 'services', position: site,
      icon: offer === 'weapon' ? 'case' : 'ammo', description: 'A field supply point you know. Step out and approach the locker to collect available equipment.',
      status: offer === 'weapon' ? 'WEAPON AVAILABLE' : 'AMMUNITION AVAILABLE' });
  }
  return places;
}
