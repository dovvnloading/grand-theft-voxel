import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type WeaponId } from '../arsenal';
import { engravedMark } from './weapon-engraving';
import type { ArsenalWeaponPose } from './weapon-presentation';

// Props use a common art space, facing +X. Each silhouette is authored from solid, beveled profiles.
type Point = readonly [number, number];
type V3 = readonly [number, number, number];
const finishes = {
  blue: [0x3e4a56, 0.78, 0.36],
  steel: [0x646c6b, 0.76, 0.4],
  silver: [0xa5a79c, 0.82, 0.35],
  dark: [0x323534, 0.64, 0.5],
  rubber: [0x262825, 0.02, 0.83],
  walnut: [0x69432f, 0.04, 0.53],
  leather: [0x493b33, 0.02, 0.71],
  brass: [0xa08654, 0.69, 0.49],
  ceramic: [0xb7afa0, 0.08, 0.38],
  olive: [0x565c43, 0.3, 0.62],
  canvas: [0x686049, 0.01, 0.89],
  oxide: [0x9f6b3d, 0.32, 0.61],
  copper: [0x8e5942, 0.71, 0.45],
  graphite: [0x475057, 0.57, 0.54],
  ink: [0x141917, 0.03, 0.95],
} as const;
type Finish = keyof typeof finishes;

function propMaterial(id: Finish): THREE.MeshStandardMaterial {
  const [color, metalness, roughness] = finishes[id];
  const material = new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.87 });
  material.name = id;
  const wood = id === 'walnut',
    cloth = id === 'canvas' || id === 'leather' || id === 'rubber';
  const worn = metalness > 0.25;
  const molded = id === 'leather' || id === 'rubber';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float lipWear; varying vec3 vCasting; varying float vLip;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCasting = position; vLip = lipWear;');
    shader.fragmentShader =
      `varying vec3 vCasting; varying float vLip;
      float stockHash(vec3 p) { p = fract(p*.1031); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      float stockNoise(vec3 p) {
        vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(stockHash(i),stockHash(i+vec3(1,0,0)),f.x),mix(stockHash(i+vec3(0,1,0)),stockHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(stockHash(i+vec3(0,0,1)),stockHash(i+vec3(1,0,1)),f.x),mix(stockHash(i+vec3(0,1,1)),stockHash(i+1.),f.x),f.y),f.z);
      }
      float stockLine(float phase) { return sin(phase)*(1.-smoothstep(.3,3.,fwidth(phase))); }
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec3 p=vCasting;
      float patina=stockNoise(p*4.1)*.64+stockNoise(p*19.)*.36;
      float edgeWear=vLip*smoothstep(.35,.65,patina);
      diffuseColor.rgb *= .82 + .31*patina;
      ${
        wood
          ? 'float grain = p.y*79.+p.z*38.+stockNoise(p*vec3(1.6,6.,3.))*13.; diffuseColor.rgb *= .85+.15*stockLine(grain)+.16*stockLine(grain*.41);'
          : molded
            ? 'float cut = min(stockLine((p.x*.75+p.y)*152.),stockLine((p.x*.75-p.y)*152.)); diffuseColor.rgb *= .74+.32*smoothstep(-.67,.50,cut)+.06*patina;'
            : cloth
              ? 'diffuseColor.rgb *= .96+.054*stockLine(p.x*225.+p.y*76.)*stockLine(p.z*119.+p.y*176.);'
              : 'diffuseColor.rgb *= .99+.023*stockLine(p.y*187.+p.z*83.+2.*patina);'
      }
      ${worn ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.28,.255),edgeWear*.54);' : ''}
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor + (patina-.5)*.25 - edgeWear*${worn ? '.16' : '.025'}, .17, .97);`,
        );
  };
  material.customProgramCacheKey = () =>
    'locker/' + (wood ? 'wood' : molded ? 'checkering' : cloth ? 'cloth' : worn ? 'metal' : 'ceramic');
  return material;
}

