import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameState, VehicleDamageState, VehicleState, ViewBounds } from '../core/types';
import type { VehicleDefinition } from '../vehicle-types';
import { watercraftProfile, type WatercraftProfile } from '../watercraft-roster';
import { MARINAS, MARINE_BUOYS, MARINE_WATER_LEVEL } from '../marine-world';
import { vehicleLampStrength } from '../core/vehicle-damage';
import { BEACON_LENS_INTENSITY, vehicleBeaconPulse } from './vehicle-light-signals';

/** The harbor surface sits below street datum; hull geometry uses its own waterline. */
export const WATERCRAFT_SURFACE_Y = MARINE_WATER_LEVEL;
type Point = readonly [number, number, number];
type MarinePose = {
  driver?: string | null; health?: number; steering: number; siren: boolean; beacons?: boolean;
  vx?: number; vz?: number; heading?: number; damage?: Partial<VehicleDamageState>;
  marine?: { pitch?: number; roll?: number; bob?: number; throttle?: number; moored?: boolean };
};
interface MarineRig {
  hull: THREE.Group; paint: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial;
  helm: THREE.Group; passengers: THREE.Group; wheel: THREE.Group; propulsion: THREE.Group;
  lamps: { material: THREE.MeshStandardMaterial; kind: 'port' | 'starboard' | 'mast' | 'red' | 'blue' | 'amber' }[];
  profile: WatercraftProfile;
}
/** Fixed detail is baked by finish: rails, cleats and cockpit fittings do not add draws. */
class MarineBatch {
  private parts: THREE.BufferGeometry[] = [];
  private tint = new THREE.Color();
  add(geometry: THREE.BufferGeometry, color: number): void {
    this.tint.setHex(color);
    const positions = geometry.getAttribute('position'), colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) colors.set([this.tint.r, this.tint.g, this.tint.b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); this.parts.push(geometry);
  }
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color);
  }
  bar(color: number, a: Point, b: Point, width: number, depth = width): void {
    const first = new THREE.Vector3(...a), second = new THREE.Vector3(...b), delta = second.clone().sub(first);
    const shape = new THREE.BoxGeometry(width, delta.length(), depth);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    const middle = first.add(second).multiplyScalar(.5); shape.translate(middle.x, middle.y, middle.z); this.add(shape, color);
  }
  quad(color: number, a: Point, b: Point, c: Point, d: Point): void {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    shape.computeVertexNormals(); this.add(shape, color);
  }
  ring(color: number, x: number, y: number, z: number, radius: number, tube: number, rx = 0, ry = 0): void {
    this.add(new THREE.TorusGeometry(radius, tube, 4, 12).rotateX(rx).rotateY(ry).translate(x, y, z), color);
  }
  mesh(name: string, material: THREE.Material): THREE.Mesh {
    const pieces = this.parts.map(part => part.index ? part.toNonIndexed() : part);
    const geometry = pieces.length ? mergeGeometries(pieces)! : new THREE.BufferGeometry();
    for (const part of new Set([...pieces, ...this.parts])) part.dispose();
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
  }
}
const STEEL = 0xa0aca6, RUBBER = 0x263538, TEAK = 0x9e7850, LINEN = 0xe7ddc4, GLASS = 0x588b95;
const letters: Record<string, readonly string[]> = {
  A: ['0110','1001','1111','1001','1001'], B: ['1110','1001','1110','1001','1110'], E: ['1111','1000','1110','1000','1111'],
  I: ['111','010','010','010','111'], L: ['1000','1000','1000','1000','1111'], M: ['10001','11011','10101','10001','10001'],
  N: ['1001','1101','1011','1001','1001'], O: ['0110','1001','1001','1001','0110'], P: ['1110','1001','1110','1000','1000'],
  R: ['1110','1001','1110','1010','1001'], S: ['0111','1000','0110','0001','1110'], C: ['0111','1000','1000','1000','0111'],
  V: ['1001','1001','1001','1010','0100'], '0': ['0110','1001','1001','1001','0110'], '1': ['010','110','010','010','111'], '7': ['1111','0001','0010','0100','0100'],
};
function stencil(batch: MarineBatch, text: string, color: number, side: number, x: number, y: number, z: number, pixel: number): void {
  let cursor = 0;
  for (const letter of text) {
    const rows = letters[letter]; if (!rows) { cursor += 3; continue; }
    for (let row = 0; row < rows.length; row++) for (let column = 0; column < rows[row].length; column++) {
      if (rows[row][column] === '1') batch.box(color, x, y + (4-row)*pixel, z-side*(cursor+column)*pixel, .012, pixel*.83, pixel*.83);
    }
    cursor += rows[0].length + 1;
  }
}
function cleat(batch: MarineBatch, x: number, y: number, z: number, size = 1): void {
  batch.box(STEEL,x,y,z,.10*size,.08*size,.13*size); batch.box(STEEL,x,y+.05*size,z,.07*size,.045*size,.30*size);
}
function plankDeck(batch: MarineBatch, width: number, length: number, y: number, z: number): void {
  batch.box(TEAK,0,y,z,width,.065,length);
  const count = Math.max(3,Math.round(width/.17));
  for (let i=1;i<count;i++) batch.box(0x67543d,-width/2+i*width/count,y+.034,z,.014,.006,length-.03);
}
function seat(batch: MarineBatch, x: number, y: number, z: number, width: number, color = LINEN): void {
  batch.box(0x3d4c49,x,y-.18,z,width*.72,.34,.38); batch.box(color,x,y,z,width,.15,.53);
  batch.box(color,x,y+.29,z+.23,width,.55,.12,-.10); batch.box(0xaaa78e,x,y+.32,z+.305,width*.86,.055,.013);
}
function rail(batch: MarineBatch, width: number, length: number, deck: number, aft = false): void {
  const zPositions = aft ? [length*.10,length*.29,length*.41] : [-length*.41,-length*.31,-length*.16];
  for (const side of [-1,1]) {
    let previous: Point | undefined;
    for (let i=0;i<zPositions.length;i++) {
      const x=side*width*(aft?.43:[.20,.36,.43][i]), z=zPositions[i], point: Point=[x,deck+.53,z];
      batch.bar(STEEL,[x,deck+.04,z],point,.033); batch.box(STEEL,x,deck+.035,z,.10,.025,.12);
      if (previous) batch.bar(STEEL,previous,point,.035); previous=point;
    }
  }
  if (!aft) batch.bar(STEEL,[-width*.20,deck+.53,-length*.41],[width*.20,deck+.53,-length*.41],.035);
}
function hull(batch: MarineBatch, definition: VehicleDefinition, profile: WatercraftProfile, paint: number): void {
  const w=definition.spec.width/2,l=definition.spec.length/2,d=profile.deckHeight, jet=profile.hull==='jet-ski';
  const stations=[-.94,-.72,-.40,.12,.62,.88], beams=profile.hull==='tug'?[.17,.76,.96,1,.98,.83]:[.055,.57,.91,1,.99,.86];
  const color=profile.hull==='police'?LINEN:paint;
  for(let i=0;i<stations.length-1;i++) {
    const za=stations[i]*l,zb=stations[i+1]*l,xa=beams[i]*w,xb=beams[i+1]*w,ya=d+(i<2?(.12-i*.045):0),yb=d+(i+1<2?.075:0);
    for(const side of [-1,1]) {
      const ua:Point=[xa*side,ya,za],ub:Point=[xb*side,yb,zb],la:Point=[xa*side*.79,-.12,za],lb:Point=[xb*side*.79,-.12,zb];
      const ba:Point=[xa*side*.40,-profile.draft,za],bb:Point=[xb*side*.40,-profile.draft,zb];
      if(side>0){batch.quad(color,ua,ub,lb,la);batch.quad(RUBBER,la,lb,bb,ba);}else{batch.quad(color,la,lb,ub,ua);batch.quad(RUBBER,ba,bb,lb,la);}
      batch.bar(RUBBER,[xa*side,ya-.045,za],[xb*side,yb-.045,zb],jet?.055:.085,jet?.06:.11);
      batch.bar(definition.visual.accent,[xa*side*.85,jet?.03:.17,za],[xb*side*.85,jet?.03:.17,zb],jet?.08:.11,.035);
    }
    batch.quad(jet?paint:0xc8c7ac,[-xa,ya,za],[-xb,yb,zb],[xb,yb,zb],[xa,ya,za]);
    batch.quad(RUBBER,[-xa*.40,-profile.draft,za],[xa*.40,-profile.draft,za],[xb*.40,-profile.draft,zb],[-xb*.40,-profile.draft,zb]);
  }
  // Close the fine bow stem; the side panels alone leave a visible opening on head-on views.
  const bowWidth = beams[0] * w, bowZ = stations[0] * l;
  batch.quad(color, [-bowWidth * .79, -.12, bowZ], [-bowWidth, d + .12, bowZ],
    [bowWidth, d + .12, bowZ], [bowWidth * .79, -.12, bowZ]);
  const sternW=beams.at(-1)!*w,sternZ=stations.at(-1)!*l;
  batch.box(color,0,d*.42,sternZ,sternW*2,d*1.16,.10);
  if(!jet){
    plankDeck(batch,w*1.62,l*.91,d+.025,l*.31);
    for(const side of [-1,1]){
      batch.box(color,side*w*.91,d+.14,l*.11,.14,.25,l*1.32);
      for(const z of [-l*.39,l*.66])cleat(batch,side*w*.82,d+.24,z);
      for(let n=0;n<3;n++)batch.box(0x3a5153,side*w*.985,d*.38,l*.20+n*.13,.012,.04,.075);
    }
    batch.box(RUBBER,0,d+.09,-l*.53,w*.53,.045,l*.28);batch.box(0xa7b8b0,0,d+.115,-l*.53,w*.47,.014,l*.24);batch.box(STEEL,0,d+.13,-l*.47,.16,.03,.035);
  }
}
function outboard(batch: MarineBatch,x:number,y:number,z:number,size=1,paint=0x304951):void {
  batch.box(STEEL,x,y+.10,z-.14*size,.22*size,.14*size,.35*size);batch.box(paint,x,y+.17*size,z,.44*size,.61*size,.52*size,-.06);
  batch.box(0x182c34,x,y+.46*size,z,.40*size,.08*size,.44*size);batch.box(LINEN,x,y+.25*size,z+.267*size,.30*size,.052*size,.016);
  batch.box(0x485b5e,x,y-.34*size,z+.09*size,.15*size,.61*size,.19*size,.08);batch.box(0x253e44,x,y-.62*size,z+.04*size,.27*size,.11*size,.40*size);
}
function wheelRig(x:number,y:number,z:number,jet:boolean):THREE.Group {
  const root=new THREE.Group();root.name=jet?'watercraft-handlebars':'watercraft-helm-wheel';root.position.set(x,y,z);const b=new MarineBatch();
  if(jet){b.box(RUBBER,0,0,0,.58,.065,.065);b.box(STEEL,0,-.12,.03,.055,.26,.055,-.25);for(const side of [-1,1])b.box(0x1d2c32,side*.28,0,.015,.13,.08,.10);}
  else {b.ring(RUBBER,0,0,0,.16,.022,-.45);b.bar(STEEL,[0,0,0],[-.13,-.07,-.035],.025);b.bar(STEEL,[0,0,0],[.13,-.07,-.035],.025);b.bar(STEEL,[0,0,0],[0,.13,.065],.025);b.box(STEEL,0,0,0,.06,.06,.07);}
  root.add(b.mesh('watercraft-steering',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.2})));return root;
}
function occupant(profile:WatercraftProfile,passenger=false):THREE.Group {
  const root=new THREE.Group();root.name=passenger?'watercraft-passenger':'watercraft-operator';const b=new MarineBatch(),police=profile.hull==='police',jet=profile.hull==='jet-ski';
  const shirt=police?0x253c50:profile.hull==='rescue'?0xd26b39:profile.hull==='fishing'?0x87995c:profile.hull==='tug'?0x667c80:passenger?0xe1c78d:0xc9d4ba;
  const skin=passenger?0x976d51:0xc99b74,trousers=police?0x172c3e:0x334e59;
  b.box(trousers,0,.06,.04,.35,.17,.33);b.box(shirt,0,.31,.02,.39,.42,.26,jet?-.12:0);
  b.box(jet||profile.hull==='rescue'?0xc89a43:shirt,0,.34,-.126,.28,.29,.06);b.box(skin,0,.65,-.01,.25,.28,.25);
  b.box(police?0x20394b:0x514236,0,.803,-.015,.28,.055,.28);
  if(police||profile.hull==='fishing'||profile.hull==='tug')b.box(police?0x20394b:0x716d51,0,.765,-.13,.28,.045,.19);
  b.box(0x2a3a3a,0,.69,-.143,.23,.035,.02);if(police)b.box(0xd6bc77,-.095,.40,-.125,.06,.085,.02);
  for (const side of [-1, 1]) {
    if (jet) {
      // Straddle the saddle and put both soles on the raised footwells.
      b.bar(trousers, [side * .13, .04, .03], [side * .31, -.02, -.17], .14);
      b.bar(trousers, [side * .31, -.02, -.17], [side * .43, -.13, -.32], .14);
      b.box(RUBBER, side * .43, -.16, -.35, .16, .10, .25);
    } else {
      b.box(trousers, side * .13, -.04, -.16, .14, .14, .36, .08);
      b.box(trousers, side * .13, -.19, -.30, .14, .26, .14);
      b.box(RUBBER, side * .13, -.31, -.35, .16, .10, .23);
    }
    b.bar(shirt, [side * .245, .46, .015], [side * .24, .24, -.18], .13, .14);
    b.bar(skin, [side * .24, .24, -.18], [side * .14, .31, -.34], .10, .10);
    b.box(skin, side * .14, .31, -.35, .105, .095, .10);
  }
  root.add(b.mesh('watercraft-seated-person',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86})));return root;
}
function dashboard(body:MarineBatch,windows:MarineBatch,x:number,y:number,z:number,width:number):void {
  body.box(LINEN,x,y,z,width,.49,.37,-.12);body.box(RUBBER,x,y+.26,z+.07,width*.86,.07,.25,-.23);
  body.box(0x334c50,x-width*.19,y+.305,z+.06,width*.31,.018,.15,-.23);body.box(0x9bc7bb,x-width*.19,y+.315,z+.06,width*.24,.01,.11,-.23);
  for(const offset of [0,.14])body.box(LINEN,x+width*.12+offset,y+.315,z+.05,.07,.014,.07,-.23);
  body.box(RUBBER,x+width*.37,y+.30,z+.11,.06,.10,.10);body.bar(STEEL,[x+width*.37,y+.31,z+.11],[x+width*.37,y+.43,z+.06],.025);
  windows.box(GLASS,x,y+.52,z-.10,width*.91,.45,.035,-.20);
  for(const side of [-1,1])body.bar(STEEL,[x+side*width*.48,y+.31,z-.145],[x+side*width*.48,y+.74,z-.055],.035);
  body.box(STEEL,x,y+.75,z-.055,width,.035,.035);
}

