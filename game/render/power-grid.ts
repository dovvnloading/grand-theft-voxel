import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameState, Vec2 } from '../core/types';
import { POWER_GRID_OBSTACLES, POWER_NODES, gridNodeView } from '../power-grid';

type Part = readonly [color: number, x: number, y: number, z: number, width: number, height: number, depth: number, yaw?: number];
interface Station {
  id: typeof POWER_NODES[number]['id'];
  root: THREE.Group;
  lamps: THREE.InstancedMesh;
  marker: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  damage: THREE.Mesh;
  tools: THREE.Mesh;
  signature: string;
}
const INK = 0x25384c, ENAMEL = 0x4c647e, EDGE = 0x96a1aa, BONE = 0xe2ded5;
const SERVICE = 0xe6a08c, COPPER = 0xb97f69, SOOT = 0x28313d;
const ONLINE = 0x8fb8ea, FAULT = 0xeb7f85;

function solidGeometry(parts: readonly Part[]): THREE.BufferGeometry {
  const pieces = parts.map(([hex, x, y, z, width, height, depth, yaw = 0]) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    if (yaw) geometry.rotateY(yaw);
    geometry.translate(x, y, z);
    const color = new THREE.Color(hex), colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let index = 0; index < geometry.attributes.position.count; index++) color.toArray(colors, index * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const geometry = mergeGeometries(pieces, false)!;
  pieces.forEach(piece => piece.dispose());
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}

/** A shared, deliberately authored utility object: radiator fins, ceramic
 * stacks, copper buses and a weather hood give it a silhouette at street zoom. */
function cabinetGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    [0x747b82, 0, .12, 0, 3.6, .24, 2.4], [0x363d47, 0, .255, 0, 3.38, .03, 2.18],
    [ENAMEL, -.64, 1.04, -.13, 1.74, 1.46, 1.13], [EDGE, -.64, 1.81, -.13, 1.86, .10, 1.23],
    [INK, -.64, .42, -.13, 1.92, .17, 1.26], [BONE, -.64, 1.36, .452, 1.52, .12, .035],
    [ENAMEL, 1.05, 1.16, .08, .92, 1.78, .86], [EDGE, 1.05, 2.08, .08, 1.1, .13, 1.06],
    [SOOT, 1.05, 1.29, .524, .74, 1.34, .035], [INK, 1.05, 1.30, .548, .65, 1.23, .025],
    [EDGE, .69, 1.19, .556, .045, .66, .055], [BONE, 1.27, 1.1, .576, .12, .06, .05],
    [SERVICE, 1.05, 1.87, .575, .63, .12, .03],
    [SOOT, -.04, .35, .54, .18, .14, .7], [COPPER, -.04, .34, .51, .065, .07, .69],
    [SOOT, -.04, .54, .82, .16, .52, .15], [COPPER, -.04, .53, .84, .065, .5, .075],
    [INK, -1.65, 1.4, -.9, .09, 2.35, .09], [INK, 1.65, 1.4, -.9, .09, 2.35, .09],
    [EDGE, 0, 2.52, -.9, 3.38, .09, .09],
    [INK, 0, 2.66, -.86, 3.2, .51, .08], [SERVICE, 0, 2.38, -.85, 3.25, .065, .09],
    [INK, -1.54, .65, .97, .13, .85, .13], [INK, 1.54, .65, .97, .13, .85, .13],
    [SERVICE, -1.54, .85, .97, .145, .12, .145], [SERVICE, 1.54, .85, .97, .145, .12, .145],
  ];
  // Fins sit inside the shared collision footprint, rather than narrowing the sidewalk.
  for (let i = 0; i < 9; i++) {
    const x = -1.39 + i * .186;
    parts.push([i % 2 ? 0x3d526b : 0x70859b, x, 1.02, -.79, .07, 1.08, .29]);
    parts.push([i % 2 ? 0x3d526b : 0x70859b, x, .91, .55, .065, .72, .2]);
  }
  for (const x of [-1.18, -.64, -.1]) {
    parts.push([COPPER, x, 2.08, -.18, .07, .53, .07]);
    for (let ring = 0; ring < 3; ring++) parts.push([BONE, x, 1.93 + ring * .13, -.18, .23 - ring * .03, .055, .23 - ring * .03]);
    parts.push([EDGE, x, 2.32, -.18, .1, .08, .1]);
  }
  parts.push([COPPER, -.64, 2.35, -.18, 1.18, .065, .065]);
  for (const x of [-1.25, -.75, -.25, .25, .75, 1.25]) parts.push([SERVICE, x, .272, .97, .3, .018, .21, -.55]);
  for (const x of [-1.46, 1.46]) for (const z of [-1.0, 1.0]) parts.push([EDGE, x, .275, z, .075, .035, .075]);
  return solidGeometry(parts);
}

