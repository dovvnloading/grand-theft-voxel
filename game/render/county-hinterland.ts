import { COUNTY_PLANTS, countySurface } from '../bellwether';
import { DRAINS, FIELD_PARCELS, POOLS, landNoise, poolBank, tidalEdge, type CountyPlant, type Point } from '../county-land';
import { countyYard } from '../county-places';
import { timberBetween, type CountyBox } from './county-frontages';
import { RuralFinish as F } from './county-materials';

const oak=0x736047,trim=0xd0bf94,iron=0x61716b;
export function ruralTree(b:CountyBox,p:CountyPlant){
  const {x,z,size:s,kind}=p,v=landNoise(x,z);
  if(kind==='hedge'){
    b(x,.67*s,z,3.1*s,1.34*s,1.8*s,v>.5?0x728250:0x60774f,v*2,0,F.leaf);
    b(x+.73*s,1.03*s,z-.3*s,1.94*s,1.17*s,1.45*s,0x89925b,.43+v,0,F.leaf);return;
  }
  const pine=kind==='pine',apple=kind==='apple',willow=kind==='willow';
  const h=(pine?9.2:apple?3.65:willow?6.2:6.75)*s;
  b(x,h*.29,z,.58*s,h*.58,.62*s,oak,v,0,F.bark);
  if(pine){
    for(let tier=0;tier<4;tier++){
      const radius=(3.4-tier*.71)*s,y=h*(.35+tier*.163);
      b(x,y,z,radius*1.5,h*.21,radius, [0x435e50,0x506b57,0x627b60,0x778b69][tier],v+tier*.38,0,F.leaf);
      b(x,y+h*.05,z,radius,h*.23,radius*1.5,[0x435e50,0x506b57,0x627b60,0x778b69][tier],v+tier*.38,0,F.leaf);
    }
    b(x,h*.99,z,.58*s,1.4*s,.6*s,0x728566,v,.04,F.leaf);return;
  }
  const spread=(apple?1.82:willow?3.4:2.9)*s;
  const palette=willow?[0x65816b,0x809279,0x94a485]:apple?[0x728346,0x8a9148,0xa39953]:v>.52?[0x93733e,0xae864b,0xc39b59]:[0x66774a,0x7d8752,0x9b9658];
  for(let i=0;i<5;i++){
    const angle=v*5+i*2.399,dx=Math.cos(angle)*spread*.74,dz=Math.sin(angle)*spread*.69;
    const tier=i<3?.60:.80;
    if(i<3)timberBetween(b,[x,h*.32,z],[x+dx,h*tier,z+dz],.23*s,oak);
    const size=spread*(1.06+(i%3)*.19);
    b(x+dx,h*tier,z+dz,size,(willow?2.6:1.85)*s,size*.91,palette[i%3],angle,0,F.leaf);
    if(willow)b(x+dx*1.35,h*.42,z+dz*1.35,size*.52,h*.45,size*.42,palette[i%2],angle,.08,F.leaf);
    if(apple && i%2===0)b(x+dx*1.46,h*tier-.36,z+dz*1.56,.29,.28,.29,0xb4613c,angle);
  }
}
function rail(b:CountyBox,a:Point,e:Point,height=1.15){
  const n=Math.ceil(Math.hypot(e[0]-a[0],e[1]-a[1])/3.8);
  for(let i=0;i<=n;i++)b(a[0]+(e[0]-a[0])*i/n,height/2,a[1]+(e[1]-a[1])*i/n,.17,height,.18,oak);
  for(const y of [.42,.88])timberBetween(b,[a[0],height*y,a[1]],[e[0],height*y,e[1]],.095,0x9a8868);
}
function stack(b:CountyBox,x:number,z:number,count:number){
  for(let i=0;i<count;i++){
    const cx=x+(i%4)*.72,cy=.31+Math.floor(i/4)*.58;
    b(cx,cy,z,.70,.61,4.8,0x76644d,.035,0,F.bark);
    b(cx+.09,cy,z+2.41,.61,.52,.08,0xc2a477,.035);
  }
  for(const dz of [-1.64,1.64])b(x+1.07,count>4?1.2:.63,z+dz,3.03,.11,.15,iron);
}
function shelter(b:CountyBox,x:number,z:number){
  for(const dx of [-2.7,2.7])for(const dz of [-1.8,1.8])b(x+dx,1.2,z+dz,.22,2.4,.22,oak);
  b(x,2.55,z,6.25,.19,4.6,0x839084,0,.09,F.tin);
}
function orchard(b:CountyBox){
  // Picking ladder, orchard bins and cider press on the packing-house apron.
  for(const dx of [-.47,.47])timberBetween(b,[903+dx,.04,-621],[904+dx,3.1,-621.3],.13,trim);
  for(let i=1;i<8;i++)b(903+i*.115,.37*i,-621-i*.035,1.07,.095,.14,trim);
  for(let i=0;i<6;i++){
    const x=910+i%3*1.55,z=-626+Math.floor(i/3)*1.42;
    b(x,.48,z,1.36,.94,1.18,0x9c8057,0,0,F.board);
    for(let j=0;j<6;j++)b(x-.4+j%3*.38,.99,z-.25+Math.floor(j/3)*.42,.29,.26,.3,j%3?0xaf603d:0xb08f4b,j);
  }
  shelter(b,929,-622);b(929,.78,-622,2.86,.25,1.8,oak);
  for(const dx of [-1.13,1.13])b(929+dx,1.55,-622,.22,2.55,.24,oak);
  b(929,2.72,-622,2.6,.26,.37,oak);b(929,1.95,-622,.19,1.5,.2,iron);b(929,1.27,-622,1.63,.52,1.22,0x997247);
}
function allotments(b:CountyBox){
  for(let j=0;j<4;j++)for(let i=0;i<5;i++){
    if(i===2 && j===2)continue;
    const x=1559+i*5.2,z=-117+j*4.15;
    b(x,.045,z,4.28,.16,2.99,0x806448);
    for(const side of [-1,1])b(x,.16,z+side*1.47,4.38,.21,.14,0x9a8062);
    for(let k=0;k<8;k++){
      const px=x-1.45+(k%4)*.94,pz=z-.66+Math.floor(k/4)*1.26;
      if((i+j)%4===0){b(px,.3,pz,.41,.4,.45,0xb1ab66,k);continue;}
      b(px,.32,pz,.63,.48,.61,[0x6d845a,0x849455,0x95a878,0x8c7867][(i+j)%4],k*.73,0,F.leaf);
      if(i===1){b(px,1.02,pz,.07,1.84,.08,oak);b(px,.88,pz,.3,.77,.33,0x879653,k*.55,0,F.leaf);}
    }
  }
  rail(b,[1554,-121],[1554,-100]);rail(b,[1554,-99],[1584,-99]);
  for(const x of [1560,1564,1568]){b(x,.37,-127.5,2.8,.65,1.73,0x937751);b(x,.76,-127.5,2.75,.13,1.71,0xb3c1a7,.02,.1,F.glass);}
  b(1569,.79,-131,1.56,1.58,1.6,0x65857b);b(1569,1.60,-131,1.64,.1,1.65,0x536c62);
}
function timberYard(b:CountyBox){
  stack(b,1562,-672,11);stack(b,1566,-674,7);stack(b,1588,-662,6);
  shelter(b,1571,-681);b(1572,.98,-669,3.63,.27,.98,0x687a75);
  for(const x of [1570.7,1573.3])b(x,.48,-669,.26,.96,.8,oak);
  b(1572.25,1.26,-669,.12,.7,.81,0xa5aca0);
  for(let i=0;i<8;i++)b(1584+i%2*1.8,.20+Math.floor(i/4)*.32,-668+i%4*.53,3.4,.27,.41,0xb69a76);
}
function banks(b:CountyBox){
  function reeds(x:number,z:number,s:number){
    for(let i=0;i<4;i++){
      const a=i*1.7+s,dx=Math.sin(a)*.64,dz=Math.cos(a)*.61,h=.68+s*.31+(i%2)*.52;
      b(x+dx,h/2,z+dz,.11,h,.10,i%2?0x899352:0x9e995e,a,.13*(i-1));
      if(i%2)b(x+dx-.08,h-.12,z+dz,.15,.35,.14,0x795d43);
    }
  }
  for(const q of POOLS)for(let i=0;i<44;i++){
    const a=i*2.399,r=.94+landNoise(i,q.x)*.27,[x,z]=poolBank(q,a,r);
    if(Math.cos(a*2)>.72)continue;
    reeds(x,z,.9+landNoise(q.z,i));
    if(i%3===0)b(x+.45,.25,z-.5,.91,.52,.66,0x85917a,i,.13);
  }
  for(const line of DRAINS)for(let i=1;i<line.length;i++){
    const [a,e]=[line[i-1],line[i]],dx=e[0]-a[0],dz=e[1]-a[1],len=Math.hypot(dx,dz);
    for(let n=2;n<len;n+=6.7){
      const side=landNoise(i,n)>.48?1:-1,x=a[0]+dx*n/len-dz/len*4*side,z=a[1]+dz*n/len+dx/len*4*side;
      if(countySurface({x,z})==='field' && !countyYard({x,z}))reeds(x,z,landNoise(x,z)+.54);
    }
  }
  for(let i=0;i<155;i++){
    const z=-795+i*5.9;if(Math.abs(z+320)<22)continue;
    const x=tidalEdge(z);
    reeds(x+3.8+landNoise(i,1)*6.1,z,.7+landNoise(i,2));
    if(i%11===0){b(x+2.7,.91,z,.44,2.25,.42,0x695c49,.17,.09,F.bark);b(x+3.3,.44,z+2.25,.36,1.02,.35,oak);}
    if(i%3===0)b(x+3.1,.05,z,1.7+landNoise(i,26)*2.4,.26,.31,0x8d795e,-.85+landNoise(31,i)*.46,.045,F.bark);
  }
  // The old stake net follows the tide out from the salt grass.
  for(let i=0;i<11;i++){
    const z=-607+i*2.5,x=tidalEdge(z)-.3-i*.34;
    b(x,.36,z,.19,1.94,.2,0x746951,.03,.09,F.bark);
    if(i>0){
      const lastZ=z-2.5,lastX=tidalEdge(lastZ)-.3-(i-1)*.34;
      timberBetween(b,[lastX,.74,lastZ],[x,.62,z],.075,0x8f8466);
      if(i%4!==0)for(let j=0;j<4;j++){
        const t=(j+.5)/4;b(lastX+(x-lastX)*t,.21,lastZ+2.5*t,.065,.8,.075,0x737764);
      }
    }
  }
  // Low fishing landing at the mere and a raised flood-board crossing at the fen.
  for(let i=0;i<30;i++)b(872.2+i*.64,.22,-43,.61,.19,2.27,i%4?0xa69370:0x8e846a,0,0,F.board);
  for(const side of [-1,1]){
    b(881.6,.06,-43+side*.87,19.45,.21,.18,oak);
    for(let i=0;i<6;i++)b(873+i*3.52,.29,-43+side*1.08,.20,1.42,.19,oak);
  }
  for(const [x,z,length] of [[1211,-665,25],[1685,-506,8]]){
    for(let i=0;i<length;i++)b(x,.47,z-i*.63,2.05,.18,.58,i%3?0xaa9776:0x91856c);
    for(const side of [-1,1]){
      timberBetween(b,[x+side*.68,.29,z+.25],[x+side*.68,.29,z-length*.63],.17,oak);
      for(let i=0;i<length;i+=3)b(x+side*.93,.52,z-i*.63,.16,1.51,.16,oak);
    }
  }
  b(889,.16,-45.53,4.22,.18,1.24,0x967450,.11);
  for(const side of [-1,1])b(889,.38,-45.53+side*.61,3.85,.47,.16,0x6a8376,.11);
  for(const x of [887.8,889.64])b(x,.43,-45.53,.33,.13,1.18,0xb6a17d,.11);
  timberBetween(b,[890.55,.47,-45.52],[890.6,.88,-44.04],.07,oak);
  for(const z of [-508.7,-504.5]){b(1690.3,.87,z,.28,1.8,.28,iron);b(1687.7,.86,z,.28,1.8,.28,iron);}
  b(1689,1.84,-506.6,3.1,.26,5.45,0x65766c);
}
function dryWall(b:CountyBox,a:Point,end:Point,height:number){
  const dx=end[0]-a[0],dz=end[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
  for(let tier=0;tier<3;tier++){
    const stride=1.23+tier*.11,offset=tier%2*.48;
    for(let i=offset;i<len;i+=stride){
      const length=Math.min(stride-.035,len-i),f=(i+length/2)/len,v=landNoise(i,tier+end[0]);
      b(a[0]+dx*f,(tier+.5)*height/3,a[1]+dz*f,length,height/3+.03,.72-tier*.10,
        [0x8a8b71,0xa5a38a,0x787e69,0x99967a][Math.floor(v*4)],yaw,(v-.5)*.09);
    }
  }
}
function outerGround(b:CountyBox){
  // An exposed bed of limestone forms the kiln bank. Its draw arch opens downslope.
  for(let i=0;i<16;i++){
    const x=792+i*1.76,z=-707+Math.sin(i*.44)*3.9,y=.35+Math.sin(i*.35)**2*.65;
    b(x,y,z,3.85,y*2,3.15,0x93927c,i*.091,.08);
    b(x-.24,y*2+.18,z-.36,3.1,.47,2.62,0x85915f,i*.091,.06, F.leaf);
  }
  for(let y=0;y<6;y++){
    const w=8.9-y*.76;
    b(809,y*.68+.37,-702,w,.72,5.96-y*.35,y%2?0x999581:0x868575,0,0,F.brick);
  }
  b(809,1.20,-698.97,2.53,2.42,.14,0x383e36);
  for(const side of [-1,1])b(809+side*1.40,.84,-698.85,.43,1.64,.32,0xc2b49b);
  for(let k=0;k<7;k++){const a=k*Math.PI/6;b(809+Math.cos(a)*1.28,1.59+Math.sin(a)*1.04,-698.81,.46,.48,.41,0xb0a78e,0,a);}
  b(809,4.26,-702,3.73,.28,2.99,0x65685d);b(809,4.42,-702,2.47,.10,1.88,0x484d40);
  dryWall(b,[794,-692],[805,-695],1.1);
  for(let i=0;i<12;i++)b(804+landNoise(4,i)*5,.17,-696+landNoise(i,31)*4,.44,.31,.42,0xb4af91,i,.16);
  dryWall(b,[1664,58],[1689,58],1.28);dryWall(b,[1689,58],[1690,80],1.36);
  dryWall(b,[1690,80],[1666,80],1.17);dryWall(b,[1665,79],[1664,70],1.16);
  const sx=1686,sz=76;
  b(sx,.97,sz,6.2,1.95,3.28,0x8c806a,0,0,F.board);
  b(sx,2.24,sz,6.78,.22,4.01,0x77847b,0,.08,F.tin);
  b(sx-1.47,1.02,sz-1.69,2.16,1.88,.14,0x4a4d3f);
  for(let i=0;i<5;i++)b(1673+i*.53,.71,61,.16,1.33,.14,oak,0,(i-2)*.06);
  b(1674.05,.47,61,2.78,.31,.83,0xb49d64);
  // Boundary walls above the drain retain strips of thorn and exposed fieldstone.
  dryWall(b,[1335,-744],[1353,-740],1.10);dryWall(b,[1358,-739],[1374,-736],.98);
  for(let i=0;i<7;i++)b(1345+i*2.4,.41,-744+Math.sin(i)*1.2,1.65,.81,1.44,0x8f937b,i,.08);
}
function fieldWork(b:CountyBox){
  // A small square baler sits at the end of its last cut, with twine, chute and pickup teeth.
  const x=1045,z=-389;
  for(const side of [-1,1]){
    const wz=z+side*1.32;
    b(x-.47,.74,wz,1.42,1.03,.53,0x363e36);
    b(x-.47,.74,wz,1.03,1.42,.52,0x363e36);
    b(x-.47,.75,wz+side*.26,.66,.63,.09,0xb28a57,0,.14);
  }
  b(x,1.29,z,3.68,1.53,2.34,0x986448,0,0,F.tin);
  b(x-.48,2.15,z,2.61,.23,2.40,0xb37e56,0,-.04,F.tin);
  b(x+.66,1.25,z-1.42,1.63,.68,1.12,0xc4a965);
  for(let k=0;k<8;k++)b(x+.0+k*.19,.85,z-1.98,.06,.62,.20,iron,0,.2);
  for(const side of [-1,1])timberBetween(b,[x+1.76,1.04,z+side*.62],[x+3.92,.63,z],.18,0x82664b);
  b(x-2.43,.91,z,1.61,.25,1.29,0x7e7963,0,.10);
  for(const [bx,bz,yaw] of [[1037,-388,.14],[1031,-386,.09],[1025,-384,.18],[1057,-377,.19],[1064,-377,.14],[1052,-369,.07]]){
    b(bx,.58,bz,1.84,1.16,1.37,0xc6a967,yaw);
    for(const side of [-1,1])b(bx+side*.5,.6,bz-side*.06,.09,1.20,1.40,0x918158,yaw);
  }
  // Grazed verge, hinged pasture gate and a trough supplied from the iron standpipe.
  rail(b,[1057,-161],[1064,-160]);rail(b,[1070,-159],[1084,-156]);
  for(const y of [.32,.72,1.12])timberBetween(b,[1064,y,-160],[1068.95,y,-157.4],.09,iron);
  timberBetween(b,[1064,.28,-160],[1068.95,1.13,-157.4],.08,iron);
  b(1067,.43,-153,4.02,.86,1.5,0x88958b);
  b(1067,.88,-153,3.66,.07,1.14,0x627e76);
  b(1064.5,.66,-153.16,.13,1.47,.15,iron);
  b(1064.90,1.39,-153.16,.92,.13,.15,iron);b(1065.29,1.24,-153.16,.13,.35,.15,iron);
  b(1073,.29,-150.18,1.04,.56,1.01,0xb8a38a,0,.06);
}
export function dressHinterland(b:CountyBox) {
  for(const tree of COUNTY_PLANTS)ruralTree(b,tree);
  orchard(b);allotments(b);timberYard(b);banks(b);outerGround(b);fieldWork(b);
  for(const field of FIELD_PARCELS){
    if(field.use!=='hay' && field.use!=='stubble')continue;
    for(let i=0;i<3+Math.floor(field.seed*4);i++){
      const x=field.x+(landNoise(i,field.id)-.5)*38,z=field.z+(landNoise(field.id,i+9)-.5)*32;
      if(countySurface({x,z})!=='field' || countyYard({x,z}))continue;
      b(x,.54,z,1.58,1.08,1.23,0xc3a76a,field.angle);
      for(const end of [-1,1])b(x+Math.cos(field.angle)*.46*end,.57,z-Math.sin(field.angle)*.46*end,.075,1.1,1.28,0x897b50,field.angle);
    }
  }
  // Enclose the hayloft's loading court without blocking Hay Lane.
  rail(b,[1188,28],[1208,28]);rail(b,[1208,28],[1208,13]);
  for(let i=0;i<10;i++){const x=1194+i%4*1.88,z=17+Math.floor(i/4)*1.49;b(x,.7,z,1.78,1.39,1.38,0xc4a664,.025);b(x,.73,z,.12,1.42,1.41,0x928057);}
}
