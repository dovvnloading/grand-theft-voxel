import { CHART_INK as INK } from './map-ink';
export { CHART_INK } from './map-ink';
import type { Vec2, ViewBounds } from './core/types';
import { CITY_BLOCKS, WORLD } from './world';
import { addressSeed, blockLanes } from './urban-plan';
import { CITY_BOUNDS, CITY_DISTRICTS, CITY_LANDMARKS, districtAt, type CityDistrictId } from './city-content';
import { COUNTY, COUNTY_BUILDINGS, COUNTY_EDGE, COUNTY_END, COUNTY_PLANTS, COUNTY_ROADS, EAST_BANK, countyPlace } from './bellwether';
import { COUNTY_HAMLETS, DRAINS, FIELD_PARCELS, LAND_EXTENT, POOLS, poolBank, tidalEdge, type LandUse } from './county-land';
import { MARINE_BOUNDS, MARINE_BUOYS, MARINE_OBSTACLES, MARINE_ROUTES, marinePlace } from './marine-world';
import { RAILWAYS } from './rail-network';
import { STREET_PAVEMENT_EDGE } from './street-plan';
import { sampleTransitPose, TRANSIT_ROUTE_LENGTH, TRANSIT_STATIONS } from './rail-transit';
import { GATEWAYS, crossingAt } from './regions/world';
import { END_SITES } from './regions/finale';
import { stormSites } from './regions/storm-sites';
import { districtIn, type Region, type RegionId } from './regions/atlas';
import { saltmere } from './regions/coast-and-charter';
import { fixtures, type Fixture } from './regions/streetscape';
import { BOARDWALK_CAROUSEL, BOARDWALK_DECK_PANELS, BOARDWALK_PAVILION, BOARDWALK_SHOPS, BOARDWALK_WHEEL } from './boardwalk';

/**
 * The survey sheet under the interactive atlas: coast, sea shelf, land use,
 * a road hierarchy, rail, building footprints and lettering. Everything is
 * drawn from the same authored geography the simulation uses. Live events,
 * routes and selectable places are painted over it by their own layers.
 */
export interface ChartView {
  /** Backing-store pixels. */
  width: number; height: number;
  center: Vec2;
  /** Backing-store pixels per world metre. */
  scale: number;
  /** Backing-store pixels per CSS pixel. */
  ratio: number;
  /** Names on the sheet. Left off where the map is too small to carry them. */
  lettering?: boolean;
  /** Sheet squares and the reference letters and numbers along the edge. */
  squares?: boolean;
  /** Backing-store boxes of the symbols drawn over the sheet. Names look for a seat clear of them. */
  avoid?: readonly ChartBox[];
  /**
   * A picture drawn once and never dragged. A name is set only where it shows whole and
   * clear of every symbol, and an area name moves to the part of its area in view.
   */
  still?: boolean;
}
export interface ChartBox { x: number; y: number; w: number; h: number }
/** Only territory the campaign has opened is surveyed. */
export interface ChartAccess { county: boolean; regions: readonly Region[] }

const DISTRICT_TONE: Record<CityDistrictId, string> = {
  breakwater: '#45434b', 'low-ward': '#514d53', switchyard: '#49464e',
  'municipal-core': '#59565e', 'crown-hill': '#625e65', blackglass: '#4a454d',
};
const REGION_TONE: Record<RegionId, string> = { northbank: '#565159', upper: '#49454c', saltmere: '#5f5b62', charter: '#504c55' };
const FIELD_TONE: Record<LandUse, string> = {
  stubble: '#726d73', plough: '#565058', hay: '#69646c', pasture: '#5b575f', oilseed: '#807b80', wood: '#37343b',
};
const PADDOCK_TONE = [FIELD_TONE.hay, FIELD_TONE.pasture, FIELD_TONE.stubble, FIELD_TONE.plough];

/** The legend is generated from the inks the sheet is actually drawn with. */
export interface ChartKeyEntry { label: string; kind: 'road' | 'line' | 'area'; color: string; edge?: string; dashed?: boolean; texture?: 'furrows' | 'wood' }
export const CHART_KEY: readonly ChartKeyEntry[] = [
  { label: 'Through road', kind: 'road', color: INK.primary, edge: INK.casing },
  { label: 'Street', kind: 'road', color: INK.street, edge: INK.casing },
  { label: 'Unpaved track', kind: 'road', color: INK.track, edge: INK.casing },
  { label: 'Bridge', kind: 'road', color: INK.primary, edge: INK.bridge },
  { label: 'BAYLINK line', kind: 'line', color: INK.transit },
  { label: 'Freight rail', kind: 'line', color: INK.rail, dashed: true },
  { label: 'Boat lane', kind: 'line', color: INK.lane, dashed: true },
  { label: 'Signed building', kind: 'area', color: INK.named[2] },
  { label: 'Building', kind: 'area', color: INK.plain[2] },
  { label: 'Park', kind: 'area', color: INK.park },
  { label: 'Gardens', kind: 'area', color: INK.garden },
  { label: 'Farmland', kind: 'area', color: FIELD_TONE.hay, texture: 'furrows' },
  { label: 'Woodland', kind: 'area', color: FIELD_TONE.wood, texture: 'wood' },
  { label: 'Beach', kind: 'area', color: INK.beach },
  { label: 'Pier or deck', kind: 'area', color: INK.timber },
  { label: 'Shallows', kind: 'area', color: INK.shelf[2] },
];

/** Only the mainland has survey squares and rail networks. Each island has its own printed key. */
export const SURVEY_KEYS: Record<'mainland' | 'saltwind' | 'far-shore', readonly ChartKeyEntry[]> = {
  mainland: CHART_KEY,
  saltwind: [
    { label: 'Shallows', kind: 'area', color: INK.shelf[2] },
    { label: 'Beach', kind: 'area', color: INK.beach },
    { label: 'Island ground', kind: 'area', color: INK.garden },
    { label: 'Palms', kind: 'area', color: INK.tree },
    { label: 'Building', kind: 'area', color: INK.named[2] },
    { label: 'Jetty', kind: 'area', color: INK.timber },
  ],
  'far-shore': [
    { label: 'Street', kind: 'road', color: INK.street, edge: INK.casing },
    { label: 'Lane', kind: 'area', color: INK.alley },
    { label: 'Footpath', kind: 'area', color: INK.path },
    { label: 'Housing', kind: 'area', color: INK.plain[1] },
    { label: 'Passenger quay', kind: 'area', color: INK.timber },
    { label: 'Shallows', kind: 'area', color: INK.shelf[2] },
  ],
};

/** Fixed sheet squares give every place the same reference at any zoom or chapter. */
const SHEET = { west: -600, north: -3000, cell: 200 } as const;
export function sheetReference(point: Vec2): string {
  const column = Math.floor((point.x - SHEET.west) / SHEET.cell), row = Math.floor((point.z - SHEET.north) / SHEET.cell);
  return column < 0 || column > 25 || row < 0 ? '' : String.fromCharCode(65 + column) + (row + 1);
}

const COUNTY_FAR = LAND_EXTENT.east;
const COUNTY_LAND: readonly Vec2[] = [
  ...Array.from({ length: 148 }, (_, index) => {
    const z = CITY_BOUNDS.minZ + index * (CITY_BOUNDS.maxZ - CITY_BOUNDS.minZ) / 147;
    return { x: tidalEdge(z), z };
  }),
  { x: COUNTY_FAR, z: CITY_BOUNDS.maxZ }, { x: COUNTY_FAR, z: CITY_BOUNDS.minZ },
];
/** Matches the tide and beach strips planted by the Saltmere streetscape. */
const saltmereShore = (z: number) => z < 430 ? 1857 : 1831 + 11 * Math.sin(z * .017);
const SHORE_Z = Array.from({ length: 104 }, (_, index) => saltmere.bounds.minZ + index * (saltmere.bounds.maxZ - saltmere.bounds.minZ) / 103);
const SALTMERE_LAND: readonly Vec2[] = [
  { x: saltmere.bounds.minX, z: saltmere.bounds.minZ }, ...SHORE_Z.map(z => ({ x: saltmereShore(z), z })),
  { x: saltmere.bounds.minX, z: saltmere.bounds.maxZ },
];
const STRAND_Z = SHORE_Z.filter(z => z >= 430);
const SALTMERE_BEACH: readonly Vec2[] = [
  ...STRAND_Z.map(z => ({ x: saltmereShore(z), z })), ...[...STRAND_Z].reverse().map(z => ({ x: saltmereShore(z) - 22, z })),
];
const POOL_RINGS = POOLS.map(pool => Array.from({ length: 40 }, (_, index) => poolBank(pool, index * Math.PI / 20)));
const transitSamples = Math.ceil(TRANSIT_ROUTE_LENGTH / 7);
const TRANSIT_LOOP: readonly Vec2[] = Array.from({ length: transitSamples }, (_, index) => sampleTransitPose(index * TRANSIT_ROUTE_LENGTH / transitSamples));
const GREENS = CITY_LANDMARKS.flatMap(site => {
  if (site.site !== 'park' && site.site !== 'memorial') return [];
  const block = CITY_BLOCKS.find(candidate => candidate.x === site.block.x && candidate.z === site.block.z);
  return block ? [{ block, park: site.site === 'park' }] : [];
});

