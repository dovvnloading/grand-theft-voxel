import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { VehicleSnapshot } from '../core/types';
import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleAppearanceSeed } from '../vehicle-paint';
import { createVehicleMesh, disposeModel, poseGaragedVehicle, setVehicleRiderVisible } from './models';
import { applyVehicleWorkshop } from './vehicle-workshop';

/** A stationary inspection bay. It renders only after a change or a deliberate turn. */
export class WorkshopStudio {
  private renderer?: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-4, 4, 3, -3, .05, 100);
  private readonly turntable = new THREE.Group();
  private readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .24 }));
  private readonly key = new THREE.DirectionalLight(0xffedcf, 3.2);
  private environment?: THREE.WebGLRenderTarget;
  private observer?: ResizeObserver;
  private readonly abort = new AbortController();
  private model?: THREE.Group;
  private modelKey = '';
  private identity = '';
  private yaw = -.2;
  private height = 1.5;
  private radius = 2.6;
  private pointer: { id: number; x: number } | null = null;
  private disposed = false;
  private frame = 0;
  private width = 0;
  private canvasHeight = 0;

  constructor(private readonly host: HTMLElement, private readonly unavailable: () => void) {
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setClearColor(0, 0);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(this.renderer);
      try { this.environment = pmrem.fromScene(room, .035); }
      finally { room.dispose(); pmrem.dispose(); }
      this.scene.environment = this.environment.texture;
      this.scene.environmentIntensity = .6;
      this.key.position.set(-5, 9, -5);
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(1024, 1024);
      Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: .1, far: 30 });
      this.key.shadow.normalBias = .02;
      this.key.shadow.bias = -.0002;
      this.key.shadow.radius = 4;
      const rim = new THREE.DirectionalLight(0xd8e9ec, 2.3); rim.position.set(4, 5, 6);
      const fill = new THREE.DirectionalLight(0xfff6e4, .65); fill.position.set(6, 3, -6);
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.position.y = -.025;
      this.floor.receiveShadow = true;
      this.scene.add(this.turntable, this.floor, this.key, rim, fill, new THREE.HemisphereLight(0xf4eee0, 0x68645a, .75));
      const canvas = this.renderer.domElement;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.touchAction = 'pan-y';
      host.append(canvas);
      const options = { signal: this.abort.signal };
      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary || this.pointer) return;
        this.pointer = { id: event.pointerId, x: event.clientX };
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('workshop-turning');
      }, options);
      canvas.addEventListener('pointermove', event => {
        if (!this.pointer || this.pointer.id !== event.pointerId) return;
        this.yaw += (event.clientX - this.pointer.x) * .011;
        this.pointer.x = event.clientX;
        this.requestRender();
      }, options);
      const release = () => { this.pointer = null; canvas.classList.remove('workshop-turning'); };
      canvas.addEventListener('pointerup', release, options);
      canvas.addEventListener('pointercancel', release, options);
      canvas.addEventListener('lostpointercapture', release, options);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.fail(); }, options);
      this.observer = new ResizeObserver(() => this.requestRender());
      this.observer.observe(host);
    } catch (error) { this.dispose(); throw error; }
  }

  show(car: VehicleSnapshot): void {
    if (this.disposed) return;
    const key = JSON.stringify([car.id, car.kind, car.modelId, car.color, car.health, car.damage, car.workshop]);
    if (key === this.modelKey) return;
    this.disposeVehicle();
    this.model = createVehicleMesh(car.kind, car.color, car.modelId, undefined, undefined,
      vehicleAppearanceSeed(car), !!car.workshop && car.workshop.paint !== 'original');
    applyVehicleWorkshop(this.model, car);
    poseGaragedVehicle(this.model, car.health, car.damage);
    setVehicleRiderVisible(this.model, false);
    this.model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(this.model), size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    this.height = Math.max(.8, size.y);
    this.radius = Math.max(1.2, Math.hypot(size.x, size.z) / 2);
    this.model.position.add(new THREE.Vector3(-center.x, -bounds.min.y, -center.z));
    this.turntable.add(this.model);
    this.modelKey = key;
    if (car.id !== this.identity) { this.yaw = -.2; this.identity = car.id; }
    this.host.setAttribute('aria-label', `${resolveVehicleModel(car).name}, showing the selected finish, fitted parts and current damage. Drag to rotate, or use the view buttons.`);
    this.requestRender();
  }

  rotate(delta: number): void {
    if (!Number.isFinite(delta)) return;
    this.yaw += delta; this.requestRender();
  }

  view(side: 'front' | 'rear' | 'side'): void {
    if (!['front', 'rear', 'side'].includes(side)) return;
    this.yaw = -Math.atan2(5, 7) + (side === 'rear' ? Math.PI : side === 'side' ? Math.PI / 2 : 0);
    this.requestRender();
  }

  private requestRender(): void {
    if (this.disposed || this.frame) return;
    this.frame = window.requestAnimationFrame(() => { this.frame = 0; this.render(); });
  }

  private render(): void {
    if (this.disposed || !this.renderer || !this.model || this.host.closest('[hidden]')) return;
    const width = this.host.clientWidth, height = this.host.clientHeight;
    if (!width || !height) return;
    try {
      if (width !== this.width || height !== this.canvasHeight) {
        this.width = width; this.canvasHeight = height;
        this.renderer.setSize(width, height, false);
      }
      const aspect = width / height;
      this.turntable.rotation.y = this.yaw;
      const middle = this.height * .4;
      this.camera.position.set(5, middle + 4.1, -7);
      this.camera.lookAt(0, middle, 0);
      const span = Math.max(this.height * 1.4 + this.radius * .8, this.radius * 2.35 / aspect, 2.7);
      this.camera.left = -span * aspect / 2; this.camera.right = -this.camera.left;
      this.camera.top = span / 2; this.camera.bottom = -span / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
    } catch { this.fail(); }
  }

  private fail(): void {
    if (this.disposed) return;
    this.dispose(); this.unavailable();
  }

  private disposeVehicle(): void {
    if (this.model) disposeModel(this.model);
    this.model = undefined; this.modelKey = '';
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.frame); this.frame = 0;
    this.abort.abort(); this.observer?.disconnect(); this.disposeVehicle();
    this.floor.geometry.dispose(); this.floor.material.dispose();
    this.environment?.dispose(); this.key.shadow.dispose();
    this.renderer?.dispose(); this.renderer?.forceContextLoss(); this.renderer?.domElement.remove();
    this.renderer = undefined;
  }
}
