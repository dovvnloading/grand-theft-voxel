import { HomeArtLibrary } from './safehouse-art';
import { SafehouseFrontage, SafehouseInterior } from './safehouse';
import { TEST_CAR, TEST_DONE, SHOP_RETURN, RELAY } from '../siren-test';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { createCity } from './city';
import { RegionalStreets } from './regional-streets';
import { chapterNumber } from '../regions/chapter';
import { stageForChapter } from '../regions/world';
import { playableWorld } from '../bellwether';
import { cityUniforms } from './city-surfaces';
import { Atmosphere } from './atmosphere';
import { streetLighting } from './street-lighting';
import { CityLighting, frameSun } from './city-lighting';
import { HorizonOcclusionPass } from './horizon-occlusion';
import { climateAt, climateLevel, surfaceLevel, windAt, type ClimateFrame } from '../climate';
import { WeatherTracks } from './weather-tracks';
import { roadWaterDepth } from './weather-surfaces';
import { createStreetLife } from './street-life';
import { createActivityMarkers } from './activity-markers';
import { createNightProps, nightAppearance, nightNameScale, storyCostume } from './night-props';
import { storyActor } from '../core/people-like-us';
import { PLACES, SUPPLIER_TRUCK, yardRepairRate } from '../people-like-us';
import { nightActor } from '../core/night-work';
import { crimeActor } from '../core/city-crime';
import { crimeAppearance } from './crime-actors';
import { createCrimeProps } from './crime-props';
import { WeaponEffects } from './weapon-effects';
import { VehicleLighting, vehicleIgnition } from './vehicle-lighting';
import { VehicleSuspension } from './vehicle-suspension';
import { WEAPONS as ARSENAL_WEAPONS } from '../arsenal';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle, poseForkCarriage } from './models';
import { CrownYardSet } from './m11-yard';
import { activeProtagonist } from '../protagonists';
import { RareEventSet, rareActor, rareAppearance, dressRareActor, poseRareActor, updateRareActorEquipment } from './rare-events';
import { highActor } from '../core/high-water';
import { rateOnFootKian, yardFloorFor } from '../retaliation-rate';
import { ViolenceEffects, type BloodIntensity } from './violence-effects';
import { VehicleEffects } from './vehicle-effects';
import { ArchiveOverpassDeck } from './archive-overpass';
import { frameCamera, groundViewBounds, streetCameraDepth } from './camera';
import { COUNTY, COUNTY_EDGE, countyOpen, openCountyWorld } from '../bellwether';
import { createBellwether } from './bellwether';
import { WORLD } from '../world';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import { resolveVehicleModel } from '../vehicle-catalog';
import { countyBedLoad } from '../county-businesses';
import { WEAPONS, weaponDefinition } from '../weapon-catalog';
import { isDetailedWeapon, WeaponPresentation } from './weapon-presentation';
import type { GameEvent, GameState, GameInput, NpcState, Vec2, VehicleState } from '../core/types';
import { MARR_CAR } from '../m05-content';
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
  labelTexture: THREE.CanvasTexture; label: THREE.Mesh; gait: number; maxHealth: number;
  nightId?: string;
  aftermath?: {elapsed: number; materials: THREE.Material[]};
}
const CONE_SEGMENTS = 26;
const COMPANION_MARKER = 0xeee6d6;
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
  private regionalStreets: RegionalStreets;
  private city: ReturnType<typeof createCity>;
  private county?: ReturnType<typeof createBellwether>;
  private overpass = new ArchiveOverpassDeck();
  private homeArt = new HomeArtLibrary();
  private homeFrontage: SafehouseFrontage;
  private homeInterior?: SafehouseInterior;
  private actors = new Map<string, THREE.Group>();
  private previous = new Map<string, Pose>();
  private yardSet?: CrownYardSet;
  private readonly mara = createCharacterMesh();
  private kian?: THREE.Group;
  private player = this.mara;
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
  private occlusion: HorizonOcclusionPass;
  private lighting: CityLighting;
  private streetLamp = new THREE.SpotLight(0xffd096, 0, 24, 1.17, .60, 2);
  private antialias: ShaderPass;
  private atmosphere: Atmosphere;
  private readonly surfaceUniforms = cityUniforms();
  private readonly tracks = new WeatherTracks(this.surfaceUniforms);
  private readonly reflectedRay = new THREE.Vector4();
  private beacon = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private playerRing: THREE.Mesh;
  private aimArrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private strikeArc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private vehicleLighting: VehicleLighting;
  private readonly vehicleSuspension = new VehicleSuspension();
  private particlePool: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private violenceEffects: ViolenceEffects;
  private vehicleEffects: VehicleEffects;
  private readonly preparedImpacts = new Set<GameRenderer['quality']>();
  private matrix = new THREE.Object3D();
  private streetLife: ReturnType<typeof createStreetLife>;
  private weapons: WeaponEffects;
  private activityMarkers: ReturnType<typeof createActivityMarkers>;
  private nightProps = createNightProps(this.scene);
  private peopleProps = createNightProps(this.scene,true);
  private rareProps = new RareEventSet(this.scene);
  private crimeProps = createCrimeProps(this.scene, model => this.lighting.apply(model));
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
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.sun.position.set(-50, 100, 10);
    this.sun.castShadow = true;
    const mapSize = Math.min(3072, this.renderer.capabilities.maxTextureSize);
    this.sun.shadow.mapSize.set(mapSize, mapSize);
    this.sun.shadow.bias = -.00013;
    this.sun.shadow.normalBias = .063;
    this.scene.add(this.sun, this.sun.target);
    this.streetLamp.castShadow = true;
    this.streetLamp.shadow.autoUpdate = false;
    this.streetLamp.shadow.mapSize.set(512, 512);
    this.streetLamp.shadow.camera.near = .4;
    this.streetLamp.shadow.bias = -.0004; this.streetLamp.shadow.normalBias = .035;
    this.scene.add(this.streetLamp, this.streetLamp.target);
    this.regionalStreets=new RegionalStreets(this.scene,this.surfaceUniforms);
    this.city = createCity(this.scene, this.surfaceUniforms);
    this.atmosphere = new Atmosphere(this.scene, this.sun, this.surfaceUniforms, this.city.trees);
    this.scene.add(this.tracks.mesh);
    this.scene.add(this.overpass.root);
    this.homeFrontage = new SafehouseFrontage(this.scene,this.homeArt);
    this.lighting = new CityLighting(this.scene, this.renderer, this.surfaceUniforms);
    this.violenceEffects = new ViolenceEffects(this.scene, WORLD);
    this.vehicleEffects = new VehicleEffects(this.scene, WORLD);
    this.scene.add(this.player);
    this.weapons = new WeaponEffects(this.scene, model => this.lighting.apply(model));

    this.composer = new EffectComposer(this.renderer);
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      target.depthTexture = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
    }
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.occlusion = new HorizonOcclusionPass(this.camera);
    this.composer.addPass(this.occlusion);
    this.grading = new ShaderPass(streetLighting);
    for (const key of ['uCloudNoise', 'uCloudOffset', 'uHarborSky', 'uWeatherMap', 'uWeatherBounds', 'uRain'] as const)
      this.grading.uniforms[key] = this.surfaceUniforms[key];
    this.grading.uniforms.tVisibility.value = this.occlusion.target.texture;
    this.grading.uniforms.uDistrictLight.value = this.surfaceUniforms.uDistrictLight.value;
    this.grading.uniforms.uDistrictBounds.value.copy(this.surfaceUniforms.uDistrictBounds.value);
    this.composer.addPass(this.grading);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .29, .48, .99);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.antialias = new ShaderPass(FXAAShader);
    this.composer.addPass(this.antialias);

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
    this.playerRing = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.36, 32), new THREE.MeshBasicMaterial({ color: 0xf2e8d6, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    this.playerRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerRing);
    const arrowGeometry = new THREE.BufferGeometry();
    arrowGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-.34, 0, .22, .34, 0, .22, 0, 0, -.5], 3));
    this.aimArrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: 0xf4dc9a, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
    this.strikeArc = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.15, 24, 1, Math.PI / 2 - .85, 1.7), new THREE.MeshBasicMaterial({ color: 0xffd187, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    this.strikeArc.rotation.x = -Math.PI / 2;
    this.scene.add(this.aimArrow, this.strikeArc);
    this.vehicleLighting = new VehicleLighting(this.scene);
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .65 }), 180);
    this.particleMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.streetLife = createStreetLife(this.scene);
    this.activityMarkers = createActivityMarkers(this.scene);
    this.createStoryContacts();
    this.createChapterContacts();
    this.lighting.apply(this.scene);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.weapons.prepare(this.renderer, this.camera, this.scene, this.composer.readBuffer);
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
      louSafe: campaign.m02Complete && state.story.stage !== 'm06_hold' && !(state.story.mercer === 'moved' && state.rewardLedger.includes('m06_pay')),
    };
    for (const [id, mesh] of this.storyContacts) {
      const contact = CAMPAIGN_CONTACTS[id];
      mesh.visible = state.mission.completed && visible[id];
      if (!mesh.visible) continue;
      mesh.position.set(contact.x, 0, contact.z); mesh.rotation.y = -contact.heading;
      if (id==='louSafe' && state.story.stage.startsWith('m06_') && state.campaign.courtesy==='done') mesh.position.set(41.2,0,41.5);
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

  private createEncounterActor(actor: NpcState, state: GameState): EncounterView {
    const group = new THREE.Group(); group.name = actor.id;
    const incident = actor.role === 'incident-hostile' || actor.role === 'incident-local';
    const rare = rareActor(state, actor.id);
    const crime = rare ? undefined : crimeActor(state, actor.id);
    const crimeLook = crime && crimeAppearance(crime, actor.id);
    const cast = rare ?? (incident ? highActor(actor.id) ?? storyActor(actor.id) ?? nightActor(state, actor.id) : undefined);
    const patrol = !!actor.pursuit?.carId;
    const docker = !!state.yard && actor.id.startsWith('m11-docker-');
    const dockWatch = actor.id.startsWith('m11-watch-');
    const outfit = crimeLook?.variant ?? (dockWatch ? 'guard' : docker ? 'worker' : patrol && !actor.pursuit?.plainclothes ? 'patrol' : actor.role === 'guard' || actor.role === 'officer' || actor.role === 'worker' ? actor.role : 'civilian');
    const costume = rare ? rareAppearance(rare.event,rare.name) : cast && nightAppearance(state.night.active?.id ?? '',cast.name,actor.role==='incident-local');
    const storyLook = (actor.id.startsWith('story-') || actor.id.startsWith('hw-rider-')) && cast ? storyCostume(cast.name) : undefined;
    const body = createCharacterMesh(crime?.color ?? storyLook?.[0] ?? cast?.color ?? (docker ? actor.id.endsWith('1') ? 0xaa8152 : 0x568188 : actor.role === 'guard' ? 0x506270 : actor.role === 'officer' ? 0x2b3440 : 0x70887e), outfit, crimeLook?.wardrobe ?? storyLook?.[1] ?? costume?.wardrobe, crimeLook?.skin ?? storyLook?.[2] ?? costume?.skin);
    if (rare) dressRareActor(body, rare.event, actor.id);
    group.add(body);
    const color = actor.role === 'guard' ? 0xe7b864 : actor.role === 'officer' ? 0x8fb4e6 : COMPANION_MARKER;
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
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .22), overlay(0x211f1e)); backdrop.renderOrder = 9;
    const health = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .13), overlay(actor.role === 'guard' ? 0xe8b077 : actor.role === 'officer' ? 0x9fc0ef : COMPANION_MARKER)); health.renderOrder = 10; health.position.z = .01;
    const awareness = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .09), overlay(0xffd781)); awareness.position.set(0, -.22, .01); awareness.renderOrder = 10;
    const labelCanvas = document.createElement('canvas'); labelCanvas.width = 256; labelCanvas.height = 48;
    const ctx = labelCanvas.getContext('2d')!; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = actor.role === 'guard' ? '#f1cc91' : actor.role === 'officer' ? '#c4d8f6' : '#f3eadb';
    const name = crime?.name ?? (dockWatch ? 'CROWN WATCH' : cast?.name ?? (incident ? actor.role === 'incident-hostile' ? 'HEAVY' : 'LOCAL' : actor.role === 'guard' ? 'CROWN' : patrol ? 'POLICE' : actor.role === 'officer' ? 'BLUE ROOM' : 'KIAN'));
    if (incident) { ctx.lineWidth = 4; ctx.strokeStyle = '#211e20'; ctx.strokeText(name.toUpperCase(), 128, 24, 248); }
    ctx.fillText(name.toUpperCase(), 128, 24, 248);
    const labelTexture = new THREE.CanvasTexture(labelCanvas); labelTexture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(3.1, .58), new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthTest: false, depthWrite: false }));
    label.position.y = .44; label.renderOrder = 10;
    const indicatorGeometry = new THREE.BufferGeometry(); indicatorGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, .35, 0, -.29, -.22, 0, .29, -.22, 0], 3));
    const indicator = new THREE.Mesh(indicatorGeometry, overlay(color)); indicator.material.side = THREE.DoubleSide; indicator.position.y = 1.05; indicator.renderOrder = 10;
    status.add(backdrop, health, awareness, label, indicator); this.lighting.apply(body); this.scene.add(group);
    return { group, body, status, health, awareness, cone, ring, warning, indicator, labelTexture, label, gait: 0,
      nightId: incident && !crime && !rare ? state.night.active?.id : undefined, maxHealth: crime?.maxHealth ?? (cast && 'hp' in cast ? cast.hp : actor.id.startsWith('story-') ? Math.max(1,actor.health) : undefined) ?? (actor.role==='worker' ? 100 : 60) };
  }

  private updateEncounterActors(state: GameState, dt: number, alpha: number, titleMode: boolean): void {
    const ids = new Set<string>();
    for (const actor of state.peds) {
      ids.add(actor.id);
      let view = this.encounterActors.get(actor.id);
      if (!view) { view = this.createEncounterActor(actor,state); this.encounterActors.set(actor.id, view); }
      const incidentHostile = actor.role === 'incident-hostile';
      const crime = crimeActor(state, actor.id);
      const dockWatch = actor.id.startsWith('m11-watch-');
      const riding = actor.mode === 'riding', guard = actor.role === 'guard', officer = actor.role === 'officer', hostile = guard || officer || incidentHostile;
      // Marr's men read as two figures under the frontage until the trap springs.
      const lurking = officer && actor.mode === 'waiting';
      const vehicle = riding ? this.actors.get(actor.vehicleId ?? '') : undefined;
      const previous = actor.previous;
      const x = vehicle?.position.x ?? THREE.MathUtils.lerp(previous.x, actor.x, alpha);
      const z = vehicle?.position.z ?? THREE.MathUtils.lerp(previous.z, actor.z, alpha);
      const heading = angleLerp(previous.heading, actor.heading, alpha);
      view.group.position.set(x, 0, z); view.group.visible = !titleMode;
      view.body.visible = !riding && actor.id !== 'rare-k06-ram'; view.body.rotation.y = -heading;
      view.gait += dt * (actor.moving ? actor.mode === 'chase' || actor.mode === 'following' ? 13 : 7 : 0);
      poseCharacter(view.body, view.gait, actor.moving ? 1 : 0, actor.mode === 'chase');
      const searching = actor.searchTimer > 0 && (actor.attention?.action === 'scan' || actor.attention?.action === 'investigate');
      const aiming = actor.pursuit?.action === 'aim' || !!crime?.weapon && actor.mode === 'windup';
      const recoil = this.reducedMotion ? 0 : crime?.weapon
        ? THREE.MathUtils.clamp((actor.attackCooldown - 2.24) / .16, 0, 1) : (actor.pursuit?.recoil ?? 0) / .16;
      const drawn = actor.health > 0 && (aiming || recoil > 0 || !!crime?.weapon);
      const windupDuration = crime ? crime.weapon ? 1.1 : .8 : .6;
      const strikeStart = crime ? 1.17 : .72;
      const restraining = actor.id === state.wanted.arrestingOfficerId && (actor.pursuit?.action === 'restrain' || state.wanted.captureTimer > 0);
      poseCharacterAction(view.body, { windup: !aiming && actor.mode === 'windup' ? actor.actionTimer / windupDuration : 0, stunned: actor.mode === 'stunned' || actor.stunTimer > 0, downed: actor.mode === 'downed', retreating: actor.mode === 'retreat', strike: !actor.pursuit && !crime?.weapon && actor.mode === 'chase' && actor.attackCooldown > strikeStart ? (actor.attackCooldown - strikeStart) / .18 : 0,
        tackling: actor.pursuit?.action === 'tackle', restraining, armed: drawn, weaponMode: drawn ? 'hitscan' : undefined, recoil,
        searching: searching && !actor.moving, circling: actor.mode === 'chase' && actor.attention?.action === 'circle' });
      if (actor.pursuit?.carId) poseCharacterWeapon(view.body, drawn ? 'service-pistol' : 'unarmed', recoil);
      if (crime) poseCharacterWeapon(view.body, crime.revealed && actor.health > 0 ? crime.weapon ?? 'unarmed' : 'unarmed', recoil);
      if (dockWatch) poseCharacterWeapon(view.body, state.retaliation?.alarm && actor.health > 0 ? 'sidearm' : 'unarmed');
      const rare = rareActor(state,actor.id);
      if (rare) updateRareActorEquipment(view.body,state,rare.event);
      if (rare && actor.mode === 'waiting' && actor.health > 0 && actor.stunTimer <= 0)
        poseRareActor(view.body, rare.pose, state.time, this.reducedMotion,rare.event==='M01'?.91:.53);
      if (actor.id==='story-foreman') {
        const drawn=actor.health>0 && actor.mode!=='retreat' && actor.mode!=='downed';
        const recoil=this.reducedMotion?0:THREE.MathUtils.clamp((actor.attackCooldown-3.24)/.16,0,1);
        poseCharacterWeapon(view.body,drawn?'sidearm':'unarmed',recoil);
      }
      view.status.quaternion.copy(this.camera.quaternion); view.status.position.y = riding ? 3.7 : 3.2;
      if (incidentHostile || actor.role==='incident-local') {
        const scale = nightNameScale(this.viewHeight / Math.max(1,this.container.clientHeight));
        view.label.scale.set(scale,scale,1);
        view.label.position.y=.22+scale*.29;
        view.indicator.position.y=.56+scale*.58;
      }
      const health = THREE.MathUtils.clamp(actor.health / view.maxHealth, 0, 1);
      view.health.scale.x = Math.max(.001, health); view.health.position.x = -1.2 + health * 1.2;
      view.health.material.color.setHex(health < .3 || incidentHostile ? 0xff7860 : guard ? 0xe8b077 : officer || crime?.role === 'responder' ? 0x9fc0ef : COMPANION_MARKER);
      const downed = actor.mode === 'downed';
      view.status.visible = !state.yard && !downed && !lurking && (!crime || crime.revealed) && (!dockWatch || !!state.retaliation?.alarm);
      view.awareness.visible = guard && actor.mode !== 'retreat' && !downed;
      view.awareness.scale.x = Math.max(.001, actor.awareness); view.awareness.position.x = -1.2 + actor.awareness * 1.2;
      const alert = !searching && (actor.mode === 'chase' || actor.mode === 'windup');
      view.indicator.visible = officer || incidentHostile ? alert || searching : !guard || (actor.mode !== 'downed' && (actor.awareness > .08 || searching));
      view.indicator.material.color.setHex(crime?.role === 'responder' ? 0x8fb4e6 : hostile ? alert ? 0xf26a4b : guard || searching || crime ? 0xffd581 : 0x8fb4e6 : actor.mode === 'waiting' ? 0xf3d28f : COMPANION_MARKER);
      view.indicator.rotation.z = !hostile && actor.mode === 'waiting' ? Math.PI : 0;
      view.ring.visible = !state.yard && !riding && !downed && !lurking && (!crime || crime.revealed) && (!dockWatch || !!state.retaliation?.alarm);
      const status = state.combat.statuses.find(effect => effect.targetKind === 'npc' && effect.targetId === actor.id);
      view.ring.material.color.setHex(status?.kind === 'stun' ? 0xc8bbd5 : status?.kind === 'burn' ? 0xdba34e : actor.damageCooldown > 0 ? 0xff8b6b : crime?.role === 'responder' ? 0x8fb4e6 : hostile ? alert ? 0xf27853 : guard || crime ? 0xe7b864 : 0x8fb4e6 : COMPANION_MARKER);
      view.ring.rotation.z = actor.mode === 'stunned' && !this.reducedMotion ? this.time * 2.5 : hostile ? 0 : Math.PI / 4;
      view.warning.visible = actor.mode === 'windup' && (!crime || crime.revealed); view.warning.rotation.z = -heading;
      const committed = incidentHostile && actor.mode === 'windup' && actor.actionTimer <= .32 && nightActor(state,actor.id)?.behavior === 'bruiser';
      view.warning.material.color.setHex(aiming || committed ? 0xffbe61 : 0xf06b50);
      view.warning.scale.setScalar(committed ? 1.08 : .75 + (1 - Math.min(1, actor.actionTimer / windupDuration)) * .25);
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
    for (const [id, view] of this.encounterActors) {
      if (ids.has(id)) continue;
      if (!titleMode && view.nightId && state.night.completed[view.nightId] &&
          Math.hypot(view.group.position.x-state.player.x,view.group.position.z-state.player.z)<82) {
        if (!view.aftermath) {
          view.status.visible = view.ring.visible = view.cone.visible = view.warning.visible = false;
          const materials = new Set<THREE.Material>();
          view.body.traverse(object => {
            if (object instanceof THREE.Mesh) {
              for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
            }
          });
          view.aftermath = {elapsed: 0, materials: [...materials]};
        }
        view.aftermath.elapsed += dt;
        if (view.aftermath.elapsed < 1.85) {
          // Leave downed bodies and survivors in their final poses while the result lands.
          const opacity = 1 - THREE.MathUtils.smoothstep(view.aftermath.elapsed,.65,1.85);
          if (opacity < 1) for (const material of view.aftermath.materials) {
            if (!material.transparent) material.needsUpdate = true;
            material.transparent = true; material.depthWrite = false; material.opacity = opacity;
          }
          continue;
        }
      }
      view.labelTexture.dispose(); disposeModel(view.group); this.encounterActors.delete(id);
    }
    for (const [id, mesh] of this.chapterContacts) {
      if (id!=='yardCrew') {
        const relocated=state.story.mercer==='moved' && (state.story.stage==='m06_meal'||state.rewardLedger.includes('m06_pay'));
        const chairSide=state.campaign.courtesy==='done'?39.4:55;
        mesh.position.set(relocated ? PLACES.counter.x+(id==='inez'?3:-2) : id==='inez'?35:chairSide,0,relocated?PLACES.counter.z-1:40.8);
      }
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
    this.nightProps.clear(); this.peopleProps.clear(); this.rareProps.clear();
    for (const [id,view] of this.encounterActors) {
      if (view.nightId || id.startsWith('rare-')) { view.labelTexture.dispose(); disposeModel(view.group); this.encounterActors.delete(id); }
    }
    this.weapons.clear();
    this.tracks.clear();
    this.vehicleLighting.clear();
    this.vehicleSuspension.clear();
    const p = activePosition(state);
    this.focus.set(p.x, 0, p.z);
    this.viewHeight = this.streetViewHeight(!!state.player.vehicleId, 0);
    this.cameraHeight = 150;
    this.cameraDepth = streetCameraDepth(p, playableWorld(state,WORLD), this.cameraHeight, this.reducedMotion ? 48 : 78);
    this.previous.clear();
    this.shake = 0;
    this.violenceEffects.clear(); this.vehicleEffects.clear(); this.particlePool.length = 0;
    this.weaponPresentation.reset();
    this.playerStride = 0; this.playerGait = 0;
    poseCharacter(this.player, 0, 0);
    this.updateCamera();
  }

  setQuality(quality: 'high' | 'low'): void {
    this.quality = quality;
    const high = quality === 'high';
    // Performance mode renders the scene at three-quarter scale (the HUD stays crisp) and drops the
    // per-pixel extras: sky reflections, the rim light and the moving street-lamp spot.
    this.renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 1.75) : Math.min(devicePixelRatio, 1) * .75);
    this.lighting.setReflections(high);
    this.streetLamp.visible = high;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.renderer.shadowMap.enabled = quality === 'high';
    this.bloom.enabled = quality === 'high';
    this.occlusion.enabled = quality === 'high';
    this.antialias.enabled = quality === 'high';
    this.grading.uniforms.detailed.value = quality === 'high';
    this.resize();
  }

  private prepareImpactEffects(): void {
    const stage = new THREE.Scene();
    stage.fog = this.scene.fog;
    stage.environment = this.scene.environment;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10);
    camera.position.z = 3;
    const target = new THREE.WebGLRenderTarget(4, 4, { type: this.composer.readBuffer.texture.type });
    const previousTarget = this.renderer.getRenderTarget();
    const shadows = this.renderer.shadowMap;
    const { autoUpdate, needsUpdate } = shadows;
    const vehicleEffectsVisible = this.vehicleEffects.root.visible;
    const batches = [...this.violenceEffects.root.children, ...this.vehicleEffects.root.children, this.particleMesh]
      .filter(mesh => mesh instanceof THREE.InstancedMesh)
      .map(mesh => ({ mesh, parent: mesh.parent!, count: mesh.count }));

    try {
      // Match gameplay lighting even on the title screen, where the fire lights are hidden.
      this.vehicleEffects.root.visible = true;
      this.scene.traverseVisible(object => {
        if (object instanceof THREE.Light && object.layers.test(this.camera.layers)) stage.add(object.clone());
      });
      for (const { mesh } of batches) {
        mesh.count = 1;
        stage.add(mesh);
      }
      shadows.autoUpdate = shadows.needsUpdate = false;
      this.renderer.setRenderTarget(target);
      // A real draw also uploads textures, vertex buffers and instance attributes.
      this.renderer.render(stage, camera);
      this.preparedImpacts.add(this.quality);
    } finally {
      for (const { mesh, parent, count } of batches) { parent.add(mesh); mesh.count = count; }
      this.vehicleEffects.root.visible = vehicleEffectsVisible;
      shadows.autoUpdate = autoUpdate;
      shadows.needsUpdate = needsUpdate;
      this.renderer.setRenderTarget(previousTarget);
      target.dispose();
      this.renderer.info.reset();
    }
  }

  impact(x: number, z: number, force: number): void {
    if (this.reducedMotion) return;
    this.shake = Math.min(.9, force * .03);
    for (let i = 0; i < Math.min(22, 4 + force); i++) this.spawnParticle(x, z, .4, 0xe4af6a, .7, .12 + Math.random() * .15, 3.5);
  }
  weaponEvent(event:GameEvent,inVehicle:boolean):void {
    this.weapons.event(event,inVehicle,this.reducedMotion,this.reducedFlashes);
    // Crowd panic comes from the simulation's gunfire report; this is camera feedback only.
    if (event.weaponFx?.kind === 'blast' && !this.reducedMotion) this.shake = Math.max(this.shake, .26);
  }

  /** Presentation consumes authoritative events once; it never applies damage. */
  roadPuddleAt(x: number, z: number, wet: number): number {
    if (wet < .35 || x < WORLD.bounds.minX || x > WORLD.bounds.maxX || z < WORLD.bounds.minZ || z > WORLD.bounds.maxZ) return 0;
    const half = WORLD.roads.width / 2;
    if (!WORLD.roads.vertical.some(road => Math.abs(x - road) <= half)
      && !WORLD.roads.horizontal.some(road => Math.abs(z - road) <= half)) return 0;
    const bounds = this.surfaceUniforms.uWeatherBounds.value;
    const map = this.surfaceUniforms.uWeatherMap.value?.image as { data: Uint8Array; width: number; height: number } | undefined;
    if (!map) return 0;
    const px = THREE.MathUtils.clamp((x - bounds.x) / bounds.z * map.width - .5, 0, map.width - 1);
    const pz = THREE.MathUtils.clamp((z - bounds.y) / bounds.w * map.height - .5, 0, map.height - 1);
    const ax = Math.floor(px), az = Math.floor(pz), bx = Math.min(ax + 1, map.width - 1), bz = Math.min(az + 1, map.height - 1);
    const sample = (channel: number) => {
      const data = (col: number, row: number) => map.data[(row * map.width + col) * 4 + channel];
      const near = THREE.MathUtils.lerp(data(ax, az), data(bx, az), px - ax);
      const far = THREE.MathUtils.lerp(data(ax, bz), data(bx, bz), px - ax);
      return THREE.MathUtils.lerp(near, far, pz - az) / 255;
    };
    return roadWaterDepth(x, z, wet, sample(3), sample(0) * 85);
  }

  combatEvent(event: GameEvent): void {
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.violenceEffects.event(event);
    this.vehicleEffects.configure({ quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.vehicleEffects.event(event);
    if (this.reducedMotion) return;
    if (event.key === 'weapon_fired' && event.shot) this.shake = Math.max(this.shake, WEAPONS[event.shot.weapon].impactStrength * .14);
    if (event.key === 'police_tackle_land') this.shake = Math.max(this.shake, .19);
    if (event.effect?.kind === 'explosion') this.shake = Math.max(this.shake, Math.min(.28, event.effect.radius * .025));
    if (event.impact?.targetKind === 'player') this.shake = Math.max(this.shake, Math.min(.32, event.impact.strength * .32));
  }

  vehicleEvent(event: GameEvent): void {
    this.vehicleEffects.configure({ quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.vehicleEffects.event(event);
    if (event.key === 'vehicle_exploded' && !this.reducedMotion && event.x !== undefined && event.z !== undefined) {
      const distance = Math.hypot(event.x - this.focus.x, event.z - this.focus.z);
      if (distance < 42) this.shake = Math.max(this.shake, .68 * Math.max(0, 1 - distance / 42));
    }
  }

  /** Marr waits with the heater running and the driver's door open. Both end when he pulls away. */
  private dressMarrCar(mesh: THREE.Object3D, car: VehicleState, waiting: boolean, dt: number): void {
    let door = mesh.getObjectByName('m05-open-door');
    if (!door) {
      const { length, width, color } = mesh.userData as { length: number; width: number; color: number };
      const hinge = new THREE.Group(); hinge.name = 'm05-open-door';
      // The driver's side is the mesh's local -x; the hinge sits on the door's front edge.
      hinge.position.set(-width / 2 - .03, .7, -length * .19);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(.08, .74, length * .24), new THREE.MeshStandardMaterial({ color, roughness: .45 }));
      panel.position.z = length * .12;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(.06, .32, length * .19), new THREE.MeshStandardMaterial({ color: 0x1d2a30, roughness: .12, metalness: .2 }));
      glass.position.set(0, .53, length * .115);
      const light = new THREE.Mesh(new THREE.BoxGeometry(.04, .05, .3), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
      light.position.set(.05, -.3, length * .2);
      hinge.add(panel, glass, light); hinge.rotation.y = -1;
      this.lighting.apply(hinge); mesh.add(hinge); door = hinge;
    }
    door.visible = waiting;
    if (waiting && !this.reducedMotion && Math.random() < dt * 5) {
      const back = (mesh.userData.length as number) / 2 + .25;
      this.spawnParticle(car.x - Math.sin(car.heading) * back, car.z + Math.cos(car.heading) * back, .4, 0xd5dcdd, 2.4, .42, .45);
    }
  }

  private spawnParticle(x: number, z: number, y: number, color: number, life: number, size: number, speed: number): void {
    if (this.particlePool.length >= 180) return;
    this.particlePool.push({ position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3((Math.random() - .5) * speed, Math.random() * speed, (Math.random() - .5) * speed), life, maxLife: life, size, color: new THREE.Color(color) });
  }

  render(state: GameState, input: GameInput, dt: number, alpha: number, titleMode: boolean, paused: boolean, climate: ClimateFrame = climateAt(state.time, true)): void {
    this.renderer.info.reset();
    if (paused) dt = 0;
    const yardFloor=yardFloorFor(state.retaliation);
    if (!titleMode && (state.yard || yardFloor)) {
      if (!this.yardSet) {
        this.yardSet = new CrownYardSet();
        this.lighting.apply(this.yardSet.root);
        this.scene.add(this.yardSet.root);
      }
      if(state.yard)this.yardSet.update(state.yard,alpha);
      else if(yardFloor)this.yardSet.place(yardFloor.x,yardFloor.z,yardFloor.heading,0,yardFloor.clear);
    }
    if (this.yardSet) this.yardSet.root.visible = !titleMode && !!(state.yard || yardFloor);
    if (!titleMode && state.safehouse.inside) {
      this.homeInterior ??= new SafehouseInterior(this.homeArt);
      this.homeInterior.draw(this.renderer, state, this.container.clientWidth, this.container.clientHeight, this.zoom);
      return;
    }
    this.homeFrontage.update(state, this.focus, dt, titleMode);
    this.time += dt;
    const time = this.time;
    const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    const pos = activePosition(state);
    if(!titleMode)this.regionalStreets.update(pos,stageForChapter(chapterNumber(state.regional)));
    if (!titleMode && !this.county && (pos.x>COUNTY_EDGE-140 || [COUNTY.municipal,COUNTY.switchyard].some(p=>Math.hypot(p.x-pos.x,p.z-pos.z)<110))) this.county=createBellwether(this.scene,map=>{this.grading.uniforms.countyReflectance.value=map;});
    this.county?.update(state,!!input.horn,windAt(climate,state.time),climate.season);
    const speed = vehicle ? Math.abs(vehicle.speed) : 0;
    const wetSurface = surfaceLevel(climate, state.time, 'wet'), snowSurface = surfaceLevel(climate, state.time, 'snow');
    this.tracks.begin(state.time, wetSurface, snowSurface);
    const view = this.groundViewBounds();
    const alive = new Set<string>();
    for (const entity of state.vehicles) {
      alive.add(entity.id);
      let mesh = this.actors.get(entity.id);
      const visible = entity.id === state.player.vehicleId || entity.x >= view.minX - 32 && entity.x <= view.maxX + 32 && entity.z >= view.minZ - 32 && entity.z <= view.maxZ + 32;
      if (mesh) mesh.visible = visible;
      if (!visible) continue;
      const slip=state.county.work;
      const bedLoad=slip?.vehicleId===entity.id && slip.phase==='deliver' && (slip.kind==='fruit' || slip.kind==='milk')?slip.kind:countyBedLoad(entity.id);
      if (mesh && (mesh.userData.kind !== entity.kind || mesh.userData.modelId !== resolveVehicleModel(entity).id || mesh.userData.color !== entity.color || mesh.userData.bedLoad!==bedLoad)) {
        disposeModel(mesh); this.actors.delete(entity.id); mesh = undefined;
      }
      if (!mesh) {
        const operator = entity.driver === 'mara' || entity.driver === 'kian' ? entity.driver : undefined;
        mesh = createVehicleMesh(entity.kind, entity.color, entity.modelId, bedLoad, operator);
        if (entity.id === SUPPLIER_TRUCK) {
          const armband = new THREE.Group();
          armband.position.set(-(mesh.userData.width as number) * .49,1.71,-(mesh.userData.length as number) * .36);
          armband.rotation.z = -.24;
          for (const [width,height,y,color] of [[.51,.55,0,0xc69c4a],[.53,.105,.11,0x763b33],[.18,.37,-.35,0xba9145]]) {
            const cloth = new THREE.Mesh(new THREE.BoxGeometry(width,height,.12),new THREE.MeshStandardMaterial({color,roughness:1}));
            cloth.position.y=y; armband.add(cloth);
          }
          mesh.add(armband);
        }
        this.lighting.apply(mesh); this.actors.set(entity.id, mesh); this.scene.add(mesh);
      }
      const previous = this.previous.get(entity.id) ?? entity;
      mesh.position.set(THREE.MathUtils.lerp(previous.x, entity.x, alpha), .035, THREE.MathUtils.lerp(previous.z, entity.z, alpha));
      mesh.rotation.y = -angleLerp(previous.heading, entity.heading, alpha);
      if (dt > 0 && !titleMode && Math.abs(entity.speed) > .2 && Math.abs(entity.x-pos.x) < 50 && Math.abs(entity.z-pos.z) < 50
          && (wetSurface > .52 || snowSurface > .08)) {
        const heading = -mesh.rotation.y, rightX = Math.cos(heading), rightZ = Math.sin(heading);
        const width = mesh.userData.width as number, rear = (mesh.userData.length as number) * .32;
        const single = mesh.userData.visualBody === 'motorcycle' || mesh.userData.visualBody === 'scooter';
        const axle = single ? 0 : Math.max(.24, width / 2 - .15);
        const x = mesh.position.x - rightZ * rear, z = mesh.position.z + rightX * rear;
        this.tracks.contact(entity.id, x, z, heading, axle);
        const velocity = Math.abs(entity.speed), spray = Math.max(wetSurface * wetSurface, snowSurface);
        if (!this.reducedMotion && velocity > 6 && Math.random() < dt * Math.min(21, velocity * .7) * spray
            * (entity === vehicle ? 1 : .34) * (this.quality === 'low' ? .4 : 1)) {
          const side = Math.random() < .5 ? -1 : 1, kick = side * (1.4 + velocity * .09);
          if (this.particlePool.length < 180) this.particlePool.push({
            position: new THREE.Vector3(x + rightX * axle * side, .21, z + rightZ * axle * side),
            velocity: new THREE.Vector3(rightX * kick + entity.vx * .15, 1.1 + Math.random() * 1.2, rightZ * kick + entity.vz * .15),
            color: new THREE.Color(snowSurface > .4 ? 0xccd8dd : 0x849eaa), size: .060 + Math.random() * .085,
            life: .48, maxLife: .48 });
        }
      }
      mesh.rotation.x = 0; mesh.rotation.z = 0;
      poseVehicle(mesh, entity, time, this.reducedFlashes, vehicleIgnition(entity));
      if (state.yard?.lift === entity) poseForkCarriage(mesh, THREE.MathUtils.lerp(state.yard.previousForkHeight, state.yard.forkHeight, alpha));
      this.vehicleSuspension.update(mesh, entity, dt, this.reducedMotion);
      if (entity.id === MARR_CAR) this.dressMarrCar(mesh, entity, state.campaign.courtesy === 'paged', dt);
    }
    for (const [id, mesh] of this.actors) if (!alive.has(id)) { this.scene.remove(mesh); disposeModel(mesh); this.actors.delete(id); }
    if(activeProtagonist(state) === 'kian'){
      if(!this.kian){
        this.kian=createCharacterMesh(0x70887e,'worker');
        this.kian.name='Kian';this.scene.add(this.kian);this.lighting.apply(this.kian);
      }
      this.mara.visible=false;this.player=this.kian;
    }else{
      if(this.kian)this.kian.visible=false;
      this.player=this.mara;
    }
    this.player.visible = !vehicle;
    const prevPlayer = this.previous.get('player') ?? state.player;
    this.player.position.set(THREE.MathUtils.lerp(prevPlayer.x, state.player.x, alpha), 0, THREE.MathUtils.lerp(prevPlayer.z, state.player.z, alpha));
    this.player.rotation.y = -angleLerp(prevPlayer.heading, state.player.heading, alpha);
    if (!vehicle && dt > 0 && state.player.moving && !titleMode)
      this.tracks.contact('player-on-foot', this.player.position.x, this.player.position.z, -this.player.rotation.y, 0, true);
    this.playerGait = damp(this.playerGait, !vehicle && state.player.moving ? 1 : 0, 12, dt);
    this.playerStride += dt * this.playerGait * (state.player.sprinting ? 16 : 10);
    poseCharacter(this.player, this.playerStride, this.playerGait, state.player.sprinting);
    // Exactly one arsenal is drawn at a time; each poses its own weapon.
    const inCustody = state.recoveryReason === 'arrested' || state.recoveryReason === 'taken';
    const arsenalWeapon = inCustody ? 'unarmed' : state.arsenal.equipped;
    const equipment = arsenalWeapon !== 'unarmed' || inCustody ? undefined : weaponDefinition(state.combat.equipped);
    const armed = arsenalWeapon !== 'unarmed' || !!equipment;
    const actionDuration = equipment?.mode === 'melee' ? Math.max(.22, Math.min(.5, equipment.interval * .65)) : equipment?.mode === 'utility' ? .55 : .32;
    const equipmentAction = this.reducedMotion || !equipment ? 0 : Math.min(1, state.combat.actionTimer / actionDuration);
    if (arsenalWeapon !== 'unarmed') {
      poseCharacterAction(this.player, { strike: state.foot.attackTimer / .22, dodge: state.foot.dodgeTimer / .24, sneaking: state.foot.sneaking, downed: state.player.health <= 0,
        armed: true, oneHanded: ARSENAL_WEAPONS[arsenalWeapon].oneHanded || arsenalWeapon === 'depth-charge', recoil: this.reducedMotion ? 0 : state.arsenal.kick, reloading: state.arsenal.reloadLeft > 0 });
      poseCharacterWeapon(this.player, 'unarmed', 0, false, 0);
      // The catalog hand is empty while a street weapon is out; drawing it again plays its equip.
      this.weaponPresentation.update({ equipped: 'unarmed', shotSerial: state.combat.shotSerial, reloadProgress: null, dt, time, reducedMotion: this.reducedMotion });
    } else {
      const equipped = vehicle || state.player.health <= 0 || inCustody ? 'unarmed' : state.combat.equipped;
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
        sneaking: state.foot.sneaking, downed: state.player.health <= 0, subdued: inCustody, armed, recoil, reloading, weaponMode: equipment?.mode, equipmentAction, weaponPose: detailed ? pose : undefined });
      poseCharacterWeapon(this.player, equipped, recoil, reloading, detailed ? pose : equipmentAction);
    }
    const displayedPosition = vehicle ? this.actors.get(vehicle.id)!.position : this.player.position;
    this.weapons.update(state,displayedPosition,dt,titleMode,this.reducedMotion,this.reducedFlashes);
    this.playerRing.visible = !titleMode && state.yard?.lead !== 'kian';
    this.playerRing.position.set(displayedPosition.x, .27, displayedPosition.z);
    this.playerRing.scale.setScalar(vehicle ? 1.75 : 1);
    (this.playerRing.material as THREE.MeshBasicMaterial).opacity = vehicle ? .16 : .65;
    (this.playerRing.material as THREE.MeshBasicMaterial).color.setHex(state.combat.armor > 0 ? 0xeac588 : 0xf2e8d6);
    const aimHeading = Math.atan2(state.foot.aimX, -state.foot.aimZ);
    this.aimArrow.visible = !vehicle && !titleMode && !inCustody && arsenalWeapon === 'unarmed';
    this.aimArrow.position.set(displayedPosition.x + state.foot.aimX * 1.85, .28, displayedPosition.z + state.foot.aimZ * 1.85);
    this.aimArrow.rotation.y = -aimHeading;
    this.aimArrow.material.color.setHex(state.combat.hitMarker > 0 ? 0xff8e7a : state.combat.reloadTimer > 0 ? 0xaaa29a : state.foot.sneaking ? 0xd8c8b4 : 0xf4dc9a);
    this.strikeArc.visible = !vehicle && !titleMode && ((!armed && state.foot.attackTimer > 0) || equipment?.mode === 'melee' && state.combat.actionTimer > 0);
    this.strikeArc.scale.setScalar(equipment?.mode === 'melee' ? Math.min(1.35, equipment.range / 2.2) : 1);
    this.strikeArc.position.set(displayedPosition.x, .29, displayedPosition.z); this.strikeArc.rotation.z = -aimHeading;
    this.strikeArc.material.opacity = this.reducedFlashes ? .4 : .35 + Math.min(1, Math.max(state.foot.attackTimer / .22, equipmentAction)) * .4;

    const objective = objectiveFor(state, WORLD);
    const nearbyProp = objective.target && ['offer', 'ticket', 'debrief'].includes(state.mission.stage) &&
      Math.hypot(objective.target.x - state.player.x, objective.target.z - state.player.z) < 12;
    this.beacon.visible = !titleMode && !state.yard && objective.target !== null && !nearbyProp;
    if (objective.target) this.beacon.position.set(objective.target.x, 0, objective.target.z);
    this.beaconRing.scale.setScalar(this.reducedMotion ? 1 : 1 + Math.sin(time * 2.5) * .05);
    this.city.update(dt, time, this.reducedMotion || this.reducedFlashes, state.campaign.yardProtected, state.campaign.testGate === SHOP_RETURN || state.campaign.testBest > 0, yardRepairRate(state)===15,stageForChapter(chapterNumber(state.regional))>0);
    if (titleMode) this.desiredFocus.set(11 + (this.reducedMotion ? 0 : Math.sin(time * .035) * 3), 0, 5 + (this.reducedMotion ? 0 : Math.cos(time * .04) * 2));
    else this.desiredFocus.set(pos.x + (vehicle?.vx ?? 0) * .48, 0, pos.z + (vehicle?.vz ?? 0) * .48);
    this.focus.lerp(this.desiredFocus, 1 - Math.exp(-(titleMode ? .7 : this.reducedMotion ? 12 : 4.3) * dt));
    this.viewHeight = damp(this.viewHeight, titleMode ? 180 : this.streetViewHeight(!!vehicle, speed), 2.6, dt);
    const depth = titleMode ? 96 : streetCameraDepth(displayedPosition, playableWorld(state,WORLD), this.cameraHeight, this.reducedMotion ? 48 : 78);
    this.cameraDepth = Math.min(depth, damp(this.cameraDepth, depth, 2.2, dt));
    const shake = this.reducedMotion ? 0 : this.shake;
    this.shake = Math.max(0, this.shake - dt * 2);
    this.updateCamera(Math.sin(time * 74) * shake);
    this.atmosphere.update(climate, state.time, this.focus, this.viewHeight, this.canvas.height, this.quality === 'low', this.reducedMotion, this.reducedFlashes);
    frameSun(this.sun, this.camera, this.focus, this.surfaceUniforms);
    this.lightNearestStreetLamp(displayedPosition);
    this.vehicleLighting.update(state, this.actors, displayedPosition, playableWorld(state,WORLD), dt, this.quality, titleMode);
    this.streetLife.update(state, dt, this.focus, view, alpha, climateLevel(climate, 'rain'));
    this.activityMarkers.update(state, this.focus, titleMode || !!state.yard);
    this.nightProps.update(state, this.focus, titleMode, this.reducedMotion, dt, this.viewHeight/Math.max(1,this.container.clientHeight), this.camera);
    this.peopleProps.update(state,this.focus,titleMode,this.reducedMotion,dt,this.viewHeight/Math.max(1,this.container.clientHeight),this.camera);
    this.rareProps.update(state,this.focus,titleMode,this.reducedMotion,this.viewHeight/Math.max(1,this.container.clientHeight),this.camera);
    this.crimeProps.update(state, titleMode || !!state.yard);
    this.updateStoryContacts(state);
    this.updateEncounterActors(state, dt, alpha, titleMode);
    this.overpass.update(displayedPosition, dt);
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.violenceEffects.root.visible = !titleMode;
    this.violenceEffects.update(state, dt, view);
    this.vehicleEffects.configure({ quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.vehicleEffects.root.visible = !titleMode;
    this.vehicleEffects.update(state, titleMode ? 0 : dt, view, { wind: windAt(climate, state.time), wetness: wetSurface, handbrake: input.handbrake });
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
    this.grading.uniforms.grain.value = this.reducedMotion ? 0 : .004;
    const u = this.grading.uniforms, c = this.camera, axis = c.matrixWorld.elements;
    u.tDepth.value = this.composer.readBuffer.depthTexture;
    u.airDensity.value = this.atmosphere.mist;
    u.toEye.value.set(axis[8], axis[9], axis[10]);
    u.clipToWorld.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse);
    if (this.quality === 'high') {
      u.wet.value = this.surfaceUniforms.uWet.value;
      u.depthSpan.value = c.far - c.near;
      u.viewSize.value.set(c.right - c.left, c.top - c.bottom);
      this.reflectedRay.set(-axis[8], axis[9], -axis[10], 0).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
      u.reflectedStep.value.set(this.reflectedRay.x * .5, this.reflectedRay.y * .5, this.reflectedRay.z * .5);
    }
    if (!this.preparedImpacts.has(this.quality)) this.prepareImpactEffects();
    this.composer.render(dt);
  }

  private lightNearestStreetLamp(position: Vec2): void {
    let nearest = Infinity, second = Infinity, fixture;
    const lamp = this.streetLamp;
    lamp.intensity = 0;
    if (this.quality !== 'high') return;
    for (const source of this.city.streetLamps) {
      const dist2 = (source.x - position.x) ** 2 + (source.z - position.z) ** 2;
      if (dist2 < nearest) { second = nearest; nearest = dist2; fixture = source; }
      else if (dist2 < second) second = dist2;
    }
    if (!fixture || nearest > 21 * 21) return;
    const distance = Math.sqrt(nearest);
    // The baked lights overlap. Fade the additional moving shadow to zero where two fixtures exchange priority.
    const weight = (1 - THREE.MathUtils.smoothstep(distance, 12, 21)) * THREE.MathUtils.smoothstep(Math.sqrt(second) - distance, 0, 5);
    lamp.position.set(fixture.x, fixture.height, fixture.z);
    lamp.target.position.set(fixture.x, .05, fixture.z);
    lamp.color.setHex(fixture.color); lamp.intensity = 112 * weight;
    lamp.shadow.needsUpdate = weight > .004;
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

  private streetViewHeight(driving: boolean, speed: number): number {
    return (driving ? 77 + Math.min(speed, 34) * 1.20 : 51) * this.zoom;
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth), height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height); this.composer.setSize(width, height);
    this.antialias.uniforms.resolution.value.set(1 / this.canvas.width, 1 / this.canvas.height);
    this.grading.uniforms.pixel.value.copy(this.antialias.uniforms.resolution.value);
    this.atmosphere.resize(width / height);
    this.updateCamera();
  }

  getStats(): { calls: number; triangles: number; geometries: number; textures: number } {
    const info = this.renderer.info;
    return { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures };
  }

  dispose(): void {
    this.yardSet?.dispose();
    this.vehicleLighting.dispose();
    this.homeInterior?.dispose(); this.homeFrontage.dispose(); this.homeArt.dispose();
    this.resizeObserver.disconnect(); this.county?.dispose(); this.regionalStreets.dispose(); this.city.dispose(); this.atmosphere.dispose(); this.overpass.dispose();
    this.scene.remove(this.tracks.mesh); this.tracks.dispose();
    this.violenceEffects.dispose();
    this.vehicleEffects.dispose();
    this.actors.forEach(disposeModel); this.actors.clear();
    this.streetLife.dispose(); this.activityMarkers.dispose(); this.nightProps.dispose(); this.peopleProps.dispose(); this.rareProps.dispose(); this.crimeProps.dispose(); this.weapons.dispose();
    this.storyContacts.forEach(disposeModel); this.storyContacts.clear();
    this.chapterContacts.forEach(disposeModel); this.chapterContacts.clear();
    this.encounterActors.forEach(view => { view.labelTexture.dispose(); disposeModel(view.group); }); this.encounterActors.clear();
    disposeModel(this.mara);
    if(this.kian)disposeModel(this.kian);
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose(); this.sun.shadow.dispose(); this.streetLamp.shadow.dispose(); this.lighting.dispose();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.scene.traverse(obj => { if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) { geometries.add(obj.geometry); (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => materials.add(m)); } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    this.renderer.dispose(); this.canvas.remove();
  }
}
