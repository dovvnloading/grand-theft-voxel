import * as THREE from 'three';
import type { Vec2 } from '../core/types';
import { A } from '../regions/act-v';
import { HALL_FURNITURE, STUDIO_FURNITURE } from '../act-v-furniture';

type Block=[x:number,y:number,z:number,width:number,height:number,depth:number,color:number];
const wood=0x966e50,metal=0x5d6065,paper=0xe2d9bc,ink=0x36383b;
function chair(parts:Block[],x:number,z:number,back:number,color:number) {
  parts.push([x,.51,z,.78,.15,.8,color],[x,1.02,z+back*.35,.78,.67,.11,color]);
  for(const dx of [-.29,.29])for(const dz of [-.28,.28])parts.push([x+dx,.25,z+dz,.08,.5,.09,metal]);
}
function bench(parts:Block[],x:number,z:number,w:number,d:number,h:number){
  parts.push([x,h,z,w,.16,d,wood]);
  for(const dx of [-w/2+.16,w/2-.16])for(const dz of [-d/2+.16,d/2-.16])parts.push([x+dx,h/2,z+dz,.15,h,.15,metal]);
}
function addFurniture(pieces:Block[],items:typeof HALL_FURNITURE){
  for(const f of items){
    if(f.kind==='chair')chair(pieces,f.x,f.z,f.back!,f.color!);
    else if(f.kind==='table')bench(pieces,f.x,f.z,f.width,f.depth,f.height);
    else pieces.push([f.x,.28,f.z,f.width,.12,f.depth,ink],[f.x,1.05,f.z,.12,1.49,.12,metal],
      [f.x,1.8,f.z,.39,.47,.36,ink],[f.x,1.8,f.z+.21,.38,.39,.025,metal]);
  }
}
function hallDetails(){
  const pieces:Block[]=[];
  for(let i=0;i<19;i++)pieces.push([0,.078,-9.45+i,21.4,.1,.98,[0xa88968,0xa38364,0xb19070][i%3]]);
  addFurniture(pieces,HALL_FURNITURE);
  pieces.push([-2.5,1.04,-3,.74,.045,.55,paper],[2.6,1.04,-3,.72,.04,.45,paper],
    [-7.5,2.15,-9.54,5.1,2.65,.14,wood],[-7.5,2.15,-9.44,4.83,2.42,.08,0x5b483d]);
  for(let i=0;i<5;i++)pieces.push([-9.1+i*.77,2.36-(i%3)*.21,-9.36,.54,.65,.035,paper]);
  pieces.push([5.9,1.23,-7.23,.46,.65,.45,metal],[6.76,.99,-7.23,.31,.18,.31,paper]);
  return pieces;
}
function studioDetails(){
  const pieces:Block[]=[[0,.095,0,15.6,.13,19.4,0x786765],[0,.186,-1,8.8,.04,8.3,0x7a4f50]];
  for(let i=0;i<10;i++)pieces.push([-6.8+i*1.53,1.51,-9.53,1.3,2.74,.22,i%2?0x806977:0x685d6b]);
  for(const x of [-7.54,7.54])for(let n=0;n<6;n++)pieces.push([x,1.35,-8+n*2.8,.2,2.45,2.22,0x715c67]);
  addFurniture(pieces,STUDIO_FURNITURE);
  pieces.push([-.55,1.23,-4.22,3.43,.22,1.12,metal],[1.95,1.32,-4.4,1.13,.47,.88,ink],[-2.8,1.55,-4.1,.45,.93,.48,ink]);
  for(let i=0;i<11;i++)pieces.push([-1.97+i*.27,1.38,-4.06,.065,.07,.51,ink],[-1.97+i*.27,1.43,-4.22+(i%4)*.09,.12,.06,.12,paper]);
  for(const x of [1.7,2.18])pieces.push([x,1.57,-4.4,.36,.055,.38,metal],[x,1.61,-4.4,.09,.03,.09,ink]);
  for(let i=0;i<4;i++)pieces.push([-5.65+i*.42,.95,-.86,.35,.11,.62,[paper,0xbbafb1,0x829ca4,paper][i]]);
  pieces.push([4,1.14,1.32,1.35,.26,.83,ink],[4,1.31,1.32,.62,.08,.47,metal],[4,1.36,1.32,.28,.025,.16,paper]);
  for(let i=0;i<4;i++)pieces.push([3.53+i*.29,1.29,1.65,.17,.06,.12,i===0?0xb05052:paper]);
  return pieces;
}
/** The fixed furnishings survive camera changes and the withdrawal of a mission marker. */
export function createActRooms(scene:THREE.Scene){
  const cube=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial({roughness:.88,emissive:0x2a2324,emissiveIntensity:.65});
  function furnish(parts:Block[],x:number,z:number){
    const mesh=new THREE.InstancedMesh(cube,material,parts.length),dummy=new THREE.Object3D(),color=new THREE.Color();
    parts.forEach(([px,py,pz,w,h,d,c],i)=>{dummy.position.set(px,py,pz);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setHex(c));});
    mesh.position.set(x,0,z);mesh.receiveShadow=true;mesh.visible=false;mesh.computeBoundingSphere();scene.add(mesh);return mesh;
  }
  const hall=furnish(hallDetails(),A.table.x,42),booth=furnish(studioDetails(),A.desk.x,-579);
  const lamp=new THREE.PointLight(0xffe7ce,0,28,1.7);scene.add(lamp);
  return {
    update(p:Vec2,show:boolean){
      hall.visible=show&&Math.hypot(p.x-hall.position.x,p.z-hall.position.z)<80;
      booth.visible=show&&Math.hypot(p.x-booth.position.x,p.z-booth.position.z)<80;
      const near=hall.visible?hall:booth.visible?booth:undefined;
      lamp.visible=!!near;if(near){lamp.position.set(near.position.x,5.2,near.position.z-2);lamp.intensity=48;}
    },
    dispose(){for(const mesh of [hall,booth]){mesh.removeFromParent();mesh.dispose();}lamp.removeFromParent();lamp.dispose();cube.dispose();material.dispose();}
  };
}
