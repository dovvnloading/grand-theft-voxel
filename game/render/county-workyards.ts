import { CULVERT_MOUTHS } from '../bellwether';
import { timberBetween, type CountyBox } from './county-frontages';
import { RuralFinish as F } from './county-materials';

type Drum=(x:number,y:number,z:number,r:number,height:number,top:number,color:number)=>void;
type Sign=(title:string,sub:string,x:number,y:number,z:number,width:number,bg?:string)=>unknown;
const zinc=0xa8b1a6,iron=0x505e5b,cream=0xd8cbaa,wood=0x997b52,red=0xa65039;

function leanTo(b:CountyBox,x:number,z:number,width:number,depth:number,height:number,roof:number) {
  for(const side of [-1,1])for(const end of [-1,1])
    b(x+side*(width/2-.36),height/2,z+end*(depth/2-.32),.18,height,.18,iron);
  b(x,height+.04,z,width+.4,.18,depth+.32,roof,0,.055,F.tin);
}
function loadingDoor(b:CountyBox,x:number,z:number,width:number,height:number,color:number){
  b(x,height/2,z,width+.28,height+.26,.21,iron);
  b(x,height/2,z+.13,width,height,.12,color,0,0,F.tin);
  for(let y=.52;y<height;y+=.53)b(x,y,z+.21,width-.1,.046,.045,iron);
  b(x,height+.25,z+.36,width+.65,.16,.91,color);
  for(const side of [-1,1]){b(x+side*(width/2+.65),.51,z+.83,.22,1.02,.22,0xc29a4b);b(x+side*(width/2+.65),.61,z+.83,.23,.21,.23,iron);}
}
function pallet(b:CountyBox,x:number,z:number,base:number){
  for(const dz of [-.55,0,.55])b(x,base+.10,z+dz,1.7,.2,.19,0x7e664d);
  for(let i=0;i<6;i++)b(x-.72+i*.29,base+.23,z,.23,.11,1.41,wood);
}
function filledBins(b:CountyBox,x:number,z:number,columns:number){
  for(let i=0;i<columns;i++){
    const px=x+i*1.81;
    pallet(b,px,z,0);b(px,.69,z,1.6,.82,1.25,0xad895b,0,0,F.board);
    for(const side of [-1,1])b(px+side*.73,.75,z+.65,.09,.99,.09,iron);
    for(let j=0;j<12;j++)b(px-.56+(j%4)*.36,1.12+.06*(j%2),z-.4+Math.floor(j/4)*.39,.34,.28,.35,j%4?0xa96038:0xd1a650,j*.63);
  }
}
function reel(b:CountyBox,round:Drum,x:number,z:number,r:number) {
  round(x,.09,z,r,.17,1,wood);round(x,.54,z,r*.83,.8,1,0x404949);round(x,1,z,r,.14,1,wood);
  round(x,1.08,z,r*.18,.04,1,iron);
  b(x,1.09,z,r*1.52,.06,.08,0x816347,.26);
}
function milkYard(b:CountyBox,round:Drum,sign:Sign){
  for(const [x,z,r,h] of [[1337,-89,2.05,5.7],[1333,-94,1.52,4.1]]){
    round(x,h/2,z,r,h,1,0xb2bcb3);round(x,h+.31,z,r,.62,.35,zinc);
    for(const y of [.3,h*.46,h-.25])round(x,y,z,r+.045,.11,1,0x788988);
    round(x,h+.69,z,.38,.16,1,iron);
    for(const d of [-.28,.28])b(x+r+.12,h/2,z+d,.08,h,.08,iron);
    for(let y=.33;y<h;y+=.4)b(x+r+.16,y,z,.08,.07,.68,iron);
    timberBetween(b,[x,.74,z],[1343,.74,-89.2],.19,0xa3a9a2);
  }
  for(let bay=0;bay<5;bay++){
    const x=1344.4+bay*2.82;
    b(x,2.6,-88.88,2.37,1.37,.18,0x586e69,0,0,F.glass);
    b(x,2.6,-88.74,.08,1.42,.08,cream);b(x,2.66,-88.73,2.38,.09,.08,cream);
    b(x,5.99,-94,1.64,.31,1.44,0x455853);
    b(x,6.31,-94,1.87,.22,1.65,0x839285,0,.10,F.tin);
  }
  leanTo(b,1356,-86.7,11,3.5,3.15,0x83998f);
  b(1356,.26,-86.4,11.7,.51,3.6,0x9b9b86);
  for(const x of [1352.6,1353.5,1354.4,1356.6]){
    round(x,1.09,-85.9,.33,1.05,.9,zinc);round(x,1.71,-85.9,.30,.19,.7,cream);
    b(x,1.84,-85.9,.30,.075,.08,iron);
  }
  for(let i=0;i<6;i++){
    const x=1367.5+i*1.4;
    for(const y of [.53,1.14])b(x,y,-100,1.44,.09,.09,zinc);
    b(x,.8,-100,.12,1.6,.12,iron);
  }
  for(const z of [-62,-57])for(let i=0;i<3;i++){
    const x=1370+i*2.25;
    round(x,.69,z,1.02,1.38,.96,0xc7c8aa);round(x,1.42,z,.97,.12,.92,0xbcbf9e);
    for(const side of [-1,1])b(x+side*.76,1.47,z,.09,.035,1.03,0x98a28c);
  }
  sign('ROOK BECK DAIRY','MILK COLLECTION  •  NO. 12',1352,4.09,-88.72,7.1,'#426961');
  sign('MILK DOCK','TICKET CLIP',1348.5,1.75,-81.9,2.8,'#47635e');
}
function fillingStation(b:CountyBox,round:Drum,sign:Sign){
  b(918,.15,-324,7.45,.31,1.88,0xbfb59a);
  for(const x of [915.4,920.6]){
    b(x,.88,-324,.81,1.43,.69,red);b(x,1.79,-324,.98,.89,.74,cream);
    b(x,1.84,-323.61,.70,.36,.04,0x394441);
    for(let n=0;n<4;n++)b(x-.24+n*.16,1.89,-323.58,.105,.12,.03,0xd3cdb2);
    timberBetween(b,[x+.45,1.98,-324],[x+.78,.57,-324],.07,iron);
    timberBetween(b,[x+.78,.57,-324],[x+.55,1.31,-323.9],.07,iron);
    round(x,2.39,-324,.31,.33,1,0xe6b86c);
  }
  for(const x of [913.1,922.9])b(x,2.39,-324,.26,4.78,.26,0x8e4836);
  b(918,4.72,-324,13.2,.38,6.5,cream);b(918,4.86,-324,13.29,.15,6.58,red);
  for(let i=0;i<8;i++)b(912.4+i*1.6,4.97,-324,.067,.08,6.18,0xaeafa0);
  b(904,2.23,-312,.28,4.46,.26,red);sign('BECK OIL','REGULAR   1.09 ⁹',904,4.18,-312,4.05,'#904332');
  sign('SERVICE','AIR  /  TYRES',936,3.53,-331.23,4,'#4b625d');
  loadingDoor(b,936,-331.44,5,3.0,0x8b9b90);
  for(let i=0;i<3;i++)round(931.5,.24+i*.45,-329.6,.69,.44,1,0x424641);
  b(925.2,.93,-329.5,1.78,1.86,1.05,0xc2cbbe);b(925.2,1.94,-329.5,1.87,.15,1.10,red);
  b(907.2,1.3,-330.3,.64,2.6,.48,0x657a72);
  round(907.2,2.72,-330.3,.32,.23,1,cream);
}
function millStreet(b:CountyBox,round:Drum,sign:Sign){
  // Cast sidewalk panels lead between the doors, with dropped kerbs at the appliance bays.
  for(const [start,end,z] of [[1492,1506,-412],[1518,1538,-410.7],[1541,1566,-410.95],[1573,1598,-412]]){
    for(let x=start;x<end;x+=2.0){
      b(x+.98,.075,z,1.94,.15,1.81,0xb6ad98);
      if(start!==1518)b(x+.98,.14,z+.93,1.94,.24,.22,0xa8a28c);
    }
  }
  for(const x of [1512,1568]){
    b(x,.34,-402.5,.51,.68,.51,0x838573);b(x,2.48,-402.5,.16,4.46,.16,iron);
    timberBetween(b,[x,4.32,-402.5],[x,4.83,-401.24],.13,iron);
    b(x,4.83,-401.14,.69,.16,.75,iron);b(x,4.70,-401.14,.54,.13,.61,0xead4a3);
  }
  for(const x of [1524.3,1532.5])loadingDoor(b,x,-411.94,5.6,3.85,0x934d41);
  b(1535.7,6.11,-420,2.8,1.07,2.5,0x6b7771,0,0,F.tin);
  for(const dz of [-.8,0,.8])b(1535.7,6.69,-420+dz,2.74,.09,.18,0x404943);
  sign('LATCHFORD ENGINE CO.','VOLUNTEERS  •  1936',1528,5.2,-411.7,8.1,'#82453a');
  for(let i=0;i<4;i++)b(1519.7+i*.41,1.05,-410.35,.3,2.08,.4,i%2?cream:red);
  b(1548,3.65,-410.7,6.2,.28,3.1,0x567b70);
  for(const dx of [-2.7,2.7])b(1548+dx,1.81,-409.37,.16,3.62,.16,cream);
  sign('DISTRICT NURSE','SURGERY  •  SIDE ENTRANCE',1556,4.47,-411.81,5.8,'#496861');
  for(const x of [1581,1590]){
    loadingDoor(b,x,-411.94,4.9,3.45,0x919b8e);
    b(x,7.15,-417,2.64,1.12,2.41,0x929f90,0,0,F.tin);
    round(x,7.77,-417,.94,.16,1,iron);
    for(let j=0;j<4;j++)b(x,7.88,-417,1.83,.07,.095,0xbcc3b2,j*Math.PI/4);
    round(x,7.94,-417,.19,.12,1,iron);
  }
  timberBetween(b,[1581,6.92,-418],[1590,6.92,-418],.20,zinc);
  b(1585.5,.4,-410,19.6,.81,3.08,0x92927c);
  for(let i=0;i<5;i++)b(1577.3+i*4.1,.42,-408.4,.68,.49,.18,0x3e4440);
  filledBins(b,1578.3,-410,2);pallet(b,1593,-410,.83);
  sign('COLD STORES','GROWERS’ RECEIVING',1586,5.3,-411.65,6.6,'#526c68');
  // Latchford Motor Service doubles as the breakdown desk after the office closes.
  b(1535.1,1.52,-361.2,.95,2.97,.8,0x9b4d39);b(1535.1,1.66,-360.77,.67,.88,.07,iron);
  b(1535.1,1.1,-360.75,.42,.18,.12,cream);sign('BREAKDOWN','SLIP BOX',1535.1,2.75,-360.7,2.0,'#784d36');
  for(let i=0;i<3;i++)round(1553.8,.21+i*.40,-362,.65,.38,1,0x383e3a);
  for(const x of [1542.7,1546.7])b(x,.11,-359.4,.13,.04,5.5,0xc7ae72);
  sign('PORT CONNECTION','LIFTS  •  SIGN HERE',1544.8,1.65,-342,2.9,'#526b71');
  b(1544.8,.64,-342,.12,1.28,.13,iron);b(1545.3,.62,-342.5,.71,.53,.41,0xa97948);
  const px=1548.7,pz=-345.3;
  b(px,1.18,pz,.16,2.36,.17,iron);b(px,1.71,pz,.64,1.04,.49,0x5b827e);
  b(px,1.75,pz+.26,.43,.53,.05,0xb9b7a0);b(px-.18,1.77,pz+.32,.13,.42,.12,iron);
  b(px,2.43,pz,.96,.13,.88,cream);b(px-.43,2.06,pz,.10,.68,.76,0x627e7b);
  // The Mill Row lift flag and a bench sit on a wider gravel shoulder.
  b(1051.3,.49,-498.6,3,.16,.66,wood);
  for(const dx of [-1.2,1.2])b(1051.3+dx,.27,-498.6,.22,.54,.5,iron);
  b(1054.6,1.2,-499.1,.105,2.4,.11,iron);b(1054.6,2.4,-499.1,.83,.51,.13,0xcb9f5b);
}
function outskirts(b:CountyBox,round:Drum,sign:Sign){
  // A skiff hauled out on chocks, flare narrowing to the stem, with benches and an outboard.
  const x=740,z=-590;
  for(let i=0;i<9;i++){
    const dx=i*.59-2.36,beam=.88*(1-Math.pow(i/9,2.3))+.13;
    b(x+dx,.56,z,.64,.23,beam*1.65,0x647a72);
    for(const side of [-1,1]){
      b(x+dx,.84+i*.025,z+side*beam,.65,.58,.14,0xa69b72,0,side*.08);
      b(x+dx,1.16+i*.025,z+side*beam,.65,.11,.18,0x885e44);
    }
    if(i===2 || i===5)b(x+dx,.93,z,.36,.1,beam*1.9,wood);
  }
  b(x-2.65,.85,z,.17,.72,1.99,0x87664a);b(x-2.89,1.23,z,.52,.64,.45,iron);
  for(const dx of [-1.42,1.43])b(x+dx,.26,z,.32,.50,2.51,wood);
  for(let i=0;i<6;i++){
    const px=749+(i%3)*1.18,pz=-590+Math.floor(i/3)*1.28;
    b(px,.37,pz,1,.69,1.03,0x716c50);
    for(const off of [-.33,0,.33])b(px+off,.73,pz,.07,.09,1.06,cream);
    round(px+.22,.89,pz+.24,.14,.24,1,i%2?red:0xcdb873);
  }
  reel(b,round,736,-582,.85);sign('SALT LANDING','SHELLFISH  •  NET STORE',746,3.35,-592.34,4.6,'#4a635b');
  for(const [cx,cz] of [[1385,-735],[1661,-514]]){
    b(cx,.18,cz,4.72,.36,4.82,0x908f79);b(cx,1.46,cz,2.68,2.48,2.38,0x79857d,0,0,F.tin);
    for(let i=0;i<8;i++)b(cx-1.5+i*.43,1.51,cz, .15,2.2,2.75,iron);
    for(const dx of [-.86,0,.86]){
      b(cx+dx,3.1,cz,.12,1.26,.12,iron);
      for(let n=0;n<4;n++)round(cx+dx,2.91+n*.18,cz,.17,.11,.9,0xb8b399);
    }
  }
  reel(b,round,1367,-731,1.03);reel(b,round,1370,-731,.82);
  sign('RIDGE EXCHANGE','BELLWETHER POWER',1374,3.67,-732.3,4.9,'#586348');
  for(const [sx,sz] of [[1409,-503],[1661,-509]]){
    for(let i=0;i<7;i++)b(sx+i%4*.84,.4+Math.floor(i/4)*.67,sz,.72,.71,3.4,0x788782,0,0,F.tin);
    b(sx+1.13,1.21,sz,3.34,.14,.21,0x9a805b);
  }
  leanTo(b,1666,-509,6.6,3.1,2.79,0x799187);
  sign('EAST DRAIN','SLUICE MAINTENANCE',1673,3.37,-510.85,4.8,'#4e6462');
  leanTo(b,923.9,-621,6.4,3.0,2.9,0x927c55);filledBins(b,922,-620.3,3);
  sign('WREN PACKING','PRODUCE WAYBILLS',922,2.89,-618.9,3.8,'#79563a');
}
function culverts(b:CountyBox){
  for(const m of CULVERT_MOUTHS){
    const yaw=-Math.atan2(m.tz,m.tx);
    const point=(t:number,out:number,y:number)=>[m.x+t*m.tx+out*m.nx,y,m.z+t*m.tz+out*m.nz];
    const stone=(t:number,out:number,y:number,w:number,h:number,d:number,color:number)=>{
      const [x,,z]=point(t,out,y);b(x,y,z,w,h,d,color,yaw);
    };
    stone(0,.5,.39,6.72,.78,1.13,0x8c8b74);
    stone(0,1.075,.33,2.45,.63,.11,0x34433e);
    stone(0,1.14,.11,2.2,.14,.24,0x526964);
    stone(0,.6,.83,7.21,.2,1.37,0xaca690);
    for(const side of [-1,1]){
      timberBetween(b,point(side*2.5,1.02,.43),point(side*4.0,2.86,.22),.60,0x918e76);
      stone(side*1.38,1.14,.40,.30,.75,.21,0xa19f83);
    }
    for(const t of [-3.35,0,3.35]){
      stone(t,0,.66,.32,1.32,.32,0x817a66);
      stone(t,0,1.23,.33,.15,.33,0xc8baa0);
    }
    timberBetween(b,point(-3.55,0,1.06),point(3.55,0,1.06),.17,0x8a785d);
  }
}
export function dressCountyWorkyards(b:CountyBox,round:Drum,sign:Sign) {
  milkYard(b,round,sign);fillingStation(b,round,sign);millStreet(b,round,sign);outskirts(b,round,sign);culverts(b);
}
