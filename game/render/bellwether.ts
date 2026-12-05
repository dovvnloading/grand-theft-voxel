import * as THREE from 'three';
import { COUNTY, COUNTY_EDGE, COUNTY_END, EAST_BANK, COUNTY_PLANTS, TRUCK_ID, COUNTY_BUILDINGS, COUNTY_ROADS, countySurface, countyOpen, type CountyBuilding } from '../bellwether';
import type { GameState, Vec2 } from '../core/types';
import { COUNTY_WORK } from '../county-businesses';
import type { Season } from '../climate';
import { dressCounty, dressHome, grangeHall, type CountyBox } from './county-frontages';
import { countyGrove } from './county-trees';
import type { CountyPlant } from '../county-land';
import { countyBanks } from './county-banks';
import { countyWildlife } from './county-wildlife';
import { countyGround } from './county-ground';
import { dressHinterland } from './county-hinterland';
import { dressCountyWorkyards } from './county-workyards';
import { dressCountyBridgeGrain, dressCountyStreetGrain } from './county-street-grain';
import { applyCountyWeather, countyBuildingMaterial, countyRoadGrain, countryGrain, RuralFinish as F } from './county-materials';
import type { CityUniforms } from './city-surfaces';
import { createStockyard, countyPracticalLights, countyMachines, foldFlock } from './county-stockyard';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

