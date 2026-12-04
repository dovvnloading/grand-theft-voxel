import { CITY_DISTRICTS, districtAt, type CityDistrictId } from './city-content';
import type { CityBlock, Collider } from './world';

export const districtBuildings = {
  breakwater: ['boat-loft', 'fish-hall', 'grain-elevator', 'pilot-house', 'ice-plant', 'ropewalk', 'marine-works'],
  'low-ward': ['walk-ups', 'corner-public-house', 'parish-hall', 'court-tenement', 'washhouse', 'print-shop', 'market-arcade', 'corner-flats', 'boarding-house', 'picture-house'],
  switchyard: ['rail-works', 'roundhouse', 'water-tower', 'foundry', 'substation', 'coal-wharf', 'signal-box'],
  'municipal-core': ['civic-court', 'reading-room', 'fire-station', 'records-vault', 'transit-hall', 'council-chambers', 'terraced-office'],
  'crown-hill': ['villa', 'palm-house', 'garden-manor', 'belvedere', 'crescent-house', 'timber-lodge', 'pool-house', 'carriage-mews'],
  blackglass: ['deco-hotel', 'rotunda-hotel', 'fan-cinema', 'rooftop-lido', 'jazz-club', 'motor-court', 'roller-rink', 'flatiron', 'film-stage', 'supper-club'],
} as const satisfies Record<CityDistrictId, readonly string[]>;
export type BuildingForm = typeof districtBuildings[CityDistrictId][number];
export const buildingLayouts = ['street-house', 'side-hall', 'mews-court', 'corner-pavilion', 'side-gallery',
  'rear-hall', 'stair-tower', 'roof-garden', 'twin-gables'] as const;
export type BuildingLayout = typeof buildingLayouts[number];

const buildingKinds = new Set<Collider['kind']>(['warehouse', 'rowhouse', 'garage', 'diner', 'club', 'office']);
export const isNeighborhoodBuilding = (o: Collider) => !o.sign && buildingKinds.has(o.kind);
const frontageNames: Partial<Record<BuildingForm, string>> = {
  'ice-plant': 'NORTHLINE ICE', 'ropewalk': 'BAY CORDAGE', 'fish-hall': 'THE FISH HALL',
  'washhouse': 'SUNDAY WASH', 'print-shop': 'CANAL PRESS', 'market-arcade': 'TANNER ARCADE',
  'picture-house': 'THE LYRIC', 'signal-box': 'SWITCH No. 4', 'foundry': 'FERRO WORKS',
  'substation': 'WESTERN GRID', 'fire-station': 'ENGINE No. 8', 'transit-hall': 'CITY TRANSIT',
  'rooftop-lido': 'LIDO SOL', 'jazz-club': 'THE B SIDE', 'roller-rink': 'ORBIT ROLLERS',
  'supper-club': 'VELVET ROOM', 'motor-court': 'MOON MOTEL', 'film-stage': 'STAGE NINE',
};

/** Give each named business a stable address with room for a wide entrance canopy. */
export function namedFrontages(obstacles: readonly Collider[]): Map<string, string> {
  const selected = new Map<BuildingForm, Collider>();
  for (const o of obstacles) {
    if (!o.buildingForm || !frontageNames[o.buildingForm]) continue;
    const best = selected.get(o.buildingForm);
    const size = Math.min(o.width, o.depth);
    if (!best || size > Math.min(best.width, best.depth) || (size === Math.min(best.width, best.depth) && o.id < best.id)) selected.set(o.buildingForm, o);
  }
  return new Map([...selected].map(([form, o]) => [o.id, frontageNames[form]!]));
}

export function addressSeed(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return (hash ^ (hash >>> 13)) >>> 0;
}

/** A paved service lane drawn through a block, as an axis-aligned footprint. */
export interface BlockLane { x: number; z: number; width: number; depth: number }

/** The service lanes createCity paves through a block. Kerb openings and street
 * furniture follow the same list, so a lane is never blocked or kerbed shut. */
export function blockLanes(block: Pick<CityBlock, 'id' | 'x' | 'z' | 'width' | 'depth' | 'districtId' | 'landmarkId'>): BlockLane[] {
  if (block.width < 50 || block.depth < 50) return [];
  if (block.landmarkId) return [
    { x: block.x, z: block.z, width: 8, depth: block.depth },
    { x: block.x, z: block.z, width: block.width, depth: 7 },
  ];
  const seed = addressSeed(block.id);
  const park = block.districtId === 'crown-hill' && seed % 4 !== 0;
  const at = ((seed >>> 4) % 17) - 8, turn = seed % 4;
  const lanes: BlockLane[] = [];
  if (turn !== 2) lanes.push({ x: block.x + at, z: block.z, width: park ? 2.4 : 4.8, depth: block.depth });
  if (turn === 1 || turn === 2) lanes.push({ x: block.x, z: block.z - at, width: block.width, depth: park ? 2.2 : 4.8 });
  if (turn === 3) lanes.push({ x: block.x + (at + block.width / 2) / 2, z: block.z - 8, width: block.width / 2 - at, depth: 3.2 });
  return lanes;
}

