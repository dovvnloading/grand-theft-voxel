import type { Collider, Vec2 } from './core/types';

/** Coordinates are on the existing Crown service apron. Both marked lanes feed its west gate. */
export const YARD = {
  truck: { id: 'm11-crown-box', model: 'union-box', x: 222, z: 49, heading: -Math.PI / 2 },
  lift: { id: 'm11-quay-lift', model: 'quay-forklift', x: 197.8, z: 37.4, heading: -Math.PI / 2 },
  van: { id: 'm11-crew-van', model: 'ferry-connector', x: 222, z: 65, heading: -Math.PI / 2 },
  pallet: { x: 190.25, z: 37.4, heading: -Math.PI / 2, width: 3.15, length: 1.54 },
  cradle: { x: 214, z: 37.4 },
  overflow: { x: 219, z: 32.7 },
  stop: { x: 210.2, z: 49 },
  exit: { x: 167, z: 31 },
  forkReach: 1.88,
  tineHalfSpacing: .51,
  tineWidth: .30,
  maxLift: 1.42,
} as const;

// Truck-width opening between the two stacks. The third rail closes the back of
// the north stack. The narrow M03 pedestrian exit is chained during loading.
export const YARD_RAILS: readonly Collider[] = [
  { id: 'm11-north-rack', x: YARD.pallet.x, z: 15.25, width: 1.5, depth: 8.5, height: 1.35 },
  { id: 'm11-lane-head', x: YARD.pallet.x, z: 30.5, width: 1.55, depth: 8, height: 1.05 },
  { id: 'm11-lane-foot', x: YARD.pallet.x, z: 42.15, width: 1.55, depth: 3.7, height: 1.05 },
  { id: 'm11-service-rail', x: 214.5, z: 69, width: 3.2, depth: .55, height: 1.05 },
];

export const WIDE_LINE: readonly Vec2[] = [
  { x: 219, z: 49.6 }, { x: 212, z: 49.6 }, { x: 207.6, z: 51.2 },
  { x: 204.8, z: 55.7 }, { x: 202.3, z: 59.4 }, { x: 197.4, z: 61 },
  { x: 187.3, z: 61 }, { x: 182, z: 59.3 }, { x: 179, z: 55 },
  { x: 178.4, z: 39 }, { x: 177, z: 35 }, { x: 173.8, z: 32 }, YARD.exit,
];

export const SHORT_LINE: readonly Vec2[] = [
  { x: 219, z: 48.4 }, { x: 211.5, z: 48.4 }, { x: 207.2, z: 47.2 },
  { x: 203.3, z: 44 }, { x: 201, z: 40 }, { x: 197.6, z: 37.4 },
  YARD.pallet, { x: 183.5, z: 37.4 }, { x: 179.7, z: 36.3 }, { x: 174, z: 31.5 }, YARD.exit,
];

export const YARD_LINES = {
  intro: [
    { speaker: 'MARA', text: 'That’s our truck. I can swing wide round the rust stack.' },
    { speaker: 'KIAN', text: 'See the blue cut? One pallet. Give me the forks and I’ll open it.' },
  ],
  call: [{ speaker: 'KIAN', text: 'I see it. Hold there or take the long way.' }],
  clear: [{ speaker: 'KIAN', text: 'Clear on my side. Bring her through.' }],
  wide: [{ speaker: 'MARA', text: 'Whole yard to turn in. I’ll take it.' }],
  short: [{ speaker: 'MARA', text: 'That’ll do, Kian. We’re through.' }],
} as const;
