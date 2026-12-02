import type { CityDistrictId } from './city-content';
import type { CityBlock, Collider } from './world';
import { addressSeed, blockLanes } from './urban-plan';
import { railwayAt } from './rail-network';

export type StreetDetailKind = 'cafe-table' | 'parasol-table' | 'bench' | 'planter' | 'bicycle' | 'noticeboard'
  | 'market-crates' | 'cable-spool' | 'work-stock' | 'service-bin' | 'refuse-pickup';

/** The footprint is the complete furniture group, including the chairs around a table.
 * Canopies may project beyond it only above pedestrian head height. */
export interface StreetDetail extends Collider {
  kind: 'street-detail';
  detailKind: StreetDetailKind;
  yaw: number;
  seed: number;
  districtId: CityDistrictId;
  blockId: string;
}

export const STREET_DETAIL_DIMENSIONS: Readonly<Record<StreetDetailKind, readonly [number, number, number]>> = {
  'cafe-table': [2.4, 2.4, 1.0],
  'parasol-table': [2.8, 2.8, 1.0],
  bench: [3.0, .85, 1.1],
  planter: [3.0, 1.1, 1.15],
  bicycle: [2.0, .65, 1.15],
  noticeboard: [2.0, .4, 2.2],
  'market-crates': [2.8, 1.6, 1.3],
  'cable-spool': [1.65, 1.65, 1.1],
  'work-stock': [3.6, 1.65, 1.4],
  'service-bin': [1.0, .9, 1.15],
  'refuse-pickup': [2.45, 1.50, 1.02],
};

type Footprint = Pick<Collider, 'x' | 'z' | 'width' | 'depth'>;
type Roads = { vertical: readonly number[]; horizontal: readonly number[] };
type ClusterPiece = readonly [StreetDetailKind, number, number];
type Cluster = readonly ClusterPiece[];

// A table and its neighbor, a waiting place, or a small working stack. These are
// composed groups, never independent random objects scattered over an alley.
const CLUSTERS: Readonly<Record<CityDistrictId, readonly Cluster[]>> = {
  breakwater: [
    [['work-stock', 0, 0], ['cable-spool', 0, 3.25]],
    [['market-crates', 0, 0], ['service-bin', 3.1, 0], ['cable-spool', 0, 3.2]],
    [['refuse-pickup', 0, 0], ['service-bin', 2.65, 0]],
    [['work-stock', 0, 0], ['cable-spool', 0, 3.3], ['cable-spool', 3.0, 3.3]],
  ],
  'low-ward': [
    [['cafe-table', 0, 0], ['cafe-table', 0, 3.8], ['bicycle', 3.1, 0]],
    [['bench', 0, 0], ['planter', 0, 2.35], ['service-bin', 3.1, 0]],
    [['noticeboard', 0, 0], ['market-crates', 0, 2.5]],
    [['service-bin', 0, 0], ['refuse-pickup', 2.4, 0], ['market-crates', 2.4, 2.65]],
    [['bench', 0, 0], ['planter', 0, 2.35], ['bench', 3.8, 0], ['planter', 3.8, 2.35]],
  ],
  switchyard: [
    [['work-stock', 0, 0], ['cable-spool', 0, 3.3], ['service-bin', 3.25, 0]],
    [['cable-spool', 0, 0], ['refuse-pickup', 0, 3.25]],
    [['bench', 0, 0], ['bicycle', 0, 2.5]],
    [['work-stock', 0, 0], ['cable-spool', 0, 3.3], ['cable-spool', 3.0, 3.3]],
  ],
  'municipal-core': [
    [['bench', 0, 0], ['planter', 0, 2.35], ['service-bin', 3.1, 0]],
    [['noticeboard', 0, 0], ['bicycle', 0, 2.25]],
    [['bench', 0, 0], ['noticeboard', 0, 2.25]],
    [['bench', 0, 0], ['planter', 0, 2.35], ['bench', 3.8, 0], ['planter', 3.8, 2.35]],
  ],
  'crown-hill': [
    [['parasol-table', 0, 0], ['planter', 0, 3.2]],
    [['bench', 0, 0], ['planter', 0, 2.35]],
    [['planter', 0, 0], ['bicycle', 0, 2.35]],
    [['bench', 0, 0], ['planter', 0, 2.35], ['bench', 3.8, 0], ['planter', 3.8, 2.35]],
  ],
  blackglass: [
    [['cafe-table', 0, 0], ['cafe-table', 0, 3.8]],
    [['parasol-table', 0, 0], ['noticeboard', 0, 3.1]],
    [['refuse-pickup', 0, 0], ['service-bin', 2.55, 0], ['bicycle', 0, 2.65]],
    [['cafe-table', 0, 0], ['cafe-table', 0, 3.8], ['planter', 0, 7.1]],
  ],
};

