import * as THREE from 'three';
import { WORLD } from '../world';
import { addressSeed } from '../urban-plan';
import type { CityUniforms } from './city-surfaces';
import type { TreeSite } from './seasonal-trees';
import { cityLeafAtlas, cityTreeModel } from './city-tree-models';

const vertexHeader = `
  attribute vec4 treeDetail, treePrune;
  varying vec4 vTreeDetail;
  varying vec3 vTreeWorld, vTreeNormal;
  uniform float uWeatherTime, uWind;
`;
// Shared by the color, directional/spot depth and point-light distance passes.
// Pruning happens in world axes, so rotating a specimen cannot put its crown back into a wall.
const shapeTree = `
  vTreeDetail=treeDetail;
  vec3 origin=instanceMatrix[3].xyz;
  mat3 axes=mat3(instanceMatrix);
  vec3 treeOffset=axes*transformed;
  float canopy=smoothstep(.55,1.25,treeOffset.y);
  vec2 pruning=mix(vec2(1.),vec2(treeOffset.x>0.?treePrune.x:treePrune.y,
    treeOffset.z>0.?treePrune.z:treePrune.w),canopy);
  treeOffset.xz*=pruning;
  float phase=dot(origin.xz,vec2(.141,.087));
  float gust=sin(phase-uWeatherTime*1.27)+.32*sin(phase*2.13-uWeatherTime*2.41);
  float flex=pow(clamp((treeOffset.y-.4)/7.,0.,1.4),2.);
  vec2 sway=vec2(1.,.32)*gust*uWind*.14*flex;
  if(treeDetail.x>.5) {
    float flutter=sin(uWeatherTime*3.7+treeDetail.z*19.+phase)*treeDetail.w*uWind*.028;
    sway+=vec2(.48,1.)*flutter;
  }
  treeOffset.xz+=sway;
  // Instance transforms use one uniform scale and a yaw, so this is their exact inverse.
  transformed=transpose(axes)*treeOffset/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
  vTreeWorld=origin+treeOffset;
  vTreeNormal=normalize(axes*normal/vec3(pruning.x,1.,pruning.y));
`;
const fragmentHeader = `
  varying vec4 vTreeDetail;
  varying vec3 vTreeWorld, vTreeNormal;
  uniform float uBare; uniform vec4 uSeason;
`;
const leafFall = `
  if(vTreeDetail.x>.5 && vTreeDetail.x<2.5) {
    float loss=smoothstep(.06+vTreeDetail.z*.66,.25+vTreeDetail.z*.72,uBare);
    diffuseColor.a*=1.-loss;
    if(vTreeDetail.x>1.5) diffuseColor.a*=1.-uSeason.z*.32;
  }
  if(vTreeDetail.x>3.5) diffuseColor.a*=uSeason.z;
`;

