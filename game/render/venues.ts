import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameState, Vec2 } from '../core/types';
import type { VenueDefinition, VenueProp, VenueResident } from '../venue-types';
import { VENUES, venueById, venueDoor, venueEntrance, venueIsLive } from '../venues';
import { WORLD } from '../world';
import { activeProtagonist } from '../protagonists';
import { worldClock } from '../world-clock';
import { createOutfitCharacter, applyBodyShape } from './clothing-models';
import { bodyShape } from '../nutrition';
import { restaurantByVenue } from '../food';
import { venueEntryReason, venueNightlifeEnabled, venueNightlifeReason } from '../core/venues';
import { createCharacterMesh, disposeModel, poseCharacter, type StreetWardrobe } from './models';
import { frameCamera } from './camera';
import { VenueBatch, dressVenueProp, disposeVenueGeometry } from './venue-props';
import { buildDanceFloor, buildVenueShell } from './venue-details';
import { HOLDUP_TARGETS, holdupTarget } from '../holdups';
import { createHoldupAlarm, poseHoldupClerk, poseHoldupPlayer } from './holdup-reactions';
import { heistVenueScene } from '../core/heist';
import { HEIST_VENUE_ID } from '../heist-types';
import { BankSet, dressBank } from './bank-interior';
import { InteriorReflections, roomProjector } from './interior-reflections';
import { PoolTableView } from './pool-table';
import { POOL_VENUE_ID, type PoolPresentation, type PoolSide } from '../pool-types';
import { spotNightlife, type NightlifeEventFrame } from '../nightlife-events';
import { nightlifeWeather } from '../core/nightlife';
import { eveningGuests, nightlifeResidentRoutine, type EveningGuest, type EveningGesture } from './nightlife-interiors';
import { VenueNightDetails } from './nightlife-room-details';

