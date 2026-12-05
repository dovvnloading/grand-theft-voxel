import * as THREE from 'three';
import { STOCK_PEN } from '../county-places';
import type { GameState } from '../core/types';
import { registerPracticalLights, unregisterPracticalLights } from './practical-lighting';

const STOCK=[
  {x:1263,z:-121,dx:12,dz:2,hide:0x98654a,face:0xd6c4a7},
  {x:1275,z:-113,dx:10,dz:4,hide:0x715045,face:0xc6a98a},
  {x:1270,z:-104,dx:7,dz:-3,hide:0xa47553,face:0xe4cfaa},
  {x:1288,z:-119,dx:6,dz:5,hide:0x534e44,face:0xd9d3bb},
];
const totalParts=17;
/** Four grazing animals share one draw and only animate while the stockyard is in view. */
export function createStockyard(geo:THREE.BoxGeometry,material:THREE.Material) {
  const herd=new THREE.InstancedMesh(geo,material,STOCK.length*totalParts);
  herd.name='Three Elms stock pen';herd.castShadow=true;herd.receiveShadow=true;
  herd.boundingSphere=new THREE.Sphere(new THREE.Vector3((STOCK_PEN.west+STOCK_PEN.east)/2,1,-112),35);
  const o=new THREE.Object3D(),tint=new THREE.Color();
  let frame=-1,paint=true,alert=0;
  const update=(s:GameState,horn:boolean)=>{
    herd.visible=Math.abs(s.player.x-1276)<113 && Math.abs(s.player.z+112)<107;
    if(!herd.visible){frame=-1;alert=0;return;}
    const stamp=Math.floor(s.time*12);
    if(stamp===frame && !paint)return;
    frame=stamp;
    const near=Math.hypot(s.player.x-1275,s.player.z+112)<26;
    alert=horn && near?1:Math.max(0,alert-.03);
    let index=0;
    STOCK.forEach((cow,i)=>{
      const phase=(s.time+i*16)%84,forward=phase<42,travel=Math.min(1,Math.max(0,((phase%42)-20)/19));
      const t=travel*travel*(3-2*travel),along=forward?t:1-t,x=cow.x+cow.dx*along,z=cow.z+cow.dz*along;
      const turning=Math.min(1,Math.max(0,((phase%42)-39)/3));
      const yaw=-Math.atan2(cow.dz,cow.dx)+(forward?0:Math.PI)+Math.PI*turning,cs=Math.cos(yaw),sn=Math.sin(yaw);
      const walking=travel>0 && travel<1;
      const graze=walking?.18:Math.max(0,.55+.38*Math.sin(s.time*.72+i*2.9))*(1-alert);
      const stride=walking?Math.sin(s.time*3.6+i)*.37:0,ear=Math.sin(s.time*2+i)*.09;
      const part=(lx:number,ly:number,lz:number,w:number,h:number,d:number,color:number,roll=0)=>{
        o.position.set(x+lx*cs+lz*sn,ly,z-lx*sn+lz*cs);o.rotation.set(0,yaw,roll,'YXZ');o.scale.set(w,h,d);o.updateMatrix();herd.setMatrixAt(index,o.matrix);
        if(paint)herd.setColorAt(index,tint.setHex(color));index++;
      };
      part(0,1.18,0,2.15,.91,.85,cow.hide);part(-.74,1.36,0,.72,.73,.91,cow.hide);
      part(.89,1.47-graze*.27,0,.91,.62,.64,cow.hide,-.46-graze*.54);
      part(1.29,1.62-graze*.80,0,.73,.54,.53,cow.face,-graze*.42);
      part(1.57,1.49-graze*.83,0,.31,.31,.46,0x655248,-graze*.24);
      for(const side of [-1,1]){
        part(1.13,1.83-graze*.77,side*.34,.31,.13,.27,cow.hide,ear*side);
        part(1.46,1.72-graze*.82,side*.26,.085,.09,.06,0x332f2a);
        for(const end of [-1,1]){
          const gait=stride*side*end;
          part(end*.73+gait*.16,.5,side*.29,.24,.87,.24,cow.hide,gait);
          part(end*.73+gait*.44,.12,side*.29,.27,.18,.26,0x403e36);
        }
      }
    });
    paint=false;herd.instanceMatrix.needsUpdate=true;if(herd.instanceColor)herd.instanceColor.needsUpdate=true;
  };
  return {mesh:herd,update,dispose:()=>herd.dispose()};
}

