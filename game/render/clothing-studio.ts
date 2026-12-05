import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Protagonist } from '../rare-types';
import { clothingOutfit } from '../clothing-catalog';
import { createOutfitCharacter, applyBodyShape } from './clothing-models';
import { disposeModel } from './models';

/** A fitting mirror using the same character and clothing geometry as the street. */
export class ClothingStudio {
  private renderer?: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .01, 40);
  private readonly turntable = new THREE.Group();
  private readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .23 }));
  private readonly key = new THREE.DirectionalLight(0xfffcfa, 3.4);
  private environment?: THREE.WebGLRenderTarget;
  private observer?: ResizeObserver;
  private readonly abort = new AbortController();
  private model?: THREE.Group;
  private modelKey = '';
  private yaw = -.12;
  private height = 2;
  private width = 1.2;
  private pointer: { id: number; x: number } | null = null;
  private disposed = false;
  private frame = 0;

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
      try { this.environment = pmrem.fromScene(room, .04); }
      finally { room.dispose(); pmrem.dispose(); }
      this.scene.environment = this.environment.texture;
      this.scene.environmentIntensity = .55;
      this.key.position.set(-3, 6, -4);
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(1024, 1024);
      Object.assign(this.key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3, near: .1, far: 15 });
      this.key.shadow.normalBias = .015;
      this.key.shadow.bias = -.0001;
      this.key.shadow.radius = 4;
      const rim = new THREE.DirectionalLight(0xe7e7ef, 2.2); rim.position.set(4, 4, 3);
      const fill = new THREE.DirectionalLight(0xffffff, .7); fill.position.set(4, 2, -5);
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.position.y = -.015;
      this.floor.receiveShadow = true;
      this.scene.add(this.turntable, this.floor, this.key, rim, fill, new THREE.HemisphereLight(0xf3f1f3, 0x68656a, .65));
      const canvas = this.renderer.domElement;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.touchAction = 'pan-y';
      host.append(canvas);
      const options = { signal: this.abort.signal };
      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary || this.pointer) return;
        this.pointer = { id: event.pointerId, x: event.clientX };
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('clothing-turning');
      }, options);
      canvas.addEventListener('pointermove', event => {
        if (!this.pointer || this.pointer.id !== event.pointerId) return;
        this.yaw += (event.clientX - this.pointer.x) * .012;
        this.pointer.x = event.clientX;
        this.requestRender();
      }, options);
      const release = () => { this.pointer = null; canvas.classList.remove('clothing-turning'); };
      canvas.addEventListener('pointerup', release, options);
      canvas.addEventListener('pointercancel', release, options);
      canvas.addEventListener('lostpointercapture', release, options);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.fail(); }, options);
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(host);
    } catch (error) { this.dispose(); throw error; }
  }

  show(protagonist: Protagonist, outfitId: string, shape = 0): void {
    if (this.disposed) return;
    const key = `${protagonist}/${outfitId}`;
    if (key !== this.modelKey) {
      this.disposeCharacter();
      this.model = createOutfitCharacter(protagonist, outfitId);
      this.modelKey = key;
      applyBodyShape(this.model, shape);
      this.model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(this.model), size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      this.height = Math.max(1, size.y);
      this.width = Math.max(size.x, size.z, .5);
      this.model.position.add(new THREE.Vector3(-center.x, -bounds.min.y, -center.z));
      this.turntable.add(this.model);
      this.host.setAttribute('aria-label', `${protagonist === 'mara' ? 'Mara' : 'Kian'} wearing ${clothingOutfit(outfitId)?.name ?? 'the selected outfit'}. Drag to turn, or use the rotate buttons.`);
    }
    if (this.model) applyBodyShape(this.model, shape);
    this.resize();
  }

  rotate(delta: number): void {
    if (!Number.isFinite(delta)) return;
    this.yaw += delta; this.requestRender();
  }

  view(side: 'front' | 'back'): void {
    if (side !== 'front' && side !== 'back') return;
    // The rig faces -Z; align its front with the fitting camera's horizontal angle.
    this.yaw = -Math.atan2(2.8, 6) + (side === 'back' ? Math.PI : 0);
    this.requestRender();
  }

  private requestRender(): void {
    if (this.disposed || this.frame) return;
    this.frame = window.requestAnimationFrame(() => { this.frame = 0; this.render(); });
  }

  private resize(): void {
    if (this.disposed || !this.renderer || !this.host.clientWidth || !this.host.clientHeight) return;
    try { this.renderer.setSize(this.host.clientWidth, this.host.clientHeight, false); this.render(); }
    catch { this.fail(); }
  }

  private render(): void {
    if (this.disposed || !this.renderer || !this.model || this.host.closest('[hidden]') || !this.host.clientWidth || !this.host.clientHeight) return;
    try {
      const aspect = this.host.clientWidth / this.host.clientHeight;
      this.turntable.rotation.y = this.yaw;
      const middle = this.height * .49;
      this.camera.position.set(2.8, middle + .75, -6);
      this.camera.lookAt(0, middle, 0);
      // Keep both shoes and the crown inside the frame through a complete turn.
      const span = Math.max(this.height * 1.28, this.width * 1.65 / aspect);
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

  private disposeCharacter(): void {
    if (this.model) disposeModel(this.model);
    this.model = undefined; this.modelKey = '';
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.frame); this.frame = 0;
    this.abort.abort(); this.observer?.disconnect(); this.disposeCharacter();
    this.floor.geometry.dispose(); this.floor.material.dispose();
    this.environment?.dispose(); this.key.shadow.dispose();
    this.renderer?.dispose(); this.renderer?.forceContextLoss(); this.renderer?.domElement.remove();
    this.renderer = undefined;
  }
}
