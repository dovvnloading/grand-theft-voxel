import { INDUSTRIAL_OBSTACLES } from './industrial-world';
import { POWER_GRID_OBSTACLES } from './power-grid';
import { BLUE_HOUR_BUSKER, CITY_BOUNDS, CITY_LANDMARKS, districtAt, type CityDistrictId, type CityLandmark } from './city-content';
import { assignBuildingForms, assignBuildingLayouts, cutBuildingLot, isNeighborhoodBuilding, type BuildingForm, type BuildingLayout } from './urban-plan';
import { RAILWAY_TERMINALS, railwayLotLimits } from './rail-network';
import { transitColliders } from './rail-transit';
import { createCityDressing } from './city-dressing';
import { ARCHIVE_OVERPASS, OVERPASS_PILLAR_PREFIX } from './archive-overpass';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from './business-properties';
import { WEAPON_STORES, weaponStoreObstacles } from './weapon-stores';
import { CLOTHING_STORES, clothingStoreObstacles } from './clothing-stores';
import { HELIPADS, HARBOR_AIR_BLOCK, inHelipadClearance } from './helicopter-content';
import { LOTTERY_RETAILERS, lotteryRetailerObstacles, inLotteryRetailerClearance } from './lottery-retailers';
import { HALL_FURNITURE, STUDIO_FURNITURE } from './act-v-furniture';

/** The original mission blocks and the wider city share collision and art footprints. */
export interface WorldPoint { x: number; z: number }
export interface Collider extends WorldPoint {
  id: string;
  width: number;
  depth: number;
  height: number;
  kind?: 'warehouse' | 'rowhouse' | 'garage' | 'club' | 'diner' | 'office' | 'container' | 'fence' | 'utility' | 'wall' | 'cover'
    | 'dumpster' | 'barricade' | 'tree' | 'stall' | 'monument' | 'planter' | 'tank' | 'street-detail';
  color?: number;
  accent?: number;
  sign?: string;
  buildingForm?: BuildingForm;
  buildingLayout?: BuildingLayout;
  court?: Readonly<WorldPoint & { width: number; depth: number }>;
}

export interface CityBlock extends WorldPoint {
  id: string; width: number; depth: number; districtId: CityDistrictId; layout: number; landmarkId?: string;
}

const streets = (first: number, last: number) => Array.from({ length: (last - first) / 80 + 1 }, (_, i) => first + i * 80);
const CITY_ROADS = { vertical: streets(-400, 560), horizontal: streets(-720, 80), width: 14 };

/** No generated footprint enters the 0.3 campaign rectangle. In particular,
 * expanding the map cannot silently close Kian's gates or move saved vehicles. */
function originalSlice(x: number, z: number, width: number, depth: number): boolean {
  return x + width / 2 > -132 && x - width / 2 < 292 && z + depth / 2 > -132 && z - depth / 2 < 112;
}

function blockPlan(): CityBlock[] {
  const blocks: CityBlock[] = [];
  const xs = [CITY_BOUNDS.minX, ...CITY_ROADS.vertical, CITY_BOUNDS.maxX];
  const zs = [CITY_BOUNDS.minZ, ...CITY_ROADS.horizontal, CITY_BOUNDS.maxZ];
  for (let ix = 0; ix < xs.length - 1; ix++) for (let iz = 0; iz < zs.length - 1; iz++) {
    const left = xs[ix] + (ix === 0 ? 4 : 10.5), right = xs[ix + 1] - (ix === xs.length - 2 ? 4 : 10.5);
    const top = zs[iz] + (iz === 0 ? 4 : 10.5), bottom = zs[iz + 1] - (iz === zs.length - 2 ? 4 : 10.5);
    const x = (left + right) / 2, z = (top + bottom) / 2, width = right - left, depth = bottom - top;
    if (originalSlice(x, z, width, depth)) continue;
    const district = districtAt(x, z)!;
    const landmark = CITY_LANDMARKS.find(site => site.site !== 'existing' && site.block.x === x && site.block.z === z);
    const business = BUSINESS_PROPERTIES.find(site => site.block.x === x && site.block.z === z);
    const hospital = VESPER_HOSPITAL.block.x === x && VESPER_HOSPITAL.block.z === z;
    const heliport = HARBOR_AIR_BLOCK.x === x && HARBOR_AIR_BLOCK.z === z;
    const weaponStore = WEAPON_STORES.find(store => store.block?.x === x && store.block.z === z);
    const clothingShop = CLOTHING_STORES.find(store => store.block.x === x && store.block.z === z);
    const lotteryShop = LOTTERY_RETAILERS.find(store => store.block.x === x && store.block.z === z);
    blocks.push({ id: `block-${ix}-${iz}`, x, z, width, depth, districtId: district.id, layout: (ix * 17 + iz * 7) % 5,
      landmarkId: landmark?.id ?? (business ? `business-${business.id}` : hospital ? VESPER_HOSPITAL.id : heliport ? 'breakwater-air' : weaponStore ? `weapon-store-${weaponStore.id}`
        : clothingShop ? `clothing-store-${clothingShop.id}` : lotteryShop ? `lottery-retailer-${lotteryShop.id}` : undefined) });
  }
  return blocks;
}

