import * as THREE from 'three';
import { BOARDWALK_BENCHES, BOARDWALK_DECK_HEIGHT, BOARDWALK_DECK_PANELS,
  BOARDWALK_LAMPS, BOARDWALK_PAVILION, BOARDWALK_RAILS, BOARDWALK_SHOPS, type BoardwalkDeck } from '../boardwalk';
import { worldClock } from '../world-clock';
import { CityBatch, glowTexture } from './city';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';
import { buildBoardwalkAttractions } from './boardwalk-attractions';
import { buildBoardwalkPavilion, buildBoardwalkShop } from './boardwalk-frontages';
import type { StreetActivity } from './regional-trade';

type Draw = (batch: CityBatch, group: THREE.Group) => void;
type Add = (x: number, z: number, draw: Draw) => void;
type Animate = (group: THREE.Group, update: StreetActivity) => void;
const C = { timber: 0xa18b68, endgrain: 0x78664e, darkwood: 0x4b4e43,
  iron: 0x365e5d, cream: 0xe4d6b2, brass: 0xb9a06b, coral: 0xb96e60, teal: 0x568e86, bulb: 0xffdda0 };

/** Tile-owned printed surfaces with lettering sized for the gameplay camera. */
function sign(group: THREE.Group, title: string, subtitle: string,
  x: number, y: number, z: number, width: number, height: number, yaw = 0, pitch = .48,
  ground = '#294d4d', ink = '#f1dfb3'): void {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.round(1024 * height / width);
  const ctx = canvas.getContext('2d')!, h = canvas.height;
  ctx.fillStyle = ground; ctx.fillRect(0, 0, 1024, h);
  ctx.strokeStyle = '#bba16a'; ctx.lineWidth = 4; ctx.strokeRect(11, 11, 1002, h - 22);
  ctx.lineWidth = 1; ctx.strokeRect(18, 18, 988, h - 36);
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(h * (subtitle ? .42 : .56))}px Georgia, serif`;
  ctx.fillText(title, 512, h * (subtitle ? .41 : .51), 920);
  if (subtitle) { ctx.font = `600 ${Math.max(14, Math.round(h * .135))}px Arial, sans-serif`; ctx.fillText(subtitle, 512, h * .77, 850); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
  mesh.name = `Palace lettering: ${title}`; mesh.position.set(x, y, z);
  mesh.rotation.order = 'YXZ'; mesh.rotation.set(-pitch, yaw, 0); group.add(mesh);
}

/** Flush decking, framed edges, and the exposed timber structure beneath. */
function deck(batch: CityBatch, area: BoardwalkDeck): void {
  const b = batch.box.bind(batch), top = BOARDWALK_DECK_HEIGHT, { x, z, width: w, depth: d } = area;
  b(C.timber, x, top - .12, z, w, .24, d, 0, 0, Finish.boardwalk);
  for (const side of [-1, 1]) {
    b(C.endgrain, x + side * (w / 2 - .19), top + .001, z, .38, .012, d, 0, 0, Finish.boardwalk);
    b(C.darkwood, x, top + .002, z + side * (d / 2 - .035), w, .008, .045);
  }
  const part = partsAt(b, x, z);
  for (const side of [-1, 1]) {
    b(C.endgrain, x + side * (w / 2 - .13), -.43, z, .27, .72, d, 0, 0, Finish.weatherboard);
    b(C.cream, x + side * (w / 2 - .07), -.17, z, .18, .19, d);
    for (let v = -d / 2 + 2; v < d / 2; v += 8) {
      const u = side * (w / 2 - .65);
      b(C.darkwood, x + u, -1.68, z + v, .55, 3.3, .59, 0, 0, Finish.weatherboard);
      b(0x7b7c65, x + u, -.51, z + v, .68, .19, .72, 0, 0, Finish.zinc);
      b(0x3c544e, x + u, -1.28, z + v, .58, .21, .62);
      if (v + 6 < d / 2) member(part, [u, -2.35, v], [u, -.55, v + 6], .18, .22, [0x6a6953, Finish.weatherboard]);
    }
  }
  for (let v = -d / 2 + 2; v < d / 2; v += 8)
    b(C.darkwood, x, -.56, z + v, w - .7, .39, .33, 0, 0, Finish.weatherboard);
}

function railing(batch: CityBatch, rail: typeof BOARDWALK_RAILS[number]): void {
  const b = batch.box.bind(batch), across = rail.width > rail.depth;
  const length = across ? rail.width : rail.depth, bays = Math.max(1, Math.ceil(length / 3.8)), part = partsAt(b, rail.x, rail.z);
  const point = (u: number, y: number): readonly [number, number, number] => across ? [u, y, 0] : [0, y, u];
  for (const [y, h, ink] of [[.22, .13, C.iron], [.95, .16, C.iron], [1.1, .10, C.cream]] as const)
    b(ink, rail.x, y, rail.z, across ? length : .17, h, across ? .17 : length, 0, 0, Finish.paint);
  for (let i = 0; i <= bays; i++) {
    const u = (i / bays - .5) * length;
    b(C.iron, rail.x + (across ? u : 0), .61, rail.z + (across ? 0 : u), .23, 1.22, .23, 0, 0, Finish.castIron);
    b(C.brass, rail.x + (across ? u : 0), 1.25, rail.z + (across ? 0 : u), .30, .14, .30);
    if (i === bays) continue;
    const end = ((i + 1) / bays - .5) * length;
    member(part, point(u + .14, .30), point(end - .14, .89), .065, .065, [C.iron, Finish.steel]);
    member(part, point(u + .14, .89), point(end - .14, .30), .065, .065, [C.iron, Finish.steel]);
  }
}

function lamp(batch: CityBatch, x: number, z: number): void {
  const b = batch.box.bind(batch), height = 5.65;
  b(C.iron, x, .12, z, .28, .24, .28, 0, 0, Finish.castIron);
  b(C.iron, x, height / 2, z, .19, height, .19, 0, 0, Finish.castIron);
  for (const y of [.30, 1.12, height - .63]) b(C.brass, x, y, z, .25, .11, .25);
  b(C.iron, x, height - .34, z, .68, .13, .68, 0, 0, Finish.castIron);
  b(C.bulb, x, height, z, .45, .55, .45, .45, 0, Finish.glass);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(C.iron, x + sx * .24, height, z + sz * .24, .055, .64, .055);
  b(C.iron, x, height + .37, z, .80, .16, .80, 0, 0, Finish.copper, [.55, .55, 0, 0]);
  b(C.brass, x, height + .53, z, .16, .22, .16);
}

/** Instanced light pools avoid additional shadow-casting point lights. */
function pools(group: THREE.Group, positions: readonly { x: number; z: number }[], animate: Animate): void {
  if (!positions.length) return;
  const material = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffc47d,
    transparent: true, opacity: .36, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, positions.length);
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  positions.forEach((p, i) => {
    matrix.compose(new THREE.Vector3(p.x, .057, p.z), q, new THREE.Vector3(9, 12, 1)); mesh.setMatrixAt(i, matrix);
  });
  mesh.name = 'Palace lantern pools'; mesh.computeBoundingSphere(); group.add(mesh);
  animate(group, ({ time, morning }) => { material.opacity = .055 + (morning ? 0 : worldClock(time).darkness) * .34; });
}

function festoon(batch: CityBatch, z: number): void {
  const b = batch.box.bind(batch), part = partsAt(b, 1798.3, z), width = 26.5, count = 22;
  const y = (t: number) => 5.50 - Math.sin(t * Math.PI) * .92;
  for (let i = 0; i < count; i++) {
    const a = i / count, c = (i + 1) / count;
    member(part, [a * width, y(a), 0], [c * width, y(c), 0], .035, .035, [0x43554b, Finish.steel]);
    const t = (a + c) / 2, x = 1798.3 + t * width, h = y(t);
    b(0x3c4941, x, h - .11, z, .055, .19, .055);
    b(i % 7 === 0 ? 0xffb095 : C.bulb, x, h - .27, z, .17, .19, .17, .45);
    if (i % 3 === 1) b([C.teal, C.cream, C.coral][Math.floor(i / 3) % 3], x + .47, h - .42, z,
      .51, .68, .035, 0, 0, Finish.paint, [0, 1, 0, 0]);
  }
}

function bench(batch: CityBatch, seat: typeof BOARDWALK_BENCHES[number]): void {
  const b = batch.box.bind(batch), turn = Math.abs(seat.yaw) > .1, x = seat.x, z = seat.z;
  const box = (color: number, u: number, y: number, v: number, w: number, h: number, d: number) =>
    b(color, x + (turn ? v : u), y, z + (turn ? u : v), turn ? d : w, h, turn ? w : d, 0, 0, Finish.weatherboard);
  for (const s of [-1, 1]) {
    box(C.iron, s * 1.29, .26, 0, .14, .51, .76); box(C.iron, s * 1.45, .68, 0, .13, .16, .91);
    box(C.iron, s * 1.43, .48, -.40, .13, .84, .13);
  }
  for (let i = 0; i < 4; i++) box(i % 2 ? 0xa58b63 : 0xbaa079, 0, .48, (i - 1.5) * .21, 3.55, .14, .18);
  for (let i = 0; i < 3; i++) box(0xa58b63, 0, .69 + i * .18, -.45, 3.50, .13, .11);
  box(C.brass, 0, .87, -.38, .55, .13, .025);
}

function arch(batch: CityBatch, group: THREE.Group, pier: boolean): void {
  const b = batch.box.bind(batch), x = pier ? 1828 : 1805.6, z = pier ? 762 : 706;
  const half = pier ? 12 : 7.2, part = partsAt(b, x, z);
  const point = (u: number, y: number): readonly [number, number, number] => pier ? [0, y, u] : [u, y, 0];
  for (const side of [-1, 1]) {
    const px = x + (pier ? 0 : side * half), pz = z + (pier ? side * half : 0);
    b(C.iron, px, 2.95, pz, .52, 5.9, .52, 0, 0, Finish.castIron);
    for (const y of [.2, 1, 4.85, 5.64]) b(C.brass, px, y, pz, .55, .16, .55);
    b(C.cream, px, 6.05, pz, .84, .22, .84, 0, 0, Finish.paint, [.6, .6, 0, 0]);
    b(C.bulb, px, 6.37, pz, .37, .43, .37, .45);
    member(part, point(side * half, 3.75), point(side * (half - 2.1), 5.6), .18, .21, [C.iron, Finish.castIron]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12 * 2 - 1) * half, c = ((i + 1) / 12 * 2 - 1) * half;
    const rise = (u: number) => 5.55 + Math.sqrt(Math.max(0, 1 - (u / half) ** 2)) * 1.10;
    member(part, point(a, rise(a)), point(c, rise(c)), .29, .29, [C.cream, Finish.paint]);
    member(part, point(a, rise(a) + .38), point(c, rise(c) + .38), .13, .13, [C.brass, Finish.steel]);
  }
  sign(group, pier ? 'PALACE PIER' : 'PALACE BOARDWALK', 'S A L T M E R E   •   E S T .   1 9 2 8',
    x - (pier ? .25 : 0), 5.95, z + (pier ? 0 : .30), pier ? 15.8 : 12.9, 1.88, pier ? -Math.PI / 2 : 0, .32);
  for (let i = 0; i <= 18; i++) {
    const u = (i / 18 * 2 - 1) * half, y = 5.83 + Math.sqrt(Math.max(0, 1 - (u / half) ** 2)) * 1.10;
    b(C.bulb, x + (pier ? -.22 : u), y, z + (pier ? u : .22), .12, .12, .12, .45);
  }
}

function compass(batch: CityBatch, x: number, z: number, size = 4.3): void {
  const b = batch.box.bind(batch);
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    b(C.brass, x + Math.sin(angle) * size, .053, z + Math.cos(angle) * size,
      .12, .014, size * .385, 0, angle + Math.PI / 2);
  }
  for (let i = 0; i < 8; i++) {
    const yaw = i * Math.PI / 4, span = i % 2 ? size * .60 : size * .84;
    b(i % 2 ? C.cream : C.iron, x + Math.sin(yaw) * span / 2, .052, z + Math.cos(yaw) * span / 2,
      .80, .016, span, 0, yaw, Finish.paint, [0, 1, 0, 0, 'front']);
  }
  b(C.brass, x, .065, z, .48, .018, .48, 0, Math.PI / 4);
}

function pierDetails(batch: CityBatch, group: THREE.Group): void {
  const b = batch.box.bind(batch), part = partsAt(b, 0, 0);
  compass(batch, 1850.8, 762, 5);
  sign(group, 'PALACE PIER', 'THE WHEEL  •  CAROUSEL  •  SEA AIR', 1833.5, .066, 762,
    9, 2.6, -Math.PI / 2, Math.PI / 2, '#887557', '#e4d4ae');
  for (const z of [738, 766, 787]) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      b(i % 3 === 0 ? C.cream : C.coral, 1889.88, .69 + Math.sin(a) * .43,
        z + Math.cos(a) * .43, .14, .19, .21, 0, 0, Finish.paint);
    }
    for (const side of [-1, 1]) b(0x9fa88e, 1890.20, -.82, z + 1.8 + side * .36, .12, 3, .13, 0, 0, Finish.zinc);
    for (let y = -2; y < .55; y += .34) b(0x9fa88e, 1890.26, y, z + 1.8, .16, .09, .80, 0, 0, Finish.zinc);
    b(0x354b46, 1890.27, -.73, z + 4.2, .53, 1.64, 1.12, 0, 0, Finish.castIron);
  }
  // Real fences explain the attraction enclosure in the shared physical plan.
  for (const z of [740, 752]) {
    for (let x = 1850; x <= 1882; x += 2) {
      b(C.iron, x, .55, z, .12, 1.1, .12); b(C.brass, x, 1.14, z, .19, .11, .19);
    }
    b(C.iron, 1866, .92, z, 32, .12, .12);
  }
  for (const x of [1850, 1882]) b(C.iron, x, .58, 746, .14, 1.15, 12);
  sign(group, 'THE SALTMERE WHEEL', 'A DIFFERENT VIEW OF THE BAY', 1866, 1.49, 752.10, 13, 1.10, 0, .60);
  for (const z of [732, 792]) for (let i = 0; i < 16; i++) {
    const a = 1844 + i * 2.75, c = a + 2.75;
    const height = (x: number) => 5.6 - Math.sin((x - 1844) / 44 * Math.PI) * 1.05;
    member(part, [a, height(a), z], [c, height(c), z], .032, .032, [C.iron, Finish.steel]);
    b(C.bulb, (a + c) / 2, height((a + c) / 2) - .13, z, .17, .20, .17, .45);
  }
}

/** Each authored piece belongs to a streamed region tile, including its animation. */
export function addPalaceBoardwalk(add: Add, animate: Animate): void {
  for (const area of BOARDWALK_DECK_PANELS) {
    const n = Math.ceil(area.depth / 32), depth = area.depth / n;
    for (let i = 0; i < n; i++) {
      const z = area.z - area.depth / 2 + (i + .5) * depth;
      add(area.x, z, batch => deck(batch, { ...area, z, depth }));
    }
  }
  for (const rail of BOARDWALK_RAILS) {
    const alongX = rail.width > rail.depth, length = alongX ? rail.width : rail.depth, count = Math.ceil(length / 32);
    for (let i = 0; i < count; i++) {
      const u = ((i + .5) / count - .5) * length;
      const piece = { ...rail, x: rail.x + (alongX ? u : 0), z: rail.z + (alongX ? 0 : u),
        width: alongX ? length / count : rail.width, depth: alongX ? rail.depth : length / count };
      add(piece.x, piece.z, batch => railing(batch, piece));
    }
  }
  for (let z = 612; z <= 936; z += 24) add(1811, z, (batch, group) => {
    const lights = BOARDWALK_LAMPS.filter(p => p.z === z && p.x < 1830);
    lights.forEach(p => lamp(batch, p.x, p.z));
    if (!BOARDWALK_SHOPS.some(shop => Math.abs(shop.z - z) < shop.depth / 2 + 1)
      && Math.abs(BOARDWALK_PAVILION.z - z) > BOARDWALK_PAVILION.depth / 2 + 1) festoon(batch, z);
    pools(group, lights.map(p => ({ x: p.x + (p.x < 1811 ? 2.1 : -2.1), z: p.z })), animate);
  });
  const pierLamps = BOARDWALK_LAMPS.filter(p => p.x > 1830);
  add(1866, 762, (batch, group) => { pierLamps.forEach(p => lamp(batch, p.x, p.z)); pools(group, pierLamps, animate); });
  for (const seat of BOARDWALK_BENCHES) add(seat.x, seat.z, batch => bench(batch, seat));
  BOARDWALK_SHOPS.forEach((shop, i) => add(shop.x, shop.z, (batch, group) => buildBoardwalkShop(batch, group, i)));
  add(BOARDWALK_PAVILION.x, BOARDWALK_PAVILION.z, buildBoardwalkPavilion);
  add(1806, 706, (batch, group) => {
    arch(batch, group, false); compass(batch, 1806, 716, 4.5);
    sign(group, 'THE STRAND', 'ICES  •  ARCADES  •  PIER  •  BANDSTAND', 1806, .068, 697,
      9.2, 2.0, 0, Math.PI / 2, '#8a7758', '#e3d4b2');
  });
  add(1830, 762, (batch, group) => arch(batch, group, true));
  add(1866, 762, (batch, group) => {
    pierDetails(batch, group);
    const update = buildBoardwalkAttractions(batch, group);
    animate(group, ({ time, still, steady, morning }) => update(time, still || !!steady, morning ? 0 : worldClock(time).darkness));
  });
}
