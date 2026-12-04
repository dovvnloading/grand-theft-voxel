import * as THREE from 'three';
import { BUSINESS_PROPERTIES } from '../business-properties';
import { businessMission } from '../business-content';
import type { BusinessId } from '../business-types';
import type { GameState, Vec2 } from '../core/types';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

const iron = 0x3e4b4d, paper = 0xd9cdb4;
function box(group: THREE.Group, x: number, y: number, z: number, width: number, height: number, depth: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, roughness: .83 }));
  mesh.position.set(x, y, z); mesh.castShadow = height > .1; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
function statusBoard(group: THREE.Group, color: number) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 192;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.42), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  mesh.position.set(-4.7, 1.7, -2.2); mesh.rotation.x = -.2; group.add(mesh);
  box(group, -6.34, .86, -2.2, .11, 1.7, .11, iron); box(group, -3.06, .86, -2.2, .11, 1.7, .11, iron);
  let last = -1;
  return {
    texture,
    update(tier: number) {
      if (last === tier) return; last = tier;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#283331'; ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = '#' + color.toString(16).padStart(6, '0'); ctx.lineWidth = 8; ctx.strokeRect(6, 6, 500, 180);
      ctx.fillStyle = '#e7dcc7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 34px sans-serif'; ctx.fillText(['PARTNER WANTED', 'UNDER NEW OWNERSHIP', 'LOCAL CONTRACTS', 'ESTABLISHED'][tier], 256, 75, 470);
      ctx.font = '500 25px sans-serif'; ctx.fillText(tier === 0 ? 'ASK AT DISPATCH' : 'DISPATCH OFFICE', 256, 133, 470);
      texture.needsUpdate = true;
    },
  };
}
function parcelStack(group: THREE.Group) {
  box(group, 0, .11, 0, 1.8, .18, 1.3, 0x80644b);
  for (const [x, z, height] of [[-.45, -.3, .65], [.43, -.3, .9], [-.4, .34, .8], [.45, .34, .56]]) {
    box(group, x, .22 + height / 2, z, .74, height, .58, 0x9b7b54);
    box(group, x, .22 + height + .008, z, .13, .02, .59, paper);
  }
}
function stretcher(group: THREE.Group) {
  for (const x of [-.42, .42]) for (const z of [-.83, .83]) {
    box(group, x, .16, z, .22, .27, .22, iron); box(group, x, .52, z, .07, .54, .07, 0xa6b5b4);
  }
  box(group, 0, .82, 0, 1.02, .15, 2.18, 0x9ba7a1);
  box(group, 0, .94, 0, .9, .17, 2.04, 0x72938f);
  box(group, 0, 1.04, -.72, .72, .15, .45, paper);
}

/** Desks and bay paint share the authored premises. Customer cars remain physical simulation vehicles. */
export function createBusinessMarkers(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'owned-businesses'; scene.add(root);
  const offices = BUSINESS_PROPERTIES.map(business => {
    const group = new THREE.Group(); group.position.set(business.desk.x, .03, business.desk.z); root.add(group);
    const contact = createCharacterMesh(business.color, 'civilian', business.id === 'medical' ? 'clinic' : business.id === 'recovery' ? 'overalls' : 'coat');
    contact.position.set(0, 0, -1.35); contact.rotation.y = Math.PI; group.add(contact);
    box(group, 1.6, .87, -1.9, 1.55, .13, .88, 0x8a7054);
    for (const x of [.97, 2.23]) box(group, x, .43, -1.9, .08, .84, .65, iron);
    box(group, 1.55, .97, -1.9, .63, .045, .5, paper);
    box(group, 2.08, 1.06, -2.04, .33, .26, .32, iron);
    const board = statusBoard(group, business.color);
    const crew = createCharacterMesh(business.color, 'civilian', business.id === 'medical' ? 'clinic' : 'overalls');
    crew.position.set(-7.8, 0, -3.3); group.add(crew);
    const stock = new THREE.Group(); stock.position.set(4.4, 0, -4.2); group.add(stock); parcelStack(stock);
    const bay = new THREE.Group(); bay.position.set(business.bay.x - business.desk.x, .01, business.bay.z - business.desk.z); bay.rotation.y = -business.heading; group.add(bay);
    for (const x of [-1.9, 1.9]) box(bay, x, .015, 0, .12, .025, 8.1, business.color);
    box(bay, 0, .015, 4, 3.85, .025, .14, business.color);
    return { business, group, contact, crew, stock, board };
  });
  const destination = new THREE.Group(); root.add(destination);
  const passenger = createCharacterMesh(0x9e987f, 'civilian', 'coat'); destination.add(passenger);
  const medic = createCharacterMesh(0x91aaa1, 'civilian', 'clinic'); destination.add(medic);
  const patientBed = new THREE.Group(); stretcher(patientBed); destination.add(patientBed);
  const parcels = new THREE.Group(); parcelStack(parcels); destination.add(parcels);
  const tools = new THREE.Group();
  box(tools, 0, .28, 0, .88, .5, .58, 0xa77548); box(tools, 0, .58, 0, .37, .09, .1, iron);
  box(tools, .66, .12, .18, .36, .2, .3, 0x8faaa7); destination.add(tools);
  const mechanic = createCharacterMesh(0xae8a56, 'worker'); destination.add(mechanic);
  return {
    update(state: GameState, focus: Vec2, title: boolean) {
      root.visible = !title; if (title) return;
      for (const office of offices) {
        office.group.visible = Math.hypot(office.business.desk.x - focus.x, office.business.desk.z - focus.z) < 190;
        if (!office.group.visible) continue;
        const record = state.businesses.records[office.business.id];
        const tier = !record.owned ? 0 : record.chapter >= 5 ? 3 : record.chapter >= 3 ? 2 : 1;
        office.board.update(tier); office.crew.visible = tier >= 2; office.stock.visible = tier >= 3;
        poseCharacter(office.contact, 0, 0); if (office.crew.visible) poseCharacter(office.crew, 0, 0);
      }
      const run = state.businesses.active, step = run && businessMission(run.businessId, run.missionId)?.steps[run.step];
      destination.visible = !!run && !run.suspended && !!step && step.action !== 'return';
      if (!destination.visible || !step || !run) return;
      const customer = run.serviceVehicleId && state.vehicles.find(car => car.id === run.serviceVehicleId);
      const at = customer || step.position;
      destination.visible = Math.hypot(at.x - focus.x, at.z - focus.z) < 150;
      if (!destination.visible) return;
      destination.position.set(at.x, .03, at.z);
      const medical = run.businessId === 'medical', pickup = step.action === 'pickup', dropoff = step.action === 'dropoff';
      passenger.visible = !medical && (pickup || dropoff); passenger.position.set(2.4, 0, -.4);
      medic.visible = medical && (pickup || dropoff); medic.position.set(3.1, 0, -1.1);
      patientBed.visible = medical && pickup; patientBed.position.set(2.3, 0, .7);
      parcels.visible = step.action === 'load' || step.action === 'deliver'; parcels.position.set(2.5, 0, 0);
      const repair = step.action === 'inspect' || step.action === 'repair';
      tools.visible = mechanic.visible = repair; tools.position.set(2.6, 0, 1.6); mechanic.position.set(2.5, 0, -.7);
      for (const actor of [passenger, medic, mechanic]) if (actor.visible) poseCharacter(actor, 0, 0);
    },
    dispose() { for (const office of offices) office.board.texture.dispose(); disposeModel(root); },
  };
}
