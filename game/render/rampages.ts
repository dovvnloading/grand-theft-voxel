import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { rampageAvailable } from '../core/rampage';
import { RAMPAGES, RAMPAGE_RADIUS, rampageDefinition, rampageLocation } from '../rampage-content';
import type { RampageDefinition, RampageLocation } from '../rampage-types';

interface Marker {
  rampageId: string;
  locationId: string;
  position: Vec2;
  root: THREE.Group;
  emblem: THREE.Group;
  label: THREE.Sprite;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
}

/** One stencil per contract, shared by its locations. No generated texture work per frame. */
function contractStencil(definition: RampageDefinition, index: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 224;
  const ctx = canvas.getContext('2d')!;
  const accent = '#' + definition.accent.toString(16).padStart(6, '0');
  ctx.fillStyle = '#181819'; ctx.fillRect(0, 0, 768, 224);
  ctx.fillStyle = accent; ctx.fillRect(0, 0, 768, 8); ctx.fillRect(0, 208, 768, 2);
  ctx.fillStyle = '#c9bca7'; ctx.font = '700 22px monospace';
  ctx.fillText('OFF THE BOOKS', 28, 42); ctx.textAlign = 'right'; ctx.fillText(String(index + 1).padStart(2, '0'), 740, 42);
  ctx.textAlign = 'left'; ctx.fillStyle = accent; ctx.font = '700 74px Impact, Arial Narrow, sans-serif'; ctx.fillText('RAMPAGE', 27, 121);
  ctx.fillStyle = '#f2e7d4'; ctx.font = '700 30px Arial, sans-serif';
  ctx.fillText(definition.title.toUpperCase(), 29, 174, 708);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** Reusable cues for the live contract set. Enemies and marked vehicles remain ordinary game entities. */
export class RampageSet {
  private readonly root = new THREE.Group();
  private readonly markers: Marker[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly cube = new THREE.BoxGeometry(1, 1, 1);
  private readonly ring = new THREE.RingGeometry(2.3, 2.48, 48);
  private readonly black = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: .88 });
  private readonly bone = new THREE.MeshBasicMaterial({ color: 0xf2e7d4 });
  private readonly boundary: THREE.LineSegments;
  private readonly boundaryMaterial = new THREE.LineBasicMaterial({ color: 0xe97758, transparent: true, opacity: .68, depthWrite: false });
  private readonly targets: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.root.name = 'rampage-contracts';
    this.geometries.push(this.cube, this.ring); this.materials.push(this.black, this.bone, this.boundaryMaterial);
    RAMPAGES.forEach((definition, index) => {
      const texture = contractStencil(definition, index), label = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
      const accent = new THREE.MeshBasicMaterial({ color: definition.accent });
      this.textures.push(texture); this.materials.push(label, accent);
      for (const location of definition.locations) this.markers.push(this.createMarker(definition, location, label, accent));
    });
    const points: number[] = [];
    for (let index = 0; index < 120; index++) {
      for (const part of [0, .58]) {
        const angle = (index + part) / 120 * Math.PI * 2;
        points.push(Math.sin(angle) * RAMPAGE_RADIUS, .25, Math.cos(angle) * RAMPAGE_RADIUS);
      }
    }
    const boundaryGeometry = new THREE.BufferGeometry();
    boundaryGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.geometries.push(boundaryGeometry);
    this.boundary = new THREE.LineSegments(boundaryGeometry, this.boundaryMaterial);
    this.boundary.name = 'rampage-contract-perimeter'; this.boundary.visible = false; this.root.add(this.boundary);
    const targetGeometry = new THREE.RingGeometry(2.7, 2.85, 32); this.geometries.push(targetGeometry);
    for (let index = 0; index < 4; index++) {
      const material = new THREE.MeshBasicMaterial({ color: 0xe4b25d, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false });
      this.materials.push(material);
      const target = new THREE.Mesh(targetGeometry, material); target.rotation.x = -Math.PI / 2;
      target.visible = false; target.name = 'rampage-marked-vehicle-' + index;
      this.targets.push(target); this.root.add(target);
    }
    scene.add(this.root); this.root.visible = false;
  }

  private box(group: THREE.Group, material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.cube, material);
    mesh.position.set(x, y, z); mesh.scale.set(width, height, depth); group.add(mesh); return mesh;
  }

  private createMarker(definition: RampageDefinition, location: RampageLocation, labelMaterial: THREE.SpriteMaterial, accent: THREE.MeshBasicMaterial): Marker {
    const root = new THREE.Group(); root.name = 'rampage-marker-' + location.id;
    root.position.set(location.position.x, .205, location.position.z); root.visible = false;
    const ringMaterial = new THREE.MeshBasicMaterial({ color: definition.accent, transparent: true, opacity: .68, side: THREE.DoubleSide, depthWrite: false });
    this.materials.push(ringMaterial);
    const ring = new THREE.Mesh(this.ring, ringMaterial); ring.rotation.x = -Math.PI / 2; root.add(ring);
    // A closed contract case grounds the marker in the street. The floating skull
    // is the gameplay affordance, legible even when the city is dark or rainy.
    this.box(root, this.black, 0, .23, 0, 1.25, .45, .75);
    this.box(root, accent, 0, .46, 0, .86, .035, .52);
    for (const x of [-.43, .43]) this.box(root, this.bone, x, .25, .39, .1, .13, .045);
    const emblem = new THREE.Group(); emblem.position.y = 2.4;
    this.box(emblem, accent, 0, .08, 0, 1.04, .98, .25);
    this.box(emblem, accent, 0, -.6, 0, .72, .4, .25);
    for (const x of [-.26, .26]) this.box(emblem, this.black, x, .12, .145, .28, .26, .035);
    this.box(emblem, this.black, 0, -.2, .145, .12, .18, .035);
    for (const x of [-.14, .14]) this.box(emblem, this.black, x, -.61, .145, .07, .3, .035);
    // Tilt the emblem into the north-up camera instead of presenting its thin edge.
    for (const x of [-.26, .26]) this.box(emblem, this.black, x, .12, -.145, .28, .26, .035);
    this.box(emblem, this.black, 0, -.2, -.145, .12, .18, .035);
    for (const x of [-.14, .14]) this.box(emblem, this.black, x, -.61, -.145, .07, .3, .035);
    emblem.rotation.set(-Math.PI / 3, -.12, 0); root.add(emblem);
    const label = new THREE.Sprite(labelMaterial); label.center.set(.5, 0); label.position.set(0, 3.55, 0); label.scale.set(10.3, 3, 1); root.add(label);
    this.root.add(root);
    return { rampageId: definition.id, locationId: location.id, position: location.position, root, emblem, label, ring };
  }

  update(state: GameState, focus: Vec2, hidden: boolean, reducedMotion = false): void {
    const rampage = state.rampage, run = rampage?.active;
    const available = !!rampage && rampageAvailable(state);
    this.root.visible = !hidden && !!rampage && !state.safehouse.inside && !state.venue && !state.recoveryTimer && (!!run || available);
    if (!this.root.visible) return;
    for (const marker of this.markers) {
      const active = run?.locationId === marker.locationId;
      const offer = !run && available && rampage.offers.some(item => item.locationId === marker.locationId && item.expires > rampage.eligibleTime);
      const gap = Math.hypot(focus.x - marker.position.x, focus.z - marker.position.z);
      marker.root.visible = !!(active || offer) && gap < 155;
      if (!marker.root.visible) continue;
      marker.emblem.position.y = 2.4 + (reducedMotion ? 0 : Math.sin(state.time * 1.6) * .13);
      marker.emblem.rotation.y = reducedMotion ? -.12 : -.12 + Math.sin(state.time * .5) * .12;
      marker.ring.material.opacity = active ? .85 : .68;
      marker.label.visible = !active && gap < 60;
    }
    const definition = run && rampageDefinition(run.rampageId), location = run && rampageLocation(run.locationId);
    this.boundary.visible = !!run && !!location;
    if (definition && location) {
      this.boundary.position.set(location.position.x, 0, location.position.z);
      this.boundaryMaterial.color.setHex(run!.outsideTime > 0 ? 0xffaa8c : definition.accent);
      this.boundaryMaterial.opacity = run!.outsideTime > 0 ? .95 : .55;
    }
    for (const target of this.targets) target.visible = false;
    if (run) {
      let index = 0;
      for (const car of state.vehicles) {
        if (car.health <= 0 || !run.vehicleIds.includes(car.id) || run.credited.includes(car.id)) continue;
        const target = this.targets[index++];
        target.visible = Math.hypot(car.x - focus.x, car.z - focus.z) < 160;
        if (target.visible) target.position.set(car.x, .215, car.z);
        if (index === this.targets.length) break;
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.root.removeFromParent();
    this.geometries.forEach(geometry => geometry.dispose()); this.materials.forEach(material => material.dispose()); this.textures.forEach(texture => texture.dispose());
    this.root.clear(); this.markers.length = 0; this.targets.length = 0;
  }
}
