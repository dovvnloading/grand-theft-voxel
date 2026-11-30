import { WORLD, type WorldPoint } from './world';
import { activePosition } from './core/simulation';
import type { GameState } from './core/types';
import { CAMPAIGN_LOCATIONS } from './campaign-content';

export function drawMap(canvas: HTMLCanvasElement, state: GameState, route: WorldPoint[], full: boolean): void {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const { width: w, height: h } = canvas;
  const p = activePosition(state), span = full ? 325 : 160, scale = Math.min(w, h) / span;
  const cx = full ? 0 : p.x, cz = full ? -7 : p.z;
  const x = (v: number) => w / 2 + (v - cx) * scale, z = (v: number) => h / 2 + (v - cz) * scale;
  ctx.fillStyle = '#122124'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#193335'; ctx.fillRect(0, z(113), w, h);
  ctx.fillStyle = '#213437'; ctx.fillRect(x(-138), z(-138), 276 * scale, 250 * scale);
  ctx.strokeStyle = '#17292d'; ctx.lineWidth = 1;
  for (let n = -160; n <= 160; n += 20) { ctx.beginPath(); ctx.moveTo(x(n), 0); ctx.lineTo(x(n), h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, z(n)); ctx.lineTo(w, z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#405356'; ctx.lineWidth = WORLD.roads.width * scale;
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(-135)); ctx.lineTo(x(n), z(110)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(-135), z(n)); ctx.lineTo(x(135), z(n)); ctx.stroke(); }
  ctx.strokeStyle = '#6c7771'; ctx.lineWidth = .55 * scale; ctx.setLineDash([4 * scale, 6 * scale]);
  for (const n of WORLD.roads.vertical) { ctx.beginPath(); ctx.moveTo(x(n), z(-135)); ctx.lineTo(x(n), z(110)); ctx.stroke(); }
  for (const n of WORLD.roads.horizontal) { ctx.beginPath(); ctx.moveTo(x(-135), z(n)); ctx.lineTo(x(135), z(n)); ctx.stroke(); }
  ctx.setLineDash([]);
  for (const block of WORLD.obstacles) {
    if (block.kind === 'fence') continue;
    ctx.fillStyle = block.kind === 'container' ? '#435350' : '#506260';
    ctx.fillRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
    ctx.strokeStyle = '#63716a'; ctx.lineWidth = .5;
    ctx.strokeRect(x(block.x - block.width / 2), z(block.z - block.depth / 2), block.width * scale, block.depth * scale);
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
  if (full) {
    const landmarks = [{ x: -44, z: 43, label: '01' }, { x: 47, z: -47, label: '02' }, { x: 43, z: 27, label: '03' }, { x: -1, z: 94, label: '04' },
      { ...CAMPAIGN_LOCATIONS.workshop, label: '05' }, { ...CAMPAIGN_LOCATIONS.freightPickup, label: '06' }];
    ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const item of landmarks) { ctx.fillStyle = '#152729'; ctx.fillRect(x(item.x) - 15, z(item.z) - 13, 30, 26); ctx.strokeStyle = '#9aa493'; ctx.lineWidth = 1; ctx.strokeRect(x(item.x) - 15, z(item.z) - 13, 30, 26); ctx.fillStyle = '#e0dfcd'; ctx.fillText(item.label, x(item.x), z(item.z)); }
    ctx.font = '12px monospace'; ctx.fillStyle = '#9db3aa'; ctx.fillText('BLACKGLASS', x(40), z(-139)); ctx.fillText('BREAKWATER', x(-50), z(118)); ctx.fillStyle = '#728e89'; ctx.fillText('VESPER BAY', x(60), z(142));
  }
  ctx.save(); ctx.translate(x(p.x), z(p.z));
  const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
  ctx.rotate(vehicle?.heading ?? state.player.heading);
  ctx.fillStyle = '#f7f2dd'; ctx.strokeStyle = '#19282b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 5); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
