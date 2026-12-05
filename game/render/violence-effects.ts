import * as THREE from 'three';
import { WEAPONS } from '../weapon-catalog';
import { COUNTY_EDGE, countySurface, isCountyWorld, openCountyWorld } from '../bellwether';
import { PROJECTILE_HEIGHT, traceShot } from '../core/combat';
import { ANIMAL_SPECIES } from '../core/animal-catalog';
import type { GameEvent, GameState, Vec2, ViewBounds, WorldDefinition } from '../core/types';
import { withWeaponEffectShape } from './weapon-effect-material';

export type BloodIntensity = 'full' | 'reduced' | 'off';
export interface ViolencePresentation {
  bloodIntensity: BloodIntensity; quality: 'high' | 'low'; reducedMotion: boolean; reducedFlashes: boolean;
}
/** Hits use three batches; active arsenal entities share one additional batch. */
export const ARSENAL_EFFECT_LIMITS = { high: 384, low: 160 } as const;
export const VIOLENCE_EFFECT_LIMITS = {
  high: { particles: 320, stains: 256, marks: 48, trails: 24 },
  low: { particles: 96, stains: 80, marks: 20, trails: 8 },
} as const;
interface Particle {
  active: boolean; blood: boolean; casing: boolean; x: number; y: number; z: number;
  vx: number; vy: number; vz: number; life: number; duration: number; size: number; spin: number; color: number;
  smoke: boolean; shell: boolean; settled: boolean;
}
interface Stain {
  active: boolean; x: number; y: number; z: number; nx: number; nz: number;
  age: number; duration: number; width: number; depth: number; angle: number;
  pool: boolean; targetId: string; shade: number; variant: number; reduced: boolean;
}
interface Mark {
  active: boolean; x: number; y: number; z: number; width: number; height: number; length: number;
  heading: number; pitch?: number; life: number; duration: number; color: number; flash: boolean;
  spark: boolean; vx: number; vy: number; vz: number; opacity: number;
  shape: number; seed: number;
}
interface RocketWake { cursor: number; count: number; timer: number; x: number; y: number; z: number; samples: Float32Array }
interface LaunchOffset { weapon: NonNullable<GameEvent['effect']>['weapon']; offset: THREE.Vector3; origin: THREE.Vector3; clearance: number }
interface Trail {
  active: boolean; targetId: string; x: number; z: number; health: number; remaining: number; timer: number; fatal: boolean; scale:number;
}
const defaults: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const finite = (...values: number[]) => values.every(Number.isFinite);
const FRONT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const ATLAS_COLUMNS = 4, ATLAS_ROWS = 2, CELL_SIZE = 12;
type WallHit = { x: number; z: number; nx: number; nz: number; distance: number; height: number; tangentMin: number; tangentMax: number };

/** This isolated seed cannot change traffic, missions, or firearm accuracy. */
/** Uploads only the first `count` instances of a per-instance attribute (#126). */
function upload(attr: THREE.BufferAttribute | null | undefined, count: number): void {
  if (!attr || count <= 0) return;
  attr.clearUpdateRanges(); attr.addUpdateRange(0, count * attr.itemSize); attr.needsUpdate = true;
}

function randomSequence(seed: number): () => number {
  let value = seed >>> 0 || 1;
  return () => { value ^= value << 13; value ^= value >>> 17; value ^= value << 5; return (value >>> 0) / 0x100000000; };
}
/** Eight original voxel masks share one atlas and one draw call. */
function splatTexture(): THREE.DataTexture {
  const tile = 64, width = tile * ATLAS_COLUMNS, height = tile * ATLAS_ROWS, bytes = new Uint8Array(width * height * 4);
  for (let variant = 0; variant < 8; variant++) {
    const random = randomSequence(0x56455350 + variant * 7919), phase = random() * Math.PI * 2;
    const satellites = Array.from({ length: variant === 2 ? 25 : 14 }, () => {
      const angle = random() * Math.PI * 2, radius = .46 + random() * .4;
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, radius: .025 + random() * .085 };
    });
    for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) {
      const dx = (Math.floor(x / 2) * 2 + 1) / tile * 2 - 1, dy = (Math.floor(y / 2) * 2 + 1) / tile * 2 - 1;
      const radius = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
      const edge = .57 + Math.sin(angle * (variant % 2 ? 5 : 7) + phase) * .07 + Math.cos(angle * 11 + phase) * .035;
      let inside = radius < edge;
      if (variant === 1) inside = Math.hypot(dx / (.62 - dy * .2), (dy + .12) / .95) < 1;
      else if (variant === 2) inside = radius < .23;
      else if (variant === 3) inside = Math.abs(dx) < .23 + Math.sin(dy * 12 + phase) * .04 && Math.abs(dy) < .84;
      else if (variant === 4 || variant === 5) inside = radius < edge + .12 || Math.hypot(dx + .3, dy - .18) < .41;
      else if (variant === 6) inside = radius < edge || dy < -.25 && dy > -.86 && (Math.abs(dx + .21) < .055 || Math.abs(dx - .12) < .035);
      else if (variant === 7) inside = radius < .61 + Math.cos(angle * 3) * .05;
      if (variant < 3 || variant === 6) inside ||= satellites.some(dot => Math.hypot(dx - dot.x, dy - dot.y) < dot.radius);
      const offset = (((Math.floor(variant / ATLAS_COLUMNS) * tile + y) * width) + variant % ATLAS_COLUMNS * tile + x) * 4;
      // Uneven pigment keeps the pools readable without photographic textures.
      const pigment = Math.round(255 * (.78 + .22 * clamp(1 - radius, 0, 1)));
      bytes[offset] = bytes[offset + 1] = bytes[offset + 2] = pigment;
      bytes[offset + 3] = inside && x > 1 && y > 1 && x < tile - 2 && y < tile - 2 ? 255 : 0;
    }
  }
  const texture = new THREE.DataTexture(bytes, width, height); texture.name = 'procedural-voxel-blood-atlas';
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false; texture.needsUpdate = true;
  return texture;
}
function withInstanceFade<T extends THREE.Material>(material: T, surface = false): T {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float instanceFade;\nvarying float effectFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\neffectFade = instanceFade;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float effectFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= effectFade;');
    if (surface) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 instanceAtlas;\nattribute float instanceWetness;\nvarying float effectWetness;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * instanceAtlas.xy + instanceAtlas.zw;\neffectWetness = instanceWetness;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float effectWetness;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.26, effectWetness);');
    }
  };
  material.customProgramCacheKey = () => surface ? 'violence-atlas-wetness-v2' : 'violence-instance-fade-v2'; return material;
}

