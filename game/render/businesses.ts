import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from '../business-properties';
import { businessMission } from '../business-content';
import type { BusinessId, BusinessStep } from '../business-types';
import type { GameState, Vec2 } from '../core/types';
import { vehicleSpec } from '../vehicle-catalog';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

const iron = 0x3e4b4d, paper = 0xd9cdb4, timber = 0x8a7054, steel = 0xa6b5b4;
function box(group: THREE.Group, x: number, y: number, z: number, width: number, height: number, depth: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, roughness: .83 }));
  mesh.position.set(x, y, z); mesh.castShadow = height > .1; mesh.receiveShadow = true; mesh.userData.businessProp = true; group.add(mesh); return mesh;
}

/** Batch static equipment by visibility group, keeping actors and printed signs separate. */
function batchProps(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(), meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  group.traverse(object => { if (object instanceof THREE.Mesh && object.userData.businessProp) meshes.push(object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>); });
  if (!meshes.length) return;
  const pieces = meshes.map(mesh => {
    const geometry = mesh.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
    const color = mesh.material.color, colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = color.r; colors[i + 1] = color.g; colors[i + 2] = color.b; }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); return geometry;
  });
  const geometry = mergeGeometries(pieces, false); pieces.forEach(piece => piece.dispose());
  if (!geometry) return;
  meshes.forEach(mesh => { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); });
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .83 }));
  mesh.name = 'business-equipment'; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
}

function lettering(group: THREE.Group, textures: THREE.Texture[], lines: readonly string[], color: number,
  x: number, y: number, z: number, width = 3, height = 1.1, flat = false): void {
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#25312f'; context.fillRect(0, 0, 640, 256);
  context.strokeStyle = '#' + color.toString(16).padStart(6, '0'); context.lineWidth = 10; context.strokeRect(8, 8, 624, 240);
  context.fillStyle = '#eee1c7'; context.textAlign = 'center'; context.textBaseline = 'middle';
  lines.forEach((line, index) => { context.font = `${index ? 500 : 700} ${lines.length > 2 ? 37 : 44}px sans-serif`; context.fillText(line, 320, (index + .5) * 220 / lines.length + 18, 590); });
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  mesh.position.set(x, y, z); if (flat) mesh.rotation.x = -Math.PI / 2; group.add(mesh);
}

const officeCopy: Record<BusinessId, readonly string[]> = {
  taxi: ['RADIO CHECKS · LOCAL FARES', 'REGULARS BACK ON THE BOARD', 'CITYWIDE BOOKINGS'],
  medical: ['DISPATCH CREW ON DUTY', 'SCHEDULED TRANSFER CONTRACTS', 'HOSPITAL AGREEMENT RENEWED'],
  recovery: ['PARTS · DIAGNOSIS · REPAIRS', 'FLEET MAINTENANCE BOOKED', 'CITYWIDE ROADSIDE COVER'],
  courier: ['RETURNS DESK REOPENED', 'COMMERCIAL ROUTES RESTORED', 'PRIORITY ACCOUNTS ACTIVE'],
};
function statusBoard(group: THREE.Group, id: BusinessId, color: number) {
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.68), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  mesh.position.set(-4.9, 1.72, -2.2); mesh.rotation.x = -.2; group.add(mesh);
  box(group, -6.75, .86, -2.2, .11, 1.7, .11, iron); box(group, -3.05, .86, -2.2, .11, 1.7, .11, iron);
  let last = '';
  return {
    texture,
    update(tier: number, chapter: number, onShift: boolean, full: boolean) {
      const signature = `${tier}:${chapter}:${onShift}:${full}`; if (last === signature) return; last = signature;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#283331'; ctx.fillRect(0, 0, 640, 256);
      ctx.strokeStyle = '#' + color.toString(16).padStart(6, '0'); ctx.lineWidth = 8; ctx.strokeRect(6, 6, 628, 244);
      ctx.fillStyle = '#e7dcc7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 38px sans-serif'; ctx.fillText(['PARTNER WANTED', 'UNDER NEW OWNERSHIP', 'LOCAL CONTRACTS', 'ESTABLISHED'][tier], 320, 62, 595);
      ctx.font = '500 27px sans-serif'; ctx.fillText(tier === 0 ? 'ASK AT DISPATCH · VEHICLE INCLUDED' : officeCopy[id][tier - 1], 320, 124, 590);
      ctx.fillStyle = full ? '#f3c786' : '#b9d3c6'; ctx.font = '700 28px monospace';
      ctx.fillText(full ? 'OFFICE SAFE FULL · ASK AT DISPATCH' : onShift ? 'COMPANY VEHICLE ON DISPATCH' : tier ? `${chapter} / 5 CHAPTERS · ASK FOR WORK` : 'A LOCAL BUSINESS. A FRESH START.', 320, 193, 590);
      texture.needsUpdate = true;
    },
  };
}
function parcelStack(group: THREE.Group) {
  box(group, 0, .11, 0, 1.8, .18, 1.3, 0x80644b);
  for (const [x, z, height] of [[-.45, -.3, .65], [.43, -.3, .9], [-.4, .34, .8], [.45, .34, .56]]) {
    box(group, x, .22 + height / 2, z, .74, height, .58, 0x9b7b54);
    box(group, x, .22 + height + .008, z, .13, .02, .59, paper);
    box(group, x, .35 + height / 2, z + .296, .29, .22, .012, paper);
  }
}
function stretcher(group: THREE.Group) {
  for (const x of [-.42, .42]) for (const z of [-.83, .83]) {
    box(group, x, .16, z, .22, .27, .22, iron); box(group, x, .52, z, .07, .54, .07, 0xa6b5b4);
  }
  box(group, 0, .82, 0, 1.02, .15, 2.18, 0x9ba7a1);
  box(group, 0, .94, 0, .9, .17, 2.04, 0x72938f);
  box(group, 0, 1.04, -.72, .72, .15, .45, paper);
  for (const x of [-.5, .5]) box(group, x, 1.13, 0, .055, .07, 1.6, steel);
}

