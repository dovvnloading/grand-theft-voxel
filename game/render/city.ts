import { buildWeighbridge } from './bell-weighbridge';
import * as THREE from 'three';
import { WORLD, CITY_BLOCKS, CITY_DRESSING, type Collider } from '../world';
import { CAMPAIGN_LOCATIONS } from '../campaign-content';
import { CITY_DISTRICTS, CITY_LANDMARKS, HARBOR_STREET_FURNITURE, HARBOR_STREET_TREES, districtAt, ferryBoardingWindow, type CityDistrictId } from '../city-content';
import { addressSeed, blockLanes, namedFrontages } from '../urban-plan';
import { cityUniforms, facadeBays, finishMaterial, Finish, shapeCityVertex, type CityUniforms, type FinishId, type RoofProfile } from './city-surfaces';
import { dressBuilding, type CityBox } from './district-architecture';
import { buildNeighborhoodBuilding } from './neighborhood-buildings';
import { accessGallery } from './building-parts';
import { buildLandmarkShell, streetWingFinish } from './landmark-buildings';
import { dressNamedEntrance, garageDoorOffsets, namedDoorway } from './named-frontages';
import { dressCourt, gardenFeature } from './street-courts';
import { bakeDistrictIrradiance, type CityLamp, type LightBlocker } from './district-irradiance';
import { railwayAt } from '../rail-network';
import { buildRailway } from './railway';
import { buildOverpassFootings } from './archive-overpass';
import { OVERPASS_PILLAR_PREFIX } from '../archive-overpass';
import { buildWaterfrontDetails, dressFreighter } from './waterfront-details';
import { drivewayAt } from '../street-plan';
import { buildStreetNetwork } from './street-network';
import { buildRefuseSkip, dressGutters, serviceBayWear } from './street-wear';
import { buildYardFreight } from './yard-freight';
import { buildStreetDetails } from './street-details';
import { dressCityStreets } from './city-dressing';
import { dressLandmarkLife } from './landmark-life';
import { marketLights, marketStall } from './market-stalls';
import { basketballCourt, gardenFountain, parterre, surveyRose } from './public-squares';
import { partsAt } from './structural-members';
import { plantStreetTree, type TreeSite } from './seasonal-trees';
import { bakeWeatherMap } from './weather-map';
import { serviceTank } from './industrial-towers';
import { addressSignStyle, drawAddressSign, type SignStyle } from './address-signs';
import { freightApron } from './freight-platform';

export interface CityView {
  streetLamps: readonly CityLamp[];
  trees: readonly TreeSite[];
  update(dt: number, time: number, reducedMotion: boolean, yardProtected?: boolean, relayReset?: boolean, mercerSupplies?: boolean): void;
  dispose(): void;
}

type BoxSpec = [number, number, number, number, number, number, number, number, FinishId, RoofProfile?, boolean?];
const planCodes = { front: 1, back: -1, sector: 2, rafter: 3, strut: -3 } as const;
const LIGHT_POOL_CHUNK_SIZE = 160;

/** Spatial batches cull distant neighborhoods. Instance colors keep hundreds
 * of distinct brick/paint colors on just four shared materials. */
class CityBatch {
  readonly batches = new Map<string, { material: THREE.MeshStandardMaterial; castsShadow: boolean; boxes: BoxSpec[] }>();
  readonly materials = new Map<number, THREE.MeshStandardMaterial>();
  constructor(private uniforms: CityUniforms) { }
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, emissive = 0, rotation = 0, finish: FinishId = Finish.paint, profile?: RoofProfile, facade = false): void {
    const glow = emissive === 0 ? 0 : emissive < .2 ? .1 : emissive < .7 ? .45 : 2.65;
    const castsShadow = glow <= .1 && y + h * .5 > .19;
    // A lamp shadow needs one street block's solids. Ground paint and sparse luminous trim can share larger batches.
    const chunkSize = castsShadow && glow === 0 ? 80 : glow >= .45 ? 400 : 320;
    // Split the ground and long roads too; an oversized slab must not prevent
    // every building that shares its chunk from being frustum-culled.
    if (!rotation && !profile && (w > chunkSize || d > chunkSize)) {
      for (let cx = Math.floor((x - w / 2) / chunkSize); cx <= Math.floor((x + w / 2 - .001) / chunkSize); cx++) {
        for (let cz = Math.floor((z - d / 2) / chunkSize); cz <= Math.floor((z + d / 2 - .001) / chunkSize); cz++) {
          const x0 = Math.max(x - w / 2, cx * chunkSize), x1 = Math.min(x + w / 2, (cx + 1) * chunkSize);
          const z0 = Math.max(z - d / 2, cz * chunkSize), z1 = Math.min(z + d / 2, (cz + 1) * chunkSize);
          this.box(color, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, emissive, 0, finish, undefined, facade);
        }
      }
      return;
    }
    const key = `${Math.floor(x / chunkSize)}:${Math.floor(z / chunkSize)}:${glow}:${Number(castsShadow)}`;
    let batch = this.batches.get(key);
    if (!batch) {
      let material = this.materials.get(glow);
      if (!material) {
        material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: glow ? .5 : .82, metalness: .05, emissive: 0xffffff, emissiveIntensity: glow });
        finishMaterial(material, this.uniforms);
        this.materials.set(glow, material);
      }
      batch = { material, castsShadow, boxes: [] };
      this.batches.set(key, batch);
    }
    batch.boxes.push([x, y, z, w, h, d, rotation, color, finish, profile, facade]);
  }
  build(parent: THREE.Group): void {
    const matrix = new THREE.Matrix4(); const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion(); const scale = new THREE.Vector3(); const axis = new THREE.Vector3(0, 1, 0); const color = new THREE.Color();
    const canopy = this.uniforms;
    let shapedDepth: THREE.MeshDepthMaterial | undefined;
    for (const [key, batch] of this.batches) {
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      geometry.setAttribute('cityFinish', new THREE.InstancedBufferAttribute(Uint8Array.from(batch.boxes, b => b[8]), 1));
      geometry.setAttribute('cityRooms', new THREE.InstancedBufferAttribute(Uint8Array.from(batch.boxes, b => Number(!!b[10])), 1));
      const profiles = new Int8Array(batch.boxes.length * 4);
      const planAxes = new Int8Array(batch.boxes.length);
      geometry.setAttribute('cityProfile', new THREE.InstancedBufferAttribute(profiles, 4, true));
      geometry.setAttribute('cityPlan', new THREE.InstancedBufferAttribute(planAxes, 1));
      const mesh = new THREE.InstancedMesh(geometry, batch.material, batch.boxes.length);
      mesh.name = `city-chunk:${key}`;
      batch.boxes.forEach((b, i) => {
        const profile = b[9];
        profiles[i*4] = profile ? Math.round(profile[0]*127) : 127;
        profiles[i*4+1] = profile ? Math.round(profile[1]*127) : 127;
        if (profile) {
          profiles[i*4+2] = Math.round(profile[2]*254); profiles[i*4+3] = Math.round(profile[3]*254);
          if (profile[4]) planAxes[i] = planCodes[profile[4]];
        }
        position.set(b[0], b[1], b[2]); scale.set(b[3], b[4], b[5]); rotation.setFromAxisAngle(axis, b[6]);
        matrix.compose(position, rotation, scale); mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setHex(b[7]));
      });
      mesh.castShadow = batch.castsShadow; mesh.receiveShadow = true;
      if (mesh.castShadow && batch.boxes.some(b => b[9] || b[8] === Finish.foliage || b[8] === Finish.blossom || b[8] === Finish.needles)) {
        if (!shapedDepth) {
          shapedDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
          shapedDepth.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, canopy);
            shader.vertexShader = 'attribute float cityFinish, cityPlan; attribute vec4 cityProfile; uniform float uBare,uWind,uWeatherTime,uSnowCover; uniform vec4 uSeason;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + shapeCityVertex);
          };
        }
        mesh.customDepthMaterial = shapedDepth;
      }
      mesh.computeBoundingBox(); mesh.computeBoundingSphere(); parent.add(mesh);
    }
  }
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function tint(hex: number, factor: number): number {
  return new THREE.Color(hex).multiplyScalar(factor).getHex();
}

