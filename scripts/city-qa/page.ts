/** Development-only production-renderer fixture; never imported by the game entry point. */
import * as THREE from 'three';
import { climateAt, type Weather } from '../../game/climate';
import { createGame, EMPTY_INPUT } from '../../game/core/simulation';
import type { GameState } from '../../game/core/types';
import { GameRenderer } from '../../game/render/renderer';
import { WORLD } from '../../game/world';

interface CityView {
  id: string; title: string; x: number; z: number; viewHeight: number;
  quality: 'high' | 'low'; weather: Weather;
  /** Offshore camera centers use a separate, grounded inspection character. */
  player?: { x: number; z: number };
}

const SEED = 1998;
const SEASON = 'autumn' as const;
const FIXED_TIME = 0;
const VIEWS: readonly CityView[] = [
  { id: 'rail-crossing', title: 'Rail crossing', x: 320, z: -337.5, viewHeight: 60, quality: 'high', weather: 'clear' },
  { id: 'switchyard', title: 'Switchyard streets', x: 400, z: -257.5, viewHeight: 115, quality: 'low', weather: 'clear' },
  { id: 'rook-venn-driveway', title: 'Rook and Venn driveway', x: -80, z: 44, viewHeight: 72, quality: 'low', weather: 'clear' },
  { id: 'harbor', title: 'Harbor access and piers', x: -83, z: 112, viewHeight: 85, quality: 'high', weather: 'clear' },
  { id: 'blackglass', title: 'Blackglass wet streets', x: 320, z: -520, viewHeight: 120, quality: 'high', weather: 'rain' },
  { id: 'low-ward', title: 'Low Ward streets', x: -80, z: -280, viewHeight: 120, quality: 'low', weather: 'clear' },
  { id: 'crown-hill', title: 'Crown Hill gardens and terraces', x: -80, z: -640, viewHeight: 120, quality: 'low', weather: 'clear' },
  { id: 'municipal-core', title: 'Municipal Core civic streets', x: -160, z: -480, viewHeight: 120, quality: 'low', weather: 'clear' },
  { id: 'freighter', title: 'Harbor freighter and quay', x: -35, z: 157, viewHeight: 90, quality: 'low', weather: 'clear', player: { x: -80, z: 104 } },
];

const metadata = Object.freeze({
  fixture: 'city-production-webgl', version: 1,
  pipeline: 'GameRenderer with production createCity, materials, signs, atmosphere and post-processing',
  seed: SEED, simulationTime: FIXED_TIME, season: SEASON, paused: true,
  reducedMotion: true, reducedFlashes: true, renderedFramesPerView: 2,
  camera: 'Public zoom and snapToPlayer; production orthographic camera, including roof clearance',
  population: 'Seeded createGame population, frozen without simulation steps',
  limitations: [
    'Static render integration checks; these frames do not measure frame rate, input, collision traversal or moving weather.',
    'Reduced motion suppresses precipitation particles and animation; Blackglass still uses production wet-surface shading.',
    'The freighter camera is centered offshore while the inspection character stays on land.',
    'Native WebGL screenshots are renderer evidence, not a pixel-perfect cross-platform image baseline.',
  ],
});

const host = document.getElementById('view')!;
const select = document.getElementById('scene') as HTMLSelectElement;
const status = document.getElementById('status')!;
const settings = document.getElementById('settings')!;
const shaderErrors: string[] = [];
const contextErrors: string[] = [];
let game: GameRenderer | undefined;
let state: GameState;
let current = VIEWS[0];
let ready = false, disposed = false, drawing = false, framesRendered = 0;
let latest: ReturnType<typeof collectSnapshot> | undefined;

function requireRenderer(): GameRenderer {
  if (!game || disposed) throw new Error('City QA renderer is unavailable or disposed');
  return game;
}