/** Purpose-built hulls: exposed cockpits, gunwales and working gear distinguish the fleet. */
export function createWatercraftMesh(definition:VehicleDefinition,color?:number):THREE.Group {
  const profile=watercraftProfile(definition.id);if(!profile)throw new Error(`Unknown watercraft: ${definition.id}`);
  const root=new THREE.Group();root.name=`vehicle-${definition.id}`;const frame=new THREE.Group();frame.name='watercraft-hull';root.add(frame);
  const paintColor=color??definition.spec.color,body=new MarineBatch(),windows=new MarineBatch();
  const w=definition.spec.width,l=definition.spec.length,deck=profile.deckHeight,police=profile.hull==='police';hull(body,definition,profile,paintColor);
  const propulsion=new THREE.Group();propulsion.name='watercraft-propulsion';frame.add(propulsion);const engines=new MarineBatch();let mastY=deck+.61,mastZ=l*.29;
  if(profile.hull==='jet-ski'){
    body.box(RUBBER,0,.43,.34,.48,.22,1.62,-.035);body.box(0x4d6263,0,.56,.40,.43,.08,1.38,-.035);
    body.box(paintColor,0,.54,-.67,.71,.28,.64,-.20);body.box(definition.visual.accent,0,.72,-.62,.48,.08,.48,-.20);windows.box(0x3b5963,0,.79,-.77,.40,.19,.04,-.3);
    for(const side of [-1,1]){
      body.box(RUBBER,side*.43,.37,.43,.22,.045,1.46);
      for(let i=0;i<8;i++)body.box(0x657a78,side*.43,.398,-.16+i*.15,.16,.01,.025);
      body.box(definition.visual.accent,side*.53,.20,-.35,.035,.11,.72,0,side*.09);body.box(0x263d44,side*.44,.45,-.76,.10,.08,.33,-.10);
    }
    body.box(STEEL,0,.37,1.39,.46,.05,.13);body.box(RUBBER,0,.02,1.40,.38,.27,.22);engines.box(0x1e333a,0,.015,1.47,.24,.19,.12);engines.box(STEEL,0,-.015,1.54,.16,.10,.05);mastY=.67;mastZ=.99;
  }else if(profile.hull==='runabout'){
    rail(body,w,l,deck);body.box(paintColor,0,deck+.14,-l*.22,w*.73,.23,l*.22,-.035);body.box(LINEN,0,deck+.26,-l*.27,w*.58,.04,l*.11);
    for(const side of [-1,1]){
      seat(body,side*.60,deck+.25,-.33,.66);seat(body,side*.58,deck+.24,1.31,.76);
      windows.quad(GLASS,[side*.06,deck+.48,-1.34],[side*1.10,deck+.48,-1.06],[side*1.04,deck+.97,-.73],[side*.06,deck+.97,-1.02]);
      body.bar(STEEL,[side*.06,deck+.97,-1.02],[side*1.04,deck+.97,-.73],.036);body.bar(STEEL,[side*1.04,deck+.97,-.73],[side*1.10,deck+.48,-1.06],.035);
      body.box(RUBBER,side*.73,deck+.09,2.46,.37,.03,.82);
    }
    body.box(LINEN,0,deck+.26,2.16,w*.73,.22,.60);body.box(paintColor,0,deck+.16,2.77,w*.74,.15,.46);
    for(let i=0;i<7;i++)body.box(RUBBER,-.40+i*.13,deck+.24,2.77,.065,.014,.26);
    dashboard(body,windows,.58,deck+.23,-.95,.72);engines.box(STEEL,0,-.25,2.91,.24,.32,.39);engines.box(RUBBER,0,-.36,3.14,.34,.14,.19);
  }else if(profile.hull==='fishing'){
    rail(body,w,l,deck);rail(body,w,l,deck,true);dashboard(body,windows,0,deck+.23,-.43,.84);seat(body,0,deck+.12,.39,.68);
    body.box(LINEN,-.55,deck+.19,1.45,.69,.36,.56);body.box(0xb2beb2,-.55,deck+.39,1.45,.72,.055,.59);body.box(STEEL,-.55,deck+.405,1.745,.16,.04,.025);body.box(0x857043,.58,deck+.15,1.53,.45,.26,.58);
    for(const side of [-1,1]){
      body.bar(0x3f4e49,[side*.93,deck+.10,1.33],[side*1.06,deck+1.37,1.73],.025);body.bar(STEEL,[side*1.06,deck+1.37,1.73],[side*1.14,deck+1.76,1.95],.014);body.ring(0x6c7771,side*.965,deck+.42,1.45,.075,.017,0,Math.PI/2);
    }
    body.ring(0xab8c5b,.53,deck+.085,-.90,.23,.047,Math.PI/2);outboard(engines,0,deck-.06,2.48,.92);mastY=deck+1.05;mastZ=-.50;
  }else if(profile.hull==='cruiser'){
    rail(body,w,l,deck);rail(body,w,l,deck,true);body.box(LINEN,0,deck+.29,-1.55,w*.76,.55,2.65,-.055);body.box(paintColor,0,deck+.58,-1.31,w*.72,.09,2.20,-.055);
    for(const side of [-1,1]){
      windows.box(GLASS,side*1.218,deck+.30,-1.53,.025,.24,.65);body.box(STEEL,side*1.23,deck+.16,-1.53,.02,.025,.69);seat(body,side*.67,deck+.29,.14,.71);seat(body,side*.73,deck+.28,2.35,.74);
      body.bar(STEEL,[side*1.14,deck+.60,-.83],[side*1.08,deck+1.84,-.37],.055);body.bar(STEEL,[side*1.20,deck+.08,1.43],[side*1.08,deck+1.84,1.24],.055);
      windows.quad(GLASS,[side*.04,deck+.65,-1.06],[side*1.13,deck+.65,-.89],[side*1.07,deck+1.32,-.62],[side*.04,deck+1.32,-.80]);body.bar(STEEL,[side*.04,deck+1.33,-.80],[side*1.07,deck+1.33,-.62],.045);
      body.box(definition.visual.accent,side*1.08,deck+1.81,.48,.10,.12,1.83);
    }
    body.box(0xd5ceb0,0,deck+1.88,.48,2.27,.12,1.91);body.box(LINEN,0,deck+1.96,.48,2.11,.055,1.73);body.box(paintColor,0,deck+.19,3.59,2.26,.17,.51);plankDeck(body,1.96,.43,deck+.29,3.59);
    dashboard(body,windows,.65,deck+.33,-.66,.72);body.box(LINEN,-.58,deck+.78,-1.59,.48,.055,.65);body.box(GLASS,-.58,deck+.82,-1.59,.37,.02,.53);mastY=deck+2.30;mastZ=.48;body.bar(STEEL,[0,deck+1.96,.48],[0,mastY,.48],.045);engines.box(RUBBER,0,-.40,3.70,.38,.24,.40);
  }else if(profile.hull==='tug'){
    rail(body,w,l,deck,true);body.box(paintColor,0,deck+.66,-1.36,2.56,1.31,2.40);body.box(definition.visual.accent,0,deck+1.33,-1.22,2.62,.16,2.04);
    for(const side of [-1,1])for(const z of [-2.23,-.21])body.box(definition.visual.accent,side*1.25,deck+1.84,z,.14,1.02,.14);
    for(const x of [-.39,.39])body.box(definition.visual.accent,x,deck+1.84,-2.24,.09,1.02,.10);
    body.box(definition.visual.accent,0,deck+1.84,-.20,.10,1.02,.10);
    windows.box(GLASS,-.64,deck+1.87,-.188,1.04,.60,.026);windows.box(GLASS,.64,deck+1.87,-.188,1.04,.60,.026);
    seat(body,0,2.18,-1.04,.70,0x647d79);body.box(LINEN,0,deck+2.36,-1.22,2.95,.16,2.35);body.box(0x566e6b,0,deck+2.47,-1.22,2.76,.07,2.19);
    for(const side of [-1,1]){
      for(const z of [-1.79,-.96])windows.box(GLASS,side*1.324,deck+1.87,z,.026,.60,.62);
      for(const x of [.0,.78])windows.box(GLASS,side*x,deck+1.87,-2.252,.58,.60,.026);
      body.box(paintColor,side*1.33,deck+1.48,-1.20,.035,.07,1.93);body.bar(STEEL,[side*1.37,deck+.19,-.29],[side*1.37,deck+1.19,-.29],.045);
      for(const z of [-3.36,-2.55,.41,1.46,2.55,3.45]){const x=side*(z<-3?1.43:1.79);body.ring(RUBBER,x,deck*.67,z,.24,.085,0,Math.PI/2);body.bar(0x81755a,[x,deck+.07,z],[x,deck*.72,z],.03);}
      for(let i=0;i<3;i++)body.box(0x192d32,side*.41,deck+2.18+i*.16,.45,.035,.075,.53);cleat(body,side*.91,deck+.19,3.15,1.8);
    }
    body.box(0xb8904d,0,deck+1.42,.45,.83,2.72,.86);body.box(RUBBER,0,deck+2.78,.45,.95,.20,.98);body.box(0x314344,0,deck+2.91,.45,.74,.065,.74);
    body.box(0x4b5d54,0,deck+.26,1.64,1.39,.45,1.30);body.box(STEEL,0,deck+.51,1.64,.99,.045,.89);
    for(let i=0;i<6;i++)body.box(RUBBER,-.37+i*.15,deck+.54,1.64,.06,.02,.69);
    body.box(STEEL,0,deck+.17,3.10,.31,.33,.31);body.box(STEEL,0,deck+.34,3.10,1.23,.15,.18);body.ring(0xa78b60,-.63,deck+.12,2.58,.37,.072,Math.PI/2);body.ring(0xd0a96c,-.63,deck+.14,2.58,.24,.052,Math.PI/2);
    mastY=deck+3.03;mastZ=-1.53;body.bar(STEEL,[0,deck+2.49,mastZ],[0,mastY,mastZ],.065);engines.box(RUBBER,0,-.52,4.28,.42,.38,.33);
  }else{
    const rib=profile.hull==='rescue',pontoonColor=rib?RUBBER:0x263f4d;
    for(const side of [-1,1]){
      body.box(pontoonColor,side*w*.43,deck+.03,.31,w*.18,.52,l*.60);body.box(pontoonColor,side*w*.35,deck+.07,-l*.28,w*.17,.47,l*.20,0,side*-.34);body.box(pontoonColor,side*w*.17,deck+.12,-l*.39,w*.17,.40,l*.16,0,side*-.72);
      for(let i=0;i<5;i++){const z=-l*.16+i*l*.125;body.box(rib?0xe0b783:LINEN,side*w*.43,deck+.30,z,w*.18+.025,.023,.055);body.box(STEEL,side*w*.52,deck+.01,z,.025,.08,.13);}
      body.bar(0xa3a08b,[side*w*.52,deck+.12,-l*.17],[side*w*.52,deck+.12,l*.36],.024);seat(body,side*.55,deck+.23,1.42,.54,police?0x889c98:RUBBER);
      body.bar(STEEL,[side*.92,deck+.09,.89],[side*.92,deck+1.77,.89],.055);body.bar(STEEL,[side*.92,deck+1.77,.89],[side*.92,deck+1.64,1.50],.055);outboard(engines,side*.49,deck-.04,l*.415,.92,police?0xdbe4da:0x2c444b);
    }
    dashboard(body,windows,profile.helm[0],deck+.34,-.77,police?1.32:.95);
    if(police){
      seat(body,.57,deck+.39,-.12,.59,0x8faaa4);seat(body,-.56,deck+.39,-.12,.59,0x8faaa4);body.box(LINEN,0,deck+1.72,.30,2.01,.13,1.95);
      for(const side of [-1,1]){
        body.bar(STEEL,[side*.88,deck+.44,-.76],[side*.88,deck+1.70,-.60],.055);body.box(0x16394a,side*w*.525,deck+.035,-.04,.02,.36,2.1);stencil(body,'POLICE',LINEN,side,side*w*.54,deck-.08,side*.82,.058);body.box(0xd5bd73,side*w*.541,deck+.08,-side*.97,.021,.19,.16);
      }
      body.box(RUBBER,0,deck+1.87,.29,1.39,.13,.27);body.box(LINEN,.57,deck+1.83,-.52,.27,.19,.25);
    }else{
      seat(body,0,deck+.23,.08,.65,RUBBER);body.box(paintColor,0,deck+1.83,.98,1.99,.11,.25);body.ring(0xf4d59a,-.71,deck+.73,1.48,.25,.055,0,.12);
      body.box(LINEN,.51,deck+.20,2.18,.54,.35,.74);body.box(0xbe4934,.51,deck+.385,2.18,.38,.015,.12);body.box(0xbe4934,.51,deck+.385,2.18,.12,.015,.38);
    }
    mastY=deck+2.08;mastZ=.95;body.bar(STEEL,[.72,deck+1.80,.99],[.72,deck+2.69,1.13],.021);
  }
  if(profile.hull!=='jet-ski'){
    const aft=l*.43,ladderX=w*.28;
    for(const side of [-1,1])body.bar(STEEL,[ladderX+side*.16,-.12,aft+.06],[ladderX+side*.16,deck+.15,aft],.035);
    for(const y of [.03,deck*.43,deck*.84])body.box(STEEL,ladderX,y,aft+.06,.34,.035,.075);
    if(profile.hull!=='tug'){body.ring(0xe8a45c,-w*.35,deck+.32,l*.23,.22,.05,0,Math.PI/2);for(const offset of [-.14,.14])body.box(LINEN,-w*.35,deck+.32+offset,l*.23,.055,.07,.12);}
  }
  // Navigation lenses sit on the gunwales, outside cabin walls and foredeck cowls.
  const navX = profile.hull === 'jet-ski' ? .29 : w * .455;
  const navY = profile.hull === 'jet-ski' ? .73 : deck + (profile.hull === 'police' || profile.hull === 'rescue' ? .35 : .30);
  const navZ = profile.hull === 'jet-ski' ? -.62 : -l * .15;
  for (const side of [-1, 1]) body.box(RUBBER, side * navX, navY - .063, navZ, .14, .045, .16);
  if (profile.hull === 'police' || profile.hull === 'rescue')
    body.bar(STEEL, [0, deck + (police ? 1.77 : 1.83), mastZ], [0, mastY - .04, mastZ], .035);
  if (profile.hull === 'jet-ski') body.box(RUBBER, 0, .615, mastZ, .14, .05, .15);
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:profile.hull==='tug'?.71:.44,metalness:.20,flatShading:true});
  const glass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.13,metalness:.24,transparent:true,opacity:.66,side:THREE.DoubleSide,depthWrite:false});
  frame.add(body.mesh('watercraft-shell-and-fittings',paint),windows.mesh('watercraft-glazing',glass));
  const driveMesh = engines.mesh('watercraft-drives', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .44, metalness: .32 }));
  const drivePivot = profile.hull === 'jet-ski' ? 1.47 : profile.hull === 'fishing' ? 2.48
    : profile.hull === 'runabout' ? 2.91 : profile.hull === 'cruiser' ? 3.70 : profile.hull === 'tug' ? 4.28 : l * .415;
  // Steering pivots at the transom bracket; it must not swing the entire drive around the hull center.
  propulsion.position.z = drivePivot; driveMesh.position.z = -drivePivot; propulsion.add(driveMesh);
  const helm=occupant(profile);helm.position.set(...profile.helm);frame.add(helm);const passengers=new THREE.Group();passengers.name='watercraft-ambient-passengers';
  if(profile.hull!=='tug'&&profile.hull!=='fishing'){
    const person=occupant(profile,true);
    if(profile.hull==='jet-ski')person.position.set(0,.58,.70);else if(profile.hull==='runabout')person.position.set(-.60,deck+.25,-.33);else if(profile.hull==='cruiser')person.position.set(-.67,deck+.29,.14);else person.position.set(-.55,deck+.23,1.42);passengers.add(person);
  }
  frame.add(passengers);const wheel=wheelRig(profile.helm[0],profile.helm[1]+.32,profile.helm[2]-.38,profile.hull==='jet-ski');frame.add(wheel);
  const lamps:MarineRig['lamps']=[];
  const addLamp=(kind:MarineRig['lamps'][number]['kind'],x:number,y:number,z:number,tint:number,width=.105,depth=.12):void=>{
    const material=new THREE.MeshStandardMaterial({color:tint,emissive:tint,emissiveIntensity:.1,roughness:.28});const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,.095,depth),material);
    mesh.name=`watercraft-${kind}-light`;mesh.position.set(x,y,z);frame.add(mesh);lamps.push({material,kind});
  };
  addLamp('port', -navX, navY, navZ, 0xf34e3e); addLamp('starboard', navX, navY, navZ, 0x59ddab); addLamp('mast', 0, mastY, mastZ, 0xf3e8c6);
  if(police){addLamp('red',-.42,deck+1.99,.29,0xff493b,.51,.24);addLamp('blue',.42,deck+1.99,.29,0x548dff,.51,.24);}else if(profile.hull==='rescue')addLamp('amber',0,deck+1.97,.98,0xffb345,.23,.23);
  Object.assign(root.userData,{kind:definition.kind,modelId:definition.id,color:paintColor,length:l,width:w,height:definition.visual.height,visualBody:'watercraft',lightbar:definition.visual.lightbar,
    watercraftRig:{hull:frame,paint,glass,helm,passengers,wheel,propulsion,lamps,profile} satisfies MarineRig});return root;
}

