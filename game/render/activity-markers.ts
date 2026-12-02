import * as THREE from 'three';
import { CITY_CONTRACTS, CITY_FINDS, CITY_SERVICES, cityContract, cityContactPoint } from '../city-activities';
import type { GameState, Vec2 } from '../core/types';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';
import { createPrologueSet } from './prologue-set';
import { createSupplyMarkers } from './supply-markers';

/** The atlas and world share job starts, service bays and on-foot finds. */
export function createActivityMarkers(scene: THREE.Scene) {
  const opening = createPrologueSet(scene);
  const supplies = createSupplyMarkers(scene);
  const root = new THREE.Group(); root.name = 'city-activities'; scene.add(root);
  const textures: THREE.Texture[] = [];
  const markers: { id: string; kind: 'job' | 'service' | 'find'; group: THREE.Group; sign: THREE.Mesh; contact?: THREE.Group; position: Vec2 }[] = [];
  function marker(id: string, kind: 'job' | 'service' | 'find', position: Vec2, color: number, text: string) {
    const group = new THREE.Group(); group.position.set(position.x, .02, position.z); root.add(group);
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(kind === 'find' ? .7 : 2.7, kind === 'find' ? .90 : 2.9, 4, 1, kind === 'service' ? Math.PI / 4 : 0), material);
    ring.rotation.x = -Math.PI / 2; ring.position.y = .22; ring.visible = kind !== 'job'; group.add(ring);
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 80;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(17,17,18,.94)'; ctx.fillRect(0, 0, 320, 80);
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0'); ctx.fillRect(0, 0, 4, 80);
    ctx.font = 'bold 34px monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(text, 160, 42, 297);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.75), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    sign.position.y = 4.3; group.add(sign);
    let contact: THREE.Group | undefined;
    if (kind === 'job') {
      contact = createCharacterMesh(color, 'civilian'); group.add(contact);
    } else if (kind === 'find') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(.72, .52, .52), new THREE.MeshStandardMaterial({ color: 0x618c8b, roughness: .75, emissive: 0x25464b, emissiveIntensity: .2 }));
      box.position.y = .3; box.castShadow = true; group.add(box);
    }
    markers.push({ id, kind, group, sign, contact, position });
  }
  for (const job of CITY_CONTRACTS) marker(job.id, 'job', cityContactPoint(job), 0xc5a16b, job.contact.toUpperCase());
  for (const service of CITY_SERVICES) marker(service.id, 'service', service.position, 0xe8dfce, `${service.kind === 'repair' ? 'REPAIR' : 'FIRST AID'} $${service.price}`);
  for (const find of CITY_FINDS) marker(find.id, 'find', find.position, 0xf2eadc, 'CITY RECORD');
  const passenger = createCharacterMesh(0xa48da3, 'civilian'); passenger.scale.setScalar(.72); root.add(passenger);
  return {
    update(state: GameState, camera: THREE.Camera, focus: Vec2, titleMode: boolean) {
      supplies.update(state, focus, titleMode); opening.update(state, focus, titleMode);
      for (const item of markers) {
        item.group.visible = !titleMode && Math.hypot(item.position.x - focus.x, item.position.z - focus.z) < (item.kind === 'find' ? 32 : 150)
          && !(item.kind === 'find' && state.city.found.includes(item.id));
        if (!item.group.visible) continue;
        item.sign.quaternion.copy(camera.quaternion);
        if (item.contact) {
          item.contact.visible = state.city.active?.contractId !== item.id;
          item.sign.visible = item.contact.visible && Math.hypot(item.position.x - focus.x, item.position.z - focus.z) < 12;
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
    dispose() { supplies.dispose(); opening.dispose(); textures.forEach(t => t.dispose()); disposeModel(root); },
  };
}
