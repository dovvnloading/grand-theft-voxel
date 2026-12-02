/** Development-only visual bench. Never imported by game/main.ts. */
import * as THREE from 'three';
import { createGame, EMPTY_INPUT, FIXED_STEP } from '../../game/core/simulation';
import { stepCombat } from '../../game/core/combat';
import { damageCivilian, panicCrowd, stepCrowd } from '../../game/core/crowd';
import { createStreetLife } from '../../game/render/street-life';
import { createCharacterMesh, createVehicleMesh, disposeModel, poseCharacter, poseCharacterAction, poseCharacterWeapon, poseVehicle } from '../../game/render/models';
import { ViolenceEffects, type ViolencePresentation } from '../../game/render/violence-effects';
import { WeaponPresentation } from '../../game/render/weapon-presentation';
import { weaponDefinition, type FirearmId } from '../../game/weapon-catalog';
import { AudioEngine } from '../../game/audio';
import type { GameEvent, GameState, WorldDefinition } from '../../game/core/types';

type Case = 'sidearm' | 'automatic' | 'scattergun' | 'fatal' | 'vehicle' | 'surface' | 'concrete'
  | 'reload-sidearm' | 'reload-automatic' | 'reload-scattergun';
type View = 'action' | 'arena' | 'weapon';
const descriptions: Record<Case, [string, string]> = {
  sidearm: ['Sidearm impact', 'One authoritative hit: directional blood, facade splashes, knockdown and recovery.'],
  automatic: ['Automatic burst', 'A sustained burst exercises hit reactions, particle reuse, the corpse pose and a settling pool.'],
  scattergun: ['Scattergun impact', 'Seven physical rays share one flash and casing; damage aggregates per victim.'],
  fatal: ['Fatal sidearm impact', 'A wounded target falls and slides. The pool follows the body as it settles, then dries in place.'],
  vehicle: ['Vehicle strike', 'A scripted 28 m/s crossing uses the real swept vehicle contact and civilian damage response.'],
  surface: ['Metal impact', 'A vehicle blocks the shot. Metal debris and a clipped tracer appear without a blood burst.'],
  concrete: ['Concrete impact', 'A solid facade stops the shot. Dust, chips and a clipped tracer describe the hard surface.'],
  'reload-sidearm': ['Rook Sidearm / handling', 'Fire, lower, remove the magazine, seat a fresh one and return to aim. The slide cycles with each shot.'],
  'reload-automatic': ['Switch Compact / handling', 'A controlled burst, magazine exchange and bolt manipulation, followed by a second burst.'],
  'reload-scattergun': ['Dock Scattergun / handling', 'A heavy recoil impulse, pump cycle and staged shell-loading motion. Ammunition remains simulation controlled.'],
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
let currentView: View = 'action', playbackRate = 1;
let recent: string[] = [];
const presentation: ViolencePresentation = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const audio = new AudioEngine();
let soundEnabled = false;
function updateAudio(): void {
  audio.update({ speed: 0, throttle: 0, handbrake: false, inVehicle: false, pursuit: 'clear',
    paused: paused || !soundEnabled, combat: state.combat });
}
const weaponPresentation = new WeaponPresentation();
function updateWeapon(dt: number) {
  const definition = weaponDefinition(state.combat.equipped);
  return weaponPresentation.update({ equipped: state.combat.equipped, shotSerial: state.combat.shotSerial,
    reloadProgress: state.combat.reloadTimer > 0 && definition ? 1 - state.combat.reloadTimer / definition.reloadTime : null,
    dt, time: elapsed, reducedMotion: presentation.reducedMotion });
}
let weaponPose = updateWeapon(0);
function emit(type: GameEvent['type'], key: string, extra: Partial<GameEvent> = {}): void {
  const event: GameEvent = { ...extra, id: ++eventSerial, type, key };
  effects.event(event); recent.unshift(`${elapsed.toFixed(2)}s  ${key}`); recent.length = Math.min(recent.length, 6);
  if (!soundEnabled || paused) return;
  if (key === 'weapon_fired') {
    audio.play(event.shot?.weapon === 'automatic' ? 'automatic' : event.shot?.weapon === 'scattergun' ? 'scattergun' : 'gunshot');
    if (event.shot?.hitKind === 'metal' || event.shot?.hitKind === 'concrete') audio.play(event.shot.hitKind === 'metal' ? 'metal-impact' : 'concrete-impact');
  }
  if (key === 'weapon_reload') audio.play('reload', 0, undefined, { weapon: state.combat.equipped });
  if (key === 'weapon_reloaded') audio.play('ready', 0, undefined, { weapon: state.combat.equipped });
  if (key === 'damage_impact' && event.impact) audio.play('body-impact', 0, undefined, { strength: event.impact.strength });
}
function reset(name: Case): void {
  currentCase = name; state = structuredClone(initial); elapsed = 0; steps = 0; eventSerial = 0; accumulator = 0; recent = [];
  effects.clear(); weaponPresentation.reset(); audio.setPaused(true); state.crowd = [state.crowd[0]]; state.peds = [];
  const handling = name.startsWith('reload-');
  const ped = state.crowd[0], targetZ = name === 'vehicle' ? 6 : name === 'surface' || name === 'concrete' || handling ? -12 : 0;
  Object.assign(ped, { x: 0, z: targetZ, heading: -Math.PI / 2, previous: { x: 0, z: targetZ, heading: -Math.PI / 2 },
    health: name === 'fatal' ? 28 : 100, mode: 'idle', moving: false, idleTimer: 1000,
    route: { a: { x: 0, z: targetZ - 4 }, b: { x: 0, z: targetZ + 4 }, length: 8 }, progress: 4 });
  Object.assign(state.player, { x: name === 'scattergun' ? -4 : -8, z: 0, vehicleId: null, heading: Math.PI / 2 });
  state.foot.aimX = 1; state.foot.aimZ = 0;
  state.combat.equipped = handling ? name.slice(7) as FirearmId
    : name === 'vehicle' ? 'unarmed' : name === 'automatic' || name === 'scattergun' ? name : 'sidearm';
  state.vehicles = name === 'vehicle' || name === 'surface' ? [state.vehicles[0]] : [];
  const car = state.vehicles[0];
  if (car) Object.assign(car, { x: name === 'vehicle' ? -14 : 0, z: name === 'vehicle' ? 6 : 0, heading: Math.PI / 2,
    vx: 0, vz: 0, speed: 0, driver: 'traffic', previous: { x: name === 'vehicle' ? -14 : 0, z: name === 'vehicle' ? 6 : 0, heading: Math.PI / 2 } });
  element('scene-title').textContent = descriptions[name][0]; element('scene-detail').textContent = descriptions[name][1];
  document.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scene === name)));
  weaponPose = updateWeapon(0); updateAudio(); frameCamera();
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
  const handling = currentCase.startsWith('reload-');
  const firstShotEnd = currentCase === 'automatic' ? 1.45 : currentCase === 'reload-automatic' ? .64 : .39;
  const shooting = currentCase !== 'vehicle' && (elapsed >= .35 && elapsed < firstShotEnd
    || handling && elapsed >= 3.2 && elapsed < (currentCase === 'reload-automatic' ? 3.5 : 3.24));
  stepCombat(state, { ...EMPTY_INPUT, attack: shooting, reload: handling && elapsed >= .8 && elapsed < .85 }, FIXED_STEP, world, emit, {
    damageNpc() {},
    damageCivilian(ped, damage, dx, dz, strength) { damageCivilian(state, ped, damage, 'firearm', dx, dz, strength, emit); },
    damageVehicle(vehicle, damage) { vehicle.health = Math.max(0, vehicle.health - damage); },
    noise(position, radius) { panicCrowd(state, position, radius); },
  });
  stepCrowd(state, FIXED_STEP, world, emit);
  effects.update(state, FIXED_STEP);
  weaponPose = updateWeapon(FIXED_STEP);
  updateAudio();
}
function draw(): void {
  effects.configure(presentation); effects.update(state, 0);
  player.position.set(state.player.x, 0, state.player.z); player.rotation.y = -state.player.heading;
  weaponPose = updateWeapon(0);
  const reloading = state.combat.reloadTimer > 0;
  poseCharacter(player, 0, 0); poseCharacterAction(player, {
    armed: state.combat.equipped !== 'unarmed', recoil: weaponPose.recoil, reloading, weaponPose,
  });
  poseCharacterWeapon(player, state.combat.equipped, weaponPose.recoil, reloading, weaponPose);
  const car = state.vehicles[0]; carModel.visible = !!car;
  if (car) { carModel.position.set(car.x, .035, car.z); carModel.rotation.y = -car.heading; poseVehicle(carModel, car, elapsed, presentation.reducedFlashes); }
  streetLife.update(state, 0, { x: 0, z: 0 }, { minX: -25, maxX: 25, minZ: -20, maxZ: 20 }, 1);
  renderer.render(scene, camera);
  const stats = effects.stats(), ped = state.crowd[0];
  const weapon = weaponDefinition(state.combat.equipped), ammo = weapon ? state.combat.ammo[weapon.id] : null;
  element('stats').textContent = `TIME       ${elapsed.toFixed(2)} s\nAMMO       ${ammo ? `${ammo.magazine} / ${ammo.reserve}` : 'UNARMED'}\nRELOAD     ${reloading ? `${Math.round((1 - state.combat.reloadTimer / weapon!.reloadTime) * 100)}%` : 'READY'}\nHEALTH     ${Math.ceil(ped.health)} / 100\nPARTICLES  ${stats.particles}\nSTAINS     ${stats.stains}\nFX BATCHES ${stats.drawCalls} / 3\nDRAW CALLS ${renderer.info.render.calls}`;
  status.dataset.error = String(errors.length > 0);
  status.textContent = errors.length ? `${errors.length} shader error(s). Inspect __COMBAT_SHOWCASE__.snapshot().shaderErrors.` : `WebGL active · ${renderer.info.programs?.length ?? 0} shader programs · ${steps} fixed steps`;
  element('events').textContent = recent.join('\n');
}
function frameCamera(): void {
  const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
  const half = currentView === 'arena' ? 13 : currentView === 'weapon' ? 1.75 : 4.9;
  camera.left = -half * width / height; camera.right = half * width / height; camera.top = half; camera.bottom = -half;
  if (currentView === 'weapon') {
    camera.position.set(state.player.x + 5.5, 4.2, state.player.z + 7.5);
    camera.lookAt(state.player.x + .15, 1, state.player.z);
  } else if (currentView === 'action') {
    const focusZ = currentCase === 'vehicle' ? 5 : 0;
    camera.position.set(-10, 12, 17 + focusZ); camera.lookAt(-3, .7, focusZ);
  } else { camera.position.set(-16, 26, 27); camera.lookAt(-1, .4, 1); }
  camera.updateProjectionMatrix();
}
function setView(view: View): void {
  currentView = view; element<HTMLSelectElement>('camera').value = view; frameCamera(); draw();
}
function resize(): void {
  frameCamera(); renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight)); draw();
}
function setPaused(value: boolean): void {
  paused = value; accumulator = 0; element('pause').textContent = value ? 'Resume' : 'Pause'; element('pause').setAttribute('aria-pressed', String(value));
  audio.setPaused(value || !soundEnabled);
}
function settingsChanged(): void {
  presentation.bloodIntensity = element<HTMLSelectElement>('blood').value as ViolencePresentation['bloodIntensity'];
  presentation.quality = element<HTMLSelectElement>('quality').value as ViolencePresentation['quality'];
  presentation.reducedMotion = element<HTMLInputElement>('motion').checked;
  presentation.reducedFlashes = element<HTMLInputElement>('flashes').checked;
  renderer.setPixelRatio(Math.min(devicePixelRatio, presentation.quality === 'low' ? 1 : 1.75));
  renderer.shadowMap.enabled = presentation.quality === 'high'; resize();
}
document.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach(button => button.onclick = () => {
  setPaused(false); reset(button.dataset.scene as Case);
  setView(currentCase.startsWith('reload-') ? 'weapon' : 'action');
});
element('replay').onclick = () => { setPaused(false); reset(currentCase); };
element('pause').onclick = () => setPaused(!paused);
element('step').onclick = () => { setPaused(true); step(); draw(); };
for (const id of ['blood', 'quality', 'motion', 'flashes']) element(id).addEventListener('change', settingsChanged);
element<HTMLSelectElement>('camera').onchange = event => setView((event.target as HTMLSelectElement).value as View);
element<HTMLSelectElement>('speed').onchange = event => { playbackRate = Number((event.target as HTMLSelectElement).value); };
element<HTMLInputElement>('sound').onchange = async event => {
  soundEnabled = (event.target as HTMLInputElement).checked;
  if (soundEnabled) { await audio.start(); audio.setVolume(.55); }
  audio.setPaused(paused || !soundEnabled); updateAudio();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
const observer = new ResizeObserver(resize); observer.observe(host);
function frame(now: number): void {
  const dt = Math.min(.1, Math.max(0, (now - previousTime) / 1000)); previousTime = now;
  if (!paused) {
    accumulator += dt * playbackRate;
    while (accumulator >= FIXED_STEP) { step(); accumulator -= FIXED_STEP; }
    draw();
  }
  if (active) frameId = requestAnimationFrame(frame);
}
reset('sidearm'); resize(); frameId = requestAnimationFrame(frame);
Object.defineProperty(window, '__COMBAT_SHOWCASE__', { value: Object.freeze({
  reset(name: Case = currentCase) { if (!(name in descriptions)) throw new Error('Unknown combat scene'); setPaused(true); reset(name); },
  advance(count = 1) { setPaused(true); for (let i = 0; i < Math.min(6000, Math.max(0, Math.floor(count))); i++) step(); draw(); },
  view(name: View) { if (!['action', 'arena', 'weapon'].includes(name)) throw new Error('Unknown view'); setView(name); },
  configure(options: Partial<ViolencePresentation>) {
    if (options.bloodIntensity) element<HTMLSelectElement>('blood').value = options.bloodIntensity;
    if (options.quality) element<HTMLSelectElement>('quality').value = options.quality;
    if (options.reducedMotion !== undefined) element<HTMLInputElement>('motion').checked = options.reducedMotion;
    if (options.reducedFlashes !== undefined) element<HTMLInputElement>('flashes').checked = options.reducedFlashes;
    settingsChanged();
  },
  snapshot() { return { scene: currentCase, seed: 1998, time: elapsed, steps, health: state.crowd[0].health, mode: state.crowd[0].mode,
    weapon: state.combat.equipped, ammo: structuredClone(state.combat.ammo), reloadTimer: state.combat.reloadTimer,
    weaponPose: { ...weaponPose }, view: currentView, drawCalls: renderer.info.render.calls,
    effects: effects.stats(), settings: { ...presentation }, shaderErrors: [...errors], programs: renderer.info.programs?.length ?? 0 }; },
}) });
window.addEventListener('pagehide', () => {
  active = false; cancelAnimationFrame(frameId); observer.disconnect(); effects.dispose(); streetLife.dispose(); audio.dispose();
  disposeModel(player); disposeModel(carModel); ground.geometry.dispose(); ground.material.dispose(); wall.geometry.dispose(); wall.material.dispose();
  lane.geometry.dispose(); lane.material.dispose(); stripeGeometry.dispose(); stripeMaterial.dispose(); sun.shadow.dispose(); renderer.dispose();
}, { once: true });
