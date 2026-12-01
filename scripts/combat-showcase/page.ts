/** Development-only visual bench. Never imported by game/main.ts. */
import * as THREE from 'three';
import { createGame, EMPTY_INPUT, FIXED_STEP } from '../../game/core/simulation';
import { stepCombat } from '../../game/core/combat';
import { damageCivilian, panicCrowd, stepCrowd } from '../../game/core/crowd';
import { createStreetLife } from '../../game/render/street-life';
import { createCharacterMesh, createVehicleMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle } from '../../game/render/models';
import { ViolenceEffects, type ViolencePresentation } from '../../game/render/violence-effects';
import type { GameEvent, GameState, WorldDefinition } from '../../game/core/types';

type Case = 'sidearm' | 'automatic' | 'scattergun' | 'fatal' | 'vehicle' | 'surface';
const descriptions: Record<Case, [string, string]> = {
  sidearm: ['Sidearm impact', 'One authoritative hit: directional blood, facade splashes, knockdown and recovery.'],
  automatic: ['Automatic burst', 'A sustained burst exercises hit reactions, particle reuse, the corpse pose and a settling pool.'],
  scattergun: ['Scattergun impact', 'Seven physical rays share one flash and casing; damage aggregates per victim.'],
  fatal: ['Fatal sidearm impact', 'A wounded target falls and slides. The pool follows the body as it settles, then dries in place.'],
  vehicle: ['Vehicle strike', 'A scripted 28 m/s crossing uses the real swept vehicle contact and civilian damage response.'],
  surface: ['Metal impact', 'A vehicle blocks the shot. Metal debris and a clipped tracer appear without a blood burst.'],
};
const world: WorldDefinition = {
  bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  roads: { vertical: [-80, 0, 80], horizontal: [-80, 0, 80], width: 14 },
  obstacles: [{ id: 'test-wall', x: 3.5, z: 0, width: .6, depth: 6, height: 2.6 }],
  locations: { yard: { x: -25, z: 25 }, starter: { x: -20, z: 25 }, target: { x: 20, z: 25 }, repair: { x: -30, z: 30 }, sideJob: { x: -20, z: 30 }, sideDrop: { x: -30, z: 25 } },
};
const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const host = element<HTMLDivElement>('view'), status = element<HTMLDivElement>('status');
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15282c);
const camera = new THREE.OrthographicCamera(-16, 16, 12, -12, .1, 150);
camera.position.set(-16, 26, 27); camera.lookAt(-1, .4, 1);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18; renderer.outputColorSpace = THREE.SRGBColorSpace;
host.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-label', 'Controlled voxel combat test arena');
const errors: string[] = [];
renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
  errors.push([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n'));
};
scene.add(new THREE.HemisphereLight(0xc4e2db, 0x29363a, 2));
const sun = new THREE.DirectionalLight(0xffdcb4, 2.4); sun.position.set(-8, 20, 10); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
sun.shadow.normalBias = .12; scene.add(sun);
const ground = new THREE.Mesh(new THREE.BoxGeometry(44, .1, 34), new THREE.MeshStandardMaterial({ color: 0x3c4c48, roughness: .95 }));
ground.position.y = -.035; ground.receiveShadow = true; scene.add(ground);
const wall = new THREE.Mesh(new THREE.BoxGeometry(.6, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x879284, roughness: .86 }));
wall.position.set(3.5, 1.3, 0); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
const lane = new THREE.Mesh(new THREE.BoxGeometry(40, .025, 4.2), new THREE.MeshStandardMaterial({ color: 0x23343b, roughness: .9 }));
lane.position.set(0, .03, 6); lane.receiveShadow = true; scene.add(lane);
const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0xae9c6e, roughness: .9 });
const stripeGeometry = new THREE.BoxGeometry(2, .015, .08);
for (let x = -18; x <= 18; x += 4) { const stripe = new THREE.Mesh(stripeGeometry, stripeMaterial); stripe.position.set(x, .05, 6); scene.add(stripe); }

