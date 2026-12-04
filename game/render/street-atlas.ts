import * as THREE from 'three';
import type { CityUniforms } from './city-surfaces';

/** The city remains drawable while its shared mineral atlas loads. CPU city
 * construction has no image element and retains the procedural material. */
export function loadStreetAtlas(uniforms: CityUniforms): () => void {
  uniforms.uStreetAtlas.value = null;
  uniforms.uStreetAtlasReady.value = 0;
  if (typeof window === 'undefined' || typeof Image === 'undefined') return () => {};

  let active = true;
  const texture = new THREE.TextureLoader().load(
    new URL('../art/street/street-material-atlas.png', import.meta.url).href,
    loaded => {
      // A city may be disposed while the network request is still pending.
      if (!active) { loaded.dispose(); return; }
      uniforms.uStreetAtlas.value = loaded;
      uniforms.uStreetAtlasReady.value = 1;
    },
    undefined,
    () => {
      if (!active) return;
      uniforms.uStreetAtlas.value = null;
      uniforms.uStreetAtlasReady.value = 0;
      texture.dispose();
    },
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;

  return () => {
    if (!active) return;
    active = false;
    uniforms.uStreetAtlasReady.value = 0;
    uniforms.uStreetAtlas.value = null;
    texture.dispose();
  };
}
