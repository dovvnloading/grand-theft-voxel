import * as THREE from 'three';
import { BOARDWALK_PAVILION, BOARDWALK_SHOPS } from '../boardwalk';
import { climateLevel, type ClimateFrame } from '../climate';
import type { GameState, Vec2 } from '../core/types';
import { venueNightlifeEnabled, venueNightlifeReason } from '../core/venues';
import { nightlifeFrame, type NightlifeEventFrame, type NightlifeSpotFrame } from '../nightlife-events';
import { venueById, venueDoor } from '../venues';
import { WORLD } from '../world';
import { CITY_DAY_SECONDS, worldClock } from '../world-clock';
import { glowTexture } from './city';
import { NightlifeDetails } from './nightlife-details';
import { registerPracticalLights, unregisterPracticalLights, type PracticalLamp } from './practical-lighting';
import { SIDEWALK_TOP } from './street-network';

export interface NightlifeRenderOptions {
  climate: ClimateFrame;
  hidden: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  quality: 'high' | 'low';
}

const PALETTE = [0xff8c91, 0xb998ff, 0x92b8ff, 0xffd6dd] as const;
const DARK = 0x252230;
const WHITE = 0xf4e8ee;
const TAU = Math.PI * 2;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const hex = (value: number) => `#${value.toString(16).padStart(6, '0')}`;

type Block = readonly [number, number, number, number, number, number, number];

/** One draw for the colored bulbs, one for their brackets; nothing new occupies a foot route. */
function blocks(root: THREE.Group, pieces: readonly Block[], luminous: boolean): THREE.InstancedMesh {
  const material = luminous
    ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .86, metalness: .1 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, pieces.length);
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < pieces.length; i++) {
    const [x, y, z, w, h, d, paint] = pieces[i];
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, color.setHex(paint));
  }
  mesh.name = luminous ? 'after-hours-lamp-ribbon' : 'after-hours-lamp-brackets';
  mesh.castShadow = false; mesh.receiveShadow = !luminous; mesh.computeBoundingSphere(); root.add(mesh);
  return mesh;
}

function pool(root: THREE.Group, texture: THREE.Texture, color: number, x: number, z: number,
  width: number, depth: number, top = SIDEWALK_TOP + .006): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map: texture, color, transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.name = 'after-hours-light-on-pavement'; mesh.rotation.x = -Math.PI / 2;
  // Just above the corresponding sidewalk/deck; the transparent edge keeps the
  // small local pools from drawing a hard plane across a step or curb.
  mesh.position.set(x, top, z); root.add(mesh); return material;
}

interface Program {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  texture: THREE.CanvasTexture;
  context: CanvasRenderingContext2D;
  key: string;
}

function program(root: THREE.Group, x: number, y: number, z: number, width: number, yaw = 0): Program {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 320;
  const context = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 320 / 768),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide }));
  mesh.name = 'tonight-program'; mesh.position.set(x, y, z); mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-.26, yaw, 0); root.add(mesh);
  return { mesh, texture, context, key: '' };
}

