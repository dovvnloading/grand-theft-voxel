import * as THREE from 'three';
import { POOLS, poolBank, tidalEdge } from '../county-land';
import type { GameState } from '../core/types';

type Species='goose'|'heron'|'oystercatcher'|'deer';
interface Habitat { kind:Species; x:number; z:number; count:number; pool?:number }
const habitats:Habitat[]=[
  {kind:'goose',x:896,z:-54,count:6},{kind:'goose',x:1224,z:-679,count:5},
  {kind:'heron',x:1204,z:-671,count:2,pool:1},{kind:'heron',x:1689,z:-500,count:1},
  {kind:'oystercatcher',x:739,z:-590,count:8},{kind:'oystercatcher',x:738,z:-79,count:5},
  {kind:'deer',x:1551,z:-665,count:3},{kind:'deer',x:1088,z:-148,count:3},
  {kind:'deer',x:1167,z:17,count:2},{kind:'deer',x:913,z:-640,count:2},
];

/** Local habitat loops use the shift clock. Only nearby animals upload poses. */
export function countyWildlife(material:THREE.Material){
  const group=new THREE.Group(),shape=new THREE.SphereGeometry(.5,8,6);
  group.name='Bellwether wetland and field wildlife';
  const pose=new THREE.Object3D(),color=new THREE.Color();
  const colonies=habitats.map(h=>{
    const mesh=new THREE.InstancedMesh(shape,material,h.count*30);
    mesh.count=0;mesh.visible=false;mesh.castShadow=mesh.receiveShadow=true;
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(h.x,.8,h.z),43);group.add(mesh);
    return {h,mesh,frame:-1,paint:true,alert:0,previous:-1};
  });
  return {group,update(s:GameState,horn:boolean){
    const frame=Math.floor(s.time*10);
    for(const c of colonies){
      const {h,mesh}=c,range=Math.hypot(s.player.x-h.x,s.player.z-h.z);
      mesh.visible=range<83;
      if(!mesh.visible){c.previous=-1;continue;}
      if(frame===c.frame)continue;c.frame=frame;
      const dt=c.previous<0?0:Math.min(.4,Math.max(0,s.time-c.previous));c.previous=s.time;
      const target=range<13 || horn && range<45?1:0;
      c.alert+=(target-c.alert)*(1-Math.exp(-dt*(target?2:.55)));
      let slot=0;
      for(let i=0;i<h.count;i++){
        const t=s.time*.095+i*.83,phase=s.time*2.3+i*1.8;
        let x=h.x,z=h.z,yaw=0;
        if(h.kind==='goose'){
          // Swim in a loose file along an ellipse, with the breast facing the tangent.
          const course=s.time*.077+i*.44+.17*Math.sin(i*3.9),lane=2.6+(i%3)*.63;
          x+=Math.cos(course)*7.8+(i%2)*.83;z+=Math.sin(course)*lane+i*.22;
          yaw=Math.atan2(-Math.cos(course)*lane,-Math.sin(course)*7.8);
        }else if(h.kind==='oystercatcher'){
          z+=(i-h.count*.5)*2.1+Math.sin(t)*1.6;x=tidalEdge(z)+4+i%3+c.alert*1.4;
          yaw=Math.cos(t)>0?-1.13:1.26;
        }else if(h.kind==='heron'){
          if(h.pool!==undefined)[x,z]=poolBank(POOLS[h.pool],1.86+i*.55+Math.sin(t*.19)*.07,.90);
          yaw=-.95+i*1.6+Math.sin(t*.4)*.27;
        }else{
          x+=i*3.6+2.5*Math.sin(t*.49)+c.alert*1.7;z+=i%2*2.8+Math.sin(t*.67)*1.55;
          yaw=.58+i*.91+Math.sin(t*.31)*.82;
        }
        const cs=Math.cos(yaw),sn=Math.sin(yaw);
        function part(dx:number,y:number,dz:number,w:number,hgt:number,d:number,tint:number,tilt=0,turn=0){
          pose.position.set(x+dx*cs+dz*sn,y,z-dx*sn+dz*cs);
          pose.rotation.set(0,yaw+turn,tilt,'YXZ');pose.scale.set(w,hgt,d);pose.updateMatrix();
          mesh.setMatrixAt(slot,pose.matrix);if(c.paint)mesh.setColorAt(slot,color.setHex(tint));slot++;
        }
        if(h.kind==='deer'){
          const head=.40*c.alert+.27*(.5+.5*Math.sin(t*1.4));
          const coat=i%2?0xae7544:0x98643a;
          part(0,1.09,0,1.54,.77,.56,coat);part(-.53,1.16,0,.64,.69,.53,coat);
          part(-.82,1.18,0,.35,.35,.23,0xe4d4aa,-.48);
          for(const end of [-1,1])for(const side of [-1,1]){
            const step=Math.sin(phase+end*side)*.095;
            part(end*.46,.65,side*.19,.19,.61,.14,coat,step);
            part(end*.46+step,.24,side*.19,.10,.48,.095,0x604d37,-step);
          }
          part(.67,1.12+head*.48,0,.88,.35,.32,coat,-.59+head*1.75);
          part(.99,1.01+head,0,.52,.29,.25,coat,-.18);
          part(1.21,.96+head,0,.16,.17,.22,0x493e30);
          for(const side of [-1,1])part(.89,1.24+head,side*.12,.16,.33,.11,0xba8757,-.32,side*.55);
        }else if(h.kind==='goose'){
          const bob=.025*Math.sin(phase),neck=.05*Math.sin(t*2.7);
          part(-.08,.27+bob,0,1.12,.50,.63,0xb39a72);part(-.37,.43+bob,0,.88,.31,.56,0x675746);
          part(-.67,.34,0,.39,.14,.32,0x413f39,.17);
          for(const side of [-1,1])part(-.16,.42+bob,side*.23,.75,.18,.18,0x87775d);
          part(.39,.59+bob,0,.21,.83,.20,0x363f36,-.18+neck);
          part(.48,.99+bob,0,.34,.25,.23,0x343d35);part(.47,.94+bob,0,.18,.14,.25,0xe6dfc2);
          part(.68,.97+bob,0,.21,.085,.12,0x494b3d);
          for(const side of [-1,1])part(-.95,-.037,side*.49,1.0,.021,.08,0x9cb5a0,0,side*.33);
        }else{
          const tall=h.kind==='heron',scale=tall?1:.62;
          const bird=(dx:number,y:number,dz:number,w:number,hgt:number,d:number,tint:number,tilt=0)=>
            part(dx*scale,y*scale,dz*scale,w*scale,hgt*scale,d*scale,tint,tilt);
          const legs=tall?.68:.36,peck=Math.max(0,Math.sin(phase*.62))*(1-c.alert);
          for(const side of [-1,1])bird(side*.08,legs*.50,side*.10,.078,legs,.073,tall?0x776b43:0xb77553,.11*side);
          bird(-.05,legs+.17,0,.93,.43,.36,tall?0xb6b8a0:0xe7ddbd);
          bird(-.18,legs+.28,0,.77,.28,.37,tall?0x839397:0x383e3a);
          const hy=legs+(tall?.92:.48)-peck*(tall?.43:.26);
          bird(.30,(hy+legs+.14)/2,0,.16,hy-legs+.08,.16,tall?0xd4cbb0:0x3d413b,-.24-peck*.4);
          bird(.43,hy,0,.33,.22,.20,tall?0xd5d2bc:0x343d38);
          bird(.73,hy-.04,0,tall?.53:.38,.082,.091,tall?0xcb9f50:0xda743b,-.12-peck*.17);
        }
      }
      mesh.count=slot;mesh.instanceMatrix.needsUpdate=true;c.paint=false;
    }
  },dispose(){for(const c of colonies)c.mesh.dispose();shape.dispose();}};
}