function bench(group: THREE.Group, x: number, z: number, color: number): void {
  for (const side of [-1, 1]) box(group, x + side * .88, .32, z, .14, .58, .72, iron);
  for (let i = 0; i < 3; i++) box(group, x, .64, z - .25 + i * .24, 2.3, .11, .17, color);
  box(group, x, 1.14, z - .4, 2.3, .56, .1, color);
}
function trolley(group: THREE.Group, color: number): void {
  for (const x of [-.55, .55]) for (const z of [-.34, .34]) box(group, x, .12, z, .14, .21, .14, iron);
  box(group, 0, .65, 0, 1.3, .91, .85, color); box(group, 0, 1.14, 0, 1.38, .1, .94, steel);
  for (const y of [.42, .7, .97]) { box(group, 0, y, .435, 1.12, .02, .02, iron); box(group, 0, y + .09, .45, .32, .04, .05, paper); }
}
function supplyCase(group: THREE.Group, x: number, z: number, color: number): void {
  box(group, x, .38, z, .9, .6, .65, color); box(group, x, .72, z, .94, .08, .69, paper);
  box(group, x, .49, z + .33, .28, .08, .018, paper); box(group, x, .49, z + .34, .08, .28, .018, paper);
}

/** Furniture stays within the existing 16 × 11 m desk reservation, away from the central foot approach and fleet lane. */
function equipOffice(id: BusinessId, base: THREE.Group, stock: THREE.Group, textures: THREE.Texture[], color: number): void {
  if (id === 'taxi') {
    bench(base, -5.3, -5.2, timber);
    for (const x of [-7.4, -3.2]) box(base, x, 1.45, -5.4, .1, 2.9, .1, iron);
    box(base, -5.3, 2.94, -4.7, 4.6, .16, 2.6, color);
    for (let i = 0; i < 9; i++) box(base, -7.3 + i * .5, 3.04, -4.7, .25, .04, 2.6, i % 2 ? iron : color);
    box(base, 4.6, .95, -4.6, 1.8, 1.9, .7, iron);
    lettering(base, textures, ['CROSS TOWN', 'RADIO / KEYS'], color, 4.6, 1.46, -4.24, 1.64, .65);
    for (let i = 0; i < 4; i++) { box(stock, 4.15 + i * .3, 1.02, -3.95, .18, .28, .17, color); box(stock, 4.15 + i * .3, 1.23, -3.95, .02, .18, .02, iron); }
    lettering(base, textures, ['NEIGHBORHOOD FARES', 'PLEASE WAIT HERE'], color, -5.3, 2.65, -3.38, 3.7, .52);
  } else if (id === 'medical') {
    const bed = new THREE.Group(); bed.position.set(4.7, 0, -4.4); bed.rotation.y = Math.PI / 2; base.add(bed); stretcher(bed);
    box(base, -5.2, 1, -5, 2.1, 2, .8, 0xc0cec5); box(base, -5.2, 1.1, -4.58, .06, .85, .05, iron);
    lettering(base, textures, ['BEACON DISPATCH', 'CLEAN EQUIPMENT'], color, -5.2, 2.38, -4.6, 3.6, .76);
    supplyCase(stock, 3.2, -3.6, 0x78968c); supplyCase(stock, 6.1, -3.6, 0x597c83);
    for (let i = 0; i < 3; i++) box(base, -6.4 + i * .4, .32, -3.6, .24, .58, .28, 0xb4c7c1);
  } else if (id === 'recovery') {
    const chest = new THREE.Group(); chest.position.set(4.7, 0, -3.5); base.add(chest); trolley(chest, color);
    box(base, -5.2, .85, -5.2, 3.8, .16, 1.1, timber);
    for (const x of [-6.8, -3.6]) box(base, x, .4, -5.2, .12, .8, .9, iron);
    for (let i = 0; i < 3; i++) { box(base, -6.2 + i * .8, 1.03, -5.2, .58, .25, .5, i % 2 ? 0x778786 : iron); box(base, -6.2 + i * .8, 1.19, -5.2, .19, .06, .13, paper); }
    lettering(base, textures, ['PATCHWORK', 'DIAGNOSE. REPAIR. ROAD TEST.'], color, -5.2, 1.97, -5.6, 4, .9);
    for (let i = 0; i < 3; i++) { box(stock, 3.7 + i * .84, .32, -5.2, .69, .6, .69, 0x303535); box(stock, 3.7 + i * .84, .63, -5.2, .3, .03, .3, steel); }
    box(stock, 5.7, .18, -3.2, .24, .3, 1.2, color); box(stock, 5.7, .64, -3.7, .06, 1.05, .06, iron);
  } else {
    for (const x of [-6.4, -3.8]) {
      for (const side of [-.9, .9]) box(base, x + side, .92, -5.1, .08, 1.8, .78, iron);
      for (const y of [.15, .88, 1.6]) box(base, x, y, -5.1, 1.9, .1, .85, timber);
    }
    lettering(base, textures, ['OUTBOUND', 'ROUTE ORDER'], color, -6.4, 2.15, -4.66, 1.9, .65);
    lettering(base, textures, ['RETURNS', 'CHECK ADDRESS'], color, -3.8, 2.15, -4.66, 1.9, .65);
    const parcels = new THREE.Group(); parcels.position.set(4.7, 0, -4.6); stock.add(parcels); parcelStack(parcels);
    box(base, 5.8, .25, -2.9, .8, .12, .65, iron); box(base, 5.8, .93, -3.17, .8, 1.4, .08, steel);
    for (const x of [5.35, 6.25]) box(base, x, .2, -3.13, .18, .35, .35, iron);
    for (let i = 0; i < 3; i++) { box(stock, -6.95 + i * .54, 1.12, -5.1, .45, .4, .6, 0x9b7b54); box(stock, -6.95 + i * .54, 1.33, -5.1, .09, .02, .6, paper); }
  }
}