function materials(map: THREE.Texture, uniforms: CityUniforms) {
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: .34, vertexColors: true,
    side: THREE.DoubleSide, roughness: .87, metalness: 0, envMapIntensity: .18 });
  material.name = 'Seasonal street trees / bark and cutout leaves';
  const depth = new THREE.MeshDepthMaterial({ map, alphaTest: .34, side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking });
  const distance = new THREE.MeshDistanceMaterial({ map, alphaTest: .34, side: THREE.DoubleSide });
  for (const item of [material, depth, distance]) {
    item.customProgramCacheKey = () => `vesper-botanical-trees-v1/${item.type}`;
    item.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = vertexHeader + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + shapeTree);
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat3 treeAxes=mat3(instanceMatrix);
        vec3 normalSite=treeAxes*position;
        float normalCrown=smoothstep(.55,1.25,normalSite.y);
        vec2 normalPruning=mix(vec2(1.),vec2(normalSite.x>0.?treePrune.x:treePrune.y,
          normalSite.z>0.?treePrune.z:treePrune.w),normalCrown);
        objectNormal=transpose(treeAxes)*normalize(treeAxes*objectNormal/vec3(normalPruning.x,1.,normalPruning.y));
      `);
      shader.fragmentShader = fragmentHeader + shader.fragmentShader.replace('#include <alphatest_fragment>', leafFall + '\n#include <alphatest_fragment>');
      if (item !== material) return;
      shader.fragmentShader = `uniform vec3 uLeafDark,uLeafLight; uniform float uSnowCover,uWet;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float individual=fract(sin(dot(floor(vTreeWorld.xz*.08),vec2(12.9898,78.233)))*43758.5453);
        if(vTreeDetail.x>.5) {
          float hue=clamp(.16+.64*vTreeDetail.y+.09*individual,0.,1.);
          vec3 leaf=mix(uLeafDark,uLeafLight,hue);
          if(vTreeDetail.x>3.5) leaf=mix(vec3(.48,.21,.24),vec3(.92,.68,.64),hue);
          else if(vTreeDetail.x>2.5) leaf=mix(vec3(.047,.110,.067),vec3(.18,.29,.13),hue);
          diffuseColor.rgb*=leaf*(1.-uWet*.14);
        } else {
          // Long broken bark furrows, with quieter lenticels on the fine branch surfaces.
          float grain=sin(vTreeWorld.y*2.3+sin(vTreeWorld.x*24.+vTreeWorld.z*17.)*1.8);
          float fissure=pow(.5+.5*sin(vTreeWorld.x*43.+vTreeWorld.z*31.+grain),8.);
          float damp=(1.-smoothstep(.22,1.35,vTreeWorld.y))*.25+uWet*.13;
          diffuseColor.rgb*=1.06-.21*fissure-damp;
        }
        float up=smoothstep(.35,.86,normalize(vTreeNormal).y);
        float pocket=.5+.5*sin(vTreeWorld.x*3.9+sin(vTreeWorld.z*4.6)+vTreeWorld.y*2.1);
        float snow=uSnowCover*up*smoothstep(.24,.68,pocket)*(vTreeDetail.x>2.5?.87:.68);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.73,.76),snow);
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(vTreeDetail.x>.5?.84:.97,.58,uWet*.78);`);
    };
  }
  return { material, depth, distance };
}

/** Directional crown clearance, leaving the trunk and collision location untouched. */
function crownPruning(site: TreeSite, radius: number): number[] {
  const limits = [radius, radius, radius, radius];
  for (const o of WORLD.obstacles) {
    if (o.kind === 'tree' || o.height < site.height * .43) continue;
    const x0 = o.x - o.width / 2, x1 = o.x + o.width / 2, z0 = o.z - o.depth / 2, z1 = o.z + o.depth / 2;
    if (site.z + radius > z0 && site.z - radius < z1) {
      if (x0 > site.x) limits[0] = Math.min(limits[0], x0 - site.x - .45);
      if (x1 < site.x) limits[1] = Math.min(limits[1], site.x - x1 - .45);
    }
    if (site.x + radius > x0 && site.x - radius < x1) {
      if (z0 > site.z) limits[2] = Math.min(limits[2], z0 - site.z - .45);
      if (z1 < site.z) limits[3] = Math.min(limits[3], site.z - z1 - .45);
    }
  }
  return limits.map(limit => THREE.MathUtils.clamp(limit / radius, .14, 1));
}

/** Nine shared specimens; only trees in the same eighty-metre block share a draw. */
export function createCityTrees(sites: readonly TreeSite[], uniforms: CityUniforms) {
  const group = new THREE.Group(); group.name = 'Vesper living trees';
  const atlas = cityLeafAtlas(), skin = materials(atlas, uniforms);
  const models = new Map<string, THREE.BufferGeometry>();
  const tiles = new Map<string, { model: string; sites: TreeSite[] }>();
  for (const site of sites) {
    const seed = addressSeed(`tree/${site.x}/${site.z}`), model = `${site.species}/${seed % 3}`;
    if (!models.has(model)) models.set(model, cityTreeModel(site.species, seed % 3));
    const key = `${Math.floor(site.x / 80)}:${Math.floor(site.z / 80)}:${model}`;
    const tile = tiles.get(key); if (tile) tile.sites.push(site); else tiles.set(key, { model, sites: [site] });
  }
  const transform = new THREE.Object3D(); let triangles = 0, pruned = 0;
  for (const [key, tile] of tiles) {
    const model = models.get(tile.model)!;
    // Reuse the actual vertex buffers; only the per-instance pruning differs between tiles.
    const geometry = new THREE.BufferGeometry(); geometry.setIndex(model.index);
    for (const [name, attribute] of Object.entries(model.attributes)) geometry.setAttribute(name, attribute);
    geometry.boundingBox = model.boundingBox!.clone(); geometry.boundingSphere = model.boundingSphere!.clone();
    const clearances = new Float32Array(tile.sites.length * 4);
    geometry.setAttribute('treePrune', new THREE.InstancedBufferAttribute(clearances, 4));
    const mesh = new THREE.InstancedMesh(geometry, skin.material, tile.sites.length);
    mesh.name = `street-tree-grove:${key}`;
    let radius = 0;
    const positions = model.getAttribute('position');
    for (let i = 0; i < positions.count; i++) radius = Math.max(radius, Math.hypot(positions.getX(i), positions.getZ(i)));
    tile.sites.forEach((site, i) => {
      const seed = addressSeed(`tree/${site.x}/${site.z}`), scale = site.height / 7;
      transform.position.set(site.x, .22 * (1 - scale), site.z);
      transform.rotation.set(0, (seed % 360) * Math.PI / 180, 0); transform.scale.setScalar(scale); transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      const pruning = crownPruning(site, radius * scale); clearances.set(pruning, i * 4);
      if (pruning.some(value => value < .999)) pruned++;
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = skin.depth; mesh.customDistanceMaterial = skin.distance;
    mesh.computeBoundingBox(); mesh.computeBoundingSphere();
    mesh.boundingBox!.expandByScalar(.45); mesh.boundingSphere!.radius += .45;
    group.add(mesh); triangles += model.index!.count / 3 * tile.sites.length;
  }
  const stats = { trees: sites.length, specimens: models.size, batches: tiles.size, triangles, facadePruned: pruned, atlases: 1 };
  group.userData.foliageStats = stats;
  // Geometry/material disposal belongs to the city's existing root traversal.
  // These template objects share their buffers with its meshes and never reach the renderer.
  return { group, atlas, stats };
}
