import * as THREE from 'three';
import { HELIPADS, type Helipad } from '../helicopter-content';
import type { CityBox } from './district-architecture';
import { Finish } from './city-surfaces';

type Sign = (text: string, x: number, y: number, z: number, width: number, height: number,
  color: string, background?: string, flat?: boolean) => THREE.Mesh;
type Pool = (x: number, z: number, color: number, size?: number, strength?: number, stretch?: number, height?: number) => void;

/** Two small working aviation sites, authored in the city's shared geometry
 * batches. Only the windsocks move; all ground detail stays cheap to render. */
export function buildHelipads(root: THREE.Group, box: CityBox, sign: Sign, pool: Pool) {
  const windsocks: THREE.Group[] = [];
  const sockGeometry = Array.from({ length: 5 }, (_, n) => new THREE.CylinderGeometry(.35 - (n + 1) * .045, .35 - n * .045, 1, 8, 1, true));
  const cloth = [0xe8d8b8, 0xc76d3b].map(color => new THREE.MeshStandardMaterial({ color, roughness: .96, side: THREE.DoubleSide }));
  const metal = new THREE.MeshStandardMaterial({ color: 0x566762, roughness: .72, metalness: .25 });
  const ringGeometry = new THREE.TorusGeometry(.35, .035, 5, 12);

  const line = (color: number, x0: number, z0: number, x1: number, z1: number, width: number, y = .175) =>
    box(color, (x0 + x1) / 2, y, (z0 + z1) / 2, width, .018, Math.hypot(x1 - x0, z1 - z0), 0, Math.atan2(x1 - x0, z1 - z0));

  function apron(pad: Helipad) {
    const { x, z, radius } = pad, size = radius * 2 + 3.2;
    // Separate slabs, inset drains and worn paint catch the same weather and
    // district lighting as the surrounding streets.
    box(0x686e64, x, .11, z, size + .7, .12, size + .7, 0, 0, Finish.paving);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const tone = [0x777b6f, 0x72796d, 0x7b8073, 0x75796d][(row * 3 + col) % 4];
      box(tone, x - size / 2 + (col + .5) * size / 4, .16, z - size / 2 + (row + .5) * size / 4,
        size / 4 - .04, .045, size / 4 - .04, 0, 0, Finish.paving);
    }
    // The landing ring is a faceted twelve-sided marking, keeping the voxel
    // silhouette clear at the normal overhead camera scale.
    for (let n = 0; n < 12; n++) {
      const a = n * Math.PI / 6, b = (n + 1) * Math.PI / 6;
      line(0xd7d3b7, x + Math.cos(a) * radius * .84, z + Math.sin(a) * radius * .84,
        x + Math.cos(b) * radius * .84, z + Math.sin(b) * radius * .84, .28, .195);
      if (n % 3 === 0) {
        line(pad.color, x + Math.cos(a) * radius * 1.01, z + Math.sin(a) * radius * 1.01,
          x + Math.cos(b) * radius * 1.01, z + Math.sin(b) * radius * 1.01, .4, .195);
      }
    }
    for (const dx of [-1.9, 1.9]) box(0xe3dfc3, x + dx, .2, z, .8, .025, 5.3);
    box(0xe3dfc3, x, .2, z, 4.6, .025, .8);
    // Flush tie-down sockets and worn skid marks give the empty apron a
    // working history without putting new obstructions in its landing area.
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const xx = x + side * radius * .55, zz = z + end * radius * .56;
      box(0x535e56, xx, .192, zz, .48, .012, .48);
      box(0x929b8b, xx, .202, zz, .25, .01, .07);
      for (const bolt of [-1, 1]) box(0xa0a390, xx + bolt * .16, .202, zz, .045, .01, .045);
    }
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1, zz = z - 2.6 + Math.floor(i / 2) * .95;
      line(i % 3 ? 0x62695e : 0x6c7164, x + side * 1.3, zz, x + side * 1.36, zz + .38 + (i % 3) * .13, .055, .193);
    }
    for (let n = 0; n < 8; n++) {
      const angle = n * Math.PI / 4, lampX = x + Math.sin(angle) * (radius + .9), lampZ = z + Math.cos(angle) * (radius + .9);
      box(0x384b46, lampX, .25, lampZ, .48, .23, .48);
      box(0x8fe4be, lampX, .39, lampZ, .29, .08, .29, .45);
    }
    pool(x, z, pad.color, size * 1.35, .12, 1, .4);
    const clearZ = z + radius + 2;
    for (let n = 0; n < 7; n++) line(0xbfb78d, x - 5 + n * 1.5, clearZ + .2, x - 4.2 + n * 1.5, clearZ + 1.4, .24, .14);
    // A continuous marked lane connects the apron to a real public sidewalk.
    const laneStart = clearZ + 3, laneEnd = pad.approach.z - 2;
    for (const dx of [-3.1, 3.1]) line(pad.color, x + dx, laneStart, x + dx, laneEnd, .16, .12);
    for (let zz = laneStart + 2; zz < laneEnd - 1; zz += 3.8) {
      line(0xd0c8a6, x - .7, zz + .8, x, zz, .15, .12);
      line(0xd0c8a6, x + .7, zz + .8, x, zz, .15, .12);
    }
    sign(pad.site === 'hospital' ? 'AIR TRANSFER' : 'KEEP CLEAR', x, .22, z + radius - 2.1, 7.1, 1.45, '#d6d1ae');
    sign(pad.site === 'hospital' ? '01' : '02', x, .22, z - radius + 2.4, 2.2, 1.9, '#d6d1ae');
    // Recessed drainage grates stay outside the safe skid touchdown area.
    for (const side of [-1, 1]) {
      const xx = x + side * (radius + 1.3);
      box(0x394741, xx, .19, z, .42, .025, 3.2);
      for (let n = 0; n < 12; n++) box(0x899084, xx, .21, z - 1.4 + n * .25, .37, .025, .07);
    }

    const poleX = x + radius + 1.6, poleZ = z - radius - 1.3;
    box(0x465b55, poleX, 2.9, poleZ, .13, 5.8, .13);
    box(0xc2baa1, poleX, .26, poleZ, .7, .4, .7);
    const pivot = new THREE.Group(); pivot.position.set(poleX, 5.7, poleZ); root.add(pivot); windsocks.push(pivot);
    const ring = new THREE.Mesh(ringGeometry, metal); ring.rotation.y = Math.PI / 2; pivot.add(ring);
    for (let n = 0; n < 5; n++) {
      const sock = new THREE.Mesh(sockGeometry[n], cloth[n % 2]);
      const start = new THREE.Vector3(n * .36, -.02 * n * n, 0);
      const end = new THREE.Vector3((n + 1) * .36, -.02 * (n + 1) * (n + 1), 0);
      const direction = end.clone().sub(start);
      sock.scale.y = direction.length();
      sock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      sock.position.copy(start).add(end).multiplyScalar(.5);
      sock.castShadow = true; pivot.add(sock);
    }
  }

  for (const pad of HELIPADS) apron(pad);

  // Vesper General's transfer bay shares its existing hospital building. A
  // low sign and striping distinguish it from the public admissions entrance.
  box(0x43685d, -272.7, 1.05, -485.3, 3.8, 1.7, .4);
  sign('AIR TRANSFER', -272.7, 1.24, -485.07, 3.25, .62, '#d6e6ce', '#35594e', false);
  box(0xd7d9bd, -272.7, 2.05, -485.3, 1.8, .27, .35);
  for (let n = 0; n < 5; n++) line(0xc5cdb2, -277 + n, -502.3, -277 + n, -499.5, .36, .13);

  // Working harbor hangar: broad roller doors, service hatch, hazard jambs,
  // soffit lamps and a separate operations cabin leave the apron unobstructed.
  for (const dx of [-10, 5]) {
    box(0x273d3b, 518 + dx, 2.75, 29.12, 12.6, 5.3, .2);
    for (let n = 0; n < 14; n++) box(n % 4 === 0 ? 0x657c72 : 0x526b62, 518 + dx, .5 + n * .34, 29.26, 12.2, .26, .12);
    for (const side of [-1, 1]) {
      box(0x344c44, 518 + dx + side * 6.6, 2.75, 29.3, .55, 5.5, .55);
      for (let n = 0; n < 7; n++) box(n % 2 ? 0x323c37 : 0xd3a75e, 518 + dx + side * 6.6, .3 + n * .4, 29.6, .54, .37, .05);
    }
    box(0xdbc999, 518 + dx, 5.7, 29.6, 2.1, .18, .5, .45);
    pool(518 + dx, 32, 0xf1c886, 10, .18, 1, 5.7);
  }
  sign('BREAKWATER  AIR SERVICES', 518, 6.65, 29.18, 35.5, 1.35, '#ecd5a5', '#405c53', false);
  sign('OFFSHORE CHARTER / OPERATIONS', 543, 2.65, 40.2, 7.4, 1.1, '#e2dabd', '#465e54', false);
  box(0xc6b787, 543, 2.3, 58, 5.9, .25, 6.8);
  sign('AVIATION FUEL', 543, 1.52, 61.31, 4.9, .85, '#e5cd90', '#5b5647', false);
  for (const x of [539.9, 546.1]) box(0xa87939, x, .55, 62.2, .25, 1.1, .25);
  sign('BREAKWATER AIR', 520, .135, 70.5, 18, 2.1, '#d3c3a0');

  return {
    update(time: number, wind: number, reducedMotion: boolean) {
      windsocks.forEach((sock, i) => {
        sock.rotation.y = -.55 + (reducedMotion ? 0 : Math.sin(time * .37 + i) * .17);
        sock.rotation.z = reducedMotion ? -.11 : -.06 - (1 - wind) * .19 + Math.sin(time * 2.1 + i) * .025;
      });
    },
  };
}
