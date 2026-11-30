import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCity } from './city';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseVehicle } from './models';
import { frameCamera, groundViewBounds } from './camera';
import { WORLD } from '../world';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import type { GameState, GameInput } from '../core/types';
import { activePosition, objectiveFor } from '../core/simulation';

interface Pose { x: number; z: number; heading: number }
interface Particle { position: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; size: number; color: THREE.Color }
const damp = (a: number, b: number, rate: number, dt: number) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-rate * dt));
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class GameRenderer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera();
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly canvas: HTMLCanvasElement;
  reducedMotion = false;
  reducedFlashes = false;
  quality: 'high' | 'low' = 'high';
  zoom = 1;
  private city: ReturnType<typeof createCity>;
  private actors = new Map<string, THREE.Group>();
  private previous = new Map<string, Pose>();
  private player = createCharacterMesh();
  private playerStride = 0;
  private playerGait = 0;
  private focus = new THREE.Vector3(-8, 0, 20);
  private desiredFocus = new THREE.Vector3();
  private projected = new THREE.Vector3();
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
  private headlights: THREE.SpotLight[] = [];
  private lightTargets: THREE.Object3D[] = [];
  private particlePool: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private matrix = new THREE.Object3D();
  private pedestrians: { mesh: THREE.Group; x: number; z: number; axis: 'x' | 'z'; start: number; end: number; speed: number; direction: number }[] = [];
  private storyContacts = new Map<keyof typeof CAMPAIGN_CONTACTS, THREE.Group>();
  private previousCampaignStage: string | null = null;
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
    this.createPedestrians();
    this.createStoryContacts();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  private createPedestrians(): void {
    const colors = [0xa49069, 0x56757c, 0x8b5a49, 0x9d8c7b, 0x4d5c65, 0x604d61];
    for (let i = 0; i < 22; i++) {
      const axis: 'x' | 'z' = i % 2 ? 'x' : 'z';
      const road = [-80, 0, 80][i % 3] + (i % 4 < 2 ? 9.5 : -9.5);
      const segment = i % 3 === 0 ? -65 : i % 3 === 1 ? 13 : -126;
      const mesh = createCharacterMesh(colors[i % colors.length]);
      const x = axis === 'z' ? road : segment + (i * 11) % 40;
      const z = axis === 'x' ? road : segment + (i * 7) % 40;
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
      this.pedestrians.push({ mesh, x, z, axis, start: segment, end: segment + 44, speed: .7 + (i % 4) * .13, direction: i % 2 ? 1 : -1 });
    }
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
    const departureElapsed = this.strangerDepartureAt === null ? null : this.time - this.strangerDepartureAt;
    const visible: Record<keyof typeof CAMPAIGN_CONTACTS, boolean> = {
      tess: true,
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
      let walking = false;
      // Hold the yard exchange, then walk through its actual west entrance.
      // This is presentation only; the simulation owns every story outcome.
      if (id === 'stranger' && departureElapsed !== null && departureElapsed > 24) {
        const route = [{ x: -55, z: 33 }, { x: -64, z: 33 }, { x: -64, z: 44 }, { x: -89, z: 44 }, { x: -89, z: -82 }];
        let remaining = (departureElapsed - 24) * 1.5;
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

  capturePrevious(state: GameState): void {
    this.previous.clear();
    for (const vehicle of state.vehicles) this.previous.set(vehicle.id, { x: vehicle.x, z: vehicle.z, heading: vehicle.heading });
    this.previous.set('player', { x: state.player.x, z: state.player.z, heading: state.player.heading });
  }

  snapToPlayer(state: GameState): void {
    const p = activePosition(state);
    this.focus.set(p.x, 0, p.z);
    this.viewHeight = 96;
    this.cameraHeight = 150;
    this.cameraDepth = 33;
    this.previous.clear();
    this.shake = 0;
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
    const alive = new Set<string>();
    for (const entity of state.vehicles) {
      alive.add(entity.id);
      let mesh = this.actors.get(entity.id);
      if (mesh && (mesh.userData.kind !== entity.kind || mesh.userData.color !== entity.color)) {
        disposeModel(mesh); this.actors.delete(entity.id); mesh = undefined;
      }
      if (!mesh) { mesh = createVehicleMesh(entity.kind, entity.color); this.actors.set(entity.id, mesh); this.scene.add(mesh); }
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
    const displayedPosition = vehicle ? this.actors.get(vehicle.id)!.position : this.player.position;
    this.playerRing.visible = !titleMode;
    this.playerRing.position.set(displayedPosition.x, .18, displayedPosition.z);
    this.playerRing.scale.setScalar(vehicle ? 1.75 : 1);
    (this.playerRing.material as THREE.MeshBasicMaterial).opacity = vehicle ? .16 : .65;

    const objective = objectiveFor(state, WORLD);
    this.beacon.visible = !titleMode && objective.target !== null;
    if (objective.target) this.beacon.position.set(objective.target.x, 0, objective.target.z);
    this.beaconRing.scale.setScalar(this.reducedMotion ? 1 : 1 + Math.sin(time * 2.5) * .05);
    this.city.update(dt, time, this.reducedMotion || this.reducedFlashes);
    if (titleMode) this.desiredFocus.set(11 + (this.reducedMotion ? 0 : Math.sin(time * .035) * 3), 0, 5 + (this.reducedMotion ? 0 : Math.cos(time * .04) * 2));
    else this.desiredFocus.set(pos.x + (vehicle?.vx ?? 0) * .48, 0, pos.z + (vehicle?.vz ?? 0) * .48);
    this.focus.lerp(this.desiredFocus, 1 - Math.exp(-(titleMode ? .7 : this.reducedMotion ? 12 : 4.3) * dt));
    this.viewHeight = damp(this.viewHeight, (titleMode ? 180 : 94 + Math.min(speed, 32) * .9) * this.zoom, 2.6, dt);
    this.cameraDepth = damp(this.cameraDepth, titleMode ? 82 : 33, 2, dt);
    const shake = this.reducedMotion ? 0 : this.shake;
    this.shake = Math.max(0, this.shake - dt * 2);
    this.updateCamera(Math.sin(time * 74) * shake);
    this.sun.position.set(this.focus.x - 55, 105, this.focus.z + 30);
    this.sun.target.position.copy(this.focus);
    for (let i = 0; i < 2; i++) {
      this.headlights[i].visible = !!vehicle;
      if (vehicle) {
        const heading = -this.actors.get(vehicle.id)!.rotation.y;
        const rightX = Math.cos(heading), rightZ = Math.sin(heading);
        const fX = Math.sin(heading), fZ = -Math.cos(heading);
        const sign = i === 0 ? -.65 : .65;
        this.headlights[i].position.set(displayedPosition.x + rightX * sign + fX * 1.7, 1.1, displayedPosition.z + rightZ * sign + fZ * 1.7);
        this.lightTargets[i].position.set(displayedPosition.x + fX * 20, 0, displayedPosition.z + fZ * 20);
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
    for (const pedestrian of this.pedestrians) {
      if (!paused) {
        pedestrian[pedestrian.axis] += pedestrian.direction * pedestrian.speed * dt;
        if (pedestrian[pedestrian.axis] > pedestrian.end || pedestrian[pedestrian.axis] < pedestrian.start) pedestrian.direction *= -1;
        pedestrian.mesh.position.set(pedestrian.x, 0, pedestrian.z);
        pedestrian.mesh.rotation.y = pedestrian.axis === 'x' ? -pedestrian.direction * Math.PI / 2 : pedestrian.direction > 0 ? Math.PI : 0;
        poseCharacter(pedestrian.mesh, time * pedestrian.speed * 8 + pedestrian.start, .7);
      }
    }
    this.updateStoryContacts(state);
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
    this.actors.forEach(disposeModel); this.actors.clear();
    this.pedestrians.forEach(pedestrian => disposeModel(pedestrian.mesh)); this.pedestrians.length = 0;
    this.storyContacts.forEach(disposeModel); this.storyContacts.clear();
    disposeModel(this.player);
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose(); this.sun.shadow.dispose();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.scene.traverse(obj => { if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) { geometries.add(obj.geometry); (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => materials.add(m)); } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    this.renderer.dispose(); this.canvas.remove();
  }
}
