import { chapterNumber } from './regions/chapter';
import { isFarShore, FAR_SHORE, END_SITES } from './regions/finale';
import { stormSites } from './regions/storm-sites';
import { REGIONS,GATEWAYS,stageForChapter } from './regions/world';
import { BOARDWALK_DECK_PANELS, BOARDWALK_SHOPS, BOARDWALK_WHEEL, BOARDWALK_CAROUSEL } from './boardwalk';
import { interfaceArt, signCell, type Sign } from './ui-art';
import { drawIslandMap } from './ui-island-map';
import { COUNTY, COUNTY_EDGE, COUNTY_END, COUNTY_ROADS, COUNTY_BUILDINGS, EAST_BANK, countyOpen } from './bellwether';
import { COUNTY_HAMLETS, DRAINS, FIELD_PARCELS, POOLS, poolBank, tidalEdge } from './county-land';
import { COUNTY_WORK } from './county-businesses';
import { WORLD, type WorldPoint } from './world';
import { activePosition } from './core/simulation';
import type { GameState } from './core/types';
import { CITY_DISTRICTS } from './city-content';
import { contractsForStage, CITY_SERVICES, CITY_FINDS } from './city-activities';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from './business-properties';
import { WEAPON_STORES } from './weapon-stores';
import { CLOTHING_STORES } from './clothing-stores';
import { CLOTHING_SYMBOL_PATH } from './clothing-sign';
import { VENUE_SYMBOL_PATH } from './venue-sign';
import { RESTAURANT_SYMBOL_PATH } from './restaurant-sign';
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
import { MARINAS, MARINE_BOUNDS, MARINE_OBSTACLES, MARINE_BUOYS } from './marine-world';
import { isWatercraft } from './core/watercraft';
import { drawRailMap } from './ui-rail-transit';
import { drawRampageMap } from './ui-rampage-map';
import { drawContainmentMap } from './ui-containment';

import { HOME, hasHomeKeys } from './safehouse';
import { WORKSHOP_LOCATION } from './workshop';

// Cache small tinted stamps once. Both map scales use the same source silhouettes.
let sheet: HTMLImageElement | undefined;
const stamps = new Map<string, HTMLCanvasElement>();
let garmentPath: Path2D | undefined;
let venuePath: Path2D | undefined;
let restaurantPath: Path2D | undefined;
function paintSign(ctx: CanvasRenderingContext2D, name: Sign, x: number, y: number, size: number, ink = '#ffffff') {
  if (!sheet) {
    sheet = new Image();
    sheet.src = interfaceArt('signs.webp');
  }
  ctx.fillStyle = '#1e1e21';
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  ctx.fill();
  if (!sheet.naturalWidth) {
    ctx.fillStyle = ink;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    return;
  }
  const key = name + ink;
  let stamp = stamps.get(key);
  if (!stamp) {
    stamp = document.createElement('canvas');
    stamp.width = stamp.height = 48;
    const brush = stamp.getContext('2d')!;
    const cell = signCell(name);
    brush.drawImage(sheet, cell % 4 * 96, Math.floor(cell / 4) * 96, 96, 96, 0, 0, 48, 48);
    brush.globalCompositeOperation = 'source-in';
    brush.fillStyle = ink;
    brush.fillRect(0, 0, 48, 48);
    stamps.set(key, stamp);
  }
  ctx.drawImage(stamp, x - size / 2, y - size / 2, size, size);
}

const coast=Array.from({length:100},(_,i)=>{const z=WORLD.bounds.minZ+(WORLD.bounds.maxZ-WORLD.bounds.minZ)*i/99;return {x:tidalEdge(z),z};});
const poolOutlines=POOLS.map(q=>Array.from({length:40},(_,i)=>poolBank(q,i*Math.PI/20)));

function paintAircraft(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, size: number, color: string): void {
  ctx.save(); ctx.translate(x, z); ctx.rotate(heading);
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.fillStyle = '#1c2527'; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-size * .8, -2); ctx.lineTo(size * .8, -2); ctx.moveTo(0, -size * .65); ctx.lineTo(0, size * .7);
  ctx.moveTo(-size * .35, size * .55); ctx.lineTo(size * .35, size * .55); ctx.stroke(); ctx.restore();
}

function paintBoat(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, size: number, color: string): void {
  ctx.save(); ctx.translate(x, z); ctx.rotate(heading);
  ctx.fillStyle = '#13272c'; ctx.strokeStyle = color; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * .57, -size * .16);
  ctx.lineTo(size * .43, size * .8); ctx.lineTo(-size * .43, size * .8); ctx.lineTo(-size * .57, -size * .16);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.fillRect(-size * .2, -size * .12, size * .4, size * .48);
  ctx.restore();
}

function paintMooring(ctx: CanvasRenderingContext2D, x: number, z: number, size: number, color: string): void {
  ctx.save(); ctx.translate(x, z);
  ctx.fillStyle = '#142b30'; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -size * .43, size * .14, 0, Math.PI * 2);
  ctx.moveTo(0, -size * .28); ctx.lineTo(0, size * .52);
  ctx.moveTo(-size * .3, -size * .05); ctx.lineTo(size * .3, -size * .05);
  ctx.moveTo(-size * .5, size * .14); ctx.quadraticCurveTo(-size * .43, size * .52, 0, size * .55);
  ctx.quadraticCurveTo(size * .43, size * .52, size * .5, size * .14); ctx.stroke();
  ctx.restore();
}

