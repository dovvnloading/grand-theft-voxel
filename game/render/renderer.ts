import { HomeArtLibrary } from './safehouse-art';
import { EmergencyResponseSet } from './emergency-response';
import { CivicServiceSet } from './civic-services';
import { streetWorkGroundHeight } from './civic-ground';
import { civicActorLook, civicCrew, dressCivicActor, dressIncidentFirefighter, poseCivicActor, poseIncidentSpray } from './civic-actors';
import { SafehouseFrontage, SafehouseInterior } from './safehouse';
import { VenueFrontages, VenueInterior } from './venues';
import { CityNightlifeSet } from './nightlife';
import { poolPortrait } from './pool-table';
import type { PoolPresentation, PoolSide } from '../pool-types';
import { WorkshopFrontage } from './workshop';
import { applyVehicleWorkshop } from './vehicle-workshop';
import { VacationIsland } from './vacation-island';
import { poseHoldupPlayer } from './holdup-reactions';
import { NoScriptSet, noScriptActorLook, noScriptFloorAt, noScriptHandsBusy,
  poseNoScriptActor, poseNoScriptOfficer, poseNoScriptPlayer } from './no-script';
import { isNoScriptActor } from '../no-script';
import { TEST_CAR, TEST_DONE, SHOP_RETURN, RELAY } from '../siren-test';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { createCity } from './city';
import {createStormSites} from './storm-sites';
import { createActRooms } from './act-v-rooms';
import { createRecoveryLane } from './recovery-lane';
import { RegionalStreets } from './regional-streets';
import { isDecember, isFarShore } from '../regions/finale';
import { chapterNumber, charterClosingAge, regionalMorning } from '../regions/chapter';
import { canteenServing } from '../core/county-vehicles';
import { stageForChapter } from '../regions/world';
import { playableWorld } from '../bellwether';
import { cityUniforms } from './city-surfaces';
import { Atmosphere } from './atmosphere';
import { streetLighting } from './street-lighting';
import { CityLighting, frameSun } from './city-lighting';
import { PracticalLighting } from './practical-lighting';
import { HorizonOcclusionPass } from './horizon-occlusion';
import { climateAt, climateLevel, stormGust, surfaceLevel, windAt, type ClimateFrame } from '../climate';
import { WeatherTracks } from './weather-tracks';
import { WeatherWakes } from './weather-wakes';
import { roadWaterDepth } from './weather-surfaces';
import { createStreetLife } from './street-life';
import { createAnimals } from './animals';
import { createActivityMarkers } from './activity-markers';
import { createCoverGuidance } from './cover-guidance';
import { createNightProps, nightAppearance, storyCostume } from './night-props';
import { storyActor } from '../core/people-like-us';
import { PLACES, SUPPLIER_TRUCK, yardRepairRate } from '../people-like-us';
import { LE05_CAR, le05Look } from '../core/long-events/le05-look';
import { BED_Y, BED_Z, LE10_FLAT, le10Look } from '../core/long-events/le10-load';
import { sculptureBlocks } from './le10-sculpture';
import { nightActor } from '../core/night-work';
import { crimeActor } from '../core/city-crime';
import { rampageActor } from '../core/rampage';
import { combatTacticsPose } from '../core/combat-tactics';
import { crimeAppearance } from './crime-actors';
import { worldIncidentLook } from './world-incident-actors';
import { worldIncidentActor, worldIncidentFires } from '../core/world-incidents';
import { createCrimeProps } from './crime-props';
import { createOpenFileProps } from './open-file';
import { OPEN_FILE_INVESTIGATOR_ID } from '../core/open-file';
import { WeaponEffects } from './weapon-effects';
import { VehicleLighting, vehicleIgnition } from './vehicle-lighting';
import { VehicleSuspension } from './vehicle-suspension';
import { WEAPONS as ARSENAL_WEAPONS } from '../arsenal';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle, poseForkCarriage, poseCharacterRiding, setVehicleRiderVisible } from './models';
import { CrownYardSet } from './m11-yard';
import { createOutfitCharacter, applyBodyShape } from './clothing-models';
import { bodyShape } from '../nutrition';
import { FridayFreight } from './friday-freight';
import { dispatchOffice, yardEvacuating } from '../dispatch-office';
import { FRIDAY,drivingFridayLift } from '../friday-list';
import { activeProtagonist } from '../protagonists';
import { RareEventSet, rareActor, rareAppearance, dressRareActor, poseRareActor, updateRareActorEquipment } from './rare-events';
import { HeistStreetSet } from './heist-set';
import { SlackStreetSet, slackLook } from './slack-set';
import { ClassifiedStreetSet, classifiedSellerLook } from './classifieds-props';
import { ARMORED_RESPONDER_PREFIX } from '../heist-types';
import { highActor } from '../core/high-water';
import { rateOnFootKian, yardFloorFor } from '../retaliation-rate';
import { StreetRacingSet } from './street-racing';
import { RampageSet } from './rampages';
import { createPoliceContainment } from './police-containment';
import { createIndustrialSet } from './industrial';
import { industrialActor, industrialOperating, industrialView } from '../core/industrial';
import { INDUSTRIAL_CRANE } from '../industrial-world';
import { ViolenceEffects, type BloodIntensity } from './violence-effects';
import { VehicleEffects } from './vehicle-effects';
import { StreetDamageEffects } from './street-damage';
import { HelicopterEffects, poseHelicopter } from './helicopters';
import { createMarineWaterfront, poseMarineWaterfront, WatercraftEffects, WATERCRAFT_SURFACE_Y } from './watercraft';
import { poseCharacterHelm, poseCharacterSwimming } from './models';
import { watercraftProfile } from '../watercraft-roster';
import { marineWaveHeight } from '../core/watercraft';
import { ArchiveOverpassDeck } from './archive-overpass';
import { frameCamera, groundViewBounds, streetCameraDepth } from './camera';
import { COUNTY, COUNTY_EDGE, TRUCK_ID, countyOpen, openCountyWorld } from '../bellwether';
import { createBellwether } from './bellwether';
import { WORLD } from '../world';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleAppearanceSeed } from '../vehicle-paint';
import { countyBedLoad } from '../county-businesses';
import { WEAPONS, weaponDefinition } from '../weapon-catalog';
import { isDetailedWeapon, WeaponPresentation } from './weapon-presentation';
import type { Collider, GameEvent, GameState, GameInput, NpcState, Vec2, VehicleState } from '../core/types';
import { rayVehicle } from '../core/combat';
import { vehicleScreensSight } from '../core/street-senses';
import { worldCollisionIndex } from '../navigation';
import { MARR_CAR } from '../m05-content';
import { activePosition } from '../core/simulation';
import { harvesterIntake } from '../core/farm-machinery';
import { railRidePose, railTrain } from '../core/rail-transit';
import { nearestTransitDistance, sampleTransitPose, TRANSIT_RAIL_HEIGHT } from '../rail-transit';
import { TrainFleet } from './trains';
import { GraffitiAtlas } from './graffiti-atlas';
import { TrafficControlSet } from './traffic-controls';
import { worldClock } from '../world-clock';
import { memoryBeat } from '../high-water';
import { poseNightlifeParticipation } from './nightlife-participation';

interface Pose { x: number; z: number; heading: number; altitude?: number; pitch?: number; roll?: number }
interface Particle { position: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; size: number; color: THREE.Color }
interface EncounterView {
  group: THREE.Group; body: THREE.Group; status: THREE.Group;
  backdrop: THREE.Mesh;
  health: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  awareness: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  warning: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  indicator: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  gait: number; maxHealth: number;
  partnerLook?: string;
  partnerRing?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  partnerAid?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  nightId?: string;
  aftermath?: {elapsed: number; materials: THREE.Material[]};
}
const CONE_SEGMENTS = 26;
const COMPANION_MARKER = 0xeee6d6;
/**
 * LE10: Veda Hask's sculpture on the hired flatbed's bed, block for block the piece that later stands on the plinth.
 * Fresh geometry and material per dressing, because disposeModel releases both with the vehicle mesh.
 */
function dressSculpture(mesh: THREE.Group, look: string): void {
  const blocks = sculptureBlocks(look);
  if (!blocks.length) return;
  const piece = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .62, metalness: .22 }), blocks.length);
  const place = new THREE.Object3D(), color = new THREE.Color();
  blocks.forEach(([x, y, z, sx, sy, sz, hex, angle = 0, axis = 0], i) => {
    place.position.set(x, BED_Y + y, BED_Z + z); place.scale.set(sx, sy, sz); place.rotation.set(axis ? angle : 0, 0, axis ? 0 : angle); place.updateMatrix();
    piece.setMatrixAt(i, place.matrix); piece.setColorAt(i, color.setHex(hex));
  });
  piece.castShadow = piece.receiveShadow = true; piece.name = 'le10-sculpture'; mesh.add(piece);
}
const damp = (a: number, b: number, rate: number, dt: number) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-rate * dt));
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/**
 * LE05: the parts other people gave Petra's Roan, hung on its own body. `look` is door|panel|stencil|filler.
 * Petra's grey first-car door sits on the driver's side; Mirek's brushed aluminium rear quarter (or plain primer)
 * on the other, with his old delivery stencil when that is the chosen detail; a mended filler patch on the wing.
 */
function dressDonatedParts(mesh: THREE.Group, look: string): void {
  const [door, panel, stencil, filler] = look.split('|');
  const w = mesh.userData.width as number, l = mesh.userData.length as number, side = w * .47 + .021;
  const add = (color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, metalness: number, roughness: number): void => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshStandardMaterial({ color, metalness, roughness }));
    part.position.set(x, y, z); part.castShadow = true; part.name = 'le05-donated-part'; mesh.add(part);
  };
  // Front door, driver's side: a dull grey that never matched, or a plain resprayed door once hers went home.
  add(door === 'grey' ? 0x8a8d90 : 0x863732, -side, .63, -l * .09, .04, .42, l * .22, door === 'grey' ? .18 : .3, door === 'grey' ? .7 : .42);
  if (door === 'grey') add(0x6f7275, -side - .021, .78, -l * .175, .012, .05, .16, .3, .5);
  // Rear quarter, passenger side.
  const alu = panel === 'alu';
  add(alu ? 0xa8b2bd : 0x7f7a73, side, .63, l * .355, .04, .42, l * .18, alu ? .6 : .02, alu ? .32 : .92);
  if (alu) for (const y of [.5, .63, .76]) add(0x939da8, side + .021, y, l * .355, .004, .012, l * .16, .55, .4);
  if (stencil) for (let i = 0; i < 4; i++) add(0xe8e4dc, side + .024, .66, l * (.295 + i * .04), .005, .13, l * .026, 0, .85);
  if (filler) add(0xb7aaa0, -side, .67, -l * .335, .036, .2, l * .1, 0, .95);
}

