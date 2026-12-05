import * as THREE from 'three';
import { STREET_DRAINS } from '../street-plan';
import type { TreeSite } from './seasonal-trees';

/** Roof height, leaf fall, blossom fall and gutter catchments on the city light grid. */
export function bakeWeatherMap(heights: Float32Array, width: number, bounds: THREE.Vector4, trees: readonly TreeSite[]): THREE.DataTexture {
  const depth = heights.length / width, cell = bounds.z / width;
  const data = new Uint8Array(4 * heights.length);
  for (let i = 0; i < heights.length; i++) data[i * 4] = Math.min(255, Math.round(heights[i] * 3));
  function deposit(x: number, z: number, radiusX: number, radiusZ: number, channel: number): void {
    const cx = (x - bounds.x) / cell - .5, cz = (z - bounds.y) / cell - .5;
    const rx = radiusX / cell, rz = radiusZ / cell;
    for (let row = Math.max(0, Math.ceil(cz - rz)); row <= Math.min(depth - 1, Math.floor(cz + rz)); row++) {
      for (let col = Math.max(0, Math.ceil(cx - rx)); col <= Math.min(width - 1, Math.floor(cx + rx)); col++) {
        const falloff = 1 - ((col - cx) / rx) ** 2 - ((row - cz) / rz) ** 2;
        const i = (row * width + col) * 4 + channel;
        data[i] = Math.max(data[i], Math.round(255 * Math.max(0, falloff)));
      }
    }
  }
  for (const tree of trees) {
    if (tree.species === 'spruce') continue;
    deposit(tree.x + 1.5, tree.z + .5, tree.height + 3, tree.height + 1, 1);
    if (tree.species === 'cherry') deposit(tree.x + 1, tree.z, tree.height + 2, tree.height, 2);
  }
  for (const { x, z, sideways } of STREET_DRAINS) deposit(x, z, sideways ? 7 : 3, sideways ? 3 : 7, 3);
  const map = new THREE.DataTexture(data, width, depth);
  map.name = 'Vesper rain exposure, tree litter and drainage';
  map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}

export const cloudNoiseSampler = `
  #ifndef VESPER_CLOUD_NOISE
  #define VESPER_CLOUD_NOISE
  uniform sampler2D uCloudNoise;
  #endif
`;

export const sampleWeatherMap = `
  uniform sampler2D uWeatherMap;
  uniform vec4 uWeatherBounds;
  vec4 weatherSite(vec2 p) {
    vec2 uv=(p-uWeatherBounds.xy)/max(uWeatherBounds.zw,vec2(.0001));
    // The county and regional districts are outside this city survey. Clamping
    // its final roof texel would shelter an entire distant road by accident.
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
    return texture2D(uWeatherMap,uv);
  }
  float roofHeight(vec4 site) { return site.r*85.; }
`;

/** A tile of continuous, warped vapor at three scales, shared by cloud shadows and banks of sea mist. */
export function makeCloudNoise(): THREE.DataTexture {
  const size = 128, data = new Uint8Array(size * size * 4);
  function noise(x: number, z: number, period: number): number {
    const px = x * period, pz = z * period, ix = Math.floor(px), iz = Math.floor(pz);
    const fade = (v: number) => v * v * v * (v * (v * 6 - 15) + 10);
    const fx = fade(px - ix), fz = fade(pz - iz);
    function corner(dx: number, dz: number): number {
      const a = ((ix + dx) % period + period) % period, b = ((iz + dz) % period + period) % period;
      let h = Math.imul(a + 731, 374761393) + Math.imul(b + 279, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(corner(0, 0), corner(1, 0), fx),
      THREE.MathUtils.lerp(corner(0, 1), corner(1, 1), fx), fz);
  }
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size, v = (z + .5) / size, i = (z * size + x) * 4;
    const a = u + .13 * noise(u, v, 3), b = v + .11 * noise(v, u, 4);
    data[i] = 255 * (.62 * noise(a, b, 4) + .26 * noise(a, b, 9) + .12 * noise(a, b, 19));
    data[i + 1] = 255 * (.67 * noise(a, b, 8) + .33 * noise(b, a, 17));
    data[i + 2] = 255 * noise(a, b, 27); data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.name = 'Harbor cloud and mist density';
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.needsUpdate = true;
  return texture;
}
