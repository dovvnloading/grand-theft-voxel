/** Developer-only arena. Never imported by the game entry point. */
import * as THREE from 'three';
import { createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../../game/core/simulation';
import { WEAPON_CATALOG, WEAPONS, type FirearmId } from '../../game/weapon-catalog';
import { createStreetLife } from '../../game/render/street-life';
import { createCharacterMesh, createCharacterWeapon, createVehicleMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle } from '../../game/render/models';
import { ViolenceEffects } from '../../game/render/violence-effects';
import { WORLD } from '../../game/world';
import type { GameInput, GameState, WorldDefinition } from '../../game/core/types';

type Scenario = 'crowd' | 'vehicle' | 'wall' | 'items';
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const host = el<HTMLDivElement>('view');
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d3036);
const camera = new THREE.OrthographicCamera(-17, 17, 12, -12, .1, 150);
camera.position.set(-15, 24, 25); camera.lookAt(-1, .2, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18; renderer.outputColorSpace = THREE.SRGBColorSpace;
host.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-label', 'Live voxel arsenal test arena');
const shaderErrors: string[] = [];
renderer.debug.onShaderError = (gl, program, vertex, fragment) => shaderErrors.push(
  [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n'));
scene.add(new THREE.HemisphereLight(0xd4e6dc, 0x25363f, 2));
const sun = new THREE.DirectionalLight(0xffddb7, 2.5); sun.position.set(-10, 22, 12); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
sun.shadow.normalBias = .1; scene.add(sun);
const ground = new THREE.Mesh(new THREE.BoxGeometry(45, .1, 35), new THREE.MeshStandardMaterial({ color: 0x48584f, roughness: .92 }));
ground.position.y = -.02; ground.receiveShadow = true; scene.add(ground);
const road = new THREE.Mesh(new THREE.BoxGeometry(42, .025, 5.5), new THREE.MeshStandardMaterial({ color: 0x26363e, roughness: .95 }));
road.position.set(0, .04, 7); road.receiveShadow = true; scene.add(road);
const stripeGeometry = new THREE.BoxGeometry(2, .025, .08), stripeMaterial = new THREE.MeshStandardMaterial({ color: 0xc6b488 });
for (let x = -19; x <= 19; x += 4) { const stripe = new THREE.Mesh(stripeGeometry, stripeMaterial); stripe.position.set(x, .07, 7); scene.add(stripe); }
const wall = new THREE.Mesh(new THREE.BoxGeometry(.6, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0xa7ac95, roughness: .86 }));
wall.position.set(3.5, 1.3, 0); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
const world: WorldDefinition = { ...WORLD,
  bounds: { minX: -1500, maxX: 1500, minZ: -1500, maxZ: 1500 },
  roads: { vertical: [-80, 0, 80], horizontal: [-80, 0, 80], width: 14 }, obstacles: [],
};
const initial = createGame(WORLD, 1998);
const player = createCharacterMesh(); scene.add(player);
const carModel = createVehicleMesh(initial.vehicles[0].kind, 0xb79a5b, initial.vehicles[0].modelId); scene.add(carModel);
const street = createStreetLife(scene), effects = new ViolenceEffects(scene, world);
let state: GameState, scenario: Scenario = 'crowd', weapon: FirearmId = 'sidearm';
let seenEvent = 0, steps = 0;
let galleryScene: THREE.Scene | null = null;
const galleryModels: THREE.Group[] = [], galleryLabels: THREE.Sprite[] = [];

const weaponSelect = el<HTMLSelectElement>('weapon');
for (const definition of WEAPON_CATALOG) { const option = document.createElement('option'); option.value = definition.id; option.textContent = definition.name; weaponSelect.append(option); }
const motionLabel = document.createElement('label'), reducedMotion = document.createElement('input');
reducedMotion.type = 'checkbox'; reducedMotion.id = 'reduced-motion'; motionLabel.htmlFor = reducedMotion.id;
motionLabel.append(reducedMotion, ' Reduced motion'); el('status').before(motionLabel);

function presentation() {
  const low = el<HTMLSelectElement>('quality').value === 'low';
  return { quality: low ? 'low' as const : 'high' as const, reducedFlashes: low, reducedMotion: reducedMotion.checked };
}
/** Keep the arena's pose inputs identical to GameRenderer.render. */
function playerPose() {
  const equipment = WEAPONS[state.combat.equipped as FirearmId], armed = !!equipment;
  const actionDuration = equipment?.mode === 'melee' ? Math.max(.22, Math.min(.5, equipment.interval * .65))
    : equipment?.mode === 'utility' ? .55 : .32;
  const equipmentAction = reducedMotion.checked ? 0 : Math.min(1, state.combat.actionTimer / actionDuration);
  const recoil = reducedMotion.checked ? 0 : state.combat.muzzleTimer / .09;
  const stunned = state.combat.statuses.some(status => status.targetKind === 'player' && status.kind === 'stun');
  return { stunned, strike: armed ? 0 : state.foot.attackTimer / .22, dodge: state.foot.dodgeTimer / .24,
    sneaking: state.foot.sneaking, downed: state.player.health <= 0, armed, recoil,
    reloading: state.combat.reloadTimer > 0, weaponMode: equipment?.mode, equipmentAction };
}

function reset(id: FirearmId = weapon, nextScenario: Scenario = scenario): void {
  if (!WEAPONS[id]) throw new Error(`Unknown weapon: ${id}`);
  galleryScene = null; weapon = id; scenario = nextScenario; state = structuredClone(initial);
  state.city.freeRoam = true; state.city.active = null; state.peds = []; state.vehicles = []; state.events = []; state.eventSerial = 0;
  state.time = 0; state.tick = 0; state.recoveryTimer = 0; state.wanted.phase = 'clear'; seenEvent = 0; steps = 0;
  state.crowd = state.crowd.slice(0, scenario === 'crowd' ? 3 : 1);
  const targetX = scenario === 'wall' ? 6 : 0;
  state.crowd.forEach((ped, i) => {
    const x = targetX + (i === 1 ? 2.4 : i === 2 ? -.7 : 0), z = i === 1 ? -2 : i === 2 ? 2.5 : 0;
    Object.assign(ped, { x, z, health: 100, heading: -Math.PI / 2, previous: { x, z, heading: -Math.PI / 2 },
      mode: 'idle', moving: false, idleTimer: 1000, route: { a: { x, z: z - 4 }, b: { x, z: z + 4 }, length: 8 }, progress: 4,
      vx: 0, vz: 0, damageCooldown: 0, knockdownTimer: 0, panicTimer: 0 });
  });
  const definition = WEAPONS[id];
  const close = definition.range <= 5 || scenario === 'items';
  Object.assign(state.player, { x: close ? -1.4 : -8, z: 0, heading: Math.PI / 2, vehicleId: null,
    health: scenario === 'items' ? 52 : 100, damageCooldown: 0, moving: false });
  state.foot.aimX = 1; state.foot.aimZ = 0; state.combat.equipped = id;
  if (scenario === 'vehicle' || scenario === 'items') {
    const car = structuredClone(initial.vehicles[0]);
    Object.assign(car, { x: 1, z: 0, heading: 0, health: 45, driver: null, vx: 0, vz: 0, speed: 0,
      previous: { x: 1, z: 0, heading: 0 } }); state.vehicles = [car]; state.crowd = [];
  }
  if (scenario === 'items' && id === 'extinguisher') {
    state.combat.hazards.push({ id: 1, weapon: 'molotov', kind: 'fire', x: 2, z: 0, radius: 2.5, remaining: 6, tickTimer: .5 });
    state.combat.statuses.push({ targetId: state.vehicles[0].id, targetKind: 'vehicle', weapon: 'molotov', kind: 'burn', remaining: 4, tickTimer: .5 });
  }
  world.obstacles = scenario === 'wall' ? [{ id: 'qa-wall', x: 3.5, z: 0, width: .6, depth: 7, height: 2.6 }] : [];
  wall.visible = scenario === 'wall';
  effects.clear(); weaponSelect.value = id; el<HTMLSelectElement>('scenario').value = scenario;
  el('scene-title').textContent = `${definition.name} · ${scenario === 'crowd' ? 'Living target reactions' : scenario === 'vehicle' ? 'Vehicle response' : scenario === 'wall' ? 'Solid cover and impacts' : 'Working items'}`;
  draw();
}

function step(input: Partial<GameInput> = {}): void {
  stepGame(state, { ...EMPTY_INPUT, aimX: 1, aimZ: 0, ...input }, FIXED_STEP, world);
  steps++;
  for (const event of state.events) if (event.id > seenEvent) { effects.event(event); seenEvent = event.id; }
  effects.update(state, FIXED_STEP);
}
function advance(count = 1, input: Partial<GameInput> = {}): void {
  for (let i = 0; i < Math.min(6000, Math.max(0, Math.floor(count))); i++) step(input);
  draw();
}
function fire(): void { advance(1, { attack: true }); advance(5); }
function gallery(): void {
  for (const model of galleryModels.splice(0)) disposeModel(model);
  for (const label of galleryLabels.splice(0)) { label.material.map?.dispose(); label.material.dispose(); }
  galleryScene = new THREE.Scene(); galleryScene.background = new THREE.Color(0x162a31);
  galleryScene.add(new THREE.HemisphereLight(0xe4f2e7, 0x3b474a, 2.4));
  const light = new THREE.DirectionalLight(0xffe4bd, 2.8); light.position.set(-12, 25, 15); galleryScene.add(light);
  WEAPON_CATALOG.forEach((definition, index) => {
    const x = (index % 9 - 4) * 4.8, z = (Math.floor(index / 9) - 2) * 5.5;
    const model = createCharacterWeapon(definition.id); model.scale.setScalar(2.5); model.rotation.y = -.7;
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model), center = bounds.getCenter(new THREE.Vector3());
    model.position.set(x - center.x, .2 - bounds.min.y, z - center.z - .45);
    galleryScene!.add(model); galleryModels.push(model);
    const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 64;
    const context = canvas.getContext('2d')!; context.font = '600 40px monospace'; context.fillStyle = '#dbe8df'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText(definition.shortName, 192, 32);
    const texture = new THREE.CanvasTexture(canvas), label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    label.position.set(x, .2, z + 2); label.scale.set(4.4, .74, 1); galleryScene!.add(label); galleryLabels.push(label);
  });
  el('scene-title').textContent = `${WEAPON_CATALOG.length} modeled weapons and field items · real in-game meshes`;
  draw();
}
function snapshot() {
  return { weapon, scenario, steps, time: state.time, playerHealth: state.player.health, armor: state.combat.armor,
    presentation: presentation(), pose: playerPose(), muzzleTimer: state.combat.muzzleTimer, actionTimer: state.combat.actionTimer,
    ammo: { ...state.combat.ammo[weapon] }, targets: state.crowd.map(ped => ({ id: ped.id, health: ped.health, mode: ped.mode, x: ped.x, z: ped.z })),
    cars: state.vehicles.map(car => ({ id: car.id, health: car.health, vx: car.vx, vz: car.vz })),
    projectiles: state.combat.projectiles.length, projectileState: state.combat.projectiles.map(projectile => ({ ...projectile })),
    hazards: state.combat.hazards.length, statuses: state.combat.statuses.map(status => ({ ...status })),
    events: state.events.slice(-24).map(event => ({ key: event.key, effect: event.effect?.kind, impact: event.impact?.source,
      targetKind: event.impact?.targetKind, targetId: event.impact?.targetId, damage: event.impact?.damage, shot: event.shot ? { ...event.shot } : undefined })),
    effects: effects.stats(), arsenalEffects: effects.arsenalStats(), shaderErrors: [...shaderErrors], programs: renderer.info.programs?.length ?? 0,
    drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
}
function draw(): void {
  if (!state) return;
  if (galleryScene) {
    const aspect = host.clientWidth / host.clientHeight, halfHeight = Math.max(15, 22.4 / aspect);
    const galleryCamera = new THREE.OrthographicCamera(-halfHeight * aspect, halfHeight * aspect, halfHeight, -halfHeight, .1, 120);
    galleryCamera.position.set(0, 40, 16); galleryCamera.lookAt(0, 0, 0);
    galleryCamera.updateProjectionMatrix();
    renderer.render(galleryScene, galleryCamera); el('status').textContent = `WebGL active · ${WEAPON_CATALOG.length} models · ${renderer.info.render.calls} draws`;
    return;
  }
  const settings = presentation(), low = settings.quality === 'low';
  effects.configure({ bloodIntensity: 'full', ...settings });
  effects.update(state, 0);
  player.position.set(state.player.x, 0, state.player.z); player.rotation.y = -state.player.heading;
  const pose = playerPose();
  poseCharacter(player, 0, state.player.moving ? 1 : 0, state.player.sprinting); poseCharacterAction(player, pose);
  poseCharacterWeapon(player, state.player.health <= 0 ? 'unarmed' : state.combat.equipped, pose.recoil, pose.reloading, pose.equipmentAction);
  const car = state.vehicles[0]; carModel.visible = !!car;
  if (car) { carModel.position.set(car.x, .035, car.z); carModel.rotation.y = -car.heading; poseVehicle(carModel, car, state.time, low); }
  street.update(state, 0, { x: 0, z: 0 }, { minX: -28, maxX: 28, minZ: -20, maxZ: 20 }, 1);
  renderer.render(scene, camera);
  const data = snapshot();
  el('status').textContent = shaderErrors.length ? `${shaderErrors.length} SHADER ERRORS` : `WebGL active · ${data.programs} programs · ${data.drawCalls} draws`;
  el('stats').textContent = `WEAPON       ${weapon}\nFIXED STEPS  ${steps}\nPLAYER       ${Math.ceil(data.playerHealth)} HP / ${data.armor} armor\nAMMO         ${data.ammo.magazine} / ${data.ammo.reserve}\nPROJECTILES  ${data.projectiles}\nHAZARDS      ${data.hazards}\nSTATUSES     ${data.statuses.length}\nTARGET HP    ${data.targets.map(p => Math.ceil(p.health)).join(', ') || '—'}\nVEHICLE HP   ${data.cars.map(c => Math.ceil(c.health)).join(', ') || '—'}`;
  el('events').textContent = data.events.map(e => `${e.key}${e.effect ? ` / ${e.effect}` : ''}`).join('\n');
}
function resize(): void {
  const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight), half = 11;
  camera.left = -half * width / height; camera.right = half * width / height; camera.top = half; camera.bottom = -half;
  camera.updateProjectionMatrix(); renderer.setSize(width, height); draw();
}
weaponSelect.onchange = () => reset(weaponSelect.value as FirearmId);
el<HTMLSelectElement>('scenario').onchange = () => reset(weapon, el<HTMLSelectElement>('scenario').value as Scenario);
el('fire').onclick = fire; el('reset').onclick = () => reset(); el('step').onclick = () => advance(); el('advance').onclick = () => advance(60);
el('quality').onchange = draw; reducedMotion.onchange = draw;
const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host);
reset(); resize();
Object.defineProperty(window, '__ARSENAL_QA__', { value: Object.freeze({ reset, advance, snapshot, fire, gallery,
  weapons: WEAPON_CATALOG.map(w => ({ id: w.id, name: w.name, description: w.description, range: w.range, mode: w.mode, category: w.category, effect: w.effect, automatic: w.automatic, fuse: w.fuse, burstCount: w.burstCount })) }) });
window.addEventListener('pagehide', () => {
  resizeObserver.disconnect(); effects.dispose(); street.dispose(); disposeModel(player); disposeModel(carModel);
  for (const model of galleryModels) disposeModel(model);
  for (const label of galleryLabels) { label.material.map?.dispose(); label.material.dispose(); }
  ground.geometry.dispose(); ground.material.dispose(); road.geometry.dispose(); road.material.dispose();
  wall.geometry.dispose(); wall.material.dispose(); stripeGeometry.dispose(); stripeMaterial.dispose(); sun.shadow.dispose(); renderer.dispose();
}, { once: true });
