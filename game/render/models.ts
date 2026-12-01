import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type VehicleMeshKind = 'compact' | 'sedan' | 'coupe' | 'van' | 'patrol';

interface VehicleRig {
  wheels: THREE.Bone[];
  brake: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  beams: THREE.Mesh;
  body: THREE.BufferGeometry;
  damageLevel: number;
  original?: { positions: Float32Array; colors: Float32Array };
  red?: THREE.MeshStandardMaterial;
  blue?: THREE.MeshStandardMaterial;
}
interface CharacterRig { root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone; leftLeg: THREE.Bone; rightLeg: THREE.Bone }

/** Rigid, voxel-preserving joints share one skinned draw call with the body. */
function poseDamage(rig: VehicleRig, level: number, length: number): void {
  if (rig.damageLevel === level) return;
  rig.damageLevel = level;
  const positions = rig.body.getAttribute('position'), colors = rig.body.getAttribute('color');
  rig.original ??= { positions: new Float32Array(positions.array), colors: new Float32Array(colors.array) };
  const original = rig.original;
  for (let i = 0; i < positions.count; i++) {
    const j = i * 3, x = original.positions[j], y = original.positions[j + 1], z = original.positions[j + 2];
    // The bent bonnet and soot read from the overhead camera. The intact arrays also restore a repaired car.
    const front = THREE.MathUtils.clamp((-z / length - .08) * 2.7, 0, 1);
    const upper = THREE.MathUtils.smoothstep(y, .50, 1.15);
    const crease = front * upper * (.62 + .38 * Math.cos(x * 2.3 + z));
    positions.setXYZ(i, x + level * crease * .047, y - level * crease * .14, z + level * front * upper * .09);
    const soot = level / 3 * (.24 + .66 * front + .12 * upper);
    const brightness = 1 - Math.min(.94, soot);
    colors.setXYZ(i, original.colors[j] * brightness, original.colors[j + 1] * brightness, original.colors[j + 2] * brightness);
  }
  positions.needsUpdate = true; colors.needsUpdate = true;
  rig.beams.visible = level < 3;
  rig.headlight.emissiveIntensity = level === 3 ? 0 : level === 2 ? .75 : 2;
}

export function poseVehicle(model: THREE.Group, state: { steering: number; wheelSpin: number; brakeLight: boolean; siren: boolean; health?: number }, time: number, reducedFlashes = false): void {
  const rig = model.userData.vehicleRig as VehicleRig | undefined;
  if (!rig) return;
  for (const wheel of rig.wheels) wheel.rotation.set(-(state.wheelSpin % (Math.PI * 2)), wheel.name === 'wheel-front' ? -state.steering * .48 : 0, 0, 'YXZ');
  const health = state.health ?? 100;
  poseDamage(rig, health <= 0 ? 3 : health < 32 ? 2 : health < 68 ? 1 : 0, model.userData.length);
  rig.brake.emissiveIntensity = health <= 0 ? 0 : state.brakeLight ? 5 : 1.3;
  for (const [lamp, phase] of [[rig.red, 0], [rig.blue, Math.PI]] as const) {
    if (lamp) lamp.emissiveIntensity = state.siren ? (reducedFlashes || Math.sin(time * 9 + phase) > 0 ? 5 : .4) : .5;
  }
}

/** Opposing shoulders and hips keep the gait readable without deforming the voxel shapes. */
export function poseCharacter(model: THREE.Group, phase: number, amount: number, sprinting = false): void {
  const rig = model.userData.characterRig as CharacterRig | undefined;
  if (!rig) return;
  const blend = THREE.MathUtils.clamp(amount, 0, 1);
  const stride = Math.sin(phase) * blend * (sprinting ? .75 : .52);
  rig.leftLeg.rotation.set(stride, 0, 0); rig.rightLeg.rotation.set(-stride, 0, 0);
  rig.leftArm.rotation.set(-stride * .72, 0, 0); rig.rightArm.rotation.set(stride * .72, 0, 0);
  rig.root.rotation.set(sprinting ? -.08 * blend : 0, 0, Math.sin(phase) * .025 * blend);
  rig.root.position.y = Math.abs(Math.sin(phase * 2)) * .035 * blend;
}

