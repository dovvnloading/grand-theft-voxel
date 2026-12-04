import * as THREE from 'three';
import type { GameState } from '../core/types';
import { crimeMapMarkers } from '../core/city-crime';
import { disposeModel } from './models';

/** A recovery is a real object at the same coordinate used by the USE prompt. */
export function createCrimeProps(scene: THREE.Scene, light: (root: THREE.Object3D) => void) {
  const props = new Map<number, THREE.Group>();
  function makeProperty(): THREE.Group {
    const group = new THREE.Group(); group.name = 'recoverable-street-property';
    const canvas = new THREE.MeshStandardMaterial({ color: 0x826447, roughness: .93 });
    const paper = new THREE.MeshStandardMaterial({ color: 0xd8ccae, roughness: .88 });
    const band = new THREE.MeshStandardMaterial({ color: 0x353c42, roughness: .86 });
    const parcel = new THREE.Mesh(new THREE.BoxGeometry(.66, .24, .46), canvas);
    parcel.position.y = .28; parcel.castShadow = true; group.add(parcel);
    const envelope = new THREE.Mesh(new THREE.BoxGeometry(.46, .035, .27), paper);
    envelope.position.set(.025, .42, .02); envelope.rotation.y = .16; group.add(envelope);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(.075, .255, .48), band);
    strap.position.set(-.17, .28, 0); group.add(strap);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.86, .95, 24),
      new THREE.MeshBasicMaterial({ color: 0xe9ce98, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .25; group.add(ring);
    light(group); scene.add(group); return group;
  }
  return {
    update(state: GameState, titleMode: boolean): void {
      const keep = new Set<number>();
      if (!titleMode && !state.safehouse.inside) {
        for (const marker of crimeMapMarkers(state)) {
          if (marker.kind !== 'recovery') continue;
          keep.add(marker.id);
          const group = props.get(marker.id) ?? makeProperty();
          props.set(marker.id, group); group.position.set(marker.at.x, 0, marker.at.z);
          group.visible = Math.hypot(marker.at.x - state.player.x, marker.at.z - state.player.z) < 110;
        }
      }
      for (const [id, group] of props) if (!keep.has(id)) { disposeModel(group); props.delete(id); }
    },
    dispose(): void { for (const group of props.values()) disposeModel(group); props.clear(); },
  };
}
