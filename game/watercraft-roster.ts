import type { VehicleDefinition } from './vehicle-types';

/** Boat handling is independent of road tires. Hulls stay out of every street pool. */
export type WatercraftHull = 'jet-ski' | 'runabout' | 'fishing' | 'cruiser' | 'tug' | 'rescue' | 'police';
export interface WatercraftProfile {
  hull: WatercraftHull;
  engine: 'jet' | 'outboard' | 'inboard' | 'diesel';
  /** Required water under the keel, in metres. */
  draft: number;
  /** Longitudinal and lateral damping rates; rudder scales heading response. */
  waterDrag: number; lateralDrag: number; rudder: number; reverseThrust: number;
  /** Wave response and foam footprint, independent of road suspension. */
  buoyancy: number; wakeWidth: number; boardingReach: number;
  /** Speed at which the bow settles onto a planing hull. Zero denotes displacement hulls. */
  planeSpeed: number;
  /** Freeboard from the waterline to the usable deck. */
  deckHeight: number;
  /** The helm's world-scale local position, facing -Z. */
  helm: readonly [number, number, number];
  label: string;
}
interface VesselSpec {
  id: string; name: string; hull: WatercraftHull; engine: WatercraftProfile['engine']; color: number; accent: number;
  width: number; length: number; height: number; speed: number; acceleration: number;
  turn: number; mass: number; seats: number; draft: number; grip: number;
  drag: number; reverse: number; plane: number; deck: number; wake: number; helm: readonly [number, number, number];
  resistance: number; label: string;
}
const vessels: readonly VesselSpec[] = [
  { id: 'needle-jetski', name: 'Needle 90 · Jet Ski', hull: 'jet-ski', engine: 'jet', color: 0x1e8d95, accent: 0xe9db9b,
    width: 1.24, length: 3.2, height: 1.37, speed: 32, acceleration: 10.5, turn: 1.82, mass: .44, seats: 2,
    draft: .28, grip: 4.6, drag: .28, reverse: .48, plane: 8, deck: .33, wake: 1.1, helm: [0, .56, .04], resistance: .78, label: 'PERSONAL WATERCRAFT' },
  { id: 'mako-runabout', name: 'Mako 24 · Speedboat', hull: 'runabout', engine: 'inboard', color: 0xc15b40, accent: 0xf3e8cf,
    width: 2.72, length: 7.25, height: 1.75, speed: 38, acceleration: 8.1, turn: 1.19, mass: 1.7, seats: 4,
    draft: .55, grip: 2.8, drag: .22, reverse: .40, plane: 10, deck: .62, wake: 2.5, helm: [.58, .87, -.47], resistance: 1.12, label: 'SPORT RUNABOUT' },
  { id: 'pelican-skiff', name: 'Pelican 18 · Fishing Skiff', hull: 'fishing', engine: 'outboard', color: 0xaebcab, accent: 0x315c63,
    width: 2.34, length: 5.8, height: 1.72, speed: 21, acceleration: 5.1, turn: 1.05, mass: 1.4, seats: 3,
    draft: .43, grip: 3.5, drag: .33, reverse: .48, plane: 9, deck: .54, wake: 1.9, helm: [0, .66, .26], resistance: 1.2, label: 'FISHING SKIFF' },
  { id: 'skipper-cruiser', name: 'Skipper 28 · Cabin Cruiser', hull: 'cruiser', engine: 'inboard', color: 0xeadfbe, accent: 0x406d7a,
    width: 3.16, length: 8.8, height: 3.12, speed: 24, acceleration: 4.6, turn: .78, mass: 3.8, seats: 6,
    draft: .82, grip: 2.6, drag: .27, reverse: .36, plane: 12, deck: .80, wake: 3.0, helm: [.65, 1.10, -.13], resistance: 1.6, label: 'CABIN CRUISER' },
  { id: 'breakwater-tug', name: 'Breakwater 32 · Workboat', hull: 'tug', engine: 'diesel', color: 0x305954, accent: 0xd9b060,
    width: 3.72, length: 9.7, height: 4.1, speed: 14, acceleration: 3.4, turn: .63, mass: 7.4, seats: 2,
    draft: 1.22, grip: 3.1, drag: .42, reverse: .60, plane: 0, deck: .93, wake: 3.5, helm: [0, 2.18, -1.04], resistance: 2.5, label: 'HARBOR WORKBOAT' },
  { id: 'beacon-rescue', name: 'Beacon 26 · Rescue RIB', hull: 'rescue', engine: 'outboard', color: 0xdb6942, accent: 0x293e46,
    width: 2.85, length: 7.5, height: 2.5, speed: 31, acceleration: 7.3, turn: 1.28, mass: 2.0, seats: 5,
    draft: .48, grip: 3.6, drag: .27, reverse: .46, plane: 9, deck: .55, wake: 2.6, helm: [0, .78, -.14], resistance: 1.5, label: 'RESCUE INFLATABLE' },
  { id: 'vesper-police-boat', name: 'Vesper Marine · Interceptor', hull: 'police', engine: 'outboard', color: 0x213d50, accent: 0xe6eadf,
    width: 3.06, length: 8.4, height: 2.9, speed: 36, acceleration: 8.0, turn: 1.22, mass: 2.8, seats: 4,
    draft: .64, grip: 3.4, drag: .24, reverse: .45, plane: 10, deck: .67, wake: 2.8, helm: [.57, 1.06, -.24], resistance: 1.85, label: 'MARINE POLICE' },
];
const profiles = new Map<string, WatercraftProfile>(vessels.map(vessel => [vessel.id, Object.freeze({
  hull: vessel.hull, engine: vessel.engine, draft: vessel.draft, waterDrag: vessel.drag, lateralDrag: vessel.grip,
  rudder: vessel.turn, reverseThrust: vessel.reverse, buoyancy: vessel.hull === 'jet-ski' ? 1.3 : vessel.hull === 'tug' ? .44 : .8,
  boardingReach: vessel.hull === 'jet-ski' ? 2.2 : 3.1, planeSpeed: vessel.plane, deckHeight: vessel.deck,
  wakeWidth: vessel.wake, helm: Object.freeze(vessel.helm), label: vessel.label,
})]));
export function watercraftProfile(modelId: string | undefined): WatercraftProfile | undefined { return modelId ? profiles.get(modelId) : undefined; }
export function isWatercraftModel(modelId: string | undefined): boolean { return !!modelId && profiles.has(modelId); }