/** Action silhouettes on the same rigid rig; call after the base gait. */
export function poseCharacterAction(model: THREE.Group, action: {
  strike?: number; dodge?: number; sneaking?: boolean; windup?: number;
  stunned?: boolean; downed?: boolean; retreating?: boolean;
  armed?: boolean; oneHanded?: boolean; recoil?: number; reloading?: boolean;
}): void {
  const rig = model.userData.characterRig as CharacterRig | undefined;
  if (!rig) return;
  if (action.downed) {
    rig.root.rotation.set(0, 0, Math.PI / 2); rig.root.position.y = .58;
    rig.leftArm.rotation.set(.35, 0, -.4); rig.rightArm.rotation.set(-.2, 0, .3); return;
  }
  if (action.sneaking) {
    rig.root.position.y -= .18; rig.root.rotation.x -= .16;
    rig.leftArm.rotation.x += .28; rig.rightArm.rotation.x += .28;
  }
  if (action.stunned) {
    rig.root.rotation.z = -.22; rig.root.rotation.x = .18;
    rig.leftArm.rotation.set(.8, 0, -.2); rig.rightArm.rotation.set(.65, 0, .2);
  } else if ((action.dodge ?? 0) > 0) {
    rig.root.position.y -= .32; rig.root.rotation.x = -.65;
    rig.leftArm.rotation.set(.8, -.25, -.2); rig.rightArm.rotation.set(.95, .25, .2);
    rig.leftLeg.rotation.x += .5; rig.rightLeg.rotation.x -= .5;
  } else if (action.armed) {
    const kick=action.recoil ?? 0;
    rig.rightArm.rotation.set(action.reloading ? .67 : 1.20+kick*.20,-.10,-.07);
    if (!action.oneHanded || action.reloading) rig.leftArm.rotation.set(.99,.48,-.51);
    rig.root.rotation.y=-.055-kick*.07;
  } else if ((action.strike ?? 0) > 0) {
    const reach = Math.min(1, (action.strike ?? 0) * 2.5);
    rig.rightArm.rotation.set(1.65 * reach, -.24, -.18);
    rig.leftArm.rotation.set(.7, .15, .12); rig.root.rotation.y = -.18 * reach;
  } else if ((action.windup ?? 0) > 0) {
    rig.rightArm.rotation.set(-.65, -.25, -.3);
    rig.leftArm.rotation.set(.7, .1, .1); rig.root.rotation.y = .22;
  } else if (action.retreating) {
    rig.leftArm.rotation.x = 1.1; rig.rightArm.rotation.x = 1.1;
  }
}

const cube = new THREE.BoxGeometry(1, 1, 1);
const rubber = new THREE.MeshStandardMaterial({ color: 0x111a20, roughness: 0.95 });
const trim = new THREE.MeshStandardMaterial({ color: 0x8caaa6, metalness: 0.65, roughness: 0.36 });
const glass = new THREE.MeshStandardMaterial({ color: 0x173842, emissive: 0x10262d, emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.22 });
const cabin = new THREE.MeshStandardMaterial({ color: 0x243337, roughness: 0.9 });
const headlight = new THREE.MeshStandardMaterial({ color: 0xf4efbf, emissive: 0xffe7a2, emissiveIntensity: 2 });
const taillight = new THREE.MeshStandardMaterial({ color: 0xda4c38, emissive: 0xcc3526, emissiveIntensity: 1.25 });
const amber = new THREE.MeshStandardMaterial({ color: 0xf1b341, emissive: 0xff9d2e, emissiveIntensity: 1.4 });
const white = new THREE.MeshStandardMaterial({ color: 0xc6cabc, roughness: 0.5 });
// Construction palettes never escape into a returned model. Keep them reusable between spawns.
const paletteMaterials = new Set<THREE.Material>([rubber, trim, glass, cabin, headlight, taillight, amber, white]);
const disposedModels = new WeakSet<THREE.Group>();

