import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { PLACES } from '../regions/chapter';
import { regionalWinchProgress } from '../core/regional-campaign';

/** The yard wreck, the truck drum and Sonny share the same recovery lane. */
export function createRecoveryLane(scene:THREE.Scene){
  const root=new THREE.Group(),steel=new THREE.MeshStandardMaterial({color:0x4e4b42,roughness:.89});
  const paint=new THREE.MeshStandardMaterial({color:0x746245,roughness:.86});
  const char=new THREE.MeshStandardMaterial({color:0x322e2b,roughness:.97});
  const ember=new THREE.MeshBasicMaterial({color:0xe39849});
  const cube=new THREE.BoxGeometry(1,1,1);
  const part=(parent:THREE.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>{
    const mesh=new THREE.Mesh(cube,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;parent.add(mesh);return mesh;
  };
  const wreck=new THREE.Group();root.add(wreck);
  part(wreck,0,.57,0,1.8,.58,4.1,char);part(wreck,.08,1.03,-.3,1.47,.52,1.9,steel);
  for(const side of [-1,1])for(const end of [-1,1])part(wreck,side*.82,.35,end*1.29,.29,.48,.62,char);
  const beam=part(root,0,.76,0,.42,.62,4.6,paint);beam.rotation.z=.15;beam.rotation.y=.42;
  const cable=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:0xc5ba96}));root.add(cable);
  const smolder=Array.from({length:6},(_,i)=>part(wreck,-.45+.17*i,.84,-1.18+(i%2)*.27,.16,.22,.16,ember));
  const bin=part(root,PLACES.satchel.x+.7,.38,PLACES.satchel.z+.8,.74,.68,.88,char);bin.rotation.y=.26;
  root.name='Rook and Venn recovery lane';root.visible=false;scene.add(root);
  return {
    update(s:GameState,p:Vec2,reduced:boolean,title:boolean){
      const b=s.regional?.beat;
      root.visible=!title&&!!b&&['approach','satchel','winch','rescue','escape','driveby'].includes(b)&&Math.hypot(p.x-PLACES.worker.x,p.z-PLACES.worker.z)<100;
      if(!root.visible)return;
      const cleared=b==='rescue'||b==='escape'||b==='driveby',travel=cleared?1:regionalWinchProgress(s);
      wreck.position.set(PLACES.worker.x+4.8-travel*1.7,0,PLACES.worker.z-2.4);wreck.rotation.y=-.31;
      beam.position.set(PLACES.worker.x+1.7+travel*1.8,.68,PLACES.worker.z+travel*.8);
      const winch=s.vehicles.find(v=>v.id==='recovery-winch');cable.visible=!!winch&&b==='winch';
      if(winch&&cable.visible){
        const positions=cable.geometry.attributes.position;
        positions.setXYZ(0,winch.x-Math.sin(winch.heading)*1.6,1,winch.z+Math.cos(winch.heading)*1.6);
        positions.setXYZ(1,wreck.position.x,.65,wreck.position.z);positions.needsUpdate=true;cable.geometry.computeBoundingSphere();
      }
      for(const [i,piece] of smolder.entries())piece.scale.y=cleared?.03:reduced?.18:.19+.11*Math.sin(s.time*3+i);
    },
    dispose(){root.removeFromParent();cube.dispose();steel.dispose();paint.dispose();char.dispose();ember.dispose();cable.geometry.dispose();cable.material.dispose();}
  };
}