export const CITY_BLOCKS: readonly CityBlock[] = blockPlan();

const PALETTES: Record<CityDistrictId, { walls: number[]; accent: number }> = {
  breakwater: { walls: [0x62594a, 0x596d67, 0x745342, 0x53656b], accent: 0xd1ad72 },
  'low-ward': { walls: [0x79544a, 0x6b594e, 0x816550, 0x5c6660], accent: 0xc6aa7c },
  switchyard: { walls: [0x5b6e67, 0x71624c, 0x6c5146, 0x59676f], accent: 0xd6a465 },
  'municipal-core': { walls: [0x83877a, 0x727e77, 0x8f8b7e, 0x697d7b], accent: 0xb8c8b4 },
  'crown-hill': { walls: [0xaaa696, 0xb6ae99, 0x8e9789, 0xa39b88], accent: 0xe0cd9c },
  blackglass: { walls: [0x554b5b, 0x66505a, 0x48565d, 0x60595e], accent: 0xca8eb4 },
};

// District forms/layouts depend on neighboring sites, not only their IDs.
// Keep replaced lots in that assignment input without retaining their collision.
const replacedLotFootprints: Collider[] = [];
const authoredSiteFootprintIds = new Set<string>();
type LotArea = Pick<Collider, 'x' | 'z' | 'width' | 'depth'>;
const lotAreasOverlap = (a: LotArea, b: LotArea, gap = 0): boolean =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;

/** Retain neighboring addresses as side wings around a store. The clear strips
 * keep their usable courts outside the showroom, sign and parking apron. */
function storeNeighbor(original: Collider, block: CityBlock, shop: LotArea): Collider | undefined {
  const side = original.x < shop.x ? -1 : 1;
  const inner = shop.x + side * (shop.width / 2 + 4.5), outer = block.x + side * (block.width / 2 - .5);
  const left = Math.min(inner, outer), right = Math.max(inner, outer), room = right - left;
  if (room < 8) return;
  const fitted = { ...original }, court = original.court ? { ...original.court } : undefined;
  const fitX = (x: number, width: number) => Math.max(left + width / 2, Math.min(right - width / 2, x));
  if (court && Math.abs(original.x - court.x) >= (original.width + court.width) / 2 - .00001) {
    // A side court is a real passage; reserve its usable width before fitting the building.
    court.width = Math.min(court.width, room - 8);
    if (court.width < 2.75) return;
    fitted.width = Math.min(original.width, room - court.width);
    const courtLeft = court.x < original.x;
    fitted.x = courtLeft ? right - fitted.width / 2 : left + fitted.width / 2;
    court.x = courtLeft ? left + court.width / 2 : right - court.width / 2;
  } else {
    fitted.width = Math.min(original.width, room); fitted.x = fitX(original.x, fitted.width);
    if (court) { court.width = Math.min(court.width, room); court.x = fitX(court.x, court.width); }
  }
  const north = Math.min(fitted.z - fitted.depth / 2, court ? court.z - court.depth / 2 : Infinity);
  const south = Math.max(fitted.z + fitted.depth / 2, court ? court.z + court.depth / 2 : -Infinity);
  const shift = Math.max(0, block.z - block.depth / 2 + .5 - north) - Math.max(0, south - block.z - block.depth / 2 + .5);
  fitted.z += shift;
  if (court) { court.z += shift; fitted.court = Object.freeze(court); }
  return fitted;
}

/** Seeded block kits deliberately leave service courts and continuous back
 * alleys. Landmarks replace complete blocks so they remain readable destinations. */