class Casting {
  private parts = new Map<Finish, THREE.BufferGeometry[]>();
  private labels: { mesh: THREE.Mesh; joint: number }[] = [];
  private joints: { name: string; pivot: V3 }[] = [];
  private activeJoint = 0;
  joint(name: string, pivot: V3 = [0, 0, 0]): void {
    let index = this.joints.findIndex(joint => joint.name === name);
    if (index < 0) { index = this.joints.length; this.joints.push({ name, pivot }); }
    this.activeJoint = index + 1;
  }
  fixed(): void { this.activeJoint = 0; }
  add(material: Finish, geometry: THREE.BufferGeometry): void {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    if (geo !== geometry) geometry.dispose();
    if (!geo.hasAttribute('lipWear'))
      geo.setAttribute('lipWear', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1));
    const count = geo.getAttribute('position').count, joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i += 4) { joints[i] = this.activeJoint; weights[i] = 1; }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material)!.push(geo);
  }
  plate(outline: readonly Point[], depth: number, mat: Finish, z = 0, bevel = 0.035): void {
    const shape = new THREE.Shape();
    outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    shape.closePath();
    const lip = Math.min(bevel, depth * 0.3);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * lip,
      bevelEnabled: lip > 0,
      bevelThickness: lip,
      bevelSize: lip,
      bevelSegments: 1,
      steps: 1,
      curveSegments: 1,
    });
    const normal = geo.getAttribute('normal');
    const wear = new Float32Array(normal.count);
    for (let i = 0; i < wear.length; i++) {
      const nz = Math.abs(normal.getZ(i));
      wear[i] = 4 * nz * (1 - nz);
    }
    geo.setAttribute('lipWear', new THREE.Float32BufferAttribute(wear, 1));
    this.add(mat, geo.translate(0, 0, z - depth / 2 + lip));
  }
  block(x: number, y: number, z: number, w: number, h: number, d: number, mat: Finish, bevel = 0.024): void {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      cut = Math.min(w, h) * 0.09;
    this.plate(
      [
        [l + cut, b],
        [r - cut, b],
        [r, b + cut],
        [r, t - cut],
        [r - cut, t],
        [l + cut, t],
        [l, t - cut],
        [l, b + cut],
      ],
      d,
      mat,
      z,
      bevel,
    );
  }
  rod(a: V3, b: V3, r: number, mat: Finish, r2 = r, sides = 12): void {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      v = end.clone().sub(start);
    const geo = new THREE.CylinderGeometry(r2, r, v.length(), sides, 1);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
    this.add(mat, geo.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  }
  shaft(x1: number, x2: number, y: number, z: number, r: number, mat: Finish, r2 = r, sides = 12): void {
    this.rod([x1, y, z], [x2, y, z], r, mat, r2, sides);
  }
  gripShell(rows: readonly (readonly [number, number, number, number])[], mat: Finish): void {
    const count = 20,
      points: number[] = [],
      faces: number[] = [];
    for (const [y, x, halfWidth, halfDepth] of rows) {
      for (let i = 0; i < count; i++) {
        const angle = (2 * Math.PI * i) / count,
          c = Math.cos(angle),
          s = Math.sin(angle);
        points.push(
          x + Math.sign(c) * Math.pow(Math.abs(c), 0.63) * halfWidth,
          y,
          Math.sign(s) * Math.pow(Math.abs(s), 0.62) * halfDepth,
        );
      }
    }
    for (let row = 0; row < rows.length - 1; row++)
      for (let i = 0; i < count; i++) {
        const a = row * count + i,
          b = row * count + ((i + 1) % count),
          c = a + count,
          d = b + count;
        faces.push(a, c, b, b, c, d);
      }
    for (let i = 1; i < count - 1; i++) {
      const last = (rows.length - 1) * count;
      faces.push(0, i, i + 1, last, last + i + 1, last + i);
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    mesh.setIndex(faces);
    mesh.computeVertexNormals();
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
    this.add(mat, mesh);
  }
  muzzleFace(x: number, y: number, width: number, height: number, hole: number): void {
    const coords: number[] = [],
      index: number[] = [];
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16,
          c = Math.cos(a),
          s = Math.sin(a);
        coords.push(
          x,
          y + (ring ? hole * s : height * Math.sign(s) * Math.pow(Math.abs(s), 0.48)),
          ring ? hole * c : width * Math.sign(c) * Math.pow(Math.abs(c), 0.48),
        );
      }
    for (let i = 0; i < 32; i++) {
      const n = (i + 1) % 32;
      index.push(i, n + 32, n, i, i + 32, n + 32);
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    mesh.setIndex(index);
    mesh.computeVertexNormals();
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(128), 2));
    this.add('blue', mesh);
  }
  stud(x: number, y: number, z: number, r = 0.045, mat: Finish = 'silver'): void {
    for (const side of [-1, 1]) this.rod([x, y, side * z], [x, y, side * (z + 0.018)], r, mat, r, 8);
  }
  hoop(center: V3, r: number, thickness: number, mat: Finish, axis: 'x' | 'y' | 'z' = 'z', facets = 20): void {
    const g = new THREE.TorusGeometry(r, thickness, 6, facets);
    if (axis === 'x') g.rotateY(Math.PI / 2);
    if (axis === 'y') g.rotateX(Math.PI / 2);
    this.add(mat, g.translate(...center));
  }
  bore(x1: number, x2: number, y: number, z: number, radius: number, inside: number, mat: Finish): void {
    const mid = (x1 + x2) / 2,
      depth = x2 - x1,
      sides = 20;
    this.add(mat, new THREE.CylinderGeometry(radius, radius, depth, sides, 1, true).rotateZ(-Math.PI / 2).translate(mid, y, z));
    this.add(mat, new THREE.RingGeometry(inside, radius, sides).rotateY(Math.PI / 2).translate(x2, y, z));
    const lining = new THREE.CylinderGeometry(inside, inside, depth, sides, 1, true);
    const index = lining.index!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
    lining.computeVertexNormals();
    this.add('ink', lining.rotateZ(-Math.PI / 2).translate(mid, y, z));
    this.add('ink', new THREE.CircleGeometry(inside, sides).rotateY(Math.PI / 2).translate(x1 + 0.002, y, z));
  }
  mark(id: WeaponId, x: number, y: number, z: number, w: number, h: number, tilt = 0): void {
    const canvas = engravedMark(id);
    if (!canvas) return;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.47,
      metalness: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      plate.position.set(x, y, side * z);
      plate.rotation.y = side > 0 ? tilt : Math.PI - tilt;
      this.labels.push({ mesh: plate, joint: this.activeJoint });
    }
  }
  finish(id: WeaponId): THREE.Group {
    const g = new THREE.Group();
    g.name = id;
    const root = new THREE.Bone(); root.name = 'arsenal-root'; g.add(root);
    const bones = [root], rig = new Map<string, THREE.Bone>();
    for (const joint of this.joints) {
      const bone = new THREE.Bone(); bone.name = `arsenal-${joint.name}`; bone.position.set(...joint.pivot);
      bone.userData.rest = bone.position.clone(); root.add(bone); bones.push(bone); rig.set(joint.name, bone);
    }
    g.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    for (const [mat, geos] of this.parts) {
      const merged = mergeGeometries(geos)!;
      geos.forEach((geo) => geo.dispose());
      const m = new THREE.SkinnedMesh(merged, propMaterial(mat));
      m.castShadow = true; m.receiveShadow = true;
      g.add(m); m.bind(skeleton);
      merged.computeBoundingSphere();
      if (merged.boundingSphere) { m.boundingSphere = merged.boundingSphere.clone(); m.boundingSphere.radius += 1.8; }
    }
    for (const label of this.labels) {
      const parent = bones[label.joint]; label.mesh.position.sub(parent.position); parent.add(label.mesh);
    }
    g.userData.arsenalRig = rig;
    const shell = rig.get('shell'); if (shell) shell.scale.setScalar(0);
    return g;
  }
}