/** The cover a guard cone can meet: indexed static boxes and the vehicles that screen ground sight, gathered once per cone. */
function sightCover(x: number, z: number, range: number, state: GameState): { boxes: Collider[]; cars: VehicleState[] } {
  return { boxes: worldCollisionIndex(WORLD).query(x - range, z - range, x + range, z + range).filter(box => box.height >= 1.6),
    cars: state.vehicles.filter(car => vehicleScreensSight(car) && Math.abs(car.x - x) < range + 8 && Math.abs(car.z - z) < range + 8) };
}

/** Match the AI's sight rule (#100): static cover, vehicles that screen ground sight, and smoke. */
function sightDistance(x: number, z: number, dx: number, dz: number, limit: number, state: GameState,
  cover = sightCover(x, z, limit, state)): number {
  let closest = limit;
  for (const car of cover.cars) {
    const hit = rayVehicle({ x, z }, dx, dz, car, closest);
    if (hit) closest = Math.max(0, hit.distance - .08);
  }
  for (const obstacle of cover.boxes) {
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

/** Shop-fire patches draw with the combat fire voxels; they never enter the simulation's hazard list. */
function withIncidentFires(state: GameState): GameState {
  const fires = worldIncidentFires(state);
  if (!fires.length) return state;
  return { ...state, combat: { ...state.combat, hazards: [...state.combat.hazards, ...fires.map(fire => ({ id: -1 - fire.seed, weapon: 'extinguisher' as const,
    kind: 'fire' as const, x: fire.x, z: fire.z, radius: .7 + fire.heat * 1.5, remaining: 5, tickTimer: 0 }))] } };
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
  /** A faint ground ring keeps the on-foot lead readable on dark asphalt after sunset. */
  private leadRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.4, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xe8e4da, transparent: true, opacity: 0, depthWrite: false }));
  private homeArt = new HomeArtLibrary();
  private homeFrontage: SafehouseFrontage;
  private homeInterior?: SafehouseInterior;
  private venueFrontages: VenueFrontages;
  private workshopFrontage: WorkshopFrontage;
  private venueInterior?: VenueInterior;
  private vacationIsland?: VacationIsland;
  private actors = new Map<string, THREE.Group>();
  private previous = new Map<string, Pose>();
  private yardSet?: CrownYardSet;
  private fridayFreight?:FridayFreight;
  private mara = createOutfitCharacter('mara');
  private maraOutfit = 'original';
  private kian?: THREE.Group;
  private kianOutfit = '';
  private ridingCharacter?: THREE.Group;
  private ridingVehicle?: THREE.Group;
  private ridingVehicleId = '';
  private ridingLook = '';
  private player = this.mara;
  private playerStride = 0;
  private playerGait = 0;
  private weaponPresentation = new WeaponPresentation();
  private pendingPresentationEvents: ({ kind: 'combat'; event: GameEvent }
    | { kind: 'street'; event: GameEvent; inVehicle: boolean })[] = [];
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
  private practicalLighting: PracticalLighting;
  private antialias: ShaderPass;
  private atmosphere: Atmosphere;
  private readonly surfaceUniforms = cityUniforms();
  private readonly tracks = new WeatherTracks(this.surfaceUniforms);
  private readonly weatherWakes = new WeatherWakes(this.surfaceUniforms);
  private readonly reflectedRay = new THREE.Vector4();
  private strikeArc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private vehicleLighting: VehicleLighting;
  private helicopterEffects: HelicopterEffects;
  private watercraftEffects: WatercraftEffects;
  private marineWaterfront: THREE.Group;
  private farShorePresentation = false;
  private trains: TrainFleet;
  private graffiti: GraffitiAtlas;
  private trafficControls: TrafficControlSet;
  private readonly vehicleSuspension = new VehicleSuspension();
  private particlePool: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private violenceEffects: ViolenceEffects;
  private vehicleEffects: VehicleEffects;
  private streetDamage: StreetDamageEffects;
  private readonly preparedImpacts = new Set<GameRenderer['quality']>();
  private matrix = new THREE.Object3D();
  private streetLife: ReturnType<typeof createStreetLife>;
  private animals: ReturnType<typeof createAnimals>;
  private weapons: WeaponEffects;
  private activityMarkers: ReturnType<typeof createActivityMarkers>;
  private coverGuidance = createCoverGuidance(this.scene);
  private nightProps = createNightProps(this.scene);
  private actRooms=createActRooms(this.scene);
  private stormSites=createStormSites(this.scene);
  private recoveryLane = createRecoveryLane(this.scene);
  private peopleProps = createNightProps(this.scene,true);
  private rareProps = new RareEventSet(this.scene);
  private racingProps = new StreetRacingSet(this.scene);
  private heistProps = new HeistStreetSet(this.scene);
  private slackProps = new SlackStreetSet(this.scene);
  private classifiedProps = new ClassifiedStreetSet(this.scene);
  private nightlifeSet = new CityNightlifeSet(this.scene);
  private rampageProps = new RampageSet(this.scene);
  private emergencyProps: EmergencyResponseSet;
  private civicProps: CivicServiceSet;
  private containmentProps = createPoliceContainment(this.scene);
  private noScriptProps: NoScriptSet;
  private industrialProps: ReturnType<typeof createIndustrialSet>;
  private crimeProps = createCrimeProps(this.scene, model => this.lighting.apply(model));
  private openFileProps = createOpenFileProps(this.scene, model => this.lighting.apply(model));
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
    this.practicalLighting = new PracticalLighting(this.scene);
    // WebGL 2 guarantees only 16 fragment samplers. Reserve room for the sky,
    // street atlas, weather and district maps before allocating projected shadows.
    const limitedTextureUnits = this.renderer.capabilities.maxTextures < 24;
    this.graffiti = new GraffitiAtlas(this.renderer.capabilities.getMaxAnisotropy());
    this.regionalStreets=new RegionalStreets(this.scene,this.surfaceUniforms,this.graffiti,model=>this.lighting.apply(model));
    this.city = createCity(this.scene, this.surfaceUniforms, this.graffiti);
    this.atmosphere = new Atmosphere(this.scene, this.sun, this.surfaceUniforms, this.city.trees);
    this.scene.add(this.tracks.mesh);
    this.scene.add(this.weatherWakes.mesh);
    this.scene.add(this.overpass.root);
    this.leadRing.renderOrder = 2; this.scene.add(this.leadRing);
    this.homeFrontage = new SafehouseFrontage(this.scene,this.homeArt);
    this.venueFrontages = new VenueFrontages(this.scene);
    this.lighting = new CityLighting(this.scene, this.renderer, this.surfaceUniforms);
    this.lighting.apply(this.overpass.root);
    this.noScriptProps = new NoScriptSet(this.scene, model => this.lighting.apply(model));
    this.emergencyProps = new EmergencyResponseSet(this.scene, WORLD, object => this.lighting.apply(object));
    this.civicProps = new CivicServiceSet(this.scene, object => this.lighting.apply(object));
    this.trafficControls = new TrafficControlSet(this.scene, root => this.lighting.apply(root));
    this.workshopFrontage = new WorkshopFrontage(this.scene, model => this.lighting.apply(model));
    this.trains = new TrainFleet(this.scene, model => this.lighting.apply(model), this.graffiti.material());
    this.industrialProps = createIndustrialSet(this.scene, model => this.lighting.apply(model));
    this.violenceEffects = new ViolenceEffects(this.scene, WORLD);
    this.vehicleEffects = new VehicleEffects(this.scene, WORLD);
    this.streetDamage = new StreetDamageEffects(this.scene, WORLD, this.city.streetFixtures, this.surfaceUniforms);
    this.helicopterEffects = new HelicopterEffects(this.scene, !limitedTextureUnits);
    this.watercraftEffects = new WatercraftEffects(this.scene);
    this.marineWaterfront = createMarineWaterfront(); this.scene.add(this.marineWaterfront);
    this.lighting.apply(this.marineWaterfront);
    this.scene.add(this.player);
    this.weapons = new WeaponEffects(this.scene, model => this.lighting.apply(model), {
      clipMuzzle: (socket, x, z, y, clearance) => this.violenceEffects.clipMuzzle(socket, x, z, y, clearance),
      forwardClearance: (origin, dx, dz, range) => this.violenceEffects.weaponForwardClearance(origin, dx, dz, range),
    });

    this.composer = new EffectComposer(this.renderer);
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      target.depthTexture = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
    }
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.occlusion = new HorizonOcclusionPass(this.camera);
    this.composer.addPass(this.occlusion);
    this.grading = new ShaderPass(streetLighting);
    for (const key of ['uCloudNoise', 'uCloudOffset', 'uHarborSky', 'uWeatherMap', 'uWeatherBounds', 'uRain', 'uStorm', 'uBlizzard', 'uSnowCover'] as const)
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

    this.strikeArc = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.15, 24, 1, Math.PI / 2 - .85, 1.7), new THREE.MeshBasicMaterial({ color: COMPANION_MARKER, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
    this.strikeArc.rotation.x = -Math.PI / 2;
    this.scene.add(this.strikeArc);
    this.vehicleLighting = new VehicleLighting(this.scene, limitedTextureUnits);
    this.particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .65 }), 180);
    this.particleMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.streetLife = createStreetLife(this.scene);
    this.animals = createAnimals(this.scene);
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
    const partner = actor.id === 'partner-mara' ? 'mara' : actor.id === 'partner-kian' || actor.id === 'slack-npc-kian' ? 'kian' : undefined;
    const slack = slackLook(actor.id);
    const incident = actor.role === 'incident-hostile' || actor.role === 'incident-local';
    const rare = rareActor(state, actor.id);
    const crime = rare ? undefined : crimeActor(state, actor.id);
    const incidentLook = crime ? undefined : worldIncidentLook(state, actor.id) ?? civicActorLook(state, actor.id);
    const crimeLook = crime ? crimeAppearance(crime, actor.id) : incidentLook;
    const hired = rampageActor(state, actor.id);
    const industrial = industrialActor(state, actor.id);
    const cast = rare ?? industrial ?? (incident ? highActor(actor.id) ?? storyActor(actor.id) ?? nightActor(state, actor.id) : undefined);
    const patrol = !!actor.pursuit?.carId;
    const docker = !!state.yard && actor.id.startsWith('m11-docker-');
    const dockWatch = actor.id.startsWith('m11-watch-');
    // Crown Armored's response crew wear the company's slate guard uniform.
    const crownGuard = actor.id.startsWith(ARMORED_RESPONDER_PREFIX);
    // A private seller from the Evening Register keeps their own coat and complexion.
    const seller = actor.id.startsWith('classified-seller-') ? classifiedSellerLook(state, actor.id) : undefined;
    const robberyLook = noScriptActorLook(actor.id);
    const recordsLiaison = actor.id.startsWith(OPEN_FILE_INVESTIGATOR_ID);
    const outfit = slack?.outfit ?? (hired ? 'guard' : crimeLook?.variant ?? (industrial ? industrial.behavior === 'local' ? 'worker' : 'guard' : dockWatch || crownGuard ? 'guard' : docker ? 'worker' : patrol && !actor.pursuit?.plainclothes ? 'patrol' : actor.role === 'guard' || actor.role === 'officer' || actor.role === 'worker' ? actor.role : 'civilian'));
    const costume = rare ? rareAppearance(rare.event,rare.name,rare.wardrobe) : cast && nightAppearance(state.night.active?.id ?? '',cast.name,actor.role==='incident-local');
    const storyLook = (actor.id.startsWith('story-') || actor.id.startsWith('hw-rider-')) && cast ? storyCostume(cast.name) : undefined;
    const body = partner ? createOutfitCharacter(partner, state.wardrobe.equipped[partner])
      : createCharacterMesh(slack?.color ?? (recordsLiaison ? 0x52545c : undefined) ?? robberyLook?.color ?? seller?.color ?? hired?.color ?? crime?.color ?? incidentLook?.color ?? storyLook?.[0] ?? cast?.color ?? (crownGuard ? 0x3a4450 : docker ? actor.id.endsWith('1') ? 0xaa8152 : 0x568188 : actor.role === 'guard' ? 0x506270 : actor.role === 'officer' ? 0x2b3440 : 0x70887e), outfit, robberyLook?.wardrobe ?? seller?.wardrobe ?? crimeLook?.wardrobe ?? storyLook?.[1] ?? costume?.wardrobe, slack?.skin ?? robberyLook?.skin ?? seller?.skin ?? crimeLook?.skin ?? storyLook?.[2] ?? costume?.skin, undefined, undefined, actor.pursuit?.agency);
    if (rare) dressRareActor(body, rare.event, actor.id);
    const civic = civicCrew(state, actor.id);
    if (civic) dressCivicActor(body, civic);
    if (worldIncidentActor(state, actor.id)?.role === 'firefighter') dressIncidentFirefighter(body);
    group.add(body);
    const color = hired?.color ?? (recordsLiaison ? 0xd67972 : actor.role === 'officer' ? 0x8fb4e6 : COMPANION_MARKER);
    const groundMaterial = (opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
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
    const health = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .13), overlay(color)); health.renderOrder = 10; health.position.z = .01;
    const awareness = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .09), overlay(0xd6d5df)); awareness.position.set(0, -.22, .01); awareness.renderOrder = 10;
    const indicatorGeometry = new THREE.BufferGeometry(); indicatorGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, .35, 0, -.29, -.22, 0, .29, -.22, 0], 3));
    const indicator = new THREE.Mesh(indicatorGeometry, overlay(color)); indicator.material.side = THREE.DoubleSide; indicator.position.y = .55; indicator.renderOrder = 10;
    let partnerRing: EncounterView['partnerRing'], partnerAid: EncounterView['partnerAid'];
    if (partner) {
      partnerRing = new THREE.Mesh(new THREE.RingGeometry(.94, 1.04, 28), groundMaterial(.7));
      partnerRing.rotation.x = -Math.PI / 2; partnerRing.position.y = .29;
      group.add(partnerRing);
      const aidGeometry = new THREE.BufferGeometry();
      aidGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
        -.09,-.31,0, .09,-.31,0, .09,.31,0, -.09,-.31,0, .09,.31,0, -.09,.31,0,
        -.31,-.09,0, .31,-.09,0, .31,.09,0, -.31,-.09,0, .31,.09,0, -.31,.09,0,
      ], 3));
      partnerAid = new THREE.Mesh(aidGeometry, overlay(0xf2bdcb));
      partnerAid.material.side = THREE.DoubleSide; partnerAid.position.y = .55; partnerAid.renderOrder = 11; partnerAid.visible = false;
      status.add(partnerAid);
    }
    status.add(backdrop, health, awareness, indicator); this.lighting.apply(body); this.scene.add(group);
    return { group, body, status, backdrop, health, awareness, cone, warning, indicator, gait: 0,
      partnerLook: partner ? `${partner}/${state.wardrobe.equipped[partner]}` : undefined, partnerRing, partnerAid,
      nightId: incident && !crime && !rare && !hired && !partner ? state.night.active?.id : undefined,
      maxHealth: partner ? 100 : hired?.maxHealth ?? crime?.maxHealth ?? (cast && 'hp' in cast ? cast.hp : actor.id.startsWith('story-') ? Math.max(1,actor.health) : undefined) ?? (actor.role==='worker' ? 100 : 60) };
  }

  private updateEncounterActors(state: GameState, dt: number, alpha: number, titleMode: boolean): void {
    const ids = new Set<string>();
    for (const actor of state.peds) {
      if (actor.id.startsWith('emergency-crew-')) continue;
      ids.add(actor.id);
      const partner = actor.id === 'partner-mara' ? 'mara' : actor.id === 'partner-kian' ? 'kian' : undefined;
      let view = this.encounterActors.get(actor.id);
      if (view && partner && view.partnerLook !== `${partner}/${state.wardrobe.equipped[partner]}`) {
        disposeModel(view.group); this.encounterActors.delete(actor.id); view = undefined;
      }
      if (!view) { view = this.createEncounterActor(actor,state); this.encounterActors.set(actor.id, view); }
      const incidentHostile = actor.role === 'incident-hostile';
      const crime = crimeActor(state, actor.id);
      const hired = rampageActor(state, actor.id), rangedWeapon = hired?.weapon ?? crime?.weapon;
      const dockWatch = actor.id.startsWith('m11-watch-');
      const riding = actor.mode === 'riding', guard = actor.role === 'guard', officer = actor.role === 'officer', hostile = guard || officer || incidentHostile;
      // Marr's men read as two figures under the frontage until the trap springs.
      const lurking = officer && actor.mode === 'waiting';
      const vehicle = riding ? this.actors.get(actor.vehicleId ?? '') : undefined;
      const previous = actor.previous;
      const x = vehicle?.position.x ?? THREE.MathUtils.lerp(previous.x, actor.x, alpha);
      const z = vehicle?.position.z ?? THREE.MathUtils.lerp(previous.z, actor.z, alpha);
      const heading = angleLerp(previous.heading, actor.heading, alpha);
      const serviceGround = view.body.userData.civicEquipment || view.body.userData.incidentFireKit;
      view.group.position.set(x, serviceGround && !riding ? streetWorkGroundHeight(x, z) - .03 : noScriptFloorAt(actor), z);
      view.group.visible = !titleMode;
      view.body.visible = !riding && actor.id !== 'rare-k06-ram'; view.body.rotation.y = -heading;
      if (partner) { view.body.rotation.set(0, -heading, 0); view.body.position.set(0, 0, 0); }
      view.body.scale.setScalar(1);
      if (partner) applyBodyShape(view.body, bodyShape(state, partner));
      view.gait += dt * (actor.moving ? actor.mode === 'chase' || actor.mode === 'following' ? 13 : 7 : 0);
      poseCharacter(view.body, view.gait, actor.moving ? 1 : 0, actor.mode === 'chase');
      const searching = actor.searchTimer > 0 && (actor.attention?.action === 'scan' || actor.attention?.action === 'investigate');
      const partnerTarget = partner && state.partner?.threatId ? state.peds.find(ped => ped.id === state.partner!.threatId) : undefined;
      const partnerMelee = !!partnerTarget && Math.hypot(partnerTarget.x - actor.x, partnerTarget.z - actor.z) <= 2.2;
      const partnerArmed = !!partner && !partnerMelee && state.partner?.status === 'defending' && actor.health > 0 && !riding;
      const aiming = partnerArmed || actor.pursuit?.action === 'aim' || actor.pursuit?.action === 'contain' || !!rangedWeapon && actor.mode === 'windup';
      const recoil = this.reducedMotion ? 0 : partnerArmed ? THREE.MathUtils.clamp(actor.actionTimer / .2, 0, 1) : rangedWeapon
        ? THREE.MathUtils.clamp((actor.attackCooldown - (hired ? 2.44 : 2.24)) / .16, 0, 1) : (actor.pursuit?.recoil ?? 0) / .16;
      const drawn = actor.health > 0 && (aiming || recoil > 0 || !!rangedWeapon);
      const windupDuration = crime ? crime.weapon ? 1.1 : .8 : .6;
      const strikeStart = crime ? 1.17 : .72;
      const tactics = combatTacticsPose(actor);
      const tacticalCover = tactics?.inCover ? { low: tactics.low, exposure: tactics.exposed ? 1 : 0, peekSide: 0 } : undefined;
      const restraining = actor.id === state.wanted.arrestingOfficerId && (actor.pursuit?.action === 'restrain' || state.wanted.captureTimer > 0);
      poseCharacterAction(view.body, { windup: !aiming && actor.mode === 'windup' ? actor.actionTimer / windupDuration : 0, stunned: actor.mode === 'stunned' || actor.stunTimer > 0, downed: actor.mode === 'downed', retreating: actor.mode === 'retreat', strike: partnerMelee ? actor.actionTimer / .2 : !partner && !actor.pursuit && !rangedWeapon && actor.mode === 'chase' && actor.attackCooldown > strikeStart ? (actor.attackCooldown - strikeStart) / .18 : 0,
        tackling: actor.pursuit?.action === 'tackle', restraining, cover: tacticalCover, armed: drawn, weaponMode: drawn ? 'hitscan' : undefined, recoil,
        reloading: partnerArmed && (state.partner?.reloadUntil ?? 0) > state.time,
        sneaking: !!partner && !riding && state.foot.sneaking && !partnerArmed && state.partner?.order === 'follow',
        searching: searching && !actor.moving, circling: actor.mode === 'chase' && actor.attention?.action === 'circle' });
      if (partner) poseCharacterWeapon(view.body, partnerArmed ? 'sidearm' : 'unarmed', recoil,
        partnerArmed && (state.partner?.reloadUntil ?? 0) > state.time);
      if (actor.pursuit?.carId) poseCharacterWeapon(view.body, drawn ? 'service-pistol' : 'unarmed', recoil);
      if (crime) poseCharacterWeapon(view.body, crime.revealed && actor.health > 0 ? crime.weapon ?? 'unarmed' : 'unarmed', recoil);
      if (hired) poseCharacterWeapon(view.body, actor.health > 0 ? hired.weapon ?? 'unarmed' : 'unarmed', recoil);
      if (dockWatch) poseCharacterWeapon(view.body, state.retaliation?.alarm && actor.health > 0 ? 'sidearm' : 'unarmed');
      const rare = rareActor(state,actor.id);
      if (rare) updateRareActorEquipment(view.body,state,rare.event);
      if (rare && actor.mode === 'waiting' && actor.health > 0 && actor.stunTimer <= 0)
        poseRareActor(view.body, rare.pose, state.time, this.reducedMotion,rare.event==='M01'?.91:.53);
      const incidentPose = actor.role === 'incident-local' && actor.health > 0 && !riding ? worldIncidentActor(state, actor.id)?.pose : undefined;
      if (incidentPose) poseRareActor(view.body, incidentPose, state.time, this.reducedMotion, .34);
      const civic = civicCrew(state, actor.id);
      if (civic) poseCivicActor(view.body, actor, civic, state.time, this.reducedMotion,
        state.civic?.scenes.find(scene => scene.crew.includes(civic))?.signal?.cabinet);
      const spraying = state.worldIncidents?.scene?.cast.find(cast => cast.id === actor.id)?.spray;
      if (spraying && actor.health > 0 && actor.stunTimer <= 0 && !actor.reaction && !riding) poseIncidentSpray(view.body, spraying.target);
      poseNoScriptActor(view.body, actor, state, this.reducedMotion);
      poseNoScriptOfficer(view.body, actor);
      if (actor.id==='story-foreman') {
        const drawn=actor.health>0 && actor.mode!=='retreat' && actor.mode!=='downed';
        const recoil=this.reducedMotion?0:THREE.MathUtils.clamp((actor.attackCooldown-3.24)/.16,0,1);
        poseCharacterWeapon(view.body,drawn?'sidearm':'unarmed',recoil);
      }
      view.status.quaternion.copy(this.camera.quaternion); view.status.position.y = riding ? 3.7 : 3.2;
      const health = THREE.MathUtils.clamp(actor.health / view.maxHealth, 0, 1);
      const effect = state.combat.statuses.find(status => status.targetKind === 'npc' && status.targetId === actor.id);
      const statusColor = effect?.kind === 'stun' ? 0xc8bbd5 : effect?.kind === 'burn' ? 0xf27853 : undefined;
      view.backdrop.visible = view.health.visible = health < 1 || statusColor !== undefined;
      view.health.scale.x = Math.max(.001, health); view.health.position.x = -1.2 + health * 1.2;
      const responder = crime?.role === 'responder';
      const healthColor = health < .3 || incidentHostile ? 0xff7860 : officer || responder ? 0x9fc0ef : COMPANION_MARKER;
      view.health.material.color.setHex(statusColor ?? healthColor);
      const downed = actor.mode === 'downed';
      if (partner && riding && vehicle) {
        const body = vehicle.userData.visualBody as string | undefined;
        const bike = body === 'motorcycle' || body === 'scooter', convertible = body === 'convertible';
        // Open vehicles show the actual partner in the rear saddle or passenger seat.
        // Closed cabins retain the same hidden-occupant presentation as story passengers.
        if (bike || convertible) {
          const length = Number(vehicle.userData.length), width = Number(vehicle.userData.width);
          const scale = .78, localX = bike ? 0 : width * .2, localZ = bike ? length * .25 : length * .08;
          const seatY = bike ? .99 : Number(vehicle.userData.height) * .43 + .17;
          view.body.visible = true; view.body.scale.setScalar(scale);
          view.body.position.set(Math.cos(heading) * localX - Math.sin(heading) * localZ,
            seatY - .78 * scale, Math.sin(heading) * localX + Math.cos(heading) * localZ);
          if (bike) poseCharacterRiding(view.body, length, body === 'scooter');
          else poseCharacterHelm(view.body, false, 0);
          const rig = view.body.userData.characterRig as { leftArm: THREE.Bone; rightArm: THREE.Bone; leftForearm: THREE.Bone; rightForearm: THREE.Bone } | undefined;
          if (rig) {
            // A passenger rests their hands instead of reaching for a second steering wheel.
            for (const arm of [rig.leftArm, rig.rightArm]) { arm.rotation.x = .32; arm.scale.setScalar(1); }
            for (const forearm of [rig.leftForearm, rig.rightForearm]) forearm.rotation.x = -.45;
          }
        }
      }
      const intake = harvesterIntake(actor, state.time);
      if (intake) {
        const p = intake.progress * intake.progress * (3 - 2 * intake.progress);
        view.body.visible = !this.reducedMotion && p < 1;
        view.body.scale.setScalar(1 - p);
        view.group.position.set(intake.x + intake.dx * p * 1.1, Math.sin(p * Math.PI) * .18, intake.z + intake.dz * p * 1.1);
      }
      view.status.visible = !state.yard && (!downed || !!partner) && !lurking && (!crime || crime.revealed) && (!dockWatch || !!state.retaliation?.alarm);
      if (partner) {
        view.status.position.y = downed ? 1.5 : riding ? 3.7 + (state.vehicles.find(car => car.id === actor.vehicleId)?.flight?.altitude ?? 0) : 2.8;
        view.backdrop.visible = view.health.visible = !downed;
        if (view.partnerAid) view.partnerAid.visible = downed;
        if (view.partnerRing) {
          view.partnerRing.visible = !riding;
          view.partnerRing.material.color.setHex(downed ? 0xe9b0be : COMPANION_MARKER);
          view.partnerRing.scale.setScalar(downed ? 1.25 : 1);
        }
      }
      view.awareness.visible = guard && actor.awareness > .08 && actor.mode !== 'retreat' && !downed;
      view.awareness.scale.x = Math.max(.001, actor.awareness); view.awareness.position.x = -1.2 + actor.awareness * 1.2;
      const alert = !searching && (actor.mode === 'chase' || actor.mode === 'windup');
      view.indicator.visible = !!partner && !downed || responder || actor.role === 'worker' || (hostile && (alert || searching || aiming));
      view.indicator.material.color.setHex(responder ? 0x8fb4e6 : hostile ? alert || aiming ? 0xf26a4b : 0x8fb4e6 : COMPANION_MARKER);
      view.indicator.rotation.z = !hostile && actor.mode === 'waiting' ? Math.PI : 0;
      view.warning.visible = !partner && actor.mode === 'windup' && (!crime || crime.revealed); view.warning.rotation.z = -heading;
      const committed = incidentHostile && actor.mode === 'windup' && actor.actionTimer <= .32 && (industrialActor(state,actor.id) ?? nightActor(state,actor.id))?.behavior === 'bruiser';
      view.warning.material.color.setHex(aiming || committed ? 0xffa193 : 0xf06b50);
      view.warning.scale.setScalar(committed ? 1.08 : .75 + (1 - Math.min(1, actor.actionTimer / windupDuration)) * .25);
      view.cone.visible = guard && !['stunned', 'retreat', 'downed'].includes(actor.mode);
      if (isNoScriptActor(actor.id)) {
        view.status.visible = actor.health > 0 && (health < 1 || statusColor !== undefined);
        view.indicator.visible = view.warning.visible = view.cone.visible = false;
      }
      if (view.cone.visible) {
        view.cone.material.color.setHex(alert ? 0xf0855c : 0xd6d5df); view.cone.material.opacity = .07 + actor.awareness * .08;
        const data = view.cone.geometry.attributes.position as THREE.BufferAttribute;
        data.setXYZ(0, 0, 0, 0);
        const cover = sightCover(x, z, M03_ENCOUNTER.guardSightRange, state);
        for (let i = 0; i <= CONE_SEGMENTS; i++) {
          const angle = heading - M03_ENCOUNTER.guardHalfAngle + i / CONE_SEGMENTS * M03_ENCOUNTER.guardHalfAngle * 2;
          const dx = Math.sin(angle), dz = -Math.cos(angle), length = sightDistance(x, z, dx, dz, M03_ENCOUNTER.guardSightRange, state, cover);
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
          view.status.visible = view.cone.visible = view.warning.visible = false;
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
      disposeModel(view.group); this.encounterActors.delete(id);
    }
    for (const [id, mesh] of this.chapterContacts) {
      if (id!=='yardCrew') {
        const relocated=state.story.mercer==='moved' && (state.story.stage==='m06_sign'||state.story.stage==='m06_meal'||state.rewardLedger.includes('m06_pay'));
        const chairSide=state.campaign.courtesy==='done'?39.4:55;
        mesh.position.set(relocated ? PLACES.counter.x+(id==='inez'?3:-2) : id==='inez'?35:chairSide,0,relocated?PLACES.counter.z-1:40.8);
      }
      mesh.visible = id === 'yardCrew' ? state.campaign.yardProtected && !yardEvacuating(state.regional) && dispatchOffice(state.regional).clerk==='Denny' : state.campaign.m02Complete;
      poseCharacter(mesh, 0, 0);
    }
  }

  capturePrevious(state: GameState): void {
    this.previous.clear();
    this.weapons.captureFlights(state); this.violenceEffects.captureProjectiles(state);
    const room = state.safehouse.inside, venue = state.venue;
    this.interiorPrevious = room ? { key: 'home/' + room.room, x: room.x, z: room.z, heading: state.player.heading }
      : venue ? { key: 'venue/' + venue.venueId, x: venue.x, z: venue.z, heading: state.player.heading } : null;
    for (const vehicle of state.vehicles) this.previous.set(vehicle.id, { x: vehicle.x, z: vehicle.z, heading: vehicle.heading,
      altitude: vehicle.flight?.altitude, pitch: vehicle.flight?.pitch, roll: vehicle.flight?.roll });
    this.previous.set('player', { x: state.player.x, z: state.player.z, heading: state.player.heading });
    this.venueInterior?.capturePool(state);
  }

  // Interior local pose at the last fixed step; rooms draw at the display rate like the street (#118).
  private viewShift = 0;
  private interiorPrevious: { key: string; x: number; z: number; heading: number } | null = null;
  private interiorPose(state: GameState, key: string, x: number, z: number, alpha: number): { x: number; z: number; heading: number } {
    const before = this.interiorPrevious, heading = state.player.heading;
    // Doors, stairs and room changes snap instead of sliding across the cut.
    if (!before || before.key !== key || Math.hypot(before.x - x, before.z - z) > 1.5) return { x, z, heading };
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    return { x: THREE.MathUtils.lerp(before.x, x, t), z: THREE.MathUtils.lerp(before.z, z, t), heading: angleLerp(before.heading, heading, t) };
  }

  private poolView: PoolPresentation | null = null;
  /** The pool controller's presentation for the coming frames. */
  setPoolView(view: PoolPresentation | null): void { this.poolView = view; }
  /** Pointer to the Taproom table frame, once the table fills the view. */
  poolTableAt(clientX: number, clientY: number): { x: number; y: number } | null {
    return this.venueInterior?.poolTableAt(clientX, clientY, this.renderer.domElement.getBoundingClientRect()) ?? null;
  }
  poolScreen(x: number, y: number): { x: number; y: number } | null {
    return this.venueInterior?.poolScreen(x, y, this.renderer.domElement.getBoundingClientRect()) ?? null;
  }
  poolReady(side: PoolSide, state: GameState): boolean { return this.venueInterior?.poolReady(side, state) ?? false; }
  get poolPortrait(): boolean { return poolPortrait(this.container.clientWidth, this.container.clientHeight); }

  releaseFerryPapers(time:number):void {this.stormSites.releasePapers(time);}

  snapToPlayer(state: GameState): void {
    this.animals.clear();
    this.nightProps.clear(); this.peopleProps.clear(); this.rareProps.clear();
    for (const [id,view] of this.encounterActors) {
      if (view.nightId || id.startsWith('rare-') || id.startsWith('industrial-')) { disposeModel(view.group); this.encounterActors.delete(id); }
    }
    this.weapons.clear();
    this.tracks.clear();
    this.vehicleLighting.clear();
    this.practicalLighting.clear();
    this.helicopterEffects.clear();
    this.watercraftEffects.clear();
    this.vehicleSuspension.clear();
    const ride = this.railwayExterior(state) ? railRidePose(state) : undefined;
    const p = ride ?? activePosition(state);
    const aircraft = state.vehicles.find(car => car.id === state.player.vehicleId)?.flight;
    this.focus.set(p.x, ride ? ride.y + .8 : (aircraft?.altitude ?? 0) * .70, p.z);
    this.viewHeight = this.playViewHeight(state,railTrain(state)?.speed ?? 0) + (aircraft?.altitude ?? 0) * .32;
    this.cameraHeight = 150;
    this.cameraDepth = ride || aircraft && aircraft.altitude > 4 ? 78 : this.railAwareCameraDepth(p,
      streetCameraDepth(p, playableWorld(state,WORLD), this.cameraHeight, this.reducedMotion ? 48 : 78));
    this.previous.clear(); this.interiorPrevious = null;
    this.shake = 0;
    this.violenceEffects.clear(); this.vehicleEffects.clear(); this.streetDamage.clear(); this.particlePool.length = 0;
    this.weaponPresentation.reset();
    this.pendingPresentationEvents.length = 0;
    this.playerStride = 0; this.playerGait = 0;
    poseCharacter(this.player, 0, 0);
    this.updateCamera();
  }

  setQuality(quality: 'high' | 'low'): void {
    this.quality = quality;
    this.weapons.configureQuality(quality);
    const high = quality === 'high';
    // Performance mode renders the scene at three-quarter scale (the HUD stays crisp) and drops the
    // per-pixel extras: sky reflections, the rim light and moving shadow maps.
    // Nearby practical lamps and vehicle signals keep casting real light in both modes.
    this.renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 1.75) : Math.min(devicePixelRatio, 1) * .75);
    this.lighting.setReflections(high);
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
    if (this.pendingPresentationEvents.length >= 512) this.pendingPresentationEvents.shift();
    this.pendingPresentationEvents.push({ kind: 'street', event, inVehicle });
    // Crowd panic comes from the simulation's gunfire report; this is camera feedback only.
    if (event.weaponFx?.kind === 'blast' && !this.reducedMotion) {
      const distance = Math.hypot((event.x ?? this.focus.x) - this.focus.x, (event.z ?? this.focus.z) - this.focus.z);
      this.shake = Math.max(this.shake, .26 / (1 + distance * .065));
    }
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
    if (this.pendingPresentationEvents.length >= 512) this.pendingPresentationEvents.shift();
    this.pendingPresentationEvents.push({ kind: 'combat', event });
    this.vehicleEffects.configure({ quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.vehicleEffects.event(event);
    if (this.reducedMotion) return;
    if (event.key === 'weapon_fired' && event.shot) this.shake = Math.max(this.shake, WEAPONS[event.shot.weapon].impactStrength * .14);
    if (event.key === 'police_tackle_land') this.shake = Math.max(this.shake, .19);
    if (event.effect?.kind === 'explosion') {
      const distance = Math.hypot((event.x ?? this.focus.x) - this.focus.x, (event.z ?? this.focus.z) - this.focus.z);
      this.shake = Math.max(this.shake, Math.min(.28, event.effect.radius * .025) / (1 + distance * .065));
    }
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

  private clearClothingRider(): void {
    if (this.ridingCharacter) disposeModel(this.ridingCharacter);
    this.ridingCharacter = undefined; this.ridingVehicle = undefined;
    this.ridingVehicleId = ''; this.ridingLook = '';
  }

  private updateClothingRider(state: GameState, vehicle: VehicleState, mesh: THREE.Group): void {
    const lead = activeProtagonist(state), outfitId = state.wardrobe.equipped[lead], look = `${lead}/${outfitId}`;
    if (!this.ridingCharacter || this.ridingLook !== look || this.ridingVehicle !== mesh) {
      this.clearClothingRider();
      this.ridingCharacter = createOutfitCharacter(lead, outfitId); this.ridingLook = look;
      this.ridingVehicle = mesh; this.ridingVehicleId = vehicle.id;
      // The existing sprung chassis supplies all steering lean and road movement.
      (mesh.getObjectByName('watercraft-hull') ?? mesh.getObjectByName('sprung-chassis') ?? mesh).add(this.ridingCharacter);
      this.lighting.apply(this.ridingCharacter);
      const scale = .78, length = mesh.userData.length as number;
      this.ridingCharacter.scale.setScalar(scale);
      const vessel = watercraftProfile(vehicle.modelId);
      const driverSeat = mesh.userData.driverSeat as { x: number; y: number; z: number } | undefined;
      if (vessel) this.ridingCharacter.position.set(vessel.helm[0], vessel.helm[1] - .78 * scale, vessel.helm[2]);
      else if (driverSeat) this.ridingCharacter.position.set(driverSeat.x, driverSeat.y - .78 * scale, driverSeat.z);
      else this.ridingCharacter.position.set(0, .99 - .78 * scale, length * .025);
      if (driverSeat) poseCharacterHelm(this.ridingCharacter, false, 0);
      else if (!vessel) poseCharacterRiding(this.ridingCharacter, length, mesh.userData.visualBody === 'scooter');
    }
    applyBodyShape(this.ridingCharacter, bodyShape(state, lead));
    const vessel = watercraftProfile(vehicle.modelId);
    if (vessel) {
      poseCharacterHelm(this.ridingCharacter, vessel.hull === 'jet-ski', this.reducedMotion ? 0 : vehicle.steering);
      const operator = mesh.getObjectByName('watercraft-operator'); if (operator) operator.visible = false;
    } else setVehicleRiderVisible(mesh, false);
  }

  render(state: GameState, input: GameInput, dt: number, alpha: number, titleMode: boolean, paused: boolean, climate: ClimateFrame = climateAt(state.time, true)): void {
    this.renderer.info.reset();
    if (paused) dt = 0;
    this.trafficControls.root.visible = titleMode || !state.venue && !state.safehouse.inside && !state.lottery?.vacation.trip;
    this.coverGuidance.update(state, !titleMode && !paused);
    const railExterior = titleMode || this.railwayExterior(state);
    this.trains.setVisible(railExterior && !!state.rail);
    if (!titleMode && state.lottery?.vacation.trip) {
      this.clearClothingRider();
      this.vacationIsland ??= new VacationIsland();
      this.vacationIsland.draw(this.renderer, state, this.container.clientWidth, this.container.clientHeight, this.zoom, dt,
        this.reducedMotion, this.reducedFlashes, this.quality);
      return;
    }
    if (this.vacationIsland) { this.vacationIsland.dispose(); this.vacationIsland = undefined; }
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
    if(!titleMode && state.friday && ['travel','load','settle','practice'].includes(state.friday.stage) && !this.fridayFreight){
      this.fridayFreight=new FridayFreight();this.lighting.apply(this.fridayFreight.root);this.scene.add(this.fridayFreight.root);
    }
    if(this.fridayFreight){this.fridayFreight.update(state);if(titleMode)this.fridayFreight.root.visible=false;}
    if (this.yardSet) this.yardSet.root.visible = !titleMode && !!(state.yard || yardFloor);
    if (!titleMode && state.venue) {
      this.clearClothingRider();
      this.venueInterior ??= new VenueInterior();
      this.venueInterior.poolView=this.poolView;
      this.venueInterior.draw(this.renderer,state,this.container.clientWidth,this.container.clientHeight,this.zoom,this.reducedMotion,this.reducedFlashes,alpha,
        this.interiorPose(state,'venue/'+state.venue.venueId,state.venue.x,state.venue.z,alpha));
      return;
    }
    if (this.venueInterior) { this.venueInterior.dispose(); this.venueInterior = undefined; }
    if (!titleMode && state.safehouse.inside) {
      this.clearClothingRider();
      this.homeInterior ??= new SafehouseInterior(this.homeArt);
      const room = state.safehouse.inside!;
      this.homeInterior.draw(this.renderer, state, this.container.clientWidth, this.container.clientHeight, this.zoom,
        this.interiorPose(state, 'home/' + room.room, room.x, room.z, alpha));
      return;
    }
    this.homeFrontage.update(state, this.focus, dt, titleMode);
    this.venueFrontages.update(state,this.focus,titleMode);
    this.workshopFrontage.update(state,this.focus,titleMode);
    this.time += dt;
    const time = this.time;
    const december = isDecember(state.regional?.finale), farShore = isFarShore(state.regional?.finale);
    // The epilogue island replaces part of the harbor. Hide presentation, never delete saved hulls.
    if (farShore && !this.farShorePresentation) this.vehicleEffects.clear();
    this.farShorePresentation = farShore;
    this.marineWaterfront.visible = !farShore;
    const vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    const railRide = !titleMode && railExterior ? railRidePose(state, alpha) : undefined;
    const ridingTrain = railRide ? railTrain(state) : undefined;
    const ridingBike = !!vehicle && !(farShore && vehicle.marine) && (['motorcycle', 'scooter', 'watercraft'].includes(resolveVehicleModel(vehicle).visual.body)
      || vehicle.modelId === 'garrison-jeep' || vehicle.modelId === 'garrison-recon');
    if (!ridingBike || this.ridingVehicleId && this.ridingVehicleId !== vehicle?.id) this.clearClothingRider();
    const pos = activePosition(state);
    this.actRooms.update(pos,!titleMode&&!state.yard);
    this.stormSites.update(pos,state,vehicle,!titleMode&&!state.yard?state.regional?.storm:undefined);
    this.recoveryLane.update(state,pos,this.reducedMotion||this.reducedFlashes,titleMode);
    if(!titleMode)this.regionalStreets.update(pos,stageForChapter(chapterNumber(state.regional)),{
      morning:!state.city.freeRoam&&regionalMorning(state.regional),canteenOpen:canteenServing(state),time:state.time,
      summer:climate.season==='summer',closingAge:charterClosingAge(state.regional,state.time),
      still:this.reducedMotion,steady:this.reducedFlashes,casesReady:state.regional?.beat==='cases',
    });
    if (!titleMode && !this.county && (pos.x>COUNTY_EDGE-140 || [COUNTY.municipal,COUNTY.switchyard].some(p=>Math.hypot(p.x-pos.x,p.z-pos.z)<110))) this.county=createBellwether(this.scene,map=>{this.grading.uniforms.countyReflectance.value=map;},this.surfaceUniforms);
    this.county?.update(state,!!input.horn,this.reducedMotion ? 0 : windAt(climate,state.time),climate.season);
    const speed = vehicle ? Math.abs(vehicle.speed) : ridingTrain?.speed ?? 0;
    const wetSurface = surfaceLevel(climate, state.time, 'wet'), snowSurface = surfaceLevel(climate, state.time, 'snow');
    this.tracks.begin(state.time, wetSurface, snowSurface);
    this.weatherWakes.begin(state.time, wetSurface, snowSurface, windAt(climate, state.time), this.quality === 'low', this.reducedMotion || titleMode);
    // Vehicles are culled before the camera moves this frame. Pad by last frame's camera travel,
    // then widen to the moved camera below, so every pass shares one conservative envelope (#97).
    const before = this.groundViewBounds(), pad = .5 + this.viewShift * 1.5;
    const view = { minX: before.minX - pad, maxX: before.maxX + pad, minZ: before.minZ - pad, maxZ: before.maxZ + pad };
    const alive = new Set<string>();
    for (const entity of state.vehicles) {
      alive.add(entity.id);
      let mesh = this.actors.get(entity.id);
      // An airborne aircraft can project into the frame with its ground point outside it.
      const margin = 32 + (entity.flight?.altitude ?? 0) * .8;
      const visible = !(farShore && entity.marine) && (entity.id === state.player.vehicleId
        || entity.x >= view.minX - margin && entity.x <= view.maxX + margin && entity.z >= view.minZ - margin && entity.z <= view.maxZ + margin);
      if (mesh) mesh.visible = visible;
      if (!visible) continue;
      const slip=state.county.work;
      const bedLoad=slip?.vehicleId===entity.id && slip.phase==='deliver' && (slip.kind==='fruit' || slip.kind==='milk')?slip.kind:countyBedLoad(entity.id);
      // Petra's Roan wears its donated parts, and they change as the story fits or strips them.
      // LE10's flatbed carries Veda's piece as the story has it configured, marked by the road.
      const look = entity.id === LE05_CAR ? le05Look(state) : entity.id.startsWith(LE10_FLAT) ? le10Look(state) : '';
      const fridayDriver=entity.id===FRIDAY.lift.id&&entity.driver==='player'?'kian':undefined;
      const appearanceSeed = vehicleAppearanceSeed(entity), exactPaint = !!entity.workshop && entity.workshop.paint !== 'original';
      // The operator changes generated cabin, seat and trim geometry, so it is part of the mesh identity.
      // Owned road cars retain their standard cabin and trim when the other lead keeps the keys.
      const operator = fridayDriver??(!entity.workshop && (entity.driver === 'mara' || entity.driver === 'kian') ? entity.driver : undefined);
      if (mesh && (mesh.userData.operator !== operator || mesh.userData.kind !== entity.kind || mesh.userData.modelId !== resolveVehicleModel(entity).id || mesh.userData.color !== entity.color || mesh.userData.bedLoad!==bedLoad
        || mesh.userData.variation !== appearanceSeed || !!mesh.userData.exactPaint !== exactPaint || (mesh.userData.look ?? '') !== look)) {
        if (this.ridingVehicle === mesh) this.clearClothingRider();
        disposeModel(mesh); this.actors.delete(entity.id); mesh = undefined;
      }
      if (!mesh) {
        mesh = createVehicleMesh(entity.kind, entity.color, entity.modelId, bedLoad, operator,
          appearanceSeed, exactPaint, this.graffiti);
        mesh.userData.operator=operator;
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
        if (look) { if (entity.id === LE05_CAR) dressDonatedParts(mesh, look); else dressSculpture(mesh, look); }
        mesh.userData.look = look;
        this.lighting.apply(mesh); this.actors.set(entity.id, mesh); this.scene.add(mesh);
      }
      const previous: Pose = this.previous.get(entity.id) ?? entity;
      const altitude = entity.flight ? THREE.MathUtils.lerp(previous.altitude ?? entity.flight.previousAltitude, entity.flight.altitude, alpha) : 0;
      // Apron paving tops out at .18m; keep the thin skid shoes on that surface.
      const waterHeight = entity.marine ? WATERCRAFT_SURFACE_Y + (this.reducedMotion ? 0 : THREE.MathUtils.lerp(entity.marine.previousBob, entity.marine.bob, alpha)) : 0;
      mesh.position.set(THREE.MathUtils.lerp(previous.x, entity.x, alpha), entity.marine ? waterHeight : (entity.flight ? .18 : .035) + altitude, THREE.MathUtils.lerp(previous.z, entity.z, alpha));
      mesh.rotation.y = -angleLerp(previous.heading, entity.heading, alpha);
      if (!entity.flight && !entity.marine && dt > 0 && !titleMode && Math.abs(entity.speed) > .2 && Math.abs(entity.x-pos.x) < 50 && Math.abs(entity.z-pos.z) < 50
          && (wetSurface > .52 || snowSurface > .08)) {
        const heading = -mesh.rotation.y, rightX = Math.cos(heading), rightZ = Math.sin(heading);
        const width = mesh.userData.width as number, rear = (mesh.userData.length as number) * .32;
        const single = mesh.userData.visualBody === 'motorcycle' || mesh.userData.visualBody === 'scooter';
        const axle = single ? 0 : Math.max(.24, width / 2 - .15);
        const x = mesh.position.x - rightZ * rear, z = mesh.position.z + rightX * rear;
        this.tracks.contact(entity.id, x, z, heading, axle);
        this.weatherWakes.contact(entity.id, x, z, heading, axle, entity.vx, entity.vz, Math.abs(entity.speed), entity === vehicle);
      }
      mesh.rotation.x = 0; mesh.rotation.z = 0;
      if (applyVehicleWorkshop(mesh, entity)) this.lighting.apply(mesh);
      if (entity.flight) poseHelicopter(mesh, entity, time, this.reducedFlashes, this.reducedMotion, {
        pitch: THREE.MathUtils.lerp(previous.pitch ?? entity.flight.pitch, entity.flight.pitch, alpha),
        roll: THREE.MathUtils.lerp(previous.roll ?? entity.flight.roll, entity.flight.roll, alpha) });
      else poseVehicle(mesh, entity, time, this.reducedFlashes, vehicleIgnition(entity), this.reducedMotion);
      if (entity === vehicle && ridingBike) this.updateClothingRider(state, entity, mesh);
      if(entity.id===FRIDAY.lift.id&&state.friday)poseForkCarriage(mesh,state.friday.forks);
      if (state.yard?.lift === entity) poseForkCarriage(mesh, THREE.MathUtils.lerp(state.yard.previousForkHeight, state.yard.forkHeight, alpha));
      if (!entity.flight && !entity.marine) this.vehicleSuspension.update(mesh, entity, dt, this.reducedMotion);
      if (entity.id === MARR_CAR) this.dressMarrCar(mesh, entity, state.campaign.courtesy === 'paged', dt);
    }
    this.weatherWakes.end();
    for (const [id, mesh] of this.actors) if (!alive.has(id)) {
      if (this.ridingVehicle === mesh) this.clearClothingRider();
      this.scene.remove(mesh); disposeModel(mesh); this.actors.delete(id);
    }
    const protagonist = activeProtagonist(state), outfitId = state.wardrobe.equipped[protagonist];
    // Selection is view-only in the fitting room. Rebuild the street rig only when a look is worn.
    if (protagonist === 'kian') {
      if (!this.kian || this.kianOutfit !== outfitId) {
        if (this.kian) disposeModel(this.kian);
        this.kian = createOutfitCharacter('kian', outfitId); this.kianOutfit = outfitId;
        this.kian.name = 'Kian'; this.scene.add(this.kian); this.lighting.apply(this.kian);
      }
      this.mara.visible = false; this.player = this.kian;
    } else {
      if (this.maraOutfit !== outfitId) {
        disposeModel(this.mara);
        this.mara = createOutfitCharacter('mara', outfitId); this.maraOutfit = outfitId;
        this.scene.add(this.mara); this.lighting.apply(this.mara);
      }
      if (this.kian) this.kian.visible = false;
      this.player = this.mara;
    }
    this.player.visible = !vehicle;
    this.county?.placeCargo(this.actors.get(TRUCK_ID));
    const prevPlayer = this.previous.get('player') ?? state.player;
    if (railRide) {
      // The selected character and clothes occupy a real left-side seat in the
      // middle saloon. The fleet opens that car's roof while the rider is aboard.
      this.player.position.set(railRide.x - Math.cos(railRide.heading) * .94,
        railRide.y - .30, railRide.z - Math.sin(railRide.heading) * .94);
      this.player.rotation.y = -railRide.heading;
    } else {
      this.player.position.set(THREE.MathUtils.lerp(prevPlayer.x, state.player.x, alpha), state.player.swimming ? WATERCRAFT_SURFACE_Y + (this.reducedMotion ? 0 : marineWaveHeight(state.player.x, state.player.z, time)) : noScriptFloorAt(state.player), THREE.MathUtils.lerp(prevPlayer.z, state.player.z, alpha));
      this.player.rotation.y = -angleLerp(prevPlayer.heading, state.player.heading, alpha);
    }
    if (!railRide && !vehicle && !state.player.swimming && dt > 0 && state.player.moving && !titleMode)
      this.tracks.contact('player-on-foot', this.player.position.x, this.player.position.z, -this.player.rotation.y, 0, true);
    const ringDark = titleMode || railRide || vehicle || state.player.swimming ? 0 : worldClock(state.time).darkness;
    this.leadRing.visible = ringDark > .05;
    if (this.leadRing.visible) {
      this.leadRing.position.set(this.player.position.x, this.player.position.y + .06, this.player.position.z);
      this.leadRing.material.opacity = .62 * ringDark;
    }
    this.playerGait = damp(this.playerGait, !railRide && !vehicle && state.player.moving ? 1 : 0, 12, dt);
    this.playerStride += dt * this.playerGait * (state.player.sprinting ? 16 : 10);
    applyBodyShape(this.player, bodyShape(state));
    poseCharacter(this.player, this.playerStride, this.playerGait, state.player.sprinting);
    const displayedPosition = vehicle ? this.actors.get(vehicle.id)!.position : this.player.position;
    // Sample the held street weapon first so arms and its moving mechanism share one pose.
    const handsBusy = noScriptHandsBusy(state);
    this.weapons.updateHeld(state,displayedPosition,dt,titleMode || !!railRide || handsBusy,this.reducedMotion,this.reducedFlashes);
    this.player.userData.weaponPresentedId = undefined;
    const aimHeading = Math.atan2(state.foot.aimX, -state.foot.aimZ);
    const weaponYaw = angleLerp(0, -aimHeading - this.player.rotation.y, 1);
    const playerStunned = state.combat.statuses.some(status => status.targetKind === 'player' && status.kind === 'stun');
    // Exactly one arsenal is drawn at a time; each poses its own weapon.
    const inCustody = state.recoveryReason === 'arrested' || state.recoveryReason === 'taken';
    const arsenalWeapon = inCustody || railRide || state.player.swimming || handsBusy ? 'unarmed' : state.arsenal.equipped;
    const equipment = arsenalWeapon !== 'unarmed' || inCustody || railRide || handsBusy ? undefined : weaponDefinition(state.combat.equipped);
    const armed = arsenalWeapon !== 'unarmed' || !!equipment;
    const heldCover = !vehicle && !railRide && !inCustody && !playerStunned && state.player.health > 0 ? state.foot.cover : undefined;
    const coverLean = heldCover ? (heldCover.peek.x - heldCover.anchor.x) * Math.cos(state.player.heading)
      + (heldCover.peek.z - heldCover.anchor.z) * Math.sin(state.player.heading) : 0;
    const coverPose = heldCover ? { low: heldCover.low, exposure: heldCover.exposure, peekSide: Math.sign(coverLean),
      weaponLift: Math.max(0, heldCover.surface.height + .35 - 1.25) * heldCover.exposure } : undefined;
    const actionDuration = equipment?.mode === 'melee' ? Math.max(.22, Math.min(.5, equipment.interval * .65)) : equipment?.mode === 'utility' ? .55 : .32;
    const equipmentAction = this.reducedMotion || !equipment ? 0 : Math.min(1, state.combat.actionTimer / actionDuration);
    if (arsenalWeapon !== 'unarmed') {
      const pose = this.weapons.currentPose;
      poseCharacterAction(this.player, { strike: state.foot.attackTimer / .22, dodge: state.foot.dodgeTimer / .24, sneaking: state.foot.sneaking, cover: coverPose, downed: state.player.health <= 0,
        stunned: playerStunned, armed: true, oneHanded: ARSENAL_WEAPONS[arsenalWeapon].oneHanded || arsenalWeapon === 'depth-charge', recoil: pose.recoil, reloading: state.arsenal.reloadLeft > 0, weaponPose: pose });
      poseCharacterWeapon(this.player, 'unarmed', 0, false, 0);
      this.weapons.poseHeld(this.player, weaponYaw);
      // The catalog hand is empty while a street weapon is out; drawing it again plays its equip.
      this.weaponPresentation.update({ equipped: 'unarmed', shotSerial: state.combat.shotSerial, reloadProgress: null, dt, time, reducedMotion: this.reducedMotion });
    } else {
      const equipped = vehicle || railRide || state.player.swimming || state.player.health <= 0 || inCustody || handsBusy ? 'unarmed' : state.combat.equipped;
      const detailed = isDetailedWeapon(equipped);
      const reloading = equipped !== 'unarmed' && state.combat.reloadTimer > 0;
      const pose = this.weaponPresentation.update({
        equipped, shotSerial: state.combat.shotSerial, discharging: state.combat.muzzleTimer > 0, aimBlend: state.combat.aimBlend,
        reloadProgress: reloading && equipment && equipment.reloadTime > 0 ? 1 - state.combat.reloadTimer / equipment.reloadTime : null,
        dt, time, movement: this.playerGait, gaitPhase: this.playerStride,
        sprinting: state.player.sprinting, reducedMotion: this.reducedMotion,
      });
      const recoil = detailed ? pose.recoil : this.reducedMotion ? 0 : state.combat.muzzleTimer / .09;
      poseCharacterAction(this.player, { stunned: playerStunned, strike: armed ? 0 : state.foot.attackTimer / .22, dodge: state.foot.dodgeTimer / .24,
        sneaking: state.foot.sneaking, cover: coverPose, downed: state.player.health <= 0, subdued: inCustody, armed, recoil, reloading, weaponMode: equipment?.mode, equipmentAction, weaponPose: detailed ? pose : undefined });
      poseCharacterWeapon(this.player, equipped, recoil, reloading, detailed ? pose : equipmentAction, weaponYaw);
    }
    if (!titleMode && !railRide && !vehicle && !armed && !inCustody && !playerStunned)
      poseNightlifeParticipation(this.player, state, this.reducedMotion);
    if (!titleMode && !railRide && !vehicle && !armed && !inCustody && state.holdups.active)
      poseHoldupPlayer(this.player, state.holdups.active.elapsed);
    if (!titleMode && !railRide && !inCustody) poseNoScriptPlayer(this.player, state, this.reducedMotion);
    if (state.player.swimming) poseCharacterSwimming(this.player, time, state.player.moving, state.player.sprinting, this.reducedMotion);
    if (railRide) {
      poseCharacterHelm(this.player, false, 0);
      const rig = this.player.userData.characterRig as {
        root: THREE.Bone; leftLeg: THREE.Bone; rightLeg: THREE.Bone;
        leftArm: THREE.Bone; rightArm: THREE.Bone; leftForearm: THREE.Bone; rightForearm: THREE.Bone;
      } | undefined;
      if (rig) {
        for (const leg of [rig.leftLeg, rig.rightLeg]) { leg.rotation.x = .90; leg.scale.y = .88; }
        for (const arm of [rig.leftArm, rig.rightArm]) arm.rotation.x = .45;
        for (const forearm of [rig.leftForearm, rig.rightForearm]) forearm.rotation.x = -.55;
        rig.root.rotation.z = this.reducedMotion ? 0 : Math.max(-.022, Math.min(.022, railRide.bank));
      }
    }
    // Consume receipts after the current hands and barrel are posed, in event order.
    const muzzle = this.player.userData.weaponMuzzle as THREE.Vector3 | undefined;
    const presented = this.player.userData.weaponPresentedId as string | undefined;
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    // Events arrive after this frame's time has passed; new effects start at age 0 on their first drawn frame (#113).
    this.weapons.lead = this.violenceEffects.lead = Math.min(.1, Math.max(0, dt));
    for (const receipt of this.pendingPresentationEvents) {
      const event = receipt.event;
      if (receipt.kind === 'street') {
        const anchor = !receipt.inVehicle && event.weaponFx?.weapon === presented ? muzzle : undefined;
        this.weapons.event(event, receipt.inVehicle, this.reducedMotion, this.reducedFlashes, anchor);
      } else {
        const playerShot = event.shot?.instigatorId === 'player' && event.shot.weapon === presented;
        const playerLaunch = event.effect?.kind === 'launch' && event.effect.instigatorId === 'player'
          && event.effect.weapon === presented;
        const anchor = playerShot || playerLaunch ? muzzle : undefined;
        const visual = this.violenceEffects.event(event, anchor);
        this.weapons.combatLight(event, this.reducedFlashes, visual);
      }
    }
    this.pendingPresentationEvents.length = 0;
    this.weapons.lead = this.violenceEffects.lead = 0;
    this.weapons.updateEffects(state, dt, titleMode, this.reducedMotion, this.reducedFlashes, alpha);
    this.strikeArc.visible = !railRide && !vehicle && !titleMode && ((!armed && state.foot.attackTimer > 0) || equipment?.mode === 'melee' && state.combat.actionTimer > 0);
    this.strikeArc.scale.setScalar(equipment?.mode === 'melee' ? Math.min(1.35, equipment.range / 2.2) : 1);
    // An unarmed swing shows the direction it resolved in, not where the aim has moved since (#73).
    const strike = !armed && state.foot.attackTimer > 0 && state.foot.strikeX !== undefined
      ? Math.atan2(state.foot.strikeX, -state.foot.strikeZ!) : aimHeading;
    this.strikeArc.position.set(displayedPosition.x, .29, displayedPosition.z); this.strikeArc.rotation.z = -strike;
    this.strikeArc.material.opacity = this.reducedFlashes ? .4 : .35 + Math.min(1, Math.max(state.foot.attackTimer / .22, equipmentAction)) * .4;

    this.city.update(dt, time, this.reducedMotion || this.reducedFlashes, state.campaign.yardProtected, state.campaign.testGate === SHOP_RETURN || state.campaign.testBest > 0, yardRepairRate(state)===15,stageForChapter(chapterNumber(state.regional))>0,
      titleMode ? undefined : displayedPosition);
    this.streetDamage.update(titleMode ? undefined : state.streetDamage, view,
      { quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes },
      titleMode || !!state.yard || !!yardFloor || farShore);
    const displayedAltitude = vehicle?.flight ? Math.max(0, displayedPosition.y - .18) : 0;
    if (titleMode) this.desiredFocus.set(11 + (this.reducedMotion ? 0 : Math.sin(time * .035) * 3), 0, 5 + (this.reducedMotion ? 0 : Math.cos(time * .04) * 2));
    else if (industrialOperating(state)) this.desiredFocus.set((INDUSTRIAL_CRANE.bounds.minX + INDUSTRIAL_CRANE.bounds.maxX) / 2, 0, (INDUSTRIAL_CRANE.bounds.minZ + INDUSTRIAL_CRANE.bounds.maxZ) / 2);
    else if (railRide) this.desiredFocus.set(railRide.x + Math.sin(railRide.heading) * speed * .22,
      railRide.y + .8, railRide.z - Math.cos(railRide.heading) * speed * .22);
    else {
      // In a slow hover the camera looks ahead of the nose, so a pedal turn reveals where it points.
      const nose = !this.reducedMotion && vehicle?.flight && displayedAltitude > 2 ? 6 * (1 - THREE.MathUtils.smoothstep(speed, 0, 14)) : 0;
      this.desiredFocus.set(pos.x + (vehicle?.vx ?? 0) * .48 + Math.sin(vehicle?.heading ?? 0) * nose, displayedAltitude * .70,
        pos.z + (vehicle?.vz ?? 0) * .48 - Math.cos(vehicle?.heading ?? 0) * nose);
    }
    const flying = !!vehicle?.flight && displayedAltitude > 2;
    this.focus.lerp(this.desiredFocus, 1 - Math.exp(-(titleMode ? .7 : this.reducedMotion ? 12 : flying ? 3.4 : 4.3) * dt));
    this.viewHeight = damp(this.viewHeight, titleMode ? 180 : industrialOperating(state) ? Math.max(64, this.playViewHeight(state, 0)) : this.playViewHeight(state,speed) + displayedAltitude * .32, 2.6, dt);
    const depth = titleMode ? 96 : railRide || displayedAltitude > 4 ? 78 : this.railAwareCameraDepth(displayedPosition,
      streetCameraDepth(displayedPosition, playableWorld(state,WORLD), this.cameraHeight, this.reducedMotion ? 48 : 78));
    this.cameraDepth = Math.min(depth, damp(this.cameraDepth, depth, 2.2, dt));
    const shake = this.reducedMotion ? 0 : this.shake;
    this.shake = Math.max(0, this.shake - dt * 2);
    this.updateCamera(Math.sin(time * 74) * shake);
    {
      const after = this.groundViewBounds();
      this.viewShift = Math.min(40, Math.max(Math.abs(after.minX - before.minX), Math.abs(after.maxX - before.maxX),
        Math.abs(after.minZ - before.minZ), Math.abs(after.maxZ - before.maxZ)));
      view.minX = Math.min(view.minX, after.minX); view.maxX = Math.max(view.maxX, after.maxX);
      view.minZ = Math.min(view.minZ, after.minZ); view.maxZ = Math.max(view.maxZ, after.maxZ);
    }
    this.atmosphere.update(climate, state.time, this.focus, this.viewHeight, this.canvas.height, this.quality === 'low', this.reducedMotion, this.reducedFlashes, titleMode ? undefined : state.player, !titleMode&&!state.city.freeRoam&&regionalMorning(state.regional), !titleMode&&isDecember(state.regional?.finale));
    frameSun(this.sun, this.camera, this.focus, this.surfaceUniforms);
    // Update the lenses and their registered light sources together before the
    // practical pool selects this frame's illumination. Pauses keep the phase.
    this.trafficControls.update(playableWorld(state, WORLD), state.time, view,
      !!state.yard || !!yardFloor || farShore, {
        darkness: !titleMode && december ? 0 : worldClock(state.time).darkness,
        wetness: wetSurface, snowCover: snowSurface, quality: this.quality,
      }, state);
    this.nightlifeSet.update(state, this.focus, { climate, reducedMotion: this.reducedMotion,
      reducedFlashes: this.reducedFlashes, quality: this.quality,
      hidden: titleMode || !!state.yard || !!yardFloor || farShore || december
        || !state.city.freeRoam && regionalMorning(state.regional) || memoryBeat(state.highWater?.beat) });
    this.practicalLighting.update(this.focus, dt, this.quality, !!state.yard || !!yardFloor);
    this.vehicleLighting.update(state, this.actors, displayedPosition, playableWorld(state,WORLD), dt, this.quality,
      titleMode || !!state.yard || !!yardFloor, this.reducedFlashes, this.reducedMotion);
    if (railExterior && state.rail) this.trains.update(state.rail, displayedPosition, state.time, alpha,
      { quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.helicopterEffects.update(state, this.actors, playableWorld(state,WORLD), view, dt, this.reducedMotion, this.quality, titleMode, this.camera);
    this.watercraftEffects.update(state, this.actors, view, dt, this.reducedMotion, this.quality, titleMode || december);
    poseMarineWaterfront(this.marineWaterfront, time, this.reducedMotion, this.reducedFlashes);
    this.streetLife.update(state, dt, this.focus, view, alpha, climateLevel(climate, 'rain'), this.reducedMotion);
    this.animals.update(state,view,this.focus,alpha,{quality:this.quality,bloodIntensity:this.bloodIntensity,reducedMotion:this.reducedMotion,
      hidden:titleMode||!!state.venue||!!state.yard||!!state.safehouse.inside,rain:climateLevel(climate,'rain')});
    this.activityMarkers.update(state, this.focus, titleMode || !!state.yard, this.reducedMotion, this.reducedFlashes);
    this.nightProps.update(state, this.focus, titleMode, this.reducedMotion, dt);
    this.peopleProps.update(state, this.focus, titleMode, this.reducedMotion, dt);
    this.rareProps.update(state,this.focus,titleMode,this.reducedMotion,this.viewHeight/Math.max(1,this.container.clientHeight),this.camera);
    this.racingProps.update(state, this.focus, titleMode || !!state.yard);
    this.heistProps.update(state, this.focus, titleMode || !!state.yard, this.reducedMotion, this.camera);
    this.slackProps.update(state, this.focus, titleMode || !!state.yard, this.reducedMotion);
    this.classifiedProps.update(state, this.actors, this.focus, titleMode || !!state.yard || !!state.safehouse.inside || !!state.venue || !!state.lottery.vacation.trip, this.reducedMotion);
    this.rampageProps.update(state, this.focus, titleMode || !!state.yard, this.reducedMotion);
    this.emergencyProps.update(state, alpha, this.focus, titleMode || !!state.yard || !!state.safehouse.inside
      || !!state.venue || !!state.rail?.ride || !!state.lottery.vacation.trip, this.reducedMotion, this.reducedFlashes);
    this.containmentProps.update(state, this.focus, titleMode || !!state.yard || !!state.safehouse.inside || !!state.venue || !!state.lottery.vacation.trip, this.reducedMotion, this.reducedFlashes);
    this.noScriptProps.update(state, this.focus, titleMode || !!state.yard, this.reducedMotion);
    this.industrialProps.update(industrialView(state), this.focus, this.bloodIntensity, this.reducedMotion, titleMode || !!state.yard || !!state.safehouse.inside || !!state.venue);
    this.crimeProps.update(state, titleMode || !!state.yard);
    this.openFileProps.update(state, titleMode || !!state.yard);
    this.updateStoryContacts(state);
    this.updateEncounterActors(state, dt, alpha, titleMode);
    this.civicProps.update(state, this.actors, this.encounterActors, this.focus, titleMode || !!state.yard || !!state.safehouse.inside
      || !!state.venue || !!state.rail?.ride || !!state.lottery.vacation.trip, this.reducedMotion, this.reducedFlashes);
    this.noScriptProps.updateCarriers(state, this.player, this.encounterActors.get('partner-mara')?.body,
      this.encounterActors.get('partner-kian')?.body, titleMode || !!state.yard, this.reducedMotion);
    this.overpass.update(displayedPosition, dt);
    this.violenceEffects.configure({ bloodIntensity: this.bloodIntensity, quality: this.quality,
      reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.violenceEffects.root.visible = !titleMode;
    this.violenceEffects.update(withIncidentFires(state), dt, view, alpha);
    this.vehicleEffects.configure({ quality: this.quality, reducedMotion: this.reducedMotion, reducedFlashes: this.reducedFlashes });
    this.vehicleEffects.root.visible = !titleMode;
    const effectState = farShore ? { ...state, vehicles: state.vehicles.filter(entity => !entity.marine) } : state;
    this.vehicleEffects.update(effectState, titleMode ? 0 : dt, view, { wind: windAt(climate, state.time), wetness: wetSurface, handbrake: input.handbrake });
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
    u.stormFocus.value.copy(this.focus);
    u.weatherGust.value = this.reducedMotion ? .35 : stormGust(climate, state.time);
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

  /** The animal's body as drawn this frame, for pointer picking; undefined when culled or over budget (#109). */
  animalPickPoint(id: string, lift: number): { x: number; y: number; z: number } | undefined {
    const at = this.animals.drawnAt(id);
    return at ? { x: at.x, y: at.y + lift, z: at.z } : undefined;
  }
  /** Whether an opaque building stands between the orthographic camera and a world point (#109). */
  buildingCovers(state: GameState, p: { x: number; y: number; z: number }): boolean {
    const back = this.camera.getWorldDirection(this.projected).negate(), reach = 260;
    const ex = p.x + back.x * reach, ey = p.y + back.y * reach, ez = p.z + back.z * reach;
    const minX = Math.min(p.x, ex), maxX = Math.max(p.x, ex), minZ = Math.min(p.z, ez), maxZ = Math.max(p.z, ez);
    for (const o of playableWorld(state, WORLD).obstacles) {
      const hx = o.width / 2, hz = o.depth / 2;
      if (o.height <= p.y || o.x + hx < minX || o.x - hx > maxX || o.z + hz < minZ || o.z - hz > maxZ) continue;
      let near = .02, far = 1, hit = true;
      for (const [from, to, lo, hi] of [[p.x, ex, o.x - hx, o.x + hx], [p.y, ey, 0, o.height], [p.z, ez, o.z - hz, o.z + hz]]) {
        const d = to - from;
        if (Math.abs(d) < 1e-6) { if (from < lo || from > hi) { hit = false; break; } continue; }
        const a = (lo - from) / d, b = (hi - from) / d;
        near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
        if (near > far) { hit = false; break; }
      }
      if (hit) return true;
    }
    return false;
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

  private playViewHeight(state:GameState,speed:number):number {
    if (state.rail?.ride && this.railwayExterior(state)) return (76 + Math.min(speed, 22) * .35) * this.zoom;
    if(drivingFridayLift(state)){
      const aspect=this.container.clientWidth/Math.max(1,this.container.clientHeight);
      return Math.max(24,40/aspect)*this.zoom;
    }
    return (state.player.vehicleId ? 77 + Math.min(speed, 34) * 1.20 : 51) * this.zoom;
  }

  private railwayExterior(state: GameState): boolean {
    return !state.venue && !state.safehouse.inside && !state.yard && !state.lottery?.vacation.trip
      && !isDecember(state.regional?.finale);
  }

  /** Above east/west streets the camera's southward lean can project a girder
   * onto the northern driving lane. Steepen just that view; the open sleepers
   * and clear central aisle retain sight of traffic on the pavement below. */
  private railAwareCameraDepth(position: Vec2, preferred: number): number {
    const rail = sampleTransitPose(nearestTransitDistance(position.x, position.z));
    if (Math.abs(Math.sin(rail.heading)) < .85 || Math.hypot(rail.x - position.x, rail.z - position.z) > 14) return preferred;
    const gap = rail.z - position.z, projectedGap = gap - TRANSIT_RAIL_HEIGHT * preferred / this.cameraHeight;
    if (gap <= 0 || Math.abs(projectedGap) > 4.2) return preferred;
    return Math.min(preferred, Math.max(12, this.cameraHeight * Math.max(0, gap - 4.2) / (TRANSIT_RAIL_HEIGHT + 1.1)));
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

  /** After a restored WebGL context, three.js re-uploads resources lazily; drop our own
   * one-time preparation caches so they run again on the new context. */
  graphicsRestored(): void {
    this.preparedImpacts.clear();
  }
  dispose(): void {
    this.clearClothingRider();
    this.coverGuidance.dispose();
    this.containmentProps.dispose();
    this.noScriptProps.dispose();
    this.openFileProps.dispose();
    this.yardSet?.dispose();
    this.fridayFreight?.dispose();
    this.vehicleLighting.dispose();
    this.practicalLighting.dispose();
    this.helicopterEffects.dispose();
    this.watercraftEffects.dispose();
    this.trains.dispose();
    this.trafficControls.dispose();
    this.marineWaterfront.traverse(object => {
      if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material])
        (material as THREE.MeshStandardMaterial).map?.dispose();
    });
    disposeModel(this.marineWaterfront);
    this.homeInterior?.dispose(); this.homeFrontage.dispose(); this.homeArt.dispose();
    this.venueInterior?.dispose(); this.venueFrontages.dispose();
    this.workshopFrontage.dispose();
    this.vacationIsland?.dispose();
    this.streetDamage.dispose();
    this.nightlifeSet.dispose();
    this.resizeObserver.disconnect(); this.county?.dispose(); this.regionalStreets.dispose();this.actRooms.dispose();this.stormSites.dispose();this.recoveryLane.dispose(); this.city.dispose(); this.atmosphere.dispose(); this.overpass.dispose();
    this.scene.remove(this.tracks.mesh); this.tracks.dispose();
    this.scene.remove(this.weatherWakes.mesh); this.weatherWakes.dispose();
    this.violenceEffects.dispose();
    this.emergencyProps.dispose();
    this.civicProps.dispose();
    this.vehicleEffects.dispose();
    this.actors.forEach(disposeModel); this.actors.clear();
    this.graffiti.dispose();
    this.streetLife.dispose(); this.activityMarkers.dispose(); this.nightProps.dispose(); this.peopleProps.dispose(); this.rareProps.dispose(); this.slackProps.dispose(); this.racingProps.dispose(); this.rampageProps.dispose(); this.heistProps.dispose(); this.classifiedProps.dispose(); this.industrialProps.dispose(); this.crimeProps.dispose(); this.weapons.dispose();
    this.animals.dispose();
    this.storyContacts.forEach(disposeModel); this.storyContacts.clear();
    this.chapterContacts.forEach(disposeModel); this.chapterContacts.clear();
    this.encounterActors.forEach(view => disposeModel(view.group)); this.encounterActors.clear();
    disposeModel(this.mara);
    if(this.kian)disposeModel(this.kian);
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose(); this.sun.shadow.dispose(); this.lighting.dispose();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.scene.traverse(obj => { if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) { geometries.add(obj.geometry); (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => materials.add(m)); } });
    geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
    this.renderer.dispose(); this.canvas.remove();
  }
}