function goodsAboard(steps: readonly BusinessStep[], current: number): boolean {
  let loaded = false;
  for (let i = 0; i < current; i++) {
    if (steps[i].action === 'load') loaded = true;
    if (steps[i].action === 'deliver') {
      const following = steps.slice(i + 1).find(step => step.action === 'load' || step.action === 'deliver' || step.action === 'return');
      if (!following || following.action !== 'deliver') loaded = false;
    }
  }
  return loaded;
}

/** Desks, progression and handoffs derive from simulation state; decorative actors never own gameplay state. */
export function createBusinessMarkers(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'owned-businesses'; scene.add(root);
  const textures: THREE.Texture[] = [];
  const offices = BUSINESS_PROPERTIES.map(business => {
    const group = new THREE.Group(); group.position.set(business.desk.x, .03, business.desk.z); root.add(group);
    const contact = createCharacterMesh(business.color, 'civilian', business.id === 'medical' ? 'clinic' : business.id === 'recovery' ? 'overalls' : 'coat');
    contact.name = business.contact; contact.position.set(0, 0, -1.35); contact.rotation.y = Math.PI; group.add(contact);
    box(group, 1.6, .87, -1.9, 1.55, .13, .88, 0x8a7054);
    for (const x of [.97, 2.23]) box(group, x, .43, -1.9, .08, .84, .65, iron);
    box(group, 1.55, .97, -1.9, .63, .045, .5, paper);
    box(group, 2.08, 1.06, -2.04, .33, .26, .32, iron); box(group, 2.08, 1.29, -2.04, .02, .24, .02, iron);
    for (let i = 0; i < 3; i++) box(group, 1.55, 1, -2.04 + i * .09, .4, .01, .018, iron);
    const board = statusBoard(group, business.id, business.color); textures.push(board.texture);
    const crew = createCharacterMesh(business.color, 'civilian', business.id === 'medical' ? 'clinic' : 'overalls');
    crew.position.set(-7.8, 0, -3.3); group.add(crew);
    const stock = new THREE.Group(); group.add(stock); equipOffice(business.id, group, stock, textures, business.color);
    const bay = new THREE.Group(); bay.position.set(business.bay.x - business.desk.x, .01, business.bay.z - business.desk.z); bay.rotation.y = -business.heading; group.add(bay);
    for (const x of [-1.9, 1.9]) box(bay, x, .015, 0, .12, .025, 8.1, business.color);
    box(bay, 0, .015, 4, 3.85, .025, .14, business.color);
    lettering(bay, textures, ['COMPANY', 'DISPATCH'], business.color, 0, .045, -2.6, 3.4, 1.15, true);
    // Merge stock before the office so its progression visibility stays independent.
    batchProps(stock); batchProps(group);
    return { business, group, contact, crew, stock, board };
  });
  const hospital = new THREE.Group(); hospital.name = 'vesper-general-handover'; hospital.position.set(VESPER_HOSPITAL.position.x, .03, VESPER_HOSPITAL.position.z); root.add(hospital);
  bench(hospital, -5.5, -3.8, 0x72938f);
  lettering(hospital, textures, ['VESPER GENERAL', 'PATIENT TRANSFERS', 'KEEP HANDOVER BAY CLEAR'], 0xa8c8bf, -5.5, 2.25, -4.4, 4.3, 1.6);
  for (const x of [-7.35, -3.65]) box(hospital, x, 1.1, -4.4, .1, 2.2, .1, iron);
  const hospitalBed = new THREE.Group(); hospitalBed.position.set(5.5, 0, -3.5); hospital.add(hospitalBed); stretcher(hospitalBed);
  for (const x of [-2.3, 2.3]) box(hospital, x, .015, .4, .12, .025, 6.6, 0x9ebfb4);
  for (let i = 0; i < 4; i++) box(hospital, -1.8 + i * 1.2, .015, 3.6, .6, .025, .12, 0x9ebfb4);
  batchProps(hospital);
  const hospitalStaff = createCharacterMesh(0x72938f, 'civilian', 'clinic'); hospitalStaff.position.set(4.4, 0, -1.8); hospital.add(hospitalStaff);
  const destination = new THREE.Group(); root.add(destination);
  const passenger = createCharacterMesh(0x9e987f, 'civilian', 'coat'); destination.add(passenger);
  const medic = createCharacterMesh(0x91aaa1, 'civilian', 'clinic'); destination.add(medic);
  const patientBed = new THREE.Group(); stretcher(patientBed); batchProps(patientBed); destination.add(patientBed);
  const parcels = new THREE.Group(); parcelStack(parcels); batchProps(parcels); destination.add(parcels);
  const tools = new THREE.Group();
  box(tools, 0, .28, 0, .88, .5, .58, 0xa77548); box(tools, 0, .58, 0, .37, .09, .1, iron);
  box(tools, .66, .12, .18, .36, .2, .3, 0x8faaa7); batchProps(tools); destination.add(tools);
  const mechanic = createCharacterMesh(0xae8a56, 'worker'); destination.add(mechanic);
  const onboard = new THREE.Group(); onboard.name = 'business-onboard-manifest'; root.add(onboard);
  const seated = new THREE.Group(); onboard.add(seated);
  box(seated, 0, .87, 0, .39, .5, .3, 0x9e987f); box(seated, 0, 1.25, -.03, .27, .28, .26, 0xc59a7d);
  box(seated, 0, 1.4, -.01, .29, .08, .27, 0x4c4840); box(seated, 0, .7, -.18, .4, .15, .39, iron);
  for (const x of [-.23, .23]) box(seated, x, .86, -.1, .12, .13, .3, 0x9e987f);
  batchProps(seated);
  const onboardGoods = new THREE.Group(); onboard.add(onboardGoods);
  box(onboardGoods, 0, .36, 0, .86, .6, .65, 0x9b7b54); box(onboardGoods, 0, .67, 0, .13, .025, .66, paper);
  box(onboardGoods, 0, .4, .334, .28, .2, .02, paper); batchProps(onboardGoods);
  const localDoor = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    update(state: GameState, focus: Vec2, title: boolean) {
      root.visible = !title; if (title) return;
      for (const office of offices) {
        office.group.visible = Math.hypot(office.business.desk.x - focus.x, office.business.desk.z - focus.z) < 190;
        if (!office.group.visible) continue;
        const record = state.businesses.records[office.business.id];
        const tier = !record.owned ? 0 : record.chapter >= 5 ? 3 : record.chapter >= 3 ? 2 : 1;
        office.board.update(tier, record.chapter, state.businesses.active?.businessId === office.business.id, record.treasury >= office.business.incomeCap);
        office.crew.visible = tier >= 2; office.stock.visible = tier >= 3;
        poseCharacter(office.contact, state.time * .7, .025); if (office.crew.visible) poseCharacter(office.crew, state.time * .8, .035);
      }
      hospital.visible = Math.hypot(VESPER_HOSPITAL.position.x - focus.x, VESPER_HOSPITAL.position.z - focus.z) < 190;
      if (hospital.visible) poseCharacter(hospitalStaff, state.time * .8, .025);
      const run = state.businesses.active, mission = run && businessMission(run.businessId, run.missionId), step = run && mission?.steps[run.step];
      const company = run && state.vehicles.find(car => car.id === run.vehicleId);
      destination.visible = !!run && !run.suspended && !!step && step.action !== 'return';
      onboard.visible = !!run && !run.suspended && !!company && !!mission && Math.hypot(company.x - focus.x, company.z - focus.z) < 150;
      if (onboard.visible && company && mission && run) {
        onboard.position.set(company.x, .03, company.z); onboard.rotation.y = -company.heading;
        let passengerAboard = false;
        for (const completed of mission.steps.slice(0, run.step)) {
          if (completed.action === 'pickup') passengerAboard = true;
          if (completed.action === 'dropoff') passengerAboard = false;
        }
        seated.visible = passengerAboard && !(step?.action === 'dropoff' && run.dwell > 0);
        seated.position.set(run.businessId === 'medical' ? 0 : vehicleSpec(company).width * .2, 0, run.businessId === 'medical' ? .65 : .4);
        onboardGoods.visible = goodsAboard(mission.steps, run.step);
        onboardGoods.position.set(0, .48, vehicleSpec(company).length * .23);
      }
      if (!destination.visible || !step || !run) return;
      const customer = run.serviceVehicleId ? state.vehicles.find(car => car.id === run.serviceVehicleId) : undefined;
      const at = customer ?? step.position;
      destination.visible = Math.hypot(at.x - focus.x, at.z - focus.z) < 150;
      if (!destination.visible) return;
      destination.position.set(at.x, .03, at.z); destination.rotation.y = customer ? -customer.heading : 0;
      const medical = run.businessId === 'medical', pickup = step.action === 'pickup', dropoff = step.action === 'dropoff';
      const handoff = Math.min(1, run.dwell / Math.max(.01, step.holdSeconds ?? 2));
      passenger.visible = !medical && (pickup || dropoff && handoff > 0);
      passenger.position.set(2.4, 0, -.4);
      if (passenger.visible && company && handoff > 0) {
        // Follow the actual stopped vehicle's passenger door, avoiding a duplicate passenger at drop-off.
        localDoor.set(vehicleSpec(company).width / 2 + .55, 0, .35).applyAxisAngle(up, -company.heading);
        localDoor.x += company.x - at.x; localDoor.z += company.z - at.z;
        const blend = pickup ? handoff : 1 - handoff;
        passenger.position.lerp(localDoor, blend); passenger.rotation.y = Math.atan2(localDoor.x - 2.4, localDoor.z + .4) + (dropoff ? Math.PI : 0);
      }
      medic.visible = medical && (pickup || dropoff); medic.position.set(3.1, 0, -1.1);
      patientBed.visible = medical && pickup; patientBed.position.set(2.3, 0, .7);
      parcels.visible = step.action === 'load' || step.action === 'deliver'; parcels.position.set(2.5, 0, 0);
      const repair = step.action === 'inspect' || step.action === 'repair';
      tools.visible = mechanic.visible = repair; tools.position.set(2.6, 0, 1.6); mechanic.position.set(2.5, 0, -.7);
      poseCharacter(passenger, state.time * 6, handoff > 0 && handoff < 1 ? .6 : 0);
      for (const actor of [medic, mechanic]) if (actor.visible) poseCharacter(actor, state.time * .7, .03);
    },
    dispose() { textures.forEach(texture => texture.dispose()); disposeModel(root); },
  };
}