/** Render-only impacts: all particle slots and GPU buffers are allocated once. */
export class ViolenceEffects {
  readonly root = new THREE.Group();
  private options = { ...defaults };
  private disposed = false;
  private visualTime = 0;
  /** Frame time already elapsed when the current batch of events was delivered (#113). */
  lead = 0;
  // Fixed-step history for catalog projectiles, so they interpolate like vehicles (#119).
  private projectilePrevious = new Map<number, { x: number; y: number; z: number }>();
  captureProjectiles(state: GameState): void {
    this.projectilePrevious.clear();
    for (const p of state.combat?.projectiles ?? []) this.projectilePrevious.set(p.id, { x: p.x, y: p.y, z: p.z });
  }
  private presentationState: GameState | null = null;
  private lastEventId = -1;
  private particleCursor = 0; private stainCursor = 0; private markCursor = 0; private trailCursor = 0;
  private particles: Particle[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.particles }, () => ({
    active: false, blood: false, casing: false, smoke: false, shell: false, settled: false,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, duration: 0, size: 0, spin: 0, color: 0,
  }));
  private stains: Stain[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.stains }, () => ({
    active: false, x: 0, y: 0, z: 0, nx: 0, nz: 0, age: 0, duration: 0, width: 0, depth: 0, angle: 0, pool: false, targetId: '', shade: 1, variant: 0, reduced: false,
  }));
  private marks: Mark[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.marks }, () => ({
    active: false, x: 0, y: 0, z: 0, width: 0, height: 0, length: 0, heading: 0, life: 0, duration: 0, color: 0, flash: false, spark: false, vx: 0, vy: 0, vz: 0, opacity: 1, shape: 0, seed: 0,
  }));
  private trails: Trail[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.trails }, () => ({
    active: false, targetId: '', x: 0, z: 0, health: 0, remaining: 0, timer: 0, fatal: false, scale:1,
  }));
  private texture = splatTexture();
  private particleMesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private stainMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private markMesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private arsenalMesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private arsenalFade = new THREE.InstancedBufferAttribute(new Float32Array(ARSENAL_EFFECT_LIMITS.high), 1).setUsage(THREE.DynamicDrawUsage);
  private arsenalShape = new THREE.InstancedBufferAttribute(new Float32Array(ARSENAL_EFFECT_LIMITS.high * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private particleShape = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.particles * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private markShape = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.marks * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private rocketWakes = new Map<number, RocketWake>();
  private launchOffsets = new Map<number, LaunchOffset>();
  private projectilePosition = new THREE.Vector3();
  private particleFade = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.particles), 1).setUsage(THREE.DynamicDrawUsage);
  private stainFade = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.stains), 1).setUsage(THREE.DynamicDrawUsage);
  private markFade = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.marks), 1).setUsage(THREE.DynamicDrawUsage);
  private stainAtlas = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.stains * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private stainWetness = new THREE.InstancedBufferAttribute(new Float32Array(VIOLENCE_EFFECT_LIMITS.high.stains), 1).setUsage(THREE.DynamicDrawUsage);
  private transform = new THREE.Object3D(); private color = new THREE.Color();
  private normal = new THREE.Vector3(); private turn = new THREE.Quaternion(); private velocity = new THREE.Vector3();
  private fresh = new THREE.Color(0x9e1523); private dry = new THREE.Color(0x431b20);
  private collisionCells = new Map<string, number[]>();
  private obstacleStamps: Uint32Array; private querySerial = 0;

  constructor(scene: THREE.Scene, private world: WorldDefinition) {
    // County effects use the same physical extent and facades as county driving.
    // Access remains controlled by the simulation; presentation must not clip at the city border.
    this.world = world = openCountyWorld(world);
    this.root.name = 'violence-effects';
    this.obstacleStamps = new Uint32Array(world.obstacles.length);
    // Collision queries touch nearby cells instead of scanning the entire city for every droplet.
    world.obstacles.forEach((obstacle, index) => {
      for (let x = Math.floor((obstacle.x - obstacle.width / 2) / CELL_SIZE); x <= Math.floor((obstacle.x + obstacle.width / 2) / CELL_SIZE); x++) {
        for (let z = Math.floor((obstacle.z - obstacle.depth / 2) / CELL_SIZE); z <= Math.floor((obstacle.z + obstacle.depth / 2) / CELL_SIZE); z++) {
          const key = `${x},${z}`, cell = this.collisionCells.get(key);
          if (cell) cell.push(index); else this.collisionCells.set(key, [index]);
        }
      }
    });
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withWeaponEffectShape(withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: .64, metalness: .08, transparent: true, depthWrite: false,
    }))), VIOLENCE_EFFECT_LIMITS.high.particles);
    this.stainMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, map: this.texture, roughness: .72, metalness: .02, transparent: true,
      depthWrite: false, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }), true), VIOLENCE_EFFECT_LIMITS.high.stains);
    this.markMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withWeaponEffectShape(withInstanceFade(new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false,
    }))), VIOLENCE_EFFECT_LIMITS.high.marks);
    this.arsenalMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withWeaponEffectShape(withInstanceFade(new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, depthWrite: false, toneMapped: true,
    }))), ARSENAL_EFFECT_LIMITS.high);
    for (const [mesh, name, fade] of [
      [this.particleMesh, 'impact-droplets-and-casings', this.particleFade],
      [this.stainMesh, 'blood-splats-and-pools', this.stainFade],
      [this.markMesh, 'weapon-tracers-and-flashes', this.markFade],
      [this.arsenalMesh, 'arsenal-projectiles-fields-and-status', this.arsenalFade],
    ] as const) {
      mesh.name = name; mesh.count = 0; mesh.frustumCulled = false;
      // The first draw needs the same colored-instance shader as every real impact.
      mesh.setColorAt(0, this.color.setHex(0xffffff));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.geometry.setAttribute('instanceFade', fade); this.root.add(mesh);
    }
    this.stainMesh.receiveShadow = true; this.stainMesh.renderOrder = 1;
    this.stainMesh.geometry.setAttribute('instanceAtlas', this.stainAtlas);
    this.stainMesh.geometry.setAttribute('instanceWetness', this.stainWetness);
    this.particleMesh.geometry.setAttribute('instanceShape', this.particleShape);
    this.markMesh.geometry.setAttribute('instanceShape', this.markShape);
    this.arsenalMesh.geometry.setAttribute('instanceShape', this.arsenalShape);
    this.arsenalMesh.renderOrder = 2;
    this.particleMesh.renderOrder = 2; this.markMesh.renderOrder = 3; scene.add(this.root);
  }

  configure(options: ViolencePresentation): void {
    if (this.disposed) return;
    const bloodIntensity = ['full', 'reduced', 'off'].includes(options.bloodIntensity) ? options.bloodIntensity : 'full';
    if (this.options.bloodIntensity === 'full' && bloodIntensity === 'reduced') {
      // Apply the preference to the visible scene immediately, including paused play.
      for (let i = 0; i < this.stains.length; i++) {
        const stain = this.stains[i];
        if (!stain.pool && i % 3 !== 0) stain.active = false;
        else if (!stain.reduced) { stain.width *= stain.pool ? .55 : .7; stain.depth *= stain.pool ? .55 : .7; stain.reduced = true; }
      }
      for (let i = 0; i < this.particles.length; i++) if (this.particles[i].blood && i % 4 !== 0) this.particles[i].active = false;
    }
    this.options = { ...options, bloodIntensity };
    const limits = VIOLENCE_EFFECT_LIMITS[this.options.quality];
    for (let i = 0; i < this.particles.length; i++) if (i >= limits.particles || this.options.reducedMotion || this.particles[i].blood && bloodIntensity === 'off') this.particles[i].active = false;
    for (let i = 0; i < this.stains.length; i++) if (i >= limits.stains || bloodIntensity === 'off') this.stains[i].active = false;
    for (let i = 0; i < this.marks.length; i++) if (i >= limits.marks || this.options.reducedFlashes && this.marks[i].flash
      || this.options.reducedMotion && this.marks[i].spark) this.marks[i].active = false;
    for (let i = 0; i < this.trails.length; i++) if (i >= limits.trails || bloodIntensity !== 'full') this.trails[i].active = false;
    if (bloodIntensity === 'off') this.stainMesh.count = 0;
    if (this.options.reducedMotion) this.particleMesh.count = 0;
    if (this.options.reducedMotion) this.rocketWakes.clear();
  }
  private floorAt(x: number, z: number): number {
    if (x > COUNTY_EDGE && isCountyWorld(this.world)) {
      const surface = countySurface({ x, z });
      return surface === 'field' ? -.078 : surface === 'gravel' ? .081 : .098;
    }
    const road = this.world.roads.vertical.some(value => Math.abs(x - value) <= this.world.roads.width / 2)
      || this.world.roads.horizontal.some(value => Math.abs(z - value) <= this.world.roads.width / 2);
    // Raised street paving now tops out at .18 m; decals must clear it.
    return road ? .091 : .186;
  }
  private addStain(x: number, z: number, size: number, angle: number, shade: number, pool = false, targetId = '', wall?: WallHit & { y: number }, variant = pool ? 4 : wall ? 6 : 0, aspect = pool ? .86 : .7): void {
    const b = this.world.bounds;
    if (this.options.bloodIntensity === 'off' || x <= b.minX || x >= b.maxX || z <= b.minZ || z >= b.maxZ) return;
    let width = size, depth = size * aspect;
    if (wall) {
      // Include the entire rotated plane and its eventual drip in the receiving face.
      // This prevents a correct near-cover hit leaving a floating decal above its edge.
      const sine = Math.abs(Math.sin(angle)), cosine = Math.abs(Math.cos(angle)), drip = variant === 6;
      const horizontalRadius = (cosine * width + sine * depth * (drip ? 1.12 : 1)) * .5;
      const verticalRadius = (sine * width + cosine * depth * (drip ? 1.12 : 1)) * .5 + (drip ? depth * .06 : 0);
      const tangent = wall.nx ? z : x;
      const fit = Math.min(1, (wall.y - this.floorAt(x, z) - .01) / verticalRadius, (wall.height - wall.y - .01) / verticalRadius,
        (tangent - wall.tangentMin - .01) / horizontalRadius, (wall.tangentMax - tangent - .01) / horizontalRadius);
      if (fit <= .015) return;
      width *= fit; depth *= fit;
    }
    // A victim owns one growing pool even if multiple accepted impacts arrive in one frame.
    const existing = pool && targetId ? this.stains.find(item => item.active && item.pool && item.targetId === targetId && item.age < 3) : undefined;
    if (existing) { existing.width = Math.max(existing.width, size); existing.depth = Math.max(existing.depth, size * aspect); return; }
    const stain = this.stains[this.stainCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].stains];
    Object.assign(stain, { active: true, x, z, y: wall?.y ?? this.floorAt(x, z), nx: wall?.nx ?? 0, nz: wall?.nz ?? 0,
      age: 0, duration: this.options.quality === 'low' ? 40 : pool ? 100 : 75,
      width, depth, angle, pool, targetId, shade, variant, reduced: this.options.bloodIntensity === 'reduced' });
  }
  private addParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: number, blood: boolean, casing = false, smoke = false, shell = false): void {
    if (this.options.reducedMotion) return;
    const particle = this.particles[this.particleCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].particles];
    const duration = smoke ? .62 : casing ? 3.2 : blood ? 1.5 : .65;
    Object.assign(particle, { active: true, x, y, z, vx, vy, vz, size, color, blood, casing, smoke, shell, settled: false,
      life: duration + this.lead, duration, spin: vx + vz * 2 });
  }
  private addMark(x: number, z: number, width: number, length: number, heading: number, duration: number, color: number, flash: boolean, y = 1.18, height = flash ? .17 : .045, opacity = 1, shape = flash ? 1 : 0): Mark | undefined {
    if (flash && this.options.reducedFlashes) return;
    const mark = this.marks[this.markCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].marks];
    Object.assign(mark, { active: true, x, y, z, width, height, length, heading, pitch: 0, life: duration + this.lead, duration, color, flash, spark: false, vx: 0, vy: 0, vz: 0, opacity, shape,
      seed: this.markCursor * .61803398875 % 17 });
    return mark;
  }

  /** The closest facade reached by directional spray; never paint through it. */
  private wallAt(x: number, z: number, dx: number, dz: number, range: number, height = 1.4, endHeight = height): WallHit | null {
    let best = range, hit: WallHit | null = null;
    if (++this.querySerial >= 0xffffffff) { this.obstacleStamps.fill(0); this.querySerial = 1; }
    const endX = x + dx * range, endZ = z + dz * range;
    for (let cellX = Math.floor(Math.min(x, endX) / CELL_SIZE); cellX <= Math.floor(Math.max(x, endX) / CELL_SIZE); cellX++) {
      for (let cellZ = Math.floor(Math.min(z, endZ) / CELL_SIZE); cellZ <= Math.floor(Math.max(z, endZ) / CELL_SIZE); cellZ++) {
        const cell = this.collisionCells.get(`${cellX},${cellZ}`); if (!cell) continue;
        for (const index of cell) {
          if (this.obstacleStamps[index] === this.querySerial) continue;
          this.obstacleStamps[index] = this.querySerial;
          const obstacle = this.world.obstacles[index];
          if (obstacle.height < Math.min(height, endHeight) || Math.abs(obstacle.x - x) > obstacle.width / 2 + range || Math.abs(obstacle.z - z) > obstacle.depth / 2 + range) continue;
          let near = 0, far = best, nx = 0, nz = 0, rejected = false;
          for (const [origin, direction, low, high, axis] of [
            [x, dx, obstacle.x - obstacle.width / 2, obstacle.x + obstacle.width / 2, 'x'],
            [z, dz, obstacle.z - obstacle.depth / 2, obstacle.z + obstacle.depth / 2, 'z'],
          ] as const) {
            if (Math.abs(direction) < 1e-8) { if (origin < low || origin > high) rejected = true; continue; }
            const a = (low - origin) / direction, b = (high - origin) / direction, entry = Math.min(a, b);
            if (entry > near) { near = entry; nx = axis === 'x' ? -Math.sign(direction) : 0; nz = axis === 'z' ? -Math.sign(direction) : 0; }
            far = Math.min(far, Math.max(a, b)); if (near > far) rejected = true;
          }
          const contactHeight = height + (endHeight - height) * near / range;
          if (!rejected && near > .0001 && near <= best && far >= 0 && contactHeight <= obstacle.height) {
            best = near; hit = { x: x + dx * near + nx * .018, z: z + dz * near + nz * .018, nx, nz, distance: near,
              height: obstacle.height, tangentMin: nx ? obstacle.z - obstacle.depth / 2 : obstacle.x - obstacle.width / 2,
              tangentMax: nx ? obstacle.z + obstacle.depth / 2 : obstacle.x + obstacle.width / 2 };
          }
        }
      }
    }
    return hit;
  }

  /** Constrain a cosmetic socket to the original actor's clear space; simulation stays untouched. */
  clipMuzzle(socket: THREE.Vector3, originX: number, originZ: number, originY: number, clearance: number): THREE.Vector3 {
    const result = socket.clone(), dx = socket.x - originX, dz = socket.z - originZ;
    const distance = Math.hypot(dx, dz);
    if (distance < .0001) return result;
    let reach = Math.min(distance, Math.max(0, clearance - .025));
    const ux = dx / distance, uz = dz / distance;
    const wall = reach > .0001 ? this.wallAt(originX, originZ, ux, uz, reach, originY,
      originY + (socket.y - originY) * reach / distance) : null;
    if (wall) reach = Math.max(0, Math.min(reach, wall.distance - .035));
    return result.set(originX + ux * reach, originY + (socket.y - originY) * reach / distance, originZ + uz * reach);
  }

  /** Shared by both arsenals: the visible flash follows its accepted muzzle's clear ray. */
  weaponForwardClearance(origin: THREE.Vector3, dx: number, dz: number, range: number): number {
    if (!finite(origin.x, origin.y, origin.z, dx, dz, range) || range <= .0001) return 0;
    const wall = this.wallAt(origin.x, origin.z, dx, dz, range, origin.y);
    return wall ? Math.max(0, Math.min(range, wall.distance - .025)) : range;
  }

  /** Repeated delivery cannot duplicate a burst. Returns the accepted cosmetic muzzle for shared lighting. */
  event(event: GameEvent, muzzle?: THREE.Vector3): THREE.Vector3 | undefined {
    if (this.disposed || event.id <= this.lastEventId || !Number.isFinite(event.id)) return;
    this.lastEventId = event.id;
    const random = randomSequence(event.id * 2654435761 + 0x42524c44), shot = event.shot;
    const socket = muzzle && finite(muzzle.x, muzzle.y, muzzle.z) ? muzzle : undefined;
    let visualMuzzle: THREE.Vector3 | undefined;
    const effect = event.effect;
    if (effect?.kind === 'launch' && finite(event.x ?? NaN, event.z ?? NaN)) {
      visualMuzzle = new THREE.Vector3(event.x!, event.y ?? 1.18, event.z!);
      if (socket && effect.instigatorId === 'player' && finite(effect.originX ?? NaN, effect.originZ ?? NaN)) {
        const clearance = Number.isFinite(effect.muzzleClearance) ? effect.muzzleClearance!
          : Math.hypot(event.x! - effect.originX!, event.z! - effect.originZ!);
        const launch = visualMuzzle.clone();
        visualMuzzle = this.clipMuzzle(socket, effect.originX!, effect.originZ!, PROJECTILE_HEIGHT, clearance);
        if (Number.isSafeInteger(effect.projectileId) && this.launchOffsets.size < 24)
          this.launchOffsets.set(effect.projectileId!, { weapon: effect.weapon, clearance,
            origin: new THREE.Vector3(effect.originX!, PROJECTILE_HEIGHT, effect.originZ!),
            offset: visualMuzzle.clone().sub(launch).clampLength(0, 1.5) });
      }
    }
    this.equipmentEvent(event, random, visualMuzzle);
    if (shot && finite(shot.fromX, shot.fromZ, shot.toX, shot.toZ)) {
      const weapon = WEAPONS[shot.weapon];
      const electric = weapon.effect === 'stun', flame = weapon.effect === 'burn' && weapon.mode === 'beam';
      visualMuzzle = new THREE.Vector3(shot.fromX, shot.fromY ?? 1.18, shot.fromZ);
      if (socket && shot.instigatorId === 'player' && finite(shot.originX ?? NaN, shot.originZ ?? NaN)) {
        const clearance = Math.hypot(shot.toX - shot.originX!, shot.toZ - shot.originZ!);
        const oldReach = Math.hypot(shot.fromX - shot.originX!, shot.fromZ - shot.originZ!);
        const slope = clearance - oldReach > .001 ? ((shot.toY ?? 1.18) - (shot.fromY ?? 1.18)) / (clearance - oldReach) : 0;
        visualMuzzle = this.clipMuzzle(socket, shot.originX!, shot.originZ!, (shot.fromY ?? 1.18) - slope * oldReach, clearance);
      }
      const muzzleX = visualMuzzle.x, muzzleZ = visualMuzzle.z, muzzleY = visualMuzzle.y, impactY = shot.toY ?? 1.18;
      const dx = shot.toX - muzzleX, dz = shot.toZ - muzzleZ, distance = Math.hypot(dx, dz);
      const heading = Math.atan2(dx, dz), ux = distance > .001 ? dx / distance : 0, uz = distance > .001 ? dz / distance : -1;
      if (distance > .01 && !flame) {
        const trace = this.addMark((muzzleX + shot.toX) / 2, (muzzleZ + shot.toZ) / 2,
          electric ? .085 : this.options.reducedFlashes ? .032 : weapon.category === 'shotgun' ? .035 : .048,
          Math.hypot(distance, impactY - muzzleY), heading, weapon.automatic ? .06 : .085,
          electric ? 0x8ed7dc : this.options.reducedFlashes ? 0x9b9675 : 0xf5d8a0, false, (muzzleY + impactY) / 2);
        if (trace) trace.pitch = -Math.atan2(impactY - muzzleY, distance);
      }
      if (event.key !== 'weapon_tracer' && !electric && !flame && weapon.mode === 'hitscan') {
        const scatter = weapon.category === 'shotgun', automatic = weapon.automatic;
        const suppressed = weapon.noiseRadius < 40, heavy = weapon.category === 'precision' || weapon.damage >= 48;
        const flareLength = this.weaponForwardClearance(visualMuzzle, ux, uz,
          Math.min(distance, (suppressed ? .18 : scatter ? 1.05 : heavy ? .91 : automatic ? .56 : .62) * (.84 + random() * .32)));
        if (flareLength > .005) {
          // The flash begins at the clipped muzzle and cannot extend past the first hit.
          this.addMark(muzzleX + ux * flareLength * .5, muzzleZ + uz * flareLength * .5,
            suppressed ? .09 : scatter ? .54 : heavy ? .36 : .25, flareLength, heading,
            scatter || heavy ? .085 : .062, suppressed ? 0xc58545 : 0xffa245, true, muzzleY + .04, scatter ? .37 : .22, suppressed ? .58 : .96);
          this.addMark(muzzleX + ux * flareLength * .24, muzzleZ + uz * flareLength * .24,
            scatter ? .23 : .12, flareLength * .48, heading, .048, 0xfff6d8, true, muzzleY + .04, .12);
          if (scatter && this.options.quality === 'high') this.addMark(muzzleX + ux * flareLength * .35, muzzleZ + uz * flareLength * .35,
            .68, flareLength * .31, heading, .055, 0xffcf80, true, muzzleY + .04, .16, .72);
          if (!suppressed && this.options.quality === 'high') this.addMark(muzzleX + ux * flareLength * .43, muzzleZ + uz * flareLength * .43,
            scatter ? .82 : .46, flareLength * .8, heading, .072, 0xd98538, true, muzzleY + .04, scatter ? .48 : .28, .2);
        }
        const side = 1.6 + random() * 1.2;
        const port = weapon.silhouette === 'pistol' ? .12 : weapon.silhouette === 'smg' ? .19 : .28;
        const eject = finite(shot.originX ?? NaN, shot.originZ ?? NaN)
          ? Math.min(port, Math.max(0, Math.hypot(muzzleX - shot.originX!, muzzleZ - shot.originZ!) - .04)) : port;
        if (weapon.silhouette !== 'revolver') this.addParticle(muzzleX - ux * eject, muzzleY + .02, muzzleZ - uz * eject, -uz * side + ux * .25, 1.4 + random() * .8,
          ux * side + uz * .25, scatter ? .12 : .075, scatter ? 0x98432c : 0xc2a267, false, true, false, scatter);
        for (let i = 0; i < (this.options.quality === 'low' ? 1 : scatter ? 3 : 2); i++) {
          this.addParticle(muzzleX, muzzleY + .05, muzzleZ, ux * (.5 + random() * .45) - uz * (random() - .5) * .3,
            .35 + random() * .3, uz * (.5 + random() * .45) + ux * (random() - .5) * .3,
            suppressed ? .09 : scatter ? .23 : .16, 0x9ba29d, false, false, true);
        }
      }
      if (flame) {
        const pieces = this.options.quality === 'low' ? 4 : 7;
        for (let i = 0; i < pieces; i++) {
          const travel = Math.min(distance, distance * (i + .35) / pieces), size = Math.min(.96, .18 + travel * .13);
          this.addMark(muzzleX + ux * travel, muzzleZ + uz * travel, size, size, heading,
            .18 + i * .008, 0xe8aa54, false, muzzleY + (impactY - muzzleY) * travel / Math.max(.001, distance) - .06 + random() * .14, size * 1.25,
            this.options.reducedFlashes ? .38 : .8, 4);
        }
      } else if (electric && !this.options.reducedFlashes) {
        const segments = Math.min(this.options.quality === 'low' ? 4 : 8, Math.ceil(distance / 1.5));
        for (let i = 0; i < segments; i++) {
          const travel = distance * (i + .5) / segments, side = (random() - .5) * .24;
          this.addMark(muzzleX + ux * travel - uz * side, muzzleZ + uz * travel + ux * side,
            .035, Math.min(distance / segments, .8), heading + (random() - .5) * .8,
            .095, 0xc2f8ff, true, muzzleY + (impactY - muzzleY) * travel / Math.max(.001, distance) - .03 + random() * .18, .035, .85, 0);
        }
      }
      if (shot.hitKind === 'metal' || shot.hitKind === 'concrete') {
        const metal = shot.hitKind === 'metal';
        for (let i = 0; i < (this.options.quality === 'low' ? 3 : 7); i++) this.addParticle(shot.toX, shot.toY ?? .95, shot.toZ,
          -ux * (1 + random() * 2) + (random() - .5) * 2, .5 + random() * 2,
          -uz * (1 + random() * 2) + (random() - .5) * 2, .06 + random() * .07,
          metal ? i % 2 ? 0x627176 : 0xc3b080 : 0x88918b, false);
        if (metal && !this.options.reducedMotion) {
          for (let i = 0; i < (this.options.quality === 'low' ? 2 : 4); i++) {
            const vx = -ux * (2 + random() * 3) + (random() - .5) * 3;
            const vz = -uz * (2 + random() * 3) + (random() - .5) * 3;
            const spark = this.addMark(shot.toX, shot.toZ, .025, .12 + random() * .12,
              Math.atan2(vx, vz), .12 + random() * .12, 0xffd796, true, shot.toY ?? 1.1, .025);
            if (spark) Object.assign(spark, { spark: true, vx, vy: 1 + random() * 2, vz });
          }
        }
        this.addParticle(shot.toX - ux * .04, shot.toY ?? 1.05, shot.toZ - uz * .04, -ux * .45, .35, -uz * .45,
          metal ? .13 : .23, metal ? 0x7d8584 : 0xa0a297, false, false, true);
      }
    }
    const impact = event.impact;
    if (!impact || !finite(event.x ?? NaN, event.z ?? NaN, impact.directionX, impact.directionZ, impact.damage, impact.strength)) return visualMuzzle;
    if (impact.source === 'electric' || impact.source === 'fire') return visualMuzzle;
    const x = event.x!, z = event.z!, y = event.y ?? 0, length = Math.hypot(impact.directionX, impact.directionZ);
    const dx = length > .001 ? impact.directionX / length : 0, dz = length > .001 ? impact.directionZ / length : -1;
    if (impact.targetKind === 'world' || impact.targetKind === 'vehicle' || impact.damage <= 0 || this.options.bloodIntensity === 'off') return visualMuzzle;
    const full = this.options.bloodIntensity === 'full', severity = clamp(.25 + impact.damage / 100 + impact.strength * .6, .25, 1.75);
    const heading = Math.atan2(dx, dz);
    if(impact.targetKind==='animal'){
      const animal=this.presentationState?.animals?.actors.find(a=>a.id===impact.targetId);
      const body=animal?ANIMAL_SPECIES[animal.speciesId]:undefined;
      const scale=body?clamp(Math.sqrt(body.width*body.length),.12,1.5):clamp(y*.8,.15,1.4);
      const count=Math.ceil((full?this.options.quality==='high'?10:5:2)*Math.min(1.4,scale+.2));
      for(let i=0;i<count;i++){
        const side=(random()-.5)*scale,force=(.5+random()*2.2)*severity*scale;
        this.addParticle(x,y+random()*.12*scale,z,dx*force-dz*side,.2+random()*scale,dz*force+dx*side,
          (.025+random()*.035)*Math.max(.4,scale),i%3?0x92252d:0x63232a,true);
      }
      if(y<2&&!body?.aquatic){
        this.addStain(x,z,scale*(full?.46:.25),heading,.9,impact.fatal,impact.targetId,undefined,impact.fatal?4:7);
        if(full&&scale>.25&&!impact.fatal){
          const trail=this.trails.find(t=>t.active&&t.targetId===impact.targetId)??this.trails[this.trailCursor++%VIOLENCE_EFFECT_LIMITS[this.options.quality].trails];
          Object.assign(trail,{active:true,targetId:impact.targetId,x,z,health:-1,remaining:5,timer:.55,fatal:false,scale});
        }
      }
      return visualMuzzle;
    }
    if (impact.machinery === 'harvester') {
      // A low, wide fan follows the feeder. Reuse fixed particle/stain pools and comfort settings.
      const count = full ? this.options.quality === 'high' ? 34 : 14 : 4;
      for (let i = 0; i < count; i++) {
        const lateral = (random() - .5) * 5.4, force = 1.1 + random() * 3;
        this.addParticle(x, .38 + random() * .52, z, dx * force - dz * lateral,
          .2 + random() * 1.7, dz * force + dx * lateral,
          full && i % 5 === 0 ? .14 + random() * .08 : .035 + random() * .055,
          i % 3 ? 0x961c29 : 0x561820, true);
      }
      this.addStain(x, z, full ? 2.2 : .85, heading, .88, true, impact.targetId, undefined, full ? 5 : 7, full ? .55 : .75);
      if (full) for (let i = 0; i < 5; i++) {
        const side = (i - 2) * .35, travel = .25 + random() * .6;
        this.addStain(x + dx * travel - dz * side, z + dz * travel + dx * side,
          .4 + random() * .3, heading, .9, false, '', undefined, 3, 1.8);
      }
      return visualMuzzle;
    }
    if (y < 2) this.addStain(x + dx * .15, z + dz * .15, (full ? .7 : .4) + severity * (full ? .45 : .2), heading + Math.PI + (random() - .5) * .35,
      .88 + random() * .2, false, '', undefined, full ? event.id % 2 : 7, full ? 1.05 + severity * .18 : .75);
    const count = Math.ceil((full ? this.options.quality === 'high' ? 15 : 7 : 3) * severity);
    for (let i = 0; i < count; i++) {
      const spread = (random() - .5) * (impact.source === 'vehicle' ? 2.4 : 1.5), force = (1.2 + random() * 3.7) * severity;
      const fine = i % 3 !== 0;
      this.addParticle(x, y + .85 + random() * .45, z, dx * force - dz * spread, .45 + random() * 2.3,
        dz * force + dx * spread, fine ? .035 + random() * .035 : .075 + random() * .045, fine ? 0xa5222c : 0x791520, true);
    }
    if (full && y < 2) {
      for (let i = 0; i < (this.options.quality === 'low' ? 2 : impact.source === 'vehicle' ? 7 : 4); i++) {
        const travel = .35 + random() * severity * 1.65, side = (random() - .5) * (.28 + travel * .3);
        const offsetX = dx * travel - dz * side, offsetZ = dz * travel + dx * side, distance = Math.hypot(offsetX, offsetZ);
        if (this.wallAt(x, z, offsetX / distance, offsetZ / distance, distance, .2)) continue;
        this.addStain(x + offsetX, z + offsetZ, .21 + random() * .38, heading + Math.PI + (random() - .5) * .4,
          .78 + random() * .2, false, '', undefined, i % 2 ? 2 : 1, 1.2 + random() * .7);
      }
      const splashHeight = .9 + random() * .4;
      const wall = this.wallAt(x, z, dx, dz, 2.5 + severity * 2, splashHeight);
      if (wall) this.addStain(wall.x, wall.z, .62 + severity * .45, (random() - .5) * .22, .92, false, '',
        { ...wall, y: splashHeight }, 6, 1.1);
      const trail = this.trails.find(item => item.active && item.targetId === impact.targetId)
        ?? this.trails[this.trailCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].trails];
      Object.assign(trail, { active: true, targetId: impact.targetId, x, z, health: -1, remaining: impact.fatal ? 3 : 9, timer: .35, fatal: impact.fatal, scale:1 });
    }
    if (impact.fatal && y < 2) this.addStain(x, z, full ? 1.6 + severity * .6 : .85, heading + .35, .83, true, impact.targetId, undefined, 4 + event.id % 2);
    return visualMuzzle;
  }

  private actor(state: GameState, id: string): (Vec2 & { health: number; vehicleId?: string | null }) | undefined {
    if (id === 'player' || id === 'mara') return state.player;
    return state.peds.find(actor => actor.id === id) ?? state.crowd.find(actor => actor.id === id) ?? state.animals?.actors.find(actor=>actor.id===id);
  }
  private visible(x: number, z: number, view?: ViewBounds, height = 0): boolean {
    const margin = 8 + Math.max(0, height) * .9;
    return !view || x >= view.minX - margin && x <= view.maxX + margin && z >= view.minZ - margin && z <= view.maxZ + margin;
  }

  update(state: GameState, elapsed: number, view?: ViewBounds, alpha = 1): void {
    if (this.disposed) return;
    this.presentationState = state;
    const dt = Number.isFinite(elapsed) ? clamp(elapsed, 0, .1) : 0;
    for (const trail of this.trails) {
      if (!trail.active) continue;
      const actor = this.actor(state, trail.targetId); trail.remaining -= dt; trail.timer -= dt;
      if (!actor || actor.vehicleId || trail.remaining <= 0 || trail.health >= 0 && actor.health > trail.health) { trail.active = false; continue; }
      trail.health = actor.health;
      if (dt > 0 && trail.timer <= 0 && Math.hypot(actor.x - trail.x, actor.z - trail.z) > .65) {
        this.addStain(actor.x, actor.z, (trail.fatal ? .52 : .24 + Math.sin(trail.remaining * 11) * .035)*trail.scale,
          Math.atan2(actor.x - trail.x, actor.z - trail.z) + Math.PI, .9, false, '', undefined, trail.fatal ? 3 : 7, trail.fatal ? 1.5 : 1.25);
        trail.x = actor.x; trail.z = actor.z; trail.timer = .4;
      }
    }
    let count = 0;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt; if (p.life <= 0) { p.active = false; continue; }
      const oldX = p.x, oldY = p.y, oldZ = p.z;
      if (!p.settled) {
        const gravity = p.smoke ? -.22 : 9.8;
        p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt - gravity * .5 * dt * dt; p.vy -= gravity * dt;
        const drag = Math.exp(-(p.smoke ? 1.8 : p.blood ? .35 : .12) * dt); p.vx *= drag; p.vz *= drag;
      }
      const travel = Math.hypot(p.x - oldX, p.z - oldZ);
      if (!p.smoke && dt > 0 && travel > .0001) {
        const wall = this.wallAt(oldX, oldZ, (p.x - oldX) / travel, (p.z - oldZ) / travel, travel, oldY, p.y);
        if (wall) {
          p.x = wall.x; p.z = wall.z;
          p.y = oldY + (p.y - oldY) * wall.distance / travel;
          if (p.blood) {
            if (this.options.bloodIntensity === 'full') this.addStain(wall.x, wall.z, p.size * 3.6, p.spin, .87, false, '',
              { ...wall, y: Math.max(this.floorAt(p.x, p.z) + p.size * 2, p.y) }, 7, 1.3);
            p.active = false; continue;
          }
          const normalSpeed = p.vx * wall.nx + p.vz * wall.nz;
          p.vx = (p.vx - 2 * normalSpeed * wall.nx) * .32;
          p.vz = (p.vz - 2 * normalSpeed * wall.nz) * .32;
        }
      }
      const floor = this.floorAt(p.x, p.z);
      if (p.y <= floor + (p.blood ? 0 : p.size * .3)) {
        if (p.blood) {
          if (this.options.bloodIntensity === 'full') this.addStain(p.x, p.z, p.size * 3.2,
            Math.atan2(p.vx, p.vz) + Math.PI, .8 + p.size, false, '', undefined, 7, 1 + Math.min(.8, Math.hypot(p.vx, p.vz) * .1));
          p.active = false; continue;
        }
        p.y = floor + p.size * .3;
        if (p.casing && Math.abs(p.vy) > 1) { p.vy *= -.26; p.vx *= .44; p.vz *= .44; }
        else { p.vy = 0; p.vx = 0; p.vz = 0; p.settled = true; }
      }
      // A casing that has settled must stop rotating while its fade finishes.
      p.spin += dt * Math.min(8, Math.hypot(p.vx, p.vy, p.vz));
      if (!this.visible(p.x, p.z, view, p.y)) continue;
      const age = 1 - p.life / p.duration;
      this.transform.position.set(p.x, p.y, p.z);
      if (p.blood) {
        this.velocity.set(p.vx, p.vy, p.vz); const speed = this.velocity.length();
        this.transform.quaternion.setFromUnitVectors(UP, speed > .001 ? this.velocity.multiplyScalar(1 / speed) : UP);
        this.transform.scale.set(p.size * .78, p.size * (1.1 + Math.min(2.2, speed * .14)), p.size * .78);
      } else {
        this.transform.rotation.set(p.spin, p.spin * .5, p.spin * .73);
        const size = p.size * (p.smoke ? 1 + age * 4 : 1);
        this.transform.scale.set(size, p.casing ? size * (p.shell ? .72 : .5) : size, p.casing ? size * 2.1 : size);
      }
      this.transform.updateMatrix(); this.particleMesh.setMatrixAt(count, this.transform.matrix);
      this.particleMesh.setColorAt(count, this.color.setHex(p.color));
      this.particleShape.setXYZW(count, p.smoke ? 2 : 0, age, p.spin, 1);
      this.particleFade.setX(count++, p.smoke ? Math.sin(age * Math.PI) * .42 : Math.min(1, p.life / .35));
    }
    this.particleMesh.count = count; count = 0;
    for (const stain of this.stains) {
      if (!stain.active) continue;
      stain.age += dt; if (stain.age >= stain.duration) { stain.active = false; continue; }
      if (stain.pool && stain.targetId && stain.age < 3) {
        const actor = this.actor(state, stain.targetId);
        if (actor) { stain.x = actor.x; stain.z = actor.z; stain.y = this.floorAt(stain.x, stain.z); }
      }
      if (!this.visible(stain.x, stain.z, view)) continue;
      const growth = stain.pool ? .24 + .76 * (1 - Math.pow(1 - Math.min(1, stain.age / 4), 3)) : 1;
      const drip = stain.variant === 6 ? Math.min(1, stain.age / 1.4) : 0;
      this.transform.position.set(stain.x, stain.y + count % 4 * .0005 - drip * stain.depth * .06, stain.z);
      this.normal.set(stain.nx, stain.nx || stain.nz ? 0 : 1, stain.nz).normalize();
      this.transform.quaternion.setFromUnitVectors(FRONT, this.normal);
      this.turn.setFromAxisAngle(FRONT, stain.angle); this.transform.quaternion.multiply(this.turn);
      this.transform.scale.set(stain.width * growth, stain.depth * growth * (1 + drip * .12), 1); this.transform.updateMatrix();
      this.stainMesh.setMatrixAt(count, this.transform.matrix);
      this.color.copy(this.fresh).lerp(this.dry, Math.min(1, stain.age / 22)).multiplyScalar(stain.shade);
      this.stainMesh.setColorAt(count, this.color);
      this.stainAtlas.setXYZW(count, 1 / ATLAS_COLUMNS, 1 / ATLAS_ROWS, stain.variant % ATLAS_COLUMNS / ATLAS_COLUMNS, Math.floor(stain.variant / ATLAS_COLUMNS) / ATLAS_ROWS);
      this.stainWetness.setX(count, Math.pow(1 - Math.min(1, stain.age / (stain.pool ? 28 : 18)), 2));
      this.stainFade.setX(count++, Math.min(1, (stain.duration - stain.age) / 8) * .94);
    }
    this.stainMesh.count = count; count = 0;
    for (const mark of this.marks) {
      if (!mark.active) continue;
      mark.life -= dt; if (mark.life <= 0) { mark.active = false; continue; }
      if (mark.spark) { mark.x += mark.vx * dt; mark.z += mark.vz * dt; mark.y += mark.vy * dt - 3 * dt * dt; mark.vy -= 6 * dt; }
      // Long traces can cross the camera even when their midpoint is outside it.
      const margin = mark.length / 2 + Math.max(0, mark.y) * .9;
      if (view && (mark.x + margin < view.minX || mark.x - margin > view.maxX
        || mark.z + margin < view.minZ || mark.z - margin > view.maxZ)) continue;
      this.transform.position.set(mark.x, mark.y, mark.z);
      if (mark.spark) this.transform.quaternion.setFromUnitVectors(FRONT, this.velocity.set(mark.vx, mark.vy, mark.vz).normalize());
      else { this.transform.rotation.set(0, mark.heading, 0); this.transform.rotateX(mark.pitch ?? 0); }
      const age = 1 - mark.life / mark.duration;
      const pulse = mark.shape === 3 ? (this.options.reducedMotion ? 1 : .28 + age * 1.15)
        : mark.shape === 4 ? this.options.reducedMotion ? 1 : .5 + .9 * Math.sin(Math.min(1, age) * Math.PI * .6)
        : mark.flash && !mark.spark ? .65 + .35 * mark.life / mark.duration : 1;
      this.transform.scale.set(mark.width * pulse, mark.height * pulse, mark.length * pulse); this.transform.updateMatrix();
      this.markMesh.setMatrixAt(count, this.transform.matrix); this.markMesh.setColorAt(count, this.color.setHex(mark.color));
      this.markShape.setXYZW(count, mark.spark ? 0 : mark.shape, this.options.reducedMotion ? .35 : age, mark.seed,
        this.options.reducedFlashes ? .35 : 1);
      this.markFade.setX(count++, Math.min(1, mark.life / mark.duration * 2) * mark.opacity);
    }
    this.markMesh.count = count;
    this.updateArsenal(state, dt, view, alpha);
    upload(this.particleShape, this.particleMesh.count);
    upload(this.markShape, this.markMesh.count);
    upload(this.stainAtlas, this.stainMesh.count); upload(this.stainWetness, this.stainMesh.count);
    for (const [mesh, fade] of [[this.particleMesh, this.particleFade], [this.stainMesh, this.stainFade], [this.markMesh, this.markFade]] as const) {
      upload(mesh.instanceMatrix, mesh.count); upload(fade, mesh.count); upload(mesh.instanceColor, mesh.count);
    }
  }

  /** Per-frame visuals follow simulation lifetimes and cannot outlive gameplay hazards. */
  private updateArsenal(state: GameState, dt: number, view?: ViewBounds, alpha = 1): void {
    this.visualTime += dt;
    const combat = state.combat, limit = ARSENAL_EFFECT_LIMITS[this.options.quality];
    let count = 0;
    const instance = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, alpha: number,
      rotation = 0, shape = 0, age = 0, seed = 0, intensity = 1, pitch = 0) => {
      if (count >= limit || !finite(x, y, z, sx, sy, sz, alpha)) return;
      this.transform.position.set(x, y, z); this.transform.rotation.set(0, rotation, 0);
      if (pitch) this.transform.rotateX(pitch);
      this.transform.scale.set(sx, sy, sz); this.transform.updateMatrix();
      this.arsenalMesh.setMatrixAt(count, this.transform.matrix); this.arsenalMesh.setColorAt(count, this.color.setHex(color));
      this.arsenalShape.setXYZW(count, shape, age, seed, intensity);
      this.arsenalFade.setX(count++, clamp(alpha, 0, 1));
    };
    const clock = this.options.reducedMotion ? 0 : this.visualTime;
    for (const id of this.launchOffsets.keys())
      if (!combat?.projectiles.some(p => p.id === id)) this.launchOffsets.delete(id);
    for (const [id, wake] of this.rocketWakes) if (!combat?.projectiles.some(p => p.id === id)) {
      // Retire the missile, then let its curved wake disperse in the existing
      // particle pool instead of making the entire trail blink away on impact.
      const pieces = Math.min(wake.count, this.options.quality === 'low' ? 3 : 7);
      for (let i = 0; i < pieces; i++) {
        const offset = ((wake.cursor - 1 - Math.floor(i * wake.count / pieces) + 48) % 24) * 4;
        const age = this.visualTime - wake.samples[offset + 3];
        if (age > 1.05) continue;
        this.addParticle(wake.samples[offset], wake.samples[offset + 1], wake.samples[offset + 2],
          Math.sin(id + i) * .05, .15, Math.cos(id + i) * .05, .15 + age * .18,
          0x93998f, false, false, true);
      }
      this.rocketWakes.delete(id);
    }
    const projectileBudget = Math.max(2, Math.floor(limit * .48 / Math.max(1, combat?.projectiles.length ?? 0)));
    for (const p of combat?.projectiles ?? []) {
      const before = this.projectilePrevious.get(p.id), t = clamp(alpha, 0, 1);
      if (before) this.projectilePosition.set(before.x + (p.x - before.x) * t, before.y + (p.y - before.y) * t, before.z + (p.z - before.z) * t);
      else this.projectilePosition.set(p.x, p.y, p.z);
      const launch = this.launchOffsets.get(p.id);
      if (launch) {
        const age = Number.isFinite(p.age) ? p.age! : .1;
        if (launch.weapon !== p.weapon || age >= .1 || Math.hypot(p.vx, p.vz) < .0001) this.launchOffsets.delete(p.id);
        else {
          // Cosmetic release continuity ends after 100 ms; collision and damage
          // continue using the untouched authoritative projectile position.
          this.projectilePosition.addScaledVector(launch.offset, Math.max(0, 1 - age / .1));
          const reach = Math.hypot(this.projectilePosition.x - launch.origin.x, this.projectilePosition.z - launch.origin.z);
          const limit = Math.max(0, launch.clearance - .025, Math.hypot(p.x - launch.origin.x, p.z - launch.origin.z));
          if (reach > limit) this.projectilePosition.lerp(launch.origin, 1 - limit / reach);
          this.projectilePosition.copy(this.clipMuzzle(this.projectilePosition, p.x, p.z, p.y, Infinity));
        }
      }
      const x = this.projectilePosition.x, z = this.projectilePosition.z;
      if (!this.visible(x, z, view, this.projectilePosition.y)) continue;
      const weapon = WEAPONS[p.weapon], rocket = weapon.mode === 'projectile';
      const heading = Math.atan2(p.vx, p.vz), color = weapon.effect === 'stun' ? 0x7bcbd4 : weapon.color;
      const height = Math.max(.2, this.projectilePosition.y), speed = Math.max(.001, Math.hypot(p.vx, p.vy, p.vz));
      const dx = p.vx / speed, dy = p.vy / speed, dz = p.vz / speed;
      const pitch = rocket ? Math.atan2(p.vy, Math.hypot(p.vx, p.vz)) : 0;
      instance(x, height, z, rocket ? .19 : .29, rocket ? .19 : .29, rocket ? .72 : .29, color, 1, heading, 0, 0, 0, 1, -pitch);
      if (height < 12) {
        const size = .5 + height * .045;
        instance(x, this.floorAt(x, z) + .02, z, size, .025, size, 0x121e20, .45 * (1 - height / 12));
      }
      if (rocket) {
        if (projectileBudget > 4) {
          instance(x + dx * .42, height + dy * .42, z + dz * .42, .13, .13, .2, 0xc4c9bb, 1, heading, 0, 0, 0, 1, -pitch);
          instance(x - dx * .22, height - dy * .22, z - dz * .22, .48, .045, .22, 0x525b53, 1, heading, 0, 0, 0, 1, -pitch);
          instance(x - dx * .22, height - dy * .22, z - dz * .22, .045, .48, .22, 0x525b53, 1, heading, 0, 0, 0, 1, -pitch);
        }
        if (!this.options.reducedFlashes && projectileBudget > 2) {
          const pulse = this.options.reducedMotion ? 1 : 1 + Math.sin(clock * 37 + p.id) * .12;
          instance(x - dx * .68, height - dy * .68, z - dz * .68, .24, .24, .68 * pulse,
            0xf4a64e, .95, heading + Math.PI, 1, 0, p.id, 1, pitch);
          if (projectileBudget > 6) instance(x - dx * .47, height - dy * .47, z - dz * .47, .1, .1, .22,
            0xffefd1, .97, heading + Math.PI, 1, 0, p.id, 1.4, pitch);
        }
        if (!this.options.reducedMotion && projectileBudget > 7) {
          let wake = this.rocketWakes.get(p.id);
          if (!wake && this.rocketWakes.size < 32) {
            wake = { cursor: 0, count: 0, timer: 0, x, y: height, z, samples: new Float32Array(24 * 4) };
            this.rocketWakes.set(p.id, wake);
          }
          if (wake) {
            wake.timer += dt;
            const travel = Math.hypot(x - wake.x, height - wake.y, z - wake.z);
            if (dt > 0 && (wake.timer >= .045 || travel > .6)) {
              const steps = Math.min(6, Math.max(1, Math.ceil(travel / .48)));
              for (let step = 1; step <= steps; step++) {
                const t = step / steps, offset = wake.cursor * 4;
                wake.samples[offset] = wake.x + (x - wake.x) * t - dx * .45;
                wake.samples[offset + 1] = wake.y + (height - wake.y) * t - dy * .45;
                wake.samples[offset + 2] = wake.z + (z - wake.z) * t - dz * .45;
                wake.samples[offset + 3] = this.visualTime - dt * (1 - t);
                wake.cursor = (wake.cursor + 1) % 24; wake.count = Math.min(24, wake.count + 1);
              }
              wake.x = x; wake.y = height; wake.z = z; wake.timer = 0;
            }
            const samples = Math.min(wake.count, this.options.quality === 'low' ? 5 : 16, projectileBudget - 7);
            for (let i = 0; i < samples; i++) {
              const index = (wake.cursor - 1 - Math.floor(i * wake.count / Math.max(1, samples)) + 48) % 24, offset = index * 4;
              const age = this.visualTime - wake.samples[offset + 3];
              if (age > 1.05) continue;
              const width = .28 + age * 1.1;
              instance(wake.samples[offset], wake.samples[offset + 1] + age * .3, wake.samples[offset + 2],
                width, width * .86, width, i % 2 ? 0xb0b3a9 : 0x93998f,
                Math.min(.42, age * 5 + .14) * (1 - age / 1.05), 0, 2, age, p.id + index * .37);
            }
          }
        }
      } else if (projectileBudget > 3) {
        instance(x, height + .18, z, .14, .09, .15, 0x666c60, 1, heading);
      }
    }
    const visibleHazards = (combat?.hazards ?? []).filter(hazard => this.visible(hazard.x, hazard.z, view));
    const statusPieces = this.options.quality === 'low' ? 1 : 2;
    const reservedStatusSlots = Math.min(64, combat?.statuses.length ?? 0) * statusPieces;
    const slotsPerHazard = Math.max(1, Math.floor((limit - count - reservedStatusSlots) / Math.max(1, visibleHazards.length)));
    const perimeter = Math.min(this.options.quality === 'low' ? 2 : 4, Math.max(0, slotsPerHazard - 1));
    for (const hazard of visibleHazards) {
      const smoke = hazard.kind === 'smoke', fade = Math.min(1, hazard.remaining / (smoke ? 1.5 : .8));
      if (!smoke) {
        // A connected, low ember bed anchors the flame pairs. The upper voxel is
        // narrower, warmer and smaller instead of reading as airborne confetti.
        const budget = Math.min(this.options.quality === 'low' ? 27 : 75, slotsPerHazard);
        const cores = Math.min(3, budget), floor = this.floorAt(hazard.x, hazard.z), radius = hazard.radius;
        for (let i = 0; i < cores; i++) {
          const offset = i ? (i === 1 ? .18 : -.21) * radius : 0;
          instance(hazard.x + offset, floor + .012 + i * .009, hazard.z - offset * .6,
            radius * (i ? 1.22 : 1.65), .02, radius * (i ? 1.4 : 1.55),
            i === 0 ? 0x36221b : this.options.reducedFlashes ? 0x7c4d30 : 0xa7441c,
            fade * (i === 0 ? .28 : .16), (hazard.id % 5) * .13 + i * .34);
        }
        const flames = Math.floor((budget - cores) / 2);
        for (let i = 0; i < flames; i++) {
          const angle = i * 2.3999632297 + hazard.id * .41;
          const spread = Math.sqrt((i + .2) / Math.max(1, flames)) * radius * .87;
          const x = hazard.x + Math.cos(angle) * spread, z = hazard.z + Math.sin(angle) * spread;
          const pulse = .5 + .5 * Math.sin(clock * 3.2 + i * 2.8);
          const width = Math.min(.36, Math.max(.1, radius * .11)) * (.75 + (i % 4) * .11);
          const height = (.12 + pulse * .18) * (1.15 - spread / Math.max(.1, radius) * .35);
          const y = this.floorAt(x, z);
          instance(x, y + height / 2 + .025, z, width, height, width * .85,
            this.options.reducedFlashes ? 0xa65c2e : 0xce5b1d, fade * .88, angle);
          instance(x + Math.sin(clock * 1.6 + i) * width * .13, y + height + .045 + pulse * .065, z,
            width * 1.5, .28 + pulse * .24, width * .42,
            this.options.reducedFlashes ? 0xc4974b : 0xf2b83f, fade * .88, angle + .18,
            4, .22 + Math.sin(clock * 2.2 + i) * .1, i * .73, this.options.reducedFlashes ? .35 : .72);
        }
        continue;
      }
      const pieces = Math.max(1, Math.min(this.options.quality === 'low' ? 6 : 14, slotsPerHazard - perimeter));
      for (let i = 0; i < pieces; i++) {
        const angle = i * 2.3999632297, radius = Math.sqrt((i + .4) / pieces) * hazard.radius * .9;
        const x = hazard.x + Math.cos(angle) * radius, z = hazard.z + Math.sin(angle) * radius;
        const size = hazard.radius * (this.options.quality === 'low' ? .82 : .58), drift = Math.sin(clock * .55 + i * 1.8) * .13;
        instance(x, 1 + i % 3 * .65 + drift, z, size, size * .8, size,
          i % 2 ? 0x82918c : 0x64746f, fade * .47, angle + clock * .025, 2, clock * .1, hazard.id + i * .31);
      }
      for (let i = 0; i < perimeter; i++) {
        const angle = i * Math.PI * 2 / perimeter;
        instance(hazard.x + Math.cos(angle) * hazard.radius, this.floorAt(hazard.x, hazard.z) + .03,
          hazard.z + Math.sin(angle) * hazard.radius, .11, .025, .5, 0x8fb2ad, fade * .55, -angle);
      }
    }
    for (const status of combat?.statuses ?? []) {
      // Attach to the body that carries the status in three dimensions: a vehicle at
      // its flight altitude, the player on the vehicle they occupy, and an animal
      // at its own height (a bird in flight), never the pavement beneath them.
      const occupied = status.targetKind === 'player' && state.player.vehicleId
        ? state.vehicles.find(car => car.id === state.player.vehicleId) : undefined;
      const vehicle = status.targetKind === 'vehicle' ? state.vehicles.find(car => car.id === status.targetId) : occupied;
      const animal = status.targetKind === 'animal' ? state.animals?.actors.find(actor => actor.id === status.targetId) : undefined;
      const target = status.targetKind === 'vehicle' ? vehicle : this.actor(state, status.targetId);
      const anchor = occupied ?? target, altitude = vehicle?.flight?.altitude ?? animal?.y ?? 0;
      if (!target || !anchor || target.health <= 0 || !this.visible(anchor.x, anchor.z, view, altitude)) continue;
      // A persistent vehicle fire has its own engine-mounted combustion effect.
      if (status.kind === 'burn' && status.targetKind === 'vehicle' && vehicle?.damage?.burning) continue;
      const electric = status.kind === 'stun', pieces = statusPieces;
      for (let i = 0; i < pieces; i++) {
        const phase = electric ? i / pieces * Math.PI * 2 + clock * 2.2 : .7, radius = status.targetKind === 'vehicle' ? 1.4 : .47;
        const height = altitude + (electric ? 1.6 + Math.sin(phase) * .08 : .23 + i * .2);
        instance(anchor.x + Math.cos(phase) * radius, height, anchor.z + Math.sin(phase) * radius,
          electric ? .22 : i ? .1 : .2, electric ? .1 : .22, electric ? .12 : i ? .1 : .2,
          electric ? 0x8ed7dc : i ? 0xe7b45a : 0xc7652c, Math.min(.85, status.remaining), phase);
      }
    }
    this.arsenalMesh.count = count;
    upload(this.arsenalMesh.instanceMatrix, count); upload(this.arsenalFade, count); upload(this.arsenalShape, count);
    upload(this.arsenalMesh.instanceColor, count);
  }

  arsenalStats(): { instances: number; limit: number } { return { instances: this.arsenalMesh.count, limit: ARSENAL_EFFECT_LIMITS[this.options.quality] }; }

  /** Equipment feedback shares the bounded particle and trace pools. */
  private equipmentEvent(event: GameEvent, random: () => number, muzzle?: THREE.Vector3): void {
    const effect = event.effect;
    if (!effect || !finite(event.x ?? NaN, event.z ?? NaN, effect.radius, effect.duration)) return;
    const x = event.x!, z = event.z!, y = event.y ?? 0, r = Math.max(.25, Math.min(24, effect.radius));
    const colors = { explosion: 0xe9ae6c, fire: 0xd6944f, smoke: 0x89a39a, stun: 0x8ed7dc,
      heal: 0x83cfac, armor: 0x89b9da, repair: 0xd7bb78, extinguish: 0xafcfcb, melee: 0xd0c8a7, launch: 0xdcb47b };
    const color = colors[effect.kind];
    if (effect.kind === 'launch') {
      if (WEAPONS[effect.weapon].mode !== 'projectile') return;
      const length = Math.hypot(effect.directionX ?? 0, effect.directionZ ?? -1) || 1;
      const dx = (effect.directionX ?? 0) / length, dz = (effect.directionZ ?? -1) / length, heading = Math.atan2(dx, dz);
      const mx = muzzle?.x ?? x, my = muzzle?.y ?? (event.y ?? 1.18), mz = muzzle?.z ?? z;
      const remaining = finite(effect.originX ?? NaN, effect.originZ ?? NaN, effect.muzzleClearance ?? NaN)
        ? Math.max(0, effect.muzzleClearance! - Math.hypot(mx - effect.originX!, mz - effect.originZ!)) : .28;
      const flare = this.weaponForwardClearance(muzzle ?? new THREE.Vector3(mx, my, mz), dx, dz, Math.min(.28, remaining));
      if (flare > .005) this.addMark(mx + dx * flare * .5, mz + dz * flare * .5, .25, flare, heading, .1,
        0xffb75e, true, my, .25, .9, 1);
      for (let i = 0; i < (this.options.quality === 'low' ? 3 : 7); i++) {
        const side = (random() - .5) * .45;
        this.addParticle(mx, my, mz, dx * (.7 + random()) - dz * side,
          .2 + random() * .5, dz * (.7 + random()) + dx * side,
          .13 + random() * .10, 0x8f9188, false, false, true);
      }
      return;
    }
    if (effect.kind === 'extinguish' && effect.directionX !== undefined && effect.directionZ !== undefined) {
      const length = Math.max(.001, Math.hypot(effect.directionX, effect.directionZ));
      const dx = effect.directionX / length, dz = effect.directionZ / length;
      // Match the same nearest surfaces as gameplay: the mist should collect at
      // a vehicle or wall instead of painting scanner lines through its body.
      const hit = this.presentationState && Array.isArray(this.presentationState.vehicles)
        ? traceShot(this.presentationState, { x, z }, dx, dz, r, this.world) : null;
      const wall = !hit ? this.wallAt(x, z, dx, dz, r) : null;
      const reach = hit ? hit.distance : wall ? Math.hypot(wall.x - x, wall.z - z) : r;
      const contact = hit ? hit.kind !== 'none' : !!wall;
      const sprayRandom = this.options.reducedMotion ? randomSequence(0xe71ab) : random;
      const pieces = this.options.quality === 'low' ? 12 : 26;
      const start = Math.min(.72, reach * .35), span = Math.max(.02, reach - start);
      for (let i = 0; i < pieces; i++) {
        const progress = Math.min(1, (i + sprayRandom() * .75) / pieces);
        const travel = Math.pow(progress, 1.35), distance = start + span * travel;
        const cone = .035 + distance * .13, side = (sprayRandom() - .5) * cone * 2;
        const size = .055 + travel * .22;
        this.addMark(x + dx * distance - dz * side, z + dz * distance + dx * side,
          size * (.7 + sprayRandom() * .5), size * (1.2 + sprayRandom() * .7),
          Math.atan2(dx, dz) + (sprayRandom() - .5) * .5, .18,
          i % 3 ? 0xc9ded4 : 0x9dbfb8, false,
          1.14 - travel * .25 + (sprayRandom() - .5) * cone * .65,
          size * (.6 + sprayRandom() * .5), (this.options.reducedFlashes ? .38 : .5) * (1 - travel * .42));
      }
      const cloudPieces = this.options.quality === 'low' ? 3 : 6;
      for (let i = 0; i < cloudPieces; i++) {
        const side = (sprayRandom() - .5) * (contact ? .65 : 1.1), depth = (sprayRandom() - .5) * .22;
        const size = (contact ? .2 : .3) + sprayRandom() * .22;
        this.addMark(x + dx * (reach - .05 + depth) - dz * side, z + dz * (reach - .05 + depth) + dx * side,
          size, size * .85, sprayRandom() * Math.PI, .24, 0xc0d7cd, false,
          .94 + (sprayRandom() - .5) * .5, size * .75, contact ? .25 : .13);
      }
      return;
    }
    if (effect.kind === 'fire') {
      // Impact embers are small and short; the persistent flame bed supplies the
      // readable area, so a fire bottle no longer produces an explosion ring.
      for (let i = 0; i < (this.options.quality === 'low' ? 3 : 6); i++) {
        const angle = random() * Math.PI * 2;
        this.addParticle(x, .18, z, Math.cos(angle) * .6, .4 + random() * .8,
          Math.sin(angle) * .6, .035 + random() * .025, i % 2 ? 0xd9892f : 0xa9491d, false);
      }
      return;
    }
    if (effect.kind === 'melee') {
      const heading = Math.atan2(effect.directionX ?? 0, effect.directionZ ?? -1);
      for (let i = -2; i <= 2; i++) {
        const angle = heading + i * .23, reach = Math.min(2.4, r);
        this.addMark(x + Math.sin(angle) * reach, z + Math.cos(angle) * reach, .07, .3, angle + Math.PI / 2, .16, color, false, 1.05);
      }
      return;
    }
    const explosion = effect.kind === 'explosion', utility = ['heal', 'armor', 'repair', 'extinguish'].includes(effect.kind);
    const duration = utility ? .6 : explosion ? .32 : .35;
    for (let i = 0; i < (explosion ? 0 : this.options.quality === 'low' ? 6 : 12); i++) {
      const angle = i / (this.options.quality === 'low' ? 6 : 12) * Math.PI * 2;
      this.addMark(x + Math.sin(angle) * r * (explosion ? 1 : .55), z + Math.cos(angle) * r * (explosion ? 1 : .55),
        .1, explosion ? .7 : .33, angle, duration, this.options.reducedFlashes && explosion ? 0xb88e64 : color, false, .24);
    }
    if (explosion) {
      if (y < 2) this.addMark(x, z, r * 2.1, r * 2.1, 0, .46, 0xc3b49b, false, this.floorAt(x, z) + .025,
        .03, this.options.reducedFlashes ? .22 : .46, 3);
      for (let i = 0; i < (this.options.quality === 'low' ? 2 : 4); i++) {
        const angle = i * 2.4 + random() * .2, reach = i ? r * .12 : 0;
        const size = Math.min(3.5, r * (i ? .36 : .68));
        this.addMark(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach, size, size, 0,
          .32 + i * .04, 0xeac58f, true, y + .7 + i * .2, size * 1.1, .9, 4);
        this.addParticle(x + Math.cos(angle) * reach, y + .65, z + Math.sin(angle) * reach,
          Math.cos(angle) * 1.2, 1.1 + random() * .7, Math.sin(angle) * 1.2,
          .44 + random() * .34, i % 2 ? 0x595d56 : 0x818175, false, false, true);
      }
    }
    const pieces = this.options.quality === 'low' ? 9 : 22;
    for (let i = 0; i < pieces; i++) {
      const angle = random() * Math.PI * 2, force = (explosion ? 3.5 : 1.1) * (.4 + random());
      this.addParticle(x, y + (utility ? .9 : .45), z, Math.cos(angle) * force, 1 + random() * (explosion ? 5 : 1.5),
        Math.sin(angle) * force, explosion ? .08 + random() * .12 : .06, i % 3 === 0 && explosion ? 0x65756d : color, false);
    }
  }

  stats(): { particles: number; stains: number; marks: number; trails: number; drawCalls: number } {
    return { particles: this.particles.filter(item => item.active).length, stains: this.stains.filter(item => item.active).length,
      marks: this.marks.filter(item => item.active).length, trails: this.trails.filter(item => item.active).length,
      drawCalls: [this.particleMesh, this.stainMesh, this.markMesh, this.arsenalMesh].filter(mesh => mesh.count > 0).length };
  }
  clear(): void {
    for (const pool of [this.particles, this.stains, this.marks, this.trails]) for (const item of pool) item.active = false;
    this.particleMesh.count = this.stainMesh.count = this.markMesh.count = this.arsenalMesh.count = 0;
    this.visualTime = 0; this.presentationState = null;
    this.rocketWakes.clear();
    this.launchOffsets.clear();
    this.particleCursor = this.stainCursor = this.markCursor = this.trailCursor = 0; this.lastEventId = -1;
  }
  dispose(): void {
    if (this.disposed) return;
    this.clear(); this.disposed = true; this.root.removeFromParent();
    for (const mesh of [this.particleMesh, this.stainMesh, this.markMesh, this.arsenalMesh]) {
      // InstancedMesh owns matrix/color buffers independently of its geometry.
      mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
    }
    this.texture.dispose(); this.collisionCells.clear(); this.root.clear();
  }
}