/** A dedicated marine catalogue: dispatch and ambient water traffic select explicitly. */
export const WATERCRAFT_ROSTER: readonly VehicleDefinition[] = vessels.map(vessel => {
  const police = vessel.hull === 'police', rescue = vessel.hull === 'rescue';
  return {
    id: vessel.id, name: vessel.name, kind: police ? 'patrol' : vessel.hull === 'jet-ski' ? 'compact' : 'van',
    category: 'marine', seats: vessel.seats, damageResistance: vessel.resistance,
    spec: { name: vessel.name, color: vessel.color, width: vessel.width, length: vessel.length,
      acceleration: vessel.acceleration, topSpeed: vessel.speed, reverseSpeed: vessel.hull === 'jet-ski' ? 5 : 6,
      grip: vessel.grip, turnRate: vessel.turn, brakeForce: vessel.hull === 'jet-ski' ? 6 : 3.9, mass: vessel.mass },
    visual: { body: 'watercraft', height: vessel.height, accent: vessel.accent,
      livery: police ? 'police' : rescue ? 'medical' : 'none', variant: vessels.indexOf(vessel), roof: 'plain',
      axles: 2, lightbar: police ? 'red-blue' : rescue ? 'amber' : 'none' },
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: [police ? 'marine-police' : 'marina', 'watercraft'] },
  };
});
