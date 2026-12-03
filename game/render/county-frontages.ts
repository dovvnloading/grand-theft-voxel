import { COUNTY_SITES, HERON_YARD, STOCK_PEN } from '../county-places';
import type { CountyBuilding } from '../bellwether';
import { RuralFinish as F } from './county-materials';

export type CountyBox=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number,roll?:number,finish?:number)=>void;
type Sign=(title:string,sub:string,x:number,y:number,z:number,width:number,bg?:string)=>unknown;
const wood=0x765a43, bone=0xd4c6a2, steel=0x657573, green=0x53695a, red=0x9c5143;
export function timberBetween(box:CountyBox,a:number[],b:number[],thickness:number,color:number) {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],run=Math.hypot(dx,dz);
  box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(run,dy),thickness,thickness,color,-Math.atan2(dz,dx),Math.atan2(dy,run));
}
function fence(box:CountyBox,x:number,z:number,ex:number,ez:number,color=wood,height=1.2) {
  const n=Math.ceil(Math.hypot(ex-x,ez-z)/3.7);
  for(let i=0;i<=n;i++)box(x+(ex-x)*i/n,height/2,z+(ez-z)*i/n,.19,height,.19,color);
  for(const f of [.43,.85])timberBetween(box,[x,height*f,z],[ex,height*f,ez],.12,color);
}
function crate(box:CountyBox,x:number,z:number,base:number,fruit:number) {
  box(x,base+.08,z,1.28,.16,.91,wood);
  for(const side of [-1,1]){
    box(x,base+.29,z+side*.47,1.36,.31,.09,0xa78658);
    box(x+side*.66,base+.26,z,.08,.38,.92,0x8b6e48);
  }
  for(let i=0;i<6;i++)box(x-.4+i%3*.4,base+.36+(i%2)*.05,z-.2+Math.floor(i/3)*.4,.33,.35,.34,fruit,i*.24);
}
function picnicTable(box:CountyBox,x:number,z:number) {
  box(x,.99,z,2.8,.13,1,0x9b7653);
  for(const side of [-1,1]){
    box(x,.56,z+side*.89,2.8,.14,.42,0x916c49);
    for(const e of [-1,1])timberBetween(box,[x+e*.97,.05,z+side*.75],[x+e*.97,.91,z+side*.21],.13,wood);
  }
}
export function grangeHall(box:CountyBox,b:CountyBuilding) {
  const {x,z,width:w,depth:d}=b,wall=4.9;
  box(x,.22,z,w+.6,.44,d+.5,0x88836f);box(x,2.67,z,w,wall,d,0xcbbd9e,0,0,F.board);
  for(let i=1;i<13;i++)box(x,.43+i*.36,z+d/2+.04,w,.055,.12,0xa9997e);
  const run=w/2+.52,eave=5.38,ridge=8.28,rise=ridge-eave;
  for(let i=0;i<9;i++)for(const end of [-1,1]){
    const width=(1-(i+1)/10)*w;
    box(x,eave-.28+(i+.5)*rise/10,z+end*(d/2-.09),width,rise/10+.025,.2,b.color);
  }
  for(const side of [-1,1]) {
    box(x+side*run/2,(ridge+eave)/2,z,Math.hypot(run,rise)+.12,.27,d+1.08,b.roof,0,-side*Math.atan2(rise,run),F.tin);
    for(let offset=-d/2+.28;offset<d/2;offset+=2.15)
      timberBetween(box,[x,ridge+.14,z+offset],[x+side*run,eave+.14,z+offset],.09,0x708073);
    box(x+side*run,eave-.12,z,.2,.23,d+1.16,0x68776a);
    box(x+side*w*.33,2.65,z+d*.5+.15,2.2,2.08,.18,bone);
    box(x+side*w*.33,2.65,z+d*.5+.25,1.9,1.85,.12,0x9d9f84);
    box(x+side*w*.33,2.6,z+d*.5+.34,1.9,.12,.1,0x5a6457);
    box(x+side*w*.33,2.62,z+d*.5+.36,.14,1.83,.09,0x5a6457);
  }
  box(x,1.76,z+d/2+.1,2.8,2.9,.2,0x435d55);
  box(x,.43,z+d/2+1.8,10,.72,3.7,wood);box(x,.18,z+d/2+3.8,6.5,.32,1.3,0x9f9379);
  box(x,3.53,z+d/2+1.7,10.7,.28,4.1,0x617b6b);
  for(const side of [-1,1])box(x+side*4.7,1.95,z+d/2+3.25,.28,3.27,.28,bone);
  box(x,8.55,z-d*.22,2.5,1.51,2.4,0xc1b18d);
  for(const y of [8.49,8.79,9.02])box(x,y,z-d*.22+1.22,1.55,.13,.12,0x6a7567);
  box(x,9.37,z-d*.22,3.02,.32,2.86,0x53665c);box(x,9.66,z-d*.22,2,.39,1.9,0x53665c);
  for(let i=0;i<4;i++)box(x,.042,z+d/2+4.72+i*1.45,3.4,.13,1.39,0xab9f83);
  box(x+3.2,.035,z+d/2+5.22,4.3,.12,1.43,0xab9f83);
  for(const dx of [-6.6,7.1]){
    box(x+dx,.63,z+d/2+1.33,2.5,1.26,1.45,0x66764e);
    box(x+dx+.22,1.03,z+d/2+1.38,1.81,.76,1.23,0x778454);
  }
}
export function dressHome(box:CountyBox,b:CountyBuilding,index:number) {
  const side=b.z<-320?1:-1,edge=b.z+side*(b.depth/2+.7),wx=b.x-b.width*.33;
  box(wx,.16,edge+side*1.4,2.2,.29,1.5,0xaa9e89);
  if(index%3===0) {
    // Timber carport attached to the gable end with its own pitched tin roof.
    const cx=b.x-b.width/2-2.05;
    box(cx,.02,b.z,4.1,.1,6.8,0x928a73);box(cx,2.78,b.z,4.7,.22,7.5,0x847f6e,0,.08);
    for(const i of [-1,1])box(cx-1.93,1.35,b.z+i*3.22,.18,2.7,.18,wood);
    box(cx,1.12,b.z-side*2.5,2.25,.17,.7,wood);box(cx+.64,1.45,b.z-side*2.5,.52,.55,.55,red);
  } else if(index%3===1){
    const cx=b.x+b.width/2+2.2;
    for(const end of [-1,1])box(cx,1.35,b.z+end*3,.16,2.7,.16,steel);
    timberBetween(box,[cx,2.5,b.z-3],[cx,2.5,b.z+3],.045,steel);
    for(let i=0;i<3;i++)box(cx,1.97,b.z-1.9+i*1.39,.09,1.01,.84,[bone,0x8d9f98,0xb07c68][i]);
  } else {
    for(let i=0;i<4;i++){
      box(wx+i*1.15,.12,edge+side*2.3,1.02,.26,1.7,wood);
      for(const k of [-1,1])box(wx+i*1.15,.48,edge+side*2.3+k*.38,.51,.61,.5,0x75824e);
    }
  }
  if(index%2===0){box(wx,.83,edge,1.12,.16,.59,wood);box(wx,.98,edge-.23*side,1.12,.58,.11,green);}
  if(b.id.startsWith('mill-row')){
    const x=b.x,z=b.z-b.depth/2-1.75;
    box(x-2,1.2,z,5.3,2.41,3.63,0xa79576,0,0,F.board);
    box(x-2,2.53,z,5.8,.21,4.07,0x647168,0,.055,F.tin);
    box(x-3.85,1.39,z-1.9,1.03,1.08,.13,0x91aba2);
    box(x+3.45,.88,z,1.21,1.66,1.3,0x5e7774);box(x+3.45,1.75,z,1.33,.13,1.43,0x718981);
    fence(box,x-7,z-9,x+3.5,z-9,0x91866e,1.06);
    if(index%2===0){
      for(let i=0;i<4;i++){box(x-3+i*1.5,.10,z-5.8,.95,.23,4.18,0x816a50);for(let j=0;j<5;j++)box(x-3+i*1.5,.38,z-7.4+j*.81,.58,.53,.56,0x84985e,i*.5,0,F.leaf);}
    }else{
      box(x+3.3,1.19,z-6.8,4.1,2.38,3.3,0x887864,0,0,F.board);
      box(x+3.3,2.5,z-6.8,4.58,.21,3.76,0x6c776e,0,.09,F.tin);
      for(let i=0;i<3;i++)box(x+1+i*.72,.41,z-4.2,.65,.81,.65,0x74694b);
    }
  }else if(b.id.startsWith('heron-')){
    const fx=b.x+b.width*.33,fz=edge+side*3.8;
    for(let i=0;i<5;i++){
      box(fx-2+i*.84,.41,fz,.78,.73,.79,0x6b8555,i*.69,0,F.leaf);
      if(index%2===1)box(fx-2+i*.84,.78,fz,.26,.19,.34,i%2?0xb76f59:0xd2bb7a);
    }
    for(const edgeX of [b.x-b.width/2-.55,b.x+b.width/2+.52])
      box(edgeX,1.48,b.z+b.depth/2,.13,2.94,.15,0x79857b);
  }
}
function waterTower(box:CountyBox,sign:Sign) {
  const {x,z}=COUNTY_SITES.tower;
  for(const dx of [-1,1])for(const dz of [-1,1]){
    timberBetween(box,[x+dx*2.8,.15,z+dz*2.8],[x+dx*2,10.6,z+dz*2],.36,steel);
    timberBetween(box,[x+dx*2.65,1.25,z+dz*2.65],[x-dx*2.25,7.6,z+dz*2.25],.14,steel);
    timberBetween(box,[x+dx*2.65,1.25,z+dz*2.65],[x+dx*2.25,7.6,z-dz*2.25],.14,steel);
  }
  for(let i=0;i<6;i++){
    const diameter=i<2?4.4+i*2:7.7;
    for(const yaw of [0,Math.PI/4])box(x,9.7+i*.88,z,diameter,.93,diameter*.68,i===4?0x809794:0xa3b6af,yaw);
  }
  for(const yaw of [0,Math.PI/4]){box(x,14.93,z,8.25,.48,5.6,0x657976,yaw);box(x,15.38,z,5.75,.56,3.9,0x708681,yaw);}
  for(let i=0;i<17;i++)box(x-2.75,i*.58+.5,z+2.15,.7,.08,.14,0xd0c4a3);
  box(x,15.98,z,.29,.91,.29,steel);
  sign('LATCHFORD','WATER DISTRICT',x,12.9,z+3.57,6.65,'#486c6a');
}
function market(box:CountyBox,sign:Sign){
  // A gravel unloading loop joins the worn crossing from the coach shelter.
  box(1534,.013,-316,3.6,.12,6.5,0xb2a385);
  for(let i=0;i<8;i++)box(1534,.114,-331.4+i*1.55,2.9,.025,.55,0xcbbb98);
  for(const [x,w,color] of [[1523,11,0x73897d],[1536,7.4,0xa68867]] as const){
    for(const dx of [-1,1])for(const dz of [-1,1])box(x+dx*(w/2-.45),1.56,-304+dz*1.93,.19,3.1,.19,wood);
    for(let i=0;i<8;i++)for(const side of [-1,1]){
      const stripe=x-w/2+(i+.5)*w/8;
      box(stripe,3.38,-304+side*1.36,2.8,.18,w/8+.018,i%2?color:bone,Math.PI/2,side*.17);
      box(stripe,2.97,-304+side*2.69,w/8-.04,.31+(i%2)*.12,.1,i%2?color:bone);
    }
    for(const edge of [-1,1])box(x,2.97,-304+edge*2.64,w,.47,.12,color);
    box(x,.99,-306.2,w-.46,.21,1.43,wood);
    for(let i=-1;i<=1;i++)crate(box,x+i*1.6,-306.22,1.09,[0xa34e35,0x73864a,0xbb8b47][i+1]);
  }
  // The day's seconds are out in the open. One pan of the hanging scale holds a paper sack.
  box(1523,.73,-300.46,7.1,.21,1.5,wood);
  for(const end of [-1,1])box(1523+end*2.85,.35,-300.46,.24,.7,1.19,wood);
  for(let i=0;i<4;i++)crate(box,1520.6+i*1.6,-300.46,.84,[0xad4d37,0xb49d4e,0x7e944f,0xb77844][i]);
  box(1526.65,1.89,-300.5,.13,2.42,.15,steel);
  box(1526.22,3.02,-300.5,.98,.12,.17,steel);
  box(1525.85,2.56,-300.5,.055,.88,.055,steel);box(1525.85,2.12,-300.5,.69,.10,.59,0xb9b9a3);
  box(1525.85,2.30,-300.5,.33,.31,.31,0xbc976d);
  for(let i=0;i<4;i++)crate(box,1530.4+i%2*1.4,-302.2+Math.floor(i/2)*1.2,.1,0xa67542);
  picnicTable(box,1545,-305);picnicTable(box,1545,-310);
  box(1545,1.23,-305,.23,.41,.23,0x536d69);box(1545.45,1.14,-305.2,.2,.19,.2,bone);
  box(1544.6,1.08,-309.8,.64,.045,.44,0xd6c9a7,.2);
  sign('GROWERS’ SHED','EGGS  •  APPLES  •  SEED',1523,3.42,-307.24,8.1,'#4a6254');
  sign('WIND FALLS','TWO BAGS FOR A DOLLAR',1536,2.4,-307.2,4.1,'#865333');
  box(1527,.92,-309.1,1.24,1.8,.16,wood);box(1527,1,-309.21,1.02,1.36,.1,0x455853);
  sign('TODAY','SEE GROWERS’ ROSTER',1527,1.35,-309.43,2.4,'#40574a');
  // An unhitched orchard trailer still has one load ready for the porter.
  const tx=1515,tz=-297;
  box(tx,.96,tz,2.45,.22,4.5,0x75837a);
  for(const side of [-1,1]){
    box(tx+side*1.28,.55,tz+.3,.39,1.02,1.02,0x414741);
    box(tx+side*1.48,.55,tz+.3,.09,.46,.46,0x999b8c);
    for(const z of [-1.97,-.2,1.98])box(tx+side*1.12,1.54,tz+z,.13,1.26,.16,steel);
    for(const y of [1.34,1.75])box(tx+side*1.13,y,tz,.16,.26,4.3,0x877651);
    timberBetween(box,[tx+side*.85,.78,tz+2.16],[tx,.66,tz+3.7],.14,steel);
  }
  box(tx,.42,tz+3.42,.16,.82,.15,steel);
  for(const z of [-1.21,.23])crate(box,tx,tz+z,1.08,0x9b4b35);
  for(const [x,z] of [[1509,-300],[1551,-301]]){
    box(x,1.32,z,.59,2.64,.62,wood);
    for(const [dx,dz,h,col] of [[-.9,.2,3.05,0x84763f],[1,-.3,3.24,0xa18445],[.05,.3,4.26,0x94834d]])
      box(x+dx,h,z+dz,2.85,2.18,2.64,col,.27+dx*.14);
    for(let i=0;i<4;i++)box(x-1.5+i*.7,.11,z+1+Math.cos(i*3),.22,.2,.24,0x9e593b);
  }
}
function surveyFrontages(box:CountyBox,sign:Sign){
  const {west,east,back}=HERON_YARD;
  box((west+east)/2,-.035,-360.1,east-west,.11,2.8,0x9d916b);
  box(767,-.026,-350.2,2.1,.11,20.3,0xa59873);
  for(const [x,width] of [[754,12],[783,18],[803,6]] as const) {
    fence(box,x-width/2,back+1,x+width/2,back+1,0x6f7552,.85);
  }
  box(780,-.02,back-1,56,.12,2.6,0x7e8262);box(780,.045,back-1.1,55,.055,1.38,0x687e70);
  for(const x of [766,800]){box(x,.2,back-1.1,3.3,.34,3.3,0x827f6d);for(let i=0;i<4;i++)box(x-1.1+i*.74,.39,back-1.1,.12,.06,2.8,steel);}
  const {stone,culvert,sketch,minutes}=COUNTY_SITES;
  box(stone.x-1.1,.36,stone.z-1.2,1.8,.72,1.12,0x8f9080);box(stone.x-1.4,.91,stone.z-1.3,.91,.62,.81,0xa9a59a);
  box(stone.x-1.43,.96,stone.z-.8,.57,.27,.09,0x5a6056);
  box(culvert.x+1,.99,culvert.z-.8,.26,2,.28,bone);
  for(let i=0;i<5;i++)box(culvert.x+1, .35+i*.34,culvert.z-.62,.32,.1,.07,i===3?red:steel);
  box(sketch.x,.81,sketch.z-1.8,1.38,.16,.78,wood);
  for(const corner of [-1,1])box(sketch.x+corner*.49,.4,sketch.z-1.8,.14,.8,.59,wood);
  box(sketch.x,.93,sketch.z-1.8,.76,.08,.51,0xe5cf95,-.19);
  box(minutes.x,.94,minutes.z-1,.2,1.9,.23,wood);box(minutes.x,1.77,minutes.z-1,2.02,1.27,.18,0x775a42);
  for(let i=0;i<3;i++)box(minutes.x-.6+i*.55,1.77,minutes.z-.87,.42,.69,.075,i%2?0xadab93:bone);
  sign('GRANGE NO. 4','PUBLIC MINUTES  /  PARCEL DESK',1571,3.7,-363,7.4,'#4e6356');
  sign('NIGHT WINDOW','STEW & TWO SLICES   $6',1513,2.32,-332.7,4.4,'#904d37');
}
function stockyard(box:CountyBox){
  const {west,east,north,south}=STOCK_PEN;
  for(let i=0;i<18;i++){
    const x=1262+(i*13%32),z=-125+(i*7%25);
    box(x,.017,z,1.16+i%3*.32,.035,.44,0x8a895f,i*.7);
    box(x+.52,.052,z+.37,.65,.07,.15,0xb4a070,-i*.83);
  }
  fence(box,west,north,east,north);fence(box,east,north,east,south);fence(box,east,south,west,south);
  fence(box,west,north,west,-118);fence(box,west,-110,west,south);
  for(const y of [.43,.92,1.34])timberBetween(box,[west,y,-118],[west,y,-110],.12,steel);
  timberBetween(box,[west,.4,-118],[west,1.3,-110],.11,steel);
  box(west+.16,1.27,-117.7,.39,.2,.32,0xbdab83);
  box(1264,.39,-101.3,5.3,.78,1.6,steel);box(1264,.8,-101.3,4.86,.06,1.21,0x71867c);
  for(let i=0;i<5;i++){box(1287+i%3*2.2,.74+Math.floor(i/3)*1.21,-101.3+(i%2)*.15,1.98,1.44,1.56,0xb7a36a);box(1287+i%3*2.2,.76+Math.floor(i/3)*1.21,-101.3+(i%2)*.15,.16,1.48,1.6,wood);}
  // Feed bin, elevated auger and its service ladder.
  timberBetween(box,[1228,4.6,-112],[1240,9.1,-117],.77,0x89968b);
  for(const x of [1230,1236])box(x,2.8,-115,.26,5.6,.27,steel);
}
export function dressCounty(box:CountyBox,sign:Sign) {
  waterTower(box,sign);market(box,sign);surveyFrontages(box,sign);stockyard(box);
  for(const x of [-1,1])for(const z of [-1,1]){
    timberBetween(box,[1196+x*1.35,0,-120+z*1.35],[1196+x*.21,7.35,-120+z*.21],.2,steel);
    timberBetween(box,[1196+x,1.6,-120+z],[1196-x*.62,4.9,-120+z*.62],.1,steel);
  }
  box(1196,7.42,-120.38,.75,.54,1.12,0x8b9a91);
  for(const x of [1514,1520]){box(x,1.28,-334.23,2.4,1.68,.16,0xc8ae76);box(x,1.5,-334.1,.16,1.7,.11,wood);}
  box(1518,1.03,-333.7,8.2,.22,.96,0xab735b);
  for(const x of [1514.8,1517.6,1520.8]){box(x,.45,-332.9,.22,.9,.22,steel);box(x,.91,-332.9,.8,.2,.72,red);}
  for(const [x,opened] of [[1540,1.5],[1548,.12]]){
    const top=3.78;
    box(x,1.88,-362.37,5.25,3.76,.22,0x4b554e);
    box(x,(top+opened)/2,-362.21,4.91,top-opened,.16,0x8a958a);
    for(let y=opened+.2;y<top;y+=.41)box(x,y,-362.10,4.87,.075,.09,0x66766c);
  }
  box(1540,.64,-361.84,1.1,1.28,.83,0x9d6152);
  for(let i=0;i<3;i++){box(1555.8,.23+i*.42,-364,1.21,.39,1.18,0x404740);box(1555.8,.43+i*.42,-364,.54,.035,.51,0x727c70);}
  for(const x of [1432,1435,1438]){box(x,4.2,-501.98,1.7,1.04,.2,0x485854);for(let j=0;j<4;j++)box(x,3.87+j*.22,-501.84,1.54,.09,.16,steel);}
  // Orchard windbreak narrows into the entrance, then opens up at the square.
  for(let i=0;i<7;i++){
    const x=1322+i*5,z=-370+i*1.8;box(x,1.13,z,.52,2.28,.52,wood);
    box(x,2.9,z,2.5,2.1,2.2,i%2?0x798448:0x8a804a);
    box(x+.57,3.46,z-.2,2.02,1.44,1.8,0xa28b4f);
  }
  // Belt galleries between co-op bins, inspection catwalks and weighed sack pallets.
  timberBetween(box,[1624,13.9,-290],[1654,14.9,-290],.92,0x7d887e);
  timberBetween(box,[1624,10.8,-294],[1654,11.3,-294],.42,0x747b73);
  for(let x=1624;x<=1654;x+=3){box(x,11.55+(x-1624)/60,-294,.13,1.25,.13,steel);}
  timberBetween(box,[1624,12.1,-294],[1654,12.6,-294],.11,bone);
  for(let i=0;i<9;i++){const x=1627+i%3*1.32,z=-299.3+Math.floor(i/3)*.86;box(x,.28,z,1.2,.48,.76,0xbcaa7e);box(x,.52,z,.14,.1,.78,wood);}
  box(1416,.3,-516.4,4.6,.6,1.8,0x808477);box(1416,.67,-516.4,4.22,.17,1.35,0x586557);
  for(let i=0;i<5;i++)box(1414.4+i*.8,.78,-516.4,.31,.12,1.42,steel);
  for(const x of [1431,1435]){box(x,.57,-501.5,.28,1.16,.26,0xcba345);box(x,.92,-501.5,.3,.22,.28,0x474d45);}
  // Two concrete wing walls pinch the tailwater below the open sluice.
  for(const side of [-1,1]){
    timberBetween(box,[1450+side*1.5,.63,-510],[1450+side*3.5,.43,-499],.64,0x929086);
  }
  for(let i=0;i<5;i++)box(1447.6,.59+i*.34,-506.8,.58,.09,.14,0xc0a45d);
  box(1448.0,.92,-514.4,5.4,.30,2.40,0x87928a);
  for(let i=0;i<10;i++)box(1445.6+i*.53,1.10,-514.4,.12,.09,2.24,0xa3a593);
  box(1448.1,1.77,-515.58,5.27,.12,.12,0xcaad67);
  for(const x of [1445.6,1448.1,1450.6])box(x,1.40,-515.58,.12,.96,.13,0xa79763);
}
