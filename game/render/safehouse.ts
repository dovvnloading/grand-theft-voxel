import * as THREE from 'three';
import { HOME, FURNITURE as F } from '../safehouse';
import type { GameState, Vec2, VehicleSnapshot } from '../core/types';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseGaragedVehicle } from './models';
import { frameCamera } from './camera';

const wood = 0x79513d, trim = 0x47382e, enamel = 0xd3cbb5, iron = 0x414b47, brass = 0xb49057;
type Block = [number, number, number, number, number, number, number, number];
/** Batch static joinery by surface. A lamp or door can still move as an assembly. */
function joinery(root: THREE.Group) {
  const solid: Block[] = [], lamps: Block[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, turn = 0, lit = false) =>
    (lit ? lamps : solid).push([x,y,z,w,h,d,c,turn]);
  function finish() {
    for (const [blocks, mat] of [[solid, new THREE.MeshStandardMaterial({ roughness: .82 })], [lamps, new THREE.MeshBasicMaterial()]] as const) {
      if (!blocks.length) { mat.dispose(); continue; }
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), mat, blocks.length);
      const pose = new THREE.Object3D(), color = new THREE.Color();
      blocks.forEach(([x,y,z,w,h,d,c,turn], i) => {
        pose.position.set(x,y,z); pose.scale.set(w,h,d); pose.rotation.y = turn; pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix); mesh.setColorAt(i, color.setHex(c));
      });
      mesh.castShadow = mesh.receiveShadow = blocks === solid;
      mesh.computeBoundingSphere(); root.add(mesh);
    }
  }
  return { box, finish };
}
type Box = ReturnType<typeof joinery>['box'];
function plate(root: THREE.Group, words: string, x: number,y: number,z: number,w: number,h: number, flat = false, bg = '#284b45') {
  const c = document.createElement('canvas'); c.height = 128; c.width = Math.round(128*w/h);
  const pen = c.getContext('2d')!; pen.fillStyle = bg; pen.fillRect(0,0,c.width,128);
  pen.strokeStyle = '#c8bba0'; pen.lineWidth = 3; pen.strokeRect(4,5,c.width-8,118);
  pen.fillStyle = '#f0e9d8'; pen.font = 'bold 79px Georgia'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(words,c.width/2,67,c.width-21);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0x574e40, roughness: .67 }));
  mesh.position.set(x,y,z); if (flat) mesh.rotation.x = -Math.PI/2; root.add(mesh);
}
function glazedWindow(b: Box, x: number, width: number) {
  b(x,2,-4.96,width+.27,1.98,.18,trim); b(x,2,-4.83,width,1.76,.11,0x687f83,0,true);
  for (let i=0;i<6;i++) b(x,1.32+i*.245,-4.72,width,.072,.13,i===3?0xa99d7e:0x928977);
  b(x+width*.39,1.68,-4.63,.021,1.24,.022,0xb2ad95);
  b(x+width*.39,1.08,-4.63,.054,.105,.051,0x735641);
  b(x,2,-4.68,.085,1.8,.12,trim); b(x,1.07,-4.62,width+.37,.11,.42,wood);
}
function shell(b: Box, half: number, wall: number) {
  b(0,-.35,0,half*2+.42,.62,10.65,0x2c302d); b(0,-.09,0,half*2+.22,.16,10.4,trim);
  b(0,1.64,-5.12,half*2+.3,3.3,.22,wall);
  for (const side of [-1,1]) {
    b(side*half,1.52,-2.0,.22,3.04,6.3,wall);
    b(side*half,.42,3.12,.22,.85,4.0,wall);
    b(side*half,.1,0,.30,.20,10.3,trim);
    b(side*half,3.05,-2,.32,.13,6.30,trim);
  }
  b(0,.12,-4.95,half*2,.24,.10,trim); b(0,3.28,-5.12,half*2+.36,.15,.31,trim);
}
function rug(b: Box, x: number,z: number,w: number,d: number) {
  b(x,.041,z,w,.05,d,0x875746); b(x,.071,z,w-.18,.016,d-.18,0xb79b72);
  b(x,.082,z,w-.36,.008,d-.36,0x5d5047); b(x,.089,z,w-.53,.006,d-.55,0x916b53);
  for (let row=-1;row<=1;row++) for(let col=-2;col<=2;col++) b(x+col*.61,.095,z+row*.63,.32,.009,.32,(row+col)%2===0?0xb1996e:0x69584b,Math.PI/4);
  for(let i=0;i<22;i++) for(const end of [-1,1]) b(x-w/2+.1+i*(w-.2)/21,.041,z+end*(d/2+.06),.026,.021,.14,0xc2ae8d);
}
function legs(b: Box,x: number,z: number,w: number,d: number,h: number,c: number) {
  for(const sx of [-1,1]) for(const sz of [-1,1]) b(x+sx*w/2,h/2,z+sz*d/2,.095,h,.095,c);
}
function buildFlat(root: THREE.Group) {
  const kit = joinery(root), b = kit.box; shell(b,8,0xc3b596);
  // Staggered worn boards, long enough to read from the cutaway camera.
  const shades = [0xa7815c,0x9e7755,0xb18b66,0xaa825e,0x997353];
  for(let row=0;row<31;row++) {
    let x=-7.91, col=0;
    while(x<7.90) {
      const len=Math.min(7.91-x, col===0 ? 1.05+row%3*1.14 : 3.64);
      b(x+len/2,.005,-4.93+row*.332,len-.012,.043,.325,shades[(row*7+col*3)%5]);
      x+=len; col++;
    }
  }
  // Dado paneling, picture rail and a worn strip of wallpaper.
  b(0,.64,-4.985,15.98,1.22,.09,0x798678); b(0,1.28,-4.91,15.99,.095,.18,wood);
  for(let i=0;i<31;i++) b(-7.78+i*.52,.64,-4.91,.034,1.13,.035,0x697469);
  for(let i=0;i<47;i++) b(-7.9+i*.34,2.27,-4.993,.016,1.84,.036,0xb8a68d);
  glazedWindow(b,-5.82,2.9); glazedWindow(b,1.45,2.7);
  const bed=F.bed;
  b(bed.x,.28,bed.z,bed.w,.44,bed.d,wood); b(bed.x,.95,-4.68,2.76,1.63,.19,0x795a42);
  b(bed.x,.59,bed.z,2.55,.28,3.64,0xe0d5b8);
  b(bed.x,.77,bed.z+.41,2.63,.15,2.82,0x687e78); b(bed.x,.865,bed.z-.71,2.65,.06,.52,0xe5ddc9);
  for(let i=0;i<9;i++) b(bed.x-1.19+i*.30,.858,bed.z+.58,.035,.015,2.42,0x8b9b8a);
  for(const off of [-.62,.60]) b(bed.x+off,.84,-4.11,1.02,.25,.64,0xf0e6d2,off*.05);
  const side=F.bedside; b(side.x,.43,side.z,.84,.84,.82,wood);
  b(side.x,.90,side.z,.49,.065,.39,brass); b(side.x,1.15,side.z,.07,.48,.07,brass);
  b(side.x,1.50,side.z,.52,.40,.48,0xffdc92,0,true); b(side.x,1.73,side.z,.39,.055,.36,brass);
  // Half partition leaves a wide passage beside the bed.
  b(F.partition.x,1.05,F.partition.z,.15,2.12,2.8,0xa4a48b); b(F.partition.x,2.13,F.partition.z,.22,.08,2.83,wood);
  rug(b,-4.23,.85,4.8,3.05);
  const sofa=F.sofa;
  b(sofa.x,.39,sofa.z,3.7,.54,1.35,0x4e5d54); b(sofa.x,.91,sofa.z+.57,3.72,1.03,.28,0x586c63);
  for(const s of [-1,1]) b(sofa.x+s*1.78,.73,sofa.z,.27,.64,1.45,0x52675d);
  for(let i=-1;i<=1;i++) b(sofa.x+i*1.05,.685,sofa.z-.11,.985,.21,.85,0x768779);
  b(sofa.x-1.1,.93,sofa.z+.15,.67,.40,.25,0xbb8c57,-.18);
  const t=F.table; legs(b,t.x,t.z,1.44,.47,.52,trim); b(t.x,.57,t.z,t.w,.13,t.d,wood);
  b(t.x-.32,.65,t.z,.53,.038,.36,0xc6bda6,-.16); b(t.x-.27,.679,t.z-.075,.35,.015,.07,0x384d4e,-.16);
  b(t.x+.52,.74,t.z,.16,.22,.16,enamel);
  // Kitchen tile, enameled sink, coil stove, icebox and a folding table.
  for(let i=0;i<8;i++) for(let j=0;j<3;j++) b(-1.19+i*.72,.038,-4.56+j*.72,.715,.055,.715,(i+j)%2?0xc8c0a9:0x829589);
  const k=F.counter; b(k.x,.61,k.z,k.w,1.13,k.d,0x677f71); b(k.x,1.21,k.z,k.w+.09,.13,1.05,enamel);
  for(let i=0;i<5;i++){const x=-.51+i*.91; b(x,.61,-3.997,.80,.92,.05,0x819587); b(x+.23,.92,-3.95,.14,.06,.055,brass);}
  b(1.64,1.284,-4.43,1.01,.03,.65,0x7e8d86); b(1.64,1.304,-4.43,.79,.021,.48,0x435451);
  b(1.65,1.48,-4.79,.06,.36,.06,brass); b(1.65,1.63,-4.68,.06,.06,.29,brass);
  for(const x of [-.55,-.12]) for(const z of [-4.6,-4.22]) b(x,1.292,z,.28,.034,.24,iron);
  b(-.75,.97,-3.45,1.04,1.89,.99,0xbac6ae); b(-.75,1.53,-2.925,1.0,.67,.06,0xd3dac2);
  b(-1.09,1.12,-2.86,.067,.42,.075,brass);
  const c=F.cabinet; b(c.x,1.11,c.z,c.w,2.22,c.d,iron);
  for(const sx of [-.35,.35]){ b(c.x+sx,1.16,-4.04,.65,2.02,.07,0x5f7168); for(let i=0;i<4;i++) b(c.x+sx,1.82+i*.055,-3.995,.37,.019,.014,0x354641); }
  b(c.x+.09,1.12,-3.95,.055,.24,.09,brass);
  plate(root,'PRIVATE',c.x,1.57,-3.984,.78,.205);
  // Supper for one. The disconnection notice and the corded phone share the near end of the table.
  const table = F.dining;
  legs(b,table.x,table.z,1.46,.83,.81,trim);
  b(table.x,.85,table.z,1.82,.12,1.06,0x79583e);
  b(table.x,.923,table.z,.56,.024,1.045,0x727b6a);
  for(const end of [-1,1]) {
    const z=table.z+end*.84;
    legs(b,table.x,z,.52,.46,.41,trim);
    b(table.x,.46,z,.71,.10,.62,wood);
    for(const side of [-1,1]) b(table.x+side*.27,.76,z+end*.26,.07,.66,.075,trim);
    b(table.x,.99,z+end*.26,.65,.22,.075,wood);
  }
  b(table.x-.52,.936,table.z+.09,.48,.018,.34,0xd9d2b6,-.15);
  b(table.x-.52,.951,table.z+.02,.35,.012,.037,0x934a3e,-.15);
  b(table.x+.52,.993,table.z-.11,.41,.15,.35,0x463833);
  b(table.x+.52,1.09,table.z-.19,.44,.09,.11,0x773f36);
  for(const sx of [-1,0,1]) for(const sz of [0,1]) b(table.x+.52+sx*.052,1.078,table.z-.09+sz*.051,.035,.012,.030,0xbbb2a1);
  b(table.x+.03,1.014,table.z+.21,.18,.17,.18,enamel);
  b(table.x+.03,1.108,table.z+.21,.14,.012,.14,0x49372b);
  b(table.x+.14,1.02,table.z+.21,.07,.10,.055,enamel);
  // The kettle sits beside a rinsed plate, a drying rack and the last cup.
  b(-.30,1.45,-4.46,.36,.26,.36,0x606a65); b(-.30,1.60,-4.46,.30,.04,.30,iron);
  for(const side of [-1,1]) b(-.30+side*.12,1.67,-4.46,.036,.16,.048,trim);
  b(-.30,1.76,-4.46,.29,.038,.047,trim);
  b(-.08,1.48,-4.45,.17,.09,.12,0x8d9790);
  b(2.82,1.30,-4.52,.68,.06,.54,0x777a6d);
  for(let i=0;i<3;i++) b(2.61+i*.17,1.46,-4.52,.055,.28,.41,i===1?0x96ada7:enamel);
  b(3.29,1.42,-4.15,.17,.23,.17,0xa8795f);
  // The small family snapshot is pinned just above the picture rail.
  b(-1.88,2.18,-4.89,.84,.78,.095,trim); b(-1.88,2.18,-4.83,.72,.64,.04,enamel);
  b(-1.88,2.18,-4.79,.58,.47,.02,0x798780); b(-1.96,2.19,-4.765,.12,.24,.014,0xc8aa88);
  b(-1.80,2.14,-4.766,.10,.20,.012,0x4d6465);
  // The dark stair opening disappears under the east party wall.
  b(7.13,.054,1.82,1.76,.07,2.06,0x262a27);
  for(let n=0;n<5;n++) {
    b(6.41+n*.32,.122-n*.009,1.82,.29,.048,1.75,[0x9a8669,0x756753,0x5e5547,0x49453c,0x343933][n]);
  }
  for(const edge of [.79,2.85]) {
    for(const x of [6.34,7.10,7.86]) b(x,.49,edge,.075,.87,.079,iron);
    b(7.10,.94,edge,1.66,.10,.12,wood);
    b(7.10,.54,edge,1.53,.05,.055,iron);
  }
  plate(root,'GARAGE ↓',7.10,.72,2.908,1.44,.42,false,'#514b3f');
  b(1,.064,4.58,2.06,.08,.79,0x77755b);
  for(let i=0;i<9;i++) b(.13+i*.211,.109,4.58,.034,.014,.62,0x999578);
  // Mantel radio on a low cupboard, with speaker grille and a backlit tuning scale.
  b(5.96,.49,-3.9,1.12,.92,.65,wood); b(5.96,1.19,-3.9,.87,.42,.32,0x523c2c);
  b(6.11,1.24,-3.724,.28,.11,.014,0xe0b36e,0,true);
  for(let i=0;i<6;i++) b(5.63+i*.047,1.18,-3.724,.019,.28,.016,0x9d825e);
  // A painted bathroom door closes off the plumbing riser beside the kitchen.
  b(7.13,1.19,-4.905,1.27,2.38,.12,trim);
  b(7.13,1.15,-4.82,1.09,2.23,.08,0x60766a);
  b(7.13,1.59,-4.756,.78,.72,.045,0x85928a);
  b(7.13,.57,-4.756,.78,.72,.045,0x53695e);
  b(6.75,1.07,-4.69,.095,.09,.10,brass);
  // Scuffed work boots left by the doormat.
  for(const x of [-.68,-.39]) { b(x,.13,4.46,.20,.21,.44,0x413b34,-.16); b(x,.26,4.55,.20,.19,.17,0x51463b,-.16); }
  kit.finish();
}
function buildGarage(root: THREE.Group) {
  const kit=joinery(root), b=kit.box; shell(b,5.5,0x858981);
  for(let i=0;i<4;i++) for(let j=0;j<4;j++) b(-4.05+i*2.7,.001,-3.78+j*2.53,2.685,.075,2.51,(i+j)%3===1?0x84877d:0x7e8179);
  // Tire rubs run through the shutter threshold, and the concrete darkens along its seams.
  for(const sx of [-1,1]) for(let i=0;i<5;i++)
    b(sx*(.79+i*.026),.043,1.65+i*.32,.09,.006,3.6-i*.36,i%2?0x73766d:0x787b70);
  b(0,.80,-4.96,10.94,1.58,.12,0x577166); b(0,1.62,-4.87,10.94,.12,.12,0xc5aa78);
  for(const x of [-1.85,1.85]) b(x,.048,.22,.092,.015,6.78,0xcfb174);
  b(0,.055,3.57,3.78,.02,.10,0xc7aa70);
  for(let i=0;i<20;i++) b(-1.72+i*.18,.054,-3.77,.09,.018,.34,iron);
  b(-2.5,1.08,-4.5,4.35,.2,1.1,wood); legs(b,-2.5,-4.5,3.97,.82,1.02,iron);
  b(-2.5,2.05,-4.90,4.18,1.52,.12,0x8c7253);
  for(let i=0;i<9;i++){const x=-4.17+i*.38; b(x,2.18-i%3*.1,-4.77,.083,.5,.08,0x738482); b(x,1.93-i%3*.1,-4.76,.12,.19,.11,i%3?trim:0xa45d45);}
  b(-2.12,2.98,-4.55,3.63,.13,.44,iron); b(-2.12,2.89,-4.54,3.27,.033,.25,0xe0f5e7,0,true);
  b(-1.33,1.37,-4.56,1.38,.38,.64,0x8c493b); b(-1.33,1.45,-4.21,1.2,.05,.04,brass);
  for(const z of [-1.22,1.43]) for(const x of [-5.05,-4.35]) b(x,1.15,z,.08,2.3,.08,iron);
  for(let i=0;i<4;i++) { b(-4.72,.22+i*.66,.10,.87,.085,2.88,iron); if(i<3) for(let j=0;j<3;j++) b(-4.7,.48+i*.66,-.77+j*.76,.58,.43,.62,j%2?0x967a55:0x768476); }
  // Three spare tires lean against the shelf, within the same footprint as the collision shape.
  const tireGeometry=new THREE.TorusGeometry(.398,.148,6,14);
  const tireMaterial=new THREE.MeshStandardMaterial({color:0x313631,roughness:.94});
  const tires=new THREE.InstancedMesh(tireGeometry,tireMaterial,3), pose=new THREE.Object3D();
  for(let i=0;i<3;i++) {
    pose.position.set(F.tires.x+(i===2?.045:0),.21+i*.284,F.tires.z);
    pose.rotation.set(Math.PI/2,i===2?.15:0,i*.30); pose.updateMatrix(); tires.setMatrixAt(i,pose.matrix);
  }
  tires.castShadow=tires.receiveShadow=true; root.add(tires);
  for(let i=0;i<3;i++) {
    const x=-4.71, z=-.73+i*.62;
    b(x,2.40,z,.45,.30,.40,i%2?0x944f3d:0x787f6e); b(x,2.60,z,.10,.13,.10,brass);
  }
  // Fuse box, conduit, rotary disconnect and the old garage inspection sticker.
  b(2.48,1.80,-4.83,.73,1.0,.19,0x68766e); b(2.48,1.8,-4.69,.61,.89,.09,iron);
  b(2.59,1.74,-4.61,.14,.26,.067,0xa95944); b(2.48,2.74,-4.89,.075,.91,.08,iron);
  plate(root,'DISCONNECT',2.47,2.05,-4.631,.48,.12,false,'#594d42');
  for(let i=0;i<5;i++) b(4.42,.14+i*.17,-2.8-i*.37,1.45,.28+i*.34,.4,0x888a7c);
  plate(root,'FLAT 4',4.40,2.18,-4.94,1.60,.45);
  for(const x of [-3.62,3.62]) b(x,2.18,.33,.10,.13,8.9,iron);
  b(0,.047,4.67,6.7,.036,.26,0x575c54);
  kit.finish();
}
function roomLight(root: THREE.Group, color:number, power:number,x:number,y:number,z:number,reach:number) {
  const l=new THREE.PointLight(color,power,reach,2); l.position.set(x,y,z); root.add(l);
}

