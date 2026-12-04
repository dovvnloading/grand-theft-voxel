import { ISLAND_ATTRACTIONS, ISLAND_BOUNDS, ISLAND_COAST, ISLAND_SOLIDS } from './vacation-island';
import type { GameState } from './core/types';

/** A visitor's plan of the same coast, buildings and stops used by the playable scene. */
export function drawIslandMap(canvas: HTMLCanvasElement, state: GameState, full: boolean): void {
  const ctx = canvas.getContext('2d'), trip = state.lottery.vacation.trip;
  if (!ctx || !trip) return;
  const w = canvas.width, h = canvas.height, pad = full ? 70 : 28;
  const scale = Math.min((w - pad * 2) / (ISLAND_BOUNDS.maxX - ISLAND_BOUNDS.minX), (h - pad * 2) / (ISLAND_BOUNDS.maxZ - ISLAND_BOUNDS.minZ));
  const centerZ = (ISLAND_BOUNDS.minZ + ISLAND_BOUNDS.maxZ) / 2;
  const x = (value: number) => w / 2 + value * scale, z = (value: number) => h / 2 + (value - centerZ) * scale;
  ctx.fillStyle = '#6d9f9b'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#a4c3b366'; ctx.lineWidth = 1;
  for (let row = 0; row < h; row += 19) { ctx.beginPath(); for (let col = 0; col <= w; col += 4) { const y = row + Math.sin(col / 22) * 2; if (!col) ctx.moveTo(col, y); else ctx.lineTo(col, y); } ctx.stroke(); }
  ctx.beginPath(); ISLAND_COAST.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z))); ctx.closePath();
  ctx.fillStyle = '#dfd3ad'; ctx.strokeStyle = '#bed2bc'; ctx.lineWidth = 9; ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#9d9e74'; ctx.fillRect(x(-3.1), z(25), 6.2 * scale, 22 * scale);
  ctx.fillStyle = '#8b9671';
  for (const solid of ISLAND_SOLIDS) ctx.fillRect(x(solid.x - solid.width / 2), z(solid.z - solid.depth / 2), Math.max(2, solid.width * scale), Math.max(2, solid.depth * scale));
  for (const [index, stop] of ISLAND_ATTRACTIONS.entries()) {
    const collected = !!stop.postcard && state.lottery.vacation.postcards.includes(stop.postcard);
    ctx.beginPath(); ctx.arc(x(stop.x), z(stop.z), full ? 12 : 7, 0, Math.PI * 2);
    ctx.fillStyle = collected ? '#50684c' : '#f5eaca'; ctx.fill(); ctx.strokeStyle = '#546d56'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = collected ? '#f3e7c8' : '#375640'; ctx.font = `bold ${full ? 12 : 8}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(stop.kind === 'return' ? 'R' : String(index), x(stop.x), z(stop.z) + .5);
    if (full) { ctx.font = 'bold 13px Georgia'; ctx.fillStyle = '#284737'; ctx.textBaseline = 'top'; ctx.fillText(stop.name, x(stop.x), z(stop.z) + 17); }
  }
  ctx.save(); ctx.translate(x(trip.x), z(trip.z)); ctx.rotate(trip.heading); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fillStyle = '#fff9e4'; ctx.strokeStyle = '#253e35'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#e8efdc'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = `${full ? 21 : 12}px Georgia`; ctx.fillText('Saltwind Cay', 18, 15);
  ctx.font = `${full ? 11 : 8}px monospace`; ctx.fillText('VISITOR MAP / RETURN AT THE SOUTHERN JETTY', 18, full ? 44 : 33);
  ctx.textAlign = 'right'; ctx.fillText('N ↑', w - 18, 18);
  if (full) { ctx.textAlign = 'center'; ctx.font = '12px monospace'; ctx.fillText(`${state.lottery.vacation.postcards.length} / 3 POSTCARDS · CAFÉ & BUNGALOW INCLUDED · RETURN FARE PAID`, w / 2, h - 25); }
}