export function poseWatercraft(model:THREE.Group,state:MarinePose,time:number,reducedFlashes=false,reducedMotion=false):void {
  const rig=model.userData.watercraftRig as MarineRig|undefined;if(!rig)return;
  const destroyed=(state.health??100)<=0||!!state.damage?.exploded,health=state.health??100;
  const damage=THREE.MathUtils.clamp((100-health)/100,0,1),speed=Math.hypot(state.vx??0,state.vz??0),motion=reducedMotion?0:1,marine=state.marine;
  const idleRock=Math.sin(time*1.37+model.id*.71)*.012*rig.profile.buoyancy;
  rig.hull.rotation.set((marine?.pitch??0)*motion,0,((marine?.roll??0)+idleRock)*motion,'YXZ');rig.hull.position.y=destroyed?-.17:0;
  rig.helm.visible=!!state.driver&&!destroyed;rig.passengers.visible=!destroyed&&(state.driver==='traffic'||state.driver==='police');
  rig.helm.rotation.z=reducedMotion?0:-state.steering*(rig.profile.hull==='jet-ski'?.19:.055);rig.helm.rotation.x=reducedMotion||rig.profile.hull!=='jet-ski'?0:-Math.min(.11,speed*.006);
  rig.wheel.rotation.z=rig.profile.hull==='jet-ski'?0:-state.steering*1.6;rig.wheel.rotation.y=rig.profile.hull==='jet-ski'?-state.steering*.34:0;
  rig.propulsion.rotation.y=-state.steering*(rig.profile.engine==='outboard'||rig.profile.engine==='jet'?.21:.06);
  rig.paint.color.setScalar(destroyed?.24:1-damage*.32-(state.damage?.grime??0)*.08);rig.paint.roughness=(rig.profile.hull==='tug'?.71:.44)+damage*.23;
  rig.glass.color.setHex(destroyed?0x293737:health<35?0x688a85:0xffffff);rig.glass.opacity=destroyed?.85:health<35?.36:.66;
  const lampDamage = state.damage ? { front: state.damage.front ?? 0, rear: state.damage.rear ?? 0,
    left: state.damage.left ?? 0, right: state.damage.right ?? 0, lamps: state.damage.lamps, exploded: destroyed } : undefined;
  for (const { material, kind } of rig.lamps) {
    const emergency = kind === 'red' || kind === 'blue' || kind === 'amber';
    const pulse = vehicleBeaconPulse(time, kind === 'blue' ? 1 : -1, reducedFlashes, kind === 'amber');
    const operating = !destroyed && (state.driver || marine?.moored || state.siren || state.beacons);
    const side = kind === 'port' || kind === 'red' ? -1 : kind === 'starboard' || kind === 'blue' ? 1 : 0;
    const strength = vehicleLampStrength(lampDamage, kind !== 'mast', side);
    material.emissiveIntensity = (!operating ? 0 : emergency ? state.siren || state.beacons ? BEACON_LENS_INTENSITY * pulse : .04 : kind === 'mast' ? 1.8 : 2.0) * strength;
    material.color.copy(material.emissive).multiplyScalar(.18 + strength * .82);
  }
}
interface WakeSlot {root:THREE.Group;wake:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;bow:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>}
interface SwimmerSlot { root:THREE.Group; torso:THREE.Mesh; left:THREE.Mesh; right:THREE.Mesh; ring:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial> }
function wakeMaterial(bow:boolean):THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
    uniforms:{time:{value:0},strength:{value:0},still:{value:0},turn:{value:0}},
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 q;uniform float time,strength,still,turn;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 p=vec2(q.x*2.-1.,q.y);float t=time*(1.-still);
        ${bow?`float rim=abs(abs(p.x)-(.20+p.y*.63));float band=1.-smoothstep(.045,.18,rim);
        float scallop=.55+.45*sin(p.y*32.-t*6.+p.x*4.);float a=band*(1.-smoothstep(.35,1.,p.y))*scallop;
        gl_FragColor=vec4(.66,.82,.79,a*strength*.45);`:`float bend=turn*p.y*p.y*.32;float x=abs(p.x-bend);float edge=.12+p.y*.76;
        float wing=1.-smoothstep(.025,.10,abs(x-edge));float center=exp(-x*x/max(.009,.025+p.y*.11))*(.46+.25*sin(p.y*68.-t*10.));
        float grain=.55+.45*hash(floor(vec2((p.x-bend)*45.,p.y*95.-t*7.)));float transverse=(1.-smoothstep(.05,.16,abs(fract(p.y*10.-t*.7)-.5)))*.20*(1.-x);
        float a=(wing*.66+center+transverse)*grain*(1.-smoothstep(.30,1.,p.y))*smoothstep(0.,.05,p.y);gl_FragColor=vec4(.60,.79,.76,a*strength*.60);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
function swimmer():SwimmerSlot {
  const root=new THREE.Group();root.name='marine-displaced-skipper';
  const clothing=new THREE.MeshStandardMaterial({color:0x778d7e,roughness:.9}),skin=new THREE.MeshStandardMaterial({color:0xba8d67,roughness:.83});
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.45,.17,.62),clothing);torso.position.set(0,.025,.22);root.add(torso);
  const head=new THREE.Mesh(new THREE.BoxGeometry(.26,.28,.27),skin);head.position.set(0,.19,-.07);root.add(head);
  const hair=new THREE.Mesh(new THREE.BoxGeometry(.28,.09,.28),new THREE.MeshStandardMaterial({color:0x3e413b,roughness:1}));hair.position.set(0,.36,-.07);root.add(hair);
  const left=new THREE.Mesh(new THREE.BoxGeometry(.13,.12,.57),skin),right=new THREE.Mesh(new THREE.BoxGeometry(.13,.12,.57),skin);
  left.position.set(-.31,.06,.01);right.position.set(.31,.06,.01);root.add(left,right);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.43,.49,24),new THREE.MeshBasicMaterial({color:0x99c2bb,transparent:true,opacity:.25,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.014;root.add(ring);
  root.visible=false;return {root,torso,left,right,ring};
}

/** Fixed pools bound draw calls and memory. Wakes use water-plane geometry, never road dust. */
export class WatercraftEffects {
  readonly root=new THREE.Group();private slots:WakeSlot[]=[];private swimmers:SwimmerSlot[]=[];private candidates:VehicleState[]=[];private time=0;private disposed=false;
  constructor(scene:THREE.Scene){
    this.root.name='marine-wakes-and-bow-foam';scene.add(this.root);
    for(let index=0;index<18;index++){
      const root=new THREE.Group();root.visible=false;const wake=new THREE.Mesh(new THREE.PlaneGeometry(1,1),wakeMaterial(false)),bow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),wakeMaterial(true));
      wake.name='watercraft-kelvin-wake';bow.name='watercraft-bow-foam';wake.rotation.x=bow.rotation.x=-Math.PI/2;root.add(wake,bow);this.root.add(root);this.slots.push({root,wake,bow});
    }
    for(let index=0;index<12;index++){const slot=swimmer();this.root.add(slot.root);this.swimmers.push(slot);}
  }
  update(state:GameState,actors:ReadonlyMap<string,THREE.Group>,view:ViewBounds,dt:number,reducedMotion:boolean,quality:'high'|'low',titleMode=false):void {
    if(this.disposed)return;this.time+=Math.max(0,dt);this.root.visible=!titleMode;
    for(const slot of this.slots)slot.root.visible=false;for(const slot of this.swimmers)slot.root.visible=false;if(titleMode)return;this.candidates.length=0;
    for(const car of state.vehicles){
      if(!car.marine||car.health<=0||car.damage?.exploded||Math.hypot(car.vx,car.vz)<.45||!actors.get(car.id)?.visible)continue;
      if(car.x<view.minX-40||car.x>view.maxX+40||car.z<view.minZ-40||car.z>view.maxZ+40)continue;this.candidates.push(car);
    }
    this.candidates.sort((a,b)=>(a.id===state.player.vehicleId?-1:b.id===state.player.vehicleId?1:0));
    const limit=Math.min(this.candidates.length,quality==='low'?9:this.slots.length);
    for(let index=0;index<limit;index++){
      const car=this.candidates[index],model=actors.get(car.id)!,rig=model.userData.watercraftRig as MarineRig|undefined;if(!rig)continue;
      const speed=Math.hypot(car.vx,car.vz),length=model.userData.length as number,profile=rig.profile,slot=this.slots[index];
      const forward=car.vx*Math.sin(car.heading)-car.vz*Math.cos(car.heading),reverse=forward<-.1,travel=Math.min(29,3+speed*.80),width=profile.wakeWidth*(1.25+Math.min(1.3,speed*.05));
      slot.root.visible=true;slot.root.position.set(model.position.x,WATERCRAFT_SURFACE_Y+.028,model.position.z);slot.root.rotation.y=model.rotation.y+(reverse?Math.PI:0);
      slot.wake.position.set(0,0,length*.38+travel*.48);slot.wake.scale.set(width*2,travel,1);
      // Plane UV starts at its local +Z edge after rotation. Flip so foam expands astern.
      slot.wake.rotation.z=Math.PI;slot.wake.material.uniforms.time.value=reducedMotion?0:this.time+index*.71;slot.wake.material.uniforms.strength.value=Math.min(1,speed/10)*(reverse?.60:1);
      slot.wake.material.uniforms.turn.value=car.steering;slot.wake.material.uniforms.still.value=reducedMotion?1:0;
      slot.bow.visible=!reverse&&speed>2.0;slot.bow.rotation.z=Math.PI;slot.bow.position.set(0,.007,-length*.24);slot.bow.scale.set(profile.wakeWidth*1.25,length*.59,1);
      slot.bow.material.uniforms.time.value=reducedMotion?0:this.time+index*.37;slot.bow.material.uniforms.strength.value=Math.min(.95,speed/15);slot.bow.material.uniforms.still.value=reducedMotion?1:0;
    }
    let swimmerIndex=0;
    for(const person of state.marinePeople??[]){
      if(swimmerIndex>=this.swimmers.length)break;
      if(person.x<view.minX-4||person.x>view.maxX+4||person.z<view.minZ-4||person.z>view.maxZ+4)continue;
      const slot=this.swimmers[swimmerIndex++],phase=reducedMotion?0:this.time*4.7+swimmerIndex;
      slot.root.visible=true;slot.root.position.set(person.x,WATERCRAFT_SURFACE_Y+.015,person.z);slot.root.rotation.y=-person.heading;
      (slot.torso.material as THREE.MeshStandardMaterial).color.setHex(person.kind==='police'?0x263e50:0x869976);
      slot.left.rotation.y=Math.sin(phase)*.65;slot.right.rotation.y=Math.sin(phase+Math.PI)*.65;
      slot.left.position.z=.02+Math.cos(phase)*.17;slot.right.position.z=.02-Math.cos(phase)*.17;
      slot.ring.scale.setScalar(1.1+(reducedMotion?0:(this.time*.65+swimmerIndex*.21)%1)*1.3);slot.ring.material.opacity=reducedMotion?.18:.27*(1-(this.time*.65+swimmerIndex*.21)%1);
    }
  }
  clear():void {for(const slot of this.slots)slot.root.visible=false;for(const slot of this.swimmers)slot.root.visible=false;this.candidates.length=0;}
  dispose():void {
    if(this.disposed)return;this.disposed=true;this.clear();const materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();
    this.root.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material);}});
    for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();this.root.removeFromParent();this.root.clear();this.slots.length=0;this.swimmers.length=0;
  }
}

interface WaterfrontRig { buoys: { root: THREE.Group; lamp: THREE.MeshStandardMaterial; phase: number }[] }
function marinaSign(name: string, subtitle: string, color: number): THREE.Mesh {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#213b43'; context.fillRect(0, 0, 768, 256);
  context.strokeStyle = '#b8c2ac'; context.lineWidth = 7; context.strokeRect(13, 13, 742, 230);
  context.fillStyle = `#${color.toString(16).padStart(6, '0')}`; context.fillRect(25, 25, 12, 206);
  context.fillStyle = '#e6dfbf'; context.font = 'bold 46px sans-serif'; context.textAlign = 'left';
  const words = name.toUpperCase().replace('’', "'").split(' '); let first = '', second = '';
  for (const word of words) { if (context.measureText(`${first} ${word}`).width < 640 && !second) first += `${first ? ' ' : ''}${word}`; else second += `${second ? ' ' : ''}${word}`; }
  context.fillText(first, 57, second ? 82 : 108); if (second) context.fillText(second, 57, 138);
  context.fillStyle = '#96b6ae'; context.font = 'bold 24px sans-serif'; context.fillText(subtitle, 57, 196);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), new THREE.MeshStandardMaterial({ map: texture, roughness: .82, side: THREE.DoubleSide }));
  mesh.name = `marina-sign-${name}`; mesh.castShadow = true; return mesh;
}

