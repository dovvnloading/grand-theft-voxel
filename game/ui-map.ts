import { chapterNumber } from './regions/chapter';
import { partnerView } from './core/partner';
import { drawRivalsMap, rivalsMapDescription } from './ui-rivals';
import { RIVAL_EXPOSE, RIVAL_FENCE } from './rival-content';
import { isFarShore } from './regions/finale';
import { REGIONS,GATEWAYS,stageForChapter } from './regions/world';
import { BOARDWALK_WHEEL } from './boardwalk';
import { paintSign, type Sign } from './ui-art';
import { COUNTY, COUNTY_END, countyOpen } from './bellwether';
import { COUNTY_WORK } from './county-businesses';
import { WORLD, type WorldPoint } from './world';
import { activePosition } from './core/simulation';
import type { GameState } from './core/types';
import { contractsForStage, CITY_SERVICES, CITY_FINDS } from './city-activities';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from './business-properties';
import { WEAPON_STORES } from './weapon-stores';
import { CLOTHING_STORES } from './clothing-stores';
import { clothierEmblems } from './clothing-sign';
import { restaurantByVenue } from './food';
import { VENUES, venueEntrance, venueIsLive } from './venues';
import { venueEntryReason } from './core/venues';
import { CAMPAIGN_LOCATIONS } from './campaign-content';
import { M03_ENCOUNTER } from './m03-content';
import { SUPPLY_SITES, siteOffer } from './supplies';
import { storyView } from './core/people-like-us';
import { nightView } from './core/night-work';
import { nightAvailable } from './core/night-director';
import { crimeActor, crimeMapMarkers } from './core/city-crime';
import { streetRaceView } from './core/street-racing';
import { industrialOffers, industrialView } from './core/industrial';
import { INDUSTRIAL_SITES } from './industrial-world';
import { HELIPADS, helipadStatus } from './helicopter-content';
import { MARINAS, MARINE_BOUNDS } from './marine-world';
import { isWatercraft } from './core/watercraft';
import { drawRailMap } from './ui-rail-transit';
import { drawRampageMap } from './ui-rampage-map';
import { drawContainmentMap } from './ui-containment';
import { drawEmergencyMap } from './ui-emergency-response';
import { drawPoliceHuntArea, drawPoliceHuntContact, policeHuntMapDescription } from './ui-police-hunt';

import { HOME, hasHomeKeys } from './safehouse';
import { WORKSHOP_LOCATION } from './workshop';
import { atlasMapBounds, atlasMapDomain, drawAtlasIsland, drawAtlasTrains, fitAtlasMap, paintAtlasRoute, type AtlasMapView } from './atlas-map';
import { paintChartNames, paintFarShoreChart, paintLocalChart, paintMainlandChart, type ChartBox } from './atlas-cartography';
import { sampleTransitPose, TRANSIT_STATIONS } from './rail-transit';
import { ISLAND_BOUNDS } from './vacation-island';
import { atlasPosition } from './atlas-routing';


function paintAircraft(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, size: number, color: string): void {
  ctx.save(); ctx.translate(x, z); ctx.rotate(heading);
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.fillStyle = '#252428'; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-size * .8, -2); ctx.lineTo(size * .8, -2); ctx.moveTo(0, -size * .65); ctx.lineTo(0, size * .7);
  ctx.moveTo(-size * .35, size * .55); ctx.lineTo(size * .35, size * .55); ctx.stroke(); ctx.restore();
}

function paintBoat(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, size: number, color: string): void {
  ctx.save(); ctx.translate(x, z); ctx.rotate(heading);
  ctx.fillStyle = '#252428'; ctx.strokeStyle = color; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * .57, -size * .16);
  ctx.lineTo(size * .43, size * .8); ctx.lineTo(-size * .43, size * .8); ctx.lineTo(-size * .57, -size * .16);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.fillRect(-size * .2, -size * .12, size * .4, size * .48);
  ctx.restore();
}

