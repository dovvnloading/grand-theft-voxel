import * as THREE from 'three';
import type { GameState } from '../core/types';
import { OPEN_FILE_INVESTIGATOR_ID, openFileView } from '../core/open-file';
import { disposeModel } from './models';

/** A physical field copy: ivory stock, carbon sheets, binding tape and a red
 * intake seal. Its position is the core's pickup position, never a guessed curb. */
function evidenceFolio(): THREE.Group {
  const root = new THREE.Group(); root.name = 'open-file-evidence-folio';
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cover = new THREE.MeshStandardMaterial({ color: 0x5b4c47, roughness: .95 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf0eadd, roughness: .98 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x353842, roughness: .94 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb24b39, roughness: .91 });
  const clip = new THREE.MeshStandardMaterial({ color: 0xb5b5b4, roughness: .54, metalness: .55 });
  const add = (material: THREE.Material, x: number, y: number, z: number,
    width: number, height: number, depth: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(box, material); mesh.position.set(x, y, z); mesh.scale.set(width, height, depth);
    mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh;
  };
  add(cover, 0, .245, 0, .83, .075, .58);
  add(carbon, .015, .294, -.008, .75, .022, .51);
  add(paper, -.018, .317, .013, .75, .025, .51);
  add(carbon, .012, .335, -.006, .73, .012, .49);
  add(paper, .004, .349, .005, .74, .018, .5);
  add(cover, -.39, .286, 0, .055, .11, .58);
  // A paper tab and three broad ink lines survive the overhead silhouette.
  add(paper, .23, .353, -.275, .23, .021, .09);
  add(carbon, -.05, .362, -.13, .42, .007, .024);
  add(carbon, -.095, .362, -.064, .33, .007, .015);
  add(carbon, -.13, .362, -.02, .26, .007, .015);
  add(red, .22, .365, .135, .18, .012, .105).rotation.y = -.13;
  add(paper, .22, .373, .135, .115, .004, .024).rotation.y = -.13;
  add(red, -.235, .299, 0, .055, .165, .6);
  add(clip, .25, .373, -.17, .09, .019, .025);
  add(clip, .289, .373, -.132, .013, .019, .09);
  add(clip, .213, .373, -.132, .013, .019, .09);
  return root;
}

/** Restrained pavement brackets keep the actual handoff legible. They do not
 * pulse, spin or cast light, so reduced-motion/flash preferences need no fallback. */
function handoffBrackets(): THREE.Group {
  const root = new THREE.Group(); root.name = 'open-file-investigator-handoff';
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const ink = new THREE.MeshBasicMaterial({ color: 0xd0846d, transparent: true, opacity: .7, depthWrite: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const across = new THREE.Mesh(geometry, ink); across.position.set(x * .64, .225, z * .83);
    across.scale.set(.4, .008, .045); root.add(across);
    const along = new THREE.Mesh(geometry, ink); along.position.set(x * .83, .225, z * .64);
    along.scale.set(.045, .008, .4); root.add(along);
  }
  return root;
}

export function createOpenFileProps(scene: THREE.Scene, light: (root: THREE.Object3D) => void) {
  let folio: THREE.Group | null = null;
  let handoff: THREE.Group | null = null;
  let disposed = false;
  return {
    update(state: GameState, titleMode: boolean): void {
      if (disposed) return;
      const view = openFileView(state), operation = view.operation;
      const outside = !titleMode && !state.safehouse.inside && !state.venue && !state.yard
        && !state.lottery.vacation.trip && state.player.health > 0 && state.recoveryTimer <= 0;
      const ground = outside && view.packetVisible && !!operation
        && Math.hypot(operation.packet.x - state.player.x, operation.packet.z - state.player.z) < 110;
      // The held copy remains with the controlled body; it is stowed in a car,
      // never drawn beside the vehicle as a second ground pickup.
      const carried = outside && operation?.phase === 'carried' && !state.player.vehicleId && !state.player.swimming;
      if (ground || carried) {
        if (!folio) { folio = evidenceFolio(); light(folio); scene.add(folio); }
        folio.visible = true;
        if (ground && operation) {
          folio.position.set(operation.packet.x, 0, operation.packet.z);
          folio.rotation.set(0, -operation.heading + .13, 0);
        } else {
          const heading = state.player.heading;
          folio.position.set(state.player.x + Math.cos(heading) * .39, .68,
            state.player.z + Math.sin(heading) * .39);
          folio.rotation.set(0, -heading, .92);
        }
      } else if (folio) folio.visible = false;

      const investigator = outside && view.active && !view.active.contactUnavailable && state.openFile?.tracked === 'deal'
        ? state.peds.find(actor => actor.id === OPEN_FILE_INVESTIGATOR_ID + view.active!.id && actor.health > 0 && actor.mode !== 'downed') : undefined;
      const showHandoff = !!investigator && Math.hypot(investigator.x - state.player.x, investigator.z - state.player.z) < 85;
      if (showHandoff && investigator) {
        if (!handoff) { handoff = handoffBrackets(); scene.add(handoff); }
        handoff.visible = true; handoff.position.set(investigator.x, 0, investigator.z);
      } else if (handoff) handoff.visible = false;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (folio) disposeModel(folio);
      if (handoff) disposeModel(handoff);
      folio = handoff = null;
    },
  };
}
