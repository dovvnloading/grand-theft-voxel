import * as THREE from 'three';
import { coverSurfaceValid } from '../core/cover';
import type { GameState } from '../core/types';

const PALETTE = {
  available: { color: 0xc9bea6, opacity: .38 },
  secured: { color: 0x85b8ac, opacity: .58 },
  exposed: { color: 0xdca962, opacity: .70 },
  blocked: { color: 0xd17c6f, opacity: .68 },
} as const;

/** A physical stance guide: one draw call, with walls and vehicles still occluding it. */
export function createCoverGuidance(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'cover-stance-guide';
  root.visible = false;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(54);
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const material = new THREE.MeshBasicMaterial({
    color: PALETTE.available.color, opacity: PALETTE.available.opacity, transparent: true,
    depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cover-stance-mark';
  mesh.renderOrder = 2;
  root.add(mesh);
  scene.add(root);

  let lastFrom = Infinity, lastTo = Infinity;
  let lastState: keyof typeof PALETTE | undefined;
  function vertex(index: number, x: number, z: number): void {
    const at = index * 3;
    positions[at] = x; positions[at + 1] = 0; positions[at + 2] = z;
  }
  function quad(index: number, fromX: number, toX: number, fromZ: number, toZ: number): void {
    vertex(index, fromX, fromZ); vertex(index + 1, toX, fromZ); vertex(index + 2, toX, toZ);
    vertex(index + 3, fromX, fromZ); vertex(index + 4, toX, toZ); vertex(index + 5, fromX, toZ);
  }
  function shape(from: number, to: number): void {
    if (Math.abs(from - lastFrom) < .001 && Math.abs(to - lastTo) < .001) return;
    // The short line follows the face; its caps end at the real stance limits.
    quad(0, from, to, -.045, .045);
    quad(6, from, from + .09, -.22, .22);
    quad(12, to - .09, to, -.22, .22);
    position.needsUpdate = true;
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    lastFrom = from; lastTo = to;
  }
  shape(-1.25, 1.25);

  return {
    update(state: GameState, playing: boolean): void {
      const cover = state.foot.cover, candidate = state.foot.coverCandidate;
      const surface = cover?.surface ?? candidate?.surface;
      root.visible = false;
      if (!playing || !surface || state.player.vehicleId || state.player.swimming ||
        state.rail?.ride || state.county.ride || state.yard || state.safehouse.inside ||
        state.venue || state.lottery.vacation.trip || state.player.health <= 0 || state.recoveryTimer > 0 ||
        state.combat.statuses.some(status => status.targetId === 'player' && status.kind === 'stun' && status.remaining > 0) ||
        !coverSurfaceValid(state, surface)) return;
      const anchor = cover?.anchor ?? candidate?.point;
      const along = cover?.along ?? candidate?.along;
      if (!anchor || along === undefined) return;
      const edge = Math.max(0, surface.halfLength - .12);
      const from = Math.max(-1.25, -edge - along), to = Math.min(1.25, edge - along);
      if (to - from < .2) return;
      shape(from, to);
      const status: keyof typeof PALETTE = !cover ? 'available' : cover.blocked ? 'blocked'
        : cover.exposure > .12 ? 'exposed' : 'secured';
      if (status !== lastState) {
        material.color.setHex(PALETTE[status].color);
        material.opacity = PALETTE[status].opacity;
        lastState = status;
      }
      // Just above the city's .20 m curb. The guide stays on the stance side.
      root.position.set(anchor.x, .235, anchor.z);
      root.rotation.y = Math.atan2(-surface.tangent.z, surface.tangent.x);
      root.visible = true;
      // No clock-driven pulse, bob, sweep or fade: reduced-motion stays static.
    },
    dispose(): void {
      root.removeFromParent();
      geometry.dispose(); material.dispose();
      root.clear();
    },
  };
}