const effects = new ViolenceEffects(scene, world), streetLife = createStreetLife(scene), player = createCharacterMesh(); scene.add(player);
const initial = createGame(world, 1998), carModel = createVehicleMesh(initial.vehicles[0].kind, 0xb69250, initial.vehicles[0].modelId); scene.add(carModel);
let state: GameState = initial, currentCase: Case = 'sidearm', elapsed = 0, paused = false, steps = 0, active = true;
let accumulator = 0, previousTime = 0, frameId = 0, eventSerial = 0;
let recent: string[] = [];
const presentation: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
function emit(type: GameEvent['type'], key: string, extra: Partial<GameEvent> = {}): void {
  const event: GameEvent = { ...extra, id: ++eventSerial, type, key };
  effects.event(event); recent.unshift(`${elapsed.toFixed(2)}s  ${key}`); recent.length = Math.min(recent.length, 6);
}
function reset(name: Case): void {
  currentCase = name; state = structuredClone(initial); elapsed = 0; steps = 0; eventSerial = 0; accumulator = 0; recent = [];
  effects.clear(); state.crowd = [state.crowd[0]]; state.peds = [];
  const ped = state.crowd[0], targetZ = name === 'vehicle' ? 6 : name === 'surface' ? -7 : 0;
  Object.assign(ped, { x: 0, z: targetZ, heading: -Math.PI / 2, previous: { x: 0, z: targetZ, heading: -Math.PI / 2 },
    health: name === 'fatal' ? 28 : 100, mode: 'idle', moving: false, idleTimer: 1000,
    route: { a: { x: 0, z: targetZ - 4 }, b: { x: 0, z: targetZ + 4 }, length: 8 }, progress: 4 });
  Object.assign(state.player, { x: name === 'scattergun' ? -4 : -8, z: 0, vehicleId: null, heading: Math.PI / 2 });
  state.foot.aimX = 1; state.foot.aimZ = 0;
  state.combat.equipped = name === 'vehicle' ? 'unarmed' : name === 'automatic' || name === 'scattergun' ? name : 'sidearm';
  state.vehicles = name === 'vehicle' || name === 'surface' ? [state.vehicles[0]] : [];
  const car = state.vehicles[0];
  if (car) Object.assign(car, { x: name === 'vehicle' ? -14 : 0, z: name === 'vehicle' ? 6 : 0, heading: Math.PI / 2,
    vx: 0, vz: 0, speed: 0, driver: 'traffic', previous: { x: name === 'vehicle' ? -14 : 0, z: name === 'vehicle' ? 6 : 0, heading: Math.PI / 2 } });
  element('scene-title').textContent = descriptions[name][0]; element('scene-detail').textContent = descriptions[name][1];
  document.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scene === name)));
  draw();
}
function step(): void {
  elapsed += FIXED_STEP; state.time = elapsed; steps++;
  const car = state.vehicles[0];
  if (car) {
    car.previous = { x: car.x, z: car.z, heading: car.heading };
    car.vx = currentCase === 'vehicle' && elapsed > .35 && car.x < 14 ? 28 : 0;
    car.speed = car.vx; car.x += car.vx * FIXED_STEP; car.wheelSpin += car.vx * FIXED_STEP / .36;
  }
  const shooting = currentCase !== 'vehicle' && elapsed >= .35 && elapsed < (currentCase === 'automatic' ? 1.45 : .39);
  stepCombat(state, { ...EMPTY_INPUT, attack: shooting }, FIXED_STEP, world, emit, {
    damageNpc() {},
    damageCivilian(ped, damage, dx, dz, strength) { damageCivilian(state, ped, damage, 'firearm', dx, dz, strength, emit); },
    damageVehicle(vehicle, damage) { vehicle.health = Math.max(0, vehicle.health - damage); },
    noise(position, radius) { panicCrowd(state, position, radius); },
  });
  stepCrowd(state, FIXED_STEP, world, emit);
  effects.update(state, FIXED_STEP);
}
function draw(): void {
  effects.configure(presentation); effects.update(state, 0);
  player.position.set(state.player.x, 0, state.player.z); player.rotation.y = -state.player.heading;
  const recoil = presentation.reducedMotion ? 0 : state.combat.muzzleTimer / .065;
  poseCharacter(player, 0, 0); poseCharacterAction(player, { armed: state.combat.equipped !== 'unarmed', recoil });
  poseCharacterWeapon(player, state.combat.equipped, recoil);
  const car = state.vehicles[0]; carModel.visible = !!car;
  if (car) { carModel.position.set(car.x, .035, car.z); carModel.rotation.y = -car.heading; poseVehicle(carModel, car, elapsed, presentation.reducedFlashes); }
  streetLife.update(state, 0, { x: 0, z: 0 }, { minX: -25, maxX: 25, minZ: -20, maxZ: 20 }, 1);
  renderer.render(scene, camera);
  const stats = effects.stats(), ped = state.crowd[0];
  element('stats').textContent = `TIME       ${elapsed.toFixed(2)} s\nHEALTH     ${Math.ceil(ped.health)} / 100\nSTATE      ${ped.mode}\nPARTICLES  ${stats.particles}\nSTAINS     ${stats.stains}\nFX BATCHES ${stats.drawCalls} / 3\nDRAW CALLS ${renderer.info.render.calls}`;
  status.dataset.error = String(errors.length > 0);
  status.textContent = errors.length ? `${errors.length} shader error(s). Inspect __COMBAT_SHOWCASE__.snapshot().shaderErrors.` : `WebGL active · ${renderer.info.programs?.length ?? 0} shader programs · ${steps} fixed steps`;
  element('events').textContent = recent.join('\n');
}
function resize(): void {
  const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight), half = 13;
  camera.left = -half * width / height; camera.right = half * width / height; camera.top = half; camera.bottom = -half;
  camera.updateProjectionMatrix(); renderer.setSize(width, height); draw();
}
function setPaused(value: boolean): void {
  paused = value; accumulator = 0; element('pause').textContent = value ? 'Resume' : 'Pause'; element('pause').setAttribute('aria-pressed', String(value));
}
function settingsChanged(): void {
  presentation.bloodIntensity = element<HTMLSelectElement>('blood').value as ViolencePresentation['bloodIntensity'];
  presentation.quality = element<HTMLSelectElement>('quality').value as ViolencePresentation['quality'];
  presentation.reducedMotion = element<HTMLInputElement>('motion').checked;
  presentation.reducedFlashes = element<HTMLInputElement>('flashes').checked;
  renderer.setPixelRatio(Math.min(devicePixelRatio, presentation.quality === 'low' ? 1 : 1.75));
  renderer.shadowMap.enabled = presentation.quality === 'high'; resize();
}
document.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => button.onclick = () => { setPaused(false); reset(button.dataset.scene as Case); });
element('replay').onclick = () => { setPaused(false); reset(currentCase); };
element('pause').onclick = () => setPaused(!paused);
element('step').onclick = () => { setPaused(true); step(); draw(); };
for (const id of ['blood', 'quality', 'motion', 'flashes']) element(id).addEventListener('change', settingsChanged);
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
const observer = new ResizeObserver(resize); observer.observe(host);
function frame(now: number): void {
  const dt = Math.min(.1, Math.max(0, (now - previousTime) / 1000)); previousTime = now;
  if (!paused) { accumulator += dt; while (accumulator >= FIXED_STEP) { step(); accumulator -= FIXED_STEP; } }
  draw(); if (active) frameId = requestAnimationFrame(frame);
}
reset('sidearm'); resize(); frameId = requestAnimationFrame(frame);
Object.defineProperty(window, '__COMBAT_SHOWCASE__', { value: Object.freeze({
  reset(name: Case = currentCase) { if (!(name in descriptions)) throw new Error('Unknown combat scene'); setPaused(true); reset(name); },
  advance(count = 1) { setPaused(true); for (let i = 0; i < Math.min(6000, Math.max(0, Math.floor(count))); i++) step(); draw(); },
  snapshot() { return { scene: currentCase, seed: 1998, time: elapsed, steps, health: state.crowd[0].health, mode: state.crowd[0].mode,
    effects: effects.stats(), settings: { ...presentation }, shaderErrors: [...errors], programs: renderer.info.programs?.length ?? 0 }; },
}) });
window.addEventListener('pagehide', () => {
  active = false; cancelAnimationFrame(frameId); observer.disconnect(); effects.dispose(); streetLife.dispose();
  disposeModel(player); disposeModel(carModel); ground.geometry.dispose(); ground.material.dispose(); wall.geometry.dispose(); wall.material.dispose();
  lane.geometry.dispose(); lane.material.dispose(); stripeGeometry.dispose(); stripeMaterial.dispose(); sun.shadow.dispose(); renderer.dispose();
}, { once: true });
