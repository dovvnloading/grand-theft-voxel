import * as THREE from 'three';
import { createGame, EMPTY_INPUT, FIXED_STEP } from '../../game/core/simulation';
import { createVehicleDamage, recordVehicleDamage } from '../../game/core/vehicle-damage';
import { VehicleEffects } from '../../game/render/vehicle-effects';
import { VehicleLighting, vehicleIgnition } from '../../game/render/vehicle-lighting';
import { createVehicleMesh, disposeModel, poseVehicle } from '../../game/render/models';
import { CityLighting } from '../../game/render/city-lighting';
import { cityUniforms } from '../../game/render/city-surfaces';
import { bakeDistrictIrradiance } from '../../game/render/district-irradiance';
import { frameCamera, groundViewBounds } from '../../game/render/camera';
import { GameRenderer } from '../../game/render/renderer';
import { climateAt } from '../../game/climate';
import { WORLD } from '../../game/world';
import type { GameState, VehicleState, WorldDefinition } from '../../game/core/types';

type Scenario = 'pristine' | 'headlights' | 'front-damage' | 'side-damage' | 'burning' | 'exploding' | 'wreck' | 'skid';
type Preset = 'high' | 'low' | 'comfort';
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = el('stage'), gameHost = el('game');
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15232a);
const camera = new THREE.OrthographicCamera();
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement); renderer.domElement.setAttribute('aria-label', 'Vehicle production rendering fixture');
const shaderErrors: string[] = [], contextErrors: string[] = [];
renderer.domElement.addEventListener('webglcontextlost', () => contextErrors.push('Isolated fixture WebGL context lost'));
function observeShaders(target: THREE.WebGLRenderer): void {
  target.debug.onShaderError = (gl, program, vertex, fragment) => shaderErrors.push(
    [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n'));
}
observeShaders(renderer);
const hemi = new THREE.HemisphereLight(0xc7dce1, 0x394144, 1.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffddb3, 2.2); sun.position.set(-25, 38, 17); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 100 }); scene.add(sun);
const world: WorldDefinition = { ...WORLD, bounds: { minX: -80, maxX: 80, minZ: -80, maxZ: 80 },
  roads: { vertical: [0], horizontal: [0], width: 22 }, obstacles: [] };
const uniforms = cityUniforms(), irradiance = bakeDistrictIrradiance(world.bounds, [], []);
uniforms.uDistrictLight.value = irradiance.texture; uniforms.uDistrictBounds.value.copy(irradiance.bounds);
const cityLighting = new CityLighting(scene, renderer, uniforms);
const owned: THREE.Mesh[] = [];
function box(width: number, height: number, depth: number, x: number, y: number, z: number, color: number, roughness = .8): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, roughness }));
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); owned.push(mesh); return mesh;
}
box(100, .12, 100, 0, -.06, 0, 0x36433e);
box(22, .08, 90, 0, .035, 0, 0x283438, .63);
box(2, .18, 90, -12, .09, 0, 0x69716c); box(2, .18, 90, 12, .09, 0, 0x69716c);
for (let z = -40; z <= 40; z += 5) box(.13, .02, 2.3, -6.5, .09, z, 0xc6b888);
for (let i = 0; i < 5; i++) {
  const z = -24 + i * 13;
  box(7, 2.5 + i % 3 * 1.3, 8, -18, 1.25 + i % 3 * .65, z, i % 2 ? 0x746754 : 0x6d7771);
  box(7, 3.6 + i % 2, 8, 19, 1.8 + i % 2 * .5, z, i % 2 ? 0x5f6867 : 0x7b7463);
}
const wall = box(10, 3.3, .65, 0, 1.65, -10, 0x6d7b78); wall.visible = false;
cityLighting.apply(scene);
const initial = createGame(WORLD, 1998), baseCar = structuredClone(initial.vehicles[0]);
const actors = new Map<string, THREE.Group>();
const model = createVehicleMesh(baseCar.kind, 0xbc9c58, baseCar.modelId);
cityLighting.apply(model); scene.add(model); actors.set(baseCar.id, model);
const lights = new VehicleLighting(scene), effects = new VehicleEffects(scene, world);
let state = structuredClone(initial), scenario: Scenario = 'pristine', preset: Preset = 'high', time = 0;
let gameRenderer: GameRenderer | undefined, gameplayState: GameState | undefined, mode: 'street' | 'gameplay' = 'street';
let eventSerial = 0, disposed = false;
const descriptions: Record<Scenario, string> = { pristine: 'Original Aster / intact body and lamps', headlights: 'Real dipped beams / opaque wall occlusion',
  'front-damage': 'Front impact / crumpled bonnet, broken lamps and glass', 'side-damage': 'Side impact / local deformation and shattered glass',
  burning: 'Engine fire / rising smoke, flames, embers and fire light', exploding: 'Vehicle detonation / fireball, pressure wave and debris',
  wreck: 'Burned-out shell / settled suspension and residual smoke', skid: 'Handbrake slide / paired world-space tire marks' };
