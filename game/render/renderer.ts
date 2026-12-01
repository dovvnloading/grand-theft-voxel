import { TEST_CAR, TEST_DONE, SHOP_RETURN, RELAY } from '../siren-test';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCity } from './city';
import { createStreetLife } from './street-life';
import { createActivityMarkers } from './activity-markers';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle } from './models';
import { ViolenceEffects, type BloodIntensity } from './violence-effects';
import { frameCamera, groundViewBounds } from './camera';
import { WORLD } from '../world';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import { resolveVehicleModel } from '../vehicle-catalog';
import { WEAPONS, weaponDefinition } from '../weapon-catalog';
import { isDetailedWeapon, WeaponPresentation } from './weapon-presentation';
import type { GameState, GameInput, GameEvent, NpcState, Vec2 } from '../core/types';
import { activePosition, objectiveFor } from '../core/simulation';

interface Pose { x: number; z: number; heading: number }
interface Particle { position: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; size: number; color: THREE.Color }
interface EncounterView {
  group: THREE.Group; body: THREE.Group; status: THREE.Group;
  health: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  awareness: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  warning: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  indicator: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  labelTexture: THREE.CanvasTexture; gait: number;
}
const CONE_SEGMENTS = 26;
const damp = (a: number, b: number, rate: number, dt: number) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-rate * dt));
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Match the simulation's opaque footprint rule so awareness never paints through cover. */
function sightDistance(x: number, z: number, dx: number, dz: number, limit: number, state: GameState): number {
  let closest = limit;
  for (const obstacle of WORLD.obstacles) {
    if (obstacle.height < 1.6) continue;
    let near = 0, far = closest;
    const minX = obstacle.x - obstacle.width / 2, maxX = obstacle.x + obstacle.width / 2;
    const minZ = obstacle.z - obstacle.depth / 2, maxZ = obstacle.z + obstacle.depth / 2;
    if (Math.abs(dx) < .000001) { if (x < minX || x > maxX) continue; }
    else {
      const a = (minX - x) / dx, b = (maxX - x) / dx;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (near > far) continue;
    if (Math.abs(dz) < .000001) { if (z < minZ || z > maxZ) continue; }
    else {
      const a = (minZ - z) / dz, b = (maxZ - z) / dz;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (near <= far && far >= 0) closest = Math.max(0, near - .08);
  }
  for (const hazard of state.combat.hazards) {
    if (hazard.kind !== 'smoke' || hazard.remaining <= 0) continue;
    const ox = hazard.x - x, oz = hazard.z - z, projection = ox * dx + oz * dz;
    const discriminant = hazard.radius * hazard.radius - (ox * ox + oz * oz - projection * projection);
    if (discriminant < 0 || projection + Math.sqrt(discriminant) < 0) continue;
    closest = Math.min(closest, Math.max(0, projection - Math.sqrt(discriminant)));
  }
  return closest;
}

export class GameRenderer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera();
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly canvas: HTMLCanvasElement;
  reducedMotion = false;
  reducedFlashes = false;
  bloodIntensity: BloodIntensity = 'full';
  quality: 'high' | 'low' = 'high';
  zoom = 1;
  private city: ReturnType<typeof createCity>;
  private actors = new Map<string, THREE.Group>();
  private previous = new Map<string, Pose>();
  private player = createCharacterMesh();
  private playerStride = 0;
  private playerGait = 0;
  private weaponPresentation = new WeaponPresentation();
  private focus = new THREE.Vector3(-8, 0, 20);
  private desiredFocus = new THREE.Vector3();
  private projected = new THREE.Vector3();
  private groundRay = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private groundHit = new THREE.Vector3();
  private cameraHeight = 145;
  private cameraDepth = 72;
  private viewHeight = 156;
  private sun = new THREE.DirectionalLight(0xffdcb4, 2.4);
  private bloom: UnrealBloomPass;
  private grading: ShaderPass;
  private rain: THREE.LineSegments;
  private rainData: Float32Array;
  private rainCount = 900;
  private beacon = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private playerRing: THREE.Mesh;
  private aimArrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private strikeArc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private headlights: THREE.SpotLight[] = [];
  private lightTargets: THREE.Object3D[] = [];
  private particlePool: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private violenceEffects: ViolenceEffects;
  private matrix = new THREE.Object3D();
  private streetLife: ReturnType<typeof createStreetLife>;
  private activityMarkers: ReturnType<typeof createActivityMarkers>;
  private storyContacts = new Map<keyof typeof CAMPAIGN_CONTACTS, THREE.Group>();
  private encounterActors = new Map<string, EncounterView>();
  private chapterContacts = new Map<'inez' | 'mercer' | 'yardCrew', THREE.Group>();
  private previousCampaignStage: string | null = null;
  holdYardVisitor = false;
  private strangerDepartureAt: number | null = null;
  private shake = 0;
  private time = 0;
  private resizeObserver: ResizeObserver;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Live overhead view of Vesper Bay');
    this.canvas.setAttribute('role', 'img');
    this.container.append(this.canvas);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.scene.background = new THREE.Color(0x102427);
    this.scene.fog = new THREE.Fog(0x173033, 220, 510);
    this.scene.add(new THREE.HemisphereLight(0xc4e2db, 0x29363a, 2.0));
    this.sun.position.set(-50, 100, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 240 });
    this.sun.shadow.bias = -.0005;
    this.sun.shadow.normalBias = .3;
    this.scene.add(this.sun, this.sun.target);
    const cool = new THREE.DirectionalLight(0x79bac9, .7);
    cool.position.set(90, 45, -70);
    this.scene.add(cool);
    this.city = createCity(this.scene);
    this.violenceEffects = new ViolenceEffects(this.scene, WORLD);
    this.scene.add(this.player);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .3, .5, 1.1);
    this.composer.addPass(this.bloom);
    this.grading = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: .018 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform float grain; varying vec2 vUv;
        void main(){ vec4 col=texture2D(tDiffuse,vUv); vec2 p=vUv-.5;
        float vignette=1.0-.36*dot(p*1.15,p*1.15);
        float n=fract(sin(dot(vUv+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5;
        col.rgb*=vignette; col.rgb+=n*grain; gl_FragColor=col; }`,
    });
    this.composer.addPass(this.grading);
    this.composer.addPass(new OutputPass());

    this.rainData = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - .5) * 220, y = Math.random() * 70, z = (Math.random() - .5) * 220;
      this.rainData.set([x, y, z, x - .5, y + 2.4, z + .25], i * 6);
    }
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(this.rainData, 3));
    this.rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: 0xb5d4cf, transparent: true, opacity: .16, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(3.35, 3.5, 48), new THREE.MeshBasicMaterial({ color: 0xf7c577, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.y = .2;
    this.beacon.add(this.beaconRing);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(2.9, 3, 4), new THREE.MeshBasicMaterial({ color: 0xf6bd6a, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false }));
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.rotation.z = Math.PI / 4;
    innerRing.position.y = .21;
    this.beacon.add(innerRing);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2, 12, 16, 1, true), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec2 vUv; void main(){gl_FragColor=vec4(1.0,.61,.23,(1.0-vUv.y)*.12);}',
    }));
    beam.position.y = 6;
    this.beacon.add(beam);
    this.scene.add(this.beacon);
    this.playerRing = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.36, 32), new THREE.MeshBasicMaterial({ color: 0xe4ebd7, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    this.playerRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerRing);
    const arrowGeometry = new THREE.BufferGeometry();
    arrowGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-.34, 0, .22, .34, 0, .22, 0, 0, -.5], 3));
    this.aimArrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: 0xf4dc9a, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
    this.strikeArc = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.15, 24, 1, Math.PI / 2 - .85, 1.7), new THREE.MeshBasicMaterial({ color: 0xffd187, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    this.strikeArc.rotation.x = -Math.PI / 2;
    this.scene.add(this.aimArrow, this.strikeArc);
    for (let i = 0; i < 2; i++) {
      const light = new THREE.SpotLight(0xffecc1, 28, 28, .45, .75, 1.3);
      const target = new THREE.Object3D();
      this.scene.add(light, target);
      light.target = target;
      this.headlights.push(light); this.lightTargets.push(target);
    }
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .65 }), 180);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.streetLife = createStreetLife(this.scene);
    this.activityMarkers = createActivityMarkers(this.scene);
    this.createStoryContacts();
    this.createChapterContacts();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  private createStoryContacts(): void {
    for (const id of Object.keys(CAMPAIGN_CONTACTS) as (keyof typeof CAMPAIGN_CONTACTS)[]) {
      const contact = CAMPAIGN_CONTACTS[id], mesh = createCharacterMesh(contact.color);
      mesh.name = `story-contact-${id}`;
      mesh.position.set(contact.x, 0, contact.z); mesh.rotation.y = -contact.heading;
      const detail = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
        const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .9 }));
        part.position.set(x, y, z); part.castShadow = true; part.receiveShadow = true; mesh.add(part);
      };
      if (id === 'tess') {
        detail(0xc3b98b, -.36, 1.06, -.21, .24, .55, .08);
        detail(0x657e79, .61, .66, .05, .38, .46, .5);
      } else if (id === 'stranger') {
        detail(0x263139, 0, .92, .03, .72, .95, .47);
        detail(0x243039, 0, 2.02, -.03, .65, .1, .59);
        detail(0x243039, 0, 2.13, .01, .45, .2, .43);
        detail(0x4b3a2e, .62, .61, .03, .24, .46, .62);
      } else if (id === 'lou' || id === 'louSafe') {
        detail(0xe7b94e, 0, 2.01, -.02, .59, .12, .6);
        detail(0xd2a540, 0, 2.12, 0, .45, .2, .43);
        detail(0xd3d3a9, 0, 1.23, -.22, .67, .09, .06);
      } else if (id === 'vince') {
        detail(0x486f82, 0, 2.01, -.1, .49, .16, .62);
        detail(0xd3c7a0, -.57, 1, -.2, .22, .27, .22);
      } else if (id === 'runner') {
        detail(0x705541, -.39, 1.13, -.34, .45, .58, .08);
        detail(0xd0c5a3, -.39, 1.16, -.39, .37, .45, .025);
      } else if (id === 'receiver') detail(0xd19a51, 0, 1.15, -.23, .69, .57, .06);
      mesh.visible = false; this.scene.add(mesh); this.storyContacts.set(id, mesh);
    }
  }

  private updateStoryContacts(state: GameState): void {
    const campaign = state.campaign, stage = campaign.stage;
    if (stage !== this.previousCampaignStage) {
      if (stage === 'm02_offer' && this.previousCampaignStage === 'm01_return') this.strangerDepartureAt = this.time;
      if (!state.mission.completed || stage === 'm01_offer' || stage === 'm01_collect' || stage === 'm01_return') this.strangerDepartureAt = null;
      this.previousCampaignStage = stage;
    }
    if (this.holdYardVisitor && this.strangerDepartureAt !== null) this.strangerDepartureAt = this.time;
    const departureElapsed = this.strangerDepartureAt === null ? null : this.time - this.strangerDepartureAt;
    const visible: Record<keyof typeof CAMPAIGN_CONTACTS, boolean> = {
      tess: campaign.testGate < 0 || campaign.testBest > 0 || campaign.testGate === TEST_DONE || (campaign.testGate === SHOP_RETURN && Math.hypot(state.player.x - RELAY.x,state.player.z - RELAY.z) < 6) || (campaign.testGate === 0 && state.player.vehicleId !== TEST_CAR),
      customer: stage === 'm01_collect' || stage === 'm01_return',
      runner: campaign.m01Complete,
      vince: stage === 'm02_offer' || stage === 'm02_collect' || stage === 'm02_drive',
      lou: campaign.pressureTriggered && !campaign.m02Complete && !campaign.partnerRescued,
      stranger: stage === 'm01_return' || (departureElapsed !== null && departureElapsed < 140),
      receiver: ['m02_drive', 'm02_choice', 'm02_assist', 'm02_deliver', 'complete'].includes(stage),
      louSafe: campaign.m02Complete,
    };
    for (const [id, mesh] of this.storyContacts) {
      const contact = CAMPAIGN_CONTACTS[id];
      mesh.visible = state.mission.completed && visible[id];
      if (!mesh.visible) continue;
      mesh.position.set(contact.x, 0, contact.z); mesh.rotation.y = -contact.heading;
      if (id === 'tess' && campaign.testGate === SHOP_RETURN) {
        mesh.position.set(RELAY.x + 2.6,0,RELAY.z - .8); mesh.rotation.y = Math.PI;
      }
      let walking = false;
      // Hold the yard exchange, then walk through its actual west entrance.
      // This is presentation only; the simulation owns every story outcome.
      if (id === 'stranger' && departureElapsed !== null && departureElapsed > .15) {
        const route = [{ x: -55, z: 33 }, { x: -64, z: 33 }, { x: -64, z: 44 }, { x: -89, z: 44 }, { x: -89, z: -82 }];
        let remaining = (departureElapsed - .15) * 1.5;
        for (let i = 1; i < route.length; i++) {
          const from = route[i - 1], to = route[i], length = Math.hypot(to.x - from.x, to.z - from.z);
          const progress = Math.min(1, remaining / length);
          mesh.position.set(from.x + (to.x - from.x) * progress, 0, from.z + (to.z - from.z) * progress);
          mesh.rotation.y = -Math.atan2(to.x - from.x, -(to.z - from.z));
          if (remaining <= length) { walking = true; break; }
          remaining -= length;
        }
      }
      // The renderer's clock is frozen while paused, including this idle pose.
      if (!walking && !this.reducedMotion) mesh.rotation.y += Math.sin(this.time * .6 + contact.x) * .035;
      poseCharacter(mesh, this.time * 7, walking ? .65 : 0);
    }
  }

  private createChapterContacts(): void {
    for (const [id, color, variant, x, z, heading] of [
      ['inez', 0x604b60, 'civilian', 35, 40.8, Math.PI],
      ['mercer', 0xd8d4be, 'civilian', 55, 40.8, Math.PI],
      ['yardCrew', 0x5e807b, 'worker', -27, 34, -Math.PI / 2],
    ] as const) {
      const mesh = createCharacterMesh(color, variant); mesh.name = `chapter-contact-${id}`;
      mesh.position.set(x, 0, z); mesh.rotation.y = -heading;
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(id === 'inez' ? .74 : .62, id === 'inez' ? .9 : .76, .08), new THREE.MeshStandardMaterial({ color: id === 'inez' ? 0x493b50 : 0xc1b897, roughness: .94 }));
      cloth.position.set(0, .95, -.25); mesh.add(cloth);
      mesh.visible = false; this.scene.add(mesh); this.chapterContacts.set(id, mesh);
    }
  }

  private createEncounterActor(actor: NpcState): EncounterView {
    const group = new THREE.Group(); group.name = actor.id;
    const body = createCharacterMesh(actor.role === 'guard' ? 0x506270 : 0x70887e, actor.role);
    group.add(body);
    const color = actor.role === 'guard' ? 0xe7b864 : 0x8be5d6;
    const groundMaterial = (opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.03, 1.18, actor.role === 'worker' ? 4 : 32), groundMaterial(.8));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .27; group.add(ring);
    const warning = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.2, 28, 1, Math.PI / 2 - 1.1, 2.2), groundMaterial(.9));
    warning.material.color.setHex(0xf06b50); warning.rotation.x = -Math.PI / 2; warning.position.y = .29; group.add(warning);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONE_SEGMENTS + 2) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const indices: number[] = [];
    for (let i = 0; i < CONE_SEGMENTS; i++) indices.push(0, i + 1, i + 2);
    geometry.setIndex(indices); geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), M03_ENCOUNTER.guardSightRange);
    const cone = new THREE.Mesh(geometry, groundMaterial(.08)); cone.position.y = .25; group.add(cone);
    const status = new THREE.Group(); status.position.y = 3.2; group.add(status);
    const overlay = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95, depthTest: false, depthWrite: false });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .22), overlay(0x182e33)); backdrop.renderOrder = 9;
    const health = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .13), overlay(actor.role === 'guard' ? 0xe8b077 : 0x8be5d6)); health.renderOrder = 10; health.position.z = .01;
    const awareness = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .09), overlay(0xffd781)); awareness.position.set(0, -.22, .01); awareness.renderOrder = 10;
    const labelCanvas = document.createElement('canvas'); labelCanvas.width = 256; labelCanvas.height = 48;
    const ctx = labelCanvas.getContext('2d')!; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = actor.role === 'guard' ? '#f1cc91' : '#b9fff0';
    ctx.fillText(actor.role === 'guard' ? 'CROWN' : 'KIAN', 128, 24);
    const labelTexture = new THREE.CanvasTexture(labelCanvas); labelTexture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(3.1, .58), new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthTest: false, depthWrite: false }));
    label.position.y = .44; label.renderOrder = 10;
    const indicatorGeometry = new THREE.BufferGeometry(); indicatorGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, .35, 0, -.29, -.22, 0, .29, -.22, 0], 3));
    const indicator = new THREE.Mesh(indicatorGeometry, overlay(color)); indicator.material.side = THREE.DoubleSide; indicator.position.y = 1.05; indicator.renderOrder = 10;
    status.add(backdrop, health, awareness, label, indicator); this.scene.add(group);
    return { group, body, status, health, awareness, cone, ring, warning, indicator, labelTexture, gait: 0 };
  }

  private updateEncounterActors(state: GameState, dt: number, alpha: number, titleMode: boolean): void {
    const ids = new Set<string>();
    for (const actor of state.peds) {
      ids.add(actor.id);
      let view = this.encounterActors.get(actor.id);
      if (!view) { view = this.createEncounterActor(actor); this.encounterActors.set(actor.id, view); }
      const riding = actor.mode === 'riding', guard = actor.role === 'guard';
      const vehicle = riding ? this.actors.get(actor.vehicleId ?? '') : undefined;
      const previous = actor.previous;
      const x = vehicle?.position.x ?? THREE.MathUtils.lerp(previous.x, actor.x, alpha);
      const z = vehicle?.position.z ?? THREE.MathUtils.lerp(previous.z, actor.z, alpha);
      const heading = angleLerp(previous.heading, actor.heading, alpha);
      view.group.position.set(x, 0, z); view.group.visible = !titleMode;
      view.body.visible = !riding; view.body.rotation.y = -heading;
      view.gait += dt * (actor.moving ? actor.mode === 'chase' || actor.mode === 'following' ? 13 : 7 : 0);
      poseCharacter(view.body, view.gait, actor.moving ? 1 : 0, actor.mode === 'chase');
      poseCharacterAction(view.body, { windup: actor.mode === 'windup' ? actor.actionTimer / .6 : 0, stunned: actor.mode === 'stunned' || actor.stunTimer > 0, downed: actor.mode === 'downed', retreating: actor.mode === 'retreat', strike: actor.mode === 'chase' && actor.attackCooldown > .72 ? (actor.attackCooldown - .72) / .18 : 0 });
      view.status.quaternion.copy(this.camera.quaternion); view.status.position.y = riding ? 3.7 : 3.2;
      const health = THREE.MathUtils.clamp(actor.health / (guard ? 60 : 100), 0, 1);
      view.health.scale.x = Math.max(.001, health); view.health.position.x = -1.2 + health * 1.2;
      view.health.material.color.setHex(health < .3 ? 0xff7860 : guard ? 0xe8b077 : 0x8be5d6);
      const downed = actor.mode === 'downed';
      view.status.visible = !downed;
      view.awareness.visible = guard && actor.mode !== 'retreat' && !downed;
      view.awareness.scale.x = Math.max(.001, actor.awareness); view.awareness.position.x = -1.2 + actor.awareness * 1.2;
      const alert = actor.mode === 'chase' || actor.mode === 'windup';
      view.indicator.visible = !guard || actor.awareness > .08;
      view.indicator.material.color.setHex(guard ? alert ? 0xf26a4b : 0xffd581 : actor.mode === 'waiting' ? 0xf3d28f : 0x8be5d6);
      view.indicator.rotation.z = !guard && actor.mode === 'waiting' ? Math.PI : 0;
      view.ring.visible = !riding && !downed;
      const status = state.combat.statuses.find(effect => effect.targetKind === 'npc' && effect.targetId === actor.id);
      view.ring.material.color.setHex(status?.kind === 'stun' ? 0x8ed7dc : status?.kind === 'burn' ? 0xdba34e : actor.damageCooldown > 0 ? 0xff8b6b : guard ? alert ? 0xf27853 : 0xe7b864 : 0x8be5d6);
      view.ring.rotation.z = actor.mode === 'stunned' && !this.reducedMotion ? this.time * 2.5 : guard ? 0 : Math.PI / 4;
      view.warning.visible = actor.mode === 'windup'; view.warning.rotation.z = -heading;
      view.warning.scale.setScalar(.75 + (1 - Math.min(1, actor.actionTimer / .6)) * .25);
      view.cone.visible = guard && !['stunned', 'retreat', 'downed'].includes(actor.mode);
      if (view.cone.visible) {
        view.cone.material.color.setHex(alert ? 0xf0855c : 0xf2d48b); view.cone.material.opacity = .07 + actor.awareness * .08;
        const data = view.cone.geometry.attributes.position as THREE.BufferAttribute;
        data.setXYZ(0, 0, 0, 0);
        for (let i = 0; i <= CONE_SEGMENTS; i++) {
          const angle = heading - M03_ENCOUNTER.guardHalfAngle + i / CONE_SEGMENTS * M03_ENCOUNTER.guardHalfAngle * 2;
          const dx = Math.sin(angle), dz = -Math.cos(angle), length = sightDistance(x, z, dx, dz, M03_ENCOUNTER.guardSightRange, state);
          data.setXYZ(i + 1, dx * length, 0, dz * length);
        }
        data.needsUpdate = true;
      }
    }
    for (const [id, view] of this.encounterActors) if (!ids.has(id)) { view.labelTexture.dispose(); disposeModel(view.group); this.encounterActors.delete(id); }
    for (const [id, mesh] of this.chapterContacts) {
      mesh.visible = id === 'yardCrew' ? state.campaign.yardProtected : state.campaign.m02Complete;
      poseCharacter(mesh, 0, 0);
    }
  }

  capturePrevious(state: GameState): void {
    this.previous.clear();
    for (const vehicle of state.vehicles) this.previous.set(vehicle.id, { x: vehicle.x, z: vehicle.z, heading: vehicle.heading });
    this.previous.set('player', { x: state.player.x, z: state.player.z, heading: state.player.heading });
  }

  snapToPlayer(state: GameState): void {
    const p = activePosition(state);
    this.focus.set(p.x, 0, p.z);
    this.viewHeight = state.player.vehicleId ? 96 : 64;
    this.cameraHeight = 150;
    this.cameraDepth = 33;
    this.previous.clear();
    this.shake = 0;
    this.violenceEffects.clear(); this.particlePool.length = 0;
    this.weaponPresentation.reset();
    this.playerStride = 0; this.playerGait = 0;
    poseCharacter(this.player, 0, 0);
    this.updateCamera();
  }

  setQuality(quality: 'high' | 'low'): void {
    this.quality = quality;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 1.75 : 1));
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.renderer.shadowMap.enabled = quality === 'high';
    this.bloom.enabled = quality === 'high';
    this.resize();
  }

  impact(x: number, z: number, force: number): void {
    if (this.reducedMotion) return;
    this.shake = Math.min(.9, force * .03);
    for (let i = 0; i < Math.min(22, 4 + force); i++) this.spawnParticle(x, z, .4, 0xe4af6a, .7, .12 + Math.random() * .15, 3.5);
  }

  /** Presentation consumes authoritative events once; it never applies damage. */
  combatEvent(event: GameEvent): void {
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.violenceEffects.event(event);
    if (this.reducedMotion) return;
    if (event.key === 'weapon_fired' && event.shot) this.shake = Math.max(this.shake, WEAPONS[event.shot.weapon].impactStrength * .14);
    if (event.effect?.kind === 'explosion') this.shake = Math.max(this.shake, Math.min(.28, event.effect.radius * .025));
    if (event.impact?.targetKind === 'player') this.shake = Math.max(this.shake, Math.min(.32, event.impact.strength * .32));
  }

  private spawnParticle(x: number, z: number, y: number, color: number, life: number, size: number, speed: number): void {
    if (this.particlePool.length >= 180) return;
    this.particlePool.push({ position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3((Math.random() - .5) * speed, Math.random() * speed, (Math.random() - .5) * speed), life, maxLife: life, size, color: new THREE.Color(color) });
  }

  render(state: GameState, input: GameInput, dt: number, alpha: number, titleMode: boolean, paused: boolean): void {
    this.renderer.info.reset();
    if (paused) dt = 0;
    this.time += dt;
    const time = this.time;
    const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    const pos = activePosition(state);
    const speed = vehicle ? Math.abs(vehicle.speed) : 0;
    const view = this.groundViewBounds();
    const alive = new Set<string>();
    for (const entity of state.vehicles) {
      alive.add(entity.id);
      let mesh = this.actors.get(entity.id);
      const visible = entity.id === state.player.vehicleId || entity.x >= view.minX - 32 && entity.x <= view.maxX + 32 && entity.z >= view.minZ - 32 && entity.z <= view.maxZ + 32;
      if (mesh) mesh.visible = visible;
      if (!visible) continue;
      if (mesh && (mesh.userData.kind !== entity.kind || mesh.userData.modelId !== resolveVehicleModel(entity).id || mesh.userData.color !== entity.color)) {
        disposeModel(mesh); this.actors.delete(entity.id); mesh = undefined;
      }
      if (!mesh) { mesh = createVehicleMesh(entity.kind, entity.color, entity.modelId); this.actors.set(entity.id, mesh); this.scene.add(mesh); }
      const previous = this.previous.get(entity.id) ?? entity;
      mesh.position.set(THREE.MathUtils.lerp(previous.x, entity.x, alpha), .035, THREE.MathUtils.lerp(previous.z, entity.z, alpha));
      mesh.rotation.y = -angleLerp(previous.heading, entity.heading, alpha);
      if (entity.id === state.player.vehicleId && !this.reducedMotion) {
        mesh.rotation.z = damp(mesh.rotation.z, -input.steer * Math.min(speed / 26, 1) * .035, 8, dt);
        mesh.rotation.x = damp(mesh.rotation.x, -input.throttle * .013, 6, dt);
      } else {
        mesh.rotation.z = damp(mesh.rotation.z, 0, 8, dt);
        mesh.rotation.x = damp(mesh.rotation.x, 0, 8, dt);
      }
      poseVehicle(mesh, entity, time, this.reducedFlashes);
      if (entity.health < 35 && !this.reducedMotion && Math.random() < dt * 9) this.spawnParticle(entity.x, entity.z, 1.5, 0x65706d, 1.6, .5, 1.2);
    }
    for (const [id, mesh] of this.actors) if (!alive.has(id)) { this.scene.remove(mesh); disposeModel(mesh); this.actors.delete(id); }
    this.player.visible = !vehicle;
    const prevPlayer = this.previous.get('player') ?? state.player;
    this.player.position.set(THREE.MathUtils.lerp(prevPlayer.x, state.player.x, alpha), 0, THREE.MathUtils.lerp(prevPlayer.z, state.player.z, alpha));
    this.player.rotation.y = -angleLerp(prevPlayer.heading, state.player.heading, alpha);
    this.playerGait = damp(this.playerGait, !vehicle && state.player.moving ? 1 : 0, 12, dt);
    this.playerStride += dt * this.playerGait * (state.player.sprinting ? 16 : 10);
    poseCharacter(this.player, this.playerStride, this.playerGait, state.player.sprinting);
    const equipment = weaponDefinition(state.combat.equipped), armed = !!equipment;
    const actionDuration = equipment?.mode === 'melee' ? Math.max(.22, Math.min(.5, equipment.interval * .65)) : equipment?.mode === 'utility' ? .55 : .32;
    const equipmentAction = this.reducedMotion ? 0 : Math.min(1, state.combat.actionTimer / actionDuration);
    const equipped = vehicle || state.player.health <= 0 ? 'unarmed' : state.combat.equipped;
    const detailed = isDetailedWeapon(equipped);
    const reloading = equipped !== 'unarmed' && state.combat.reloadTimer > 0;
    const pose = this.weaponPresentation.update({
      equipped, shotSerial: state.combat.shotSerial,
      reloadProgress: reloading && equipment && equipment.reloadTime > 0 ? 1 - state.combat.reloadTimer / equipment.reloadTime : null,
      dt, time, movement: this.playerGait, gaitPhase: this.playerStride,
      sprinting: state.player.sprinting, reducedMotion: this.reducedMotion,
    });
    const recoil = detailed ? pose.recoil : this.reducedMotion ? 0 : state.combat.muzzleTimer / .09;
    const playerStunned = state.combat.statuses.some(status => status.targetKind === 'player' && status.kind === 'stun');
    poseCharacterAction(this.player, { stunned: playerStunned, strike: armed ? 0 : state.foot.attackTimer / .22, dodge: state.foot.dodgeTimer / .24,
      sneaking: state.foot.sneaking, downed: state.player.health <= 0, armed, recoil, reloading, weaponMode: equipment?.mode, equipmentAction, weaponPose: detailed ? pose : undefined });
    poseCharacterWeapon(this.player, equipped, recoil, reloading, detailed ? pose : equipmentAction);
    const displayedPosition = vehicle ? this.actors.get(vehicle.id)!.position : this.player.position;
    this.playerRing.visible = !titleMode;
    this.playerRing.position.set(displayedPosition.x, .27, displayedPosition.z);
    this.playerRing.scale.setScalar(vehicle ? 1.75 : 1);
    (this.playerRing.material as THREE.MeshBasicMaterial).opacity = vehicle ? .16 : .65;
    (this.playerRing.material as THREE.MeshBasicMaterial).color.setHex(state.combat.armor > 0 ? 0x88bdd2 : 0x96cab8);
    const aimHeading = Math.atan2(state.foot.aimX, -state.foot.aimZ);
    this.aimArrow.visible = !vehicle && !titleMode;
    this.aimArrow.position.set(displayedPosition.x + state.foot.aimX * 1.85, .28, displayedPosition.z + state.foot.aimZ * 1.85);
    this.aimArrow.rotation.y = -aimHeading;
    this.aimArrow.material.color.setHex(state.combat.hitMarker > 0 ? 0xff8e7a : state.combat.reloadTimer > 0 ? 0x9ba8aa : state.foot.sneaking ? 0x8cdcc7 : 0xf4dc9a);
    this.strikeArc.visible = !vehicle && !titleMode && ((!armed && state.foot.attackTimer > 0) || equipment?.mode === 'melee' && state.combat.actionTimer > 0);
    this.strikeArc.scale.setScalar(equipment?.mode === 'melee' ? Math.min(1.35, equipment.range / 2.2) : 1);
    this.strikeArc.position.set(displayedPosition.x, .29, displayedPosition.z); this.strikeArc.rotation.z = -aimHeading;
    this.strikeArc.material.opacity = this.reducedFlashes ? .4 : .35 + Math.min(1, Math.max(state.foot.attackTimer / .22, equipmentAction)) * .4;

    const objective = objectiveFor(state, WORLD);
    this.beacon.visible = !titleMode && objective.target !== null;
    if (objective.target) this.beacon.position.set(objective.target.x, 0, objective.target.z);
    this.beaconRing.scale.setScalar(this.reducedMotion ? 1 : 1 + Math.sin(time * 2.5) * .05);
    this.city.update(dt, time, this.reducedMotion || this.reducedFlashes, state.campaign.yardProtected, state.campaign.testGate === SHOP_RETURN || state.campaign.testBest > 0);
    if (titleMode) this.desiredFocus.set(11 + (this.reducedMotion ? 0 : Math.sin(time * .035) * 3), 0, 5 + (this.reducedMotion ? 0 : Math.cos(time * .04) * 2));
    else this.desiredFocus.set(pos.x + (vehicle?.vx ?? 0) * .48, 0, pos.z + (vehicle?.vz ?? 0) * .48);
    this.focus.lerp(this.desiredFocus, 1 - Math.exp(-(titleMode ? .7 : this.reducedMotion ? 12 : 4.3) * dt));
    this.viewHeight = damp(this.viewHeight, (titleMode ? 180 : vehicle ? 94 + Math.min(speed, 32) * .9 : 64) * this.zoom, 2.6, dt);
    this.cameraDepth = damp(this.cameraDepth, titleMode ? 82 : 33, 2, dt);
    const shake = this.reducedMotion ? 0 : this.shake;
    this.shake = Math.max(0, this.shake - dt * 2);
    this.updateCamera(Math.sin(time * 74) * shake);
    this.sun.position.set(this.focus.x - 55, 105, this.focus.z + 30);
    this.sun.target.position.copy(this.focus);
    const playerVehicleMesh = vehicle ? this.actors.get(vehicle.id) : undefined;
    const singleHeadlight = playerVehicleMesh?.userData.visualBody === 'motorcycle' || playerVehicleMesh?.userData.visualBody === 'scooter';
    for (let i = 0; i < 2; i++) {
      this.headlights[i].visible = !!playerVehicleMesh && !(singleHeadlight && i === 1);
      if (playerVehicleMesh) {
        const heading = -playerVehicleMesh.rotation.y;
        const rightX = Math.cos(heading), rightZ = Math.sin(heading);
        const fX = Math.sin(heading), fZ = -Math.cos(heading);
        const side = singleHeadlight ? 0 : (i === 0 ? -1 : 1) * playerVehicleMesh.userData.headlightSide;
        const front = playerVehicleMesh.userData.headlightFront;
        this.headlights[i].position.set(displayedPosition.x + rightX * side + fX * front,
          displayedPosition.y + playerVehicleMesh.userData.headlightY, displayedPosition.z + rightZ * side + fZ * front);
        this.lightTargets[i].position.set(displayedPosition.x + fX * (front + 20), 0, displayedPosition.z + fZ * (front + 20));
      }
    }
    this.rain.position.set(this.focus.x, 0, this.focus.z);
    if (!this.reducedMotion && dt > 0) {
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        this.rainData[idx + 1] -= dt * 31; this.rainData[idx + 4] -= dt * 31;
        if (this.rainData[idx + 1] < 0) { this.rainData[idx + 1] += 70; this.rainData[idx + 4] += 70; }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    this.rain.visible = !this.reducedMotion;
    this.streetLife.update(state, dt, this.focus, view, alpha);
    this.activityMarkers.update(state, this.camera, this.focus, titleMode);
    this.updateStoryContacts(state);
    this.updateEncounterActors(state, dt, alpha, titleMode);
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.violenceEffects.root.visible = !titleMode;
    this.violenceEffects.update(state, dt, view);
    if (!this.reducedMotion && vehicle && speed > 8 && Math.random() < dt * 35) this.spawnParticle(pos.x - Math.sin(vehicle.heading) * 2, pos.z + Math.cos(vehicle.heading) * 2, .15, input.handbrake ? 0xb3c4bd : 0x567f7b, .45, .14, 1.5);
    if (this.reducedMotion) this.particlePool.length = 0;
    let particleIndex = 0;
    this.particlePool = this.particlePool.filter(p => {
      p.life -= dt;
      if (p.life <= 0) return false;
      p.position.addScaledVector(p.velocity, dt); p.velocity.y -= dt * 3;
      p.position.y = Math.max(.1, p.position.y);
      this.matrix.position.copy(p.position);
      this.matrix.rotation.set(p.life * 2, p.life, p.life * 3);
      this.matrix.scale.setScalar(p.size * Math.min(1, p.life / p.maxLife * 3)); this.matrix.updateMatrix();
      this.particleMesh.setMatrixAt(particleIndex, this.matrix.matrix); this.particleMesh.setColorAt(particleIndex, p.color); particleIndex++;
      return true;
    });
    this.particleMesh.count = particleIndex; this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.grading.uniforms.time.value = this.reducedMotion ? 0 : time * .07;
    this.grading.uniforms.grain.value = this.reducedMotion ? 0 : .012;
    this.composer.render(dt);
  }

  project(x: number, z: number, y = 0): { x: number; y: number; visible: boolean } {
    this.projected.set(x, y, z).project(this.camera);
    return { x: (this.projected.x * .5 + .5) * this.container.clientWidth, y: (-this.projected.y * .5 + .5) * this.container.clientHeight, visible: Math.abs(this.projected.x) < .85 && Math.abs(this.projected.y) < .75 };
  }

  /** Project the actual camera ray onto pavement, including resized containers and zoom. */
  groundAtScreen(clientX: number, clientY: number): Vec2 | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    this.pointerNdc.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    this.groundRay.setFromCamera(this.pointerNdc, this.camera);
    if (!this.groundRay.ray.intersectPlane(this.groundPlane, this.groundHit) || !Number.isFinite(this.groundHit.x) || !Number.isFinite(this.groundHit.z)) return null;
    return { x: this.groundHit.x, z: this.groundHit.z };
  }

  groundViewBounds(): { minX: number; maxX: number; minZ: number; maxZ: number } {
    return groundViewBounds(this.camera);
  }

  private updateCamera(shakeX = 0): void {
    frameCamera(this.camera, this.focus, this.container.clientWidth, this.container.clientHeight, this.viewHeight, this.cameraHeight, this.cameraDepth, shakeX);
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth), height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height); this.composer.setSize(width, height);
    this.updateCamera();
  }

  getStats(): { calls: number; triangles: number; geometries: number; textures: number } {
    const info = this.renderer.info;
    return { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures };
  }

  dispose(): void {
    this.resizeObserver.disconnect(); this.city.dispose();
    this.violenceEffects.dispose();
    this.actors.forEach(disposeModel); this.actors.clear();
    this.streetLife.dispose(); this.activityMarkers.dispose();
    this.storyContacts.forEach(disposeModel); this.storyContacts.clear();
    this.chapterContacts.forEach(disposeModel); this.chapterContacts.clear();
    this.encounterActors.forEach(view => { view.labelTexture.dispose(); disposeModel(view.group); }); this.encounterActors.clear();
    disposeModel(this.player);
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose(); this.sun.shadow.dispose();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.scene.traverse(obj => { if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) { geometries.add(obj.geometry); (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => materials.add(m)); } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    this.renderer.dispose(); this.canvas.remove();
  }
}