function updateProgram(view: Program, spot: NightlifeSpotFrame): void {
  const event = spot.event;
  const active = event && event.phase !== 'finished' && event.phase !== 'weather-hold';
  const overline = active ? event.phase === 'upcoming' ? 'LATER TONIGHT' : event.stage === 'interval' ? 'TAKE A BREATHER' : 'TONIGHT / LIVE'
    : spot.phase === 'last-call' ? 'ONE MORE FOR THE ROAD' : 'AFTER HOURS';
  const headline = active ? event.title : spot.name;
  const line = active ? event.stageLabel.toUpperCase()
    : spot.moment ? spot.moment.label.toUpperCase()
    : spot.kind === 'food' ? 'HOT FOOD · LATE TABLES' : spot.kind === 'arcade' ? 'ONE MORE RECORD · ONE MORE GAME'
      : spot.kind === 'dance' ? 'THE NIGHT IS STILL YOUNG' : spot.kind === 'music' ? 'LISTEN A LITTLE LONGER'
        : spot.kind === 'boardwalk' ? 'SEA AIR · LATE LIGHTS' : 'THERE IS STILL A SEAT';
  const key = `${overline}/${headline}/${line}/${spot.color}`;
  if (view.key === key) return;
  view.key = key;
  const ctx = view.context;
  ctx.fillStyle = '#221f30'; ctx.fillRect(0, 0, 768, 320);
  ctx.strokeStyle = hex(spot.color); ctx.lineWidth = 7; ctx.strokeRect(14, 14, 740, 292);
  ctx.fillStyle = hex(spot.color); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 27px Arial, sans-serif'; ctx.fillText(overline, 384, 67, 680);
  ctx.fillStyle = '#f4e8ee'; ctx.font = '800 55px Arial, sans-serif'; ctx.fillText(headline.toUpperCase(), 384, 159, 690);
  ctx.fillStyle = '#c7bdd8'; ctx.font = '500 23px Arial, sans-serif'; ctx.fillText(line, 384, 250, 680);
  view.texture.needsUpdate = true;
}

interface Beam {
  pivot: THREE.Group;
  material: THREE.MeshBasicMaterial;
  phase: number;
}

/** A very soft haze shaft uses no light slots, shadows, full-screen flash or strobe. */
function beam(root: THREE.Group, x: number, y: number, z: number, paint: number, phase: number): Beam {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z); root.add(pivot);
  const geometry = new THREE.ConeGeometry(2.7, 15, 7, 1, true);
  geometry.translate(0, -7.5, 0);
  const material = new THREE.MeshBasicMaterial({ color: paint, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'gentle-bandstand-haze'; pivot.add(mesh);
  return { pivot, material, phase };
}

interface Cinema {
  root: THREE.Group;
  texture: THREE.CanvasTexture;
  context: CanvasRenderingContext2D;
  frame: string;
}

function cinema(root: THREE.Group): Cinema {
  const group = new THREE.Group(); group.name = 'pavilion-picture-house'; group.visible = false; root.add(group);
  // The screen clips onto the existing equipment enclosure, entirely inside its
  // collision footprint. It does not put a new wall through the audience or aisle.
  const x = 1820.97, z = BOARDWALK_PAVILION.z;
  blocks(group, [[x + .035, 2.16, z, .12, 3.16, 8.7, DARK]], false);
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 240;
  const context = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.35, 2.85),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(x - .04, 2.16, z); screen.rotation.y = -Math.PI / 2;
  screen.name = 'silent-harbor-film'; group.add(screen);
  return { root: group, texture, context, frame: '' };
}