function drawStreetSign(ctx: CanvasRenderingContext2D, text: string, color: string, background: string, subtitle: string): void {
  ctx.fillStyle = background; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.strokeRect(14, 14, 996, 228);
  const theater = /PALACE|SAINT ELECTRIC|BLUE HOUR/.test(text);
  const transit = /FERRY TERMINAL|FREIGHT EXCHANGE/.test(text);
  if (theater) {
    ctx.lineWidth = 2; ctx.strokeRect(25, 25, 974, 206);
    ctx.fillStyle = color;
    for (let i = 0; i < 32; i++) { ctx.fillRect(39 + i * 30, 30, 7, 6); ctx.fillRect(39 + i * 30, 220, 7, 6); }
  } else if (transit) {
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) { ctx.fillRect(35, 68 + i * 38, 38 + i * 9, 9); ctx.fillRect(945 - i * 9, 68 + i * 38, 38 + i * 9, 9); }
  }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = theater ? 'bold 94px Georgia, serif' : '700 88px "Arial Narrow", "Helvetica Neue", sans-serif';
  const factor = Math.min(1, (transit ? 810 : 925) / ctx.measureText(text).width);
  ctx.save(); ctx.translate(512, subtitle ? 105 : 130); ctx.scale(factor, 1); ctx.fillText(text, 0, 0); ctx.restore();
  if (subtitle) { ctx.font = '25px monospace'; ctx.fillText(subtitle, 512, 197); }
}

function signTexture(text: string, color: string, background: string, subtitle = '', style?: SignStyle): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  if (style) drawAddressSign(ctx, text, subtitle, style);
  else drawStreetSign(ctx, text, color, background, subtitle);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.8)'); gradient.addColorStop(0.23, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(0.65, 'rgba(255,255,255,0.10)'); gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** Shared production geometry for a signed address, including its street fixtures. */
export function buildNamedExterior(o: Collider, district: CityDistrictId, b: CityBox, structure: CityBox,
  sign: (title: string, x: number, y: number, z: number, w: number, h: number, fg: string, bg: string, flat: boolean, sub?: string, style?: SignStyle) => void,
  pool: (x: number, z: number, color: number, size: number, strength: number, stretch?: number) => void): void {
  if (!o.sign) return;
  const { x, z, width: w, depth: d, height: h } = o;
  const c = o.color ?? 0x56665e; const accent = o.accent ?? 0xbbab7e;
  const variant = Math.abs(Math.round(x * 17 + z * 31 + h * 7));
  const finish = o.kind === 'rowhouse' ? Finish.brick : o.kind === 'warehouse' || o.kind === 'garage' ? Finish.steel
    : o.kind === 'club' || o.kind === 'diner' ? Finish.glass : Finish.limestone;
  const roofing = district === 'low-ward' ? [0x68514c, 0x625958, 0x4c575b] : district === 'crown-hill' ? [0x526973, 0x6a7778, 0x657b79]
    : district === 'blackglass' ? [0x46394b, 0x54455b, 0x424856] : [0x42545b, 0x4c595b, 0x596360];
  // A shallow foundation meets the paving. The former 44 cm plinth buried
  // the bottoms of garage doors and presented a step across their thresholds.
  b(0x273b3e, x, 0.08, z, w + 0.36, 0.16, d + 0.36);
  const individual = buildLandmarkShell(structure, o, district);
  if (!individual) {
    structure(c, x, h / 2, z, w, h, d, 0, 0, finish);
    b(tint(c, 1.18), x, h - 0.25, z, w + 0.24, 0.5, d + 0.24);
    b(roofing[variant % 3], x, h + 0.05, z, w - 0.65, 0.3, d - 0.65, 0, 0, Finish.roof);
    for (const side of [-1, 1]) {
      b(tint(c, 0.94), x + side * (w / 2 - 0.17), h + 0.4, z, 0.35, 0.8, d);
      b(tint(c, 0.94), x, h + 0.4, z + side * (d / 2 - 0.17), w, 0.8, 0.35);
    }
    dressBuilding((color, px, py, pz, bw, bh, bd, ...finish) => {
      // The diner's low checker trim must stop at the new central doorway.
      if (o.kind === 'diner' && pz - bd / 2 > z + d / 2 && py + bh / 2 < 3.5 && Math.abs(px - x) - bw / 2 < 2.1) return;
      structure(color, px, py, pz, bw, bh, bd, ...finish);
    }, o, district, variant);
  }
  b(tint(c, 0.78), x, 0.9, z, w + 0.06, 1.7, d + 0.06);
  // The old flood line survives on every port building.
  b(0x837c60, x, 1.55, z, w + 0.12, 0.12, d + 0.12);
  const { count, pitch } = facadeBays(w, individual ? streetWingFinish(o) : finish);
  const entrance = namedDoorway(o), bays = o.kind === 'garage' ? garageDoorOffsets(o) : [];
  for (let i = 0; i <= count; i += count > 9 ? 2 : 1) {
    const px = (i - count / 2) * pitch;
    const overBay = bays.some(door => Math.abs(door-px) < Math.min(4.3,w*.325)+.35);
    const low = overBay ? 5.68 : Math.abs(px-entrance.offset)<entrance.opening/2+.38 ? 3.55 : .45;
    if (h-.45>low) b(tint(c,.84),x+px,(low+h-.45)/2,z+d/2+.02,.28,h-.45-low,.12);
    if (!individual) b(tint(c, .84), x + px, h / 2, z - d / 2 - .02, .28, h - .9, .12);
  }
  if (o.kind === 'rowhouse' && o.id.startsWith('city-')) {
    // The end wall of the street wing leaves the shop entrance and its sign clear.
    const wing = Math.max(5.4, Math.min(d * .26, 8.2));
    accessGallery((px, pz, bw, bd, low, high, color, finish, shape, glow, yaw) =>
      b(color, px, (low + high) / 2, pz, bw, high - low, bd, glow, yaw, finish, shape),
      x + w / 2, z + d / 2 - wing / 2, Math.PI / 2, 3.25, 0, 0, h);
  }
  if (o.id === 'city-crown-headquarters') {
    for(let i=0;i<=count;i+=2) {
      const dx=(i-count/2)*pitch;
      if (Math.abs(dx-entrance.offset)<entrance.opening/2+.78) continue;
      b(0xc0b99d,x+dx,3.6,z+d/2+.29,.94,7.2,1.26);
    }
    b(0xcac2a4, x, 7.3, z + d / 2 - .4, w, .65, 2.4);
  }
  // Drains, service pipes and paint wear follow the building, never the drivable footprint.
  b(0x89917c, x - w / 2 - .055, h * .50, z + d / 2 - 2.1, .20, h, .20);
  const titleWidth = Math.min(w - 2, o.sign.length > 10 ? 25 : 18);
  const bg = o.kind === 'club' ? '#232b39' : '#273b37';
  const fg = `#${accent.toString(16).padStart(6, '0')}`;
  const subtitle = o.id === 'rook-venn' ? 'RECOVERY · REPAIR · REPOSSESSION' : o.id === 'mercer' ? 'COFFEE · PIE · OPEN ALL NIGHT' : o.id === 'saint-electric' ? 'BLACKGLASS · EST. 1987' : o.id === 'bell-auto' ? 'BREAKWATER BAY · TESS BELL' : o.id === 'north-depot' ? 'NIGHT FREIGHT · LOCAL RUNS' : '';
  const signZ = z + d / 2 - 2.65;
  // Two sleepers hold the sign tray above the roof membrane.
  for (const dx of [-titleWidth*.36,titleWidth*.36]) b(0x4c5353,x+dx,h+.39,signZ,.26,.57,3.55);
  b(0x24333b, x, h + .85, signZ, titleWidth + .54, .38, 4.55);
  const style=addressSignStyle(o,district);
  sign(o.sign, x, h + 1.06, signZ, titleWidth, 4.25, fg, bg, true, subtitle,style);
  sign(o.sign, x, h - 1.0, z + d / 2 + 0.16, titleWidth, 2.5, fg, bg, false,'',style);
  if (o.kind === 'club') {
    if (!individual) {
      b(accent, x, h + 0.9, z - d / 2 + 0.25, w, 0.08, 0.13, 1.6);
      for (const side of [-1, 1]) b(accent, x + side * (w / 2 - 0.25), h + 0.9, z, 0.13, 0.08, d, 1.4);
    } else b(accent, x, h + .18, z + d / 2, w, .11, .13, 1.4);
    b(accent, x, 3.8, z + d / 2 + 0.7, w - 3, 0.15, 1.5, 0.5);
    pool(x, z + d / 2 + 3, accent, w + 10, 0.22, 0.55);
  }
  if (o.kind === 'garage') {
    const doors = garageDoorOffsets(o);
    for (const dx of doors) {
      const doorWidth = Math.min(8.6, w * .65);
      b(0x21332f, x + dx, 2.5, z + d / 2 + 0.09, doorWidth, 5, 0.12);
      for (let y = 0.3; y < 4.8; y += 0.4) b(0x7d806b, x + dx, y, z + d / 2 + 0.17, doorWidth - .6, 0.16, 0.05);
      b(0x425048, x+dx, 5.48, z+d/2+.19, Math.min(5.9,doorWidth), .26,.44);
      b(0xf6c475, x + dx, 5.4, z + d / 2 + 0.5, Math.min(5.7, doorWidth), 0.16, 0.3, 0.9);
      pool(x + dx, z + d / 2 + 4, 0xffb85d, 16, 0.26);
    }
  }
  if (o.kind === 'diner') {
    const opening = 4.2, sillWidth = (w + 1 - opening) / 2, glassWidth = (w - 2 - opening) / 2;
    for (const side of [-1, 1]) {
      b(0x485c54, x + side * (opening + sillWidth) / 2, 1.2, z + d / 2 + 0.3, sillWidth, 0.35, 1);
      b(0xdaaa69, x + side * (opening + glassWidth) / 2, 3.3, z + d / 2 + 0.2, glassWidth, 2.1, 0.15, 0.36);
    }
    const panes = Math.ceil(glassWidth / 2.1);
    for (const side of [-1,1]) for (let i=0; i<=panes; i++) {
      const dx = side*(opening/2 + i*glassWidth/panes);
      b(0xc0c1a6, x+dx,3.3,z+d/2+.28,.13,2.23,.12);
    }
    for (let dx = -w / 2; dx < w / 2; dx += 2) b(Math.floor(dx) % 4 ? 0x9e5e47 : 0xc6bca0, x + dx + 1, 4.9, z + d / 2 + 1.2, 1.95, 0.25, 2.8);
    pool(x, z + d / 2 + 5, 0xffc17e, 30, 0.3, 0.55);
  }
  dressNamedEntrance(b, o);
  dressLandmarkLife(b, o);
}