function grip(k: Casting, x: number, top: number, length: number, width: number, mat: Finish): void {
  const side = width * 0.55,
    depth = mat === 'leather' ? 0.205 : 0.223;
  const slope = mat === 'leather' ? 0.35 : 0.205;
  const center = x + width * 0.23;
  k.gripShell(
    [
      [top - length, center - slope, side * 1.03, depth * 0.87],
      [top - length * 0.91, center - slope * 0.96, side * 1.04, depth * 0.99],
      [top - length * 0.63, center - slope * 0.67, side * 1.07, depth * 1.09],
      [top - length * 0.32, center - slope * 0.33, side * 0.96, depth * 1.0],
      [top - length * 0.18, center - slope * 0.11, side * 0.88, depth * 0.85],
      [top + 0.018, center, side * 0.98, depth * 0.86],
    ],
    mat,
  );
  k.gripShell(
    [
      [top - length - 0.045, center - slope, side * 1.03, depth * 0.91],
      [top - length + 0.036, center - slope, side * 1.07, depth * 0.95],
    ],
    'dark',
  );
  if (mat === 'leather') {
    k.stud(center - slope * 0.84, top - length * 0.82, depth * 0.964, 0.033, 'dark');
    k.stud(center - slope * 0.29, top - length * 0.31, depth * 0.97, 0.032, 'dark');
  }
}
function guard(k: Casting, x: number, y: number, w: number, h: number): void {
  const bow: Point[] = [
    [0, 0],
    [0.11, -0.76],
    [0.23, -1.0],
    [0.76, -1.0],
    [0.92, -0.83],
    [1, 0],
    [0.91, 0],
    [0.82, -0.69],
    [0.74, -0.79],
    [0.25, -0.79],
    [0.19, -0.68],
    [0.09, 0],
  ];
  k.plate(
    bow.map(([u, v]) => [x + u * w, y + v * h]),
    0.15,
    'blue',
    0,
    0.012,
  );
  const trigger: Point[] = [
    [0.51, 0.18],
    [0.61, 0.16],
    [0.56, -0.26],
    [0.49, -0.51],
    [0.398, -0.6],
    [0.354, -0.59],
    [0.445, -0.43],
    [0.48, -0.16],
  ];
  k.plate(
    trigger.map(([u, v]) => [x + u * w, y + v * h]),
    0.078,
    'steel',
    0,
    0.009,
  );
}
function kingfisher(k: Casting): void {
  grip(k, -0.76, -0.02, 1.03, 0.57, 'leather');
  guard(k, -0.33, -0.065, 0.77, 0.36);
  k.plate(
    [
      [-1.03, 0.02],
      [-0.98, 0.23],
      [1.12, 0.22],
      [1.12, -0.04],
      [0.51, -0.08],
      [0.36, -0.16],
      [-0.4, -0.1],
      [-0.46, -0.23],
      [-0.59, -0.22],
      [-0.85, -0.24],
    ],
    0.44,
    'dark',
  );
  // The top of the slide steps down around an exposed section of burnished metal.
  k.joint('mechanism');
  k.plate(
    [
      [-1.04, 0.17],
      [-1.04, 0.34],
      [-0.9, 0.47],
      [-0.21, 0.47],
      [-0.19, 0.32],
      [0.26, 0.32],
      [0.3, 0.46],
      [1.05, 0.45],
      [1.097, 0.4],
      [1.097, 0.16],
    ],
    0.48,
    'blue',
  );
  k.fixed();
  k.shaft(-0.25, 0.31, 0.32, 0, 0.135, 'steel');
  k.joint('mechanism');
  for (const side of [-1, 1]) k.block(1.185, 0.304, side * 0.187, 0.24, 0.24, 0.09, 'blue', 0.013);
  k.block(1.185, 0.427, 0, 0.24, 0.075, 0.4, 'blue', 0.014);
  k.block(1.185, 0.197, 0, 0.24, 0.073, 0.41, 'blue', 0.014);
  k.muzzleFace(1.307, 0.311, 0.236, 0.162, 0.106);
  k.fixed();
  k.bore(1.102, 1.32, 0.311, 0, 0.11, 0.084, 'steel');
  k.shaft(1.123, 1.176, 0.087, 0, 0.048, 'dark');
  k.plate(
    [
      [-0.9, 0.012],
      [-0.83, 0.065],
      [-0.32, 0.064],
      [-0.28, 0.032],
      [-0.37, 0.001],
      [-0.76, -0.009],
    ],
    0.045,
    'blue',
    0.225,
    0.009,
  );
  k.stud(-0.82, 0.04, 0.246, 0.04, 'steel');
  k.stud(0.02, -0.003, 0.222, 0.024, 'dark');
  k.plate(
    [
      [-1.1, 0.16],
      [-1.25, 0.23],
      [-1.24, 0.31],
      [-1.11, 0.33],
      [-0.98, 0.24],
    ],
    0.19,
    'steel',
  );
  for (const side of [-1, 1]) {
    k.joint('mechanism');
    for (let i = 0; i < 6; i++)
      k.rod([-0.94 + i * 0.069, 0.21, side * 0.248], [-0.86 + i * 0.069, 0.398, side * 0.248], 0.013, 'dark', 0.013, 5);
    k.block(0.64, 0.183, side * 0.237, 0.79, 0.026, 0.023, 'steel', 0.004);
  }
  k.block(-0.77, 0.49, 0, 0.16, 0.082, 0.235, 'dark');
  k.block(1.07, 0.494, 0, 0.102, 0.085, 0.07, 'steel');

  k.mark('kingfisher', 0.55, 0.319, 0.246, 0.61, 0.15);
  k.joint('magazine');
  k.block(-.82, -.82, 0, .37, .42, .27, 'blue');
  k.block(-.82, -1.075, 0, .54, .065, .42, 'steel');
  k.fixed();
}