/** An original little harbor film: scrolling rooftops, a ferry and the moon. */
function updateCinema(view: Cinema, time: number, still: boolean, event: NightlifeEventFrame): void {
  const card = event.stage === 'doors' || event.stage === 'interval' || event.stage === 'closing';
  const frame = still ? 0 : Math.floor(time * 5);
  const key = `${event.stage}/${card ? 0 : frame}`;
  if (key === view.frame) return;
  view.frame = key;
  const ctx = view.context, t = frame / 5;
  if (card) {
    ctx.fillStyle = '#34334a'; ctx.fillRect(0, 0, 640, 240);
    ctx.strokeStyle = '#b7adc9'; ctx.lineWidth = 3; ctx.strokeRect(18, 18, 604, 204);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ddd2df';
    ctx.font = '700 17px Georgia, serif'; ctx.fillText('PALACE PICTURE HOUSE', 320, 62);
    ctx.font = '700 38px Georgia, serif';
    ctx.fillText(event.stage === 'interval' ? 'INTERMISSION' : event.stage === 'closing' ? 'GOOD NIGHT, VESPER' : 'A NIGHT BY THE WATER', 320, 121, 550);
    ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#b7adc9';
    ctx.fillText(event.stage === 'interval' ? 'Stretch your legs. The next reel is on its way.'
      : event.stage === 'closing' ? 'Take your stories home with you.' : 'An evening of little harbor pictures', 320, 176, 550);
    view.texture.needsUpdate = true; return;
  }
  ctx.fillStyle = '#777d9f'; ctx.fillRect(0, 0, 640, 240);
  ctx.fillStyle = '#e6dde6'; ctx.beginPath(); ctx.arc(511, 56, 23, 0, TAU); ctx.fill();
  ctx.fillStyle = '#34334a';
  for (let i = 0; i < 15; i++) {
    const x = ((i * 61 - t * 5) % 915 + 915) % 915 - 90, height = 27 + (i * 17) % 52;
    ctx.fillRect(x, 156 - height, 46, height);
    ctx.fillRect(x + 8, 147 - height, 10, 12);
    ctx.fillStyle = '#c1bdcf';
    for (let w = 0; w < 3; w++) ctx.fillRect(x + 5 + w * 13, 164 - height, 5, 7);
    ctx.fillStyle = '#34334a';
  }
  ctx.fillStyle = '#444d74'; ctx.fillRect(0, 156, 640, 84);
  const ship = ((t * 9) % 820) - 140;
  ctx.fillStyle = '#e5dce3'; ctx.fillRect(ship, 176, 119, 8); ctx.fillRect(ship + 19, 157, 73, 20);
  ctx.fillStyle = '#34334a'; ctx.fillRect(ship + 32, 161, 12, 7); ctx.fillRect(ship + 54, 161, 12, 7);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#a1a3bd' : '#69749a';
    ctx.fillRect((i * 117 + t * (i % 2 ? 7 : -5) + 800) % 800 - 80, 192 + i * 7, 79, 2);
  }
  ctx.fillStyle = '#272639'; ctx.fillRect(0, 0, 640, 10); ctx.fillRect(0, 230, 640, 10);
  ctx.fillStyle = '#ddd2df'; ctx.textAlign = 'left'; ctx.font = '12px Georgia, serif';
  ctx.fillText(event.stage === 'first-set' ? 'VESPER BAY / THE LAST CROSSING' : 'VESPER BAY / LIGHTS TO COME HOME TO', 22, 224);
  view.texture.needsUpdate = true;
}

interface Fireworks {
  mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  matrix: THREE.Matrix4;
  color: THREE.Color;
}
const FIREWORK_PARTICLES = 192;
const SKY_FLOWERS = [0, 6.6, 14.4, 24.1, 34.3] as const;
const SKY_FINALE = [0, 1.3, 2.7, 13.5, 15.2, 17] as const;

function fireworks(root: THREE.Group): Fireworks {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .88, depthWrite: false }), FIREWORK_PARTICLES);
  mesh.name = 'palace-over-water-firework-show'; mesh.count = 0; mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; root.add(mesh);
  return { mesh, matrix: new THREE.Matrix4(), color: new THREE.Color() };
}