export function drawMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], full: boolean, storeId?: string): void {
  if (state.lottery?.vacation.trip) { drawIslandMap(canvas, state, full); return; }
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  // The atlas canvas scales down in narrow dialogs. Keep its legend readable.
  const symbolScale = full ? Math.min(1.9, Math.max(1, w / (canvas.clientWidth || w))) : 1;
  const mapSign = (name: Sign, sx: number, sz: number, size: number, ink?: string) =>
    paintSign(ctx, name, sx, sz, size * symbolScale, ink);
  const bounds = WORLD.bounds, worldWidth = bounds.maxX - bounds.minX, worldDepth = bounds.maxZ - bounds.minZ;
  const currentVehicle = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId), aircraft = currentVehicle?.flight;
  const marine = isWatercraft(currentVehicle), swimming = !!state.player.swimming && !currentVehicle;
  const p = activePosition(state), span = state.rail?.ride ? 220 : aircraft ? Math.min(330, 200 + aircraft.altitude * 1.3) : marine ? 220 + Math.min(80, (currentVehicle?.speed ?? 0) * 2) : swimming ? 120 : state.player.vehicleId ? 160 : 76;
  if(isFarShore(state.regional?.finale)){
    const scale=full?Math.min(w/(FAR_SHORE.maxX-FAR_SHORE.minX+12),h/(FAR_SHORE.maxZ-FAR_SHORE.minZ+12)):Math.min(w,h)/span;
    const midX=full?(FAR_SHORE.minX+FAR_SHORE.maxX)/2:p.x,midZ=full?(FAR_SHORE.minZ+FAR_SHORE.maxZ)/2:p.z;
    const x=(v:number)=>w/2+(v-midX)*scale,z=(v:number)=>h/2+(v-midZ)*scale;
    ctx.fillStyle='#292c35';ctx.fillRect(0,0,w,h);
    for(const part of stormSites.island.parts){
      if(part.bottom>.5||part.width*part.depth<5)continue;
      ctx.fillStyle=part.solid?'#59545c':part.width>90&&part.depth>60?'#858184':'#b9ada7';
      ctx.fillRect(x(part.x-part.width/2),z(part.z-part.depth/2),part.width*scale,part.depth*scale);
    }
    if(full){
      ctx.font='bold '+Math.round(10*symbolScale)+'px monospace';ctx.textAlign='center';
      for(const [name,site] of [['CROSSING HOUSE',END_SITES.room],['RADIO REPAIRS',END_SITES.islandRadio],['PASSENGER QUAY',END_SITES.pier]] as const){
        const size=ctx.measureText(name).width;ctx.fillStyle='#29262d';ctx.fillRect(x(site.x)-size/2-3,z(site.z)-16*symbolScale,size+6,14*symbolScale);
        ctx.fillStyle='#eee6df';ctx.fillText(name,x(site.x),z(site.z)-5*symbolScale);
      }
    }
    if(route.length){
      ctx.beginPath();route.forEach((n,i)=>i?ctx.lineTo(x(n.x),z(n.z)):ctx.moveTo(x(n.x),z(n.z)));
      ctx.strokeStyle='#eb617c';ctx.lineWidth=3;ctx.stroke();const end=route.at(-1)!;mapSign('diamond',x(end.x),z(end.z),18,'#ff98af');
    }
    ctx.save();ctx.translate(x(p.x),z(p.z));ctx.rotate(state.player.heading);mapSign('heading',0,0,full?24:29);ctx.restore();
    canvas.setAttribute('aria-label','Crossing House, radio repair shop and passenger quay. Walking route shown.');return;
  }
  const pass=countyOpen(state), east=pass?COUNTY_END:bounds.maxX;
  const regions=REGIONS.slice(0,stageForChapter(chapterNumber(state.regional)));
  const north=Math.min(bounds.minZ,...regions.map(r=>r.bounds.minZ)),south=Math.max(MARINE_BOUNDS.maxZ,bounds.maxZ,...regions.map(r=>r.bounds.maxZ)),right=Math.max(east,...regions.map(r=>r.bounds.maxX));
  const scale = full ? Math.min(w / (right-bounds.minX + 50), h / (south-north + 70)) : Math.min(w, h) / span;
  const cx = full ? (bounds.minX + right) / 2 : p.x, cz = full ? (north + south) / 2 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  ctx.fillStyle = '#1e1e21'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#173038'; ctx.fillRect(0, z(bounds.maxZ + 1), w, h);
  ctx.fillStyle = '#363639'; ctx.fillRect(x(bounds.minX), z(bounds.minZ), worldWidth * scale, worldDepth * scale);
  ctx.strokeStyle = '#3f3f42'; ctx.lineWidth = 1;
  for (let n = Math.floor(bounds.minX / 20) * 20; n <= bounds.maxX + 20; n += 20) { ctx.beginPath(); ctx.moveTo(x(n), 0); ctx.lineTo(x(n), h); ctx.stroke(); }
  for (let n = Math.floor(bounds.minZ / 20) * 20; n <= bounds.maxZ + 20; n += 20) { ctx.beginPath(); ctx.moveTo(0, z(n)); ctx.lineTo(w, z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#8c8c8f'; ctx.lineWidth = WORLD.roads.width * scale;
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#a0a0a3'; ctx.lineWidth = .55 * scale; ctx.setLineDash([4 * scale, 6 * scale]);
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const block of WORLD.obstacles) {
    ctx.fillStyle = block.kind === 'fence' ? '#818184' : block.kind === 'container' ? '#5b5b5e' : '#525255';
    ctx.fillRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
    ctx.strokeStyle = '#616164'; ctx.lineWidth = .5;
    ctx.strokeRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
  }
  ctx.fillStyle = '#586b6b'; ctx.strokeStyle = '#7b9695'; ctx.lineWidth = .7;
  for (const obstacle of MARINE_OBSTACLES) {
    ctx.fillRect(x(obstacle.x - obstacle.width / 2), z(obstacle.z - obstacle.depth / 2), obstacle.width * scale, obstacle.depth * scale);
    ctx.strokeRect(x(obstacle.x - obstacle.width / 2), z(obstacle.z - obstacle.depth / 2), obstacle.width * scale, obstacle.depth * scale);
  }
  ctx.save(); ctx.strokeStyle = '#77979b75'; ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
  ctx.strokeRect(x(MARINE_BOUNDS.minX), z(MARINE_BOUNDS.minZ), (MARINE_BOUNDS.maxX - MARINE_BOUNDS.minX) * scale,
    (MARINE_BOUNDS.maxZ - MARINE_BOUNDS.minZ) * scale);
  ctx.restore();
  for (const buoy of MARINE_BUOYS) {
    if (!full && Math.hypot(buoy.x - p.x, buoy.z - p.z) > span) continue;
    ctx.fillStyle = buoy.kind === 'port' ? '#c87672' : buoy.kind === 'starboard' ? '#7fb5a5' : '#c8ae75';
    ctx.beginPath(); ctx.arc(x(buoy.x), z(buoy.z), (full ? 1.8 : 2.5) * symbolScale, 0, Math.PI * 2); ctx.fill();
  }
  if(pass && (full || p.x>COUNTY_EDGE-165)) {
    ctx.fillStyle='#3d3d40';ctx.fillRect(x(EAST_BANK),z(bounds.minZ),(COUNTY_END-EAST_BANK)*scale,worldDepth*scale);
    ctx.fillStyle='#424245';ctx.fillRect(x(COUNTY_EDGE),z(bounds.minZ),(EAST_BANK-COUNTY_EDGE)*scale,worldDepth*scale);
    ctx.fillStyle='#424245';ctx.fillRect(x(EAST_BANK),z(bounds.minZ),20*scale,worldDepth*scale);
    ctx.save();ctx.beginPath();coast.forEach((v,i)=>i?ctx.lineTo(x(v.x),z(v.z)):ctx.moveTo(x(v.x),z(v.z)));
    ctx.lineTo(x(COUNTY_END),z(bounds.maxZ));ctx.lineTo(x(COUNTY_END),z(bounds.minZ));ctx.closePath();ctx.clip();
    ctx.fillStyle='#3d3d40';ctx.fillRect(x(EAST_BANK),z(bounds.minZ),(COUNTY_END-EAST_BANK)*scale,worldDepth*scale);
    if(full)for(const field of FIELD_PARCELS){
      ctx.fillStyle=field.use==='wood'?'#444447':field.use==='plough'?'#4c4c4f':field.use==='pasture'?'#525255':'#5a5a5d';
      ctx.beginPath();field.sides.forEach(([px,pz],i)=>i?ctx.lineTo(x(px),z(pz)):ctx.moveTo(x(px),z(pz)));ctx.closePath();ctx.fill();
      ctx.strokeStyle='#464649';ctx.lineWidth=.6;ctx.stroke();
    }
    ctx.strokeStyle='#8f8f92';ctx.fillStyle='#828285';ctx.lineWidth=Math.max(1.3,3.7*scale);
    for(const line of DRAINS){ctx.beginPath();line.forEach(([px,pz],i)=>i?ctx.lineTo(x(px),z(pz)):ctx.moveTo(x(px),z(pz)));ctx.stroke();}
    for(const ring of poolOutlines){ctx.beginPath();ring.forEach(([px,pz],i)=>i?ctx.lineTo(x(px),z(pz)):ctx.moveTo(x(px),z(pz)));ctx.closePath();ctx.fill();}
    ctx.restore();
    for(const road of COUNTY_ROADS) {
      ctx.lineWidth=Math.max(full?1.8:2,road.width*scale);ctx.strokeStyle=road.surface==='gravel'?'#949497':road.name==='County 8'?'#b2b2b5':'#a0a0a3';
      ctx.beginPath();road.nodes.forEach((v,i)=>i?ctx.lineTo(x(v.x),z(v.z)):ctx.moveTo(x(v.x),z(v.z)));ctx.stroke();
    }
    ctx.fillStyle='#aaaaad';for(const b of COUNTY_BUILDINGS)ctx.fillRect(x(b.x-b.width/2),z(b.z-b.depth/2),b.width*scale,b.depth*scale);
    if(full){ctx.textAlign='center';ctx.font='bold 12px monospace';ctx.fillStyle='#e9e9ec';
      for(const [name,at] of [['HERON ACRES',{x:807,z:-280}],['THREE ELMS',COUNTY.farm],['NORTH DRAIN',COUNTY.publicScale],['LATCHFORD',COUNTY.square]] as const)ctx.fillText(name,x(at.x),z(at.z)+14);
      ctx.font='10px monospace';ctx.fillStyle='#d5d5d8';for(const site of COUNTY_HAMLETS)ctx.fillText(site.name,x(site.x),z(site.z)-5);
    }
  }
  for(const at of [COUNTY.switchyard,COUNTY.municipal,...(pass?[COUNTY.latchford]:[])]) {
    mapSign('bus', x(at.x), z(at.z), 15, pass ? '#d5d5d8' : '#a2a2a5');
  }
  if(pass){
    for(const p of [COUNTY_WORK.produceDesk, COUNTY_WORK.milkDock])mapSign('case',x(p.x),z(p.z),13);
    mapSign('repair',x(COUNTY_WORK.repair.x),z(COUNTY_WORK.repair.z),14);
    if(!full && state.county.connection==='waiting')mapSign('case',x(COUNTY_WORK.dispatch.x),z(COUNTY_WORK.dispatch.z),12);
  }
  if(pass && state.county.parked && state.county.parked.id!==state.player.vehicleId){
    const car=state.vehicles.find(v=>v.id===state.county.parked?.id);
    if (car) mapSign('car', x(car.x), z(car.z), 17);
  }
  for(const r of regions){
    const b=r.bounds;if(!full&&(p.x<b.minX-span||p.x>b.maxX+span||p.z<b.minZ-span||p.z>b.maxZ+span))continue;
    ctx.fillStyle=r.id==='upper'?'#444a40':r.id==='saltmere'?'#4d524f':'#45464a';ctx.fillRect(x(b.minX),z(b.minZ),(b.maxX-b.minX)*scale,(b.maxZ-b.minZ)*scale);
    for(const road of r.roads){ctx.strokeStyle=road.surface==='gravel'?'#8d8877':'#a1a4a0';ctx.lineWidth=Math.max(.75,road.width*scale);ctx.beginPath();road.nodes.forEach((pt,i)=>i?ctx.lineTo(x(pt.x),z(pt.z)):ctx.moveTo(x(pt.x),z(pt.z)));ctx.stroke();}
    if(!full)for(const lot of r.lots){if(Math.abs(lot.x-p.x)>span||Math.abs(lot.z-p.z)>span)continue;ctx.fillStyle=lot.sign?'#827e71':'#606163';ctx.fillRect(x(lot.x-lot.width/2),z(lot.z-lot.depth/2),lot.width*scale,lot.depth*scale);}
    if(full){ctx.font='bold '+Math.max(10,11*symbolScale)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ece4d2';ctx.fillText(r.name.toUpperCase(),x((b.minX+b.maxX)/2),z((b.minZ+b.maxZ)/2));ctx.textAlign='left';}
  }
  for(const gate of GATEWAYS.filter(g=>regions.some(r=>r.id===g.region))){ctx.lineWidth=Math.max(1,gate.road.width*scale);ctx.strokeStyle='#d3be8e';ctx.beginPath();gate.road.nodes.forEach((p,i)=>i?ctx.lineTo(x(p.x),z(p.z)):ctx.moveTo(x(p.x),z(p.z)));ctx.stroke();}
  if(regions.some(r=>r.id==='saltmere')&&(full||Math.abs(p.x-1840)<span&&Math.abs(p.z-770)<span+170)){
    ctx.save();ctx.fillStyle='#b19a74';ctx.strokeStyle='#dfc899';ctx.lineWidth=.8;
    for(const deck of BOARDWALK_DECK_PANELS){
      ctx.fillRect(x(deck.x-deck.width/2),z(deck.z-deck.depth/2),deck.width*scale,deck.depth*scale);
      ctx.strokeRect(x(deck.x-deck.width/2),z(deck.z-deck.depth/2),deck.width*scale,deck.depth*scale);
    }
    if(!full){
      ctx.fillStyle='#6b9b94';for(const shop of BOARDWALK_SHOPS)ctx.fillRect(x(shop.x-shop.width/2),z(shop.z-shop.depth/2),shop.width*scale,shop.depth*scale);
      for(const ride of [BOARDWALK_WHEEL,BOARDWALK_CAROUSEL]){
        ctx.strokeStyle='#ffe0a4';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x(ride.x),z(ride.z),ride.radius*scale,0,Math.PI*2);ctx.stroke();
      }
      ctx.textAlign='right';ctx.font='bold 10px sans-serif';ctx.fillStyle='#f4e1b7';ctx.fillText('PALACE PIER',x(1887),z(718));
    }
    ctx.restore();
  }
  for(const gate of GATEWAYS){
    if(regions.some(r=>r.id===gate.region)||!(gate.from==='vesper'||gate.from==='county'&&pass||regions.some(r=>r.id===gate.from)))continue;
    if(!full&&Math.hypot(gate.limit.x-p.x,gate.limit.z-p.z)>span)continue;
    const gx=x(gate.limit.x),gz=z(gate.limit.z),size=full?4:6;
    ctx.strokeStyle='#e3a86d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gx-size,gz-size*.55);ctx.lineTo(gx+size,gz+size*.55);ctx.moveTo(gx-size,gz+size*.55);ctx.lineTo(gx+size,gz-size*.55);ctx.stroke();
  }
  if (state.campaign.stage === 'm02_choice') {
    const receiving = CAMPAIGN_LOCATIONS.cargoDropoff;
    ctx.save(); ctx.translate(x(receiving.x), z(receiving.z));
    mapSign('case', 0, 0, 16);
    if (full) { ctx.font = 'bold 10px monospace'; ctx.fillText('EAST RECEIVING', 7, -6); }
    ctx.restore();
  }
  // The perimeter uses actual collision segments, leaving its two real gaps visible.
  if (state.campaign.m02Complete) {
    for (const [point, color] of [[M03_ENCOUNTER.entry, '#adadb0'], [M03_ENCOUNTER.quietExit, '#d4d4d7']] as const) {
      mapSign('pin', x(point.x), z(point.z), full ? 14 : 17, color);
    }
  }
  if (route.length) {
    ctx.strokeStyle = marine || swimming ? '#89d7d1' : '#eb617c'; ctx.lineWidth = full ? 3 : 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); route.forEach((point, i) => i ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z))); ctx.stroke();
    const end = route.at(-1)!;
    mapSign('diamond', x(end.x), z(end.z), 19, marine || swimming ? '#a8ede1' : '#ff98af');
  }
  // Public work boards list only jobs whose prerequisites are met.
  const workSites = new Set(industrialOffers(state).map(mission => mission.siteId));
  if (state.protagonists.active === 'mara') for (const id of workSites) {
    const site = INDUSTRIAL_SITES[id as keyof typeof INDUSTRIAL_SITES];
    if (!site || !full && Math.hypot(site.board.x - p.x, site.board.z - p.z) > span) continue;
    mapSign('repair', x(site.board.x), z(site.board.z), full ? 16 : 19, '#e5bd77');
  }
  const work = industrialView(state);
  if (state.industrial.active && work) for (const target of work.targets) {
    if (target.status === 'spent') continue;
    mapSign('diamond', x(target.x), z(target.z), full ? 13 : 17, target.status === 'choice' ? '#a3d7d2' : '#e5bd77');
  }
  // The director reveals a meet through proximity, never through opening the atlas.
  const racing = streetRaceView(state);
  const racingDescription = racing ? !racing.run ? `${racing.definition.title}, discovered night meet.`
    : racing.run.phase === 'escape' ? `${racing.definition.title}. The race has ended. Exclamation marks identify hostile rival cars.`
      : racing.run.phase === 'finished' ? `${racing.definition.title}. ${racing.result ? 'Official result recorded.' : 'Official timing pending.'}`
        : `${racing.definition.title}. Position ${racing.position} of ${racing.total}. Next gate ${(racing.run.passed % racing.definition.route.length) + 1} of ${racing.definition.route.length}. Numbered circles identify rivals by place.` : '';
  const mapLabel = `${full ? 'Harbor and street atlas. Anchors mark seven boardable marinas and dock ladders. Boat silhouettes mark water traffic; red boats are pursuing marine police. H marks Hospital Helipad and Harbor Heliport. Ochre work symbols mark industrial dispatch boards' : marine || swimming ? 'Navigable harbor near your position. Anchors mark dock ladders and berths' : 'Streets near your position'}. ${state.industrial.active && work ? work.title + '. ' + work.stage : racingDescription || (marine || swimming ? 'Cyan route leads through navigable water to a landing.' : 'Current objective route shown.')}`;
  const accessibleMapLabel = mapLabel + (state.rampage?.offers.length || state.rampage?.active ? ' R badges mark rotating Rampage contracts. The dashed ring marks an active contract zone; gold diamonds mark demolition targets.' : '');
  if (canvas.getAttribute('aria-label') !== accessibleMapLabel) canvas.setAttribute('aria-label', accessibleMapLabel);
  if (racing) {
    const race = racing.definition, run = racing.run;
    const color = '#' + race.accent.toString(16).padStart(6, '0');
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
        ctx.fillStyle = '#fff1d7'; ctx.font = `bold ${Math.round(11 * symbolScale)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(run.passed === race.route.length * race.laps - 1 ? 'F' : String((run.passed % race.route.length) + 1), sx, sz);
      }
    }
    if (run && (run.phase !== 'finished' || !run.result)) {
      for (const rival of run.rivals) {
        const car = state.vehicles.find(vehicle => vehicle.id === rival.vehicleId);
        if (!car || rival.retired) continue;
        const standing = racing.standings.find(driver => driver.id === rival.id);
        const sx = x(car.x), sz = z(car.z);
        ctx.fillStyle = '#17151b'; ctx.strokeStyle = rival.anger >= .68 ? '#ffab88' : color; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sz, (full ? 6 : 7) * symbolScale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f2e8d7'; ctx.font = `bold ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(run.phase === 'escape' ? rival.anger >= .68 ? '!' : '·' : String(standing?.place ?? ''), sx, sz);
      }
    }
    if (!run || run.phase === 'countdown') {
      const sx = x(race.meet.x), sz = z(race.meet.z), size = (full ? 18 : 22) * symbolScale;
      ctx.fillStyle = '#1a171bed'; ctx.fillRect(sx - size / 2 - 3, sz - size / 2 - 3, size + 6, size + 6);
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.strokeRect(sx - size / 2 - 3, sz - size / 2 - 3, size + 6, size + 6);
      for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) {
        if ((row + column) % 2 !== 0) continue;
        ctx.fillStyle = color; ctx.fillRect(sx - size / 2 + column * size / 4, sz - size / 2 + row * size / 4, size / 4, size / 4);
      }
      if (full) {
        ctx.font = `bold ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const label = race.title.toUpperCase(), labelWidth = ctx.measureText(label).width;
        ctx.fillStyle = '#18151bf0'; ctx.fillRect(sx + size / 2 + 8, sz - 11 * symbolScale, labelWidth + 10, 22 * symbolScale);
        ctx.fillStyle = color; ctx.fillText(label, sx + size / 2 + 13, sz);
      }
    }
    ctx.restore();
  }
  drawRailMap(ctx, state, x, z, full, symbolScale);
  drawRampageMap(ctx, state, x, z, scale, full, symbolScale);
  const personalIds = new Set(state.workshop?.cars.filter(car => car.status === 'out').map(car => car.id) ?? []);
  const containmentIds = new Set(state.containment?.blocks.filter(block => block.phase !== 'withdrawing')
    .flatMap(block => block.vehicleIds) ?? []);
  for (const vehicle of state.vehicles) {
    if (personalIds.has(vehicle.id) && vehicle.id !== state.player.vehicleId) {
      if (full || Math.hypot(vehicle.x - p.x, vehicle.z - p.z) <= span)
        mapSign('car', x(vehicle.x), z(vehicle.z), full ? 16 : 20, vehicle.health > 0 ? '#d9b577' : '#c58678');
      continue;
    }
    if (isWatercraft(vehicle)) {
      if (vehicle.id === state.player.vehicleId || !full && Math.hypot(vehicle.x - p.x, vehicle.z - p.z) > span) continue;
      const police = vehicle.driver === 'police' && state.wanted.phase !== 'clear' && !vehicle.marine?.retiring;
      const ink = vehicle.health <= 0 ? '#6f7778' : police ? state.wanted.phase === 'search' ? '#dac5cc' : '#ff758d'
        : vehicle.marine?.claimed ? '#f0d39b' : vehicle.driver === 'police' ? '#a1bdd8' : '#8fcbc2';
      paintBoat(ctx, x(vehicle.x), z(vehicle.z), vehicle.heading, (full ? 5 : 7) * symbolScale, ink);
      continue;
    }
    if (vehicle.flight) {
      if (vehicle.health <= 0 || vehicle.id === state.player.vehicleId) continue;
      const police = vehicle.role === 'police' && vehicle.driver === 'police' && !vehicle.flight.retiring && state.wanted.phase !== 'clear';
      const parked = vehicle.role !== 'police' && vehicle.flight.claimed
        && !HELIPADS.some(pad => Math.hypot(vehicle.x - pad.x, vehicle.z - pad.z) < pad.radius + 1);
      if (!police && !parked) continue;
      const color = police ? state.wanted.phase === 'search' ? '#dac5cc' : '#ff758d' : '#a6dfbf';
      paintAircraft(ctx, x(vehicle.x), z(vehicle.z), vehicle.heading, (full ? 9 : 11) * symbolScale, color);
      continue;
    }
    if (vehicle.role !== 'police' || state.wanted.phase === 'clear' || containmentIds.has(vehicle.id)) continue;
    mapSign('beacon', x(vehicle.x), z(vehicle.z), full ? 15 : 19, state.wanted.phase === 'search' ? '#dac5cc' : '#f34a6a');
  }
  for (const ped of state.peds) {
    if (ped.mode === 'riding') continue;
    if (ped.role === 'incident-hostile' || ped.role === 'incident-local') {
      if (ped.health <= 0 || full || Math.hypot(ped.x-p.x,ped.z-p.z)>48) continue;
      const crime = crimeActor(state, ped.id);
      if (crime && !crime.revealed) continue;
      mapSign(crime?.role === 'responder' ? 'beacon' : 'walk', x(ped.x), z(ped.z), 14,
        crime?.role === 'responder' ? '#b2c6e6' : ped.role === 'incident-hostile' ? '#f34a6a' : '#dbdbde');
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
  for (const venue of VENUES) {
    const at = venueEntrance(venue, WORLD);
    if (!at || venueEntryReason(state, venue) || !full && Math.hypot(at.x - p.x, at.z - p.z) > span) continue;
    const selected = state.venueWaypoint === venue.id, sx = x(at.x), sz = z(at.z);
    const dining = !!restaurantByVenue(venue.id);
    const ink = selected ? '#ffe1a2' : dining ? '#efbd83' : venue.liveHours && venueIsLive(venue, state.time) ? '#c3bae9' : '#afd1b8';
    const size = (selected ? 24 : full ? 16 : 19) * symbolScale;
    ctx.save();
    ctx.fillStyle = '#20332cf0'; ctx.strokeStyle = ink; ctx.lineWidth = selected ? 2 : 1;
    ctx.fillRect(sx - size / 2 - 2, sz - size / 2 - 2, size + 4, size + 4);
    ctx.strokeRect(sx - size / 2 - 2, sz - size / 2 - 2, size + 4, size + 4);
    ctx.save(); ctx.translate(sx - size / 2, sz - size / 2); ctx.scale(size / 32, size / 32);
    venuePath ??= new Path2D(VENUE_SYMBOL_PATH); restaurantPath ??= new Path2D(RESTAURANT_SYMBOL_PATH);
    ctx.lineWidth = 2.5; ctx.stroke(dining ? restaurantPath : venuePath); ctx.restore();
    if (full && selected) {
      const label = venue.name.toUpperCase(), baseline = sz + 24 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#20332cf5'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  for (const branch of WEAPON_STORES) {
    if (branch.county && !pass) continue;
    if (!full && Math.hypot(branch.position.x - p.x, branch.position.z - p.z) > span) continue;
    const sx = x(branch.position.x), sz = z(branch.position.z), selected = branch.id === storeId;
    ctx.save();
    const radius = (selected ? 14 : 11) * symbolScale;
    ctx.fillStyle = selected ? '#dfb175' : '#a8503f';
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill();
    mapSign('handgun', sx, sz, selected ? 24 : 19, selected ? '#ffe3b9' : '#f2ddbb');
    if (selected) { ctx.strokeStyle = '#ffe3b9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sz, radius + 3 * symbolScale, 0, Math.PI * 2); ctx.stroke(); }
    if (full && selected) {
      const label = branch.name.toUpperCase(), baseline = sz + 22 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#221d1bf2'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = '#ffe3b9'; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  for (const store of CLOTHING_STORES) {
    if (!full && Math.hypot(store.position.x - p.x, store.position.z - p.z) > span) continue;
    const sx = x(store.position.x), sz = z(store.position.z), selected = store.id === storeId;
    const ink = store.style === 'workwear' ? '#dfcc9c' : store.style === 'streetwear' ? '#d9c4ff' : '#f1d7a5';
    const radius = (selected ? 14 : 11) * symbolScale;
    ctx.save();
    ctx.fillStyle = '#211f29'; ctx.strokeStyle = ink; ctx.lineWidth = (selected ? 2 : 1.4) * symbolScale;
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (selected) { ctx.beginPath(); ctx.arc(sx, sz, radius + 3 * symbolScale, 0, Math.PI * 2); ctx.stroke(); }
    ctx.save();
    const size = (selected ? 22 : 17) * symbolScale;
    ctx.translate(sx - size / 2, sz - size / 2); ctx.scale(size / 32, size / 32);
    garmentPath ??= new Path2D(CLOTHING_SYMBOL_PATH);
    ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke(garmentPath);
    ctx.restore();
    if (full && selected) {
      const label = store.name.toUpperCase(), baseline = sz + 23 * symbolScale;
      ctx.font = `700 ${Math.round(10 * symbolScale)}px monospace`; ctx.textAlign = 'center';
      const width = ctx.measureText(label).width;
      ctx.fillStyle = '#211f29f2'; ctx.fillRect(sx - width / 2 - 5, baseline - 11 * symbolScale, width + 10, 16 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  for (const business of BUSINESS_PROPERTIES) {
    if (!full && Math.hypot(business.desk.x - p.x, business.desk.z - p.z) > span) continue;
    const selected = state.businesses?.trackedId === business.id || state.businesses?.active?.businessId === business.id;
    const owned = state.businesses?.records[business.id]?.owned;
    const sx = x(business.desk.x), sz = z(business.desk.z), color = selected ? '#ffbd93' : owned ? '#c8d6b9' : '#dcc69b';
    ctx.save();
    mapSign('key', sx, sz, selected ? 23 : 18, color);
    ctx.strokeStyle = color; ctx.lineWidth = selected ? 2 : 1;
    const frame = 12 * symbolScale; ctx.strokeRect(sx - frame, sz - frame, frame * 2, frame * 2);
    if (full) {
      const left = sx > w * .64, label = business.name.toUpperCase();
      ctx.font = `600 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = left ? 'right' : 'left';
      const width = ctx.measureText(label).width, offset = 17 * symbolScale, baseline = sz + 3 * symbolScale;
      ctx.fillStyle = '#1b1b1eed'; ctx.fillRect(left ? sx - offset - width - 5 : sx + offset - 5, sz - 9 * symbolScale, width + 10, 17 * symbolScale);
      ctx.fillStyle = color; ctx.fillText(label, sx + (left ? -offset : offset), baseline);
    }
    ctx.restore();
  }
  if (full || Math.hypot(VESPER_HOSPITAL.position.x - p.x, VESPER_HOSPITAL.position.z - p.z) <= span) {
    const sx = x(VESPER_HOSPITAL.position.x), sz = z(VESPER_HOSPITAL.position.z);
    mapSign('clinic', sx, sz, 17, '#b8d3cb');
    if (full) {
      ctx.save(); ctx.font = `600 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      ctx.fillStyle = '#b8d3cb'; ctx.fillText('VESPER GENERAL', sx + 13 * symbolScale, sz + 3 * symbolScale); ctx.restore();
    }
  }
  for (const job of contractsForStage(regions.length)) {
    const selected = state.city?.active?.contractId === job.id;
    if (!full && Math.hypot(job.start.x - p.x, job.start.z - p.z) > span) continue;
    mapSign('cash', x(job.start.x), z(job.start.z), selected ? 22 : 16, selected ? '#ff98af' : '#dbdbde');
  }
  for (const service of CITY_SERVICES) {
    if (!full && Math.hypot(service.position.x - p.x, service.position.z - p.z) > span) continue;
    const sx = x(service.position.x), sz = z(service.position.z);
    mapSign(service.kind === 'repair' ? 'repair' : 'clinic', sx, sz, 16, '#dbdbde');
  }
  if (full || Math.hypot(WORKSHOP_LOCATION.bay.x - p.x, WORKSHOP_LOCATION.bay.z - p.z) <= span) {
    const selected = storeId === 'personal-workshop';
    const sx = x(WORKSHOP_LOCATION.bay.x), sz = z(WORKSHOP_LOCATION.bay.z);
    mapSign('repair', sx, sz, selected ? 24 : 18, selected ? '#ff98af' : '#d9b577');
    if (full && selected) {
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(10 * symbolScale)}px monospace`;
      const label = 'BELL AUTO', width = ctx.measureText(label).width;
      ctx.fillStyle = '#202829'; ctx.fillRect(sx + 14 * symbolScale, sz - 9 * symbolScale, width + 12, 18 * symbolScale);
      ctx.fillStyle = '#f0d39b'; ctx.fillText(label, sx + 14 * symbolScale + 6, sz); ctx.restore();
    }
  }
  for (const find of CITY_FINDS) {
    const found = state.city?.found.includes(find.id);
    if (full ? !found : !found && Math.hypot(find.position.x - p.x, find.position.z - p.z) > 38) continue;
    mapSign('diamond', x(find.position.x), z(find.position.z), 13, found ? '#b1b1b4' : '#eaeaed');
  }
  for (const site of SUPPLY_SITES) {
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
      let sx = x(prop.x), sz = z(prop.z);
      if (offer && !full) {
        const dx=sx-w/2, dz=sz-h/2;
        const edge=Math.max(1,Math.abs(dx)/(w/2-14),Math.abs(dz)/(h/2-14));
        sx=w/2+dx/edge; sz=h/2+dz/edge;
      }
      mapSign(offer ? 'alert' : 'diamond', sx, sz, radius * 2 + 4, '#f3cedb');
      if(full && chapter?.props.includes(prop)) {ctx.font='bold 10px monospace';ctx.fillStyle='#f4e3c8';ctx.textAlign='left';ctx.fillText(prop.label,sx+10,sz-3);}
    }
    ctx.restore();
  }
  if (hasHomeKeys(state.safehouse)) {
    const sx = x(HOME.door.x), sz = z(HOME.door.z);
    ctx.save(); ctx.translate(sx, sz);
    mapSign('home', 0, 0, 18, '#dbdbde');
    if(full){ctx.font='bold 10px monospace'; ctx.textAlign='left'; ctx.fillStyle='#e6e6e9';ctx.fillText('FLAT 4',9,4);}
    ctx.restore();
  }
  // Only scenes actually noticed by Mara have a mark. Quiet offenders do not
  // reveal themselves simply because the player has opened the atlas.
  for (const marker of crimeMapMarkers(state)) {
    const sx = x(marker.at.x), sz = z(marker.at.z);
    const recovery = marker.kind === 'recovery';
    const ink = marker.kind === 'threat' ? '#ffb09a' : recovery ? '#efdab1' : '#d8c3a2';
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
  const dockLabels = ['FERRY', 'NETTERS', 'BREAKWATER', 'BLUE HOUR', 'LIFEBOAT', 'BRINE', 'PATROL'];
  for (const [index, dock] of MARINAS.entries()) {
    if (!full && Math.hypot(dock.berth.x - p.x, dock.berth.z - p.z) > span) continue;
    const selected = storeId === dock.id, sx = x(dock.access.x), sz = z(dock.access.z);
    const available = state.vehicles.some(car => isWatercraft(car) && car.health > 0
      && Math.hypot(car.x - dock.berth.x, car.z - dock.berth.z) < 15);
    const ink = selected ? '#ffe0a1' : available ? '#b4e5db' : '#8da7aa';
    paintMooring(ctx, sx, sz, (full ? 8 : 10) * symbolScale, ink);
    if (full) {
      const baseline = sz + (index % 2 ? 33 : 20) * symbolScale;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(8 * symbolScale)}px monospace`;
      const label = dockLabels[index], width = ctx.measureText(label).width;
      ctx.fillStyle = '#13282dee'; ctx.fillRect(sx - width / 2 - 4, baseline - 6 * symbolScale, width + 8, 12 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, sx, baseline); ctx.restore();
    }
  }
  for (const pad of HELIPADS) {
    if (!full && Math.hypot(pad.x - p.x, pad.z - p.z) > span) continue;
    const sx = x(pad.x), sz = z(pad.z), selected = storeId === pad.id, radius = (selected ? 13 : full ? 10 : 11) * symbolScale;
    const available = helipadStatus(pad, state.vehicles) === 'ready';
    ctx.save(); ctx.fillStyle = '#182c29'; ctx.strokeStyle = selected ? '#ffe0a1' : available ? '#9ad8c2' : '#899b94'; ctx.lineWidth = selected ? 2.3 : 1.5;
    ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = selected ? '#ffe0a1' : available ? '#ccf0d8' : '#aab5ae'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(13 * symbolScale)}px monospace`; ctx.fillText('H', sx, sz + .3);
    if (full) {
      const label = pad.shortName, baseline = sz + 20 * symbolScale;
      ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`;
      const labelWidth = ctx.measureText(label).width;
      ctx.fillStyle = '#182c29ee'; ctx.fillRect(sx - labelWidth / 2 - 5, baseline - 7 * symbolScale, labelWidth + 10, 14 * symbolScale);
      ctx.fillStyle = selected ? '#ffe0a1' : '#bddecf'; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (full) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const district of CITY_DISTRICTS) {
      const b = district.bounds, labelX = x((b.minX + b.maxX) / 2), labelZ = z(b.minZ + 24);
      ctx.font = `bold ${Math.round(12 * symbolScale)}px monospace`;
      const text = district.name.toUpperCase(), width = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(16, 16, 19, .93)'; ctx.fillRect(labelX - width / 2 - 7, labelZ - 9 * symbolScale, width + 14, 18 * symbolScale);
      ctx.fillStyle = '#e5e5e8'; ctx.fillText(text, labelX, labelZ);
    }
    ctx.font = '10px monospace'; ctx.fillStyle = '#b7b7ba';
    ctx.fillStyle = '#8fb7bb'; ctx.font = `600 ${Math.round(11 * symbolScale)}px monospace`;
    ctx.fillText('VESPER BAY / OPEN WATER', x((bounds.minX + bounds.maxX) / 2), z(470));
    ctx.font = `${Math.round(8 * symbolScale)}px monospace`;
    ctx.fillText('ANCHORS · LANDINGS     CYAN · WATER ROUTE     RED · MARINE POLICE', x((bounds.minX + bounds.maxX) / 2), z(MARINE_BOUNDS.maxZ + 22));
  }
  drawContainmentMap(ctx, state, x, z, scale, full, symbolScale);
  if (marine && currentVehicle) { paintBoat(ctx, x(p.x), z(p.z), currentVehicle.heading, (full ? 9 : 12) * symbolScale, '#ffffff'); return; }
  ctx.save(); ctx.translate(x(p.x), z(p.z));
  const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
  ctx.rotate(vehicle?.heading ?? state.player.heading);
  mapSign('heading', 0, 0, full ? 24 : 29);
  ctx.restore();
}