function cityExpansion(): Collider[] {
  const result: Collider[] = [];
  let serial = 0;
  for (const block of CITY_BLOCKS) {
    const firstFootprint = result.length;
    const business = BUSINESS_PROPERTIES.find(site => site.block.x === block.x && site.block.z === block.z);
    const hospital = VESPER_HOSPITAL.block.x === block.x && VESPER_HOSPITAL.block.z === block.z;
    const heliport = HARBOR_AIR_BLOCK.x === block.x && HARBOR_AIR_BLOCK.z === block.z;
    const weaponStore = WEAPON_STORES.find(store => store.block?.x === block.x && store.block.z === block.z);
    const clothingShop = CLOTHING_STORES.find(store => store.block.x === block.x && store.block.z === block.z);
    const lotteryShop = LOTTERY_RETAILERS.find(store => store.block.x === block.x && store.block.z === block.z);
    let generatingOriginalLot = true;
    const weighbridge = block.x === -200 && block.z === 40;
    if (weighbridge) {
      result.push({id:'bell-infield', x:-200,z:40,width:25,depth:22,height:1.1,kind:'cover',color:0x6b7067});
    }
    const palette = PALETTES[block.districtId];
    const add = (kind: Collider['kind'], dx: number, dz: number, width: number, depth: number, height: number, sign?: string, color?: number, id?: string) => {
      // Reserve the replaced lot's old address numbers so later buildings retain their IDs and designs.
      if (weighbridge) { if (!id) serial++; return; }
      const obstacle: Collider = { id: id ?? `city-${block.id}-${serial++}`, kind, x: block.x + dx, z: block.z + dz, width, depth, height,
        color: color ?? palette.walls[serial % palette.walls.length], accent: palette.accent, sign };
      const railLimit = block.districtId === 'switchyard' ? railwayLotLimits(block.x, block.z) : undefined;
      if (railLimit) {
        // The railway is a shared right of way, not paint through occupied lots.
        // Keep address IDs and the back wall fixed; move small yard stock intact.
        const building = ['warehouse', 'garage', 'office', 'rowhouse'].includes(kind ?? '');
        const overflow = obstacle.z + obstacle.depth / 2 - railLimit.maxZ;
        if (overflow > 0) {
          obstacle.z -= building ? overflow / 2 : overflow;
          if (building) obstacle.depth -= overflow;
        }
        if (railLimit.maxX !== undefined) {
          const overflowX = obstacle.x + obstacle.width / 2 - railLimit.maxX;
          if (overflowX > 0) {
            obstacle.x -= building ? overflowX / 2 : overflowX;
            if (building) obstacle.width -= overflowX;
          }
        }
      }
      if ((!block.landmarkId || (business || hospital || heliport || weaponStore || clothingShop || lotteryShop) && generatingOriginalLot) && isNeighborhoodBuilding(obstacle)) {
        cutBuildingLot(obstacle, block.districtId);
      }
      result.push(obstacle);
    };
    const site = CITY_LANDMARKS.find(item => item.id === block.landmarkId);
    const actSite=site?.site==='union-hall'||site?.site==='private-studio';
    if (site && !actSite) {
      buildLandmark(site, add);
      continue;
    }
    if (block.width < 50 || block.depth < 50) {
      const dock = block.z > 80;
      add(dock ? 'container' : block.districtId === 'switchyard' ? 'warehouse' : 'rowhouse', 0, 0,
        block.width - 2, block.depth - 2, dock ? 3.5 + block.layout : 9 + block.layout * 2);
      continue;
    }
    if (block.districtId === 'breakwater' || block.districtId === 'switchyard') {
      if (block.layout % 2 === 0) {
        add('warehouse', -9, -9, 39, 38, 9 + block.layout * 1.5);
        add('container', 23, -15, 10, 26, 3.8);
        add('container', 22, block.districtId === 'switchyard' ? 7 : 12, 12, 12, 3.1);
        add('utility', -24, 23, 7, 6, 2.1);
        add('dumpster', 24, 24, 4.5, 3, 2.1, undefined, 0x4d6b5d);
      } else {
        add('garage', 0, -20, 54, 17, 8);
        add('warehouse', -21, 8, 16, 32, 10 + block.layout);
        add('office', 22, 10, 14, 30, 8 + block.layout);
        add('barricade', block.districtId === 'switchyard' ? -9 : -13, 24, 5, 1.5, 1.1);
      }
    } else if (block.districtId === 'low-ward') {
      if (block.layout % 2 === 0) {
        for (const dx of [-19, 19]) for (const dz of [-20, 0, 20]) add('rowhouse', dx, dz, 18, 16, 11 + ((serial * 7) % 5) * 2);
      } else {
        add('rowhouse', 0, -21, 54, 16, 16 + block.layout);
        add('rowhouse', -22, 6, 14, 34, 12 + block.layout);
        add('rowhouse', 22, 6, 14, 34, 14 + block.layout);
      }
      add('dumpster', -7, -27, 3.5, 2.5, 1.8, undefined, 0x536959);
    } else if (block.districtId === 'municipal-core') {
      add('office', -10, -8, 36, 38, 17 + block.layout * 3);
      add(block.layout === 2 ? 'garage' : 'office', 22, 4, 14, 43, 9 + block.layout * 2);
      add('planter', -24, 25, 7, 4, .9, undefined, 0x798577);
      add('tree', 22, 27, 2, 2, 5.8);
    } else if (block.districtId === 'crown-hill') {
      for (const dx of [-18, 18]) add('office', dx, -6, 21, 36, 10 + ((serial * 3) % 4) * 2);
      for (const dx of [-22, 22]) add('planter', dx, 22, 11, 8, .8, undefined, 0x92947d);
      add('tree', -25, -26, 2, 2, 6.4);
      add('tree', 25, -26, 2, 2, 6.4);
    } else {
      if (block.layout === 0) {
        add('club', -12, -6, 33, 42, 13, undefined, 0x554454);
        add('rowhouse', 23, -16, 12, 24, 21);
        add('stall', 24, 15, 8, 8, 3.2, undefined, 0xab6e90);
      } else {
        for (const dx of [-18, 18]) for (const dz of [-18, 18]) add(block.layout === 2 && dx < 0 ? 'club' : 'rowhouse', dx, dz, 23, 22, 12 + ((serial * 7) % 6) * 2);
      }
      add('dumpster', 0, -26, 4, 3, 2, undefined, 0x465d59);
    }
    if (actSite && site) {
      result.splice(firstFootprint);
      let part=0;
      buildLandmark(site,(kind,dx,dz,width,depth,height,sign,color,id)=>
        add(kind,dx,dz,width,depth,height,sign,color,id??('city-'+site.id+'-'+part++)));
      continue;
    }
    if (weaponStore || clothingShop) {
      // Author the shop over its own parcel while preserving neighboring street
      // addresses and the original form-assignment input for every replaced lot.
      const retailer = weaponStore ?? clothingShop!;
      const originalFootprints = result.splice(firstFootprint), shop = retailer.footprint;
      const access: LotArea[] = [
        { x: shop.x, z: shop.z + 3, width: shop.width + 7, depth: shop.depth + 10 },
        { x: retailer.position.x, z: (retailer.position.z + block.z + 40) / 2,
          width: 35, depth: block.z + 40 - retailer.position.z + 2 },
      ];
      const premises = weaponStore ? weaponStoreObstacles(weaponStore) : clothingStoreObstacles(clothingShop!);
      for (const obstacle of premises) { result.push(obstacle); authoredSiteFootprintIds.add(obstacle.id); }
      for (const obstacle of originalFootprints) {
        if (isNeighborhoodBuilding(obstacle) && !access.some(area => lotAreasOverlap(obstacle, area, 1)
          || !!obstacle.court && lotAreasOverlap(obstacle.court, area, .5))) result.push(obstacle);
        else {
          const fitted = isNeighborhoodBuilding(obstacle) ? storeNeighbor(obstacle, block, shop) : undefined;
          if (fitted) { result.push(fitted); authoredSiteFootprintIds.add(fitted.id); }
          // Keep the original envelope in the design assignment so fitting one
          // storefront cannot redesign addresses elsewhere in the city.
          replacedLotFootprints.push(obstacle);
        }
      }
    }
    if (lotteryShop) {
      // Reserve a working forecourt while retaining the old address sequence and
      // the neighboring addresses as narrow street ranges. Their small courts
      // open to the side pavement, away from the pumps and the delivery bay.
      const originals = result.splice(firstFootprint);
      const premises = lotteryRetailerObstacles(lotteryShop);
      for (const obstacle of premises) { result.push(obstacle); authoredSiteFootprintIds.add(obstacle.id); }
      replacedLotFootprints.push(...originals);
      for (const side of [-1, 1]) {
        const neighbors = originals.filter(item => isNeighborhoodBuilding(item) && (item.x < block.x ? -1 : 1) === side)
          .sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
        const cellDepth = (40 - Math.max(0, neighbors.length - 1) * 2) / Math.max(1, neighbors.length);
        neighbors.forEach((original, index) => {
          const north = block.z - 28.5 + index * (cellDepth + 2), courtDepth = original.court ? 3 : 0;
          const width = Math.min(original.width, 8.5), depth = Math.min(original.depth, cellDepth - courtDepth);
          const fitted: Collider = { ...original, x: block.x + side * (29 - width / 2),
            z: north + courtDepth + depth / 2, width, depth,
            ...(original.court ? { court: Object.freeze({ x: block.x + side * (29 - width / 2),
              z: north + courtDepth / 2, width, depth: courtDepth }) } : {}) };
          if (depth < 8 || premises.some(part => lotAreasOverlap(fitted, part, .8)
            || !!fitted.court && lotAreasOverlap(fitted.court, part, .3))) return;
          result.push(fitted); authoredSiteFootprintIds.add(fitted.id);
        });
      }
    }
    if (business || hospital) {
      // Preserve the original parcel cuts and address numbers for appearance
      // assignment. Small operators share their block with compatible neighbors.
      const originalFootprints = result.splice(firstFootprint);
      generatingOriginalLot = false;
      if (business) {
        const premises = business.id === 'taxi' ? { x: 0, z: -13, width: 16, depth: 20 }
          : business.id === 'medical' ? { x: -10, z: -14, width: 28, depth: 22 }
            : business.id === 'recovery' ? { x: 20, z: -18, width: 14, depth: 18 }
              : { x: 0, z: -20, width: 30, depth: 18 };
        add(business.id === 'courier' ? 'warehouse' : 'garage', premises.x, premises.z, premises.width, premises.depth, business.id === 'medical' ? 8.5 : 8,
          business.name.toUpperCase(), business.id === 'medical' ? 0x8a9c91 : business.id === 'taxi' ? 0x897b50 : business.id === 'courier' ? 0x557d77 : 0x7e6c54,
          `city-business-${business.id}`);
      } else {
        add('office', -10, -14, 28, 24, 17, 'VESPER GENERAL', 0x91a395, 'city-vesper-general');
      }
      const premises = result.slice(firstFootprint);
      for (const obstacle of premises) authoredSiteFootprintIds.add(obstacle.id);
      const desk = business?.desk ?? VESPER_HOSPITAL.position, southStreet = block.z + 40;
      // These reservations cover the real desk/crew/stock props, parked fleet
      // and its straight exit to the southern street, plus a separate foot path.
      const access: LotArea[] = business ? [
        { x: desk.x - 1, z: desk.z - 1, width: 16, depth: 11 },
        { x: business.bay.x, z: business.bay.z, width: 7, depth: 10 },
        { x: business.bay.x, z: (business.bay.z + southStreet) / 2, width: 7, depth: southStreet - business.bay.z + 3 },
        { x: desk.x, z: (desk.z + southStreet) / 2, width: 8, depth: southStreet - desk.z + 3 },
      ] : [
        { x: desk.x, z: desk.z, width: 16, depth: 12 },
        { x: desk.x, z: (desk.z + southStreet) / 2, width: 12, depth: southStreet - desk.z + 3 },
        // The hospital's east apron and separate street entrance must remain clear.
        { x: HELIPADS[0].x, z: HELIPADS[0].z, width: 23, depth: 23 },
        { x: HELIPADS[0].x, z: (HELIPADS[0].z + southStreet) / 2, width: 8, depth: southStreet - HELIPADS[0].z + 3 },
      ];
      for (const obstacle of originalFootprints) {
        const retained = isNeighborhoodBuilding(obstacle)
          && !premises.some(site => lotAreasOverlap(obstacle, site, 2)
            || !!obstacle.court && lotAreasOverlap(obstacle.court, site, .5))
          && !access.some(area => lotAreasOverlap(obstacle, area, .5));
        if (retained) result.push(obstacle);
        else replacedLotFootprints.push(obstacle);
      }
    }
    if (heliport) {
      // Preserve the replaced addresses for deterministic neighboring facades,
      // then reserve one working waterfront parcel for offshore air services.
      replacedLotFootprints.push(...result.splice(firstFootprint));
      generatingOriginalLot = false;
      add('warehouse', -2, -19, 44, 16, 7.4, 'BREAKWATER AIR SERVICES', 0x647d76, 'city-breakwater-air-hangar');
      add('office', 23, -6, 8, 12, 3.8, 'OPERATIONS', 0xc0ad88, 'city-breakwater-air-office');
      add('utility', 23, 18, 5.6, 6.5, 2.1, undefined, 0x8d8c76, 'heliport-fuel-cabinet');
      for (const side of [-1, 1]) add('fence', side * 28, 10, .22, 36, 1.8, undefined, 0x687973, `heliport-fence-${side}`);
      for (const obstacle of result.slice(firstFootprint)) authoredSiteFootprintIds.add(obstacle.id);
    }
  }
  return result;
}

