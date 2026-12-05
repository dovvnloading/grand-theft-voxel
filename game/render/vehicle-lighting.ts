import * as THREE from 'three';
import type { GameState, Vec2, VehicleState, WorldDefinition } from '../core/types';
import { vehicleLampStrength } from '../core/vehicle-damage';
import { vehicleHeadlightStrength } from './models';
import { BEACON_LENS_INTENSITY } from './vehicle-light-signals';
import { worldCollisionIndex } from '../navigation';

/** Four headlight projectors are shared by the whole fleet, never allocated per vehicle. */
export const VEHICLE_LIGHT_LIMIT = 4;
/** Four warning projectors and two rear pools, with only two additional shadow maps. */
export const VEHICLE_SIGNAL_LIGHT_LIMIT = 6;

export function vehicleIgnition(car: VehicleState): boolean {
  return car.health > 0 && !car.damage?.exploded && (!!car.driver || car.workLights === true || car.siren || car.beacons === true || car.id === 'bellwether-coach');
}

/** A wide low beam with a soft lateral falloff and an upper cutoff, in light space. */
export function createHeadlightCookie(): THREE.DataTexture {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1;
    const edge = 1 - THREE.MathUtils.smoothstep(Math.abs(u), .42, .99);
    // A dipped beam lights the road without painting high walls or roofs white.
    const cutoff = 1 - THREE.MathUtils.smoothstep(v, .02, .18);
    const lower = THREE.MathUtils.smoothstep(v, -.98, -.62);
    const hot = Math.exp(-(u * u * 3.8 + (v + .17) ** 2 * 3.4));
    const value = Math.round(255 * edge * cutoff * lower * (.31 + hot * .69));
    const index = (y * size + x) * 4;
    pixels[index] = pixels[index + 1] = pixels[index + 2] = value; pixels[index + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.name = 'Dipped halogen headlamp distribution';
  texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  return texture;
}

/** Performance mode still stops the projected light at opaque buildings. */
export function headlightClearance(origin: Vec2, dx: number, dz: number, world: WorldDefinition, range = 31): number {
  let nearest = range;
  const endX = origin.x + dx * range, endZ = origin.z + dz * range;
  for (const obstacle of worldCollisionIndex(world).query(Math.min(origin.x, endX), Math.min(origin.z, endZ),
    Math.max(origin.x, endX), Math.max(origin.z, endZ))) {
    if (obstacle.height < .45) continue;
    // Most county buildings are nowhere near these short rays. Avoid slab work for them.
    if (Math.abs(obstacle.x - origin.x) > range + obstacle.width / 2
      || Math.abs(obstacle.z - origin.z) > range + obstacle.depth / 2) continue;
    // Two inline slab tests; no per-obstacle arrays on this per-lamp, per-frame path.
    let near = 0, far = nearest;
    const hx = obstacle.width / 2, hz = obstacle.depth / 2;
    if (Math.abs(dx) < .000001) { if (Math.abs(origin.x - obstacle.x) > hx) continue; }
    else {
      const a = (obstacle.x - hx - origin.x) / dx, b = (obstacle.x + hx - origin.x) / dx;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (Math.abs(dz) < .000001) { if (Math.abs(origin.z - obstacle.z) > hz) continue; }
    else {
      const a = (obstacle.z - hz - origin.z) / dz, b = (obstacle.z + hz - origin.z) / dz;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (near <= far && far >= 0) nearest = Math.min(nearest, Math.max(.2, near + .12));
  }
  return nearest;
}

export class VehicleLighting {
  readonly lights: readonly THREE.SpotLight[];
  readonly signalLights: readonly THREE.SpotLight[];
  private readonly cookie = createHeadlightCookie();
  private readonly signals = new THREE.Group();
  private readonly target = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly previousIds: (string | undefined)[] = [];
  private readonly previousBeaconIds: (string | undefined)[] = [];
  private readonly shadowTimes = new Float64Array(VEHICLE_LIGHT_LIMIT + 2).fill(-Infinity);
  private elapsed = 0;
  private disposed = false;

  constructor(private readonly scene: THREE.Scene, limitedTextureUnits = false) {
    const lights: THREE.SpotLight[] = [];
    for (let i = 0; i < VEHICLE_LIGHT_LIMIT; i++) {
      const light = new THREE.SpotLight(0xffe2b8, 0, 36, .50, .43, 1.45);
      light.name = `Vehicle dipped beam ${i + 1}`;
      light.castShadow = !limitedTextureUnits || i < 2;
      light.map = light.castShadow ? this.cookie : null;
      light.shadow.mapSize.set(i < 2 ? 512 : 256, i < 2 ? 512 : 256);
      light.shadow.camera.near = .12; light.shadow.camera.far = 38;
      light.shadow.bias = -.00025; light.shadow.normalBias = .025;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
      scene.add(light, light.target); lights.push(light);
    }
    this.lights = lights;
    this.signals.name = 'Pooled vehicle warning and rear lighting';
    const signalLights: THREE.SpotLight[] = [];
    for (let i = 0; i < VEHICLE_SIGNAL_LIGHT_LIMIT; i++) {
      const beacon = i < 4;
      const light = new THREE.SpotLight(beacon ? 0xffffff : 0xff3826, 0, beacon ? 30 : 8,
        beacon ? 1.22 : .88, beacon ? .58 : .72, beacon ? 1.6 : 1.5);
      light.name = beacon ? `Emergency surface projector ${i + 1}` : `Rear lamp spill ${i - 3}`;
      // Stable shader/sampler budget. More distant signals use conservative world clearance.
      light.castShadow = i < 2;
      light.shadow.mapSize.set(512, 512);
      light.shadow.camera.near = .16; light.shadow.camera.far = 32;
      light.shadow.bias = -.0003; light.shadow.normalBias = .035;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
      this.signals.add(light, light.target); signalLights.push(light);
    }
    this.signalLights = signalLights;
    scene.add(this.signals);
  }

  update(state: GameState, actors: ReadonlyMap<string, THREE.Group>, focus: Vec2, world: WorldDefinition,
    dt: number, quality: 'high' | 'low', titleMode = false, reducedFlashes = false, reducedMotion = false): void {
    this.elapsed += Math.max(0, dt);
    if (titleMode || state.safehouse?.inside || state.venue || state.lottery?.vacation.trip) { this.clear(); return; }
    const player = state.vehicles.find(car => car.id === state.player.vehicleId && !car.flight && !car.marine
      && vehicleIgnition(car) && actors.get(car.id)?.visible);
    const candidates = state.vehicles.filter(car => car !== player && !car.flight && !car.marine && vehicleIgnition(car) && actors.get(car.id)?.visible
      && Math.hypot(car.x - focus.x, car.z - focus.z) < 54);
    candidates.sort((a, b) => {
      const score = (car: VehicleState) => (car.x - focus.x) ** 2 + (car.z - focus.z) ** 2 - (this.previousIds.includes(car.id) ? 36 : 0);
      return score(a) - score(b);
    });
    const cars = player ? [player, candidates[0]] : candidates.slice(0, 2);
    for (let pair = 0; pair < 2; pair++) {
      const car = cars[pair], model = car ? actors.get(car.id) : undefined;
      const changed = this.previousIds[pair] !== car?.id;
      this.previousIds[pair] = car?.id;
      if (model) model.updateWorldMatrix(true, true);
      for (let lampIndex = 0; lampIndex < 2; lampIndex++) {
        const light = this.lights[pair * 2 + lampIndex];
        light.intensity = 0; light.shadow.needsUpdate = false;
        if (!car || !model || quality === 'low' && pair > 0) continue;
        const single = model.userData.headlightSide === 0;
        if (single && lampIndex === 1) continue;
        const lens = model.getObjectByName(lampIndex === 0 ? 'headlight' : 'headlight-right');
        if (!lens) continue;
        const side = single ? 0 : lampIndex === 0 ? -1 : 1;
        const strength = vehicleHeadlightStrength(car, side);
        if (strength < .01) continue;
        lens.getWorldPosition(this.origin); lens.getWorldQuaternion(this.rotation);
        this.target.set(0, 0, -.13).applyQuaternion(this.rotation); this.origin.add(this.target);
        light.position.copy(this.origin);
        const heading = -model.rotation.y, dx = Math.sin(heading), dz = -Math.cos(heading);
        this.target.set(0, -.58, -23).applyQuaternion(this.rotation).add(this.origin);
        // Real lens orientation follows pitch and suspension, including a damaged lamp housing.
        light.target.position.copy(this.target);
        light.distance = quality === 'low' || !light.castShadow ? headlightClearance(this.origin, dx, dz, world, 36) : 36;
        const distance = Math.hypot(car.x - focus.x, car.z - focus.z);
        const fade = car === player ? 1 : 1 - THREE.MathUtils.smoothstep(distance, 32, 54);
        light.intensity = strength * fade * (single ? 265 : 225);
        this.refreshShadow(light, pair * 2 + lampIndex, pair === 0 ? 30 : 15, quality, changed);
      }
      this.updateRearLight(pair, car, model, focus, world, quality);
    }
    this.updateBeacons(state, actors, focus, world, quality, reducedFlashes, reducedMotion);
  }

  private refreshShadow(light: THREE.SpotLight, slot: number, rate: number, quality: 'high' | 'low', changed: boolean): void {
    light.shadow.needsUpdate = quality === 'high' && light.castShadow && light.intensity > .01
      && (changed || !light.shadow.map || this.elapsed - this.shadowTimes[slot] >= 1 / rate);
    if (light.shadow.needsUpdate) this.shadowTimes[slot] = this.elapsed;
  }

  /** Clip the center and shoulders of non-shadowed beams against nearby world obstacles. */
  private signalClearance(origin: Vec2, dx: number, dz: number, world: WorldDefinition, range: number, spread: number): number {
    const c = Math.cos(spread), s = Math.sin(spread);
    return Math.min(headlightClearance(origin, dx, dz, world, range),
      headlightClearance(origin, dx * c - dz * s, dz * c + dx * s, world, range),
      headlightClearance(origin, dx * c + dz * s, dz * c - dx * s, world, range));
  }

  private updateRearLight(pair: number, car: VehicleState | undefined, model: THREE.Group | undefined,
    focus: Vec2, world: WorldDefinition, quality: 'high' | 'low'): void {
    const light = this.signalLights[4 + pair]; light.intensity = 0;
    if (!car || !model || quality === 'low' && pair > 0) return;
    const anchor = model.userData.rearLampPosition as THREE.Vector3 | undefined;
    const chassis = model.getObjectByName('sprung-chassis');
    if (!anchor || !chassis) return;
    const single = model.userData.headlightSide === 0;
    const left = vehicleLampStrength(car.damage, false, single ? 0 : -1);
    const right = vehicleLampStrength(car.damage, false, single ? 0 : 1);
    const strength = (left + right) * .5;
    if (strength <= .01) return;
    this.origin.copy(anchor);
    this.origin.x += single ? 0 : (right - left) * (model.userData.width as number) * .25;
    this.origin.z -= (car.damage?.rear ?? 0) * Math.min(.4, (model.userData.length as number) * .09);
    chassis.localToWorld(this.origin); chassis.getWorldQuaternion(this.rotation);
    light.position.copy(this.origin);
    this.target.set(0, -.85, 5.5).applyQuaternion(this.rotation).add(this.origin);
    light.target.position.copy(this.target);
    this.direction.set(0, 0, 1).applyQuaternion(this.rotation); this.direction.y = 0; this.direction.normalize();
    light.distance = this.signalClearance(this.origin, this.direction.x, this.direction.z, world, car.brakeLight ? 8 : 5.5, .65);
    const fade = 1 - THREE.MathUtils.smoothstep(Math.hypot(car.x - focus.x, car.z - focus.z), 22, 43);
    light.intensity = strength * fade * (car.brakeLight ? 62 : 15);
  }

  private updateBeacons(state: GameState, actors: ReadonlyMap<string, THREE.Group>, focus: Vec2,
    world: WorldDefinition, quality: 'high' | 'low', reducedFlashes: boolean, reducedMotion: boolean): void {
    const candidates = state.vehicles.filter(car => !car.flight && (car.siren || car.beacons) && vehicleIgnition(car)
      && actors.get(car.id)?.visible && Math.hypot(car.x - focus.x, car.z - focus.z) < 58);
    const score = (car: VehicleState) => (car.x - focus.x) ** 2 + (car.z - focus.z) ** 2
      - (this.previousBeaconIds.includes(car.id) ? 64 : 0) - (car.id === state.player.vehicleId ? 100 : 0);
    candidates.sort((a, b) => score(a) - score(b));
    for (let pair = 0; pair < 2; pair++) {
      const car = quality === 'low' && pair > 0 ? undefined : candidates[pair];
      const model = car ? actors.get(car.id) : undefined;
      const changed = this.previousBeaconIds[pair] !== car?.id;
      this.previousBeaconIds[pair] = car?.id;
      if (model) model.updateWorldMatrix(true, true);
      for (let sideIndex = 0; sideIndex < 2; sideIndex++) {
        const light = this.signalLights[pair * 2 + sideIndex];
        light.intensity = 0; light.shadow.needsUpdate = false;
        if (!car || !model) continue;
        const side = sideIndex === 0 ? -1 : 1;
        const name = car.marine ? sideIndex === 0 ? 'watercraft-red-light' : 'watercraft-blue-light'
          : sideIndex === 0 ? 'siren-red' : 'siren-blue';
        const lens = (model.getObjectByName(name) ?? (sideIndex === 0 ? model.getObjectByName('watercraft-amber-light') : undefined)) as
          THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
        if (!lens?.material?.isMeshStandardMaterial) continue;
        // Use the visible lens after posing, rather than a second clock or a differently phased flash.
        const power = Math.min(1, lens.material.emissiveIntensity / BEACON_LENS_INTENSITY) * (reducedFlashes ? .47 : 1);
        if (power < .005) continue;
        lens.getWorldPosition(this.origin); lens.getWorldQuaternion(this.rotation);
        this.origin.y += .12; light.position.copy(this.origin); light.color.copy(lens.material.emissive);
        const sweep = reducedMotion || reducedFlashes ? 0 : Math.sin(this.elapsed * 2.2) * .62;
        const heading = side * Math.PI / 2 + sweep;
        this.direction.set(Math.sin(heading), -.27, -Math.cos(heading)).applyQuaternion(this.rotation);
        light.target.position.copy(this.origin).addScaledVector(this.direction, 12);
        this.direction.y = 0; this.direction.normalize();
        const range = quality === 'low' ? 24 : 30;
        light.distance = light.castShadow && quality === 'high' ? range
          : this.signalClearance(this.origin, this.direction.x, this.direction.z, world, range, .9);
        const fade = 1 - THREE.MathUtils.smoothstep(Math.hypot(car.x - focus.x, car.z - focus.z), 28, 58);
        light.intensity = power * fade * (quality === 'low' ? 165 : 220);
        if (light.castShadow) this.refreshShadow(light, VEHICLE_LIGHT_LIMIT + sideIndex, 24, quality, changed);
      }
    }
  }

  clear(): void {
    this.previousIds.length = 0; this.previousBeaconIds.length = 0;
    this.shadowTimes.fill(-Infinity);
    for (const light of [...this.lights, ...this.signalLights]) { light.intensity = 0; light.shadow.needsUpdate = false; }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const light of this.lights) { this.scene.remove(light, light.target); light.dispose(); }
    for (const light of this.signalLights) light.dispose();
    this.scene.remove(this.signals); this.signals.clear();
    this.cookie.dispose();
  }
}
