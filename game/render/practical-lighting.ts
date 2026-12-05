import * as THREE from 'three';
import type { Vec2 } from '../core/types';
import type { CityLamp } from './district-irradiance';

export interface PracticalLamp extends CityLamp {
  /** A wall or canopy lamp may throw its light out toward the pavement. */
  target?: Readonly<{ x: number; y: number; z: number }>;
}

interface Fixture { readonly source: PracticalLamp; readonly owner: THREE.Object3D }
const registries = new WeakMap<THREE.Scene, Map<THREE.Object3D, readonly Fixture[]>>();

/** Register authored fixtures once; streamed districts remove them with their geometry. */
export function registerPracticalLights(scene: THREE.Scene, owner: THREE.Object3D, sources: readonly PracticalLamp[]): void {
  let registry = registries.get(scene);
  if (!registry) { registry = new Map(); registries.set(scene, registry); }
  registry.set(owner, sources.map(source => ({ source, owner })));
}

export function unregisterPracticalLights(scene: THREE.Scene, owner: THREE.Object3D): void {
  registries.get(scene)?.delete(owner);
}

interface Slot { light: THREE.SpotLight; fixture?: Fixture; gain: number }
const LIMIT = 2;

/** A fixed pool adds direct/specular light and moving shadows to the baked diffuse field. */
export class PracticalLighting {
  readonly lights: readonly THREE.SpotLight[];
  private readonly slots: Slot[];
  private readonly candidates: { fixture: Fixture; score: number }[] = [];
  private readonly wanted = new Set<Fixture>();
  private shadowClock = 0;
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {
    this.slots = Array.from({ length: LIMIT }, (_, index) => {
      const light = new THREE.SpotLight(0xffd096, 0, 28, 1.12, .66, 2);
      light.name = `Nearby practical light ${index + 1}`;
      // Keep the shader's light/shadow layout stable when sources or quality change.
      light.castShadow = true;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
      light.shadow.mapSize.set(512, 512);
      light.shadow.camera.near = .15;
      light.shadow.bias = -.0003; light.shadow.normalBias = .035;
      scene.add(light, light.target);
      return { light, gain: 0 };
    });
    this.lights = this.slots.map(slot => slot.light);
  }

  private present(owner: THREE.Object3D): boolean {
    for (let node: THREE.Object3D | null = owner; node; node = node.parent) {
      if (!node.visible) return false;
      if (node === this.scene) return true;
    }
    return false;
  }

  update(focus: Vec2, dt: number, quality: 'high' | 'low', hidden = false, powerAt?: (x: number, z: number) => number): void {
    if (hidden) { this.clear(); return; }
    this.candidates.length = 0;
    for (const [owner, fixtures] of registries.get(this.scene) ?? []) {
      if (!this.present(owner)) continue;
      for (const fixture of fixtures) {
        const lamp = fixture.source;
        const distance2 = (lamp.x - focus.x) ** 2 + (lamp.z - focus.z) ** 2;
        if (distance2 > 48 * 48 || lamp.strength <= 0) continue;
        if (powerAt && powerAt(lamp.x, lamp.z) < .01) continue;
        const retained = this.slots.some(slot => slot.fixture === fixture);
        const score = distance2 / Math.max(.6, Math.sqrt(lamp.strength / .19)) - (retained ? 45 : 0);
        this.candidates.push({ fixture, score });
      }
    }
    this.candidates.sort((a, b) => a.score - b.score);
    this.wanted.clear();
    for (let i = 0; i < Math.min(LIMIT, this.candidates.length); i++) this.wanted.add(this.candidates[i].fixture);
    this.shadowClock += Math.max(0, dt);
    const refresh = this.shadowClock >= 1 / 20;
    if (refresh) this.shadowClock %= 1 / 20;
    const blend = 1 - Math.exp(-Math.min(.1, Math.max(0, dt)) * 14);

    for (const slot of this.slots) {
      const light = slot.light;
      light.shadow.needsUpdate = false;
      if (slot.fixture && !this.present(slot.fixture.owner)) { slot.fixture = undefined; slot.gain = 0; }
      const keep = !!slot.fixture && this.wanted.has(slot.fixture);
      slot.gain = THREE.MathUtils.lerp(slot.gain, keep ? 1 : 0, blend);
      let changed = false;
      if (slot.gain < .025 && !keep) {
        slot.fixture = undefined; slot.gain = 0;
        const next = this.candidates.find(candidate => this.wanted.has(candidate.fixture)
          && !this.slots.some(other => other.fixture === candidate.fixture));
        if (next) { slot.fixture = next.fixture; changed = true; }
      }
      light.intensity = 0;
      const lamp = slot.fixture?.source;
      if (!lamp) continue;
      light.position.set(lamp.x, lamp.height, lamp.z);
      const target = lamp.target;
      light.target.position.set(target?.x ?? lamp.x, target?.y ?? .05, target?.z ?? lamp.z);
      light.color.setHex(lamp.color);
      light.distance = Math.min(32, Math.max(16, lamp.size * .95, lamp.height + 9));
      light.angle = THREE.MathUtils.clamp(Math.atan(lamp.size * .64 / Math.max(2, lamp.height)), .85, 1.24);
      const distance = Math.hypot(lamp.x - focus.x, lamp.z - focus.z);
      const fade = 1 - THREE.MathUtils.smoothstep(distance, 30, 48);
      light.intensity = Math.min(260, lamp.strength * 760) * slot.gain * fade * (powerAt?.(lamp.x, lamp.z) ?? 1);
      light.shadow.needsUpdate = quality === 'high' && (changed || !light.shadow.map || refresh && light.intensity > .1);
    }
  }

  clear(): void {
    for (const slot of this.slots) {
      slot.fixture = undefined; slot.gain = 0;
      slot.light.intensity = 0; slot.light.shadow.needsUpdate = false;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const { light } of this.slots) { this.scene.remove(light, light.target); light.dispose(); }
  }
}
