import * as THREE from 'three';
import type { VehicleSnapshot } from '../core/types';
import { vehicleAppearanceSeed } from '../vehicle-paint';
import { createVehicleMesh, disposeModel, poseGaragedVehicle, setVehicleRiderVisible } from './models';
import { applyVehicleWorkshop } from './vehicle-workshop';

/** The Evening Register's photo desk. Each advertised car is photographed as it stands at the kerb,
 * from the same mesh, paint and trim the street draws, then screened to a newsprint halftone.
 * One small WebGL context exists only while the paper is open. */
const WIDTH = 300, HEIGHT = 184, SUPERSAMPLE = 2, CELL = 5.2, ANGLE = Math.PI / 4;
const PAPER = '#e9e6df', INK = 'rgb(27 25 23)';
const LIMIT = 24;

export class RegisterDarkroom {
  private renderer?: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, WIDTH / HEIGHT, .1, 120);
  private readonly ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: .95 }));
  private readonly kerb = new THREE.Mesh(new THREE.BoxGeometry(.6, .16, 40), new THREE.MeshStandardMaterial({ color: 0xb7b4ad, roughness: .9 }));
  private readonly wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ color: 0xa9a59d, roughness: 1 }));
  private readonly key = new THREE.DirectionalLight(0xffffff, 2.9);
  private readonly prints = new Map<string, string>();
  private sample?: HTMLCanvasElement;
  private failed = false;
  private failures = 0;
  private lost = false;

  constructor() {
    this.scene.background = new THREE.Color(0xbdb9b1);
    this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true;
    this.kerb.receiveShadow = true;
    this.wall.position.set(9, 7, 0); this.wall.rotation.y = -Math.PI / 2;
    this.key.position.set(-6, 11, -4); this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 40 });
    this.key.shadow.bias = -.0004; this.key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight(0xffffff, .9); fill.position.set(7, 4, -6);
    this.scene.add(this.ground, this.kerb, this.wall, this.key, fill, new THREE.HemisphereLight(0xf1efea, 0x5d5a55, 1.05));
  }

  private printKey(car: VehicleSnapshot): string {
    const d = car.damage, w = car.workshop;
    return JSON.stringify([car.id, car.modelId, car.color, w?.paint, w?.body, w?.appearanceSeed, Math.round(car.health / 4),
      d && [d.front, d.rear, d.left, d.right].map(value => Math.round(value * 10)), d?.exploded]);
  }
  /** A print already developed: undefined when the car has not been photographed yet. */
  peek(car: VehicleSnapshot): string | null | undefined {
    if (this.failed) return null;
    const key = this.printKey(car), cached = this.prints.get(key);
    if (cached) { this.prints.delete(key); this.prints.set(key, cached); }
    return cached;
  }
  /** A data URL for the car's halftone print, or null when photographs are unavailable. */
  photo(car: VehicleSnapshot): string | null {
    const key = this.printKey(car);
    const cached = this.prints.get(key);
    if (cached) { this.prints.delete(key); this.prints.set(key, cached); return cached; }
    if (this.failed) return null;
    try {
      const print = this.develop(car);
      this.prints.set(key, print);
      while (this.prints.size > LIMIT) this.prints.delete(this.prints.keys().next().value!);
      return print;
    } catch {
      // A lost or failed context gets one fresh retry; a second failure rests until the paper reopens.
      this.drop();
      if (++this.failures >= 2) this.failed = true;
      return null;
    }
  }

  private setup(): THREE.WebGLRenderer {
    if (this.renderer && !this.lost) return this.renderer;
    this.drop(); this.lost = false;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.setSize(WIDTH * SUPERSAMPLE, HEIGHT * SUPERSAMPLE, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); if (this.renderer?.domElement === canvas) this.lost = true; });
    this.renderer = renderer;
    return renderer;
  }

  private develop(car: VehicleSnapshot): string {
    const renderer = this.setup();
    const model = createVehicleMesh(car.kind, car.color, car.modelId, undefined, undefined, vehicleAppearanceSeed(car),
      !!car.workshop && car.workshop.paint !== 'original');
    try {
      applyVehicleWorkshop(model, car);
      poseGaragedVehicle(model, car.health, car.damage);
      setVehicleRiderVisible(model, false);
      model.traverse(child => { if ((child as THREE.Mesh).isMesh) child.castShadow = true; });
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -bounds.min.y, -center.z);
      // Parked against the kerb on its passenger side, as the seller left it.
      this.kerb.position.set(size.x / 2 + .62, .08, 0);
      this.scene.add(model);
      // A seller's three-quarter shot from the pavement: front corner, a little above eye level.
      const reach = Math.max(size.z, size.x * 1.6, 3.2);
      const aim = new THREE.Vector3(0, size.y * .42, size.z * .04);
      this.camera.position.set(-reach * 1.18, size.y * .62 + 1.25, -reach * 1.32);
      this.camera.lookAt(aim);
      this.camera.updateProjectionMatrix();
      renderer.render(this.scene, this.camera);
      if (this.lost || renderer.getContext().isContextLost()) throw new Error('The darkroom lost its GPU context.');
      return this.screen(renderer.domElement);
    } finally {
      this.scene.remove(model);
      disposeModel(model);
    }
  }

  /** Newsprint: a 45° dot screen whose dot area follows the photograph's darkness. */
  private screen(source: HTMLCanvasElement): string {
    const columns = Math.ceil(WIDTH * SUPERSAMPLE / CELL) + 2, rows = Math.ceil(HEIGHT * SUPERSAMPLE / CELL) + 2;
    this.sample ??= document.createElement('canvas');
    const sample = this.sample; sample.width = WIDTH; sample.height = HEIGHT;
    const reader = sample.getContext('2d', { willReadFrequently: true })!;
    reader.imageSmoothingEnabled = true; reader.imageSmoothingQuality = 'high';
    reader.drawImage(source, 0, 0, WIDTH, HEIGHT);
    const pixels = reader.getImageData(0, 0, WIDTH, HEIGHT).data;
    const out = document.createElement('canvas'); out.width = WIDTH * SUPERSAMPLE; out.height = HEIGHT * SUPERSAMPLE;
    const ink = out.getContext('2d')!;
    ink.fillStyle = PAPER; ink.fillRect(0, 0, out.width, out.height);
    ink.fillStyle = INK;
    const sin = Math.sin(ANGLE), cos = Math.cos(ANGLE), cx = out.width / 2, cy = out.height / 2;
    const span = Math.hypot(columns, rows);
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) {
      const u = i * CELL, v = j * CELL;
      const x = cx + u * cos - v * sin, y = cy + u * sin + v * cos;
      if (x < -CELL || y < -CELL || x > out.width + CELL || y > out.height + CELL) continue;
      const sx = Math.min(WIDTH - 1, Math.max(0, Math.round(x / SUPERSAMPLE))), sy = Math.min(HEIGHT - 1, Math.max(0, Math.round(y / SUPERSAMPLE)));
      const index = (sy * WIDTH + sx) * 4;
      const light = (pixels[index] * .299 + pixels[index + 1] * .587 + pixels[index + 2] * .114) / 255;
      // A press curve: open highlights, solid shadows.
      const dark = Math.min(1, Math.max(0, (1 - light - .06) * 1.22));
      if (dark < .03) continue;
      const radius = CELL * .7 * Math.sqrt(dark);
      ink.beginPath(); ink.arc(x, y, radius, 0, Math.PI * 2); ink.fill();
    }
    return out.toDataURL('image/png');
  }

  private drop(): void {
    this.renderer?.dispose(); this.renderer?.forceContextLoss(); this.renderer = undefined;
    this.key.shadow.dispose();
  }
  /** Frees the GPU context when the paper closes. Printed photographs stay cached, and the next
   * visit tries the darkroom afresh after a lost context. */
  release(): void { this.drop(); this.failed = false; this.failures = 0; }
  dispose(): void {
    this.release(); this.prints.clear();
    this.ground.geometry.dispose(); (this.ground.material as THREE.Material).dispose();
    this.kerb.geometry.dispose(); (this.kerb.material as THREE.Material).dispose();
    this.wall.geometry.dispose(); (this.wall.material as THREE.Material).dispose();
  }
}
