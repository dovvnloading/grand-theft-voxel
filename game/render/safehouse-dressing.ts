import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FURNITURE as F } from '../safehouse';
import { HomeArtLibrary, RoomSurfaces } from './safehouse-art';

type Pos = [number, number, number];
const halfPi = Math.PI / 2;
const steel = 0x66665a, rubber = 0x262927, copper = 0x935a40, rust = 0x8a4b38;

/** Bake the little turned, pressed and bent objects into one static mesh per room. */
class Hardware {
  private parts: THREE.BufferGeometry[] = [];
  private pose = new THREE.Object3D();
  private part(geo: THREE.BufferGeometry, pos: Pos, size: Pos, color: number, angles: Pos): void {
    this.pose.position.set(...pos); this.pose.scale.set(...size); this.pose.rotation.set(...angles);
    this.pose.updateMatrix(); geo.applyMatrix4(this.pose.matrix);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    const rgb = new THREE.Color(color), count = flat.getAttribute('position').count;
    const colors = new Float32Array(count*3);
    for (let i=0;i<colors.length;i+=3) { colors[i]=rgb.r; colors[i+1]=rgb.g; colors[i+2]=rgb.b; }
    flat.setAttribute('color',new THREE.BufferAttribute(colors,3)); flat.clearGroups(); this.parts.push(flat);
  }
  box(pos: Pos, size: Pos, color: number, angles: Pos=[0,0,0], radius=0): void {
    const geo = radius ? new RoundedBoxGeometry(...size,1,radius) : new THREE.BoxGeometry(...size);
    this.part(geo,pos,[1,1,1],color,angles);
  }
  cylinder(pos: Pos, top: number, bottom: number, h: number, color: number, angles: Pos=[0,0,0], sides=14): void {
    this.part(new THREE.CylinderGeometry(top,bottom,h,sides),pos,[1,1,1],color,angles);
  }
  squab(pos: Pos,size: Pos,color: number,angles: Pos=[0,0,0]): void {
    this.part(new THREE.SphereGeometry(1,16,10),pos,size,color,angles);
  }
  tube(points: Pos[],r: number,color: number,steps=16): void {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    this.part(new THREE.TubeGeometry(curve,steps,r,6,false),[0,0,0],[1,1,1],color,[0,0,0]);
  }
  finish(root: THREE.Group): void {
    const geo=mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.08}));
    mesh.castShadow=mesh.receiveShadow=true; mesh.name='Flat 4 fixtures'; root.add(mesh);
  }
}

function bottle(p: Hardware,x: number,y: number,z: number,color: number,label: number,size=1): void {
  p.cylinder([x,y+.18*size,z],.104*size,.112*size,.34*size,color);
  p.cylinder([x,y+.22*size,z],.105*size,.107*size,.16*size,label);
  p.cylinder([x,y+.39*size,z],.047*size,.104*size,.10*size,color);
  p.cylinder([x,y+.495*size,z],.041*size,.047*size,.15*size,color);
  p.cylinder([x,y+.575*size,z],.05*size,.048*size,.034*size,color);
}
function ashtray(p: Hardware,x:number,y:number,z:number):void {
  p.cylinder([x,y+.033,z],.17,.145,.06,0x7f8d83);
  p.cylinder([x,y+.067,z],.132,.13,.012,0x4b4940);
  for (let i=0;i<3;i++) {
    const turn=i*.82-.72, dx=Math.cos(turn)*.065, dz=Math.sin(turn)*.065;
    p.tube([[x-dx,y+.087,z-dz],[x,y+.091,z],[x+dx,y+.098,z+dz]],.017,0xbcb39c,3);
    p.tube([[x+dx*.48,y+.094,z+dz*.48],[x+dx,y+.098,z+dz]],.018,0xb68248,2);
  }
}