/** A small timed display: rise, blossom, falling embers, then a deliberate quiet gap. */
function updateFireworks(view: Fireworks, time: number, intensity: number, low: boolean, finale: boolean): void {
  const mesh = view.mesh, offsets = finale ? SKY_FINALE : SKY_FLOWERS;
  const show = time % (finale ? 34 : 46), perBurst = low ? 12 : finale ? 32 : 28;
  let written = 0;
  const spark = (x: number, y: number, z: number, size: number, length: number, paint: number, brightness: number) => {
    if (written >= FIREWORK_PARTICLES) return;
    view.matrix.makeScale(size, length, size).setPosition(x, y, z);
    mesh.setMatrixAt(written, view.matrix); mesh.setColorAt(written++, view.color.setHex(paint).multiplyScalar(brightness));
  };
  for (let launch = 0; launch < offsets.length; launch++) {
    const age = show - offsets[launch];
    if (age < 0 || age > 6.7) continue;
    const x = 1905 + launch % 2 * 6, z = 739 + launch % 3 * 23, peak = (finale ? 31 : 24) + launch % 3 * 4;
    const paint = PALETTE[launch % PALETTE.length];
    if (age < 1.25) {
      const y = 3 + age / 1.25 * peak;
      spark(x, y, z, .14, .74, WHITE, intensity);
      for (let tail = 1; tail <= (low ? 2 : 4); tail++) {
        if (y - tail * .76 > 3) spark(x, y - tail * .76, z, .075, .29, paint, intensity * (1 - tail / 5));
      }
      continue;
    }
    const burst = age - 1.25, fade = clamp((6.7 - age) / 3.7), radius = (1 - Math.exp(-burst * .65)) * (finale ? 13 : 10);
    for (let i = 0; i < perBurst && written < FIREWORK_PARTICLES; i++) {
      // Alternate circular flowers, spherical chrysanthemums and drooping willow
      // trails. No random regeneration, camera flash, strobe or screen-wide light.
      const flower = launch % 3 === 0;
      const vertical = flower ? Math.sin(i / perBurst * TAU) * .70 : 1 - 2 * (i + .5) / perBurst;
      const radial = flower ? 1 : Math.sqrt(1 - vertical * vertical), angle = flower ? i / perBurst * TAU : i * 2.399963 + launch;
      const size = (.18 + (i % 3) * .035) * Math.max(.18, fade);
      const sx = x + Math.cos(angle) * radial * radius, sy = 3 + peak + vertical * radius - burst * burst * .65;
      const sz = z + Math.sin(angle) * radial * radius * (flower ? .32 : 1);
      spark(sx, sy, sz, size, size * 1.5, i % 7 === 0 ? WHITE : paint, fade * intensity * 1.2);
      if (!low && i % 3 === 0 && burst > .7) spark(sx, sy + .55 + burst * .11, sz, size * .55, size * 2.7, paint, fade * intensity * .44);
    }
  }
  mesh.count = written; mesh.visible = written > 0;
  if (written) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
}

interface SpotView {
  root: THREE.Group;
  lamps: THREE.InstancedMesh;
  pools: THREE.MeshBasicMaterial[];
  program: Program;
  event: THREE.Group;
  eventLamps: THREE.InstancedMesh;
  beams: Beam[];
  practicals: PracticalLamp[];
  cinema?: Cinema;
  fireworks?: Fireworks;
  details: NightlifeDetails;
}

