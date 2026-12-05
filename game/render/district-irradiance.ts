import * as THREE from 'three';
import type { CityBounds } from '../city-content';
import type { Collider } from '../world';
import type { RoofProfile } from './city-surfaces';

export interface CityLamp { x: number; z: number; height: number; color: number; size: number; strength: number }
export type LightBlocker = Pick<Collider, 'x' | 'z' | 'width' | 'height' | 'depth' | 'kind'> & {
  id?: string; base?: number; rotation?: number; profile?: RoofProfile;
};

const levels = [.5, 4.5, 10.5, 20, 36];
const cell = 2.5;
const padding = 30;

/** Intersect a vertical ray with a roof in its local unit footprint. The top can be off-center. */
function localRoofHeight(x: number, z: number, profile: RoofProfile): number {
  const [width, depth, offsetX, offsetZ, cut] = profile;
  if (cut === 'rafter') return .5 + depth / 2 + z * 2 * offsetZ;
  if (cut === 'strut') return offsetZ ? Math.min(1, .5 + (z + Math.sign(offsetZ) * depth / 2) / (2 * offsetZ)) : 1;
  if (cut === 'sector') {
    if (Math.abs(x) > (z + .5) / 2) return 0;
    return depth < 1 ? Math.min(1, (.5 - z) / (1 - depth)) : 1;
  }
  if (cut) {
    const t = cut === 'front' ? z + .5 : .5 - z;
    return Math.abs(x - t * offsetX) <= .5 * (1 - t * (1 - width)) ? 1 : 0;
  }
  const insetX = (1 - width) / 2, insetZ = (1 - depth) / 2;
  return Math.min(
    insetX > offsetX ? (.5 - x) / (insetX - offsetX) : 1, insetX > -offsetX ? (.5 + x) / (insetX + offsetX) : 1,
    insetZ > offsetZ ? (.5 - z) / (insetZ - offsetZ) : 1, insetZ > -offsetZ ? (.5 + z) / (insetZ + offsetZ) : 1, 1);
}

