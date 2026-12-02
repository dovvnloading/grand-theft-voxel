import type { WeaponId } from '../arsenal';

const transfers: Record<WeaponId, [string, string]> = {
  kingfisher: ['MERCER P9', 'VBPD    14-73'],
  switchback: ['M12', 'PORT AUTHORITY  •  061'],
  coachlight: ['WARD & SONS', 'Nº 041'],
  relay: ['QUAY ELECTRIC', '157   /   ISOLATE'],
  'dead-letter': ['MILLWRIGHT', 'YARD TOOL   026'],
  'roman-candle': ['R4  /  138', 'MARLOWE   •   LOT 52'],
  'depth-charge': ['D-07', 'BREAKWATER'],
  eventide: ['UNDERTOW', 'TRANSFER   034'],
};

/** Ink and shallow factory marks sit directly on the finish. Alpha reveals the material below. */
export function engravedMark(id: WeaponId): HTMLCanvasElement | undefined {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 112;
  const c = canvas.getContext('2d');
  if (!c) return;
  const [maker, number] = transfers[id];
  c.fillStyle = id === 'relay' || id === 'dead-letter' ? '#302e27' : '#d7d0bc';
  c.globalAlpha = 0.78;
  c.font = id === 'coachlight' ? 'bold 44px Georgia' : 'bold 48px Consolas, monospace';
  c.fillText(maker, 8, 54, 366);
  c.font = '26px Consolas, monospace';
  c.fillText(number, 9, 88, 357);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 290; i++) c.fillRect((i * 149.9) % 384, (i * 67.37) % 112, 1 + (i % 6), 1 + (i % 3));
  return canvas;
}
