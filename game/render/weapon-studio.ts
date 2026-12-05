import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { WeaponId } from '../arsenal';
import { createWeaponModel, disposeWeaponModel } from './weapon-models';

/** A live product view of the street prop, lit by raking workshop light. */
export class WeaponStudio {
  renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.1, 50);
  private turntable = new THREE.Group();
  private floor = new THREE.Mesh(new THREE.PlaneGeometry(45, 45), new THREE.ShadowMaterial({ opacity: .36 }));
  private key = new THREE.DirectionalLight(0xffe8ce, 3.1);
  private environment!: THREE.WebGLRenderTarget;
  private prop?: THREE.Group;
  private id?: WeaponId;
  private aspect = 1;
  private size = new THREE.Vector3();
  private viewRotation = new THREE.Matrix4();
  private disposed = false;
  private yaw = 0;
  private pitch = 0;
  private pointer: { id: number; x: number; y: number } | null = null;
  private pendingFrame = 0;
  /** Pointer drags accumulate yaw and pitch; the preview redraws at most once per display frame (#108). */
  private scheduleRender(): void {
    if (this.pendingFrame) return;
    this.pendingFrame = requestAnimationFrame(() => { this.pendingFrame = 0; this.render(); });
  }
  private abort = new AbortController();
  private observer!: ResizeObserver;
  /** The preview is optional: any allocation or render failure, or a lost
   * context, disposes it and reports through `unavailable`. */
  constructor(private host: HTMLElement, private readonly unavailable: () => void = () => {}) {
    try { this.build(); }
    catch (error) {
      // Never leave a second context, canvas or GPU allocation behind.
      this.dispose();
      throw error;
    }
  }
  private build(): void {
    const host = this.host;
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      // Nothing reads this canvas back, and a small turntable does not need the discrete GPU.
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setClearColor(0, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    const room = new RoomEnvironment(),
      pmrem = new THREE.PMREMGenerator(this.renderer);
    // Keep the 256px environment blur within Three's 20-sample kernel.
    this.environment = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = .61;
    room.dispose();
    pmrem.dispose();
    this.key.position.set(-3.5, 7, 6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4 });
    this.key.shadow.normalBias = 0.018;
    this.key.shadow.radius = 6;
    this.key.shadow.blurSamples = 8;
    const edge = new THREE.DirectionalLight(0xc6d7e9, 2.15);
    edge.position.set(3, 3, -5);
    const silk = new THREE.DirectionalLight(0xf3dfca, .62);
    silk.position.set(4, 0.7, 3);
    this.scene.add(this.turntable, this.key, edge, silk, new THREE.HemisphereLight(0xe6f0ee, 0x494741, .60));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    const c = this.renderer.domElement;
    c.setAttribute('aria-label', 'Rotatable 3D weapon model');
    host.append(c);
    const options = { signal: this.abort.signal };
    c.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return;
        this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
        c.setPointerCapture(e.pointerId);
      },
      options,
    );
    c.addEventListener(
      'pointermove',
      (e) => {
        const p = this.pointer;
        if (!p || p.id !== e.pointerId) return;
        this.yaw += (e.clientX - p.x) * 0.012;
        this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - p.y) * 0.008, -0.58, 0.67);
        p.x = e.clientX;
        p.y = e.clientY;
        this.scheduleRender();
      },
      options,
    );
    c.addEventListener(
      'lostpointercapture',
      () => {
        this.pointer = null;
      },
      options,
    );
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail(); }, options);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
  }
  private fail(): void {
    if (this.disposed) return;
    this.dispose();
    this.unavailable();
  }
  show(id: WeaponId): void {
    if (this.disposed) return;
    if (id !== this.id) {
      if (this.prop) disposeWeaponModel(this.prop);
      this.prop = createWeaponModel(id);
      this.id = id;
      const bounds = new THREE.Box3().setFromObject(this.prop),
        center = bounds.getCenter(new THREE.Vector3());
      bounds.getSize(this.size);
      this.prop.position.copy(center).multiplyScalar(-1);
      this.turntable.add(this.prop);
    }
    this.yaw = 0;
    this.pitch = 0;
    this.resize();
  }
  rotate(delta: number): void {
    this.yaw += delta;
    this.render();
  }
  resize(): void {
    if (this.disposed) return;
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.aspect = w / h;
    try { this.renderer.setSize(w, h, false); } catch { this.fail(); return; }
    this.render();
  }
  render(): void {
    if (this.disposed || !this.prop || !this.host.clientWidth) return;
    try { this.draw(); } catch { this.fail(); }
  }
  private draw(): void {
    if (!this.prop) return;
    this.turntable.rotation.set(this.pitch, this.yaw, -0.052, 'YXZ');
    this.turntable.updateMatrixWorld();
    this.camera.position.set(3.3, 2.5, 8.9);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    const local = this.turntable.matrixWorld.elements;
    const view = this.viewRotation.multiplyMatrices(this.camera.matrixWorldInverse, this.turntable.matrixWorld).elements;
    const extent = (m: ArrayLike<number>, axis: number) =>
      Math.abs(m[axis]) * this.size.x + Math.abs(m[axis + 4]) * this.size.y + Math.abs(m[axis + 8]) * this.size.z;
    this.floor.position.y = -extent(local, 1) / 2 - .13;
    const span = Math.max(this.size.y * 1.49, this.size.x * 1.23 / this.aspect, extent(view, 1) * 1.14, extent(view, 0) * 1.12 / this.aspect);
    this.camera.left = (-span * this.aspect) / 2;
    this.camera.right = -this.camera.left;
    this.camera.top = span / 2;
    this.camera.bottom = -span / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
  /** Idempotent, and safe on a partially built studio. */
  dispose(): void {
    if (this.pendingFrame) cancelAnimationFrame(this.pendingFrame);
    this.pendingFrame = 0;
    if (this.disposed) return;
    this.disposed = true;
    this.observer?.disconnect();
    this.abort.abort();
    if (this.prop) disposeWeaponModel(this.prop);
    this.prop = undefined;
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.environment?.dispose();
    this.key.shadow.dispose();
    const renderer = this.renderer as THREE.WebGLRenderer | undefined;
    renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
  }
}
