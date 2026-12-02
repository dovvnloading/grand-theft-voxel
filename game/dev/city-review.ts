/** A repeatable production-renderer survey. This development entry never reads or writes a player save. */
import { createGame, activeVehicle, EMPTY_INPUT, FIXED_STEP, stepGame } from '../core/simulation';
import { climateAt, SEASONS, WEATHER, seasonNames, weatherNames, type Season, type Weather } from '../climate';
import { GameRenderer } from '../render/renderer';
import { WORLD } from '../world';
import './city-review.css';

const app = document.getElementById('city-review')!;
if (import.meta.env.DEV) startReview();
else app.textContent = 'The city review is available through the local development server.';

function startReview(): void {
  const scenes = [
    { id: 'breakwater', name: 'Breakwater · recovery street', x: -80, z: 40 },
    { id: 'harbor', name: 'Breakwater · harbor office', x: -80, z: 95 },
    { id: 'low-ward', name: 'Low Ward · ordinary blocks', x: -320, z: -240 },
    { id: 'market', name: 'Low Ward · Canal Market', x: -40, z: -160 },
    { id: 'switchyard', name: 'Switchyard · freight exchange', x: 360, z: -320 },
    { id: 'switchyard-street', name: 'Switchyard · workshop street', x: 320, z: -240 },
    { id: 'municipal-core', name: 'Municipal Core · Civic Hall', x: -200, z: -480 },
    { id: 'municipal-street', name: 'Municipal Core · ordinary blocks', x: -80, z: -480 },
    { id: 'crown-hill', name: 'Crown Hill · Highwater Gardens', x: -360, z: -560 },
    { id: 'crown-street', name: 'Crown Hill · terrace street', x: -80, z: -640 },
    { id: 'blackglass', name: 'Blackglass · Grand Palace', x: 280, z: -560 },
    { id: 'blackglass-street', name: 'Blackglass · ordinary blocks', x: 320, z: -480 },
    { id: 'lantern', name: 'Blackglass · Lantern Court', x: 520, z: -640 },
  ];
  app.innerHTML = `<main id="city-viewport" aria-label="Production city rendering"></main>
    <form class="review-controls" id="review-controls" aria-label="City review controls">
      <label>Viewpoint<select id="review-scene" aria-label="Viewpoint"></select></label>
      <label>Season<select id="review-season" aria-label="Season"></select></label>
      <label>Weather<select id="review-weather" aria-label="Weather"></select></label>
      <label>Quality<select id="review-quality" aria-label="Quality"><option value="high">High</option><option value="low">Performance</option></select></label>
      <label>Camera<select id="review-camera" aria-label="Camera"><option value="parked">Parked · normal zoom</option><option value="driving">Driving · 60 km/h framing</option><option value="detail">Detail · 0.62 zoom</option><option value="wide">Survey · 1.65 zoom</option></select></label>
      <label>X<input id="review-x" aria-label="World X" type="number" step="1" min="-440" max="600" /></label>
      <label>Z<input id="review-z" aria-label="World Z" type="number" step="1" min="-760" max="105" /></label>
      <button type="submit">Go</button>
      <span class="pan"><button type="button" data-pan="-15,0" aria-label="Pan west">←</button><button type="button" data-pan="0,-15" aria-label="Pan north">↑</button><button type="button" data-pan="0,15" aria-label="Pan south">↓</button><button type="button" data-pan="15,0" aria-label="Pan east">→</button></span>
      <button type="button" id="review-live" aria-pressed="false">Run traffic</button>
      <button type="button" id="review-reset" title="Reload this view with the original seed and renderer clock">Reset scene</button>
      <label class="checks"><input type="checkbox" id="review-effects" />Reduced effects</label>
    </form>
    <output class="review-stats" id="review-stats" aria-label="Render statistics"></output>
    <button type="button" id="review-reveal" aria-pressed="false">Hide controls</button>`;
  const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const sceneSelect = el<HTMLSelectElement>('review-scene'), weather = el<HTMLSelectElement>('review-weather');
  const season = el<HTMLSelectElement>('review-season');
  const quality = el<HTMLSelectElement>('review-quality'), camera = el<HTMLSelectElement>('review-camera');
  const inputX = el<HTMLInputElement>('review-x'), inputZ = el<HTMLInputElement>('review-z');
  const effects = el<HTMLInputElement>('review-effects'), liveButton = el<HTMLButtonElement>('review-live');
  const controls = el<HTMLFormElement>('review-controls'), stats = el<HTMLOutputElement>('review-stats');
  const reveal = el<HTMLButtonElement>('review-reveal');
  for (const scene of scenes) sceneSelect.add(new Option(scene.name, scene.id));
  for (const key of SEASONS) season.add(new Option(seasonNames[key], key));
  for (const key of WEATHER) weather.add(new Option(weatherNames[key], key));
  const query = new URL(location.href).searchParams;
  sceneSelect.value = scenes.some(scene => scene.id === query.get('scene')) ? query.get('scene')! : 'low-ward';
  weather.value = WEATHER.find(w => w === query.get('weather')) ?? 'clear';
  season.value = SEASONS.find(s => s === query.get('season')) ?? (weather.value === 'snow' ? 'winter' : 'autumn');
  if (query.get('quality') === 'low') quality.value = 'low';
  if (['parked', 'driving', 'detail', 'wide'].includes(query.get('camera') ?? '')) camera.value = query.get('camera')!;
  effects.checked = query.get('effects') === 'reduced';
  if (query.get('clean') === '1') {
    controls.hidden = stats.hidden = true; reveal.textContent = 'Show controls'; reveal.setAttribute('aria-pressed', 'true');
  }
  let renderer: GameRenderer;
  try { renderer = new GameRenderer(el('city-viewport')); }
  catch (error) {
    const message = document.createElement('p'); message.className = 'review-error'; message.setAttribute('role', 'alert');
    message.textContent = `The city could not start: ${error instanceof Error ? error.message : String(error)}`; app.append(message); return;
  }
  renderer.reducedMotion = effects.checked;
  renderer.reducedFlashes = true;
  renderer.setQuality(quality.value as 'high' | 'low');
  let state = createGame(WORLD, 1998), live = false, dirty = true, last = performance.now(), accumulator = 0;
  let frameId = 0, lastStats = 0, frameCount = 0, intervalStart = performance.now(), fps = 0;

  function remember(): void {
    const url = new URL(location.href);
    url.searchParams.set('scene', sceneSelect.value); url.searchParams.set('weather', weather.value);
    url.searchParams.set('season', season.value);
    url.searchParams.set('quality', quality.value); url.searchParams.set('camera', camera.value);
    url.searchParams.set('x', inputX.value); url.searchParams.set('z', inputZ.value);
    if (effects.checked) url.searchParams.set('effects', 'reduced'); else url.searchParams.delete('effects');
    if (controls.hidden) url.searchParams.set('clean', '1'); else url.searchParams.delete('clean');
    history.replaceState(null, '', url);
    // The optional static comparison shell supplies this link. Keep its real
    // href current too, so opening it in a new tab preserves the same view.
    const compare = document.getElementById('compare-version') as HTMLAnchorElement | null;
    if (compare) { const target = new URL(compare.href); target.search = url.search; compare.href = target.href; }
  }
  function invalidate(): void {
    dirty = true; el('city-viewport').setAttribute('aria-busy', 'true');
    if (!frameId) frameId = requestAnimationFrame(frame);
  }
  function relocate(x: number, z: number): void {
    const car = activeVehicle(state)!;
    Object.assign(car, { x, z, vx: 0, vz: 0, speed: 0, heading: 0, previous: { x, z, heading: 0 } });
    Object.assign(state.player, { x, z, heading: 0 });
    inputX.value = String(Number(x.toFixed(1))); inputZ.value = String(Number(z.toFixed(1)));
    renderer.capturePrevious(state); renderer.snapToPlayer(state); invalidate(); remember();
  }
  function setCamera(): void {
    // Driving preset matches the normal camera's span at 60 km/h, with a stopped car for repeatable comparisons.
    renderer.zoom = camera.value === 'detail' ? .62 : camera.value === 'wide' ? 1.65 : camera.value === 'driving' ? (77 + 60 / 3.6 * 1.2) / 77 : 1;
    renderer.snapToPlayer(state); invalidate(); remember();
  }
  function resetScene(useQuery = false): void {
    live = false; liveButton.textContent = 'Run traffic'; liveButton.setAttribute('aria-pressed', 'false');
    state = createGame(WORLD, 1998);
    state.city.freeRoam = true; state.mission.completed = true; state.mission.stage = 'complete';
    state.time = 43; state.tick = 2580;
    const scene = scenes.find(scene => scene.id === sceneSelect.value)!;
    const x = useQuery && query.has('x') ? Number(query.get('x')) : scene.x;
    const z = useQuery && query.has('z') ? Number(query.get('z')) : scene.z;
    relocate(Number.isFinite(x) ? x : scene.x, Number.isFinite(z) ? z : scene.z);
    setCamera(); accumulator = 0;
  }
  function draw(dt: number): void {
    renderer.render(state, EMPTY_INPUT, dt, 1, false, !live, climateAt(state.time, true, season.value as Season, weather.value as Weather));
    el('city-viewport').setAttribute('aria-busy', 'false');
    stats.dataset.renderedSeason = season.value;
    stats.dataset.renderedView = `${sceneSelect.value}/${inputX.value}/${inputZ.value}/${camera.value}/${weather.value}/${quality.value}/${effects.checked ? 'reduced' : 'full'}`;
  }
  function updateStats(now: number): void {
    const render = renderer.getStats(), city = renderer.scene.getObjectByName('vesper-bay')?.userData.cityStats;
    const scene = scenes.find(scene => scene.id === sceneSelect.value)!;
    stats.innerHTML = `<strong>${scene.name}</strong><br>${live ? 'LIVE' : 'FIXED FRAME'} · seed 1998 · t=${state.time.toFixed(2)}s · focus ${inputX.value}, ${inputZ.value} · ${camera.options[camera.selectedIndex].text}<br>`
      + `${quality.value.toUpperCase()} · ${renderer.canvas.width} × ${renderer.canvas.height} · ${render.calls} calls · ${render.triangles.toLocaleString()} triangles · ${render.geometries} GPU geometries · ${render.textures} textures`
      + (city ? `<br>City: ${city.boxInstances.toLocaleString()} boxes · ${city.geometryBatches} batches · ${city.sharedBoxMaterials} shared box materials · ${city.signTextures} sign textures` : '')
      + (live ? `<br>Observed render loop: ${fps.toFixed(1)} fps · reset for matched comparisons` : '<br>Production renderer · isolated simulation · matched, repeatable viewpoints')
      + '<br>GPU memory includes previously visited city chunks and cached live vehicles.';
    lastStats = now;
  }
  controls.addEventListener('submit', event => { event.preventDefault(); const x = Number(inputX.value), z = Number(inputZ.value); if (Number.isFinite(x) && Number.isFinite(z)) relocate(x, z); });
  sceneSelect.addEventListener('change', () => resetScene());
  camera.addEventListener('change', setCamera);
  weather.addEventListener('change', () => { invalidate(); remember(); });
  season.addEventListener('change', () => { invalidate(); remember(); });
  quality.addEventListener('change', () => { renderer.setQuality(quality.value as 'high' | 'low'); invalidate(); remember(); });
  effects.addEventListener('change', () => { renderer.reducedMotion = effects.checked; renderer.reducedFlashes = true; renderer.snapToPlayer(state); invalidate(); remember(); });
  for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-pan]')) button.addEventListener('click', () => {
    const [dx, dz] = button.dataset.pan!.split(',').map(Number); relocate(Number(inputX.value) + dx, Number(inputZ.value) + dz);
  });
  liveButton.addEventListener('click', () => { live = !live; liveButton.textContent = live ? 'Pause traffic' : 'Run traffic'; liveButton.setAttribute('aria-pressed', String(live)); accumulator = 0; invalidate(); });
  // A reload also resets the production renderer's private animation clock and
  // lazily uploaded geometry, while retaining this exact view in the URL.
  el('review-reset').addEventListener('click', () => { remember(); location.reload(); });
  reveal.addEventListener('click', () => { const hidden = !controls.hidden; controls.hidden = stats.hidden = hidden; reveal.textContent = hidden ? 'Show controls' : 'Hide controls'; reveal.setAttribute('aria-pressed', String(hidden)); remember(); });
  const resizeObserver = new ResizeObserver(invalidate); resizeObserver.observe(el('city-viewport'));
  resetScene(true);
  function frame(now: number): void {
    frameId = 0;
    const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
    if (live) {
      accumulator += dt;
      while (accumulator >= FIXED_STEP) { renderer.capturePrevious(state); stepGame(state, EMPTY_INPUT, FIXED_STEP, WORLD, renderer.groundViewBounds()); accumulator -= FIXED_STEP; }
    }
    if (live || dirty) { const changed = dirty; draw(dt); dirty = false; frameCount++; if (changed) updateStats(now); }
    if (now - intervalStart > 1000) { fps = frameCount * 1000 / (now - intervalStart); frameCount = 0; intervalStart = now; }
    if (now - lastStats > 500 || lastStats === 0) updateStats(now);
    if (live) frameId = requestAnimationFrame(frame);
  }
  // A browser may retain the page when following the comparison link. Keep its
  // WebGL context usable on Back, and dispose only when it is actually leaving.
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(frameId); frameId = 0; resizeObserver.disconnect(); renderer.dispose();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) { last = performance.now(); accumulator = 0; invalidate(); } });
}