export class SafehouseInterior {
  readonly scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera();
  private flat = new THREE.Group();
  private garage = new THREE.Group();
  private actor = createCharacterMesh();
  private parked?: THREE.Group;
  private lastCar?: string;
  private focus = new THREE.Vector3();
  constructor() {
    this.scene.background=new THREE.Color(0x242825);
    this.scene.add(this.flat,this.garage,this.actor,new THREE.HemisphereLight(0xcbd9dc,0x77776a,1.13));
    buildFlat(this.flat); buildGarage(this.garage);
    roomLight(this.flat,0xffb171,14,-4.14,1.86,-3.96,8);
    roomLight(this.flat,0xffdfb0,24,2.2,3.35,-1,10);
    roomLight(this.flat,0x9ac8e3,12,-5.9,2.9,-4,7);
    roomLight(this.flat,0x9fc8db,9,1.45,2.65,-4.3,6);
    roomLight(this.garage,0xc5e8ed,57,-2,3.5,-2.75,12);
    const key = new THREE.DirectionalLight(0xf8e4ce,1.35); key.position.set(-6,12,6);
    key.castShadow=true; key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-12,right:12,top:9,bottom:-9,near:.5,far:32}); key.shadow.bias=-.0007;
    key.shadow.normalBias=.015; this.scene.add(key,key.target); this.key=key;
  }
  private key: THREE.DirectionalLight;
  private updateCar(saved: VehicleSnapshot | null) {
    const identity=saved ? [saved.id,saved.modelId,saved.color,saved.health].join('/') : undefined;
    if(identity===this.lastCar) return;
    if(this.parked) { disposeModel(this.parked); this.parked=undefined; }
    this.lastCar=identity;
    if(saved) {
      this.parked=createVehicleMesh(saved.kind,saved.color,saved.modelId); this.garage.add(this.parked);
      this.parked.position.y=.055;
      poseGaragedVehicle(this.parked,saved.health);
    }
  }
  draw(renderer: THREE.WebGLRenderer, s: GameState, width:number,height:number,zoom:number) {
    const p=s.safehouse.inside!; this.flat.visible=p.room==='flat'; this.garage.visible=!this.flat.visible;
    this.updateCar(s.safehouse.garage);
    this.actor.position.set(p.x,.09,p.z); this.actor.rotation.y=-s.player.heading;
    poseCharacter(this.actor,s.time*(s.player.sprinting?11:8),s.player.moving?1:0,s.player.sprinting);
    const aspect=Math.max(.25,width/Math.max(1,height));
    const span=Math.max(13.7, (p.room==='flat'?19.2:15)/aspect);
    this.focus.set(0,0,-.35);
    frameCamera(this.camera,this.focus,width,height,span*zoom,19,15);
    renderer.setRenderTarget(null); renderer.render(this.scene,this.camera);
  }
  dispose() {
    if(this.parked) disposeModel(this.parked);
    disposeModel(this.actor); this.key.shadow.dispose();
    for(const group of [this.flat,this.garage]) { disposePlates(group); disposeModel(group); }
  }
}
function disposePlates(group: THREE.Group) {
  group.traverse(obj=>{ if(obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) obj.material.map?.dispose(); });
}