export function createCity(scene: THREE.Scene, uniforms = cityUniforms()): CityView {
  const root = new THREE.Group(); root.name = 'vesper-bay'; scene.add(root);
  const batch = new CityBatch(uniforms); const rand = seededRandom(19981016);
  const { minX, maxX, minZ, maxZ } = WORLD.bounds;
  const width = maxX - minX, depth = maxZ - minZ, centerX = (minX + maxX) / 2, centerZ = (minZ + maxZ) / 2;
  const relayLamp = new THREE.Mesh(new THREE.BoxGeometry(.58,.21,.49), new THREE.MeshBasicMaterial({color:0xf3a343}));
  relayLamp.position.set(255.6,2.54,-55.6); root.add(relayLamp);
  const surfaces: THREE.Material[] = []; const textures: THREE.Texture[] = [];
  const glow = glowTexture(); textures.push(glow);
  const glowGeometry = new THREE.PlaneGeometry(1, 1);
  const signGeometry = new THREE.PlaneGeometry(1, 1);
  const signMaterials = new Map<string, THREE.MeshBasicMaterial>();
  const pools: (CityLamp & { stretch: number })[] = [];
  const streetLamps: CityLamp[] = [];
  const trees: TreeSite[] = [];
  const buildingLots = new Set<Collider>(), buildingMasses: LightBlocker[] = [];
  const shopfronts = namedFrontages(WORLD.obstacles);

  function b(c: number, x: number, y: number, z: number, w: number, h: number, d: number, e = 0, r = 0, finish: FinishId = Finish.paint, profile?: RoofProfile): void {
    batch.box(c, x, y, z, w, h, d, e, r, finish, profile);
  }
  function structure(c: number, x: number, y: number, z: number, w: number, h: number, d: number, e = 0, r = 0, finish: FinishId = Finish.paint, profile?: RoofProfile): void {
    const wall = !profile || profile[4] === 'front' || profile[4] === 'back';
    batch.box(c, x, y, z, w, h, d, e, r, finish, profile, wall && w >= 2.4 && d >= 2.4 && h >= 2.65);
    // The 2.5 m sky-light grid resolves roof volumes. Individual mullions and trim use live shadows.
    if (w >= 1 && d >= 1 && h >= .35) buildingMasses.push({ x, z, width: w, depth: d, height: h, base: y - h / 2, rotation: r, profile });
  }
  function pool(x: number, z: number, color: number, size = 15, strength = 0.3, stretch = 1, height = 4.5): void {
    pools.push({ x, z, color, size, strength, stretch, height });
  }
  function buildPools(): void {
    const material = new THREE.MeshBasicMaterial({ map: glow, color: 0xffffff, transparent: true, opacity: .23, depthWrite: false, blending: THREE.AdditiveBlending });
    material.onBeforeCompile = shader => {
      shader.uniforms.uWet = uniforms.uWet;
      shader.uniforms.uWeatherTime = uniforms.uWeatherTime;
      shader.uniforms.uRain = uniforms.uRain;
      shader.fragmentShader = 'uniform float uWet,uWeatherTime,uRain;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 q=vMapUv-.5;
        float phase=uWeatherTime*uRain;
        float ripple=.56+.27*sin(q.y*191.+sin(q.x*37.+q.y*23.-phase*.65)*3.2+phase*1.7)+.17*sin(q.y*71.-q.x*53.+phase);
        float reflection=exp(-abs(q.x+.012*sin(q.y*39.+phase))*33.)*exp(-abs(q.y+.07)*5.3)*ripple;
        diffuseColor.a *= .54+uWet*.34;
        diffuseColor.rgb *= 1. + uWet*reflection*2.65;`);
    };
    const groups = new Map<string, typeof pools>();
    for (const item of pools) {
      const key = `${Math.floor(item.x / LIGHT_POOL_CHUNK_SIZE)}:${Math.floor(item.z / LIGHT_POOL_CHUNK_SIZE)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    }
    const dummy = new THREE.Object3D(), color = new THREE.Color();
    dummy.rotation.x = -Math.PI / 2;
    for (const [key, items] of groups) {
      const mesh = new THREE.InstancedMesh(glowGeometry, material, items.length); mesh.name = `city-light-pools:${key}`;
      items.forEach((item, i) => {
        dummy.position.set(item.x, .15, item.z); dummy.scale.set(item.size, item.size * item.stretch, 1); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.setHex(item.color).multiplyScalar(item.strength / .23));
      });
      mesh.renderOrder = 1; mesh.computeBoundingSphere(); root.add(mesh);
    }
  }
  function sign(text: string, x: number, y: number, z: number, w: number, h: number, color: string, background = '#17292b', flat = true, subtitle = '', style?: SignStyle): THREE.Mesh {
    const key = `${text}:${color}:${background}:${subtitle}:${style??''}`;
    let material = signMaterials.get(key);
    if (!material) {
      const tex = signTexture(text, color, background, subtitle,style); textures.push(tex);
      material = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, toneMapped: false });
      signMaterials.set(key, material); surfaces.push(material);
    }
    const mesh = new THREE.Mesh(signGeometry, material); mesh.position.set(x, y, z); mesh.scale.set(w, h, 1);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    root.add(mesh); return mesh;
  }
  function stripe(x: number, z: number, w: number, d: number, color = 0xa5a591): void {
    const onRoad = WORLD.roads.vertical.some(road => Math.abs(road - x) < 7.1) || WORLD.roads.horizontal.some(road => Math.abs(road - z) < 7.1);
    if (onRoad && railwayAt(x, z, Math.max(w, d) / 2)) return;
    b(color, x, onRoad ? 0.074 : 0.138, z, w, 0.012, d, 0, 0, Finish.roadPaint);
  }

  // A raised piece of city ends at the seawall. Its geometry makes the harbor boundary readable.
  b(0x213538, centerX, -1.2, centerZ, width, 2.2, depth);
  b(0x566064, centerX, -0.22, centerZ, width, 0.42, depth, 0, 0, Finish.paving);
  b(0x62685c, centerX, -0.2, maxZ + .4, width, 1.2, 1.4);
  b(0x414f4b, centerX, -0.9, maxZ + 1.3, width, 2.6, 0.5);
  b(0x746a54, centerX, 0.08, maxZ - .4, width, 0.18, 0.7);

  // Authored paving inside the four central blocks and the quay.
  for (const x of [-40, 40]) for (const z of [-40, 40]) b(0x586365, x, 0.01, z, 64, 0.12, 64, 0, 0, Finish.paving);
  b(0x4c5b5b, -43, 0.085, 43, 58, 0.07, 53, 0, 0, Finish.paving);
  b(0x303d42, 49, 0.09, -46, 45, 0.05, 23, 0, 0, Finish.asphalt);
  b(0x56615a, centerX, -0.015, maxZ - 12.5, width, 0.08, 25);

  // Distinct paving, alleys and service courts give the expansion usable
  // negative space. The enlarged districts never become an empty grass field.
  for (const block of CITY_BLOCKS) {
    if (block.x === -200 && block.z === 40) {
      textures.push(buildWeighbridge(root, b, pool));
      // The service cabinet faces the road so the return lamp reads from the driver seat.
      b(0x555e59,251.9,.10,-54,8,.15,11.2);
      for (const z of [-59.3,-48.7]) b(0xc5ad74,251.95,.19,z,7.9,.03,.16);
      b(0xc5ad74,255.8,.19,-54,.15,.03,10.5);
      for (let i=0;i<5;i++) b(0xb8995e,255.0,.19,-57.4+i*1.7,.13,.035,1.55,0,.48);
      b(0x485d57,255.6,1.16,-55.5,2.1,2.25,.85);
      b(0x89968a,255.6,2.36,-55.5,2.3,.18,1.05);
      for (let slat = 0; slat < 5; slat++) b(0x293d3c,255.6,1.01+slat*.16,-55.96,1.25,.075,.09);
      b(0x344945,254.8,2.02,-55.5,.95,.5,.83);
      pool(254,-54.5,0xb9e3af,10,.34);
      continue;
    }
    const surface = block.districtId === 'crown-hill' ? 0x7a826e : block.districtId === 'low-ward' ? 0x786960
      : block.districtId === 'municipal-core' ? 0x7a8584 : block.districtId === 'blackglass' ? 0x4a4856 : 0x626763;
    const seed = addressSeed(block.id);
    const park = block.districtId === 'crown-hill' && !block.landmarkId && (seed % 4 !== 0);
    b(park ? 0x758063 : surface, block.x, .01, block.z, block.width + 3, .12, block.depth + 3, 0, 0, park ? Finish.lawn : Finish.paving);
    if (block.width < 50 || block.depth < 50) continue;
    const lane = tint(surface, .73), paving = block.landmarkId || !park ? lane : 0x9d957e;
    // Lanes come from the shared block plan that kerb openings and street furniture also use.
    // Lanes along the block's depth sit lowest; crossing lanes step up a few millimetres to avoid z-fighting.
    for (const item of blockLanes(block)) {
      const y = item.depth === block.depth ? .078 : block.landmarkId ? .08 : .084;
      b(paving, item.x, y, item.z, item.width, .035, item.depth, 0, 0, Finish.setts);
    }
    for (let i = 0; i < 7; i++) {
      const dx = (rand() - .5) * (block.width - 5), dz = (rand() - .5) * (block.depth - 5);
      b(tint(surface, i % 3 ? .85 : .69), block.x + dx, .09, block.z + dz, .35 + rand() * 2, .02, .3 + rand() * 1.2, 0, 0, Finish.paving);
    }
  }

  // A shared street plan gives asphalt, kerbs and paving the same openings.
  buildStreetNetwork(b, railwayAt);
  // Centerline paint stops at junctions and the connected railway corridor.
  for (const x of WORLD.roads.vertical) {
    for (const side of [-1, 1]) {
      for (let z = minZ + 9; z < maxZ - 4; z += 7) {
        if (WORLD.roads.horizontal.some(r => Math.abs(z - r) < 13)) continue;
        stripe(x + side * 0.13, z, 0.08, 3.4, 0x9d8b5f);
      }
    }
  }
  for (const z of WORLD.roads.horizontal) {
    for (const side of [-1, 1]) {
      for (let x = minX + 6; x < maxX - 1; x += 7) {
        if (WORLD.roads.vertical.some(r => Math.abs(x - r) < 13)) continue;
        stripe(x, z + side * 0.13, 3.4, 0.08, 0x9d8b5f);
      }
    }
  }
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) {
    // Worn zebra crossings leave broad sightlines at every junction.
    for (let i = -5; i <= 5; i += 1.7) {
      for (const s of [-1, 1]) {
        stripe(x + i, z + s * 10.2, 0.88, 3.6, 0x98a396);
        stripe(x + s * 10.2, z + i, 3.6, 0.88, 0x98a396);
      }
    }
    for (const s of [-1, 1]) { stripe(x + 3.5 * s, z + s * 14, 5.5, 0.17); stripe(x + s * 14, z - 3.5 * s, 0.17, 5.5); }
  }
  // Sparse resurfacing seams. Standing water is continuous with the asphalt finish.
  for (let i = 0; i < 300; i++) {
    const vertical = i % 2 === 0, lanes = vertical ? WORLD.roads.vertical : WORLD.roads.horizontal;
    const lane = lanes[i % lanes.length];
    const along = (vertical ? minZ : minX) + 7 + rand() * ((vertical ? depth : width) - 14); const cross = (rand() - 0.5) * 10;
    const x = vertical ? lane + cross : along; const z = vertical ? along : lane + cross;
    const angle = rand() * .35;
    if (railwayAt(x, z, 1.3)) continue;
    b(0x35444b, x, .057, z, vertical ? .18 : 1.8, .012, vertical ? 2.4 : .18, 0, angle, Finish.asphalt);
  }

  function container(o: Collider): void {
    const c = o.color ?? 0x7c674d;
    b(tint(c, 0.75), o.x, o.height / 2 + 0.1, o.z, o.width, o.height, o.depth);
    b(c, o.x, o.height + 0.13, o.z, o.width, 0.2, o.depth);
    for (let x = -o.width / 2 + 0.6; x < o.width / 2; x += 0.8) {
      b(tint(c, 1.08), o.x + x, o.height / 2 + 0.1, o.z + o.depth / 2 + 0.015, 0.14, o.height - 0.3, 0.06);
      b(tint(c, 1.08), o.x + x, o.height + 0.25, o.z, 0.12, 0.1, o.depth - 0.3);
    }
    for (const side of [-1, 1]) for (const z of [-o.depth * 0.26, o.depth * 0.26]) b(0xa4a18a, o.x + side * (o.width / 2 + 0.025), o.height / 2, o.z + z, 0.06, o.height - 0.4, 0.1);
    sign('VB 98', o.x, o.height + 0.26, o.z, Math.min(6, o.width - 1), 2, '#d0c6a5', '#384a49');
  }
  function fence(o: Collider): void {
    b(0x4b5a55, o.x, o.height * .35, o.z, o.width, o.height * .7, o.depth);
    const alongX = o.width > o.depth; const length = alongX ? o.width : o.depth;
    for (let i = -length / 2; i <= length / 2; i += 3) {
      b(0x949b84, o.x + (alongX ? i : 0), o.height / 2, o.z + (alongX ? 0 : i), 0.14, o.height, 0.14);
    }
    b(0x9b9e84, o.x, o.height, o.z, alongX ? o.width : 0.08, 0.08, alongX ? 0.08 : o.depth);
  }
  function tree(x: number, z: number, h: number): void {
    trees.push(plantStreetTree(b, x, z, h));
  }
  function streetProp(o: Collider): boolean {
    const { x, z, width: w, depth: d, height: h } = o;
    const c = o.color ?? 0x617666;
    if (o.kind === 'tree') {
      tree(x, z, h);
    } else if (o.kind === 'dumpster') {
      buildRefuseSkip(b, o);
    } else if (o.kind === 'barricade') {
      for (const dx of [-w * .37, w * .37]) {
        b(0x646956, x + dx, h * .42, z, .25, h * .84, d);
        b(0x3c4b43, x + dx, .13, z, 1, .25, d + .2);
      }
      b(0xd3b87a, x, h * .8, z, w, .38, .3);
      for (let dx = -w / 2 + .3; dx < w / 2; dx += .8) b(0x6b5740, x + dx, h * .8, z + .17, .35, .38, .02);
    } else if (o.kind === 'planter') {
      gardenFeature(b, o);
    } else if (o.kind === 'stall') {
      marketStall(b,o);
    } else if (o.kind === 'monument') {
      if (o.id.includes('memorial')) {
        b(0x4f6059, x, .25, z, w, .5, d);
        b(c, x, h / 2, z, w * .36, h, d * .5);
        for (let y = 1.3; y < h - .4; y += .4) b(0x3a504c, x, y, z + d * .26, w * .28, .05, .03);
        b(0xb7ae83, x, h + .1, z, w * .4, .2, d * .55);
      } else {
        gardenFountain(partsAt(b,x,z),Math.min(w,d));
      }
    } else if (o.kind === 'tank') {
      serviceTank(partsAt(b,x,z),w,d,h,c);
    } else return false;
    return true;
  }
  function building(o: Collider): void {
    if (o.kind === 'street-detail') return;
    if (o.id === 'bell-infield') return;
    if (o.id.startsWith('railway-buffer-')) return;
    if (o.id.startsWith(OVERPASS_PILLAR_PREFIX)) return;
    if (o.id === 'busker-amp' || o.id === 'busker-case') {
      const p = partsAt(b, o.x, o.z);
      if (o.id === 'busker-amp') {
        p(0,0,1.08,.70,.12,.95,0x343735,Finish.paint);
        p(0,.348,.92,.035,.22,.80,0x969383,Finish.zinc);
        for (let row = 0; row < 4; row++) p(0,.37,.90,.026,.29+row*.13,.32+row*.13,0x5e5f56,Finish.steel);
        p(0,0,.39,.10,.95,1.035,0xaa9274,Finish.paint);
        for (const knob of [-.29,-.12,.05]) p(knob,.22,.07,.07,.95,1.0,0xc6bda3,Finish.paint);
      } else {
        p(0,0,1.75,.78,.12,.25,0x544039,Finish.paint);
        p(0,.04,1.61,.61,.25,.27,0x986570,Finish.paint);
        p(0,-.31,1.68,.13,.25,.48,0x503f40,Finish.paint);
        p(0,-.23,1.54,.04,.27,.44,0x986570,Finish.paint);
        for (const latch of [-.61,.61]) p(latch,.38,.12,.065,.17,.28,0xd2b583,Finish.zinc);
        p(.30,.06,.29,.14,.27,.29,0x98a889,Finish.paint);
        p(-.20,.12,.09,.09,.27,.30,0xd3b57a,Finish.zinc);
      }
      return;
    }
    if (streetProp(o)) return;
    if (o.kind === 'container') { container(o); return; }
    if (o.kind === 'fence') { fence(o); return; }
    if (o.kind === 'wall' || o.kind === 'cover') {
      const color = o.color ?? 0x8c9586;
      b(color, o.x, o.height / 2, o.z, o.width, o.height, o.depth);
      b(tint(color, 1.13), o.x, o.height + .07, o.z, o.width + .05, .14, o.depth + .05);
      if (o.kind === 'wall') {
        b(0x687b76, o.x, .43, o.z, o.width + .03, .85, o.depth + .03);
        b(0xbca177, o.x, 1.35, o.z, o.width + .04, .12, o.depth + .04);
      } else if (o.id.includes('lockers')) {
        for (let dz = -2; dz <= 2; dz += 1) {
          b(0xa5b9a5, o.x - o.width / 2 - .03, 1.2, o.z + dz, .06, .22, .12);
          b(0x344e4e, o.x - o.width / 2 - .04, .9, o.z + dz - .45, .05, 1.75, .04);
        }
      }
      return;
    }
    if (o.kind === 'utility') {
      buildYardFreight(b, o, rand);
      return;
    }
    const { x, z, width: w, depth: d, height: h } = o;
    const district = districtAt(x, z)?.id ?? 'breakwater';
    buildingLots.add(o);
    if (!o.sign) {
      dressCourt(b, o, district);
      const title = shopfronts.get(o.id);
      buildNeighborhoodBuilding(structure, o, district, WORLD.roads,
        (px, pz, color, size, strength, height) => pool(px, pz, color, size, strength, 1, height),
        title ? (px, pz, width, depth, y, angle) => {
          const mesh = sign(title, px, y, pz, width, depth, '#ebd8ad', district === 'blackglass' ? '#463449' : '#304444');
          mesh.rotateZ(angle);
        } : undefined);
      return;
    }
    buildNamedExterior(o, district, b, structure, sign, pool);
  }
  for (const o of WORLD.obstacles) building(o);

  // Authored public spaces have silhouettes and ground details beyond the
  // shared block kits. Their south approaches remain free for playable jobs.
  const districtSigns = new Set<string>();
  for (const site of CITY_LANDMARKS) {
    if (site.site === 'existing') continue;
    const { x, z } = site.block;
    const district = CITY_DISTRICTS.find(item => item.id === site.districtId)!;
    const fg = `#${district.color.toString(16).padStart(6, '0')}`;
    b(site.site === 'park' ? 0x788263 : 0x687277, x, .09, z + 23, 39, .07, 13, 0, 0, Finish.paving);
    for (const dx of [-6, 6]) stripe(x + dx, z + 29, .14, 13, 0xa8ae8e);
    if (!districtSigns.has(site.districtId)) {
      sign(district.name.toUpperCase(), x, .17, z + 34, 30, 2.9, fg, '#364c48');
      districtSigns.add(site.districtId);
    }
    if (site.site === 'memorial') {
      sign('THE LONG NIGHT · 1989', x, .18, z + 11, 27, 3.4, '#c7c6ab', '#56665b');
      for (const dx of [-14, 14]) {
        b(0x7c7053, x + dx, .65, z + 5, 6, .2, 1.2);
        b(0x6f6b51, x + dx, 1.05, z + 4.5, 6, .9, .18);
        for (const leg of [-2.2, 2.2]) b(0x3d524b, x + dx + leg, .3, z + 5, .23, .6, 1);
      }
      for (let dx = -5; dx <= 5; dx++) b(dx % 2 ? 0xd7bd7f : 0xb98c62, x + dx, .2, z - 2.5, .15, .3, .15, .35);
    } else if (site.site === 'park') {
      b(0x687e57, x, .1, z - 10, 47, .08, 43, 0, 0, Finish.lawn);
      b(0xb8aa8f, x, .15, z - 10, 8, .04, 50, 0, 0, Finish.paving);
      b(0xb8aa8f, x, .16, z - 10, 51, .04, 6, 0, 0, Finish.paving);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        parterre(partsAt(b,x,z),sx,sz);
      }
      sign('HIGHWATER GARDENS', x, .19, z + 11, 28, 3, '#d3d1ad', '#5f705a');
    } else if (site.site === 'housing') {
      basketballCourt(partsAt(b,x,z));
    } else if (site.site === 'civic') {
      surveyRose(partsAt(b,x,z));
    } else if (site.site === 'shipyard') {
      const p=partsAt(b,x,z);
      // The wash-down channel runs beside the laydown area. Its grille is flush with the yard.
      p(5.4,9,1.06,24,.119,.153,0x3c4b4d,Finish.paint);
      for(const u of [4.91,5.89]) p(u,9,.10,24,.152,.177,0x9c9584,Finish.paint);
      for(let i=0;i<43;i++) p(5.4,-2.75+i*.55,.91,.14,.152,.17,0x7b8075,Finish.paint);
      for(const t of [-1,1]) {
        p(-5.1+t*4.18,6,.15,14.2,.139,.161,0xb69c70,Finish.roadPaint);
        p(-5.1,6+t*7.1,8.5,.16,.139,.161,0xb69c70,Finish.roadPaint);
      }
      serviceBayWear(b,x-5.1,z+5.0,.138,7.45);
    } else if (site.site === 'terminal') {
      const terminal=WORLD.obstacles.find(o=>o.id==='city-ferry-terminal');
      if(terminal) {
        const { x: u, z: v } = ferryBoardingWindow(terminal), p = partsAt(b, u, v);
        // A pair of open shutters and a worn ticket sill under the last-sailing board.
        p(0,-.68,2.65,.14,.95,2.25,0x374945,Finish.paint);
        for (const side of [-1,1]) p(side*1.05,-.49,.46,.22,1.02,2.23,0x8e9d88,Finish.weatherboard);
        p(0,-.40,2.85,.65,.93,1.04,0xaa926c,Finish.zinc);
        p(.62,-.38,.37,.31,1.04,1.28,0x61736d,Finish.paint);
        for(const dx of [-3.4,3.4]) p(dx,0,.23,1.70,4.83,5.19,0x475853,Finish.paint);
        p(0,0,10.98,2.29,5.18,5.43,0x414f4d,Finish.paint);
        sign('LAST FERRY · 23:10',u,5.446,v,10.80,2.14,'#e6d3a4','#364d4d');
      }
      const p=partsAt(b,x,z);
      for(const sx of [-1,1]) {
        p(sx*6.3,9,.18,22,.145,.164,0xc0b89b,Finish.roadPaint);
        for(let i=0;i<6;i++) p(sx*9.1,1+i*3.4,4.8,.18,.145,.164,0xbeaf89,Finish.roadPaint);
      }
    } else if (site.site==='freight') {
      const exchange=WORLD.obstacles.find(o=>o.id==='city-freight-exchange');
      if(exchange) freightApron(partsAt(b,exchange.x,exchange.z+exchange.depth/2),exchange.width);
    } else if (site.site === 'market' || site.site === 'night-market') {
      for (const dx of [-22, 22]) for (const dz of [-17, 1, 19]) pool(x + dx, z + dz, site.site === 'market' ? 0xeac282 : 0xd49fc7, 14, .15);
      marketLights(partsAt(b,x,z),site.site==='night-market');
    }
  }
  buildRailway(b);
  buildOverpassFootings(b, pool);

  // Crown's service yard is a physical encounter space, including the usable
  // cutaway shelter. Low perimeter panels contrast with opaque cover stacks.
  b(0x56615a, 201.5, .08, 40, 61, .1, 58);
  for (let x = 174; x < 230; x += 7) for (let z = 14; z < 68; z += 9) {
    b((x + z) % 3 ? 0x4e5b55 : 0x5c655a, x, .14, z, 6.8, .015, 8.8);
  }
  for (const z of [24, 38]) {
    b(0x65746e, 170.6, 1.8, z, .8, 3.6, .8);
    b(0xd8a16e, 170.6, 3.65, z, .95, .16, .95, .25);
  }
  b(0x59685f, 170.6, 3.85, 31, .8, .38, 15);
  sign('CROWN SERVICE YARD', 187, .18, 35.4, 24, 3.2, '#e1d2ab', '#4a5650');
  sign('STAFF ONLY', 176.5, .18, 30.5, 9, 2.5, '#d6bd95', '#4c5b54');
  for (let z = 26; z <= 36; z += 2) stripe(169.5, z, 2.3, .5, 0xd1af72);
  for (const x of [212.4, 216.6]) {
    b(0x486e74, x, 1.15, 69.2, .35, 2.3, .35);
    b(0x9cc8bd, x, 2.35, 69.2, .5, .14, .5, .6);
  }
  sign('SERVICE EXIT', 214.5, .18, 72, 9.5, 1.8, '#adcabd', '#3d5551');
  // Worn maintenance marks lead behind the stack to the quieter east passage.
  for (const [x, z, w, d] of [[214.5, 65, 3, .14], [222, 65, 4, .14], [230.5, 64, .14, 3], [230.5, 56, .14, 3], [230.5, 48, .14, 3], [224, 45, 4, .14]]) stripe(x, z, w, d, 0xa2b8a4);
  for (const z of [47, 63]) {
    b(0x92bfb3, 231.45, .9, z, .16, .16, .7, .65);
    pool(230.3, z, 0x9ec7ba, 6, .14, 1.8);
  }
  b(0xc5c3a4, 217, .25, 42, 3.4, .1, 1.3);
  b(0xb5d5bc, 215.5, 2.55, 42, .18, .13, .18, .65);
  b(0xb5d5bc, 218.5, 2.55, 42, .18, .13, .18, .65);

  b(0x626e66, 217, .145, 30, 23, .1, 23);
  for (let x = 207; x < 228; x += 2.5) for (let z = 20; z < 41; z += 2.5) {
    b(((x + z) * 2) % 5 ? 0x8c9585 : 0x7b887e, x, .205, z, 2.44, .02, 2.44);
  }
  // A shallow canopy leaves Kian, both doors and all movement paths visible.
  b(0x3f5a5c, 217, 3.8, 19.3, 24.4, .3, 4.3);
  for (const x of [206, 228]) b(0x728c82, x, 3.4, 20.7, .22, .75, .22);
  sign('WORKER SHELTER', 217, 4.02, 19.4, 19, 2.8, '#d7d8b5', '#314d4e');
  b(0xf2dab0, 217, 2.85, 18.6, 8, .12, .12, .8);
  sign('CLOCKING OUT IS NOT A FAVOR', 211, .24, 24, 7.8, 2, '#c7cab1', '#596b62');
  for (const x of [222, 224.3, 226]) {
    b(0xd1c5a5, x, 1.11, 22, .33, .22, .33);
    b(0x9b7858, x, 1.24, 22, .25, .03, .25);
  }
  b(0xb7b69b, 224, 1.09, 21.3, 1.6, .035, .65);
  pool(217, 30, 0xe8d8a6, 22, .22, .85);
  const shelterLight = new THREE.PointLight(0xffddaa, 24, 20, 2);
  shelterLight.position.set(216, 3, 25); root.add(shelterLight);
  // Roadside pickup bays let an escort reach a stopped car without standing in traffic.
  b(0x465c56, 147.5, .08, 60, 9, .1, 17);
  for (const x of [143.5, 151.5]) stripe(x, 60, .16, 16, 0xc2c5a2);
  sign('PICK-UP', 147.5, .18, 68, 8, 2, '#c5cfb0', '#3c514c');
  sign('EAST QUAY', 200, .15, 87.9, 33, 3.2, '#b0beb2', '#334d4e');
  const protectionBanner = sign('BREAKWATER · ON CALL', -44, 2.8, 26.85, 13, 1.2, '#d7d6a7', '#36574f', false);
  const protectionBay = sign('CREW REPAIRS · $25', -43, .18, 33, 22, 2.8, '#c3d8b4', '#3c4c48');
  const mercerBay = sign('MERCER RATE · $15', -43, .18, 33, 22, 2.8, '#c3d8b4', '#3c4c48');
  protectionBanner.visible = protectionBay.visible = mercerBay.visible = false;

  // Parking paint makes the two mission spaces obvious even without the objective marker.
  for (let x = 34; x <= 65; x += 6) { stripe(x, -48, 0.12, 8, 0x8c9b92); stripe(x, -55, 0.12, 3, 0x8c9b92); }
  stripe(49, -44, 35, 0.13, 0x8c9b92);
  for (let x = -64; x <= -22; x += 7) { stripe(x, 57, 0.13, 12, 0x8c8e6a); }
  stripe(-43, 63, 43, 0.13, 0x8c8e6a);
  for (const z of [37, 51]) { stripe(-43, z, 17, 0.14, 0xbdb58b); }
  for (const x of [-51.5, -34.5]) stripe(x, 44, 0.14, 14, 0xbdb58b);
  sign('KEEP CLEAR', -43, 0.14, 44, 12, 2.8, '#a49e72', '#3c4c48');

  // Act I sites have their own painted bays and working identities. Raised props
  // stay inside the shared workshop/depot/container collision footprints.
  const sites = CAMPAIGN_LOCATIONS;
  b(0x405b51, -110, 0.095, 64.5, 29, 0.09, 15);
  for (const x of [-116, -104]) stripe(x, sites.workshop.z - 2, .16, 10, 0xd2c792);
  stripe(sites.workshop.x, 71, 12, .16, 0xd2c792);
  sign('SERVICE BAY', -110, .17, 60.5, 13, 2.2, '#ded4a6', '#405b51');
  sign('BELL AUTO', -110, .18, 73, 17, 2.2, '#efd6a4', '#314b43');
  pool(-110, 65, 0xf6c275, 27, .22, .65);
  serviceBayWear(b,-116,60.2,.123,5.8);
  serviceBayWear(b,-104,59.9,.123,6.7);
  serviceBayWear(b,-53,30.8,.121,6.4);
  serviceBayWear(b,-35,30.1,.121,4.8);
  // Tess's tool bench and stacked tires sit against the closed workshop wall.
  b(0x9d674a, -120, 1.1, 55.3, 4.8, 2.2, 1.2);
  b(0xc0b295, -120, 2.26, 55.3, 5, .12, 1.4);
  for (const x of [-124.3, -122.8]) for (const y of [.3, .9, 1.5]) b(0x263331, x, y, 54.9, 1.2, .55, 1.2);

  b(0x514d3f, -43, .092, -94.3, 55, .075, 12.8);
  for (const x of [-57, -49, -41, -33, -25]) stripe(x, -94, .14, 9, 0xcfb87a);
  stripe(-42, -89.5, 34, .14, 0xcfb87a);
  sign('LOCAL DESPATCH', -43, .16, -98.6, 21, 2.6, '#e2c797', '#514d3f');
  for (const x of [-61, -43, -25]) {
    b(0x263933, x, 2.1, -100.95, 10, 4.2, .14);
    for (let y = .35; y < 4; y += .45) b(0x918a70, x, y, -100.84, 9.5, .12, .06);
    b(0xf6c275, x, 4.65, -100.65, 5.6, .14, .35, .8);
  }
  pool(-43, -92, 0xf1b967, 35, .22, .43);

  b(0x415959, sites.dockPickup.x + 1, .10, 92.2, 17, .08, 11);
  for (const x of [91, 99]) stripe(x, 91, .15, 9, 0xbbb990);
  stripe(95, 95.4, 8, .15, 0xbbb990);
  sign('RECOVERY', 95, .17, 96.9, 10.5, 2, '#c9ccb5', '#344d4f');
  pool(95, 91, 0x8fc4c2, 20, .2, .75);

  b(0x4b5144, sites.cargoDropoff.x, .10, 64, 23, .08, 16);
  for (const x of [108, 119]) stripe(x, 65, .16, 10, 0xd1b77e);
  stripe(113.5, 70, 11, .16, 0xd1b77e);
  sign('RECEIVING', 113, .18, 56.6, 17, 2.8, '#dfc38a', '#424d42');
  pool(114, 66, 0xe7b46b, 27, .2, .7);
  sign('EAST SLIP', 92, .17, 71, 10, 2.1, '#d8caa2', '#3c4b47');
  // A small refuge beside Mercer reads as a passenger stop, not another garage.
  for (const x of [37, 49]) stripe(x, sites.partnerDropoff.z, .14, 9, 0xaecab9);
  sign('STAFF PICK-UP', 43, .17, 50.7, 15, 2, '#bbd2bc', '#41554b');

  // Lamps are geometric silhouettes and soft baked-style pools, with only three real point lights.
  function lamp(x: number, z: number, side: number, cool = false): void {
    // Keep an existing light on its sidewalk, but move its base off a newly
    // opened driveway. The affected columns retain their light pools.
    const available = (along: number) => !drivewayAt(x, along, .65) && !railwayAt(x, along, .65);
    if (!available(z)) {
      const moved = Array.from({ length: 32 }, (_, i) => z + (Math.floor(i / 2) + 1) * (i % 2 ? -1 : 1))
        .find(along => available(along) && WORLD.roads.horizontal.every(road => Math.abs(road - along) > 14));
      if (moved === undefined) return;
      z = moved;
    }
    const lightColor = cool ? 0x8fcbcf : 0xe9b46a;
    b(0x283c3c, x, 0.3, z, 0.9, 0.6, 0.9);
    b(0x68756a, x, 3.6, z, 0.2, 7.2, 0.2);
    b(0x68756a, x + side * 1.0, 7.1, z, 2.1, 0.16, 0.16);
    b(0x233639, x + side * 1.8, 6.95, z, 1.6, 0.3, 0.65);
    b(lightColor, x + side * 1.8, 6.77, z, 1.3, 0.1, 0.49, 1.9);
    pool(x + side * 1.8, z, lightColor, 18, 0.19, 1.2, 6.7);
    streetLamps.push(pools[pools.length - 1]);
  }
  for (const x of WORLD.roads.vertical) {
    for (const z of [-111, -53, -18, 22, 57, 101]) lamp(x + 8.5, z, -1, x >= 0 && z < 0);
    for (const z of [-95, -34, 40, 93]) lamp(x - 8.5, z, 1);
    for (let z = -680; z <= -200; z += 80) {
      const cool = districtAt(x, z)?.id === 'blackglass' || districtAt(x, z)?.id === 'municipal-core';
      lamp(x + 8.6, z - 17, -1, cool);
      lamp(x - 8.6, z + 17, 1, cool);
      // Narrow sidewalk props leave the rest of the pavement clear for crowds.
      if (!drivewayAt(x + 9.1, z + 7, .4) && !railwayAt(x + 9.1, z + 7, .4)) {
        b(0x5c756a, x + 9.1, .7, z + 7, .7, 1.4, .7);
        b(0x2b443e, x + 9.1, 1.43, z + 7, .78, .1, .78);
      }
      if (!drivewayAt(x - 9.1, z - 8, .2) && !railwayAt(x - 9.1, z - 8, .2)) {
        b(0xac8255, x - 9.1, .55, z - 8, .4, 1.1, .4);
      }
      if ((Math.abs(x + z) / 80) % 3 === 0 && !drivewayAt(x - 9.1, z + 10, .4) && !railwayAt(x - 9.1, z + 10, .4)) {
        b(0x607b73, x - 9.1, 1.4, z + 10, .75, 2.8, .75);
        b(0x203e43, x - 9.1, 2, z + 10.38, .55, .8, .04);
        b(0xb0c5ac, x - 9.1, 2.1, z + 10.42, .28, .38, .02, .1);
      }
    }
  }
  for (const point of [{ x: -43, z: 33, c: 0xffbb6c }, { x: 43, z: 43, c: 0xffc382 }, { x: 26, z: -8, c: 0xc589bf }]) {
    const light = new THREE.PointLight(point.c, 40, 23, 2); light.position.set(point.x, 5.5, point.z); root.add(light);
  }

  function streetFurniture(x: number, z: number): void {
    // Familiar 1998 props: payphone hood, newspaper box, hydrant, cast-iron bin.
    b(0x556d67, x, 1.4, z, 0.75, 2.8, 0.75);
    b(0x28434a, x, 2.1, z - 0.05, 0.62, 1.1, 0.7);
    b(0xa8bca9, x, 2.2, z + 0.32, 0.43, 0.55, 0.06, 0.12);
    b(0xb9935c, x + 1.1, 0.6, z, 0.7, 1.2, 0.6);
    b(0x283e40, x + 1.1, 0.9, z + 0.31, 0.49, 0.39, 0.03);
    b(0x526359, x - 1.6, 0.6, z, 0.8, 1.2, 0.8);
    b(0x223d3d, x - 1.6, 1.22, z, 0.85, 0.08, 0.85);
    b(0xae7449, x - 3.1, 0.55, z + 0.1, 0.36, 1.1, 0.36);
    b(0x77583c, x - 3.1, 0.65, z + 0.1, 0.85, 0.18, 0.25);
  }
  for (const [x, z] of HARBOR_STREET_FURNITURE) streetFurniture(x, z);
  // Street trees stay on sidewalk strips; chunky silhouettes and tiny ground shadows.
  for (const [x, z] of HARBOR_STREET_TREES) {
    tree(x, z, 5.6);
  }

  // A hand-built working harbor: timber piers, mooring posts, rusting crane and cargo vessel.
  const piers = [-360, -280, -83, 5, 93, 238, 360, 440, 540];
  for (const pierX of piers) {
    b(0x4a5146, pierX, -0.1, 131, 15, 0.8, 38);
    for (let z = 114; z < 150; z += 1.2) b(z % 3 ? 0x746e54 : 0x69664f, pierX, 0.35, z, 14.5, 0.1, 0.9);
    for (const side of [-1, 1]) for (let z = 116; z <= 148; z += 7) {
      b(0x343f39, pierX + side * 7, -0.8, z, 1, 3.5, 1);
      b(0x676950, pierX + side * 7, 1.1, z, 1.3, 0.5, 1.3);
    }
    for (const s of [-1, 1]) {
      b(0x425861, pierX + s * 6.6, 2.1, 148, .35, 3.6, .35);
      b(s === 1 ? 0xffbc68 : 0x8ac8d3, pierX + s * 6.6, 4.1, 148, .62, .6, .65, 1.7);
      b(0x394b50, pierX + s * 6.6, 4.49, 148, .84, .16, .83);
    }
  }
  buildWaterfrontDetails(b, piers, WORLD.bounds);
  function crane(x: number, z: number): void {
    b(0x44544a, x, 0.7, z, 12, 1.4, 12);
    for (const side of [-1, 1]) {
      b(0x936440, x + side * 4.5, 9, z, 1, 18, 1);
      b(0x6c5840, x + side * 4.5, 9, z + 4, 1, 18, 1);
      for (let y = 3; y <= 16; y += 4) b(0x9c7149, x, y, z + side * 2, 10, 0.45, 0.45);
    }
    b(0x986a43, x, 18, z + 2, 12, 1.6, 7);
    b(0x7a5a3b, x, 19.3, z + 16, 3, 1.1, 37);
    for (let dz = 1; dz <= 33; dz += 4) b(0xc19155, x, 20.2, z + dz, 3.1, 0.2, 0.2);
    b(0x424a3a, x, 9, z + 32, 0.12, 19, 0.12);
    b(0xb49858, x, 1.1, z + 32, 3, 1.5, 1);
    b(0x5b7974, x + 5, 17, z + 1, 4, 3, 4);
    b(0x98b9a5, x + 5, 17.3, z + 3.05, 3.2, 1.6, 0.1, 0.15);
  }
  crane(-123, 121); crane(123, 126); crane(407, 121); crane(551, 126);
  const ship = new THREE.Group(); ship.name = 'harbor-freighter'; root.add(ship);
  const shipBatch = new CityBatch(uniforms);
  shipBatch.box(0x243d42, 0, -0.4, 0, 58, 3.5, 16);
  shipBatch.box(0x555e54, 0, 1.4, 0, 54, 0.5, 15);
  shipBatch.box(0x253c3d, -29.5, -0.4, 0, 6, 3.5, 11);
  shipBatch.box(0x253c3d, -33.2, -0.4, 0, 2.2, 3.5, 6);
  shipBatch.box(0x3c594f, 24, 4, 0, 9, 5, 12);
  shipBatch.box(0xa4aa90, 24, 7, 0, 10, 1, 13);
  shipBatch.box(0x273e42, 23, 7.9, 0, 7, 1, 11);
  shipBatch.box(0xbaba91, 23, 8.5, 0, 8, 0.3, 12);
  for (const side of [-1, 1]) for (let x = 20; x <= 26; x += 1.5) shipBatch.box(0xb5d6bf, x, 7.9, side * 5.55, 0.9, 0.65, 0.04, 0.4);
  const containerColors = [0x986843, 0x537a76, 0x8c895a, 0x6b5349];
  for (let x = -22; x <= 13; x += 11) for (const z of [-3.6, 3.6]) {
    const c = containerColors[Math.floor(rand() * containerColors.length)];
    shipBatch.box(c, x, 3.25, z, 10, 3.2, 6.3);
    for (let dx = -4; dx <= 4; dx += 1) shipBatch.box(tint(c, 1.15), x + dx, 4.9, z, 0.15, 0.1, 6.1);
  }
  shipBatch.box(0x694a36, 27, 10, 0, 2.4, 5, 3);
  shipBatch.box(0x1e363c, 27, 12.7, 0, 2.8, 0.6, 3.4);
  dressFreighter((...part) => shipBatch.box(...part));
  shipBatch.build(ship); ship.position.set(-35, 0, 169);

  // Mooring lights break into narrow, moving reflections at their actual positions along the quay.
  const waterMaterial = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms, uPiers: { value: piers } },
    vertexShader: `varying vec3 vPosition;
      #include <fog_pars_vertex>
      void main(){
        vPosition=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(vPosition,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vPosition; uniform float uWeatherTime,uWind,uRain; uniform float uPiers[9]; uniform vec3 uHarborSky;
      #include <fog_pars_fragment>
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        vec2 p=vPosition.xz; float t=uWeatherTime;
        float swell=noise(p*vec2(.12,.39)+vec2(t*.11,-t*.19));
        float chop=noise(p*vec2(.73,2.85)+vec2(swell,t*.57));
        float phase=dot(p,vec2(.43,.82))-t*1.56+4.2*swell;
        float wave=.5+.5*sin(phase);
        float crest=smoothstep(.83,.995,wave)*smoothstep(.38,.81,chop+.18*swell);
        float glint=smoothstep(.55,.86,chop*.64+swell*.36);
        vec3 col=mix(vec3(.010,.033,.048),uHarborSky*.45,.14+.50*swell)+vec3(.017,.031,.038)*glint;
        col+=uWind*wave*vec3(.008,.017,.022);
        col+=smoothstep(.43,1.05,uWind)*crest*vec3(.34,.43,.44);
        float dx=2000.; for(int i=0;i<9;i++){float v=p.x-uPiers[i];if(abs(v)<abs(dx))dx=v;}
        float wake=exp(-abs(abs(dx)-8.1)*1.35)*(1.-smoothstep(147.,152.,p.y))*step(112.,p.y);
        float foam=exp(-abs(p.y-113.)*.85)+wake;
        col+=vec3(.21,.30,.31)*foam*(.33+uWind*.45+.66*glint);
        float swash=exp(-abs(p.y-(113.9+wave*(.28+uWind*1.28)))*2.1);
        col+=vec3(.19,.27,.26)*swash*(.27+uWind)*(.28+.72*chop);
        float offset=abs(dx)-6.6+(chop-.5)*(.52+.88*uWind+.046*abs(p.y-148.));
        float streak=exp(-abs(offset)*.57)*exp(-abs(p.y-148.)*.048)*(.09+glint*1.7);
        col+=mix(vec3(.34,.68,.81),vec3(1.0,.52,.16),step(0.,dx))*streak;
        if(uRain>.02) {
          vec2 grid=p*.93, id=floor(grid);
          float seed=hash(id), age=fract(t*(.76+seed*.32)+seed*21.);
          float radius=length(fract(grid)-vec2(.35+.3*seed,.5));
          float ring=1.-smoothstep(.009,.023+min(.05,fwidth(radius)),abs(radius-.32*sqrt(age)));
          col+=vec3(.035,.052,.064)*ring*(1.-age)*uRain;
        }
        gl_FragColor=vec4(col,1.0);
        #include <fog_fragment>
      }`,
  }); surfaces.push(waterMaterial);
  const waterGeo = new THREE.PlaneGeometry(width + 800, depth + 1000);
  const water = new THREE.Mesh(waterGeo, waterMaterial); water.rotation.x = -Math.PI / 2; water.position.set(centerX, -1.25, centerZ + 300); root.add(water);

  // Beyond the playable boundary, simple port silhouettes frame the miniature without false routes.
  for (const sideX of [minX - 40, minX - 68, maxX + 40, maxX + 68]) {
    b(0x283d3e, sideX, 4 + rand() * 5, minZ + 7 + rand() * (depth - 24), 22, 12 + rand() * 12, 30);
  }
  for (let x = minX - 28; x <= maxX + 28; x += 36) b(0x2a3f40, x, 6, minZ - 30, 29, 12 + rand() * 10, 35);
  b(0x26413e, centerX, -0.5, minZ - 38, width + 136, 0.8, 66);

  dressGutters(b);
  buildStreetDetails(b, sign, (x, z, margin) => railwayAt(x, z, margin) || drivewayAt(x, z, margin));
  textures.push(dressCityStreets(root, b, CITY_DRESSING));
  batch.build(root);
  buildPools();
  const lightField = bakeDistrictIrradiance(WORLD.bounds, [...WORLD.obstacles.filter(o => !buildingLots.has(o)), ...buildingMasses], pools);
  uniforms.uDistrictLight.value = lightField.texture;
  uniforms.uDistrictBounds.value.copy(lightField.bounds);
  const weatherMap = bakeWeatherMap(lightField.heights, lightField.texture.image.width, lightField.bounds, trees);
  uniforms.uWeatherMap.value = weatherMap;
  textures.push(lightField.texture, weatherMap);
  root.userData.cityStats = {
    blocks: CITY_BLOCKS.length, landmarks: CITY_LANDMARKS.length, collisionFootprints: WORLD.obstacles.length,
    geometryBatches: batch.batches.size, sharedBoxMaterials: batch.materials.size,
    boxInstances: [...batch.batches.values()].reduce((count, item) => count + item.boxes.length, 0),
    signTextures: signMaterials.size, lightPools: pools.length,
    streetDetails: CITY_DRESSING.length, streetPrintAtlases: 1,
  };

  return {
    streetLamps, trees,
    update(dt, time, reducedMotion, yardProtected = false, relayReset = false, mercerSupplies = false) {
      relayLamp.material.color.setHex(relayReset ? 0x86fca5 : 0xf3a343);
      ship.position.y = reducedMotion ? 0 : Math.sin(time * .35) * (.035 + .15 * uniforms.uWind.value);
      ship.rotation.z = reducedMotion ? 0 : Math.sin(time * .31 + .6) * .008 * uniforms.uWind.value;
      protectionBanner.visible = yardProtected;
      protectionBay.visible = yardProtected && !mercerSupplies;
      mercerBay.visible = mercerSupplies;
    },
    dispose() {
      scene.remove(root);
      const geometries = new Set<THREE.BufferGeometry>(); const materials = new Set<THREE.Material>();
      root.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
          if (object.customDepthMaterial) materials.add(object.customDepthMaterial);
          if (object instanceof THREE.InstancedMesh) object.dispose();
        }
      });
      surfaces.forEach(material => materials.add(material));
      geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
    },
  };
}
