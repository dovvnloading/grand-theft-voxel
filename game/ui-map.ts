import { chapterNumber } from './regions/chapter';
import { isFarShore, FAR_SHORE, END_SITES } from './regions/finale';
import { stormSites } from './regions/storm-sites';
import { REGIONS,GATEWAYS,stageForChapter } from './regions/world';
import { BOARDWALK_DECK_PANELS, BOARDWALK_SHOPS, BOARDWALK_WHEEL, BOARDWALK_CAROUSEL } from './boardwalk';
import { paintSign, type Sign } from './ui-art';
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
import { MARINAS, MARINE_BOUNDS, MARINE_OBSTACLES, MARINE_BUOYS } from './marine-world';
import { isWatercraft } from './core/watercraft';
import { drawRailMap } from './ui-rail-transit';
import { drawRampageMap } from './ui-rampage-map';
import { drawContainmentMap } from './ui-containment';
import { drawEmergencyMap } from './ui-emergency-response';
import { drawPoliceHuntArea, drawPoliceHuntContact, policeHuntMapDescription } from './ui-police-hunt';

import { HOME, hasHomeKeys } from './safehouse';
import { WORKSHOP_LOCATION } from './workshop';
import { drawAtlasIsland, drawAtlasTrains, paintAtlasRoute, type AtlasMapView } from './atlas-map';
import { paintMainlandChart } from './atlas-cartography';

