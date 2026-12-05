import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** All fragments share one draw. Unselected templates collapse in the vertex shader. */
export const VEHICLE_DEBRIS_SHAPE = {
  chip: 0, panel: 1, door: 2, bumper: 3, wheel: 4, mirror: 5, trim: 6, glass: 7,
} as const;
export type VehicleDebrisShape = keyof typeof VEHICLE_DEBRIS_SHAPE;

export function vehicleDebrisGeometry(): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, shape: VehicleDebrisShape, tint = 0xffffff, surface = -1) => {
    const count = geometry.getAttribute('position').count, color = new THREE.Color(tint);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('debrisKind', new THREE.Float32BufferAttribute(new Float32Array(count).fill(VEHICLE_DEBRIS_SHAPE[shape]), 1));
    geometry.setAttribute('debrisMaterial', new THREE.Float32BufferAttribute(new Float32Array(count).fill(surface), 1));
    pieces.push(geometry);
  };
  const box = (shape: VehicleDebrisShape, w: number, h: number, d: number,
    x = 0, y = 0, z = 0, tint = 0xffffff, surface = -1, rotation = 0) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    if (rotation) geometry.rotateY(rotation);
    geometry.translate(x, y, z); add(geometry, shape, tint, surface);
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

  // The missing pane makes a door instantly readable even at the driving camera.
  box('door', .78, .57, .94, 0, -.21, 0);
  box('door', .64, .07, .94, 0, .46, 0, 0xc4c8c9, 3);
  box('door', .66, .43, .055, 0, .24, -.44, 0xabb1b2, 3);
  box('door', .66, .43, .055, 0, .24, .44, 0xabb1b2, 3);
  box('door', .93, .045, .19, .09, -.025, .22, 0x9da5a8, 3);
  box('door', .1, .35, .67, -.43, -.24, 0, 0x4b4d4a, 0);

  box('bumper', .68, .74, .65, 0, 0, -.11, 0xd7d8d4, 3);
  box('bumper', .20, .68, .86, -.40, -.04, .04, 0xb7bdbb, 3, -.28);
  box('bumper', .20, .68, .86, .40, .035, .04, 0xc3c6c1, 3, .35);
  box('bumper', .58, .18, .16, 0, .02, -.43, 0x313634, 1);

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

  box('mirror', .74, .68, .78, .12, .12, 0, 0xbac0bf, 0);
  box('mirror', .035, .56, .63, .51, .12, 0, 0xe3e7e3, 3);
  box('mirror', .60, .18, .21, -.22, -.31, 0, 0x343b3b, 1);
  box('trim', 1, .68, .43, 0, 0, 0, 0xabb2b4, 3);
  box('trim', .2, .91, .42, .39, .09, .16, 0x717a7b, 3, -.4);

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

  const geometry = mergeGeometries(pieces, false)!;
  pieces.forEach(piece => piece.dispose());
  return geometry;
}
