import * as THREE from 'three';
import type { GameState, Vec2, VehicleState, WorldDefinition } from '../core/types';
import { vehicleHeadlightStrength } from './models';

/** Four real projectors are shared by the whole fleet, never allocated per vehicle. */
export const VEHICLE_LIGHT_LIMIT = 4;

export function vehicleIgnition(car: VehicleState): boolean {
  return car.health > 0 && !car.damage?.exploded && (!!car.driver || car.workLights === true || car.role === 'police' && car.siren || car.id === 'bellwether-coach');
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
  for (const obstacle of world.obstacles) {
    if (obstacle.height < .45) continue;
    let near = 0, far = nearest;
    for (const [position, direction, center, extent] of [
      [origin.x, dx, obstacle.x, obstacle.width / 2],
      [origin.z, dz, obstacle.z, obstacle.depth / 2],
    ]) {
      if (Math.abs(direction) < .000001) {
        if (Math.abs(position - center) > extent) { near = Infinity; break; }
      } else {
        const a = (center - extent - position) / direction, b = (center + extent - position) / direction;
        near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
      }
    }
    if (near <= far && far >= 0) nearest = Math.min(nearest, Math.max(.2, near + .12));
  }
  return nearest;
}

export class VehicleLighting {
  readonly lights: readonly THREE.SpotLight[];
  private readonly cookie = createHeadlightCookie();
  private readonly target = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly previousIds: (string | undefined)[] = [];
  private shadowClock = 0;
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {
    const lights: THREE.SpotLight[] = [];
    for (let i = 0; i < VEHICLE_LIGHT_LIMIT; i++) {
      const light = new THREE.SpotLight(0xffe2ae, 0, 32, .46, .34, 1.45);
      light.name = `Vehicle dipped beam ${i + 1}`;
      light.castShadow = true; light.map = this.cookie;
      light.shadow.mapSize.set(i < 2 ? 512 : 256, i < 2 ? 512 : 256);
      light.shadow.camera.near = .12; light.shadow.camera.far = 34;
      light.shadow.bias = -.00025; light.shadow.normalBias = .025;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
      scene.add(light, light.target); lights.push(light);
    }
    this.lights = lights;
  }

  update(state: GameState, actors: ReadonlyMap<string, THREE.Group>, focus: Vec2, world: WorldDefinition,
    dt: number, quality: 'high' | 'low', titleMode = false): void {
    this.shadowClock += Math.max(0, dt);
    const player = state.vehicles.find(car => car.id === state.player.vehicleId && !car.flight && !car.marine && vehicleIgnition(car));
    const candidates = state.vehicles.filter(car => car !== player && !car.flight && !car.marine && vehicleIgnition(car) && actors.get(car.id)?.visible
      && Math.hypot(car.x - focus.x, car.z - focus.z) < 49);
    candidates.sort((a, b) => {
      const score = (car: VehicleState) => (car.x - focus.x) ** 2 + (car.z - focus.z) ** 2 - (this.previousIds.includes(car.id) ? 36 : 0);
      return score(a) - score(b);
    });
    const cars = player ? [player, candidates[0]] : candidates.slice(0, 2);
    const refreshShadows = this.shadowClock >= 1 / 30;
    if (refreshShadows) this.shadowClock %= 1 / 30;
    for (let pair = 0; pair < 2; pair++) {
      const car = titleMode ? undefined : cars[pair], model = car ? actors.get(car.id) : undefined;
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
        this.target.set(0, -.45, -20).applyQuaternion(this.rotation).add(this.origin);
        // Real lens orientation follows pitch and suspension, including a damaged lamp housing.
        light.target.position.copy(this.target);
        light.distance = quality === 'low' ? headlightClearance(this.origin, dx, dz, world) : 32;
        const distance = Math.hypot(car.x - focus.x, car.z - focus.z);
        const fade = car === player ? 1 : 1 - THREE.MathUtils.smoothstep(distance, 29, 49);
        light.intensity = strength * fade * (single ? 235 : 195);
        light.shadow.needsUpdate = quality === 'high' && (refreshShadows || changed || !light.shadow.map);
      }
    }
  }

  clear(): void {
    this.previousIds.length = 0;
    for (const light of this.lights) { light.intensity = 0; light.shadow.needsUpdate = false; }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const light of this.lights) { this.scene.remove(light, light.target); light.dispose(); }
    this.cookie.dispose();
  }
}