type Box = CountyBox;
type Round = (x:number,y:number,z:number,radius:number,height:number,topRatio:number,color:number)=>void;
const iron=0x58645e, pale=0xd8c9a0, timber=0x72553d;
function noise(x:number,z:number) { const a=Math.sin(x*12.9898+z*74.773)*43758.5453; return a-Math.floor(a); }
function barnRoof(box:Box,b:CountyBuilding) {
  const {x,z,width:w,depth:d,height:h}=b;
  const loft=h*.67, rise=h-loft;
  for(const side of [-1,1]) {
    if(side===-1) for(let i=0;i<7;i++) {
      const t=(i+.5)/7, width=(1-t*.89)*w;
      box(x,loft+rise*t,z,width,rise/7+.02,d,b.color);
    }
    const inner=w*.25,outer=w*.28, crest=loft+rise+.16, elbow=crest-rise*.32;
    const slope=(cx:number,cy:number,span:number,drop:number)=>box(x+side*cx,cy,z,Math.hypot(span,drop)+.16,.28,d+1,b.roof,0,-side*Math.atan2(drop,span),F.tin);
    slope(inner/2,(crest+elbow)/2,inner,crest-elbow); slope(inner+outer/2,(elbow+loft)/2,outer,elbow-loft);
  }
}
function building(box:Box,b:CountyBuilding,round:Round) {
  const {x,z,width:w,depth:d,height:h,color,roof,form}=b;
  if(form==='hall'){grangeHall(box,b);return;}
  if(form==='silo') {
    round(x,h/2,z,w*.49,h,1,color);
    for(let layer=1;layer<=7;layer++)round(x,h*layer/7,z,w*.504,.13,1,0x83918a);
    round(x,h+1.02,z,w*.53,2.1,.08,roof);round(x,h+2.18,z,w*.11,.3,1,0xb9c0ae);
    for(const side of [-1,1])box(x+w*.50,h*.5,z+side*.36,.10,h,.09,iron);
    for(let i=0;i<h/.54;i++)box(x+w*.51,i*.54+.2,z,.13,.07,.86,iron);
    return;
  }
  if(form==='glass'){
    box(x,.25,z,w,.5,d,0x9c9681);box(x,1.30,z,w,2.12,d,color,0,0,F.glass);
    for(const side of [-1,1]){
      box(x+side*w*.25,2.86,z,w*.56,.15,d+.45,roof,0,-side*.30,F.glass);
      for(let k=0;k<7;k++)box(x+side*w*.25,2.99,z-d/2+k*d/6,w*.56,.11,.11,0xc8ccac,0,-side*.30);
      box(x+side*w*.5,2.28,z,.14,.14,d+.34,iron);
      for(let k=0;k<7;k++)box(x+side*w*.5,1.34,z-d/2+k*d/6,.12,2.15,.12,pale);
    }
    box(x,3.49,z,.17,.16,d+.52,iron);return;
  }
  const wall=form==='barn'?h*.67:form==='home'?h*.75:h;
  box(x,.19,z,w+.55,.38,d+.5,0x807c6a);box(x,wall/2+.25,z,w,wall,d,color,0,0,form==='pump'||form==='store'?F.brick:F.board);
  if(form==='barn') {
    barnRoof(box,b);
    for(let i=1;i<Math.ceil(w/1.1);i++) box(x-w/2+i*1.1,wall*.52,z+d/2+.03,.1,wall*.94,.13,0x83452f);
    box(x,2.3,z+d/2+.12,w*.39,4.5,.23,0x63493b);
    for(const side of [-1,1]) {box(x+side*w*.18,2.3,z+d/2+.26,.22,4.5,.13,pale);box(x+side*w*.095,2.3,z+d/2+.28,.16,4.8,.12,pale,0,side*.45);}
    box(x,loftHeight(wall),z+d/2+.18,w*.42,.29,.22,pale);
    const lean=w*.32;box(x-w/2-lean/2,wall*.54,z-2,lean+.8,.33,d*.61,roof,0,.13);
    for(const side of [-1,1])box(x-w/2-lean+.1,wall*.24,z-2+side*d*.28,.35,wall*.49,.35,timber);
  } else if(form==='home') {
    const run=d/2+.65,rise=h*.39,eave=wall+.48,ridge=eave+rise;
    for(let i=0;i<7;i++)for(const end of [-1,1])box(x+end*(w/2-.10),eave-.18+(i+.5)*rise/7,z,.21,rise/7+.02,d*(1-(i+.8)/7),color,0,0,F.board);
    for(const side of [-1,1])box(x,(ridge+eave)/2,z+side*run/2,Math.hypot(run,rise)+.09,.24,w+1,roof,-Math.PI/2,-side*Math.atan2(rise,run),F.shingle);
    box(x,ridge+.07,z,w+1.06,.18,.34,roof);
    box(x+w*.26,ridge+.1,z-d*.19,.83,1.68,.98,0x986d59,0,0,F.brick);
    box(x+w*.26,ridge+.99,z-d*.19,1.02,.19,1.16,0x8c8378);
    box(x-w*.19,2.64,z+d/2+.8,w*.42,.27,2.1,roof);box(x-w*.31,1.25,z+d/2+1.5,.18,2.5,.18,pale);
    box(x-w*.1,.18,z+d/2+1.1,w*.48,.3,2.4,timber);
  } else {
    box(x,h+.3,z,w+.7,.48,d+.6,roof,0,0,F.tin);
    if(form==='store') {
      box(x,h+.72,z+d/2,w+.25,.88,.42,color);box(x,h+1.19,z+d/2,w+.5,.17,.7,pale);
      box(x,h+.77,z+d/2+.22,w*.60,.90,.2,0x56695c);
      for(const side of [-1,1])box(x+side*w*.27,h+.49,z+d/2+.36,.16,.83,.2,iron);
      box(x+w*.25,h+.69,z-d*.24,2.35,.5,1.42,0x7f8c81,0,0,F.tin);
      for(let j=0;j<4;j++)box(x+w*.25-.76+j*.50,h+.97,z-d*.24,.22,.055,1,0x485752);
      box(x,2.85,z+d/2+.75,w*.94,.32,1.8,0x516c60);
      for(const side of [-1,1])box(x+side*w*.43,1.35,z+d/2+1.45,.16,2.7,.16,iron);
    } else {box(x+w*.21,h+.78,z,2.1,.7,1.6,iron);}
  }
  if(form!=='barn') {
    box(x-.1,1.1,z+d/2+.055,1.15,2.15,.18,0x574d40);box(x+.15,1.63,z+d/2+.18,.66,.8,.12,0xd7b978);
    for(const side of [-1,1]) {
      const wx=x+side*w*.29, wz=z+d/2+.1;
      box(wx,1.75,wz,w*.22,1.34,.16,0xe0cfaa);box(wx,1.75,wz+.08,w*.195,1.13,.14,side===1?0x7c9b9c:0xc6975f);
      box(wx,1.75,wz+.17,.13,1.2,.09,0x6b6756);
      box(x+side*w*.5,2.04,z-.7,.2,1.1,d*.27,0x778c87);
    }
  }
}
const loftHeight=(wall:number)=>wall*.82;
export function createBellwether(scene:THREE.Scene, setReflectionMap:(map:THREE.Texture|null)=>void, climate?:CityUniforms) {
  const group=new THREE.Group();group.name='Bellwether County';scene.add(group);
  const geo=new THREE.BoxGeometry(1,1,1), mat=new THREE.MeshStandardMaterial({roughness:.87});
  const grain=countryGrain(),builtMaterial=countyBuildingMaterial(grain,climate);
  const drumMaterial=new THREE.MeshStandardMaterial({roughness:.87});
  applyCountyWeather(drumMaterial,climate,'plain');
  const signMat:THREE.Material[]=[],textures:THREE.Texture[]=[],extraGeo:THREE.BufferGeometry[]=[];
  const pens=new Map<string,{matrices:THREE.Matrix4[];colors:number[];finishes:number[];castsShadow:boolean}>();
  const drums=new Map<string,{ratio:number;matrices:THREE.Matrix4[];colors:number[]}>();
  const o=new THREE.Object3D();
  let section='entry';
  const batchBox=(part:Parameters<Box>,surface=false)=>{
    const [x,y,z,w,h,d,c,yaw=0,roll=0,finish=0]=part;
    // Flush repairs and residue receive the world's shadows but contribute no
    // useful silhouette to the shadow map. Larger surface cells bound the
    // extra draw calls while upright structures retain their 96 m culling.
    const cell=surface?288:96;
    const k=section+(surface?'-surface':'')+':'+Math.floor(x/cell)+':'+Math.floor(z/cell);
    let pen=pens.get(k);if(!pen){pen={matrices:[],colors:[],finishes:[],castsShadow:section==='county'&&!surface};pens.set(k,pen);}
    o.position.set(x,y,z);o.rotation.set(0,yaw,roll,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
    pen.matrices.push(o.matrix.clone());pen.colors.push(c);pen.finishes.push(finish);
  };
  const box:Box=(...part)=>batchBox(part);
  const streetBox:Box=(...part)=>batchBox(part,part[4]<=.03&&part[1]+part[4]/2<=.26&&!(part[8]??0));
  const round:Round=(x,y,z,r,h,ratio,color)=>{
    const key=[Math.floor(x/96),Math.floor(z/96),ratio].join('/');
    let batch=drums.get(key);if(!batch){batch={ratio,matrices:[],colors:[]};drums.set(key,batch);}
    o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.set(r,h,r);o.updateMatrix();
    batch.matrices.push(o.matrix.clone());batch.colors.push(color);
  };
  const sign=(title:string,sub:string,x:number,y:number,z:number,width:number,bg='#28463e')=>{
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=188;
    const ctx=canvas.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,640,188);ctx.strokeStyle='#e0d7b9';ctx.lineWidth=5;ctx.strokeRect(7,7,626,174);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff2c9';ctx.font='bold 61px Arial';ctx.fillText(title,320,75,600);
    ctx.font='bold 31px Arial';ctx.fillStyle='#dbd4bc';ctx.fillText(sub,320,136,597);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;textures.push(tex);
    const m=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});signMat.push(m);
    const g=new THREE.PlaneGeometry(width,width*188/640);extraGeo.push(g);const face=new THREE.Mesh(g,m);
    face.position.set(x,y,z);face.rotation.x=-1.04;group.add(face);return face;
  };
  function shelter(p:Vec2,name:string) {
    box(p.x,.1,p.z-2,7,.22,3.2,0xb8b6a1);
    for(const x of [-2.8,2.8])box(p.x+x,1.62,p.z-3,.17,3.24,.18,iron);
    box(p.x,3.32,p.z-2,7.2,.28,3.2,0x556f60);box(p.x,.6,p.z-2.7,4.5,.19,.68,timber);
    sign('COUNTY COACH',name,p.x,3.64,p.z-.42,5.8);
  }
  shelter(COUNTY.switchyard,'SWITCHYARD');shelter(COUNTY.municipal,'MUNICIPAL CORE');
  sign('COUNTY 8  →','LATCHFORD',588,3.7,-331.5,7.5);box(588,1.7,-331.5,.32,3.4,.32,iron);
  const gate=new THREE.Group();const gateBase=new THREE.MeshStandardMaterial({color:0xc4aa78});signMat.push(gateBase);
  const arm=new THREE.Mesh(geo,gateBase);arm.scale.set(.47,.48,17);arm.position.set(610.2,1.08,-320);gate.add(arm);
  for(let i=-7;i<=7;i+=2){const m=new THREE.Mesh(geo,mat);m.scale.set(.5,.51,.83);m.position.set(610.2,1.08,-320+i);gate.add(m);}
  group.add(gate);
  const closed=sign('COUNTY PASS','ROAD CLOSED',606.5,2.55,-327.5,4.8,'#713e30');
  section='county';
  // Distant land behind the curved shoreline is visible from the locked bridge.
  const inland=EAST_BANK+26,far=COUNTY_END+90;
  box((inland+far)/2,-.75,-326,far-inland,1.0,1048,0x6b7955);
  for(let x=613;x<724;x+=8) {
    box(x+4,-.15,-320,8.04,.38,19.6,0x747775);
    for(const side of [-1,1]){
      box(x+4,.09,-320+side*8.3,8.05,.28,2.2,0xada99b);
      box(x+4,1.05,-320+side*9.3,8.05,.18,.2,iron);
      box(x,.62,-320+side*9.3,.22,1.2,.22,iron);
    }
    if((x-613)%24===0){box(x,-1.8,-320,1.2,3.2,17,0x727c71);box(x,.09,-320,.2,.09,14,0x514f46);}
  }
  const meshes:THREE.InstancedMesh[]=[];
  function flush() {
    for(const [name,pen] of pens) {
      const shape=geo.clone();shape.setAttribute('ruralFinish',new THREE.InstancedBufferAttribute(new Float32Array(pen.finishes),1));extraGeo.push(shape);
      const mesh=new THREE.InstancedMesh(shape,builtMaterial,pen.colors.length);mesh.name='bellwether:'+name;
      const color=new THREE.Color();
      pen.matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(pen.colors[i]));});
      mesh.castShadow=pen.castsShadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);meshes.push(mesh);
    }
    for(const batch of drums.values()){
      const shape=new THREE.CylinderGeometry(batch.ratio,1,1,16);extraGeo.push(shape);
      const mesh=new THREE.InstancedMesh(shape,drumMaterial,batch.colors.length),tint=new THREE.Color();
      batch.matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(batch.colors[i]));});
      mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);meshes.push(mesh);
    }
    drums.clear();
    pens.clear();
  }
  group.userData.bridgeGrain = dressCountyBridgeGrain(streetBox);
  flush();
  const buyer=createCharacterMesh(0x746657,'civilian');
  buyer.position.set(COUNTY.buyer.x+.9,0,COUNTY.buyer.z-.6);group.add(buyer);
  const buyersList=sign('PRIORITY HAUL','M. VENN  •  FREIGHT DESK',350,2.2,-333,4.5);
  function buildRural() {
    const ground=countyGround(climate);group.add(ground.mesh);setReflectionMap(ground.reflectance);
    const plantings:CountyPlant[]=[...COUNTY_PLANTS];
    const tree=(x:number,z:number,size:number)=>plantings.push({x,z,size,kind:'oak'});
    for(let i=0;i<7;i++)plantings.push({x:1322+i*5,z:-370+i*1.8,size:.78,kind:'apple'});
    const clear=(x:number,z:number,margin=5)=>countySurface({x,z})==='field' && COUNTY_BUILDINGS.every(b=>Math.abs(b.x-x)>b.width/2+margin || Math.abs(b.z-z)>b.depth/2+margin);
    // Mitered edges meet at bends. Shoulders and pavement each form a single continuous strip.
    const gravelTrack=countyRoadGrain(true,true),gravelLanes=countyRoadGrain(true,false),asphalt=countyRoadGrain(false,false);
    textures.push(gravelTrack,gravelLanes,asphalt);
    const roadMaterials=new Map<number,THREE.MeshStandardMaterial>();
    const laneUses=new Map<string,number>();
    for(const r of COUNTY_ROADS)for(const p of r.nodes){
      const key=p.x+','+p.z;laneUses.set(key,(laneUses.get(key)??0)+1);
    }
    const ribbon=(points:Vec2[],width:number,y:number,color:number,tread?:THREE.Texture)=>{
      const vertices:number[]=[],indices:number[]=[],colors:number[]=[];
      const gravel=tread===gravelTrack || tread===gravelLanes,last=points.at(-1)!;
      const fades=gravel && laneUses.get(last.x+','+last.z)===1;
      let nodes=points;
      if(fades){
        const a=points.at(-2)!,dx=a.x-last.x,dz=a.z-last.z;
        const t=Math.min(.67,5.5/Math.hypot(dx,dz));
        nodes=[...points.slice(0,-1),{x:last.x+dx*t,z:last.z+dz*t},last];
      }
      const uv:number[]=[];let along=0;
      const normal=(a:Vec2,b:Vec2)=>{const d=Math.hypot(b.x-a.x,b.z-a.z);return [(b.z-a.z)/d,(a.x-b.x)/d];};
      nodes.forEach((p,i)=>{
        const before=normal(nodes[Math.max(0,i-1)],nodes[Math.max(1,i)]),after=normal(nodes[Math.min(i,nodes.length-2)],nodes[Math.min(i+1,nodes.length-1)]);
        const nx=before[0]+after[0],nz=before[1]+after[1],extent=width*.5/(nx*after[0]+nz*after[1]);
        vertices.push(p.x-nx*extent,y,p.z-nz*extent,p.x+nx*extent,y,p.z+nz*extent);
        if(gravel){const alpha=fades && i===nodes.length-1?0:1;colors.push(1,1,1,alpha,1,1,1,alpha);}
        if(tread){
          if(i)along+=Math.hypot(p.x-nodes[i-1].x,p.z-nodes[i-1].z);
          uv.push(0,along/32,1,along/32);
        }else uv.push((p.x-nx*extent)/7.8,(p.z-nz*extent)/7.8,(p.x+nx*extent)/7.8,(p.z+nz*extent)/7.8);
        if(i){const a=i*2;indices.push(a-2,a,a-1,a-1,a,a+1);}
      });
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      if(gravel)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();extraGeo.push(g);
      const key=color+((tread===gravelTrack?1:0)*0x1000000);
      let material=roadMaterials.get(key);
      if(!material){
        material=new THREE.MeshStandardMaterial({color:new THREE.Color(color).multiplyScalar(1.12),map:tread??grain,
          roughness:.94,side:THREE.DoubleSide,vertexColors:gravel,transparent:gravel,depthWrite:!gravel});
        applyCountyWeather(material,climate,tread===gravelTrack?'track':gravel?'gravel':tread===asphalt?'asphalt':'plain');
        material.forceSinglePass=true;roadMaterials.set(key,material);signMat.push(material);
      }
      const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);
    };
    const roadColor=0x5d6059;
    for(const r of COUNTY_ROADS) {
      const nodes=r.nodes.filter(p=>p.x>=COUNTY_EDGE),gravel=r.surface==='gravel';
      const y=r.name==='County 8'?.092:r.name==='Square'?.087:gravel?.075:.082;
      if(!gravel)ribbon(nodes,r.width+2.05,.039,0x98917b);
      ribbon(nodes,r.width,y,gravel?0xa19170:roadColor,gravel?(r.width<6.5?gravelTrack:gravelLanes):asphalt);
      for(let i=1;i<nodes.length;i++){
        let a=nodes[i-1];const b=nodes[i];if(b.x<=COUNTY_EDGE&&a.x<=COUNTY_EDGE)continue;
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
        if(r.name==='County 8'){
          for(let j=4;j<len;j+=12) {const f=j/len;box(a.x+dx*f,.112,a.z+dz*f,.17,.025,3.65,0xceaf68,yaw);}
          for(const side of [-1,1])box(x+dz/len*(r.width/2-.46)*side,.107,z-dx/len*(r.width/2-.46)*side,.14,.016,len,0xcfc7a6,yaw);
        }
        if(a.x>EAST_BANK && len>22){
          const side=i%2===0?1:-1, nx=dz/len*side,nz=-dx/len*side, offset=r.width/2+2.7;
          box(x+nx*offset,.64,z+nz*offset,.22,1.23,.22,0xcbc9a9);box(x+nx*offset,1.05,z+nz*offset,.25,.22,.25,0xdba95b);
          if(r.name==='County 8' && x>900 && x<1490) {
            const tx=x+nx*(offset+3.5),tz=z+nz*(offset+3.5);
            box(tx,3.2,tz,.45,6.4,.45,timber);box(tx,6.15,tz,2.6,.26,.28,timber);
            for(let k=0;k<3;k++)box(tx-1+k,6.45,tz,.2,.35,.2,0xaab5a5);
          }
        }
      }

    }
    for(const b of COUNTY_BUILDINGS) {
      const faceRoad:Box=(x,y,z,w,h,d,color,yaw=0,roll=0,finish)=>box(2*b.x-x,y,2*b.z-z,w,h,d,color,Math.PI+yaw,roll,finish);
      building(b.form==='home'&&b.z>-320?faceRoad:box,b,round);
      if(b.form==='home'){
        dressHome(box,b,COUNTY_BUILDINGS.indexOf(b));
        const side=b.z<-320?1:-1;
        box(b.x+2,-.015,b.z+side*(b.depth/2+3),3.3,.16,6,0x9d9b85);
        box(b.x-3,.7,b.z+side*(b.depth/2+5),.14,1.4,.14,timber);box(b.x-3,1.36,b.z+side*(b.depth/2+5),.5,.42,.75,0x657876);
        tree(b.x+b.width/2+2.7,b.z+2,.95);
      }
    }
    box(1541,.025,-332.1,77,.085,3.1,0xb3a78c);
    box(1539,.03,-336.2,7,.11,6.8,0xb8ae96);
    for(const x of [1529,1548,1569]){box(x,.65,-333.3,.32,1.3,.32,timber);box(x,.57,-333.3,2.25,.18,.66,timber);}
    for(let i=0;i<4;i++){box(1447.5+i*.9,1.4,-509,.99,.67,.7,iron);box(1450.5,1.05,-509,.68,1.3,.7,iron);}
    for(const [x,z] of [[994,-303],[1000,-301],[1009,-302],[1077,-335],[1084,-333],[1277,-379],[1284,-378],[1386,-510],[1393,-512],[1172,-121],[1178,-122],[1190,-92]]) if(clear(x,z,5))tree(x,z,1.08+noise(x,z)*.4);
    for(const [p,label] of [[COUNTY.privateScale,'BUYER SCALE'],[COUNTY.publicScale,'COUNTY SCALE'],[COUNTY.unload,'RECEIVING']] as const){
      box(p.x,.13,p.z,10.2,.23,5.8,0x787e78);
      for(const offset of [-4.4,4.4])box(p.x+offset,.26,p.z,.28,.04,5.7,0xf0c171);
      sign(label,'STOP ON DECK',p.x,1.96,p.z+4.9,5,'#634d39');
    }
    shelter(COUNTY.latchford,'LATCHFORD SQUARE');
    sign('HERON ACRES','HOMES FROM $54,900',754,3.1,-309,8,'#6c593e');
    sign('THREE ELMS','DELIVERIES  /  WEST GATE',1184,2,-150,7,'#744437');
    sign('NORTH DRAIN','PUBLIC WEIGHTS',1406,2.1,-535,6.5);
    for(const p of [COUNTY.nell,COUNTY.buyer]){box(p.x+2,1.15,p.z,1.1,2.3,.32,0x6b634c);box(p.x+2,1.5,p.z+.2,.8,.65,.06,0xd9cba6);}
    for(const [x,z,sub] of [[980,-281,'MILL ROAD'],[1436,-318,'LATCHFORD']] as const)sign('8  →',sub,x,2.9,z,4.5);
    for(let i=0;i<20;i++){const x=1027+i*6,z=-323+i*.7;if(clear(x,z,3)){box(x,.8,z,.23,1.6,.23,timber);box(x+2.8,.76,z,5.8,.14,.15,0x9c9274);}}
    for(let i=0;i<26;i++){const x=1308+i*5,z=-474+Math.sin(i*.23)*7; if(clear(x,z,3))tree(x,z,.65+noise(x,z)*.6);}
    // Small working details at both ends of the scales and the barn forecourt.
    for(let i=0;i<7;i++){box(1210+i*1.8,.58,-98,1.6,1.12,1.2,0xb2975d);box(1210+i*1.8,.65,-98,.08,1.15,1.23,timber);}
    for(const x of [1530,1552,1575,1602,1640]) {box(x,2.6,-318,.24,5.2,.24,iron);box(x+1.05,5.1,-318,2.1,.22,.24,iron);box(x+1.9,4.97,-318,.69,.2,.8,0xf7d597);}
    dressCounty(box,sign);dressHinterland(box);dressCountyWorkyards(box,round,sign);
    group.userData.streetGrain = dressCountyStreetGrain(streetBox);
    const grove=countyGrove(plantings);group.add(grove.group);
    flush();
    const nell=createCharacterMesh(0xa47b4b,'civilian');nell.position.set(COUNTY.nell.x+.9,0,COUNTY.nell.z-.6);group.add(nell);
    const rosa=createCharacterMesh(0x647d96,'worker');group.add(rosa);
    const covers=new THREE.Group();group.add(covers);
    const canvasCover=new THREE.MeshStandardMaterial({color:0x56776a,roughness:1}),rope=new THREE.MeshStandardMaterial({color:0xaa9975,roughness:1});
    signMat.push(canvasCover,rope);
    // Pull the waxed sheet over the fruit on wet days and through winter.
    for(const [x,y,z,w,h,d] of [[923.8,1.18,-620.3,5.42,.19,1.57],[910.8,1.08,-625.4,3.24,.21,2.85]]){
      const cloth=new THREE.Mesh(geo,canvasCover);cloth.scale.set(w,h,d);cloth.position.set(x,y,z);cloth.rotation.z=.014;covers.add(cloth);
      for(const side of [-1,1]){const tie=new THREE.Mesh(geo,rope);tie.scale.set(.061,h+.05,d+.03);tie.position.set(x+side*w*.36,y+.022,z);covers.add(tie);}
    }
    const cargo=new THREE.Group();group.add(cargo);
    const loadMaterial=new THREE.MeshStandardMaterial({color:0x987740,roughness:1}),bands=new THREE.MeshStandardMaterial({color:0x495b49});signMat.push(loadMaterial,bands);
    for(let i=0;i<5;i++){
      const strap=i>2, m=new THREE.Mesh(geo,strap?bands:loadMaterial);
      m.scale.set(strap?1.85:1.78,strap?.54:.51,strap?.09:.84);m.position.set(0,1.38,strap?.21+(i-3)*1.42:-.18+i*.84);
      m.castShadow=true;cargo.add(m);
    }
    const herd=createStockyard(geo,mat),flock=foldFlock(geo,mat),practicals=countyPracticalLights(scene),machines=countyMachines(geo,mat);
    const wildlife=countyWildlife(mat),banks=countyBanks();
    group.add(herd.mesh,flock.mesh,practicals.mesh,machines.group,wildlife.group,banks.group);
    const pathSigns=[sign('FLOOD PATH','PUBLIC WAY  •  1931',767,1.94,-356.6,4.8,'#49697c'),
      sign('HIGH WATER','OCTOBER 1989',800,1.83,-367.5,4.3,'#49697c'),sign('MINUTE 14','FILED  /  PUBLIC EASEMENT',1577,1.96,-363.2,3.5,'#49697c')];
    const posted=sign('18,060 LB','PUBLIC WEIGHTS POSTED',1604.8,2.18,-342.8,4.4,'#725138');
    return {
      update(s:GameState,horn:boolean,wind:number,season:Season){
        ground.clock.value=s.time;machines.update(s,wind);grove.update(s.time,wind,season);
        covers.visible=(s.county.sheltering || season==='winter') && Math.hypot(s.player.x-917,s.player.z+620)<100;
        const waiting=s.county.connection==='caught'?{x:1544.6,z:-335.6}:s.county.connection==='missed'?{x:1032,z:-498}:COUNTY_WORK.millStop;
        rosa.position.set(waiting.x,0,waiting.z+.8);
        rosa.visible=!(s.county.work?.kind==='lift' && s.county.work.phase==='deliver') && Math.hypot(s.player.x-waiting.x,s.player.z-waiting.z)<90;
        if(rosa.visible)poseCharacter(rosa,s.time*.62,.08);
        // Authoritative animal actors now own these habitats, including their
        // injuries and deaths. Keep the old art only for legacy scene fixtures.
        if(s.animals){herd.mesh.visible=false;flock.mesh.visible=false;wildlife.group.visible=false;}
        else{herd.update(s,horn);flock.update(s);wildlife.update(s,horn);}
        for(const board of pathSigns)board.visible=s.county.survey==='filed';
        // Mission visibility stays here; placeCargo rides it on the truck's drawn chassis (#103).
        // Detach first, so replacing or disposing the truck model never takes the load with it.
        if(cargo.parent!==group)group.add(cargo);
        cargo.visible=s.vehicles.some(v=>v.id===TRUCK_ID) && ['collect','private','public','unload'].includes(s.county.stage);
        posted.visible=s.county.stage==='growers';
        nell.visible=Math.hypot(s.player.x-nell.position.x,s.player.z-nell.position.z)<110;
        if(nell.visible)poseCharacter(nell,s.time*.7,.07);
      },
      /** Carry the load on the truck's sprung chassis so it shares the interpolated, suspended pose. */
      placeCargo(truck:THREE.Object3D|undefined){
        const chassis=truck?.getObjectByName('sprung-chassis');
        if(!cargo.visible||!chassis){if(cargo.parent!==group)group.add(cargo);cargo.visible=false;return;}
        if(cargo.parent!==chassis){chassis.add(cargo);cargo.position.set(0,0,0);cargo.rotation.set(0,0,0);}
      },
      dispose(){cargo.removeFromParent();setReflectionMap(null);wildlife.dispose();banks.dispose();grove.dispose();ground.dispose();machines.dispose();herd.dispose();flock.dispose();practicals.dispose();disposeModel(nell);disposeModel(rosa);}
    };
  }
  let rural:ReturnType<typeof buildRural>|undefined;
  return {
    update(s:GameState,horn=false,wind=.3,season:Season='autumn'){
      const open=countyOpen(s);
      gate.visible=closed.visible=!open;
      buyer.visible=open && Math.hypot(s.player.x-buyer.position.x,s.player.z-buyer.position.z)<90;
      if(buyer.visible)poseCharacter(buyer,s.time*.65,.06);
      buyersList.visible=s.county.stage==='buyer';
      if(open && s.player.x>COUNTY_EDGE-95)rural??=buildRural();
      rural?.update(s,horn,wind,season);
    },
    /** Seat the county load on the truck's drawn chassis once the rural scene exists (#103). */
    placeCargo(truck:THREE.Object3D|undefined){rural?.placeCargo(truck);},
    dispose(){rural?.dispose();disposeModel(buyer);scene.remove(group);for(const m of meshes)m.dispose();geo.dispose();mat.dispose();drumMaterial.dispose();builtMaterial.dispose();grain.dispose();extraGeo.forEach(g=>g.dispose());signMat.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  };
}

