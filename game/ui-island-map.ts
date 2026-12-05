import { ISLAND_ATTRACTIONS, ISLAND_BOUNDS } from './vacation-island';
import type { GameState, Vec2 } from './core/types';
import { paintAtlasRoute, paintIslandGround } from './atlas-map';
import { paintSign } from './ui-art';

/** A visitor's plan of the same coast, buildings and stops used by the playable scene. */
export function drawIslandMap(canvas: HTMLCanvasElement, state: GameState, full: boolean, route: readonly Vec2[] = []): void {
  const ctx = canvas.getContext('2d'), trip = state.lottery.vacation.trip;
  if (!ctx || !trip) return;
  const w = canvas.width, h = canvas.height, pad = full ? 70 : 28;
  const label = `Saltwind Cay visitor map. ${state.lottery.vacation.postcards.length} of 3 postcards collected. Return at the southern jetty.${route.length ? ' Selected walking route shown.' : ''}`;
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
  const scale = Math.min((w - pad * 2) / (ISLAND_BOUNDS.maxX - ISLAND_BOUNDS.minX), (h - pad * 2) / (ISLAND_BOUNDS.maxZ - ISLAND_BOUNDS.minZ));
  const centerZ = (ISLAND_BOUNDS.minZ + ISLAND_BOUNDS.maxZ) / 2;
  const x = (value: number) => w / 2 + value * scale, z = (value: number) => h / 2 + (value - centerZ) * scale;
  paintIslandGround(ctx, x, z, scale, canvas.width / (canvas.clientWidth || canvas.width), w, h);
  if (route.length) paintAtlasRoute(ctx, route, x, z, canvas.width / (canvas.clientWidth || canvas.width));
  for (const [index, stop] of ISLAND_ATTRACTIONS.entries()) {
    const collected = !!stop.postcard && state.lottery.vacation.postcards.includes(stop.postcard);
    ctx.beginPath(); ctx.arc(x(stop.x), z(stop.z), full ? 12 : 7, 0, Math.PI * 2);
    ctx.fillStyle = collected ? '#962a44' : '#f3f1f4'; ctx.fill(); ctx.strokeStyle = '#616064'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = collected ? '#e5e4e8' : '#515054'; ctx.font = `bold ${full ? 12 : 8}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(stop.kind === 'return' ? 'R' : String(index), x(stop.x), z(stop.z) + .5);
    if (full) { ctx.font = 'bold 13px Georgia'; ctx.fillStyle = '#eee8d9'; ctx.textBaseline = 'top'; ctx.fillText(stop.name, x(stop.x), z(stop.z) + 17); }
  }
  if (route.length) {
    const destination = route[route.length - 1];
    paintSign(ctx, 'diamond', x(destination.x), z(destination.z), full ? 20 : 14, '#962f4c');
  }
  ctx.save(); ctx.translate(x(trip.x), z(trip.z)); ctx.rotate(trip.heading); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fillStyle = '#f7f6fa'; ctx.strokeStyle = '#363539'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#efeef2'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = `${full ? 21 : 12}px Georgia`; ctx.fillText('Saltwind Cay', 18, 15);
  ctx.font = `${full ? 11 : 8}px monospace`; ctx.fillText('VISITOR MAP / RETURN AT THE SOUTHERN JETTY', 18, full ? 44 : 33);
  ctx.textAlign = 'right'; ctx.fillText('N ↑', w - 18, 18);
  if (full) { ctx.textAlign = 'center'; ctx.font = '12px monospace'; ctx.fillText(`${state.lottery.vacation.postcards.length} / 3 POSTCARDS · CAFÉ & BUNGALOW INCLUDED · RETURN FARE PAID`, w / 2, h - 25); }
}