function createFrontage(spot: NightlifeSpotFrame, texture: THREE.Texture): SpotView {
  const root = new THREE.Group(); root.name = `after-hours:${spot.id}`;
  const venue = venueById(spot.venueId), door = venue && venueDoor(venue, WORLD);
  const x = door?.x ?? spot.x, z = door?.z ?? spot.z;
  const building = venue && WORLD.obstacles.find(item => item.id === venue.buildingId);
  const left = building ? x - building.x + building.width / 2 : 8;
  const right = building ? building.x + building.width / 2 - x : 8;
  const extent = Math.min(3.36, left - .25, right - .25), lampX = Math.min(2.8, extent - .3);
  const bulbs: Block[] = [], brackets: Block[] = [], eventBulbs: Block[] = [];
  const quiet = ['harbor-hotel-late', 'sutter-night-wash', 'radio-night-window', 'ferry-last-light', 'union-after-hours'].includes(spot.id);
  const dance = spot.kind === 'dance', food = spot.kind === 'food';
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) * extent / 6;
    if (!quiet && !dance) {
      // Food counters have an even service canopy, music has a stepped marquee,
      // and record shops keep a pair of little rows of colored sleeve lights.
      const y = food ? 3.48 : spot.kind === 'arcade' ? 3.35 + i % 2 * .14 : 3.43 + (6 - Math.abs(i - 6)) * .045;
      brackets.push([x + u, y + .10, z + .22, extent / 6 + .035, .055, .085, DARK]);
      bulbs.push([x + u, y, z + .29, food ? .27 : .12, .09, .075, food && i % 3 ? WHITE : spot.color]);
    }
    eventBulbs.push([x + u, 3.85, z + .23, .29, .10, .05, PALETTE[i % PALETTE.length]]);
  }
  if (dance) for (const side of [-1, 1]) {
    brackets.push([x + side * lampX, 3.25, z + .20, .20, 2.15, .17, DARK]);
    for (let i = 0; i < 6; i++) bulbs.push([x + side * lampX, 2.38 + i * .34, z + .31, .085, .22, .045, i % 2 ? spot.color : PALETTE[2]]);
  }
  for (const side of [-1, 1]) {
    const y = quiet ? 2.93 : 2.18;
    brackets.push([x + side * lampX, y, z + .24, quiet ? .34 : .44, quiet ? .86 : .68, .17, DARK]);
    bulbs.push([x + side * lampX, y, z + .34, quiet ? .21 : .31, quiet ? .68 : .52, .055, quiet ? WHITE : spot.color]);
  }
  blocks(root, brackets, false);
  const lamps = blocks(root, bulbs, true);
  const pools = [pool(root, texture, spot.color, x, z + 2.2, 13, 9),
    pool(root, texture, WHITE, x, z + .9, 4, 4)];
  // Reserve the existing right-hand MENU/OPEN plaque. Narrow facades and offset
  // warehouse doors use only the actual available wall, below the lamp line.
  const side = left >= right ? -1 : 1, room = Math.max(left, right);
  const signWidth = Math.min(3.6, Math.max(1.4, room - 1.85));
  const signX = side * Math.min(4.8, room - signWidth / 2 - .25);
  const sign = program(root, x + signX, 1.15, z + .25, signWidth);
  const event = new THREE.Group(); event.name = 'special-night-canopy'; root.add(event);
  const eventLamps = blocks(event, eventBulbs, true);
  // Light hangs from the existing facade; neither a pole nor a booth blocks the door.
  const beams = ['dance', 'music'].includes(spot.kind)
    ? [-1, 1].map((side, i) => beam(event, x + side * 3, 4, z + .7, PALETTE[i + 1], i * 2.1)) : [];
  const practicals: PracticalLamp[] = [{ x, z: z + .35, height: 3.3, color: spot.color, size: 11, strength: 0,
    target: { x, y: .4, z: z + 3 } }];
  return { root, lamps, pools, program: sign, event, eventLamps, beams, practicals,
    details: new NightlifeDetails(root, spot, { x, z, left, right }) };
}

