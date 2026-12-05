import * as THREE from 'three';
import type { CityUniforms } from './city-surfaces';
import { sampleDistrictIrradiance } from './district-irradiance';
import { sampleWeatherMap } from './weather-map';

const CAPACITY = 512;
interface Emitter { time: number; carry: number; seed: number; }

/** Tire spray and powder share a fixed GPU pool. Each wheel emits soft volumes;
 * the shader expands, advects and settles them without per-frame particle objects. */
export class WeatherWakes {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly origins = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  private readonly velocities = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  private readonly lives = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  private readonly seeds = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  private readonly uniforms = { wakeTime: { value: 0 }, wakeWind: { value: 0 } };
  private readonly emitters = new Map<string, Emitter>();
  private cursor = 0;
  private count = 0;
  private capacity = CAPACITY;
  private previousTime = -1;
  private lastPrune = 0;
  private wet = 0;
  private snow = 0;
  private enabled = true;
  private active = false;
  private dirty = false;
  private latestExpiry = 0;

  constructor(city: CityUniforms) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1], 2));
    geometry.setIndex([0,1,2, 0,2,3]);
    geometry.setAttribute('wakeOrigin', this.origins);
    geometry.setAttribute('wakeVelocity', this.velocities);
    geometry.setAttribute('wakeLife', this.lives);
    geometry.setAttribute('wakeSeed', this.seeds);
    for (const attribute of [this.origins, this.velocities, this.lives, this.seeds]) attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...city, ...this.uniforms },
      vertexShader: `
        attribute vec3 wakeOrigin,wakeVelocity;
        attribute vec4 wakeLife;
        attribute float wakeSeed;
        uniform float wakeTime,wakeWind;
        uniform vec3 uHarborSky;
        varying vec2 vWakeUv;
        varying vec3 vWakeTint;
        varying float vWakeAlpha,vPowder,vWakeSeed;
        ${sampleWeatherMap}
        ${sampleDistrictIrradiance}
        void main(){
          float elapsed=wakeTime-wakeLife.x, life=wakeLife.y;
          float age=clamp(elapsed,0.,max(0.,life));
          float phase=clamp(age/max(.01,life),0.,1.);
          vPowder=wakeLife.w; vWakeSeed=wakeSeed; vWakeUv=uv;
          vec3 center=wakeOrigin+wakeVelocity*max(0.,age);
          center.xz+=vec2(1.,.29)*wakeWind*age*age*mix(.7,2.4,vPowder);
          center.y=max(.12,center.y-age*age*mix(3.8,1.4,vPowder));
          float size=wakeLife.z*(.24+phase*mix(1.9,2.8,vPowder));
          vec4 view=viewMatrix*vec4(center,1.);
          float angle=wakeSeed*6.283+phase*(wakeSeed-.5);
          mat2 rotation=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
          view.xy+=rotation*(position.xy*vec2(1.3,mix(.68,1.,vPowder)))*size;
          gl_Position=projectionMatrix*view;
          vec2 weatherUv=(wakeOrigin.xz-uWeatherBounds.xy)/uWeatherBounds.zw;
          float roof=all(greaterThanEqual(weatherUv,vec2(0.)))&&all(lessThanEqual(weatherUv,vec2(1.)))
            ? roofHeight(weatherSite(wakeOrigin.xz)) : 0.;
          float exposure=smoothstep(-.4,.7,wakeOrigin.y-roof);
          vWakeAlpha=exposure*smoothstep(0.,.06,phase)*pow(1.-phase,1.6)*mix(.24,.43,vPowder);
          if(elapsed<0. || elapsed>life) { vWakeAlpha=0.; gl_Position=vec4(2.,2.,2.,1.); }
          vec3 sky=mix(vec3(.23,.34,.42),vec3(.63,.74,.82),vPowder);
          vWakeTint=sky+uHarborSky*.16+min(districtIrradiance(center,vec3(0.)).rgb,vec3(1.6))*.85;
        }`,
      fragmentShader: `
        varying vec2 vWakeUv; varying vec3 vWakeTint;
        varying float vWakeAlpha,vPowder,vWakeSeed;
        void main(){
          vec2 q=vWakeUv*2.-1.;
          float scallop=.07*sin(q.x*13.+q.y*8.+vWakeSeed*19.)+.045*sin(q.y*23.-q.x*11.);
          float soft=1.-smoothstep(.20,.98,length(q)+scallop);
          // Tiny distant billboards converge to the grain's average instead
          // of producing an aliased stripe pattern as the camera follows a car.
          float detail=1.-smoothstep(.015,.06,max(fwidth(q.x),fwidth(q.y)));
          float grains=.82+.18*detail*sin(q.x*71.+sin(q.y*29.)*3.);
          gl_FragColor=vec4(vWakeTint,vWakeAlpha*soft*mix(1.,grains,vPowder));
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Tire water fans and windblown powder';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  begin(time: number, wet: number, snow: number, wind: number, low: boolean, disabled: boolean): void {
    const capacity = low ? 144 : CAPACITY;
    if (time < this.previousTime || capacity !== this.capacity || disabled && this.count > 0) {
      this.cursor = this.count = 0;
      this.latestExpiry = 0;
      this.emitters.clear();
    }
    if (this.count > 0 && time >= this.latestExpiry) this.cursor = this.count = 0;
    this.capacity = capacity;
    this.previousTime = time;
    this.uniforms.wakeTime.value = time;
    this.uniforms.wakeWind.value = wind;
    this.wet = wet; this.snow = snow;
    this.enabled = !disabled;
    this.active = this.enabled && (wet > .52 || snow > .08);
    this.dirty = false;
    if (time < this.lastPrune || time - this.lastPrune > 2) {
      for (const [id, emitter] of this.emitters) if (time - emitter.time > 1) this.emitters.delete(id);
      this.lastPrune = time;
    }
  }

  contact(id: string, x: number, z: number, heading: number, axle: number,
    vx: number, vz: number, speed: number, player: boolean): void {
    if (!this.active || speed < 3) return;
    const time = this.uniforms.wakeTime.value;
    let emitter = this.emitters.get(id);
    if (!emitter) {
      let seed = 2166136261;
      for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
      emitter = { time, carry: 0, seed: seed >>> 0 };
      this.emitters.set(id, emitter);
      return;
    }
    const elapsed = time - emitter.time;
    emitter.time = time;
    if (elapsed <= 0 || elapsed > .2) { emitter.carry = 0; return; }
    const rate = Math.min(30, speed * 1.1) * Math.max(this.wet * this.wet, this.snow)
      * (player ? 1 : .38) * (this.capacity < CAPACITY ? .48 : 1);
    emitter.carry += elapsed * rate;
    const bursts = Math.min(4, Math.floor(emitter.carry));
    emitter.carry -= bursts;
    const rightX = Math.cos(heading), rightZ = Math.sin(heading);
    for (let i = 0; i < bursts; i++) for (let side = -1; side <= 1; side += 2) {
      emitter.seed = (Math.imul(emitter.seed, 1664525) + 1013904223) >>> 0;
      const seed = emitter.seed / 4294967296, index = this.cursor;
      const snow = Math.min(1, this.snow * 1.25), kick = side * (1.1 + speed * .08 + seed);
      const age = elapsed * i / Math.max(1, bursts), born = time - age;
      const life = .48 + snow * .64 + seed * .18;
      // Backdated births use the corresponding point on the tire path, so a
      // slower rendered frame leaves a continuous wake rather than one clump.
      this.origins.setXYZ(index, x - vx * age + rightX * axle * side, .22, z - vz * age + rightZ * axle * side);
      this.velocities.setXYZ(index, rightX * kick + vx * .12, .8 + seed * 1.4 + snow * .55, rightZ * kick + vz * .12);
      this.lives.setXYZW(index, born, life,
        (.26 + speed * .014 + seed * .23) * (1 + snow * .5), snow);
      this.latestExpiry = Math.max(this.latestExpiry, born + life);
      this.seeds.setX(index, seed);
      this.cursor = (this.cursor + 1) % this.capacity;
      this.count = Math.min(this.capacity, this.count + 1);
      this.dirty = true;
    }
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    // Front transitions stop emissions; already airborne spray finishes its fade.
    this.mesh.visible = this.enabled && this.count > 0 && this.uniforms.wakeTime.value < this.latestExpiry;
    if (this.dirty) for (const attribute of [this.origins, this.velocities, this.lives, this.seeds]) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.emitters.clear();
    this.mesh.geometry.dispose(); this.mesh.material.dispose();
  }
}
