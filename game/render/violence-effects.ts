import * as THREE from 'three';
import type { GameEvent, GameState, Vec2, ViewBounds, WorldDefinition } from '../core/types';

export type BloodIntensity = 'full' | 'reduced' | 'off';
export interface ViolencePresentation {
  bloodIntensity: BloodIntensity; quality: 'high' | 'low'; reducedMotion: boolean; reducedFlashes: boolean;
}
/** Three instanced batches, irrespective of the number of hits. */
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
  heading: number; life: number; duration: number; color: number; flash: boolean;
  spark: boolean; vx: number; vy: number; vz: number;
}
interface Trail {
  active: boolean; targetId: string; x: number; z: number; health: number; remaining: number; timer: number; fatal: boolean;
}
const defaults: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const finite = (...values: number[]) => values.every(Number.isFinite);
const FRONT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const ATLAS_COLUMNS = 4, ATLAS_ROWS = 2, CELL_SIZE = 12;
type WallHit = { x: number; z: number; nx: number; nz: number; distance: number; height: number; tangentMin: number; tangentMax: number };

/** This isolated seed cannot change traffic, missions, or firearm accuracy. */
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
    active: false, x: 0, y: 0, z: 0, width: 0, height: 0, length: 0, heading: 0, life: 0, duration: 0, color: 0, flash: false, spark: false, vx: 0, vy: 0, vz: 0,
  }));
  private trails: Trail[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.trails }, () => ({
    active: false, targetId: '', x: 0, z: 0, health: 0, remaining: 0, timer: 0, fatal: false,
  }));
  private texture = splatTexture();
  private particleMesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private stainMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private markMesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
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
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: .64, metalness: .08, transparent: true, depthWrite: false,
    })), VIOLENCE_EFFECT_LIMITS.high.particles);
    this.stainMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, map: this.texture, roughness: .72, metalness: .02, transparent: true,
      depthWrite: false, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }), true), VIOLENCE_EFFECT_LIMITS.high.stains);
    this.markMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withInstanceFade(new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false,
    })), VIOLENCE_EFFECT_LIMITS.high.marks);
    for (const [mesh, name, fade] of [
      [this.particleMesh, 'impact-droplets-and-casings', this.particleFade],
      [this.stainMesh, 'blood-splats-and-pools', this.stainFade],
      [this.markMesh, 'weapon-tracers-and-flashes', this.markFade],
    ] as const) {
      mesh.name = name; mesh.count = 0; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.geometry.setAttribute('instanceFade', fade); this.root.add(mesh);
    }
    this.stainMesh.receiveShadow = true; this.stainMesh.renderOrder = 1;
    this.stainMesh.geometry.setAttribute('instanceAtlas', this.stainAtlas);
    this.stainMesh.geometry.setAttribute('instanceWetness', this.stainWetness);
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
  }
  private floorAt(x: number, z: number): number {
    const road = this.world.roads.vertical.some(value => Math.abs(x - value) <= this.world.roads.width / 2)
      || this.world.roads.horizontal.some(value => Math.abs(z - value) <= this.world.roads.width / 2);
    return road ? .091 : .166;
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
      life: duration, duration, spin: vx + vz * 2 });
  }
  private addMark(x: number, z: number, width: number, length: number, heading: number, duration: number, color: number, flash: boolean, y = 1.18, height = flash ? .17 : .045): Mark | undefined {
    if (flash && this.options.reducedFlashes) return;
    const mark = this.marks[this.markCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].marks];
    Object.assign(mark, { active: true, x, y, z, width, height, length, heading, life: duration, duration, color, flash, spark: false, vx: 0, vy: 0, vz: 0 });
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

  /** Repeated delivery cannot duplicate a burst. */
  event(event: GameEvent): void {
    if (this.disposed || event.id <= this.lastEventId || !Number.isFinite(event.id)) return;
    this.lastEventId = event.id;
    const random = randomSequence(event.id * 2654435761 + 0x42524c44), shot = event.shot;
    if (shot && finite(shot.fromX, shot.fromZ, shot.toX, shot.toZ)) {
      const dx = shot.toX - shot.fromX, dz = shot.toZ - shot.fromZ, distance = Math.hypot(dx, dz);
      const heading = Math.atan2(dx, dz), ux = distance > .001 ? dx / distance : 0, uz = distance > .001 ? dz / distance : -1;
      // The core already clips the muzzle offset against nearby cover.
      const muzzleX = shot.fromX, muzzleZ = shot.fromZ;
      if (distance > .01) this.addMark((muzzleX + shot.toX) / 2, (muzzleZ + shot.toZ) / 2,
        this.options.reducedFlashes ? .032 : shot.weapon === 'scattergun' ? .035 : .048, distance, heading,
        shot.weapon === 'automatic' ? .06 : .085, this.options.reducedFlashes ? 0x9b9675 : 0xf5d8a0, false);
      if (event.key === 'weapon_fired') {
        const scatter = shot.weapon === 'scattergun', automatic = shot.weapon === 'automatic';
        const flareLength = Math.min(distance, (scatter ? .78 : automatic ? .39 : .46) * (.88 + random() * .24));
        if (flareLength > .005) {
          // The flash begins at the clipped muzzle and cannot extend past the first hit.
          this.addMark(muzzleX + ux * flareLength * .5, muzzleZ + uz * flareLength * .5,
            scatter ? .26 : .14, flareLength, heading, scatter ? .065 : .045, 0xffb451, true, 1.22, scatter ? .22 : .13);
          this.addMark(muzzleX + ux * flareLength * .24, muzzleZ + uz * flareLength * .24,
            scatter ? .15 : .075, flareLength * .48, heading, .03, 0xfff6d8, true, 1.22, .075);
          if (scatter && this.options.quality === 'high') this.addMark(muzzleX + ux * flareLength * .35, muzzleZ + uz * flareLength * .35,
            .42, flareLength * .14, heading, .035, 0xffcf80, true, 1.22, .065);
        }
        const side = 1.6 + random() * 1.2;
        this.addParticle(muzzleX - ux * .28, 1.2, muzzleZ - uz * .28, -uz * side + ux * .25, 1.4 + random() * .8,
          ux * side + uz * .25, scatter ? .12 : .075, scatter ? 0x98432c : 0xc2a267, false, true, false, scatter);
        for (let i = 0; i < (this.options.quality === 'low' ? 1 : scatter ? 3 : 2); i++) {
          this.addParticle(muzzleX, 1.23, muzzleZ, ux * (.5 + random() * .45) - uz * (random() - .5) * .3,
            .35 + random() * .3, uz * (.5 + random() * .45) + ux * (random() - .5) * .3,
            scatter ? .12 : .08, 0x9ba29d, false, false, true);
        }
      }
      if (shot.hitKind === 'metal' || shot.hitKind === 'concrete') {
        const metal = shot.hitKind === 'metal';
        for (let i = 0; i < (this.options.quality === 'low' ? 3 : 7); i++) this.addParticle(shot.toX, .95, shot.toZ,
          -ux * (1 + random() * 2) + (random() - .5) * 2, .5 + random() * 2,
          -uz * (1 + random() * 2) + (random() - .5) * 2, .06 + random() * .07,
          metal ? i % 2 ? 0x627176 : 0xc3b080 : 0x88918b, false);
        if (metal && !this.options.reducedMotion) {
          for (let i = 0; i < (this.options.quality === 'low' ? 2 : 4); i++) {
            const vx = -ux * (2 + random() * 3) + (random() - .5) * 3;
            const vz = -uz * (2 + random() * 3) + (random() - .5) * 3;
            const spark = this.addMark(shot.toX, shot.toZ, .025, .12 + random() * .12,
              Math.atan2(vx, vz), .12 + random() * .12, 0xffd796, true, 1.1, .025);
            if (spark) Object.assign(spark, { spark: true, vx, vy: 1 + random() * 2, vz });
          }
        }
        this.addParticle(shot.toX - ux * .04, 1.05, shot.toZ - uz * .04, -ux * .45, .35, -uz * .45,
          metal ? .13 : .23, metal ? 0x7d8584 : 0xa0a297, false, false, true);
      }
    }
    const impact = event.impact;
    if (!impact || !finite(event.x ?? NaN, event.z ?? NaN, impact.directionX, impact.directionZ, impact.damage, impact.strength)) return;
    const x = event.x!, z = event.z!, length = Math.hypot(impact.directionX, impact.directionZ);
    const dx = length > .001 ? impact.directionX / length : 0, dz = length > .001 ? impact.directionZ / length : -1;
    if (impact.targetKind === 'world' || impact.targetKind === 'vehicle' || impact.damage <= 0 || this.options.bloodIntensity === 'off') return;
    const full = this.options.bloodIntensity === 'full', severity = clamp(.25 + impact.damage / 100 + impact.strength * .6, .25, 1.75);
    const heading = Math.atan2(dx, dz);
    this.addStain(x + dx * .15, z + dz * .15, (full ? .7 : .4) + severity * (full ? .45 : .2), heading + Math.PI + (random() - .5) * .35,
      .88 + random() * .2, false, '', undefined, full ? event.id % 2 : 7, full ? 1.05 + severity * .18 : .75);
    const count = Math.ceil((full ? this.options.quality === 'high' ? 15 : 7 : 3) * severity);
    for (let i = 0; i < count; i++) {
      const spread = (random() - .5) * (impact.source === 'vehicle' ? 2.4 : 1.5), force = (1.2 + random() * 3.7) * severity;
      const fine = i % 3 !== 0;
      this.addParticle(x, .85 + random() * .45, z, dx * force - dz * spread, .45 + random() * 2.3,
        dz * force + dx * spread, fine ? .035 + random() * .035 : .075 + random() * .045, fine ? 0xa5222c : 0x791520, true);
    }
    if (full) {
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
      Object.assign(trail, { active: true, targetId: impact.targetId, x, z, health: -1, remaining: impact.fatal ? 3 : 9, timer: .35, fatal: impact.fatal });
    }
    if (impact.fatal) this.addStain(x, z, full ? 1.6 + severity * .6 : .85, heading + .35, .83, true, impact.targetId, undefined, 4 + event.id % 2);
  }

  private actor(state: GameState, id: string): (Vec2 & { health: number; vehicleId?: string | null }) | undefined {
    if (id === 'player' || id === 'mara') return state.player;
    return state.peds.find(actor => actor.id === id) ?? state.crowd.find(actor => actor.id === id);
  }
  private visible(x: number, z: number, view?: ViewBounds): boolean {
    return !view || x >= view.minX - 8 && x <= view.maxX + 8 && z >= view.minZ - 8 && z <= view.maxZ + 8;
  }

  update(state: GameState, elapsed: number, view?: ViewBounds): void {
    if (this.disposed) return;
    const dt = Number.isFinite(elapsed) ? clamp(elapsed, 0, .1) : 0;
    for (const trail of this.trails) {
      if (!trail.active) continue;
      const actor = this.actor(state, trail.targetId); trail.remaining -= dt; trail.timer -= dt;
      if (!actor || actor.vehicleId || trail.remaining <= 0 || trail.health >= 0 && actor.health > trail.health) { trail.active = false; continue; }
      trail.health = actor.health;
      if (dt > 0 && trail.timer <= 0 && Math.hypot(actor.x - trail.x, actor.z - trail.z) > .65) {
        this.addStain(actor.x, actor.z, trail.fatal ? .52 : .24 + Math.sin(trail.remaining * 11) * .035,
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
      if (!this.visible(p.x, p.z, view)) continue;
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
      this.particleFade.setX(count++, p.smoke ? Math.sin(age * Math.PI) * .22 : Math.min(1, p.life / .35));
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
      if (view && (mark.x + mark.length / 2 < view.minX || mark.x - mark.length / 2 > view.maxX
        || mark.z + mark.length / 2 < view.minZ || mark.z - mark.length / 2 > view.maxZ)) continue;
      this.transform.position.set(mark.x, mark.y, mark.z);
      if (mark.spark) this.transform.quaternion.setFromUnitVectors(FRONT, this.velocity.set(mark.vx, mark.vy, mark.vz).normalize());
      else this.transform.rotation.set(0, mark.heading, 0);
      const pulse = mark.flash && !mark.spark ? .65 + .35 * mark.life / mark.duration : 1;
      this.transform.scale.set(mark.width * pulse, mark.height * pulse, mark.length * pulse); this.transform.updateMatrix();
      this.markMesh.setMatrixAt(count, this.transform.matrix); this.markMesh.setColorAt(count, this.color.setHex(mark.color));
      this.markFade.setX(count++, Math.min(1, mark.life / mark.duration * 2));
    }
    this.markMesh.count = count;
    if (this.stainMesh.count) { this.stainAtlas.needsUpdate = true; this.stainWetness.needsUpdate = true; }
    for (const [mesh, fade] of [[this.particleMesh, this.particleFade], [this.stainMesh, this.stainFade], [this.markMesh, this.markFade]] as const) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true; fade.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  stats(): { particles: number; stains: number; marks: number; trails: number; drawCalls: number } {
    return { particles: this.particles.filter(item => item.active).length, stains: this.stains.filter(item => item.active).length,
      marks: this.marks.filter(item => item.active).length, trails: this.trails.filter(item => item.active).length,
      drawCalls: [this.particleMesh, this.stainMesh, this.markMesh].filter(mesh => mesh.count > 0).length };
  }
  clear(): void {
    for (const pool of [this.particles, this.stains, this.marks, this.trails]) for (const item of pool) item.active = false;
    this.particleMesh.count = this.stainMesh.count = this.markMesh.count = 0;
    this.particleCursor = this.stainCursor = this.markCursor = this.trailCursor = 0; this.lastEventId = -1;
  }
  dispose(): void {
    if (this.disposed) return;
    this.clear(); this.disposed = true; this.root.removeFromParent();
    for (const mesh of [this.particleMesh, this.stainMesh, this.markMesh]) {
      // InstancedMesh owns matrix/color buffers independently of its geometry.
      mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
    }
    this.texture.dispose(); this.collisionCells.clear(); this.root.clear();
  }
}