function options() { return { quality: preset === 'low' ? 'low' as const : 'high' as const, reducedMotion: preset === 'comfort', reducedFlashes: preset === 'comfort' }; }

function condition(car: VehicleState, next: Scenario): void {
  car.health = 100; car.damage = createVehicleDamage(100); car.steering = .18; car.wreckTimer = 0;
  if (next === 'front-damage') {
    car.health = 49; recordVehicleDamage(car, 51, -Math.sin(car.heading), Math.cos(car.heading), 'vehicle');
  } else if (next === 'side-damage') {
    car.health = 52; recordVehicleDamage(car, 48, Math.cos(car.heading), Math.sin(car.heading), 'vehicle');
  } else if (['burning', 'exploding', 'wreck'].includes(next)) {
    car.health = next === 'burning' ? 15 : 0;
    Object.assign(car.damage, { front: .91, rear: .37, left: .58, right: .42, heat: next === 'wreck' ? 0 : 1,
      burning: next !== 'wreck', fireTime: next === 'burning' ? 4 : next === 'wreck' ? 22 : 8, exploded: next !== 'burning', lastHealth: car.health });
    if (next !== 'burning') car.driver = null;
  }
}
function load(next: Scenario = scenario, quality: Preset = preset): void {
  scenario = next; preset = quality; mode = 'street'; stage.hidden = false; gameHost.hidden = true;
  el<HTMLSelectElement>('scenario').value = next; el<HTMLSelectElement>('quality').value = quality;
  state = structuredClone(initial); state.events = []; state.peds = []; state.crowd = [];
  const car = structuredClone(baseCar);
  Object.assign(car, { x: 0, z: next === 'headlights' ? 6 : 0, heading: next === 'headlights' ? 0 : .65,
    vx: 0, vz: 0, speed: 0, driver: 'player', previous: { x: 0, z: 0, heading: .65 } });
  condition(car, next); state.vehicles = [car];
  Object.assign(state.player, { x: car.x, z: car.z, vehicleId: car.id });
  time = 0; effects.clear(); lights.clear(); effects.configure(options());
  world.obstacles = next === 'headlights' ? [{ id: 'headlight-wall', x: 0, z: -10, width: 10, depth: .65, height: 3.3 }] : [];
  wall.visible = next === 'headlights';
  const night = next === 'headlights'; hemi.intensity = night ? .16 : 1.8; sun.intensity = night ? .12 : 2.2;
  scene.environmentIntensity = night ? .12 : 1;
  renderer.shadowMap.enabled = preset !== 'low'; cityLighting.setReflections(preset !== 'low');
  if (next === 'exploding') effects.event({ id: ++eventSerial, type: 'vehicle', key: 'vehicle_exploded', ref: car.id, x: car.x, z: car.z, value: 8 });
  if (next === 'skid') {
    for (let i = 0; i < 70; i++) {
      const angle = -.8 + i * .025; car.x = Math.sin(angle) * 7; car.z = Math.cos(angle) * 7 - 7;
      car.vx = Math.cos(angle) * 10; car.vz = -Math.sin(angle) * 10; car.speed = 10; car.heading = angle + 1.6;
      tick(FIXED_STEP, false);
    }
  } else if (next === 'burning' || next === 'wreck') {
    for (let i = 0; i < 150; i++) tick(FIXED_STEP, false);
  } else if (next === 'exploding') for (let i = 0; i < 10; i++) tick(FIXED_STEP, false);
  resize(); draw();
}
function tick(dt = FIXED_STEP, render = true): void {
  time += dt; state.time = time;
  effects.configure(options()); effects.update(state, dt, groundViewBounds(camera), { wind: .36, wetness: .2, handbrake: scenario === 'skid' });
  if (render) draw();
}
function draw(): void {
  if (disposed || mode !== 'street') return;
  const car = state.vehicles[0];
  model.position.set(car.x, .035, car.z); model.rotation.y = -car.heading;
  poseVehicle(model, car, time, options().reducedFlashes, vehicleIgnition(car));
  effects.update(state, 0, groundViewBounds(camera)); lights.update(state, actors, { x: 0, z: 0 }, world, FIXED_STEP, options().quality);
  renderer.render(scene, camera);
  el('label').textContent = descriptions[scenario]; el('status').textContent = shaderErrors.length ? 'SHADER ERROR' : 'WebGL frame rendered';
  el('stats').textContent = `${scenario} / ${preset}\n${renderer.info.render.calls} draw calls\n${renderer.info.render.triangles} triangles\n${renderer.info.programs?.length ?? 0} programs\n${JSON.stringify(effects.stats(), null, 2)}`;
}
function resize(): void {
  if (disposed || mode !== 'street') return;
  const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height); frameCamera(camera, new THREE.Vector3(0, 0, -3), width, height, 27, 150, 78); draw();
}
function pixels(target: THREE.WebGLRenderer) {
  const gl = target.getContext(), width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
  const data = new Uint8Array(width * height * 4); gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
  let min = 255, max = 0, nonBlack = 0, opaque = 0, samples = 0, checksum = 0;
  const colors = new Set<number>();
  for (let y = 0; y < height; y += 7) for (let x = 0; x < width; x += 7) {
    const i = (y * width + x) * 4, value = data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722;
    min = Math.min(min, value); max = Math.max(max, value); if (value > 4) nonBlack++; if (data[i + 3] > 250) opaque++; samples++;
    colors.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4)); checksum = (checksum + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7) >>> 0;
  }
  return { width, height, samples, nonBlackFraction: nonBlack / samples, opaqueFraction: opaque / samples,
    lumaRange: max - min, uniqueQuantizedColors: colors.size, checksum };
}
function diagnostics(target = renderer) {
  const gl = target.getContext(), glErrors: number[] = [];
  for (let i = 0; i < 8; i++) { const error = gl.getError(); if (error === gl.NO_ERROR) break; glErrors.push(error); }
  const programs = (target.info.programs ?? []).map(program => ({ name: program.name, id: program.id,
    linked: gl.getProgramParameter(program.program, gl.LINK_STATUS) as boolean,
    vertexCompiled: gl.getShaderParameter(program.vertexShader, gl.COMPILE_STATUS) as boolean,
    fragmentCompiled: gl.getShaderParameter(program.fragmentShader, gl.COMPILE_STATUS) as boolean }));
  return { shaderErrors: [...shaderErrors], contextErrors: [...contextErrors], contextLost: gl.isContextLost(), glErrors, programs,
    programCount: programs.length, geometries: target.info.memory.geometries, textures: target.info.memory.textures,
    calls: target.info.render.calls, triangles: target.info.render.triangles };
}
function snapshot() {
  draw();
  return { scenario, preset, mode, car: structuredClone(state.vehicles[0]), effects: effects.stats(),
    lights: lights.lights.map(light => ({ intensity: light.intensity, range: light.distance, position: light.position.toArray(), target: light.target.position.toArray(),
      shadow: light.castShadow, shadowMapSize: light.shadow.mapSize.toArray() })),
    camera: { viewHeight: camera.top - camera.bottom, position: camera.position.toArray() }, webgl: diagnostics(), pixels: pixels(renderer) };
}
function illumination() {
  if (scenario !== 'headlights') load('headlights', preset);
  const sample = (x: number, z: number): number => {
    const gl = renderer.getContext(), p = new THREE.Vector3(x, .10, z).project(camera);
    const px = Math.round((p.x * .5 + .5) * gl.drawingBufferWidth), py = Math.round((p.y * .5 + .5) * gl.drawingBufferHeight);
    const bytes = new Uint8Array(5 * 5 * 4); gl.readPixels(px - 2, py - 2, 5, 5, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    let total = 0; for (let i = 0; i < bytes.length; i += 4) total += .2126 * bytes[i] + .7152 * bytes[i + 1] + .0722 * bytes[i + 2];
    return total / 25;
  };
  const probes = [-1.2, 0, 1.2].flatMap(x => [-3, -5, -7, -14, -16].map(z => ({ x, z })));
  draw(); const on = probes.map(probe => sample(probe.x, probe.z));
  const intensity = lights.lights.map(light => light.intensity); lights.lights.forEach(light => light.intensity = 0); renderer.render(scene, camera);
  const off = probes.map(probe => sample(probe.x, probe.z)); lights.lights.forEach((light, i) => light.intensity = intensity[i]); draw();
  return probes.map((probe, i) => ({ ...probe, on: on[i], off: off[i], addedLight: on[i] - off[i] }));
}
function warmCycles(cycles = 8) {
  const run = () => {
    for (const next of ['pristine', 'headlights', 'front-damage', 'side-damage', 'burning', 'exploding', 'wreck'] as const) {
      load(next); for (let i = 0; i < 3; i++) tick(.1);
    }
  };
  run(); run(); const before = diagnostics();
  for (let i = 0; i < Math.min(24, cycles); i++) run();
  const after = diagnostics(); return { cycles, before, after, effects: effects.stats() };
}
function gameplay(next: Scenario = scenario, quality: Preset = preset) {
  scenario = next; preset = quality; mode = 'gameplay'; stage.hidden = true; gameHost.hidden = false;
  if (!gameRenderer) {
    gameRenderer = new GameRenderer(gameHost); observeShaders(gameRenderer.renderer);
    gameRenderer.canvas.addEventListener('webglcontextlost', () => contextErrors.push('Full game WebGL context lost'));
  }
  const game = gameRenderer; game.setQuality(options().quality); game.reducedMotion = options().reducedMotion; game.reducedFlashes = options().reducedFlashes;
  gameplayState = structuredClone(initial); const vehicle = gameplayState.vehicles.find(car => car.id === gameplayState!.player.vehicleId)!;
  condition(vehicle, next); game.snapToPlayer(gameplayState);
  if (next === 'exploding') game.vehicleEvent({ id: ++eventSerial, type: 'vehicle', key: 'vehicle_exploded', ref: vehicle.id, x: vehicle.x, z: vehicle.z, value: 8 });
  const frames = next === 'exploding' ? 2 : next === 'burning' || next === 'wreck' ? 4 : 1;
  const dt = next === 'burning' || next === 'wreck' ? .1 : FIXED_STEP;
  for (let i = 0; i < frames; i++) {
    gameplayState.time += dt;
    game.render(gameplayState, EMPTY_INPUT, dt, 1, false, false, climateAt(gameplayState.time, false, 'autumn', 'overcast'));
  }
  el('label').textContent = `${descriptions[next]} / normal gameplay zoom`;
  el('status').textContent = shaderErrors.length ? 'SHADER ERROR' : 'Full game frame rendered';
  const result = { scenario: next, preset, mode, car: structuredClone(vehicle), camera: { viewHeight: game.camera.top - game.camera.bottom,
    position: game.camera.position.toArray() }, webgl: diagnostics(game.renderer), pixels: pixels(game.renderer) };
  el('stats').textContent = JSON.stringify({ camera: result.camera, calls: result.webgl.calls, triangles: result.webgl.triangles }, null, 2);
  return result;
}
function dispose() {
  if (disposed) return; disposed = true;
  observer.disconnect(); gameRenderer?.dispose(); effects.dispose(); lights.dispose(); disposeModel(model);
  cityLighting.dispose(); irradiance.texture.dispose();
  for (const mesh of owned) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
  sun.shadow.dispose(); renderer.dispose();
}
const observer = new ResizeObserver(resize); observer.observe(stage);
el<HTMLSelectElement>('scenario').onchange = () => load(el<HTMLSelectElement>('scenario').value as Scenario);
el<HTMLSelectElement>('quality').onchange = () => mode === 'gameplay' ? gameplay(scenario, el<HTMLSelectElement>('quality').value as Preset) : load(scenario, el<HTMLSelectElement>('quality').value as Preset);
el('advance').onclick = () => { for (let i = 0; i < 60; i++) tick(FIXED_STEP, false); draw(); };
el('gameplay').onclick = () => gameplay();
load(); resize();
const api = Object.freeze({ load, snapshot, illumination, warmCycles, gameplay, advance: (frames = 1) => { for (let i = 0; i < Math.min(6000, frames); i++) tick(FIXED_STEP, false); draw(); }, dispose });
Object.defineProperty(window, '__VEHICLE_RENDER_QA__', { value: api });
declare global { interface Window { __VEHICLE_RENDER_QA__: typeof api } }
window.addEventListener('pagehide', dispose, { once: true });
