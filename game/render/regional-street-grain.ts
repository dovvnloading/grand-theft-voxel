import type { Vec2 } from '../core/types';
import { frontDoorX, gap, project, type Lot, type Region, type Road } from '../regions/atlas';
import type { CityBatch } from './city';
import { Finish, type FinishId } from './city-surfaces';

type Plate = (text: string, x: number, y: number, z: number, width: number,
  ink?: string, ground?: string, front?: number, pitch?: number) => void;

const streetColors = {
  northbank: { curb: 0xa49a85, joint: 0x756f60, gutter: 0x62665c, repair: 0x454d4c, paint: 0xc1b795 },
  upper: { curb: 0x988e73, joint: 0x70684e, gutter: 0x79795d, repair: 0x555951, paint: 0xb9ae87 },
  saltmere: { curb: 0xb8b29a, joint: 0x898b79, gutter: 0x747e73, repair: 0x4d5c5a, paint: 0xd1c5a2 },
  charter: { curb: 0xbdb9a6, joint: 0x8a8a7d, gutter: 0x777e74, repair: 0x505b58, paint: 0xd3c9aa },
} as const;

/** Road-relative coordinates keep the same details on bends and diagonal county lanes. */
function roadParts(batch: CityBatch, a: Vec2, end: Vec2) {
  const length = gap(a, end), sx = (end.x - a.x) / length, sz = (end.z - a.z) / length;
  const yaw = Math.atan2(sx, sz);
  const point = (along: number, across: number) => ({
    x: a.x + sx * along + sz * across,
    z: a.z + sz * along - sx * across,
  });
  const part = (color: number, along: number, across: number, y: number,
    width: number, height: number, depth: number, finish: FinishId = Finish.paint, glow = 0) => {
    const p = point(along, across);
    batch.box(color, p.x, y, p.z, width, height, depth, glow, yaw, finish);
  };
  return { length, point, part };
}