function switchback(k: Casting): void {
  grip(k, -0.48, -0.06, 0.88, 0.52, 'rubber');
  guard(k, -0.04, -0.11, 0.61, 0.33);
  k.plate(
    [
      [-1.15, 0.07],
      [-1.13, 0.41],
      [-0.99, 0.5],
      [1.04, 0.5],
      [1.22, 0.39],
      [1.21, 0.015],
      [0.76, -0.05],
      [0.5, -0.17],
      [-0.78, -0.17],
    ],
    0.48,
    'graphite',
  );
  k.block(-0.04, 0.514, 0, 1.99, 0.073, 0.34, 'dark');
  k.joint('magazine');
  k.plate(
    [
      [0.36, -0.09],
      [0.69, -0.09],
      [0.81, -0.89],
      [0.74, -1.14],
      [0.43, -1.1],
      [0.43, -0.88],
    ],
    0.31,
    'blue',
  );
  k.plate(
    [
      [0.426, -1.055],
      [0.774, -1.09],
      [0.747, -1.18],
      [0.41, -1.135],
    ],
    0.355,
    'rubber',
  );
  k.fixed();
  for (const s of [-1, 1]) {
    k.rod([-0.85, 0.31, s * 0.195], [-1.94, 0.26, s * 0.245], 0.048, 'steel');
    k.rod([-1.94, 0.26, s * 0.245], [-2.02, -0.39, s * 0.245], 0.06, 'rubber');
    k.rod([-2.02, -0.39, s * 0.245], [-1.04, 0.04, s * 0.2], 0.049, 'dark');
    k.rod([-0.9, 0.12, s * 0.246], [-0.02, 0.12, s * 0.246], 0.022, 'steel', 0.022, 7);
    k.joint('magazine');
    k.rod([0.53, -0.25, s * 0.163], [0.61, -0.88, s * 0.163], 0.017, 'dark', 0.017, 5);
    k.fixed();
  }
  k.block(-1.975, -0.13, 0, 0.114, 0.38, 0.57, 'rubber');
  k.block(.99, -.055, 0, .46, .13, .42, 'rubber');
  k.shaft(1.09, 1.62, 0.23, 0, 0.187, 'blue');
  for (let i = 0; i < 5; i++) k.shaft(1.16 + i * 0.082, 1.206 + i * 0.082, 0.23, 0, 0.204, 'rubber');
  k.bore(1.54, 1.8, 0.23, 0, 0.158, 0.1, 'steel');
  k.block(-0.76, 0.57, 0, 0.17, 0.12, 0.27, 'dark');
  k.block(0.91, 0.57, 0, 0.1, 0.14, 0.17, 'dark');
  k.block(-0.31, 0.39, 0.251, 0.67, 0.115, 0.026, 'dark', 0.017);
  k.joint('mechanism');
  k.block(-0.2, 0.39, 0.272, 0.31, 0.047, 0.038, 'steel', 0.009);
  k.rod([-0.28, 0.4, 0.27], [-0.34, 0.46, 0.385], 0.034, 'dark', 0.05, 8);
  k.fixed();
  k.stud(-0.8, 0.36, 0.247, 0.041, 'steel');
  k.stud(0.82, 0.09, 0.247, 0.034, 'steel');
  k.mark('switchback', 0.19, 0.31, 0.247, 0.52, 0.19);
}