/** Take whole construction bays out of an existing parcel. Its formerly open ground stays accessible. */
export function cutBuildingLot(box: Collider, district: CityDistrictId): void {
  const seed = addressSeed(box.id);
  const dense = district === 'low-ward' || district === 'blackglass';
  function inset(length: number, bits: number): [number, number] {
    const bays = (bits & 3), bayWidth = dense ? 1.5 + ((bits >>> 2) & 1) * .75 : 2.25 + ((bits >>> 2) & 1) * 1.25;
    const cut = Math.min(bays * bayWidth, Math.floor(length * .31 * 2) / 2);
    const offset = [-.5, -.25, .25, .5][(bits >>> 3) & 3] * cut;
    return [length - cut, offset];
  }
  const [width, x] = inset(box.width, seed), [depth, z] = inset(box.depth, seed >>> 11);
  const spareX = box.width - width, spareZ = box.depth - depth;
  const gapX = spareX / 2 + Math.abs(x), gapZ = spareZ / 2 + Math.abs(z);
  if (gapX >= 2.75 || gapZ >= 2.75) {
    // Keep the whole usable strip clear. Its finish and planting follow the former parcel edge.
    box.court = gapX >= 2.75 && (gapZ < 2.75 || gapX * box.depth > gapZ * box.width)
      ? { x: box.x - Math.sign(x || 1) * (box.width - gapX) / 2, z: box.z, width: gapX, depth: box.depth }
      : { x: box.x, z: box.z - Math.sign(z || 1) * (box.depth - gapZ) / 2, width: box.width, depth: gapZ };
    Object.freeze(box.court);
  }
  box.width = width; box.depth = depth; box.x += x; box.z += z;
  box.height = Math.round(box.height * (.82 + ((seed >>> 21) % 10) * .045) * 2) / 2;
}

/** Keep existing assignments on reload; space new uses across the district. Stable IDs break ties. */
export function assignBuildingForms(obstacles: readonly Collider[]): Map<string, BuildingForm> {
  const result = new Map<string, BuildingForm>();
  for (const district of CITY_DISTRICTS) {
    const sites = obstacles.filter(o => isNeighborhoodBuilding(o) && districtAt(o.x, o.z)?.id === district.id)
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const forms: readonly BuildingForm[] = districtBuildings[district.id];
    const neighbors = sites.map(a => sites.filter(b => a !== b && Math.hypot(a.x - b.x, a.z - b.z) <= 88));
    const locations = new Map(forms.map(form => [form, [] as Collider[]]));
    const pending = new Set<number>();
    for (const [index, site] of sites.entries()) {
      if (!site.buildingForm) { pending.add(index); continue; }
      result.set(site.id, site.buildingForm);
      if (!locations.has(site.buildingForm)) locations.set(site.buildingForm, []);
      locations.get(site.buildingForm)!.push(site);
    }
    while (pending.size) {
      let chosen = -1, highest = -1;
      for (const i of pending) {
        const used = new Set(neighbors[i].map(n => result.get(n.id)).filter(Boolean));
        const priority = used.size * 100 + neighbors[i].length + addressSeed(sites[i].id) / 0x100000000;
        if (priority > highest) { highest = priority; chosen = i; }
      }
      const lot = sites[chosen];
      let best = forms[0], highestScore = -Infinity;
      for (const form of forms) {
        const placed = locations.get(form)!;
        const nearest = placed.reduce((min, other) => Math.min(min, Math.hypot(lot.x - other.x, lot.z - other.z)), Infinity);
        // A long industrial bay or civic hall needs sufficient floor area. A clinic outbuilding gets a compact form.
        const small = lot.width * lot.depth < 135;
        const compact = ['boat-loft', 'signal-box', 'walk-ups', 'pilot-house', 'corner-flats', 'terraced-office', 'villa', 'flatiron'].includes(form);
        const fit = small && !compact ? -4000 : 0;
        const localPenalty = nearest <= 88 ? -2000 : 0;
        const score = fit + localPenalty + Math.min(nearest, 240) - placed.length * 7 + addressSeed(lot.id + form) / 0x100000000 * 14;
        if (score > highestScore) { best = form; highestScore = score; }
      }
      result.set(lot.id, best); locations.get(best)!.push(lot); pending.delete(chosen);
    }
  }
  return result;
}

/** Two cinemas can occupy different blocks of the same view. Give each use distinct extensions across the city. */
export function assignBuildingLayouts(obstacles: readonly Collider[], forms: ReadonlyMap<string, BuildingForm>): Map<string, BuildingLayout> {
  const result = new Map<string, BuildingLayout>();
  const uses = new Map<BuildingForm, Map<BuildingLayout, Collider[]>>();
  // Give the smallest site first pick of the unextended building plan.
  const sites = obstacles.filter(o => forms.has(o.id)).sort((a, b) =>
    a.width * a.depth - b.width * b.depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Seed every retained plan before filling gaps in a partially assigned world.
  // This keeps extensions stable and prevents new sites from ignoring old uses.
  for (const o of sites) {
    if (!o.buildingLayout) continue;
    const form = forms.get(o.id)!;
    let layouts = uses.get(form);
    if (!layouts) { layouts = new Map(); uses.set(form, layouts); }
    if (!layouts.has(o.buildingLayout)) layouts.set(o.buildingLayout, []);
    layouts.get(o.buildingLayout)!.push(o);
    result.set(o.id, o.buildingLayout);
  }
  for (const o of sites) {
    if (result.has(o.id)) continue;
    const form = forms.get(o.id)!;
    let layouts = uses.get(form);
    if (!layouts) { layouts = new Map(); uses.set(form, layouts); }
    let best: BuildingLayout = 'street-house', high = -Infinity;
    for (const layout of buildingLayouts) {
      const placed = layouts.get(layout) ?? [];
      const nearest = placed.reduce((min, b) => Math.min(min, Math.hypot(o.x - b.x, o.z - b.z)), 1000);
      const score = nearest - placed.length * 1000 + (layout === 'street-house' && !layouts.size ? 100 : 0)
        + addressSeed(o.id + layout) / 0x100000000 * 35;
      if (score > high) { high = score; best = layout; }
    }
    if (!layouts.has(best)) layouts.set(best, []);
    layouts.get(best)!.push(o);
    result.set(o.id, best);
  }
  return result;
}
