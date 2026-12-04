import * as THREE from 'three';
import { WEAPONS, WEAPON_IDS, type WeaponId } from '../arsenal';
import { WEAPONS as COMBAT_WEAPONS } from '../weapon-catalog';
import type { Flight, GameEvent, GameState, Vec2, WeaponEffect } from '../core/types';
import { createWeaponModel, disposeWeaponModel, poseArsenalWeapon } from './weapon-models';
import { ArsenalWeaponPresentation, type ArsenalWeaponPose } from './weapon-presentation';
import { withWeaponEffectShape } from './weapon-effect-material';

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  age: number;
  size: number;
  color: number;
  smoke: boolean;
  spin: number;
  solid?: boolean;
  drag?: number;
  casing?: boolean;
  settled?: boolean;
};
type Beam = { a: THREE.Vector3; b: THREE.Vector3; width: number; age: number; life: number; color: number };
type Stain = { x: number; z: number; size: number; rotation: number; age: number; life: number; blood: boolean };
type FirePocket = {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  size: number;
  age: number;
  life: number;
  seed: number;
  intensity: number;
  cold: boolean;
};
type Glow = { x: number; y: number; z: number; radius: number; age: number; life: number; color: number };
type Flare = { x: number; y: number; z: number; heading: number; pitch: number; width: number; height: number; length: number;
  age: number; life: number; color: number; shape: number; seed: number; strength: number };
const temp = new THREE.Object3D(),
  v = new THREE.Vector3(),
  color = new THREE.Color(),
  up = new THREE.Vector3(0, 1, 0);
const scale: Record<WeaponId, number> = {
  kingfisher: 0.38,
  switchback: 0.35,
  coachlight: 0.34,
  relay: 0.41,
  'dead-letter': 0.42,
  'roman-candle': 0.41,
  'depth-charge': 0.32,
  eventide: 0.42,
};
const gripX: Record<WeaponId, number> = {
  kingfisher: -0.72,
  switchback: -0.36,
  coachlight: -0.68,
  relay: -1.04,
  'dead-letter': -0.92,
  'roman-candle': -0.55,
  'depth-charge': 0,
  eventide: -0.72,
};
function batch(geo: THREE.BufferGeometry, material: THREE.Material, max: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, material, max);
  mesh.name = 'weapon-fx';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, color.set(0xffffff));
  return mesh;
}
const luminous = () =>
  new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
