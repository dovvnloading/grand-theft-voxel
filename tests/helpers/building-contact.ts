import { Box3, Vector3 } from 'three';
import type { CityBox } from '../../game/render/district-architecture';

type Part = Parameters<CityBox>;
const tolerance = .065;
const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];

function hull([, x, y, z, w, h, d, , yaw = 0, , profile]: Part) {
  const [widthScale, depthScale, xOffset, zOffset, cut] = profile ?? [1, 1, 0, 0];
  // Match the normalized signed bytes used by the production vertex shader.
  const sx = Math.round(widthScale * 127) / 127, sz = Math.round(depthScale * 127) / 127;
  const ox = Math.round(xOffset * 254) / 254, oz = Math.round(zOffset * 254) / 254;
  const points: Vector3[] = [];
  for (const level of [0, 1]) for (const v of [-.5, .5]) for (const u of [-.5, .5]) {
    const clipped = cut === 'front' || cut === 'back';
    const t = clipped ? .5 + (cut === 'front' ? v : -v) : level;
    const uBase = cut === 'sector' ? u * (v + .5) : u;
    const px = w * (uBase * (1 + t * (sx - 1)) + t * ox);
    const py = h * (cut === 'rafter' ? (level - .5) * sz + v * 2 * oz : level - .5);
    const pz = d * (cut === 'strut' ? v * sz + (level - .5) * 2 * oz : clipped || cut === 'rafter' ? v : v * (1 + t * (sz - 1)) + t * oz);
    points.push(new Vector3(x + Math.cos(yaw) * px + Math.sin(yaw) * pz, y + py,
      z - Math.sin(yaw) * px + Math.cos(yaw) * pz));
  }
  const edges: Vector3[] = [], normals: Vector3[] = [];
  function add(list: Vector3[], axis: Vector3) {
    if (axis.lengthSq() < 1e-12) return;
    axis.normalize();
    if (!list.some(n => Math.abs(n.dot(axis)) > .9999999)) list.push(axis);
  }
  for (const face of faces) {
    for (let i = 0; i < 4; i++) {
      const a = points[face[i]], b = points[face[(i + 1) % 4]], c = points[face[(i + 2) % 4]];
      const edge = b.clone().sub(a);
      add(normals, edge.clone().cross(c.clone().sub(b))); add(edges, edge);
    }
  }
  return { points, edges, normals, box: new Box3().setFromPoints(points), broad: new Box3().setFromPoints(points).expandByScalar(tolerance) };
}

type Hull = ReturnType<typeof hull>;
function inContact(a: Hull, b: Hull): boolean {
  if (!a.broad.intersectsBox(b.box)) return false;
  const separated = (axis: Vector3) => {
    let aMin = Infinity, bMin = Infinity, aMax = -Infinity, bMax = -Infinity;
    for (let i = 0; i < 8; i++) {
      const av = a.points[i].dot(axis), bv = b.points[i].dot(axis);
      aMin = Math.min(aMin, av); aMax = Math.max(aMax, av);
      bMin = Math.min(bMin, bv); bMax = Math.max(bMax, bv);
    }
    return aMin > bMax + tolerance || bMin > aMax + tolerance;
  };
  if (a.normals.some(separated) || b.normals.some(separated)) return false;
  const axis = new Vector3();
  for (const u of a.edges) for (const v of b.edges) {
    axis.crossVectors(u, v);
    if (axis.lengthSq() > 1e-10 && separated(axis.normalize())) return false;
  }
  return true;
}

/** Grounded components include cantilevers, wall mounts and trusses. A roof's
 * bounding box alone cannot support something hovering over its sloping face. */
export function unconnectedParts(parts: Part[]): number[] {
  const hulls = parts.map(hull);
  const visited = new Set<number>(), queue: number[] = [];
  hulls.forEach((h, i) => { if (h.box.min.y <= .18) { visited.add(i); queue.push(i); } });
  for (let k = 0; k < queue.length; k++) {
    const source = hulls[queue[k]];
    hulls.forEach((candidate, i) => {
      if (!visited.has(i) && inContact(source, candidate)) { visited.add(i); queue.push(i); }
    });
  }
  return hulls.flatMap((_, i) => visited.has(i) ? [] : [i]);
}