export function countyPracticalLights(scene: THREE.Scene) {
  // Distant warm pools remain batched; the nearest fixtures also light actors and cast shadows.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [at,alpha] of [[0,.71],[.21,.43],[.58,.16],[1,0]])gradient.addColorStop(at,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const tex=new THREE.CanvasTexture(canvas),geo=new THREE.PlaneGeometry(1,1);
  const material=new THREE.MeshBasicMaterial({map:tex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.37,toneMapped:false});
  const lights: (readonly [number, number, number, number, number?])[]=[
    [779,-338,7,0xffc07a],[755,-304,6,0xffbf78],[852,-331,7,0xddd0a5],[1042,-502,8,0xd5c18d],
    [1217,-122,13,0xffb95c],[1189,-116,8,0xe3d4a1],[1262,-122,8,0xf6c879],
    [1517,-331,12,0xffb06b],[1539,-335,8,0xffda91],[1561,-331,10,0xf4ce87],[1524,-308,14,0xfac27d],
    [1538,-309,8,0xf3d299],[1572,-362,12,0xffc373],[1616,-343,10,0xffcd84],[1643,-335,12,0xf4c18a],
    [1609,-308,10,0xfbca73],[1425,-525,12,0xb5d6d4],[1442,-518,10,0xb6d0c4],
    [918,-323,15,0xffca78],[935,-329,8,0xc1d6c4],[1351,-83,14,0xf0d29d],[1373,-83,8,0xffb772],
    [1528,-408,13,0xeab374],[1548,-408,8,0xd8dec0],[1585,-408,14,0xb4d9ca],
    [1373,-731,8,0xe5b473],[1668,-508,8,0xb5cbc8],[745,-590,7,0xe3b67c],[922,-617,8,0xffcd82],
    ...[1530,1552,1575,1602,1640].map(x=>[x+1.9,-318,18,0xf7d597,4.85] as const),
  ];
  const mesh=new THREE.InstancedMesh(geo,material,lights.length),o=new THREE.Object3D();
  lights.forEach(([x,z,size,color],i)=>{o.position.set(x,.17,z);o.rotation.x=-Math.PI/2;o.scale.set(size*1.26,size,.98);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new THREE.Color(color));});
  mesh.computeBoundingSphere();mesh.renderOrder=1;
  registerPracticalLights(scene, mesh, lights.map(([x,z,size,color,height=3.4])=>({x,z,size,color,height,strength:.20})));
  return {mesh,dispose(){unregisterPracticalLights(scene,mesh);mesh.dispose();geo.dispose();material.dispose();tex.dispose();}};
}

