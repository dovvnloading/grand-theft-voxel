import { COUNTY, COUNTY_EDGE, COUNTY_END, COUNTY_ROADS, COUNTY_BUILDINGS, EAST_BANK, countyOpen } from './bellwether';
import { WORLD, type WorldPoint } from './world';
import { activePosition } from './core/simulation';
import type { GameState } from './core/types';
import { CITY_DISTRICTS } from './city-content';
import { CITY_CONTRACTS, CITY_SERVICES, CITY_FINDS } from './city-activities';
import { CAMPAIGN_LOCATIONS } from './campaign-content';
import { M03_ENCOUNTER } from './m03-content';
import { SUPPLY_SITES, siteOffer } from './supplies';
import { nightView } from './core/night-work';
import { nightAvailable } from './core/night-director';

import { HOME, hasHomeKeys } from './safehouse';

export function drawMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], full: boolean): void {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  const bounds = WORLD.bounds, worldWidth = bounds.maxX - bounds.minX, worldDepth = bounds.maxZ - bounds.minZ;
  const p = activePosition(state), span = state.player.vehicleId ? 160 : 76;
  const pass=countyOpen(state), east=pass?COUNTY_END:bounds.maxX;
  const scale = full ? Math.min(w / (east-bounds.minX + 50), h / (worldDepth + 70)) : Math.min(w, h) / span;
  const cx = full ? (bounds.minX + east) / 2 : p.x, cz = full ? (bounds.minZ + bounds.maxZ) / 2 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  ctx.fillStyle = '#161517'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#222123'; ctx.fillRect(0, z(bounds.maxZ + 1), w, h);
  ctx.fillStyle = '#34312f'; ctx.fillRect(x(bounds.minX), z(bounds.minZ), worldWidth * scale, worldDepth * scale);
  ctx.strokeStyle = '#302d2b'; ctx.lineWidth = 1;
  for (let n = Math.floor(bounds.minX / 20) * 20; n <= bounds.maxX + 20; n += 20) { ctx.beginPath(); ctx.moveTo(x(n), 0); ctx.lineTo(x(n), h); ctx.stroke(); }
  for (let n = Math.floor(bounds.minZ / 20) * 20; n <= bounds.maxZ + 20; n += 20) { ctx.beginPath(); ctx.moveTo(0, z(n)); ctx.lineTo(w, z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#7d776e'; ctx.lineWidth = WORLD.roads.width * scale;
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#a9a093'; ctx.lineWidth = .55 * scale; ctx.setLineDash([4 * scale, 6 * scale]);
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const block of WORLD.obstacles) {
    ctx.fillStyle = block.kind === 'fence' ? '#8c8173' : block.kind === 'container' ? '#675a4d' : '#484440';
    ctx.fillRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
    ctx.strokeStyle = '#625c54'; ctx.lineWidth = .5;
    ctx.strokeRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
  }
  if(pass && (full || p.x>COUNTY_EDGE-165)) {
    ctx.fillStyle='#34413a';ctx.fillRect(x(EAST_BANK),z(bounds.minZ),(COUNTY_END-EAST_BANK)*scale,worldDepth*scale);
    ctx.fillStyle='#34464c';ctx.fillRect(x(COUNTY_EDGE),z(bounds.minZ),(EAST_BANK-COUNTY_EDGE)*scale,worldDepth*scale);
    for(const road of COUNTY_ROADS) {
      ctx.lineWidth=Math.max(full?1.8:2,road.width*scale);ctx.strokeStyle=road.surface==='gravel'?'#a99370':road.name==='County 8'?'#d6af75':'#9ca48f';
      ctx.beginPath();road.nodes.forEach((v,i)=>i?ctx.lineTo(x(v.x),z(v.z)):ctx.moveTo(x(v.x),z(v.z)));ctx.stroke();
    }
    ctx.fillStyle='#b5aa92';for(const b of COUNTY_BUILDINGS)ctx.fillRect(x(b.x-b.width/2),z(b.z-b.depth/2),b.width*scale,b.depth*scale);
    if(full){ctx.textAlign='center';ctx.font='bold 12px monospace';ctx.fillStyle='#f6eacb';
      for(const [name,at] of [['HERON ACRES',{x:807,z:-280}],['THREE ELMS',COUNTY.farm],['NORTH DRAIN',COUNTY.publicScale],['LATCHFORD',COUNTY.square]] as const)ctx.fillText(name,x(at.x),z(at.z)+14);
    }
  }
  for(const at of [COUNTY.switchyard,COUNTY.municipal,...(pass?[COUNTY.latchford]:[])]) {
    ctx.fillStyle=pass?'#bce0c4':'#aaa294';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText('B',x(at.x),z(at.z));
  }
  if(pass && state.county.parked && state.county.parked.id!==state.player.vehicleId){
    const car=state.vehicles.find(v=>v.id===state.county.parked?.id);
    if(car){ctx.fillStyle='#c0ddd8';ctx.fillText('P',x(car.x),z(car.z));}
  }
  if (state.campaign.stage === 'm02_choice') {
    const receiving = CAMPAIGN_LOCATIONS.cargoDropoff;
    ctx.save(); ctx.translate(x(receiving.x), z(receiving.z));
    ctx.fillStyle = '#dcd5c7'; ctx.fillRect(-4, -4, 8, 8);
    if (full) { ctx.font = 'bold 10px monospace'; ctx.fillText('EAST RECEIVING', 7, -6); }
    ctx.restore();
  }
  // The perimeter uses actual collision segments, leaving its two real gaps visible.
  if (state.campaign.m02Complete) {
    for (const [point, color] of [[M03_ENCOUNTER.entry, '#e4a473'], [M03_ENCOUNTER.quietExit, '#ded4c4']] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x(point.x), z(point.z), full ? 6 : 7, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (route.length) {
    ctx.strokeStyle = '#e5ac6e'; ctx.lineWidth = full ? 3 : 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); route.forEach((point, i) => i ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z))); ctx.stroke();
    const end = route.at(-1)!;
    ctx.save(); ctx.translate(x(end.x), z(end.z)); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#f0c180'; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  }
  for (const vehicle of state.vehicles) {
    if (vehicle.role !== 'police' || state.wanted.phase === 'clear') continue;
    ctx.fillStyle = state.wanted.phase === 'search' ? '#eaca89' : '#ee806a';
    ctx.beginPath(); ctx.arc(x(vehicle.x), z(vehicle.z), full ? 4 : 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const ped of state.peds) {
    if (ped.mode === 'riding') continue;
    if (ped.role === 'incident-hostile' || ped.role === 'incident-local') {
      if (ped.health <= 0 || full || Math.hypot(ped.x-p.x,ped.z-p.z)>48) continue;
      ctx.fillStyle = ped.role === 'incident-hostile' ? '#f58c73' : '#bce6d1';
      ctx.strokeStyle = '#252525'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x(ped.x),z(ped.z),3.4,0,2*Math.PI); ctx.fill(); ctx.stroke();
    } else if (ped.role === 'guard') {
      if (full || ped.mode === 'retreat' || ped.health <= 0 || Math.hypot(ped.x - p.x, ped.z - p.z) > 40) continue;
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(ped.heading);
      ctx.fillStyle = ped.awareness > .5 ? 'rgba(235, 136, 101, .16)' : 'rgba(210, 179, 125, .1)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, M03_ENCOUNTER.guardSightRange * scale, -Math.PI / 2 - M03_ENCOUNTER.guardHalfAngle, -Math.PI / 2 + M03_ENCOUNTER.guardHalfAngle); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ped.mode === 'chase' || ped.mode === 'windup' ? '#f48d69' : '#c3a47b';
      ctx.fillRect(-3, -3, 6, 6); ctx.restore();
    } else if (ped.role === 'officer') {
      // Marr's men appear on the map only once they move on Mara.
      if (ped.mode === 'waiting' || ped.mode === 'retreat' || ped.health <= 0 || !full && Math.hypot(ped.x - p.x, ped.z - p.z) > 60) continue;
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ped.mode === 'chase' || ped.mode === 'windup' ? '#f48d69' : '#8fb4e6'; ctx.fillRect(-3, -3, 6, 6); ctx.restore();
    } else if (state.campaign.workerRecruited || state.campaign.stage === 'm03_reach_worker') {
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ped.mode === 'downed' ? '#f48d69' : '#eee6d6'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
  }
  // Real pickup and service coordinates are shared with interaction and persistence.
  for (const job of CITY_CONTRACTS) {
    const selected = state.city?.active?.contractId === job.id;
    if (!full && Math.hypot(job.start.x - p.x, job.start.z - p.z) > span) continue;
    const r = full ? selected ? 10 : 8 : 5;
    ctx.fillStyle = selected ? '#f0c180' : '#282624'; ctx.strokeStyle = '#e0b77c'; ctx.lineWidth = selected ? 2 : 1;
    ctx.beginPath(); ctx.arc(x(job.start.x), z(job.start.z), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = selected ? '#211f1e' : '#f0d7ad'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', x(job.start.x), z(job.start.z));
  }
  for (const service of CITY_SERVICES) {
    if (!full && Math.hypot(service.position.x - p.x, service.position.z - p.z) > span) continue;
    const sx = x(service.position.x), sz = z(service.position.z);
    ctx.fillStyle = '#e8dfce'; ctx.strokeStyle = '#201f1e'; ctx.lineWidth = 1;
    ctx.fillRect(sx - 4, sz - 4, 8, 8); ctx.strokeRect(sx - 4, sz - 4, 8, 8);
    if (!full) { ctx.fillStyle = '#201f1e'; ctx.font = 'bold 9px monospace'; ctx.fillText(service.kind === 'repair' ? 'R' : '+', sx, sz); }
  }
  for (const find of CITY_FINDS) {
    const found = state.city?.found.includes(find.id);
    if (full ? !found : !found && Math.hypot(find.position.x - p.x, find.position.z - p.z) > 38) continue;
    ctx.strokeStyle = found ? '#a99e90' : '#f2eadc'; ctx.lineWidth = 1.5;
    ctx.save(); ctx.translate(x(find.position.x), z(find.position.z)); ctx.rotate(Math.PI / 4); ctx.strokeRect(-3, -3, 6, 6); ctx.restore();
  }
  for (const site of SUPPLY_SITES) {
    const distance = Math.hypot(site.x - p.x, site.z - p.z);
    if (distance > (full ? 75 : 38)) continue;
    const offer = siteOffer(state, site);
    if (!offer) continue;
    const sx = Math.round(x(site.x)), sz = Math.round(z(site.z));
    ctx.fillStyle = '#292624'; ctx.strokeStyle = offer === 'weapon' ? '#f1e1b9' : '#d4a96c'; ctx.lineWidth = 1.4;
    ctx.fillRect(sx - 5, sz - 3, 10, 7); ctx.strokeRect(sx - 5, sz - 3, 10, 7);
    ctx.beginPath();
    if (offer === 'weapon') { ctx.moveTo(sx - 2, sz - 3); ctx.lineTo(sx - 2, sz - 5); ctx.lineTo(sx + 2, sz - 5); ctx.lineTo(sx + 2, sz - 3); }
    else { ctx.moveTo(sx - 2, sz); ctx.lineTo(sx + 2, sz); }
    ctx.stroke();
  }
  const night = state.night.active || nightAvailable(state) ? nightView(state) : null;
  if (night) {
    ctx.save();
    for (const prop of night.props) {
      if (prop.status !== 'target' && prop.status !== 'choice') continue;
      const offer = prop.kind === 'contact', radius = offer ? 8 : 5;
      let sx = x(prop.x), sz = z(prop.z);
      if (offer && !full) {
        const dx=sx-w/2, dz=sz-h/2;
        const edge=Math.max(1,Math.abs(dx)/(w/2-14),Math.abs(dz)/(h/2-14));
        sx=w/2+dx/edge; sz=h/2+dz/edge;
      }
      ctx.fillStyle = '#182927'; ctx.strokeStyle = '#9cdfc5'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx,sz-radius); ctx.lineTo(sx+radius,sz);
      ctx.lineTo(sx,sz+radius); ctx.lineTo(sx-radius,sz); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (offer) {
        ctx.fillStyle = '#f2f1df'; ctx.font='bold 11px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('!',sx,sz+.5);
      }
    }
    ctx.restore();
  }
  if (hasHomeKeys(state.safehouse)) {
    const sx = x(HOME.door.x), sz = z(HOME.door.z);
    ctx.save(); ctx.translate(sx,sz); ctx.fillStyle='#91b8aa'; ctx.strokeStyle='#202724'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-8,-1); ctx.lineTo(0,-8); ctx.lineTo(8,-1); ctx.lineTo(6,0); ctx.lineTo(6,7); ctx.lineTo(-6,7); ctx.lineTo(-6,0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#263a34'; ctx.fillRect(-1,2,3,5);
    if(full){ctx.font='bold 10px monospace'; ctx.textAlign='left'; ctx.fillStyle='#eae8d7';ctx.fillText('FLAT 4',9,4);}
    ctx.restore();
  }
  if (full) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const district of CITY_DISTRICTS) {
      const b = district.bounds, labelX = x((b.minX + b.maxX) / 2), labelZ = z(b.minZ + 24);
      ctx.font = 'bold 12px monospace';
      const text = district.name.toUpperCase(), width = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(17, 17, 18, .93)'; ctx.fillRect(labelX - width / 2 - 7, labelZ - 9, width + 14, 18);
      ctx.fillStyle = '#eee5d5'; ctx.fillText(text, labelX, labelZ);
    }
    ctx.font = '10px monospace'; ctx.fillStyle = '#c1b7a9';
    ctx.fillText('VESPER BAY / ATLANTIC WATERFRONT', x((bounds.minX + bounds.maxX) / 2), z(bounds.maxZ + 22));
  }
  ctx.save(); ctx.translate(x(p.x), z(p.z));
  const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
  ctx.rotate(vehicle?.heading ?? state.player.heading);
  ctx.fillStyle = '#fcf6eb'; ctx.strokeStyle = '#201e1c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 5); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