/** The porch and threshold meet the actual south face of West Tenements. */
export class SafehouseFrontage {
  private house=new THREE.Group(); private pickup=new THREE.Group(); private keys=new THREE.Group();
  private shutter=new THREE.Group(); private opening=0;
  constructor(scene: THREE.Scene) {
    this.house.position.set(-110,0,-11.42); scene.add(this.house);
    const kit=joinery(this.house), b=kit.box;
    // Recess the shutter behind a masonry surround with a shallow copper awning.
    b(-8,1.98,.07,6.25,3.96,.24,0x333b37);
    for(const x of [-11.27,-4.73]) b(x,1.99,.14,.37,3.98,.46,0x9a8369);
    b(-8,4.08,.13,6.95,.29,.54,0xb7a184);
    b(-8,4.32,.49,7.37,.18,1.19,0x56736b);
    this.shutter.position.set(-8,0,.23); this.house.add(this.shutter);
    const roll=joinery(this.shutter);
    for(let i=0;i<15;i++) roll.box(0,.14+i*.253,0,6.02,.24,.12,i%4===0?0x6e796e:0x798579);
    roll.box(0,.075,.046,6.04,.12,.18,iron); roll.finish();
    b(8,1.72,.14,2.39,3.45,.31,0x96896e); b(8,1.53,.34,1.97,3.06,.13,0x345b50);
    for(const x of [7.55,8.45]) for(const y of [.68,1.62]) b(x,y,.423,.64,.71,.05,0x466b5b);
    b(8.65,1.23,.49,.09,.25,.09,brass); b(8,2.61,.44,.91,.42,.06,0x293d38);
    plate(this.house,'4',8,2.61,.481,.83,.37);
    b(8,.11,.71,2.80,.22,1.47,0x978979); b(8,.12,1.60,3.13,.12,.50,0x887969);
    b(8,3.69,.54,3.18,.17,1.46,0x697f70); b(8,3.55,1.03,.6,.10,.24,0xffe6a1,0,true);
    plate(this.house,'WEST TENEMENTS',.60,3.29,.37,5.12,.79);
    plate(this.house,'4',8,3.789,.60,1.51,.72,true);
    this.pickup.position.set(HOME.keys.x,0,HOME.keys.z+.15); scene.add(this.pickup);
    const shelf=joinery(this.pickup), k=shelf.box;
    k(0,1.1,.25,2.25,.18,.86,wood); for(const x of [-.86,.86]) k(x,.53,.45,.14,1.05,.15,iron);
    k(0,1.45,0,.6,.53,.58,0x934c3d); k(0,1.68,0,.64,.07,.62,brass);
    k(0,1.46,-.30,.46,.17,.017,enamel); k(.59,1.21,.08,.47,.036,.45,brass);
    this.pickup.add(this.keys); const metal=joinery(this.keys);
    for(const x of [-.085,.09]) {metal.box(x,1.735,-.11,.075,.037,.33,0xdbbd72,x*3); metal.box(x+.045,1.74,-.24,.12,.035,.06,brass);}
    metal.finish(); shelf.finish(); kit.finish();
  }
  update(s:GameState, focus:Vec2,dt:number,title:boolean) {
    this.house.visible=!title && Math.hypot(focus.x+110,focus.z+11)<145;
    this.pickup.visible=!title && Math.hypot(focus.x-HOME.keys.x,focus.z-HOME.keys.z)<100;
    this.keys.visible=s.safehouse.stage==='keys';
    const close=Math.hypot(s.player.x-HOME.bay.x,s.player.z-HOME.bay.z);
    const raise=s.safehouse.stage!=='waiting' && s.safehouse.stage!=='keys' && s.wanted.phase==='clear' && close<8;
    this.opening+=(Number(raise)-this.opening)*(1-Math.exp(-dt*2));
    this.shutter.position.y=3.63*this.opening; this.shutter.scale.y=1-.93*this.opening;
  }
  dispose(){ for(const group of [this.house,this.pickup]) { disposePlates(group); disposeModel(group); } }
}