const overlaps = (a: Footprint, b: Footprint, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;

function reservedBlock(block: CityBlock): boolean {
  // Leave every destination forecourt, the original campaign and Bell's entire
  // test circuit untouched. A change to a block's label cannot populate a gate.
  return !!block.landmarkId || block.width <= 50 || block.depth <= 50
    || (block.x === -200 && block.z === 40)
    || (block.x + block.width / 2 > -132 && block.x - block.width / 2 < 292
      && block.z + block.depth / 2 > -132 && block.z - block.depth / 2 < 112);
}

/** Small, stable street scenes share real collision with their visible models.
 * Six-metre cross lanes and all reclaimed courts remain open; curbside parking
 * and pedestrians live inside the separate eleven-metre street reservation. */
export function createCityDressing(blocks: readonly CityBlock[], obstacles: readonly Collider[], roads: Roads): StreetDetail[] {
  const result: StreetDetail[] = [];
  const authored = obstacles.filter(obstacle => obstacle.kind !== 'street-detail');
  for (const block of [...blocks].sort((a, b) => a.id.localeCompare(b.id))) {
    if (reservedBlock(block)) continue;
    const nearby = authored.filter(obstacle => overlaps(block, obstacle, 8));
    const courts = nearby.flatMap(obstacle => obstacle.court ? [obstacle.court] : []);
    // Paved service lanes are kerb openings that vehicles use; furniture stays off them.
    const lanes = blockLanes(block);
    const seed = addressSeed(block.id + ':street-life');
    const vocabulary = CLUSTERS[block.districtId];
    const candidates: { pieces: StreetDetail[]; score: number; type: number }[] = [];
    const halfW = block.width / 2 - 2, halfD = block.depth / 2 - 2;
    const clear = (piece: StreetDetail) => {
      if (Math.abs(piece.x - block.x) + piece.width / 2 > halfW
        || Math.abs(piece.z - block.z) + piece.depth / 2 > halfD) return false;
      // Preserve both continuous paths, including their junction in the center.
      if (Math.abs(piece.x - block.x) - piece.width / 2 < 3
        || Math.abs(piece.z - block.z) - piece.depth / 2 < 3) return false;
      if (roads.vertical.some(x => Math.abs(piece.x - x) - piece.width / 2 < 11)
        || roads.horizontal.some(z => Math.abs(piece.z - z) - piece.depth / 2 < 11)) return false;
      if (nearby.some(obstacle => overlaps(piece, obstacle, 2))) return false;
      if (lanes.some(lane => overlaps(piece, lane, .9))) return false;
      // The railway is visible ground geometry rather than a collider. Keep the
      // whole piece and a 0.9 m margin outside its right of way.
      if (railwayAt(piece.x, piece.z, Math.hypot(piece.width, piece.depth) / 2 + .9)) return false;
      return !courts.some(court => overlaps(piece, court, .9));
    };

    // Candidate anchors follow the parcel, with quarter-metre address offsets.
    // Only complete scenes are accepted, so a constrained lot never gets an
    // isolated chair left over from a rejected table arrangement.
    for (let dx = -24; dx <= 24; dx += 4) for (let dz = -24; dz <= 24; dz += 4) {
      if (Math.abs(dx) < 6 || Math.abs(dz) < 6) continue;
      for (let turn = 0; turn < 2; turn++) for (let type = 0; type < vocabulary.length; type++) {
        const anchor = `${block.id}:${dx}:${dz}:${turn}:${type}`;
        const variant = addressSeed(anchor);
        const ox = ((variant >>> 7) % 3 - 1) * .25, oz = ((variant >>> 10) % 3 - 1) * .25;
        const pieces = vocabulary[type].map(([detailKind, localX, localZ], index): StreetDetail => {
          const [w, d, height] = STREET_DETAIL_DIMENSIONS[detailKind];
          return {
            id: `street-${anchor}:${index}`, kind: 'street-detail', detailKind,
            x: block.x + dx + ox + (turn ? localZ : localX),
            z: block.z + dz + oz + (turn ? -localX : localZ),
            width: turn ? d : w, depth: turn ? w : d, height,
            yaw: turn * Math.PI / 2, seed: addressSeed(anchor + ':' + index), districtId: block.districtId, blockId: block.id,
          };
        });
        if (!pieces.every(clear)) continue;
        // Prefer a scene attached to a building edge, with address-specific
        // tie-breaking so neighboring courtyards do not repeat a stencil.
        const edgeDistance = Math.min(...nearby.map(obstacle => Math.hypot(
          Math.max(0, Math.abs(pieces[0].x - obstacle.x) - obstacle.width / 2),
          Math.max(0, Math.abs(pieces[0].z - obstacle.z) - obstacle.depth / 2))));
        const score = variant / 0x100000000 * 3 - Math.abs(edgeDistance - 4) * .22 + (pieces.length - 2) * .15;
        candidates.push({ pieces, score, type });
      }
    }
    candidates.sort((a, b) => b.score - a.score || a.pieces[0].id.localeCompare(b.pieces[0].id));
    const placed: StreetDetail[] = [];
    // Large residential courts earn a second social setting. Narrow parcels
    // still stop at the first scene that fits; density never relaxes clearance.
    const residential = block.districtId === 'low-ward';
    const groupLimit = residential ? 3 : 2 + seed % 2;
    const maxPieces = residential ? 9 + seed % 2 : 7 + seed % 2;
    const usedTypes = new Set<number>();
    let groups = 0;
    for (const candidate of candidates) {
      if (groups >= groupLimit) break;
      if (usedTypes.has(candidate.type)) continue;
      if (placed.length + candidate.pieces.length > maxPieces) continue;
      if (candidate.pieces.some(piece => placed.some(other => overlaps(piece, other, 3)))) continue;
      placed.push(...candidate.pieces); usedTypes.add(candidate.type); groups++;
    }
    result.push(...placed);
  }
  return result;
}
