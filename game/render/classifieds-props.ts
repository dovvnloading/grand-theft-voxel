import * as THREE from 'three';
import { money, sellerProfile } from '../classifieds';
import { classifiedInspectionMarkers, sellerPedId } from '../core/classifieds';
import type { GameState, Vec2 } from '../core/types';

/** The motor classifieds at the kerb: hand-lettered FOR SALE cards in the windows of every
 * advertised car, and the walk-around marks beside the car you are looking over. */
interface Cabin { z: number; length: number; width: number; top: number; center: number; height: number }
interface Card { meshes: THREE.Mesh[]; material: THREE.MeshStandardMaterial; texture: THREE.CanvasTexture; signature: string }
interface Mark { group: THREE.Group; ring: THREE.Mesh; dot: THREE.Mesh }

const CARD_RANGE = 120, CARD_ASPECT = 1.46;
const OPEN = 0xf2eee6, DONE = 0xc1546c, ACTIVE = 0xffffff;

/** A seller's own coat, colour and complexion, so a returning visit finds the same person. */
export function classifiedSellerLook(state: GameState, actorId: string) {
  const listing = state.classifieds.listings.find(entry => sellerPedId(entry) === actorId);
  return listing ? sellerProfile(listing.seller)?.look : undefined;
}

export class ClassifiedStreetSet {
  private readonly root = new THREE.Group();
  private readonly plane = new THREE.PlaneGeometry(1, 1);
  private readonly ringGeometry = new THREE.RingGeometry(.3, .42, 4);
  private readonly dotGeometry = new THREE.CircleGeometry(.19, 4);
  private readonly ringMaterial = new THREE.MeshBasicMaterial({ color: OPEN, transparent: true, opacity: .86, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  private readonly activeMaterial = new THREE.MeshBasicMaterial({ color: ACTIVE, transparent: true, opacity: .95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  private readonly doneMaterial = new THREE.MeshBasicMaterial({ color: DONE, transparent: true, opacity: .72, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  private readonly cards = new Map<string, Card>();
  private readonly marks: Mark[] = [];
  private readonly offset = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene) { this.root.name = 'classifieds'; scene.add(this.root); }

  update(state: GameState, vehicles: ReadonlyMap<string, THREE.Group>, focus: Vec2, hidden: boolean, reducedMotion: boolean): void {
    const seen = new Set<string>();
    if (!hidden) for (const listing of state.classifieds.listings) {
      if (listing.status !== 'open') continue;
      const group = vehicles.get(listing.car.id), cabin = group?.userData.cabin as Cabin | undefined;
      if (!group || !cabin || !group.visible || Math.hypot(group.position.x - focus.x, group.position.z - focus.z) > CARD_RANGE) continue;
      const seller = sellerProfile(listing.seller); if (!seller) continue;
      seen.add(listing.id);
      const signature = `${listing.asking}|${seller.short}|${seller.kind}`;
      let card = this.cards.get(listing.id);
      if (card && card.signature !== signature) { this.drop(listing.id); card = undefined; }
      card ??= this.card(listing.id, signature, listing.asking, seller.short, seller.kind === 'hardup');
      this.place(card, group, cabin);
    }
    for (const id of [...this.cards.keys()]) if (!seen.has(id)) this.drop(id);

    const markers = hidden ? [] : classifiedInspectionMarkers(state);
    while (this.marks.length < markers.length) this.marks.push(this.mark());
    const pulse = reducedMotion ? 1 : 1 + Math.sin(state.time * 7) * .12;
    this.marks.forEach((mark, index) => {
      const marker = markers[index];
      mark.group.visible = !!marker;
      if (!marker) return;
      mark.group.position.set(marker.at.x, .05, marker.at.z);
      mark.ring.material = marker.active ? this.activeMaterial : marker.done ? this.doneMaterial : this.ringMaterial;
      mark.ring.scale.setScalar(marker.active ? pulse * 1.12 : 1);
      mark.dot.visible = marker.done;
    });
  }

  /** Front windscreen, rear screen and the kerbside rear window, each taped from inside. */
  private place(card: Card, group: THREE.Group, cabin: Cabin): void {
    const height = Math.max(.2, Math.min(.36, cabin.height * .5)), width = height * CARD_ASPECT;
    const sill = cabin.center + .035 - cabin.height * .3;
    const spots: [number, number, number, number][] = [
      [cabin.width * .2, sill + height * .55, cabin.z - cabin.length / 2 - .05, Math.PI],
      [-cabin.width * .18, sill + height * .55, cabin.z + cabin.length / 2 + .05, 0],
      [cabin.width / 2 + .05, cabin.center + .035, cabin.z + cabin.length * .2, Math.PI / 2],
    ];
    card.meshes.forEach((mesh, index) => {
      const [x, y, z, yaw] = spots[index];
      this.offset.set(x, y, z).applyQuaternion(group.quaternion);
      mesh.position.copy(group.position).add(this.offset);
      mesh.quaternion.copy(group.quaternion).multiply(this.turn.setFromAxisAngle(this.up, yaw));
      mesh.scale.set(width, height, 1);
      mesh.visible = true;
    });
  }

  private card(id: string, signature: string, asking: number, seller: string, urgent: boolean): Card {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 176;
    const ink = canvas.getContext('2d')!;
    ink.fillStyle = '#f7f5f0'; ink.fillRect(0, 0, 256, 176);
    ink.strokeStyle = '#a3263f'; ink.lineWidth = 10; ink.strokeRect(5, 5, 246, 166);
    ink.fillStyle = '#a3263f'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
    ink.font = '400 52px Impact, "Arial Narrow", sans-serif'; ink.fillText('FOR SALE', 128, 50, 222);
    ink.fillStyle = '#1f1d1b'; ink.font = '700 44px Arial, sans-serif'; ink.fillText(money(asking), 128, 104, 222);
    ink.font = 'italic 700 20px Georgia, serif'; ink.fillText(urgent ? 'Must sell · ask ' + seller : 'Ask for ' + seller, 128, 145, 222);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .92, metalness: 0, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const meshes = [0, 1, 2].map(index => {
      const mesh = new THREE.Mesh(this.plane, material); mesh.name = `classified-card-${id}-${index}`;
      mesh.renderOrder = 2; this.root.add(mesh); return mesh;
    });
    const card = { meshes, material, texture, signature };
    this.cards.set(id, card);
    return card;
  }

  private drop(id: string): void {
    const card = this.cards.get(id); if (!card) return;
    for (const mesh of card.meshes) mesh.removeFromParent();
    card.texture.dispose(); card.material.dispose();
    this.cards.delete(id);
  }

  private mark(): Mark {
    const group = new THREE.Group(); group.name = 'classified-inspection-mark';
    const ring = new THREE.Mesh(this.ringGeometry, this.ringMaterial); ring.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    const dot = new THREE.Mesh(this.dotGeometry, this.doneMaterial); dot.rotation.set(-Math.PI / 2, 0, Math.PI / 4); dot.position.y = .005;
    ring.renderOrder = dot.renderOrder = 3;
    group.add(ring, dot); this.root.add(group);
    return { group, ring, dot };
  }

  dispose(): void {
    for (const id of [...this.cards.keys()]) this.drop(id);
    this.plane.dispose(); this.ringGeometry.dispose(); this.dotGeometry.dispose();
    this.ringMaterial.dispose(); this.activeMaterial.dispose(); this.doneMaterial.dispose();
    this.root.removeFromParent();
  }
}
