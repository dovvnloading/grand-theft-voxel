import * as THREE from 'three';
import { COUNTY_BUILDINGS, COUNTY_ROADS } from '../bellwether';
import { DRAINS, FIELD_PARCELS, LAND_EXTENT as extent, POOLS, landNoise, poolBank, tidalEdge, type LandUse, type Point } from '../county-land';

type Brush = CanvasRenderingContext2D;
const colors:Record<LandUse,readonly [string,string,string]>={
  stubble:['#ad995f','#c0aa72','#82794e'],plough:['#866a50','#9d8060','#6c5849'],
  hay:['#929354','#aca064','#777d4e'],pasture:['#748953','#91a064','#5c744d'],
  oilseed:['#98a05b','#b0ad62','#78864e'],wood:['#647349','#7e8152','#526447'],
};
function outline(c:Brush,points:readonly Point[]){
  c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.closePath();
}
function patch(c:Brush,points:readonly Point[],color:string){outline(c,points);c.fillStyle=color;c.fill();}
function stroke(c:Brush,points:readonly Point[],width:number,color:string){
  c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function oval(c:Brush,x:number,z:number,rx:number,rz:number,angle:number,color:string){
  c.beginPath();c.ellipse(x,z,rx,rz,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function dirt(c:Brush,x:number,z:number,rx:number,rz:number,angle:number,base:string){
  c.save();c.translate(x,z);c.rotate(angle);
  const shape:Point[]=[];
  for(let i=0;i<22;i++){
    const a=i*Math.PI/11,r=.83+.2*landNoise(x+i,z);
    shape.push([Math.cos(a)*rx*r,Math.sin(a)*rz*r]);
  }
  c.globalAlpha=.44;patch(c,shape,base);c.scale(.95,.91);c.globalAlpha=.77;patch(c,shape,base);
  c.restore();
}
function paintFields(c:Brush){
  for(const field of FIELD_PARCELS){
    const {x,z,seed,use}=field,[base,light,dark]=colors[use];
    const edge=field.sides.map(([px,pz])=>[x+(px-x)*.96,z+(pz-z)*.95] as Point);
    patch(c,edge,base);c.save();outline(c,edge);c.clip();c.translate(x,z);c.rotate(field.angle);
    // Follow the fall of the ground. Separate the unplanted headland from the worked interior.
    if(use!=='pasture' && use!=='wood'){
      c.save();c.scale(.91,.89);c.rotate(-field.angle);c.translate(-x,-z);outline(c,edge);c.clip();
      c.translate(x,z);c.rotate(field.angle);
      const spacing=use==='hay'?5.8:use==='stubble'?2.3:use==='plough'?2.85:3.35;
      for(let row=-92;row<94;row+=spacing){
        c.beginPath();c.moveTo(-99,row-3);c.bezierCurveTo(-39,row-11*seed,34,row+11*seed,99,row-2);
        c.strokeStyle=light;c.lineWidth=use==='hay'?1.8:.73;c.stroke();
        c.translate(0,.9);c.strokeStyle=dark;c.lineWidth=use==='plough'?.64:.32;c.stroke();c.translate(0,-.9);
      }
      if(seed>.25){
        for(const offset of [-.74,.74]){
          c.beginPath();c.moveTo(-77,offset+12);c.bezierCurveTo(-17,offset+8,43,offset+29,46,offset+2);
          c.strokeStyle=dark;c.lineWidth=.68;c.stroke();
        }
      }
      c.restore();
    }
    // Broad changes in soil, moisture and grass break up the repeated planted rows.
    for(let n=0;n<29;n++){
      const px=(landNoise(n,field.id)-.5)*144,pz=(landNoise(field.id,n+11)-.5)*112;
      c.globalAlpha=.055+.045*landNoise(n+13,field.id);
      oval(c,px,pz,3+landNoise(n,field.id+2)*15,1.2+landNoise(n+8,field.id)*6,seed,n%3?dark:light);
    }
    c.restore();
  }
}
function paintWater(c:Brush){
  for(const line of DRAINS){
    for(const [radius,color] of [[8.0,'#7d8d62'],[5.25,'#7a8a68'],[3.76,'#6e8c7b'],[2.75,'#527d79'],[1.36,'#597f7d']] as const){
      const left:Point[]=[],right:Point[]=[];
      line.forEach(([x,z],i)=>{
        const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
        const r=radius*(.80+.26*Math.sin(i*.47)+.26*landNoise(x,z));
        left.push([x-dz*r/len,z+dx*r/len]);right.push([x+dz*r/len,z-dx*r/len]);
      });
      patch(c,[...left,...right.reverse()],color);
    }
  }
  for(const q of POOLS){
    for(const [scale,color] of [[1.23,'#7e895b'],[1.12,'#929465'],[1.04,'#688878'],[1,'#537c78'],[.76,'#496f73']] as const)
      patch(c,Array.from({length:72},(_,i)=>poolBank(q,i*Math.PI/36,scale)),color);
    for(let i=0;i<19;i++){
      const a=landNoise(i,q.x)*6.28,r=landNoise(q.z,i)*.64;
      oval(c,q.x+Math.cos(a)*q.rx*r,q.z+Math.sin(a)*q.rz*r,1.4+i%5,.12,-.09,'#819d8a');
    }
  }
  // A wrack line, tidal silt and a broken reed margin follow the estuary.
  for(const [offset,color] of [[10.7,'#858c65'],[6.8,'#9d9774'],[3.45,'#94917a'],[1.5,'#838e80']] as const){
    const margin:Point[]=[[extent.west,extent.north]];
    for(let z=extent.north;z<=extent.south+3;z+=3)margin.push([tidalEdge(z)+offset*(1+.27*Math.cos(z*.09)),z]);
    margin.push([extent.west,extent.south+3]);patch(c,margin,color);
  }
  for(let j=0;j<270;j++){
    const z=extent.north+j*3.88,x=tidalEdge(z)+.6+landNoise(j,72)*6.9;
    oval(c,x,z,.18+landNoise(39,j)*.86,.18+landNoise(j,61)*1.12,j,j%4?'#87836f':'#bcaf87');
  }
}
function yards(c:Brush){
  // At the settlements the crop gives way to gardens, gravel and trampled grass.
  for(const [x,z,rx,rz,a] of [[794,-321,68,38,.04],[858,-326,35,30,-.1],[1057,-501,60,17,-.06],[1215,-116,44,24,.04],[1275,-113,29,20,-.05],[1540,-342,75,40,-.03],[1625,-322,55,39,.04],[1428,-519,27,22,.05],[916,-622,24,15,0],[1574,-664,26,17,-.1],[1577,-132,27,16,.02]])
    dirt(c,x,z,rx,rz,a,'#798357');
  for(const b of COUNTY_BUILDINGS){
    if(b.form==='home'){
      const front=b.z>-320?-1:1;
      stroke(c,[[b.x+2,b.z+front*b.depth*.48],[b.x+2,b.z+front*8],[b.x+2.7,b.z+front*13]],2.4,'#b0a88c');
    }
  }
  // Shared working surfaces follow doors, loader turns and the tracks that bring goods in.
  patch(c,[[1585,-312],[1607,-318],[1634,-318],[1662,-316],[1664,-288],[1653,-281],[1620,-282],[1616,-293],[1599,-300],[1585,-305]],'#938d75');
  patch(c,[[1190,-133],[1208,-139],[1234,-131],[1248,-124],[1246,-102],[1234,-93],[1204,-94],[1187,-106]],'#9c926f');
  patch(c,[[1409,-526],[1425,-532],[1442,-525],[1448,-515],[1447,-503],[1431,-498],[1406,-507]],'#99957c');
  for(const offset of [-.95,.95]){
    c.beginPath();c.moveTo(1611,-310+offset);c.bezierCurveTo(1625,-305+offset,1621,-294+offset,1646,-297+offset);
    c.strokeStyle='#7c7965';c.lineWidth=.55;c.stroke();
  }
  for(const [x,z,rx,rz] of [[917,-620,16,7],[1573,-665,22,8],[1194,19,12,6],[1577,-116,26,16],[812,-695,16,9],[1679,65,18,11]])
    dirt(c,x,z,rx,rz,-.14,'#9a906b');
  const foldTrack:Point[]=[[1599,-121],[1610,-96],[1622,-64],[1646,-32],[1643,-10],[1650,21],[1657,54],[1664,65],[1672,65]];
  const kilnTrack:Point[]=[[907,-610],[880,-626],[849,-642],[838,-663],[816,-688]];
  for(const line of [foldTrack,kilnTrack])for(const offset of [-.88,.88])stroke(c,line.map(([x,z])=>[x+offset,z] as Point),.58,'#9c9471');
  dirt(c,1040,-388,12,5,-.24,'#a49363');dirt(c,1068,-154,9.1,4.2,-.09,'#a1926c');
  dirt(c,872,-41,6.3,3.6,.34,'#a29979');
  const market:Point[]=[[1509,-301],[1512,-311],[1522,-314],[1530,-313],[1534,-316],[1539,-312],[1547,-313],[1549,-309],[1547,-301],[1535,-299],[1529,-294],[1516,-293],[1510,-295]];
  patch(c,market,'#a89a78');dirt(c,1529,-305,14,6,-.1,'#b4a583');
  for(const off of [0,1.65]){c.beginPath();c.moveTo(1513+off,-317);c.bezierCurveTo(1516+off,-311,1508+off,-296,1520+off,-297);c.lineWidth=.53;c.strokeStyle='#8f8266';c.stroke();}
  dirt(c,1259,-114,7.1,5.3,.14,'#9a8c67');dirt(c,1267,-101.5,9,3.1,-.12,'#9d906e');
  for(const r of COUNTY_ROADS){
    const line=r.nodes.map(p=>[p.x,p.z] as Point);
    stroke(c,line,r.width+5,r.surface==='gravel'?'#8b8e67':'#898c6c');
    stroke(c,line,r.width+2.55,r.surface==='gravel'?'#a49773':'#a19a7f');
  }
}
/** One baked land-cover map and a small repeatable detail texture serve the entire county. */
export function countyGround() {
  const width=extent.east-extent.west,depth=extent.south-extent.north;
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=Math.round(2048*depth/width);
  const c=canvas.getContext('2d')!,px=canvas.width/width;
  c.scale(px,px);c.translate(-extent.west,-extent.north);c.lineJoin='round';c.lineCap='round';
  c.fillStyle='#738052';c.fillRect(extent.west,extent.north,width,depth);
  paintFields(c);paintWater(c);yards(c);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const ctx=tile.getContext('2d')!,pixels=ctx.createImageData(128,128);let rand=37;
  for(let i=0;i<pixels.data.length;i+=4){
    rand=(Math.imul(rand,1664525)+1013904223)>>>0;
    const x=(i/4)%128,z=Math.floor(i/512);
    const value=108+(rand>>>27)+18*Math.sin(x*.098+Math.sin(z*.147))+10*Math.cos(z*.245+x*.196);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<220;i++){
    const x=landNoise(31,i)*128,z=landNoise(i,71)*128;ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x+1.1,z-1.5-i%3);
    ctx.strokeStyle=i%3?'rgba(54,55,46,.33)':'rgba(226,222,192,.44)';ctx.lineWidth=.6;ctx.stroke();
  }
  const grain=new THREE.CanvasTexture(tile);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  const material=new THREE.MeshStandardMaterial({map,roughness:.96});
  material.onBeforeCompile=shader=>{
    shader.uniforms.countyGrain={value:grain};
    shader.vertexShader='varying vec2 countyGroundUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncountyGroundUV=position.xy;');
    shader.fragmentShader='uniform sampler2D countyGrain; varying vec2 countyGroundUV;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb *= .41 + texture2D(countyGrain,countyGroundUV/8.2).r*.76 + texture2D(countyGrain,countyGroundUV.yx/31.7).r*.43;');
  };
  // Shape the mud shelf down through the existing animated sea. Inland remains a single surface.
  const geo=new THREE.BufferGeometry(),positions:number[]=[],uv:number[]=[],indices:number[]=[];
  const rows=Math.ceil(depth/3.8),cx=extent.west+width/2,cz=extent.north+depth/2;
  for(let i=0;i<=rows;i++){
    const z=extent.north+depth*i/rows,edge=tidalEdge(z);
    for(const [x,level] of [[edge-2.3,-1.6],[edge+.55,-.92],[edge+4.1,0],[extent.east,0]]){
      positions.push(x-cx,cz-z,level);uv.push((x-extent.west)/width,1-i/rows);
    }
    if(i<rows)for(let k=0;k<3;k++){const a=i*4+k;indices.push(a,a+4,a+1,a+1,a+4,a+5);}
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(cx,-.085,cz);mesh.receiveShadow=true;
  return {mesh,dispose(){geo.dispose();material.dispose();map.dispose();grain.dispose();}};
}
