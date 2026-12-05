import * as THREE from 'three';
import { FRIDAY as F } from '../friday-list';
import { fridaySill } from '../core/friday-list';
import type { GameState } from '../core/types';

/** The spaces between the runners are open. The witness marks sit directly over each pocket. */
export class FridayFreight {
  readonly root=new THREE.Group();
  private readonly box=new THREE.BoxGeometry(1,1,1);
  private readonly material=new THREE.MeshStandardMaterial({roughness:.83,metalness:.08});
  private readonly load=new THREE.Group();
  private readonly tailgate=new THREE.Group();
  private readonly parts:THREE.InstancedMesh[]=[];
  constructor(){
    type Board=[number,number,number,number,number,number,number];
    const batch=(parent:THREE.Group,items:Board[])=>{
      const mesh=new THREE.InstancedMesh(this.box,this.material,items.length),transform=new THREE.Object3D(),color=new THREE.Color();
      for(const [i,[x,y,z,w,h,d,c]] of items.entries()){
        transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);mesh.setColorAt(i,color.setHex(c));
      }
      mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);this.parts.push(mesh);
    };
    const boards:Board[]=[];
    for(const x of [-.65,0,.65])boards.push([x,.12,0,.15,.24,F.length,0x826a51]);
    for(const z of [-.5,-.25,0,.25,.5])boards.push([0,.27,z,F.width,.11,.22,0xa58a6e]);
    boards.push([0,.79,0,1.28,.94,1.1,0x8a775f],[0,.8,.56,1.21,.87,.04,0xaa967e]);
    for(const x of [-.43,.43])boards.push([x,.83,0,.065,1.07,1.15,0x433f3e]);
    boards.push([.13,1.32,.07,.36,.025,.29,0xe6e2d3],[.13,1.338,.11,.26,.01,.04,0x3d3937]);
    for(const x of [-.43,.43])for(const z of [-.61,.61])boards.push([x,.34,z,.23,.035,.09,0xe8e1d2]);
    batch(this.load,boards);this.root.add(this.load,this.tailgate);
    const ramp:Board[]=[[0,F.sill-.035,0,F.deckWidth,.12,F.deckLength,0x615e61]];
    for(const side of [-1,1]){
      ramp.push([side*.82,F.sill+.035,0,.07,.045,F.deckLength,0xe1d7c8]);
      // Open rear doors flank the inner end of the loading deck.
      ramp.push([side*.94,F.sill+.69,-.23,.095,1.35,.84,0x394447],
        [side*.88,F.sill+.77,-.23,.035,.7,.65,0x515957],
        [side*.94,F.sill+.24,.20,.1,.11,.035,0xa94541]);
    }
    batch(this.tailgate,ramp);
    const marks:Board[]=[];
    for(const p of [F.crate,F.practice])for(const side of [-1,1]){
      marks.push([p.x+side*1.06,.16,p.z,.11,.018,2.16,0xd0c6b7],[p.x,.16,p.z+side*1.03,2.22,.018,.1,0xd0c6b7]);
    }
    for(const z of [-351.2,-346.8])marks.push([363,.15,z,20,.018,.11,0xc8c2b2]);
    batch(this.root,marks);this.root.name='Friday freight bay';
  }
  update(s:GameState){
    const f=s.friday;
    this.root.visible=!!f&&['travel','load','settle','practice'].includes(f.stage);if(!this.root.visible||!f)return;
    const p=f.load,at=fridaySill(s);
    this.load.position.set(p.x,.15+p.height,p.z);this.load.rotation.y=-p.heading;
    this.tailgate.position.set(at.x,.13,at.z);this.tailgate.rotation.y=-at.heading;
  }
  dispose(){this.root.removeFromParent();this.parts.forEach(p=>p.dispose());this.box.dispose();this.material.dispose();}
}