function tenementWalls(art:RoomSurfaces):void {
  // The back wall is papered in drops. They come from different cuts of the same salvaged roll.
  for(let i=0;i<4;i++) {
    const crop = i%2===0 ? [0,.06,1,.93] as const : [.94,.01,.06,.99] as const;
    art.wall('wallpaper',-6+i*4,2.28,-4.969,4.002,1.90,0,0,i===3?0xd9c6af:0xefe1c9,crop);
    art.wall('enamel',-6+i*4,.69,-4.934,4,1.08,0,0,0xa8a48d,[.12,.18,.93,.87]);
  }
  for(const side of [-1,1]) {
    const yaw=-side*halfPi;
    art.wall('wallpaper',side*7.885,1.97,-2.0,6.23,2.05,yaw,0,0xe2cfb1);
    art.wall('enamel',side*7.884,.56,-2.0,6.23,.76,yaw,0,0xaeaa92);
    art.wall('enamel',side*7.884,.47,3.1,3.91,.66,yaw,0,0xaaa58e,[.05,.44,.95,.91]);
  }
  art.wall('westWindow',-5.82,2,-4.768,2.90,1.75);
  art.wall('eastWindow',1.45,2,-4.768,2.70,1.75);
  art.wall('fights',-3.31,2.02,-4.862,1.71,2.13,0,-.043);
  art.wall('flood',-.54,2.23,-4.899,1.04,1.16,0,.075,0xded7bc);
  art.wall('deadAir',5.88,2.16,-4.848,1.31,1.70,0,.063);
  art.wall('rent',-7.873,1.58,-.60,1.04,.87,halfPi,.10);
}

/** A second-hand CRT with a smoked curved face, rabbit ears, milk crate and a loose mains cord. */
function television(p:Hardware):void {
  const {x,z}=F.television;
  p.box([x,.26,z],[1.09,.5,.86],0x37433b,[0,.07,0],.065);
  for(let i=0;i<5;i++) p.box([x-.40+i*.19,.25,z+.423],[.078,.32,.024],0x191e1b,[0,0,-.13]);
  p.box([x,.55,z],[1.21,.11,.96],0x62462f,[0,-.02,0],.03);
  const angle=.30, front=(localX:number,localZ:number):[number,number]=>[x+localX*Math.cos(angle)+localZ*Math.sin(angle),z-localX*Math.sin(angle)+localZ*Math.cos(angle)];
  p.box([x,.98,z],[1.24,.83,.91],0x49463b,[0,angle,0],.115);
  const [fx,fz]=front(-.072,.435);
  p.box([fx,1.015,fz],[.86,.6,.062],0x181e1b,[0,angle,0],.082);
  p.squab([fx,1.014,fz],[.397,.264,.106],0x566d65,[0,angle,0]);
  for(let i=0;i<2;i++) {
    const [bx,bz]=front(.466,.452);
    p.cylinder([bx,1.11-i*.17,bz],.057,.057,.055,0xb8ad8e,[halfPi,0,-angle]);
  }
  p.tube([[x+.02,1.41,z-.06],[x-.22,1.76,z-.08],[x-.43,2.04,z+.02]],.016,steel,5);
  p.tube([[x+.04,1.41,z-.06],[x+.23,1.66,z-.22],[x+.33,1.89,z-.40]],.014,steel,5);
  p.tube([[x-.48,.72,z-.36],[x-.65,.08,z-.62],[-7.65,.06,-.35],[-7.73,.09,-.93],[-7.81,.39,-1.27]],.024,rubber);
  p.box([x-.10,.107,z+.72],[.55,.10,.32],0x212824,[0,-.29,0],.018);
  p.box([x-.09,.163,z+.72],[.31,.018,.118],0xb9af94,[0,-.29,0]);
}

