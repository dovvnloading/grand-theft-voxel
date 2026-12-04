import * as THREE from 'three';
import { dispatchOffice, yardEvacuating } from '../dispatch-office';
import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { canRecoverBag, satchelDrop } from '../core/prologue';
import type { GameState, Vec2 } from '../core/types';
import { WORLD } from '../world';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

/** Props use the same curb and workbench as the simulation's interactions. */
export function createPrologueSet(scene: THREE.Scene) {
  const root = new THREE.Group(), phone = new THREE.Group(), desk = new THREE.Group();
  phone.position.set(HARBOR_PHONE.x, 0, HARBOR_PHONE.z);
  desk.position.set(DENNY_DESK.x, 0, DENNY_DESK.z);
  root.add(phone, desk); scene.add(root);
  const geometry = new THREE.BoxGeometry();
  const material = (color: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness: metalness ? .46 : .86, metalness });
  const steel = material(0x829798, .65), iron = material(0x273938, .48), enamel = material(0x287e88, .25);
  const black = material(0x172527), wood = material(0x795c3e), paper = material(0xe2c897), brass = material(0xb28b53, .55);
  const light = new THREE.MeshStandardMaterial({ color: 0xb0efdf, emissive: 0x43d8bd });
  const worklight = new THREE.MeshStandardMaterial({ color: 0xffe9aa, emissive: 0xf4ba67, emissiveIntensity: 1.2 });
  const box = (parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  box(phone, steel, 0, .1, 0, 1.18, .2, .92);
  box(phone, iron, 0, 1.3, .16, .36, 2.6, .4);
  box(phone, enamel, 0, 1.88, 0, 1.15, 1.57, .49);
  box(phone, steel, 0, 1.83, -.265, .88, 1.18, .11);
  for (const side of [-1, 1]) box(phone, enamel, side * .61, 2.26, -.24, .1, 1.03, .9);
  box(phone, enamel, 0, 2.83, -.15, 1.46, .17, 1.16);
  const enamelSign = document.createElement('canvas'); enamelSign.width = 256; enamelSign.height = 112;
  const ink = enamelSign.getContext('2d')!;
  ink.fillStyle = '#16474a'; ink.fillRect(0, 0, 256, 112);
  ink.strokeStyle = '#b4dbcf'; ink.lineWidth = 4; ink.strokeRect(6, 6, 244, 100);
  ink.fillStyle = '#e1f5df'; ink.font = 'bold 68px Arial'; ink.textAlign = 'center'; ink.fillText('PHONE', 128, 80, 218);
  const phoneTexture = new THREE.CanvasTexture(enamelSign); phoneTexture.colorSpace = THREE.SRGBColorSpace;
  const enamelPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .77), new THREE.MeshStandardMaterial({ map: phoneTexture, roughness: .48, emissiveMap: phoneTexture, emissive: 0x71948c, emissiveIntensity: .42 }));
  enamelPlate.rotation.x = -Math.PI / 2; enamelPlate.position.set(0, 2.923, -.16); phone.add(enamelPlate);
  box(phone, light, 0, 2.72, -.69, 1.19, .2, .075);
  box(phone, black, -.29, 1.89, -.42, .105, .6, .12);
  for (const height of [1.61, 2.17]) box(phone, black, -.29, height, -.44, .22, .17, .22);
  for (let i = 0; i < 12; i++) box(phone, black, .035 + i % 3 * .092, 1.96 - Math.floor(i / 3) * .085, -.34, .061, .052, .042);
  box(phone, black, .17, 2.18, -.34, .27, .05, .05);
  const cord = new THREE.CatmullRomCurve3([new THREE.Vector3(-.29,1.55,-.46), new THREE.Vector3(-.24,1.15,-.47), new THREE.Vector3(-.08,1.07,-.43), new THREE.Vector3(-.01,1.46,-.32)]);
  phone.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 12, .024, 5, false), black));
  // Wide enamel side stripe and canopy read at the driving camera's scale.
  for (const side of [-1, 1]) box(phone, steel, side * .62, 2.53, -.24, .11, .065, .9);
  const denny = createCharacterMesh(0x727d65, 'worker'); denny.position.set(-1.05, 0, -.62); denny.rotation.y = Math.PI * .78; desk.add(denny);
  box(desk, wood, .4, .98, -.36, 2.36, .17, 1.05);
  for (const x of [-.56, 1.36]) for (const z of [-.73, .02]) box(desk, iron, x, .47, z, .12, .94, .12);
  box(desk, iron, .4, .38, -.66, 2.04, .17, .13);
  box(desk, iron, 1.29, 1.76, -.77, .075, 1.45, .075);
  box(desk, steel, .99, 2.43, -.77, .68, .075, .09);
  box(desk, iron, .78, 2.37, -.76, .72, .12, .39);
  box(desk, worklight, .78, 2.28, -.76, .6, .05, .31);
  const ticket = new THREE.Group(); desk.add(ticket); ticket.position.set(-.12, 1.08, -.31); ticket.rotation.y = -.19;
  box(ticket, black, 0, .015, 0, .49, .035, .63);
  box(ticket, paper, .012, .041, .03, .44, .017, .53);
  box(ticket, brass, 0, .067, -.23, .27, .035, .09);
  for (let i = 0; i < 3; i++) box(ticket, wood, -.03, .055, .025 + i * .068, .27, .012, .015);
  const bag = new THREE.Group(), leather = material(0x76472d);
  box(bag, leather, 0, .23, 0, .79, .46, .41);
  box(bag, wood, 0, .36, -.23, .83, .19, .07); box(bag, brass, 0, .25, -.25, .085, .14, .06);
  for (const x of [-.16, .16]) box(bag, black, x, .52, 0, .07, .15, .08);
  box(bag, black, 0, .59, 0, .36, .06, .08); root.add(bag);
  const evidence = new THREE.Group(); desk.add(evidence);
  box(evidence, material(0x8a2627), .36, 1.13, -.16, .51, .13, .6);
  box(evidence, paper, .36, 1.13, .145, .46, .07, .016);
  box(evidence, black, .88, 1.09, -.15, .42, .055, .27);
  for (const x of [.78, .98]) box(evidence, paper, x, 1.121, -.15, .065, .009, .065);
  return {
    update(s: GameState, focus: Vec2, title: boolean) {
      phone.visible = !title && Math.hypot(focus.x - phone.position.x, focus.z - phone.position.z) < 110;
      const office = dispatchOffice(s.regional);
      desk.position.set(office.desk.x, 0, office.desk.z);
      desk.visible = !title && !yardEvacuating(s.regional) && Math.hypot(focus.x - office.desk.x, focus.z - office.desk.z) < 115;
      denny.visible = office.clerk === 'Denny';
      const ringing = s.mission.stage === 'offer' && !s.city.active && (s.mission.stageTime + 3.7) % 4 < .65;
      light.emissiveIntensity = ringing ? 2.5 : .42;
      if (desk.visible) poseCharacter(denny, s.time * .6, .035);
      ticket.visible = s.mission.stage === 'ticket' || s.mission.completed && !s.sideJob.active;
      evidence.visible = s.mission.completed && office.clerk === 'Denny';
      const crown = s.vehicles.find(v => v.id === 'crown');
      const spilled = crown && crown.health <= 0 && !s.mission.satchelRecovered && canRecoverBag(s.mission.stage);
      bag.visible = !title && (!!spilled || s.mission.stage === 'debrief' && desk.visible);
      if (bag.visible) {
        const p = spilled ? satchelDrop(crown!, WORLD) : DENNY_DESK;
        bag.position.set(p.x + (spilled ? 0 : .28), spilled ? .02 : 1.07, p.z + (spilled ? 0 : -.3));
      }
    },
    dispose() { phoneTexture.dispose(); disposeModel(root); },
  };
}