/** Crown Hill's terraces stand in lawn. The same rule plants the grass in the city itself. */
const gardenBlock = (block: (typeof CITY_BLOCKS)[number]) =>
  block.districtId === 'crown-hill' && !block.landmarkId && addressSeed(block.id) % 4 !== 0;
const GARDENS = CITY_BLOCKS.filter(gardenBlock);
/** Service lanes through ordinary blocks. A landmark lays out its own ground. */
const ALLEYS = CITY_BLOCKS.filter(block => !block.landmarkId)
  .flatMap(block => blockLanes(block).map(lane => ({ ...lane, garden: gardenBlock(block) })));
/** Centre lines stop short of every junction, where the crossings are painted instead. */
const JUNCTION_CLEAR = 13;
const CENTRE_LINES: readonly (readonly [Vec2, Vec2])[] = (() => {
  const lines: [Vec2, Vec2][] = [], bounds = WORLD.bounds, { vertical, horizontal } = WORLD.roads;
  const between = (crossings: readonly number[], from: number, to: number) => {
    const cuts = [from - JUNCTION_CLEAR, ...crossings, to + JUNCTION_CLEAR];
    return cuts.slice(1).map((cut, index) => [cuts[index] + JUNCTION_CLEAR, cut - JUNCTION_CLEAR] as const).filter(([a, b]) => b - a > 6);
  };
  for (const x of vertical) for (const [a, b] of between(horizontal, bounds.minZ, bounds.maxZ - 2)) lines.push([{ x, z: a }, { x, z: b }]);
  for (const z of horizontal) for (const [a, b] of between(vertical, bounds.minX, bounds.maxX)) lines.push([{ x: a, z }, { x: b, z }]);
  return lines;
})();

interface Mass { x: number; z: number; width: number; depth: number; sign?: string }
/** Footprints grouped by use, so each group is one path and one fill. */
interface Fabric { plain: Mass[][]; named: Mass[][]; yards: Mass[]; lines: Mass[]; trees: Vec2[] }
const fabric = (): Fabric => ({ plain: [[], [], [], []], named: [[], [], [], []], yards: [], lines: [], trees: [] });
const CITY_USE: Record<string, number> = { warehouse: 0, garage: 0, rowhouse: 1, office: 2, club: 3, diner: 3 };
const LOT_USE: Record<string, number> = {
  mill: 0, depot: 0, ice: 0, pump: 0, barn: 0, terrace: 1, cottage: 1, court: 1,
  hospital: 2, bank: 2, hall: 2, rescue: 2, market: 3, arcade: 3, shop: 3,
};
const FARM_USE: Record<string, number> = { home: 1, store: 3, hall: 2, barn: 0, shed: 0, silo: 0, pump: 0, glass: 0 };
const YARD_KINDS = new Set(['container', 'tank', 'utility', 'stall', 'monument']);

let cityFabric: Fabric | undefined, countyFabric: Fabric | undefined;
function cityMasses(): Fabric {
  if (cityFabric) return cityFabric;
  const result = fabric();
  for (const body of WORLD.obstacles) {
    const kind: string | undefined = body.kind;
    if (kind === 'tree') result.trees.push(body);
    else if (kind === 'fence' || kind === 'wall') result.lines.push(body);
    else if (kind && YARD_KINDS.has(kind)) result.yards.push(body);
    else if (kind && kind in CITY_USE) (body.sign ? result.named : result.plain)[CITY_USE[kind]].push(body);
    else if (!kind && body.width * body.depth >= 40) (body.sign ? result.named : result.plain)[0].push(body);
  }
  return cityFabric = result;
}
function countyMasses(): Fabric {
  if (countyFabric) return countyFabric;
  const result = fabric();
  for (const body of COUNTY_BUILDINGS) (body.sign ? result.named : result.plain)[FARM_USE[body.form] ?? 0].push(body);
  for (const plant of COUNTY_PLANTS) if (plant.kind !== 'hedge') result.trees.push(plant);
  return countyFabric = result;
}
interface RegionDetail { fabric: Fabric; fields: Fixture[]; streams: Fixture[]; timber: Fixture[]; aprons: Fixture[] }
const regionDetails = new Map<RegionId, RegionDetail>();
function regionDetail(region: Region): RegionDetail {
  const known = regionDetails.get(region.id);
  if (known) return known;
  const all = fixtures(region), masses = fabric();
  for (const lot of region.lots) (lot.sign ? masses.named : masses.plain)[LOT_USE[lot.form] ?? 0].push(lot);
  for (const item of all) if (item.kind === 'tree') masses.trees.push(item);
  const detail: RegionDetail = {
    fabric: masses, fields: all.filter(item => item.kind === 'field'), streams: all.filter(item => item.kind === 'stream'),
    timber: all.filter(item => item.kind === 'jetty'), aprons: all.filter(item => item.kind === 'apron' || item.kind === 'schoolyard'),
  };
  regionDetails.set(region.id, detail);
  return detail;
}

