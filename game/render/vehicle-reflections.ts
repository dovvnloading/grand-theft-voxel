import * as THREE from 'three';

/** Keep the source finish in the single skinned batch: chrome must not inherit
 * paint roughness, and rubber, upholstery and cargo must not become metal. */
export function bakeVehicleFinish(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial): void {
  const count = geometry.getAttribute('position').count, finish = new Uint8Array(count * 3);
  const roughness = Math.round(THREE.MathUtils.clamp(material.roughness, 0, 1) * 255);
  const metalness = Math.round(THREE.MathUtils.clamp(material.metalness, 0, 1) * 255);
  const paint = material.userData.vehiclePaint === true ? 255 : 0;
  for (let i = 0; i < count; i++) {
    finish[i * 3] = roughness; finish[i * 3 + 1] = metalness; finish[i * 3 + 2] = paint;
  }
  geometry.setAttribute('vehicleFinish', new THREE.Uint8BufferAttribute(finish, 3, true));
}

/** Three normalized bytes per vertex preserve the authored PBR response without
 * another draw call, texture sampler or per-frame fleet update. */
export function applyVehicleFinish(material: THREE.MeshStandardMaterial): void {
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/vehicle-surface-finish-v1';
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.vertexShader = 'attribute vec3 vehicleFinish; varying vec3 vVehicleFinish;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vVehicleFinish=vehicleFinish;');
    shader.fragmentShader = 'varying vec3 vVehicleFinish;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(vVehicleFinish.x,roughnessFactor,vVehicleFinish.z);
      `)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor=mix(vVehicleFinish.y,metalnessFactor,vVehicleFinish.z);
      `);
  };
}
