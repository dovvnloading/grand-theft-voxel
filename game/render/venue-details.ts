import * as THREE from 'three';
import type { VenueDefinition } from '../venue-types';
import { VenueBatch, tint, type RoomBox } from './venue-props';
import { dressRestaurantRoom } from './restaurant-details';

const brass=0xb99b65,paper=0xe1d6ba,ink=0x2c3838;

/** Wall joinery must respect the authored cabinets and boards in front of it. */
function rearFixtureHeight(v:VenueDefinition,x:number,width:number):number{
  let height=0;
  for(const prop of v.props){
    if(['rug','stage','lamp'].includes(prop.kind))continue;
    const turn=prop.rotation??0,hw=(Math.abs(Math.cos(turn))*prop.w+Math.abs(Math.sin(turn))*prop.d)/2;
    const hd=(Math.abs(Math.sin(turn))*prop.w+Math.abs(Math.cos(turn))*prop.d)/2;
    if(prop.z-hd>-v.depth/2+1||prop.z+hd<-v.depth/2||Math.abs(prop.x-x)>hw+width/2+.10)continue;
    height=Math.max(height,prop.h+.065);
  }
  return height;
}

export function buildVenueShell(kit:VenueBatch,v:VenueDefinition):void{
  const b=kit.box,w=v.width,d=v.depth,back=-d/2,side=w/2,c=v.palette;
  const titleWidth=Math.min(w*.50,8.3),titleY=Math.max(3.06,rearFixtureHeight(v,0,titleWidth)+.35),wallHeight=Math.max(3.58,titleY+.37);
  const formal=['hotel','civic','office','theater'].includes(v.style),industrial=['garage','freight','grocer','union'].includes(v.style),club=['club','disco'].includes(v.style);
  // The open camera side reads as a genuine cutaway, with a thick foundation and a door threshold.
  b(0,-.30,0,w+.55,.62,d+.56,0x202929);b(0,-.065,0,w+.28,.15,d+.24,c.trim);
  floor(kit,v);
  b(0,wallHeight/2,back-.1,w+.28,wallHeight,.24,c.wall);b(0,.56,back+.045,w,1.12,.075,tint(c.wall,.72));
  b(0,1.17,back+.12,w,.085,.17,c.trim);b(0,.13,back+.16,w,.22,.11,c.trim);b(0,wallHeight,back-.04,w+.45,.15,.39,c.trim);
  for(const sign of [-1,1]){
    b(sign*(side+.03),1.53,-d*.23,.22,3.06,d*.54,c.wall);
    b(sign*(side+.03),.24,d*.27,.22,.48,d*.46,c.wall);
    b(sign*side,.11,0,.3,.22,d+.15,c.trim);
    b(sign*side,3.1,-d*.23,.31,.12,d*.55,c.trim);
    b(sign*(side-.025),.52,-d*.23,.08,1.04,d*.54,tint(c.wall,.72));
    b(sign*(side-.08),1.11,-d*.23,.13,.07,d*.54,c.trim);
  }
  // A front sill ends on either side of the actual player exit, leaving the opening legible.
  const gap=2.2,doorX=v.entry.x,left=doorX-gap/2+w/2,right=w/2-doorX-gap/2;
  if(left>0)b(-w/2+left/2,.18,d/2,left,.36,.20,c.wall);
  if(right>0)b(doorX+gap/2+right/2,.18,d/2,right,.36,.20,c.wall);
  for(const sign of [-1,1]){b(doorX+sign*1.1,.46,d/2,.18,.92,.25,c.trim);b(doorX+sign*1.1,.89,d/2,.21,.06,.28,brass,0,'metal');}
  b(doorX,.047,d/2-.45,2.10,.045,1.02,tint(c.trim,1.12));
  for(let i=0;i<12;i++)b(doorX-.94+i*.17,.075,d/2-.45,.025,.015,.80,0x9e9c86);
  kit.sign({text:'EXIT  ·  STREET',x:doorX,y:.087,z:d/2-.46,w:1.55,h:.34,flat:true,color:0x3d5a4b});
  // Lighting fixtures, window reveals and wall construction express each building's age.
  if(industrial){
    for(let row=0;row<7;row++)for(let col=0;col<Math.ceil(w/1.1);col++){
      const x=-side+.55+col*1.1+(row%2)*.55;if(x>side-.15)continue;
      b(x,1.42+row*.28,back+.035,Math.min(1.06,side-x),.018,.018,tint(c.wall,.6));
    }
    for(const x of [-w*.39,w*.39]){b(x,1.9,back+.15,.12,3.35,.12,0x586662,0,'metal');b(x,3.46,back+.4,1.55,.15,.44,0x3e4d49);b(x,3.37,back+.4,1.3,.035,.29,0xe7e1bc,0,'light');}
  }else if(formal){
    const count=Math.max(4,Math.floor(w/2.4));for(let i=0;i<=count;i++){const x=-side+.27+i*(w-.54)/count;b(x,1.78,back+.12,.18,3.38,.19,tint(c.wall,1.14));b(x,3.31,back+.18,.33,.19,.28,c.trim);b(x,.21,back+.18,.3,.21,.28,c.trim);}
    b(0,3.32,back+.1,w,.10,.16,brass,0,'metal');
  }else if(club){
    for(let i=0;i<Math.floor(w/.65);i++){const x=-side+.4+i*.65;b(x,1.95,back+.12,.56,2.42,.09,tint(c.wall,i%2?.7:.83));b(x,3.23,back+.17,.31,.035,.05,c.accent,0,'light');}
  }else for(let i=0;i<Math.floor(w/.45);i++)b(-side+.22+i*.45,.56,back+.1,.022,1.02,.024,tint(c.trim,1.35));
  for(const x of [-w*.30,w*.30]){
    const ww=Math.min(2.75,w*.18);
    if(!club&&v.style!=='theater'){
      const bottom=Math.max(1.44,rearFixtureHeight(v,x,ww+.28)+.15),top=wallHeight-.28,wh=top-bottom,cy=(top+bottom)/2;
      // A stocked wall gets a clerestory; never put glazing through its noticeboards.
      if(wh<.40||Math.abs(x)-ww/2<titleWidth/2+.16&&top>titleY-.35)continue;
      b(x,cy,back+.10,ww+.19,wh+.16,.14,c.trim);b(x,cy,back+.19,ww,wh,.05,0x536e70,0,'metal');
      b(x,cy,back+.235,.07,wh,.055,c.trim);if(wh>.85)b(x,cy,back+.235,ww,.075,.055,c.trim);b(x,bottom-.035,back+.33,ww+.28,.10,.43,c.trim);
      if(wh>.85)for(let n=0;n<4;n++)b(x,top-.24+n*.065,back+.27,ww-.08,.025,.045,0x989886);
    }
  }
  b(0,titleY,back+.27,titleWidth+.12,.65,.13,c.trim);
  kit.sign({text:v.name.toUpperCase(),sub:v.subtitle,x:0,y:titleY,z:back+(v.style==='theater'?.79:.345),w:titleWidth,h:.56,color:club?tint(c.accent,.28):c.trim});
  dressIdentity(kit,v,titleY);
  dressRestaurantRoom(kit,v);
}

