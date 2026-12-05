import * as THREE from 'three';
import { WORK_YARDS, COUNTY_PARKING, workingLotAt, type CountyLot } from '../county-businesses';
import { COUNTY_BUILDINGS, COUNTY_ROADS, CULVERT_MOUTHS } from '../bellwether';
import { DRAINS, FIELD_PARCELS, LAND_EXTENT as extent, POOLS, landNoise, poolBank, tidalEdge, type LandUse, type Point } from '../county-land';
import type { CityUniforms } from './city-surfaces';
import { applyCountyWeather } from './county-materials';

type Brush = CanvasRenderingContext2D;
const colors:Record<LandUse,readonly [string,string,string]>={
  stubble:['#ad8849','#caa55f','#816334'],plough:['#795338','#946a47','#503b29'],
  hay:['#838337','#a4a049','#5e692d'],pasture:['#46732e','#77a149','#31572a'],
  oilseed:['#869232','#b1a83e','#616e2e'],wood:['#415d32','#647c40','#324d32'],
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
function wornApron(c:Brush,points:Point[],base:string){
  const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length,cz=points.reduce((sum,p)=>sum+p[1],0)/points.length;
  c.save();c.globalAlpha=.3;patch(c,points,base);
  for(const scale of [.97,.89,.80]){
    c.globalAlpha=.53;patch(c,points.map(([x,z])=>[cx+(x-cx)*scale,cz+(z-cz)*scale]),base);
  }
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
      c.globalAlpha=.12+.11*landNoise(n+13,field.id);
      oval(c,px,pz,3+landNoise(n,field.id+2)*15,1.2+landNoise(n+8,field.id)*6,seed,n%3?dark:light);
    }
    if(use==='pasture' || use==='hay' || use==='wood'){
      // Low hummocks and broken, straw-tipped tussocks interrupt the close-cropped sward.
      for(let n=0;n<44;n++){
        const tx=(landNoise(n+61,field.id)-.5)*133,tz=(landNoise(field.id,n+23)-.5)*111;
        for(let k=0;k<8;k++){
          const dx=tx+(landNoise(n+19,k)-.5)*10,dz=tz+(landNoise(k,n+51)-.5)*5;
          c.globalAlpha=.17+landNoise(k+5,n)*.18;
          oval(c,dx,dz,.6+landNoise(k,n+28)*1.33,.28+landNoise(n,k+17)*.39,seed,dark);
          stroke(c,[[dx-.38,dz],[dx+.05,dz-.38],[dx+.50,dz-.49]],.32,light);
        }
      }
    }
    c.restore();
  }
}
function shoreRing(q:typeof POOLS[number],radius:number,shelf:number):Point[]{
  return Array.from({length:96},(_,i)=>{
    const a=i*Math.PI/48,bar=Math.max(0,Math.cos(a-q.x*.015))**2;
    return poolBank(q,a,radius+shelf*(.15+bar+.14*Math.sin(a*5+.6)));
  });
}
function paintWater(c:Brush){
  for(const line of DRAINS){
    for(const [radius,color] of [[8.0,'#62783b'],[6.25,'#806543'],[4.8,'#997b53'],[3.76,'#5a644d'],[2.75,'#47706a'],[1.36,'#365e60']] as const){
      const left:Point[]=[],right:Point[]=[];
      line.forEach(([x,z],i)=>{
        const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
        const r=radius*(.80+.26*Math.sin(i*.47)+.26*landNoise(x,z));
        left.push([x-dz*r/len,z+dx*r/len]);right.push([x+dz*r/len,z-dx*r/len]);
      });
      patch(c,[...left,...right.reverse()],color);
    }
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i],[ax,az]=line[i-1],dx=x-ax,dz=z-az,len=Math.hypot(dx,dz);
      const side=Math.sin(i*.24)>0?1:-1;
      for(let k=0;k<14;k++){
        const t=landNoise(i,k),r=(3.1+landNoise(k+9,i)*4.6)*side;
        const px=ax+t*dx-r*dz/len,pz=az+t*dz+r*dx/len;
        const cover=k<3 && Math.cos(i*.35)>.15;
        oval(c,px,pz,cover?1.9:.28+landNoise(k,i)*.79,cover?.79:.32,Math.atan2(dz,dx),cover?'#65773c':k%3?'#816a48':'#b39a70');
      }
    }
  }
  for(const q of POOLS){
    for(const [r,shelf,color] of [[1.15,.36,'#62783c'],[1.09,.34,'#755a38'],[1.055,.25,'#ad8957'],[1.025,.17,'#926c45'],[1.0,.08,'#66533c'],[1,0,'#6c7853'],[.93,0,'#507666'],[.82,0,'#3e6966'],[.69,0,'#345c5e']] as const)
      patch(c,shoreRing(q,r,shelf),color);
    // Exposed alluvium: coarse stone at the grass line, finer silt at the water.
    for(let i=0;i<390;i++){
      const a=i*2.39996,bar=Math.max(0,Math.cos(a-q.x*.015))**2,t=landNoise(i,q.z);
      const [x,z]=poolBank(q,a,1.01+t*(.07+.33*bar)),s=.13+landNoise(q.x,i)*.39;
      oval(c,x,z,s*(1+t),s*.56,a,['#594a35','#c5ae81','#87734f','#a79a71'][i%4]);
    }
    for(let i=0;i<19;i++){
      const a=landNoise(i,q.x)*6.28,r=landNoise(q.z,i)*.64;
      oval(c,q.x+Math.cos(a)*q.rx*r,q.z+Math.sin(a)*q.rz*r,.6+i%3,.16,-.19,'#496e65');
    }
  }
  // A wrack line, tidal silt and a broken reed margin follow the estuary.
  for(const [offset,color] of [[11.8,'#63773e'],[8.6,'#90754d'],[6.3,'#aa8a61'],[3.45,'#887356'],[1.5,'#6c6952']] as const){
    const margin:Point[]=[[extent.west,extent.north]];
    for(let z=extent.north;z<=extent.south+3;z+=3)margin.push([tidalEdge(z)+offset*(1+.27*Math.cos(z*.09)),z]);
    margin.push([extent.west,extent.south+3]);patch(c,margin,color);
  }
  for(let j=0;j<270;j++){
    const z=extent.north+j*3.88,x=tidalEdge(z)+.6+landNoise(j,72)*6.9;
    oval(c,x,z,.18+landNoise(39,j)*.86,.18+landNoise(j,61)*1.12,j,j%4?'#87836f':'#bcaf87');
  }
}
function lotBoundary({x,z,width,depth,surface}:CountyLot,scale:number):Point[]{
  const paved=surface==='asphalt',power=paved?.31:surface==='clay'?.92:.58;
  return Array.from({length:36},(_,i)=>{
    const a=i*Math.PI/18,s=Math.sin(a),v=Math.cos(a);
    const radius=scale*(paved?1:.93+.16*landNoise(i+x,z)+.04*Math.sin(3*a+x));
    return [x+Math.sign(v)*Math.abs(v)**power*width*.5*radius,
      z+Math.sign(s)*Math.abs(s)**power*depth*.5*radius];
  });
}
function culvertFill(c:Brush,color:string){
  for(let i=0;i<CULVERT_MOUTHS.length;i+=2){
    const a=CULVERT_MOUTHS[i],b=CULVERT_MOUTHS[i+1];
    // The water disappears under the fill all the way to both concrete mouths.
    patch(c,[[a.x-4*a.tx,a.z-4*a.tz],[a.x+4*a.tx,a.z+4*a.tz],
      [b.x+4*b.tx,b.z+4*b.tz],[b.x-4*b.tx,b.z-4*b.tz]],color);
  }
}
function yards(c:Brush){
  culvertFill(c,'#9a9379');
  // At the settlements the crop gives way to gardens, gravel and trampled grass.
  for(const [x,z,rx,rz,a] of [[794,-321,68,38,.04],[858,-326,35,30,-.1],[1057,-501,60,17,-.06],[1215,-116,44,24,.04],[1275,-113,29,20,-.05],[1540,-342,75,40,-.03],[1625,-322,55,39,.04],[1428,-519,27,22,.05],[916,-622,24,15,0],[1574,-664,26,17,-.1],[1577,-132,27,16,.02]])
    dirt(c,x,z,rx,rz,a,'#60753c');
  for(const b of COUNTY_BUILDINGS){
    if(b.form==='home'){
      const front=b.z>-320?-1:1;
      stroke(c,[[b.x+2,b.z+front*b.depth*.48],[b.x+2,b.z+front*8],[b.x+2.7,b.z+front*13]],2.4,'#b0a88c');
    }
  }
  // Shared working surfaces follow doors, loader turns and the tracks that bring goods in.
  wornApron(c,[[1585,-312],[1607,-318],[1634,-318],[1662,-316],[1664,-288],[1653,-281],[1620,-282],[1616,-293],[1599,-300],[1585,-305]],'#938d75');
  wornApron(c,[[1190,-133],[1208,-139],[1234,-131],[1248,-124],[1246,-102],[1234,-93],[1204,-94],[1187,-106]],'#9c926f');
  wornApron(c,[[1409,-526],[1425,-532],[1442,-525],[1448,-515],[1447,-503],[1431,-498],[1406,-507]],'#99957c');
  wornApron(c,[[1421,-543],[1423,-550],[1435,-551],[1450,-548],[1464,-538],[1465,-531],[1453,-526],[1434,-531]],'#98967e');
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
  for(const yard of WORK_YARDS){
    const {x,z,width,depth,surface}=yard,paved=surface==='asphalt';
    const boundary=lotBoundary(yard,1),base=paved?'#656962':surface==='clay'?'#927c55':'#a0987d';
    c.save();
    if(paved)patch(c,boundary,base);
    else{
      c.globalAlpha=.34;patch(c,lotBoundary(yard,1.13),base);
      c.globalAlpha=.52;patch(c,boundary,base);
      c.globalAlpha=.67;patch(c,lotBoundary(yard,.91),base);
      c.globalAlpha=.72;patch(c,lotBoundary(yard,.79),base);
      for(let i=0;i<boundary.length;i++){
        const [a,b]=boundary[i],[e,f]=boundary[(i+1)%boundary.length],t=landNoise(i,z);
        oval(c,a+(e-a)*t,b+(f-b)*t,1.1+t*1.6,.4+t*.63,i,i%3?'#757d4b':'#ab9d76');
      }
    }
    outline(c,boundary);c.clip();
    for(let i=0;i<width*depth/7;i++){
      const px=x+(landNoise(x,i)-.5)*width,pz=z+(landNoise(i,z)-.5)*depth;
      c.globalAlpha=.18+.25*landNoise(i,83);oval(c,px,pz,.14+(i%7)*.22,.12+(i%3)*.09,i,paved?'#87887d':i%2?'#c4b69b':'#716e5c');
    }
    c.restore();
  }
  patch(c,[[873,-309],[899,-317],[921,-313],[937,-305],[935,-297],[926,-291],[900,-300]],'#727c49');
  // The turning arcs stay on the ground when a vehicle leaves its bay.
  for(const car of COUNTY_PARKING){
    c.save();c.translate(car.x,car.z);c.rotate(car.heading);
    const yard=workingLotAt(car);
    if(!yard)dirt(c,0,0,2.7,4.4,0,'#938665');
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(side*.83,-2.1);c.bezierCurveTo(side*.83,1.4,side*.83,4.4,side*.83+1.7,6.8);
      c.strokeStyle=yard?.surface==='asphalt'?'#565b54':'#827555';c.lineWidth=.29;c.stroke();
    }
    if(yard?.surface==='asphalt' && car.id!=='bw-fire-appliance'){
      for(const side of [-1,1])stroke(c,[[side*1.65,-2.92],[side*1.65,2.8]],.13,'#bfbda6');
      stroke(c,[[-1.65,-2.92],[1.65,-2.92]],.14,'#bfbda6');
    }
    c.restore();
  }
  // Connect domestic parking with the road through the front gardens.
  for(const [x,z,endX,endZ] of [[767,-296,768,-315],[789,-341,789,-324],[816,-291,818,-315],[842,-327,841,-318],[1030,-500,1032,-483],[1059,-501,1060,-488],[1081,-502,1082,-489]]){
    stroke(c,[[x,z],[x,(z+endZ)/2],[endX,endZ]],3.28,'#a69f85');
    stroke(c,[[x-.72,z],[x-.72,(z+endZ)/2],[endX-.72,endZ]],.35,'#928974');
  }
  for(const r of COUNTY_ROADS){
    const line=r.nodes.map(p=>[p.x,p.z] as Point);
    if(r.surface==='gravel'){
      c.save();c.globalAlpha=.27;stroke(c,line,r.width+4.1,'#888657');
      c.globalAlpha=.46;stroke(c,line,r.width+2.2,'#a79a72');
      c.globalAlpha=.66;stroke(c,line,r.width+.35,'#a99b77');c.restore();
    }else{
      stroke(c,line,r.width+5,'#898c6c');stroke(c,line,r.width+2.55,'#a19a7f');
    }
  }
}
/** One baked land-cover map and a small repeatable detail texture serve the entire county. */
export function countyGround(climate?:CityUniforms) {
  const width=extent.east-extent.west,depth=extent.south-extent.north;
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=Math.round(2048*depth/width);
  const c=canvas.getContext('2d')!,px=canvas.width/width;
  c.scale(px,px);c.translate(-extent.west,-extent.north);c.lineJoin='round';c.lineCap='round';
  c.fillStyle='#4d712e';c.fillRect(extent.west,extent.north,width,depth);
  paintFields(c);paintWater(c);yards(c);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;
  // Screen-space reflections use the county's surveyed water and actual road surfaces.
  const mask=document.createElement('canvas');mask.width=512;mask.height=Math.round(512*depth/width);
  const m=mask.getContext('2d')!;m.scale(mask.width/width,mask.height/depth);m.translate(-extent.west,-extent.north);
  m.fillStyle='#000';m.fillRect(extent.west,extent.north,width,depth);m.lineCap='round';m.lineJoin='round';
  for(const line of DRAINS)stroke(m,line,5,'#999');
  for(const q of POOLS)patch(m,shoreRing(q,.97,0),'#bbb');
  culvertFill(m,'#151515');
  for(const yard of WORK_YARDS)if(yard.surface==='asphalt')patch(m,lotBoundary(yard,1),'#555');
  for(const road of COUNTY_ROADS)stroke(m,road.nodes.map(p=>[p.x,p.z]),road.width,road.surface==='paved'?'#555':'#151515');
  const reflectance=new THREE.CanvasTexture(mask);
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const ctx=tile.getContext('2d')!,pixels=ctx.createImageData(128,128);let rand=37;
  const clumps=Array.from({length:64},(_,i)=>landNoise(i,71));
  const knot=(x:number,z:number)=>clumps[(z%8)*8+(x%8)];
  for(let i=0;i<pixels.data.length;i+=4){
    rand=(Math.imul(rand,1664525)+1013904223)>>>0;
    const x=(i/4)%128,z=Math.floor(i/512);
    const a=x>>4,b=z>>4,tx=(x%16)/16,tz=(z%16)/16;
    const clump=(1-tz)*((1-tx)*knot(a,b)+tx*knot(a+1,b))+tz*((1-tx)*knot(a,b+1)+tx*knot(a+1,b+1));
    const value=77+clump*68+(rand>>>27);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<260;i++){
    const x=landNoise(31,i)*128,z=landNoise(i,71)*128,lean=landNoise(12,i)*3-1.5;
    for(let blade=0;blade<3;blade++){
      ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x+lean+blade-1,z-1.6-(i+blade)%4);
      ctx.strokeStyle=blade===1?'rgba(208,212,164,.68)':'rgba(43,54,36,.62)';ctx.lineWidth=.87;ctx.stroke();
    }
  }
  // Store the wrapped surface slope and blade height together. The fine texture stays
  // in world metres while the large land-cover map supplies the colour of each field.
  const relief=ctx.getImageData(0,0,128,128),heightAt=(x:number,z:number)=>relief.data[4*(((z+128)%128)*128+(x+128)%128)];
  const packed=ctx.createImageData(128,128);
  for(let z=0;z<128;z++)for(let x=0;x<128;x++){
    const i=(z*128+x)*4;
    packed.data[i]=128+(heightAt(x-1,z)-heightAt(x+1,z))*1.75;
    packed.data[i+1]=128+(heightAt(x,z-1)-heightAt(x,z+1))*1.75;
    packed.data[i+2]=heightAt(x,z);packed.data[i+3]=255;
  }
  ctx.putImageData(packed,0,0);
  const grain=new THREE.CanvasTexture(tile);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.anisotropy=2;
  const material=new THREE.MeshStandardMaterial({map,roughness:.96}),clock={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.countyGrain={value:grain};
    shader.uniforms.countySurfaceMask={value:reflectance};
    shader.uniforms.bankTime=clock;
    shader.vertexShader='varying vec2 countyGroundUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncountyGroundUV=position.xy;');
    shader.fragmentShader='uniform sampler2D countyGrain,countySurfaceMask; uniform float bankTime; varying vec2 countyGroundUV;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 turf=texture2D(countyGrain,countyGroundUV/9.6).rgb;
        float coarse=texture2D(countyGrain,countyGroundUV.yx/27.3).b;
        float water=max(smoothstep(-.015,.045,diffuseColor.b-diffuseColor.r),
          smoothstep(.48,.62,texture2D(countySurfaceMask,vMapUv).r));
        float green=smoothstep(.008,.065,diffuseColor.g-diffuseColor.r)*(1.-water);
        float blade=(turf.b-.49)*1.28+(coarse-.49)*.75;
        diffuseColor.rgb*=1.+blade*mix(vec3(.89),vec3(1.34,.96,.71),green)*(1.-.85*water);
        if(water>.35){
          float wave=dot(countyGroundUV,vec2(.64,5.3))+bankTime*1.5+coarse*6.;
          float crest=smoothstep(.67,.98,sin(wave))*smoothstep(.43,.65,turf.b);
          diffuseColor.rgb+=water*crest*vec3(.018,.029,.022);
        }
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 slope=(turf.rg-.5)*mix(.86,1.45,green)*(1.-.94*water);
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      `);
  };
  applyCountyWeather(material,climate,'ground');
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
  return {mesh,reflectance,clock,dispose(){geo.dispose();material.dispose();map.dispose();grain.dispose();reflectance.dispose();}};
}
