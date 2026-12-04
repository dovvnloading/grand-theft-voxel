import * as THREE from 'three';
import { CITY_CONTRACTS, CITY_FINDS, cityContract, cityContactPoint } from '../city-activities';
import type { GameState, Vec2 } from '../core/types';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';
import { createPrologueSet } from './prologue-set';
import { createSupplyMarkers } from './supply-markers';
import { createBusinessMarkers } from './businesses';
import { createWeaponStores } from './weapon-stores';
import { createClothingStores } from './clothing-stores';

/** The atlas and world share job starts, service bays and on-foot finds. */
export function createActivityMarkers(scene: THREE.Scene) {
  const opening = createPrologueSet(scene);
  const supplies = createSupplyMarkers(scene);
  const businesses = createBusinessMarkers(scene);
  const weaponStores = createWeaponStores(scene);
  const clothingStores = createClothingStores(scene);
  const root = new THREE.Group(); root.name = 'city-activities'; scene.add(root);
  const markers: { id: string; kind: 'job' | 'find'; group: THREE.Group; contact?: THREE.Group; position: Vec2 }[] = [];
  function marker(id: string, kind: 'job' | 'find', position: Vec2, color: number) {
    const group = new THREE.Group(); group.position.set(position.x, .02, position.z); root.add(group);
    let contact: THREE.Group | undefined;
    if (kind === 'job') {
      contact = createCharacterMesh(color, 'civilian'); group.add(contact);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(.72, .52, .52), new THREE.MeshStandardMaterial({ color, roughness: .75, emissive: 0x25464b, emissiveIntensity: .2 }));
      box.position.y = .3; box.castShadow = true; group.add(box);
    }
    markers.push({ id, kind, group, contact, position });
  }
  for (const job of CITY_CONTRACTS) marker(job.id, 'job', cityContactPoint(job), 0xc5a16b);
  for (const find of CITY_FINDS) marker(find.id, 'find', find.position, 0x618c8b);
  const passenger = createCharacterMesh(0xa48da3, 'civilian'); passenger.scale.setScalar(.72); root.add(passenger);
  return {
    update(state: GameState, focus: Vec2, titleMode: boolean, reducedMotion = false, reducedFlashes = false) {
      supplies.update(state, focus, titleMode); opening.update(state, focus, titleMode);
      businesses.update(state, focus, titleMode);
      weaponStores.update(state, focus, titleMode, reducedMotion, reducedFlashes);
      clothingStores.update(state, focus, titleMode, reducedMotion, reducedFlashes);
      for (const item of markers) {
        item.group.visible = !titleMode && Math.hypot(item.position.x - focus.x, item.position.z - focus.z) < (item.kind === 'find' ? 32 : 150)
          && !(item.kind === 'find' && state.city.found.includes(item.id));
        if (!item.group.visible) continue;
        if (item.contact) {
          item.contact.visible = state.city.active?.contractId !== item.id;
          poseCharacter(item.contact, 0, 0);
        }
      }
      const active = state.city.active, job = cityContract(active?.contractId);
      const car = active?.vehicleId ? state.vehicles.find(v => v.id === active.vehicleId) : undefined;
      passenger.visible = !titleMode && job?.kind === 'taxi' && !!car && Math.hypot(car.x - focus.x, car.z - focus.z) < 160;
      if (passenger.visible && car) {
        passenger.position.set(car.x + Math.cos(car.heading) * .5, .36, car.z + Math.sin(car.heading) * .5);
        passenger.rotation.y = -car.heading; poseCharacter(passenger, 0, 0);
      }
    },
    dispose() { supplies.dispose(); opening.dispose(); businesses.dispose(); weaponStores.dispose(); clothingStores.dispose(); disposeModel(root); },
  };
}