export function drawMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], full: boolean, storeId?: string, view?: AtlasMapView): void {
  if (state.lottery?.vacation.trip) {
    // The atlas and a still bring their own framing. The minimap shows the whole cay, with its smaller symbols.
    if (view && (full || view.still)) drawAtlasIsland(canvas, state, route, view);
    else drawAtlasIsland(canvas, state, route, { ...fitAtlasMap(ISLAND_BOUNDS, canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, 12), hidePlaces: false }, .55);
    return;
  }
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  // A still is framed by its caller like the atlas, but carries its own symbols like the minimap.
  const still = !full && !!view?.still, interactive = full && !!view, framed = !!view && (full || still);
  const places = !interactive || !view.hidePlaces;
  const pixelRatio = w / (canvas.clientWidth || w);
  // The atlas canvas scales down in narrow dialogs. Keep its legend readable.
  const symbolScale = framed ? pixelRatio : full ? Math.min(1.9, Math.max(1, pixelRatio)) : 1;
  // A still sets its names last, clear of every symbol. Each symbol leaves its box here as it is drawn.
  const marks: ChartBox[] = view?.avoid?.map(box => ({ x: box.x * pixelRatio, y: box.y * pixelRatio, w: box.w * pixelRatio, h: box.h * pixelRatio })) ?? [];
  const mark = (sx: number, sz: number, size: number) => {
    if (still) marks.push({ x: sx - size / 2 - pixelRatio, y: sz - size / 2 - pixelRatio, w: size + 2 * pixelRatio, h: size + 2 * pixelRatio });
  };
  const mapSign = (name: Sign, sx: number, sz: number, size: number, ink?: string) => {
    mark(sx, sz, size * symbolScale); paintSign(ctx, name, sx, sz, size * symbolScale, ink);
  };
  const bounds = WORLD.bounds;
  const currentVehicle = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId), aircraft = currentVehicle?.flight;
  const marine = isWatercraft(currentVehicle), swimming = !!state.player.swimming && !currentVehicle;
  const p = activePosition(state);
  // A map that follows the player shows this many metres across its short side.
  const follow = state.rail?.ride ? 220 : aircraft ? Math.min(330, 200 + aircraft.altitude * 1.3) : marine ? 220 + Math.min(80, (currentVehicle?.speed ?? 0) * 2) : swimming ? 120 : state.player.vehicleId ? 160 : 76;
  // Nearby places are drawn out to this distance. A still shows everything inside its frame.
  const span = view?.still ? Math.hypot(w, h) / (2 * view.scale * pixelRatio) : follow;
  // The route wears the atlas's cased line on every map, slimmer where the map is small.
  const routeWeight = framed ? pixelRatio : pixelRatio * .6;
  /** The player's arrow and the drawn route are symbols too: no name is set across them. */
  /** A live label beside a symbol, on the dark plate the other live labels use. */
  const tag = (label: string, sx: number, sz: number, ink: string) => {
    ctx.save(); ctx.font = `bold ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const width = ctx.measureText(label).width;
    ctx.fillStyle = '#18151bf0'; ctx.fillRect(sx, sz - 9 * symbolScale, width + 10 * symbolScale, 18 * symbolScale);
    ctx.fillStyle = ink; ctx.fillText(label, sx + 5 * symbolScale, sz); ctx.restore();
  };
  const markRoute = (x: (v: number) => number, z: (v: number) => number) => {
    mark(x(p.x), z(p.z), 30 * pixelRatio);
    for (let index = 1; index < route.length; index++) {
      const ax = x(route[index - 1].x), az = z(route[index - 1].z), bx = x(route[index].x), bz = z(route[index].z);
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (10 * pixelRatio)));
      for (let step = 0; step <= steps; step++) mark(ax + (bx - ax) * step / steps, az + (bz - az) * step / steps, 9 * pixelRatio);
    }
  };
  if(isFarShore(state.regional?.finale)){
    const scale = framed ? view.scale * pixelRatio : Math.min(w, h) / follow;
    const midX = framed ? view.center.x : p.x, midZ = framed ? view.center.z : p.z;
    const x=(v:number)=>w/2+(v-midX)*scale,z=(v:number)=>h/2+(v-midZ)*scale;
    markRoute(x, z);
    paintFarShoreChart(ctx, { width: w, height: h, center: { x: midX, z: midZ }, scale, ratio: pixelRatio, lettering: framed, avoid: marks, still });
    paintAtlasRoute(ctx, route, x, z, routeWeight);
    if (!interactive) {
      if (route.length) { const end = route.at(-1)!; mapSign('diamond', x(end.x), z(end.z), 18, '#ff98af'); }
      ctx.save();ctx.translate(x(p.x),z(p.z));ctx.rotate(state.player.heading);mapSign('heading',0,0,still?26:29);ctx.restore();
    }
    canvas.setAttribute('aria-label','Crossing House, radio repair shop and passenger quay. Walking route shown.');return;
  }
  const pass=countyOpen(state), east=pass?COUNTY_END:bounds.maxX;
  const regions=REGIONS.slice(0,stageForChapter(chapterNumber(state.regional)));
  const north=Math.min(bounds.minZ,...regions.map(r=>r.bounds.minZ)),south=Math.max(MARINE_BOUNDS.maxZ,bounds.maxZ,...regions.map(r=>r.bounds.maxZ)),right=Math.max(east,...regions.map(r=>r.bounds.maxX));
  const scale = framed ? view.scale * pixelRatio : full ? Math.min(w / (right-bounds.minX + 50), h / (south-north + 70)) : Math.min(w, h) / span;
  const cx = framed ? view.center.x : full ? (bounds.minX + right) / 2 : p.x, cz = framed ? view.center.z : full ? (north + south) / 2 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  // Every mainland map is the surveyed sheet. The atlas keeps its finished sheet between
  // frames. A still takes its names once its symbols are down; the minimap is too small to carry any.
  const sheet = { width: w, height: h, center: { x: cx, z: cz }, scale, ratio: pixelRatio, avoid: marks }, access = { county: pass, regions };
  if (interactive) paintMainlandChart(ctx, sheet, access);
  else paintLocalChart(ctx, { ...sheet, lettering: full }, access);
  markRoute(x, z);
  // Live layers start from one known pen, whatever the last frame left behind.
  ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#e5e4e8'; ctx.strokeStyle = '#a9a8ac'; ctx.lineWidth = 1;
  if(places)for(const at of [COUNTY.switchyard,COUNTY.municipal,...(pass?[COUNTY.latchford]:[])]) {
    mapSign('bus', x(at.x), z(at.z), 15, pass ? '#d5d5d8' : '#a2a2a5');
  }
  if(pass && places){
    for(const p of [COUNTY_WORK.produceDesk, COUNTY_WORK.milkDock])mapSign('case',x(p.x),z(p.z),13);
    mapSign('repair',x(COUNTY_WORK.repair.x),z(COUNTY_WORK.repair.z),14);
    if(!full && state.county.connection==='waiting')mapSign('case',x(COUNTY_WORK.dispatch.x),z(COUNTY_WORK.dispatch.z),12);
  }
  if(places && pass && state.county.parked && state.county.parked.id!==state.player.vehicleId){
    const car=state.vehicles.find(v=>v.id===state.county.parked?.id);
    if (car) mapSign('car', x(car.x), z(car.z), 17);
  }
  if(!interactive&&regions.some(r=>r.id==='saltmere')&&Math.abs(p.x-1840)<span&&Math.abs(p.z-770)<span+170)mapSign('pier', x(BOARDWALK_WHEEL.x), z(BOARDWALK_WHEEL.z), 17, '#f2eff3');
  for(const gate of GATEWAYS){
    if(regions.some(r=>r.id===gate.region)||!(gate.from==='vesper'||gate.from==='county'&&pass||regions.some(r=>r.id===gate.from)))continue;
    if(!full&&Math.hypot(gate.limit.x-p.x,gate.limit.z-p.z)>span)continue;
    const gx=x(gate.limit.x),gz=z(gate.limit.z),size=full?4:6;
    ctx.strokeStyle='#a9a8ac';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gx-size,gz-size*.55);ctx.lineTo(gx+size,gz+size*.55);ctx.moveTo(gx-size,gz+size*.55);ctx.lineTo(gx+size,gz-size*.55);ctx.stroke();
  }
  if (state.campaign.stage === 'm02_choice') {
    const receiving = CAMPAIGN_LOCATIONS.cargoDropoff, sx = x(receiving.x), sz = z(receiving.z);
    mapSign('case', sx, sz, 16);
    if (full) tag('EAST RECEIVING', sx + 12 * symbolScale, sz, '#e5e4e8');
  }
  // The perimeter uses actual collision segments, leaving its two real gaps visible.
  if (state.campaign.m02Complete) {
    for (const [point, color] of [[M03_ENCOUNTER.entry, '#adadb0'], [M03_ENCOUNTER.quietExit, '#d4d4d7']] as const) {
      mapSign('pin', x(point.x), z(point.z), full ? 14 : 17, color);
    }
  }
  drawPoliceHuntArea(ctx, state, x, z, scale, symbolScale);
  paintAtlasRoute(ctx, route, x, z, routeWeight, marine || swimming);
  // The atlas marks its own destination. Every other map ends the route in a diamond.
  if (!interactive && route.length) { const end = route.at(-1)!; mapSign('diamond', x(end.x), z(end.z), 19, '#ff98af'); }
  // Public work boards list only jobs whose prerequisites are met.
  const workSites = new Set(industrialOffers(state).map(mission => mission.siteId));
  if (places && state.protagonists.active === 'mara') for (const id of workSites) {
    const site = INDUSTRIAL_SITES[id as keyof typeof INDUSTRIAL_SITES];
    if (!site || !full && Math.hypot(site.board.x - p.x, site.board.z - p.z) > span) continue;
    mapSign('hoist', x(site.board.x), z(site.board.z), full ? 18 : 21);
  }
  const work = industrialView(state);
  if (state.industrial.active && work) for (const target of work.targets) {
    if (target.status === 'spent') continue;
    mapSign('diamond', x(target.x), z(target.z), full ? 13 : 17, target.status === 'choice' ? '#cccbcf' : '#f19cb0');
  }
  // The director reveals a meet through proximity, never through opening the atlas.
  const partner = state.partner?.phase !== 'idle' ? partnerView(state) : null;
  if (partner?.active && partner.target) {
    const target = partner.target;
    mapSign('companion', x(target.x), z(target.z), full ? 20 : 23, partner.health <= 0 ? '#f2bdcb' : '#eee6d6');
    if (full) tag(`${partner.name.toUpperCase()} · ${partner.statusLabel.toUpperCase()}`, x(target.x) + 14 * symbolScale, z(target.z), '#e8d6dc');
  }
  const racing = streetRaceView(state);
  const racingDescription = racing ? !racing.run ? `${racing.definition.title}, discovered night meet.`
    : racing.run.phase === 'escape' ? `${racing.definition.title}. The race has ended. Exclamation marks identify hostile rival cars.`
      : racing.run.phase === 'finished' ? `${racing.definition.title}. ${racing.result ? 'Official result recorded.' : 'Official timing pending.'}`
        : `${racing.definition.title}. Position ${racing.position} of ${racing.total}. Next gate ${(racing.run.passed % racing.definition.route.length) + 1} of ${racing.definition.route.length}. Numbered circles identify rivals by place.` : '';
  const mapLabel = `${full ? 'Harbor and street atlas. Anchors mark seven boardable marinas and dock ladders. Boat silhouettes mark water traffic; crimson silhouettes identify police boats in pursuit. Helicopters mark landing sites. Crane hooks mark industrial dispatch boards' : marine || swimming ? 'Navigable harbor near your position. Anchors mark dock ladders and berths' : 'Streets near your position'}. ${state.industrial.active && work ? work.title + '. ' + work.stage : racingDescription || (marine || swimming ? 'A dashed route leads through navigable water to a landing.' : 'Current objective route shown.')}`;
  const accessibleMapLabel = mapLabel + (partner?.active ? ` The companion marker locates ${partner.name}: ${partner.statusLabel}.` : '')
    + rivalsMapDescription(state)
    + (state.rampage?.offers.length || state.rampage?.active ? ' Skull badges mark rotating Rampage contracts. The dashed ring marks an active contract zone. Diamonds mark demolition targets.' : '') + policeHuntMapDescription(state);
  if (canvas.getAttribute('aria-label') !== accessibleMapLabel) canvas.setAttribute('aria-label', accessibleMapLabel);
  if (racing && (places || racing.run)) {
    const race = racing.definition, run = racing.run;
    const color = '#f598aa';
    ctx.save();
    if (run && run.phase !== 'escape' && run.phase !== 'finished') {
      ctx.strokeStyle = color; ctx.lineWidth = full ? 2 : 3; ctx.globalAlpha = .65;
      ctx.setLineDash(full ? [5 * symbolScale, 3 * symbolScale] : [5, 3]);
      ctx.beginPath();
      race.route.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z)));
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      if (full) {
        ctx.fillStyle = color;
        race.route.forEach((from, index) => {
          const to = race.route[(index + 1) % race.route.length], length = Math.hypot(to.x - from.x, to.z - from.z);
          const dx = (to.x - from.x) / Math.max(1, length), dz = (to.z - from.z) / Math.max(1, length);
          const sx = x((from.x + to.x) / 2), sz = z((from.z + to.z) / 2), size = 4 * symbolScale;
          ctx.beginPath(); ctx.moveTo(sx + dx * size, sz + dz * size);
          ctx.lineTo(sx - dx * size - dz * size * .7, sz - dz * size + dx * size * .7);
          ctx.lineTo(sx - dx * size + dz * size * .7, sz - dz * size - dx * size * .7); ctx.closePath(); ctx.fill();
        });
      }
      const gate = racing.nextGate;
      if (gate) {
        const sx = x(gate.x), sz = z(gate.z), radius = (full ? 8 : 10) * symbolScale;
        ctx.fillStyle = '#17151bed'; ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#efeef2'; ctx.font = `bold ${Math.round(11 * symbolScale)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(run.passed === race.route.length * race.laps - 1 ? 'F' : String((run.passed % race.route.length) + 1), sx, sz);
      }
    }
    if (run && (run.phase !== 'finished' || !run.result)) {
      for (const rival of run.rivals) {
        const car = state.vehicles.find(vehicle => vehicle.id === rival.vehicleId);
        if (!car || rival.retired) continue;
        const standing = racing.standings.find(driver => driver.id === rival.id);
        const sx = x(car.x), sz = z(car.z);
        ctx.fillStyle = '#17151b'; ctx.strokeStyle = rival.anger >= .68 ? '#bcbbbf' : color; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sz, (full ? 6 : 7) * symbolScale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e5e4e8'; ctx.font = `bold ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(run.phase === 'escape' ? rival.anger >= .68 ? '!' : '·' : String(standing?.place ?? ''), sx, sz);
      }
    }
    if (!run || run.phase === 'countdown') {
      const sx = x(race.meet.x), sz = z(race.meet.z), size = (full ? 18 : 22) * symbolScale;
      ctx.fillStyle = '#1a171bed'; ctx.fillRect(sx - size / 2 - 3, sz - size / 2 - 3, size + 6, size + 6);
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.strokeRect(sx - size / 2 - 3, sz - size / 2 - 3, size + 6, size + 6);
      mark(sx, sz, size + 6); paintSign(ctx, 'flag', sx, sz, size, color);
      if (full) {
        ctx.font = `bold ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const label = race.title.toUpperCase(), labelWidth = ctx.measureText(label).width;
        ctx.fillStyle = '#18151bf0'; ctx.fillRect(sx + size / 2 + 8, sz - 11 * symbolScale, labelWidth + 10, 22 * symbolScale);
        ctx.fillStyle = color; ctx.fillText(label, sx + size / 2 + 13, sz);
      }
    }
    ctx.restore();
  }
  if(interactive && !places) drawAtlasTrains(ctx, state, x, z, symbolScale);
  else drawRailMap(ctx, state, x, z, full, symbolScale);
  drawEmergencyMap(ctx, state, x, z, full, symbolScale);
  if(places || state.rampage?.active)drawRampageMap(ctx, state, x, z, scale, full, symbolScale);
  const personalIds = new Set(state.workshop?.cars.filter(car => car.status === 'out').map(car => car.id) ?? []);
  const containmentIds = new Set(state.containment?.blocks.filter(block => block.phase !== 'withdrawing')
    .flatMap(block => block.vehicleIds) ?? []);
  for (const vehicle of state.vehicles) {
    if (personalIds.has(vehicle.id) && vehicle.id !== state.player.vehicleId) {
      if (places && (full || Math.hypot(vehicle.x - p.x, vehicle.z - p.z) <= span))
        mapSign('car', x(vehicle.x), z(vehicle.z), full ? 16 : 20, vehicle.health > 0 ? '#d9b577' : '#c58678');
      continue;
    }
    if (isWatercraft(vehicle)) {
      if (vehicle.id === state.player.vehicleId || !full && Math.hypot(vehicle.x - p.x, vehicle.z - p.z) > span) continue;
      const police = vehicle.driver === 'police' && state.wanted.phase !== 'clear' && !vehicle.marine?.retiring;
      const ink = vehicle.health <= 0 ? '#737276' : police ? state.wanted.phase === 'search' ? '#dac5cc' : '#ff758d'
        : vehicle.marine?.claimed ? '#f1eef4' : vehicle.driver === 'police' ? '#b8adb5' : '#9a979e';
      paintBoat(ctx, x(vehicle.x), z(vehicle.z), vehicle.heading, (full ? 5 : 7) * symbolScale, ink);
      continue;
    }
    if (vehicle.flight) {
      if (vehicle.health <= 0 || vehicle.id === state.player.vehicleId) continue;
      const police = vehicle.role === 'police' && vehicle.driver === 'police' && !vehicle.flight.retiring && state.wanted.phase !== 'clear';
      const parked = vehicle.role !== 'police' && vehicle.flight.claimed
        && !HELIPADS.some(pad => Math.hypot(vehicle.x - pad.x, vehicle.z - pad.z) < pad.radius + 1);
      if (!police && !parked) continue;
      const color = police ? state.wanted.phase === 'search' ? '#dac5cc' : '#ff758d' : '#cccbcf';
      paintAircraft(ctx, x(vehicle.x), z(vehicle.z), vehicle.heading, (full ? 9 : 11) * symbolScale, color);
      continue;
    }
    if (vehicle.role !== 'police' || state.wanted.phase === 'clear' || containmentIds.has(vehicle.id)) continue;
    mapSign('beacon', x(vehicle.x), z(vehicle.z), full ? 15 : 19, state.wanted.phase === 'search' ? '#dac5cc' : '#f34a6a');
  }
  for (const ped of state.peds) {
    if (ped.id.startsWith('emergency-crew-')) continue;
    if (ped.mode === 'riding') continue;
    if (ped.role === 'incident-hostile' || ped.role === 'incident-local') {
      if (ped.health <= 0 || full || Math.hypot(ped.x-p.x,ped.z-p.z)>48) continue;
      const crime = crimeActor(state, ped.id);
      if (crime && !crime.revealed) continue;
      mapSign(crime?.role === 'responder' ? 'beacon' : 'walk', x(ped.x), z(ped.z), 14,
        crime?.role === 'responder' ? '#cccbcf' : ped.role === 'incident-hostile' ? '#f34a6a' : '#dbdbde');
    } else if (ped.role === 'guard') {
      if (full || ped.mode === 'retreat' || ped.health <= 0 || Math.hypot(ped.x - p.x, ped.z - p.z) > 40) continue;
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(ped.heading);
      ctx.fillStyle = ped.awareness > .5 ? 'rgba(154, 154, 157, .16)' : 'rgba(181, 181, 184, .1)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, M03_ENCOUNTER.guardSightRange * scale, -Math.PI / 2 - M03_ENCOUNTER.guardHalfAngle, -Math.PI / 2 + M03_ENCOUNTER.guardHalfAngle); ctx.closePath(); ctx.fill();
      ctx.restore();
      mapSign('walk', x(ped.x), z(ped.z), 14, ped.mode === 'chase' || ped.mode === 'windup' ? '#f34a6a' : '#a7a7aa');
    } else if (ped.role === 'officer') {
      // Marr's men appear on the map only once they move on Mara.
      if (ped.mode === 'waiting' || ped.mode === 'retreat' || ped.health <= 0 || !full && Math.hypot(ped.x - p.x, ped.z - p.z) > 60) continue;
      mapSign('beacon', x(ped.x), z(ped.z), 14, ped.mode === 'chase' || ped.mode === 'windup' ? '#f34a6a' : '#afafb2');
    } else if (state.campaign.workerRecruited || state.campaign.stage === 'm03_reach_worker') {
      mapSign('companion', x(ped.x), z(ped.z), 14, ped.mode === 'downed' ? '#f34a6a' : '#edecef');
    }
  }
  // Real pickup and service coordinates are shared with interaction and persistence.
  if (places) for (const venue of VENUES) {
    const at = venueEntrance(venue, WORLD);
    if (!at || venueEntryReason(state, venue) || !full && Math.hypot(at.x - p.x, at.z - p.z) > span) continue;
    const selected = state.venueWaypoint === venue.id, sx = x(at.x), sz = z(at.z);
    const dining = !!restaurantByVenue(venue.id);
    const ink = selected ? '#ff98af' : venue.liveHours && venueIsLive(venue, state.time) ? '#ffffff' : '#d6d4da';
    const size = (selected ? 24 : full ? 16 : 19) * symbolScale;
    ctx.save();
    ctx.fillStyle = '#2d2c30f0'; ctx.strokeStyle = ink; ctx.lineWidth = selected ? 2 : 1;
    ctx.fillRect(sx - size / 2 - 2, sz - size / 2 - 2, size + 4, size + 4);
    ctx.strokeRect(sx - size / 2 - 2, sz - size / 2 - 2, size + 4, size + 4);
    mark(sx, sz, size + 4); paintSign(ctx, dining ? 'dining' : 'door', sx, sz, size, ink);
    if (full && selected) {
      const label = venue.name.toUpperCase(), baseline = sz + 24 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#2d2c30f5'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (places) for (const branch of WEAPON_STORES) {
    if (branch.county && !pass) continue;
    if (!full && Math.hypot(branch.position.x - p.x, branch.position.z - p.z) > span) continue;
    const sx = x(branch.position.x), sz = z(branch.position.z), selected = branch.id === storeId;
    ctx.save();
    const radius = (selected ? 14 : 11) * symbolScale;
    ctx.fillStyle = selected ? '#d56a84' : '#96929b';
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill();
    mapSign('anvil', sx, sz, selected ? 24 : 19, selected ? '#f9bdcd' : '#dad9dd');
    if (selected) { ctx.strokeStyle = '#f9bdcd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sz, radius + 3 * symbolScale, 0, Math.PI * 2); ctx.stroke(); }
    if (full && selected) {
      const label = branch.name.toUpperCase(), baseline = sz + 22 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#221d1bf2'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = '#f9bdcd'; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (places) for (const store of CLOTHING_STORES) {
    if (!full && Math.hypot(store.position.x - p.x, store.position.z - p.z) > span) continue;
    const sx = x(store.position.x), sz = z(store.position.z), selected = store.id === storeId;
    const ink = selected ? '#ff98af' : '#e6e4e8';
    const radius = (selected ? 14 : 11) * symbolScale;
    ctx.save();
    ctx.fillStyle = '#252428'; ctx.strokeStyle = ink; ctx.lineWidth = (selected ? 2 : 1.4) * symbolScale;
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (selected) { ctx.beginPath(); ctx.arc(sx, sz, radius + 3 * symbolScale, 0, Math.PI * 2); ctx.stroke(); }
    mapSign(selected ? clothierEmblems[store.id] : 'hanger', sx, sz, selected ? 22 : 17, ink);
    if (full && selected) {
      const label = store.name.toUpperCase(), baseline = sz + 23 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#252428f2'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (places) for (const business of BUSINESS_PROPERTIES) {
    if (!full && Math.hypot(business.desk.x - p.x, business.desk.z - p.z) > span) continue;
    const selected = state.businesses?.trackedId === business.id || state.businesses?.active?.businessId === business.id;
    const owned = state.businesses?.records[business.id]?.owned;
    const sx = x(business.desk.x), sz = z(business.desk.z), color = selected ? '#ff98af' : owned ? '#f1eef4' : '#aaa7af';
    ctx.save();
    mapSign('key', sx, sz, selected ? 23 : 18, color);
    ctx.strokeStyle = color; ctx.lineWidth = selected ? 2 : 1;
    const frame = 12 * symbolScale; ctx.strokeRect(sx - frame, sz - frame, frame * 2, frame * 2);
    if (owned) { ctx.fillStyle = color; ctx.fillRect(sx - frame, sz + frame - 2 * symbolScale, frame * 2, 2 * symbolScale); }
    if (full) {
      const left = sx > w * .64, label = business.name.toUpperCase();
      ctx.font = `600 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = left ? 'right' : 'left';
      const width = ctx.measureText(label).width, offset = 17 * symbolScale, baseline = sz + 3 * symbolScale;
      ctx.fillStyle = '#1b1b1eed'; ctx.fillRect(left ? sx - offset - width - 5 : sx + offset - 5, sz - 9 * symbolScale, width + 10, 17 * symbolScale);
      ctx.fillStyle = color; ctx.fillText(label, sx + (left ? -offset : offset), baseline);
    }
    ctx.restore();
  }
  if (places && (full || Math.hypot(VESPER_HOSPITAL.position.x - p.x, VESPER_HOSPITAL.position.z - p.z) <= span)) {
    const sx = x(VESPER_HOSPITAL.position.x), sz = z(VESPER_HOSPITAL.position.z);
    mapSign('clinic', sx, sz, 17, '#cccbcf');
    if (full) {
      ctx.save(); ctx.font = `600 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      ctx.fillStyle = '#cccbcf'; ctx.fillText('VESPER GENERAL', sx + 13 * symbolScale, sz + 3 * symbolScale); ctx.restore();
    }
  }
  if (places) for (const job of contractsForStage(regions.length)) {
    const selected = state.city?.active?.contractId === job.id;
    if (!full && Math.hypot(job.start.x - p.x, job.start.z - p.z) > span) continue;
    mapSign('cash', x(job.start.x), z(job.start.z), selected ? 22 : 16, selected ? '#ff98af' : '#dbdbde');
  }
  if (places) for (const service of CITY_SERVICES) {
    if (!full && Math.hypot(service.position.x - p.x, service.position.z - p.z) > span) continue;
    const sx = x(service.position.x), sz = z(service.position.z);
    mapSign(service.kind === 'repair' ? 'repair' : 'clinic', sx, sz, 16, '#dbdbde');
  }
  if (places && (full || Math.hypot(WORKSHOP_LOCATION.bay.x - p.x, WORKSHOP_LOCATION.bay.z - p.z) <= span)) {
    const selected = storeId === 'personal-workshop';
    const sx = x(WORKSHOP_LOCATION.bay.x), sz = z(WORKSHOP_LOCATION.bay.z);
    mapSign('bell-auto', sx, sz, selected ? 24 : 18, selected ? '#ff98af' : '#e2dfe4');
    if (full && selected) {
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(10 * symbolScale)}px monospace`;
      const label = 'BELL AUTO', width = ctx.measureText(label).width;
      ctx.fillStyle = '#202829'; ctx.fillRect(sx + 14 * symbolScale, sz - 9 * symbolScale, width + 12, 18 * symbolScale);
      ctx.fillStyle = '#eeeaf1'; ctx.fillText(label, sx + 14 * symbolScale + 6, sz); ctx.restore();
    }
  }
  if (places) for (const find of CITY_FINDS) {
    const found = state.city?.found.includes(find.id);
    if (full ? !found : !found && Math.hypot(find.position.x - p.x, find.position.z - p.z) > 38) continue;
    mapSign('diamond', x(find.position.x), z(find.position.z), 13, found ? '#b1b1b4' : '#eaeaed');
  }
  if (places) for (const site of SUPPLY_SITES) {
    const distance = Math.hypot(site.x - p.x, site.z - p.z);
    if (distance > (full ? 75 : 38)) continue;
    const offer = siteOffer(state, site);
    if (!offer) continue;
    const sx = Math.round(x(site.x)), sz = Math.round(z(site.z));
    mapSign(offer === 'weapon' ? 'case' : 'ammo', sx, sz, 17, '#d5d5d8');
  }
  const night = state.night.active || nightAvailable(state) ? nightView(state) : null;
  const chapter=storyView(state);
  if (night || chapter) {
    ctx.save();
    for (const prop of [...(night?.props??[]),...(chapter?.props??[])]) {
      if (prop.status !== 'target' && prop.status !== 'choice') continue;
      const offer = prop.kind === 'contact', radius = offer ? 8 : 5;
      if (!places && offer && !state.night.active && !chapter) continue;
      let sx = x(prop.x), sz = z(prop.z);
      if (offer && !full) {
        const dx=sx-w/2, dz=sz-h/2;
        const edge=Math.max(1,Math.abs(dx)/(w/2-14*symbolScale),Math.abs(dz)/(h/2-14*symbolScale));
        sx=w/2+dx/edge; sz=h/2+dz/edge;
      }
      mapSign(offer ? 'alert' : 'diamond', sx, sz, radius * 2 + 4, '#f3cedb');
      if (full && chapter?.props.includes(prop)) tag(prop.label, sx + (radius + 6) * symbolScale, sz, '#e5e4e8');
    }
    ctx.restore();
  }
  if (places && hasHomeKeys(state.safehouse)) {
    const sx = x(HOME.door.x), sz = z(HOME.door.z);
    mapSign('home', sx, sz, 18, '#dbdbde');
    if (full) tag('FLAT 4', sx + 13 * symbolScale, sz, '#e6e6e9');
  }
  // Only scenes actually noticed by Mara have a mark. Quiet offenders do not
  // reveal themselves simply because the player has opened the atlas.
  for (const marker of crimeMapMarkers(state)) {
    const sx = x(marker.at.x), sz = z(marker.at.z);
    const recovery = marker.kind === 'recovery';
    const ink = marker.kind === 'threat' ? '#ef93a8' : recovery ? '#dad9dd' : '#bcbbbf';
    ctx.save();
    ctx.strokeStyle = ink; ctx.lineWidth = marker.kind === 'threat' ? 2 : 1;
    ctx.beginPath(); ctx.arc(sx, sz, (full ? 11 : 13) * symbolScale, 0, Math.PI * 2); ctx.stroke();
    mapSign(recovery ? 'case' : 'alert', sx, sz, full ? 17 : 19, ink);
    if (full) {
      ctx.font = `600 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      const label = recovery ? 'PROPERTY RECOVERY' : marker.label.toUpperCase();
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#1b1b1ef0'; ctx.fillRect(sx + 13 * symbolScale, sz - 10 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx + 18 * symbolScale, sz + 2 * symbolScale);
    }
    ctx.restore();
  }
  drawRivalsMap(ctx, state, x, z, full, symbolScale);
  const rivalOperation = state.rivals?.operation;
  if (still && rivalOperation && !state.safehouse.inside && !state.venue) {
    const positions = rivalOperation.phase === 'carried' ? [RIVAL_FENCE.at, RIVAL_EXPOSE.at] : [rivalOperation.meeting];
    for (const at of positions) mark(x(at.x), z(at.z), 24 * symbolScale);
  }
  const dockLabels = ['FERRY', 'NETTERS', 'BREAKWATER', 'BLUE HOUR', 'LIFEBOAT', 'BRINE', 'PATROL'];
  if (places) for (const [index, dock] of MARINAS.entries()) {
    if (!full && Math.hypot(dock.berth.x - p.x, dock.berth.z - p.z) > span) continue;
    const selected = storeId === dock.id, sx = x(dock.access.x), sz = z(dock.access.z);
    const available = state.vehicles.some(car => isWatercraft(car) && car.health > 0
      && Math.hypot(car.x - dock.berth.x, car.z - dock.berth.z) < 15);
    const ink = selected ? '#ff98af' : available ? '#dad9dd' : '#a9a8ac';
    mapSign('anchor', sx, sz, full ? 18 : 22, ink);
    if (full) {
      const baseline = sz + (index % 2 ? 33 : 20) * symbolScale;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(8 * symbolScale)}px monospace`;
      const label = dockLabels[index], width = ctx.measureText(label).width;
      ctx.fillStyle = '#252428ee'; ctx.fillRect(sx - width / 2 - 4, baseline - 6 * symbolScale, width + 8, 12 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline); ctx.restore();
    }
  }
  if (places) for (const pad of HELIPADS) {
    if (!full && Math.hypot(pad.x - p.x, pad.z - p.z) > span) continue;
    const sx = x(pad.x), sz = z(pad.z), selected = storeId === pad.id, radius = (selected ? 13 : full ? 10 : 11) * symbolScale;
    const available = helipadStatus(pad, state.vehicles) === 'ready';
    ctx.save(); ctx.fillStyle = '#252428'; ctx.strokeStyle = selected ? '#ff98af' : available ? '#cccbcf' : '#97969a'; ctx.lineWidth = selected ? 2.3 : 1.5;
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = selected ? '#ff98af' : available ? '#e5e4e8' : '#a9a8ac'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    mark(sx, sz, radius * 2); paintSign(ctx, 'helicopter', sx, sz, radius * 1.75, selected ? '#ff98af' : available ? '#f2f1f3' : '#bcbbbf');
    if (full) {
      const label = pad.shortName, baseline = sz + 20 * symbolScale;
      ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`;
      const labelWidth = ctx.measureText(label).width;
      ctx.fillStyle = '#252428ee'; ctx.fillRect(sx - labelWidth / 2 - 5, baseline - 7 * symbolScale, labelWidth + 10, 14 * symbolScale);
      ctx.fillStyle = selected ? '#ff98af' : '#dad9dd'; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (still) {
    for (const station of TRANSIT_STATIONS) { const pose = sampleTransitPose(station.distance); mark(x(pose.x), z(pose.z), 14 * symbolScale); }
    paintChartNames(ctx, sheet, access);
  }
  // The interactive atlas paints these above its selectable destinations.
  if (!interactive) {
    drawPoliceHuntContact(ctx, state, x, z, full, symbolScale);
    drawContainmentMap(ctx, state, x, z, scale, full, symbolScale);
  }
  if (marine && currentVehicle) { paintBoat(ctx, x(p.x), z(p.z), currentVehicle.heading, (full ? 9 : 12) * symbolScale, '#ffffff'); return; }
  ctx.save(); ctx.translate(x(p.x), z(p.z));
  const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
  ctx.rotate(vehicle?.heading ?? state.player.heading);
  mapSign('heading', 0, 0, full ? 24 : still ? 26 : 29);
  ctx.restore();
}

/** CSS pixels per metre below which the houses of a small island stop reading. */
const STILL_ISLAND_SCALE = 1.8;

/** Gives a canvas one backing pixel per device pixel of the box it is laid out in. False while it has no box. */
export function fitCanvasToBox(canvas: HTMLCanvasElement): boolean {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return false;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const pixelsWide = Math.round(width * ratio), pixelsHigh = Math.round(height * ratio);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) { canvas.width = pixelsWide; canvas.height = pixelsHigh; }
  return true;
}

/**
 * Paints a map that is drawn once and then left on screen: the ground around
 * the player, or the whole of a small island. The canvas takes the size of its
 * own box, so the picture is as sharp as the atlas at any window size. Names
 * keep clear of `cover`, a caption laid over the canvas, in CSS pixels.
 */
export function drawStillMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], storeId?: string, cover?: ChartBox): void {
  if (!fitCanvasToBox(canvas)) return;
  const width = canvas.clientWidth, height = canvas.clientHeight, avoid = cover && [cover];
  // An island is shown whole where its buildings still read at that size, and around the player where they would not.
  const island = atlasMapDomain(state) === 'mainland' ? null : fitAtlasMap(atlasMapBounds(state), width, height, 22);
  const view: AtlasMapView = island && island.scale >= STILL_ISLAND_SCALE ? { ...island, hidePlaces: false, still: true }
    : island ? { center: atlasPosition(state), scale: STILL_ISLAND_SCALE, still: true, avoid }
    : { center: { ...activePosition(state) }, scale: Math.max(.9, Math.min(1.5, Math.min(width, height) / 380)), still: true, avoid };
  drawMap(canvas, state, route, false, storeId, view);
}