/** 0 unpaved, 1 street, 2 through road, 3 bridge deck. */
interface Way { name?: string; nodes: readonly Vec2[]; width: number; rank: 0 | 1 | 2 | 3 }
let cityGrid: Way[][] | undefined;
function cityWays(): Way[][] {
  if (cityGrid) return cityGrid;
  const bounds = WORLD.bounds, ranks: Way[][] = [[], [], [], []];
  // The grid has no authored hierarchy. The streets that leave town are the through roads.
  const bridges = new Set(GATEWAYS.filter(gate => gate.from === 'vesper').map(gate => gate.start.x));
  const highway = COUNTY_ROADS.find(road => road.name === 'County 8')?.nodes[0].z;
  for (const x of WORLD.roads.vertical) {
    const rank = bridges.has(x) ? 2 : 1;
    ranks[rank].push({ nodes: [{ x, z: bounds.minZ }, { x, z: bounds.maxZ - 2 }], width: WORLD.roads.width, rank });
  }
  for (const z of WORLD.roads.horizontal) {
    const rank = z === highway ? 2 : 1;
    ranks[rank].push({ nodes: [{ x: bounds.minX, z }, { x: bounds.maxX, z }], width: WORLD.roads.width, rank });
  }
  return cityGrid = ranks;
}
/** Where a→b meets c→d, as fractions along a→b. A road that only reaches into the other's carriageway still meets it. */
function meetings(a: Vec2, b: Vec2, c: Vec2, d: Vec2, reach: number, otherReach: number): number[] {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, cross = rx * sz - rz * sx;
  if (Math.abs(cross) > 1e-9) {
    const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / cross, v = ((c.x - a.x) * rz - (c.z - a.z) * rx) / cross;
    if (t >= 0 && t <= 1 && v >= 0 && v <= 1) return [t];
  }
  const near = (p: Vec2, from: Vec2, to: Vec2) => {
    const dx = to.x - from.x, dz = to.z - from.z, span = dx * dx + dz * dz;
    const f = span ? Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / span)) : 0;
    return [Math.hypot(p.x - from.x - dx * f, p.z - from.z - dz * f), f] as const;
  };
  const found: number[] = [];
  for (const end of [c, d]) { const [gap, f] = near(end, a, b); if (gap <= reach) found.push(f); }
  if (near(a, c, d)[0] <= otherReach) found.push(0);
  if (near(b, c, d)[0] <= otherReach) found.push(1);
  return found;
}
/** Painted centre lines for paved ways, stopped short of every junction as they are in town. */
function centreLines(ways: readonly Way[]): Way[] {
  const reach = ways.map(way => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const node of way.nodes) { minX = Math.min(minX, node.x); maxX = Math.max(maxX, node.x); minZ = Math.min(minZ, node.z); maxZ = Math.max(maxZ, node.z); }
    return { minX: minX - way.width, minZ: minZ - way.width, maxX: maxX + way.width, maxZ: maxZ + way.width };
  });
  const lines: Way[] = [];
  ways.forEach((way, index) => {
    const at = [0], nodes = way.nodes, box = reach[index];
    for (let i = 1; i < nodes.length; i++) at.push(at[i - 1] + Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].z - nodes[i - 1].z));
    const stops: [number, number][] = [];
    ways.forEach((other, otherIndex) => {
      const far = reach[otherIndex];
      if (other === way || far.minX > box.maxX || far.maxX < box.minX || far.minZ > box.maxZ || far.maxZ < box.minZ) return;
      const clear = other.width / 2 + JUNCTION_CLEAR - WORLD.roads.width / 2;
      for (let i = 1; i < nodes.length; i++) for (let j = 1; j < other.nodes.length; j++) {
        for (const f of meetings(nodes[i - 1], nodes[i], other.nodes[j - 1], other.nodes[j], way.width / 2 + 1, other.width / 2 + 1)) {
          const mark = at[i - 1] + f * (at[i] - at[i - 1]);
          stops.push([mark - clear, mark + clear]);
        }
      }
    });
    const point = (mark: number): Vec2 => {
      let i = 1;
      while (i < at.length - 1 && at[i] < mark) i++;
      const f = at[i] > at[i - 1] ? (mark - at[i - 1]) / (at[i] - at[i - 1]) : 0, a = nodes[i - 1], b = nodes[i];
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
    };
    const keep = (start: number, end: number) => {
      if (end - start <= 6) return;
      lines.push({ nodes: [point(start), ...nodes.filter((_, i) => at[i] > start && at[i] < end), point(end)], width: way.width, rank: way.rank });
    };
    let from = 0;
    for (const [start, end] of stops.sort((a, b) => a[0] - b[0])) { keep(from, start); from = Math.max(from, end); }
    keep(from, at[at.length - 1]);
  });
  return lines;
}
interface OpenWays { ranks: Way[][]; bridges: Way[]; named: Way[]; lines: Way[] }
const openWays = new Map<string, OpenWays>();
function waysFor(access: ChartAccess): OpenWays {
  const key = `${access.county}:${access.regions.map(region => region.id).join()}`, known = openWays.get(key);
  if (known) return known;
  const ranks: Way[][] = [[], [], [], []], bridges: Way[] = [];
  const add = (road: { name: string; width: number; surface: string; nodes: readonly Vec2[] }) => {
    const rank = road.surface === 'gravel' ? 0 : road.width >= 12.5 ? 2 : 1;
    ranks[rank].push({ name: road.name, nodes: road.nodes, width: road.width, rank });
  };
  if (access.county) {
    COUNTY_ROADS.forEach(add);
    bridges.push({ name: 'County 8 Bridge', nodes: [{ x: COUNTY_EDGE, z: -320 }, { x: EAST_BANK, z: -320 }], width: 13, rank: 3 });
  }
  for (const region of access.regions) region.roads.forEach(add);
  for (const gate of GATEWAYS) if (access.regions.some(region => region.id === gate.region)) {
    bridges.push({ name: gate.name, nodes: gate.road.nodes, width: gate.road.width, rank: 3 });
  }
  const named = [...ranks.flat(), ...bridges].filter(way => way.name).sort((a, b) => b.rank - a.rank || b.width - a.width);
  const result = { ranks, bridges, named, lines: centreLines([...ranks[1], ...ranks[2]]) };
  openWays.set(key, result);
  return result;
}

const sans = (weight: number) => (px: number) => `${weight} ${px}px Arial, sans-serif`;
const serif = (px: number) => `italic 600 ${px}px Georgia, "Times New Roman", serif`;
const clamp = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

interface Lettering { face: (px: number) => string; size: number; ink: string; halo?: string; tracking?: number; angle?: number; dy?: number; alpha?: number; fit?: number }
/** A name measured for one spot on the sheet, not yet inked. */
interface Setting { words: string; style: Lettering; px: number; py: number; size: number; width: number; tracking: number; letters: string[] | null; advances?: number[]; spot: ChartBox }
const overlap = (a: ChartBox, b: ChartBox) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Seats for an area name, as fractions of its area either side of the middle. The middle is tried first. */
const SEATS: readonly (readonly [number, number])[] = [-.4, -.3, -.2, -.1, 0, .1, .2, .3, .4]
  .flatMap(fx => [-.46, -.4, -.32, -.24, -.16, -.08, 0, .08, .16, .24, .32, .4, .46].map(fz => [fx, fz] as const))
  .sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
/** A name with this much of itself behind a symbol reads worse than no name. */
const HIDDEN = .08;

/** Sets names on a sheet. Earlier names keep their place; later ones give way. */
function letterer(ctx: CanvasRenderingContext2D, view: ChartView) {
  const w = view.width, h = view.height, s = view.scale, u = view.ratio, avoid = view.avoid ?? [];
  const X = (n: number) => w / 2 + (n - view.center.x) * s, Z = (n: number) => h / 2 + (n - view.center.z) * s;
  const taken: ChartBox[] = [], still = !!view.still;
  const onSheet = (spot: ChartBox) => still ? spot.x >= 0 && spot.y >= 0 && spot.x + spot.w <= w && spot.y + spot.h <= h
    : spot.x + spot.w >= 0 && spot.x <= w && spot.y + spot.h >= 0 && spot.y <= h;
  const free = (spot: ChartBox) => !taken.some(other => overlap(spot, other) > 0);
  const covered = (spot: ChartBox) => avoid.reduce((sum, box) => sum + overlap(spot, box), 0);
  /** Sizes a name for one spot. A name longer than its `fit` is not set at all. */
  const measure = (words: string, wx: number, wz: number, style: Lettering): Setting | null => {
    const size = style.size * u; ctx.font = style.face(size);
    const tracking = (style.tracking ?? 0) * size, letters = tracking ? [...words] : null;
    const advances = letters?.map(letter => ctx.measureText(letter).width);
    const width = advances ? advances.reduce((sum, advance) => sum + advance, 0) + tracking * (advances.length - 1) : ctx.measureText(words).width;
    if (style.fit !== undefined && width > style.fit) return null;
    const angle = style.angle ?? 0, cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle)), line = size * 1.3;
    const bw = width * cos + line * sin + 8 * u, bh = width * sin + line * cos + 6 * u;
    const px = X(wx), py = Z(wz) + (style.dy ?? 0) * u;
    return { words, style, px, py, size, width, tracking, letters, advances, spot: { x: px - bw / 2, y: py - bh / 2, w: bw, h: bh } };
  };
  const ink = (setting: Setting): void => {
    const { words, style, size, width, tracking, letters, advances } = setting;
    taken.push(setting.spot);
    ctx.save(); ctx.translate(setting.px, setting.py); if (style.angle) ctx.rotate(style.angle);
    ctx.font = style.face(size); ctx.globalAlpha = style.alpha ?? 1; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.8 * u, size * .24); ctx.strokeStyle = style.halo ?? INK.halo; ctx.fillStyle = style.ink;
    if (letters && advances) {
      ctx.textAlign = 'left';
      for (const inked of [false, true]) {
        let cursor = -width / 2;
        letters.forEach((letter, index) => {
          if (inked) ctx.fillText(letter, cursor, 0); else ctx.strokeText(letter, cursor, 0);
          cursor += advances[index] + tracking;
        });
      }
    } else { ctx.textAlign = 'center'; ctx.strokeText(words, 0, 0); ctx.fillText(words, 0, 0); }
    ctx.restore();
  };
  /** Room for a name that has only the one spot: nothing set there, and no symbol standing on it. */
  const clear = (spot: ChartBox) => free(spot) && covered(spot) <= (still ? 0 : HIDDEN * spot.w * spot.h);
  const write = (words: string, wx: number, wz: number, style: Lettering): boolean => {
    const setting = measure(words, wx, wz, style);
    if (!setting || !onSheet(setting.spot) || !clear(setting.spot)) return false;
    ink(setting); return true;
  };
  /**
   * A name with a choice of seats takes the first one clear of the map's symbols.
   * Seats are fixed to the ground, so the name holds still while the sheet is dragged.
   */
  const settle = (words: string, seats: readonly Vec2[], style: Lettering, inside?: ViewBounds): boolean => {
    const first = measure(words, seats[0].x, seats[0].z, style);
    if (!first) return false;
    let best: Setting | undefined, least = Infinity;
    for (const [index, seat] of seats.entries()) {
      const dx = X(seat.x) - X(seats[0].x), dy = Z(seat.z) - Z(seats[0].z);
      const spot = { ...first.spot, x: first.spot.x + dx, y: first.spot.y + dy };
      if (!free(spot) || still && !onSheet(spot)) continue;
      // The letters themselves, without the margin that keeps two names apart.
      const letters = { x: spot.x + 3 * u, y: spot.y + 2 * u, w: spot.w - 6 * u, h: spot.h - 4 * u };
      // Away from its first seat, the whole name stays inside its own area.
      if ((index || still) && inside && (letters.x < X(inside.minX) || letters.x + letters.w > X(inside.maxX) || letters.y < Z(inside.minZ) || letters.y + letters.h > Z(inside.maxZ))) continue;
      const hidden = covered(letters);
      if (hidden < least) { best = { ...first, px: first.px + dx, py: first.py + dy, spot }; least = hidden; }
      if (!hidden) break;
    }
    if (!best || !onSheet(best.spot) || least > (still ? 0 : HIDDEN * best.spot.w * best.spot.h)) return false;
    ink(best); return true;
  };
  return { measure, clear, ink, write, settle };
}

