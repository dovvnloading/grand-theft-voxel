import * as THREE from 'three';
import { fitGraffiti, type GraffitiAtlas, type GraffitiId } from './graffiti-atlas';

const buses = new Set(['vesper-citybus', 'crosstown-bus', 'ferry-connector']);
const vans = new Set(['union-panel', 'parcel-express', 'dockrunner']);
const busTags: readonly GraffitiId[] = ['handstyles/nix', 'markers/crow', 'handstyles/wake', 'handstyles/vek'];
const vanTags: readonly GraffitiId[] = ['throwups/silt', 'rail-yard/rift', 'throwups/vane', 'throwups/drift', 'rail-yard/coil'];

/**
 * Project onto the original painted panel coordinates as part of the body's
 * own material. The same vertices crumple and move with suspension, so paint
 * cannot separate from a dented van or float past a livery stripe.
 */
export function addRoadGraffiti(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
  atlas: GraffitiAtlas, model: string, seed: number, w: number, h: number, l: number, deck: number,
  band: boolean): { value: number } | undefined {
  const bus = buses.has(model);
  if (!bus && !vans.has(model)) return;
  if ((seed >>> 9) % (bus ? 3 : 4) !== 0) return;
  const side = seed & 1 ? 1 : -1;
  const tags = bus ? busTags : vanTags;
  const art = tags[(seed >>> 17) % tags.length];
  const roof = bus ? band || (seed & 4) !== 0 : (seed & 6) === 2;
  const bottom = bus ? Math.max(deck, h * .45) + .025 : deck + (h - deck) * .45 + .12;
  const top = bus ? h * .605 - .015 : h - .10;
  if (top - bottom < .10) return;
  const { width, height, uv } = fitGraffiti({ art, width: l * (roof ? (bus ? .17 : .38) : .38),
    height: roof ? w * .57 : top - bottom,
    x: 0, y: 0, z: 0, opacity: 1 });
  const center = roof ? new THREE.Vector3(0, h + .09, l * (bus ? .367 : .14))
    : new THREE.Vector3(side * w * (bus ? .465 : .475), (top + bottom) / 2, l * (bus ? .24 : .105));
  const size = new THREE.Vector2(width, height), strength = { value: .79 };
  const geometry = mesh.geometry, material = mesh.material;
  geometry.setAttribute('graffitiPanelPosition', geometry.getAttribute('position').clone());
  geometry.setAttribute('graffitiPanelNormal', geometry.getAttribute('normal').clone());
  const original = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/road-graffiti-v1';
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    shader.uniforms.uRoadGraffiti = { value: atlas.texture };
    shader.uniforms.uGraffitiCenter = { value: center };
    shader.uniforms.uGraffitiExtent = { value: size };
    shader.uniforms.uGraffitiSlot = { value: uv };
    shader.uniforms.uGraffitiSide = { value: roof ? 0 : side };
    shader.uniforms.uGraffitiStrength = strength;
    shader.vertexShader = `
      attribute vec3 graffitiPanelPosition;
      attribute vec3 graffitiPanelNormal;
      varying vec3 vGraffitiPosition;
      varying vec3 vGraffitiNormal;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGraffitiPosition = graffitiPanelPosition;
      vGraffitiNormal = graffitiPanelNormal;`);
    shader.fragmentShader = `
      uniform sampler2D uRoadGraffiti;
      uniform vec3 uGraffitiCenter;
      uniform vec2 uGraffitiExtent;
      uniform vec4 uGraffitiSlot;
      uniform float uGraffitiSide;
      uniform float uGraffitiStrength;
      varying vec3 vGraffitiPosition;
      varying vec3 vGraffitiNormal;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 graffitiDelta = vGraffitiPosition - uGraffitiCenter;
      bool roofMark = uGraffitiSide == 0.;
      vec2 graffitiUV = (roofMark ? vec2(-graffitiDelta.z, -graffitiDelta.x)
        : vec2(-uGraffitiSide * graffitiDelta.z, graffitiDelta.y)) / uGraffitiExtent + .5;
      // Sample before the branch so implicit mip gradients remain valid at the edges.
      vec4 ink = texture2D(uRoadGraffiti, uGraffitiSlot.xy + clamp(graffitiUV, 0., 1.) * uGraffitiSlot.zw);
      float facing = roofMark ? vGraffitiNormal.y : vGraffitiNormal.x * uGraffitiSide;
      float planeDistance = roofMark ? graffitiDelta.y : graffitiDelta.x;
      float onPanel = step(.97, facing) * (1. - step(.008, abs(planeDistance)));
      float inMark = step(0., graffitiUV.x) * step(graffitiUV.x, 1.) * step(0., graffitiUV.y) * step(graffitiUV.y, 1.);
      float graffitiCoverage = ink.a * uGraffitiStrength * onPanel * inMark;
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb * .87, graffitiCoverage);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        roughnessFactor = mix(roughnessFactor, .94, graffitiCoverage);
        metalnessFactor *= 1. - graffitiCoverage;`);
  };
  return strength;
}
