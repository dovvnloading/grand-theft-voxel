/** M05's meeting place. An unfinished Municipal Core flyover crosses the Dispatch Archive's
 * front lot. The world and the renderer share these numbers: the pillars are colliders, and
 * the deck is overhead scenery that vehicles and people pass beneath. */
export const ARCHIVE_OVERPASS = {
  /** Deck centre, world metres. The archive block is centred on (-360, -440). */
  x: -360, z: -425,
  /** The deck stops short of both streets: the city ran out of money before the ramps. */
  length: 60, width: 9,
  /** Underside height and slab depth. */
  clearance: 7.2, slab: 1.3,
  /** Pillar centres along the deck's spine. */
  pillars: [-383, -368.5, -351.5, -337] as const,
  pillarSize: 1.7,
} as const;

export const OVERPASS_PILLAR_PREFIX = 'archive-overpass-pillar-';

/** True where the deck or the shadow it throws toward the archive hides the ground from the street camera. */
export function besideOverpass(x: number, z: number): boolean {
  const o = ARCHIVE_OVERPASS;
  return Math.abs(x - o.x) < o.length / 2 + 3 && z < o.z + o.width / 2 + .6 && z > o.z - o.width / 2 - 9.5;
}
