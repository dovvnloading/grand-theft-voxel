import * as THREE from 'three';
import type { Lot } from '../regions/atlas';
import { ICE_CHUTE, strandBooths } from '../regions/coast-and-charter';
import type { CityBatch } from './city';
import { Finish } from './city-surfaces';

type Lettering = (group:THREE.Group,text:string,x:number,y:number,z:number,width:number,ink?:string,ground?:string,front?:number,pitch?:number)=>void;
type Piece = [x:number,y:number,z:number,w:number,h:number,d:number,color:number];
export interface RegionalStreetShift {
  time:number;summer:boolean;closingAge:number;still:boolean;steady?:boolean;casesReady:boolean;morning:boolean;canteenOpen:boolean;
}
export type StreetActivity = (shift:RegionalStreetShift)=>void;

/** A counter, a rack of shutters or a whole bank of windows makes one draw call. */
function pieces(parts:Piece[],luminous=false){
  const material=luminous?new THREE.MeshBasicMaterial({toneMapped:false}):new THREE.MeshStandardMaterial({roughness:.78});
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,parts.length);
  const matrix=new THREE.Matrix4(),tint=new THREE.Color();
  parts.forEach(([x,y,z,w,h,d,color],i)=>{
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));
  });
  mesh.computeBoundingSphere();return mesh;
}

export function netmarketChute(batch:CityBatch,tile:THREE.Group,sign:Lettering):StreetActivity{
  const b=batch.box.bind(batch),{outlet,hold}=ICE_CHUTE;
  const startY=8.35,endY=2.65,run=hold.x-outlet.x,drop=startY-endY;
  const length=Math.hypot(run,drop),chute=new THREE.Group();
  chute.position.set(outlet.x,startY,outlet.z);chute.rotation.z=-Math.atan2(drop,run);tile.add(chute);
  const channel:Piece[]=[
    [length/2,0,0,length,.23,2.38,0x777f7a],
    [length/2,.26,-1.21,length,.78,.16,0xb3b8a3],
    [length/2,.26,1.21,length,.78,.16,0xa6ad9b],
  ];
  for(let i=1;i<length;i+=3.3)channel.push([i,-.19,0,.23,.20,2.73,0x555e59]);
  chute.add(pieces(channel));
  b(0x8a9893,outlet.x-1.2,startY+1,outlet.z,4.6,3.4,3.9,0,0,Finish.zinc);
  b(0x506762,outlet.x+.57,startY+.84,outlet.z,1.73,1.86,2.57,0,0,Finish.steel);
  for(const side of [-1,1]){
    b(0x774e3d,hold.x+side*2,1.72,hold.z,.29,.40,4.8,0,0,Finish.weatherboard);
    b(0x775945,hold.x,1.72,hold.z+side*2.31,4.25,.40,.26,0,0,Finish.weatherboard);
  }
  b(0xb8c9c0,hold.x,1.62,hold.z,3.64,.15,4.25,0,0,Finish.zinc);
  // The loader drops the ice into the open forward hold, clear of the mast and wheelhouse.
  const feed=pieces([[0,0,0,1.09,.64,1.22,0xdae5df],[0,0,0,.87,.51,1.04,0xc8d9d6],[0,0,0,.67,.48,.87,0xe0e9dd]]);
  feed.frustumCulled=false;chute.add(feed);
  b(0x536c69,1841,10.35,343,4.1,.53,4.3,0,0,Finish.zinc);
  for(const side of [-1,1])b(0x92978a,1856.2,1.28,350.8+side*.67,.17,2.7,.17,0,0,Finish.steel);
  for(let rung=0;rung<6;rung++)b(0xb0ac92,1856.2,.30+rung*.41,350.8,.18,.11,1.45);
  for(let i=0;i<7;i++)b(i%2?0xf2d6a1:0x9c6048,1856.7,.38+i*.31,354,.47,.30,.49);
  sign(tile,'BERTH  2  •  ICE',1852.4,3.4,345.15,5.7,'#e8e7d0','#426263',1,.83);
  const speeds=[1.09,.87,.67],matrix=new THREE.Matrix4();
  return ({time,still})=>{
    const clock=still?1.2:time;
    for(let i=0;i<feed.count;i++){
      const phase=(clock+i*.38)%5.1,travel=Math.min(length,.6+phase*(3.7+phase*.74));
      const falling=Math.max(0,phase-3.79),scale=phase<4.16?speeds[i]:0;
      matrix.makeScale(scale,scale*.62,scale*1.08).setPosition(travel,.40-falling*falling*9,(i-1)*.39);
      feed.setMatrixAt(i,matrix);
    }
    feed.instanceMatrix.needsUpdate=true;
  };
}

