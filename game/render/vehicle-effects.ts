import * as THREE from 'three';
import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleWheelLayout } from '../core/vehicle-damage';
import { COUNTY_EDGE, countyDrivingSurface, isCountyWorld } from '../bellwether';
import { renderSurface, surfaceTop } from './surface-height';
import { marineWaterAt } from '../core/marine-navigation';
import { MARINE_WATER_LEVEL } from '../marine-world';
import { worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import { deformVehicleBodyPoint, vehicleBreakupParts, vehiclePartDamage, vehiclePartDetached } from './vehicle-breakup';
import { vehicleDebrisGeometry, VEHICLE_DEBRIS_SHAPE, type VehicleDebrisShape } from './vehicle-debris-geometry';
import type { GameEvent, GameState, Vec2, VehicleDamageState, VehicleEffectState, VehicleState, ViewBounds, WorldDefinition } from '../core/types';

export interface VehicleEffectsOptions { quality: 'high' | 'low'; reducedMotion: boolean; reducedFlashes: boolean }
export interface VehicleEffectsEnvironment { wind?: number; wetness?: number; handbrake?: boolean }
/** A pile-up cannot grow the GPU buffers or allocate one light per burning car. */
export const VEHICLE_EFFECT_LIMITS = {
  high: { smoke: 160, fire: 88, sparks: 192, debris: 128, marks: 192, waves: 6, sources: 10 },
  low: { smoke: 48, fire: 30, sparks: 56, debris: 40, marks: 72, waves: 2, sources: 4 },
} as const;
type Particle = { active: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; delay: number; size: number; stretch: number; seed: number; shade: number; color: number; surface: number;
  shape: VehicleDebrisShape; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number;
  spinX: number; spinY: number; spinZ: number; restX: number; restZ: number; restHeight: number;
  grounded: boolean; settled: boolean; settleClock: number; contactClock: number; scorched: boolean;
  bounces: number; heat: number; burn: number; trailClock: number; major: boolean };
type Mark = { active: boolean; x: number; y?: number; z: number; heading: number; width: number; length: number; age: number; life: number; scorch: boolean; rim: boolean };
type Wave = { active: boolean; x: number; z: number; age: number; radius: number };
type WheelTrack = { id: string; punctured: boolean; blown: boolean; rubber: number; rim: number;
  shed: number; metalLoss: number; rubberClock: number; sparkClock: number; markClock: number };
type Track = { x: number; z: number; speed: number; clock: number; smokeClock: number; sparkClock: number; sootTime: number; seen: number;
  vehicle: VehicleState; simulationTime: number; wheels: WheelTrack[]; lamps?: number[]; detached: number; panelDamage: number[] };
type Source = { x: number; y: number; z: number; heading: number; width: number; heat: number; seed: number; burning: boolean; wreck: boolean; distance: number };
const defaults: VehicleEffectsOptions = { quality: 'high', reducedMotion: false, reducedFlashes: false };
const majorDebrisSlots = { high: 48, low: 16 } as const;
const lampKeys = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const;
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const emptyParticle = (): Particle => ({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0,
  delay: 0, size: 0, stretch: 1, seed: 0, shade: 1, color: 0xffffff, surface: 0,
  shape: 'chip', sx: 0, sy: 0, sz: 0, rx: 0, ry: 0, rz: 0, spinX: 0, spinY: 0, spinZ: 0,
  restX: 0, restZ: 0, restHeight: 0, grounded: false, settled: false, settleClock: 0, contactClock: 0, scorched: false,
  bounces: 0, heat: 0, burn: 0, trailClock: 0, major: false });
const approachAngle = (angle: number, target: number, amount: number): number =>
  angle + Math.atan2(Math.sin(target - angle), Math.cos(target - angle)) * amount;
const damagePanels = (damage: VehicleDamageState | undefined): number[] =>
  [damage?.front ?? 0, damage?.rear ?? 0, damage?.left ?? 0, damage?.right ?? 0];
function detachedParts(car: Pick<VehicleState, 'kind' | 'modelId'>, damage: VehicleDamageState | undefined): number {
  if (!damage) return 0;
  let mask = 0;
  for (const part of vehicleBreakupParts(car)) if (vehiclePartDetached(part, damage)) mask |= 1 << part.id;
  return mask;
}
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}
function sequence(seed: number): () => number {
  let value = seed >>> 0 || 1;
  return () => { value ^= value << 13; value ^= value >>> 17; value ^= value << 5; return (value >>> 0) / 4294967296; };
}
const noiseShader = `float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.)),f.x),f.y);}
float turbulence(vec2 p){return .57*noise2(p)+.28*noise2(p*2.17)+.15*noise2(p*4.91);}`;

