import * as THREE from 'three';
import { CITY_BOUNDS, CITY_DISTRICTS } from '../city-content';
import type { GameState } from '../core/types';
import { gridSupplyAt } from '../power-grid';
import type { CityUniforms } from './city-surfaces';

/** Electrical light has its own field. Daylight, the sky and mobile lamps never
 * pass through this mask. The bounds match districtAt's half-open ownership. */
export const gridPowerShader = `
  #ifndef VESPER_GRID_POWER_DECLARED
  #define VESPER_GRID_POWER_DECLARED
  uniform float uGridPower[6];
  float cityGridPower(vec2 p) {
    ${CITY_DISTRICTS.map((district, index) => {
      const b = district.bounds;
      const right = b.maxX === CITY_BOUNDS.maxX ? '<=' : '<';
      const bottom = b.maxZ === CITY_BOUNDS.maxZ ? '<=' : '<';
      return `if(p.x>=${b.minX.toFixed(1)} && p.x${right}${b.maxX.toFixed(1)} && p.y>=${b.minZ.toFixed(1)} && p.y${bottom}${b.maxZ.toFixed(1)}) return uGridPower[${index}];`;
    }).join('\n    ')}
    return 1.;
  }
  #endif`;

/** Six scalar uploads replace rebuilding the city's large baked light field. */
export function updateGridLighting(uniforms: CityUniforms, state?: GameState): void {
  CITY_DISTRICTS.forEach((district, index) => {
    const b = district.bounds;
    uniforms.uGridPower.value[index] = state ? gridSupplyAt(state, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) : 1;
  });
}

/** A handful of old storefront signs are deliberately unlit basic materials.
 * Sunlight still illuminates their ink; only the night-time electrical component
 * follows the local circuit. Atmosphere supplies its actual displayed darkness. */
export function gridPoweredSign(material: THREE.MeshBasicMaterial, uniforms: CityUniforms): void {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}/lifeline-sign-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uGridPower = uniforms.uGridPower;
    shader.uniforms.uGridDarkness = uniforms.uGridDarkness;
    shader.vertexShader = 'varying vec2 vSignGridPosition;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vSignGridPosition=(modelMatrix*vec4(transformed,1.)).xz;`);
    shader.fragmentShader = 'varying vec2 vSignGridPosition; uniform float uGridDarkness;\n' + gridPowerShader + '\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb*=mix(1.,mix(.16,1.,cityGridPower(vSignGridPosition)),uGridDarkness);`);
  };
}
