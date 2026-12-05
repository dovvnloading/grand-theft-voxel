import * as THREE from 'three';
import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleWheelLayout } from '../core/vehicle-damage';
import { COUNTY_EDGE, countyDrivingSurface, isCountyWorld } from '../bellwether';
import { renderSurface, surfaceTop } from './surface-height';
import { marineWaterAt } from '../core/marine-navigation';
import { MARINE_WATER_LEVEL } from '../marine-world';
import type { GameEvent, GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from '../core/types';

export interface VehicleEffectsOptions { quality: 'high' | 'low'; reducedMotion: boolean; reducedFlashes: boolean }
export interface VehicleEffectsEnvironment { wind?: number; wetness?: number; handbrake?: boolean }
/** A pile-up cannot grow the GPU buffers or allocate one light per burning car. */
export const VEHICLE_EFFECT_LIMITS = {
  high: { smoke: 128, fire: 72, sparks: 144, debris: 80, marks: 192, waves: 6, sources: 10 },
  low: { smoke: 48, fire: 30, sparks: 48, debris: 28, marks: 72, waves: 2, sources: 4 },
} as const;
type Particle = { active: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; stretch: number; seed: number; shade: number; color: number; surface: number };
type Mark = { active: boolean; x: number; z: number; heading: number; width: number; length: number; age: number; life: number; scorch: boolean; rim: boolean };
type Wave = { active: boolean; x: number; z: number; age: number; radius: number };
type WheelTrack = { id: string; punctured: boolean; blown: boolean; rubber: number; rim: number;
  shed: number; metalLoss: number; rubberClock: number; sparkClock: number; markClock: number };
type Track = { x: number; z: number; speed: number; clock: number; smokeClock: number; sparkClock: number; sootTime: number; seen: number;
  vehicle: VehicleState; simulationTime: number; wheels: WheelTrack[]; lamps?: number[] };
type Source = { x: number; y: number; z: number; heading: number; width: number; heat: number; seed: number; burning: boolean; wreck: boolean; distance: number };
const defaults: VehicleEffectsOptions = { quality: 'high', reducedMotion: false, reducedFlashes: false };
const lampKeys = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const;
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const emptyParticle = (): Particle => ({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0,
  size: 0, stretch: 1, seed: 0, shade: 1, color: 0xffffff, surface: 0 });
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
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.setAttribute('opacity', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  const material = fadingMaterial(spark ? new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
    : new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, metalness: .4, roughness: .64, flatShading: true }));
  if (!spark) {
    geometry.setAttribute('debrisSurface', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
    const fade = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      fade(shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float debrisSurface; varying float fragmentSurface;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfragmentSurface=debrisSurface;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float fragmentSurface;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(fragmentSurface>.5) roughnessFactor=fragmentSurface>1.5?.13:.96;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(fragmentSurface>.5) metalnessFactor=0.;');
    };
    material.customProgramCacheKey = () => 'vehicle-debris-surfaces-v2';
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
  private marks: Mark[] = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.marks }, () => ({ active: false, x: 0, z: 0, heading: 0,
    width: 0, length: 0, age: 0, life: 0, scorch: false, rim: false }));
  private waves: Wave[] = Array.from({ length: VEHICLE_EFFECT_LIMITS.high.waves }, () => ({ active: false, x: 0, z: 0, age: 0, radius: 0 }));
  private cursors = { smoke: 0, fire: 0, sparks: 0, debris: 0, marks: 0, waves: 0 };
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
  private color = new THREE.Color();

  constructor(scene: THREE.Scene, private world: WorldDefinition) {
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
      this[kind].forEach((particle, i) => { if (i >= limits[kind] || options.reducedMotion) particle.active = false; });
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
  private particle(kind: 'smoke' | 'fire' | 'sparks' | 'debris', x: number, y: number, z: number, vx: number, vy: number, vz: number,
    size: number, life: number, color: number, stretch = 1, shade = 1,
    surface = marineWaterAt({ x, z }) ? MARINE_WATER_LEVEL : 0): void {
    const max = VEHICLE_EFFECT_LIMITS[this.options.quality][kind], particle = this[kind][this.cursors[kind]++ % max];
    Object.assign(particle, { active: true, x, y, z, vx, vy, vz, size, life, color, stretch, shade, surface, age: 0, seed: this.random() * 100 });
  }
  private mark(x: number, z: number, heading: number, width: number, length: number, scorch = false, rim = false): void {
    const mark = this.marks[this.cursors.marks++ % VEHICLE_EFFECT_LIMITS[this.options.quality].marks];
    Object.assign(mark, { active: true, x, z, heading, width, length, age: 0, life: scorch ? 55 : 28, scorch, rim });
  }

  event(event: GameEvent): void {
    if (this.disposed || !Number.isFinite(event.id) || event.id <= this.lastEvent) return;
    if (event.key !== 'vehicle_exploded' && event.impact?.targetKind !== 'vehicle') return;
    this.lastEvent = event.id;
    const x = event.x, z = event.z;
    if (x === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const water = marineWaterAt({ x, z }), y = event.y ?? (water ? MARINE_WATER_LEVEL : 0);
    if (!this.nearby(x, z, 24 + y * .8)) return;
    const random = sequence(event.id * 7919 + 0x56455850);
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
      for (let i = 0; i < Math.ceil(16 * quality); i++) {
        const angle = random() * Math.PI * 2, speed = .5 + random() * 3.1;
        this.particle('fire', x + Math.sin(angle) * .6, y + .8 + random() * .9, z + Math.cos(angle) * .6,
          Math.sin(angle) * speed, 1.2 + random() * 3, Math.cos(angle) * speed, .95 + random() * 1.1, .65 + random() * .7, 0xffb64c, 1, .9);
      }
      for (let i = 0; i < Math.ceil(20 * quality); i++) {
        const angle = random() * Math.PI * 2, speed = random() * 3;
        this.particle('smoke', x, y + .8 + random() * 1.6, z, Math.sin(angle) * speed, 1.4 + random() * 2.4,
          Math.cos(angle) * speed, .7 + random() * 1.25, 3.4 + random() * 2.6, 0x3e4244, 1, .65);
      }
      for (let i = 0; i < Math.ceil(44 * quality); i++) {
        const angle = random() * Math.PI * 2, speed = 3 + random() * 11, fragment = i % 3 === 0;
        this.particle(fragment ? 'debris' : 'sparks', x, y + .9, z, Math.sin(angle) * speed, 2 + random() * 7,
          Math.cos(angle) * speed, fragment ? .13 + random() * .30 : .04 + random() * .05,
          fragment ? 2.8 + random() * 2 : .7 + random() * 1.4, fragment ? (i % 2 ? 0x252b2c : 0x7b8585) : 0xffbc54, fragment ? 1 + random() * 3 : 2.8);
      }
      return;
    }
    const impact = event.impact!;
    if (this.options.reducedMotion || impact.damage <= 0 || impact.source === 'fire' || impact.source === 'electric') return;
    const severity = clamp(Math.max(impact.strength, impact.damage / 35)), count = Math.ceil((3 + severity * 14) * (this.options.quality === 'low' ? .45 : 1));
    for (let i = 0; i < count; i++) {
      const speed = 1.5 + random() * (3 + severity * 6), angle = random() * Math.PI * 2, fragment = severity > .25 && i % 4 === 0;
      this.particle(fragment ? 'debris' : 'sparks', x, y + .65 + random() * .35, z,
        impact.directionX * speed * .45 + Math.sin(angle) * speed * .5, 1 + random() * 3,
        impact.directionZ * speed * .45 + Math.cos(angle) * speed * .5,
        fragment ? .07 + random() * .16 : .025 + random() * .035, fragment ? 1.8 + random() : .24 + random() * .48,
        fragment ? (i % 8 ? 0x739797 : 0x535a5c) : 0xffc572, fragment ? 1.8 : 3.6);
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
        vehicle: car, simulationTime: state.time, wheels: [] };
      this.tracks.set(car.id, track);
    }
    track.seen = this.time;
    const continuous = track.vehicle === car && state.time >= track.simulationTime
      && Math.hypot(car.x - track.x, car.z - track.z) <= speed * dt + 5;
    if (!continuous) {
      track.x = car.x; track.z = car.z; track.speed = speed; track.clock = 0;
      track.smokeClock = 0; track.sparkClock = 0; track.sootTime = 0;
    }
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

  update(state: GameState, elapsed: number, view?: ViewBounds, environment: VehicleEffectsEnvironment = {}): void {
    if (this.disposed) return;
    const dt = Number.isFinite(elapsed) ? clamp(elapsed, 0, .1) : 0;
    this.time += dt; this.view = view; this.sources.length = 0;
    // The player's smoke/fire always receives a slot, even in a crowded pile-up.
    const player = state.vehicles.find(car => car.id === state.player.vehicleId);
    if (player) this.collect(player, state, dt, environment);
    const priority = (car: VehicleState) => car.damage?.burning ? 0 : car.damage?.exploded ? 1
      : car.damage?.wheels?.some(wheel => wheel.blown || wheel.pressure < .18) ? 2 : 3;
    const nearby = state.vehicles.filter(car => car !== player && this.nearby(car.x, car.z, 8 + (car.flight?.altitude ?? 0) * .8));
    nearby.sort((a, b) => priority(a) - priority(b)
      || (a.x - state.player.x) ** 2 + (a.z - state.player.z) ** 2 - (b.x - state.player.x) ** 2 - (b.z - state.player.z) ** 2);
    for (const car of nearby) this.collect(car, state, dt, environment);
    for (const [id, track] of this.tracks) if (this.time - track.seen > 2) this.tracks.delete(id);
    this.sources.sort((a, b) => a.distance - b.distance);
    for (const kind of ['smoke', 'fire', 'sparks', 'debris'] as const) {
      for (const particle of this[kind]) {
        if (!particle.active) continue;
        particle.age += dt;
        if (particle.age >= particle.life) { particle.active = false; continue; }
        const air = kind === 'smoke' || kind === 'fire', drag = Math.exp(-(air ? .8 : .3) * dt);
        particle.vx *= drag; particle.vz *= drag;
        particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.z += particle.vz * dt;
        particle.vy += dt * (air ? .16 : -10);
        const ground = air ? 0 : this.floor(particle.x, particle.z) + .025;
        if (!air && particle.y < ground) {
          particle.y = ground;
          if (kind === 'debris') {
            const rubber = particle.surface === 1;
            particle.vy = Math.abs(particle.vy) > .45 ? Math.abs(particle.vy) * (rubber ? .36 : .24) : 0;
            particle.vx *= rubber ? .59 : .48; particle.vz *= rubber ? .59 : .48;
          }
          else particle.active = false;
        }
      }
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
    for (const particle of this.smoke) if (particle.active && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life, size = particle.size * (1 + age * 2.3);
      this.place(this.smokeMesh, smokeCount, particle.x, particle.y, particle.z, size, size, 1, particle.color);
      smokeData.setXYZW(smokeCount++, age, particle.seed, particle.shade * Math.min(1, .15 + age * 8) * (1 - age) ** 1.3, 1);
    }
    for (const particle of this.fire) if (particle.active && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life, size = particle.size * (.5 + Math.min(1, age * 5) * 1.4);
      this.place(this.fireMesh, fireCount, particle.x, particle.y, particle.z, size, size, 1, particle.color);
      fireData.setXYZW(fireCount++, age * 2, particle.seed, (1 - age) * .87, this.options.reducedFlashes ? .55 : .95);
    }
    this.finish(this.smokeMesh, smokeCount, 'plume'); this.finish(this.fireMesh, fireCount, 'plume');
  }
  private writeSolids(mesh: THREE.InstancedMesh, particles: Particle[], sparks: boolean): void {
    const opacity = mesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    const surfaces = !sparks ? mesh.geometry.getAttribute('debrisSurface') as THREE.InstancedBufferAttribute : undefined;
    let count = 0;
    for (const particle of particles) if (particle.active && this.nearby(particle.x, particle.z, 24 + particle.y * .8)) {
      const age = particle.age / particle.life;
      const settled = !sparks && particle.surface > 0 && particle.y <= this.floor(particle.x, particle.z) + .03 && Math.abs(particle.vy) < .45;
      if (settled) this.transform.rotation.set(Math.PI / 2, 0, particle.seed);
      else this.transform.rotation.set(particle.seed + particle.age * 3, particle.seed * .3 + particle.age * 2, particle.age * 4);
      this.place(mesh, count, particle.x, particle.y, particle.z, particle.size, particle.size * particle.stretch, particle.size * (sparks ? .7 : .35), particle.color);
      surfaces?.setX(count, particle.surface);
      opacity.setX(count++, Math.min(1, (1 - age) * (sparks ? 2 : 4)));
    }
    this.finish(mesh, count, 'opacity');
    if (surfaces) surfaces.needsUpdate = true;
  }
  private writeSurfaces(): void {
    let marks = 0, waves = 0;
    const markOpacity = this.markMesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    const scorch = this.markMesh.geometry.getAttribute('scorch') as THREE.InstancedBufferAttribute;
    const waveOpacity = this.waveMesh.geometry.getAttribute('opacity') as THREE.InstancedBufferAttribute;
    for (const mark of this.marks) if (mark.active && this.nearby(mark.x, mark.z)) {
      this.transform.rotation.set(0, -mark.heading, 0);
      this.place(this.markMesh, marks, mark.x, this.floor(mark.x, mark.z), mark.z, mark.width, 1, mark.length, mark.scorch ? 0x121514 : mark.rim ? 0x8b8578 : 0x222827);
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
    this.cursors = { smoke: 0, fire: 0, sparks: 0, debris: 0, marks: 0, waves: 0 };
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