type Rig={root:THREE.Bone;leftArm:THREE.Bone;rightArm:THREE.Bone;leftLeg:THREE.Bone;rightLeg:THREE.Bone};
type Resident={body:THREE.Group;definition:EveningGuest;floor:number;phase:number;seat:number;forward:number;fade?:THREE.Material[]};
const skinTones=[0xc69a79,0x986e51,0xd6aa89,0xad795b,0x815b43,0xbe9978];
function wardrobe(v:VenueDefinition,r:VenueResident,index:number):StreetWardrobe{
  if(r.role==='staff'){
    if(v.style==='clinic')return 'clinic';
    if(['garage','freight','grocer'].includes(v.style))return 'overalls';
    if(['club','disco','radio','arcade'].includes(v.style))return 'headphones';
    if(['civic','office','hotel','archive','ferry'].includes(v.style))return 'suit';
    return 'apron';
  }
  if(r.role==='musician')return 'headphones';
  return (['coat','bomber','suit','hood'] as StreetWardrobe[])[index%4];
}
function floorHeight(v:VenueDefinition,p:Vec2):number{
  let height=.075;
  for(const prop of v.props){
    const danceSurface=prop.kind==='rug'&&['club','disco'].includes(v.style);
    if(prop.kind!=='stage'&&!danceSurface)continue;
    const angle=prop.rotation??0,dx=p.x-prop.x,dz=p.z-prop.z,localX=dx*Math.cos(angle)-dz*Math.sin(angle),localZ=dx*Math.sin(angle)+dz*Math.cos(angle);
    if(Math.abs(localX)<prop.w/2&&Math.abs(localZ)<prop.d/2)height=Math.max(height,danceSurface?.095:prop.h+.11);
  }return height;
}
function studioGlazing(kit:VenueBatch,root:THREE.Group,p:VenueProp,color:number):void{
  const turn=p.rotation??0,cs=Math.cos(turn),sn=Math.sin(turn),bottom=1.20,top=p.h,center=(bottom+top)/2;
  for(const x of [-p.w/2,0,p.w/2])kit.box(p.x+x*cs,center,p.z-x*sn,.065,top-bottom+.12,.11,color,turn,'metal');
  for(const y of [bottom,top])kit.box(p.x,y,p.z,p.w,.085,.11,color,turn,'metal');
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(p.w-.13,top-bottom-.10),new THREE.MeshStandardMaterial({color:0x9fc0bb,transparent:true,opacity:.16,roughness:.22,metalness:.1,depthWrite:false,side:THREE.DoubleSide}));
  glass.name='studio-glazing';glass.position.set(p.x,center,p.z);glass.rotation.y=turn;root.add(glass);
}
function poseDancer(body:THREE.Group,time:number,phase:number,still:boolean):void{
  const rig=body.userData.characterRig as Rig|undefined;if(!rig)return;
  const t=still?phase:time*2.3+phase,sway=Math.sin(t),step=Math.sin(t*.5);
  rig.root.position.y=.035*Math.abs(sway);rig.root.rotation.set(.025,.06*step,.055*sway);
  rig.leftArm.rotation.set(.45+.42*Math.sin(t*.5),-.05,-.32-.18*sway);rig.rightArm.rotation.set(.8+.50*Math.sin(t*.5+.8),.08,.36+.13*sway);
  rig.leftLeg.rotation.set(.16*step,0,-.025);rig.rightLeg.rotation.set(-.16*step,0,.025);
}
/** Mara works bricks out of the strongroom into an open duffel. */
function poseFilling(body:THREE.Group,time:number):void{
  const rig=body.userData.characterRig as Rig|undefined;if(!rig)return;
  const reach=Math.sin(time*7.5);
  rig.root.rotation.set(.16,0,.03*reach);rig.leftArm.rotation.set(1.15+.3*reach,-.1,-.12);rig.rightArm.rotation.set(1.15-.3*reach,.1,.12);
}
/** These residents remain seated. Replace rigid walking legs with folded, floor-supported legs. */
function fitSeatedCharacter(body:THREE.Group,surface:number,floor:number,scale:number):number{
  const rig=body.userData.characterRig as Rig,hip=(surface-floor)/scale+.115;
  body.traverse(object=>{
    if(!(object instanceof THREE.SkinnedMesh))return;
    const geometry=object.geometry,index=geometry.getIndex(),joints=geometry.getAttribute('skinIndex');if(!index||!joints)return;
    const legs=[object.skeleton.bones.indexOf(rig.leftLeg),object.skeleton.bones.indexOf(rig.rightLeg)],retained:number[]=[];
    for(let i=0;i<index.count;i+=3)if(!legs.includes(joints.getX(index.getX(i))))retained.push(index.getX(i),index.getX(i+1),index.getX(i+2));
    geometry.setIndex(retained);
  });
  const parts:THREE.BufferGeometry[]=[];
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,hex:number)=>{
    const geometry=new THREE.BoxGeometry(w,h,d).translate(x,y,z),color=new THREE.Color(hex),colors=new Float32Array(geometry.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=color.r;colors[i+1]=color.g;colors[i+2]=color.b;}
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);
  };
  block(0,hip-.01,.02,.56,.21,.34,0x273b40);
  for(const x of [-.18,.18]){
    block(x,hip,-.15,.25,.23,.44,0x273b40);
    block(x,(.16+hip-.02)/2,-.35,.25,hip-.18,.24,0x273b40);
    block(x,.08,-.43,.28,.16,.44,0x111a20);
  }
  const geometry=mergeGeometries(parts,false)!;parts.forEach(part=>part.dispose());
  const legs=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.18}));
  legs.name='seated-legs';legs.castShadow=true;legs.receiveShadow=true;body.add(legs);
  return hip-.78;
}
function poseResident(item:Resident,time:number,live:boolean,reducedMotion:boolean,energy=0,showLive=false,program?:NightlifeEventFrame):void{
  const {body,definition:r,phase}=item;
  const occupancy=r.evening?THREE.MathUtils.smoothstep(energy,r.evening.threshold,r.evening.threshold+.09):1;
  body.visible=(!r.nightOnly||live)&&occupancy>.001;if(!body.visible)return;
  if(item.fade)for(const material of item.fade){material.opacity=occupancy;material.depthWrite=occupancy>.98;}
  const t=reducedMotion?phase:time;body.position.set(r.x+Math.sin(r.heading)*item.forward,item.floor,r.z-Math.cos(r.heading)*item.forward);body.rotation.y=-r.heading;poseCharacter(body,0,0);
  const rig=body.userData.characterRig as Rig|undefined;if(!rig)return;
  const interval=!!program&&['doors','interval','last-orders','closing'].includes(program.stage);
  if(r.role==='dancer'&&live&&!interval){poseDancer(body,t,phase,reducedMotion);return;}
  if(r.pose==='seated'){
    rig.root.position.y=item.seat;rig.leftArm.rotation.set(.44,0,-.08);rig.rightArm.rotation.set(.53,0,.06);
  }else if(r.pose==='working'||r.role==='staff'||r.role==='musician'){
    const busy=Math.sin(t*.57+phase);rig.leftArm.rotation.set(.68+busy*.08,-.14,-.12);rig.rightArm.rotation.set(.83-busy*.10,.10,.09);rig.root.rotation.set(-.025,0,.012*busy);
  }else{const breathe=Math.sin(t*.65+phase);rig.root.rotation.z=.012*breathe;if(Math.sin(phase)>0){rig.rightArm.rotation.set(.62+breathe*.03,0,.12);rig.leftArm.rotation.z=-.055;}}
  const gesture=r.evening?.gesture??r.routine;
  if(gesture){
    const cycle=reducedMotion?phase:(time+phase*3)%13;
    if(gesture==='supper'){
      const sip=cycle>8?Math.sin((cycle-8)/5*Math.PI):0;
      rig.rightArm.rotation.set(.72+sip*.63,-.18,.13);rig.leftArm.rotation.set(.53,0,-.10);
    }else if(gesture==='cabinet'){
      rig.leftArm.rotation.set(.82,0,-.07);rig.rightArm.rotation.set(.77+(reducedMotion?0:Math.sin(time*4+phase)*.055),0,.07);
    }else if(gesture==='audience'){
      const applause=showLive&&(program?program.stage==='encore'||program.stage==='interval'&&program.stageProgress<.14
        :(t+phase*.22)%46>41);
      if(applause){const clap=reducedMotion?0:Math.sin(time*6+phase)*.09;
        rig.leftArm.rotation.set(.98,-.12,.21+clap);rig.rightArm.rotation.set(.98,.12,-.21-clap);}
    }else if(gesture==='reading'||gesture==='records'){
      const turn=cycle>10?Math.sin((cycle-10)/3*Math.PI):0;
      rig.leftArm.rotation.set(.86,-.10,.16);rig.rightArm.rotation.set(.96+turn*.12,.10,-.10-turn*.12);
      rig.root.rotation.x=.028;
    }else if(gesture==='folding'){
      const fold=reducedMotion?.5:(Math.sin(time*.95+phase)+1)/2;
      rig.root.rotation.x=.045;rig.leftArm.rotation.set(.86+fold*.18,-.18,.13);
      rig.rightArm.rotation.set(.89+(1-fold)*.20,.17,-.13);
    }else if(gesture==='travel'){
      const check=cycle>9?Math.sin((cycle-9)/4*Math.PI):0;
      rig.leftArm.rotation.set(.50+check*.32,0,-.08);rig.rightArm.rotation.set(.56+check*.43,.12,.12);
      rig.root.rotation.y=(reducedMotion?0:Math.sin(time*.22+phase))*.025;
    }else{
      rig.root.rotation.y=.035*Math.sin(t*.38+phase);
      if(cycle<4)rig.rightArm.rotation.set(.65,.12,.28+(reducedMotion?0:Math.sin(time*1.1+phase)*.08));
    }
  }
}

