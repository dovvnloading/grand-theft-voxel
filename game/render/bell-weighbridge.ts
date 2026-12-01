import * as THREE from 'three';
import { CIRCUIT } from '../siren-test';

type Box = (color:number, x:number, y:number, z:number, w:number, h:number, d:number, light?:number, yaw?:number)=>void;
type Pool = (x:number, z:number, color:number, size:number, strength:number, stretch?:number)=>void;

// The same closed spline supplies the pavement, drainage edges, rubber and paint.
// All distances below are metres. The east apron opens directly onto the road.
export function buildWeighbridge(root:THREE.Group, box:Box, pool:Pool):THREE.Texture {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const ctx=canvas.getContext('2d')!;
  const size=64, px=canvas.width/size;
  ctx.scale(px,px); ctx.translate(232,-8);
  let seed=34782;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const path=(points:THREE.Vector3[], color:string, width:number, closed=true)=>{
    ctx.beginPath(); ctx.moveTo(points[0].x,points[0].z);
    for(const p of points.slice(1))ctx.lineTo(p.x,p.z);
    if(closed)ctx.closePath();
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.lineJoin='round';ctx.stroke();
  };
  const curve=new THREE.CatmullRomCurve3(CIRCUIT.slice(0,-1).map(p=>new THREE.Vector3(p.x,0,p.z)),true,'centripetal');
  const points=curve.getSpacedPoints(240).slice(0,-1);
  const edge=(offset:number)=>points.map((p,i)=>{
    const t=curve.getTangentAt(i/points.length);
    return new THREE.Vector3(p.x+offset*t.z,0,p.z-offset*t.x);
  });
  ctx.fillStyle='#565954';ctx.fillRect(-232,8,64,64);
  for(let i=0;i<8;i++)for(let j=0;j<9;j++){
    const tone=Math.floor(85+random()*18);
    ctx.fillStyle='rgb('+tone+','+(tone+2)+','+(tone-2)+')';
    ctx.fillRect(-232+i*8+.055,8+j*7.8+.05,7.89,7.69);
  }
  path(points,'#6c6c60',11.6);path(points,'#292f30',10.8);path(points,'#434a4a',10.1);
  // The entry flares into the paddock. There is no outside curb across the exit.
  ctx.beginPath();ctx.moveTo(-188,62);ctx.bezierCurveTo(-181,62,-173,62,-168,56);
  ctx.lineTo(-168,71);ctx.lineTo(-186,67);ctx.closePath();ctx.fillStyle='#444b49';ctx.fill();
  for(const offset of [-4.85,4.85]){
    const line=edge(offset);
    const outside=offset>0; // direction around the loop is clockwise on the map
    const indices=line.map((_,i)=>i).filter(i=>!outside||!(line[i].x>-187&&line[i].z>52));
    for(const i of indices){
      const j=(i+1)%line.length;
      path([line[i],line[j]],'#b4afa0',.15,false);
    }
    for(const [from,to] of [[.16,.32],[.44,.55],[.68,.80]]){
      const first=Math.floor(from*line.length), last=Math.floor(to*line.length);
      for(let i=first;i<last;i++)path([line[i],line[i+1]],Math.floor(i/3)%2?'#9b5340':'#ccbe9d',.50,false);
    }
  }
  for(const shift of [-1.05,1.05]){
    for(let i=0;i<5;i++)path(edge(shift+(i-2)*.12),'rgba(25,31,32,.12)',.22);
  }
  // Faded start grid, tyre scrub and drainage gratings.
  ctx.save();ctx.translate(-182,61);ctx.rotate(-.14);
  for(let i=0;i<12;i++)for(let j=0;j<2;j++){
    ctx.fillStyle=(i+j)%2?'#303537':'#d0c9ae';ctx.fillRect(j*.72-.72,i*.72-4.32,.72,.72);
  }
  ctx.restore();
  for(const index of [13,63,120,172]){
    const pt=points[index],t=curve.getTangentAt(index/points.length);
    ctx.save();ctx.translate(pt.x,pt.z);ctx.rotate(Math.atan2(t.z,t.x));ctx.strokeStyle='#afae91';ctx.lineWidth=.19;
    ctx.beginPath();ctx.moveTo(-.9,-.75);ctx.lineTo(.6,0);ctx.lineTo(-.9,.75);ctx.stroke();ctx.restore();
  }
  for(const x of [-209,-205,-201,-197,-193]){ctx.fillStyle='#373d3b';ctx.fillRect(x,54.4,2.8,.48);for(let n=0;n<12;n++){ctx.fillStyle='#77786c';ctx.fillRect(x+n*.24,54.4,.07,.48);}}
  for(let i=0;i<81000;i++){
    ctx.fillStyle=i%2?'rgba(225,220,193,.13)':'rgba(15,17,16,.16)';
    ctx.fillRect(-232+64*random(),8+64*random(),.025+random()*.09,.03+random()*.06);
  }
  const label=(s:string,x:number,z:number,h:number,color:string)=>{
    ctx.fillStyle=color;ctx.font='bold '+h+'px Arial';ctx.textAlign='center';ctx.fillText(s,x,z);
  };
  label('SLOW',-172.3,66.6,1.6,'#b5aa8a');
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const paving=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshStandardMaterial({map:texture,roughness:.85}));
  paving.rotation.x=-Math.PI/2;paving.position.set(-200,.145,40);paving.receiveShadow=true;root.add(paving);

  // Salvaged weighbridge: steel bed in its concrete pit, with a glazed scale house and service gantry.
  box(0x565a53,-200,.32,40,25,.56,22);
  box(0x272e2c,-198,.67,43,18.8,.18,6.5);
  for(let i=0;i<12;i++){
    const x=-206.25+i*1.5;
    box(i%3===0?0x696d67:0x777971,x,.82,43,1.45,.19,5.5);
    for(const z of [40.7,45.3])box(0x343d3b,x,.935,z,.17,.055,.17);
  }
  for(const z of [39.9,46.1])box(0xaa8751,-198,.77,z,18.8,.23,.22);
  box(0x7e5845,-206.1,2.05,34.7,8.8,3.1,6.8);
  for(const x of [-209,-206.2,-203.4])box(0x86a8a4,x,2.55,38.15,2.35,1.55,.14,.13);
  box(0x3c4e4e,-206.1,3.78,34.6,9.7,.35,7.55);
  for(let i=0;i<18;i++)box(0x82918a,-210.4+i*.51,4,34.6,.08,.12,7.5);
  box(0x343e3e,-208,4.25,33.2,2.25,.55,1.65);
  for(let i=0;i<7;i++)box(0x76837d,-208.82+i*.27,4.56,33.2,.09,.09,1.35);
  for(const z of [33,46.9]){
    box(0x82553c,-191.8,2.45,z,.44,4.1,.5);
    box(0xcd9755,-191.8,.9,z,1.55,.7,1.55);
  }
  box(0x976140,-191.8,4.67,40,.65,.6,15.35);
  box(0x454d48,-191.8,4.99,40,.89,.12,15.5);
  box(0x313c38,-191.8,3.58,42,.18,1.55,.18);
  box(0xc7b18a,-191.8,2.84,42,.44,.3,.36);
  for(const x of [-211.1,-188.9]){
    box(0x62685f,x,2.8,49.7,.28,4.4,.3);
    box(0x293837,x,5.02,49.7,1.35,.31,.65);
    box(0xffcd88,x,4.84,49.7,1.15,.1,.5,1.1);
    pool(x,51.5,0xffc482,11,.34);
  }
  // The north and west boundaries are old Armco; the access apron stays open.
  for(const [x,z,w,d] of [[-200,9.4,53,.27],[-230.2,39,.27,46]]){
    box(0x6f7d78,x,.92,z,w,.29,d);
    const length=Math.max(w,d), count=Math.floor(length/4);
    for(let i=0;i<=count;i++){
      const offset=(i/count-.5)*length;
      box(0x505b58,x+(w>d?offset:0),.64,z+(d>w?offset:0),.2,1.22,.2);
    }
  }
  for(const z of [56,66.2]){
    box(0x414c49,-182,1.17,z,.32,2.08,.4);
    box(0xcfa25e,-182,1.85,z,.49,.23,.53);
  }
  return texture;
}