/** Flush road dressing never changes a route's collision, width or surface classification. */
export function dressRegionalRoad(batch: CityBatch, region: Region, road: Road,
  a: Vec2, end: Vec2, plate: Plate, first: boolean): void {
  if (road.surface === 'deck' || gap(a, end) < 20) return;
  const { length, point, part } = roadParts(batch, a, end);
  const palette = streetColors[region.id], rural = region.id === 'upper', gravel = road.surface === 'gravel';
  const half = road.width / 2, seed = Math.abs(Math.round(a.x * 13 + a.z * 7 + end.x * 3));
  const margin = Math.min(13, length * .23), span = length - margin * 2;
  const clear = (t: number, v: number, radius: number) => {
    const p = point(t, v);
    return region.roads.every(other => other === road || other.nodes.slice(1).every((to, i) =>
      gap(p, project(p, other.nodes[i], to)) > other.width / 2 + radius));
  };

  if (rural) {
    // A compacted shoulder and intermittent verge give the lane a maintained edge.
    // Both remain below tyre height, so the gravel shortcut stays fully driveable.
    for (const side of [-1, 1]) {
      for (let t = margin + 3; t < length - margin; t += 12) {
        if (!clear(t, side * (half + .7), 3)) continue;
        part(gravel ? 0x8c8566 : 0x8b8772, t, side * (half + .40), .113, .76, .021, 6.4, Finish.setts);
        part(0x6f7656, t + 1, side * (half + 1.0), .12, .34, .16, 2.1, Finish.foliage);
        if ((Math.floor(t) + seed) % 3 === 0)
          part(0x9e956a, t - 1.3, side * (half + 1.2), .16, .19, .24, .69, Finish.foliage);
      }
      if (!gravel && span > 12)
        part(0xaaa88b, length / 2, side * (half - .24), .113, .12, .017, span, Finish.roadPaint);
    }
    if (gravel && span > 8) {
      for (const side of [-1, 1]) for (const wheel of [-.76, .76]) {
        const v = side * half * .46 + wheel;
        part(0x938d72, length / 2, v, .112, .28, .015, span, Finish.setts);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      // Short stone courses stop before junctions; seams follow the actual road axis.
      for (let start = margin; start < length - margin; start += 5.7) {
        const run = Math.min(5.58, length - margin - start), t = start + run / 2;
        if (run < .3 || !clear(t, side * (half + .18), run / 2 + .4)) continue;
        part(palette.curb, t, side * (half + .16), .103, .34, .18, run, Finish.curb);
        part(palette.gutter, t, side * (half - .24), .115, .42, .018, run, Finish.setts);
        part(palette.joint, t, side * (half + 2.32), .080, .12, .025, run, Finish.paving);
      }
      // Grates sit within the gutter, with a connected repair rather than isolated dark spots.
      for (const fraction of [.28, .72]) {
        const t = margin + span * fraction, v = side * (half - .31);
        if (!clear(t, v, 2.1)) continue;
        part(0x4c5650, t, v, .130, .65, .027, 1.22, Finish.castIron);
        for (let slot = 0; slot < 5; slot++)
          part(0x899082, t - .46 + slot * .23, v, .147, .48, .015, .065, Finish.steel);
        part(palette.repair, t + 1.1, side * (half - .9), .115, 1.3, .016, 1.3, Finish.tarPatch);
      }
      // Pavement access panels and joints stay out of pedestrian crossings.
      const t = length * (side > 0 ? .37 : .64), v = side * (half + 1.35);
      if (clear(t, v, 1.4)) {
        part(0x777d70, t, v, .087, 1.03, .025, 1.58, Finish.castIron);
        part(0x9da18c, t, v, .104, .90, .012, 1.42, Finish.steel);
        for (const k of [-1, 1]) part(0x525e54, t + k * .53, v, .114, .23, .012, .07);
      }
    }

    // Mark crossings only where two named streets actually join, on the approach
    // beyond the crossing road. Small segments and service yards stay unpainted.
    if (length > 65 && road.width >= 10) {
      for (const endpoint of [0, 1]) {
        const p = endpoint === 0 ? a : end;
        const crossing = region.roads.filter(other => other !== road && other.surface !== 'gravel'
          && other.nodes.some(node => gap(node, p) < .1));
        if (!crossing.length) continue;
        const setback = Math.max(...crossing.map(other => other.width)) / 2 + 3.1;
        const t = endpoint === 0 ? setback : length - setback;
        for (let v = -half + .9; v < half - .4; v += 1.28)
          part(palette.paint, t, v, .134, .59, .021, 2.75, Finish.roadPaint);
        for (const side of [-1, 1]) {
          part(palette.curb, t, side * (half + .89), .091, 1.6, .06, 2.65, Finish.paving);
          part(region.id === 'charter' ? 0xa9956e : 0xa99c7e,
            t, side * (half + .46), .128, .73, .022, 2.15, Finish.tactile);
        }
      }
    }
  }

  if (!gravel && span > 18) {
    // Utility covers and the older trench reinstatement belong to one lane.
    const side = seed % 2 ? 1 : -1, t = margin + span * .46, v = side * half * .49;
    if (clear(t, v, 4.8)) {
      part(0x3d4745, t, v, .115, 1.65, .014, 4.4, Finish.tarPatch);
      part(palette.repair, t, v, .124, 1.48, .012, 4.23, Finish.asphalt);
      part(0x68736a, t - .6, v, .136, .98, .018, 1.10, Finish.castIron);
      part(0x47534c, t - .6, v, .148, .75, .009, .86, Finish.castIron);
      for (let i = -1; i <= 1; i++)
        part(0x7a8274, t - .6, v + i * .20, .155, .044, .009, .66, Finish.steel);
    }
    // A limited number of long patches make freight roads feel worked without
    // turning every square metre into busy noise at the normal driving zoom.
    if (region.id === 'northbank' || seed % 3 === 0) {
      const t = margin + span * .79, v = -side * half * .52;
      if (clear(t, v, 3.5)) {
        part(palette.repair, t, v, .118, Math.min(2.45, half - 1), .018, 5.3, Finish.tarPatch);
        part(0x667069, t + 1.9, v, .132, Math.min(2.30, half - 1.15), .01, .76, Finish.asphalt);
      }
    }
  }

  if (!rural && length > 35) {
    // Dress the existing lamps, so there are no extra uncollidable street poles.
    for (const side of [-1, 1]) {
      const t = side > 0 ? length * .25 : length * .75, v = side * (half + 1.8);
      part(0x657066, t, v, .31, .40, .60, .40, Finish.castIron);
      part(0x9ba08a, t, v, .07, .68, .13, .68, Finish.paving);
      part(0x929984, t, v, 3.82, .24, .14, .24, Finish.steel);
      part(0x54665f, t, v - side * 1.12, 5.40, .88, .16, .57, Finish.steel);
      part(0x34433d, t, v - side * 1.12, 5.21, .70, .07, .45, Finish.castIron);
    }
    if (first && road.name.length < 28) {
      const p = point(length * .25, half + 1.8);
      plate(road.name.toUpperCase(), p.x, 3.96, p.z + .22,
        Math.min(5.3, Math.max(3.6, road.name.length * .21)), '#e6dfbd',
        region.id === 'saltmere' ? '#426968' : region.id === 'charter' ? '#405b50' : '#5a6250', 1, .28);
    }
  }
}

const shopNames: Record<string, readonly string[]> = {
  'Foundry Gate': ['PATTERN & TOOL', 'WORKS SUPPLY', 'SHIFT STORES', 'MOTOR WINDING'],
  'Ash Steps': ['ASH PROVISIONS', 'POTTERY REPAIRS', 'THE CORNER SHOP', 'BOOT REPAIRS'],
  'Sisters Hill': ['HILL PHARMACY', 'SISTERS BAKERY', 'THREAD & NEEDLE', 'MARKET STORES'],
  'Weaver Basin': ['BASIN MACHINERY', 'BELT & BEARING', 'WEAVER STORES', 'ELECTRIC REPAIRS'],
  'Netmarket': ['NET & LINE', 'QUAY HARDWARE', 'EARLY BREAKFAST', 'FISHING SUPPLY'],
  'Mariner’s Rest': ['MARINER GROCERY', 'SCHOOL STORES', 'THE TEA ROOM', 'COASTAL REPAIRS'],
  'Palace Strand': ['STRAND RECORDS', 'PICTURE POSTCARDS', 'SALTWATER SWEETS', 'THE LATE CAFE'],
  'Gull Head': ['BEACON STORES', 'MARINE RADIO', 'BAIT & TACKLE', 'POINT CAFE'],
  'The Exchange': ['EXCHANGE PRINT', 'BOND STREET BOOKS', 'LEDGER & PEN', 'DOCUMENT SERVICE'],
  'Founders Market': ['FOUNDERS COFFEE', 'WORKWEAR', 'BATTERY & LAMP', 'WATCH REPAIRS'],
  'Cedar Courts': ['CEDAR GROCER', 'COURT LAUNDRY', 'SCHOOL UNIFORMS', 'THE BREAD SHOP'],
  'Meridian Center': ['MERIDIAN TRAVEL', 'HOTEL FLORIST', 'CITY TAILOR', 'CAMERA SERVICE'],
  'Exhibition Grounds': ['EXHIBITION PRINT', 'GUEST FLOWERS', 'TICKET & TRAVEL', 'AVENUE CAFE'],
};

/** Small human traces join a building to the pavement; landmark activity owns its forecourt. */
export function dressRegionalForecourt(batch: CityBatch, lot: Lot, region: Region, plate: Plate): void {
  if (lot.sign) return;
  const b = batch.box.bind(batch), { x, z, width: w, depth: d, front: f, variant: seed } = lot;
  const face = z + f * d / 2, urban = region.id !== 'upper';
  const civic = region.id === 'charter', base = civic ? 0xa6a395 : region.id === 'saltmere' ? 0xa6a38b : 0x908b79;
  if (urban) {
    // The original street-facing plots leave a short join between door and walk.
    b(base, x, .012, face + f * 1.7, w + .25, .094, 3.4, 0, 0, civic ? Finish.paving : Finish.setts);
    for (let u = -w / 2 + 1.8; u < w / 2; u += 4.6)
      b(civic ? 0x898c7f : 0x777a67, x + u, .066, face + f * 1.7, .045, .009, 3.30, 0, 0, Finish.grime);
    b(0x656d5d, frontDoorX(lot), .289, face + f * .82, 1.25, .018, .71, 0, 0, Finish.castIron);
    const edge = x + (seed % 2 ? 1 : -1) * (w / 2 - .65);
    b(0x525d54, edge, .075, face + f * .86, .37, .024, 1.42, 0, 0, Finish.castIron);
    for (let i = 0; i < 5; i++) b(0x8a9181, edge, .092, face + f * (.34 + i * .25), .27, .012, .055);
  }

  if (lot.form === 'shop' && urban) {
    const names = shopNames[lot.district];
    // The canvas has a fixed aspect ratio: a short fascia clears both the
    // canopy top and the door transom, including the lowest four-metre shops.
    if (names) plate(names[seed % names.length], x, 3.73, face + f * .48,
      Math.min(w - 1.4, 5.2), '#e9dfbf', civic ? '#435e56' : region.id === 'saltmere' ? '#4b686b' : '#665844', f, .18);
  }

}
