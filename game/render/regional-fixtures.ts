import type { CityBatch } from './city';
import { Finish } from './city-surfaces';
import type { Fixture } from '../regions/streetscape';
import { ICE_CHUTE } from '../regions/coast-and-charter';
import { member, partsAt } from './structural-members';
import { BOARDWALK_DECKS, splitBoardwalkWater } from '../boardwalk';

function fishingBoat(batch:CityBatch,f:Fixture){
  const {x,z,width:w,depth:d,ink}=f,part=partsAt(batch.box.bind(batch),x,z);
  const loading=Math.abs(x-ICE_CHUTE.hold.x)<w/2&&Math.abs(z-ICE_CHUTE.hold.z)<d/2;
  const hull=loading?0x426f6a:0x70675b,deck=0xa18b69;
  const stations=[[-.50,.045],[-.425,.53],[-.29,.84],[-.11,.99],[.25,1],[.465,.91],[.5,.74]];
  for(let i=1;i<stations.length;i++){
    const [a,aw]=stations[i-1],[b,bw]=stations[i],width=w*Math.max(aw,bw),length=(b-a)*d,center=(a+b)*d/2;
    const taper=[Math.min(aw,bw)/Math.max(aw,bw),1,0,0,aw<bw?'back':'front'] as const;
    part(0,center,width*.97,length,.0,.45,0x8b5445,Finish.paint,taper);
    part(0,center,width,length,.45,1.39,hull,Finish.paint,taper);
    part(0,center,width*1.02,length,1.22,1.38,0xc8bda0,Finish.paint,taper);
    part(0,center,width*.92,length,1.38,1.49,deck,Finish.weatherboard,taper);
    for(const side of [-1,1]){
      member(part,[side*aw*w*.49,1.64,a*d],[side*bw*w*.49,1.64,b*d],.14,.22,[0x966d49,Finish.paint]);
      if(i<=3){
        part(side*aw*w*.45,a*d,.12,.12,1.58,2.26,0x738780,Finish.steel);
        member(part,[side*aw*w*.45,2.21,a*d],[side*bw*w*.45,2.21,b*d],.10,.10,[0xbdbd9f,Finish.steel]);
      }
    }
  }
  const cabin=d*.24;
  part(0,cabin,w*.66,d*.24,1.49,3.75,0xc2bda1,Finish.weatherboard);
  for(const side of [-1,1]){
    part(side*w*.336,cabin,.09,d*.185,2.55,3.35,0x516b6c,Finish.glass);
    part(side*w*.342,cabin,.11,.12,2.52,3.37,0xb1a582,Finish.paint);
    for(let i=0;i<3;i++)part(side*w*.162*(i-1),cabin+side*d*.122,w*.14,.12,2.54,3.43,0x536f70,Finish.glass);
    for(const dz of [-.22,.08,.32])part(side*w*.51,d*dz,.38,.83,.60,1.43,0x36423e,Finish.paint,[.69,.84,0,0]);
  }
  part(0,cabin,w*.76,d*.275,3.70,3.99,ink,Finish.zinc);
  part(-w*.11,cabin,w*.25,d*.086,4,4.19,0x626f65,Finish.paint);
  part(-w*.11,cabin,w*.21,d*.065,4.18,4.26,0x95a9a4,Finish.glass);
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,b=(j+1)*Math.PI/5,cx=w*.20,cz=cabin+d*.023;
    member(part,[cx+.60*Math.cos(a),4.10,cz+.60*Math.sin(a)],
      [cx+.60*Math.cos(b),4.10,cz+.60*Math.sin(b)],.22,.18,[j%3===0?0xe8dbb5:0xb56841,Finish.paint]);
  }
  const mast=d*.075;
  part(0,mast,.22,.23,1.5,6.5,0xa28b66,Finish.paint);
  part(0,mast,2.3,.16,5.67,5.88,0xb89d75,Finish.paint);
  for(const side of [-1,1])member(part,[0,6.27,mast],[side*w*.41,1.65,d*.28],.065,.07,[0x5b6259,Finish.steel]);
  part(0,-d*.34,1.45,1.12,1.5,1.9,0x64716a,Finish.steel);
  for(const side of [-1,1])part(side*.59,-d*.34,.28,1.24,1.72,2.15,0x8a6d51,Finish.paint);
  if(loading){
    for(const station of [-.32,.36])member(part,[-w*.42,1.63,d*station],[1856.5-x,.84,d*station*1.44],.10,.10,[0xa09173,Finish.paint]);
  }else{
    part(0,-d*.06,w*.45,d*.21,1.49,1.88,0x555f53,Finish.paint);
    for(let i=0;i<4;i++)part(0,-d*.13+i*.78,w*.39,.17,1.81,1.94,0xb29b76,Finish.paint);
    part(0,-d*.70,.90,.90,.16,.91,0xb77c51,Finish.paint,[.55,.55,0,0]);
    member(part,[0,1.67,-d*.44],[0,.64,-d*.70],.09,.09,[0x8f8668,Finish.paint]);
  }
}
export function dressFixture(batch:CityBatch,f:Fixture,plate:(text:string,x:number,y:number,z:number,w:number)=>void){
 const b=batch.box.bind(batch),{x,z,width:w,depth:d,height:h,ink:c}=f;
 switch(f.kind){
 case 'loading-dock':
   b(c,x,h/2,z,w,h,d,0,0,Finish.civicStone);
   b(0xbda56d,x,h+.02,z+d/2-.13,w-.16,.055,.21,0,0,Finish.roadPaint);
   for(const side of [-1,1])b(0x404b48,x+side*w*.31,h*.52,z+d/2,.56,h*.69,.12,0,0,Finish.steel);
   break;
 case 'lodging-stairs':{
   const part=partsAt(b,x,z),count=18;
   for(let i=0;i<count;i++)part(0,d/2-(i+.5)*d/count,w,d/count+.03,0,(i+1)*h/count,c,Finish.weatherboard);
   for(const side of [-1,1]){
     for(let i=0;i<=count;i+=3){
       const y=Math.min(h,(i+1)*h/count);
       part(side*w*.47,d/2-i*d/count,.10,.12,y,y+.91,0x687a73,Finish.steel);
     }
     member(part,[side*w*.47,1.14,d/2],[side*w*.47,h+.91,-d/2],.13,.13,[0x76897e,Finish.steel]);
   }
   break;
 }
 case 'trestle':
   for(const a of [-1,1])for(const e of [-1,1]){
     const px=x+a*w*.43,pz=z+e*d*.43;
     b(0xa2987e,px,.16,pz,.67,.32,.67,0,0,Finish.civicStone);
     b(c,px,h/2,pz,.37,h,.37,0,0,Finish.steel);
   }
   for(const side of [-1,1])b(c,x,h-.23,z+side*d*.43,w+.45,.36,.41,0,0,Finish.steel);
   b(c,x,h-.04,z,w+.45,.2,d+.18,0,0,Finish.steel);break;
 case 'market-stall':
   b(c,x,h*.51,z,w*.96,h*.92,d*.93,0,0,Finish.weatherboard);
   b(0x565b4e,x,h,z,w,.13,d,0,0,Finish.steel);break;
 case 'mailbox':
   b(0x795f47,x,.47,z,.15,.92,.17);b(c,x,.98,z,w,.32,d);
   b(0xac5748,x+w*.52,1.13,z+.06,.07,.24,.12);break;
 case 'oil-tank':
   for(const dx of [-.32,.32])b(0x545a51,x+dx*w,.27,z,.16,.54,d*.8);
   b(c,x,.51,z,w,.45,d*.85);b(c,x,.91,z,w, .51,d,0,0,Finish.steel);
   b(c,x,1.28,z,w*.96,.35,d*.88);b(0x59645a,x+w*.32,1.53,z,.28,.17,.26);break;
 case 'clothesline':
   for(const side of [-1,1])b(0x76664e,x+side*w*.48,h/2,z,.13,h,.13);
   b(0x716e5b,x,h-.11,z,w*.97,.046,.05);
   for(let i=0;i<4;i++)b([0xc8ba94,0x829a9d,0xbfa79a,0xd2cdad][i],x-w*.3+i*w*.19,h-.53+(i%2)*.13,z,.7,.8-(i%2)*.22,.07);
   break;
 case 'schoolyard':
   b(c,x,.006,z,w,.10,d,0,0,Finish.asphalt);
   for(const side of [-1,1]){
     b(0xd4caa3,x+side*(w/2-1),.07,z,.13,.027,d-2,0,0,Finish.roadPaint);
     b(0xd4caa3,x,.07,z+side*(d/2-1),w-2,.027,.14,0,0,Finish.roadPaint);
     const baseline=z+side*(d/2-.7);
     b(0x75796f,x,h/2,baseline,.2,h,.2);b(0xd5d0b5,x,h-.2,baseline-side*.29,1.86,.94,.14);
     b(0x9b6243,x,h-.49,baseline-side*.58,.53,.095,.44);
     for(const edge of [-1,1])b(0xd4caa3,x+edge*2,.07,z+side*(d/2-2.6),.12,.026,3.1,0,0,Finish.roadPaint);
     b(0xd4caa3,x,.07,z+side*(d/2-4.1),4,.026,.12,0,0,Finish.roadPaint);
   }
   b(0xd4caa3,x,.07,z,w-2,.026,.13,0,0,Finish.roadPaint);break;
 case 'flagpole':
   b(c,x,h/2,z,.18,h,.18);b(0x667d86,x+.72,h-.65,z,1.38,.78,.075);
   b(0xc8b994,x+.72,h-.62,z+.044,.4,.3,.024);
   b(0x9c9684,x,.15,z,.72,.3,.72);break;
 case 'apron':b(c,x,.012,z,w,.095,d,0,0,Finish.setts);for(const k of [-1,0,1])b(0xb3ac94,x+k*w*.25,.067,z,.16,.013,d*.67,0,0,Finish.roadPaint);break;
 case 'parcel':b(c,x,.001,z,w,.093,d,0,0,Finish.paving);for(let i=0;i<3;i++)b(0x7b8056,x-w*.32+i*w*.3,.16,z,.55,.22,d*.7,0,0,Finish.foliage);break;
 case 'stream':b(c,x,.01,z,w,.12,d);for(const s of [-1,1])b(0x848a63,x+s*w*.48,.09,z,.57,.19,d);break;
 case 'bench':{
   const alongX=w>=d;
   b(c,x,.53,z,w,.27,d);
   for(const k of [-1,1])b(0x545e54,x+(alongX?k*w*.38:0),.25,z+(alongX?0:k*d*.38),alongX?.25:w*.83,.52,alongX?d*.83:.25);
   b(c,x+(alongX?0:w*.4),.88,z+(alongX?d*.4:0),alongX?w:.13,.45,alongX?.13:d);
   break;
 }
 case 'fence':{
   const alongX=w>=d,length=Math.max(w,d),spans=Math.ceil(length/2.7);
   for(let i=0;i<=spans;i++){const t=length*(i/spans-.5);b(c,x+(alongX?t:0),h/2,z+(alongX?0:t),.17,h,.19);}
   for(const y of [.38,h-.2])b(c,x,y,z,alongX?w:.17,.17,alongX?.17:d);break;
 }
 case 'trolley':b(0x52635f,x,.28,z,w,.3,d);for(const k of [-1,1])b(c,x+k*w*.42,.88,z,.17,1.32,d);b(c,x,1.48,z+d*.42,w,.23,.24);b(0x96967c,x,.72,z,w*.75,.62,d*.56);break;
 case 'boiler':
   b(c,x,h*.48,z,w,h*.95,d,0,0,Finish.steel,[.85,.85,0,0]);for(const y of [.16,.48,.78,.98])b(0x596761,x,h*y,z,w+.35,.2,d+.36);
   b(0x969387,x,h+.4,z,w*.6,.7,d*.62,0,0,Finish.zinc);break;
 case 'canopy':case 'shelter':{
   const stripes=Math.ceil(w/2.1);
   for(let i=0;i<stripes;i++)b(i%2&&f.kind==='canopy'?0xd3bfa0:c,x-w/2+(i+.5)*w/stripes,h,z,w/stripes+.01,.28,d,0,0,Finish.zinc);
   for(const a of [-1,1])for(const e of [-1,1])b(0x726e60,x+a*(w/2-.3),h/2,z+e*(d/2-.3),.38,h,.38,0,0,Finish.steel);
   if(f.kind==='shelter'){b(c,x,.56,z+.6,w*.68,.25,.75);b(0xc3baa0,x,h*.58,z+d*.39,w*.65,h*.58,.18);}
   break;}
 case 'wall':b(c,x,h/2,z,w,h,d,0,0,Finish.brick);b(0xb2a18a,x,h+.08,z,w+.26,.18,d+.25,0,0,Finish.limestone);break;
 case 'steps':for(let i=0;i<6;i++)b(c,x,(i+1)*h/12,z-d/2+(i+.5)*d/6,w,(i+1)*h/6,d/6,0,0,Finish.limestone);break;
 case 'field':b(c,x,.004,z,w,.09,d,0,0,Finish.lawn);for(let dx=-w/2+2;dx<w/2;dx+=3.1)b(0x716347,x+dx,.055,z,.33,.048,d-.66);break;
 case 'hedge':b(c,x,h/2,z,w,h,d,0,0,Finish.foliage);break;
 case 'tree':b(0x695f4e,x,h*.25,z,.49,h*.50,.49);b(c,x,h*.66,z,w,h*.54,d,0,0,Finish.foliage,[.66,.76,.04,0]);b(c,x+w*.18,h*.87,z-.36,w*.56,h*.23,d*.67,0,0,Finish.foliage);break;
 case 'pen':for(const side of [-1,1]){for(const y of [.48,1.03]){b(c,x,y,z+side*d/2,w,.22,.17);b(c,x+side*w/2,y,z,.17,.22,d);}for(const s of [-1,1])b(c,x+s*w/2,.7,z+side*d/2,.4,1.4,.4);}break;
 case 'pumpjack':b(0x5a6456,x,.4,z,w,.7,d);b(c,x,h*.47,z,1.15,h*.85,1.25);b(0xa48552,x,h,z,w,.66,1.06);b(0x6e7665,x+w*.37,h*.62,z,.28,h*.67,.28);break;
 case 'kiosk':b(c,x,h/2,z,w,h,d,0,0,Finish.weatherboard);b(0x4e5a55,x,h+.17,z,w+.5,.35,d+.5);b(0x494d45,x,h*.65,z+d/2,w*.66,h*.36,.12);break;
 case 'beach':b(c,x,-.12,z,w,.26,d+.04,0,0,Finish.setts);break;
 case 'tide':
   // Water and collision share the deck cut; no tide can cover the timber.
   for(const wet of splitBoardwalkWater({...f,depth:d+.04}))b(c,wet.x,.008,wet.z,wet.width,.08,wet.depth);
   for(let i=0;i<4;i++){
     const px=x-w*.37+i*1.2,pz=z-7+i*4;
     if(BOARDWALK_DECKS.some(deck=>Math.abs(px-deck.x)<deck.width/2+.1&&Math.abs(pz-deck.z)<deck.depth/2+1.2))continue;
     b(0x8aa4a0,px,.056,pz,.17,.05,2.3);
   }
   break;
 case 'jetty':b(c,x,-.02,z,w,.38,d,0,0,Finish.weatherboard);for(let dz=-d/2+2;dz<d/2;dz+=7)for(const side of [-1,1])b(0x615e52,x+side*w*.48,.4,z+dz,.47,1.05,.47);break;
 case 'boat':fishingBoat(batch,f);break;
 case 'crate':b(c,x,h/2,z,w,h,d,0,0,Finish.weatherboard);for(const k of [-1,1])b(0x93856b,x+k*w*.37,h+.05,z,.23,.08,d);break;
 case 'arch':for(const k of [-1,1]){b(c,x,h*.39,z+k*d*.45,w,h*.78,2.2,0,0,Finish.brick);for(let i=0;i<3;i++)b(c,x,h*(.76+i*.07),z+k*d*(.4-i*.08),w,h*.1, d*.19,0,0,Finish.brick);}b(0x796759,x,h,z,w+.6,.8,d+5.9);for(const k of [-1,1])b(0x535953,x+k*1.22,h+.52,z,.18,.25,d+5.9);break;
 case 'tram':b(0x484a42,x,.55,z,w-1,.8,d-1);b(c,x,1.4,z,w,1.46,d);b(0xb3b4a0,x,2.47,z,w-.1,.9,d-.44,0,0,Finish.sash);b(0x8f826d,x,h,z,w+.19,.3,d+.13);break;
 case 'clock':b(c,x,h*.46,z,.8,h*.92,.8);b(0xd2c5a5,x,h-.2,z,2.1,2.1,1.5);b(0x424d43,x,h+.06,z+.8,.13,.9,.1);break;
 }
 if(f.caption)plate(f.caption,x,h+.32,z+Math.min(d*.38,2.1),Math.min(w+2,Math.max(5,f.caption.length*.55)));
}
