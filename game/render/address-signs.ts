import type { CityDistrictId } from '../city-content';
import type { Collider } from '../world';

export type SignStyle = 'harbor' | 'works' | 'ward' | 'clinic' | 'civic' | 'radio' | 'estate' | 'theater';
const palettes: Record<SignStyle, readonly [string, string, string]> = {
  harbor: ['#c6c5ab', '#263e46', '#9a5540'], works: ['#c6a16c', '#322e2c', '#744b37'],
  ward: ['#702f33', '#f2dcaa', '#cf9c72'], clinic: ['#ccd6c5', '#25564f', '#408477'],
  civic: ['#324740', '#e0c8a1', '#b3976b'], radio: ['#c1c7b8', '#304450', '#aa563f'],
  estate: ['#c5b493', '#3c433c', '#78634e'], theater: ['#342e41', '#f3ceae', '#cc8da2'],
};

export function addressSignStyle(o: Collider, district: CityDistrictId): SignStyle {
  if (o.id === 'city-low-ward-clinic') return 'clinic';
  if (o.id === 'city-vesper-radio') return 'radio';
  if (district === 'blackglass') return 'theater';
  if (district === 'crown-hill') return 'estate';
  if (district === 'municipal-core') return 'civic';
  if (district === 'low-ward') return 'ward';
  return district === 'switchyard' || o.kind === 'garage' ? 'works' : 'harbor';
}

/** Hand-painted trade signs retain their original business names on the wall and the roof. */
export function drawAddressSign(ctx: CanvasRenderingContext2D, text: string, subtitle: string, style: SignStyle): void {
  const [back, ink, accent] = palettes[style];
  ctx.fillStyle = back; ctx.fillRect(0, 0, 1024, 256);
  const stroke = (points: readonly (readonly [number, number])[], color: string, width: number, close = false) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (close) ctx.closePath(); ctx.stroke();
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) };
  let left = 55, right = 969, face = 'bold 98px "Arial Narrow", Arial, sans-serif';
  if (style === 'works') {
    for (const x of [17, 951]) for (let i = 0; i < 4; i++) stroke([[x, 72 + i * 38], [x + 55, 44 + i * 38]], ink, 18);
    rect(95, 24, 834, 7, ink); rect(95, 222, 834, 7, ink); left = 103; right = 921;
  } else if (style === 'harbor') {
    rect(0, 0, 1024, 16, ink); rect(0, 228, 1024, 28, ink); rect(0, 216, 1024, 5, accent);
    // Two hoists of a shipping house flag.
    rect(36, 54, 8, 135, ink); rect(44, 57, 84, 39, accent); rect(44, 96, 84, 37, ink);
    rect(71, 57, 12, 76, back); left = 150;
  } else if (style === 'clinic') {
    rect(0, 0, 160, 256, ink); rect(57, 65, 44, 126, back); rect(22, 104, 115, 44, back);
    rect(176, 26, 814, 5, accent); rect(176, 224, 814, 5, accent); left = 188;
  } else if (style === 'radio') {
    rect(0, 0, 168, 256, ink); stroke([[55, 190], [82, 99], [110, 190]], back, 8);
    stroke([[66, 150], [99, 150]], back, 5);
    for (const r of [20, 38, 57]) { ctx.strokeStyle = r === 57 ? accent : back; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(82, 98, r, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); }
    rect(81, 80, 5, 28, back); rect(168, 215, 856, 13, accent); left = 194;
  } else if (style === 'ward') {
    face = 'bold italic 100px Georgia, serif'; ctx.strokeStyle = accent; ctx.lineWidth = 7; ctx.strokeRect(15, 15, 994, 226);
    for (const x of [46, 978]) stroke([[x - 15, 128], [x, 98], [x + 15, 128], [x, 158]], ink, 5, true);
    left = 75; right = 949;
  } else if (style === 'theater') {
    face = 'bold 96px Georgia, serif';
    for (const s of [-1, 1]) {
      const edge = s < 0 ? 19 : 1005;
      for (let i = 0; i < 4; i++) stroke([[edge - s * i * 10, 51 + i * 14], [edge - s * (61 + i * 8), 128], [edge - s * i * 10, 205 - i * 14]], i % 2 ? accent : ink, 4);
    }
    for (let i = 0; i < 27; i++) { rect(100 + i * 31, 23, 8, 5, ink); rect(100 + i * 31, 228, 8, 5, ink); }
    left = 104; right = 920;
  } else {
    face = style === 'estate' ? 'bold 91px Georgia, serif' : 'bold 93px Georgia, serif';
    ctx.lineWidth = 5; ctx.strokeStyle = accent; ctx.strokeRect(17, 17, 990, 222);
    for (const y of [37, 213]) rect(49, y, 926, 3, accent);
    const x = 63;
    if (style === 'estate') {
      stroke([[x - 23, 106], [x - 13, 120], [x, 92], [x + 13, 120], [x + 23, 106], [x + 16, 142], [x - 16, 142]], ink, 5, true);
      rect(x - 18, 151, 36, 4, ink);
    } else {
      stroke([[x - 27, 108], [x, 89], [x + 27, 108]], ink, 6, true);
      for (const u of [-17, 0, 17]) rect(x + u - 3, 115, 6, 34, ink);
      rect(x - 27, 154, 54, 6, ink);
    }
    left = 110; right = 957;
  }
  ctx.font = face; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const scale = Math.min(1, (right - left) / Math.max(1, ctx.measureText(text).width));
  ctx.save(); ctx.translate((left + right) / 2, subtitle ? 105 : 130); ctx.scale(scale, 1); ctx.fillText(text, 0, 0); ctx.restore();
  if (subtitle) { ctx.font = 'bold 26px monospace'; ctx.fillText(subtitle, (left + right) / 2, 187, right - left); }
}
