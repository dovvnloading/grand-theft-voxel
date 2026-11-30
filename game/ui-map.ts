import { WORLD, type WorldPoint } from './world';
import { activePosition } from './core/simulation';
import type { GameState } from './core/types';
import { CAMPAIGN_LOCATIONS } from './campaign-content';
import { M03_ENCOUNTER } from './m03-content';

export function drawMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], full: boolean): void {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  const bounds = WORLD.bounds, worldWidth = bounds.maxX - bounds.minX, worldDepth = bounds.maxZ - bounds.minZ;
  const p = activePosition(state), span = state.player.vehicleId ? 160 : 76;
  const scale = full ? Math.min(w / (worldWidth + 50), h / (worldDepth + 70)) : Math.min(w, h) / span;
  const cx = full ? (bounds.minX + bounds.maxX) / 2 : p.x, cz = full ? (bounds.minZ + bounds.maxZ) / 2 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  ctx.fillStyle = '#122124'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#193335'; ctx.fillRect(0, z(bounds.maxZ + 1), w, h);
  ctx.fillStyle = '#213437'; ctx.fillRect(x(bounds.minX), z(bounds.minZ), worldWidth * scale, worldDepth * scale);
  ctx.strokeStyle = '#17292d'; ctx.lineWidth = 1;
  for (let n = Math.floor(bounds.minX / 20) * 20; n <= bounds.maxX + 20; n += 20) { ctx.beginPath(); ctx.moveTo(x(n), 0); ctx.lineTo(x(n), h); ctx.stroke(); }
  for (let n = Math.floor(bounds.minZ / 20) * 20; n <= bounds.maxZ + 20; n += 20) { ctx.beginPath(); ctx.moveTo(0, z(n)); ctx.lineTo(w, z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#405356'; ctx.lineWidth = WORLD.roads.width * scale;
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#6c7771'; ctx.lineWidth = .55 * scale; ctx.setLineDash([4 * scale, 6 * scale]);
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(bounds.minZ)); ctx.lineTo(x(n), z(bounds.maxZ - 2)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(bounds.minX), z(n)); ctx.lineTo(x(bounds.maxX), z(n)); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const block of WORLD.obstacles) {
    ctx.fillStyle = block.kind === 'fence' ? '#9a9074' : block.kind === 'container' ? '#6c6a50' : '#506260';
    ctx.fillRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
    ctx.strokeStyle = '#63716a'; ctx.lineWidth = .5;
    ctx.strokeRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
  }
  // The perimeter uses actual collision segments, leaving its two real gaps visible.
  if (state.campaign.m02Complete) {
    for (const [point, color] of [[M03_ENCOUNTER.entry, '#e4a473'], [M03_ENCOUNTER.quietExit, '#96c8ae']] as const) {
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
    ctx.fillStyle = state.wanted.phase === 'search' ? '#719fa9' : '#ec866a';
    ctx.beginPath(); ctx.arc(x(vehicle.x), z(vehicle.z), full ? 4 : 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const ped of state.peds) {
    if (ped.mode === 'riding') continue;
    if (ped.role === 'guard') {
      if (full || ped.mode === 'retreat' || ped.health <= 0 || Math.hypot(ped.x - p.x, ped.z - p.z) > 40) continue;
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(ped.heading);
      ctx.fillStyle = ped.awareness > .5 ? 'rgba(235, 136, 101, .16)' : 'rgba(210, 179, 125, .1)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, M03_ENCOUNTER.guardSightRange * scale, -Math.PI / 2 - M03_ENCOUNTER.guardHalfAngle, -Math.PI / 2 + M03_ENCOUNTER.guardHalfAngle); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ped.mode === 'chase' || ped.mode === 'windup' ? '#f48d69' : '#c3a47b';
      ctx.fillRect(-3, -3, 6, 6); ctx.restore();
    } else if (state.campaign.workerRecruited || state.campaign.stage === 'm03_reach_worker') {
      ctx.save(); ctx.translate(x(ped.x), z(ped.z)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ped.mode === 'downed' ? '#f48d69' : '#9ed4b2'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
  }
  if (full) {
    const landmarks = [{ x: -44, z: 43, label: '01' }, { x: 47, z: -47, label: '02' }, { x: 43, z: 27, label: '03' }, { x: -1, z: 94, label: '04' },
      { ...CAMPAIGN_LOCATIONS.workshop, label: '05' }, { ...CAMPAIGN_LOCATIONS.freightPickup, label: '06' }, { x: 193, z: 19, label: '07' }];
    ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const item of landmarks) { ctx.fillStyle = '#152729'; ctx.fillRect(x(item.x) - 15, z(item.z) - 13, 30, 26); ctx.strokeStyle = '#9aa493'; ctx.lineWidth = 1; ctx.strokeRect(x(item.x) - 15, z(item.z) - 13, 30, 26); ctx.fillStyle = '#e0dfcd'; ctx.fillText(item.label, x(item.x), z(item.z)); }
    ctx.font = '12px monospace'; ctx.fillStyle = '#9db3aa'; ctx.fillText('BLACKGLASS', x(20), z(bounds.minZ - 13)); ctx.fillText('BREAKWATER', x(-48), z(bounds.maxZ + 15)); ctx.fillText('EAST QUAY', x(210), z(bounds.minZ - 13)); ctx.fillStyle = '#728e89'; ctx.fillText('VESPER BAY', x(165), z(bounds.maxZ + 25));
  }
  ctx.save(); ctx.translate(x(p.x), z(p.z));
  const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
  ctx.rotate(vehicle?.heading ?? state.player.heading);
  ctx.fillStyle = '#f7f2dd'; ctx.strokeStyle = '#19282b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 5); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