function floor(kit:VenueBatch,v:VenueDefinition):void{
  const b=kit.box,w=v.width,d=v.depth,c=v.palette.floor;
  b(0,.005,0,w,.05,d,tint(c,.6));
  if(v.floor==='wood'){
    const rows=Math.ceil(d/.38),rowDepth=d/rows;
    for(let row=0;row<rows;row++){
      let x=-w/2;let col=0;while(x<w/2-.01){const length=Math.min(w/2-x,col===0?1.3+(row%3)*.63:3.2);b(x+length/2,.036,-d/2+(row+.5)*rowDepth,length-.012,.024,rowDepth-.012,tint(c,.86+((row*7+col*3)%7)*.045));x+=length;col++;}
    }
  }else if(v.floor==='tile'||v.floor==='marble'){
    const checker=v.style==='diner'&&v.id!=='lantern-noodle-bar';
    const size=v.floor==='marble'?1.48:checker?.76:1.06,nx=Math.ceil(w/size),nz=Math.ceil(d/size),tw=w/nx,td=d/nz;
    for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
      const alt=(ix+iz)%2,shade=checker?(alt?.61:1.15):v.floor==='marble'?(alt?.96:1.08):.92+((ix*3+iz)%4)*.035;
      b(-w/2+(ix+.5)*tw,.035,-d/2+(iz+.5)*td,tw-.017,.022,td-.017,tint(c,shade));
      if(v.floor==='marble'&&(ix+iz)%3===0)b(-w/2+(ix+.5)*tw,.049,-d/2+(iz+.5)*td,tw*.73,.003,.015,tint(c,.76),.38);
    }
  }else if(v.floor==='carpet'){
    b(0,.037,0,w,.022,d,c);
    for(let row=0;row<Math.ceil(d/.52);row++)for(let col=0;col<Math.ceil(w/.52);col++){
      const x=-w/2+.26+col*.52,z=-d/2+.26+row*.52;if(x>w/2-.05||z>d/2-.05)continue;
      b(x,.052,z,.055,.005,.16,tint(c,(row+col)%2?.8:1.16),.65);
    }
  }else{
    const nx=Math.ceil(w/3),nz=Math.ceil(d/3);for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++)b(-w/2+(ix+.5)*w/nx,.031,-d/2+(iz+.5)*d/nz,w/nx-.025,.02,d/nz-.025,tint(c,.92+((ix+iz*3)%5)*.025));
    for(let i=0;i<12;i++)b(Math.sin(i*3.7)*w*.43,.043,Math.cos(i*2.4)*d*.42,.15+(i%4)*.11,.003,.02,tint(c,.76),i*.7);
  }
  // A continuous inlaid border makes the room feel finished from the cutaway view.
  for(const x of [-w/2+.32,w/2-.32])b(x,.055,0,.075,.012,d-.55,v.palette.trim);
  for(const z of [-d/2+.31,d/2-.31])b(0,.055,z,w-.57,.012,.075,v.palette.trim);
}