function createBoardwalk(spot: NightlifeSpotFrame, texture: THREE.Texture): SpotView {
  const root = new THREE.Group(); root.name = `after-hours:${spot.id}`;
  const bulbs: Block[] = [], brackets: Block[] = [], extras: Block[] = [];
  const pavilion = Math.abs(spot.z - BOARDWALK_PAVILION.z) < 45;
  const pier = !pavilion && spot.x > 1830;
  const pools: THREE.MeshBasicMaterial[] = [];
  if (pavilion) {
    for (let i = 0; i < 23; i++) {
      const z = 900 + i * .72;
      bulbs.push([1807.88, 4.35, z, .12, .15, .13, PALETTE[i % 4]]);
      extras.push([1820.94, 1.25 + i % 5 * .25, 901.4 + i * .59, .04, .14, .32, PALETTE[i % 4]]);
    }
    for (let i = 0; i < 8; i++) {
      const z = 901.4 + i * 1.85;
      brackets.push([1808.15, 4.15, z, .12, .42, .12, DARK]);
      bulbs.push([1808.15, 3.85, z, .28, .32, .28, WHITE]);
    }
    pools.push(pool(root, texture, 0xb998ff, 1814, 908, 19, 22, .062));
    pools.push(pool(root, texture, 0xff8c91, 1807, 908, 13, 18, .062));
  } else if (pier) {
    // These ribbons follow the existing seaward rail, leaving the carousel and
    // wheel enclosure untouched and keeping the center of the pier readable.
    for (let i = 0; i < 40; i++) {
      const z = 733 + i * 1.5;
      bulbs.push([1889.63, 1.17, z, .12, .095, .32, PALETTE[Math.floor(i / 5) % 4]]);
    }
    for (const z of [737, 762, 787]) pools.push(pool(root, texture, 0x92b8ff, 1882, z, 15, 20, .062));
    for (let i = 0; i < 28; i++) extras.push([1843.8 + i * 1.6, 5.08, 792, .19, .25, .19, PALETTE[i % 4]]);
  }
  if (!pier) {
    const shops = BOARDWALK_SHOPS.filter(shop => pavilion ? shop.z > 800 : shop.z < 750);
    for (let index = 0; index < shops.length; index++) {
      const shop = shops[index], paint = PALETTE[index % 4];
      for (let i = 0; i < 13; i++) {
        bulbs.push([1813.02, 3.10, shop.z - 4.6 + i * .76, .12, .13, .12, paint]);
        extras.push([1813.02, 3.56, shop.z - 4.6 + i * .76, .1, .12, .1, PALETTE[i % 4]]);
      }
      pools.push(pool(root, texture, paint, 1810.5, shop.z, 11, 14, .062));
    }
    // Suspended paper lanterns use the old promenade lamp line as their anchors.
    for (let i = 0; i < 10; i++) {
      const z = (pavilion ? 818 : 636) + i * 7;
      brackets.push([1824.65, 4.76, z, .035, .48, .035, DARK]);
      bulbs.push([1824.65, 4.29, z, .42, .51, .42, PALETTE[i % 4]]);
    }
  }
  if (brackets.length) blocks(root, brackets, false);
  const lamps = blocks(root, bulbs, true);
  const event = new THREE.Group(); event.name = 'palace-special-night'; root.add(event);
  const eventLamps = blocks(event, extras, true);
  const sign = pavilion ? program(root, 1807.7, 3.3, 901.5, 4.3, -Math.PI / 2)
    : pier ? program(root, 1827.7, 3.25, 750, 3.6, -Math.PI / 2)
      : program(root, 1813.92, 1.8, spot.z + 4.6, 2.2, -Math.PI / 2);
  const beams = pavilion ? [902.8, 913.2].map((z, i) => beam(event, 1821.1, 3.5, z, PALETTE[i], i * 2.3)) : [];
  const practicals: PracticalLamp[] = [{ x: pavilion ? 1821 : pier ? 1888 : 1813, z: spot.z,
    height: pavilion ? 3.6 : 4.2, color: spot.color, size: pavilion ? 22 : 15, strength: 0,
    target: { x: pavilion ? 1808 : pier ? 1880 : 1806, y: .4, z: spot.z } }];
  return { root, lamps, pools, program: sign, event, eventLamps, beams, details: new NightlifeDetails(root, spot),
    practicals, cinema: pavilion ? cinema(root) : undefined, fireworks: pier ? fireworks(root) : undefined };
}

/** Event lights accompany physical citizens; they never manufacture another decorative crowd. */
export class CityNightlifeSet {
  private readonly root = new THREE.Group();
  private readonly texture = glowTexture();
  private readonly views = new Map<string, SpotView>();
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {
    this.root.name = 'city-after-dark'; this.root.visible = false; scene.add(this.root);
  }

