import * as THREE from 'three';
import { fixtures } from '../regions/streetscape';
import { dressFixture } from './regional-fixtures';
import { exchangeWater, viaductDirections, viaductTurn } from './exchange-viaduct';
import { CityBatch } from './city';
import { Finish, type CityUniforms } from './city-surfaces';
import { at, gap, type Lot, type Region, type Road } from '../regions/atlas';
import { REGIONS, GATEWAYS, regionById } from '../regions/world';
import type { Vec2 } from '../core/types';

type Draw=(batch:CityBatch,group:THREE.Group)=>void;
interface Tile {x:number;z:number;draw:Draw[];group?:THREE.Group}
const SIZE=128;
function lettering(group:THREE.Group,text:string,x:number,y:number,z:number,width:number,ink='#f7ebc8',ground='#24423d',front=1,pitch=.70){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=112;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle=ground;ctx.fillRect(0,0,768,112);
  ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(7,7,754,98);ctx.fillStyle=ink;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 65px Arial, sans-serif';ctx.fillText(text,384,60,728);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width*112/768),material);
  mesh.rotation.order='YXZ';mesh.rotation.y=front===1?0:Math.PI;mesh.rotation.x=-pitch;mesh.position.set(x,y,z);group.add(mesh);
}
const brick=[0x89614e,0x906e59,0x78665e,0xa07b62], clap=[0xc0b69c,0xa2b4ad,0xb6a49b,0x9aab9d];
function frontage(batch:CityBatch,g:THREE.Group,l:Lot,r:Region){
  const b=batch.box.bind(batch),{x,z,width:w,depth:d,height:h,front:f,variant:n}=l;
  const industrial=['mill','depot','pump','ice','barn'].includes(l.form),civic=['bank','hospital','hall','rescue'].includes(l.form);
  const coast=r.id==='saltmere', wood=['cottage','barn','arcade'].includes(l.form);
  const paint=wood?clap[n%4]:civic?[0xb1ac94,0xa7ac9f,0xa99d8c][n%3]:brick[n%4];
  const facade=wood?Finish.weatherboard:civic?Finish.civicStone:industrial&&l.form!=='mill'?Finish.steel:Finish.brick;
  const accent=r.districts.find(v=>v.name===l.district)?.accent??0x79958a, face=z+f*d/2;
  b(0x666358,x,.11,z,w+1,.28,d+1,0,0,Finish.paving);
  b(paint,x,h/2+.18,z,w,h,d,0,0,facade,undefined,true);
  b(0x6d6d62,x,h+.2,z,w+.72,.52,d+.72,0,0,wood?Finish.zinc:Finish.roof);
  const doorX=x+(n%2?1:-1)*Math.min(2.5,w*.15),doorZ=face+f*.15;
  b(0x443e37,doorX,1.32,doorZ,1.55,2.5,.24);b(accent,doorX,1.23,doorZ+f*.13,1.24,2.24,.14);
  b(0xa6b4a6,doorX,1.62,doorZ+f*.21,.86,.74,.07);
  b(0xb4a38b,doorX,.15,face+f*.82,2.2,.25,1.5,0,0,Finish.limestone);
  if(industrial){
    const bay=x+w*.27,wide=Math.min(5,w*.34);
    b(0x41494a,bay,2.15,doorZ,wide,4.1,.3);
    for(let slat=0;slat<7;slat++)b(0x838985,bay,.65+slat*.48,doorZ+f*.18,wide-.34,.31,.13);
    if(l.form==='mill'||l.form==='ice'){
      const spans=Math.max(2,Math.floor(w/7)),sw=w/spans;
      for(let i=0;i<spans;i++){const xx=x-w/2+(i+.5)*sw;b(0x657a78,xx,h+.81,z,sw*.74,1.24,d*.67,0,0,Finish.skylight);}
      b(0x82513c,x-w*.32,h+3.8,z-f*d*.25,1.6,7.3,1.6,0,0,Finish.brick);
      b(0x534d46,x-w*.32,h+7.45,z-f*d*.25,2,.45,2);
    }else b(0x818b87,x-w*.22,h+1.05,z,3.4,1.8,2.3,0,0,Finish.steel);
  }else if(l.form==='terrace'||l.form==='court'||l.form==='cottage'){
    const roof=coast?0x677f80:0x665c53;
    b(roof,x,h+.85,z,w+1,1.5,d+1,0,0,wood?Finish.zinc:Finish.slate,[.38,.92,0,0]);
    const bays=Math.max(2,Math.floor(w/6));
    for(let i=0;i<bays;i++){
      const px=x-w/2+(i+.5)*w/bays;
      b(0xb9a78c,px,2.6,face+f*.94,w/bays-1,.23,2.1);
      b(0x716b5b,px-w/bays*.32,1.35,face+f*1.7,.2,2.5,.2);
      if(i%2===0)b(0x82543e,px,h+1.7,z-f*d*.2,1.1,2.5,1.3,0,0,Finish.brick);
    }
    if(l.form==='court')b(0x736c60,x,h+2.05,z,Math.max(3,w*.25),2.5,d*.44,0,0,Finish.brick);
  }else if(l.form==='bank'||l.form==='hospital'){
    b(paint,x,h+2.8,z,w*.69,5.2,d*.69,0,0,Finish.civicStone,undefined,true);
    b(0x646f69,x,h+5.5,z,w*.70,.4,d*.70,0,0,Finish.roof);
    const canopy=w*.52;b(accent,x,3.7,face+f*2.8,canopy,.5,5.6,0,0,Finish.copper);
    for(const dx of [-1,1])b(0xcac3ae,x+dx*(canopy/2-.5),1.8,face+f*5.1,.56,3.6,.56);
    if(l.form==='hospital'){b(0xe3d6bf,x+w*.32,5.6,face+f*.34,2.6,2.6,.28);b(0xa4413c,x+w*.32,5.6,face+f*.51,1.8,.48,.1);b(0xa4413c,x+w*.32,5.6,face+f*.51,.48,1.8,.1);}
  }else{
    const sw=w*.87, count=Math.max(3,Math.round(sw/2)); 
    for(let i=0;i<count;i++)b(i%2?0xd9c9a7:accent,x-sw/2+(i+.5)*sw/count,3.15,face+f*1.65,sw/count+.015,.34,3.3);
    if(l.form==='market'||l.form==='arcade'){
      for(let i=-1;i<=1;i++)b(0x5e6d61,x+i*w*.33,1.5,face+f*2.72,.22,3,.22);
      for(let i=0;i<5;i++)b([0xac6748,0x829059,0xb29158][i%3],x-w*.34+i*w*.13,.65,face+f*1.6,1.4,.7,.9,0,0,Finish.weatherboard);
    }
    b(0x9b998c,x+w*.20,h+.7,z+1,3.1,1.1,2.3,0,0,Finish.zinc);
  }
  if(l.sign){
    const plate=Math.min(w-1,Math.max(9,l.sign.length*.63)); 
    lettering(g,l.sign,x,industrial?h*.67:Math.min(h-.4,4.9),face+f*.34,plate,'#f3e7c8',coast?'#354e59':industrial?'#684736':'#354e46',f);
    // These were painted on pitched roofs for rail and waterfront traffic.
    const roofNames:Record<string,string>={'north-market':'SISTERS • COVERED MARKET','north-clock':'FOUNDRY No. 3','salt-ice':'NETMARKET ICE','clay-depot':'COUNTY TRANSIT','charter-freight':'EXHIBITION • GOODS IN','charter-venue':'CHARTER EXHIBITION'};
    if(roofNames[l.id]){
      const label=roofNames[l.id],rw=Math.min(w*.86,Math.max(11,label.length*.8));
      const roofY=industrial&&(l.form==='mill'||l.form==='ice')?h+1.55:h+.51;
      lettering(g,label,x+(l.id==='north-clock'?w*.12:0),roofY,z+f*d*.31,rw,'#ddd5b7',coast?'#4c6a71':'#555e54',1,Math.PI/2);
    }
    if(l.id==='north-clock'){
      const tower=x-w*.28;b(0x86614c,tower,h+5,z,6,10,6,0,0,Finish.brick);
      b(0xd6c79a,tower,h+7,z-3.07,3.4,3.4,.14);b(0x393e39,tower,h+7.45,z-3.17,.17,1.25,.07);b(0x393e39,tower+.46,h+7,z-3.18,1.08,.17,.075);
      b(0x596d67,tower,h+10.7,z,7.3,1.4,7.3,0,0,Finish.copper,[.5,.96,0,0]);
    }
    if(l.form==='rescue'){
      const mx=x-w*.36;for(let i=0;i<4;i++)b(i%2?0x934e42:0xc1b9a1,mx,h+2+i*3.1,z,1.05-i*.14,3.1,1.05-i*.14);
      b(0xdbc29b,mx,h+13.4,z,1,.55,1,.45);
    }
  }
}
function intersection(batch:CityBatch,p:Vec2,r:Road,urban:boolean){
  const shoulder=r.surface==='deck'?3.8:urban?5.2:2.15,asphalt=r.surface==='gravel'?0xa19775:r.surface==='deck'?0x555d60:0x53595a;
  for(const [width,y,h,ink,finish] of [[r.width+shoulder,-.01,.16,0xa09680,Finish.paving],[r.width,.059,.10,asphalt,r.surface==='gravel'?Finish.setts:Finish.asphalt]] as const)
    for(const [w,d] of [[.40,.99],[.72,.87],[.87,.72],[.99,.40]])batch.box(ink,p.x,y,p.z,width*w,h,width*d,0,0,finish);
}
function lane(batch:CityBatch,a:Vec2,p:Vec2,r:Road,region?:Region){
  const b=batch.box.bind(batch),dx=p.x-a.x,dz=p.z-a.z,length=gap(a,p),yaw=Math.atan2(dx,dz),x=(a.x+p.x)/2,z=(a.z+p.z)/2;
  const c=Math.cos(yaw),s=Math.sin(yaw),deck=r.surface==='deck',dirt=r.surface==='gravel',urban=region&&region.id!=='upper';
  const ox=(t:number,v:number)=>a.x+s*t+c*v,oz=(t:number,v:number)=>a.z+c*t-s*v;
  const outer=deck?3.8:urban?5.2:2.15;
  b(deck?0x9b9584:region?.shoulder??0xada18d,x,-.01,z,r.width+outer,.16,length+1.2,0,yaw,urban?Finish.sidewalk:Finish.paving);
  b(dirt?0xa19775:deck?0x555d60:0x53595a,x,.055+(urban?.005:0),z,r.width,.10,length+.1,0,yaw,dirt?Finish.setts:Finish.asphalt);
  if(!dirt)for(let t=7;t<length-4;t+=11)b(deck?0xccc2a5:0xaba588,ox(t,0),.116,oz(t,0),.17,.025,3.9,0,yaw,Finish.roadPaint);
  if(urban&&length>35){
    for(const side of [-1,1]){const t=side>0?length*.25:length*.75,v=side*(r.width/2+1.8);
      b(0x6a716a,ox(t,v),2.7,oz(t,v),.18,5.4,.18);
      b(0x6c756b,ox(t,v-side*.6),5.38,oz(t,v-side*.6),1.4,.13,.16,0,yaw);
      b(0xeed9a0,ox(t,v-side*1.12),5.25,oz(t,v-side*1.12),.65,.15,.41,.45,yaw);
    }
  }
  if(deck){
    const exchange=r.name.startsWith('Exchange Viaduct');
    const begin=exchange&&viaductTurn(a)?r.width*.6:0,end=length-(exchange&&viaductTurn(p)?r.width*.6:0),middle=(begin+end)/2;
    if(exchange){
      const walk=r.width/2+.45;
      b(0xb9a98d,ox(middle,walk),.119,oz(middle,walk),1.28,.13,end-begin,0,yaw,Finish.paving);
      b(0xe0cfa0,ox(middle,walk-.73),.146,oz(middle,walk-.73),.21,.07,end-begin,0,yaw,Finish.roadPaint);
    }
    for(const side of [-1,1]){
      const v=side*(r.width/2+1.2);
      b(0x63746b,ox(middle,v),1.16,oz(middle,v),.32,.28,end-begin,0,yaw,Finish.steel);
      for(let t=begin+2;t<end-1;t+=7.6)b(0x687a70,ox(t,v),.68,oz(t,v),.35,1.35,.35,0,yaw,Finish.steel);
      if(r.name==='Works Bridge'&&Math.min(a.z,p.z)<-772){
        b(0x677f73,ox(length/2,v),5,oz(length/2,v),.45,.55,length,0,yaw,Finish.steel);
        for(let t=3;t<length;t+=12){b(0x697e71,ox(t,v),2.54,oz(t,v),.55,5,.55,0,yaw,Finish.steel);
          for(let j=1;j<6&&t+j*2<length;j++)b(0x708476,ox(t+j*2,v),1.15+j*.62,oz(t+j*2,v),.3,.7,2.2,0,yaw);}
      }
    }
    if(r.name==='Works Bridge'&&Math.min(a.z,p.z)<-772)for(let t=3;t<length;t+=24)b(0x718779,ox(t,0),5.3,oz(t,0),r.width+3,.48,.58,0,yaw,Finish.steel);
  }
}
function waterCrossing(b:CityBatch, region:Region, roadX:number, near:number, far:number){
  const {minX,maxX}=region.bounds, direction=Math.sign(far-near), span=Math.abs(far-near);
  const rural=region.id==='upper',coast=region.id==='saltmere';
  // The old county paints fields beyond its playable edge. Put the new channel above that paint.
  b.box(rural?0x4b6863:coast?0x4a7174:0x45666a,(minX+maxX)/2,-.20,(near+far)/2,maxX-minX,.43,span);
  for(const side of [-1,1]){
    for(let i=0;i<18;i++){
      const x=roadX+side*(13+i*6.3), lip=3.6+1.9*Math.sin(i*.71+side);
      for(const bank of [near,far]){
        const inward=bank===near?direction:-direction,z=bank+inward*lip*.53;
        b.box(rural?0x8a856a:0x9c977e,x,.041,z,6.35,.042,lip,0,0,Finish.setts);
        if(rural&&i%3===1)for(let tuft=0;tuft<3;tuft++)
          b.box(0x8c8968,x+tuft*.61,.39,z+inward*(lip*.35+tuft*.45),.18,.76,.22);
      }
      const waterZ=near+direction*(12+(i*17)%(span-21));
      b.box(0x7e9992,x,.030,waterZ,2.8+(i%5)*.75,.020,.21,0,.18);
    }
    if(rural){
      for(const bank of [near,far])b.box(0x8b8574,roadX+side*7.4,.48,bank,3.1,.96,6.2,0,0,Finish.civicStone);
      const x=roadX+side*15,z=near+direction*(side>0?25:51);
      b.box(0x69675c,x,.61,z,.46,1.4,.44);
      for(let k=0;k<4;k++)b.box(k%2?0xc1bba3:0x94614f,x,.66+k*.26,z,.51,.23,.49);
    }
  }
}
export class RegionalStreets {
 private tiles=new Map<string,Tile>(); private loaded=new Set<Tile>();private stage=-1;private cx=Infinity;private cz=Infinity;
 private ground=new THREE.Group();
 private pressSheet?:THREE.Texture;
 constructor(private scene:THREE.Scene,private uniforms:CityUniforms){this.ground.name='Regional ground';scene.add(this.ground);}
 private add(x:number,z:number,draw:Draw){
   const ix=Math.floor(x/SIZE),iz=Math.floor(z/SIZE),k=ix+','+iz;
   let t=this.tiles.get(k);if(!t){t={x:ix,z:iz,draw:[]};this.tiles.set(k,t);}t.draw.push(draw);
 }
 private clear(g:THREE.Group){
   const materials=new Set<THREE.Material>();
   g.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(o instanceof THREE.InstancedMesh)o.dispose();for(const m of ([] as THREE.Material[]).concat(o.material))materials.add(m);if(o.customDepthMaterial)materials.add(o.customDepthMaterial);}});
   for(const m of materials){if('map' in m && m.map instanceof THREE.Texture && m.map!==this.pressSheet)m.map.dispose();m.dispose();}
   g.clear();
 }
 private billboard(batch:CityBatch,group:THREE.Group,index:number,x:number,z:number){
   const b=batch.box.bind(batch),width=10.8,height=6.1;
   for(const side of [-1,1])b(0x6c685c,x+side*width*.34,2.4,z,.35,4.8,.4,0,0,Finish.steel);
   const texture=this.pressSheet??=new THREE.TextureLoader().load((import.meta.env.BASE_URL??'./')+'interface/display/stations/county-press.webp');
   texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
   const geometry=new THREE.PlaneGeometry(width,height),uv=geometry.attributes.uv;
   const left=(index%2)*.5,bottom=index<2?.5:0;
   for(let i=0;i<uv.count;i++)uv.setXY(i,left+.006+uv.getX(i)*.488,bottom+.006+uv.getY(i)*.488);
   const face=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:texture,color:0xe4ded0,side:THREE.DoubleSide,toneMapped:false}));
   face.rotation.x=-.89;face.position.set(x,4.36,z);group.add(face);
 }
 private rebuild(stage:number){
   for(const t of this.loaded){if(t.group){this.clear(t.group);this.scene.remove(t.group);}}this.tiles.clear();this.loaded.clear();
   this.clear(this.ground);this.stage=stage;this.cx=Infinity;
   const base=new CityBatch(this.uniforms),sharedDecks=new Set<string>(),bends=new Set<string>();
   const addRoad=(r:Road,region?:Region)=>r.nodes.slice(1).forEach((p,i)=>{
     const a=r.nodes[i];
     if(r.name.startsWith('Exchange Viaduct')){
       const key=[a.x,a.z,p.x,p.z].join('/');
       if(sharedDecks.has(key))return;
       sharedDecks.add(key);
       const bend=a.x+'/'+a.z;
       if(viaductTurn(a)&&!bends.has(bend)){
         bends.add(bend);this.add(a.x,a.z,(b,g)=>viaductDirections(b,(s,x,y,z,w)=>lettering(g,s,x,y,z,w,'#f1e4bd','#3d574d',1,.94),a));
       }
     }
     if(i>0)this.add(a.x,a.z,b=>intersection(b,a,r,!!region&&region.id!=='upper'));
     this.add((a.x+p.x)/2,(a.z+p.z)/2,b=>lane(b,a,p,r,region));
   });
   if(stage>0)exchangeWater(base);
   for(const r of REGIONS.slice(0,stage)){
     const {minX,minZ,maxX,maxZ}=r.bounds;
     // Leave scenery beyond the physical bank in view at the ordinary overhead zoom.
     if(r.id==='upper')base.box(0x626b4f,(minX+maxX)/2,-2.5,(minZ+maxZ)/2,maxX-minX+200,.3,maxZ-minZ,0,0,Finish.lawn);
     else base.box(r.id==='saltmere'?0x3f6470:0x435b5b,(minX+maxX)/2,-3.32,(minZ+maxZ)/2,maxX-minX+240,.2,maxZ-minZ+190);
     base.box(r.ground,(minX+maxX)/2,-.23,(minZ+maxZ)/2,maxX-minX,.38,maxZ-minZ,0,0,r.id==='upper'?Finish.lawn:Finish.paving);
     r.roads.forEach(rd=>addRoad(rd,r));for(const l of r.lots)this.add(l.x,l.z,(b,g)=>frontage(b,g,l,r));
     for(const f of fixtures(r))this.add(f.x,f.z,(b,g)=>{
       if(f.kind==='board')this.billboard(b,g,REGIONS.indexOf(r),f.x,f.z);
       else dressFixture(b,f,(text,x,y,z,w)=>lettering(g,text,x,y,z,w));
     });
   }
   for(const gate of GATEWAYS){
     const open=REGIONS.findIndex(r=>r.id===gate.region)<stage;
     const reachable=gate.from==='vesper'||gate.from==='county'||REGIONS.findIndex(r=>r.id===gate.from)<stage;
     if(!reachable)continue;
     if(open){
       addRoad(gate.road);
       this.add(gate.start.x,gate.start.z,b=>intersection(b,gate.start,gate.road,false));
     }
     const g=gate.limit,dir=gate.region==='saltmere'?1:-1;
     this.add(g.x,g.z,(batch,group)=>{
       const b=batch.box.bind(batch),x=g.x+gate.road.width/2+2,z=g.z-dir*4;
       b(0x706f60,x,1.75,z,.25,3.5,.22);lettering(group,gate.region==='charter'?'EXCHANGE VIADUCT':gate.name.toUpperCase(),x,3.15,z,10,'#eee4c2','#3e574b',1,.99);
       const barrierX=g.x-gate.road.width/2-2.7;
       b(0x7d7d68,barrierX,.8,g.z,1.25,1.6,1.6,0,0,Finish.steel);
       b(open?0x9ab886:0xcb715a,barrierX,1.79,g.z,.35,.26,.32,.45);
       if(open)b(0xd6c299,barrierX,3.3,g.z,.24,4.8,.34,0,0,Finish.steel);
       const boardZ=g.z-dir*18,boardX=g.x-gate.road.width/2-3.1;
       b(0x837760,boardX,1.25,boardZ,.25,2.5,.25);
       const advisory=gate.region==='charter'?'FOUNDERS’ WEEK • LOAD-IN':gate.region==='upper'?'RIDGE EXCHANGE  ↶':gate.region==='saltmere'?'NETMARKET CO-OP':'TESS BELL • RECOVERY';
       lettering(group,advisory,boardX,2.35,boardZ,9.4,'#e8dfbf','#4d6053',1,1.08);
       if(!open){b(0x784d35,g.x,1,g.z,gate.road.width+2,.45,.5);
         for(let i=-gate.road.width/2;i<gate.road.width/2;i+=1.2)b(0xe0cf99,g.x+i,1,g.z,.55,.47,.53);
         lettering(group,'CROSSING CLOSED',g.x,1.7,g.z-dir*.33,6,'#302d28','#e4b66e',1,1.05);}
     });
     if(gate.region!=='charter'){
       const rr=regionById(gate.region),far=gate.end.z,near=gate.region==='saltmere'?112:-772;
       waterCrossing(base,rr,gate.end.x,near,far);
     }
   }
   base.build(this.ground);
 }
 update(p:Vec2,stage:number){
   if(this.stage!==stage)this.rebuild(stage);
   const cx=Math.floor(p.x/(SIZE/2)),cz=Math.floor(p.z/(SIZE/2));if(this.cx===cx&&this.cz===cz)return;
   this.cx=cx;this.cz=cz;
   const near=new Set<Tile>(),x=Math.floor(p.x/SIZE),z=Math.floor(p.z/SIZE);
   for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){const t=this.tiles.get(i+','+j);if(!t)continue;near.add(t);}
   for(const t of this.loaded)if(!near.has(t)&&t.group){this.clear(t.group);this.scene.remove(t.group);t.group=undefined;}
   for(const t of near)if(!t.group){const g=t.group=new THREE.Group(),b=new CityBatch(this.uniforms);for(const d of t.draw)d(b,g);b.build(g);this.scene.add(g);}
   this.loaded=near;
 }
 dispose(){for(const t of this.loaded)if(t.group){this.clear(t.group);this.scene.remove(t.group);}this.clear(this.ground);this.scene.remove(this.ground);this.pressSheet?.dispose();}
}