/** Bake boxes into a handful of material groups. Preserve lamps that animate independently. */
function bakeModel(group: THREE.Group, preserve: Set<string> = new Set(), pivots: THREE.Group[] = []): THREE.Bone[] {
  group.updateMatrixWorld(true);
  const neutral: THREE.BufferGeometry[] = [];
  const others = new Map<THREE.Material, { geometry: THREE.BufferGeometry[]; name: string }>();
  const remove: THREE.Mesh[] = [];
  const sourceMaterials = new Set<THREE.Material>();
  const jointIndices = new Map<THREE.Object3D, number>(pivots.map((pivot, index) => [pivot, index + 1]));
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh) || object.geometry !== cube) return;
    const material = object.material as THREE.MeshStandardMaterial;
    sourceMaterials.add(material);
    if (preserve.has(object.name)) {
      // Independently animated lamps also own their geometry; despawning a patrol must not
      // dispose the construction cube or any resource used by another live model.
      object.geometry = cube.clone();
      if (paletteMaterials.has(material)) object.material = material.clone();
      return;
    }
    const geometry = cube.clone(); geometry.applyMatrix4(object.matrixWorld);
    if (material.emissiveIntensity === 0 || material.emissive.getHex() === 0) {
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) { colors[i] = material.color.r; colors[i + 1] = material.color.g; colors[i + 2] = material.color.b; }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); neutral.push(geometry);
      if (pivots.length) {
        let parent: THREE.Object3D | null = object.parent;
        while (parent && !jointIndices.has(parent)) parent = parent.parent;
        const joint = parent ? jointIndices.get(parent)! : 0;
        const indices = new Uint16Array(geometry.attributes.position.count * 4);
        const weights = new Float32Array(indices.length);
        for (let i = 0; i < indices.length; i += 4) { indices[i] = joint; weights[i] = 1; }
        geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
        geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
      }
    } else {
      const entry = others.get(material) ?? { geometry: [], name: object.name };
      entry.geometry.push(geometry); others.set(material, entry);
    }
    remove.push(object);
  });
  remove.forEach(mesh => mesh.removeFromParent());
  const bones: THREE.Bone[] = [];
  if (neutral.length) {
    const merged = mergeGeometries(neutral, false)!;
    neutral.forEach(geometry => geometry.dispose());
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.18 });
    let mesh: THREE.Mesh;
    if (pivots.length) {
      const root = new THREE.Bone(); root.name = 'body-root'; bones.push(root);
      for (const pivot of pivots) {
        const bone = new THREE.Bone(); bone.name = pivot.name;
        pivot.matrixWorld.decompose(bone.position, bone.quaternion, bone.scale);
        root.add(bone); bones.push(bone);
      }
      const skinned = new THREE.SkinnedMesh(merged, material);
      skinned.add(root); skinned.bind(new THREE.Skeleton(bones));
      // Bounds must include the full animated stride/steering envelope, not only bind pose.
      merged.computeBoundingSphere();
      if (merged.boundingSphere) merged.boundingSphere.radius += .8;
      if (merged.boundingSphere) skinned.boundingSphere = merged.boundingSphere.clone();
      mesh = skinned;
    } else mesh = new THREE.Mesh(merged, material);
    mesh.name = 'voxel-body'; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  for (const [material, entry] of others) {
    const merged = mergeGeometries(entry.geometry, false)!; entry.geometry.forEach(geometry => geometry.dispose());
    const mesh = new THREE.Mesh(merged, material.clone()); mesh.name = entry.name; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  const retainedMaterials = new Set<THREE.Material>();
  group.traverse(object => {
    if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) retainedMaterials.add(material);
  });
  for (const material of sourceMaterials) {
    if (!paletteMaterials.has(material) && !retainedMaterials.has(material)) material.dispose();
  }
  // The geometry is baked. Remove empty construction pivots rather than expose animation
  // handles which no longer control visible wheels or limbs.
  const removeEmptyGroups = (parent: THREE.Object3D): void => {
    for (const child of [...parent.children]) {
      removeEmptyGroups(child);
      if (child instanceof THREE.Group && child.children.length === 0) parent.remove(child);
    }
  };
  removeEmptyGroups(group);
  return bones;
}

/** Terminal, idempotent cleanup. Returned models own every mesh geometry and material. */
export function disposeModel(group: THREE.Group): void {
  if (disposedModels.has(group)) return;
  disposedModels.add(group);
  group.removeFromParent();
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const skeletons = new Set<THREE.Skeleton>();
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  skeletons.forEach(skeleton => skeleton.dispose());
  group.clear();
  group.userData = {};
}