/** Read the presented WebGL framebuffer synchronously, before its drawing buffer can be discarded. */
function sampleFramebuffer(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
  const pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const stride = Math.max(1, Math.floor(Math.sqrt(width * height / 8192)));
  const colors = new Set<number>();
  let samples = 0, opaque = 0, nonBlack = 0, minLuma = 255, maxLuma = 0;
  for (let y = 0; y < height; y += stride) for (let x = 0; x < width; x += stride) {
    const i = (y * width + x) * 4, r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const luma = .2126 * r + .7152 * g + .0722 * b;
    samples++; opaque += Number(pixels[i + 3] >= 250); nonBlack += Number(Math.max(r, g, b) > 8);
    minLuma = Math.min(minLuma, luma); maxLuma = Math.max(maxLuma, luma);
    colors.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));
  }
  return { width, height, samples, uniqueQuantizedColors: colors.size,
    opaqueFraction: opaque / samples, nonBlackFraction: nonBlack / samples,
    minLuma, maxLuma, lumaRange: maxLuma - minLuma };
}

function collectSnapshot() {
  const view = requireRenderer(), gl = view.renderer.getContext();
  const city = view.scene.getObjectByName('vesper-bay');
  if (!city?.userData.cityStats) throw new Error('Production city statistics are missing');
  const programs = (view.renderer.info.programs ?? []).map(program => {
    const linked = gl.getProgramParameter(program.program, gl.LINK_STATUS) === true;
    const vertexCompiled = gl.getShaderParameter(program.vertexShader, gl.COMPILE_STATUS) === true;
    const fragmentCompiled = gl.getShaderParameter(program.fragmentShader, gl.COMPILE_STATUS) === true;
    const source = gl.getShaderSource(program.vertexShader) ?? '';
    return { id: program.id, name: program.name, linked, vertexCompiled, fragmentCompiled,
      cityProfile: source.includes('cityProfile') && source.includes('cityPlan'),
      ...(linked && vertexCompiled && fragmentCompiled ? {} : {
        log: [gl.getProgramInfoLog(program.program), gl.getShaderInfoLog(program.vertexShader), gl.getShaderInfoLog(program.fragmentShader)].filter(Boolean).join('\n'),
      }),
    };
  });
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse));
  const visibleCityBatches = city.children.filter(object => object instanceof THREE.InstancedMesh
    && object.name.startsWith('city-chunk:') && object.visible && frustum.intersectsObject(object)).length;
  const pixels = sampleFramebuffer(gl);
  const glErrors: number[] = [];
  for (let i = 0; i < 8; i++) { const error = gl.getError(); if (error === gl.NO_ERROR) break; glErrors.push(error); }
  const rect = view.canvas.getBoundingClientRect();
  return {
    view: structuredClone(current), seed: SEED, simulationTime: state.time, tick: state.tick,
    climate: climateAt(FIXED_TIME, true, SEASON, current.weather),
    quality: view.quality, reducedMotion: view.reducedMotion, reducedFlashes: view.reducedFlashes,
    player: { x: state.player.x, z: state.player.z, vehicleId: state.player.vehicleId },
    population: { vehicles: state.vehicles.length, crowd: state.crowd.length },
    framesRendered, stats: view.getStats(), city: { ...city.userData.cityStats }, visibleCityBatches,
    camera: {
      position: view.camera.position.toArray(), projection: view.camera.projectionMatrix.toArray(),
      world: view.camera.matrixWorld.toArray(), groundBounds: view.groundViewBounds(),
      center: view.groundAtScreen(rect.left + rect.width / 2, rect.top + rect.height / 2),
      viewHeight: view.camera.top - view.camera.bottom,
    },
    render: {
      width: rect.width, height: rect.height, pixelRatio: view.renderer.getPixelRatio(),
      shadows: view.renderer.shadowMap.enabled,
      passes: view.composer.passes.map(pass => ({ name: pass.constructor.name, enabled: pass.enabled })),
    },
    webgl: {
      version: String(gl.getParameter(gl.VERSION)), renderer: String(gl.getParameter(gl.RENDERER)),
      contextLost: gl.isContextLost(), glErrors, contextErrors: [...contextErrors], shaderErrors: [...shaderErrors],
      programs, programCount: programs.length, cityProfilePrograms: programs.filter(program => program.cityProfile).length,
    },
    pixels,
  };
}

