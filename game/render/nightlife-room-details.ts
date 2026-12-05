import * as THREE from 'three';
import { restaurantByVenue } from '../food';
import { NIGHTLIFE_SPOTS, type NightlifeSpotFrame } from '../nightlife-events';
import type { VenueDefinition, VenueProp } from '../venue-types';
import { VenueBatch, disposeVenueGeometry } from './venue-props';

interface SteamSource { x: number; y: number; z: number; phase: number }
interface Drum { x: number; y: number; z: number; turn: number; radius: number; phase: number }
interface Platter { x: number; y: number; z: number; radius: number; phase: number }
const PAPER = 0xe9dfe7, INK = 0x34313f, SILVER = 0xbfc3ce;
const PALETTE = [0xc69ead, 0xa8a2c6, 0x92a9c8, 0xd0c5d2];

function local(prop: VenueProp, x: number, z: number): { x: number; z: number } {
  const turn = prop.rotation ?? 0, c = Math.cos(turn), s = Math.sin(turn);
  return { x: prop.x + x * c + z * s, z: prop.z - x * s + z * c };
}

/** A room's late details share fixed instance pools; no new floor obstacles or lights. */
export class VenueNightDetails {
  private readonly root = new THREE.Group();
  private readonly pose = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly steamSources: SteamSource[] = [];
  private readonly drums: Drum[] = [];
  private readonly platters: Platter[] = [];
  private steam?: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private laundry?: THREE.InstancedMesh;
  private records?: THREE.InstancedMesh;
  private board?: { context: CanvasRenderingContext2D; texture: THREE.CanvasTexture; key: string };
  private airLamp?: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Group, private readonly venue: VenueDefinition) {
    this.root.name = 'room-after-hours'; parent.add(this.root);
    if (!NIGHTLIFE_SPOTS.some(spot => spot.venueId === venue.id)) return;
    const kit = new VenueBatch();
    this.buildBoard(kit);
    const restaurant = !!restaurantByVenue(venue.id);
    let tableCount = 0;
    for (const prop of venue.props) {
      // These points sit above the cups, bowls and cooking surfaces already drawn by the room.
      if (prop.kind === 'stove' && restaurant) this.addSteam(prop, prop.w * .18, -.12, prop.h + .20);
      if (prop.kind === 'table' && (restaurant || venue.style === 'hotel') && tableCount++ < 3) {
        if (venue.style === 'freight' && prop.label !== 'CREW TABLE') continue;
        this.addSteam(prop, venue.style === 'hotel' ? -prop.w * .25 : -Math.min(1.25, prop.w * .28),
          venue.style === 'hotel' ? .05 : .12, prop.h * .91 + .35);
      }
      if (prop.kind === 'washer') this.buildDrums(kit, prop);
      if (prop.kind === 'turntable' || prop.kind === 'dj-booth') {
        const stage = venue.props.find(p => p.kind === 'stage' && Math.abs(p.x - prop.x) < p.w / 2 && Math.abs(p.z - prop.z) < p.d / 2);
        for (const x of prop.kind === 'dj-booth' ? [-prop.w * .29, prop.w * .29] : [0]) {
          const at = local(prop, x, 0);
          this.platters.push({ ...at, y: .065 + (stage?.h ?? 0) + prop.h + .035,
            radius: Math.min(.15, prop.w * .065), phase: this.platters.length * 1.7 });
        }
      }
      if (prop.kind === 'counter' && venue.style === 'radio') this.requestCards(kit, prop);
      if (prop.kind === 'table' && venue.style === 'hotel' && prop.z > 3) this.loungeCards(kit, prop);
      if (prop.kind === 'table' && venue.style === 'ferry') this.timetables(kit, prop);
    }
    if (venue.style === 'radio') kit.box(1.2, 2.77, -4.9, .045, .23, .045, SILVER, 0, 'metal');
    kit.finish(this.root);
    if (this.steamSources.length) {
      this.steam = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({
        color: 0xdad4e2, transparent: true, opacity: .10, depthWrite: false, toneMapped: false,
      }), this.steamSources.length * 4);
      this.steam.name = 'late-kitchen-steam'; this.steam.frustumCulled = false; this.root.add(this.steam);
    }
    if (this.drums.length) this.laundry = this.instances(this.drums.length * 3, 'washhouse-turning-laundry');
    if (this.platters.length) this.records = this.instances(this.platters.length * 2, 'late-record-labels');
    if (venue.style === 'radio') {
      this.airLamp = new THREE.MeshBasicMaterial({ color: 0xeaa6bd, toneMapped: false });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(.34, .12, .06), this.airLamp);
      lamp.name = 'overnight-studio-on-air'; lamp.position.set(1.2, 2.90, -4.9); this.root.add(lamp);
    }
    this.root.visible = false;
  }

  private instances(count: number, name: string): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ roughness: .82, metalness: .03 }), count);
    mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true; this.root.add(mesh); return mesh;
  }

  private addSteam(prop: VenueProp, x: number, z: number, y: number): void {
    if (this.steamSources.length >= 7) return;
    this.steamSources.push({ ...local(prop, x, z), y: y + .065, phase: this.steamSources.length * 1.73 });
  }

  private buildBoard(kit: VenueBatch): void {
    const v = this.venue, titleWidth = Math.min(v.width * .50, 8.3);
    const width = Math.min(4.3, v.width / 2 - titleWidth / 2 - 1), x = v.width / 2 - width / 2 - .5;
    const z = -v.depth / 2 + .38;
    let y = 3.16;
    // Keep the new bill outside the existing center title, above the actual rear
    // screen, shelves or speakers. The terminal's tall departure board remains readable.
    for (const prop of v.props) {
      if (['stage', 'rug', 'lamp'].includes(prop.kind)) continue;
      const turn = prop.rotation ?? 0;
      const halfX = (Math.abs(Math.cos(turn)) * prop.w + Math.abs(Math.sin(turn)) * prop.d) / 2;
      const halfZ = (Math.abs(Math.sin(turn)) * prop.w + Math.abs(Math.cos(turn)) * prop.d) / 2;
      if (prop.z - halfZ > -v.depth / 2 + 2.5 || Math.abs(prop.x - x) > halfX + width / 2 + .10) continue;
      y = Math.max(y, prop.h + .60);
    }
    kit.box(x, y, z, width + .14, .91, .07, INK);
    kit.box(x, y, z + .038, width + .05, .83, .015, SILVER);
    const canvas = document.createElement('canvas'); canvas.width = 896; canvas.height = 168;
    const context = canvas.getContext('2d')!, texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, .78),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    mesh.name = 'room-current-program'; mesh.position.set(x, y, z + .051); this.root.add(mesh);
    this.board = { context, texture, key: '' };
  }

  private buildDrums(kit: VenueBatch, prop: VenueProp): void {
    const levels = prop.h > 1.8 ? 2 : 1, height = prop.h / levels, radius = Math.min(prop.w * .30, height * .26);
    for (let level = 0; level < levels; level++) {
      const at = local(prop, 0, prop.d * .55), y = .065 + level * height + height * .43;
      kit.box(at.x, y, at.z, radius * 1.40, radius * 1.40, .018, INK, prop.rotation ?? 0);
      this.drums.push({ ...at, y, turn: prop.rotation ?? 0, radius, phase: this.drums.length * 3.47 });
    }
  }

  private requestCards(kit: VenueBatch, prop: VenueProp): void {
    const at = local(prop, 0, prop.d * .16), turn = prop.rotation ?? 0, y = .065 + prop.h;
    for (let i = 0; i < 4; i++) kit.box(at.x + i * .022, y + .012 + i * .016, at.z, .48, .014, .26, PAPER, turn - .06 + i * .03);
    kit.sign({ text: 'NIGHT SHIFT REQUESTS', x: at.x, y: y + .074, z: at.z, w: .40, h: .12,
      turn, flat: true, color: INK });
  }

  private loungeCards(kit: VenueBatch, prop: VenueProp): void {
    const at = local(prop, -.04, prop.d * .30), y = .065 + prop.h * .91 + .075;
    kit.box(at.x, y, at.z, .47, .022, .23, 0xc6b3d1, prop.rotation ?? 0);
    kit.sign({ text: 'TEA UNTIL THE FIRST FERRY', x: at.x, y: y + .014, z: at.z,
      w: .42, h: .16, flat: true, turn: prop.rotation ?? 0, color: INK });
  }

  private timetables(kit: VenueBatch, prop: VenueProp): void {
    const turn = prop.rotation ?? 0, y = .065 + prop.h * .91 + .082;
    for (let index = 0; index < 4; index++) {
      const at = local(prop, -prop.w * .32 + index * .21, -prop.d * .30);
      kit.box(at.x, y + index * .006, at.z, .34, .014, .28, PAPER, turn + index * .04);
    }
    const at = local(prop, 0, -prop.d * .30);
    kit.sign({ text: 'CROSSINGS / ASK AT THE QUAY', x: at.x, y: y + .033, z: at.z,
      w: .65, h: .14, flat: true, turn, color: INK });
  }

  update(time: number, spot: NightlifeSpotFrame | undefined, reducedMotion: boolean, reducedFlashes: boolean, interrupted: boolean): void {
    this.root.visible = !!spot && spot.energy > .025 && !interrupted;
    if (!this.root.visible || !spot) return;
    const event = spot.event, playing = !!event && ['live', 'ending'].includes(event.phase);
    const interval = playing && ['doors', 'interval', 'last-orders', 'closing'].includes(event.stage);
    if (this.board) {
      const title = playing ? event.title : spot.moment?.label ?? 'The room is still open';
      const line = playing ? event.stageLabel : spot.phase === 'last-call' ? 'FINISH YOUR CUP · THE CITY IS WAKING'
        : this.venue.style === 'radio' ? 'OVERNIGHT RECORDS · REQUESTS · COMPANY'
          : this.venue.style === 'laundrette' ? 'WASH · FOLD · STAY A LITTLE LONGER'
            : this.venue.style === 'ferry' ? 'WAITING ROOM OPEN · BOARDING IS OUTSIDE' : 'LATE COMPANY · THERE IS STILL A SEAT';
      const key = `${title}/${line}/${spot.color}`;
      if (this.board.key !== key) {
        const ctx = this.board.context; this.board.key = key;
        ctx.fillStyle = '#252230'; ctx.fillRect(0, 0, 896, 168);
        ctx.fillStyle = `#${spot.color.toString(16).padStart(6, '0')}`; ctx.fillRect(12, 15, 5, 138);
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f0e8ee';
        ctx.font = '600 43px Georgia, serif'; ctx.fillText(title, 37, 61, 820);
        ctx.fillStyle = '#c5b9d8'; ctx.font = '500 24px sans-serif'; ctx.fillText(line.toUpperCase(), 39, 123, 815);
        this.board.texture.needsUpdate = true;
      }
    }
    if (this.airLamp) this.airLamp.color.setHex(interval ? 0x9b93ab : 0xeaa6bd);
    if (this.steam) {
      this.steam.visible = !reducedMotion;
      if (this.steam.visible) {
        let i = 0;
        for (const source of this.steamSources) for (let puff = 0; puff < 4; puff++) {
          const age = ((time * .21 + source.phase + puff * .25) % 1 + 1) % 1;
          const scale = Math.sin(age * Math.PI) * (.035 + age * .09);
          this.pose.position.set(source.x + Math.sin(age * 5 + source.phase) * age * .12,
            source.y + age * .73, source.z + Math.cos(age * 4 + source.phase) * age * .07);
          this.pose.rotation.set(0, age, age * .4); this.pose.scale.set(scale, scale * 1.6, scale);
          this.pose.updateMatrix(); this.steam.setMatrixAt(i++, this.pose.matrix);
        }
        this.steam.instanceMatrix.needsUpdate = true;
      }
    }
    if (this.laundry) {
      let i = 0;
      for (const drum of this.drums) {
        const elapsed = time + drum.phase, cycle = elapsed % 68;
        const turns = Math.floor(elapsed / 68) * 60.9 + Math.min(35, cycle) * .9 + Math.max(0, Math.min(14, cycle - 35)) * 2.1;
        const t = reducedMotion ? drum.phase : turns;
        for (let piece = 0; piece < 3; piece++) {
          const angle = t + piece * Math.PI * 2 / 3, x = Math.cos(angle) * drum.radius * .32;
          this.pose.position.set(drum.x + x * Math.cos(drum.turn) + Math.sin(drum.turn) * .025,
            drum.y + Math.sin(angle) * drum.radius * .34, drum.z - x * Math.sin(drum.turn) + Math.cos(drum.turn) * .025);
          this.pose.rotation.set(0, drum.turn, angle, 'YXZ'); this.pose.scale.set(drum.radius * .60, drum.radius * .32, .025);
          this.pose.updateMatrix(); this.laundry.setMatrixAt(i, this.pose.matrix);
          this.laundry.setColorAt(i, this.color.setHex(PALETTE[(i + Math.floor(drum.phase)) % PALETTE.length])); i++;
        }
      }
      this.laundry.instanceMatrix.needsUpdate = true;
      if (this.laundry.instanceColor) this.laundry.instanceColor.needsUpdate = true;
    }
    if (this.records) {
      let i = 0;
      for (const platter of this.platters) {
        const turn = reducedMotion || reducedFlashes || interval ? platter.phase : time * 1.6 + platter.phase;
        this.pose.position.set(platter.x, platter.y, platter.z); this.pose.rotation.set(0, turn, 0);
        this.pose.scale.set(platter.radius, .012, platter.radius); this.pose.updateMatrix();
        this.records.setMatrixAt(i, this.pose.matrix); this.records.setColorAt(i++, this.color.setHex(0xc9afda));
        this.pose.position.set(platter.x + Math.cos(turn) * platter.radius * .28, platter.y + .008,
          platter.z - Math.sin(turn) * platter.radius * .28);
        this.pose.scale.set(.018, .008, .028); this.pose.updateMatrix();
        this.records.setMatrixAt(i, this.pose.matrix); this.records.setColorAt(i++, this.color.setHex(PAPER));
      }
      this.records.instanceMatrix.needsUpdate = true;
      if (this.records.instanceColor) this.records.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void { disposeVenueGeometry(this.root); this.root.removeFromParent(); }
}
