import * as THREE from 'three';
import { landNoise, type CountyPlant } from '../county-land';

type Species = CountyPlant['kind'];
const V = (x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const around = (a:number,r:number,y:number)=>V(Math.cos(a)*r,y,Math.sin(a)*r);
const tau = Math.PI*2;

// A spray carries its own twigs and leaf edges, including the holes between adjacent twigs.
// The three atlas cells are a broadleaf branch, a pine bough and a trailing willow spray.
function foliageAtlas(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d')!;
  for(let cell=0;cell<3;cell++){
    c.save();c.translate((cell%2)*256,Math.floor(cell/2)*256);
    const line=(x:number,y:number,ex:number,ey:number,width:number)=>{
      c.strokeStyle='#9d9678';c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();
    };
    const leaf=(x:number,y:number,angle:number,length:number,width:number,n:number)=>{
      c.save();c.translate(x,y);c.rotate(angle);c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(length*.36,-width,length,0);c.quadraticCurveTo(length*.56,width*.81,0,0);
      c.fillStyle=['#eeeece','#cfdaae','#dae5c4','#aab998','#e0e2aa','#bdcba1'][n%6];c.fill();c.restore();
    };
    line(128,242,124,15,3);
    const pairs=cell===1?14:10;
    for(let i=0;i<pairs;i++)for(const side of [-1,1]){
      const t=(i+.5)/pairs,cy=232-202*t+(side>0?5:0);
      const span=(cell===1?96*(1-t*.77):91*Math.sin(Math.PI*(t*.83+.08)))*(1+.09*Math.sin(i*4+side));
      const ex=127+side*span,ey=cy-27-12*(1-t);
      line(127,cy,ex,ey,cell===1?2.2:1.65);
      for(let j=0;j<(cell===1?12:7);j++){
        const f=(j+.24)/(cell===1?12:7),x=127+(ex-127)*f,y=cy+(ey-cy)*f;
        for(const fork of [-1,1]){
          const a=Math.atan2(ey-cy,ex-127)+fork*(.5+.36*f);
          leaf(x,y,a,cell===1?19:cell===2?29:23,cell===1?3.3:cell===2?4.7:11.3,i*13+j*3+(fork+1));
        }
      }
    }
    c.restore();
  }
  c.fillStyle='#fff';c.fillRect(300,300,128,128);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;return map;
}

// Each species has two shared meshes. Crown sprays occupy different planes around real forks.
function specimen(kind:Species,variant:number){
  const pos:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  const random=(i:number)=>landNoise(i+19,variant+5);
  const vertex=(p:THREE.Vector3,u:number,v:number,tint:THREE.Color)=>{
    pos.push(p.x,p.y,p.z);uv.push(u,v);colors.push(tint.r,tint.g,tint.b);
  };
  const stem=(a:THREE.Vector3,b:THREE.Vector3,r:number,tip:number)=>{
    const axis=b.clone().sub(a).normalize(),across=V(0,0,1).cross(axis).normalize(),other=axis.clone().cross(across);
    const base=pos.length/3;
    for(let k=0;k<6;k++){
      const angle=k*tau/6,radial=across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other,Math.sin(angle));
      const bark=new THREE.Color(k%3===0?0x746c55:0x5e594a);
      vertex(a.clone().addScaledVector(radial,r),.7,.3,bark);vertex(b.clone().addScaledVector(radial,tip),.7,.3,bark);
      const j=base+k*2,n=base+((k+1)%6)*2;indices.push(j,n,j+1,n,n+1,j+1);
    }
  };
  const pine=kind==='pine',willow=kind==='willow',apple=kind==='apple',hedge=kind==='hedge';
  const cell=pine?1:willow?2:0;
  function spray(root:THREE.Vector3,a:number,length:number,width:number,rise:number,droop:number,tint:number,light:number){
    const base=pos.length/3,side=around(a+Math.PI/2,width*.5,0),dir=around(a,length,0);
    const shade=new THREE.Color(tint).multiplyScalar(1.35),u=(cell%2)*.5,v=1-Math.floor(cell/2)*.5;
    for(let row=0;row<3;row++){
      const t=row*.5,center=root.clone().addScaledVector(dir,t);
      center.y+=rise*t-droop*t*t;
      for(let col=0;col<3;col++){
        const p=center.clone().addScaledVector(side,col-1);p.y-=Math.abs(col-1)*width*.12;
        vertex(p,u+.008+.242*col,v-.492+.242*row,shade.clone().multiplyScalar(light*(.83+.20*t)));
      }
    }
    for(const j of [0,1,3,4])indices.push(base+j,base+j+1,base+j+3,base+j+1,base+j+4,base+j+3);
  }
  const h=pine?9.4:willow?6.8:apple?4.2:hedge?1.75:7.3;
  const radius=pine?2.9:willow?3.65:apple?2.15:hedge?1.62:3.4;
  const palette=pine?[0x719376,0x91b18a]:willow?[0xa9bd89,0xc7cba0]:apple?[0x94ab60,0xb9b86b]:hedge?[0x879c66,0xa7ad75]:variant?[0xbb8a48,0xd3a761]:[0x90a569,0xbbab69];
  const fork=V(.12,h*(pine?.9:.36),-.13);
  stem(V(0,0,0),fork,hedge?.09:apple?.22:.34,pine?.07:hedge?.045:.17);
  const levels=pine?7:hedge?2:3;
  for(let level=0;level<levels;level++){
    const n=pine?8-level*.48:hedge?5:level===2?4:6;
    for(let i=0;i<Math.floor(n);i++){
      const k=level*11+i,a=i*tau/Math.floor(n)+level*2.39+random(k)*.89;
      const size=radius*(pine?1-level*.127:1-level*.24)*(.65+.49*random(k+77));
      const y=h*((pine?.26:hedge?.22:.40)+(pine?.105:.185)*level+(random(k+40)-.5)*(pine?.06:.18));
      const start=V(fork.x*.6,y*(pine?1:.72),fork.z*.6);
      const knot=around(a,size*(.29+.25*random(k+96)),y+(pine?.08:.8)*h*.16);
      knot.x+=level*.14*(variant?1:-1);
      if(!pine && !hedge && level===0)stem(fork,knot,.15,.069);
      else if(!pine && !hedge)stem(fork,start,.13,.08);
      stem(start,knot,pine?.075:hedge?.046:.095,.041);
      for(let j=-1;j<=1;j++){
        const angle=a+j*(.43+.49*random(k+j)),tip=knot.clone().add(around(angle,size*.46,pine?.16:hedge?.19:.52));
        stem(knot,tip,.045,.016);
        const len=size*(pine?.88:willow?.96:1.02),width=size*(pine?.53:willow?.65:.87);
        spray(knot,angle,len,width,pine?.45:willow?.87:len*.68,pine?.69:willow?2.55:len*.47,palette[(i+level)%2],.91+random(k+j)*.20);
        if(!pine)spray(tip,angle+.45+.58*random(k),len*.75,width*.86,willow?.12:len*.65,willow?2.05:len*.43,palette[(i+1)%2],1.09);
      }
    }
  }
  if(!pine){
    // Offset the leader and overlap short high sprays above individual scaffolds.
    const leader=V(radius*(variant?.15:-.18),h*.9,radius*.09);
    stem(fork,leader,hedge?.055:.12,.024);
    for(let i=0;i<8;i++){
      const a=i*2.39+random(i)*.8,r=radius*(.44+.30*random(i+14));
      const start=leader.clone().add(around(a,r*.16,-.45*random(i)));
      spray(start,a,r,r*(.8+.23*random(i+4)),r*.62,willow?r*.81:r*.34,palette[1],1.19);
    }
  }
  if(pine)spray(V(0,h*.86,0),1,.38,.72,1.48,.22,palette[1],1.1);
  if(apple)for(let i=0;i<22;i++){
    const a=i*2.399,r=(.64+.36*random(i))*radius,p=around(a,r,h*(.47+.30*random(i+12)));
    const base=pos.length/3,col=new THREE.Color(i%3?0xb85737:0xc48146),s=.105;
    for(const [dx,dy,dz] of [[0,s,0],[s,0,0],[0,0,s],[-s,0,0],[0,0,-s],[0,-s,0]])vertex(p.clone().add(V(dx,dy,dz)),.7,.3,col);
    for(let j=0;j<4;j++){const n=(j+1)%4;indices.push(base,base+1+n,base+1+j,base+5,base+1+j,base+1+n);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function countyGrove(plants:readonly CountyPlant[]){
  const map=foliageAtlas(),material=new THREE.MeshLambertMaterial({map,alphaTest:.32,vertexColors:true,side:THREE.DoubleSide});
  const group=new THREE.Group(),shapes=new Map<string,THREE.BufferGeometry>(),tiles=new Map<string,CountyPlant[]>();
  group.name='Bellwether tree crowns';
  for(const p of plants){
    const variant=Number(landNoise(p.x,p.z)>.52),model=p.kind+variant;
    if(!shapes.has(model))shapes.set(model,specimen(p.kind,variant));
    const tile=model+'/'+Math.floor(p.x/96)+'/'+Math.floor(p.z/96);
    const list=tiles.get(tile);if(list)list.push(p);else tiles.set(tile,[p]);
  }
  const transform=new THREE.Object3D(),meshes:THREE.InstancedMesh[]=[];
  for(const [key,list] of tiles){
    const mesh=new THREE.InstancedMesh(shapes.get(key.split('/')[0])!,material,list.length);
    list.forEach((p,i)=>{
      transform.position.set(p.x,0,p.z);transform.rotation.y=landNoise(p.z,p.x)*tau;
      transform.scale.set(p.size,p.size*(.92+.15*landNoise(p.z,31)),p.size);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    });
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);meshes.push(mesh);
  }
  return {group,dispose(){for(const m of meshes)m.dispose();for(const g of shapes.values())g.dispose();material.dispose();map.dispose();}};
}
