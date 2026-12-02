import * as THREE from 'three';
import { COUNTY, COUNTY_EDGE, COUNTY_END, EAST_BANK, TRUCK_ID, COUNTY_BUILDINGS, COUNTY_ROADS, countySurface, countyOpen, type CountyBuilding } from '../bellwether';
import type { GameState, Vec2 } from '../core/types';
import { countyYard } from '../county-places';
import { dressCounty, dressHome, grangeHall } from './county-frontages';
import { createStockyard, countyPracticalLights, countyMachines } from './county-stockyard';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

type Box = (x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number,roll?:number)=>void;
const green=0x566450, iron=0x58645e, pale=0xd8c9a0, timber=0x72553d;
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
    const slope=(cx:number,cy:number,span:number,drop:number)=>box(x+side*cx,cy,z,Math.hypot(span,drop)+.16,.28,d+1,b.roof,0,-side*Math.atan2(drop,span));
    slope(inner/2,(crest+elbow)/2,inner,crest-elbow); slope(inner+outer/2,(elbow+loft)/2,outer,elbow-loft);
  }
}
function building(box:Box,b:CountyBuilding) {
  const {x,z,width:w,depth:d,height:h,color,roof,form}=b;
  if(form==='hall'){grangeHall(box,b);return;}
  if(form==='silo') {
    for(let layer=0;layer<8;layer++){
      const wide=w*(layer===7?.87:1);
      box(x,h*(layer+.5)/8,z,wide,h/8,wide*.76,color);
      box(x,h*(layer+.5)/8,z,wide*.76,h/8,wide,color);
      box(x,h*(layer+1)/8,z,wide*1.02,.13,wide*.79,iron);
    }
    for(let i=0;i<4;i++) box(x,h+i*.42,z,w*(1-i*.2),.5,w*(1-i*.2),roof);
    box(x+w*.48,h*.49,z,.24,h*.95,.48,iron);return;
  }
  const wall=form==='barn'?h*.67:form==='home'?h*.75:h;
  box(x,.19,z,w+.55,.38,d+.5,0x807c6a);box(x,wall/2+.25,z,w,wall,d,color);
  if(form==='barn') {
    barnRoof(box,b);
    for(let i=1;i<Math.ceil(w/1.1);i++) box(x-w/2+i*1.1,wall*.52,z+d/2+.03,.1,wall*.94,.13,0x83452f);
    box(x,2.3,z+d/2+.12,w*.39,4.5,.23,0x63493b);
    for(const side of [-1,1]) {box(x+side*w*.18,2.3,z+d/2+.26,.22,4.5,.13,pale);box(x+side*w*.095,2.3,z+d/2+.28,.16,4.8,.12,pale,0,side*.45);}
    box(x,loftHeight(wall),z+d/2+.18,w*.42,.29,.22,pale);
    const lean=w*.32;box(x-w/2-lean/2,wall*.54,z-2,lean+.8,.33,d*.61,roof,0,.13);
    for(const side of [-1,1])box(x-w/2-lean+.1,wall*.24,z-2+side*d*.28,.35,wall*.49,.35,timber);
  } else if(form==='home') {
    for(let i=0;i<5;i++) box(x,wall+.27+(i+.5)*h*.25/5,z,w+.9,h*.25/5+.04,(d+1.3)*(1-i*.195),roof);
    box(x+w*.26,h+.22,z-d*.19,.8,1.3,1,0x986d59);
    box(x-w*.19,2.64,z+d/2+.8,w*.42,.27,2.1,roof);box(x-w*.31,1.25,z+d/2+1.5,.18,2.5,.18,pale);
    box(x-w*.1,.18,z+d/2+1.1,w*.48,.3,2.4,timber);
  } else {
    box(x,h+.3,z,w+.7,.48,d+.6,roof);
    if(form==='store') {
      box(x,h+.72,z+d/2,w+.25,.88,.42,color);box(x,h+1.19,z+d/2,w+.5,.17,.7,pale);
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
export function createBellwether(scene:THREE.Scene) {
  const group=new THREE.Group();group.name='Bellwether County';scene.add(group);
  const geo=new THREE.BoxGeometry(1,1,1), mat=new THREE.MeshStandardMaterial({roughness:.87});
  const signMat:THREE.Material[]=[],textures:THREE.Texture[]=[],extraGeo:THREE.BufferGeometry[]=[];
  const pens=new Map<string,{matrices:THREE.Matrix4[];colors:number[]}>();
  const o=new THREE.Object3D();
  let section='entry';
  const box:Box=(x,y,z,w,h,d,c,yaw=0,roll=0)=>{
    const k=section+':'+Math.floor(x/96)+':'+Math.floor(z/96);
    let pen=pens.get(k);if(!pen){pen={matrices:[],colors:[]};pens.set(k,pen);}
    o.position.set(x,y,z);o.rotation.set(0,yaw,roll,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
    pen.matrices.push(o.matrix.clone());pen.colors.push(c);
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
  // A continuous low bank leaves the existing animated estuary visible under the deck.
  for(let x=EAST_BANK;x<COUNTY_END+90;x+=80) for(let z=-822;z<170;z+=80)
    box(x+40,-.63,z+40,80.1,1.04,80.1,0x6b7955);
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
      const mesh=new THREE.InstancedMesh(geo,mat,pen.colors.length);mesh.name='bellwether:'+name;
      const color=new THREE.Color();
      pen.matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(pen.colors[i]));});
      mesh.castShadow=name.startsWith('county');mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);meshes.push(mesh);
    }
    pens.clear();
  }
  flush();
  const buyer=createCharacterMesh(0x746657,'civilian');
  buyer.position.set(COUNTY.buyer.x+.9,0,COUNTY.buyer.z-.6);group.add(buyer);
  const buyersList=sign('PRIORITY HAUL','M. VENN  •  FREIGHT DESK',350,2.2,-333,4.5);
  function buildRural() {
    const tree=(x:number,z:number,scale:number)=>{
      const n=noise(x,z);box(x,2.05*scale,z,.74*scale,4.1*scale,.85*scale,timber);
      const colors=[0x7a7046,0x8b793e,0x617449,0xad8041,0x746c3e];
      for(let j=0;j<3;j++)box(x+(j-1)*1.04*scale,(4.9+Math.sin(j)*1.15)*scale,z+(j%2-.5)*scale,(3.3-j*.2)*scale,(2.8+j*.12)*scale,3.4*scale,colors[(Math.floor(n*5)+j)%5],n*.55);
    };
    const clear=(x:number,z:number,margin=7)=>countySurface({x,z})==='field' && countySurface({x:x+margin,z})==='field' && countySurface({x:x-margin,z})==='field' && countySurface({x,z:z+margin})==='field' && countySurface({x,z:z-margin})==='field' && COUNTY_BUILDINGS.every(b=>Math.abs(b.x-x)>b.width/2+margin || Math.abs(b.z-z)>b.depth/2+margin);
    // Individual furrows end at the verge. The same planted parcel continues on both sides of a bend.
    for(let x=768;x<COUNTY_END;x+=92) for(let z=-723;z<95;z+=66){
      const n=noise(x,z), northSouth=n>.65, color=[0xa58c53,0x92804d,0xa38f62,0x808651][Math.floor(n*4)];
      const p=(u:number,v:number)=>northSouth?{x:x+v,z:z+u}:{x:x+u,z:z+v};
      const span=northSouth?30:43, rows=northSouth?43:30;
      if(n<.15)continue;
      for(let row=-rows;row<rows;row+=2.45){
        let start:number|undefined;
        for(let u=-span;u<=span+7;u+=6){
          const a=p(u,row),plant=u<=span && !countyYard(a) && clear(a.x,a.z,3.6)
            && !(a.x>1490 && a.z>-389 && a.z<-268) && !(a.x>1399 && a.x<1454 && a.z>-540 && a.z<-496);
          if(plant && start===undefined)start=u;
          if(!plant && start!==undefined){
            const end=u-6, mid=p((start+end)/2,row),length=end-start+5.5;
            box(mid.x,-.035,mid.z,northSouth?2.45:length,.096,northSouth?length:2.45,color);
            box(mid.x,.065,mid.z,northSouth?.36:length,.11,northSouth?length:.36,n>.48?0xb39d66:0x737949);
            start=undefined;
          }
        }
      }
      if(clear(x,z,9)&&n>.72) {
        for(let k=0;k<3;k++){const bx=x+k*3.2,bz=z+k*.55;box(bx,.63,bz,2.5,1.28,1.6,0xc4a466);box(bx,.66,bz,.12,1.3,1.63,0x8e784b);}
      }
    }
    // Mitered edges meet at bends. Shoulders and pavement each form a single continuous strip.
    const ribbon=(nodes:Vec2[],width:number,y:number,color:number)=>{
      const vertices:number[]=[],indices:number[]=[];
      const normal=(a:Vec2,b:Vec2)=>{const d=Math.hypot(b.x-a.x,b.z-a.z);return [(b.z-a.z)/d,(a.x-b.x)/d];};
      nodes.forEach((p,i)=>{
        const before=normal(nodes[Math.max(0,i-1)],nodes[Math.max(1,i)]),after=normal(nodes[Math.min(i,nodes.length-2)],nodes[Math.min(i+1,nodes.length-1)]);
        const nx=before[0]+after[0],nz=before[1]+after[1],extent=width*.5/(nx*after[0]+nz*after[1]);
        vertices.push(p.x-nx*extent,y,p.z-nz*extent,p.x+nx*extent,y,p.z+nz*extent);
        if(i){const a=i*2;indices.push(a-2,a,a-1,a-1,a,a+1);}
      });
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();extraGeo.push(g);
      const material=new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide});signMat.push(material);
      const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);
    };
    const roadColor=0x5d6059;
    for(const r of COUNTY_ROADS) {
      const nodes=r.nodes.filter(p=>p.x>=COUNTY_EDGE),gravel=r.surface==='gravel';
      const y=r.name==='County 8'?.092:r.name==='Square'?.087:gravel?.075:.082;
      ribbon(nodes,r.width+2.05,.039,gravel?0x918563:0x98917b);
      ribbon(nodes,r.width,y,gravel?0xa19170:roadColor);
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
      const faceRoad:Box=(x,y,z,w,h,d,color,yaw=0,roll=0)=>box(2*b.x-x,y,2*b.z-z,w,h,d,color,Math.PI+yaw,roll);
      building(b.form==='home'&&b.z>-320?faceRoad:box,b);
      if(b.sign && b.form!=='hall')sign(b.sign,b.form==='barn'?'BELLWETHER COUNTY':b.id==='feed-store'?'GRAIN • SEED • TWINE':b.id==='lunch-counter'?'COFFEE  •  OPEN AT FIVE':'COUNTY SERVICE',b.x,b.form==='store'?3.25:b.height*.70,b.z+b.depth/2+2.53,Math.min(b.width-1,11.5),b.id==='lunch-counter'?'#7e4639':b.form==='barn'?'#744437':'#435950');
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
    box(1207,-.047,-120,32,.12,17,0x998668);
    box(1430,-.049,-517,42,.12,25,0x928b75);
    box(1450,-.05,-503,5,.14,39,0x435c55);box(1450,.045,-506,3.1,.06,30,0x57716a);
    for(let i=0;i<4;i++){box(1447.5+i*.9,1.4,-509,.99,.67,.7,iron);box(1450.5,1.05,-509,.68,1.3,.7,iron);}
    for(const [x,z] of [[994,-303],[1000,-301],[1009,-302],[1077,-335],[1084,-333],[1277,-379],[1284,-378],[1386,-510],[1393,-512],[1172,-121],[1178,-122],[1190,-92]]) if(clear(x,z,5))tree(x,z,1.08+noise(x,z)*.4);
    for(const [p,label] of [[COUNTY.privateScale,'BUYER SCALE'],[COUNTY.publicScale,'COUNTY SCALE'],[COUNTY.unload,'RECEIVING']] as const){
      box(p.x,.13,p.z,10.2,.23,5.8,0x787e78);
      for(const offset of [-4.4,4.4])box(p.x+offset,.26,p.z,.28,.04,5.7,0xf0c171);
      sign(label,'STOP ON DECK',p.x,1.96,p.z+4.9,5,'#634d39');
    }
    shelter(COUNTY.latchford,'LATCHFORD SQUARE');
    sign('HERON ACRES','HOMES FROM $54,900',754,3.1,-309,8,'#6c593e');
    sign('LATCHFORD','GRANGE  •  EST. 1886',1480,2.85,-314,7.8);
    sign('THREE ELMS','DELIVERIES  /  WEST GATE',1184,2,-150,7,'#744437');
    sign('NORTH DRAIN','PUBLIC WEIGHTS',1406,2.1,-535,6.5);
    for(const p of [COUNTY.nell,COUNTY.buyer]){box(p.x+2,1.15,p.z,1.1,2.3,.32,0x6b634c);box(p.x+2,1.5,p.z+.2,.8,.65,.06,0xd9cba6);}
    for(const [x,z,sub] of [[980,-281,'MILL ROAD'],[1436,-318,'LATCHFORD']] as const)sign('8  →',sub,x,2.9,z,4.5);
    for(let i=0;i<20;i++){const x=1027+i*6,z=-323+i*.7;if(clear(x,z,3)){box(x,.8,z,.23,1.6,.23,timber);box(x+2.8,.76,z,5.8,.14,.15,0x9c9274);}}
    for(let i=0;i<26;i++){const x=1308+i*5,z=-474+Math.sin(i*.23)*7; if(clear(x,z,3))tree(x,z,.65+noise(x,z)*.6);}
    // Small working details at both ends of the scales and the barn forecourt.
    for(let i=0;i<7;i++){box(1210+i*1.8,.58,-98,1.6,1.12,1.2,0xb2975d);box(1210+i*1.8,.65,-98,.08,1.15,1.23,timber);}
    for(const x of [1530,1552,1575,1602,1640]) {box(x,2.6,-318,.24,5.2,.24,iron);box(x+1.05,5.1,-318,2.1,.22,.24,iron);box(x+1.9,4.97,-318,.69,.2,.8,0xf7d597);}
    const tractor=(x:number,z:number)=>{
      for(const side of [-1,1]){box(x-1.1,.71,z+side*.97,1.42,1.43,.49,0x343b36);box(x+1.4,.46,z+side*.82,.85,.88,.35,0x343b36);}
      box(x+.24,1.05,z,3.5,.67,1.17,0x688257);box(x-.95,1.79,z,.83,.55,.98,0x485548);box(x+.55,1.96,z-.47,.16,1.48,.17,iron);
    };tractor(1234,-96);
    dressCounty(box,sign);
    flush();
    const nell=createCharacterMesh(0xa47b4b,'civilian');nell.position.set(COUNTY.nell.x+.9,0,COUNTY.nell.z-.6);group.add(nell);
    const cargo=new THREE.Group();group.add(cargo);
    const loadMaterial=new THREE.MeshStandardMaterial({color:0x987740,roughness:1}),bands=new THREE.MeshStandardMaterial({color:0x495b49});signMat.push(loadMaterial,bands);
    for(let i=0;i<5;i++){
      const strap=i>2, m=new THREE.Mesh(geo,strap?bands:loadMaterial);
      m.scale.set(strap?1.85:1.78,strap?.54:.51,strap?.09:.84);m.position.set(0,1.38,strap?.21+(i-3)*1.42:-.18+i*.84);
      m.castShadow=true;cargo.add(m);
    }
    const herd=createStockyard(geo,mat),practicals=countyPracticalLights(),machines=countyMachines(geo,mat);
    group.add(herd.mesh,practicals.mesh,machines.group);
    const pathSigns=[sign('FLOOD PATH','PUBLIC WAY  •  1931',767,1.94,-356.6,4.8,'#49697c'),
      sign('HIGH WATER','OCTOBER 1989',800,1.83,-367.5,4.3,'#49697c'),sign('MINUTE 14','FILED  /  PUBLIC EASEMENT',1577,1.96,-363.2,3.5,'#49697c')];
    const posted=sign('18,060 LB','PUBLIC WEIGHTS POSTED',1604.8,2.18,-342.8,4.4,'#725138');
    return {
      update(s:GameState,horn:boolean,wind:number){
        machines.update(s,wind);
        herd.update(s,horn);
        for(const board of pathSigns)board.visible=s.county.survey==='filed';
        const truck=s.vehicles.find(v=>v.id===TRUCK_ID);
        cargo.visible=!!truck && ['collect','private','public','unload'].includes(s.county.stage);
        if(truck && cargo.visible){cargo.position.set(truck.x,0,truck.z);cargo.rotation.y=-truck.heading;}
        posted.visible=s.county.stage==='growers';
        nell.visible=Math.hypot(s.player.x-nell.position.x,s.player.z-nell.position.z)<110;
        if(nell.visible)poseCharacter(nell,s.time*.7,.07);
      },
      dispose(){machines.dispose();herd.dispose();practicals.dispose();disposeModel(nell);}
    };
  }
  let rural:ReturnType<typeof buildRural>|undefined;
  return {
    update(s:GameState,horn=false,wind=.3){
      const open=countyOpen(s);
      gate.visible=closed.visible=!open;
      buyer.visible=open && Math.hypot(s.player.x-buyer.position.x,s.player.z-buyer.position.z)<90;
      if(buyer.visible)poseCharacter(buyer,s.time*.65,.06);
      buyersList.visible=s.county.stage==='buyer';
      if(open && s.player.x>COUNTY_EDGE-95)rural??=buildRural();
      rural?.update(s,horn,wind);
    },
    dispose(){rural?.dispose();disposeModel(buyer);scene.remove(group);for(const m of meshes)m.dispose();geo.dispose();mat.dispose();extraGeo.forEach(g=>g.dispose());signMat.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  };
}