/** All six nameplates share one small atlas; nothing fetches external assets. */
function nameplates(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1024;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#25384c'; context.fillRect(0, 0, 1024, 1024);
  POWER_NODES.forEach((node, index) => {
    const y = index * 160;
    context.fillStyle = '#e6a08c'; context.fillRect(0, y, 1024, 9);
    context.font = '700 31px sans-serif'; context.fillStyle = '#e2ded5';
    context.fillText('VESPER POWER & LIGHT  /  LIFELINE', 29, y + 49, 966);
    context.font = '800 58px sans-serif'; context.fillStyle = '#f2eee7';
    const district = node.name.replace(/\s*(substation|feeder|station|exchange)$/i, '').toUpperCase();
    context.fillText(district, 29, y + 115, 828);
    context.fillStyle = '#e6a08c'; context.font = '800 70px monospace';
    context.fillText(String(index + 1).padStart(2, '0'), 883, y + 116);
    context.fillStyle = '#70859b'; context.fillRect(29, y + 141, 968, 3);
  });
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4; texture.name = 'Lifeline six-circuit enamel nameplates'; return texture;
}

const markerMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { tint: { value: new THREE.Color(SERVICE) }, progress: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vUv; uniform vec3 tint; uniform float progress;
    void main(){
      vec2 p=(vUv-.5)*2.; float radius=length(p);
      float outer=smoothstep(.86,.89,radius)*(1.-smoothstep(.95,.98,radius));
      float angle=fract(atan(p.x,p.y)/6.2831853+1.);
      float ticks=step(.16,fract(angle*24.));
      float arc=progress>.001?mix(.17,1.,step(angle,progress)):.48;
      float alpha=outer*ticks*arc;
      if(alpha<.01)discard;gl_FragColor=vec4(tint,alpha);
    }`,
});

/** Six fixed service points. Their meters read simulation state and their coral
 * battery lamps remain visible after the circuit they control has gone dark. */
export class PowerGridSet {
  private readonly root = new THREE.Group();
  private readonly stations: Station[] = [];
  private readonly cabinet = cabinetGeometry();
  private readonly damagedHardware = solidGeometry([
    [0x232a33, -.67, 1.12, .685, 1.24, .35, .05], [0x3a3938, -.48, 1.42, .49, .87, .22, .06],
    [0x354459, -.89, .325, .92, .57, .09, .37, .3], [0x8f969c, -.38, .305, 1.04, .16, .045, .12, -.8],
    [0x8b949f, -.19, .306, .94, .095, .04, .14, .3], [0x4a4140, -.9, .315, .62, .12, .06, .4, -.6],
  ]);
  private readonly repairTools = solidGeometry([
    [0x725948, 0, .15, 0, .67, .11, .45], [0xb8b6b0, 0, .22, 0, .61, .055, .4],
    [INK, 0, .32, -.22, .67, .38, .06], [SERVICE, 0, .45, -.257, .42, .06, .025],
    [EDGE, -.2, .258, 0, .055, .025, .25], [EDGE, 0, .258, 0, .055, .025, .22],
    [COPPER, .19, .261, .02, .11, .025, .11], [INK, -.2, .259, .1, .07, .03, .09],
  ]);
  private readonly structure = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76, metalness: .27 });
  private readonly atlas = nameplates();
  private readonly signMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, roughness: .82, metalness: .08,
    emissive: 0xffffff, emissiveMap: this.atlas, emissiveIntensity: .09 });
  private readonly cube = new THREE.BoxGeometry(1, 1, 1);
  private readonly lampMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  private readonly markerGeometry = new THREE.PlaneGeometry(2.35, 2.35);
  private readonly color = new THREE.Color();
  private disposed = false;

  constructor(scene: THREE.Scene, applyLighting: (root: THREE.Object3D) => void) {
    this.root.name = 'Lifeline district power substations'; scene.add(this.root);
    const dummy = new THREE.Object3D();
    POWER_NODES.forEach((node, index) => {
      const root = new THREE.Group(); root.name = `lifeline:${node.id}`; root.position.set(node.x, 0, node.z);
      // The nameplate is the highest fixed member. Fit the entire assembly to
      // its authoritative solid instead of letting decorative hardware exceed it.
      root.scale.y = POWER_GRID_OBSTACLES[index].height / this.cabinet.boundingBox!.max.y;
      const mesh = new THREE.Mesh(this.cabinet, this.structure); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
      const signGeometry = new THREE.PlaneGeometry(3.08, .48);
      const uv = signGeometry.attributes.uv as THREE.BufferAttribute;
      for (let corner = 0; corner < uv.count; corner++) uv.setY(corner, 1 - (index * 160 + (1 - uv.getY(corner)) * 160) / 1024);
      const sign = new THREE.Mesh(signGeometry, this.signMaterial); sign.position.set(0, 2.66, -.811); root.add(sign);
      const lamps = new THREE.InstancedMesh(this.cube, this.lampMaterial, 11); lamps.name = 'battery-backed circuit annunciator';
      const positions = [
        [ .84, 1.61, .577, .11, .11, .055 ], [ 1.05, 1.61, .577, .11, .11, .055 ], [ 1.26, 1.61, .577, .11, .11, .055 ],
        ...Array.from({ length: 6 }, (_, row) => [ .83 + row * .088, 1.38, .578, .065, .10, .055 ]),
        [ -.0, 2.39, -.793, 1.26, .043, .04 ], [ 1.05, 2.19, .08, .18, .11, .18 ],
      ];
      positions.forEach(([x, y, z, w, h, d], lamp) => {
        dummy.position.set(x, y, z); dummy.scale.set(w, h, d); dummy.updateMatrix(); lamps.setMatrixAt(lamp, dummy.matrix);
        lamps.setColorAt(lamp, this.color.setHex(0x253449));
      });
      lamps.instanceMatrix.needsUpdate = true; root.add(lamps);
      const damage = new THREE.Mesh(this.damagedHardware, this.structure); damage.visible = false; root.add(damage);
      const tools = new THREE.Mesh(this.repairTools, this.structure); tools.visible = false;
      tools.position.set(node.console.x + .88, 0, node.console.z); tools.castShadow = tools.receiveShadow = true;
      this.root.add(tools);
      this.root.add(root);
      const marker = new THREE.Mesh(this.markerGeometry, markerMaterial()); marker.name = `lifeline-service:${node.id}`;
      marker.rotation.x = -Math.PI / 2; marker.position.set(node.console.x, .17, node.console.z); marker.renderOrder = 2;
      this.root.add(marker);
      this.stations.push({ id: node.id, root, lamps, marker, damage, tools, signature: '' });
    });
    applyLighting(this.root);
  }

  update(state: GameState, focus: Vec2, hidden: boolean, reducedMotion: boolean, reducedFlashes: boolean): void {
    this.root.visible = !hidden;
    if (hidden) return;
    for (const station of this.stations) {
      const distance = Math.hypot(station.root.position.x - focus.x, station.root.position.z - focus.z);
      station.root.visible = distance < 190;
      station.marker.visible = distance < 62;
      station.tools.visible = false;
      if (!station.root.visible) continue;
      const view = gridNodeView(state, station.id);
      const power = view.supply, heat = Math.min(6, Math.ceil(view.heat * 6));
      const damaged = view.integrity < .99;
      station.damage.visible = view.integrity < .8;
      station.tools.visible = distance < 80 && view.repairProgress > 0 && view.repairProgress < 1;
      const warning = power < .8 || view.heat > .35 || damaged;
      const phase = !reducedMotion && !reducedFlashes && view.heat > .65 ? Math.floor(state.time * 1.25) % 2 : 0;
      const signature = `${power}:${heat}:${damaged}:${view.mode}:${phase}`;
      if (signature !== station.signature) {
        station.signature = signature;
        const colors = [power >= .8 ? ONLINE : 0x253449, power > .1 && power < .8 ? SERVICE : 0x433337,
          power < .1 ? FAULT : 0x432b34,
          ...Array.from({ length: 6 }, (_, index) => index < heat ? index >= 4 ? FAULT : SERVICE : 0x253449),
          SERVICE, warning ? phase ? 0x76514e : SERVICE : ONLINE];
        colors.forEach((hex, index) => station.lamps.setColorAt(index, this.color.setHex(hex)));
        station.lamps.instanceColor!.needsUpdate = true;
      }
      station.marker.material.uniforms.tint.value.setHex(power < .1 ? FAULT : warning ? SERVICE : ONLINE);
      station.marker.material.uniforms.progress.value = view.repairProgress ?? 0;
    }
  }

  dispose(): void {
    if (this.disposed) return; this.disposed = true; this.root.removeFromParent();
    this.cabinet.dispose(); this.damagedHardware.dispose(); this.repairTools.dispose(); this.structure.dispose(); this.atlas.dispose(); this.signMaterial.dispose();
    this.cube.dispose(); this.lampMaterial.dispose(); this.markerGeometry.dispose();
    for (const station of this.stations) {
      station.lamps.dispose(); station.marker.material.dispose();
      station.root.traverse(object => {
        if (object instanceof THREE.Mesh && object.geometry !== this.cabinet && object.geometry !== this.cube
          && object.geometry !== this.damagedHardware) object.geometry.dispose();
      });
    }
    this.root.clear(); this.stations.length = 0;
  }
}