function coachlight(k: Casting): void {
  k.plate(
    [
      [-2.49, -0.63],
      [-2.45, 0.08],
      [-2.27, 0.16],
      [-1.5, 0.2],
      [-1.12, 0.05],
      [-0.69, 0.14],
      [-0.44, 0.05],
      [-0.57, -0.26],
      [-0.91, -0.35],
      [-1.15, -0.2],
      [-1.6, -0.44],
      [-2.2, -0.69],
    ],
    0.49,
    'walnut',
    0,
    0.062,
  );
  k.plate(
    [
      [-2.53, -0.62],
      [-2.49, 0.08],
      [-2.38, 0.14],
      [-2.36, -0.66],
    ],
    0.54,
    'rubber',
  );
  k.plate(
    [
      [-0.94, 0.15],
      [-0.68, 0.3],
      [0.09, 0.33],
      [0.48, 0.24],
      [0.32, -0.14],
      [-0.16, -0.24],
      [-0.63, -0.22],
      [-0.85, -0.08],
    ],
    0.61,
    'steel',
  );
  guard(k, -0.71, -0.12, 0.76, 0.3);
  for (const s of [-1, 1]) {
    k.joint('mechanism', [.1, .1, 0]);
    k.shaft(0.1, 2.38, 0.25, 0.164 * s, 0.168, 'blue', 0.143, 18);
    k.bore(2.36, 2.7, 0.25, 0.164 * s, 0.144, 0.113, 'blue');
    k.fixed();
    k.rod([-1.36, -0.08, s * 0.266], [-1.44, 0.105, s * 0.266], 0.026, 'leather', 0.026, 6);
    k.rod([-1.43, -0.11, s * 0.266], [-1.51, 0.125, s * 0.266], 0.026, 'leather', 0.026, 6);
  }
  k.joint('mechanism', [.1, .1, 0]);
  k.block(1.36, 0.383, 0, 2.61, 0.035, 0.082, 'dark', 0.006);
  k.plate(
    [
      [0.39, 0.095],
      [0.57, -0.092],
      [0.81, -0.174],
      [1.53, -0.116],
      [1.81, 0.015],
      [1.66, 0.115],
    ],
    0.54,
    'walnut',
    0,
    0.047,
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++)
      k.rod([0.74 + i * 0.102, -0.091, s * 0.283], [0.83 + i * 0.102, 0.046, s * 0.283], 0.009, 'leather', 0.009, 5);
  k.fixed();
  k.stud(-0.66, 0.084, 0.317, 0.057, 'dark');
  k.stud(0.126, 0.087, 0.314, 0.072, 'dark');
  k.joint('mechanism', [.1, .1, 0]);
  k.block(2.53, 0.404, 0, 0.07, 0.052, 0.055, 'brass', 0.008);
  k.fixed();
  k.plate(
    [
      [-0.71, 0.269],
      [-0.57, 0.37],
      [-0.16, 0.391],
      [0.001, 0.32],
      [-0.15, 0.308],
      [-0.5, 0.34],
    ],
    0.19,
    'blue',
  );
  k.rod([-0.48, 0.358, 0], [-0.68, 0.36, 0.16], 0.041, 'dark', 0.049, 8);
  for (const side of [-1, 1]) {
    k.rod([-0.73, 0.204, side * 0.32], [-0.47, 0.24, side * 0.32], 0.009, 'silver', 0.009, 5);
    k.rod([-0.46, 0.24, side * 0.32], [-0.03, 0.235, side * 0.32], 0.009, 'silver', 0.009, 5);
  }
  k.mark('coachlight', -0.26, 0.091, 0.317, 0.56, 0.21);
  k.joint('shell');
  for (const z of [-.164, .164]) { k.shaft(-.34, .06, .25, z, .107, 'brass'); k.shaft(-.39, -.32, .25, z, .116, 'silver'); }
  k.fixed();
}

function relay(k: Casting): void {
  grip(k, -1.05, -0.08, 0.95, 0.55, 'rubber');
  k.plate(
    [
      [-1.66, 0.04],
      [-1.64, 0.49],
      [-1.44, 0.67],
      [-0.61, 0.65],
      [-0.43, 0.45],
      [0.66, 0.43],
      [0.86, 0.22],
      [0.76, -0.23],
      [-0.6, -0.23],
      [-0.89, -0.081],
    ],
    0.73,
    'dark',
  );
  k.plate(
    [
      [-1.42, 0.12],
      [-1.36, 0.5],
      [-0.65, 0.5],
      [-0.51, 0.37],
      [-0.62, 0.065],
    ],
    0.05,
    'oxide',
    0.394,
  );
  k.mark('relay', -0.974, 0.32, 0.427, 0.55, 0.205);
  for (const s of [-1, 1]) {
    k.rod([-0.41, 0.23, s * 0.365], [0.02, 0.65, s * 0.37], 0.037, 'copper');
    k.rod([0.02, 0.65, s * 0.37], [1.35, 0.65, s * 0.27], 0.043, 'steel');
    k.rod([1.35, 0.65, s * 0.27], [1.68, 0.4, s * 0.23], 0.045, 'steel');
    k.joint(s < 0 ? 'coil-left' : 'coil-right');
    k.shaft(0.51, 1.65, 0.23, s * 0.223, 0.112, 'copper', 0.089);
    for (let i = 0; i < 6; i++) k.shaft(0.63 + i * 0.142, 0.706 + i * 0.142, 0.23, s * 0.223, 0.173, 'ceramic', 0.144, 12);
    k.shaft(1.48, 1.86, 0.23, s * 0.223, 0.092, 'steel', 0.051);
    k.fixed();
    k.rod([-0.39, -0.06, s * 0.35], [-0.22, -0.55, s * 0.35], 0.057, 'rubber');
    k.rod([-0.22, -0.55, s * 0.35], [0.52, -0.32, s * 0.31], 0.057, 'rubber');
    k.rod([0.52, -0.32, s * 0.31], [0.7, -0.02, s * 0.265], 0.057, 'rubber');
  }
  k.rod([0.14, 0.11, 0.35], [0.14, 0.11, 0.411], 0.18, 'steel');
  k.rod([0.14, 0.11, 0.407], [0.14, 0.11, 0.432], 0.14, 'ceramic');
  k.rod([0.14, 0.09, 0.441], [0.21, 0.18, 0.441], 0.012, 'ink', 0.007, 6);
  k.block(-1.51, 0.685, 0, 0.21, 0.1, 0.57, 'rubber');
  k.stud(-1.39, 0.39, 0.418, 0.028, 'steel');
  k.joint('magazine');
  k.block(-.16, -.28, 0, .58, .31, .45, 'ceramic');
  k.block(-.16, -.46, 0, .61, .06, .48, 'copper');
  k.fixed();
  // A transverse foregrip connects the protective rails at the support palm.
  k.rod([.18, -.47, -.34], [.18, -.47, .34], .11, 'rubber');
}