function guestHandProp(body:THREE.Group,gesture:EveningGesture,index:number):void{
  const hand=(body.userData.characterRig as Rig).rightArm;
  if(gesture==='supper'){
    const cup=new THREE.Mesh(new THREE.BoxGeometry(.14,.17,.14),new THREE.MeshStandardMaterial({color:0xe4d9d1,roughness:.45}));
    cup.name='evening-coffee-cup';cup.position.set(0,-.49,-.075);hand.add(cup);return;
  }
  if(!['reading','records','travel','folding'].includes(gesture))return;
  const parts:THREE.BufferGeometry[]=[];
  const piece=(x:number,y:number,z:number,w:number,h:number,d:number,paint:number)=>{
    const geometry=new THREE.BoxGeometry(w,h,d).translate(x,y,z),color=new THREE.Color(paint);
    const colors=new Float32Array(geometry.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=color.r;colors[i+1]=color.g;colors[i+2]=color.b;}
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(geometry);
  };
  const w=gesture==='travel'?.18:gesture==='reading'?.43:.34,d=gesture==='travel'?.12:.29;
  const color=gesture==='folding'?[0xc5bdcf,0x91a0b6,0xc1979d][index%3]:gesture==='records'?0x987aa9:0xe6dce0;
  piece(0,0,0,w,gesture==='folding'?.055:.024,d,color);
  if(gesture==='folding')piece(0,.03,d*.2,w*.84,.008,.023,0xf0e5ed);
  else if(gesture==='records'){
    piece(0,.016,0,w*.63,.012,d*.68,0x393443);piece(0,.025,0,.06,.008,.06,0xc3abd9);
  }else for(let row=0;row<3;row++)piece(-w*.03,.016,-d*.27+row*d*.22,w*.69,.008,.014,0x616171);
  const geometry=mergeGeometries(parts,false)!;parts.forEach(part=>part.dispose());
  const prop=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}));
  prop.name=`evening-${gesture}-prop`;prop.position.set(-.06,-.48,-.10);hand.add(prop);
}