  update(state: GameState, focus: Vec2, options: NightlifeRenderOptions): void {
    const darkness = worldClock(state.time).darkness;
    this.root.visible = !options.hidden && venueNightlifeEnabled(state) && darkness > .015;
    if (!this.root.visible) return;
    const frame = nightlifeFrame(state.time, options.climate.weather);
    const wet = climateLevel(options.climate, 'wet'), haze = climateLevel(options.climate, 'haze'), wind = climateLevel(options.climate, 'wind');
    for (const view of this.views.values()) view.root.visible = false;
    for (const spot of frame.spots) {
      const venue = venueById(spot.venueId);
      if (venue && venueNightlifeReason(state, venue)) continue;
      const boardwalk = spot.id.startsWith('strand-');
      const range = boardwalk ? 172 : 118;
      if ((spot.x - focus.x) ** 2 + (spot.z - focus.z) ** 2 > range * range || spot.energy <= .015) continue;
      let view = this.views.get(spot.id);
      if (!view) {
        view = boardwalk ? createBoardwalk(spot, this.texture) : createFrontage(spot, this.texture);
        this.views.set(spot.id, view); this.root.add(view.root);
        registerPracticalLights(this.scene, view.root, view.practicals);
      }
      view.root.visible = true;
      const amount = darkness * clamp(spot.energy * 1.4);
      view.practicals.forEach(lamp => { lamp.strength = amount * .12; });
      const still = options.reducedMotion || options.reducedFlashes;
      const breathe = still ? 1 : .94 + .06 * Math.sin(state.time * .56 + spot.x * .1);
      (view.lamps.material as THREE.MeshBasicMaterial).color.setScalar(amount * breathe);
      view.pools.forEach((material, index) => { material.opacity = amount * (.21 + wet * .075) * (index ? .72 : 1); });
      updateProgram(view.program, spot);
      view.program.mesh.material.color.setScalar(.55 + amount * .45);
      const event = spot.event;
      const live = !!event && (event.phase === 'live' || event.phase === 'ending') && event.intensity > .01;
      const performing = live && event!.stage !== 'interval' && event!.stage !== 'doors' && event!.stage !== 'closing';
      view.event.visible = live;
      (view.eventLamps.material as THREE.MeshBasicMaterial).color.setScalar(amount * (live ? .55 + event!.intensity * .45 : 0));
      for (const beam of view.beams) {
        const moving = still ? beam.phase : state.time * .18 + beam.phase;
        if (boardwalk) beam.pivot.rotation.set(Math.sin(moving) * .07, Math.cos(moving) * .13, -1.32 + Math.sin(moving) * .07);
        else beam.pivot.rotation.set(-1.23 + Math.sin(moving) * .06, Math.cos(moving) * .23, 0);
        beam.material.opacity = performing && !options.reducedFlashes && options.quality === 'high'
          && event!.kind !== 'cinema' ? amount * event!.intensity * (.025 + haze * .022) : 0;
      }
      if (view.cinema) {
        view.cinema.root.visible = live && event!.kind === 'cinema';
        if (view.cinema.root.visible) updateCinema(view.cinema, state.time, still, event!);
      }
      if (view.fireworks) {
        view.fireworks.mesh.visible = false;
        if (performing && event!.kind === 'fireworks' && !still) {
          const start = event!.program?.find(cue => cue.stage === event!.stage)?.at ?? event!.hours[0];
          const elapsed = (worldClock(state.time).hour - start + 24) % 24 * CITY_DAY_SECONDS / 24;
          updateFireworks(view.fireworks, elapsed, event!.intensity * darkness, options.quality === 'low', event!.stage === 'encore');
        }
      }
      view.details.update(spot, { time: state.time, amount, still, reducedFlashes: options.reducedFlashes,
        quality: options.quality, wind, haze });
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.root.removeFromParent();
    for (const view of this.views.values()) unregisterPracticalLights(this.scene, view.root);
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>([this.texture]);
    this.root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      if (object instanceof THREE.InstancedMesh) object.dispose();
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material);
        if ('map' in material && material.map instanceof THREE.Texture) textures.add(material.map);
      }
    });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    textures.forEach(texture => texture.dispose()); this.views.clear(); this.root.clear();
  }
}