export function strandArcade(batch:CityBatch,tile:THREE.Group,l:Lot,sign:Lettering):StreetActivity{
  const b=batch.box.bind(batch),{x,z,width:w,depth:d,front:f,height:h}=l;
  const face=z+f*d/2,named=l.id==='salt-arcade',booths=strandBooths(l),pitch=(w-1.7)/booths.length;
  const screens:Piece[]=[],summers:Piece[]=[];
  b(0x90816c,x,.065,face+f*1.87,w+.53,.16,3.74,0,0,Finish.weatherboard);
  for(const [i,booth] of booths.entries()){
    const px=booth.x,tone=[0x91a298,0xa9907e,0x8d9aa2][(l.variant+i)%3];
    b(0x4c5450,px,1.68,face+f*.22,pitch-.37,2.94,.23,0,0,Finish.steel);
    b(0x756e5d,px,3.37,face+f*.52,pitch-.15,.44,.77,0,0,Finish.zinc);
    // Exterior storm lids fold over the counters. Their ridged backs face the road in October.
    for(let j=0;j<6;j++)screens.push([px,1.15+j*.285,face+f*(3.26-j*.30),booth.width-.09,.34,.42,tone]);
    screens.push([px,1.10,face+f*3.43,booth.width-.02,.17,.17,0x526561],
      [px,1.23,face+f*3.49,1.02,.16,.12,0x94795c]);
    summers.push([px,1.04,booth.z,pitch-.46,.19,booth.depth,0xc69875]);
    for(let j=-1;j<=1;j++)summers.push([px+j*pitch*.23,1.55,face+f*2.45,.57,.89,.49,[0xd4a36f,0x8aa39d,0xb78378][j+1]]);
    const upperY=h*.66;
    b(0x647371,px,upperY,face+f*.27,2.34,1.97,.28);
    b(i%2?0xbdac8b:0x90a4a0,px,upperY,face+f*.43,1.92,1.58,.10,i%2?.14:0);
    b(0x786e5b,px,upperY,face+f*.50,.10,1.60,.08);
    b(0x776c59,px,upperY-.99,face+f*1.03,pitch-.46,.19,2.0,0,0,Finish.weatherboard);
    for(const side of [-1,1])b(0x5a6c68,px+side*(pitch*.42),upperY-.32,face+f*1.90,.13,1.31,.15);
    b(0x6c7971,px,upperY+.23,face+f*1.90,pitch-.37,.14,.16);
    for(let j=0;j<2;j++){
      const clothX=px+(j-.55)*.91;
      b([0xb5c9c4,0xc9ad94,0xa097a4,0xb9b48e][(i+j+l.variant)%4],clothX,upperY-.27+j*.10,face+f*1.99,.73,.9-j*.21,.12);
    }
  }
  if(named){
    b(0x79897f,x-w/2-1.01,5.01,682.0,2.1,.22,1.6,0,0,Finish.weatherboard);
    b(0x576e67,x-w/2-.13,6.13,682.1,.23,2.18,1.25,0,0,Finish.paint);
    sign(tile,'WEEKLY ROOMS  ↖',x-w*.31,3.14,face+f*3.37,8.7,'#e7dabc','#5d6864',f,1.17);
    // The stepped enamel fascia and the laundry on the flat roof identify the two tenants from a moving car.
    b(0xb79381,x,h+.58,face-.93,w*.88,.81,2.34,0,0,Finish.deco);
    b(0x587c76,x,h+.97,face-1.13,w*.72,.73,2.42,0,0,Finish.deco);
    b(0xc8b191,x,h+1.33,face-1.26,w*.52,.38,2.33,0,0,Finish.deco);
    sign(tile,'PALACE  STRAND',x,h+2.08,face-1.22,18.5,'#f0d9b1','#664e4b',1,1.39);
    for(const side of [-1,1]){
      b(0x6c7a71,x+side*5.8,h+1.25,z-3.2,.18,2.14,.19);
      b(0xb1aa90,x+side*4.8,h+.89,z-2.98,1.65,1.45,.45,0,0,Finish.weatherboard);
    }
    b(0x817e6b,x,h+2.13,z-3.2,11.65,.09,.11);
    for(let j=0;j<5;j++)b([0xc4c9b4,0x859eab,0xbca184,0xbeaba6,0x91a998][j],x-3.5+j*1.72,h+1.61,z-2.95,1.25,.98,.62);
    b(0x95988b,x+w*.32,h+.89,z-4,2.4,.74,2.7,0,0,Finish.skylight);
  }
  const winter=pieces(screens),summerCounter=pieces(summers);tile.add(winter,summerCounter);
  return ({summer})=>{winter.visible=!summer;summerCounter.visible=summer;};
}