/** The part of the world a view shows, and the tests every layer of the sheet shares. */
function frame(view: ChartView) {
  const w = view.width, h = view.height, s = view.scale, u = view.ratio, zoom = s / u;
  const X = (n: number) => w / 2 + (n - view.center.x) * s, Z = (n: number) => h / 2 + (n - view.center.z) * s;
  const west = view.center.x - w / 2 / s, east = view.center.x + w / 2 / s;
  const north = view.center.z - h / 2 / s, south = view.center.z + h / 2 / s;
  const seen = (x: number, z: number, reach = 0) => x + reach >= west && x - reach <= east && z + reach >= north && z - reach <= south;
  const within = (b: ViewBounds) => b.maxX >= west && b.minX <= east && b.maxZ >= north && b.minZ <= south;
  return { w, h, s, u, zoom, X, Z, west, east, north, south, seen, within };
}

/** The names on the sheet. Earlier names keep their place; later ones give way. */
function drawNames(ctx: CanvasRenderingContext2D, view: ChartView, access: ChartAccess): void {
  const { s, u, zoom, X, Z, west, east, north, south, seen, within } = frame(view);
  const regions = access.regions, open = (id: RegionId) => regions.some(region => region.id === id);
  const roads = waysFor(access), stops = TRANSIT_STATIONS.map(station => ({ name: station.name, at: sampleTransitPose(station.distance) }));
  const { measure, clear, ink, write, settle } = letterer(ctx, view);
  const centre = (b: ViewBounds) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
  /** An area name may sit anywhere inside its area. On a still it sits in the part of the area in view. */
  const seat = (words: string, bounds: ViewBounds, style: Lettering, anchor?: Vec2): boolean => {
    const area = view.still ? { minX: Math.max(bounds.minX, west), maxX: Math.min(bounds.maxX, east), minZ: Math.max(bounds.minZ, north), maxZ: Math.min(bounds.maxZ, south) } : bounds;
    if (area.maxX <= area.minX || area.maxZ <= area.minZ) return false;
    const at = view.still || !anchor ? centre(area) : anchor, wide = area.maxX - area.minX, deep = area.maxZ - area.minZ;
    return settle(words, SEATS.map(([fx, fz]) => ({ x: at.x + fx * wide, z: at.z + fz * deep })), style, area);
  };
  const territory: Lettering = { face: px => `${px}px Impact, "Arial Narrow", sans-serif`, size: clamp(10, 8 + zoom * 15, 15), ink: INK.label, tracking: zoom < .2 ? .1 : .2 };
  const quarter: Lettering = { face: sans(700), size: 10.5, ink: INK.label, tracking: .2, alpha: .92 };
  if (zoom < .75) {
    if (zoom < .3) seat('VESPER BAY', CITY_BOUNDS, territory);
    if (access.county) seat('BELLWETHER COUNTY', { minX: EAST_BANK, maxX: COUNTY_END, minZ: CITY_BOUNDS.minZ, maxZ: CITY_BOUNDS.maxZ }, territory, { x: 1230, z: -335 });
    for (const region of regions) seat(region.name.toUpperCase(), region.bounds, territory);
  }
  if (zoom >= .3) {
    for (const district of CITY_DISTRICTS) {
      // A broad district wears a larger name, and drops to the ordinary size where that has no room.
      const span = (district.bounds.maxX - district.bounds.minX) * zoom, size = clamp(10.5, span * .05, 19);
      if (!seat(district.name.toUpperCase(), district.bounds, { ...quarter, size }) && size > 10.5) seat(district.name.toUpperCase(), district.bounds, quarter);
    }
    write('Vesper Bay', 80, 430, { face: serif, size: clamp(13, zoom * 30, 26), ink: INK.water, tracking: .14 });
    if (access.county) for (const [name, at] of [['HERON ACRES', { x: 807, z: -280 }], ['THREE ELMS', COUNTY.farm], ['NORTH DRAIN', COUNTY.publicScale], ['LATCHFORD', COUNTY.square]] as const) {
      write(name, at.x, at.z, { ...quarter, dy: 16 });
    }
  }
  if (zoom >= .55) {
    const reach: Lettering = { face: serif, size: 11.5, ink: INK.water, tracking: .06, alpha: .9 };
    write('Inner Harbor', 60, 238, reach); write('Netters’ Reach', -290, 238, reach);
    write('Pilot Channel', 440, 238, reach); write('Outer Water', 80, 585, reach);
    if (access.county) write('Bellwether Tidal Flats', (COUNTY_EDGE + EAST_BANK) / 2 + 4, -560, { ...reach, angle: -Math.PI / 2 });
    if (open('saltmere')) write('PALACE PIER', BOARDWALK_WHEEL.x, BOARDWALK_WHEEL.z - BOARDWALK_WHEEL.radius, { ...quarter, size: 9.5, dy: -10 });
  }
  if (zoom >= .6) {
    // A quarter's name steps above or below a symbol standing on its spot.
    const steps = [0, -22, 22, -40, 40].map(step => step / zoom);
    for (const region of regions) for (const district of region.districts) {
      settle(district.name.toUpperCase(), steps.map(step => ({ x: district.x, z: district.z + step })), quarter);
    }
    if (access.county) for (const hamlet of COUNTY_HAMLETS) write(hamlet.name, hamlet.x, hamlet.z, { face: sans(600), size: 10, ink: INK.rural, dy: -8 });
  }
  // A station's name sits under its mark, and steps clear of any symbol standing on the station.
  if (zoom >= 1.2) for (const stop of stops) {
    settle(stop.name, [13, 19, 28, -16, -22, -31].map(step => ({ x: stop.at.x, z: stop.at.z + step / zoom })), { face: sans(700), size: 10, ink: INK.stop });
  }
  if (zoom >= .65) {
    // A name follows the part of its road that is on the sheet, never a stretch out of view.
    const visible = (a: Vec2, b: Vec2): [Vec2, Vec2] | null => {
      let from = 0, to = 1;
      const dx = b.x - a.x, dz = b.z - a.z;
      for (const [p, q] of [[-dx, a.x - west], [dx, east - a.x], [-dz, a.z - north], [dz, south - a.z]]) {
        if (p === 0) { if (q < 0) return null; continue; }
        const r = q / p;
        if (p < 0) { if (r > to) return null; if (r > from) from = r; }
        else { if (r < from) return null; if (r < to) to = r; }
      }
      return [{ x: a.x + dx * from, z: a.z + dz * from }, { x: a.x + dx * to, z: a.z + dz * to }];
    };
    const face = sans(600), named = new Set<string>();
    let written = 0;
    for (const way of roads.named) {
      if (written >= 36) break;
      const name = way.name!;
      if (named.has(name)) continue;
      ctx.font = face(9.5 * u);
      const room = ctx.measureText(name).width + 26 * u, nodes = way.nodes;
      let best: { x: number; z: number; length: number; angle: number } | undefined;
      for (let index = 1; index < nodes.length;) {
        const a = nodes[index - 1], dx = nodes[index].x - a.x, dz = nodes[index].z - a.z;
        let last = index;
        // Collinear pieces between junctions are one straight for lettering.
        while (last + 1 < nodes.length) {
          const ex = nodes[last + 1].x - nodes[last].x, ez = nodes[last + 1].z - nodes[last].z;
          if (Math.abs(dx * ez - dz * ex) > .001 * Math.hypot(dx, dz) * Math.hypot(ex, ez) || dx * ex + dz * ez <= 0) break;
          last++;
        }
        const span = visible(a, nodes[last]);
        index = last + 1;
        if (!span) continue;
        const length = Math.hypot(span[1].x - span[0].x, span[1].z - span[0].z) * s;
        if (length < room || best && length <= best.length) continue;
        best = { x: (span[0].x + span[1].x) / 2, z: (span[0].z + span[1].z) / 2, length, angle: Math.atan2(dz, dx) };
      }
      if (!best) continue;
      let angle = best.angle;
      if (angle > Math.PI / 2) angle -= Math.PI;
      if (angle < -Math.PI / 2) angle += Math.PI;
      const halo = way.rank === 0 ? INK.track : way.rank === 1 ? INK.street : INK.primary;
      if (write(name, best.x, best.z, { face, size: 9.5, ink: INK.halo, halo, angle })) { named.add(name); written++; }
    }
  }
  if (zoom >= 2) {
    // A premises name is set inside its own footprint, in one line, two, or up the long side.
    // A name that will not fit waits until the sheet is closer.
    const size = clamp(8.5, 6.2 + zoom, 12.5), line = size * 1.2 * u;
    const plate = (cloth: Fabric) => cloth.named.forEach((group, use) => {
      const style: Lettering = { face: sans(600), size, ink: INK.halo, halo: INK.named[use] };
      for (const mass of group) {
        if (!mass.sign || !seen(mass.x, mass.z)) continue;
        const wide = mass.width * s - 5 * u, deep = mass.depth * s - 5 * u;
        const ground = { minX: mass.x - mass.width / 2, maxX: mass.x + mass.width / 2, minZ: mass.z - mass.depth / 2, maxZ: mass.z + mass.depth / 2 };
        // One line across the middle, or moved up or down the footprint to clear a symbol.
        const slots = [0, -.27, .27].map(shift => ({ x: mass.x, z: mass.z + shift * mass.depth }));
        if (deep >= line && settle(mass.sign, slots, { ...style, fit: wide }, ground)) continue;
        const words = mass.sign.split(' ');
        if (words.length > 1 && deep >= line * 2) {
          // Break at the space that leaves the two lines nearest in length.
          let cut = 1;
          for (let index = 2; index < words.length; index++) {
            const balance = (at: number) => Math.abs(words.slice(0, at).join(' ').length - words.slice(at).join(' ').length);
            if (balance(index) < balance(cut)) cut = index;
          }
          const upper = measure(words.slice(0, cut).join(' '), mass.x, mass.z, { ...style, fit: wide, dy: -size * .6 });
          const lower = measure(words.slice(cut).join(' '), mass.x, mass.z, { ...style, fit: wide, dy: size * .6 });
          if (upper && lower && clear(upper.spot) && clear(lower.spot)) { ink(upper); ink(lower); continue; }
        }
        if (wide >= line) {
          const upright = measure(mass.sign, mass.x, mass.z, { ...style, fit: deep, angle: -Math.PI / 2 });
          if (upright && clear(upright.spot)) ink(upright);
        }
      }
    });
    plate(cityMasses());
    if (access.county) plate(countyMasses());
    for (const region of regions) if (within(region.bounds)) plate(regionDetail(region).fabric);
  }
  
}

