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
  vx: number; vy: number; vz: number; life: number; size: number; spin: number; color: number;
}
interface Stain {
  active: boolean; x: number; y: number; z: number; nx: number; nz: number;
  age: number; duration: number; width: number; depth: number; angle: number;
  pool: boolean; targetId: string; shade: number;
}
interface Mark {
  active: boolean; x: number; y: number; z: number; width: number; height: number; length: number;
  heading: number; life: number; duration: number; color: number; flash: boolean;
}
interface Trail {
  active: boolean; targetId: string; x: number; z: number; health: number; remaining: number; timer: number; fatal: boolean;
}
const defaults: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const finite = (...values: number[]) => values.every(Number.isFinite);
const FRONT = new THREE.Vector3(0, 0, 1);

/** This isolated seed cannot change traffic, missions, or firearm accuracy. */
function randomSequence(seed: number): () => number {
  let value = seed >>> 0 || 1;
  return () => { value ^= value << 13; value ^= value >>> 17; value ^= value << 5; return (value >>> 0) / 0x100000000; };
}
/** Original, nearest-filtered voxel mask; no canvas or external image asset. */
function splatTexture(): THREE.DataTexture {
  const size = 64, bytes = new Uint8Array(size * size * 4), random = randomSequence(0x56455350);
  const satellites = Array.from({ length: 16 }, () => {
    const angle = random() * Math.PI * 2, radius = .66 + random() * .27;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, radius: .025 + random() * .085 };
  });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (Math.floor(x / 2) * 2 + 1) / size * 2 - 1, dy = (Math.floor(y / 2) * 2 + 1) / size * 2 - 1;
    const radius = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    const edge = .59 + Math.sin(angle * 5) * .075 + Math.cos(angle * 9 + .6) * .055;
    const inside = radius < edge || satellites.some(dot => Math.hypot(dx - dot.x, dy - dot.y) < dot.radius);
    const offset = (y * size + x) * 4;
    bytes[offset] = bytes[offset + 1] = bytes[offset + 2] = 255; bytes[offset + 3] = inside ? 255 : 0;
  }
  const texture = new THREE.DataTexture(bytes, size, size); texture.name = 'procedural-voxel-blood-mask';
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false; texture.needsUpdate = true;
  return texture;
}
function withInstanceFade<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float instanceFade;\nvarying float effectFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\neffectFade = instanceFade;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float effectFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= effectFade;');
  };
  material.customProgramCacheKey = () => 'violence-instance-fade-v1'; return material;
}

