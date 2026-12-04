import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { WeaponId as StreetWeaponId } from '../arsenal';
import type { EquipmentId } from '../weapon-catalog';
import type { StoreProduct } from '../weapon-store-stock';
import { createCharacterWeapon, disposeModel } from './models';
import { createWeaponModel, disposeWeaponModel } from './weapon-models';

/** The counter uses the exact carried models. It renders only when inspected or resized. */
export class StoreStudio {
  private renderer?: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-3, 3, 2, -2, .01, 80);
  private readonly turntable = new THREE.Group();
  private readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(45, 45), new THREE.ShadowMaterial({ opacity: .3 }));
  private readonly key = new THREE.DirectionalLight(0xffe4bd, 3.4);
  private environment?: THREE.WebGLRenderTarget;
  private readonly abort = new AbortController();
  private observer?: ResizeObserver;
  private readonly size = new THREE.Vector3();
  private readonly viewRotation = new THREE.Matrix4();
  private model?: THREE.Group;
  private product?: StoreProduct;
  private yaw = -.12;
  private pitch = .02;
  private pointer: { id: number; x: number; y: number } | null = null;
  private disposed = false;
  private frame = 0;

  constructor(private readonly host: HTMLElement, private readonly unavailable: () => void = () => {}) {
    try {
      this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setClearColor(0, 0);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
      const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(this.renderer);
      try { this.environment = pmrem.fromScene(room, .04); }
      finally { room.dispose(); pmrem.dispose(); }
      this.scene.environment = this.environment.texture;
      this.scene.environmentIntensity = .76;
      this.key.position.set(-3, 6, 5);
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(1024, 1024);
      Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
      this.key.shadow.normalBias = .016;
      this.key.shadow.bias = -.0001;
      this.key.shadow.radius = 4;
      const rim = new THREE.DirectionalLight(0xc7d9ed, 2.6); rim.position.set(4, 3, -5);
      const fill = new THREE.DirectionalLight(0xf3cfa5, .7); fill.position.set(4, 1, 6);
      this.scene.add(this.turntable, this.key, rim, fill, new THREE.HemisphereLight(0xf1eee7, 0x464137, .75));
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.receiveShadow = true;
      this.scene.add(this.floor);
      const canvas = this.renderer.domElement;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.touchAction = 'pan-y';
      host.append(canvas);
      const options = { signal: this.abort.signal };
      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary || this.pointer) return;
        this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('store-inspecting');
      }, options);
      canvas.addEventListener('pointermove', event => {
        const previous = this.pointer;
        if (!previous || previous.id !== event.pointerId) return;
        this.yaw += (event.clientX - previous.x) * .009;
        this.pitch = THREE.MathUtils.clamp(this.pitch + (event.clientY - previous.y) * .006, -.55, .65);
        previous.x = event.clientX; previous.y = event.clientY;
        this.requestRender();
      }, options);
      const release = () => { this.pointer = null; canvas.classList.remove('store-inspecting'); };
      canvas.addEventListener('lostpointercapture', release, options);
      canvas.addEventListener('pointerup', release, options);
      canvas.addEventListener('pointercancel', release, options);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.fail(); }, options);
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(host);
    } catch (error) {
      // A failed environment map or observer must not leave another WebGL
      // context, canvas or GPU allocation behind on every visit.
      this.dispose();
      throw error;
    }
  }

  show(product: StoreProduct): void {
    if (this.disposed) return;
    if (this.product?.id !== product.id) {
      this.disposeProduct();
      const model = product.kind === 'street' ? createWeaponModel(product.weaponId as StreetWeaponId)
        : createCharacterWeapon(product.weaponId as EquipmentId);
      this.model = model;
      this.product = product;
      // Carried catalog equipment points down -Z; the counter presents its broad side.
      if (product.kind === 'catalog') model.rotation.y = -Math.PI / 2;
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model), center = bounds.getCenter(new THREE.Vector3());
      bounds.getSize(this.size);
      model.position.sub(center);
      this.turntable.add(model);
      this.yaw = -.12; this.pitch = .02;
      this.host.setAttribute('aria-label', `${product.name} product model. Drag to rotate, or use the rotate buttons.`);
    }
    this.resize();
  }

  rotate(delta: number): void { this.yaw += delta; this.requestRender(); }
  reset(): void { this.yaw = -.12; this.pitch = .02; this.requestRender(); }

  private requestRender(): void {
    if (this.disposed || this.frame) return;
    this.frame = window.requestAnimationFrame(() => { this.frame = 0; this.render(); });
  }

  private resize(): void {
    if (this.disposed || !this.renderer) return;
    const width = this.host.clientWidth, height = this.host.clientHeight;
    if (!width || !height) return;
    try { this.renderer.setSize(width, height, false); this.render(); }
    catch { this.fail(); }
  }

  private render(): void {
    if (this.disposed || !this.renderer || !this.model || !this.host.clientWidth || !this.host.clientHeight || this.host.closest('[hidden]')) return;
    try {
      const aspect = this.host.clientWidth / this.host.clientHeight;
      this.turntable.rotation.set(this.pitch, this.yaw, -.035, 'YXZ');
      this.turntable.updateMatrixWorld(true);
      this.camera.position.set(2.5, 2.1, 8.6);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateMatrixWorld();
      const local = this.turntable.matrixWorld.elements;
      const view = this.viewRotation.multiplyMatrices(this.camera.matrixWorldInverse, this.turntable.matrixWorld).elements;
      const extent = (matrix: ArrayLike<number>, axis: number) => Math.abs(matrix[axis]) * this.size.x
        + Math.abs(matrix[axis + 4]) * this.size.y + Math.abs(matrix[axis + 8]) * this.size.z;
      this.floor.position.y = -extent(local, 1) / 2 - .08;
      const span = Math.max(.25, extent(view, 1) * 1.48, extent(view, 0) * 1.28 / aspect, this.size.y * 1.6);
      this.camera.left = -span * aspect / 2; this.camera.right = -this.camera.left;
      this.camera.top = span / 2; this.camera.bottom = -span / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
    } catch { this.fail(); }
  }

  private fail(): void {
    if (this.disposed) return;
    this.dispose();
    this.unavailable();
  }

  private disposeProduct(): void {
    if (!this.model) return;
    if (this.product?.kind === 'street') disposeWeaponModel(this.model); else disposeModel(this.model);
    this.model = undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.frame); this.frame = 0;
    this.abort.abort(); this.observer?.disconnect(); this.disposeProduct();
    this.floor.geometry.dispose(); this.floor.material.dispose();
    this.environment?.dispose(); this.key.shadow.dispose();
    this.renderer?.dispose(); this.renderer?.forceContextLoss(); this.renderer?.domElement.remove();
    this.renderer = undefined;
  }
}