// Two small, single-ink screens distinguish cultivated land from woods even in grayscale.
const landPatterns = new WeakMap<CanvasRenderingContext2D, { furrows: CanvasPattern | null; wood: CanvasPattern | null }>();
function landScreens(ctx: CanvasRenderingContext2D, ratio: number, originX: number, originZ: number) {
  let patterns = landPatterns.get(ctx);
  if (!patterns) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 8;
    const brush = tile.getContext('2d');
    if (!brush) return;
    brush.strokeStyle = '#f0eef038'; brush.lineWidth = 1;
    brush.beginPath(); brush.moveTo(-1, 1); brush.lineTo(1, -1);
    brush.moveTo(-1, 9); brush.lineTo(9, -1); brush.moveTo(7, 9); brush.lineTo(9, 7); brush.stroke();
    const furrows = ctx.createPattern(tile, 'repeat');
    brush.clearRect(0, 0, 8, 8); brush.fillStyle = '#f0eef045';
    brush.fillRect(1, 1, 1.5, 1.5); brush.fillRect(5, 5, 1.5, 1.5);
    patterns = { furrows, wood: ctx.createPattern(tile, 'repeat') };
    landPatterns.set(ctx, patterns);
  }
  // The print moves with the field while its stroke stays legible at each pixel density.
  const pitch = 8 * ratio;
  const matrix = { a: ratio, d: ratio, e: originX % pitch, f: originZ % pitch };
  patterns.furrows?.setTransform(matrix); patterns.wood?.setTransform(matrix);
  return patterns;
}