type AddFootprint = (kind: Collider['kind'], dx: number, dz: number, width: number, depth: number, height: number, sign?: string, color?: number, id?: string) => void;

function buildLandmark(site: CityLandmark, add: AddFootprint): void {
  const title = site.name.toUpperCase();
  const building = (kind: Collider['kind'], width: number, depth: number, height: number, z = -10, color?: number) => add(kind, 0, z, width, depth, height, title, color, `city-${site.id}`);
  switch (site.site) {
    case 'union-hall': case 'private-studio': {
      const hall=site.site==='union-hall', center=hall?2:21, half=hall?11:8;
      building(hall?'warehouse':'office',hall?42:31,16,hall?8:10,center-19,hall?0x875747:0x555768);
      // A cutaway annex has a real opening, continuous side walls and a clear sightline from the pavement.
      for (const side of [-1,1]) {
        add('wall',side*half,center,0.65,20,2.5,undefined,hall?0x956a55:0x5b586a);
        add('wall',side*(half+2)/2,center+10,half-2,0.65,1.35,undefined,hall?0x956a55:0x5b586a);
      }
      add('wall',0,center-10,half*2,0.65,2.5,undefined,hall?0x956a55:0x5b586a);
      for(const [i,f] of (hall?HALL_FURNITURE:STUDIO_FURNITURE).entries()){
        add('wall',f.x,center+f.z,f.width,f.depth,f.height,undefined,undefined,'act-furniture-'+site.id+'-'+i);
      }
      break;
    }
    case 'memorial':
      add('monument', 0, -9, 9, 7, 5, undefined, 0x859087, `city-${site.id}`);
      for (const dx of [-18, 18]) { add('wall', dx, -17, 17, 1.2, 2.2, undefined, 0x6f7971); add('tree', dx * 1.35, 9, 2, 2, 5); }
      break;
    case 'park':
      add('monument', 0, -10, 12, 12, 2.2, undefined, 0xb2b39b, `city-${site.id}`);
      for (const dx of [-23, 23]) for (const dz of [-22, 15]) add('tree', dx, dz, 2, 2, 7);
      for (const dx of [-23, 23]) add('planter', dx, -3, 9, 8, .75);
      break;
    case 'market': case 'night-market':
      building('rowhouse', 20, 12, 8, -23, site.site === 'market' ? 0x80634d : 0x70525f);
      for (const dx of [-22, 22]) for (const dz of [-17, 1, 19]) add('stall', dx, dz, 10, 9, 3.4, undefined, site.site === 'market' ? 0xb39057 : 0xb776a1);
      break;
    case 'housing':
      building('rowhouse', 28, 12, 18, -23);
      for (const dx of [-22, 22]) add('rowhouse', dx, -2, 14, 44, 16);
      add('dumpster', -23, 26, 4, 3, 1.8);
      break;
    case 'terminal':
      building('office', 50, 24, 9, -14, 0x72847c);
      add('office', -23, 14, 10, 10, 4.5, undefined, 0x9a9279);
      add('planter', 24, 17, 7, 5, 1);
      break;
    case 'shipyard': case 'freight':
      building('warehouse', 49, 26, 12, -15);
      add('container', -24, 13, 9, site.site === 'freight' ? 18 : 20, 3.6);
      add('container', 24, 13, 9, site.site === 'freight' ? 18 : 20, 4.8);
      break;
    case 'scrapyard':
      building('warehouse', 34, 18, 8, -20);
      for (const dx of [-23, 23]) for (const dz of [0, 20]) add('utility', dx, dz, 9, 8, 3);
      add('tank', 22, -22, 9, 9, 10, undefined, 0x7c8173);
      break;
    case 'garage':
      building('garage', 52, 28, 9, -14, 0x617d6a);
      for (const dx of [-24, 24]) add('utility', dx, 18, 7, 6, 2);
      break;
    case 'clinic':
      building('office', 44, 30, 13, -10, 0x8e9b89);
      add('office', -25, 13, 8, 12, 5.5, undefined, 0x798e80);
      add('planter', 25, 17, 6, 5, .8);
      break;
    case 'civic': building('office', 48, 36, 23, -8, 0x9a9b89); break;
    case 'archive':
      building('office', 52, 33, 19, -10, 0x7c8c84);
      // M05: the unfinished flyover crosses the front lot. Only its pillars reach the ground.
      ARCHIVE_OVERPASS.pillars.forEach((x, i) => add('cover', x - site.block.x, ARCHIVE_OVERPASS.z - site.block.z,
        ARCHIVE_OVERPASS.pillarSize, ARCHIVE_OVERPASS.pillarSize, ARCHIVE_OVERPASS.clearance, undefined, 0x7b8079, OVERPASS_PILLAR_PREFIX + i));
      break;
    case 'radio': building('office', 42, 28, 14, -13, 0x6f8279); add('garage', -24, 12, 9, 14, 5); break;
    case 'headquarters': building('office', 42, 42, 32, -7, 0xb1ab94); break;
    case 'title-office': building('office', 48, 32, 20, -11, 0xa5ad98); break;
    case 'theater': building('club', 52, 38, 18, -7, 0x695367); break;
    case 'arcade':
      building('club', 50, 29, 12, -13, 0x506474);
      for (const dx of [-24, 24]) add('stall', dx, 16, 8, 8, 3.3);
      add('cover', BLUE_HOUR_BUSKER.x - 1.25, BLUE_HOUR_BUSKER.z - .75, 1.08, .70, .94, undefined, undefined, 'busker-amp');
      add('cover', BLUE_HOUR_BUSKER.x + .85, BLUE_HOUR_BUSKER.z + 1.65, 1.75, .78, .42, undefined, undefined, 'busker-case');
      break;
  }
}
export interface WorldDefinition {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: { vertical: number[]; horizontal: number[]; width: number };
  obstacles: Collider[];
  streetFixtures?: boolean;
  locations: Record<'yard' | 'starter' | 'target' | 'repair' | 'sideJob' | 'sideDrop', WorldPoint>;
}

