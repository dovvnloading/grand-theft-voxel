import * as THREE from 'three';
import { DRAINS, POOLS, FIELD_PARCELS, deepWater, landNoise, poolBank, tidalEdge } from '../county-land';
import { countySurface, COUNTY_BUILDINGS } from '../bellwether';
import { countyChannel, crossingAt } from '../regions/world';
import { countyYard } from '../county-places';

function sedge(){
  const p:number[]=[],rgb:number[]=[],indices:number[]=[];
  for(let i=0;i<19;i++){
    const a=i*2.4,l=.39+landNoise(i,51)*.67,w=.037+landNoise(i,18)*.045,r=.16+.58*landNoise(31,i);
    const dx=Math.cos(a),dz=Math.sin(a),k=p.length/3;
    for(const [dist,height,half,shade] of [[.07,0,w*.52,0x494928],[r*.48,l*.57,w,0x798438],[r,l*.83,0, i%4?0xb3ad60:0xc6a96a]]){
      const col=new THREE.Color(shade);
      for(const side of [-1,1]){p.push(dx*dist-dz*side*half,height,dz*dist+dx*side*half);rgb.push(col.r,col.g,col.b);}
    }
    indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function countyBanks(){
  const group=new THREE.Group(),stone=new THREE.IcosahedronGeometry(.5,0),grass=sedge();
  const lithic=new THREE.MeshLambertMaterial(),blades=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const tiles=new Map<string,{isGrass:boolean;poses:THREE.Matrix4[];colors:number[]}>();
  const o=new THREE.Object3D(),tint=new THREE.Color(),meshes:THREE.InstancedMesh[]=[];
  function deposit(x:number,z:number,isGrass:boolean,i:number,shortGrass=false){
    if(countyChannel(x,z) || crossingAt({x,z}) || countySurface({x,z})!=='field' || Math.abs(z+43)<1.6 && x>871 && x<893 || Math.abs(x-1211)<1.4 && z<-665 && z>-682)return;
    const key=[Math.floor(x/90),Math.floor(z/90),isGrass].join('/');
    let batch=tiles.get(key);if(!batch){batch={isGrass,poses:[],colors:[]};tiles.set(key,batch);}
    const v=landNoise(x,z),s=isGrass?.67+v*.76:.22+v*v*.98;
    o.scale.set(s*(isGrass?1:1.45),s*(shortGrass?.40:isGrass?1:.57),s*(.65+landNoise(i,31)*.50));
    o.rotation.set(isGrass?0:v*.38,v*6.28,isGrass?0:.19-v*.27);
    o.position.set(x,isGrass?-.07:s*.14-.08,z);o.updateMatrix();
    batch.poses.push(o.matrix.clone());batch.colors.push(isGrass?0xffffff:[0xaa9577,0x80795c,0x98967b,0x695b49][i%4]);
  }
  for(const q of POOLS)for(let i=0;i<115;i++){
    const a=i*2.399,s=landNoise(i,q.x),outer=i%5<2;
    const [x,z]=poolBank(q,a,outer?1.09+s*.20:.98+s*.13);
    if(outer && Math.sin(a*3+.4)>.28)continue;
    for(let j=0;j<2+i%3;j++)deposit(x+landNoise(i,j)*1.4,z+landNoise(j,i)*1.1,outer,i+j);
  }
  for(const line of DRAINS)for(let i=1;i<line.length;i+=2){
    const [x,z]=line[i],[ax,az]=line[i-1],len=Math.hypot(x-ax,z-az),side=i%3?1:-1;
    const dx=(z-az)/len*side,dz=(ax-x)/len*side;
    for(let j=0;j<6;j++){const r=3.7+landNoise(i,j)*4.1;deposit(x+dx*r+Math.cos(j),z+dz*r+Math.sin(j),j>2,i+j);}
  }
  for(let i=0;i<175;i++){
    const z=-789+i*5.1;if(Math.abs(z+320)<19)continue;
    for(let j=0;j<5;j++)deposit(tidalEdge(z)+(j<2?3.4:6.8)+landNoise(i,j)*2.6,z+landNoise(j,i)*2.4,j>=2,i+j);
  }
  for(const field of FIELD_PARCELS){
    if(field.use!=='pasture' && field.use!=='hay' && field.use!=='wood')continue;
    const [a,b,c,d]=field.sides;
    for(let i=0;i<24;i++){
      const u=landNoise(field.id,i+19),v=landNoise(i,field.id+81);
      const x=(1-v)*(a[0]+(b[0]-a[0])*u)+v*(d[0]+(c[0]-d[0])*u);
      const z=(1-v)*(a[1]+(b[1]-a[1])*u)+v*(d[1]+(c[1]-d[1])*u);
      if(x<tidalEdge(z)+10 || deepWater({x,z}) || countyYard({x,z}) ||
        COUNTY_BUILDINGS.some(h=>Math.abs(x-h.x)<h.width/2+5 && Math.abs(z-h.z)<h.depth/2+4))continue;
      for(let j=0;j<5;j++)deposit(x+landNoise(j,i+46)*3,z+landNoise(i,j+11)*2,true,i+j,true);
    }
  }
  for(const b of tiles.values()){
    const mesh=new THREE.InstancedMesh(b.isGrass?grass:stone,b.isGrass?blades:lithic,b.poses.length);
    b.poses.forEach((p,i)=>{mesh.setMatrixAt(i,p);if(!b.isGrass)mesh.setColorAt(i,tint.setHex(b.colors[i]));});
    mesh.receiveShadow=true;mesh.computeBoundingSphere();meshes.push(mesh);group.add(mesh);
  }
  return {group,dispose(){for(const m of meshes)m.dispose();grass.dispose();stone.dispose();lithic.dispose();blades.dispose();}};
}
