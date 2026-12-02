import * as THREE from 'three';
import { WORLD } from '../world';
import type { CityUniforms } from './city-surfaces';
import { sampleWeatherMap } from './weather-map';
import { roadSnow, roadWater, weatherNoise } from './weather-surfaces';

interface Contact { x: number; z: number; rightX: number; rightZ: number; side: number; seen: number }
const CAPACITY = 640;

/** Wheel ribbons and boot impressions share one draw. The GPU fades them on the shift clock. */
export class WeatherTracks {
  private readonly geom = new THREE.InstancedBufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  readonly mesh: THREE.Mesh;
  private readonly contacts = new Map<string, Contact>();
  private readonly starts = this.attribute('startEdge');
  private readonly ends = this.attribute('endEdge');
  private readonly prints = this.attribute('printInfo');
  private readonly clock = { value: 0 };
  private cursor = 0;
  private latest = -Infinity;
  private lastPrune = 0;
  private wet = 0;

  constructor(city: CityUniforms) {
    this.geom.setAttribute('position', new THREE.Float32BufferAttribute([-1,0,0, 1,0,0, -1,1,0, 1,1,0], 3));
    this.geom.setIndex([0,2,1, 1,2,3]);
    this.geom.instanceCount = 0;
    this.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      uniforms: { ...city, shiftTime: this.clock },
      vertexShader: `attribute vec4 startEdge,endEdge,printInfo; uniform float shiftTime,uSnowCover;
        varying vec2 vPrint,vGround; varying vec4 vStamp;
        void main() {
          vec4 edge=mix(startEdge,endEdge,position.y);
          vGround=edge.xy+position.x*edge.zw;
          vPrint=position.xy; vStamp=vec4(shiftTime-printInfo.x,printInfo.y,printInfo.z,printInfo.w);
          gl_Position=projectionMatrix*viewMatrix*vec4(vGround.x,printInfo.z,vGround.y,1.);
          if(vStamp.x>mix(3.,24.,uSnowCover)) gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `uniform float uWet,uSnowCover;
        varying vec2 vPrint,vGround; varying vec4 vStamp;
        ${sampleWeatherMap}
        ${weatherNoise}
        ${roadWater}
        ${roadSnow}
        void main() {
          vec4 site=weatherSite(vGround);
          float openSky=smoothstep(-2.5,.15,-roofHeight(site));
          float q=abs(abs(vPrint.x)-vStamp.y)/max(.02,1.-vStamp.y);
          float pressure=1.-smoothstep(.46,1.,q);
          if(vStamp.w>.5) {
            float heel=length(vec2(vPrint.x*1.4,(vPrint.y-.22)*4.7));
            float sole=length(vec2(vPrint.x,(vPrint.y-.70)*2.3));
            pressure=1.-smoothstep(.64,1.,min(heel,sole));
          }
          float grain=cityNoise(vGround*3.1);
          vec2 road=streetAxes(vGround);
          float snow=min(road.x,road.y)<7.1 ? streetPowder(vGround,uSnowCover,grain) : .73*uSnowCover;
          float age=max(0.,vStamp.x);
          float compressed=(.13*uSnowCover+snow*.86)*(1.-smoothstep(8.,24.,age));
          float water=uWet>.12 ? standingWater(vGround,uWet,site.a)*(1.-smoothstep(.5,3.,age)) : 0.;
          float alpha=pressure*openSky*max(compressed,water*.38)*(.72+.24*grain);
          if(alpha<.009) discard;
          gl_FragColor=vec4(mix(vec3(.018,.031,.039),vec3(.070,.103,.12),uSnowCover),alpha);
        }` });
    this.mesh = new THREE.Mesh(this.geom, this.material);
    this.mesh.name = 'Wheel and boot impressions'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 0;
  }

  private attribute(name: string): THREE.InstancedBufferAttribute {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
    attr.setUsage(THREE.DynamicDrawUsage); this.geom.setAttribute(name, attr); return attr;
  }

  begin(time: number, wet: number, snow: number): void {
    if (time < this.clock.value) this.clear();
    this.clock.value = time;
    this.wet = Math.max(wet > .52 ? wet : 0, snow);
    this.mesh.visible = this.wet > .08 && time - this.latest < (snow > .08 ? 24 : 3);
    if (!this.wet || time - this.lastPrune > 2) {
      for (const [id, contact] of this.contacts) if (!this.wet || time - contact.seen > .45) this.contacts.delete(id);
      this.lastPrune = time;
    }
  }

  /** Position is the actual rear axle center or the planted foot on this stride. */
  contact(id: string, x: number, z: number, heading: number, axle: number, boot = false): void {
    if (this.wet <= .08) return;
    const time = this.clock.value, rightX = Math.cos(heading), rightZ = Math.sin(heading);
    let last = this.contacts.get(id);
    if (!last) {
      last = { x, z, rightX, rightZ, side: 1, seen: time }; this.contacts.set(id, last); return;
    }
    const distance = Math.hypot(x - last.x, z - last.z);
    const gap = time - last.seen; last.seen = time;
    if (distance < (boot ? .83 : .55)) return;
    if (distance < 7 && gap < .45) {
      const i = this.cursor, extent = boot ? .16 : axle + .21;
      let ax = last.x, az = last.z, bx = x, bz = z;
      if (boot) {
        const fx = rightZ, fz = -rightX;
        ax = x - .23 * fx + rightX * last.side * .17; az = z - .23 * fz + rightZ * last.side * .17;
        bx = ax + fx * .45; bz = az + fz * .45;
      }
      this.starts.setXYZW(i, ax, az, (boot ? rightX : last.rightX) * extent, (boot ? rightZ : last.rightZ) * extent);
      this.ends.setXYZW(i, bx, bz, rightX * extent, rightZ * extent);
      const onRoad = WORLD.roads.vertical.some(r => Math.abs(x-r) < 7) || WORLD.roads.horizontal.some(r => Math.abs(z-r) < 7);
      this.prints.setXYZW(i, time, axle / extent, onRoad ? .086 : .195, Number(boot));
      this.starts.needsUpdate = this.ends.needsUpdate = this.prints.needsUpdate = true;
      this.cursor = (i + 1) % CAPACITY; this.geom.instanceCount = Math.min(CAPACITY, this.geom.instanceCount + 1);
      this.latest = time; this.mesh.visible = true; last.side = -last.side;
    }
    last.x = x; last.z = z; last.rightX = rightX; last.rightZ = rightZ;
  }

  clear(): void { this.contacts.clear(); this.geom.instanceCount = this.cursor = 0; this.latest = -Infinity; this.mesh.visible = false; }
  dispose(): void { this.geom.dispose(); this.material.dispose(); }
}