function drawChart(ctx: CanvasRenderingContext2D, view: ChartView, access: ChartAccess): void {
  const { w, h, s, u, zoom, X, Z, west, east, north, south, seen, within } = frame(view);
  const box = (x: number, z: number, width: number, depth: number) => ctx.rect(X(x - width / 2), Z(z - depth / 2), width * s, depth * s);
  const area = (b: ViewBounds) => ctx.rect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * s, (b.maxZ - b.minZ) * s);
  const trace = (points: readonly Vec2[], close = false) => {
    points.forEach((point, index) => index ? ctx.lineTo(X(point.x), Z(point.z)) : ctx.moveTo(X(point.x), Z(point.z)));
    if (close) ctx.closePath();
  };
  const pairs = (points: readonly (readonly [number, number])[], close = false) => {
    points.forEach(([x, z], index) => index ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z)));
    if (close) ctx.closePath();
  };
  const regions = access.regions, open = (id: RegionId) => regions.some(region => region.id === id);
  const land = () => {
    area(CITY_BOUNDS);
    if (access.county) trace(COUNTY_LAND, true);
    for (const region of regions) region.id === 'saltmere' ? trace(SALTMERE_LAND, true) : area(region.bounds);
  };
  ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';

  // Sea, with three shelves stepping down from every shore.
  ctx.fillStyle = INK.sea; ctx.fillRect(0, 0, w, h);
  [130, 78, 34].forEach((reach, index) => {
    ctx.beginPath(); land(); ctx.strokeStyle = INK.shelf[index]; ctx.lineWidth = reach * s; ctx.stroke();
  });
  if (zoom >= .22) {
    ctx.save(); ctx.strokeStyle = INK.lane; ctx.lineWidth = u;
    ctx.globalAlpha = .3; ctx.setLineDash([7 * u, 6 * u]);
    ctx.beginPath(); for (const route of MARINE_ROUTES) trace(route.points, true); ctx.stroke();
    ctx.globalAlpha = .42; ctx.setLineDash([2 * u, 5 * u]);
    ctx.beginPath(); area(MARINE_BOUNDS); ctx.stroke();
    ctx.restore();
  }

  // Land and its use.
  ctx.fillStyle = INK.city; ctx.beginPath(); area(CITY_BOUNDS); ctx.fill();
  for (const district of CITY_DISTRICTS) { ctx.fillStyle = DISTRICT_TONE[district.id]; ctx.beginPath(); area(district.bounds); ctx.fill(); }
  ctx.fillStyle = INK.garden; ctx.beginPath();
  for (const block of GARDENS) if (seen(block.x, block.z, 45)) box(block.x, block.z, block.width, block.depth);
  ctx.fill();
  for (const green of GREENS) {
    ctx.fillStyle = green.park ? INK.park : INK.memorial; ctx.beginPath();
    box(green.block.x, green.block.z, green.block.width, green.block.depth); ctx.fill();
  }
  const screens = zoom >= .6 && (access.county || regions.length) ? landScreens(ctx, u, X(0), Z(0)) : undefined;
  if (access.county) {
    ctx.fillStyle = INK.county; ctx.beginPath(); trace(COUNTY_LAND, true); ctx.fill();
    ctx.save(); ctx.beginPath(); trace(COUNTY_LAND, true); ctx.clip();
    ctx.strokeStyle = INK.hedge; ctx.lineWidth = .7 * u;
    for (const field of FIELD_PARCELS) {
      if (!seen(field.x, field.z, 95)) continue;
      ctx.fillStyle = FIELD_TONE[field.use]; ctx.beginPath(); pairs(field.sides, true); ctx.fill();
      const screen = field.use === 'wood' ? screens?.wood : screens?.furrows;
      if (screen) { ctx.fillStyle = screen; ctx.fill(); }
      if (zoom >= .3) ctx.stroke();
    }
    ctx.strokeStyle = INK.inland; ctx.fillStyle = INK.inland; ctx.lineWidth = Math.max(1.2 * u, 3.7 * s); ctx.lineCap = 'round';
    for (const line of DRAINS) { ctx.beginPath(); pairs(line); ctx.stroke(); }
    for (const ring of POOL_RINGS) { ctx.beginPath(); pairs(ring, true); ctx.fill(); }
    // Past the last county road the land continues, but nothing there is surveyed.
    ctx.globalAlpha = .45; ctx.fillStyle = INK.beyond;
    ctx.fillRect(X(COUNTY_END), Z(CITY_BOUNDS.minZ), (COUNTY_FAR - COUNTY_END) * s, (CITY_BOUNDS.maxZ - CITY_BOUNDS.minZ) * s);
    ctx.restore();
  }
  for (const region of regions) {
    if (!within(region.bounds)) continue;
    const detail = regionDetail(region);
    ctx.fillStyle = REGION_TONE[region.id]; ctx.beginPath();
    region.id === 'saltmere' ? trace(SALTMERE_LAND, true) : area(region.bounds); ctx.fill();
    for (const field of detail.fields) {
      if (!seen(field.x, field.z, 50)) continue;
      ctx.fillStyle = PADDOCK_TONE[(Math.round(field.x / 54) + Math.round(field.z / 42)) & 3];
      ctx.beginPath(); box(field.x, field.z, field.width, field.depth); ctx.fill();
      if (screens?.furrows) { ctx.fillStyle = screens.furrows; ctx.fill(); }
    }
    if (detail.streams.length) {
      ctx.fillStyle = INK.inland; ctx.beginPath();
      for (const reach of detail.streams) box(reach.x, reach.z, Math.max(reach.width, 1.6 / zoom), reach.depth + .6);
      ctx.fill();
    }
    if (detail.aprons.length && zoom >= .5) {
      ctx.fillStyle = INK.apron; ctx.beginPath();
      for (const apron of detail.aprons) box(apron.x, apron.z, apron.width, apron.depth);
      ctx.fill();
    }
    if (region.id === 'saltmere') { ctx.fillStyle = INK.beach; ctx.beginPath(); trace(SALTMERE_BEACH, true); ctx.fill(); }
  }
  ctx.save(); ctx.globalAlpha = .7; ctx.strokeStyle = INK.coast; ctx.lineWidth = Math.max(1, 1.1 * u);
  ctx.beginPath(); land(); ctx.stroke(); ctx.restore();

  // Timber and steel that stand in the water.
  ctx.lineWidth = Math.max(.75, .8 * u); ctx.strokeStyle = INK.outline;
  ctx.fillStyle = INK.timber; ctx.beginPath();
  for (const body of MARINE_OBSTACLES) if (body.id !== 'marine-freighter') box(body.x, body.z, body.width, body.depth);
  if (open('saltmere')) {
    for (const deck of BOARDWALK_DECK_PANELS) box(deck.x, deck.z, deck.width, deck.depth);
    for (const jetty of regionDetail(saltmere).timber) box(jetty.x, jetty.z, jetty.width, jetty.depth);
  }
  ctx.fill(); if (zoom >= .5) ctx.stroke();
  const ship = MARINE_OBSTACLES.find(body => body.id === 'marine-freighter');
  if (ship) {
    const left = ship.x - ship.width / 2, right = ship.x + ship.width / 2, top = ship.z - ship.depth / 2, bottom = ship.z + ship.depth / 2, taper = ship.depth * .55;
    ctx.fillStyle = INK.hull; ctx.beginPath();
    pairs([[left + taper, top], [right - taper * .4, top], [right, ship.z], [right - taper * .4, bottom], [left + taper, bottom], [left, ship.z]], true);
    ctx.fill(); if (zoom >= .5) ctx.stroke();
  }

  // Roads: every casing first, then every surface, so junctions join cleanly.
  const grid = cityWays(), roads = waysFor(access);
  const minimum = [.9, 1.2, 1.9, 1.9];
  // A small-scale sheet generalizes: side streets thin out so the blocks and through roads read.
  const slim = clamp(.5, .5 + (zoom - .25) * .5, 1), generalized = [slim, slim, Math.max(.8, slim), 1];
  const surface = (way: Way) => Math.max(minimum[way.rank] * u, way.width * s * generalized[way.rank]);
  const edge = Math.min(2.2 * u, Math.max(u, .9 * s));
  const cased = (way: Way) => surface(way) >= 4 * u ? surface(way) + 2 * edge : 0;
  const lay = (ways: readonly Way[], color: string, widthOf: (way: Way) => number, cap: CanvasLineCap) => {
    const widths = new Map<number, Way[]>();
    for (const way of ways) {
      const px = Math.round(widthOf(way) * 4) / 4;
      if (px <= 0) continue;
      const group = widths.get(px);
      if (group) group.push(way); else widths.set(px, [way]);
    }
    ctx.strokeStyle = color; ctx.lineCap = cap;
    for (const [px, group] of widths) { ctx.lineWidth = px; ctx.beginPath(); for (const way of group) trace(way.nodes); ctx.stroke(); }
  };
  if (zoom >= 1.2) {
    // Close in, a block shows the service lanes through it and a street the pavement beside it.
    for (const garden of [false, true]) {
      ctx.fillStyle = garden ? INK.path : INK.alley; ctx.beginPath();
      for (const lane of ALLEYS) if (lane.garden === garden && seen(lane.x, lane.z, 45)) box(lane.x, lane.z, lane.width, lane.depth);
      ctx.fill();
    }
    lay(grid.flat(), INK.pavement, () => 2 * STREET_PAVEMENT_EDGE * s, 'butt');
  }
  for (const rank of [0, 1, 2]) { lay(grid[rank], INK.casing, cased, 'butt'); lay(roads.ranks[rank], INK.casing, cased, 'round'); }
  lay(roads.bridges, INK.bridge, way => surface(way) + 2 * edge, 'butt');
  [INK.track, INK.street, INK.primary].forEach((color, rank) => {
    lay(grid[rank], color, surface, 'butt'); lay(roads.ranks[rank], color, surface, 'round');
  });
  lay(roads.bridges, INK.primary, surface, 'butt');
  if (zoom >= 1.6) {
    // Close in, paved roads carry a painted centre line. It stops short of each junction.
    const paint = Math.max(u, .3 * s);
    ctx.save(); ctx.setLineDash([3 * s, 3 * s]); ctx.lineCap = 'butt';
    ctx.strokeStyle = INK.paint; ctx.lineWidth = paint; ctx.beginPath();
    for (const [a, b] of CENTRE_LINES) if (b.x >= west && a.x <= east && b.z >= north && a.z <= south) { ctx.moveTo(X(a.x), Z(a.z)); ctx.lineTo(X(b.x), Z(b.z)); }
    ctx.stroke();
    lay(roads.lines, INK.paint, () => paint, 'butt');
    ctx.restore();
    if (zoom >= 2.4) {
      // The zebra crossings on each approach, bar for bar as they are painted on the road.
      ctx.fillStyle = INK.paint; ctx.beginPath();
      for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) {
        if (!seen(x, z, 14)) continue;
        for (let bar = -5; bar <= 5; bar += 1.7) for (const side of [-1, 1]) {
          box(x + bar, z + side * 10.2, .88, 3.6); box(x + side * 10.2, z + bar, 3.6, .88);
        }
      }
      ctx.fill();
    }
  }

  // Freight sidings read as a ticked line; the elevated loop as a clean one.
  ctx.lineCap = 'butt'; ctx.beginPath(); for (const line of RAILWAYS) trace(line.points);
  ctx.strokeStyle = INK.casing; ctx.lineWidth = 4.2 * u; ctx.stroke();
  ctx.strokeStyle = INK.rail; ctx.lineWidth = 2.2 * u; ctx.stroke();
  if (zoom >= .3) { ctx.setLineDash([4 * u, 4 * u]); ctx.strokeStyle = INK.tie; ctx.lineWidth = 1.1 * u; ctx.stroke(); ctx.setLineDash([]); }
  ctx.beginPath(); trace(TRANSIT_LOOP, true);
  ctx.strokeStyle = INK.transitCasing; ctx.lineWidth = 5 * u; ctx.stroke();
  ctx.strokeStyle = INK.transit; ctx.lineWidth = 2.2 * u; ctx.stroke();
  const stops = TRANSIT_STATIONS.map(station => ({ name: station.name, at: sampleTransitPose(station.distance) }));
  if (zoom >= .3) {
    ctx.fillStyle = INK.station; ctx.strokeStyle = INK.transitCasing; ctx.lineWidth = 1.4 * u; ctx.beginPath();
    for (const stop of stops) { ctx.moveTo(X(stop.at.x) + 3.3 * u, Z(stop.at.z)); ctx.arc(X(stop.at.x), Z(stop.at.z), 3.3 * u, 0, Math.PI * 2); }
    ctx.fill(); ctx.stroke();
  }

  // Building footprints, coloured by use. Signed premises are a shade lighter.
  const masses = (cloth: Fabric) => {
    if (zoom < .26) return;
    const outlined = zoom >= .9;
    ctx.lineWidth = Math.max(.75, .8 * u); ctx.strokeStyle = INK.outline;
    for (const [tones, groups] of [[INK.plain, cloth.plain], [INK.named, cloth.named]] as const) groups.forEach((group, use) => {
      let any = false; ctx.beginPath();
      for (const mass of group) if (seen(mass.x, mass.z, Math.max(mass.width, mass.depth))) { box(mass.x, mass.z, mass.width, mass.depth); any = true; }
      if (!any) return;
      ctx.fillStyle = tones[use]; ctx.fill(); if (outlined) ctx.stroke();
    });
    if (zoom >= .9 && cloth.yards.length) {
      ctx.fillStyle = INK.yard; ctx.beginPath();
      for (const yard of cloth.yards) if (seen(yard.x, yard.z, 40)) box(yard.x, yard.z, yard.width, yard.depth);
      ctx.fill();
    }
    if (zoom >= 1.6 && cloth.lines.length) {
      ctx.fillStyle = INK.fence; ctx.beginPath();
      for (const line of cloth.lines) if (seen(line.x, line.z, 70)) {
        const across = Math.max(line.width * s, u), along = Math.max(line.depth * s, u);
        ctx.rect(X(line.x) - across / 2, Z(line.z) - along / 2, across, along);
      }
      ctx.fill();
    }
    if (zoom >= .9 && cloth.trees.length) {
      const radius = Math.max(1.2 * u, 2.1 * s);
      ctx.save(); ctx.globalAlpha = .85; ctx.fillStyle = INK.tree; ctx.beginPath();
      for (const tree of cloth.trees) if (seen(tree.x, tree.z, 3)) { ctx.moveTo(X(tree.x) + radius, Z(tree.z)); ctx.arc(X(tree.x), Z(tree.z), radius, 0, Math.PI * 2); }
      ctx.fill(); ctx.restore();
    }
  };
  masses(cityMasses());
  if (access.county) masses(countyMasses());
  for (const region of regions) if (within(region.bounds)) masses(regionDetail(region).fabric);
  if (open('saltmere') && zoom >= .45) {
    ctx.fillStyle = INK.plain[3]; ctx.strokeStyle = INK.outline; ctx.lineWidth = Math.max(.75, .8 * u); ctx.beginPath();
    for (const shop of BOARDWALK_SHOPS) box(shop.x, shop.z, shop.width, shop.depth);
    box(BOARDWALK_PAVILION.x, BOARDWALK_PAVILION.z, BOARDWALK_PAVILION.width, BOARDWALK_PAVILION.depth);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK.label; ctx.lineWidth = 1.3 * u; ctx.beginPath();
    for (const ride of [BOARDWALK_WHEEL, BOARDWALK_CAROUSEL]) { ctx.moveTo(X(ride.x) + ride.radius * s, Z(ride.z)); ctx.arc(X(ride.x), Z(ride.z), ride.radius * s, 0, Math.PI * 2); }
    ctx.stroke();
  }

  // Channel marks keep their harbor meaning: square to port, cone to starboard, ring at the limit.
  if (zoom >= .3) for (const buoy of MARINE_BUOYS) {
    const bx = X(buoy.x), bz = Z(buoy.z), r = 2.1 * u;
    if (buoy.kind === 'port') { ctx.fillStyle = '#ed869e'; ctx.fillRect(bx - r, bz - r, r * 2, r * 2); }
    else if (buoy.kind === 'starboard') {
      ctx.fillStyle = '#e8e5eb'; ctx.beginPath(); ctx.moveTo(bx, bz - r * 1.3); ctx.lineTo(bx + r * 1.25, bz + r); ctx.lineTo(bx - r * 1.25, bz + r); ctx.fill();
    } else { ctx.strokeStyle = '#bbb8c0'; ctx.lineWidth = u; ctx.beginPath(); ctx.arc(bx, bz, r, 0, Math.PI * 2); ctx.stroke(); }
  }

  // Sheet squares.
  const squares = view.squares !== false, cell = SHEET.cell, firstColumn = Math.floor((west - SHEET.west) / cell), firstRow = Math.floor((north - SHEET.north) / cell);
  if (squares) {
    ctx.save(); ctx.globalAlpha = .07; ctx.strokeStyle = INK.grid; ctx.lineWidth = u; ctx.beginPath();
    for (let column = firstColumn; SHEET.west + column * cell <= east; column++) { const px = Math.round(X(SHEET.west + column * cell)) + .5; ctx.moveTo(px, 0); ctx.lineTo(px, h); }
    for (let row = firstRow; SHEET.north + row * cell <= south; row++) { const py = Math.round(Z(SHEET.north + row * cell)) + .5; ctx.moveTo(0, py); ctx.lineTo(w, py); }
    ctx.stroke(); ctx.restore();
  }

  if (view.lettering !== false) drawNames(ctx, view, access);

  if (!squares) return;
  // Reference letters and numbers ride the top and left edges of the sheet.
  const band = 15 * u, inset = 9 * u;
  ctx.save(); ctx.globalAlpha = .86; ctx.fillStyle = INK.band; ctx.fillRect(0, 0, w, band); ctx.fillRect(0, band, band, h - band); ctx.restore();
  ctx.fillStyle = INK.reference; ctx.strokeStyle = INK.reference; ctx.lineWidth = u;
  ctx.font = sans(700)(9 * u); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.beginPath();
  for (let column = firstColumn; SHEET.west + column * cell < east; column++) {
    const start = X(SHEET.west + column * cell), end = start + cell * s;
    if (start > band) { ctx.moveTo(Math.round(start) + .5, band * .55); ctx.lineTo(Math.round(start) + .5, band); }
    const low = Math.max(start, band) + inset, high = Math.min(end, w) - inset;
    if (column >= 0 && column <= 25 && high >= low) ctx.fillText(String.fromCharCode(65 + column), clamp(low, (start + end) / 2, high), band / 2);
  }
  for (let row = firstRow; SHEET.north + row * cell < south; row++) {
    const start = Z(SHEET.north + row * cell), end = start + cell * s;
    if (start > band) { ctx.moveTo(band * .55, Math.round(start) + .5); ctx.lineTo(band, Math.round(start) + .5); }
    const low = Math.max(start, band) + inset, high = Math.min(end, h) - inset;
    if (row >= 0 && high >= low) ctx.fillText(String(row + 1), band / 2, clamp(low, (start + end) / 2, high));
  }
  ctx.stroke();
}

