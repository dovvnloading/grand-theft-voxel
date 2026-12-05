import * as THREE from 'three';
import {createCharacterMesh,disposeModel} from './models';
import type {GameState,Vec2,VehicleState} from '../core/types';
import type {StormState} from '../regions/act-vi';
import {END_SITES} from '../regions/finale';
import {siteVisible,stormSites,type SiteSign,type StormSite} from '../regions/storm-sites';

function placard(spec:SiteSign) {
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#343443';ctx.fillRect(0,0,640,128);
  ctx.fillStyle='#b65557';ctx.fillRect(0,0,12,128);ctx.fillStyle='#f8eee0';ctx.textAlign='center';
  ctx.font='bold 38px sans-serif';ctx.fillText(spec.text,322,60,583);ctx.font='bold 21px sans-serif';ctx.fillText(spec.small,322,99,575);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(spec.width,spec.height),material);
  mesh.position.set(spec.x,spec.y,spec.z);mesh.rotation.x=-Math.PI/3.1;if(spec.reverse)mesh.rotation.y=Math.PI;
  return mesh;
}
export function createStormSites(scene:THREE.Scene){
  const built=new Map<StormSite,THREE.Group>();
  const cube=new THREE.BoxGeometry(1,1,1);
  const material=new THREE.MeshStandardMaterial({roughness:.86,emissive:0x302c37,emissiveIntensity:.63});
  const origin:Record<StormSite,Vec2>={gala:{x:202,z:-14},shelter:{x:-346,z:-264},flood:{x:440,z:-320},parade:{x:160,z:0},crew:{x:170,z:-43},ferry:{x:-374,z:41},studio:{x:40,z:-495},relay:{x:360,z:-567},counsel:{x:33,z:-649},exchange:{x:1044,z:-2468},wall:{x:-195,z:-252},office:{x:202,z:-15.5},island:{x:-365,z:332}};
  const portables=new Map<string,THREE.Group>();
  function portable(key:'lamp'|'papers'|'mara'|'kian'){
    const existing=portables.get(key);if(existing)return existing;
    let model:THREE.Group;
    if(key==='mara'||key==='kian'){
      model=createCharacterMesh(key==='mara'?0x75565e:0x738395,key==='mara'?'mara':'worker');
      for(const side of ['left-leg','right-leg']){const leg=model.getObjectByName(side);if(leg)leg.rotation.x=1.25;}
    }else{
      model=new THREE.Group();
      const parts=key==='lamp'?[[0,0,0,.55,.32,.29,0xac4546],[0,.02,-.15,.4,.21,.035,0xfff1dd],[0,.24,0,.28,.075,.08,0x54616d]]:
        [[0,0,0,.42,.38,.13,0x704e47],[0,.14,-.07,.33,.045,.04,0xc8b7a8],[0,.24,0,.14,.075,.045,0x52474a]];
      for(const [x,y,z,w,h,d,c] of parts){
        const piece=new THREE.Mesh(cube,new THREE.MeshStandardMaterial({color:c,roughness:.7}));piece.scale.set(w,h,d);piece.position.set(x,y,z);model.add(piece);
      }
    }
    scene.add(model);portables.set(key,model);return model;
  }
  function updateLoad(state:GameState,car:VehicleState|undefined,q:StormState|undefined){
    for(const model of portables.values())model.visible=false;
    if(!q)return;
    if(car&&car.id==='storm-lamps'&&q.driver&&['escape','shake','regroup'].includes(q.beat)){
      const other=portable(q.driver==='kian'?'mara':'kian'),right=.43;
      other.position.set(car.x+Math.cos(car.heading)*right,.45,car.z+Math.sin(car.heading)*right);
      other.rotation.y=-car.heading;other.scale.setScalar(.82);other.visible=true;
    }
    if(car)return;
    const p=state.player,kian=state.protagonists.active==='kian',lamp=kian&&q.beat==='light';
    const ending=state.regional?.finale;
    if(!lamp&&(kian||!q.exhibit||ending&&ending.papers!=='mara'))return;
    const item=portable(lamp?'lamp':'papers');
    item.position.set(p.x+Math.cos(p.heading)*.49,.72,p.z+Math.sin(p.heading)*.49);
    item.rotation.y=-p.heading;item.visible=true;
  }
  const sheets=new THREE.Group(),paper=new THREE.MeshStandardMaterial({color:0xece4d5,roughness:1,side:THREE.DoubleSide});
  const sheet=new THREE.PlaneGeometry(.69,.95);
  for(let i=0;i<5;i++)sheets.add(new THREE.Mesh(sheet,paper));
  sheets.visible=false;scene.add(sheets);
  let releaseTime:number|undefined;
  function drift(time:number,show:boolean){
    const age=releaseTime===undefined?4:time-releaseTime;
    sheets.visible=show&&age>=0&&age<3.3;
    if(!sheets.visible){releaseTime=undefined;return;}
    sheets.children.forEach((page,i)=>{
      const t=Math.max(0,age-.08*i);
      page.position.set(END_SITES.deck.x-.25-i*.14-Math.sin(t*2+i)*.31-t*.7,1.25+Math.sin(t*2.6+i)*.24-t*t*.16,END_SITES.deck.z+t*(1.3+.15*i));
      page.rotation.set(-1.1+Math.sin(t*3+i)*.6,t+i,Math.cos(t*2.5+i)*.55);
    });
  }
  let ferry:THREE.InstancedMesh|undefined;
  function morningFerry(){
    const parts:number[][]=[];
    const piece=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>parts.push([x,y,z,w,h,d,color]);
    piece(0,.27,0,4.6,.66,10.9,0x555866);piece(0,.56,-5.8,3.25,.48,1.3,0x555866);
    piece(0,.59,-6.6,1.75,.36,.7,0x555866);piece(0,.69,.1,4.52,.19,10.35,0xb49783);
    piece(0,1.35,.25,3.05,1.4,6.8,0xe3d9c8);piece(0,2.11,.25,3.6,.25,7.6,0x9b4651);
    piece(0,2.48,1.8,.72,.75,.82,0x545362);piece(0,2.91,1.8,.8,.16,.92,0x9b4651);
    piece(0,1.66,-3.21,2.58,.48,.09,0x42495b);
    for(const side of [-1,1])for(let z=-2.5;z<3;z+=1.42)piece(side*1.54,1.62,z,.10,.51,.88,0x42495b);
    for(const side of [-1,1]){piece(side*2.11,1.35,0,.08,.08,9.9,0xd2c4b7);for(const z of [-4.6,-2.1,.5,3.2,4.8])piece(side*2.11,.95,z,.09,.75,.09,0xd2c4b7);}
    const boat=new THREE.InstancedMesh(cube,material,parts.length),pose=new THREE.Object3D(),color=new THREE.Color();
    parts.forEach(([x,y,z,w,h,d,tint],i)=>{pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix();boat.setMatrixAt(i,pose.matrix);boat.setColorAt(i,color.setHex(tint));});
    boat.computeBoundingSphere();scene.add(boat);return boat;
  }
  function build(site:StormSite){
    const group=new THREE.Group(),{parts,signs}=stormSites[site],inst=new THREE.InstancedMesh(cube,material,parts.length);
    const dummy=new THREE.Object3D(),color=new THREE.Color();
    parts.forEach((p,i)=>{dummy.position.set(p.x,p.bottom+p.height/2,p.z);dummy.scale.set(p.width,p.height,p.depth);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);inst.setColorAt(i,color.setHex(p.color));});
    inst.receiveShadow=true;inst.computeBoundingSphere();group.add(inst,...signs.map(placard));
    if(site==='gala'||site==='shelter'){
      const lights=site==='gala'?[[188,-16],[205,-15],[219,-13]]:[[-346,-264]];
      for(const [x,z] of lights){const lamp=new THREE.PointLight(0xffe5d0,70,22,1.65);lamp.position.set(x,4.8,z);group.add(lamp);}
    }
    scene.add(group);built.set(site,group);return group;
  }
  return {releasePapers(time:number){releaseTime=time;},update(pos:Vec2,state:GameState,car:VehicleState|undefined,q?:StormState){
    if(releaseTime!==undefined)drift(state.time,!!q&&state.regional?.finale?.papers==='gone');
    updateLoad(state,car,q);
    const offshore=!!q&&state.regional?.finale?.route==='dawn'&&state.regional.finale.papers==='gone'&&pos.z>280;
    if(offshore){
      ferry??=morningFerry();const t=state.time*.029;
      ferry.position.set(-305+3*Math.cos(t),.18+.07*Math.sin(t*6),354+17*Math.sin(t));
      ferry.rotation.y=Math.atan2(3*Math.sin(t),17*Math.cos(t));ferry.visible=true;
    }else if(ferry)ferry.visible=false;
    for(const k of Object.keys(origin) as StormSite[]){
      const o=origin[k],visible=!!q&&siteVisible(k,q,state.regional?.finale)&&Math.hypot(pos.x-o.x,pos.z-o.z)<130;
      const group=built.get(k)??(visible?build(k):null);if(group)group.visible=visible;
    }
  },dispose(){
    for(const group of built.values()){
      group.removeFromParent();
      for(const obj of group.children){
        if(obj instanceof THREE.InstancedMesh)obj.dispose();
        else if(obj instanceof THREE.Mesh){obj.geometry.dispose();obj.material.map.dispose();obj.material.dispose();}
      }
    }
    for(const [key,obj] of portables){obj.removeFromParent();if(key==='mara'||key==='kian')disposeModel(obj);else for(const child of obj.children)if(child instanceof THREE.Mesh)child.material.dispose();}
    ferry?.removeFromParent();ferry?.dispose();
    sheets.removeFromParent();sheet.dispose();paper.dispose();
    cube.dispose();material.dispose();built.clear();portables.clear();
  }};
}