export const WORLD: WorldDefinition = {
  bounds: { ...CITY_BOUNDS },
  roads: CITY_ROADS,
  streetFixtures: true,
  locations: {
    yard: { x: -43, z: 44 }, starter: { x: -80, z: 92 },
    target: { x: 265, z: -580 }, repair: { x: -43, z: 44 },
    sideJob: { x: 105, z: 76 }, sideDrop: { x: -107, z: -77 },
  },
  obstacles: [
    ...POWER_GRID_OBSTACLES,
    { id: 'rook-venn', kind: 'garage', x: -44, z: 19, width: 38, depth: 15, height: 7, color: 0x45564b, accent: 0xe0b261, sign: 'ROOK & VENN' },
    { id: 'yard-office', kind: 'office', x: -16, z: 22, width: 9, depth: 19, height: 5, color: 0x655345, accent: 0xc2a06a },
    { id: 'yard-fence-south', kind: 'fence', x: -43, z: 69, width: 62, depth: 0.6, height: 1.7 },
    { id: 'yard-fence-east', kind: 'fence', x: -11, z: 49, width: 0.6, depth: 39, height: 1.7 },
    { id: 'yard-fence-west', kind: 'fence', x: -71, z: 63, width: 0.6, depth: 12, height: 1.7 },
    { id: 'yard-pallets', kind: 'utility', x: -19, z: 62, width: 7, depth: 6, height: 2.1, color: 0x7b6549 },
    { id: 'mercer', kind: 'diner', x: 43, z: 27, width: 36, depth: 22, height: 6.5, color: 0xa7b3a1, accent: 0xe4a45d, sign: 'MERCER DINER' },
    { id: 'mercer-storage', kind: 'warehouse', x: 47, z: 61, width: 45, depth: 14, height: 8.5, color: 0x6b453a, accent: 0x9b6e50, sign: 'COLD STORAGE' },
    { id: 'union', kind: 'warehouse', x: -47, z: -43, width: 45, depth: 45, height: 13, color: 0x6c4b3c, accent: 0xe7b767, sign: 'BREAKWATER' },
    { id: 'union-annex', kind: 'office', x: -15, z: -29, width: 9, depth: 28, height: 9, color: 0x5c6357, accent: 0xb3c1a4 },
    { id: 'union-container', kind: 'container', x: -16, z: -59, width: 8, depth: 17, height: 3.4, color: 0x8e5935 },
    { id: 'saint-electric', kind: 'club', x: 26, z: -25, width: 29, depth: 25, height: 12, color: 0x3d4658, accent: 0xd78cb0, sign: 'SAINT ELECTRIC' },
    { id: 'blackglass-motel', kind: 'rowhouse', x: 46, z: -65, width: 48, depth: 12, height: 11, color: 0x4a565c, accent: 0x88c6bf, sign: 'VACANCY' },
    { id: 'blue-hour', kind: 'rowhouse', x: 61, z: -21, width: 18, depth: 23, height: 8, color: 0x61434b, accent: 0x9bbfb9, sign: 'BLUE HOUR' },
    { id: 'bell-auto', kind: 'garage', x: -111, z: 33, width: 31, depth: 46, height: 7.5, color: 0x536e66, accent: 0xf2bc6d, sign: 'BELL AUTO' },
    { id: 'west-tenements', kind: 'rowhouse', x: -111, z: -38, width: 30, depth: 53, height: 15, color: 0x74534a, accent: 0xd2aa78 },
    { id: 'northwest-cold-store', kind: 'warehouse', x: -111, z: -109, width: 31, depth: 30, height: 13, color: 0x515c5b, accent: 0x90aaa3 },
    { id: 'north-depot', kind: 'warehouse', x: -43, z: -112, width: 56, depth: 22, height: 13, color: 0x6a6658, accent: 0xdca66e, sign: 'BREAKWATER FREIGHT' },
    { id: 'freight-pallets', kind: 'utility', x: -65, z: -96, width: 7, depth: 6, height: 2.1, color: 0x8b7655 },
    { id: 'north-hotel', kind: 'rowhouse', x: 42, z: -110, width: 55, depth: 28, height: 16, color: 0x65574e, accent: 0xddc299, sign: 'HARBOR HOTEL' },
    { id: 'northeast-power', kind: 'warehouse', x: 111, z: -110, width: 30, depth: 29, height: 11, color: 0x626b65, accent: 0x9db4a6 },
    { id: 'east-theatre', kind: 'club', x: 112, z: -41, width: 31, depth: 55, height: 14, color: 0x50444e, accent: 0x97cfc6, sign: 'THE PALACE' },
    { id: 'east-fishmarket', kind: 'warehouse', x: 111, z: 32, width: 29, depth: 42, height: 9, color: 0x65716a, accent: 0xbfb998, sign: 'FISH MARKET' },
    { id: 'east-receiving-crate', kind: 'container', x: 124, z: 60, width: 5, depth: 4, height: 2.8, color: 0x87613f },
    { id: 'dock-office', kind: 'office', x: -109, z: 101, width: 29, depth: 15, height: 5, color: 0x5d766f, accent: 0xc5ab6d, sign: 'HARBOR MASTER' },
    { id: 'dock-container-a', kind: 'container', x: -49, z: 101, width: 27, depth: 9, height: 5.4, color: 0x99613e },
    { id: 'dock-container-b', kind: 'container', x: -18, z: 104, width: 16, depth: 9, height: 3, color: 0x516f65 },
    { id: 'dock-container-c', kind: 'container', x: 36, z: 103, width: 34, depth: 10, height: 5.3, color: 0x506b71 },
    { id: 'dock-container-d', kind: 'container', x: 66, z: 103, width: 15, depth: 9, height: 3, color: 0x7d7548 },
    { id: 'dock-container-e', kind: 'container', x: 118, z: 102, width: 16, depth: 10, height: 4, color: 0x78513f },
    // East Quay: a distinct service district connected by all three existing cross streets.
    { id: 'crown-administration', kind: 'office', x: 201, z: -44, width: 52, depth: 42, height: 14, color: 0x85908a, accent: 0xd7bbb0, sign: 'CROWN PROPERTY' },
    { id: 'crown-depot', kind: 'warehouse', x: 200, z: -112, width: 54, depth: 24, height: 12, color: 0x5b6d72, accent: 0xd5aa74, sign: 'QUAY SERVICE DEPOT' },
    { id: 'east-electric', kind: 'warehouse', x: 271, z: -42, width: 28, depth: 56, height: 10, color: 0x606c70, accent: 0xc8c2a2, sign: 'QUAY ELECTRIC' },
    { id: 'east-warehousing', kind: 'warehouse', x: 271, z: 36, width: 28, depth: 52, height: 9, color: 0x6e6d5a, accent: 0xd4ab6e, sign: 'BRINE & SONS' },
    { id: 'east-dormitory', kind: 'rowhouse', x: 271, z: -112, width: 28, depth: 24, height: 14, color: 0x687571, accent: 0xb7c6a4 },
    { id: 'east-quay-container-a', kind: 'container', x: 190, z: 103, width: 36, depth: 10, height: 4.7, color: 0x57746e },
    { id: 'east-quay-container-b', kind: 'container', x: 264, z: 103, width: 38, depth: 10, height: 5.2, color: 0x926347 },
    // Low perimeter panels block movement but remain below the guard sight line.
    { id: 'crown-yard-north', kind: 'fence', x: 201.5, z: 11, width: 61, depth: .65, height: 1.4 },
    { id: 'crown-yard-east', kind: 'fence', x: 232, z: 40, width: .65, depth: 58, height: 1.4 },
    { id: 'crown-yard-west-north', kind: 'fence', x: 171, z: 17.5, width: .65, depth: 13, height: 1.4 },
    { id: 'crown-yard-west-south', kind: 'fence', x: 171, z: 53.5, width: .65, depth: 31, height: 1.4 },
    { id: 'crown-yard-south-west', kind: 'fence', x: 192, z: 69, width: 42, depth: .65, height: 1.4 },
    { id: 'crown-yard-south-east', kind: 'fence', x: 224, z: 69, width: 16, depth: .65, height: 1.4 },
    // These three stacks create actual blocked sight lines and two walkable approaches.
    { id: 'crown-cover-north', kind: 'container', x: 187, z: 23, width: 15, depth: 7, height: 3.2, color: 0x677d7b },
    { id: 'crown-cover-middle', kind: 'container', x: 193, z: 48, width: 13, depth: 8, height: 3.2, color: 0x8a6e4f },
    { id: 'crown-cover-south', kind: 'container', x: 219, z: 59, width: 17, depth: 6, height: 3.4, color: 0x596d7c },
    // Open-roof worker shelter. West and south openings are physically usable.
    { id: 'worker-shelter-north', kind: 'wall', x: 217, z: 18, width: 24, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-east', kind: 'wall', x: 229, z: 30, width: 1, depth: 24, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-west', kind: 'wall', x: 205, z: 26, width: 1, depth: 16, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-south-west', kind: 'wall', x: 210, z: 42, width: 10, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-south-east', kind: 'wall', x: 224, z: 42, width: 10, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-bench', kind: 'cover', x: 224, z: 22, width: 6, depth: 2, height: 1.0, color: 0x7b6850 },
    { id: 'worker-shelter-lockers', kind: 'cover', x: 227.5, z: 29, width: 1.1, depth: 5, height: 2.2, color: 0x607a72 },
    ...cityExpansion(),
    ...INDUSTRIAL_OBSTACLES,
    // These fixtures have authored aviation art; their physical footprints
    // must still stop people, vehicle hulls and spinning rotors.
    ...HELIPADS.flatMap(pad => {
      const x = pad.x + pad.radius + 1.6, z = pad.z - pad.radius - 1.3;
      return [
        { id: `helipad-fixture-${pad.id}-windsock`, kind: 'street-detail' as const, x, z, width: .13, depth: .13, height: 5.8 },
        { id: `helipad-fixture-${pad.id}-base`, kind: 'street-detail' as const, x, z, width: .7, depth: .7, height: .46 },
      ];
    }),
    { id: 'helipad-fixture-transfer-sign', kind: 'street-detail', x: -272.7, z: -485.3, width: 3.8, depth: .4, height: 1.9 },
    { id: 'helipad-fixture-transfer-cap', kind: 'street-detail', x: -272.7, z: -485.3, width: 1.8, depth: .35, height: 2.185 },
    // Track-end buffer stops use matching custom railway art. There is no solid
    // rail or crossing collider in any public carriageway or pedestrian crossing.
    ...RAILWAY_TERMINALS.map(stop => ({ id: stop.id, kind: 'cover' as const, x: stop.x, z: stop.z,
      width: stop.axis === 'x' ? 1.28 : 4.2, depth: stop.axis === 'x' ? 4.2 : 1.28, height: 1.11, color: 0x8d6e4c })),
  ],
};

// The shared spatial index can safely cache this authored world. Tests and
// editor experiments that need mutations should use structuredClone(WORLD).
export const CITY_DRESSING = createCityDressing(CITY_BLOCKS, WORLD.obstacles, WORLD.roads)
  .filter(piece => !inHelipadClearance(piece.x, piece.z, piece.width, piece.depth)
    && !inLotteryRetailerClearance(piece.x, piece.z, piece.width, piece.depth));
WORLD.obstacles.push(...CITY_DRESSING);
// BAYLINK only occupies its actual pavement supports and station access. The
// viaduct remains overhead: traffic and walking routes stay open underneath.
WORLD.obstacles.push(...transitColliders(WORLD.obstacles).map(body => ({ ...body, kind: 'street-detail' as const })));
Object.freeze(CITY_DRESSING);
const originalBuildingSites = [
  ...WORLD.obstacles.filter(obstacle => !authoredSiteFootprintIds.has(obstacle.id)),
  ...replacedLotFootprints,
];
const buildingForms = assignBuildingForms(originalBuildingSites);
const buildingLayouts = assignBuildingLayouts(originalBuildingSites, buildingForms);
for (const obstacle of WORLD.obstacles) {
  const form = buildingForms.get(obstacle.id);
  if (form) {
    obstacle.buildingForm = form;
    obstacle.buildingLayout = buildingLayouts.get(obstacle.id);
  }
  Object.freeze(obstacle);
}
Object.freeze(WORLD.obstacles);
Object.freeze(WORLD.bounds);
Object.freeze(WORLD.roads.vertical);
Object.freeze(WORLD.roads.horizontal);
Object.freeze(WORLD.roads);
for (const location of Object.values(WORLD.locations)) Object.freeze(location);
Object.freeze(WORLD.locations);
Object.freeze(WORLD);