function deadLetter(k: Casting): void {
  grip(k, -0.98, -0.02, 0.91, 0.54, 'rubber');
  k.plate(
    [
      [-1.59, -0.07],
      [-1.48, 0.36],
      [-1.21, 0.51],
      [-0.45, 0.48],
      [0.15, 0.19],
      [0.45, -0.29],
      [-0.13, -0.42],
      [-0.9, -0.18],
    ],
    0.73,
    'graphite',
  );
  const cx = 0.8,
    cy = 0.14,
    r = 0.799;
  // Near half of the blade is exposed below a thick asymmetric cast guard.
  const teeth: Point[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      radius = i % 4 === 0 ? r : r * 0.922;
    teeth.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  k.joint('rotor', [.8, .14, .045]);
  k.plate(teeth, 0.097, 'steel', 0.045, 0.007);
  k.fixed();
  const cover: Point[] = [[cx - r - 0.05, cy - 0.04]];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI - (i * Math.PI) / 14;
    cover.push([cx + Math.cos(a) * 0.89, cy + Math.sin(a) * 0.89]);
  }
  cover.push([cx + 0.89, cy - 0.03], [cx + 0.47, cy + 0.016], [cx + 0.1, cy + 0.18], [cx - 0.44, cy + 0.056]);
  k.plate(cover, 0.41, 'olive', 0.04, 0.034);
  for (const s of [-1, 1]) {
    k.plate(
      [
        [-0.78, 0.23],
        [-0.55, 0.41],
        [0.65, 0.31],
        [0.93, 0.2],
        [0.85, -0.015],
        [-0.54, -0.18],
      ],
      0.085,
      'dark',
      s * 0.246,
    );
    k.stud(0.81, 0.14, 0.302, 0.089, 'silver');
  }
  k.rod([-0.94, 0.4, -0.19], [-0.83, 0.82, -0.25], 0.059, 'steel');
  k.rod([-0.83, 0.82, -0.25], [-0.1, 0.92, -0.25], 0.12, 'rubber');
  k.rod([-0.1, 0.92, -0.25], [0.18, 0.49, -0.12], 0.054, 'steel');
  k.stud(-1.32, 0.17, 0.377, 0.071, 'steel');
  k.mark('dead-letter', 0.73, 0.65, 0.284, 0.54, 0.2);
  k.joint('magazine'); k.block(-1.08, .16, -.43, .68, .42, .14, 'olive');
  k.hoop([-1.08, .16, -.51], .13, .026, 'steel'); k.fixed();
}

function romanCandle(k: Casting): void {
  k.shaft(-1.97, 2.08, 0.27, 0, 0.376, 'olive', 0.37, 20);
  k.bore(1.98, 2.28, 0.27, 0, 0.416, 0.305, 'dark');
  k.hoop([2.27, 0.27, 0], 0.367, 0.042, 'rubber', 'x', 24);
  k.joint('mechanism', [-1.96, .27, .32]);
  k.bore(-2.18, -1.96, 0.27, 0, 0.405, 0.313, 'rubber');
  k.hoop([-2.17, 0.27, 0], 0.359, 0.053, 'rubber', 'x', 20);
  k.fixed();
  for (const x of [-1.62, -0.12, 1.57]) {
    k.shaft(x, x + 0.073, 0.27, 0, 0.399, 'dark', 0.399, 16);
  }
  k.plate(
    [
      [-1.58, 0.033],
      [-0.27, 0.033],
      [-0.34, -0.19],
      [-0.76, -0.22],
      [-1.06, -0.13],
      [-1.53, -0.36],
      [-1.69, -0.25],
    ],
    0.65,
    'rubber',
  );
  grip(k, -0.46, -0.08, 0.7, 0.38, 'rubber');
  k.plate(
    [
      [-0.25, 0.64],
      [-0.18, 0.94],
      [-0.1, 0.97],
      [-0.06, 0.64],
    ],
    0.104,
    'steel',
  );
  k.block(0.26, 0.68, 0, 0.54, 0.11, 0.16, 'dark');
  // Flat woven sling droops behind the shoulder pad and pulls tight at either end.
  const sling: Point[] = [
    [-1.62, 0.02],
    [-1.46, -0.37],
    [-0.98, -0.61],
    [-0.31, -0.71],
    [0.45, -0.65],
    [1.0, -0.43],
    [1.57, 0.04],
    [1.55, -0.066],
    [1.03, -0.55],
    [0.47, -0.77],
    [-0.3, -0.84],
    [-1.01, -0.73],
    [-1.53, -0.48],
    [-1.7, -0.047],
  ];
  k.plate(sling, 0.082, 'canvas', -0.31, 0.012);
  k.block(-1.5, -0.39, -0.312, 0.14, 0.12, 0.097, 'steel', 0.009);
  for (const side of [-1, 1])
    for (const x of [-1.57, 1.61]) {
      k.block(x, 0.18, side * 0.36, 0.148, 0.17, 0.055, 'dark', 0.014);
      k.rod([x - 0.052, 0.18, side * 0.399], [x + 0.053, 0.18, side * 0.399], 0.026, 'steel', 0.026, 6);
    }
  k.plate(
    [
      [-0.25, 0.2],
      [0.1, 0.2],
      [0.19, 0.32],
      [0.15, 0.37],
      [-0.28, 0.37],
    ],
    0.055,
    'dark',
    0.376,
  );
  k.mark('roman-candle', 0.68, 0.29, 0.389, 0.72, 0.24);
  // Reload round stays concealed in the tube until the breech is opened.
  k.joint('magazine');
  k.shaft(-1.9, -.78, .27, 0, .23, 'olive'); k.shaft(-.78, -.45, .27, 0, .23, 'steel', .03);
  k.shaft(-1.94, -1.84, .27, 0, .25, 'steel'); k.fixed();
  // Compact optical tracker above the tube, readable from gameplay zoom.
  k.block(.42, .75, -.36, .75, .24, .27, 'dark');
  k.bore(.65, .85, .75, -.36, .12, .087, 'steel');
  k.block(-.01, .73, -.36, .08, .18, .21, 'steel');
}