/** RGB stores the diffuse contribution of the city's lamps. Alpha stores the fraction of visible sky. */
export function bakeDistrictIrradiance(bounds: CityBounds, obstacles: readonly LightBlocker[], lamps: readonly CityLamp[]) {
  const x0 = bounds.minX - padding, z0 = bounds.minZ - padding;
  const width = Math.ceil((bounds.maxX + padding - x0) / cell);
  const depth = Math.ceil((bounds.maxZ + padding - z0) / cell);
  const area = width * depth, heights = new Float32Array(area);
  const energy = new Float32Array(3 * area * levels.length);
  const data = new Uint8Array(4 * area * levels.length);
  for (const box of obstacles) {
    const base = box.base ?? 0;
    if (base + box.height < 1.2 || box.kind === 'tree' || box.kind === 'fence') continue;
    const cs = Math.cos(box.rotation ?? 0), sn = Math.sin(box.rotation ?? 0);
    const halfX = (Math.abs(cs) * box.width + Math.abs(sn) * box.depth) / 2;
    const halfZ = (Math.abs(sn) * box.width + Math.abs(cs) * box.depth) / 2;
    const left = Math.max(0, Math.ceil((box.x - halfX - x0) / cell - .5));
    const right = Math.min(width - 1, Math.floor((box.x + halfX - x0) / cell - .5));
    const back = Math.max(0, Math.ceil((box.z - halfZ - z0) / cell - .5));
    const front = Math.min(depth - 1, Math.floor((box.z + halfZ - z0) / cell - .5));
    for (let z = back; z <= front; z++) for (let x = left; x <= right; x++) {
      const dx = x0 + (x + .5) * cell - box.x, dz = z0 + (z + .5) * cell - box.z;
      const u = (cs * dx - sn * dz) / box.width, v = (sn * dx + cs * dz) / box.depth;
      if (Math.abs(u) > .5 || Math.abs(v) > .5) continue;
      const fraction = box.profile ? localRoofHeight(u, v, box.profile) : 1;
      const i = z * width + x;
      if (fraction > 0) heights[i] = Math.max(heights[i], base + box.height * fraction);
    }
  }

  // A stationary height field sees buildings behind the camera as well as those visible on screen.
  const directions = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const distances = [1, 2, 4, 7, 12];
  for (let z = 0; z < depth; z++) for (let x = 0; x < width; x++) {
    const i = z * width + x;
    for (let k = 0; k < levels.length; k++) {
      const y = Math.max(levels[k], heights[i] + .15);
      let blocked = 0;
      for (const [dx, dz] of directions) {
        let horizon = 0;
        for (const step of distances) {
          const sx = x + dx * step, sz = z + dz * step;
          if (sx < 0 || sz < 0 || sx >= width || sz >= depth) break;
          horizon = Math.max(horizon, (heights[sz * width + sx] - y) / step);
        }
        const slope2 = horizon * horizon;
        blocked += slope2 / (slope2 + cell * cell * (dx * dx + dz * dz));
      }
      data[(k * area + i) * 4 + 3] = Math.round(255 * (1 - blocked / directions.length));
    }
  }

  const color = new THREE.Color();
  const lampPower = new Map(lamps.map(lamp => [lamp, { strength: lamp.strength, enabled: true }]));
  function addLamp(lamp: CityLamp, strength: number, direction: 1 | -1, refresh = false): void {
    color.setHex(lamp.color);
    const radius = Math.min(26, Math.max(9, lamp.size * .8));
    const cx = (lamp.x - x0) / cell - .5, cz = (lamp.z - z0) / cell - .5;
    const xMax = Math.min(width - 1, Math.ceil(cx + radius / cell));
    const zMax = Math.min(depth - 1, Math.ceil(cz + radius / cell));
    // A fixture under a canopy must not light that canopy's top. Within covered cells, keep
    // only the level slabs that sit wholly below the cover; the roof samples the slab above.
    const lx = Math.round(cx), lz = Math.round(cz);
    const cover = lx >= 0 && lz >= 0 && lx < width && lz < depth ? heights[lz * width + lx] : 0;
    const covered = cover > lamp.height;
    for (let z = Math.max(0, Math.floor(cz - radius / cell)); z <= zMax; z++) {
      for (let x = Math.max(0, Math.floor(cx - radius / cell)); x <= xMax; x++) {
        const dx = (x - cx) * cell, dz = (z - cz) * cell, horizontal = dx * dx + dz * dz;
        if (horizontal >= radius * radius) continue;
        for (let k = 0; k < levels.length; k++) {
          const dy = levels[k] - lamp.height, dist2 = horizontal + dy * dy;
          if (dist2 >= radius * radius) continue;
          if (covered && heights[z * width + x] > lamp.height && (levels[k + 1] ?? Infinity) > cover) continue;
          let visibility = 1;
          const steps = Math.ceil(Math.sqrt(horizontal) / cell);
          for (let j = 1; j < steps; j++) {
            const t = j / steps;
            const sx = Math.round(cx + (x - cx) * t), sz = Math.round(cz + (z - cz) * t);
            if (sx < 0 || sz < 0 || sx >= width || sz >= depth) continue;
            const clearance = lamp.height + dy * t - heights[sz * width + sx];
            visibility = Math.min(visibility, THREE.MathUtils.clamp(.5 + clearance * .45, .045, 1));
          }
          const falloff = 1 - dist2 / (radius * radius);
          const flux = strength * 12 * falloff * falloff * visibility / (1 + dist2 * .038) * direction;
          const index = (k * area + z * width + x) * 3;
          energy[index] += color.r * flux; energy[index + 1] += color.g * flux; energy[index + 2] += color.b * flux;
          if (refresh) for (let c = 0; c < 3; c++) {
            data[(k * area + z * width + x) * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, energy[index + c]) / 4)));
          }
        }
      }
    }
  }
  for (const lamp of lamps) addLamp(lamp, lamp.strength, 1);
  for (let i = 0; i < area * levels.length; i++) for (let c = 0; c < 3; c++) {
    data[i * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, energy[i * 3 + c] / 4)));
  }
  const texture = new THREE.DataTexture(data, width, depth * levels.length);
  texture.name = 'Vesper sky visibility and lamp irradiance';
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, heights, bounds: new THREE.Vector4(x0, z0, width * cell, depth * cell),
    /** Remove just this fixture's contribution, preserving overlapping lamps
     * and the sky field. Checkpoint restoration can add that same energy back. */
    setLampEnabled(lamp: CityLamp, enabled: boolean): void {
      const power = lampPower.get(lamp);
      if (!power || power.enabled === enabled) return;
      power.enabled = enabled;
      lamp.strength = enabled ? power.strength : 0;
      addLamp(lamp, power.strength, enabled ? 1 : -1, true);
      texture.needsUpdate = true;
    },
  };
}

export const sampleDistrictIrradiance = `
  uniform sampler2D uDistrictLight;
  uniform vec4 uDistrictBounds;
  vec4 districtIrradiance(vec3 point, vec3 face) {
    // Read just outside the supporting wall. Roofs and actors use their actual elevation.
    vec2 uv = (point.xz + face.xz * 1.45 - uDistrictBounds.xy) / uDistrictBounds.zw;
    // The city bake has no data for county roads or later regions. Fade to open sky,
    // rather than stretching the last row of colored city lamps across the world.
    vec2 border=smoothstep(vec2(0.),vec2(.008),uv)*smoothstep(vec2(0.),vec2(.008),1.-uv);
    float coverage=border.x*border.y;
    uv = clamp(uv, vec2(.002), vec2(.998));
    float y = point.y + max(face.y, 0.) * .22;
    float level = clamp((y-.5)/4.,0.,1.) + clamp((y-4.5)/6.,0.,1.)
      + clamp((y-10.5)/9.5,0.,1.) + clamp((y-20.)/16.,0.,1.);
    float lower = floor(level);
    vec4 a = texture2D(uDistrictLight, vec2(uv.x, (uv.y+lower)/5.));
    vec4 b = texture2D(uDistrictLight, vec2(uv.x, (uv.y+min(4.,lower+1.))/5.));
    a.rgb *= a.rgb*4.; b.rgb *= b.rgb*4.;
    return mix(vec4(0.,0.,0.,1.),mix(a,b,fract(level)),coverage);
  }`;
