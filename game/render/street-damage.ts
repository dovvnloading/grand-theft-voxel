import * as THREE from 'three';
import { worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import { STREET_HYDRANT_SPRAY_SECONDS, STREET_HYDRANT_WET_GROW_SECONDS, STREET_HYDRANT_WET_LINGER_SECONDS,
  STREET_HYDRANT_WET_RADIUS, streetPropCatalog, type StreetDamageRecord, type StreetDamageState,
  type StreetPropDefinition } from '../street-damage';
import type { ViewBounds, WorldDefinition } from '../core/types';
import type { CityBox } from './district-architecture';
import { Finish, finishMaterial, shapeCityVertex, type CityUniforms } from './city-surfaces';

/** The production model's actual parts, including its small dressing. The
 * intact model stays in the city's spatial batches until its physical break. */
export interface StreetFixtureVisual {
  id: string;
  parts: readonly Parameters<CityBox>[];
  setVisible(visible: boolean): void;
  setPowered?(powered: boolean): void;
}
interface Options { quality: 'high' | 'low'; reducedMotion: boolean; reducedFlashes: boolean }
export const STREET_EFFECT_LIMITS = Object.freeze({
  high: { fixtures: 48, parts: 8192, fragments: 224, sparks: 64, water: 320, hydrants: 6 },
  low: { fixtures: 20, parts: 3072, fragments: 64, sparks: 20, water: 96, hydrants: 3 },
});
const LAMP_FALL = .85;
const yAxis = new THREE.Vector3(0, 1, 0), unitScale = new THREE.Vector3(1, 1, 1);
const planCodes = { front: 1, back: -1, sector: 2, rafter: 3, strut: -3 } as const;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
function random(seed: number, index: number): number {
  let n = Math.imul(seed ^ Math.imul(index + 1, 374761393), 668265263);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
type Piece = { matrix: THREE.Matrix4; color: THREE.Color; finish: number; profile: readonly number[]; plan: number };
type Assembly = { center: THREE.Vector3; pieces: Piece[]; vertices: Float32Array; axis: THREE.Vector3; travel: number; angle: number };
type BrokenModel = { definition: StreetPropDefinition; groups: Assembly[]; lampAngle: number };

function instances(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, name: string): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name; mesh.count = 0; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(0xffffff));
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
function fixtureBatch(uniforms: CityUniforms): THREE.InstancedMesh {
  const geometry = new THREE.BoxGeometry(1, 1, 1), capacity = STREET_EFFECT_LIMITS.high.parts;
  for (const name of ['cityFinish', 'cityPlan', 'cityRooms'])
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('cityProfile', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshStandardMaterial({ roughness: .8, metalness: .1 });
  finishMaterial(material, uniforms);
  const finishCompile = material.onBeforeCompile, finishKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    finishCompile.call(material, shader, renderer);
    // The city's static chamfer assumes upright, yaw-only boxes. Reconstruct
    // this fragment's real surface frame from derivatives for tumbling parts,
    // retaining the original finish without adding three more varyings.
    shader.fragmentShader = shader.fragmentShader.replace(
      'vec3 worldN=vec3(vBoxAxis.x*n.x-vBoxAxis.y*n.z,n.y,vBoxAxis.y*n.x+vBoxAxis.x*n.z);',
      `vec3 localT=dFdx(vBoxLocal), worldT=dFdx(vCityWorld);
        if(dot(localT,localT)<.00000001){localT=dFdy(vBoxLocal);worldT=dFdy(vCityWorld);}
        localT=normalize(localT);worldT=normalize(worldT);
        vec3 worldFace=normalize(inverseTransformDirection(normal,viewMatrix));
        vec3 localB=normalize(cross(vCityFace,localT)),worldB=normalize(cross(worldFace,worldT));
        vec3 worldN=worldT*dot(n,localT)+worldB*dot(n,localB)+worldFace*dot(n,vCityFace);`);
  };
  material.customProgramCacheKey = () => finishKey + '/falling-furniture-v1';
  const mesh = instances(geometry, material, capacity, 'Broken street furniture · production models');
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute float cityFinish, cityPlan; attribute vec4 cityProfile; uniform float uBare,uWind,uWeatherTime,uSnowCover; uniform vec4 uSeason;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + shapeCityVertex);
  };
  depth.customProgramCacheKey = () => 'street-furniture-depth-v1';
  mesh.customDepthMaterial = depth; mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function puddles(world: WorldDefinition): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 16).rotateX(-Math.PI / 2);
  geometry.setAttribute('wetness', new THREE.InstancedBufferAttribute(new Float32Array(STREET_EFFECT_LIMITS.high.fixtures), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    uniforms: { time: { value: 0 } },
    vertexShader: `attribute float wetness; varying float wet; varying vec2 point;
      void main(){wet=wetness;point=uv*2.-1.;vec4 at=instanceMatrix*vec4(position,1.);
        float road=10000.;
        ${world.roads.vertical.map(x => `road=min(road,abs(at.x-(${x.toFixed(3)})));`).join('\n')}
        ${world.roads.horizontal.map(z => `road=min(road,abs(at.z-(${z.toFixed(3)})));`).join('\n')}
        at.y=road<${(world.roads.width / 2).toFixed(3)}?.077:.146;
        gl_Position=projectionMatrix*modelViewMatrix*at;}`,
    fragmentShader: `uniform float time; varying float wet; varying vec2 point;
      void main(){float angle=atan(point.y,point.x),radius=length(point);
        float edge=.83+.055*sin(angle*7.+.3)+.025*sin(angle*13.);
        float mask=1.-smoothstep(edge-.13,edge,radius);
        float ripple=pow(.5+.5*sin(radius*41.-time*8.),10.)*(1.-smoothstep(.15,.85,radius));
        vec3 water=mix(vec3(.035,.105,.105),vec3(.40,.57,.56),ripple*.24);
        gl_FragColor=vec4(water,mask*wet*.58);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = instances(geometry, material, STREET_EFFECT_LIMITS.high.fixtures, 'Hydrant water · ground wetness');
  mesh.renderOrder = 2; return mesh;
}

/** Visual aftermath is reconstructed from bounded simulation receipts. It
 * never consumes gameplay randomness, changes collisions or writes the save. */
export class StreetDamageEffects {
  readonly root = new THREE.Group();
  private readonly catalog: ReadonlyMap<string, StreetPropDefinition>;
  private readonly index: WorldCollisionIndex;
  private readonly model: THREE.InstancedMesh;
  private readonly fragments = instances(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ roughness: .78, metalness: .12 }), STREET_EFFECT_LIMITS.high.fragments, 'Street impact · material fragments');
  private readonly sparks = instances(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffcd79, toneMapped: false }), STREET_EFFECT_LIMITS.high.sparks, 'Broken lamp · electrical sparks');
  private readonly water = instances(new THREE.CylinderGeometry(.5, .5, 1, 5, 1),
    new THREE.MeshStandardMaterial({ color: 0xbadbd9, transparent: true, opacity: .62, roughness: .14, metalness: .08,
      depthWrite: false }), STREET_EFFECT_LIMITS.high.water, 'Broken hydrant · pressure spray');
  private readonly wet: THREE.InstancedMesh;
  private readonly models = new Map<string, BrokenModel>();
  private readonly hidden = new Set<string>();
  private source?: StreetDamageState;
  private revision = -1;
  private disposed = false;
  private readonly pose = new THREE.Object3D();
  private readonly rootMatrix = new THREE.Matrix4();
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly spin = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly position = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(private readonly scene: THREE.Scene, world: WorldDefinition,
    private readonly visuals: ReadonlyMap<string, StreetFixtureVisual>, uniforms: CityUniforms) {
    this.catalog = streetPropCatalog(world); this.index = worldCollisionIndex(world);
    this.model = fixtureBatch(uniforms);
    this.wet = puddles(world);
    this.root.name = 'Street damage · bounded physical aftermath';
    this.fragments.castShadow = true; this.fragments.receiveShadow = true;
    this.root.add(this.model, this.fragments, this.sparks, this.water, this.wet); scene.add(this.root);
  }

  private synchronize(state?: StreetDamageState): void {
    if (state === this.source && (state?.revision ?? -1) === this.revision) return;
    const next = new Set(state?.records.filter(record => record.brokenAt !== null).map(record => record.id));
    for (const id of this.hidden) if (!next.has(id)) {
      const visual = this.visuals.get(id); visual?.setVisible(true); visual?.setPowered?.(true);
      this.hidden.delete(id); this.models.delete(id);
    }
    for (const id of next) if (!this.hidden.has(id)) {
      const visual = this.visuals.get(id); visual?.setVisible(false); visual?.setPowered?.(false); this.hidden.add(id);
    }
    if (state !== this.source) this.models.clear();
    this.source = state; this.revision = state?.revision ?? -1;
  }

  /** Keep the cosmetic throw outside buildings, even when impact points at a
   * nearby wall. The destroyed fixture no longer obstructs actual movement. */
  private travelClearance(x: number, z: number, dx: number, dz: number, distance: number, radius: number, id: string): number {
    const endX = x + dx * distance, endZ = z + dz * distance;
    let clear = distance;
    for (const box of this.index.query(Math.min(x, endX) - radius, Math.min(z, endZ) - radius,
      Math.max(x, endX) + radius, Math.max(z, endZ) + radius)) {
      if (box.id === id || box.height < 2) continue;
      let enter = 0, leave = distance;
      for (const [origin, direction, low, high] of [[x, dx, box.x - box.width / 2 - radius, box.x + box.width / 2 + radius],
        [z, dz, box.z - box.depth / 2 - radius, box.z + box.depth / 2 + radius]]) {
        if (Math.abs(direction) < 1e-8) { if (origin < low || origin > high) { enter = Infinity; break; } }
        else { const a = (low - origin) / direction, b = (high - origin) / direction;
          enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b)); }
      }
      if (enter <= leave && enter > 0) clear = Math.min(clear, Math.max(0, enter - .08));
    }
    return clear;
  }

  private compile(record: StreetDamageRecord): BrokenModel | undefined {
    const existing = this.models.get(record.id); if (existing) return existing;
    const definition = this.catalog.get(record.id), visual = this.visuals.get(record.id);
    if (!definition || !visual) return;
    const grouped = new Map<number, Parameters<CityBox>[]>();
    const yaw = visual.parts[0]?.[8] ?? 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
    for (const part of visual.parts) {
      const u = (part[1] - definition.x) * cs - (part[3] - definition.z) * sn;
      const kind = definition.kind;
      const group = kind === 'cafe-table' || kind === 'parasol-table' ? part[2] < 1.25 && u < -.65 ? 1 : part[2] < 1.25 && u > .65 ? 2 : 0
        : kind === 'market-crates' ? u < -.42 ? 0 : u < .42 ? 1 : 2
        : kind === 'refuse-pickup' ? u < -.45 ? 0 : u < .2 ? 1 : 2
        : kind === 'work-stock' && part[2] > 1.04 ? 1 : 0;
      if (!grouped.has(group)) grouped.set(group, []); grouped.get(group)!.push(part);
    }
    const groups: Assembly[] = [];
    for (const [group, parts] of grouped) {
      const bounds = new THREE.Box3();
      for (const part of parts) {
        const c = Math.abs(Math.cos(part[8] ?? 0)), s = Math.abs(Math.sin(part[8] ?? 0));
        const hx = (part[4] * c + part[6] * s) / 2, hz = (part[4] * s + part[6] * c) / 2;
        bounds.expandByPoint(new THREE.Vector3(part[1] - hx, part[2] - part[5] / 2, part[3] - hz));
        bounds.expandByPoint(new THREE.Vector3(part[1] + hx, part[2] + part[5] / 2, part[3] + hz));
      }
      const center = bounds.getCenter(new THREE.Vector3()), half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
      if (definition.kind === 'lamp') center.set(definition.x, .25, definition.z);
      const pieces = parts.map((part): Piece => {
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(part[1] - center.x, part[2] - center.y, part[3] - center.z),
          new THREE.Quaternion().setFromAxisAngle(yAxis, part[8] ?? 0), new THREE.Vector3(part[4], part[5], part[6]));
        const profile = part[10];
        return { matrix, color: new THREE.Color((part[7] ?? 0) > .7 ? 0x60706e : part[0]), finish: part[9] ?? Finish.paint,
          profile: profile ? [profile[0], profile[1], profile[2] * 2, profile[3] * 2] : [1, 1, 0, 0], plan: profile?.[4] ? planCodes[profile[4]] : 0 };
      });
      const travel = this.travelClearance(center.x, center.z, record.dx, record.dz,
        (definition.kind === 'bicycle' ? 1.15 : .65) + record.strength * 2.65 + group * .28,
        Math.min(.65, Math.min(half.x, half.z)), definition.id);
      const vertices: number[] = [];
      for (const piece of pieces) for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) {
        const profile = piece.profile, p = new THREE.Vector3(x, y, z), t = y + .5;
        if (piece.plan === 3) p.y = y * profile[1] + z * profile[3];
        else if (piece.plan === -3) p.z = z * profile[1] + y * profile[3];
        else if (piece.plan === 2) {
          p.x *= z + .5; p.x += (p.x * (profile[0] - 1) + profile[2] * .5) * t;
          p.z += (p.z * (profile[1] - 1) + profile[3] * .5) * t;
        } else if (piece.plan) p.x += (x * (profile[0] - 1) + profile[2] * .5) * (z * piece.plan + .5);
        else { p.x += (x * (profile[0] - 1) + profile[2] * .5) * t; p.z += (z * (profile[1] - 1) + profile[3] * .5) * t; }
        p.applyMatrix4(piece.matrix); vertices.push(p.x, p.y, p.z);
      }
      // The kick controls translation; the final resting face follows the
      // object's construction so a bench cannot balance on an empty box corner.
      const longPiece = ['bench', 'bicycle', 'work-stock'].includes(definition.kind);
      const u = new THREE.Vector3(cs, 0, -sn), v = new THREE.Vector3(sn, 0, cs), impulseAxis = new THREE.Vector3(record.dz, 0, -record.dx);
      const axis = longPiece || Math.abs(impulseAxis.dot(u)) >= Math.abs(impulseAxis.dot(v)) ? u : v;
      axis.multiplyScalar(impulseAxis.dot(axis) < 0 ? -1 : 1);
      const angle = definition.kind === 'cable-spool' ? Math.PI * 1.5
        : longPiece || random(record.seed, group + 31) < .7 ? Math.PI / 2 : Math.PI;
      groups.push({ center, pieces, vertices: new Float32Array(vertices), axis, travel, angle });
    }
    // Hinge the actual lamp at its concrete socket. Its own head or a nearby
    // façade determines the resting angle, rather than clipping through it.
    let lampAngle = Math.PI / 2;
    if (definition.kind === 'lamp') {
      const clearance = this.travelClearance(definition.x, definition.z, record.dx, record.dz, 8.2, .35, definition.id);
      const wallAngle = clearance < 7 ? Math.asin(clamp(clearance / 7)) : Math.PI / 2;
      let low = 0, high = Math.min(Math.PI / 2 + .1, wallAngle);
      this.axis.set(record.dz, 0, -record.dx);
      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = (low + high) / 2; this.quaternion.setFromAxisAngle(this.axis, angle);
        let bottom = Infinity;
        for (const part of visual.parts) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          this.position.set(part[1] - definition.x + sx * part[4] / 2, part[2] - .25 + sy * part[5] / 2,
            part[3] - definition.z + sz * part[6] / 2).applyQuaternion(this.quaternion);
          bottom = Math.min(bottom, .25 + this.position.y);
        }
        if (bottom < .13) high = angle; else low = angle;
      }
      lampAngle = low;
    }
    const result = { definition, groups, lampAngle }; this.models.set(record.id, result); return result;
  }

  private writePiece(index: number, piece: Piece): void {
    this.matrix.multiplyMatrices(this.rootMatrix, piece.matrix);
    this.model.setMatrixAt(index, this.matrix); this.model.setColorAt(index, piece.color);
    const geometry = this.model.geometry;
    geometry.getAttribute('cityFinish').setX(index, piece.finish);
    geometry.getAttribute('cityPlan').setX(index, piece.plan);
    geometry.getAttribute('cityProfile').setXYZW(index, piece.profile[0], piece.profile[1], piece.profile[2], piece.profile[3]);
  }

  update(state: StreetDamageState | undefined, view: ViewBounds, options: Options, hidden = false): void {
    if (this.disposed) return;
    this.synchronize(state);
    this.root.visible = !hidden;
    if (hidden || !state) { for (const mesh of [this.model, this.fragments, this.sparks, this.water, this.wet]) mesh.count = 0; return; }
    const limits = STREET_EFFECT_LIMITS[options.quality], centerX = (view.minX + view.maxX) / 2, centerZ = (view.minZ + view.maxZ) / 2;
    const nearby = state.records.filter(record => {
      const prop = this.catalog.get(record.id);
      return record.brokenAt !== null && prop && prop.x >= view.minX - 12 && prop.x <= view.maxX + 12
        && prop.z >= view.minZ - 12 && prop.z <= view.maxZ + 12;
    }).sort((a, b) => {
      const pa = this.catalog.get(a.id)!, pb = this.catalog.get(b.id)!;
      return (pa.x - centerX) ** 2 + (pa.z - centerZ) ** 2 - (pb.x - centerX) ** 2 - (pb.z - centerZ) ** 2;
    }).slice(0, limits.fixtures);
    let partIndex = 0, fragmentIndex = 0, sparkIndex = 0, waterIndex = 0, wetIndex = 0, hydrants = 0;
    for (const record of nearby) {
      const model = this.compile(record); if (!model) continue;
      const prop = model.definition, age = Math.max(0, state.time - record.brokenAt!);
      const fallAge = options.reducedMotion ? 12 : age;
      this.axis.set(record.dz, 0, -record.dx);
      for (let groupIndex = 0; groupIndex < model.groups.length; groupIndex++) {
        const group = model.groups[groupIndex];
        if (partIndex + group.pieces.length > limits.parts) break;
        if (prop.kind === 'lamp') {
          const progress = clamp(fallAge / LAMP_FALL), fall = progress * progress * (1.12 - .12 * progress);
          const bounce = fallAge > LAMP_FALL ? Math.sin(Math.min(Math.PI, (fallAge - LAMP_FALL) * 11)) * .045 * Math.exp(-(fallAge - LAMP_FALL) * 4) : 0;
          this.quaternion.setFromAxisAngle(this.axis, model.lampAngle * fall - bounce);
          this.position.copy(group.center);
        } else {
          const progress = 1 - Math.exp(-fallAge * 2.8), rotation = 1 - Math.exp(-fallAge * 3.8);
          this.quaternion.setFromAxisAngle(group.axis, group.angle * rotation);
          this.spin.setFromAxisAngle(yAxis, (random(record.seed, groupIndex + 4) - .5) * .8 * rotation);
          this.quaternion.premultiply(this.spin);
          this.matrix.makeRotationFromQuaternion(this.quaternion);
          const e = this.matrix.elements;
          let bottom = Infinity;
          for (let i = 0; i < group.vertices.length; i += 3) bottom = Math.min(bottom,
            e[1] * group.vertices[i] + e[5] * group.vertices[i + 1] + e[9] * group.vertices[i + 2]);
          const hop = Math.abs(Math.sin(Math.min(Math.PI * 3, fallAge * 7.4))) * Math.exp(-fallAge * 2.1) * (.18 + record.strength * .43);
          const rest = (prop.id.startsWith('foot-') ? .13 : .07) - bottom;
          this.position.set(group.center.x + record.dx * group.travel * progress,
            group.center.y + (rest - group.center.y) * clamp(fallAge * 9) + hop,
            group.center.z + record.dz * group.travel * progress);
        }
        this.rootMatrix.compose(this.position, this.quaternion, unitScale);
        for (const piece of group.pieces) this.writePiece(partIndex++, piece);
      }

      if (!options.reducedMotion && age < 4.2) {
        const count = prop.material === 'wood' ? 15 : prop.kind === 'paper' ? 14 : 9;
        for (let i = 0; i < count && fragmentIndex < limits.fragments; i++) {
          const a = random(record.seed, i * 7) * Math.PI * 2, speed = .8 + random(record.seed, i * 7 + 1) * (1.6 + record.strength * 3);
          const launch = 2 + random(record.seed, i * 7 + 3) * 2;
          const landing = (launch + Math.sqrt(launch * launch + 19.6 * .21)) / 9.8;
          const flight = Math.min(age, landing), drift = (1 - Math.exp(-age * 2.4)) / 2.4;
          const bounceAge = Math.max(0, age - landing);
          const bounce = bounceAge < .7 ? Math.sin(bounceAge / .7 * Math.PI) * .12 * Math.exp(-bounceAge * 4) : 0;
          const height = Math.max(.14, .35 + launch * flight - 4.9 * flight * flight) + bounce;
          const fade = clamp((4.2 - age) / 1.1), wood = prop.material === 'wood', paper = prop.kind === 'paper' && i % 2 === 0;
          const length = paper ? .28 : wood ? .28 + random(record.seed, i + 90) * .4 : .06 + random(record.seed, i + 90) * .13;
          this.pose.position.set(prop.x + (Math.sin(a) * speed + record.dx * 2) * drift, height,
            prop.z + (Math.cos(a) * speed + record.dz * 2) * drift);
          const turn = Math.min(age, landing + .7);
          this.pose.rotation.set(turn * (i % 2 ? 7 : -5), a + turn * 3, turn * 4);
          this.pose.scale.set(length * fade, (paper ? .014 : wood ? .055 : .045) * fade, (paper ? .21 : .06) * fade);
          this.pose.updateMatrix(); this.fragments.setMatrixAt(fragmentIndex, this.pose.matrix);
          this.fragments.setColorAt(fragmentIndex++, this.color.setHex(paper ? 0xcfc7ab : wood ? i % 2 ? 0xa38156 : 0x6a5743
            : prop.material === 'plastic' ? 0x4a6059 : i % 2 ? 0x67726d : 0xb0b9ad));
        }
      }
      if (prop.kind === 'lamp' && !options.reducedMotion && !options.reducedFlashes && age < .48) {
        for (let i = 0; i < 10 && sparkIndex < limits.sparks; i++) {
          const a = random(record.seed, i + 100) * Math.PI * 2, speed = 1.5 + random(record.seed, i + 140) * 4;
          this.pose.position.set(prop.x + Math.cos(a) * speed * age, .65 + 2.4 * age - 4.9 * age * age,
            prop.z + Math.sin(a) * speed * age);
          this.pose.rotation.set(a, age * 8, a); this.pose.scale.set(.025, .14 * (1 - age / .48), .025); this.pose.updateMatrix();
          this.sparks.setMatrixAt(sparkIndex, this.pose.matrix); this.sparks.setColorAt(sparkIndex++, this.color.setRGB(2.2, 1.2, .35));
        }
      }
      if (prop.kind !== 'hydrant') continue;
      const wetness = clamp((STREET_HYDRANT_SPRAY_SECONDS + STREET_HYDRANT_WET_LINGER_SECONDS - age) / STREET_HYDRANT_WET_LINGER_SECONDS);
      if (wetness > 0 && wetIndex < limits.fixtures) {
        const growth = clamp(age / STREET_HYDRANT_WET_GROW_SECONDS), diameter = STREET_HYDRANT_WET_RADIUS * 2 / .83;
        this.pose.position.set(prop.x, .151, prop.z); this.pose.rotation.set(0, .35, 0);
        this.pose.scale.set(diameter * growth, 1, diameter * growth); this.pose.updateMatrix();
        this.wet.setMatrixAt(wetIndex, this.pose.matrix); this.wet.geometry.getAttribute('wetness').setX(wetIndex++, wetness);
      }
      const pressure = clamp((STREET_HYDRANT_SPRAY_SECONDS - age) / 5) * clamp(age / .18);
      if (pressure <= 0 || hydrants++ >= limits.hydrants) continue;
      // A continuous pressure core stays legible at normal gameplay zoom;
      // ballistic droplets provide breakup around its silhouette.
      for (let segment = 0; segment < 6 && waterIndex < limits.water; segment++) {
        const height = .62 * pressure, bend = segment * segment * .009 * pressure;
        this.pose.position.set(prop.x + bend, .25 + (segment + .5) * height, prop.z + bend * .32);
        this.pose.rotation.set(.02 * segment, 0, -.03 * segment);
        const width = (.14 + segment * .045) * pressure;
        this.pose.scale.set(width, height * 1.10, width); this.pose.updateMatrix();
        this.water.setMatrixAt(waterIndex, this.pose.matrix);
        this.water.setColorAt(waterIndex++, this.color.setRGB(.78, .93, .94));
      }
      const drops = options.quality === 'high' ? 46 : 24;
      for (let i = 0; i < drops && waterIndex < limits.water; i++) {
        const phase = options.reducedMotion ? random(record.seed, i + 300)
          : (state.time * .92 + random(record.seed, i + 300)) % 1;
        const a = random(record.seed, i + 400) * Math.PI * 2;
        const launch = (7 + random(record.seed, i + 500) * 2.4) * Math.sqrt(pressure);
        const life = launch / 4.9, t = phase * life;
        const spread = (.18 + random(record.seed, i + 600) * .52) * pressure;
        this.pose.position.set(prop.x + Math.cos(a) * spread * t, .26 + launch * t - 4.9 * t * t,
          prop.z + Math.sin(a) * spread * t);
        this.position.set(Math.cos(a) * spread, launch - 9.8 * t, Math.sin(a) * spread).normalize();
        this.pose.quaternion.setFromUnitVectors(yAxis, this.position);
        const size = .028 + random(record.seed, i + 700) * .044;
        this.pose.scale.set(size * pressure, (.13 + Math.abs(launch - 9.8 * t) * .018) * pressure, size * pressure);
        this.pose.updateMatrix(); this.water.setMatrixAt(waterIndex, this.pose.matrix);
        this.water.setColorAt(waterIndex++, this.color.setRGB(.73 + phase * .2, .9, .91));
      }
    }
    this.model.count = partIndex; this.fragments.count = fragmentIndex; this.sparks.count = sparkIndex;
    this.water.count = waterIndex; this.wet.count = wetIndex;
    this.model.castShadow = options.quality === 'high'; this.fragments.castShadow = options.quality === 'high';
    const upload = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, count: number) => {
      if (attribute instanceof THREE.InterleavedBufferAttribute) { attribute.needsUpdate = true; return; }
      attribute.clearUpdateRanges(); attribute.addUpdateRange(0, count * attribute.itemSize); attribute.needsUpdate = true;
    };
    for (const mesh of [this.model, this.fragments, this.sparks, this.water, this.wet]) if (mesh.count) {
      upload(mesh.instanceMatrix, mesh.count);
      if (mesh.instanceColor) upload(mesh.instanceColor, mesh.count);
    }
    if (partIndex) for (const name of ['cityFinish', 'cityPlan', 'cityProfile']) upload(this.model.geometry.getAttribute(name), partIndex);
    if (wetIndex) upload(this.wet.geometry.getAttribute('wetness'), wetIndex);
    (this.wet.material as THREE.ShaderMaterial).uniforms.time.value = options.reducedMotion ? 0 : state.time;
  }

  clear(): void {
    this.synchronize(undefined); this.models.clear();
    for (const mesh of [this.model, this.fragments, this.sparks, this.water, this.wet]) mesh.count = 0;
  }
  dispose(): void {
    if (this.disposed) return;
    this.clear(); this.disposed = true; this.scene.remove(this.root);
    for (const mesh of [this.model, this.fragments, this.sparks, this.water, this.wet]) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.customDepthMaterial?.dispose(); mesh.dispose();
    }
  }
}