export function dressFlat(root:THREE.Group,library:HomeArtLibrary):void {
  const art=new RoomSurfaces(library), p=new Hardware();
  art.floor('boards',0,.029,0,15.95,10.23);
  tenementWalls(art);
  art.floor('rug',-4.23,.081,.85,4.84,3.10,-.038);
  art.quilt(F.bed.x,.84,F.bed.z+.52,2.88,2.75);
  const bed=F.bed;
  for(const side of [-1,1]) {
    p.box([bed.x+side*.59,.812,-4.07],[1.07,.245,.70],side<0?0xe6ddc8:0xd7cdb6,[.03,side*.07,side*.027],.123);
  }
  const s=F.sofa;
  for(let i=-1;i<=1;i++) {
    const x=s.x+i*1.08;
    p.box([x,.703,s.z-.12],[1.072,.25,.91],0x654737,[0,i*.021,0],.09);
    art.floor('vinyl',x,.831,s.z-.12,.958,.73,i*.021,0xcead94,[.1+i*.05,.1,.87,.89]);
  }
  art.floor('vinyl',s.x,1.205,s.z+.57,3.58,.245,0,0xe6c9ad,[.02,.15,.98,.32]);
  art.wall('vinyl',s.x,.805,s.z+.713,3.58,.72,0,0,0xf3deca,[0,.12,1,.88]);
  art.floor('jacket',s.x+1.05,.85,s.z-.12,1.00,.90,-.16);
  art.floor('takeout',-1.74,.085,1.61,1.32,1.11,-.23);
  p.box([-1.81,.216,1.56],[.30,.29,.28],0xc5b99b,[.07,-.30,-.13],.026);
  p.box([-1.81,.369,1.56],[.245,.011,.213],0x7f6e50,[.07,-.30,-.13]);
  p.box([-1.76,.386,1.71],[.28,.023,.15],0xdbcab0,[-.64,-.29,-.13]);
  p.box([-1.91,.35,1.46],[.27,.023,.13],0xbaa78d,[.74,-.30,-.13]);
  // The hired driver has only unpacked the essentials. One bag is still zipped by the exit.
  const bag=F.belongings, bx=bag.x-.47, bz=bag.z-.06;
  p.box([bx,.366,bz],[1.10,.59,.66],0x58523e,[0,-.15,.025],.22);
  for(const dx of [-.28,.28]) {
    p.box([bx+dx,.661,bz+.035],[.08,.029,.43],0x8c8167,[0,-.15,0],.012);
    p.tube([[bx+dx-.095,.647,bz-.12],[bx+dx-.10,.81,bz-.04],[bx+dx+.07,.825,bz+.035],[bx+dx+.125,.638,bz+.09]],.029,0x332e28);
  }
  const cx=bag.x+.57,cz=bag.z+.035;
  p.box([cx,.24,cz],[.88,.39,.70],0x956e47,[0,0,0],.018);
  p.box([cx,.445,cz],[.81,.024,.625],0x483c2d);
  for(const side of [-1,1]) {
    p.box([cx+side*.428,.539,cz],[.035,.24,.69],0xa88052);
    p.box([cx,.528,cz+side*.337],[.86,.215,.035],0xaf8a5c);
    p.box([cx+side*.494,.74,cz],[.03,.237,.67],side<0?0xa88760:0xb4936c,[0,0,-side*.54]);
  }
  p.box([cx,.637,cz+.41],[.85,.024,.19],0xbd9b72,[-.26,0,0]);
  art.floor('tickets',cx-.05,.54,cz,.60,.39,-.10);
  art.wall('flood',cx+.03,.37,cz+.355,.40,.28,0,.047,0xdfcbaa,[.03,0,.72,.54]);
  art.floor('blanket',s.x-1.32,1.205,s.z+.57,.65,.28,0,0xc8bea8,[.02,.38,.34,.53]);
  art.wall('blanket',s.x-1.32,.965,s.z+.718,.65,.47,0,0,0xc8bea8,[.02,.53,.34,.81]);
  art.floor('rent',-.34,.047,3.27,1.20,.98,.21);
  art.floor('map',F.table.x-.19,.64,F.table.z,1.03,.70,-.07);
  art.floor('tickets',F.dining.x-.47,.945,F.dining.z+.04,.61,.49,.13);
  art.wall('rent',-.665,1.49,-2.883,.53,.46,0,-.095);
  p.cylinder([-.66,1.705,-2.86],.041,.044,.031,0x943f30,[halfPi,0,0]);
  art.floor('boards',.77,1.285,-4.45,.62,.48,.12,0xd4ba92,[.22,.41,.41,.56]);
  for(let i=0;i<5;i++) art.wall('enamel',-.51+i*.91,.61,-3.968,.79,.90,0,0,0xcfceb4,[i*.13,.14,i*.13+.42,.9]);
  for(const off of [-.35,.35]) art.wall('enamel',F.cabinet.x+off,1.16,-3.999,.643,1.996,0,0,0xe3e4d9,[off<0?.04:.51,.02,off<0?.49:.96,.98]);
  art.wall('enamel',7.13,1.59,-4.73,.768,.697,0,0,0xbac3ae,[.3,.17,.8,.75]);
  art.floor('doormat',1,.12,4.58,2.03,.77,-.018);
  art.wall('map',-1.88,2.18,-4.75,.59,.48,0,.025);
  ashtray(p,F.table.x+.52,.639,F.table.z-.07);
  bottle(p,-3.11,.64,.87,0x50422e,0xb29b6e,.71);
  bottle(p,3.11,.942,.03,0x32413a,0xaa7447,.88);
  // A pan and two plates still waiting at the sink.
  p.cylinder([2.30,1.298,-4.22],.267,.202,.047,0xbaa983);
  p.cylinder([2.31,1.336,-4.23],.218,.186,.038,0xd9c9a5);
  p.cylinder([.31,1.351,-4.39],.232,.174,.108,0x373c35);
  p.cylinder([.31,1.41,-4.39],.202,.20,.009,0x544834);
  p.tube([[.47,1.39,-4.4],[.68,1.43,-4.46],[.83,1.44,-4.53]],.042,rubber,4);
  television(p);
  // The old hydronic line runs around the bedroom, then disappears behind the radiator.
  p.tube([[-7.72,.34,.03],[-7.74,.34,-3.91],[-7.65,.34,-4.73],[-6.52,.34,-4.79]],.038,copper);
  for(let i=0;i<8;i++) p.box([-7.61,.53,-2.7+i*.183],[.28,.82,.133],i%3?0x7e7867:0x847664,[0,0,0],.065);
  p.tube([[-7.60,.85,-2.75],[-7.60,.85,-1.95],[-7.60,.85,-1.35]],.055,steel,4);
  p.box([-7.83,.44,-1.23],[.036,.23,.15],0xc3b697);
  const lx=F.bedside.x,lz=F.bedside.z;
  p.cylinder([lx,1.42,lz],.201,.342,.38,0xeec28b);
  p.cylinder([lx,1.625,lz],.208,.201,.026,0xb79860);
  p.cylinder([lx,.923,lz],.163,.211,.10,0x796341);
  for(let i=0;i<2;i++) art.floor('lino',-.11+i*2.88,.068,-3.84,2.88,2.16,0,i?0xf2ebd8:0xe5dece,[0,.248,1,1]);
  p.box([-6.96,.12,1.35],[.77,.18,.53],0x654333,[0,.18,0],.027);
  art.floor('deadAir',-6.97,.214,1.35,.69,.48,.18,0xc8b9a6);
  art.finish(root); p.finish(root);
}