const coast=Array.from({length:100},(_,i)=>{const z=WORLD.bounds.minZ+(WORLD.bounds.maxZ-WORLD.bounds.minZ)*i/99;return {x:tidalEdge(z),z};});
const poolOutlines=POOLS.map(q=>Array.from({length:40},(_,i)=>poolBank(q,i*Math.PI/20)));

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
    if (full && view) drawAtlasIsland(canvas, state, route, view);
    else drawIslandMap(canvas, state, full, route);
    return;
  }
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  const interactive = full && !!view, places = !interactive || !view.hidePlaces;
  const pixelRatio = w / (canvas.clientWidth || w);
  // The atlas canvas scales down in narrow dialogs. Keep its legend readable.
  const symbolScale = interactive ? pixelRatio : full ? Math.min(1.9, Math.max(1, pixelRatio)) : 1;
  const mapSign = (name: Sign, sx: number, sz: number, size: number, ink?: string) =>
    paintSign(ctx, name, sx, sz, size * symbolScale, ink);
  const bounds = WORLD.bounds, worldWidth = bounds.maxX - bounds.minX, worldDepth = bounds.maxZ - bounds.minZ;
  const currentVehicle = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId), aircraft = currentVehicle?.flight;
  const marine = isWatercraft(currentVehicle), swimming = !!state.player.swimming && !currentVehicle;
  const p = activePosition(state), span = state.rail?.ride ? 220 : aircraft ? Math.min(330, 200 + aircraft.altitude * 1.3) : marine ? 220 + Math.min(80, (currentVehicle?.speed ?? 0) * 2) : swimming ? 120 : state.player.vehicleId ? 160 : 76;
  if(isFarShore(state.regional?.finale)){
    const scale=interactive?view.scale*pixelRatio:full?Math.min(w/(FAR_SHORE.maxX-FAR_SHORE.minX+12),h/(FAR_SHORE.maxZ-FAR_SHORE.minZ+12)):Math.min(w,h)/span;
    const midX=interactive?view.center.x:full?(FAR_SHORE.minX+FAR_SHORE.maxX)/2:p.x,midZ=interactive?view.center.z:full?(FAR_SHORE.minZ+FAR_SHORE.maxZ)/2:p.z;
    const x=(v:number)=>w/2+(v-midX)*scale,z=(v:number)=>h/2+(v-midZ)*scale;
    ctx.fillStyle=interactive?'#131c2a':'#2d2c30';ctx.fillRect(0,0,w,h);
    for(const part of stormSites.island.parts){
      if(part.bottom>.5||part.width*part.depth<5)continue;
      ctx.fillStyle=part.solid?'#515054':part.width>90&&part.depth>60?'#858184':'#a9a8ac';
      ctx.fillRect(x(part.x-part.width/2),z(part.z-part.depth/2),part.width*scale,part.depth*scale);
    }
    if(full && places){
      ctx.font='bold '+Math.round(10*symbolScale)+'px monospace';ctx.textAlign='center';
      for(const [name,site] of [['CROSSING HOUSE',END_SITES.room],['RADIO REPAIRS',END_SITES.islandRadio],['PASSENGER QUAY',END_SITES.pier]] as const){
        const size=ctx.measureText(name).width;ctx.fillStyle='#29262d';ctx.fillRect(x(site.x)-size/2-3,z(site.z)-16*symbolScale,size+6,14*symbolScale);
        ctx.fillStyle='#e5e4e8';ctx.fillText(name,x(site.x),z(site.z)-5*symbolScale);
      }
    }
    if(interactive) paintAtlasRoute(ctx, route, x, z, pixelRatio);
    else if(route.length){
      ctx.beginPath();route.forEach((n,i)=>i?ctx.lineTo(x(n.x),z(n.z)):ctx.moveTo(x(n.x),z(n.z)));
      ctx.strokeStyle='#eb617c';ctx.lineWidth=3;ctx.stroke();const end=route.at(-1)!;mapSign('diamond',x(end.x),z(end.z),18,'#ff98af');
    }
    ctx.save();ctx.translate(x(p.x),z(p.z));ctx.rotate(state.player.heading);mapSign('heading',0,0,full?24:29);ctx.restore();
    canvas.setAttribute('aria-label','Crossing House, radio repair shop and passenger quay. Walking route shown.');return;
  }
  const pass=countyOpen(state), east=pass?COUNTY_END:bounds.maxX;
  const regions=REGIONS.slice(0,stageForChapter(chapterNumber(state.regional)));
  const north=Math.min(bounds.minZ,...regions.map(r=>r.bounds.minZ)),south=Math.max(MARINE_BOUNDS.maxZ,bounds.maxZ,...regions.map(r=>r.bounds.maxZ)),right=Math.max(east,...regions.map(r=>r.bounds.maxX));
  const scale = interactive ? view.scale * pixelRatio : full ? Math.min(w / (right-bounds.minX + 50), h / (south-north + 70)) : Math.min(w, h) / span;
  const cx = interactive ? view.center.x : full ? (bounds.minX + right) / 2 : p.x, cz = interactive ? view.center.z : full ? (north + south) / 2 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  const visible = (px: number, pz: number, margin = 30 * symbolScale) => x(px) >= -margin && x(px) <= w + margin && z(pz) >= -margin && z(pz) <= h + margin;
  // The interactive atlas is a surveyed sheet. The minimap keeps its own street plan below.
  if (interactive) {
    paintMainlandChart(ctx, { width: w, height: h, center: { x: cx, z: cz }, scale, ratio: pixelRatio }, { county: pass, regions });
    // Live layers start from one known pen, whatever the last frame left behind.
    ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#e5e4e8'; ctx.strokeStyle = '#a9a8ac';
  } else {
  ctx.fillStyle = '#1e1e21'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = interactive ? '#25363d' : '#2d2c30'; ctx.fillRect(0, z(bounds.maxZ + 1), w, h);
  ctx.fillStyle = interactive ? '#42494a' : '#363639'; ctx.fillRect(x(bounds.minX), z(bounds.minZ), worldWidth * scale, worldDepth * scale);
  if (interactive) for (const district of CITY_DISTRICTS) {
    const b = district.bounds;
    ctx.fillStyle = `#${district.color.toString(16).padStart(6, '0')}0c`;
    ctx.fillRect(x(b.minX), z(b.minZ), (b.maxX-b.minX)*scale, (b.maxZ-b.minZ)*scale);
  }
  ctx.strokeStyle = interactive ? '#a8b9b318' : '#3f3f42'; ctx.lineWidth = interactive ? pixelRatio : 1;
  const grid = interactive ? 20 * Math.pow(10, Math.max(0, Math.ceil(Math.log10(28 / (20 * view.scale))))) : 20;
  for (let n = Math.floor(bounds.minX / grid) * grid; n <= bounds.maxX + grid; n += grid) { ctx.beginPath(); ctx.moveTo(x(n), 0); ctx.lineTo(x(n), h); ctx.stroke(); }
  for (let n = Math.floor(bounds.minZ / grid) * grid; n <= bounds.maxZ + grid; n += grid) { ctx.beginPath(); ctx.moveTo(0, z(n)); ctx.lineTo(w, z(n)); ctx.stroke(); }
  ctx.strokeStyle = interactive ? '#a1a6a1' : '#8c8c8f'; ctx.lineWidth = WORLD.roads.width * scale;
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#a0a0a3'; ctx.lineWidth = .55 * scale; ctx.setLineDash([4 * scale, 6 * scale]);
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const block of WORLD.obstacles) {
    if (interactive && !visible(block.x, block.z, Math.max(block.width, block.depth) * scale)) continue;
    ctx.fillStyle = block.kind === 'fence' ? '#818184' : block.kind === 'container' ? '#5b5b5e' : '#525255';
    ctx.fillRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
    ctx.strokeStyle = '#616164'; ctx.lineWidth = .5;
    ctx.strokeRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
  }
  ctx.fillStyle = '#616064'; ctx.strokeStyle = '#97969a'; ctx.lineWidth = .7;
  for (const obstacle of MARINE_OBSTACLES) {
    ctx.fillRect(x(obstacle.x - obstacle.width / 2), z(obstacle.z - obstacle.depth / 2), obstacle.width * scale, obstacle.depth * scale);
    ctx.strokeRect(x(obstacle.x - obstacle.width / 2), z(obstacle.z - obstacle.depth / 2), obstacle.width * scale, obstacle.depth * scale);
  }
  ctx.save(); ctx.strokeStyle = '#97969a75'; ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
  ctx.strokeRect(x(MARINE_BOUNDS.minX), z(MARINE_BOUNDS.minZ), (MARINE_BOUNDS.maxX - MARINE_BOUNDS.minX) * scale,
    (MARINE_BOUNDS.maxZ - MARINE_BOUNDS.minZ) * scale);
  ctx.restore();
  for (const buoy of MARINE_BUOYS) {
    if (!full && Math.hypot(buoy.x - p.x, buoy.z - p.z) > span) continue;
    const bx = x(buoy.x), bz = z(buoy.z), r = (full ? 1.8 : 2.5) * symbolScale;
    if (buoy.kind === 'port') {
      ctx.fillStyle = '#ed869e'; ctx.fillRect(bx - r, bz - r, r * 2, r * 2);
    } else if (buoy.kind === 'starboard') {
      ctx.fillStyle = '#e8e5eb'; ctx.beginPath(); ctx.moveTo(bx, bz - r * 1.3);
      ctx.lineTo(bx + r * 1.25, bz + r); ctx.lineTo(bx - r * 1.25, bz + r); ctx.fill();
    } else {
      ctx.strokeStyle = '#bbb8c0'; ctx.lineWidth = symbolScale; ctx.beginPath(); ctx.arc(bx, bz, r, 0, Math.PI * 2); ctx.stroke();
    }
  }
  }
  if(!interactive && pass && (full || p.x>COUNTY_EDGE-165)) {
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
    if(full && (!interactive || view.scale > .18)){ctx.textAlign='center';ctx.font=`bold ${12*symbolScale}px monospace`;ctx.fillStyle='#e9e9ec';
      for(const [name,at] of [['HERON ACRES',{x:807,z:-280}],['THREE ELMS',COUNTY.farm],['NORTH DRAIN',COUNTY.publicScale],['LATCHFORD',COUNTY.square]] as const)if(!interactive||visible(at.x,at.z))ctx.fillText(name,x(at.x),z(at.z)+14*symbolScale);
      if(!interactive || view.scale > .45){ctx.font=`${10*symbolScale}px monospace`;ctx.fillStyle='#d5d5d8';for(const site of COUNTY_HAMLETS)if(!interactive||visible(site.x,site.z))ctx.fillText(site.name,x(site.x),z(site.z)-5*symbolScale);}
    }
  }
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
  if(!interactive)for(const r of regions){
    const b=r.bounds;if(!full&&(p.x<b.minX-span||p.x>b.maxX+span||p.z<b.minZ-span||p.z>b.maxZ+span))continue;
    ctx.fillStyle=r.id==='upper'?'#424145':r.id==='saltmere'?'#4d524f':'#45464a';ctx.fillRect(x(b.minX),z(b.minZ),(b.maxX-b.minX)*scale,(b.maxZ-b.minZ)*scale);
    for(const road of r.roads){ctx.strokeStyle=road.surface==='gravel'?'#868589':'#a1a4a0';ctx.lineWidth=Math.max(.75,road.width*scale);ctx.beginPath();road.nodes.forEach((pt,i)=>i?ctx.lineTo(x(pt.x),z(pt.z)):ctx.moveTo(x(pt.x),z(pt.z)));ctx.stroke();}
    if(!full || interactive && view.scale > .2)for(const lot of r.lots){
      if(interactive ? !visible(lot.x,lot.z,Math.max(lot.width,lot.depth)*scale) : Math.abs(lot.x-p.x)>span||Math.abs(lot.z-p.z)>span)continue;
      ctx.fillStyle=lot.sign?'#868589':'#606163';ctx.fillRect(x(lot.x-lot.width/2),z(lot.z-lot.depth/2),lot.width*scale,lot.depth*scale);
      if(interactive && view.scale > 1 && lot.sign){ctx.save();ctx.font=`${9*symbolScale}px monospace`;ctx.textAlign='center';ctx.fillStyle='#e0ddd2';ctx.fillText(lot.sign.toUpperCase(),x(lot.x),z(lot.z),Math.max(20*symbolScale,lot.width*scale));ctx.restore();}
    }
    if(full && (!interactive || view.scale < .7)){ctx.font='bold '+Math.max(10,11*symbolScale)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#e5e4e8';ctx.fillText(r.name.toUpperCase(),x((b.minX+b.maxX)/2),z((b.minZ+b.maxZ)/2));ctx.textAlign='left';}
    if(interactive && view.scale >= .7){
      ctx.save();ctx.font=`600 ${10*symbolScale}px monospace`;ctx.textAlign='center';ctx.textBaseline='middle';
      for(const district of r.districts){if(!visible(district.x,district.z))continue;const label=district.name.toUpperCase(),width=ctx.measureText(label).width;
        ctx.fillStyle='#1a2428cc';ctx.fillRect(x(district.x)-width/2-6*symbolScale,z(district.z)-9*symbolScale,width+12*symbolScale,18*symbolScale);
        ctx.fillStyle='#dfded1';ctx.fillText(label,x(district.x),z(district.z));}
      ctx.restore();
    }
  }
  if(!interactive)for(const gate of GATEWAYS.filter(g=>regions.some(r=>r.id===g.region))){ctx.lineWidth=Math.max(1,gate.road.width*scale);ctx.strokeStyle='#bcbbbf';ctx.beginPath();gate.road.nodes.forEach((p,i)=>i?ctx.lineTo(x(p.x),z(p.z)):ctx.moveTo(x(p.x),z(p.z)));ctx.stroke();}
  if(!interactive&&regions.some(r=>r.id==='saltmere')&&(full||Math.abs(p.x-1840)<span&&Math.abs(p.z-770)<span+170)){
    ctx.save();ctx.fillStyle='#858188';ctx.strokeStyle='#c2bec6';ctx.lineWidth=.8;
    for(const deck of BOARDWALK_DECK_PANELS){
      ctx.fillRect(x(deck.x-deck.width/2),z(deck.z-deck.depth/2),deck.width*scale,deck.depth*scale);
      ctx.strokeRect(x(deck.x-deck.width/2),z(deck.z-deck.depth/2),deck.width*scale,deck.depth*scale);
    }
    if(!full || interactive && view.scale > .3){
      ctx.fillStyle='#67646c';for(const shop of BOARDWALK_SHOPS)ctx.fillRect(x(shop.x-shop.width/2),z(shop.z-shop.depth/2),shop.width*scale,shop.depth*scale);
      for(const ride of [BOARDWALK_WHEEL,BOARDWALK_CAROUSEL]){
        ctx.strokeStyle='#e4dfe7';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x(ride.x),z(ride.z),ride.radius*scale,0,Math.PI*2);ctx.stroke();
      }
      if(places)mapSign('pier', x(BOARDWALK_WHEEL.x), z(BOARDWALK_WHEEL.z), 17, '#f2eff3');
      ctx.textAlign='right';ctx.font=`bold ${10*symbolScale}px sans-serif`;ctx.fillStyle='#f1edf3';ctx.fillText('PALACE PIER',x(1887),z(718));
    }
    ctx.restore();
  }
  for(const gate of GATEWAYS){
    if(regions.some(r=>r.id===gate.region)||!(gate.from==='vesper'||gate.from==='county'&&pass||regions.some(r=>r.id===gate.from)))continue;
    if(!full&&Math.hypot(gate.limit.x-p.x,gate.limit.z-p.z)>span)continue;
    const gx=x(gate.limit.x),gz=z(gate.limit.z),size=full?4:6;
    ctx.strokeStyle='#a9a8ac';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gx-size,gz-size*.55);ctx.lineTo(gx+size,gz+size*.55);ctx.moveTo(gx-size,gz+size*.55);ctx.lineTo(gx+size,gz-size*.55);ctx.stroke();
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
  drawPoliceHuntArea(ctx, state, x, z, scale, symbolScale);
  if (interactive) paintAtlasRoute(ctx, route, x, z, pixelRatio, marine || swimming);
  else if (route.length) {
    ctx.save();
    ctx.strokeStyle = '#eb617c'; ctx.lineWidth = full ? 3 : 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (marine || swimming) ctx.setLineDash([8 * symbolScale, 5 * symbolScale]);
    ctx.beginPath(); route.forEach((point, i) => i ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z))); ctx.stroke();
    const end = route.at(-1)!;
    ctx.restore();
    mapSign('diamond', x(end.x), z(end.z), 19, '#ff98af');
  }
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
  const racing = streetRaceView(state);
  const racingDescription = racing ? !racing.run ? `${racing.definition.title}, discovered night meet.`
    : racing.run.phase === 'escape' ? `${racing.definition.title}. The race has ended. Exclamation marks identify hostile rival cars.`
      : racing.run.phase === 'finished' ? `${racing.definition.title}. ${racing.result ? 'Official result recorded.' : 'Official timing pending.'}`
        : `${racing.definition.title}. Position ${racing.position} of ${racing.total}. Next gate ${(racing.run.passed % racing.definition.route.length) + 1} of ${racing.definition.route.length}. Numbered circles identify rivals by place.` : '';
  const mapLabel = `${full ? 'Harbor and street atlas. Anchors mark seven boardable marinas and dock ladders. Boat silhouettes mark water traffic; crimson silhouettes identify police boats in pursuit. Helicopters mark landing sites. Crane hooks mark industrial dispatch boards' : marine || swimming ? 'Navigable harbor near your position. Anchors mark dock ladders and berths' : 'Streets near your position'}. ${state.industrial.active && work ? work.title + '. ' + work.stage : racingDescription || (marine || swimming ? 'A dashed route leads through navigable water to a landing.' : 'Current objective route shown.')}`;
  const accessibleMapLabel = mapLabel + (state.rampage?.offers.length || state.rampage?.active ? ' Skull badges mark rotating Rampage contracts. The dashed ring marks an active contract zone. Diamonds mark demolition targets.' : '') + policeHuntMapDescription(state);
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
      paintSign(ctx, 'flag', sx, sz, size, color);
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
    paintSign(ctx, dining ? 'dining' : 'door', sx, sz, size, ink);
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
        const edge=Math.max(1,Math.abs(dx)/(w/2-14),Math.abs(dz)/(h/2-14));
        sx=w/2+dx/edge; sz=h/2+dz/edge;
      }
      mapSign(offer ? 'alert' : 'diamond', sx, sz, radius * 2 + 4, '#f3cedb');
      if(full && chapter?.props.includes(prop)) {ctx.font='bold 10px monospace';ctx.fillStyle='#e5e4e8';ctx.textAlign='left';ctx.fillText(prop.label,sx+10,sz-3);}
    }
    ctx.restore();
  }
  if (places && hasHomeKeys(state.safehouse)) {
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
    paintSign(ctx, 'helicopter', sx, sz, radius * 1.75, selected ? '#ff98af' : available ? '#f2f1f3' : '#bcbbbf');
    if (full) {
      const label = pad.shortName, baseline = sz + 20 * symbolScale;
      ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`;
      const labelWidth = ctx.measureText(label).width;
      ctx.fillStyle = '#252428ee'; ctx.fillRect(sx - labelWidth / 2 - 5, baseline - 7 * symbolScale, labelWidth + 10, 14 * symbolScale);
      ctx.fillStyle = selected ? '#ff98af' : '#dad9dd'; ctx.fillText(label, sx, baseline);
    }
    ctx.restore();
  }
  if (full && !interactive) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const district of CITY_DISTRICTS) {
      const b = district.bounds, labelX = x((b.minX + b.maxX) / 2), labelZ = z(b.minZ + 24);
      if (interactive && ((b.maxX-b.minX)*view.scale < 110 || labelX < -120*symbolScale || labelX > w+120*symbolScale || labelZ < -20*symbolScale || labelZ > h+20*symbolScale)) continue;
      ctx.font = `bold ${Math.round(12 * symbolScale)}px monospace`;
      const text = district.name.toUpperCase(), width = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(16, 16, 19, .93)'; ctx.fillRect(labelX - width / 2 - 7, labelZ - 9 * symbolScale, width + 14, 18 * symbolScale);
      ctx.fillStyle = '#e5e5e8'; ctx.fillText(text, labelX, labelZ);
    }
    ctx.font = '10px monospace'; ctx.fillStyle = '#b7b7ba';
    ctx.fillStyle = '#a9a8ac'; ctx.font = `600 ${Math.round(11 * symbolScale)}px monospace`;
    ctx.fillText('VESPER BAY / OPEN WATER', x((bounds.minX + bounds.maxX) / 2), z(470));
    if(!interactive){ctx.font = `${Math.round(8 * symbolScale)}px monospace`;
      ctx.fillText('ANCHORS · LANDINGS     DASHES · WATER ROUTE     RED · MARINE POLICE', x((bounds.minX + bounds.maxX) / 2), z(MARINE_BOUNDS.maxZ + 22));}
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
  mapSign('heading', 0, 0, full ? 24 : 29);
  ctx.restore();
}