export function charterExchange(batch:CityBatch,tile:THREE.Group,l:Lot,sign:Lettering):StreetActivity{
  const b=batch.box.bind(batch),{x,z,width:w,depth:d,height:h}=l,front=z+d/2;
  const panes:Piece[]=[],override:number[]=[],lit=[0xb5a47c,0x84958d,0xab956f,0x697974,0xc3ad81,0x61716c,0x9aa99c],dark=0x374348;
  function ring(width:number,depth:number,y:number,floor:number){
    const long=Math.floor(width/4.6),short=Math.floor(depth/4.6);
    for(const side of [-1,1]){
      for(let i=0;i<long;i++){
        const px=x+((i+.5)/long-.5)*(width-1.30);
        const paneWidth=(width-1.3)/long-.77,face=z+side*(depth/2+.13);
        panes.push([px,y,face,paneWidth,1.85,.20,lit[(floor*3+i*i+i+side+2)%lit.length]]);
        override.push(i===long-1&&side===1?-1:floor);
        b(0x586461,px+.31,y,face+side*.125,.11,1.93,.09,0,0,Finish.steel);
        b(0x73796e,px,y+.41,face+side*.13,paneWidth,.12,.1);
        if((i*7+floor*3)%5===0)b(0x7b8174,px-paneWidth*.26,y+.32,face+side*.14,paneWidth*.47,1.12,.09,0,0,Finish.steel);
      }
      for(let i=0;i<short;i++){
        const pz=z+((i+.5)/short-.5)*(depth-1.25);
        panes.push([x+side*(width/2+.13),y,pz,.20,1.85,(depth-1.25)/short-.8,lit[(floor+i+1)%lit.length]]);
        override.push(floor);
      }
      b(0x87897d,x,y-1.09,z+side*(depth/2+.09),width,.22,.37,0,0,Finish.limestone);
      b(0x87897d,x+side*(width/2+.09),y-1.09,z,.37,.22,depth,0,0,Finish.limestone);
    }
  }
  const floors=Math.floor((h-5)/3.5);
  for(let floor=0;floor<floors;floor++)ring(w,d,6.7+floor*3.5,floor);
  ring(w*.69,d*.69,h+2.7,floors);
  const windows=pieces(panes,true),tint=new THREE.Color();tile.add(windows);
  b(0xd1c29d,x,2.31,front+.33,10.8,3.53,.26,.26,0,Finish.sash);
  for(const dx of [-3.7,0,3.7])b(0x685f50,x+dx,2.31,front+.52,.18,3.6,.22);
  sign(tile,'BOND OFFICE  •  EXCHANGE',x,4.19,front+5.66,15,'#efe2bd','#3c574e',1,.89);
  let previous=-1;
  return ({closingAge})=>{
    const closed=Math.min(floors+1,Math.max(0,Math.floor((closingAge-4)/3.4)+1));
    if(closed===previous)return;
    previous=closed;
    panes.forEach((pane,i)=>{
      const floor=override[i],off=floor>=0&&floor>floors-closed;
      windows.setColorAt(i,tint.setHex(off?dark:floor<0?0x9a997e:pane[6]));
    });
    windows.instanceColor!.needsUpdate=true;
  };
}

export function foundersSupper(batch:CityBatch,tile:THREE.Group,l:Lot,sign:Lettering):StreetActivity{
  const b=batch.box.bind(batch),front=l.z+l.depth/2;
  // Keep the center of the market loading apron clear for the M25 exhibition cases.
  for(const [x,w,cloth] of [[895,10,0x92714d],[924.6,8.1,0x617f73]] as const){
    b(cloth,x,3.28,front+1.77,w,.31,3.50,0,0,Finish.zinc);
    for(const side of [-1,1])b(0x696d5e,x+side*(w/2-.25),2.69,front+.64,.21,1.05,1.25,0,0,Finish.steel);
    b(0xf2ca84,x,3.1,front+3.36,w*.67,.14,.17,.41);
  }
  b(0x5c6c61,892.0,1.42,front+.17,2.35,2.8,.29);
  b(0xcabe90,892.0,1.73,front+.36,1.80,1.15,.09,.15);
  sign(tile,'UNION SUPPER',895,3.54,front+3.05,9.65,'#f3dbac','#664a40',1,.88);
  sign(tile,'COFFEE  •  BATTERIES',924.6,3.51,front+3.16,9,'#e9dec0','#436559',1,.90);
  for(const side of [-1,1]){
    b(0xb0aca1,924.15+side*.49,1.55,-2130.92,.64,1.02,.62,0,0,Finish.zinc);
    b(0x595c53,924.15+side*.49,2.08,-2130.92,.67,.14,.65);
  }
  for(let i=0;i<4;i++)b(i%2?0xa37d49:0x957649,926+i*.23,1.29,-2130.84,.18,.43,.22);
  const cases:Piece[]=[];
  for(const cx of [913.65,915.35]){
    cases.push([cx,.90,-2131.94,1.18,.67,.85,0x465455],[cx,1.24,-2131.94,1.20,.13,.87,0x8e9b92],
      [cx,1.32,-2131.94,1.01,.05,.69,0x53615e],[cx,1.38,-2131.94,.46,.10,.16,0xc1b292]);
    for(const side of [-1,1])cases.push([cx+side*.45,.91,-2131.50,.12,.40,.06,0xaab3a3]);
  }
  const flightCases=pieces(cases);tile.add(flightCases);
  return ({casesReady})=>{flightCases.visible=casesReady;};
}
