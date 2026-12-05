import * as THREE from 'three';
import type { CityUniforms } from './city-surfaces';

const MAX_SEGMENTS = 112;

/** One bounded ribbon batch for a discharge and its branches. Geometry changes
 * only at the start of a strike; simulation time owns the light envelope. */
export class StormLightning {
  readonly root = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly starts = new Float32Array(MAX_SEGMENTS * 6 * 3);
  private readonly ends = new Float32Array(MAX_SEGMENTS * 6 * 3);
  private readonly strengths = new Float32Array(MAX_SEGMENTS * 6);
  private readonly uniforms = { flash: { value: 0 } };
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending, uniforms: this.uniforms,
    vertexShader: `
      attribute vec3 start, end; attribute float strength;
      varying float side, energy;
      void main(){
        vec3 axis=normalize(end-start);
        vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 across=normalize(cross(axis,eye));
        vec3 p=mix(start,end,position.y)+across*position.x*(.62+.68*strength);
        side=position.x; energy=strength;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float flash; varying float side,energy;
      void main(){
        float core=exp(-side*side*105.);
        float halo=pow(max(0.,1.-abs(side)),3.);
        vec3 tint=mix(vec3(.19,.36,.82),vec3(1.8,2.15,2.65),core);
        gl_FragColor=vec4(tint,flash*energy*(core*.72+halo*.30));
      }`,
  });
  private readonly bolt = new THREE.Mesh(this.geometry, this.material);
  private readonly groundFlash = new THREE.PointLight(0xb2d8ff, 0, 84, 2);
  private strikeCell = -1;
  private lastSeconds = -1;
  private segments = 0;

  constructor(private readonly city: CityUniforms) {
    const corners = new Float32Array(MAX_SEGMENTS * 6 * 3);
    for (let i=0;i<MAX_SEGMENTS;i++) corners.set([-1,0,0,1,0,0,-1,1,0,-1,1,0,1,0,0,1,1,0],i*18);
    this.geometry.setAttribute('position',new THREE.BufferAttribute(corners,3));
    this.geometry.setAttribute('start',new THREE.BufferAttribute(this.starts,3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('end',new THREE.BufferAttribute(this.ends,3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('strength',new THREE.BufferAttribute(this.strengths,1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setDrawRange(0,0);
    this.bolt.frustumCulled=false; this.bolt.renderOrder=4;
    this.bolt.visible=false;
    this.root.add(this.bolt,this.groundFlash);
  }

  update(focus: THREE.Vector3, seconds: number, viewHeight: number, pulse: number, severity: number, low: boolean): void {
    if(seconds<this.lastSeconds)this.strikeCell=-1;
    this.lastSeconds=seconds;
    // Keep the light's shader slot stable between strikes. Toggling a light or
    // its parent visibility would recompile every lit city material mid-frame.
    this.bolt.visible=pulse>.004;
    if(!this.bolt.visible){this.groundFlash.intensity=0;return;}
    const cell=Math.floor(seconds/23);
    if(cell!==this.strikeCell){this.strikeCell=cell;this.build(cell,focus,viewHeight);}
    // A short bright channel decays before the broader cloud illumination.
    this.uniforms.flash.value=Math.pow(Math.min(1,pulse),1.5)*(.42+.58*severity);
    this.groundFlash.intensity=low?0:pulse*(220+420*severity);
  }

  private add(ax:number,ay:number,az:number,bx:number,by:number,bz:number,strength:number): void {
    if(this.segments>=MAX_SEGMENTS)return;
    const i=this.segments++;
    for(let vertex=0;vertex<6;vertex++){
      this.starts.set([ax,ay,az],(i*6+vertex)*3);
      this.ends.set([bx,by,bz],(i*6+vertex)*3);
      this.strengths[i*6+vertex]=strength;
    }
  }

  private build(cell:number,focus:THREE.Vector3,viewHeight:number): void {
    let seed=(Math.imul(cell+7919,1597334677)^0xa53c91)>>>0;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const x=focus.x+(random()-.5)*viewHeight*.70;
    const z=focus.z-viewHeight*(.12+random()*.22);
    const height=this.roofAt(x,z)+.3;
    this.groundFlash.position.set(x,height+3,z);
    this.segments=0;
    const top=83+random()*21, bends=20;
    let px=x+(random()-.5)*22,py=top,pz=z+(random()-.5)*13;
    const crownX=px,crownY=py,crownZ=pz;
    for(let i=1;i<=bends;i++){
      const t=i/bends,spread=(1-t)*8;
      const nx=THREE.MathUtils.lerp(crownX,x,t)+(random()-.5)*spread;
      const ny=THREE.MathUtils.lerp(crownY,height,t);
      const nz=THREE.MathUtils.lerp(crownZ,z,t)+(random()-.5)*spread*.64;
      this.add(px,py,pz,nx,ny,nz,.88+.12*(1-t));
      if(i===4||i===8||i===12||i===15){
        let bx=nx,by=ny,bz=nz;
        const side=random()<.5?-1:1,steps=4+Math.floor(random()*4);
        for(let j=0;j<steps;j++){
          const ex=bx+side*(2.2+random()*3.3),ey=by-(1.7+random()*3.5),ez=bz+(random()-.5)*4;
          if(ey<height+2)break;
          this.add(bx,by,bz,ex,ey,ez,.47*(1-j/(steps+1)));
          bx=ex;by=ey;bz=ez;
        }
      }
      px=nx;py=ny;pz=nz;
    }
    // Thin cloud branches spread out from the crown of the main channel.
    for(const side of [-1,1]){
      let px=crownX,py=crownY,pz=crownZ;
      for(let i=0;i<8;i++){
        const nx=px+side*(4+random()*5),ny=py+(random()-.6)*6,nz=pz+(random()-.5)*7;
        this.add(px,py,pz,nx,ny,nz,.36*(1-i/10));px=nx;py=ny;pz=nz;
      }
    }
    this.geometry.setDrawRange(0,this.segments*6);
    for(const name of ['start','end','strength'])this.geometry.getAttribute(name).needsUpdate=true;
  }

  private roofAt(x:number,z:number): number {
    const bounds=this.city.uWeatherBounds.value;
    const map=this.city.uWeatherMap.value?.image as {data:Uint8Array;width:number;height:number}|undefined;
    if(!map||x<bounds.x||z<bounds.y||x>=bounds.x+bounds.z||z>=bounds.y+bounds.w)return 0;
    const col=Math.min(map.width-1,Math.floor((x-bounds.x)/bounds.z*map.width));
    const row=Math.min(map.height-1,Math.floor((z-bounds.y)/bounds.w*map.height));
    return map.data[(row*map.width+col)*4]/3;
  }

  dispose(): void {this.geometry.dispose();this.material.dispose();this.groundFlash.dispose();}
}
