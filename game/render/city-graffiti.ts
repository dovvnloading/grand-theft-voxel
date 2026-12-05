import type { Object3D } from 'three';
import type { CityDistrictId } from '../city-content';
import type { Collider } from '../world';
import { ARCHIVE_OVERPASS } from '../archive-overpass';
import { stableHash } from '../vehicle-paint';
import { addGraffiti, type GraffitiAtlas, type GraffitiId, type GraffitiMark } from './graffiti-atlas';
import { namedDoorway } from './named-frontages';

const streets: Record<CityDistrictId, { spacing: number; art: readonly GraffitiId[] }> = {
  breakwater: { spacing: 5, art: ['handstyles/wake', 'throwups/silt', 'harbor-icons/gull', 'district-tags/quay',
    'handstyles/vek', 'harbor-icons/fish-skeleton', 'stencils/rat-bolt', 'port-work/work-glove'] },
  'low-ward': { spacing: 4, art: ['district-tags/low-ward', 'stencils/rent-strike', 'street-stencils/bandaged-heart',
    'handstyles/nix', 'street-characters/hooded-pigeon', 'stencils/we-remember', 'street-stencils/fix-the-levee'] },
  switchyard: { spacing: 3, art: ['throwups/raze', 'district-tags/switch', 'rail-yard/echo', 'port-work/crossed-spanners',
    'markers/rail', 'port-work/rail-signal', 'street-characters/boxing-glove', 'crew-faces/raccoon'] },
  'municipal-core': { spacing: 14, art: ['handstyles/skip', 'handstyles/crux', 'stencils/broken-chain'] },
  'crown-hill': { spacing: 26, art: ['handstyles/fenn', 'handstyles/mote', 'markers/crow', 'symbol-stencils/water-tower'] },
  blackglass: { spacing: 4, art: ['nightlife/boombox', 'nightlife/dead-air', 'nightlife/moon-eye', 'throwups/dusk',
    'handstyles/zip', 'district-tags/blackglass', 'street-characters/angry-tv', 'harbor-icons/winged-cassette'] },
};

const freightPaint: readonly GraffitiId[] = ['pieces/dredge', 'pieces/tide', 'pieces/harbor', 'pieces/shift',
  'pieces/yard', 'throwups/rust', 'rail-yard/weld', 'rail-yard/scrap', 'harbor-icons/dock-rat', 'crew-faces/shark', 'throwups/hush'];
const panelPaint: Readonly<Record<string, GraffitiId | undefined>> = {
  'city-canal-market': 'stencils/no-evictions',
  'city-sutter-court': 'stencils/rent-strike',
  'city-lantern-court': 'nightlife/black-cat',
  'city-blue-hour-arcade': 'nightlife/boombox',
  'city-blackglass-private-booth': 'nightlife/frequency-88-1',
  'city-breakwater-union-hall': 'stencils/pay-the-crew',
  'city-ship-repair': 'harbor-icons/anchor-rope',
  'city-scrapworks': 'rail-yard/scrap',
};

export function neighborhoodPaint(district: CityDistrictId, seed: number): GraffitiId | undefined {
  const { spacing, art } = streets[district];
  return seed % spacing === 0 ? art[(seed >>> 11) % art.length] : undefined;
}

export class CityGraffiti {
  private readonly marks: GraffitiMark[] = [];

  add = (mark: GraffitiMark): void => { this.marks.push(mark); };

  container(o: Collider): void {
    if (o.id.startsWith('crown-cover-')) return;
    const seed = stableHash(o.id);
    if (o.id.startsWith('city-') && seed % 3 === 0) return;
    const art = freightPaint[(seed >>> 10) % freightPaint.length];
    const alongZ = o.depth > o.width;
    const side = seed & 1 ? 1 : -1;
    const span = alongZ ? o.depth : o.width;
    // Tags sit on the panels so the raised ribs and latches cut across the paint.
    this.add({ art, x: alongZ ? o.x + side * (o.width / 2 + .008) : o.x + span * .17 * side,
      y: o.height * .52, z: alongZ ? o.z + span * .16 * side : o.z + o.depth / 2 + .008,
      yaw: alongZ ? side * Math.PI / 2 : 0, width: Math.min(8.7, span * .56),
      height: o.height * .64, opacity: .83 });
    if (span > 13 && seed % 3 === 1) {
      const roofArt: GraffitiId = seed & 4 ? 'markers/bolt' : 'handstyles/wake';
      this.add({ art: roofArt, x: o.x, y: o.height + .236, z: o.z, flat: true,
        yaw: alongZ ? side * Math.PI / 2 : 0, width: Math.min(5.2, span * .38),
        height: Math.min(o.width, o.depth) * .48, tilt: -.07, opacity: .60 });
    }
  }

  namedWall(o: Collider): void {
    const art = panelPaint[o.id];
    if (!art) return;
    // The named exteriors share a continuous flood plinth up to 1.75 m.
    // Outside the main door's bay, paint can tuck behind projecting piers.
    const door = namedDoorway(o);
    const side = door.offset > 0 ? -1 : 1;
    const along = o.width * .34, width = Math.min(o.width * .23, 3.7);
    if (Math.abs(side * along - door.offset) < width / 2 + door.opening / 2 + 1) return;
    this.add({ art, x: o.x + side * along, y: .89, z: o.z + o.depth / 2 + .037,
      width, height: 1.11, opacity: .74 });
  }

  finish(root: Object3D, atlas: GraffitiAtlas): void {
    const overpass = ARCHIVE_OVERPASS;
    this.add({ art: 'street-stencils/homes-not-hotels', x: overpass.pillars[0], y: 2.26,
      z: overpass.z + overpass.pillarSize / 2 + .008, width: 1.49, height: 1.17, opacity: .78 });
    this.add({ art: 'handstyles/vek', x: overpass.pillars[2], y: 2.03,
      z: overpass.z + overpass.pillarSize / 2 + .008, width: 1.38, height: .72, tilt: -.06, opacity: .62 });
    // The Court's two marks are beyond the painted baselines in the runoff.
    this.add({ art: 'street-characters/hooded-pigeon', x: 47.7, z: -344.9, y: .193,
      flat: true, width: 1.92, height: 1.45, tilt: -.12, opacity: .61 });
    this.add({ art: 'throwups/brik', x: 32.1, z: -372.9, y: .193,
      flat: true, width: 2.5, height: 1.46, tilt: .08, opacity: .51 });
    // Real loading shutters share this plane behind the raised ribbing.
    this.add({ art: 'pieces/shift', x: -59.9, y: 1.69, z: -100.872, width: 6.0, height: 2.56, opacity: .86 });
    this.add({ art: 'markers/crow', x: -25.9, y: 1.42, z: -100.872, width: 2.33, height: 1.10, tilt: -.06, opacity: .72 });

    const chunks = new Map<string, GraffitiMark[]>();
    for (const mark of this.marks) {
      const key = `${Math.floor(mark.x / 72)}:${Math.floor(mark.z / 72)}`;
      const group = chunks.get(key);
      if (group) group.push(mark); else chunks.set(key, [mark]);
    }
    const material = atlas.material();
    for (const marks of chunks.values()) addGraffiti(root, material, marks, 'Street paint on masonry and steel');
  }
}