export function dressGarage(root:THREE.Group,library:HomeArtLibrary):void {
  const art=new RoomSurfaces(library),p=new Hardware();
  art.floor('concrete',0,.042,0,10.98,10.27);
  for(let i=0;i<3;i++) {
    const x=-3.66+i*3.66, crop=i===1?[1,0,0,1] as const:[0,0,1,1] as const;
    art.wall('brick',x,2.43,-4.999,3.665,1.62,0,0,0xe2dfd0,crop);
    art.wall('enamel',x,.88,-4.894,3.665,1.43,0,0,0xc8cdc0,crop);
  }
  for(const side of [-1,1]) {
    const yaw=-side*halfPi;
    art.wall('brick',side*5.384,1.62,-2.0,6.23,2.82,yaw,0,0xc9c8b9);
    art.wall('enamel',side*5.381,.55,-2.0,6.23,.74,yaw,0,0xb9beaf);
    art.wall('brick',side*5.384,.47,3.11,3.92,.66,yaw,0,0xbec0ae,[0,.37,.98,.81]);
  }
  art.wall('bell',.80,2.05,-4.78,2.35,1.94,0,-.027);
  art.wall('pegboard',-2.50,2.05,-4.832,4.16,1.50,0,0,0xcebd9f);
  art.wall('tickets',-4.18,2.12,-4.705,.77,.92,0,-.106);
  art.wall('flood',-5.374,1.83,-2.05,1.13,1.32,halfPi,.051,0xc5b99e);
  art.floor('boards',-2.50,1.184,-4.5,4.335,1.08,0,0xd2bb94,[.24,.35,.79,.60]);
  art.floor('gloves',-3.62,1.199,-4.51,1.08,.79,-.06);
  for(let i=0;i<5;i++) art.floor('steelTread',4.42,.284+i*.34,-2.80-i*.37,1.44,.38,0,0xe4ddc5,[.02,i*.09,.96,i*.09+.42]);
  // Combination spanners, pliers and a battered saw hang on separate peg hooks.
  for(let i=0;i<3;i++) {
    const x=-3.45+i*.36,y=2.42-i*.112;
    p.tube([[x-.03,y-.49,-4.734],[x,y-.24,-4.74],[x+.025,y,-4.737]],.037,0x8b9189,5);
    const ring:Pos[]=[];
    for(let k=0;k<=12;k++) ring.push([x+.029+.061*Math.cos(k*Math.PI/6),y+.046+.067*Math.sin(k*Math.PI/6),-4.734]);
    p.tube(ring,.021,steel,16);
    p.tube([[x-.11,y-.53,-4.733],[x-.045,y-.58,-4.733],[x+.03,y-.52,-4.733]],.027,steel,6);
  }
  p.tube([[-2.30,2.40,-4.76],[-2.35,2.19,-4.74],[-2.23,1.87,-4.72]],.037,0x9a513b);
  p.tube([[-2.42,2.40,-4.75],[-2.35,2.19,-4.72],[-2.49,1.88,-4.71]],.037,0x9a513b);
  p.box([-1.71,2.09,-4.73],[.13,.48,.055],0x8f603e,[0,0,.11],.025);
  p.box([-1.72,2.35,-4.73],[.39,.15,.115],steel,[0,0,.1],.024);
  p.tube([[-1.37,2.40,-4.75],[-.98,2.35,-4.75],[-.87,2.06,-4.75],[-1.32,2.02,-4.75]],.031,0x984c3c);
  p.tube([[-1.37,2.40,-4.75],[-1.32,2.02,-4.75]],.019,steel,3);
  art.floor('tickets',-.60,1.198,-4.45,.53,.62,.17);
  art.floor('rent',-3.86,.053,3.73,.95,.73,.38,0xc5baa0);
  // Bent steel handle, cast frame and lift saddle of an old trolley jack.
  const cart=F.trolley, jack=F.jack;
  const jx=jack.x,jz=jack.z;
  for(const side of [-1,1]) {
    p.box([jx+side*.22,.19,jz],[.11,.25,1.08],rust,[-.11,0,0],.042);
    for(const dz of [-.42,.38]) p.cylinder([jx+side*.275,.155,jz+dz],.135,.135,.103,rubber,[0,0,halfPi]);
  }
  p.box([jx,.30,jz-.13],[.33,.17,.65],steel,[-.18,0,0],.044);
  p.cylinder([jx,.425,jz+.15],.143,.11,.10,rubber);
  p.tube([[jx,.25,jz-.35],[jx+.02,.75,jz-.58],[jx+.04,1.22,jz-.78]],.034,steel,4);
  p.tube([[jx+.03,1.05,jz-.71],[jx+.04,1.22,jz-.78]],.049,rubber,3);
  const tx=cart.x,tz=cart.z;
  for(const dx of [-.50,.50]) for(const dz of [-.30,.30]) {
    p.cylinder([tx+dx,.144,tz+dz],.16,.16,.10,rubber,[0,0,halfPi]);
    p.box([tx+dx,.25,tz+dz],[.10,.16,.13],steel);
  }
  p.box([tx,.69,tz],[1.30,.92,.81],0x873e31,[0,0,0],.045);
  for(let i=0;i<4;i++) {
    p.box([tx,.397+i*.203,tz+.416],[1.18,.166,.049],i===3?0xa7543d:0x984537,[0,0,0],.018);
    p.box([tx,.45+i*.203,tz+.45],[.85,.027,.047],0xb0a58c);
  }
  p.box([tx,1.17,tz],[1.36,.079,.86],rubber,[0,0,0],.025);
  art.floor('gloves',tx-.15,1.216,tz,.77,.66,.06);
  p.tube([[tx+.64,1.01,tz-.24],[tx+.81,1.03,tz-.23],[tx+.81,1.03,tz+.25],[tx+.64,1.01,tz+.25]],.031,steel);
  p.cylinder([tx+.41,1.37,tz+.14],.093,.094,.32,0xb49064);
  p.cylinder([tx+.41,1.56,tz+.14],.045,.078,.065,rust);
  // A real coiled air hose sags from a hook beside the stairs and trails down the wall.
  const hose:Pos[]=[];
  for(let i=0;i<=66;i++) {
    const a=i*Math.PI/8;
    hose.push([3.33+(.31+i*.0007)*Math.sin(a),1.43+.55*Math.cos(a),-4.75+i*.0019]);
  }
  hose.push([3.68,.82,-4.58],[3.53,.21,-4.42],[3.16,.088,-4.21],[2.87,.082,-3.91]);
  p.tube(hose,.036,0x974d34,100);
  p.box([3.33,1.98,-4.79],[.23,.10,.34],steel);
  p.cylinder([-3.25,.16,-2.94],.48,.375,.20,0x3f4b43);
  p.cylinder([-3.25,.269,-2.94],.424,.422,.012,0x282924);
  const can=(x:number,z:number,color:number)=>{
    p.cylinder([x,.35,z],.25,.245,.59,color);
    p.cylinder([x,.655,z],.256,.257,.026,0x89836c);
    p.tube([[x-.24,.48,z],[x-.19,.8,z],[x+.18,.81,z],[x+.24,.48,z]],.014,steel);
  };
  can(-4.79,-3.56,0x7e6047); can(-4.22,-3.72,0x696d53);
  bottle(p,-2.62,1.186,-4.73,0x5e4b31,0xc2ab76,.69);
  // The door tracks are hung from the sidewalls. Short lengths of bright metal show where the paint has worn off.
  for(const side of [-1,1]) for(const z of [-3.66,.54]) {
    p.box([side*4.48,2.28,z],[1.74,.09,.11],steel);
    p.tube([[side*5.35,2.67,z],[side*4.94,2.48,z],[side*4.57,2.32,z]],.039,steel,4);
  }
  p.tube([[-5.20,2.84,-4.69],[-4.80,2.76,-4.67],[-4.41,2.90,-4.59],[-3.81,2.98,-4.57]],.023,rubber);
  art.finish(root); p.finish(root);
}

