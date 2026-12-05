import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALL_NAMES, FOOT_SPOT, HEAD_STRING, POCKETS, POOL, TABLE, ballPaint, rackBalls } from '../pool-table';
import { traceAim } from '../core/pool-physics';
import { POOL_REGULARS, regularPresent, type PoolRegular } from '../pool-regulars';
import type { PoolBall, PoolMatch, PoolPresentation, PoolRegularId, PoolSide } from '../pool-types';
import type { VenueProp } from '../venue-types';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

/** Room units per table metre, and heights in room units. */
const S = POOL.renderScale, R = POOL.radius, RS = R * S;
const L2 = POOL.length / 2, W2 = POOL.width / 2, CW = POOL.cushionWidth, RW = POOL.railWidth;
const OUT_L = L2 + CW + RW, OUT_W = W2 + CW + RW;
const BED = POOL.bedHeight, BALL_Y = BED + RS, CUSHION_TOP = BED + .041 * S, RAIL_TOP = BED + .043 * S, FLOOR = .075;
const IVORY = 0xf1e7d0, ROSE = 0xee6f82, CLOTH = 0x2d6236, CUSHION = 0x285a31, WALNUT = 0x5a3520, DARK_WALNUT = 0x3b2618, LEATHER = 0x1c1512, NICKEL = 0xc4c8cb;
/** Camera pitch over the table; steep enough to clear the pool room's side walls. */
const PITCH = 68 * Math.PI / 180;
const BLEND_SECONDS = .9;
const CUE_LENGTH = 1.47;

type Rig = { root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone; leftForearm: THREE.Bone; rightForearm: THREE.Bone; leftLeg: THREE.Bone; rightLeg: THREE.Bone };

interface MaterialState { material: THREE.Material; transparent: boolean; opacity: number; depthWrite: boolean }
type Spot = { x: number; z: number };
const WALK_SPEED = 2.1;
/** Landscape puts the long axis across the screen; narrow screens look down the table instead. */
export const poolPortrait = (width: number, height: number): boolean => Math.max(1, width) / Math.max(1, height) < .92;

/** A strip of the guide, laid flat on the cloth. */
class Stroke {
  readonly mesh: THREE.Mesh;
  constructor(parent: THREE.Object3D, private readonly material: THREE.MeshBasicMaterial, private readonly width: number) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
    this.mesh.renderOrder = 4; this.mesh.visible = false; parent.add(this.mesh);
  }
  /** Endpoints in the table frame. */
  set(ax: number, ay: number, bx: number, by: number, color: number, opacity: number, lift = .0022): void {
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 1e-4) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    this.mesh.position.set((ax + bx) / 2 * S, BED + lift, -(ay + by) / 2 * S);
    this.mesh.rotation.set(0, Math.atan2(by - ay, bx - ax), 0);
    this.mesh.scale.set(length * S, 1, this.width * S);
    this.material.color.setHex(color); this.material.opacity = opacity;
  }
  hide(): void { this.mesh.visible = false; }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.removeFromParent(); }
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}
const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;

/** Equirectangular paint: solids, a centred stripe band, and two number roundels on the equator. */
function ballTexture(n: number): THREE.CanvasTexture {
  return canvasTexture(256, 128, ctx => {
    const stripe = n > 8, cue = n === 0, paint = ballPaint(n);
    ctx.fillStyle = stripe || cue ? '#f3f0e8' : css(paint); ctx.fillRect(0, 0, 256, 128);
    if (stripe) { ctx.fillStyle = css(paint); ctx.fillRect(0, 128 * .31, 256, 128 * .38); }
    if (cue) {
      ctx.fillStyle = css(ROSE);
      for (const [u, v, r] of [[.25, .5, 5], [.75, .5, 5], [0, .2, 3.5], [.5, .8, 3.5]] as const) { ctx.beginPath(); ctx.arc(u * 256, v * 128, r, 0, Math.PI * 2); ctx.fill(); }
      return;
    }
    for (const u of [.25, .75]) {
      ctx.fillStyle = '#f6f2e6'; ctx.beginPath(); ctx.arc(u * 256, 64, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181a'; ctx.font = `700 ${n > 9 ? 22 : 26}px "Helvetica Neue", Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), u * 256, 65.5);
      // Six and nine carry the house underline.
      if (n === 6 || n === 9) ctx.fillRect(u * 256 - 6, 76, 12, 2);
    }
  });
}

/** Worn cloth: a fine nap, a lighter break box and rack area, darker edges along the cushions. */
function clothTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 512, ctx => {
    ctx.fillStyle = css(CLOTH); ctx.fillRect(0, 0, 1024, 512);
    const image = ctx.getImageData(0, 0, 1024, 512), data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - .5) * 9 + Math.sin(i * .000173) * 1.5;
      data[i] += grain * .6; data[i + 1] += grain; data[i + 2] += grain * .6;
    }
    ctx.putImageData(image, 0, 0);
    const spot = (u: number, v: number, radius: number, alpha: number) => {
      const gradient = ctx.createRadialGradient(u * 1024, v * 512, 0, u * 1024, v * 512, radius);
      gradient.addColorStop(0, `rgba(214,226,200,${alpha})`); gradient.addColorStop(1, 'rgba(214,226,200,0)');
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 512);
    };
    const u = (x: number) => (x + L2 + CW) / (2 * (L2 + CW)), v = (y: number) => (W2 + CW - y) / (2 * (W2 + CW));
    spot(u(FOOT_SPOT.x + .1), v(0), 150, .07); spot(u(HEAD_STRING - .14), v(0), 120, .06); spot(u(0), v(0), 260, .03);
    for (const pocket of POCKETS) spot(u(pocket.mouthX), v(pocket.mouthY), 60, .045);
    const edge = ctx.createLinearGradient(0, 0, 0, 512);
    edge.addColorStop(0, 'rgba(0,0,0,.18)'); edge.addColorStop(.06, 'rgba(0,0,0,0)'); edge.addColorStop(.94, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = edge; ctx.fillRect(0, 0, 1024, 512);
  });
}

function shadowTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 64, ctx => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    // alphaMap reads the green channel, so the falloff is painted opaque in grey.
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 64);
    gradient.addColorStop(0, '#d9d9d9'); gradient.addColorStop(.55, '#666'); gradient.addColorStop(1, '#000');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  });
}