/** Render-only impacts: all particle slots and GPU buffers are allocated once. */
export class ViolenceEffects {
  readonly root = new THREE.Group();
  private options = { ...defaults };
  private disposed = false;
  private lastEventId = -1;
  private particleCursor = 0; private stainCursor = 0; private markCursor = 0; private trailCursor = 0;
  private particles: Particle[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.particles }, () => ({
    active: false, blood: false, casing: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0, spin: 0, color: 0,
  }));
  private stains: Stain[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.stains }, () => ({
    active: false, x: 0, y: 0, z: 0, nx: 0, nz: 0, age: 0, duration: 0, width: 0, depth: 0, angle: 0, pool: false, targetId: '', shade: 1,
  }));
  private marks: Mark[] = Array.from({ length: VIOLENCE_EFFECT_LIMITS.high.marks }, () => ({
    active: false, x: 0, y: 0, z: 0, width: 0, height: 0, length: 0, heading: 0, life: 0, duration: 0, color: 0, flash: false,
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
  private transform = new THREE.Object3D(); private color = new THREE.Color();
  private normal = new THREE.Vector3(); private turn = new THREE.Quaternion();
  private fresh = new THREE.Color(0xa81420); private dry = new THREE.Color(0x48171c);

  constructor(scene: THREE.Scene, private world: WorldDefinition) {
    this.root.name = 'violence-effects';
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: .64, metalness: .08, transparent: true, depthWrite: false,
    })), VIOLENCE_EFFECT_LIMITS.high.particles);
    this.stainMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), withInstanceFade(new THREE.MeshStandardMaterial({
      color: 0xffffff, map: this.texture, roughness: .72, metalness: .02, transparent: true,
      depthWrite: false, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    })), VIOLENCE_EFFECT_LIMITS.high.stains);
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
        else { stain.width *= stain.pool ? .55 : .7; stain.depth *= stain.pool ? .55 : .7; }
      }
      for (let i = 0; i < this.particles.length; i++) if (this.particles[i].blood && i % 4 !== 0) this.particles[i].active = false;
    }
    this.options = { ...options, bloodIntensity };
    const limits = VIOLENCE_EFFECT_LIMITS[this.options.quality];
    for (let i = 0; i < this.particles.length; i++) if (i >= limits.particles || this.options.reducedMotion || this.particles[i].blood && bloodIntensity === 'off') this.particles[i].active = false;
    for (let i = 0; i < this.stains.length; i++) if (i >= limits.stains || bloodIntensity === 'off') this.stains[i].active = false;
    for (let i = 0; i < this.marks.length; i++) if (i >= limits.marks || this.options.reducedFlashes && this.marks[i].flash) this.marks[i].active = false;
    for (let i = 0; i < this.trails.length; i++) if (i >= limits.trails || bloodIntensity !== 'full') this.trails[i].active = false;
    if (bloodIntensity === 'off') this.stainMesh.count = 0;
    if (this.options.reducedMotion) this.particleMesh.count = 0;
  }
  private floorAt(x: number, z: number): number {
    const road = this.world.roads.vertical.some(value => Math.abs(x - value) <= this.world.roads.width / 2)
      || this.world.roads.horizontal.some(value => Math.abs(z - value) <= this.world.roads.width / 2);
    return road ? .091 : .166;
  }
  private addStain(x: number, z: number, size: number, angle: number, shade: number, pool = false, targetId = '', wall?: { y: number; nx: number; nz: number }): void {
    const b = this.world.bounds;
    if (this.options.bloodIntensity === 'off' || x <= b.minX || x >= b.maxX || z <= b.minZ || z >= b.maxZ) return;
    const stain = this.stains[this.stainCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].stains];
    Object.assign(stain, { active: true, x, z, y: wall?.y ?? this.floorAt(x, z), nx: wall?.nx ?? 0, nz: wall?.nz ?? 0,
      age: 0, duration: this.options.quality === 'low' ? 40 : pool ? 100 : 75,
      width: size, depth: size * (pool ? .8 : .54), angle, pool, targetId, shade });
  }
  private addParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: number, blood: boolean, casing = false): void {
    if (this.options.reducedMotion) return;
    const particle = this.particles[this.particleCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].particles];
    Object.assign(particle, { active: true, x, y, z, vx, vy, vz, size, color, blood, casing, life: casing ? 2.3 : blood ? 1.5 : .65, spin: vx + vz * 2 });
  }
  private addMark(x: number, z: number, width: number, length: number, heading: number, duration: number, color: number, flash: boolean, y = 1.18): void {
    if (flash && this.options.reducedFlashes) return;
    const mark = this.marks[this.markCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].marks];
    Object.assign(mark, { active: true, x, y, z, width, height: flash ? .17 : .045, length, heading, life: duration, duration, color, flash });
  }

  /** The closest facade reached by directional spray; never paint through it. */
  private wallAt(x: number, z: number, dx: number, dz: number, range: number): { x: number; z: number; nx: number; nz: number } | null {
    let best = range, hit: { x: number; z: number; nx: number; nz: number } | null = null;
    for (const obstacle of this.world.obstacles) {
      if (obstacle.height < 1.4 || Math.abs(obstacle.x - x) > obstacle.width / 2 + range || Math.abs(obstacle.z - z) > obstacle.depth / 2 + range) continue;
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
      if (!rejected && near > .02 && near < best && far >= 0) {
        best = near; hit = { x: x + dx * near + nx * .018, z: z + dz * near + nz * .018, nx, nz };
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
        this.options.reducedFlashes ? .045 : .065, distance, heading, .095, this.options.reducedFlashes ? 0x9b9675 : 0xf5d8a0, false);
      if (event.key === 'weapon_fired') {
        this.addMark(muzzleX, muzzleZ, shot.weapon === 'scattergun' ? .5 : .3, .6, heading, .055, 0xffd69c, true);
        this.addParticle(shot.fromX, 1.22, shot.fromZ, -uz * (1.7 + random()), 1.7, ux * (1.7 + random()), .095, 0xbb9257, false, true);
      }
      if (shot.hitKind === 'metal' || shot.hitKind === 'concrete') {
        for (let i = 0; i < (this.options.quality === 'low' ? 3 : 7); i++) this.addParticle(shot.toX, .95, shot.toZ,
          -ux * (1 + random() * 2) + (random() - .5) * 2, .5 + random() * 2,
          -uz * (1 + random() * 2) + (random() - .5) * 2, .06 + random() * .07,
          shot.hitKind === 'metal' ? 0xd5b778 : 0x88918b, false);
      }
    }
    const impact = event.impact;
    if (!impact || !finite(event.x ?? NaN, event.z ?? NaN, impact.directionX, impact.directionZ, impact.damage, impact.strength)) return;
    const x = event.x!, z = event.z!, length = Math.hypot(impact.directionX, impact.directionZ);
    const dx = length > .001 ? impact.directionX / length : 0, dz = length > .001 ? impact.directionZ / length : -1;
    if (impact.targetKind === 'world' || impact.targetKind === 'vehicle' || impact.damage <= 0 || this.options.bloodIntensity === 'off') return;
    const full = this.options.bloodIntensity === 'full', severity = clamp(.25 + impact.damage / 100 + impact.strength * .6, .25, 1.75);
    const heading = Math.atan2(dx, dz);
    this.addStain(x + dx * .2, z + dz * .2, (full ? .7 : .4) + severity * (full ? .45 : .2), heading + random() * .6, .85 + random() * .25);
    const count = Math.ceil((full ? this.options.quality === 'high' ? 15 : 7 : 3) * severity);
    for (let i = 0; i < count; i++) {
      const spread = (random() - .5) * (impact.source === 'vehicle' ? 2.4 : 1.5), force = (1.4 + random() * 3) * severity;
      this.addParticle(x, .85 + random() * .6, z, dx * force - dz * spread, .7 + random() * 2.8,
        dz * force + dx * spread, .055 + random() * .1, i % 3 ? 0x941a22 : 0xbd2530, true);
    }
    if (full) {
      for (let i = 0; i < (impact.source === 'vehicle' ? 4 : 2); i++) {
        const travel = .4 + random() * severity * 1.8, side = (random() - .5) * .8;
        this.addStain(x + dx * travel - dz * side, z + dz * travel + dx * side, .25 + random() * .4, heading + random() * .35, .8 + random() * .2);
      }
      const wall = this.wallAt(x, z, dx, dz, 2.5 + severity * 2);
      if (wall) this.addStain(wall.x, wall.z, .6 + severity * .4, random() * Math.PI, .9, false, '', { y: .9 + random() * .5, nx: wall.nx, nz: wall.nz });
      const trail = this.trails.find(item => item.active && item.targetId === impact.targetId)
        ?? this.trails[this.trailCursor++ % VIOLENCE_EFFECT_LIMITS[this.options.quality].trails];
      Object.assign(trail, { active: true, targetId: impact.targetId, x, z, health: -1, remaining: impact.fatal ? 3 : 9, timer: .35, fatal: impact.fatal });
    }
    if (impact.fatal) this.addStain(x, z, full ? 1.6 + severity * .6 : .85, heading + .35, .85, true, impact.targetId);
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
        this.addStain(actor.x, actor.z, trail.fatal ? .5 : .28, Math.atan2(actor.x - trail.x, actor.z - trail.z), .9);
        trail.x = actor.x; trail.z = actor.z; trail.timer = .4;
      }
    }
    let count = 0;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt; if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt - 4.9 * dt * dt; p.vy -= 9.8 * dt;
      const floor = this.floorAt(p.x, p.z);
      if (p.y <= floor) {
        if (p.blood) {
          if (this.options.bloodIntensity === 'full') this.addStain(p.x, p.z, p.size * 2.5, p.spin, .8 + p.size);
          p.active = false; continue;
        }
        p.y = floor + p.size * .3;
        if (p.casing && Math.abs(p.vy) > 1) { p.vy *= -.22; p.vx *= .35; p.vz *= .35; }
        else { p.vy = 0; p.vx = 0; p.vz = 0; }
      }
      // A casing that has settled must stop rotating while its fade finishes.
      p.spin += dt * Math.min(8, Math.hypot(p.vx, p.vy, p.vz));
      if (!this.visible(p.x, p.z, view)) continue;
      this.transform.position.set(p.x, p.y, p.z); this.transform.rotation.set(p.spin, p.spin * .5, p.spin * .73);
      this.transform.scale.set(p.size, p.casing ? p.size * .5 : p.size * 1.3, p.casing ? p.size * 2.1 : p.size);
      this.transform.updateMatrix(); this.particleMesh.setMatrixAt(count, this.transform.matrix);
      this.particleMesh.setColorAt(count, this.color.setHex(p.color)); this.particleFade.setX(count++, Math.min(1, p.life / .25));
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
      const growth = stain.pool ? .35 + .65 * Math.min(1, stain.age / 3) : 1;
      this.transform.position.set(stain.x, stain.y + count % 4 * .0005, stain.z);
      this.normal.set(stain.nx, stain.nx || stain.nz ? 0 : 1, stain.nz).normalize();
      this.transform.quaternion.setFromUnitVectors(FRONT, this.normal);
      this.turn.setFromAxisAngle(FRONT, stain.angle); this.transform.quaternion.multiply(this.turn);
      this.transform.scale.set(stain.width * growth, stain.depth * growth, 1); this.transform.updateMatrix();
      this.stainMesh.setMatrixAt(count, this.transform.matrix);
      this.color.copy(this.fresh).lerp(this.dry, Math.min(1, stain.age / 22)).multiplyScalar(stain.shade);
      this.stainMesh.setColorAt(count, this.color); this.stainFade.setX(count++, Math.min(1, (stain.duration - stain.age) / 8) * .92);
    }
    this.stainMesh.count = count; count = 0;
    for (const mark of this.marks) {
      if (!mark.active) continue;
      mark.life -= dt; if (mark.life <= 0) { mark.active = false; continue; }
      // Long traces can cross the camera even when their midpoint is outside it.
      if (view && (mark.x + mark.length / 2 < view.minX || mark.x - mark.length / 2 > view.maxX
        || mark.z + mark.length / 2 < view.minZ || mark.z - mark.length / 2 > view.maxZ)) continue;
      this.transform.position.set(mark.x, mark.y, mark.z); this.transform.rotation.set(0, mark.heading, 0);
      this.transform.scale.set(mark.width, mark.height, mark.length); this.transform.updateMatrix();
      this.markMesh.setMatrixAt(count, this.transform.matrix); this.markMesh.setColorAt(count, this.color.setHex(mark.color));
      this.markFade.setX(count++, Math.min(1, mark.life / mark.duration * 2));
    }
    this.markMesh.count = count;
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
    this.texture.dispose(); this.root.clear();
  }
}
