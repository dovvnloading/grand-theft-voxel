import * as THREE from 'three';
import type { CityUniforms } from './city-surfaces';
import { sampleDistrictIrradiance } from './district-irradiance';
import { cloudNoiseSampler } from './weather-map';

// The same disk in light space every frame keeps penumbrae quiet as the car moves.
function shadowDisk(count: number): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2.39996323 + .35, radius = Math.sqrt((i + .25) / count);
    return `vec2(${(radius * Math.cos(angle)).toFixed(5)},${(radius * Math.sin(angle)).toFixed(5)})`;
  }).join(',');
}

const sunShadow = `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform vec2 uShadowScale;
  uniform float uSunSpread;
  float cityShadowCompare(sampler2D map,vec2 uv,float reference){
    // Shadow maps have one mip level; explicit LOD is defined inside divergent filter loops.
    float depth=unpackRGBAToDepth(textureLod(map,uv,0.));
    #ifdef USE_REVERSED_DEPTH_BUFFER
      return step(depth,reference);
    #else
      return step(reference,depth);
    #endif
  }
  float filteredSunTap(sampler2D map,vec2 uv,vec2 size,float reference,vec2 slope){
    vec2 grid=uv*size-.5, f=fract(grid), base=(floor(grid)+.5)/size;
    float z=reference+dot(base-uv,slope);
    vec2 texel=1./size;
    return mix(mix(cityShadowCompare(map,base,z),cityShadowCompare(map,base+vec2(texel.x,0.),z+slope.x*texel.x),f.x),
      mix(cityShadowCompare(map,base+vec2(0.,texel.y),z+slope.y*texel.y),cityShadowCompare(map,base+texel,z+dot(slope,texel)),f.x),f.y);
  }
  float citySunShadow(sampler2D map, vec2 size, float strength, float bias, float radius, vec4 coord) {
    vec3 p = coord.xyz/coord.w;
    vec3 dx=dFdx(p), dy=dFdy(p);
    float determinant=dx.x*dy.y-dx.y*dy.x;
    vec2 slope=abs(determinant)>1e-12 ? clamp(vec2(dx.z*dy.y-dy.z*dx.y,dx.x*dy.z-dy.x*dx.z)/determinant,vec2(-4.),vec2(4.)) : vec2(0.);
    if (min(p.x,p.y)<0. || max(p.x,p.y)>1. || p.z>1.) return 1.;
    float receiver = p.z+bias-dot(abs(slope),.52/size);
    const vec2 search[8] = vec2[8](${shadowDisk(8)});
    float blockers=0., count=0.;
    float reach = max(1.8/size.x, uShadowScale.x*(.60+13.*uSunSpread));
    for(int i=0;i<8;i++){
      vec2 offset=search[i]*reach;
      float gap=receiver+dot(offset,slope)-unpackRGBAToDepth(textureLod(map,p.xy+offset,0.));
      if(gap>0.){blockers+=gap;count+=1.;}
    }
    // A contact narrower than the search disk can still block the central ray.
    float center=unpackRGBAToDepth(textureLod(map,p.xy,0.));
    if(center<receiver){blockers+=receiver-center;count+=1.;}
    if(count<.5) return mix(1.,filteredSunTap(map,p.xy,size,receiver,slope),strength);
    float separation=blockers/count*uShadowScale.y;
    float penumbra=min(4.5,separation*uSunSpread)*uShadowScale.x*mix(.40,1.,smoothstep(1.,6.,count));
    if(penumbra*size.x<1.) return mix(1.,filteredSunTap(map,p.xy,size,receiver,slope),strength);
    const vec2 filterDisk[24] = vec2[24](${shadowDisk(24)});
    float visible=0.;
    for(int i=0;i<24;i++){
      vec2 offset=filterDisk[i]*penumbra;
      visible+=filteredSunTap(map,p.xy+offset,size,receiver+dot(offset,slope),slope);
    }
    return mix(1.,visible/24.,strength);
  }
  #endif`;

const directionalLighting = THREE.ShaderChunk.lights_fragment_begin
  .replace('getShadow( directionalShadowMap[ i ]', 'citySunShadow( directionalShadowMap[ i ]')
  .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
    #if UNROLLED_LOOP_INDEX == 0
      // Orthographic sun projection keeps a cloud continuous from an eave to the pavement below.
      directLight.color *= 1. - uCloudShadow * smoothstep(.25,.76,texture2D(uCloudNoise,
        (vLightWorld.xz-vLightWorld.y*uKeyDirection.xz/max(.25,uKeyDirection.y))*.0029+uCloudOffset).r);
    #endif`);