/** Cushion rubber between two noses, cut along the neighbouring jaws to the rail line. */
function cushionShapes(): THREE.Shape[] {
  const shapes: THREE.Shape[] = [];
  const jawFrom = (x: number, y: number) => TABLE.segments.find(seg => seg.jaw && Math.abs(seg.ax - x) < 1e-9 && Math.abs(seg.ay - y) < 1e-9);
  for (const seg of TABLE.segments) {
    if (seg.jaw) continue;
    const ends = [[seg.ax, seg.ay], [seg.bx, seg.by]].map(([x, y]) => {
      const jaw = jawFrom(x, y);
      if (!jaw) return { x: x - seg.nx * CW, y: y - seg.ny * CW };
      const t = -CW / (jaw.dx * seg.nx + jaw.dy * seg.ny);
      return { x: x + jaw.dx * t, y: y + jaw.dy * t };
    });
    shapes.push(new THREE.Shape([new THREE.Vector2(seg.ax, seg.ay), new THREE.Vector2(seg.bx, seg.by), new THREE.Vector2(ends[1].x, ends[1].y), new THREE.Vector2(ends[0].x, ends[0].y)]));
  }
  return shapes;
}

/** Each pocket opens through a circular cut in the wooden rail. */
const LC = L2 + CW, WC = W2 + CW;
interface Cut { x: number; y: number; r: number; from: number; to: number }
const chord = (r: number, offset: number) => Math.sqrt(Math.max(0, r * r - offset * offset));
/** Arcs where a circle at each pocket crosses the cushion-back rectangle, counter-clockwise from the head rail's midpoint.
 * Outward arcs bulge the rail's opening around the pocket; inward arcs cut the pocket hole out of the cloth. */
function pocketArcs(centre: (index: number) => { x: number; y: number; r: number }, inward: boolean): Cut[] {
  const cut = (index: number, fromX: number, fromY: number, toX: number, toY: number): Cut => {
    const { x, y, r } = centre(index);
    let from = Math.atan2(fromY - y, fromX - x);
    const to = Math.atan2(toY - y, toX - x);
    if (inward) while (from <= to) from += Math.PI * 2;
    else while (from >= to) from -= Math.PI * 2;
    return { x, y, r, from, to };
  };
  const [tl, ts, tr, br, bs, bl] = [0, 1, 2, 3, 4, 5].map(centre);
  return [
    cut(5, -LC, bl.y + chord(bl.r, -LC - bl.x), bl.x + chord(bl.r, -WC - bl.y), -WC),
    cut(4, bs.x - chord(bs.r, -WC - bs.y), -WC, bs.x + chord(bs.r, -WC - bs.y), -WC),
    cut(3, br.x - chord(br.r, -WC - br.y), -WC, LC, br.y + chord(br.r, LC - br.x)),
    cut(2, LC, tr.y - chord(tr.r, LC - tr.x), tr.x - chord(tr.r, WC - tr.y), WC),
    cut(1, ts.x + chord(ts.r, WC - ts.y), WC, ts.x - chord(ts.r, WC - ts.y), WC),
    cut(0, tl.x + chord(tl.r, WC - tl.y), WC, -LC, tl.y - chord(tl.r, -LC - tl.x)),
  ];
}
const CUTS = pocketArcs(index => {
  const pocket = POCKETS[index];
  return pocket.side ? { x: 0, y: Math.sign(pocket.y) * (W2 + .03), r: .066 } : { x: pocket.x, y: pocket.y, r: .075 };
}, false);
const DROPS = pocketArcs(index => POCKETS[index], true);

/** The cushion-back rectangle with each arc spliced in. */
function arcOutline(cuts: Cut[]): THREE.Vector2[] {
  const points = [new THREE.Vector2(-LC, 0)];
  for (const cut of cuts) {
    const steps = Math.max(8, Math.ceil(Math.abs(cut.to - cut.from) / .08));
    for (let i = 0; i <= steps; i++) {
      const angle = cut.from + (cut.to - cut.from) * i / steps;
      points.push(new THREE.Vector2(cut.x + Math.cos(angle) * cut.r, cut.y + Math.sin(angle) * cut.r));
    }
  }
  return points;
}

function roundedRect(hx: number, hy: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-hx + r, -hy); shape.lineTo(hx - r, -hy); shape.absarc(hx - r, -hy + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(hx, hy - r); shape.absarc(hx - r, hy - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-hx + r, hy); shape.absarc(-hx + r, hy - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hx, -hy + r); shape.absarc(-hx + r, -hy + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** A ring around the pocket-cut opening: the rail on top, and the apron below it set back by `inset`. */
function railShape(inset = 0): THREE.Shape {
  const shape = roundedRect(OUT_L - inset, OUT_W - inset, .035);
  shape.holes.push(new THREE.Path(arcOutline(CUTS)));
  return shape;
}

/** Table-frame shape to room geometry: extrude upward from `base` by `height` (room units). `bevel`, in table metres, rounds the top and bottom edges. */
function extrude(shape: THREE.Shape, base: number, height: number, bevel = 0): THREE.BufferGeometry {
  let geometry: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, bevel > 0
    ? { depth: height / S - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 }
    : { depth: height / S, bevelEnabled: false, curveSegments: 14 });
  geometry.rotateX(-Math.PI / 2); geometry.scale(S, S, S); geometry.translate(0, base + bevel * S, 0);
  if (bevel > 0) geometry = toCreasedNormals(geometry, Math.PI / 5);
  else geometry.computeVertexNormals();
  return geometry;
}

/** The cloth on the slate, holed where balls drop. UVs span the cushion-back rectangle, as the cloth texture does. */
function bedGeometry(): THREE.BufferGeometry {
  const geometry = extrude(new THREE.Shape(arcOutline(DROPS)), BED - .04, .04);
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) / S + LC) / (2 * LC), (-position.getZ(i) / S + WC) / (2 * WC));
  uv.needsUpdate = true;
  return geometry;
}

/** Lacquered walnut: pale grain the material colour tints. */
function woodTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(512, 256, ctx => {
    ctx.fillStyle = '#dcc6aa'; ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 150; i++) {
      const y = Math.random() * 256, dark = Math.random() < .6, wave = 1.5 + Math.random() * 3;
      ctx.strokeStyle = dark ? `rgba(74,42,20,${.07 + Math.random() * .17})` : `rgba(255,238,214,${.05 + Math.random() * .08})`;
      ctx.lineWidth = .6 + Math.random() * 2.4; ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 16; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin(x * .011 + i * 1.7) * wave);
      ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1, 2);
  return texture;
}