/** Authored quayside access and channel marks make water travel legible from the street. */
export function createMarineWaterfront(): THREE.Group {
  const root = new THREE.Group(); root.name = 'vesper-marinas-and-channel-marks';
  const batch = new MarineBatch(), rig: WaterfrontRig = { buoys: [] };
  for (const marina of MARINAS) {
    const { x, z } = marina.access, side = Math.sign(marina.berth.x - x), ladderX = x + side * 7.83;
    // Clear painted lane terminates at the berth; signs and rescue equipment stay to the side.
    for (const offset of [-1.7, 1.7]) batch.box(marina.color, x + offset, .17, z + 1.3, .10, .018, 3.9);
    for (let i = 0; i < 4; i++) {
      const zz = 113 + i * 2.8;
      batch.bar(marina.color, [x - .46, .425, zz - .36], [x, .425, zz + .10], .10, .018);
      batch.bar(marina.color, [x + .46, .425, zz - .36], [x, .425, zz + .10], .10, .018);
    }
    const signX = x - side * 3.8;
    for (const offset of [-1.3, 1.3]) {
      batch.box(0x4d625b, signX + offset, 1.20, z + 1.7, .13, 2.4, .13);
      batch.box(0x9b9d86, signX + offset, .13, z + 1.7, .43, .18, .43);
    }
    batch.box(0x40534d, signX, 2.08, z + 1.7, 3.82, 1.35, .19);
    const sign = marinaSign(marina.name, marina.kind === 'police' ? 'HARBOR AUTHORITY / MARINE UNIT' : 'PUBLIC LANDING / VESPER BAY', marina.color);
    sign.position.set(signX, 2.09, z + 1.81); root.add(sign);
    batch.box(0x263f43, signX, 2.83, z + 1.7, 3.99, .12, .37);
    // A solid ladder descends from the existing timber pier all the way below the water.
    for (const dz of [-.42, .42]) {
      batch.bar(STEEL, [ladderX, -1.95, marina.berth.z + dz], [ladderX, 1.18, marina.berth.z + dz], .055);
      batch.bar(STEEL, [ladderX, 1.18, marina.berth.z + dz], [ladderX - side * .43, 1.18, marina.berth.z + dz], .055);
      batch.bar(STEEL, [ladderX - side * .43, 1.18, marina.berth.z + dz], [ladderX - side * .43, .42, marina.berth.z + dz], .055);
    }
    for (let y = -1.65; y < .5; y += .30) batch.box(STEEL, ladderX, y, marina.berth.z, .10, .045, .84);
    batch.box(marina.color, x + side * 6.60, .43, marina.berth.z, 1.25, .026, 2.2);
    batch.box(0xe3dbc0, x + side * 6.60, .447, marina.berth.z, .15, .012, 1.45);
    batch.box(0x3e5854, x + side * 5.65, 1.02, marina.berth.z - 2.5, .10, 1.3, .10);
    batch.ring(0xe3a35c, x + side * 5.65, 1.35, marina.berth.z - 2.43, .34, .075);
    for (const offset of [-.23, .23]) batch.box(LINEN, x + side * 5.65, 1.35 + offset, marina.berth.z - 2.35, .13, .10, .08);
    batch.ring(0x9e8d65, x + side * 5.35, .46, marina.berth.z - 2.5, .26, .037, Math.PI / 2);
    cleat(batch, x + side * 6.45, .51, marina.berth.z + 2.6, 1.5);
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .77, metalness: .16, flatShading: true });
  root.add(batch.mesh('marine-quayside-fittings', material));
  for (const buoy of MARINE_BUOYS) {
    const node = new THREE.Group(); node.name = buoy.id; node.position.set(buoy.x, MARINE_WATER_LEVEL, buoy.z);
    const body = new MarineBatch(), tint = buoy.kind === 'port' ? 0xb8543c : buoy.kind === 'starboard' ? 0x448878 : 0xd3ad58;
    body.box(0x263c3e, 0, -.04, 0, .99, .26, .99); body.box(tint, 0, .23, 0, .68, .48, .68);
    body.box(LINEN, 0, .39, 0, .69, .10, .69); body.box(tint, 0, .77, 0, .27, .68, .27);
    if (buoy.kind === 'port') body.box(tint, 0, 1.16, 0, .54, .31, .42);
    else if (buoy.kind === 'starboard') { body.box(tint, 0, 1.09, 0, .47, .20, .47); body.box(tint, 0, 1.27, 0, .28, .18, .28); }
    else { body.bar(tint, [-.21, .99, 0], [.21, 1.35, 0], .09); body.bar(tint, [.21, .99, 0], [-.21, 1.35, 0], .09); }
    node.add(body.mesh('marine-buoy-body', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .2 })));
    const lamp = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 1.4 });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(.13, .10, .13), lamp); lens.position.y = 1.46; node.add(lens); root.add(node); rig.buoys.push({ root: node, lamp, phase: buoy.phase });
  }
  root.userData.marineWaterfront = rig; return root;
}

export function poseMarineWaterfront(root: THREE.Group, time: number, reducedMotion = false, reducedFlashes = false): void {
  const rig = root.userData.marineWaterfront as WaterfrontRig | undefined; if (!rig) return;
  for (const buoy of rig.buoys) {
    buoy.root.position.y = MARINE_WATER_LEVEL + (reducedMotion ? 0 : Math.sin(time * 1.35 + buoy.phase) * .055);
    buoy.root.rotation.z = reducedMotion ? 0 : Math.sin(time * 1.05 + buoy.phase) * .055;
    buoy.lamp.emissiveIntensity = reducedFlashes ? 1 : Math.sin(time * 1.7 + buoy.phase) > .25 ? 1.8 : .13;
  }
}