let sheet: HTMLCanvasElement | undefined, sheetKey = '';
/**
 * Paints the mainland sheet. The finished sheet is kept until the view or the
 * opened territory changes, so an idle atlas costs one image copy a frame.
 */
export function paintMainlandChart(target: CanvasRenderingContext2D, view: ChartView, access: ChartAccess): void {
  const key = [view.width, view.height, view.center.x.toFixed(2), view.center.z.toFixed(2), view.scale.toFixed(5), view.ratio,
    access.county ? 1 : 0, access.regions.length,
    view.avoid?.map(box => `${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.w)},${Math.round(box.h)}`).join(';') ?? ''].join(':');
  sheet ??= document.createElement('canvas');
  if (sheet.width !== view.width || sheet.height !== view.height) { sheet.width = view.width; sheet.height = view.height; sheetKey = ''; }
  const ctx = sheet.getContext('2d');
  if (!ctx) { drawChart(target, view, access); return; }
  if (key !== sheetKey) { drawChart(ctx, view, access); sheetKey = key; }
  target.save(); target.setTransform(1, 0, 0, 1, 0, 0); target.globalAlpha = 1; target.drawImage(sheet, 0, 0); target.restore();
}

/**
 * Paints one corner of the sheet straight onto a small map that follows the
 * player. Nothing is kept: the view moves every time it is drawn.
 */
export function paintLocalChart(target: CanvasRenderingContext2D, view: ChartView, access: ChartAccess): void {
  target.save(); target.setTransform(1, 0, 0, 1, 0, 0);
  drawChart(target, { ...view, squares: false }, access);
  target.restore();
}

