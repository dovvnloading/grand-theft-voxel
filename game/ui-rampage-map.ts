import type { GameState } from './core/types';
import { rampageAvailable } from './core/rampage';
import { RAMPAGE_RADIUS, rampageDefinition, rampageLocation } from './rampage-content';

/** The same contract badge at both map scales; viewing a map never reveals or starts work. */
export function drawRampageMap(ctx: CanvasRenderingContext2D, state: GameState,
  x: (value: number) => number, z: (value: number) => number, scale: number, full: boolean, symbolScale: number): void {
  const rampage = state.rampage;
  if (!rampage || !rampage.active && !rampageAvailable(state)) return;
  const markers = rampage.active ? [rampage.active] : rampage.offers;
  ctx.save();
  for (const marker of markers) {
    const definition = rampageDefinition(marker.rampageId), location = rampageLocation(marker.locationId);
    if (!definition || !location) continue;
    const sx = x(location.position.x), sz = z(location.position.z), size = (full ? 10 : 12) * symbolScale;
    const color = '#' + definition.accent.toString(16).padStart(6, '0');
    if (rampage.active) {
      ctx.beginPath(); ctx.arc(sx, sz, RAMPAGE_RADIUS * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#db694512'; ctx.fill(); ctx.strokeStyle = color;
      ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = '#201b1b'; ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      const px = sx + Math.cos(a) * size, pz = sz + Math.sin(a) * size;
      if (i) ctx.lineTo(px, pz); else ctx.moveTo(px, pz);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(size * 1.2)}px monospace`; ctx.fillText('R', sx, sz + .5);
    if (full) {
      const label = definition.title.toUpperCase();
      ctx.font = `bold ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      const width = ctx.measureText(label).width;
      const fitsRight = sx + size + width + 20 < ctx.canvas.width;
      const lx = fitsRight ? sx + size + 4 : sx - size - width - 16;
      ctx.fillStyle = '#201b1bf0'; ctx.fillRect(lx, sz - 10 * symbolScale, width + 12, 20 * symbolScale);
      ctx.fillStyle = color; ctx.fillText(label, lx + 6, sz);
    }
  }
  if (rampage.active) for (const id of rampage.active.vehicleIds) {
    const car = state.vehicles.find(vehicle => vehicle.id === id);
    if (!car || car.health <= 0) continue;
    const sx = x(car.x), sz = z(car.z), size = (full ? 5 : 7) * symbolScale;
    ctx.fillStyle = '#201b1b'; ctx.strokeStyle = '#ffb86c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sz - size); ctx.lineTo(sx + size, sz); ctx.lineTo(sx, sz + size);
    ctx.lineTo(sx - size, sz); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