function depthBell(k: Casting): void {
  k.plate(
    [
      [-0.81, -0.58],
      [-0.91, -0.39],
      [-0.91, 0.28],
      [-0.77, 0.51],
      [0.57, 0.51],
      [0.83, 0.24],
      [0.82, -0.37],
      [0.63, -0.59],
    ],
    0.98,
    'olive',
    0,
    0.079,
  );
  k.plate(
    [
      [-0.83, -0.54],
      [-0.79, -0.63],
      [0.67, -0.63],
      [0.8, -0.48],
    ],
    1.02,
    'rubber',
    0,
    0.029,
  );
  for (const x of [-0.62, 0.49]) {
    k.block(x, -0.04, 0, 0.12, 0.89, 1.05, 'dark', 0.031);
    k.block(x, 0.48, 0, 0.15, 0.13, 0.97, 'steel', 0.022);
  }
  k.plate(
    [
      [-0.62, 0.49],
      [-0.56, 0.65],
      [-0.32, 0.77],
      [0.3, 0.71],
      [0.51, 0.5],
      [0.36, 0.5],
      [0.24, 0.596],
      [-0.29, 0.626],
      [-0.43, 0.53],
    ],
    0.19,
    'canvas',
    -0.08,
    0.022,
  );
  k.joint('mechanism', [-.3, .51, .31]);
  k.block(-0.014, 0.51, 0.31, 0.58, 0.07, 0.14, 'rubber', 0.01);
  k.fixed();
  k.stud(-0.6, 0.27, 0.539, 0.04, 'steel');
  k.stud(0.48, 0.26, 0.539, 0.04, 'steel');
  for (const x of [-0.32, -0.08, 0.16]) k.block(x, -0.348, 0.493, 0.138, 0.034, 0.045, 'olive', 0.007);
  k.block(0.15, 0.52, -0.25, 0.3, 0.115, 0.2, 'graphite', 0.015);
  k.stud(-0.61, -0.32, 0.54, 0.039, 'steel');
  k.stud(0.48, -0.32, 0.54, 0.039, 'steel');
  k.mark('depth-charge', -0.052, -0.025, 0.513, 0.62, 0.37);
}