function draw(): void {
  const view = requireRenderer();
  view.render(state, EMPTY_INPUT, 0, 1, false, true, climateAt(FIXED_TIME, true, SEASON, current.weather));
  framesRendered++;
}

function drawFrame(measure: boolean): Promise<void> {
  return new Promise((resolve, reject) => requestAnimationFrame(() => {
    try { draw(); if (measure) latest = collectSnapshot(); resolve(); } catch (error) { reject(error); }
  }));
}

async function show(id: string) {
  if (drawing) throw new Error('A city frame is already rendering');
  const next = VIEWS.find(view => view.id === id);
  if (!next) throw new Error(`Unknown city view: ${id}`);
  const view = requireRenderer();
  drawing = true; select.disabled = true;
  try {
    current = next;
    state = createGame(WORLD, SEED);
    state.time = FIXED_TIME; state.city.freeRoam = true; state.city.active = null;
    state.events = []; state.eventSerial = 0;
    Object.assign(state.player, current.player ?? { x: current.x, z: current.z }, { vehicleId: null, moving: false, sprinting: false });
    for (const vehicle of state.vehicles) if (vehicle.driver === 'player') vehicle.driver = null;
    view.zoom = current.viewHeight / 51;
    view.setQuality(current.quality);
    // snapToPlayer accepts state without mutating it. The paused render keeps this focus
    // for the offshore crop, while actors and lighting still use the actual grounded state.
    view.snapToPlayer({ ...state, player: { ...state.player, x: current.x, z: current.z } });
    view.capturePrevious(state);
    select.value = current.id;
    settings.textContent = `${current.quality.toUpperCase()} · ${SEASON} / ${current.weather} · seed ${SEED} · paused / reduced motion`;
    status.textContent = `Rendering ${current.title}…`;
    await drawFrame(false);
    await drawFrame(true);
    status.textContent = `${current.title} · production WebGL frame`;
    return snapshot();
  } finally { drawing = false; if (!disposed) select.disabled = false; }
}

function snapshot() {
  if (!latest) throw new Error('No city frame has been captured');
  return structuredClone(latest);
}

function dispose(): void {
  if (disposed) return;
  disposed = true; ready = false; select.disabled = true;
  game?.dispose();
}

const api = { metadata, scenes: VIEWS, get ready() { return ready; }, show, snapshot, dispose };
declare global {
  interface Window {
    __CITY_QA__?: typeof api;
    __CITY_QA_FAILURE__?: string;
  }
}

async function initialize(): Promise<void> {
  if (!import.meta.env.DEV) throw new Error('City QA is available only from the development server');
  for (const preset of VIEWS) {
    const option = document.createElement('option'); option.value = preset.id; option.textContent = preset.title; select.append(option);
  }
  game = new GameRenderer(host);
  game.reducedMotion = true; game.reducedFlashes = true;
  game.renderer.debug.checkShaderErrors = true;
  game.renderer.debug.onShaderError = (gl, program, vertex, fragment) => shaderErrors.push(
    [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n') || 'Shader compilation failed');
  game.canvas.addEventListener('webglcontextlost', () => contextErrors.push('WebGL context lost'));
  Object.defineProperty(window, '__CITY_QA__', { value: Object.freeze(api) });
  await show(VIEWS[0].id);
  ready = true;
}

function fail(error: unknown): void {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  window.__CITY_QA_FAILURE__ = message; ready = false;
  status.dataset.error = 'true'; status.textContent = `City render failed: ${message}`;
  console.error(message);
}

select.addEventListener('change', () => { void show(select.value).catch(fail); });
window.addEventListener('pagehide', dispose, { once: true });
void initialize().catch(fail);