/** The scene is scoped to one room and released on departure, including all map textures. */
export class VenueInterior {
  private readonly scene=new THREE.Scene();
  private readonly reflections=new InteriorReflections(this.scene);
  private readonly reflectionPosition=new THREE.Vector3(0,1.7,0);
  private readonly camera=new THREE.OrthographicCamera();
  private readonly focus=new THREE.Vector3();
  private readonly shell=new THREE.Group();
  private readonly roomBounds=new THREE.Box3();
  private framingKey='';
  private framing={span:18,centerX:0,centerZ:0,travelX:0,travelZ:0,tilt:0};
  private actor=createOutfitCharacter('mara');
  private look='mara/original';
  private residents:Resident[]=[];
  private definition?:VenueDefinition;
  private key=new THREE.DirectionalLight(0xffe4bf,1.35);
  private ambient=new THREE.HemisphereLight(0xc9d7d3,0x69614d,.92);
  private accents:THREE.PointLight[]=[];
  private practicals:(THREE.PointLight|THREE.SpotLight)[]=[];
  private danceFloor?:THREE.InstancedMesh;
  private cues:THREE.Mesh[]=[];
  private alarm?:ReturnType<typeof createHoldupAlarm>;
  private bank?:BankSet;
  private cashCue?:THREE.Mesh;
  private cashTargetId?:string;
  private cashCueMaterial=new THREE.MeshBasicMaterial({color:0xe9ad60,transparent:true,opacity:.85,depthWrite:false});
  private cueMaterial=new THREE.MeshBasicMaterial({color:0xd6b77a,transparent:true,opacity:.8,depthWrite:false});
  private cueGeometry=new THREE.RingGeometry(.26,.31,4);
  private lastLive:boolean|undefined;
  private pool?:PoolTableView;
  private nightDetails?:VenueNightDetails;
  /** The pool controller's presentation, set by the renderer each frame. */
  poolView:PoolPresentation|null=null;
  constructor(){
    this.scene.background=new THREE.Color(0x182322);this.scene.add(this.shell,this.actor,this.key,this.key.target,this.ambient);
    this.key.position.set(-8,15,7);this.key.target.position.set(0,0,-1);this.key.castShadow=true;this.key.shadow.mapSize.set(1536,1536);this.key.shadow.bias=-.00045;this.key.shadow.normalBias=.025;
  }
  private build(v:VenueDefinition):void{
    this.clearRoom();this.definition=v;this.lastLive=undefined;this.scene.background=new THREE.Color(v.palette.trim).multiplyScalar(.31);
    const kit=new VenueBatch();buildVenueShell(kit,v);
    v.props.forEach((prop,i)=>{if(v.id===POOL_VENUE_ID&&prop.kind==='pool-table'){this.pool=new PoolTableView(this.scene,prop);return;}if(v.style==='radio'&&prop.kind==='mirror')studioGlazing(kit,this.shell,prop,v.palette.trim);else dressVenueProp(kit,prop,v,i);});
    const till=HOLDUP_TARGETS.find(target=>target.venueId===v.id);
    if(till){
      const x=(Math.sign(till.position.x)||1)*(v.width/2-.65),z=-v.depth/2+.11;
      kit.box(x,2.98,z,.38,.51,.18,0x454a43,0,'metal');
      kit.sign({text:'ALARM',x,y:2.81,z:z+.097,w:.29,h:.07,color:0x454a43});
      this.alarm=createHoldupAlarm(this.shell,x,3.05,z+.125);
      this.cashTargetId=till.id;this.cashCue=new THREE.Mesh(this.cueGeometry,this.cashCueMaterial);this.cashCue.name='venue-cash-counter';
      this.cashCue.rotation.x=-Math.PI/2;this.cashCue.scale.setScalar(1.25);this.cashCue.position.set(till.position.x,floorHeight(v,till.position)+.028,till.position.z);this.scene.add(this.cashCue);
    }
    if(v.id===HEIST_VENUE_ID){
      dressBank(kit,v);
      const x=-v.width/2+.65,z=-v.depth/2+.11;
      kit.box(x,2.98,z,.38,.51,.18,0x454a43,0,'metal');
      kit.sign({text:'ALARM',x,y:2.81,z:z+.097,w:.29,h:.07,color:0x454a43});
      this.alarm=createHoldupAlarm(this.shell,x,3.05,z+.125);
      this.bank=new BankSet(this.scene,v,this.cueGeometry,this.cashCueMaterial);
    }
    kit.finish(this.shell);
    this.nightDetails=new VenueNightDetails(this.shell,v);
    this.danceFloor=buildDanceFloor(v);if(this.danceFloor)this.shell.add(this.danceFloor);
    this.roomBounds.setFromObject(this.shell);this.framingKey='';
    const extent=Math.max(v.width,v.depth)/2+2;Object.assign(this.key.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.5,far:40});this.key.shadow.camera.updateProjectionMatrix();
    const colored=!!v.liveHours;this.ambient.intensity=colored?.65:.91;this.key.intensity=colored?.78:1.23;
    const addLight=(color:number,power:number,x:number,y:number,z:number,range:number)=>{const light=new THREE.PointLight(color,power,range,2);light.position.set(x,y,z);this.scene.add(light);return light;};
    for(const light of [roomProjector(v.palette.light,colored?68:88,-v.width*.25,3.5,-v.depth*.13,Math.max(10,v.width*.70)),
      roomProjector(0xffd8a1,62,v.width*.29,3.25,v.depth*.19,Math.max(9,v.width*.61))]){
      this.scene.add(light,light.target);this.practicals.push(light);
    }
    this.practicals.push(addLight(0x9fc7cd,18,0,2.65,-v.depth*.44,9));
    if(colored){this.accents.push(addLight(v.palette.accent,75,-v.width*.31,3.0,-v.depth*.26,Math.max(9,v.width*.6)));this.accents.push(addLight(v.style==='disco'?0xe7a36e:0x68bfc9,58,v.width*.31,3.0,-v.depth*.11,Math.max(9,v.width*.6)));}
    const residents:EveningGuest[]=[...v.residents.map(resident=>({...resident,routine:nightlifeResidentRoutine(v,resident)})),...eveningGuests(v)];
    residents.forEach((resident,index)=>{
      const body=createCharacterMesh(resident.color,'civilian',wardrobe(v,resident,index),resident.skin??skinTones[index%skinTones.length]);body.name=`venue-resident-${resident.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
      const scale=.95+(index%4)*.025;body.scale.setScalar(scale);this.scene.add(body);
      const seat=v.props.find(prop=>{
        if(!['chair','bench','sofa','booth'].includes(prop.kind))return false;
        const angle=prop.rotation??0,dx=resident.x-prop.x,dz=resident.z-prop.z;
        return Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle))<prop.w/2+.2&&Math.abs(dx*Math.sin(angle)+dz*Math.cos(angle))<prop.d/2+.2;
      });
      const floor=floorHeight(v,resident),seatY=(seat?(seat.kind==='sofa'?seat.h*.565:seat.kind==='booth'?seat.h*.50:v.style==='theater'&&seat.kind==='chair'?.535:seat.h*.48+.055)+.065:.54)+floor-.075;
      let forward=0,poseHeight=0;
      if(resident.pose==='seated'){
        if(seat){
          const turn=seat.rotation??0,localZ=(resident.x-seat.x)*Math.sin(turn)+(resident.z-seat.z)*Math.cos(turn);
          const front=seat.d*(seat.kind==='booth'?-.025:seat.kind==='sofa'?.425:v.style==='theater'&&seat.kind==='chair'?.41:.455);
          forward=Math.max(0,front-localZ-.22*scale);
        }
        poseHeight=fitSeatedCharacter(body,seatY,floor,scale);
      }
      let fade:THREE.Material[]|undefined;
      const gesture=resident.evening?.gesture??resident.routine;
      if(gesture)guestHandProp(body,gesture,index);
      if(resident.evening){
        const materials=new Set<THREE.Material>();
        body.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material);});
        fade=[...materials];for(const material of fade){material.transparent=true;material.opacity=0;}
      }
      this.residents.push({body,definition:resident,floor,phase:index*2.399,seat:poseHeight,forward,fade});
    });
    for(const action of v.interactions){const cue=new THREE.Mesh(this.cueGeometry,this.cueMaterial);cue.name=`venue-action-${action.id}`;cue.rotation.x=-Math.PI/2;cue.position.set(action.x,floorHeight(v,action)+.024,action.z);this.scene.add(cue);this.cues.push(cue);}
  }
  draw(renderer:THREE.WebGLRenderer,s:GameState,width:number,height:number,zoom:number,reducedMotion=false,reducedFlashes=false,alpha=1,pose?:{x:number;z:number;heading:number}):void{
    const p=s.venue;if(!p)return;const v=venueById(p.venueId);if(!v)return;if(this.definition?.id!==v.id)this.build(v);
    const active=holdupTarget(s.holdups.active?.targetId),reported=holdupTarget(s.holdups.pending?.targetId);
    const incident=active?.venueId===v.id?active:reported?.venueId===v.id?reported:undefined;
    const demanding=active?.venueId===v.id&&s.holdups.active;
    const bankScene=v.id===HEIST_VENUE_ID?heistVenueScene(s):undefined,bankIncident=!!bankScene?.incident;
    const live=venueIsLive(v,s.time),night=worldClock(s.time).darkness;
    const evening=venueNightlifeEnabled(s)&&!venueEntryReason(s,v)?spotNightlife(v.id,s.time,nightlifeWeather(s)):undefined;
    const interval=!!evening?.event&&['live','ending'].includes(evening.event.phase)
      &&['doors','interval','last-orders','closing'].includes(evening.event.stage);
    const protagonist=activeProtagonist(s),outfit=s.wardrobe.equipped[protagonist],look=`${protagonist}/${outfit}`;
    if(look!==this.look){disposeModel(this.actor);this.actor=createOutfitCharacter(protagonist,outfit);this.look=look;this.scene.add(this.actor);}
    applyBodyShape(this.actor,bodyShape(s,protagonist));
    const at=pose??{x:p.x,z:p.z,heading:s.player.heading};
    this.actor.position.set(at.x,floorHeight(v,at),at.z);this.actor.rotation.y=-at.heading;poseCharacter(this.actor,s.time*(s.player.sprinting?11:8),s.player.moving?1:0,s.player.sprinting);
    if(demanding&&incident){this.actor.rotation.y=-Math.atan2(incident.staffPosition.x-p.x,p.z-incident.staffPosition.z);poseHoldupPlayer(this.actor,reducedMotion?1:demanding.elapsed);}
    else if(bankScene&&bankScene.filling>0){this.actor.rotation.y=0;poseFilling(this.actor,reducedMotion?0:s.time);}
    else if(bankIncident&&!s.player.moving)poseHoldupPlayer(this.actor,1);
    else if(p.activity==='dance'&&!interval)poseDancer(this.actor,s.time,.8,reducedMotion);
    else if(p.activity==='listen'){const rig=this.actor.userData.characterRig as Rig|undefined;if(rig){rig.rightArm.rotation.set(1.85,0,.16);rig.root.rotation.z=reducedMotion?0:Math.sin(s.time*.6)*.025;}}
    this.pool?.update(s.time,p.pool,this.poolView,this.actor,{x:p.x,z:p.z,moving:s.player.moving},alpha,reducedMotion);
    const showLive=!incident&&!bankIncident&&!!evening&&(v.style==='theater'&&live
      || !!evening.event&&!evening.event.outdoors&&['live','ending'].includes(evening.event.phase));
    // The room dims a little while the table is framed, so the table lamp carries the shot.
    {const dim=1-.3*(this.pool?.eased??0);this.lastLive=live;this.ambient.intensity=(v.liveHours?(live?.65:.98):.91)*dim;this.key.intensity=(v.liveHours?(live?.78:1.18):1.23)*dim;}
    this.residents.forEach(resident=>{
      poseResident(resident,s.time,live,reducedMotion,evening?.energy??0,showLive,evening?.event);
      if(!(incident||bankIncident)||!resident.body.visible)return;
      // Stop dancing/working immediately; seated people keep their supported pose.
      poseCharacter(resident.body,0,0);const rig=resident.body.userData.characterRig as Rig|undefined;if(!rig)return;
      if(resident.definition.pose==='seated')rig.root.position.y=resident.seat;
      if(incident&&resident.definition.name===incident.staff){
        resident.body.rotation.y=-Math.atan2(p.x-resident.body.position.x,resident.body.position.z-p.z);
        poseHoldupClerk(resident.body,reducedMotion?0:s.time,reducedMotion?1:demanding?demanding.elapsed:1);
      }else if(bankScene?.stage==='code'&&resident.definition.name==='Lorraine Hatch'){
        // Dual control: Lorraine turns to face Mara and waits to see how real this has to look.
        resident.body.rotation.y=-Math.atan2(p.x-resident.body.position.x,resident.body.position.z-p.z);
        poseHoldupClerk(resident.body,reducedMotion?0:s.time,1);
      }else{
        rig.leftArm.rotation.set(1.72,-.2,-.22);rig.rightArm.rotation.set(2.14,.2,.23);rig.root.rotation.set(-.055,0,.025*Math.sin(resident.phase));
      }
    });
    this.alarm?.update(s.time,reported?.venueId===v.id||!!(demanding&&demanding.reported)||!!bankScene?.alarm,reducedFlashes||reducedMotion);
    this.bank?.update(s.time,bankScene,reducedMotion);
    this.accents.forEach((light,index)=>{const breathe=reducedFlashes||reducedMotion?1:.91+.09*Math.sin(s.time*.45+index*1.7);light.intensity=(index?58:75)*(live?(interval?.46:1):.13)*breathe;if(!reducedMotion)light.position.z=-v.depth*.2+Math.sin(s.time*.15+index*2.5)*.8;});
    if(this.danceFloor){const material=this.danceFloor.material as THREE.MeshBasicMaterial;material.color.setScalar(live?(reducedFlashes?1:.92+.06*Math.sin(s.time*.44)):.33);}
    if(this.practicals[2])this.practicals[2].intensity=18*(1-night*.45);
    if(this.cashCue&&this.cashTargetId)this.cashCue.visible=s.wanted.phase==='clear'&&!s.holdups.pending&&!incident&&(s.holdups.records[this.cashTargetId]?.cooldownUntil??0)<=s.time&&Math.hypot(p.x-this.cashCue.position.x,p.z-this.cashCue.position.z)<3.6;
    for(let i=0;i<this.cues.length;i++){const action=v.interactions[i],cashOverlap=this.cashCue?.visible&&Math.hypot(action.x-this.cashCue.position.x,action.z-this.cashCue.position.z)<.6;this.cues[i].visible=!p.pool&&!incident&&!bankIncident&&!cashOverlap&&Math.hypot(p.x-action.x,p.z-action.z)<3.6;}
    this.frameRoom(p,width,height,zoom);if(this.pool&&this.pool.eased>0)this.frameTable(width,height);
    this.nightDetails?.update(s.time,evening,reducedMotion,reducedFlashes,!!incident||bankIncident);
    this.reflections.update(renderer,`${v.id}/${live?'evening':'day'}`,this.reflectionPosition,
      [this.actor,...this.residents.map(resident=>resident.body),...this.cues,...(this.cashCue?[this.cashCue]:[]),
        ...(this.bank?.reflectionExclusions??[])]);
    renderer.setRenderTarget(null);renderer.render(this.scene,this.camera);
  }
  private frameRoom(p:Vec2,width:number,height:number,zoom:number):void{
    const key=`${width}/${height}/${zoom}`;
    if(this.framingKey!==key){
      this.framingKey=key;this.focus.set(0,.5,0);
      frameCamera(this.camera,this.focus,width,height,1,20,20.8,1.8);
      const corner=new THREE.Vector3(),bounds=this.roomBounds;
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        corner.set(x,y,z).applyMatrix4(this.camera.matrixWorldInverse);
        left=Math.min(left,corner.x);right=Math.max(right,corner.x);bottom=Math.min(bottom,corner.y);top=Math.max(top,corner.y);
      }
      // Fit the actual architecture, including cornice and foundation, between the HUD and controls.
      const viewportHeight=Math.max(1,height),aspect=Math.max(1,width)/viewportHeight;
      const topMargin=Math.min(72,viewportHeight*.10),bottomMargin=Math.min(width<720?104:76,viewportHeight*.15);
      const available=Math.max(.55,1-(topMargin+bottomMargin)/viewportHeight),span=Math.max(13,(top-bottom+.35)/available)*zoom;
      const axes=this.camera.matrixWorld.elements,upX=axes[4],upZ=axes[6],rightX=axes[0],rightZ=axes[2];
      const tilt=upX/upZ,centerZ=((top+bottom)/2-(bottomMargin-topMargin)*span/(2*viewportHeight))/upZ;
      const horizontalScale=rightX-rightZ*tilt,centerX=((left+right)/2-rightZ*centerZ)/horizontalScale;
      this.framing={span,centerX,centerZ,tilt,
        travelX:Math.max(0,(right-left+.65-span*aspect)/(2*horizontalScale)),
        travelZ:Math.max(0,(top-bottom+.35-span*available)/(2*Math.abs(upZ)))};
    }
    const f=this.framing,x=f.centerX+THREE.MathUtils.clamp(p.x-f.centerX,-f.travelX,f.travelX);
    const z=f.centerZ-f.tilt*x+THREE.MathUtils.clamp((p.z-f.centerZ)*.65,-f.travelZ,f.travelZ);
    this.focus.set(x,.5,z);frameCamera(this.camera,this.focus,width,height,f.span,20,20.8,1.8);
  }
  /** Swing from the room view to the table as a rack starts, and back as it ends. */
  private frameTable(width:number,height:number):void{
    const t=this.pool!.eased,shot=this.pool!.tableCamera(width,height),camera=this.camera,aspect=Math.max(1,width)/Math.max(1,height);
    const view=THREE.MathUtils.lerp(camera.top-camera.bottom,shot.height,t);
    this.focus.lerp(shot.focus,t);camera.quaternion.slerp(shot.quaternion,t);
    camera.position.copy(this.focus).addScaledVector(new THREE.Vector3(0,0,1).applyQuaternion(camera.quaternion),24);
    camera.left=-view*aspect/2;camera.right=view*aspect/2;camera.top=view/2;camera.bottom=-view/2;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  capturePool(s:GameState):void{this.pool?.capture(s.venue?.pool);}
  poolTableAt(clientX:number,clientY:number,rect:DOMRect):{x:number;y:number}|null{return this.pool&&this.pool.eased>.5?this.pool.tableAt(this.camera,clientX,clientY,rect):null;}
  poolScreen(x:number,y:number,rect:DOMRect):{x:number;y:number}|null{return this.pool?this.pool.screenOf(this.camera,x,y,rect):null;}
  poolReady(side:PoolSide,s:GameState):boolean{return this.pool?.ready(side,s.venue?.pool)??false;}
  private clearRoom():void{
    this.reflections.clear();
    this.nightDetails?.dispose();this.nightDetails=undefined;
    this.pool?.dispose();this.pool=undefined;
    for(const resident of this.residents)disposeModel(resident.body);this.residents=[];
    this.cashCue?.removeFromParent();this.cashCue=undefined;this.cashTargetId=undefined;this.bank?.dispose();this.bank=undefined;
    for(const light of [...this.accents,...this.practicals]){light.removeFromParent();if(light instanceof THREE.SpotLight)light.target.removeFromParent();light.dispose();}this.accents=[];this.practicals=[];this.cues.forEach(cue=>cue.removeFromParent());this.cues=[];
    for(const child of [...this.shell.children])disposeVenueGeometry(child);this.shell.clear();this.danceFloor=undefined;this.alarm=undefined;this.definition=undefined;
  }
  dispose():void{this.clearRoom();disposeModel(this.actor);this.key.shadow.dispose();this.cueMaterial.dispose();this.cashCueMaterial.dispose();this.cueGeometry.dispose();}
}

/** A small permanent plaque and grounded threshold connect the room to its real street door. */
export class VenueFrontages {
  private entries:{root:THREE.Group;position:Vec2;venue:VenueDefinition;lamp:THREE.Mesh}[]=[];
  constructor(scene:THREE.Scene){
    for(const venue of VENUES){
      const door=venueDoor(venue,WORLD),position=venueEntrance(venue,WORLD);if(!door||!position)continue;
      const root=new THREE.Group();root.name=`venue-door-${venue.id}`;root.position.set(door.x,0,door.z);const kit=new VenueBatch(),b=kit.box;
      // Details are deliberately shallow: the original facade and collision remain authoritative.
      b(0,.05,.64,2.30,.055,1.12,0x5f695c);b(0,.079,1.15,2.16,.015,.07,0xc7b487);for(const x of [-1.07,1.07])b(x,.079,.64,.045,.015,1.07,0xc7b487);
      b(1.91,1.74,.20,.90,.60,.09,0x344c43);b(1.91,2.10,.24,1.02,.09,.30,0x675d47);
      const restaurant=restaurantByVenue(venue.id),ink=restaurant?venue.palette.accent:0x35544a;
      kit.sign({text:restaurant?'MENU':'OPEN',sub:restaurant?'FOOD SERVED':'COME INSIDE',x:1.91,y:1.74,z:.255,w:.81,h:.49,color:ink});
      kit.sign({text:restaurant?'COME IN & EAT':'WELCOME',x:0,y:.085,z:.65,w:1.69,h:.34,flat:true,color:0x495c4f});
      if(venue.id==='canal-kitchen'||venue.id==='lantern-noodle-bar'){
        b(0,2.83,.17,4.6,.64,.15,venue.palette.trim);
        kit.sign({text:venue.name.toUpperCase(),x:0,y:2.83,z:.255,w:4.4,h:.50,color:venue.palette.trim});
      }
      kit.finish(root);
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.63,.055,.17),new THREE.MeshBasicMaterial({color:0xffd99d}));lamp.position.set(1.91,2.04,.27);root.add(lamp);scene.add(root);this.entries.push({root,position,venue,lamp});
    }
  }
  update(s:GameState,focus:Vec2,title:boolean):void{
    for(const entry of this.entries){entry.root.visible=!title&&!venueNightlifeReason(s,entry.venue)&&Math.hypot(focus.x-entry.position.x,focus.z-entry.position.z)<105;if(entry.root.visible)(entry.lamp.material as THREE.MeshBasicMaterial).color.setHex(entry.venue.liveHours&&venueIsLive(entry.venue,s.time)?entry.venue.palette.accent:0xffd99d);}
  }
  dispose():void{for(const entry of this.entries)disposeVenueGeometry(entry.root);this.entries=[];}
}
