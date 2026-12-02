import type { Vec2, VehicleSnapshot, VehicleSpec } from './core/types';
import type { WeaponId as StreetWeapon } from './arsenal';
import type { FirearmId } from './weapon-catalog';

export type CabinetItem = StreetWeapon | FirearmId;
export type HomeRoom = 'flat' | 'garage';
export interface SafehouseState {
  stage: 'waiting' | 'keys' | 'directions' | 'home';
  inside: (Vec2 & { room: HomeRoom }) | null;
  garage: VehicleSnapshot | null;
  stowed: CabinetItem[];
}

export const freshSafehouse = (): SafehouseState => ({ stage: 'waiting', inside: null, garage: null, stowed: [] });
export const HOME = {
  keys: { x: -120, z: 8.6 }, door: { x: -102, z: -10 }, bay: { x: -118, z: -7.6 },
  flatDoor: { x: 1, z: 4.6 }, flatStairs: { x: 7.35, z: 1.8 },
  cabinet: { x: 4.6, z: -3.35 }, bedside: { x: -4.25, z: -2 },
  garageStairs: { x: 4.5, z: -3.4 }, garageDoor: { x: 0, z: 4.5 }, driverDoor: { x: -2, z: .6 },
} as const;
/** A working car leaving this bay keeps even its last fraction of condition on Continue. */
export function atOpenHomeBay(home: SafehouseState, car: Vec2): boolean {
  return home.stage === 'home' && !home.garage && Math.hypot(car.x-HOME.bay.x, car.z-HOME.bay.z) <= 10;
}
const tessLines = [
  "Mara, it's Tess. Denny told me what was in the car. Listen. I wouldn't sleep at your place tonight.",
  "There's a coffee tin by the back shutter at Bell Auto. Two keys in it.",
  "The flat's across the street, number four. Brass key's for the door. Little one's for the garage underneath.",
  "There's a steel cabinet by the kitchen if you need to put anything away.",
  "I put clean sheets on. Get some sleep.",
];
export const HOME_CALL = [{ speaker: 'INCOMING CALL', text: '[Phone rings]' }, ...tessLines.map(text => ({ speaker: 'TESS BELL / PHONE', text }))];
export const hasHomeKeys = (home: SafehouseState) => home.stage === 'directions' || home.stage === 'home';

/** Room coordinates are local to each floor. The street entrance remains Mara's map position. */
export const ROOM_BOUNDS = { flat: { x: 7.7, z: 4.85 }, garage: { x: 5.15, z: 4.85 } };
type Furniture = { x: number; z: number; w: number; d: number };
export const FURNITURE = {
  bed: { x: -6, z: -2.85, w: 2.6, d: 3.8 },
  bedside: { x: -4.14, z: -4.25, w: .9, d: .9 },
  sofa: { x: -4.65, z: 2.5, w: 3.8, d: 1.4 },
  table: { x: -3.75, z: .62, w: 1.8, d: .75 },
  counter: { x: 1.35, z: -4.49, w: 4.8, d: .95 },
  fridge: { x: -.75, z: -3.42, w: 1.04, d: 1.08 },
  cabinet: { x: 4.65, z: -4.48, w: 1.45, d: .82 },
  partition: { x: -2.8, z: -3.66, w: .18, d: 2.8 },
  dining: { x: 2.70, z: .2, w: 1.82, d: 2.12 },
  radio: { x: 5.96, z: -3.9, w: 1.12, d: .65 },
  belongings: { x: 5.06, z: 4.49, w: 2.23, d: .88 },
  television: { x: -7.10, z: .08, w: 1.40, d: 1.15 },
  trolley: { x: 4.44, z: .40, w: 1.56, d: .90 },
  jack: { x: 3.78, z: 2.26, w: .65, d: 1.32 },
  tires: { x: -4.18, z: 2.85, w: 1.16, d: 1.18 },
  bench: { x: -2.5, z: -4.55, w: 4.35, d: 1.12 },
  shelves: { x: -4.75, z: .1, w: .8, d: 2.9 },
} satisfies Record<string, Furniture>;
/** Long wheelbases clear the back bench on its right. The paint marks center ordinary cars. */
export function garageParkingX(spec: Pick<VehicleSpec,'width'|'length'>): number {
  const bench=FURNITURE.bench;
  if (-spec.length/2 > bench.z+bench.d/2+.08) return 0;
  return bench.x+bench.w/2+.11+spec.width/2;
}
export const ROOM_SOLIDS: Record<HomeRoom, Furniture[]> = {
  flat: [FURNITURE.bed, FURNITURE.bedside, FURNITURE.sofa, FURNITURE.table, FURNITURE.counter, FURNITURE.fridge, FURNITURE.cabinet, FURNITURE.partition, FURNITURE.dining, FURNITURE.radio, FURNITURE.television, FURNITURE.belongings],
  garage: [FURNITURE.bench, FURNITURE.shelves, FURNITURE.tires, FURNITURE.trolley, FURNITURE.jack],
};
