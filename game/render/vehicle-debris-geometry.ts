import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** All fragments share one draw. Unselected templates collapse in the vertex shader. */
export const VEHICLE_DEBRIS_SHAPE = {
  chip: 0, panel: 1, door: 2, bumper: 3, wheel: 4, mirror: 5, trim: 6, glass: 7,
  engine: 8, radiator: 9, exhaust: 10, fender: 11,
} as const;
export type VehicleDebrisShape = keyof typeof VEHICLE_DEBRIS_SHAPE;

export function vehicleDebrisGeometry(): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const templateBounds: THREE.Box3[] = [];
  const add = (geometry: THREE.BufferGeometry, shape: VehicleDebrisShape, tint = 0xffffff, surface = -1) => {
    const count = geometry.getAttribute('position').count, color = new THREE.Color(tint);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('debrisKind', new THREE.Float32BufferAttribute(new Float32Array(count).fill(VEHICLE_DEBRIS_SHAPE[shape]), 1));
    geometry.setAttribute('debrisMaterial', new THREE.Float32BufferAttribute(new Float32Array(count).fill(surface), 1));
    geometry.computeBoundingBox();
    (templateBounds[VEHICLE_DEBRIS_SHAPE[shape]] ??= new THREE.Box3()).union(geometry.boundingBox!);
    pieces.push(geometry);
  };
  const box = (shape: VehicleDebrisShape, w: number, h: number, d: number,
    x = 0, y = 0, z = 0, tint = 0xffffff, surface = -1, rotation = 0) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    if (rotation) geometry.rotateY(rotation);
    geometry.translate(x, y, z); add(geometry, shape, tint, surface);
  };
  const beam = (shape: VehicleDebrisShape, from: readonly [number, number, number],
    to: readonly [number, number, number], width: number, depth: number, tint: number, surface = 3) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const geometry = new THREE.BoxGeometry(width, direction.length(), depth);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    add(geometry, shape, tint, surface);
  };
  const tube = (shape: VehicleDebrisShape, from: readonly [number, number, number],
    to: readonly [number, number, number], radius: number, tint: number, open = false) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 6, 1, open);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    add(geometry, shape, tint, 3);
  };

  const chip = new THREE.BoxGeometry(1, 1, 1);
  const chipPosition = chip.getAttribute('position');
  for (let i = 0; i < chipPosition.count; i++) {
    const x = chipPosition.getX(i), y = chipPosition.getY(i), z = chipPosition.getZ(i);
    chipPosition.setXYZ(i, x * (z > 0 ? .72 : 1), y + x * .17, z * (y > 0 ? .82 : 1));
  }
  chip.computeVertexNormals(); add(chip, 'chip');

  // A folded sheet with rolled edges, rather than another stretched solid cube.
  const panel = new THREE.BoxGeometry(1, .48, 1, 3, 1, 3);
  const panelPosition = panel.getAttribute('position');
  for (let i = 0; i < panelPosition.count; i++) {
    const x = panelPosition.getX(i), y = panelPosition.getY(i), z = panelPosition.getZ(i);
    panelPosition.setXYZ(i, x, y + Math.max(0, x + .08) * .6 - Math.max(0, -z - .12) * .27, z);
  }
  panel.computeVertexNormals(); add(panel, 'panel');
  box('panel', .95, .21, .035, 0, .05, -.47, 0xaaaeb0, 3);
  box('panel', .035, .18, .88, -.47, .04, 0, 0xb7b9b8, 3);
  // Bent reinforcement ribs and broken mounting tabs read on the underside as it tumbles.
  beam('panel', [-.35, -.22, -.34], [.34, -.11, .32], .04, .065, 0x747b80);
  beam('panel', [-.32, -.18, .30], [.32, -.12, -.31], .045, .06, 0x858b8f);
  box('panel', .12, .12, .08, -.31, -.23, .44, 0x686e72, 3, -.35);
  box('panel', .09, .10, .13, .34, -.21, -.42, 0x85898b, 3, .25);

  // The missing pane makes a door instantly readable even at the driving camera.
  const doorSkin = new THREE.BoxGeometry(.78, .57, .94, 1, 2, 3);
  const doorPosition = doorSkin.getAttribute('position');
  for (let i = 0; i < doorPosition.count; i++) {
    const x = doorPosition.getX(i), y = doorPosition.getY(i), z = doorPosition.getZ(i);
    const crease = Math.max(0, 1 - Math.abs(z + .08) * 2.8) * Math.max(0, 1 - Math.abs(y) * 2.2);
    doorPosition.setXYZ(i, x - crease * .22, y - .21 + z * .035, z);
  }
  doorSkin.computeVertexNormals(); add(doorSkin, 'door');
  box('door', .64, .07, .94, 0, .46, 0, 0xc4c8c9, 3);
  box('door', .66, .43, .055, 0, .24, -.44, 0xabb1b2, 3);
  beam('door', [-.02, .025, .44], [-.17, .44, .44], .62, .055, 0xabb1b2);
  box('door', .93, .045, .19, .09, -.025, .22, 0x9da5a8, 3);
  box('door', .1, .35, .67, -.43, -.24, 0, 0x3a3b3d, 1);
  box('door', .13, .055, .22, -.48, -.15, .08, 0x6b6e72, 3);
  box('door', .95, .025, .80, 0, -.475, 0, 0x9a9c9c, 3);
  for (const y of [-.38, -.10]) box('door', .35, .075, .09, -.23, y, -.47, 0x6c7074, 3);

  box('bumper', .68, .74, .65, 0, 0, -.11, 0xd7d8d4, 3);
  box('bumper', .20, .68, .86, -.40, -.04, .04, 0xb7bdbb, 3, -.28);
  box('bumper', .20, .68, .86, .40, .035, .04, 0xc3c6c1, 3, .35);
  box('bumper', .58, .18, .16, 0, .02, -.43, 0x313634, 1);
  beam('bumper', [-.27, -.21, .08], [-.31, -.36, .40], .055, .15, 0x777b7e);
  beam('bumper', [.27, -.21, .08], [.34, -.30, .43], .055, .15, 0x777b7e);

  const tire = new THREE.TorusGeometry(.36, .14, 6, 12);
  tire.rotateY(Math.PI / 2); tire.scale(3.55, 1, 1); add(tire, 'wheel', 0x454744, 1);
  const barrel = new THREE.CylinderGeometry(.25, .25, .70, 10, 1, true);
  barrel.rotateZ(Math.PI / 2); add(barrel, 'wheel', 0xc3c7c8, 3);
  const hub = new THREE.CylinderGeometry(.105, .105, .80, 8);
  hub.rotateZ(Math.PI / 2); add(hub, 'wheel', 0x8c969a, 3);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.BoxGeometry(.12, .46, .045);
    spoke.rotateX(i * Math.PI / 5); spoke.translate(.30, 0, 0); add(spoke, 'wheel', 0x9ea7a8, 3);
  }
  // Sparse shoulder blocks survive soot and give a rolling tire a directional read.
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const tread = new THREE.BoxGeometry(.55, .035, .12);
    tread.translate(0, .485, 0); tread.rotateX(angle); add(tread, 'wheel', 0x292b2d, 1);
  }
  const tornBead = new THREE.TorusGeometry(.275, .022, 3, 8, Math.PI * 1.35);
  tornBead.rotateY(Math.PI / 2); tornBead.translate(-.37, 0, 0); add(tornBead, 'wheel', 0x777d81, 3);

  box('mirror', .74, .68, .78, .12, .12, 0, 0xbac0bf, 0);
  box('mirror', .035, .56, .63, .51, .12, 0, 0xe3e7e3, 3);
  box('mirror', .60, .18, .21, -.22, -.31, 0, 0x343b3b, 1);
  box('trim', 1, .68, .43, 0, 0, 0, 0xabb2b4, 3);
  box('trim', .2, .91, .42, .39, .09, .16, 0x717a7b, 3, -.4);

  // The engine is a dense mechanical object, with separate banks, sump and pulleys.
  // Small ribs are intentionally broad enough to read at the driving camera.
  box('engine', .64, .50, .62, 0, -.05, -.025, 0x62696e, 3);
  box('engine', .46, .16, .54, 0, -.36, -.015, 0x34383c, 3);
  box('engine', .19, .18, .55, 0, .32, -.055, 0x929698, 3);
  for (const side of [-1, 1]) {
    const bank = new THREE.BoxGeometry(.25, .15, .73);
    bank.rotateZ(-side * .25); bank.translate(side * .225, .20, -.04); add(bank, 'engine', 0x9ea1a0, 3);
    for (let rib = 0; rib < 4; rib++) {
      const z = -.30 + rib * .17;
      box('engine', .28, .045, .035, side * .23, .295, z, 0x646b70, 3);
      beam('engine', [side * .31, .12, z], [side * .43, -.21, z + .075], .075, .07, 0x6a625d);
    }
    box('engine', .16, .08, .16, side * .40, -.26, .17, 0x60666a, 3, side * .23);
  }
  tube('engine', [0, -.06, -.47], [0, -.06, -.36], .15, 0x373c41);
  tube('engine', [0, -.03, .29], [0, -.03, .46], .20, 0x717679);
  beam('engine', [-.15, .32, .04], [.15, .38, .04], .09, .12, 0x2c3033, 1);

  // Exposed fins and a bent four-bladed fan identify the radiator independently of paint.
  box('radiator', .76, .71, .13, 0, -.02, -.09, 0x34393d, 3);
  for (let fin = 0; fin < 7; fin++) {
    const x = -.33 + fin * .11;
    box('radiator', .035, .69, .20, x, -.02, -.06 + Math.abs(x) * .19, 0x858c90, 3);
  }
  for (let cross = 0; cross < 3; cross++)
    box('radiator', .73, .025, .25, 0, -.25 + cross * .23, -.03, 0x565c61, 3);
  beam('radiator', [-.46, .39, 0], [.44, .43, .05], .08, .22, 0x878c8f);
  beam('radiator', [-.43, -.43, 0], [.43, -.38, -.03], .075, .22, 0x6b7378);
  box('radiator', .09, .79, .29, -.43, -.015, .02, 0x555c62, 3);
  box('radiator', .09, .77, .29, .43, -.01, .02, 0x555c62, 3, -.15);
  tube('radiator', [0, -.01, .19], [0, -.01, .41], .095, 0x52595f);
  for (let blade = 0; blade < 4; blade++) {
    const fan = new THREE.BoxGeometry(.13, .27, .065);
    fan.rotateY(.35); fan.translate(.055, .17, .32); fan.rotateZ(blade * Math.PI / 2);
    add(fan, 'radiator', 0x676d70, 3);
  }
  tube('radiator', [-.32, .37, -.05], [-.37, .48, -.16], .055, 0x5d6266, true);

  // Thin-walled muffler and a kinked open pipe; no solid rectangular exhaust brick.
  const muffler = new THREE.CylinderGeometry(.31, .31, .54, 8, 1);
  muffler.rotateX(Math.PI / 2); muffler.scale(1, .65, 1); muffler.translate(0, 0, -.07);
  add(muffler, 'exhaust', 0x7e8182, 3);
  for (const z of [-.32, .18]) {
    const seam = new THREE.TorusGeometry(.315, .018, 3, 8);
    seam.scale(1, .65, 1); seam.translate(0, 0, z); add(seam, 'exhaust', 0xa2a5a4, 3);
  }
  tube('exhaust', [-.06, 0, -.34], [-.12, -.025, -.49], .09, 0x62676a, true);
  tube('exhaust', [.07, 0, .20], [.15, -.07, .35], .09, 0x656b6e);
  tube('exhaust', [.15, -.07, .35], [.25, -.07, .47], .09, 0x656b6e, true);
  box('exhaust', .04, .25, .07, -.24, .22, .10, 0x686d70, 3, -.3);

  // A thin, folded wheel-arch skin. Shared angular endpoints keep each faceted
  // segment contiguous while the irregular outer edge makes the tear legible.
  const archPoint = (step: number, inner: boolean, x: number): [number, number, number] => {
    const angle = step / 7 * Math.PI;
    const radius = inner ? .35 : step === 2 || step === 5 ? .465 : .50;
    return [x + Math.sin(angle * 2) * .13, -.12 + Math.sin(angle) * radius,
      Math.cos(angle) * radius];
  };
  for (let segment = 0; segment < 7; segment++) {
    const vertices = [-.20, .20].flatMap(x => [archPoint(segment, false, x), archPoint(segment + 1, false, x),
      archPoint(segment + 1, true, x), archPoint(segment, true, x)]).flat();
    const arch = new THREE.BufferGeometry();
    arch.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    arch.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(16), 2));
    arch.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5,
      1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]);
    arch.computeVertexNormals(); add(arch, 'fender');
    if (segment % 2 === 0) beam('fender', archPoint(segment, true, .21), archPoint(segment + 1, true, .21),
      .11, .025, 0xb2b5b4);
  }
  box('fender', .65, .21, .065, -.035, -.21, -.46, 0xffffff, 0, -.23);
  box('fender', .71, .16, .07, .06, -.18, .46, 0xb0b4b7, 3, .3);

  // A triangular prism gives glass a sharp silhouette and an actual thin edge.
  const glass = new THREE.BufferGeometry();
  const vertices = [
    -.5, -.5, -.15, .5, -.3, -.15, -.14, .5, -.15,
    -.5, -.5, .15, -.14, .5, .15, .5, -.3, .15,
    -.5, -.5, -.15, -.5, -.5, .15, .5, -.3, .15,
    -.5, -.5, -.15, .5, -.3, .15, .5, -.3, -.15,
    .5, -.3, -.15, .5, -.3, .15, -.14, .5, .15,
    .5, -.3, -.15, -.14, .5, .15, -.14, .5, -.15,
    -.14, .5, -.15, -.14, .5, .15, -.5, -.5, .15,
    -.14, .5, -.15, -.5, -.5, .15, -.5, -.5, -.15,
  ];
  glass.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  glass.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
  glass.computeVertexNormals(); glass.setIndex(Array.from({ length: vertices.length / 3 }, (_, i) => i));
  add(glass, 'glass', 0xd1dbe1, 2);

  // Physics uses the part's dimensions as its oriented bounds. Normalize whole
  // templates together, including bent brackets, so their contact face stays on
  // the road when they settle instead of leaving a rim or pipe below the surface.
  const bounds = templateBounds.map(bound => ({ center: bound.getCenter(new THREE.Vector3()),
    size: bound.getSize(new THREE.Vector3()) }));
  for (const piece of pieces) {
    const { center, size } = bounds[piece.getAttribute('debrisKind').getX(0)];
    piece.translate(-center.x, -center.y, -center.z);
    piece.scale(1 / Math.max(.001, size.x), 1 / Math.max(.001, size.y), 1 / Math.max(.001, size.z));
  }
  const geometry = mergeGeometries(pieces, false)!;
  pieces.forEach(piece => piece.dispose());
  return geometry;
}
