import type { Vec2 } from '../core/types';
import type { CityBatch } from './city';
import { Finish } from './city-surfaces';

// These are the bends in the road deck. Keep the footway and guard rails clear of each turn.
export function viaductTurn(p: Vec2): boolean {
  return p.z === -1898 && (p.x === 552 || p.x === 868 || p.x === 1100);
}

export function exchangeWater(batch: CityBatch): void {
  const b = batch.box.bind(batch);
  const near = -1790, far = -1952;
  // The upper estuary continues behind the visible banks. Bank terrain and abutments sit above it.
  b(0x31565a, 880, -3.7, (near + far) / 2, 2820, 2, 394, 0, 0, Finish.paint);
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 40; col++) {
      const tide = (col * 19 + row * 37) % 29;
      const x = 240 + col * 32 + tide, z = far - 29 + row * 20 + Math.sin(col * 2 + row) * 6;
      b(tide % 3 ? 0x4e6964 : 0x657a71, x, -2.66, z, 3 + tide * .37, .035, .14 + tide * .014, 0, -.13);
    }
  }

  // Timber icebreakers and tide gauges flank the piers, outside the navigable deck.
  for (const x of [552, 597, 671, 745, 819, 868, 924, 998, 1072, 1100]) {
    for (const side of [-1, 1]) {
      const z = -1898 + side * 13;
      b(0x746f61, x, -1.67, z, 4.1, 2.3, 2.8, 0, 0, Finish.civicStone);
      for (const dx of [-.93, .93]) {
        b(0x645543, x + dx, -.74, z, .55, 3.1, .72, 0, 0, Finish.weatherboard);
        b(0x9c9680, x + dx, .70, z, .61, .20, .79);
      }
      b(0x826d4f, x, .08, z, 2.65, .28, .30);
    }
  }
  // The abandoned industrial slip explains the west-bank alignment before the bridge turns east.
  b(0x797466, 534, -1.63, -1857, 5, 2.9, 40, 0, 0, Finish.civicStone);
  b(0x807b6d, 525, -1.57, -1876, 22, 2.8, 2.5, 0, 0, Finish.civicStone);
  for (let z = -1842; z >= -1875; z -= 7) {
    b(0x544a3e, 537, -.7, z, .63, 3.5, .7);
    b(0x6b6658, 532, .2, z, 1.1, .55, 1.1, 0, 0, Finish.steel);
  }
}

type Letter = (text: string, x: number, y: number, z: number, width: number) => void;
export function viaductDirections(batch: CityBatch, letter: Letter, at: Vec2): void {
  const b = batch.box.bind(batch);
  if (at.x === 868) {
    const x = at.x + 12, z = at.z - 12;
    b(0x7a8175, x, 2, z, .42, 4, .45, 0, 0, Finish.steel);
    letter('CHARTER CITY  ↑', x, 3.9, z, 10);
    return;
  }
  const east = at.x < 868, direction = east ? 1 : -1;
  const z = at.z - 10.7;
  for (const k of [-1, 0, 1]) {
    const x = at.x + k * 3.1;
    b(0x756c51, x, 1.28, z, .30, 2.6, .36, 0, 0, Finish.steel);
    b(0xd2b25a, x, 2.45, z, 2.9, 1.38, .46);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        b(0x393d37, x + direction * (.47 - i * .30), 2.45 + s * i * .18, z + .25, .61, .37, .12);
    }
  }
  const signX = at.x - direction * 9.6;
  b(0x6d786d, signX, 1.8, at.z + 26, .35, 3.55, .35, 0, 0, Finish.steel);
  letter(east ? 'CHARTER CITY  →' : '←  CHARTER CITY', signX, 3.2, at.z + 26, 8.7);
}