function box(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, name?: string): THREE.Mesh {
  const mesh = new THREE.Mesh(cube, material);
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.castShadow = true; mesh.receiveShadow = true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Original period silhouettes. Local front is -Z; all models share the physics scale. */
export function createVehicleMesh(kind: VehicleMeshKind, color?: number): THREE.Group {
  const g = new THREE.Group();
  g.name = `vehicle-${kind}`;
  const dimensions = {
    compact: { w: 2, l: 4, cabinL: 1.8, cabinZ: 0.1, h: 0.78, paint: 0x718f82 },
    sedan: { w: 2.2, l: 4.9, cabinL: 2.2, cabinZ: 0.15, h: 0.81, paint: 0xbdb6a0 },
    coupe: { w: 2.25, l: 4.5, cabinL: 1.85, cabinZ: 0.2, h: 0.68, paint: 0xa76249 },
    van: { w: 2.5, l: 5.2, cabinL: 3.7, cabinZ: 0.25, h: 1.5, paint: 0x66766d },
    patrol: { w: 2.25, l: 4.9, cabinL: 2.2, cabinZ: 0.15, h: 0.82, paint: 0x233039 },
  }[kind];
  const { w, l, cabinL, cabinZ, h } = dimensions;
  const paint = new THREE.MeshStandardMaterial({ color: color ?? dimensions.paint, metalness: 0.32, roughness: 0.4 });
  const darker = paint.clone(); darker.color.multiplyScalar(0.71); darker.roughness = 0.5;
  const brakeLamp = taillight.clone();
  const wheelPivots: THREE.Group[] = [];
  box(g, rubber, 0, 0.3, 0, w - 0.2, 0.28, l - 0.2);
  box(g, paint, 0, 0.65, 0, w, 0.55, l - 0.25, 'body');
  box(g, paint, 0, 0.9, 0, w - 0.16, 0.15, l - 0.6);
  box(g, darker, 0, 0.94, -l * 0.32, w - 0.3, 0.12, l * 0.25);
  box(g, trim, 0, 0.48, -l / 2, w - 0.05, 0.15, 0.18);
  box(g, trim, 0, 0.48, l / 2, w - 0.05, 0.15, 0.18);
  box(g, rubber, 0, 0.72, -l / 2 + 0.04, w * 0.43, 0.23, 0.06);
  for (let rib = -2; rib <= 2; rib++) box(g, trim, rib * 0.16, 0.72, -l / 2 + 0.005, 0.045, 0.17, 0.065);
  box(g, cabin, 0, 0.9 + h / 2, cabinZ, w * 0.83, h, cabinL);
  box(g, glass, 0, 0.95 + h / 2, cabinZ - cabinL / 2 - 0.035, w * 0.75, h * 0.64, 0.065);
  box(g, glass, 0, 0.95 + h / 2, cabinZ + cabinL / 2 + 0.035, w * 0.75, h * 0.58, 0.065);
  box(g, paint, 0, 0.97 + h, cabinZ + 0.04, w * 0.83, 0.11, cabinL * 0.83);
  for (const side of [-1, 1]) {
    const sideX = side * (w * 0.417 + 0.015);
    box(g, glass, sideX, 0.95 + h / 2, cabinZ, 0.04, h * 0.59, cabinL * 0.88);
    box(g, paint, sideX + side * 0.025, 0.95 + h / 2, cabinZ + 0.15, 0.06, h * 0.7, 0.1);
    box(g, trim, side * (w / 2 + 0.01), 0.68, 0, 0.03, 0.055, l - 0.65);
    box(g, darker, side * (w / 2 + 0.05), 1.04, -0.78, 0.28, 0.18, 0.26);
    box(g, trim, side * (w / 2 + 0.025), 0.89, 0.5, 0.04, 0.06, 0.24);
    const frontLamp = box(g, headlight, side * w * 0.34, 0.78, -l / 2 + 0.025, w * 0.23, 0.22, 0.08);
    frontLamp.name = 'headlight';
    box(g, brakeLamp, side * w * 0.35, 0.76, l / 2 - 0.005, w * 0.22, 0.19, 0.06, 'brake-light');
    box(g, amber, side * (w / 2 + 0.012), 0.74, -l * 0.36, 0.03, 0.12, 0.19);
    for (const axle of [-1, 1]) {
      const wheel = new THREE.Group(); wheel.name = axle === -1 ? 'wheel-front' : 'wheel-rear';
      wheel.position.set(side * (w / 2 - 0.07), 0.4, axle * l * 0.31);
      box(wheel, rubber, 0, 0, 0, 0.3, 0.68, 0.7);
      box(wheel, trim, side * 0.16, 0, 0, 0.025, 0.33, 0.34);
      box(wheel, rubber, side * 0.18, 0, 0, 0.03, 0.12, 0.12);
      g.add(wheel);
      wheelPivots.push(wheel);
    }
  }
  box(g, white, 0, 0.57, l / 2 + 0.1, 0.55, 0.18, 0.025);
  if (kind === 'van') {
    box(g, paint, 0, 1.65, 0.75, w - 0.2, 1.15, 2.75);
    box(g, paint, 0, 2.28, 0.5, w - 0.25, 0.16, 3.2);
    box(g, trim, 0, 1.5, l / 2 - 0.02, 0.06, 1.45, 0.055);
    box(g, trim, 0.22, 1.3, l / 2 + 0.03, 0.09, 0.22, 0.05);
    for (const side of [-1, 1]) box(g, darker, side * (w / 2 + 0.01), 1.6, 0.65, 0.03, 0.09, 2.45);
  }
  if (kind === 'coupe') {
    box(g, darker, 0, 1.06, l * 0.39, w - 0.12, 0.13, 0.27);
    box(g, trim, -0.7, 0.97, l * 0.39, 0.1, 0.18, 0.12);
    box(g, trim, 0.7, 0.97, l * 0.39, 0.1, 0.18, 0.12);
  }
  if (kind === 'patrol') {
    for (const side of [-1, 1]) box(g, white, side * (w / 2 + 0.025), 0.78, 0.12, 0.04, 0.29, 1.72);
    box(g, rubber, 0, 1.94, 0.12, 1.55, 0.12, 0.34);
    const red = new THREE.MeshStandardMaterial({ color: 0xee473e, emissive: 0xff4039, emissiveIntensity: 2 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x76bde2, emissive: 0x3caaff, emissiveIntensity: 2 });
    const left = box(g, red, -0.51, 2.08, 0.12, 0.5, 0.2, 0.32, 'siren-red');
    const right = box(g, blue, 0.51, 2.08, 0.12, 0.5, 0.2, 0.32, 'siren-blue');
    g.userData.sirenRed = left; g.userData.sirenBlue = right;
    box(g, rubber, 0.73, 1.75, 1.73, 0.035, 1.22, 0.035);
  }
  const beamGeometry = new THREE.BufferGeometry();
  const front = -l / 2 - 0.08;
  beamGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.8, 0.065, front, -3.8, 0.065, front - 13, -0.25, 0.065, front - 13,
    0.8, 0.065, front, 0.25, 0.065, front - 13, 3.8, 0.065, front - 13,
  ], 3));
  beamGeometry.setAttribute('uv', new THREE.Float32BufferAttribute([.5, 0, 0, 1, 1, 1, .5, 0, 0, 1, 1, 1], 2));
  const beams = new THREE.Mesh(beamGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv; void main(){
      float core=1.-smoothstep(.08,.51,abs(vUv.x-.5)/max(.02,vUv.y));
      float falloff=(1.-vUv.y)*(1.-vUv.y);
      gl_FragColor=vec4(1.,.81,.53,.31*core*falloff);}`,
  }));
  beams.name = 'headlight-beams'; beams.renderOrder = 2; g.add(beams);
  g.userData.kind = kind; g.userData.color = color ?? dimensions.paint; g.userData.length = l; g.userData.width = w;
  const bones = bakeModel(g, new Set(['siren-red', 'siren-blue']), wheelPivots);
  const lampMaterial = (name: string): THREE.MeshStandardMaterial | undefined => (g.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined)?.material;
  g.userData.vehicleRig = { wheels: bones.slice(1), brake: lampMaterial('brake-light')!, red: lampMaterial('siren-red'), blue: lampMaterial('siren-blue'),
    headlight: lampMaterial('headlight')!, beams, body: (g.getObjectByName('voxel-body') as THREE.Mesh).geometry, damageLevel: 0 } satisfies VehicleRig;
  return g;
}

/** Mara's ochre jacket, dark hair and asymmetric shoulder bag remain legible from above. */
export function createCharacterMesh(color = 0xbda16b, variant: 'mara' | 'guard' | 'worker' | 'civilian' = 'mara'): THREE.Group {
  const g = new THREE.Group(); g.name = 'character';
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x273b40, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc59a7d, roughness: 0.94 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x302b2a, roughness: 0.95 });
  const pivots: THREE.Group[] = [];
  box(g, cloth, 0, 1.12, 0, 0.66, 0.7, 0.4, 'torso');
  box(g, skin, 0, 1.69, -0.025, 0.43, 0.44, 0.43);
  box(g, hair, 0, 1.89, 0.02, 0.47, 0.16, 0.46);
  if (variant === 'mara') {
    box(g, hair, 0, 1.68, 0.2, 0.44, 0.36, 0.12);
    box(g, hair, 0, 1.48, 0.26, 0.22, 0.24, 0.17);
  }
  box(g, skin, 0, 1.67, -0.26, 0.15, 0.12, 0.1);
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.42, 1.32, 0); arm.name = side < 0 ? 'left-arm' : 'right-arm';
    box(arm, cloth, 0, -0.2, 0, 0.2, 0.53, 0.27);
    box(arm, skin, 0, -0.5, -0.02, 0.19, 0.15, 0.2); g.add(arm);
    pivots.push(arm);
    const leg = new THREE.Group(); leg.position.set(side * 0.18, 0.78, 0); leg.name = side < 0 ? 'left-leg' : 'right-leg';
    box(leg, trousers, 0, -0.32, 0, 0.25, 0.62, 0.3);
    box(leg, rubber, 0, -0.67, -0.075, 0.28, 0.16, 0.44); g.add(leg);
    pivots.push(leg);
  }
  if (variant === 'mara') {
    const bag = new THREE.MeshStandardMaterial({ color: 0x61483c, roughness: 0.9 });
    box(g, bag, 0.4, 0.88, 0.09, 0.26, 0.4, 0.42);
    box(g, bag, 0.13, 1.18, -0.212, 0.08, 0.66, 0.045);
  } else if (variant === 'guard') {
    const vest = new THREE.MeshStandardMaterial({ color: 0x253a45, roughness: .9 });
    const badge = new THREE.MeshStandardMaterial({ color: 0xd8bd75, roughness: .65 });
    box(g, vest, 0, 1.14, -.025, .7, .6, .47);
    box(g, vest, 0, 2.01, -.04, .53, .17, .52);
    box(g, vest, 0, 1.96, -.25, .55, .06, .24);
    box(g, badge, -.19, 1.3, -.27, .13, .16, .035);
    box(g, badge, 0, .84, -.235, .13, .09, .045);
  } else if (variant === 'worker') {
    const vest = new THREE.MeshStandardMaterial({ color: 0xcf9c44, roughness: .92 });
    const reflector = new THREE.MeshStandardMaterial({ color: 0xd4e4c3, roughness: .55 });
    box(g, vest, 0, 1.14, -.025, .7, .61, .48);
    box(g, reflector, 0, 1.02, -.28, .69, .1, .025);
    box(g, reflector, 0, 1.02, .225, .69, .1, .025);
    box(g, reflector, -.2, 1.28, -.28, .09, .38, .025);
    box(g, reflector, .2, 1.28, -.28, .09, .38, .025);
    box(g, vest, 0, 2.01, -.03, .59, .1, .59);
    box(g, vest, 0, 2.11, 0, .45, .2, .44);
  }
  const [root, leftArm, leftLeg, rightArm, rightLeg] = bakeModel(g, new Set(), pivots);
  g.userData.characterRig = { root, leftArm, rightArm, leftLeg, rightLeg } satisfies CharacterRig;
  return g;
}
