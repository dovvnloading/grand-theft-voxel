import * as THREE from 'three';
import { ANIMAL_SPECIES, type AnimalSpeciesId } from '../core/animal-catalog';
import type { AnimalState } from '../core/animals';
import type { GameState, Vec2, ViewBounds } from '../core/types';
import { poseAnimal, type AnimalPiece, type AnimalPose } from './animal-models';

const VISIBLE_LIMIT=160,PARTS_PER_ANIMAL=96;
const angleLerp=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const hash=(value:string)=>{let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
interface ModelProfile { scale:THREE.Vector3; pivot:number; centerZ:number; }
interface Presentation {quality:'high'|'low';bloodIntensity:'full'|'reduced'|'off';reducedMotion:boolean;hidden:boolean;rain:number;}

/** Two shared opaque draws, one ground-contact/wake draw. No per-animal meshes,
 * materials or scene nodes. Gameplay state exclusively owns life and position. */
export function createAnimals(scene:THREE.Scene){
  const root=new THREE.Group();root.name='Vesper and Bellwether animals';scene.add(root);
  const geometry=new THREE.BoxGeometry(1,1,1),earGeometry=new THREE.ConeGeometry(.5,1,4,1);
  const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,metalness:0});
  const box=new THREE.InstancedMesh(geometry,material,VISIBLE_LIMIT*PARTS_PER_ANIMAL);
  const ears=new THREE.InstancedMesh(earGeometry,material,VISIBLE_LIMIT*16);
  for(const mesh of [box,ears]){
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.setColorAt(0,new THREE.Color(0xffffff));mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh);
  }
  box.name='Animal articulated voxel bodies';ears.name='Animal ears horns and fins';
  const contactGeo=new THREE.CircleGeometry(.5,14);
  const contactMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const contact=new THREE.InstancedMesh(contactGeo,contactMat,VISIBLE_LIMIT*3);contact.frustumCulled=false;contact.count=0;contact.name='Animal contact shadows and water wakes';
  contact.setColorAt(0,new THREE.Color(0xffffff));contact.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(contact);
  const transform=new THREE.Object3D(),piece=new THREE.Object3D(),matrix=new THREE.Matrix4(),color=new THREE.Color(),corner=new THREE.Vector3();
  const corners=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>new THREE.Vector3(x*.5,y*.5,z*.5))));
  const profiles=new Map<string,ModelProfile>(),seeds=new Map<string,number>();
  const visible:AnimalState[]=[];
  // The pose each animal was last drawn at, so pointer picking matches the screen (#109).
  const drawn=new Map<string,{x:number;y:number;z:number;frame:number}>();let frame=0;
  let boxCount=0,earCount=0,contactCount=0;
  let speciesId:AnimalSpeciesId='raccoon',currentProfile:ModelProfile;
  const paint=new Map<number,THREE.Color>();
  const tint=(value:number)=>{let c=paint.get(value);if(!c){c=new THREE.Color(value);paint.set(value,c);}return c;};
  const profile=(species:AnimalSpeciesId,seed:number):ModelProfile=>{
    const key=species+':'+seed%12;let value=profiles.get(key);if(value)return value;
    const bounds=new THREE.Box3();
    const measure:AnimalPiece=(x,y,z,w,h,d,_c,rx=0,ry=0,rz=0)=>{
      piece.position.set(x,y,z);piece.rotation.set(rx,ry,rz,'YXZ');piece.scale.set(w,h,d);piece.updateMatrix();
      for(const v of corners){corner.copy(v).applyMatrix4(piece.matrix);bounds.expandByPoint(corner);}
    };
    poseAnimal({species,seed:seed%12,time:0,stride:0,movement:0,run:0,alert:.25,attack:0,injured:0,dead:0,airborne:false,swimming:false,detail:true,blood:false},measure);
    const d=ANIMAL_SPECIES[species],size=bounds.getSize(new THREE.Vector3());
    value={scale:new THREE.Vector3(d.width/Math.max(.05,size.x),d.height/Math.max(.05,size.y),d.length/Math.max(.05,size.z)),pivot:bounds.min.y+size.y*.43,centerZ:(bounds.min.z+bounds.max.z)*.5};
    profiles.set(key,value);return value;
  };
  const emit:AnimalPiece=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,point=false)=>{
    const target=point?ears:box,index=point?earCount:boxCount;
    if(index>=target.instanceMatrix.count)return;
    piece.position.set(x,y-currentProfile.pivot,z-currentProfile.centerZ);piece.rotation.set(rx,ry,rz,'YXZ');piece.scale.set(w,h,d);piece.updateMatrix();
    matrix.multiplyMatrices(transform.matrix,piece.matrix);target.setMatrixAt(index,matrix);target.setColorAt(index,tint(c));
    if(point)earCount++;else boxCount++;
  };
  const groundMark=(x:number,z:number,y:number,w:number,d:number,heading:number,c:number)=>{
    if(contactCount>=contact.instanceMatrix.count)return;
    piece.position.set(x,y,z);piece.rotation.set(-Math.PI/2,0,heading);piece.scale.set(w,d,1);piece.updateMatrix();
    contact.setMatrixAt(contactCount,piece.matrix);contact.setColorAt(contactCount++,tint(c));
  };
  const upload=(mesh:THREE.InstancedMesh,count:number)=>{
    mesh.count=count;if(!count)return;
    mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor){mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,count*3);mesh.instanceColor.needsUpdate=true;}
  };
  return {
    root,
    get population(){return visible.length;},
    update(state:GameState,view:ViewBounds,focus:Vec2,alpha:number,options:Presentation){
      root.visible=!options.hidden;boxCount=earCount=contactCount=0;visible.length=0;frame++;
      if(drawn.size>VISIBLE_LIMIT*2)for(const [id,seen] of drawn)if(seen.frame<frame-1)drawn.delete(id);
      if(options.hidden||!state.animals){upload(box,0);upload(ears,0);upload(contact,0);return;}
      const blend=THREE.MathUtils.clamp(alpha,0,1),time=state.time;
      for(const animal of state.animals.actors){
        // An elevated bird or bat projects away from its ground point; widen its margin with height (#97).
        const m=6+Math.max(0,animal.y);
        if(animal.x<view.minX-m||animal.x>view.maxX+m||animal.z<view.minZ-m||animal.z>view.maxZ+m)continue;
        visible.push(animal);
      }
      const danger=(a:AnimalState)=>a.mode==='attack'||a.mode==='windup'||a.mode==='threaten';
      if(visible.length>VISIBLE_LIMIT)visible.sort((a,b)=>Number(danger(b))-Number(danger(a))||((a.x-focus.x)**2+(a.z-focus.z)**2)-((b.x-focus.x)**2+(b.z-focus.z)**2));
      material.roughness=1-Math.min(.17,options.rain*.17);
      for(let i=0;i<Math.min(VISIBLE_LIMIT,visible.length);i++){
        const a=visible[i],d=ANIMAL_SPECIES[a.speciesId];speciesId=a.speciesId;
        let seed=seeds.get(a.id);if(seed===undefined){seed=hash(a.id);seeds.set(a.id,seed);}
        const x=THREE.MathUtils.lerp(a.previous.x,a.x,blend),z=THREE.MathUtils.lerp(a.previous.z,a.z,blend);
        const y=THREE.MathUtils.lerp(a.previous.y,a.y,blend),heading=angleLerp(a.previous.heading,a.heading,blend);
        const seen=drawn.get(a.id);if(seen){seen.x=x;seen.y=y;seen.z=z;seen.frame=frame;}else drawn.set(a.id,{x,y,z,frame});
        const dead=a.health<=0||a.mode==='dead',fall=dead?THREE.MathUtils.smoothstep(a.stateTime,0,.36):0;
        const alert=a.mode==='windup'||a.mode==='attack'||a.mode==='threaten'?1:a.mode==='alert'?.65:a.mode==='flee'?.35:0;
        const attack=a.mode==='attack'?1:a.mode==='windup'?Math.min(1,a.stateTime/Math.max(.2,d.windup))*.6:0;
        currentProfile=profile(speciesId,seed);
        const pivotHeight=currentProfile.pivot*currentProfile.scale.y;
        const roll=(seed%2?1:-1)*fall*Math.PI*.49;
        const moving=dead?0:Math.min(1,a.speed/Math.max(.25,d.walkSpeed));
        const injured=a.injured?1:0;
        const limp=injured&&!dead?Math.sin(a.gait*Math.PI*2)*moving*.025:0;
        transform.position.set(x,y+pivotHeight*(1-fall)+d.width*.48*fall+limp,z);
        transform.rotation.set(a.mode==='windup'?-attack*.11:0,-heading,roll,'YXZ');transform.scale.copy(currentProfile.scale);transform.updateMatrix();
        const pose:AnimalPose={species:speciesId,seed,time:dead?0:time,stride:a.gait*Math.PI*2,movement:moving,run:a.speed/Math.max(1,d.runSpeed),alert,attack,injured,dead:fall,airborne:a.y>.4&&(d.canFly||a.mode==='fly'),swimming:a.mode==='swim',detail:options.quality==='high'||danger(a),blood:options.bloodIntensity!=='off',sick:a.rabid};
        pose.strideLength=d.stride/currentProfile.scale.z;
        pose.reducedMotion=options.reducedMotion;
        poseAnimal(pose,emit);
        if(!d.aquatic&&a.y<6&&a.mode!=='swim'){
          const groundY=a.y<=.18&&a.previous.y<=.18?y+.014:a.region==='city'?.174:.026;
          groundMark(x,z,groundY,d.width*1.25,d.length*.83,heading,a.y>2?0x65735f:0x29382b);
        }
        if(a.mode==='swim'&&a.health>0&&a.speed>.05){
          const behind=.37*d.length,sn=Math.sin(heading),cs=Math.cos(heading);
          for(const side of [-1,1])groundMark(x-sn*behind+cs*side*d.width*.55,z+cs*behind+sn*side*d.width*.55,.035,d.width*.17,d.length*.80,heading+side*.30,0xc0d4c2);
        }
      }
      upload(box,boxCount);upload(ears,earCount);upload(contact,contactCount);
      if(seeds.size>1024){const alive=new Set(state.animals.actors.map(a=>a.id));for(const id of seeds.keys())if(!alive.has(id))seeds.delete(id);}
    },
    /** Where this animal was drawn in the latest frame; undefined when it was culled or over budget. */
    drawnAt(id:string):Readonly<{x:number;y:number;z:number}>|undefined{const seen=drawn.get(id);return seen&&seen.frame===frame?seen:undefined;},
    clear(){seeds.clear();drawn.clear();visible.length=0;box.count=ears.count=contact.count=0;},
    dispose(){root.removeFromParent();box.dispose();ears.dispose();contact.dispose();geometry.dispose();earGeometry.dispose();contactGeo.dispose();material.dispose();contactMat.dispose();profiles.clear();seeds.clear();paint.clear();}
  };
}