interface ShorePlan { land: Mass; streets: Mass[]; lanes: Mass[]; paths: Mass[]; decks: Mass[]; houses: Mass[]; rooms: Mass[]; stalls: Mass[]; walls: Mass[] }
let farShore: ShorePlan | undefined;
/** Reads the far shore's plan out of the parts the playable island is built from. */
function farShorePlan(): ShorePlan {
  if (farShore) return farShore;
  const parts = stormSites.island.parts;
  const land = parts.reduce((widest, part) => part.width * part.depth > widest.width * widest.depth ? part : widest);
  const plan: ShorePlan = { land, streets: [], lanes: [], paths: [], decks: [], houses: [], rooms: [], stalls: [], walls: [] };
  const beyond = (part: Mass) => Math.abs(part.x - land.x) + part.width / 2 > land.width / 2 + 1 || Math.abs(part.z - land.z) + part.depth / 2 > land.depth / 2 + 1;
  for (const part of parts) {
    if (part === land) continue;
    const narrow = Math.min(part.width, part.depth), long = Math.max(part.width, part.depth);
    if (part.solid) {
      // Tall solids are the houses. Thin ones that stand head-high are yard walls. The rest is furniture.
      if (part.bottom > .5) continue;
      if (part.height >= 3 && narrow >= 4) plan.houses.push(part);
      else if (part.height >= 1 && narrow < 1 && long >= 2) plan.walls.push(part);
    } else if (part.bottom <= .32 && narrow >= 1.5) {
      // Paving at ground level. Roofs, rugs and painted lines are not surveyed.
      if (beyond(part)) plan.decks.push(part);
      else if (long >= Math.min(land.width, land.depth) * .9) plan.streets.push(part);
      else if (long >= narrow * 4) (narrow >= 4 ? plan.lanes : plan.paths).push(part);
      else plan.rooms.push(part);
    } else if (part.bottom > 2 && part.bottom < 3.2 && narrow >= 2 && part.width * part.depth >= 15) {
      // An awning over the pavement, lower than any roof, marks a stall.
      plan.stalls.push(part);
    }
  }
  return farShore = plan;
}

/**
 * The far shore on the same sheet: sea and shelf, one street with its lanes
 * and paths, the passenger quay, the houses and the Crossing House.
 */
export function paintFarShoreChart(ctx: CanvasRenderingContext2D, view: ChartView): void {
  const w = view.width, h = view.height, s = view.scale, u = view.ratio, zoom = s / u, plan = farShorePlan();
  const X = (n: number) => w / 2 + (n - view.center.x) * s, Z = (n: number) => h / 2 + (n - view.center.z) * s;
  const box = (part: Mass) => ctx.rect(X(part.x - part.width / 2), Z(part.z - part.depth / 2), part.width * s, part.depth * s);
  const fill = (parts: readonly Mass[], color: string, outlined = false) => {
    if (!parts.length) return;
    ctx.fillStyle = color; ctx.beginPath(); for (const part of parts) box(part); ctx.fill();
    if (outlined) ctx.stroke();
  };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  ctx.fillStyle = INK.sea; ctx.fillRect(0, 0, w, h);
  [26, 15, 7].forEach((reach, index) => { ctx.beginPath(); box(plan.land); ctx.strokeStyle = INK.shelf[index]; ctx.lineWidth = reach * s; ctx.stroke(); });
  fill([plan.land], INK.shore);
  ctx.save(); ctx.globalAlpha = .7; ctx.strokeStyle = INK.coast; ctx.lineWidth = Math.max(1, 1.1 * u); ctx.beginPath(); box(plan.land); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = INK.outline; ctx.lineWidth = Math.max(.75, .8 * u);
  fill(plan.decks, INK.timber, true);
  fill(plan.lanes, INK.alley); fill(plan.paths, INK.path);
  // The street is cased like any street on the mainland sheet.
  const edge = Math.min(2.2 * u, Math.max(u, .9 * s));
  ctx.fillStyle = INK.casing; ctx.beginPath();
  for (const street of plan.streets) {
    const along = street.width >= street.depth;
    ctx.rect(X(street.x - street.width / 2) - (along ? 0 : edge), Z(street.z - street.depth / 2) - (along ? edge : 0),
      street.width * s + (along ? 0 : 2 * edge), street.depth * s + (along ? 2 * edge : 0));
  }
  ctx.fill();
  fill(plan.streets, INK.street);
  if (zoom >= 1.6) {
    ctx.save(); ctx.setLineDash([3 * s, 3 * s]); ctx.strokeStyle = INK.paint; ctx.lineWidth = Math.max(u, .3 * s); ctx.beginPath();
    for (const street of plan.streets) {
      const along = street.width >= street.depth, reach = (along ? street.width : street.depth) / 2;
      ctx.moveTo(X(street.x - (along ? reach : 0)), Z(street.z - (along ? 0 : reach)));
      ctx.lineTo(X(street.x + (along ? reach : 0)), Z(street.z + (along ? 0 : reach)));
    }
    ctx.stroke(); ctx.restore();
  }
  ctx.strokeStyle = INK.outline; ctx.lineWidth = Math.max(.75, .8 * u);
  fill(plan.rooms, INK.named[1], true);
  fill(plan.stalls, INK.named[3], true);
  fill(plan.houses, INK.plain[1], true);
  if (zoom >= 1.6) {
    ctx.fillStyle = INK.fence; ctx.beginPath();
    for (const wall of plan.walls) {
      const across = Math.max(wall.width * s, u), along = Math.max(wall.depth * s, u);
      ctx.rect(X(wall.x) - across / 2, Z(wall.z) - along / 2, across, along);
    }
    ctx.fill();
  }
  if (view.lettering !== false) {
    const { write, settle } = letterer(ctx, view), size = clamp(8.5, 6.2 + zoom, 12.5);
    /** A premises is named on its own footprint where the name fits, and beside it where it does not. */
    const name = (words: string, mass: Mass | undefined, site: Vec2, tone: string) => {
      const at = mass ?? { ...site, width: 0, depth: 0 };
      if (mass && mass.depth * s >= (size * 1.2 + 4) * u
        && write(words, mass.x, mass.z, { face: sans(600), size, ink: INK.halo, halo: tone, fit: mass.width * s - 5 * u })) return;
      const edge = at.depth / 2, steps = [-(edge + 9 / zoom), edge + 9 / zoom, -(edge + 22 / zoom), edge + 22 / zoom];
      settle(words, steps.map(step => ({ x: at.x, z: at.z + step })), { face: sans(600), size: 9.5, ink: INK.label });
    };
    name('Crossing House', plan.rooms[0], END_SITES.room, INK.named[1]);
    name('Radio Repairs', plan.stalls[0], END_SITES.islandRadio, INK.named[3]);
    name('Passenger Quay', plan.decks[0], END_SITES.pier, INK.timber);
  }
  ctx.restore();
}

/**
 * Sets only the names, over a still whose symbols are already painted. Their boxes
 * arrive in `avoid`, so no name is set under a symbol or cut by the frame.
 */
export function paintChartNames(target: CanvasRenderingContext2D, view: ChartView, access: ChartAccess): void {
  target.save(); target.setTransform(1, 0, 0, 1, 0, 0);
  drawNames(target, { ...view, still: true }, access);
  target.restore();
}

/** Gives the sheet's memory back while the atlas is closed. */
export function releaseMainlandChart(): void {
  if (sheet) { sheet.width = 0; sheet.height = 0; }
  sheetKey = '';
}

/** The name a surveyor would give the ground or water at a point. */
export function chartPlaceName(point: Vec2, access: ChartAccess): string {
  const city = CITY_BOUNDS;
  if (point.x >= city.minX && point.x <= city.maxX && point.z >= city.minZ && point.z <= city.maxZ) {
    return districtAt(point.x, point.z)?.name ?? 'Vesper Bay';
  }
  const gate = crossingAt(point);
  if (gate && access.regions.some(region => region.id === gate.region)) return gate.name;
  const region = access.regions.find(candidate => point.x >= candidate.bounds.minX && point.x <= candidate.bounds.maxX
    && point.z >= candidate.bounds.minZ && point.z <= candidate.bounds.maxZ);
  if (region) {
    if (region.id === 'saltmere' && point.x > saltmereShore(point.z)) return 'Open water';
    return `${districtIn(region, point).name} · ${region.name}`;
  }
  if (access.county && point.x > COUNTY_EDGE && point.x <= COUNTY_END && point.z >= city.minZ && point.z <= city.maxZ) {
    if (point.x < tidalEdge(point.z)) return Math.abs(point.z + 320) < 9 ? 'County 8 Bridge' : 'Bellwether Tidal Flats';
    return countyPlace(point);
  }
  if (point.z > city.maxZ && point.z <= MARINE_BOUNDS.maxZ && point.x >= MARINE_BOUNDS.minX && point.x <= MARINE_BOUNDS.maxX) return marinePlace(point);
  return 'Open water';
}
