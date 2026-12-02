import type { Collider } from '../../game/world';
import type { CityBox } from '../../game/render/district-architecture';

// Sample structure alone. Trim smaller than a metre, finishes and illumination cannot distinguish two roofs.
const size = 14;
export function sampleRoof(o: Collider, parts: Parameters<CityBox>[]): number[][] {
  const field = new Float64Array(size * size);
  for (const [, x, y, z, w, h, d, , yaw = 0, , shape] of parts) {
    if (Math.min(w, d) < 1) continue;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const dx = o.x + ((i + .5) / size - .5) * o.width - x, dz = o.z + ((j + .5) / size - .5) * o.depth - z;
      const u = (c * dx - s * dz) / w, v = (s * dx + c * dz) / d;
      if (Math.max(Math.abs(u), Math.abs(v)) > .5) continue;
      let fraction = 1;
      if (shape) {
        const [sx, sz, ox, oz, cut] = shape;
        if (cut === 'rafter') {
          fraction = .5 + sz / 2 + 2 * oz * v;
        } else if (cut === 'strut') {
          fraction = oz ? Math.min(1, .5 + (v + Math.sign(oz) * sz / 2) / (2 * oz)) : 1;
        } else if (cut === 'sector') {
          if (Math.abs(u) > (v + .5) / 2) continue;
          fraction = Math.min(1, (.5 - v) / (1 - sz));
        } else if (cut) {
          const t = .5 + (cut === 'front' ? v : -v);
          if (Math.abs(u - t * ox) > .5 * (1 - t * (1 - sx))) continue;
        } else {
          for (const [coordinate, span, offset] of [[u, sx, ox], [v, sz, oz]]) {
            for (const direction of [-1, 1]) {
              const inset = (1 - span) / 2 - direction * offset;
              if (inset > .00001) fraction = Math.min(fraction, (.5 - direction * coordinate) / inset);
            }
          }
        }
      }
      const k = j * size + i;
      field[k] = Math.max(field[k], y + (fraction - .5) * h);
    }
  }
  const scale = field.slice().sort()[Math.floor(field.length * .96)];
  // A rotation, mirror, or change in overall size alone should still count as a match.
  const orientations: number[][] = [];
  for (const transpose of [false, true]) for (const reverseX of [false, true]) for (const reverseZ of [false, true]) {
    orientations.push(Array.from(field, (_, k) => {
      const x = k % size, z = Math.floor(k / size);
      const i = reverseX ? size - 1 - x : x, j = reverseZ ? size - 1 - z : z;
      return field[transpose ? i * size + j : j * size + i] / scale;
    }));
  }
  return orientations;
}

export function roofDifference(a: number[][], b: number[][]): number {
  return Math.min(...b.map(field => {
    let total = 0;
    for (let i = 0; i < field.length; i++) total += Math.abs(a[0][i] - field[i]);
    return total / field.length;
  }));
}