function dressIdentity(kit:VenueBatch,v:VenueDefinition,titleY:number):void{
  const b=kit.box,w=v.width,d=v.depth,z=-d/2+.27,c=v.palette;
  const plaque=(text:string,sub:string,x:number,y:number,pw:number,ph=.56)=>{if(rearFixtureHeight(v,x,pw)<y-ph/2-.06)kit.sign({text,sub,x,y,z:z+.04,w:pw,h:ph,color:c.trim});};
  const frame=(x:number,y:number,pw:number,ph:number,color:number)=>{if(rearFixtureHeight(v,x,pw)>y-ph/2-.06)return false;b(x,y,z,pw+.12,ph+.12,.07,c.trim);b(x,y,z+.05,pw,ph,.025,color);return true;};
  switch(v.style){
    case 'diner':
      if(v.id==='lantern-noodle-bar'){
        plaque('BROTH  ·  NOODLES  ·  TEA','MADE HERE / EAT HERE',-w*.25,2.3,3.7);
        break;
      }
      plaque('COFFEE  ·  CHOWDER  ·  PIE','THE HARBOR NEVER GOES HUNGRY',-w*.25,1.95,3.7);
      b(w*.25,1.025,z+.17,2.65,.10,.44,c.trim);for(const x of [w*.25-1.0,w*.25+1.0]){b(x,.83,z+.03,.08,.39,.08,c.trim);b(x,.92,z+.18,.08,.08,.36,c.trim);}
      for(let i=0;i<5;i++){b(w*.25-1+i*.5,1.1,z+.15,.34,.08,.24,0xd5ccb0);b(w*.25-1+i*.5,1.25,z+.15,.22,.21,.20,0xe2d4b4);}
      break;
    case 'bakery':
      plaque('FROM THE MARKET TO THE OVEN','CANAL KITCHEN / EVERYBODY WELCOME',-w*.25,2.6,4.1);
      break;
    case 'club':
      for(let col=0;col<11;col++){const h=.35+(col%4)*.20;b(-2.6+col*.52,1.65+h/2,z+.1,.13,h,.035,[0x9a659b,0x82b9bd,0xc7a68c][col%3],0,'light');}
      plaque('SAINT ELECTRIC','AFTER DARK / IN GOOD COMPANY',w*.29,1.5,3.4);break;
    case 'disco':
      for(let col=0;col<13;col++){const x=-w*.36+col*w*.06;b(x,2.02,z+.09,w*.045,1.47,.04,col%2?0x849da3:0xb0a39d,0,'metal');}
      for(const x of [-w*.39,w*.39]){b(x,2.1,z+.2,.12,2.18,.14,brass,0,'metal');b(x,3.12,z+.2,.38,.09,.23,paper);}break;
    case 'theater':
      for(let i=0;i<Math.floor(w/.35);i++){const x=-w/2+.22+i*.35;if(Math.abs(x)>w*.27)b(x,2.10,z+.13,.26,2.55,.22,tint(0x8b4650,i%2?.72:1.02));}
      for(const x of [-w*.27,w*.27]){b(x,1.98,z+.27,.20,2.99,.28,c.trim);b(x,2.03,z+.43,.065,2.88,.04,brass,0,'metal');}
      b(0,titleY,z+.30,w-.55,.65,.36,0x773d47);b(0,titleY+.31,z+.49,w-.57,.055,.06,brass,0,'metal');
      for(let i=0;i<Math.floor(w/.46);i++)b(-w*.46+i*.46,titleY-.37,z+.50,.055,.17,.07,brass,0,'metal');
      {
        // The house performer has a real instrument, on the already-solid stage.
        const stage=v.props.find(p=>p.kind==='stage'),performer=v.residents.find(r=>r.role==='musician');
        if(stage&&performer){const px=performer.x,pz=performer.z+1.0,base=stage.h+.07;
          for(const x of [-1.31,1.31]){b(px+x,base+.51,pz,.12,1.02,.14,0x383235);b(px+x,base+.1,pz-.31,.15,.13,.74,0x383235);}
          b(px,base+.72,pz,2.92,.77,.82,0x393639,0,'metal');b(px,base+1.15,pz+.13,3.03,.10,1.04,0x4b4442,0,'metal');
          b(px,base+1.0,pz-.49,2.89,.12,.43,paper);
          for(let key=0;key<34;key++){const x=px-1.37+key*.083;b(x,base+1.069,pz-.49,.006,.014,.39,0x7b7970);if(![2,6].includes(key%7))b(x+.035,base+1.104,pz-.38,.041,.055,.18,0x25292a);}
          b(px,base+1.36,pz+.02,.91,.38,.055,0x403d3c);b(px,base+1.37,pz-.015,.78,.29,.02,paper);
          for(let line=0;line<4;line++)b(px,base+1.28+line*.055,pz-.03,.67,.013,.012,0x7c837a);
          for(const x of [-.14,.14])b(px+x,base+.14,pz-.55,.09,.055,.30,brass,0,'metal');
        }
      }break;
    case 'hotel':
      if(frame(w*.28,1.95,2.6,1.2,0x6c5942))for(let row=0;row<4;row++)for(let col=0;col<8;col++){const x=w*.28-1.12+col*.32,y=1.48+row*.29;b(x,y,z+.12,.23,.18,.035,0x3c3830);b(x+.03,y-.02,z+.15,.025,.08,.03,brass,0,'metal');}
      plaque('HARBOR HOTEL','ROOMS / MESSAGES / A LITTLE QUIET',-w*.28,1.89,3.4);break;
    case 'pub':
      plaque('UNION TAPROOM','GOOD COMPANY SINCE 1968',0,1.96,w*.65,.72);
      for(const x of [-w*.34,w*.34])if(frame(x,2.44,.73,1.07,0x9e8e6e))b(x,2.37,z+.08,.32,.36,.025,c.accent);break;
    case 'cocktail':
      plaque('BLUE HOUR','A RECORD TURNS. THE NIGHT CAN WAIT.',0,1.82,w*.43);
      for(const x of [-w*.38,w*.38]){b(x,2.12,z+.1,.035,1.17,.07,brass,0,'metal');b(x,2.72,z+.22,.47,.17,.35,0xddc798);b(x,2.60,z+.22,.35,.035,.26,0xffd4a0,0,'light');}break;
    case 'grocer':
      plaque('TODAY AT THE QUAY','LOCAL CATCH / ICE / COLD STORAGE',0,1.94,5.2);
      for(const x of [-w*.32,w*.32]){b(x,.051,1.2,2.0,.01,.30,0x424e4c);for(let i=0;i<13;i++)b(x-.93+i*.15,.063,1.2,.035,.01,.27,0x93a4a0,0,'metal');}break;
    case 'laundrette':
      plaque('WASH  ·  DRY  ·  FOLD','LEAVE IT BETTER THAN YOU FOUND IT',0,1.91,5.1);
      for(const x of [-w*.35,w*.35])if(frame(x,2.1,1.0,1.0,paper)){b(x,2.1,z+.09,.46,.46,.025,0x688d85);b(x,2.1,z+.12,.28,.28,.025,paper);}break;
    case 'clinic':
      if(frame(-w*.31,2.17,1.05,1.05,paper)){b(-w*.31,2.17,z+.08,.17,.63,.025,0x607f6c);b(-w*.31,2.17,z+.08,.63,.17,.025,0x607f6c);}
      plaque('LOW WARD CLINIC','PLEASE CHECK IN AT RECEPTION',0,1.9,4.8);break;
    case 'garage':
      plaque('UNION GARAGE','REBUILD / REPAIR / KEEP GOING',0,1.96,4.8);
      for(const x of [-w*.24,w*.24]){b(x,.055,0,.07,.013,d*.60,0xb6a26b);for(let i=0;i<5;i++)b(x,.055,-d*.25+i*.32,.40,.013,.08,0xb6a26b,.55);}break;
    case 'radio':
      plaque('ON AIR','VESPER COMMUNITY RADIO',0,1.98,3.25,.63);
      for(const x of [-w*.38,w*.38])for(let row=0;row<3;row++)for(let col=0;col<4;col++)b(x-.5+col*.33,1.57+row*.34,z+.1,.27,.28,.12,tint(c.wall,(row+col)%2?.60:.77));break;
    case 'ferry':
      plaque('DEPARTURES','SOUTH FERRY / KEEP YOUR TICKET',0,1.91,5.4);
      for(const x of [-w*.36,w*.36])if(frame(x,2.03,.85,.85,paper)){b(x,2.03,z+.08,.04,.49,.035,ink);b(x+.15,2.23,z+.09,.31,.04,.035,ink);}
      break;
    case 'civic':plaque('PUBLIC SERVICES','ONE CITY / EVERY NEIGHBORHOOD',0,1.86,5.3);break;
    case 'archive':plaque('MUNICIPAL DISPATCH ARCHIVE','EVERY STREET LEAVES A RECORD',0,1.89,5.7);break;
    case 'union':plaque('BREAKWATER LOCAL 14','THE HALL BELONGS TO ITS MEMBERS',0,1.93,5.5);break;
    case 'freight':plaque('VESPER FREIGHT EXCHANGE','DISPATCH / DELIVERY / RECEIVING',0,1.90,5.4);break;
    case 'office':plaque(v.id.includes('crown')?'CROWN DEVELOPMENT':'HARBOR OPERATIONS',v.id.includes('crown')?'A VISION FOR TOMORROW':'TIDES / BERTHS / RADIO WATCH',0,1.9,5.2);break;
    case 'arcade':plaque('BLUE HOUR ARCADE','A LITTLE LONGER. ONE MORE RECORD.',0,1.91,5.2);break;
  }
}

/** Soft, patterned floor light changes slowly; it never strobes. */
export function buildDanceFloor(v:VenueDefinition):THREE.InstancedMesh|undefined{
  if(!['club','disco'].includes(v.style))return;
  const rug=v.props.find(p=>p.kind==='rug');if(!rug)return;
  const nx=Math.max(3,Math.round(rug.w/.83)),nz=Math.max(3,Math.round(rug.d/.83));
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({color:0xffffff}),nx*nz),pose=new THREE.Object3D(),color=new THREE.Color();
  const colors=v.style==='disco'?[0x9b7462,0x6b8991,0xab936c,0x776d95]:[0x4b7179,0x6e557a,0x697c83,0x4c565c];
  for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
    const i=x*nz+z;pose.position.set(rug.x-rug.w/2+(x+.5)*rug.w/nx,.081,rug.z-rug.d/2+(z+.5)*rug.d/nz);pose.scale.set(rug.w/nx-.075,.012,rug.d/nz-.075);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.setHex(colors[(x+z*3)%colors.length]));
  }
  mesh.name='venue-dance-floor';mesh.computeBoundingSphere();return mesh;
}