function billboard(capacity: number, flame: boolean): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute('plume', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    vertexShader: `attribute vec4 plume; varying vec4 fuel; varying vec2 p; varying vec3 tint;
      void main(){fuel=plume;p=uv*2.-1.;tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*center;}`,
    fragmentShader: `varying vec4 fuel; varying vec2 p; varying vec3 tint; ${noiseShader}
      void main(){
        vec2 q=p*2.8+vec2(fuel.y,-fuel.x*2.6);
        float detail=turbulence(q+vec2(noise2(q*1.4),0.));
        ${flame ? `
          float taper=mix(1.07,.46,clamp(p.y*.5+.5,0.,1.));
          float edge=length(vec2(p.x/taper,p.y))+(detail-.5)*.48;
          float mask=(1.-smoothstep(.54,1.,edge))*fuel.z;
          float heat=clamp(1.-edge*.63-p.y*.20+(detail-.5)*.75,0.,1.);
          vec3 fire=mix(vec3(.35,.055,.009),vec3(2.1,.41,.035),smoothstep(.12,.58,heat));
          fire=mix(fire,vec3(3.2,1.85,.58),smoothstep(.57,.94,heat));
          gl_FragColor=vec4(fire*mix(.58,1.,fuel.w),mask*.92);
        ` : `
          float edge=length(p)+(.48-detail)*.44;
          float mask=(1.-smoothstep(.25,1.,edge))*(.58+.42*detail)*fuel.z;
          vec3 shading=tint*(.72+.52*detail+.13*p.y);
          gl_FragColor=vec4(shading,mask);
        `}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return instances(geometry, material, capacity);
}
function fadingMaterial<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float opacity; varying float fade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfade=opacity;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float fade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=fade;');
  };
  material.customProgramCacheKey = () => 'vehicle-effects-fade-v1';
  return material;
}
function instances(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color(0xffffff));
  return mesh;
}
function solidBatch(capacity: number, spark: boolean): THREE.InstancedMesh {
  const geometry = spark ? new THREE.BoxGeometry(1, 1, 1) : vehicleDebrisGeometry();
  geometry.setAttribute('opacity', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  const material = fadingMaterial(spark ? new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
    : new THREE.MeshStandardMaterial({ depthWrite: true, vertexColors: true, metalness: .48, roughness: .64, flatShading: true }));
  if (!spark) {
    geometry.setAttribute('debrisSurface', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('fragmentKind', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('fragmentFinish', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const fade = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      fade(shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute float debrisSurface; attribute float fragmentKind; attribute float debrisKind; attribute float debrisMaterial;
        attribute vec4 fragmentFinish; varying float fragmentSurface; varying vec4 fragmentWear;
        varying vec3 fragmentPosition; varying vec3 fragmentBaseColor; varying float fragmentAuthored;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed *= 1.0 - step(.5, abs(debrisKind - fragmentKind));
          fragmentSurface=debrisMaterial<0.?debrisSurface:debrisMaterial;
          fragmentWear=fragmentFinish; fragmentPosition=position; fragmentBaseColor=color;
          fragmentAuthored=step(.5,debrisKind)*step(.5,abs(debrisKind-7.));`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying float fragmentSurface; varying vec4 fragmentWear; varying vec3 fragmentPosition;
        varying vec3 fragmentBaseColor; varying float fragmentAuthored; ${noiseShader}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Paint inherits the donor car; glass, rubber and hardware keep their own finish.
          if(fragmentSurface>.5 && fragmentAuthored>.5) diffuseColor.rgb=fragmentBaseColor;
          float charNoise=noise2(fragmentPosition.xz*18.+fragmentPosition.y*7.+fragmentWear.z);
          float soot=clamp(fragmentWear.y*(.73+.24*charNoise),0.,.97);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.020,.022),soot);
          float edgeScrape=step(.40,abs(fragmentPosition.x))*step(.58,charNoise)*(1.-fragmentWear.y)*.24;
          float scratches=pow(max(0.,sin(fragmentPosition.z*92.+fragmentPosition.y*13.+fragmentWear.z)),20.);
          float abrasion=scratches*step(.32,charNoise)*fragmentWear.w*.34;
          if(fragmentSurface<.5 || fragmentSurface>2.5) {
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.40,.42),edgeScrape+abrasion);
            diffuseColor.rgb+=vec3(.11,.12,.13)*pow(charNoise,5.)*fragmentWear.y;
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          if(fragmentSurface>.5) roughnessFactor=fragmentSurface>2.5?.42:fragmentSurface>1.5?.17:.97;
          roughnessFactor=mix(roughnessFactor,.96,fragmentWear.y*.88);`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          if(fragmentSurface>.5) metalnessFactor=fragmentSurface>2.5?.75:0.;
          metalnessFactor*=1.-fragmentWear.y*.85;`)
        .replace('#include <alphatest_fragment>', `
          if(fade<hash2(floor(gl_FragCoord.xy))) discard;
          diffuseColor.a=1.;
          #include <alphatest_fragment>`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float hotSeam=pow(max(0.,sin(fragmentPosition.x*31.+fragmentPosition.z*23.+fragmentWear.z)),12.);
          totalEmissiveRadiance+=vec3(2.4,.25,.018)*fragmentWear.x*(.09+hotSeam*.8);`);
    };
    material.customProgramCacheKey = () => 'vehicle-component-debris-v4';
  }
  return instances(geometry, material, capacity);
}
function surfaceBatch(capacity: number, wave: boolean): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geometry.setAttribute('opacity', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('scorch', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    blending: wave ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute float opacity; attribute float scorch; varying float burn; varying float fade; varying vec2 coord; varying vec3 tint;
      void main(){fade=opacity;burn=scorch;coord=uv*2.-1.;tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float fade; varying float burn; varying vec2 coord; varying vec3 tint; ${noiseShader}
      void main(){
        ${wave ? `float r=length(coord);float mask=smoothstep(.77,.87,r)*(1.-smoothstep(.87,1.,r));`
          : `float edge=abs(coord.x);float tread=.77+.23*step(.50,fract(coord.y*12.));
             float mask=(1.-smoothstep(.58,1.,edge))*(1.-smoothstep(.88,1.,abs(coord.y)))*tread;
             float ash=1.-smoothstep(.22,.98,length(coord)+(noise2(coord*9.)-.5)*.28);
             mask=mix(mask,ash,burn);`}
        gl_FragColor=vec4(tint,mask*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return instances(geometry, material, capacity);
}

/** Rendering only: receipts never inflict damage or consume the simulation's RNG. */
export class VehicleEffects {
  readonly root = new THREE.Group();
  private options = { ...defaults };
  private disposed = false;
  private time = 0;
  private lastEvent = -1;
  private view?: ViewBounds;
  private random = sequence(0x56454849);
  private smoke = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.smoke }, emptyParticle);
  private fire = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.fire }, emptyParticle);
  private sparks = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.sparks }, emptyParticle);
  private debris = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.debris }, emptyParticle);
  // A full pool may reject chips; callers can finish configuring this scratch receipt.
  private discardedParticle = emptyParticle();
  private marks: Mark[] = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.marks }, () => ({ active: false, x: 0, z: 0, heading: 0,
    width: 0, length: 0, age: 0, life: 0, scorch: false, rim: false }));
  private waves: Wave[] = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.waves }, () => ({ active: false, x: 0, z: 0, age: 0, radius: 0 }));
  private cursors = { smoke: 0, fire: 0, sparks: 0, debris: 0, parts: 0, marks: 0, waves: 0 };
  private tracks = new Map<string, Track>();
  private sources: Source[] = [];
  private smokeMesh = billboard(VEHICLE_EFFECT_LIMITS.high.smoke + VEHICLE_EFFECT_LIMITS.high.sources * 3, false);
  private fireMesh = billboard(VEHICLE_EFFECT_LIMITS.high.fire + VEHICLE_EFFECT_LIMITS.high.sources * 3, true);
  private sparkMesh = solidBatch(VEHICLE_EFFECT_LIMITS.high.sparks, true);
  private debrisMesh = solidBatch(VEHICLE_EFFECT_LIMITS.high.debris, false);
  private markMesh = surfaceBatch(VEHICLE_EFFECT_LIMITS.high.marks, false);
  private waveMesh = surfaceBatch(VEHICLE_EFFECT_LIMITS.high.waves, true);
  private lights = [new THREE.PointLight(0xffa044, 0, 18, 1.8), new THREE.PointLight(0xff9b39, 0, 15, 1.8)];
  private burst = { x: 0, y: 0, z: 0, life: 0 };
  private transform = new THREE.Object3D();
  private velocityDirection = new THREE.Vector3();
  private upDirection = new THREE.Vector3(0, 1, 0);
  private color = new THREE.Color();
  private collisionIndex: WorldCollisionIndex;
  private trailBudget = 0;
  private contactBudget = 0;
  private trailCursor = 0;
  private wind = .25;
  private wetness = 0;

  constructor(scene: THREE.Scene, private world: WorldDefinition) {
    this.collisionIndex = worldCollisionIndex(world);
    this.root.name = 'vehicle-effects';
    for (const [mesh, name] of [[this.markMesh, 'vehicle-tire-marks'], [this.debrisMesh, 'vehicle-body-debris'],
      [this.fireMesh, 'vehicle-fire'], [this.smokeMesh, 'vehicle-smoke'], [this.sparkMesh, 'vehicle-sparks'], [this.waveMesh, 'vehicle-blast-wave']] as const) {
      mesh.name = name; this.root.add(mesh);
    }
    this.markMesh.renderOrder = 1; this.waveMesh.renderOrder = 2;
    this.fireMesh.renderOrder = 3; this.smokeMesh.renderOrder = 4; this.sparkMesh.renderOrder = 5;
    this.lights.forEach((light, i) => { light.name = `vehicle-fire-light-${i}`; this.root.add(light); });
    scene.add(this.root);
  }

  configure(options: VehicleEffectsOptions): void {
    if (this.disposed) return;
    const changed = this.options.quality !== options.quality || this.options.reducedMotion !== options.reducedMotion
      || this.options.reducedFlashes !== options.reducedFlashes;
    if (!changed) return;
    this.options = { ...options };
    const limits = VEHICLE_EFFECT_LIMITS[options.quality];
    for (const kind of ['smoke', 'fire', 'sparks', 'debris'] as const)
      this[kind].forEach((particle, i) => {
        if (i >= limits[kind] || options.reducedMotion) particle.active = false;
      });
    this.marks.forEach((mark, i) => { if (i >= limits.marks) mark.active = false; });
    this.waves.forEach((wave, i) => { if (i >= limits.waves || options.reducedMotion || options.reducedFlashes) wave.active = false; });
    if (options.reducedFlashes) this.burst.life = 0;
  }

  private nearby(x: number, z: number, margin = 24): boolean {
    const b = this.view;
    return !b || x >= b.minX - margin && x <= b.maxX + margin && z >= b.minZ - margin && z <= b.maxZ + margin;
  }
  private floor(x: number, z: number): number {
    // Same surface rule as tracks and stains, so county marks neither hover nor sink (#104).
    return surfaceTop(renderSurface(this.world.roads, x, z), [.103, .181], .018);
  }

  private debrisSlot(major: boolean): Particle | undefined {
    const max = VEHICLE_EFFECT_LIMITS[this.options.quality].debris;
    const first = major ? 0 : majorDebrisSlots[this.options.quality], count = max - first;
    const start = (major ? this.cursors.parts++ : this.cursors.debris++) % count;
    let candidate: Particle | undefined, score = -Infinity;
    for (let i = 0; i < count; i++) {
      const particle = this.debris[first + (start + i) % count];
      if (!particle.active) return particle;
      // Components borrow spare chip slots. Chips can never steal them back.
      if (!major && particle.major) continue;
      const value = (particle.major ? 0 : 4) + particle.age / Math.max(1, particle.life)
        + (this.nearby(particle.x, particle.z, 8) ? 0 : 2);
      if (value > score) { score = value; candidate = particle; }
    }
    return candidate;
  }

  private particle(kind: 'smoke' | 'fire' | 'sparks' | 'debris', x: number, y: number, z: number, vx: number, vy: number, vz: number,
    size: number, life: number, color: number, stretch = 1, shade = 1,
    surface = 0, major = false): Particle {
    const max = VEHICLE_EFFECT_LIMITS[this.options.quality][kind];
    const slot = kind === 'debris' ? this.debrisSlot(major) : this[kind][this.cursors[kind]++ % max];
    const particle = slot ?? this.discardedParticle, seed = this.random() * 100;
    const sx = size, sy = size * stretch, sz = size * (kind === 'sparks' ? .7 : surface === 2 ? .105 : .35);
    Object.assign(particle, { active: !!slot, x, y, z, vx, vy, vz, size, life, color, stretch, shade, surface, age: 0, delay: 0, seed,
      shape: surface === 2 ? 'glass' : 'chip', sx, sy, sz, rx: seed, ry: seed * .3, rz: seed * .7,
      spinX: 3, spinY: 2, spinZ: 4, restX: Math.PI / 2, restZ: 0, restHeight: sz * .5 + .01,
      grounded: false, settled: false, settleClock: 0, contactClock: 0, scorched: false,
      bounces: 0, heat: 0, burn: 0, trailClock: 0, major });
    return particle;
  }
  private mark(x: number, z: number, heading: number, width: number, length: number, scorch = false, rim = false, y?: number): void {
    const mark = this.marks[this.cursors.marks++ % VEHICLE_EFFECT_LIMITS[this.options.quality].marks];
    Object.assign(mark, { active: true, x, y, z, heading, width, length, age: 0, life: scorch ? 55 : 28, scorch, rim });
  }

  private shedParts(car: VehicleEffectState, previous: number, next: number, exploded: boolean,
    dx: number, dz: number, strength: number, seed: number, motion = { vx: car.vx, vz: car.vz }, previousDamage = car.damage): void {
    if (this.options.reducedMotion || car.flight || car.marine) return;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    const definition = resolveVehicleModel(car), quantize = (value: number) => Math.round(clamp(value) * 24) / 24;
    const pose = { width: definition.spec.width, length: definition.spec.length, height: definition.visual.height,
      front: quantize(previousDamage?.front ?? 0), rear: quantize(previousDamage?.rear ?? 0),
      left: quantize(previousDamage?.left ?? 0), right: quantize(previousDamage?.right ?? 0), wreck: false, burned: false };
    const origin = { x: 0, y: 0, z: 0 };
    for (const part of vehicleBreakupParts(car)) {
      const bit = 1 << part.id;
      if (!(next & bit) || previous & bit) continue;
      if (this.options.quality === 'low' && (part.kind === 'mirror' || part.kind === 'trim')) continue;
      const random = sequence(seed ^ Math.imul(part.id, 0x45d9f3b));
      origin.x = part.x; origin.y = part.y + ((part.releaseHeight ?? part.height) - part.height) * .5; origin.z = part.z;
      if (part.kind !== 'wheel') deformVehicleBodyPoint(origin, pose, part, vehiclePartDamage(part, previousDamage));
      const x = car.x + cos * origin.x - sin * origin.z, z = car.z + sin * origin.x + cos * origin.z;
      const radial = Math.hypot(part.x, part.z) || 1;
      const nx = (cos * part.x - sin * part.z) / radial, nz = (sin * part.x + cos * part.z) / radial;
      const mechanical = part.kind === 'engine' || part.kind === 'radiator' || part.kind === 'exhaust';
      const heavy = part.kind === 'wheel' || part.kind === 'engine';
      const outward = exploded ? (heavy ? 2.8 : 4.8) + random() * (heavy ? 3 : 4) : .8 + strength * 2.2;
      const lift = exploded ? (part.id === 11 ? 8 : 3.1) + random() * 4.6 : .8 + random() * 2.1 + strength;
      const particle = this.particle('debris', x, this.floor(x, z) + origin.y, z,
        motion.vx * (exploded ? .72 : .66) + nx * outward + dx * (exploded ? 0 : 1.8), lift,
        motion.vz * (exploded ? .72 : .66) + nz * outward + dz * (exploded ? 0 : 1.8),
        1, exploded ? 20 + random() * 8 : 14 + random() * 6,
        part.kind === 'wheel' || part.kind === 'trim' || part.kind === 'bumper' || mechanical ? 0xffffff : car.color,
        1, 1, part.kind === 'wheel' ? 1 : part.kind === 'trim' || part.kind === 'bumper' || mechanical ? 3 : 0, true);
      particle.shape = part.kind;
      particle.sx = Math.max(part.width, part.kind === 'door' ? .12 : .065);
      particle.sy = part.releaseHeight ?? Math.max(part.height, part.kind === 'panel' ? .13 : .055);
      particle.sz = Math.max(part.depth, .065);
      particle.rx = (random() - .5) * .25; particle.ry = -car.heading; particle.rz = (random() - .5) * .3;
      particle.spinX = (random() - .5) * (heavy ? 8 : 12);
      particle.spinY = (random() - .5) * 5; particle.spinZ = (random() - .5) * (heavy ? 7 : 10);
      const thin = Math.min(particle.sx, particle.sy, particle.sz);
      particle.restX = thin === particle.sz ? Math.PI / 2 : 0;
      particle.restZ = thin === particle.sx ? Math.PI / 2 : 0;
      particle.restHeight = thin * .54 + .012;
      particle.heat = exploded ? .68 + random() * .32 : 0;
      particle.burn = exploded ? .82 + random() * .17 : 0;
      particle.trailClock = random() * .25;
      if (exploded && part.kind !== 'wheel') this.particle('smoke', x, particle.y, z,
        nx * .8, 1, nz * .8, .25 + random() * .2, 1.5, 0x44413d, 1, .38);
    }
  }

  private shatterWindows(car: VehicleEffectState, previous: readonly number[], seed: number): void {
    if (this.options.reducedMotion || car.flight || car.marine) return;
    const definition = resolveVehicleModel(car);
    if (['motorcycle', 'scooter', 'tank', 'forklift', 'tractor', 'combine', 'loader'].includes(definition.visual.body)) return;
    const current = damagePanels(car.damage), sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    for (let panel = 0; panel < 4; panel++) {
      if (!car.damage?.exploded && current[panel] < .43 || previous[panel] >= .43) continue;
      const random = sequence(seed + panel * 7919), side = panel === 2 ? -1 : panel === 3 ? 1 : 0;
      const lx = side * definition.spec.width * .43, lz = side ? 0 : (panel ? 1 : -1) * definition.spec.length * .22;
      const x = car.x + cos * lx - sin * lz, z = car.z + sin * lx + cos * lz;
      const count = this.options.quality === 'low' ? 4 : 10;
      for (let i = 0; i < count; i++) {
        const spread = (random() - .5) * 4, outward = .7 + random() * 2.8;
        const nx = side ? side * cos : (panel ? -1 : 1) * sin;
        const nz = side ? side * sin : (panel ? 1 : -1) * cos;
        const shard = this.particle('debris', x + (random() - .5) * .4,
          this.floor(x, z) + Math.max(.85, definition.visual.height * .72), z + (random() - .5) * .4,
          car.vx * .35 + nx * outward + spread * .3, .4 + random() * 2.2,
          car.vz * .35 + nz * outward - spread * .3, .045 + random() * .085,
          7 + random() * 5, car.damage?.exploded ? 0x686a63 : 0xc4d1dd, 1.3 + random() * 1.5, 1, 2);
        shard.burn = car.damage?.exploded ? .55 : 0;
      }
    }
  }

  event(event: GameEvent, vehicle: VehicleEffectState | undefined = event.vehicleState): void {
    if (this.disposed || !Number.isFinite(event.id) || event.id <= this.lastEvent) return;
    if (event.key !== 'vehicle_exploded' && event.impact?.targetKind !== 'vehicle') return;
    this.lastEvent = event.id;
    const x = event.x, z = event.z;
    if (x === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const water = marineWaterAt({ x, z }), y = event.y ?? (water ? MARINE_WATER_LEVEL : 0);
    const visible = this.nearby(x, z, 24 + y * .8);
    const random = sequence(event.id * 7919 + 0x56455850);
    const exploded = event.key === 'vehicle_exploded';
    if (vehicle && !vehicle.flight && !vehicle.marine) {
      const track = this.tracks.get(vehicle.id), oldDamage = event.vehiclePreviousDamage;
      const previous = oldDamage ? detachedParts(vehicle, oldDamage) : track?.detached ?? 0;
      const oldPanels = oldDamage ? damagePanels(oldDamage) : track?.panelDamage ?? [0, 0, 0, 0];
      const next = detachedParts(vehicle, vehicle.damage);
      if (track) { track.detached = next; track.panelDamage = damagePanels(vehicle.damage); }
      if (visible) {
        this.shedParts(vehicle, previous, next, exploded, event.impact?.directionX ?? 0, event.impact?.directionZ ?? 0,
          event.impact?.strength ?? 1, event.id * 7919, event.vehicleMotion, oldDamage);
        this.shatterWindows(vehicle, oldPanels, event.id * 3253);
      }
    }
    if (!visible) return;
    if (event.key === 'vehicle_exploded') {
      const radius = clamp(event.value ?? 7, 3, 12);
      if (y < 2 && !water) this.mark(x, z, random() * Math.PI, radius * .48, radius * .8, true);
      if (this.options.reducedMotion) return;
      if (!this.options.reducedFlashes) {
        if (y < 2 && !water) {
          const wave = this.waves[this.cursors.waves++ % VEHICLE_EFFECT_LIMITS[this.options.quality].waves];
          Object.assign(wave, { active: true, x, z, age: 0, radius });
        }
        Object.assign(this.burst, { x, y, z, life: .48 });
      }
      const quality = this.options.quality === 'low' ? .45 : 1;
      for (let i = 0; i < Math.ceil(22 * quality); i++) {
        const core = i < Math.ceil(6 * quality), angle = random() * Math.PI * 2;
        const speed = core ? .5 + random() * 2 : 2.4 + random() * 4.6;
        const flame = this.particle('fire', x + Math.sin(angle) * .6, y + .65 + random() * .8, z + Math.cos(angle) * .6,
          Math.sin(angle) * speed, core ? 1.6 + random() * 2 : .6 + random() * 2.3, Math.cos(angle) * speed,
          core ? 1.05 + random() * .65 : .36 + random() * .65, core ? .65 + random() * .35 : .38 + random() * .5,
          0xffb64c, core ? 1.1 : .9 + random() * .5, core ? 1 : .78);
        flame.delay = core ? 0 : .045 + random() * .20;
      }
      for (let i = 0; i < Math.ceil(26 * quality); i++) {
        const angle = random() * Math.PI * 2, speed = .3 + random() * 2.7;
        const plume = this.particle('smoke', x + Math.sin(angle) * .4, y + .7 + random() * 1.1, z + Math.cos(angle) * .4,
          Math.sin(angle) * speed + this.wind * .5, 1.5 + random() * 2.3, Math.cos(angle) * speed + this.wind * .2,
          .55 + random() * 1.05, 4 + random() * 3, i % 3 ? 0x34383b : 0x555653, 1, .52 + random() * .12);
        plume.delay = .07 + random() * .42;
      }
      for (let i = 0; i < Math.ceil(68 * quality); i++) {
        const angle = random() * Math.PI * 2, speed = 3 + random() * 13, fragment = i % 3 === 0;
        const particle = this.particle(fragment ? 'debris' : 'sparks', x + Math.sin(angle) * .5, y + .9, z + Math.cos(angle) * .5,
          Math.sin(angle) * speed + (event.vehicleMotion?.vx ?? 0) * .4, 2 + random() * 8,
          Math.cos(angle) * speed + (event.vehicleMotion?.vz ?? 0) * .4,
          fragment ? .09 + random() * .19 : .025 + random() * .045,
          fragment ? 10 + random() * 8 : .7 + random() * 1.6,
          fragment ? (i % 2 ? 0x585956 : 0x979087) : this.options.reducedFlashes ? 0xb38a59 : 0xffbd70,
          fragment ? 1 + random() * 3 : 3.6, 1, fragment && i % 2 ? 1 : 0);
        if (fragment) { particle.burn = .92; particle.heat = .65 + random() * .35; }
        else particle.delay = random() * .12;
      }
      // The low pressure cloud expands before the larger soot plume rises.
      for (let i = 0; i < Math.ceil(10 * quality); i++) {
        const angle = i / Math.ceil(10 * quality) * Math.PI * 2, speed = 4 + random() * 3;
        const dust = this.particle('smoke', x, y + .25, z, Math.sin(angle) * speed, .25 + random() * .35,
          Math.cos(angle) * speed, .42 + random() * .35, 1.8 + random(), 0x8b8274, 1, .29);
        dust.delay = .025 + i * .008;
      }
      return;
    }
    const impact = event.impact!;
    if (this.options.reducedMotion || impact.damage <= 0 || impact.source === 'fire' || impact.source === 'electric') return;
    const impactY = event.y === undefined ? y + .7 : y;
    const severity = clamp(Math.max(impact.strength, impact.damage / 35)), count = Math.ceil((4 + severity * 20) * (this.options.quality === 'low' ? .45 : 1));
    for (let i = 0; i < count; i++) {
      const speed = 1.5 + random() * (3 + severity * 6), angle = random() * Math.PI * 2, fragment = severity > .25 && i % 4 === 0;
      const chip = this.particle(fragment ? 'debris' : 'sparks', x, impactY + (random() - .5) * .18, z,
        impact.directionX * speed * .45 + Math.sin(angle) * speed * .5, 1 + random() * 3,
        impact.directionZ * speed * .45 + Math.cos(angle) * speed * .5,
        fragment ? .06 + random() * .13 : .025 + random() * .035, fragment ? 6 + random() * 5 : .24 + random() * .48,
        fragment ? (i % 8 ? vehicle?.color ?? 0x8b9299 : 0x535a5c) : this.options.reducedFlashes ? 0xbca281 : 0xffc572,
        fragment ? 1.8 : 3.6);
      if (fragment) { chip.sx *= 1.7; chip.sy *= .48; chip.restHeight = chip.sy * .5 + .01; chip.restX = 0; }
    }
    if (impact.source === 'vehicle' && severity > .24) {
      const count = this.options.quality === 'low' ? 2 : 5;
      for (let i = 0; i < count; i++) this.particle('smoke', x, Math.max(this.floor(x, z) + .08, impactY - .2), z,
        impact.directionX * (1 + random() * 2) + (random() - .5), .5 + random() * .5,
        impact.directionZ * (1 + random() * 2) + (random() - .5), .16 + severity * .3, .7 + random() * .7,
        0x8b8e8c, 1, .19 + severity * .12);
    }
  }

  private collectRunningGear(car: VehicleState, track: Track, dt: number, environment: VehicleEffectsEnvironment, continuous: boolean): void {
    if (car.marine) { track.wheels.length = 0; track.lamps = undefined; return; }
    const damage = car.damage;
    if (!damage?.wheels?.length && !damage?.lamps) { track.wheels.length = 0; track.lamps = undefined; return; }
    const definition = resolveVehicleModel(car);
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), speed = Math.hypot(car.vx, car.vz);
    const moving = dt > 0 && speed > 1.1 && !car.flight && !car.marine;
    const hardSurface = car.x > COUNTY_EDGE && isCountyWorld(this.world) ? countyDrivingSurface(car) === 'paved'
      : this.world.roads.vertical.some(x => Math.abs(car.x - x) < this.world.roads.width / 2 + 1.2)
        || this.world.roads.horizontal.some(z => Math.abs(car.z - z) < this.world.roads.width / 2 + 1.2);
    const quality = this.options.quality === 'low' ? .5 : 1;
    const animated = dt > 0 && !this.options.reducedMotion;
    if (!continuous) { track.wheels.length = 0; track.lamps = undefined; }
    for (const layout of vehicleWheelLayout(car)) {
      const wheel = damage?.wheels?.find(item => item.id === layout.id);
      if (!wheel) continue;
      let previous = track.wheels.find(item => item.id === layout.id);
      const initialized = !!previous;
      if (!previous) {
        previous = { id: layout.id, punctured: wheel.punctured, blown: wheel.blown, rubber: wheel.rubber,
          rim: wheel.rim, shed: 0, metalLoss: 0, rubberClock: 0, sparkClock: 0, markClock: 0 };
        track.wheels.push(previous);
      }
      const x = car.x + cos * layout.x - sin * layout.z, z = car.z + sin * layout.x + cos * layout.z;
      const floor = this.floor(x, z), side = Math.sign(layout.x) || 1;
      const rubberFragment = (burst: boolean) => {
        const tangent = (this.random() - .5) * (burst ? 5 : 2), outward = side * (burst ? 1.5 + this.random() * 2 : .3 + this.random());
        this.particle('debris', x, floor + layout.radius * (burst ? .9 : .45), z,
          car.vx * .72 + cos * outward + sin * tangent, burst ? 1.1 + this.random() * 2.4 : .5 + this.random(),
          car.vz * .72 + sin * outward - cos * tangent,
          layout.radius * (.13 + this.random() * .16), 6 + this.random() * 6,
          this.random() > .4 ? 0x191c1b : 0x292b27, 2.2 + this.random() * 3.8, 1, 1);
      };
      if (initialized && animated && wheel.blown && !previous.blown) {
        for (let index = 0; index < Math.ceil(7 * quality); index++) rubberFragment(true);
        this.particle('smoke', x, floor + layout.radius, z, car.vx * .24 + side * cos,
          .45, car.vz * .24 + side * sin, layout.radius * .62, .5, 0xa6aaa1, 1, .24);
      } else if (initialized && animated && wheel.punctured && !previous.punctured && !wheel.blown) {
        this.particle('smoke', x, floor + layout.radius * .7, z, side * cos * .8, .18,
          side * sin * .8, layout.radius * .28, .32, 0xc1c4b7, 1, .12);
      }
      if (wheel.rubber > previous.rubber || !wheel.blown) { previous.shed = 0; previous.rubberClock = 0; }
      else previous.shed += Math.max(0, previous.rubber - wheel.rubber);
      if (wheel.rim > previous.rim) previous.metalLoss = 0;
      else previous.metalLoss += Math.max(0, previous.rim - wheel.rim);
      previous.rubberClock += moving ? dt : 0;
      // A finite carcass is shed: bare rims never manufacture an endless trail of rubber.
      if (animated && moving && wheel.blown && previous.shed > .004 && previous.rubberClock > .12 / quality) {
        for (let index = 0; index < Math.min(3, Math.ceil(previous.shed * 30)); index++) rubberFragment(false);
        previous.shed = 0; previous.rubberClock = 0;
      }
      const rimContact = wheel.blown && wheel.pressure < .18 && wheel.rubber < .32;
      previous.sparkClock += moving && rimContact && hardSurface ? dt : 0;
      if (!rimContact || !moving || !hardSurface) previous.sparkClock = 0;
      if (animated && previous.sparkClock > .055 / quality) {
        previous.sparkClock = 0;
        const count = Math.ceil((2 + clamp(speed / 12) * 3) * quality * (1 - (environment.wetness ?? 0) * .5));
        for (let index = 0; index < count; index++) {
          this.particle('sparks', x, floor + .055, z, -car.vx * (.08 + this.random() * .11) + (this.random() - .5) * 1.3,
            .4 + this.random() * 1.4, -car.vz * (.08 + this.random() * .11) + (this.random() - .5) * 1.3,
            this.options.reducedFlashes ? .021 : .024 + this.random() * .02, .16 + this.random() * .31,
            this.options.reducedFlashes ? 0xa98b59 : index % 2 ? 0xffbd62 : 0xffe2a0, 2.6);
        }
        if (previous.metalLoss > .006) {
          this.particle('debris', x, floor + .09, z, -car.vx * .1,
            .55, -car.vz * .1, .035 + this.random() * .04, 1.5, 0x8e8e82, 2.1);
          previous.metalLoss = 0;
        }
      }
      if (moving && hardSurface && !layout.solid && wheel.pressure < .18) {
        previous.markClock += dt;
        if (previous.markClock > .10 / quality) {
          const heading = Math.atan2(car.vx, -car.vz);
          this.mark(x, z, heading, rimContact ? .055 : Math.min(.34, layout.radius * .6),
            Math.min(2.2, speed * previous.markClock + .1), false, rimContact);
          previous.markClock = 0;
        }
      } else previous.markClock = 0;
      previous.punctured = wheel.punctured; previous.blown = wheel.blown; previous.rubber = wheel.rubber; previous.rim = wheel.rim;
    }
    if (!damage?.wheels?.length) track.wheels.length = 0;
    if (damage?.lamps) {
      const initialized = !!track.lamps;
      track.lamps ??= [0, 0, 0, 0];
      for (let index = 0; index < lampKeys.length; index++) {
        const current = damage.lamps[lampKeys[index]], previous = track.lamps[index];
        track.lamps[index] = current;
        if (!animated || !initialized || current > .12 || previous <= .12) continue;
        const rear = index >= 2, side = index % 2 ? 1 : -1;
        const bike = definition.visual.body === 'motorcycle' || definition.visual.body === 'scooter';
        if (bike && index % 2) continue;
        const localX = bike ? 0 : definition.spec.width * .34 * side;
        const localZ = (rear ? 1 : -1) * definition.spec.length * .47;
        const x = car.x + cos * localX - sin * localZ, z = car.z + sin * localX + cos * localZ;
        for (let shard = 0; shard < Math.ceil(6 * quality); shard++) {
          const scatter = (this.random() - .5) * 2.6, direction = rear ? -1 : 1;
          this.particle('debris', x, Math.min(1.35, definition.visual.height * .5), z,
            car.vx * .5 + cos * scatter + sin * direction, .4 + this.random() * 1.7,
            car.vz * .5 + sin * scatter - cos * direction, .035 + this.random() * .055,
            2 + this.random() * 2, rear ? shard % 2 ? 0xb54431 : 0xf07e59 : shard % 2 ? 0xbacbc1 : 0xe8ebce,
            1.3 + this.random() * 2.1, 1, 2);
        }
      }
    } else track.lamps = undefined;
  }

  private collect(car: VehicleState, state: GameState, dt: number, environment: VehicleEffectsEnvironment): void {
    if (!this.nearby(car.x, car.z, 8 + (car.flight?.altitude ?? 0) * .8)) return;
    const definition = resolveVehicleModel(car), spec = definition.spec;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), speed = Math.hypot(car.vx, car.vz);
    let track = this.tracks.get(car.id);
    if (!track) {
      if (this.tracks.size >= VEHICLE_EFFECT_LIMITS.high.marks) return;
      track = { x: car.x, z: car.z, speed, clock: 0, smokeClock: 0, sparkClock: 0, sootTime: 0, seen: this.time,
        vehicle: car, simulationTime: state.time, wheels: [], detached: detachedParts(car, car.damage), panelDamage: damagePanels(car.damage) };
      this.tracks.set(car.id, track);
    }
    const observationGap = this.time - track.seen;
    track.seen = this.time;
    const continuous = track.vehicle === car && state.time >= track.simulationTime
      && observationGap <= Math.max(.15, dt * 2.5)
      && Math.hypot(car.x - track.x, car.z - track.z) <= speed * dt + 5;
    if (!continuous) {
      track.x = car.x; track.z = car.z; track.speed = speed; track.clock = 0;
      track.smokeClock = 0; track.sparkClock = 0; track.sootTime = 0;
    }
    const detached = detachedParts(car, car.damage), panels = damagePanels(car.damage);
    if (continuous && dt > 0 && !car.flight && !car.marine) {
      if (detached & ~track.detached) this.shedParts(car, track.detached, detached, !!car.damage?.exploded,
        0, 0, .6, hash(car.id) ^ Math.round(state.time * 1000), undefined,
        car.damage ? { ...car.damage, exploded: false, front: track.panelDamage[0], rear: track.panelDamage[1],
          left: track.panelDamage[2], right: track.panelDamage[3] } : undefined);
      if (panels.some((amount, i) => amount >= .43 && track!.panelDamage[i] < .43))
        this.shatterWindows(car, track.panelDamage, hash(car.id) ^ Math.round(state.time * 3253));
    }
    // Initial observation, load/teleport and repairs establish a new baseline without replaying a wreck.
    track.detached = detached; track.panelDamage = panels;
    this.collectRunningGear(car, track, dt, environment, continuous);
    track.vehicle = car; track.simulationTime = state.time;
    const damage = car.damage, burning = !!damage?.burning, wreck = !!damage?.exploded;
    if (wreck && !burning) track.sootTime += dt;
    else track.sootTime = 0;
    const heat = burning ? wreck ? clamp(1 - ((damage?.fireTime ?? 8) - 8) / 19, .26, 1) : clamp(.58 + (damage?.fireTime ?? 0) / 16)
      : wreck ? clamp(1 - track.sootTime / 35) : Math.max(clamp((58 - car.health) / 48), clamp((.42 - (damage?.engine ?? 1)) / .42) * .8);
    const engineOffset = car.flight ? .75 : car.marine ? -spec.length * .32 : spec.length * .27;
    const engineX = car.x + sin * engineOffset, engineZ = car.z - cos * engineOffset;
    const engineY = car.flight ? car.flight.altitude + 2.7 : (car.marine ? MARINE_WATER_LEVEL : 0) + Math.max(.65, Math.min(definition.visual.height * .68, 1.6));
    const max = VEHICLE_EFFECT_LIMITS[this.options.quality].sources;
    if (heat > .03 && this.sources.length < max) {
      const seed = hash(car.id) % 1000;
      this.sources.push({ x: engineX, z: engineZ, y: engineY, heading: car.heading, width: clamp(spec.width * .5, .35, 1.3), heat, seed, burning,
        wreck, distance: Math.hypot(car.x - state.player.x, car.z - state.player.z) });
      track.smokeClock += dt;
      const interval = (burning ? .10 : wreck ? .19 : .35 - heat * .19) * (this.options.quality === 'low' ? 1.8 : 1);
      if (dt > 0 && track.smokeClock >= interval && !this.options.reducedMotion) {
        track.smokeClock %= interval;
        const spread = spec.width * .25, r = this.random(), wind = environment.wind ?? .25;
        this.particle('smoke', engineX + (r - .5) * spread, engineY + .2, engineZ + (this.random() - .5) * spread,
          car.vx * .08 + wind * .8, .7 + heat * .7, car.vz * .08 + wind * .34,
          .30 + heat * .35, 2.0 + heat * 2.4, burning || wreck || heat > .7 ? 0x404447 : 0x9aabaa, 1, .30 + heat * .42);
      }
      if (burning && dt > 0 && !this.options.reducedMotion) {
        track.sparkClock += dt;
        if (track.sparkClock > .20) {
          track.sparkClock %= .20;
          this.particle('sparks', engineX + (this.random() - .5) * spec.width * .6, engineY + .4, engineZ,
            (this.random() - .5) * 1.2, 2.0 + this.random() * 2.4, (this.random() - .5) * 1.2,
            .025 + this.random() * .025, .8 + this.random() * .7, 0xff9d3d, 1.8);
        }
      }
    }
    if (car.flight || car.marine) { track.x = car.x; track.z = car.z; track.speed = speed; return; }
    const lateral = Math.abs(car.vx * cos + car.vz * sin), deceleration = dt > 0 ? (track.speed - speed) / dt : 0;
    const slipping = speed > 5 && (lateral > 3.4 || car.brakeLight && deceleration > 7
      || car.id === state.player.vehicleId && !!environment.handbrake);
    const travelled = Math.hypot(car.x - track.x, car.z - track.z);
    track.clock += dt;
    if (slipping && dt > 0 && travelled > .10 && travelled < 5 && track.clock >= .045) {
      const heading = Math.atan2(car.x - track.x, -(car.z - track.z)), rear = spec.length * .29;
      const axle = ['motorcycle', 'scooter'].includes(definition.visual.body) ? 0 : spec.width * .41;
      const x = (car.x + track.x) / 2 - sin * rear, z = (car.z + track.z) / 2 + cos * rear;
      for (const side of axle ? [-1, 1] : [0]) this.mark(x + cos * axle * side, z + sin * axle * side, heading,
        clamp(spec.width * .12, .16, .28), Math.min(2.5, travelled + .18));
      if (!this.options.reducedMotion && (environment.wetness ?? 0) < .55 && track.clock > .075) {
        this.particle('smoke', x, .25, z, car.vx * .09, .45, car.vz * .09, .24, .9, 0xa7acaa, 1, .25);
      }
      track.clock = 0;
    }
    if (!slipping || track.clock === 0) { track.x = car.x; track.z = car.z; }
    track.speed = speed;
  }

  /** A swept coarse footprint keeps the important panels out of solid building walls. */
  private debrisContact(particle: Particle, oldX: number, oldY: number, oldZ: number, support: number, floor: number): number {
    const m = this.transform.matrix.elements, wheel = particle.shape === 'wheel';
    const radiusX = Math.max(.04, (Math.abs(m[0]) + (wheel ? Math.hypot(m[4], m[8]) : Math.abs(m[4]) + Math.abs(m[8]))) * .5);
    const radiusZ = Math.max(.04, (Math.abs(m[2]) + (wheel ? Math.hypot(m[6], m[10]) : Math.abs(m[6]) + Math.abs(m[10]))) * .5);
    const dx = particle.x - oldX, dz = particle.z - oldZ;
    const boxes = this.collisionIndex.query(Math.min(oldX, particle.x) - radiusX, Math.min(oldZ, particle.z) - radiusZ,
      Math.max(oldX, particle.x) + radiusX, Math.max(oldZ, particle.z) + radiusZ);
    let first = 1, normalX = 0, normalZ = 0, contactX: number | undefined, contactZ: number | undefined;
    for (const box of boxes) {
      const minX = box.x - box.width / 2, maxX = box.x + box.width / 2;
      const minZ = box.z - box.depth / 2, maxZ = box.z + box.depth / 2;
      if (particle.x >= minX && particle.x <= maxX && particle.z >= minZ && particle.z <= maxZ
        && oldY - support >= box.height - .08) {
        floor = Math.max(floor, box.height + .012); continue;
      }
      if (particle.y - support >= box.height || oldY - support >= box.height) continue;
      const loX = minX - radiusX, hiX = maxX + radiusX, loZ = minZ - radiusZ, hiZ = maxZ + radiusZ;
      if (oldX > loX && oldX < hiX && oldZ > loZ && oldZ < hiZ) {
        // A panel may begin inside the coarse margin of the wall that tore it off.
        const xGap = Math.min(oldX - loX, hiX - oldX), zGap = Math.min(oldZ - loZ, hiZ - oldZ);
        const nx = xGap < zGap ? oldX < box.x ? -1 : 1 : 0;
        const nz = xGap < zGap ? 0 : oldZ < box.z ? -1 : 1;
        if (particle.vx * nx + particle.vz * nz < 0) {
          first = 0; normalX = nx; normalZ = nz;
          contactX = nx ? nx < 0 ? loX : hiX : oldX;
          contactZ = nz ? nz < 0 ? loZ : hiZ : oldZ;
        }
        continue;
      }
      let enter = 0, leave = 1, nx = 0, nz = 0;
      let hit = true;
      for (let axis = 0; axis < 2; axis++) {
        const origin = axis ? oldZ : oldX, delta = axis ? dz : dx;
        const lo = axis ? loZ : loX, hi = axis ? hiZ : hiX;
        if (Math.abs(delta) < 1e-8) { if (origin < lo || origin > hi) hit = false; continue; }
        const a = (lo - origin) / delta, b = (hi - origin) / delta;
        const near = Math.min(a, b), far = Math.max(a, b);
        if (near > enter) { enter = near; nx = axis ? 0 : delta > 0 ? -1 : 1; nz = axis ? delta > 0 ? -1 : 1 : 0; }
        leave = Math.min(leave, far);
        if (enter > leave) hit = false;
      }
      if (hit && enter >= 0 && enter <= first && leave >= 0 && (nx || nz)) {
        first = enter; normalX = nx; normalZ = nz; contactX = contactZ = undefined;
      }
    }
    if (normalX || normalZ) {
      particle.x = (contactX ?? oldX + dx * Math.max(0, first - .015)) + normalX * .015;
      particle.z = (contactZ ?? oldZ + dz * Math.max(0, first - .015)) + normalZ * .015;
      const incoming = particle.vx * normalX + particle.vz * normalZ;
      if (incoming < 0) { particle.vx -= incoming * normalX * 1.32; particle.vz -= incoming * normalZ * 1.32; }
      particle.spinX *= .65; particle.spinY *= .65; particle.spinZ *= .65;
    }
    return floor;
  }

  private debrisTrails(particle: Particle, dt: number): void {
    if (!particle.major || particle.heat <= 0 || dt <= 0) return;
    const cooling = 8 + particle.heat * 4, heat = particle.heat * clamp(1 - particle.age / cooling);
    if (heat <= .02) return;
    particle.trailClock += dt;
    const interval = (this.options.quality === 'low' ? .42 : .22) * (particle.grounded ? 1.45 : 1);
    if (particle.trailClock < interval || this.trailBudget <= 0) return;
    particle.trailClock %= interval; this.trailBudget--;
    const damp = this.wetness * .6;
    this.particle('smoke', particle.x, particle.y + .10, particle.z,
      particle.vx * .07 + this.wind * .55, .35 + heat * .65, particle.vz * .07 + this.wind * .18,
      .10 + heat * .22, 1.4 + heat * 1.5, damp > .35 ? 0x8d9294 : heat > .4 ? 0x383b3d : 0x686867,
      1, .16 + heat * .20);
    if (!particle.grounded && particle.age < 3.5) this.particle('sparks', particle.x, particle.y, particle.z,
      -particle.vx * .07, .3, -particle.vz * .07, .018 + heat * .016, .3 + heat * .35,
      this.options.reducedFlashes ? 0xa58562 : 0xfba34f, 2.3);
    if (heat > .24 + damp && particle.seed % 3 < 2) {
      const flame = this.particle('fire', particle.x, particle.y + .12, particle.z,
        this.wind * .09, .32 + heat * .35, 0, .12 + heat * .21, .45 + heat * .3, 0xffa45a, 1.35, .65);
      flame.delay = particle.grounded ? .04 : 0;
    }
  }

  private debrisGroundDetail(particle: Particle, floor: number, speed: number, impact: number, dt: number): void {
    if (!particle.major) return;
    const metal = particle.surface !== 1 && particle.surface !== 2;
    particle.contactClock += dt;
    if (metal && this.contactBudget > 0 && (impact > 2.4 || speed > 2 && particle.contactClock > .12)) {
      this.contactBudget--; particle.contactClock = 0;
      const count = this.options.quality === 'low' ? 1 : impact > 2.4 ? 3 : 2;
      for (let i = 0; i < count; i++) this.particle('sparks', particle.x, floor + .06, particle.z,
        -particle.vx * .15 + (this.random() - .5) * 1.8, .35 + this.random(),
        -particle.vz * .15 + (this.random() - .5) * 1.8, .02, .18 + this.random() * .2,
        this.options.reducedFlashes ? 0xa98c67 : 0xffbf72, 2.6);
      if (impact > 3.5) this.particle('smoke', particle.x, floor + .12, particle.z,
        particle.vx * .12, .28, particle.vz * .12, .12 + Math.min(impact, 10) * .012, .7,
        this.wetness > .5 ? 0x909599 : 0x89817a, 1, .18);
      if (particle.grounded && speed > 2 && Math.floor(particle.settleClock * 3) !== Math.floor((particle.settleClock - dt) * 3))
        this.mark(particle.x, particle.z, Math.atan2(particle.vx, -particle.vz), .035, Math.min(.9, speed * .18), false, true, floor);
    }
    if (particle.grounded && particle.settleClock > .4 && speed < .5 && particle.burn > .5 && !particle.scorched) {
      particle.scorched = true;
      const size = Math.max(particle.sx, particle.sy, particle.sz);
      this.mark(particle.x, particle.z, -particle.ry, clamp(size * .65, .24, 1.3), clamp(size * .95, .35, 2.1), true, false, floor);
    }
  }

  private stepDebris(particle: Particle, dt: number): void {
    if (dt <= 0 || particle.settled) return;
    const oldX = particle.x, oldY = particle.y, oldZ = particle.z;
    const wheel = particle.shape === 'wheel', rubber = particle.surface === 1;
    const sheet = particle.shape === 'panel' || particle.shape === 'door' || particle.shape === 'fender';
    const wasGrounded = particle.grounded;
    const drag = Math.exp(-(wasGrounded ? wheel && particle.settleClock < 3.5 ? .48 : 1.65 + this.wetness * .35
      : sheet ? .62 : particle.major ? .20 : .55) * dt);
    particle.vx *= drag; particle.vz *= drag; particle.vy -= 10 * dt;
    particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.z += particle.vz * dt;
    const speed = Math.hypot(particle.vx, particle.vz);
    const angularDrag = Math.exp(-(wasGrounded ? 3.2 : .25) * dt);
    particle.spinX *= angularDrag; particle.spinY *= angularDrag; particle.spinZ *= angularDrag;
    if (wasGrounded) {
      particle.settleClock += dt;
      const ease = 1 - Math.exp(-dt * (wheel ? 4.5 : 8));
      if (wheel && speed > .85 && particle.settleClock < 3.5) {
        // Tires roll around their local X axle, then wobble onto their side as they slow.
        particle.ry = approachAngle(particle.ry, Math.atan2(-particle.vx, -particle.vz), ease);
        particle.rx -= speed / Math.max(.15, particle.sy * .5) * dt;
        particle.rz = approachAngle(particle.rz, Math.sin(particle.age * 9 + particle.seed) * .12, ease);
      } else {
        particle.rx = approachAngle(particle.rx, particle.restX, ease);
        particle.rz = approachAngle(particle.rz, particle.restZ, ease);
        particle.ry += particle.spinY * dt;
      }
    } else {
      particle.rx += particle.spinX * dt; particle.ry += particle.spinY * dt; particle.rz += particle.spinZ * dt;
    }
    this.transform.rotation.set(particle.rx, particle.ry, particle.rz, 'YXZ');
    this.transform.scale.set(particle.sx, particle.sy, particle.sz); this.transform.updateMatrix();
    const matrix = this.transform.matrix.elements;
    const support = Math.max(.015, (Math.abs(matrix[1]) + (wheel
      ? Math.hypot(matrix[5], matrix[9]) : Math.abs(matrix[5]) + Math.abs(matrix[9]))) * .5);
    if (marineWaterAt(particle) && particle.y - support < MARINE_WATER_LEVEL + .02) {
      // Heavy wreckage sinks; it must never bounce or leave hot scraps on an invisible seabed.
      particle.active = false; return;
    }
    let floor = this.floor(particle.x, particle.z);
    if (particle.major) floor = this.debrisContact(particle, oldX, oldY, oldZ, support, floor);
    if (particle.y <= floor + support + (wasGrounded ? .10 : 0)) {
      particle.y = floor + support;
      const impact = wasGrounded ? 0 : Math.max(0, -particle.vy);
      if (!wasGrounded) {
        particle.bounces++;
        particle.vx *= rubber ? .86 : .72; particle.vz *= rubber ? .86 : .72;
      }
      particle.vy = impact > 1.4 && particle.bounces < (rubber ? 5 : 4) ? impact * (rubber ? .46 : .24) : 0;
      particle.grounded = particle.vy === 0;
      this.debrisGroundDetail(particle, floor, speed, impact, dt);
      const aligned = Math.abs(Math.sin(particle.rx - particle.restX)) < .025
        && Math.abs(Math.sin(particle.rz - particle.restZ)) < .025;
      if (particle.grounded && speed < .14 && particle.settleClock > .8 && aligned) {
        particle.settled = true; particle.vx = particle.vy = particle.vz = 0;
        particle.spinX = particle.spinY = particle.spinZ = 0;
        particle.y = floor + Math.max(support, particle.restHeight);
      }
    } else particle.grounded = false;
  }

  update(state: GameState, elapsed: number, view?: ViewBounds, environment: VehicleEffectsEnvironment = {}): void {
    if (this.disposed) return;
    const dt = Number.isFinite(elapsed) ? clamp(elapsed, 0, .1) : 0;
    this.time += dt; this.view = view; this.sources.length = 0;
    this.wind = Number.isFinite(environment.wind) ? environment.wind! : .25;
    this.wetness = Number.isFinite(environment.wetness) ? clamp(environment.wetness!) : 0;
    for (const [id, track] of this.tracks) if (this.time - track.seen > 2) this.tracks.delete(id);
    // The player's smoke/fire always receives a slot, even in a crowded pile-up.
    const player = state.vehicles.find(car => car.id === state.player.vehicleId);
    if (player) this.collect(player, state, dt, environment);
    const priority = (car: VehicleState) => car.damage?.burning ? 0 : car.damage?.exploded ? 1
      : car.damage?.wheels?.some(wheel => wheel.blown || wheel.pressure < .18) ? 2 : 3;
    const nearby = state.vehicles.filter(car => car !== player && this.nearby(car.x, car.z, 8 + (car.flight?.altitude ?? 0) * .8));
    nearby.sort((a, b) => priority(a) - priority(b)
      || (a.x - state.player.x) ** 2 + (a.z - state.player.z) ** 2 - (b.x - state.player.x) ** 2 - (b.z - state.player.z) ** 2);
    for (const car of nearby) this.collect(car, state, dt, environment);
    this.sources.sort((a, b) => a.distance - b.distance);
    this.trailBudget = this.options.quality === 'low' ? 3 : 8;
    this.contactBudget = this.options.quality === 'low' ? 2 : 6;
    for (const kind of ['smoke', 'fire', 'sparks', 'debris'] as const) {
      for (const particle of this[kind]) {
        if (!particle.active) continue;
        if (particle.delay > 0) { particle.delay = Math.max(0, particle.delay - dt); continue; }
        particle.age += dt;
        if (particle.age >= particle.life) { particle.active = false; continue; }
        if (kind === 'debris') { this.stepDebris(particle, dt); continue; }
        const air = kind === 'smoke' || kind === 'fire', drag = Math.exp(-(air ? .8 : .3) * dt);
        particle.vx *= drag; particle.vz *= drag;
        particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.z += particle.vz * dt;
        particle.vy += dt * (air ? .16 : -10);
        const ground = air ? 0 : this.floor(particle.x, particle.z) + .025;
        if (!air && particle.y < ground) {
          particle.y = ground;
          particle.active = false;
        }
      }
    }
    // Rotate the starting slot so distant fragments do not starve behind the first wreck.
    if (dt > 0) {
      const count = VEHICLE_EFFECT_LIMITS[this.options.quality].debris;
      for (let i = 0; i < count; i++) {
        const particle = this.debris[(this.trailCursor + i) % count];
        if (particle.active && particle.delay <= 0) this.debrisTrails(particle, dt);
      }
      this.trailCursor = (this.trailCursor + 1) % count;
    }
    for (const mark of this.marks) if (mark.active && (mark.age += dt) > mark.life) mark.active = false;
    for (const wave of this.waves) if (wave.active && (wave.age += dt) > .7) wave.active = false;
    this.burst.life = Math.max(0, this.burst.life - dt);
    this.writeSprites(); this.writeSolids(this.sparkMesh, this.sparks, true); this.writeSolids(this.debrisMesh, this.debris, false);
    this.writeSurfaces(); this.lightFire();
  }

  private place(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number): void {
    this.transform.position.set(x, y, z); this.transform.scale.set(sx, sy, sz); this.transform.updateMatrix();
    mesh.setMatrixAt(index, this.transform.matrix); mesh.setColorAt(index, this.color.setHex(color));
  }
  private finish(mesh: THREE.InstancedMesh, count: number, attribute: string): void {
    mesh.count = count; mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    (mesh.geometry.getAttribute(attribute) as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  private writeSprites(): void {
    let smokeCount = 0, fireCount = 0;
    const smokeData = this.smokeMesh.geometry.getAttribute('plume') as THREE.InstancedBufferAttribute;
    const fireData = this.fireMesh.geometry.getAttribute('plume') as THREE.InstancedBufferAttribute;
    this.transform.rotation.set(0, 0, 0);
    for (const source of this.sources) {
      if (source.burning) for (let i = 0; i < 3; i++) {
        const phase = this.options.reducedMotion ? .5 : this.time * 2.1 + source.seed + i * 1.9;
        const flicker = this.options.reducedFlashes ? 1 : .90 + Math.sin(phase * 3.4) * .1;
        const width = source.width * (i === 1 ? .83 : .63), height = (i === 1 ? 1.37 : .94) * (.62 + source.heat * .70);
        const side = (i - 1) * source.width * .48, along = i === 1 ? .2 : -.15;
        this.place(this.fireMesh, fireCount, source.x + Math.cos(source.heading) * side + Math.sin(source.heading) * along,
          source.y + height * .58, source.z + Math.sin(source.heading) * side - Math.cos(source.heading) * along, width, height, 1, 0xffffff);
        fireData.setXYZW(fireCount++, phase, source.seed + i * 17, .85, flicker);
      }
      if (this.options.reducedMotion) for (let i = 0; i < 3; i++) {
        const size = .45 + i * .32 + source.heat * .3;
        this.place(this.smokeMesh, smokeCount, source.x + i * .16, source.y + 1 + i * .9, source.z, size, size, 1, source.burning || source.wreck ? 0x45494b : 0x879390);
        smokeData.setXYZW(smokeCount++, .3, source.seed + i * 3, (.44 - i * .09) * source.heat, 1);
      }
    }
    for (const particle of this.smoke) if (particle.active && particle.delay <= 0 && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life, size = particle.size * (1 + age * 2.3);
      this.place(this.smokeMesh, smokeCount, particle.x, particle.y, particle.z, size, size, 1, particle.color);
      smokeData.setXYZW(smokeCount++, age, particle.seed, particle.shade * Math.min(1, .15 + age * 8) * (1 - age) ** 1.3, 1);
    }
    for (const particle of this.fire) if (particle.active && particle.delay <= 0 && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life, size = particle.size * (.5 + Math.min(1, age * 5) * 1.4);
      this.place(this.fireMesh, fireCount, particle.x, particle.y, particle.z, size, size * particle.stretch, 1, particle.color);
      fireData.setXYZW(fireCount++, age * 2, particle.seed, (1 - age) * .87,
        particle.shade * (this.options.reducedFlashes ? .55 : .95));
    }
    this.finish(this.smokeMesh, smokeCount, 'plume'); this.finish(this.fireMesh, fireCount, 'plume');
  }
  private writeSolids(mesh: THREE.InstancedMesh, particles: Particle[], sparks: boolean): void {
    const opacity = mesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    const surfaces = !sparks ? mesh.geometry.getAttribute('debrisSurface') as THREE.InstancedBufferAttribute : undefined;
    const shapes = !sparks ? mesh.geometry.getAttribute('fragmentKind') as THREE.InstancedBufferAttribute : undefined;
    const finishes = !sparks ? mesh.geometry.getAttribute('fragmentFinish') as THREE.InstancedBufferAttribute : undefined;
    let count = 0;
    for (const particle of particles) if (particle.active && particle.delay <= 0 && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life;
      if (sparks) {
        this.velocityDirection.set(particle.vx, particle.vy, particle.vz);
        if (this.velocityDirection.lengthSq() < .001) this.velocityDirection.copy(this.upDirection);
        this.transform.quaternion.setFromUnitVectors(this.upDirection, this.velocityDirection.normalize());
      }
      else this.transform.rotation.set(particle.rx, particle.ry, particle.rz, 'YXZ');
      const length = sparks ? Math.max(particle.sy, Math.min(.45, Math.hypot(particle.vx, particle.vy, particle.vz) * .018)) : particle.sy;
      this.place(mesh, count, particle.x, particle.y, particle.z, particle.sx, length, particle.sz, particle.color);
      surfaces?.setX(count, particle.surface);
      shapes?.setX(count, VEHICLE_DEBRIS_SHAPE[particle.shape]);
      const heat = particle.heat * clamp(1 - particle.age / 9) ** 2 * (this.options.reducedFlashes ? .18 : 1);
      finishes?.setXYZW(count, heat, particle.burn, particle.seed, clamp(.2 + particle.bounces * .16 + particle.settleClock * .08));
      opacity.setX(count++, sparks ? Math.min(1, (1 - age) * 2) : clamp((particle.life - particle.age) / (particle.major ? 3 : 2)));
    }
    this.finish(mesh, count, 'opacity');
    if (surfaces) surfaces.needsUpdate = true;
    if (shapes) shapes.needsUpdate = true;
    if (finishes) finishes.needsUpdate = true;
  }
  private writeSurfaces(): void {
    let marks = 0, waves = 0;
    const markOpacity = this.markMesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    const scorch = this.markMesh.geometry.getAttribute('scorch') as THREE.InstancedBufferAttribute;
    const waveOpacity = this.waveMesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    for (const mark of this.marks) if (mark.active && this.nearby(mark.x, mark.z)) {
      this.transform.rotation.set(0, -mark.heading, 0);
      this.place(this.markMesh, marks, mark.x, mark.y ?? this.floor(mark.x, mark.z), mark.z, mark.width, 1, mark.length, mark.scorch ? 0x121514 : mark.rim ? 0x8b8578 : 0x222827);
      scorch.setX(marks, Number(mark.scorch));
      markOpacity.setX(marks++, (mark.scorch ? .67 : mark.rim ? .36 : .46) * Math.min(1, (mark.life - mark.age) / 8));
    }
    for (const wave of this.waves) if (wave.active && this.nearby(wave.x, wave.z)) {
      const age = wave.age / .7, radius = wave.radius * Math.sqrt(age);
      this.transform.rotation.set(0, 0, 0);
      this.place(this.waveMesh, waves, wave.x, this.floor(wave.x, wave.z) + .01, wave.z, radius * 2, 1, radius * 2, 0xb9a17b);
      waveOpacity.setX(waves++, (1 - age) ** 2 * .24);
    }
    this.finish(this.markMesh, marks, 'opacity'); this.finish(this.waveMesh, waves, 'opacity');
    scorch.needsUpdate = true;
  }
  private lightFire(): void {
    let sourceIndex = 0;
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]; light.intensity = 0;
      if (i === 0 && this.burst.life > 0 && !this.options.reducedFlashes) {
        light.position.set(this.burst.x, this.burst.y + 2.2, this.burst.z); light.intensity = 145 * (this.burst.life / .48) ** 2;
        continue;
      }
      if (i === 1 && this.options.quality === 'low') continue;
      while (sourceIndex < this.sources.length && !this.sources[sourceIndex].burning) sourceIndex++;
      const source = this.sources[sourceIndex++];
      if (!source) continue;
      light.position.set(source.x, source.y + 1.3, source.z);
      const flicker = this.options.reducedFlashes || this.options.reducedMotion ? 1 : .94 + Math.sin(this.time * 13 + source.seed) * .06;
      light.intensity = (this.options.quality === 'low' ? 32 : 53) * source.heat * flicker;
    }
  }

  stats(): { smoke: number; fire: number; sparks: number; debris: number; marks: number; waves: number; sources: number; drawCalls: number; lights: number } {
    return { smoke: this.smoke.filter(p => p.active).length, fire: this.fire.filter(p => p.active).length,
      sparks: this.sparks.filter(p => p.active).length, debris: this.debris.filter(p => p.active).length,
      marks: this.marks.filter(p => p.active).length, waves: this.waves.filter(p => p.active).length, sources: this.sources.length,
      drawCalls: [this.smokeMesh, this.fireMesh, this.sparkMesh, this.debrisMesh, this.markMesh, this.waveMesh].filter(mesh => mesh.count > 0).length,
      lights: this.lights.filter(light => light.intensity > 0).length };
  }
  clear(): void {
    for (const pool of [this.smoke, this.fire, this.sparks, this.debris, this.marks, this.waves]) for (const item of pool) item.active = false;
    for (const mesh of [this.smokeMesh, this.fireMesh, this.sparkMesh, this.debrisMesh, this.markMesh, this.waveMesh]) mesh.count = 0;
    this.tracks.clear(); this.sources.length = 0; this.lastEvent = -1; this.burst.life = 0;
    this.time = 0; this.view = undefined; this.random = sequence(0x56454849);
    this.cursors = { smoke: 0, fire: 0, sparks: 0, debris: 0, parts: 0, marks: 0, waves: 0 };
    this.trailBudget = 0; this.contactBudget = 0; this.trailCursor = 0; this.wind = .25; this.wetness = 0;
    this.lights.forEach(light => light.intensity = 0);
  }
  dispose(): void {
    if (this.disposed) return;
    this.clear(); this.disposed = true;
    this.root.removeFromParent();
    for (const mesh of [this.smokeMesh, this.fireMesh, this.sparkMesh, this.debrisMesh, this.markMesh, this.waveMesh]) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose();
    }
    this.root.clear();
  }
}