function eventide(k: Casting): void {
  grip(k, -0.74, -0.18, 0.92, 0.53, 'rubber');
  k.plate(
    [
      [-1.88, -0.13],
      [-1.81, 0.39],
      [-1.52, 0.5],
      [-0.89, 0.44],
      [-0.49, 0.59],
      [0.96, 0.58],
      [1.3, 0.36],
      [1.3, -0.16],
      [0.79, -0.39],
      [-0.52, -0.4],
      [-1.06, -0.18],
      [-1.64, -0.39],
    ],
    0.77,
    'graphite',
    0,
    0.065,
  );
  k.plate(
    [
      [-1.91, -0.37],
      [-1.86, 0.41],
      [-1.73, 0.43],
      [-1.7, -0.34],
    ],
    0.84,
    'rubber',
  );
  k.joint('mechanism');
  k.shaft(0.81, 1.59, 0.12, 0, 0.408, 'dark', 0.432, 12);
  k.bore(1.49, 1.83, 0.12, 0, 0.472, 0.31, 'steel');
  k.hoop([1.76, 0.12, 0], 0.432, 0.047, 'dark', 'x', 16);
  k.fixed();
  k.joint('magazine');
  for (let i = 0; i < 7; i++) k.block(-0.33 + i * 0.162, 0.105, 0, 0.056, 0.79, 0.875, 'dark', 0.015);
  k.fixed();
  for (const s of [-1, 1]) {
    k.rod([-0.27, -0.39, s * 0.24], [0.08, -0.73, s * 0.27], 0.052, 'steel');
    k.rod([0.08, -0.73, s * 0.27], [0.66, -0.73, s * 0.27], 0.069, 'rubber');
    k.rod([0.66, -0.73, s * 0.27], [0.94, -0.31, s * 0.23], 0.052, 'steel');
  }
  k.rod([.37, -.73, -.27], [.37, -.73, .27], .12, 'rubber');
  k.plate(
    [
      [-0.68, 0.53],
      [-0.49, 0.91],
      [0.34, 0.91],
      [0.6, 0.54],
      [0.44, 0.53],
      [0.27, 0.755],
      [-0.37, 0.755],
      [-0.49, 0.52],
    ],
    0.155,
    'dark',
    -0.23,
    0.032,
  );
  k.block(-1.11, 0.094, 0.399, 0.75, 0.38, 0.065, 'dark');
  k.mark('eventide', -1.12, 0.11, 0.438, 0.56, 0.215);
  for (let i = 0; i < 3; i++) k.block(0.91 + i * 0.099, 0.36, 0.396, 0.049, 0.063, 0.027, i === 0 ? 'ceramic' : 'ink', 0.007);
}
const designs: Record<WeaponId, (kit: Casting) => void> = {
  kingfisher,
  switchback,
  coachlight,
  relay,
  'dead-letter': deadLetter,
  'roman-candle': romanCandle,
  'depth-charge': depthBell,
  eventide,
};
/** Art-space contacts (+X forward). Scale belongs to the prop, never its gameplay tuning. */
const carry: Record<WeaponId, { scale: number; grip: V3; support: V3 | null; muzzle: V3; supportJoint?: string; reload?: V3; reloadJoint?: string }> = {
  kingfisher: { scale: .125, grip: [-.80, -.49, 0], support: [-.78, -.51, -.35], muzzle: [1.32, .311, 0],
    reload: [-.82, -.82, -.16], reloadJoint: 'arsenal-magazine' },
  switchback: { scale: .195, grip: [-.46, -.47, 0], support: [.96, -.08, 0], muzzle: [1.8, .23, 0],
    reload: [.57, -.65, -.17], reloadJoint: 'arsenal-magazine' },
  coachlight: { scale: .215, grip: [-1.02, -.14, 0], support: [1.02, -.08, 0], muzzle: [2.7, .25, 0], supportJoint: 'arsenal-mechanism',
    reload: [.10, .23, 0], reloadJoint: 'arsenal-mechanism' },
  relay: { scale: .24, grip: [-1.02, -.53, 0], support: [.18, -.47, 0], muzzle: [1.86, .23, 0],
    reload: [-.16, -.31, -.24], reloadJoint: 'arsenal-magazine' },
  'dead-letter': { scale: .245, grip: [-.96, -.47, 0], support: [-.47, .87, -.25], muzzle: [1.69, .14, .045],
    reload: [-1.08, .16, -.51], reloadJoint: 'arsenal-magazine' },
  'roman-candle': { scale: .265, grip: [-.49, -.40, 0], support: [.95, -.10, 0], muzzle: [2.32, .27, 0],
    reload: [-1.35, .045, 0], reloadJoint: 'arsenal-magazine' },
  'depth-charge': { scale: .22, grip: [-.03, .68, -.08], support: null, muzzle: [.83, 0, 0] },
  eventide: { scale: .25, grip: [-.72, -.64, 0], support: [.37, -.73, 0], muzzle: [1.83, .12, 0],
    reload: [.15, -.22, -.40], reloadJoint: 'arsenal-magazine' },
};
export function createWeaponModel(id: WeaponId): THREE.Group {
  const k = new Casting();
  designs[id](k);
  const group = k.finish(id), art = carry[id];
  group.userData.carryScale = art.scale;
  group.userData.weaponSockets = { grip: new THREE.Vector3(...art.grip),
    support: art.support ? new THREE.Vector3(...art.support) : null,
    muzzle: new THREE.Vector3(...art.muzzle), supportJoint: art.supportJoint,
    reload: art.reload ? new THREE.Vector3(...art.reload) : undefined, reloadJoint: art.reloadJoint };
  group.userData.muzzle = group.userData.weaponSockets.muzzle;
  return group;
}
/** Articulate the real rigid parts; the shared palette stays at the original draw-call count. */
export function poseArsenalWeapon(group: THREE.Group, pose: ArsenalWeaponPose): void {
  const rig = group.userData.arsenalRig as Map<string, THREE.Bone> | undefined;
  if (!rig || pose.weapon === 'unarmed' || group.name !== pose.weapon) return;
  for (const bone of rig.values()) {
    bone.position.copy(bone.userData.rest as THREE.Vector3);
    bone.rotation.set(0, 0, 0); bone.scale.setScalar(1);
  }
  const mechanism = rig.get('mechanism'), magazine = rig.get('magazine'), shell = rig.get('shell');
  if (shell) shell.scale.setScalar(pose.shell > 0 ? 1 : 0);
  if (magazine) { magazine.position.y -= pose.magazine * .80; magazine.rotation.z = pose.magazine * -.12; }
  if (pose.weapon === 'kingfisher' || pose.weapon === 'switchback') {
    if (mechanism) mechanism.position.x -= Math.max(pose.cycle, pose.chamber) * (pose.weapon === 'kingfisher' ? .27 : .23);
  } else if (pose.weapon === 'coachlight') {
    if (mechanism) mechanism.rotation.z = -pose.open * .48;
    if (shell) {
      shell.position.set(-(1 - pose.shell) * .63, -.12 * pose.open, 0);
      shell.rotation.z = -pose.open * .48;
    }
  } else if (pose.weapon === 'relay') {
    for (const [name, side] of [['coil-left', -1], ['coil-right', 1]] as const) {
      const coil = rig.get(name); if (!coil) continue;
      coil.position.z += side * (pose.cycle * .085 + pose.open * .065);
      coil.position.x -= pose.cycle * .10;
    }
  } else if (pose.weapon === 'dead-letter') {
    const rotor = rig.get('rotor'); if (rotor) rotor.rotation.z = -pose.spin;
    if (magazine) { magazine.position.set(-pose.magazine * .16, 0, -pose.magazine * .65); magazine.rotation.set(0, pose.magazine * .2, 0); }
  } else if (pose.weapon === 'roman-candle') {
    if (mechanism) mechanism.rotation.y = -pose.open * 1.15;
    if (magazine) { magazine.position.set(-pose.magazine * 1.45, -pose.magazine * .11, 0); magazine.rotation.set(0, 0, pose.magazine * .07); }
  } else if (pose.weapon === 'depth-charge') {
    if (mechanism) mechanism.rotation.z = -.55 * Math.max(pose.cycle, pose.chamber);
  } else if (pose.weapon === 'eventide') {
    if (mechanism) { mechanism.position.x -= pose.cycle * .19; mechanism.rotation.x = pose.cycle * .14; }
    if (magazine) { magazine.position.y -= pose.magazine * .30; magazine.rotation.z = pose.magazine * -.18; }
  }
}
const disposedWeapons = new WeakSet<THREE.Group>();
export function disposeWeaponModel(group: THREE.Group): void {
  if (disposedWeapons.has(group)) return;
  disposedWeapons.add(group);
  const skeletons = new Set<THREE.Skeleton>();
  const materials = new Set<THREE.MeshStandardMaterial>();
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      if (o instanceof THREE.SkinnedMesh) skeletons.add(o.skeleton);
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) materials.add(material);
    }
  });
  skeletons.forEach(skeleton => skeleton.dispose());
  materials.forEach((m) => {
    m.map?.dispose();
    m.dispose();
  });
  group.removeFromParent();
}