const EFFECT_BUDGET = {
  high: { particles: 550, beams: 256, flares: 48, pockets: 48, glows: 32 },
  low: { particles: 220, beams: 96, flares: 24, pockets: 20, glows: 16 },
} as const;
function softLayer(capacity: number, floor: boolean): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(2, 2);
  if (floor) geometry.rotateX(-Math.PI / 2);
  geometry.setAttribute('density', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: floor,
    polygonOffsetFactor: -1,
    vertexShader: `attribute float density;
      varying float alpha; varying float seed; varying vec2 coord; varying vec3 tint;
      void main(){
        coord=uv*2.-1.; alpha=density; tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        seed=dot(instanceMatrix[3].xz,vec2(.53,.97));
        ${
          floor
            ? 'gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);'
            : 'center.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); gl_Position=projectionMatrix*center;'
        }
      }`,
    fragmentShader: `varying float alpha; varying float seed; varying vec2 coord; varying vec3 tint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=coord;vec2 s=vec2(seed*.23,seed*.14);
        float lumps=.62*n(p*3.5+s)+.28*n(p*8.1+s)+.10*n(p*20.+s);
        float r=length(p)+(.5-lumps)*.60;
        ${
          floor
            ? 'float mask=(1.-smoothstep(.16,.97,r))*(.56+.42*lumps); gl_FragColor=vec4(tint,mask*alpha);'
            : 'float mask=(1.-smoothstep(.18,.94,r))*(.62+.35*lumps); gl_FragColor=vec4(tint*(.68+.45*lumps+.16*p.y),mask*alpha);'
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return batch(geometry, material, capacity);
}

function combustionLayer(): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute('burn', new THREE.InstancedBufferAttribute(new Float32Array(48 * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec4 burn; varying vec4 fuel; varying vec2 p;
      void main(){p=uv*2.-1.;fuel=burn;vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*center;}`,
    fragmentShader: `varying vec4 fuel; varying vec2 p;
      float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
      float noise2(vec2 q){vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 q=p*2.4+vec2(fuel.y,-fuel.x*1.5);
        float textureA=noise2(q), roll=.58*textureA+.29*noise2(2.3*q+textureA*2.)+.13*noise2(q*5.7);
        float edge=length(p)+(.47-roll)*.67;
        float mask=(1.-smoothstep(.65,1.,edge))*(1.-smoothstep(.58,1.,fuel.x));
        float heat=clamp(1.2-fuel.x*.89-edge*.67+(roll-.5)*.97,0.,1.);
        vec3 ember=mix(vec3(.14,.044,.016),vec3(1.65,.36,.055),smoothstep(.19,.61,heat));
        vec3 fire=mix(ember,vec3(3.0,1.73,.61),smoothstep(.51,.91,heat));
        vec3 cold=mix(vec3(.10,.12,.13),vec3(.95,1.16,1.25),smoothstep(.25,.96,heat));
        gl_FragColor=vec4(mix(fire,cold,fuel.w)*fuel.z,mask*.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return batch(geometry, material, 48);
}

export class WeaponEffects {
  private quality: 'high' | 'low' = 'high';
  private root = new THREE.Group();
  private hand = new THREE.Group();
  private prop?: THREE.Group;
  private equipped?: WeaponId;
  private props = new Map<WeaponId, THREE.Group>();
  private particles: Particle[] = [];
  private beams: Beam[] = [];
  private stains: Stain[] = [];
  private glows: Glow[] = [];
  private flares: Flare[] = [];
  private flareShape = new THREE.InstancedBufferAttribute(new Float32Array(48 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private flareMesh = batch(new THREE.BoxGeometry(1, 1, 1), withWeaponEffectShape(luminous()), 48);
  private presentation = new ArsenalWeaponPresentation();
  currentPose: ArsenalWeaponPose = this.presentation.update({ equipped: 'unarmed', shotSerial: 0, reloadProgress: null, dt: 0, time: 0 });
  private sparks = batch(new THREE.BoxGeometry(1, 1, 1), luminous(), 420);
  private smoke = softLayer(170, false);
  private marks = softLayer(64, true);
  private fire = combustionLayer();
  private pockets: FirePocket[] = [];
  private chips = batch(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }),
    135,
  );
  private streaks = batch(new THREE.BoxGeometry(1, 1, 1), luminous(), 256);

  private pools = batch(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      vertexShader:
        'varying vec2 vUv; varying vec3 vColor; void main(){vUv=uv;vColor=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 vUv; varying vec3 vColor; void main(){float r=length(vUv*2.-1.);float falloff=max(0.,1.-r);gl_FragColor=vec4(vColor,falloff*falloff*falloff);}',
    }),
    32,
  );
  private lamp = new THREE.PointLight(0xffb668, 0, 16, 2);
  private flash = 0;
  private flights = new Map<number, THREE.Group>();
  private spent = new Map<Flight['weapon'], THREE.Group[]>();
  private trailClock = 0;
  constructor(
    scene: THREE.Scene,
    private shade: (model: THREE.Object3D) => void,
  ) {
    this.root.name = 'vesper-weapon-effects';
    this.marks.renderOrder = 1;
    this.pools.renderOrder = 2;
    this.fire.renderOrder = 3;
    this.smoke.renderOrder = 4;
    this.streaks.renderOrder = 5;
    this.sparks.renderOrder = 5;
    this.flareMesh.name = 'arsenal-muzzle-pressure-effects';
    this.flareMesh.geometry.setAttribute('instanceShape', this.flareShape);
    this.flareMesh.renderOrder = 5;
    this.root.add(this.hand, this.smoke, this.pools, this.marks, this.fire, this.chips, this.streaks, this.sparks, this.flareMesh, this.lamp);
    scene.add(this.root);
  }
  configureQuality(quality: 'high' | 'low'): void {
    if (this.quality === quality) return;
    this.quality = quality;
    const budget = EFFECT_BUDGET[quality];
    this.trimParticles();
    if (this.beams.length > budget.beams) this.beams.splice(0, this.beams.length - budget.beams);
    if (this.flares.length > budget.flares) this.flares.splice(0, this.flares.length - budget.flares);
    if (this.pockets.length > budget.pockets) this.pockets.splice(0, this.pockets.length - budget.pockets);
    if (this.glows.length > budget.glows) this.glows.splice(0, this.glows.length - budget.glows);
  }
  /** Compile against the gameplay lights and HDR target while the title is loading. */
  prepare(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, target: THREE.WebGLRenderTarget): void {
    const stage = new THREE.Group();
    for (const id of WEAPON_IDS) {
      const prop = createWeaponModel(id);
      this.props.set(id, prop);
      stage.add(prop);
    }
    for (const id of ['dead-letter', 'roman-candle', 'depth-charge', 'eventide'] as const) {
      const prop = flightModel(id);
      this.spent.set(id, [prop]);
      stage.add(prop);
    }
    this.shade(stage);
    const batches = [this.smoke, this.pools, this.marks, this.fire, this.chips, this.streaks, this.sparks, this.flareMesh];
    stage.add(...batches);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try {
      const materials = renderer.compile(stage, camera, scene);
      for (const m of materials) if (m instanceof THREE.MeshStandardMaterial && m.map) renderer.initTexture(m.map);
    } finally {
      renderer.setRenderTarget(previous);
      this.root.add(...batches);
      stage.clear();
    }
  }
  private light(x: number, y: number, z: number, c: number, strength: number): void {
    if (![x, y, z, strength].every(Number.isFinite)) return;
    if (strength < this.flash * .55) return;
    this.lamp.position.set(x, y, z);
    this.lamp.color.setHex(c);
    this.flash = strength;
    this.lamp.intensity = strength;
  }
  /** The main arsenal shares the same transient lamp; it adds no shader light slot. */
  combatLight(event: GameEvent, reducedFlashes: boolean): void {
    if (reducedFlashes) { this.flash = 0; this.lamp.intensity = 0; return; }
    const shot = event.shot;
    if (shot && event.key !== 'weapon_tracer') {
      const weapon = COMBAT_WEAPONS[shot.weapon];
      if (!Number.isFinite(shot.fromX) || !Number.isFinite(shot.fromZ)) return;
      const quiet = weapon.noiseRadius < 40, electric = weapon.effect === 'stun';
      this.light(shot.fromX, shot.fromY ?? 1.45, shot.fromZ, electric ? 0x83dbea : 0xffba72,
        quiet ? 1.2 : electric ? 8 : weapon.category === 'shotgun' ? 21 : weapon.category === 'precision' ? 24 : weapon.automatic ? 7 : 11);
    } else if (event.effect && Number.isFinite(event.x) && Number.isFinite(event.z)) {
      if (event.effect.kind === 'explosion') this.light(event.x!, (event.y ?? 0) + 1.8, event.z!, 0xffb36a, Math.min(110, event.effect.radius * 15));
      else if (event.effect.kind === 'launch' && COMBAT_WEAPONS[event.effect.weapon].mode === 'projectile') {
        this.light(event.x!, 1.4, event.z!, 0xffb76e, 24);
      }
    }
  }
  private flare(x: number, y: number, z: number, heading: number, width: number, height: number, length: number,
    life: number, tint: number, shape = 1, strength = 1, pitch = 0): void {
    if (this.flares.length >= EFFECT_BUDGET[this.quality].flares) this.flares.shift();
    this.flares.push({ x, y, z, heading, pitch, width, height, length, age: 0, life, color: tint, shape,
      seed: (x * .73 + z * 1.17 + this.flares.length * .618) % 19, strength });
  }
  private line(a: THREE.Vector3, b: THREE.Vector3, width: number, life: number, tint: number): void {
    if (this.beams.length >= EFFECT_BUDGET[this.quality].beams) this.beams.shift();
    this.beams.push({ a, b, width, age: 0, life, color: tint });
  }
  private stain(at: Vec2, size: number, blood = false): void {
    if (this.stains.length >= 64) this.stains.shift();
    this.stains.push({ ...at, size, rotation: Math.random() * Math.PI, age: 0, life: blood ? 95 : 65, blood });
  }
  private glow(at: Vec2, radius: number, life: number, tint: number): void {
    if (this.glows.length >= EFFECT_BUDGET[this.quality].glows) this.glows.shift();
    this.glows.push({ ...at, y: 0.23, radius, life, age: 0, color: tint });
  }
  private burst(at: Vec2 & { y?: number }, id: WeaponId, detail: number, reducedFlashes: boolean): void {
    const gravity = id === 'eventide',
      charge = id === 'depth-charge';
    const y = at.y ?? 0, airborne = y > 2;
    if (!airborne) this.stain(at, gravity ? 2.5 : charge ? 5.4 : 4.1);
    const pockets = Math.round((gravity ? 4 : 9) * detail);
    for (let i = 0; i < pockets; i++) {
      const angle = i * 2.4 + Math.random() * 0.4,
        radius = i === 0 ? 0 : 0.45 + Math.random() * 1.3;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      this.pockets.push({
        x: at.x + dx * radius,
        z: at.z + dz * radius,
        y: y + 0.65 + Math.random() * 0.8,
        vx: dx * (gravity ? -3 : 2.3),
        vz: dz * (gravity ? -3 : 2.3),
        size: i === 0 ? (charge ? 2.55 : 2.18) : 0.93 + Math.random() * 0.77,
        age: 0,
        life: gravity ? 0.3 : 0.34 + Math.random() * 0.18,
        seed: Math.random() * 20,
        intensity: reducedFlashes ? 0.28 : 1,
        cold: gravity,
      });
    }
    if (this.pockets.length > EFFECT_BUDGET[this.quality].pockets) this.pockets.splice(0, this.pockets.length - EFFECT_BUDGET[this.quality].pockets);
    if (!airborne) this.dust(at, Math.round((charge ? 32 : 23) * detail), charge ? 10 : 7.5, false);
    this.spray(at.x, y + 0.65, at.z, Math.round(16 * detail), 0x514e47, charge ? 10 : 8, false, true);
    if (gravity) {
      if (!airborne) this.dust(at, Math.round(20 * detail), 7, true);
      this.spray(at.x, y + 1.1, at.z, Math.round(9 * detail), 0x878e8d, 2, true);
    } else {
      for (let i = 0; i < Math.round(6 * detail); i++) {
        const angle = Math.random() * Math.PI * 2,
          radius = Math.random() * 1.15;
        const x = at.x + Math.cos(angle) * radius,
          z = at.z + Math.sin(angle) * radius;
        this.spray(x, y + 0.72 + Math.random() * 0.45, z, 3, 0xc58b4b, 5.8);
        this.spray(x, y + 1.0, z, 3, i % 2 ? 0x635e56 : 0x454643, 2.3, true);
      }
    }
    const light = gravity ? 0xd5e8ea : 0xffb975;
    if (!airborne) this.glow(at, reducedFlashes ? 2.3 : 5.9, gravity ? 0.16 : 0.28, light);
    if (!airborne) this.flare(at.x, .23, at.z, 0, gravity ? 10 : charge ? 17 : 14, .035, gravity ? 10 : charge ? 17 : 14,
      gravity ? .32 : .48, gravity ? 0x91c4d5 : 0xc7ab80, 3, reducedFlashes ? .12 : .38);
    if (!reducedFlashes) this.light(at.x, y + 2.1, at.z, light, gravity ? 34 : 87);
  }
  private dust(at: Vec2, count: number, speed: number, inward: boolean): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        dx = Math.cos(angle),
        dz = Math.sin(angle);
      const radius = inward ? 2 + Math.random() * 3.5 : 0.4 + Math.random() * 0.9;
      const velocity = inward ? -radius * 1.4 : speed * (0.28 + Math.random() * 0.72);
      this.particles.push({
        x: at.x + dx * radius,
        z: at.z + dz * radius,
        y: 0.35 + Math.random() * 0.42,
        vx: dx * velocity,
        vz: dz * velocity,
        vy: 0.24 + Math.random() * 0.8,
        size: 0.38 + Math.random() * 0.51,
        age: 0,
        life: inward ? 0.65 : 0.95 + Math.random() * 0.9,
        color: i % 3 ? 0x80796d : 0x61635e,
        smoke: true,
        drag: inward ? 0.12 : 1.8,
        spin: angle,
      });
    }
    this.trimParticles();
  }
  private trimParticles(): void {
    const limit = EFFECT_BUDGET[this.quality].particles;
    if (this.particles.length > limit) this.particles.splice(0, this.particles.length - limit);
  }
  private spray(x: number, y: number, z: number, n: number, tint: number, strength: number, smoke = false, solid = false): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        r = strength * (0.25 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * r,
        vy: smoke ? 0.9 + Math.random() * 2.1 : 1 + Math.random() * strength,
        vz: Math.sin(a) * r,
        life: smoke ? 0.82 + Math.random() * 0.83 : 0.2 + Math.random() * 0.42,
        age: 0,
        size: smoke ? 0.27 + Math.random() * 0.38 : 0.06 + Math.random() * 0.13,
        color: tint,
        smoke,
        solid,
        drag: smoke ? 1.0 : 0.45,
        spin: Math.random() * 6,
      });
    }
    this.trimParticles();
  }
  event(e: GameEvent, drive: boolean, reducedMotion: boolean, reducedFlashes: boolean): void {
    const fx = e.weaponFx;
    if (e.x === undefined || e.z === undefined) return;
    if (e.key === 'weapon_wound') {
      // Special-arsenal damage already emits damage_impact. The shared impact
      // renderer owns blood intensity and cannot be bypassed by this legacy cue.
      return;
    }
    if (!fx) return;
    const at = { x: e.x, z: e.z, y: e.y },
      id = fx.weapon,
      tint = id === 'relay' || id === 'eventide' ? 0xc7dcec : 0xf4be7b,
      n = (reducedMotion ? .42 : 1) * (this.quality === 'low' ? .55 : 1);
    if (fx.kind === 'shot') {
      const angle = fx.heading ?? 0,
        dx = Math.sin(angle),
        dz = -Math.cos(angle),
        clearance = (fx.traces ?? []).reduce((nearest, ray) =>
          Math.hypot(ray.from.x - at.x, ray.from.z - at.z) < .05
            ? Math.min(nearest, Math.hypot(ray.to.x - at.x, ray.to.z - at.z)) : nearest,
        Number.isFinite(fx.muzzleClearance) ? Math.max(0, fx.muzzleClearance!) : Infinity),
        reach = Math.min(drive ? 1.38 : id === 'depth-charge' ? .42 : 1.04, clearance * .45);
      const y = drive ? 1.18 : 1.22,
        muzzle = new THREE.Vector3(at.x + dx * reach, y, at.z + dz * reach);
      if (id !== 'depth-charge') {
        const length = Math.max(0, Math.min(clearance - reach, id === 'coachlight' ? 1.3 : id === 'roman-candle' ? .9 : .72));
        if (length > .005 && !reducedFlashes && id !== 'dead-letter' && id !== 'eventide') {
          const heading = Math.atan2(dx, dz), width = id === 'coachlight' ? .68 : id === 'roman-candle' ? .48 : .32;
          this.flare(muzzle.x + dx * length * .5, y, muzzle.z + dz * length * .5,
            heading, width, width * .72, length, .082, tint, 1, 1.35);
          this.flare(muzzle.x + dx * length * .2, y, muzzle.z + dz * length * .2,
            heading, width * .4, width * .32, length * .4, .05, 0xfff2ce, 1, 1.65);
          this.flare(muzzle.x + dx * length * .45, y, muzzle.z + dz * length * .45,
            heading, width * 1.8, width * 1.3, length * .82, .09, tint, 1, .2);
        } else if (id === 'eventide' && !reducedFlashes) {
          this.flare(muzzle.x, y, muzzle.z, 0, 1.2, .035, 1.2, .18, 0x8dcbdc, 3, .7);
        }
        if (!reducedFlashes) this.spray(muzzle.x, muzzle.y, muzzle.z, Math.round((id === 'dead-letter' ? 3 : 2) * n), tint, 2.7);
        if (['kingfisher', 'switchback', 'coachlight', 'roman-candle'].includes(id)) {
          this.spray(muzzle.x, y, muzzle.z, Math.round((id === 'coachlight' ? 4 : 2) * n), 0x8b8277, .7, true);
        }
        if (id === 'kingfisher' || id === 'switchback' || id === 'coachlight') {
          const offset = drive ? 0.9 : 0.32;
          this.particles.push({
            x: at.x + Math.cos(angle) * offset,
            y,
            z: at.z + Math.sin(angle) * offset,
            vx: Math.cos(angle) * 2.4,
            vy: 2.7,
            vz: Math.sin(angle) * 2.4,
            life: 2.2,
            age: 0,
            size: 0.09,
            color: 0xdaa462,
            smoke: false,
            solid: true,
            casing: true,
            spin: angle,
          });
          this.trimParticles();
        }
        if (!reducedFlashes) this.light(muzzle.x, y + 0.55, muzzle.z, tint, id === 'coachlight' ? 16 : 8);
      }
      (fx.traces ?? []).forEach((t, i) => {
        const len = Math.hypot(t.to.x - t.from.x, t.to.z - t.from.z);
        const offset = Math.min(reach, len * .45);
        const tracedFromY = t.from.y === undefined ? y : t.from.y + ((t.to.y ?? t.from.y) - t.from.y) * offset / Math.max(.001, len);
        const from =
          i === 0 || id !== 'relay'
            ? new THREE.Vector3(t.from.x + dx * offset, tracedFromY, t.from.z + dz * offset)
            : new THREE.Vector3(t.from.x, t.from.y ?? 1.04, t.from.z);
        const to = new THREE.Vector3(t.to.x, t.to.y ?? 1.04, t.to.z);
        if (id === 'relay') {
          let last = from;
          const steps = Math.max(3, Math.ceil(len / 1.8));
          for (let j = 1; j <= steps; j++) {
            const next = from.clone().lerp(to, j / steps);
            if (j < steps) {
              next.x += (Math.random() - 0.5) * 0.8;
              next.z += (Math.random() - 0.5) * 0.8;
              next.y += Math.random() * 0.65;
            }
            this.line(last, next, 0.098, 0.18, 0x9cefff);
            this.line(last, next, 0.23, 0.09, 0x3e9efc);
            if (j % 3 === 1 && j < steps) this.line(next, next.clone().add(new THREE.Vector3(0.45, 1.0, -0.54)), 0.052, 0.14, tint);
            last = next;
          }
        } else if (id !== 'coachlight' || i % 3 === 0) {
          const end = from.clone().lerp(to, 0.36 + Math.random() * 0.55);
          const start = end.clone().lerp(from, Math.min(0.7, 2.5 / Math.max(len, 0.1)));
          this.line(start, end, 0.046, reducedFlashes ? 0.033 : 0.055, 0xe4c49a);
        }
        if (!t.hit || t.surface === 'actor') return;
        const x = to.x + (t.normal?.x ?? 0) * 0.16,
          z = to.z + (t.normal?.z ?? 0) * 0.16;
        if (t.surface === 'metal') this.spray(x, to.y, z, Math.ceil(5 * n), 0xf1bd82, 4.2);
        else this.spray(x, to.y, z, Math.ceil(3 * n), 0x928b7f, 1.05, true);
        this.spray(x, to.y, z, Math.ceil(3 * n), 0x665f56, 3.7, false, true);
      });
    } else if (fx.kind === 'blast') {
      this.burst(at, id, n, reducedFlashes);
    } else if (fx.kind === 'well') {
      this.dust(at, Math.round(10 * n), 4, true);
    } else if (fx.kind !== 'reload') this.spray(at.x, (at.y ?? 0) + 0.45, at.z, Math.round(6 * n), 0x827a6c, 2.9, false, true);
  }
  update(s: GameState, body: THREE.Vector3, dt: number, title: boolean, reducedMotion: boolean, reducedFlashes: boolean): void {
    dt = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
    const id = s.arsenal.equipped,
      drive = !!s.player.vehicleId;
    const aircraft = drive && !!s.vehicles.find(car => car.id === s.player.vehicleId)?.flight;
    const visible = !title && !aircraft && s.player.health > 0 && s.recoveryTimer <= 0
      && s.recoveryReason !== 'arrested' && s.recoveryReason !== 'taken'
      && id !== 'unarmed' && (!drive || !!WEAPONS[id].oneHanded);
    this.currentPose = this.presentation.update({ equipped: visible ? id : 'unarmed', shotSerial: s.arsenal.shots,
      reloadProgress: id !== 'unarmed' && s.arsenal.reloadLeft > 0 ? 1 - s.arsenal.reloadLeft / WEAPONS[id].refill : null,
      dt, time: s.time, movement: !drive && s.player.moving ? 1 : 0,
      gaitPhase: s.time * (s.foot.sneaking ? 6 : s.player.sprinting ? 16 : 10), sprinting: s.player.sprinting, reducedMotion });
    const pose = this.currentPose;
    this.hand.visible = visible;
    if (visible) {
      if (id !== this.equipped) {
        this.prop?.removeFromParent();
        this.prop = this.props.get(id);
        if (!this.prop) { this.prop = createWeaponModel(id); this.shade(this.prop); this.props.set(id, this.prop); }
        this.hand.add(this.prop);
        this.equipped = id;
        this.prop.scale.setScalar(scale[id]);
        this.prop.rotation.y = Math.PI / 2;
        this.prop.position.set(0, 0, gripX[id] * scale[id]);
      }
      const a = Math.atan2(s.foot.aimX, -s.foot.aimZ),
        x = Math.sin(a),
        z = -Math.cos(a),
        kick = pose.recoil,
        draw = 1 - pose.equip,
        side = (drive ? .71 : .35) + pose.swayX;
      poseArsenalWeapon(this.prop!, pose);
      this.hand.position.set(
        body.x + Math.cos(a) * side + x * (drive ? .48 : .44),
        (drive ? 1.3 : 1.18 - (s.foot.sneaking ? .18 : 0)) + pose.swayY - draw * .3 - pose.reload * .08,
        body.z + Math.sin(a) * side + z * (drive ? .48 : .44),
      );
      this.hand.rotation.set(kick * (pose.grip === 'heavy' ? .065 : .12) - pose.reload * .57 + draw * .72
        - (id === 'depth-charge' ? pose.action * .8 : 0), -a,
        pose.roll + kick * .035 - pose.reload * (pose.mechanism === 'break' ? .24 : .13), 'YXZ');
      this.hand.position.x -= x * kick * 0.12;
      this.hand.position.z -= z * kick * 0.12;
      if (s.foot.dodgeTimer > 0) this.hand.visible = false;
    }
    this.trailClock += dt;
    const trail = this.trailClock >= .035;
    if (trail) this.trailClock %= .035;
    for (const [key, mesh] of this.flights)
      if (!s.arsenal.flights.some((f) => f.id === key)) {
        const id = mesh.name as Flight['weapon'],
          pool = this.spent.get(id) ?? [];
        if (pool.length < 4) {
          mesh.removeFromParent();
          pool.push(mesh);
          this.spent.set(id, pool);
        } else disposeWeaponModel(mesh);
        this.flights.delete(key);
      }
    for (const f of s.arsenal.flights) {
      let mesh = this.flights.get(f.id);
      if (!mesh) {
        mesh = this.spent.get(f.weapon)?.pop();
        if (!mesh) {
          mesh = flightModel(f.weapon);
          this.shade(mesh);
        }
        mesh.name = f.weapon;
        this.root.add(mesh);
        this.flights.set(f.id, mesh);
      }
      mesh.position.set(f.x, f.y, f.z);
      const verticalSpeed = f.vy ?? 0, totalSpeed = f.speed ?? 28;
      const pitch = f.weapon === 'roman-candle' ? Math.atan2(verticalSpeed, Math.sqrt(Math.max(0, totalSpeed * totalSpeed - verticalSpeed * verticalSpeed))) : 0;
      const yaw = f.weapon === 'dead-letter' || f.phase === 'well' ? reducedMotion ? 0 : f.age * 9 : -Math.atan2(f.dx, -f.dz);
      const roll = f.weapon === 'depth-charge' ? f.phase === 'waiting' ? .15 : reducedMotion ? 0 : Math.sin(f.age * 5) * .55 : 0;
      mesh.rotation.set(pitch, yaw, roll, 'YXZ');
      if (trail) {
        if (f.phase === 'well') {
          this.dust(f, reducedMotion ? 1 : 3, 4, true);
          if (!reducedFlashes && !reducedMotion) this.flare(f.x, .24, f.z, 0, 7.5, .035, 7.5, .26, 0x81b7c9, 3, -.32);
        } else if (f.phase === 'flying' && f.weapon === 'roman-candle') {
          const dx = f.dx * Math.cos(pitch), dy = Math.sin(pitch), dz = f.dz * Math.cos(pitch);
          if (!reducedFlashes) {
            const heading = Math.atan2(-f.dx, -f.dz);
            this.flare(f.x - dx * .82, f.y - dy * .82, f.z - dz * .82, heading, .36, .34, .88, .078, 0xffb456, 1, .9, pitch);
            this.flare(f.x - dx * .53, f.y - dy * .53, f.z - dz * .53, heading, .14, .14, .3, .06, 0xffedc1, 1, 1.5, pitch);
          }
          if (!reducedMotion) for (let i = 0; i < 2; i++) {
            const jitter = (Math.random() - .5) * .12;
            this.particles.push({ x: f.x - dx * (.45 + i * .3), y: f.y - dy * (.45 + i * .3), z: f.z - dz * (.45 + i * .3),
              vx: -dx * .9 - f.dz * jitter, vy: .36 - dy * .9, vz: -dz * .9 + f.dx * jitter,
              size: .19 + Math.random() * .08, age: 0, life: 1.05, color: i ? 0xa5aaa1 : 0x858f88,
              smoke: true, spin: f.age * 7, drag: 1.6 });
          }
          this.trimParticles();
        } else if (f.phase === 'flying' && f.weapon === 'dead-letter' && !reducedFlashes) {
          this.line(new THREE.Vector3(f.x, f.y, f.z), new THREE.Vector3(f.x - f.dx * .65, f.y, f.z - f.dz * .65), .035, .09, 0xa3c4c1);
        }
      }
    }
    if (reducedMotion) { this.particles = []; this.pockets = []; }
    if (reducedFlashes) {
      this.flash = 0;
      this.flares = this.flares.filter(f => f.shape === 3);
      this.particles = this.particles.filter(p => p.smoke || p.solid);
      for (const pocket of this.pockets) pocket.intensity = Math.min(pocket.intensity, .28);
    }
    this.flash *= Math.exp(-dt * 20);
    this.lamp.intensity = reducedFlashes || title ? 0 : this.flash;
    this.draw(dt, reducedMotion, reducedFlashes);
  }
  private draw(dt: number, reducedMotion = false, reducedFlashes = false): void {
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    let spark = 0,
      smoke = 0,
      chips = 0;
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      if (!p.settled) {
        p.vy += dt * (p.smoke ? .32 : -12);
        const drag = Math.exp(-dt * (p.drag ?? .45));
        p.vx *= drag; p.vz *= drag; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
        if (p.y < .18) {
          p.y = .18;
          if (p.casing && Math.abs(p.vy) > 1) { p.vy *= -.28; p.vx *= .42; p.vz *= .42; }
          else if (p.solid) { p.vx = p.vy = p.vz = 0; p.settled = true; }
        }
        p.spin += dt * Math.min(12, Math.hypot(p.vx, p.vy, p.vz) * 1.7);
      }
      const mesh = p.smoke ? this.smoke : p.solid ? this.chips : this.sparks,
        index = p.smoke ? smoke++ : p.solid ? chips++ : spark++;
      if (index >= mesh.instanceMatrix.count) continue;
      const size = p.size * (p.smoke ? .52 + p.age * 2.6 : p.casing ? 1 : fade + .18);
      temp.position.set(p.x, p.y, p.z);
      temp.rotation.set(p.spin, p.spin * .65, p.spin * .8);
      temp.scale.set(size * (p.casing ? .65 : 1), size * (p.smoke ? .83 : p.solid ? .64 : 1.9), size * (p.casing ? 2.1 : 1));
      temp.updateMatrix();
      mesh.setMatrixAt(index, temp.matrix);
      if (p.smoke) this.smoke.geometry.getAttribute('density').setX(index, Math.min(1, p.age * 10, fade * 2) * 0.78);
      mesh.setColorAt(index, color.setHex(p.color).multiplyScalar(p.smoke || p.solid ? 0.98 : 0.37 + 1.9 * fade));
    }
    this.chips.count = Math.min(chips, this.chips.instanceMatrix.count);
    this.smoke.geometry.getAttribute('density').needsUpdate = true;
    this.smoke.count = Math.min(smoke, this.smoke.instanceMatrix.count);
    this.sparks.count = Math.min(spark, this.sparks.instanceMatrix.count);
    this.beams = this.beams.filter((b) => (b.age += dt) < b.life);
    this.beams.forEach((b, i) => {
      const fade = 1 - b.age / b.life;
      temp.position.copy(b.a).lerp(b.b, 0.5);
      v.subVectors(b.b, b.a);
      const len = v.length();
      temp.quaternion.setFromUnitVectors(up, v.normalize());
      temp.scale.set(b.width * (0.25 + fade), len, b.width * (0.25 + fade));
      temp.updateMatrix();
      this.streaks.setMatrixAt(i, temp.matrix);
      this.streaks.setColorAt(i, color.setHex(b.color).multiplyScalar(fade * (reducedFlashes ? .4 : 2.35)));
    });
    this.streaks.count = this.beams.length;
    this.pockets = this.pockets.filter((p) => (p.age += dt) < p.life);
    const burn = this.fire.geometry.getAttribute('burn');
    this.pockets.forEach((p, i) => {
      const t = p.age / p.life,
        scale = p.size * (p.cold ? 1.35 - t : 0.56 + 1.05 * Math.sin(t * Math.PI * 0.57));
      temp.position.set(p.x + p.vx * p.age, p.y + p.age * (p.cold ? 0.8 : 3.4), p.z + p.vz * p.age);
      temp.rotation.set(0, 0, 0);
      temp.scale.set(scale, scale * 1.09, scale);
      temp.updateMatrix();
      this.fire.setMatrixAt(i, temp.matrix);
      burn.setXYZW(i, t, p.seed, p.intensity, p.cold ? 1 : 0);
    });
    this.fire.count = this.pockets.length;
    burn.needsUpdate = true;
    this.stains = this.stains.filter((s) => (s.age += dt) < s.life);
    this.stains.forEach((s, i) => {
      const growth = s.blood ? 0.71 + 0.29 * Math.min(1, s.age / 3) : 1;
      temp.position.set(s.x, 0.209, s.z);
      temp.rotation.set(0, s.rotation, 0);
      temp.scale.set(s.size * growth, 1, s.size * growth * (s.blood ? 0.75 : 0.87));
      temp.updateMatrix();
      this.marks.setMatrixAt(i, temp.matrix);
      this.marks.setColorAt(i, color.setHex(s.blood ? 0x521e1c : 0x221e1a));
      this.marks.geometry.getAttribute('density').setX(i, Math.min(1, (s.life - s.age) / 6) * 0.96);
    });
    this.marks.geometry.getAttribute('density').needsUpdate = true;
    this.marks.count = this.stains.length;
    this.glows = this.glows.filter((g) => (g.age += dt) < g.life);
    this.glows.forEach((g, i) => {
      const t = g.age / g.life;
      temp.position.set(g.x, g.y, g.z);
      temp.rotation.set(0, 0, 0);
      temp.scale.setScalar(g.radius * (0.64 + 0.36 * t));
      temp.updateMatrix();
      this.pools.setMatrixAt(i, temp.matrix);
      this.pools.setColorAt(i, color.setHex(g.color).multiplyScalar((1 - t) * (reducedFlashes ? .15 : .79)));
    });
    this.pools.count = this.glows.length;
    this.flares = this.flares.filter(f => (f.age += dt) < f.life);
    this.flares.forEach((f, i) => {
      const age = f.age / f.life, fade = 1 - age;
      const growth = f.shape === 3 ? reducedMotion ? 1 : f.strength < 0 ? 1.3 - age * 1.1 : .25 + age * 1.2
        : .72 + .28 * fade;
      temp.position.set(f.x, f.y, f.z); temp.rotation.set(0, f.heading, 0); temp.rotateX(f.pitch);
      temp.scale.set(f.width * growth, f.height * (f.shape === 3 ? 1 : growth), f.length * growth);
      temp.updateMatrix(); this.flareMesh.setMatrixAt(i, temp.matrix);
      const strength = Math.min(Math.abs(f.strength), reducedFlashes ? .12 : 4);
      this.flareMesh.setColorAt(i, color.setHex(f.color).multiplyScalar(f.shape === 3 ? fade * strength : 1));
      this.flareShape.setXYZW(i, f.shape, reducedMotion ? .35 : age, f.seed, fade * strength);
    });
    this.flareMesh.count = this.flares.length;
    this.flareShape.needsUpdate = true;
    for (const m of [this.smoke, this.sparks, this.streaks, this.marks, this.fire, this.chips, this.pools, this.flareMesh]) {
      m.visible = m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      }
    }
  }
  clear(): void {
    this.particles = [];
    this.beams = [];
    this.stains = [];
    this.pockets = [];
    this.glows = [];
    this.flares = [];
    this.presentation.reset();
    this.currentPose = this.presentation.update({ equipped: 'unarmed', shotSerial: 0, reloadProgress: null, dt: 0, time: 0 });
    this.trailClock = 0;
    this.flash = 0;
    this.lamp.intensity = 0;
    for (const g of this.flights.values()) disposeWeaponModel(g);
    this.flights.clear();
    this.draw(0);
  }
  dispose(): void {
    this.clear();
    for (const prop of this.props.values()) disposeWeaponModel(prop);
    for (const pool of this.spent.values()) for (const g of pool) disposeWeaponModel(g);
    for (const m of [this.smoke, this.sparks, this.streaks, this.marks, this.fire, this.chips, this.pools, this.flareMesh]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    this.root.removeFromParent();
  }
}
function flightModel(id: Flight['weapon']): THREE.Group {
  if (id === 'depth-charge') {
    const g = createWeaponModel('depth-charge');
    g.scale.setScalar(0.43);
    return g;
  }
  const group = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, c: number, glow = 0) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: c, metalness: 0.35, roughness: 0.35, emissive: c, emissiveIntensity: glow }),
    );
    group.add(m);
    return m;
  };
  if (id === 'eventide') {
    add(new THREE.CylinderGeometry(0.24, 0.32, 0.51, 8).rotateX(Math.PI / 2), 0x47504e);
    add(new THREE.TorusGeometry(0.245, 0.038, 5, 12), 0x878e89).position.z = -0.25;
  } else if (id === 'dead-letter') {
    add(new THREE.CylinderGeometry(0.44, 0.48, 0.1, 12), 0x727776);
    add(new THREE.TorusGeometry(0.33, 0.045, 5, 12), 0x505859).rotation.x = Math.PI / 2;
  } else {
    add(new THREE.CylinderGeometry(0.15, 0.19, 0.91, 8).rotateX(Math.PI / 2), 0x777960);
    add(new THREE.ConeGeometry(0.18, 0.43, 8).rotateX(-Math.PI / 2), 0x656761).position.z = -0.6;
    for (const a of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.52, 0.068, 0.31), 0x4d504a).rotation.z = a;
  }
  return group;
}