/** Add the same district lighting to static buildings, skinned people and moving vehicles. */
export class CityLighting {
  private readonly applied = new WeakSet<THREE.Material>();
  private readonly environment: THREE.WebGLRenderTarget;

  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer, private uniforms: CityUniforms) {
    // A linear HDR sky with a cool quay and warm city on opposite horizons. The PMREM supplies
    // roughness-dependent reflections on wet metal, car paint and skylights in every district.
    const width = 256, height = 128, pixels = new Uint16Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const longitude = ((x + .5) / width - .5) * Math.PI * 2, latitude = ((y + .5) / height - .5) * Math.PI;
      const h = Math.sin(latitude), horizon = Math.exp(-Math.abs(h) * 7.4), sky = Math.max(0, h);
      const windows = Math.exp(-Math.pow((h - .065) * 20, 2));
      const warm = Math.pow(Math.max(0, Math.cos(longitude + 2.4)), 7) * windows;
      const quay = Math.pow(Math.max(0, Math.cos(longitude - .65)), 7) * windows;
      const source = Math.pow(Math.max(0, Math.cos(latitude) * (-.70 * Math.cos(longitude) + .36 * Math.sin(longitude)) + .61 * h), 76);
      const values = [.044 + .19 * sky + .46 * horizon + 3.7 * warm + .50 * quay + 5.5 * source,
      .056 + .28 * sky + .61 * horizon + 1.63 * warm + 1.38 * quay + 3.4 * source,
      .084 + .48 * sky + .85 * horizon + .52 * warm + 1.95 * quay + 2.1 * source];
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) pixels[i + c] = THREE.DataUtils.toHalfFloat(values[c]);
      pixels[i + 3] = 0x3c00;
    }
    const sky = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.magFilter = sky.minFilter = THREE.LinearFilter; sky.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(renderer);
    this.environment = generator.fromEquirectangular(sky);
    this.environment.texture.name = 'Filtered Vesper harbor sky';
    this.scene.environment = this.environment.texture;
    generator.dispose(); sky.dispose();
  }

  apply(root: THREE.Object3D): void {
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!(material instanceof THREE.MeshStandardMaterial) || this.applied.has(material)) continue;
        this.applied.add(material);
        const original = material.onBeforeCompile, key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => key + '/district-light-v3';
        material.onBeforeCompile = (shader, renderer) => {
          original.call(material, shader, renderer);
          Object.assign(shader.uniforms, this.uniforms);
          shader.vertexShader = 'varying vec3 vLightWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
            vec4 lightWorld = vec4(transformed, 1.);
            #ifdef USE_INSTANCING
              lightWorld=instanceMatrix*lightWorld;
            #endif
            vLightWorld=(modelMatrix*lightWorld).xyz;`);
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vLightWorld;
            ${cloudNoiseSampler}
            uniform float uCloudShadow; uniform vec2 uCloudOffset; uniform vec3 uKeyDirection;
            ${sampleDistrictIrradiance}`)
            .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + sunShadow)
            .replace('#include <lights_fragment_begin>', directionalLighting)
            .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
              vec3 outsideNormal=inverseTransformDirection(geometryNormal,viewMatrix);
              vec4 districtLight=districtIrradiance(vLightWorld,outsideNormal);
              float openness=mix(.20,1.,districtLight.a);
              irradiance = irradiance*openness + districtLight.rgb*1.85;
              iblIrradiance *= openness;
              radiance *= mix(.65,1.,districtLight.a);`);
        };
      }
    });
  }

  /** Roughness-filtered sky reflections cost a cube lookup on every lit pixel; performance mode skips them. */
  setReflections(enabled: boolean): void { this.scene.environment = enabled ? this.environment.texture : null; }

  dispose(): void { this.scene.environment = null; this.environment.dispose(); }
}

const horizontal = new THREE.Vector3(), vertical = new THREE.Vector3();
/** Snap in the light's own axes, where a shadow texel is stationary even during a diagonal pan. */
export function frameSun(light: THREE.DirectionalLight, camera: THREE.OrthographicCamera, focus: THREE.Vector3, uniforms: CityUniforms): void {
  const direction = uniforms.uKeyDirection.value;
  horizontal.set(direction.z, 0, -direction.x).normalize(); vertical.crossVectors(direction, horizontal);
  const halfX = camera.right, halfZ = camera.top / Math.max(.45, camera.matrixWorld.elements[9]);
  const spanX = Math.abs(horizontal.x) * halfX + Math.abs(horizontal.z) * halfZ + 9;
  const spanY = Math.abs(vertical.x) * halfX + Math.abs(vertical.z) * halfZ + 33;
  const extent = Math.max(64, Math.ceil(Math.max(spanX, spanY) / 16) * 16);
  const shadow = light.shadow.camera;
  if (shadow.right !== extent) {
    Object.assign(shadow, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: extent * 2 + 155 });
    shadow.updateProjectionMatrix();
  }
  const texel = extent * 2 / light.shadow.mapSize.x, center = light.target.position;
  center.set(focus.x, 6, focus.z);
  const u = horizontal.dot(center), v = vertical.dot(center);
  center.addScaledVector(horizontal, Math.round(u / texel) * texel - u).addScaledVector(vertical, Math.round(v / texel) * texel - v);
  light.position.copy(center).addScaledVector(direction, extent + 70);
  uniforms.uShadowScale.value.set(.5 / extent, shadow.far - shadow.near);
}
