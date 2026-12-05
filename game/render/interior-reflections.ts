import * as THREE from 'three';

/** A room keeps its own filtered reflection instead of leaving metal and glass without a sky.
 * Capture only on entry or a lighting-program change; moving lamps still shade surfaces live. */
export class InteriorReflections {
  private readonly captures = new Map<string, THREE.WebGLRenderTarget>();
  private readonly unavailable = new Set<string>();

  constructor(private readonly scene: THREE.Scene) {}

  update(renderer: THREE.WebGLRenderer, key: string, position: THREE.Vector3, hidden: readonly THREE.Object3D[]): void {
    if (!renderer.shadowMap.enabled) { this.scene.environment = null; return; }
    if (this.unavailable.has(key)) { this.scene.environment = null; return; }
    let capture = this.captures.get(key);
    if (!capture) {
      const visibility = hidden.map(object => object.visible);
      const previousEnvironment = this.scene.environment;
      const shadows = renderer.shadowMap, autoUpdate = shadows.autoUpdate, needsUpdate = shadows.needsUpdate;
      const target = renderer.getRenderTarget();
      const face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
      const toneMapping = renderer.toneMapping, autoClear = renderer.autoClear, xr = renderer.xr.enabled;
      const background = this.scene.background;
      const generator = new THREE.PMREMGenerator(renderer);
      try {
        // Keep people, parked cars and interaction rings out of a persistent room reflection.
        hidden.forEach(object => { object.visible = false; });
        this.scene.environment = null;
        // The six views share the same static shadow maps; do not render those six times too.
        shadows.autoUpdate = false; shadows.needsUpdate = true;
        capture = generator.fromScene(this.scene, .025, .1, 80, { size: 128, position });
        capture.texture.name = `Room reflection ${key}`;
      } catch (error) {
        this.unavailable.add(key);
        console.warn('Room reflection capture unavailable', error);
        return;
      } finally {
        hidden.forEach((object, index) => { object.visible = visibility[index]; });
        shadows.autoUpdate = autoUpdate; shadows.needsUpdate = needsUpdate;
        this.scene.environment = previousEnvironment;
        this.scene.background = background;
        renderer.toneMapping = toneMapping; renderer.autoClear = autoClear; renderer.xr.enabled = xr;
        renderer.setRenderTarget(target, face, mip);
        generator.dispose();
      }
      // A home needs the flat and garage; a venue needs its day and evening programs.
      if (this.captures.size >= 2) {
        const oldest = this.captures.keys().next().value!;
        this.captures.get(oldest)!.dispose(); this.captures.delete(oldest);
      }
      this.captures.set(key, capture);
    }
    this.scene.environment = capture.texture;
    this.scene.environmentIntensity = .42;
  }

  clear(): void {
    this.scene.environment = null;
    for (const capture of this.captures.values()) capture.dispose();
    this.captures.clear();
    this.unavailable.clear();
  }

  dispose(): void { this.clear(); }
}

/** A downward fixture needs one shadow view, unlike a six-view omnidirectional shadow. */
export function roomProjector(color: number, intensity: number, x: number, y: number, z: number, range: number): THREE.SpotLight {
  const light = new THREE.SpotLight(color, intensity, range, 1.16, .72, 2);
  light.position.set(x, y, z); light.target.position.set(x, .06, z);
  light.castShadow = true; light.shadow.mapSize.set(512, 512);
  light.shadow.camera.near = .12;
  light.shadow.bias = -.0003; light.shadow.normalBias = .02;
  return light;
}