export function dressFrontage(house:THREE.Group,shutter:THREE.Group,pickup:THREE.Group,library:HomeArtLibrary):void {
  const wall=new RoomSurfaces(library), slats=new RoomSurfaces(library);
  for(let i=0;i<15;i++) slats.wall('enamel',0,.14+i*.253,.065,5.98,.232,0,0,0xc9cbd0,[.01,1-(i+1)/15,.99,1-i/15]);
  wall.floor('enamel',-8,4.414,.49,7.31,1.16,0,0xc0c5bb,[.06,.62,.97,.94]);
  wall.floor('enamel',6.95,3.779,.53,.82,1.40,0,0x9aa99a,[.31,.10,.58,.76]);
  const shop=new RoomSurfaces(library);
  shop.floor('bell',-.46,1.199,.31,1.11,.61,0,0xe6dbc2);
  shop.wall('bell',-.48,.88,.62,1.13,.35,0,0,0xe6dbc2,[.02,0,.97,.33]);
  shop.finish(pickup);
  wall.wall('deadAir',5.65,1.85,.286,.92,1.27,0,.043);
  wall.wall('fights',4.79,1.40,.292,.83,1.05,0,-.065);
  wall.wall('rent',6.32,1.20,.298,.54,.68,0,.095);
  wall.floor('deadAir',4.31,.043,1.47,.84,1.05,-.19,0xd4c8b9);
  wall.floor('rent',5.08,.046,1.81,.94,.86,.18,0xd4c5b1);
  wall.finish(house); slats.finish(shutter);
}