export function foldFlock(geo:THREE.BoxGeometry,material:THREE.Material) {
  const flock=new THREE.InstancedMesh(geo,material,5*8),o=new THREE.Object3D(),tint=new THREE.Color();
  flock.boundingSphere=new THREE.Sphere(new THREE.Vector3(1677,1,69),17);
  flock.castShadow=flock.receiveShadow=true;
  let previous=-1,paint=true;
  return {mesh:flock,update(s:GameState){
    flock.visible=Math.abs(s.player.x-1677)<85 && Math.abs(s.player.z-69)<80;
    const frame=Math.floor(s.time*8);if(!flock.visible || frame===previous)return;
    previous=frame;
    let slot=0;
    for(let i=0;i<5;i++){
      const t=s.time*.062+i*2.4,x=1669+i*3.12+Math.sin(t)*1.25,z=65+(i%3)*3.6+Math.cos(t*.67)*1.20;
      const yaw=.34+Math.sin(i*2.1+t*.28)*1.60,cs=Math.cos(yaw),sn=Math.sin(yaw),graze=(1+Math.sin(t*3.66+i))*.21;
      const wool=[0xc9bda1,0xd8c7a6,0xbcb59c,0xd1c8aa,0xb8ab90][i];
      const part=(lx:number,y:number,lz:number,w:number,h:number,d:number,color:number)=>{
        o.position.set(x+lx*cs+lz*sn,y,z-lx*sn+lz*cs);o.rotation.set(0,yaw,0);o.scale.set(w,h,d);o.updateMatrix();
        flock.setMatrixAt(slot,o.matrix);if(paint)flock.setColorAt(slot,tint.setHex(color));slot++;
      };
      part(0,.72,0,1.31,.74,.71,wool);part(-.34,.79,0,.79,.68,.77,wool);
      part(.69,.92-graze,0,.45,.43,.39,0x534e40);part(.59,1.05-graze,0,.23,.10,.60,0x746a57);
      for(const end of [-1,1])for(const side of [-1,1])part(end*.40,.26,side*.21,.15,.50,.16,0x574f42);
    }
    paint=false;flock.instanceMatrix.needsUpdate=true;
  },dispose(){flock.dispose();}};
}

export function countyMachines(geo:THREE.BoxGeometry,material:THREE.Material) {
  const group=new THREE.Group(), carrier=new THREE.Group(), rotator=new THREE.InstancedMesh(geo,material,17);
  const pose=new THREE.Object3D(),tint=new THREE.Color();
  carrier.position.set(1196,7.6,-120);carrier.rotation.set(-.46,-.38,0);
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    for(const [slot,length,width,color] of [[0,1.07,.1,0x748783],[1,.92,.48,0xaab4a1]]){
      const r=slot?1.38:.55;
      pose.position.set(Math.cos(angle)*r,Math.sin(angle)*r,0);
      pose.rotation.set(0,slot?.18:0,angle+Number(slot)*.09);pose.scale.set(length,width,.13);
      pose.updateMatrix();rotator.setMatrixAt(i*2+slot,pose.matrix);rotator.setColorAt(i*2+slot,tint.setHex(color));
    }
  }
  pose.position.set(0,0,.05);pose.rotation.set(0,0,0);pose.scale.set(.43,.43,.5);pose.updateMatrix();
  rotator.setMatrixAt(16,pose.matrix);rotator.setColorAt(16,tint.setHex(0xb7694b));rotator.computeBoundingSphere();rotator.castShadow=true;
  carrier.add(rotator);group.add(carrier);
  const outfall=new THREE.InstancedMesh(geo,material,5);group.add(outfall);
  outfall.boundingSphere=new THREE.Sphere(new THREE.Vector3(1450,.2,-502),8);
  for(let i=0;i<5;i++)outfall.setColorAt(i,tint.setHex(i%2?0xb5c3a8:0x92b1a4));
  let clock=0,lastTime=-1,lastRipple=-1;
  return {group,update(s:GameState,wind:number){
    carrier.visible=Math.hypot(s.player.x-1196,s.player.z+120)<125;
    const elapsed=lastTime<0?0:Math.max(0,Math.min(.25,s.time-lastTime));lastTime=s.time;
    if(carrier.visible){clock+=elapsed*(.45+wind*2.4);rotator.rotation.z=clock;}
    outfall.visible=Math.hypot(s.player.x-1450,s.player.z+502)<104;
    const stamp=Math.floor(s.time*12);
    if(outfall.visible && stamp!==lastRipple){
      lastRipple=stamp;
      for(let i=0;i<5;i++){
        const f=(s.time*.39+i*.19)%1;
        pose.position.set(1450+Math.sin(i*2.3)*.49,.117,-508.5+f*8.4);
        pose.rotation.set(0,Math.sin(i)*.13,0);pose.scale.set(.26+Math.sin(f*Math.PI)*1.1,.022,.14);
        pose.updateMatrix();outfall.setMatrixAt(i,pose.matrix);
      }
      outfall.instanceMatrix.needsUpdate=true;
    }
  },dispose(){rotator.dispose();outfall.dispose();}};
}