function cueModel(kind: 'house' | 'irene' | 'teo'): THREE.Group {
  const group = new THREE.Group(); group.name = `pool-cue-${kind}`;
  const material = (color: number, roughness = .45, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const piece = (from: number, to: number, r0: number, r1: number, mat: THREE.Material) => {
    const geometry = new THREE.CylinderGeometry(r1 * S, r0 * S, (to - from) * S, 14, 1).rotateZ(-Math.PI / 2).translate((from + to) / 2 * S, 0, 0);
    const mesh = new THREE.Mesh(geometry, mat); mesh.castShadow = true; group.add(mesh); return mesh;
  };
  const butt = kind === 'irene' ? 0x15110f : kind === 'teo' ? 0x2a2d33 : 0x5b3a24;
  piece(0, .012, .0062, .0064, material(0x50689f, .9));
  piece(.012, .034, .0064, .0066, material(0xefe9dc, .4));
  piece(.034, .74, .0066, .0105, material(0xdcc49a, .5));
  piece(.74, .76, .0108, .0108, kind === 'irene' ? material(0xd2627a, .3, .2) : material(NICKEL, .3, .7));
  piece(.76, 1.12, .0109, .0128, material(butt, kind === 'irene' ? .25 : .45));
  if (kind === 'irene') for (let i = 0; i < 4; i++) {
    // Ivory points inlaid in the ebony forearm.
    const point = new THREE.Mesh(new THREE.BoxGeometry(.22 * S, .0016 * S, .0045 * S), material(0xece4d2, .3));
    const turn = i * Math.PI / 2; point.position.set(1.0 * S, Math.cos(turn) * .0124 * S, Math.sin(turn) * .0124 * S); point.rotation.x = turn; group.add(point);
  }
  piece(1.12, 1.38, .0132, .0138, material(kind === 'irene' ? 0x221a18 : 0x1b1b1d, .85));
  piece(1.38, 1.46, .0141, .0143, material(butt, .4));
  if (kind !== 'house') piece(1.395, 1.405, .0144, .0144, kind === 'irene' ? material(0xece4d2, .3) : material(NICKEL, .3, .7));
  piece(1.46, CUE_LENGTH, .0143, .0138, material(0x111113, .9));
  return group;
}

/** Waiting spots around the pool room, clear of the stove, fridge and cue rack. Room coordinates. */
const HOME: Record<PoolRegularId, Spot> = {
  clive: { x: 2.05, z: -8.3 }, irene: { x: -1.65, z: -8.25 }, teo: { x: 2.4, z: -4.55 }, lou: { x: -1.45, z: -4.4 },
};
const PLAYER_WAIT: Spot = { x: 2.3, z: -7.15 };

interface Figure {
  body: THREE.Group; cue: THREE.Group; materials: MaterialState[];
  x: number; z: number; heading: number; phase: number; moving: boolean; fade: number; lean: number; ready: boolean;
}
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
function turnToward(from: number, to: number, rate: number): number {
  const delta = wrap(to - from);
  return Math.abs(delta) <= rate ? to : from + Math.sign(delta) * rate;
}

/** The playable table, its lamp and the people around it. Built once per visit to the room. */
export class PoolTableView {
  readonly root = new THREE.Group();
  private readonly table = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly balls = new Map<number, { mesh: THREE.Mesh; shadow: THREE.Mesh }>();
  private readonly previous = new Map<number, { x: number; y: number }>();
  private readonly shade: THREE.Mesh[] = [];
  private readonly shadeMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly lamp = new THREE.SpotLight(0xffe2b8, 9, 4.2, 1.05, .55, 2);
  private readonly guides: Stroke[] = [];
  private readonly ghost: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  private readonly kitchen: Stroke;
  private readonly pocketMarks: THREE.Mesh[] = [];
  private readonly targetMarks: THREE.Mesh[] = [];
  private readonly regulars = new Map<PoolRegularId, Figure>();
  private playerCue: THREE.Group;
  private ireneCue: THREE.Group;
  private idle: PoolBall[] = [];
  private lastMatch: PoolMatch | null = null;
  private weight = 0;
  private lastFrame = 0;
  private portrait = false;
  private player?: Figure;
  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_Y);
  private readonly hit = new THREE.Vector3();
  private readonly ndc = new THREE.Vector2();

  constructor(scene: THREE.Scene, private readonly prop: VenueProp) {
    this.root.name = 'pool-table-playable';
    this.table.position.set(prop.x, 0, prop.z); this.table.rotation.y = Math.PI / 2;
    this.root.add(this.table); scene.add(this.root);
    this.buildTable();
    this.buildLamp();
    const guideMaterial = () => new THREE.MeshBasicMaterial({ color: IVORY, transparent: true, depthWrite: false, opacity: .8 });
    for (let i = 0; i < 5; i++) this.guides.push(new Stroke(this.table, guideMaterial(), i === 0 ? .0055 : .0045));
    this.kitchen = new Stroke(this.table, guideMaterial(), .003);
    const ringMaterial = () => new THREE.MeshBasicMaterial({ color: IVORY, transparent: true, depthWrite: false, opacity: .85, side: THREE.DoubleSide });
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(RS * .86, RS, 40).rotateX(-Math.PI / 2), ringMaterial());
    this.ring = new THREE.Mesh(new THREE.RingGeometry(RS * 1.18, RS * 1.36, 40).rotateX(-Math.PI / 2), ringMaterial());
    for (const mesh of [this.ghost, this.ring]) { mesh.renderOrder = 5; mesh.visible = false; this.table.add(mesh); }
    for (const pocket of POCKETS) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(.022 * S, .03 * S, 32).rotateX(-Math.PI / 2), ringMaterial());
      mark.position.set(pocket.mouthX * S, RAIL_TOP + .003, -pocket.mouthY * S); mark.renderOrder = 6; mark.visible = false;
      this.table.add(mark); this.pocketMarks.push(mark);
    }
    for (let i = 0; i < 7; i++) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(RS * 1.08, RS * 1.2, 32).rotateX(-Math.PI / 2), ringMaterial());
      mark.renderOrder = 3; mark.visible = false; this.table.add(mark); this.targetMarks.push(mark);
    }
    this.buildBalls();
    this.playerCue = cueModel('house'); this.ireneCue = cueModel('irene');
    this.root.add(this.playerCue, this.ireneCue); this.ireneCue.visible = false;
    for (const regular of POOL_REGULARS) this.regulars.set(regular.id, this.figure(regular));
    this.idle = rackBalls(Math.random);
  }

  private add(mesh: THREE.Mesh, parent: THREE.Object3D = this.table): THREE.Mesh {
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }

  private buildTable(): void {
    const wood = woodTexture(); this.disposables.push(wood);
    const lacquer = (color: number, roughness: number, clearcoat: number) => new THREE.MeshPhysicalMaterial({ color, map: wood, roughness, clearcoat, clearcoatRoughness: .24 });
    const solid = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) => this.add(new THREE.Mesh(geometry, material));
    const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => solid(new THREE.BoxGeometry(w, h, d), material).position.set(x, y, z);
    // Plinth, a cabinet with raised panels, and the apron under the rail.
    const plinthTop = FLOOR + .07, apronBase = BED - .13, CL = OUT_L - .05, CD = OUT_W - .05;
    solid(extrude(roundedRect(OUT_L - .03, OUT_W - .03, .02), FLOOR, plinthTop - FLOOR, .006), new THREE.MeshStandardMaterial({ color: 0x1f140d, roughness: .7 }));
    solid(extrude(roundedRect(CL, CD, .02), plinthTop, apronBase - plinthTop, .008), lacquer(0x5e3b25, .5, .3));
    const panel = lacquer(0x6d452a, .42, .5), panelH = apronBase - plinthTop - .12, panelY = (apronBase + plinthTop) / 2;
    for (const side of [-1, 1]) {
      for (const half of [-1, 1]) box(CL * S - .09, panelH, .014, panel, half * CL * S / 2, panelY, side * (CD * S + .007));
      box(.014, panelH, 2 * CD * S - .12, panel, side * (CL * S + .007), panelY, 0);
    }
    solid(extrude(railShape(.008), apronBase, BED - .012 - apronBase, .006), lacquer(0x6e4329, .44, .45));
    // The coin plate and the return slot at the foot.
    box(.012, .1, .34, new THREE.MeshStandardMaterial({ color: NICKEL, roughness: .3, metalness: .7 }), CL * S + .02, BED - .32, 0);
    box(.014, .045, .16, new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: .8 }), CL * S + .024, BED - .47, 0);
    // Cloth over the slate, cut through at every pocket.
    const clothMap = clothTexture(); this.disposables.push(clothMap);
    const bed = solid(bedGeometry(), [new THREE.MeshStandardMaterial({ map: clothMap, roughness: .93 }), new THREE.MeshStandardMaterial({ color: 0x1b261d, roughness: .9 })]);
    bed.castShadow = false;
    // Cushions follow the physics geometry exactly, with a rounded nose; the rail ring is cut around every pocket.
    const cushion = new THREE.MeshStandardMaterial({ color: CUSHION, roughness: .88 });
    for (const shape of cushionShapes()) solid(extrude(shape, BED, CUSHION_TOP - BED, .004), cushion);
    solid(extrude(railShape(), BED - .01, RAIL_TOP - BED + .01, .008), lacquer(0x8a5734, .34, .65));
    // Pockets: the rail cut faced in leather, then a leather cup below the cloth.
    const lipLeather = new THREE.MeshPhysicalMaterial({ color: 0x2c1f17, roughness: .42, clearcoat: .55, clearcoatRoughness: .3 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x241913, roughness: .6, side: THREE.DoubleSide }), pit = new THREE.MeshBasicMaterial({ color: 0x050404 });
    for (const cut of CUTS) {
      const liner = new THREE.Mesh(new THREE.CylinderGeometry((cut.r - .001) * S, (cut.r - .001) * S, RAIL_TOP - BED + .012, 28, 1, true, cut.from + Math.PI / 2, cut.to - cut.from), leather);
      liner.position.set(cut.x * S, (RAIL_TOP + BED - .012) / 2, -cut.y * S); this.table.add(liner);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry((cut.r - .002) * S, (cut.r - .016) * S, .12, 32, 1, true), leather);
      cup.position.set(cut.x * S, BED - .06, -cut.y * S); this.table.add(cup);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry((cut.r - .016) * S, 32).rotateX(-Math.PI / 2), pit);
      bottom.position.set(cut.x * S, BED - .119, -cut.y * S); this.table.add(bottom);
      // A rolled leather lip along the cut catches the lamp, so the opening reads as a pocket rather than a hole in the wood.
      const lip = new THREE.Mesh(new THREE.TorusGeometry(cut.r * S, .0075 * S, 8, 36, cut.to - cut.from).rotateX(-Math.PI / 2).rotateY(cut.from), lipLeather);
      lip.position.set(cut.x * S, RAIL_TOP - .005, -cut.y * S); lip.castShadow = true; this.table.add(lip);
    }
    // Low bounce from the floor on both long sides, so the cabinet reads as wood instead of a black block.
    for (const side of [-1, 1]) { const bounce = new THREE.PointLight(0xffd7ae, 1.7, 2.1, 2); bounce.position.set(0, .55, side * 1.3); this.table.add(bounce); }
    // Pearl sights inlaid in the rails, and the foot spot.
    const sight = new THREE.MeshStandardMaterial({ color: 0xeee6d4, roughness: .3, emissive: 0x2a2620 });
    const diamond = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(.012, 0), new THREE.Vector2(0, .0075), new THREE.Vector2(-.012, 0), new THREE.Vector2(0, -.0075)])).rotateX(-Math.PI / 2).scale(S, 1, S);
    for (let k = 1; k < 8; k++) if (k !== 4) for (const sy of [-1, 1]) {
      const mesh = new THREE.Mesh(diamond, sight); mesh.position.set((-L2 + k * POOL.length / 8) * S, RAIL_TOP + .0008, -sy * (W2 + CW + RW * .52) * S); this.table.add(mesh);
    }
    for (let j = 1; j < 4; j++) for (const sx of [-1, 1]) {
      const mesh = new THREE.Mesh(diamond, sight); mesh.position.set(sx * (L2 + CW + RW * .52) * S, RAIL_TOP + .0008, -(-W2 + j * POOL.width / 4) * S); mesh.rotation.y = Math.PI / 2; this.table.add(mesh);
    }
    const spot = new THREE.Mesh(new THREE.CircleGeometry(.007 * S, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9e3d3, roughness: .9 }));
    spot.position.set(FOOT_SPOT.x * S, BED + .001, 0); this.table.add(spot);
  }

  private buildLamp(): void {
    const height = BED + 1.08, metal = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: .4, transparent: true });
    const shell = metal(0x2b2a2c), inner = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: .9, transparent: true });
    this.shadeMaterials.push(shell, inner);
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); this.table.add(mesh); this.shade.push(mesh); return mesh;
    };
    add(new THREE.BoxGeometry(1.62, .05, .34), shell, 0, height + .05, 0);
    for (const side of [-1, 1]) add(new THREE.BoxGeometry(1.62, .13, .02), shell, 0, height - .01, side * .165);
    for (const end of [-1, 1]) add(new THREE.BoxGeometry(.02, .13, .34), shell, end * .8, height - .01, 0);
    add(new THREE.BoxGeometry(1.56, .008, .3), inner, 0, height - .072, 0);
    for (const end of [-1, 1]) add(new THREE.CylinderGeometry(.006, .006, 3.45 - height, 6), shell, end * .55, (3.45 + height) / 2 + .03, 0);
    this.lamp.position.set(0, height - .1, 0); this.lamp.target.position.set(0, 0, 0);
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(1024, 1024); this.lamp.shadow.bias = -.0004; this.lamp.shadow.normalBias = .012;
    this.lamp.shadow.camera.near = .1; this.lamp.shadow.camera.far = 3;
    this.table.add(this.lamp, this.lamp.target);
  }

  private buildBalls(): void {
    const geometry = new THREE.SphereGeometry(RS, 32, 22), shadowMap = shadowTexture();
    const shadowGeometry = new THREE.CircleGeometry(RS * 1.35, 24).rotateX(-Math.PI / 2);
    this.disposables.push(geometry, shadowMap, shadowGeometry);
    for (let n = 0; n <= 15; n++) {
      const map = ballTexture(n); this.disposables.push(map);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ map, roughness: .3, clearcoat: .85, clearcoatRoughness: .08 }));
      mesh.name = `pool-ball-${BALL_NAMES[n].replace(' ', '-')}`; mesh.castShadow = true; mesh.renderOrder = 2;
      const shadow = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadowMap, transparent: true, opacity: .55, depthWrite: false }));
      shadow.renderOrder = 1;
      this.table.add(mesh, shadow); this.balls.set(n, { mesh, shadow });
    }
  }

  private figure(regular: PoolRegular): Figure {
    const body = createCharacterMesh(regular.look.color, 'civilian', regular.look.wardrobe, regular.look.skin);
    body.name = `pool-regular-${regular.id}`; body.scale.setScalar(.97); this.root.add(body);
    const cue = cueModel(regular.id === 'teo' ? 'teo' : 'house'); this.root.add(cue);
    const home = HOME[regular.id];
    return { body, cue, materials: materialsOf(body), x: home.x, z: home.z, heading: this.facingTable(home), phase: Math.random() * 6, moving: false, fade: 1, lean: 0, ready: false };
  }

  /** Previous ball positions for render interpolation, captured before each simulation step. */
  capture(match: PoolMatch | undefined): void {
    if (!match) return;
    for (const ball of match.balls) this.previous.set(ball.n, { x: ball.x, y: ball.y });
  }

  /** Room-to-table camera weight, eased. */
  get eased(): number { const t = this.weight; return t * t * (3 - 2 * t); }

  /** The side's figure is down on the shot, so the stroke may begin. */
  ready(side: PoolSide, match: PoolMatch | undefined): boolean {
    const figure = side === 'player' ? this.player : match?.opponent ? this.regulars.get(match.opponent) : undefined;
    return !!figure?.ready;
  }

  /** Draw one frame. `home` is where the room puts the actor; returns true while this view poses the actor instead. */
  update(time: number, match: PoolMatch | undefined, view: PoolPresentation | null, actor: THREE.Group,
    home: { x: number; z: number; moving: boolean }, alpha: number, reducedMotion: boolean): boolean {
    const now = performance.now(), dt = this.lastFrame ? Math.min(.1, (now - this.lastFrame) / 1000) : 0; this.lastFrame = now;
    const target = match ? 1 : 0;
    this.weight = reducedMotion ? target : THREE.MathUtils.clamp(this.weight + Math.sign(target - this.weight) * dt / BLEND_SECONDS, 0, 1);
    if (match) this.lastMatch = match;
    else if (this.lastMatch) { this.idle = this.lastMatch.balls.map(ball => ({ ...ball })); this.lastMatch = null; }
    const eased = this.eased;
    for (const material of this.shadeMaterials) { material.opacity = 1 - eased; material.depthWrite = eased < .5; }
    for (const mesh of this.shade) { mesh.castShadow = eased < .5; mesh.visible = eased < .97; }
    this.drawBalls(match, alpha);
    this.drawGuide(match, view);
    return this.drawPeople(time, match, view, actor, home, dt, reducedMotion);
  }

  private drawBalls(match: PoolMatch | undefined, alpha: number): void {
    const balls = match?.balls ?? this.idle, clock = match?.clock ?? 0;
    for (const [n, view] of this.balls) {
      const ball = balls.find(item => item.n === n);
      const { mesh, shadow } = view;
      if (!ball) { mesh.visible = false; shadow.visible = false; continue; }
      if (ball.on) {
        const before = match && this.previous.get(n), x = before ? before.x + (ball.x - before.x) * alpha : ball.x, y = before ? before.y + (ball.y - before.y) * alpha : ball.y;
        mesh.visible = true; mesh.scale.setScalar(1);
        mesh.position.set(x * S, BALL_Y, -y * S);
        mesh.quaternion.set(ball.qx, ball.qz, -ball.qy, ball.qw);
        shadow.visible = true; shadow.position.set(x * S, BED + .0016, -y * S); (shadow.material as THREE.MeshBasicMaterial).opacity = .55;
        continue;
      }
      const pocket = POCKETS[ball.pocket], t = match ? (clock - ball.droppedAt) / .42 : 1;
      if (!pocket || t >= 1 || t < 0) { mesh.visible = false; shadow.visible = false; continue; }
      const pull = Math.min(1, t * 1.6), sink = t * t;
      mesh.visible = true; mesh.scale.setScalar(1 - .25 * sink);
      mesh.position.set((ball.x + (pocket.x - ball.x) * pull) * S, BALL_Y - sink * 2.6 * RS, -(ball.y + (pocket.y - ball.y) * pull) * S);
      shadow.visible = false;
    }
  }

  private drawGuide(match: PoolMatch | undefined, view: PoolPresentation | null): void {
    for (const stroke of this.guides) stroke.hide();
    this.kitchen.hide(); this.ghost.visible = false; this.ring.visible = false;
    for (const mark of this.targetMarks) mark.visible = false;
    const pockets = view?.pockets;
    this.pocketMarks.forEach((mark, index) => {
      mark.visible = !!match && !!pockets?.show;
      const called = pockets?.called === index, hover = pockets?.hover === index;
      (mark.material as THREE.MeshBasicMaterial).color.setHex(called ? IVORY : hover ? ROSE : 0x9b9284);
      (mark.material as THREE.MeshBasicMaterial).opacity = called ? .95 : hover ? .85 : .45;
      mark.scale.setScalar(called ? 1.25 : 1);
    });
    if (!match || !view || this.eased < .6) return;
    const cue = match.balls.find(ball => ball.n === 0);
    if (view.placing) {
      const spot = view.placing;
      this.ring.visible = true; this.ring.position.set(spot.x * S, BED + .003, -spot.y * S);
      (this.ring.material as THREE.MeshBasicMaterial).color.setHex(spot.legal ? IVORY : ROSE);
      if (spot.zone === 'kitchen') this.kitchen.set(HEAD_STRING, -W2, HEAD_STRING, W2, IVORY, .35);
    }
    if (view.guide === null || !cue?.on || view.placing || match.phase !== 'aim') return;
    view.targets.forEach((n, index) => {
      const ball = match.balls.find(item => item.n === n && item.on), mark = this.targetMarks[index];
      if (!ball || !mark) return;
      mark.visible = true; mark.position.set(ball.x * S, BED + .0025, -ball.y * S);
      (mark.material as THREE.MeshBasicMaterial).opacity = .22;
    });
    if (view.guide === 0) return;
    const full = view.guide === 2, trace = traceAim(match.balls, cue.x, cue.y, view.angle);
    const reach = full ? 9 : .55;
    const end = Math.min(trace.t, reach);
    const ex = cue.x + Math.cos(view.angle) * end, ey = cue.y + Math.sin(view.angle) * end;
    const legal = trace.kind !== 'ball' || view.targets.includes(trace.target ?? -1);
    this.guides[0].set(cue.x, cue.y, ex, ey, IVORY, .72);
    if (trace.kind === 'ball' && trace.t <= reach) {
      this.ghost.visible = true; this.ghost.position.set(trace.x * S, BED + .003, -trace.y * S);
      (this.ghost.material as THREE.MeshBasicMaterial).color.setHex(legal ? IVORY : ROSE);
      const object = match.balls.find(ball => ball.n === trace.target)!;
      const objLength = full ? this.runLength(match.balls, object, trace.objX!, trace.objY!) : .2;
      this.guides[1].set(object.x, object.y, object.x + trace.objX! * objLength, object.y + trace.objY! * objLength, legal ? IVORY : ROSE, .78);
      if (trace.tanX || trace.tanY) {
        const tanLength = full ? .32 : .12;
        this.guides[2].set(trace.x, trace.y, trace.x + trace.tanX! * tanLength, trace.y + trace.tanY! * tanLength, IVORY, .32);
      }
    } else if (trace.kind === 'cushion' && trace.t <= reach) {
      const bounce = full ? .4 : .14;
      this.guides[3].set(trace.x, trace.y, trace.x + trace.bounceX! * bounce, trace.y + trace.bounceY! * bounce, IVORY, .35);
    }
  }

  /** How far the object ball's line of centres runs before a cushion, a pocket or another ball. */
  private runLength(balls: readonly PoolBall[], object: PoolBall, dx: number, dy: number): number {
    const others = balls.filter(ball => ball.n !== 0);
    const trace = traceAim(others, object.x, object.y, Math.atan2(dy, dx), object.n);
    return Math.max(.05, Math.min(trace.t, 1.2));
  }

  private drawPeople(time: number, match: PoolMatch | undefined, view: PoolPresentation | null, actor: THREE.Group,
    home: { x: number; z: number; moving: boolean }, dt: number, reducedMotion: boolean): boolean {
    const cue = match?.balls.find(ball => ball.n === 0), serious = !!match?.serious && match.opponent === 'irene';
    for (const regular of POOL_REGULARS) {
      const figure = this.regulars.get(regular.id)!, playing = match?.opponent === regular.id;
      figure.body.visible = playing || regularPresent(regular, time);
      if (!figure.body.visible) { figure.cue.visible = false; figure.ready = false; continue; }
      this.direct(figure, playing ? 'opponent' : null, HOME[regular.id], match, view, cue, dt, time, reducedMotion);
      const stick = playing && serious ? this.ireneCue : figure.cue;
      figure.cue.visible = stick === figure.cue;
      this.carry(stick, figure, view, cue);
    }
    if (!serious) this.ireneCue.visible = false;
    // The player belongs to the table during a rack, then walks back to the cue rack.
    let driving = false;
    if (match) {
      const figure = this.playerFigure(actor);
      this.direct(figure, 'player', PLAYER_WAIT, match, view, cue, dt, time, reducedMotion);
      this.carry(this.playerCue, figure, view, cue);
      driving = true;
    } else if (this.player) {
      const figure = this.playerFigure(actor);
      if (home.moving || reducedMotion || Math.hypot(home.x - figure.x, home.z - figure.z) < .04) this.release();
      else {
        figure.lean = 0; figure.ready = false;
        this.walk(figure, home, dt); this.poseFigure(figure, time); this.holdCue(this.playerCue, figure);
        driving = true;
      }
    }
    this.playerCue.visible = driving;
    // People between the camera and the cloth, and whoever is down over the table, fade while the table is framed so the shot stays readable.
    const eased = this.eased;
    for (const figure of [...this.regulars.values(), ...(this.player ? [this.player] : [])]) {
      if (!figure.body.visible) continue;
      const goal = 1 - Math.max(this.blocking(figure) ? .62 : 0, figure.lean * .8) * eased;
      figure.fade = reducedMotion ? goal : figure.fade + (goal - figure.fade) * Math.min(1, dt * 6);
      setOpacity(figure.materials, figure.fade);
    }
    return driving;
  }

  private playerFigure(actor: THREE.Group): Figure {
    if (this.player?.body === actor) return this.player;
    const from = this.player ?? { x: actor.position.x, z: actor.position.z, heading: -actor.rotation.y, lean: 0 };
    if (this.player) setOpacity(this.player.materials, 1);
    this.player = { body: actor, cue: this.playerCue, materials: materialsOf(actor), x: from.x, z: from.z, heading: from.heading, phase: 0, moving: false, fade: 1, lean: from.lean, ready: false };
    return this.player;
  }

  /** The room takes the actor back. */
  release(): void {
    if (this.player) setOpacity(this.player.materials, 1);
    this.player = undefined;
  }

  /** Down on the shot, standing at the table, or waiting by the wall. */
  private direct(figure: Figure, side: PoolSide | null, wait: Spot, match: PoolMatch | undefined, view: PoolPresentation | null,
    cue: PoolBall | undefined, dt: number, time: number, reducedMotion: boolean): void {
    const shooting = !!match && !!view && !!side && view.shooter === side && (!!cue?.on || !!view.anchor);
    const down = shooting && !!view && view.down && !view.placing;
    const goal: Spot | null = down ? this.stance(view!.anchor ?? cue!, view!.angle) : shooting ? null : wait;
    const facing = down ? this.stanceHeading(view!.angle) : this.facingTable(figure);
    const distance = goal ? Math.hypot(goal.x - figure.x, goal.z - figure.z) : 0;
    if (reducedMotion) {
      if (goal) { figure.x = goal.x; figure.z = goal.z; }
      figure.moving = false; figure.lean = down ? 1 : 0; figure.heading = facing;
    } else {
      if (goal && distance > .02) {
        if (figure.lean > .04 && down && distance < .3) {
          // Shuffle along the rail without standing up as the aim swings.
          const step = Math.min(distance, 1.3 * dt);
          figure.x += (goal.x - figure.x) / distance * step; figure.z += (goal.z - figure.z) / distance * step; figure.moving = false;
        } else if (figure.lean > .04) figure.moving = false;
        else this.walk(figure, goal, dt);
      } else figure.moving = false;
      const settled = !goal || distance < (figure.lean > .04 ? .3 : .05);
      figure.lean = down && settled ? Math.min(1, figure.lean + dt / .38) : Math.max(0, figure.lean - dt / .26);
      if (figure.lean > .04) figure.heading = facing;
      else if (!figure.moving) figure.heading = turnToward(figure.heading, facing, 7 * dt);
    }
    figure.ready = down && figure.lean > .97 && distance < .06;
    this.poseFigure(figure, time);
  }

  /** Feet behind the cue ball and a little to its left, outside the rail, inside the room. Room coordinates. */
  private stance(cue: { x: number; y: number }, angle: number): Spot {
    const bx = -Math.cos(angle), by = -Math.sin(angle);
    const tx = Math.abs(bx) > 1e-6 ? ((bx > 0 ? OUT_L : -OUT_L) - cue.x) / bx : Infinity;
    const ty = Math.abs(by) > 1e-6 ? ((by > 0 ? OUT_W : -OUT_W) - cue.y) / by : Infinity;
    const reach = Math.max(.8, Math.min(tx, ty) + .32);
    // A right-handed stance: the cue runs past the right hip, so the body sits left of the line.
    const x = cue.x + bx * reach - Math.sin(angle) * .15, y = cue.y + by * reach + Math.cos(angle) * .15;
    return { x: THREE.MathUtils.clamp(this.prop.x - y * S, -3.55, 3.55), z: THREE.MathUtils.clamp(this.prop.z - x * S, -8.55, 8) };
  }
  /** Table (cos, sin) faces room (-sin, -cos); heading = atan2(dx, -dz). */
  private stanceHeading(angle: number): number { return Math.atan2(-Math.sin(angle), Math.cos(angle)); }
  private facingTable(spot: Spot): number { return Math.atan2(this.prop.x - spot.x, -(this.prop.z - spot.z)); }

  /** Walk toward a spot, around the cabinet rather than through it. */
  private walk(figure: Figure, spot: Spot, dt: number): void {
    const halfX = OUT_W * S + .08, halfZ = OUT_L * S + .08, cx = this.prop.x, cz = this.prop.z;
    const blocked = (ax: number, az: number, bx: number, bz: number) => {
      for (let i = 2; i < 18; i++) {
        const t = i / 20, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (Math.abs(x - cx) < halfX && Math.abs(z - cz) < halfZ) return true;
      }
      return false;
    };
    let goal = spot;
    if (blocked(figure.x, figure.z, spot.x, spot.z)) {
      const cost = (corner: Spot) => Math.hypot(corner.x - figure.x, corner.z - figure.z) + Math.hypot(spot.x - corner.x, spot.z - corner.z);
      const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ({ x: cx + sx * (halfX + .3), z: cz + sz * (halfZ + .3) }))
        .filter(corner => Math.hypot(corner.x - figure.x, corner.z - figure.z) > .05 && !blocked(figure.x, figure.z, corner.x, corner.z))
        .sort((a, b) => cost(a) - cost(b));
      if (corners[0]) goal = corners[0];
    }
    const dx = goal.x - figure.x, dz = goal.z - figure.z, gap = Math.hypot(dx, dz);
    if (gap < .02) { figure.moving = false; return; }
    const step = Math.min(gap, WALK_SPEED * dt);
    figure.x += dx / gap * step; figure.z += dz / gap * step; figure.moving = true;
    figure.heading = turnToward(figure.heading, Math.atan2(dx, -dz), 11 * dt); figure.phase += dt * 9.5;
  }

  private poseFigure(figure: Figure, time: number): void {
    const body = figure.body;
    body.position.set(figure.x, FLOOR, figure.z); body.rotation.y = -figure.heading;
    poseCharacter(body, figure.phase, figure.moving ? 1 : 0);
    const rig = body.userData.characterRig as Rig | undefined;
    if (!rig || figure.moving) return;
    const lean = figure.lean;
    if (lean <= .001) {
      // Waiting with a cue held upright beside the right shoulder.
      rig.rightArm.rotation.set(.34, 0, .1); rig.rightForearm.rotation.set(.55, 0, 0);
      rig.root.rotation.z = .012 * Math.sin(time * .7 + figure.phase);
      return;
    }
    // A hinge at the hips (the root bone sits at the floor): the torso goes down over the line, the legs stay planted.
    const a = .95 * lean;
    rig.root.rotation.set(-a, 0, 0); rig.root.position.set(0, .78 * (1 - Math.cos(a)), .78 * Math.sin(a));
    rig.leftLeg.rotation.set(a + .12 * lean, 0, -.04 * lean); rig.rightLeg.rotation.set(a - .08 * lean, 0, .07 * lean);
    // The bridge hand reaches to the cloth; the cue arm folds back with the forearm hanging to the grip.
    rig.leftArm.rotation.set(a + 1.18 * lean, .1 * lean, -.12 * lean); rig.leftForearm.rotation.set(.1 * lean, 0, 0);
    rig.rightArm.rotation.set(a - 1.35 * lean, 0, .2 * lean); rig.rightForearm.rotation.set(1.3 * lean, 0, 0);
  }

  /** Along the shot while down, upright otherwise. */
  private carry(stick: THREE.Group, figure: Figure, view: PoolPresentation | null, cue: PoolBall | undefined): void {
    stick.visible = figure.body.visible;
    if (!stick.visible) return;
    const base = view?.anchor ?? (cue?.on ? cue : null);
    if (figure.lean > .5 && view && base) this.layCue(stick, base, view, figure.lean);
    else this.holdCue(stick, figure);
  }

  /** The cue on the line, its tip `gap` behind the ball at the chosen tip offset, raised a few degrees over the rail. */
  private layCue(stick: THREE.Group, ball: { x: number; y: number }, view: PoolPresentation, lean: number): void {
    const angle = view.angle, back = R + Math.max(-.035, view.gap) + (1 - lean) * .2;
    const side = view.spinX * R * .9, rise = view.spinY * RS * .9;
    // Right of the shot is (sin, -cos) in the table frame.
    const tx = ball.x - Math.cos(angle) * back + Math.sin(angle) * side, ty = ball.y - Math.sin(angle) * back - Math.cos(angle) * side;
    const lift = 6.5 * Math.PI / 180, dir = new THREE.Vector3(Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift));
    stick.position.set(this.prop.x - ty * S, BALL_Y + rise, this.prop.z - tx * S);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());
  }
  private holdCue(stick: THREE.Group, figure: Figure): void {
    // Heading h faces (sin h, -cos h); the right hand is toward (cos h, sin h).
    const h = figure.heading, x = figure.x + Math.cos(h) * .3 + Math.sin(h) * .1, z = figure.z + Math.sin(h) * .3 - Math.cos(h) * .1;
    stick.position.set(x, FLOOR + CUE_LENGTH * S + .005, z);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(Math.cos(h) * .03, -1, Math.sin(h) * .03).normalize());
  }

  /** Within reach of the near rail on the camera's side, where a body would cover the cloth. */
  private blocking(figure: Figure): boolean {
    if (this.portrait) {
      const near = this.prop.z + OUT_L * S;
      return figure.z > near - .4 && figure.z < near + .8 && Math.abs(figure.x - this.prop.x) < OUT_W * S + .7;
    }
    const near = this.prop.x + OUT_W * S;
    return figure.x > near - .4 && figure.x < near + .8 && Math.abs(figure.z - this.prop.z) < OUT_L * S + .7;
  }

  /** The table framed between the HUD bands: a look-at point, an orientation and an orthographic height. */
  tableCamera(width: number, height: number): { focus: THREE.Vector3; quaternion: THREE.Quaternion; height: number } {
    const aspect = Math.max(1, width) / Math.max(1, height), portrait = poolPortrait(width, height);
    this.portrait = portrait;
    const along = 2 * OUT_L * S, across = 2 * OUT_W * S, top = .13, bottom = portrait ? .25 : .19, side = portrait ? .04 : .07;
    const screenW = portrait ? across : along, screenH = (portrait ? along : across) * Math.sin(PITCH) + .3 * Math.cos(PITCH);
    const viewHeight = Math.max(screenH / (1 - top - bottom), screenW / (aspect * (1 - 2 * side))) * 1.04;
    const focus = new THREE.Vector3(this.prop.x, BED, this.prop.z);
    const back = portrait ? new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH)) : new THREE.Vector3(Math.cos(PITCH), Math.sin(PITCH), 0);
    const rig = new THREE.Camera(); rig.position.copy(focus).addScaledVector(back, 20); rig.lookAt(focus);
    // Push the cloth toward the larger free band so the HUD never sits on it.
    focus.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(rig.quaternion), -(bottom - top) / 2 * viewHeight);
    return { focus, quaternion: rig.quaternion.clone(), height: viewHeight };
  }

  /** Pointer to the table frame, through the ball-centre plane. */
  tableAt(camera: THREE.Camera, clientX: number, clientY: number, rect: DOMRect): { x: number; y: number } | null {
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    this.ray.setFromCamera(this.ndc, camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return null;
    return { x: (this.prop.z - this.hit.z) / S, y: (this.prop.x - this.hit.x) / S };
  }
  /** A table point to client pixels. */
  screenOf(camera: THREE.Camera, x: number, y: number, rect: DOMRect): { x: number; y: number } {
    const point = new THREE.Vector3(this.prop.x - y * S, BALL_Y, this.prop.z - x * S).project(camera);
    return { x: rect.left + (point.x + 1) / 2 * rect.width, y: rect.top + (1 - point.y) / 2 * rect.height };
  }

  dispose(): void {
    for (const figure of this.regulars.values()) { disposeModel(figure.body); disposeTree(figure.cue); }
    this.regulars.clear(); this.release();
    disposeTree(this.playerCue); disposeTree(this.ireneCue);
    for (const stroke of [...this.guides, this.kitchen]) stroke.dispose();
    this.lamp.shadow.dispose();
    disposeTree(this.table);
    for (const item of this.disposables) item.dispose();
    this.root.removeFromParent();
  }
}

function materialsOf(body: THREE.Object3D): MaterialState[] {
  const found = new Set<THREE.Material>();
  body.traverse(object => { if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) found.add(material); });
  return [...found].map(material => ({ material, transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite }));
}
function setOpacity(states: MaterialState[], fade: number): void {
  for (const state of states) {
    const { material } = state, faded = fade < .995, transparent = faded || state.transparent;
    if (material.transparent !== transparent) { material.transparent = transparent; material.needsUpdate = true; }
    material.opacity = state.opacity * (faded ? fade : 1); material.depthWrite = faded ? false : state.depthWrite;
  }
}
function disposeTree(root: THREE.Object3D): void {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
  root.removeFromParent();
}
