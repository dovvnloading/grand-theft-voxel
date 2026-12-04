/** Development-only inspector. Deliberately absent from the production HTML entry. */
import * as THREE from 'three';
import { VEHICLE_CATALOG, canSpawnVehicle, vehicleDefinition, type VehicleDefinition, type VehicleTrafficZone } from '../vehicle-catalog';
import { CITY_DISTRICTS } from '../city-content';
import { createVehicleMesh, disposeModel, poseVehicle } from '../render/models';
import { civilianPaint, stableHash } from '../vehicle-paint';
import './vehicle-showroom.css';

const app = document.getElementById('showroom')!;
if (!import.meta.env.DEV) {
  app.textContent = 'The fleet archive is available through the local development server.';
} else {
  startShowroom();
}

function startShowroom(): void {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand"><span class="monogram">LW</span><div><strong>LOW WATER / FLEET ARCHIVE</strong><small>VESPER BAY & BELLWETHER COUNTY · 1998</small></div></div>
      <div class="top-links"><span class="dev-tag">DEVELOPMENT REVIEW</span><a href="../">Back to game</a></div>
    </header>
    <div class="workspace">
      <aside class="catalog" aria-label="Catalogue filters">
        <h2 id="catalog-title">The complete fleet</h2>
        <div class="filters">
          <label class="field">Search the catalogue<input id="search" type="search" placeholder="Name, model ID, body or tag…" autocomplete="off" /></label>
          <label class="field">Category<select id="category"><option value="">All categories</option></select></label>
          <label class="field">Availability<select id="access"><option value="">All availability</option><option value="traffic">Moving traffic</option><option value="parked">Parking eligibility</option><option value="regional">Regional fleet</option><option value="reserved">Reserved only</option><option value="mission">Mission pool</option><option value="event">Event pool</option><option value="emergency">Emergency response</option></select></label>
        </div>
        <p class="result-count" id="result-count" aria-live="polite"></p>
        <nav class="model-nav" aria-label="Vehicle models"><ul id="model-list"></ul><p class="no-results" id="no-results" hidden>No matching vehicles. Try a different search or availability filter.</p></nav>
      </aside>
      <main class="inspector" id="inspector">
        <div class="inspector-head"><div><p class="eyebrow" id="eyebrow">Vehicle record</p><h1 id="model-title"></h1><p class="subtitle" id="model-subtitle"></p></div>
          <div class="head-actions"><button id="previous" type="button" aria-label="Previous matching vehicle">← Previous</button><button id="next" type="button" aria-label="Next matching vehicle">Next →</button><button id="sheet" type="button" aria-pressed="false">Body contact sheet</button></div>
        </div>
        <div class="empty-inspector" id="empty" hidden>No models match these filters. Clear the search to continue reviewing the fleet.</div>
        <section class="preview" id="preview" aria-label="Vehicle rendering">
          <span class="preview-caption">PROCEDURAL VOXEL MODEL / 1 METRE GRID</span><span class="preview-corner" id="render-summary"></span>
          <div class="sheet-labels" id="sheet-labels" hidden></div>
        </section>
        <section class="controls" id="controls" aria-label="Model preview controls">
          <div class="toggle-controls">
            <label><input id="rotate" type="checkbox" checked />Rotate</label><label><input id="occupied" type="checkbox" checked />Occupied</label>
            <label><input id="lamps" type="checkbox" />Brake / beacons</label><label><input id="steady" type="checkbox" checked />Reduce flashes</label><label><input id="wheels" type="checkbox" />Roll wheels</label>
            <label><input id="street" type="checkbox" />Street look</label><button id="shuffle" type="button" aria-label="Show another street paint, finish and accessory set">Shuffle</button>
          </div>
          <div class="angle-controls"><label for="angle">Angle</label><input id="angle" type="range" min="0" max="360" step="1" value="20" aria-label="Vehicle rotation angle" /><label for="view">View</label><select id="view"><option value="three-quarter">Three-quarter</option><option value="top">Overhead</option><option value="side">Side</option></select></div>
        </section>
        <section class="details" id="details">
          <div><h2>Vehicle specification</h2><dl class="specs" id="specs"></dl><p class="details-note">Handling uses the game's arcade simulation units. Mass is relative to the baseline compact; resistance scales collision damage. Height describes the body before rooftop equipment.</p></div>
          <div><h2>Placement & availability</h2><div class="availability-badges" id="badges"></div><p class="access-note" id="access-note"></p><dl class="pools" id="pools"></dl>
            <table class="districts"><caption class="eyebrow">Traffic and parking eligibility by area</caption><thead><tr><th scope="col">Area</th><th scope="col">Traffic</th><th scope="col">Parked</th></tr></thead><tbody id="districts"></tbody></table>
            <p class="details-note">Weights are relative within each eligible pool. An em dash means excluded. Current pursuit dispatch requests police tiers 1–2; other response services and reserved tags require an explicit authored request.</p>
          </div>
        </section>
        <p class="footer-note">Development catalogue review. The preview uses the game's production models and availability rules, and keeps one vehicle model in memory at a time. It does not create vehicles in a running game or alter saves. The contact sheet fits each representative independently.</p>
      </main>
    </div>`;
  const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const search = el<HTMLInputElement>('search'), category = el<HTMLSelectElement>('category'), access = el<HTMLSelectElement>('access');
  const rotate = el<HTMLInputElement>('rotate'), occupied = el<HTMLInputElement>('occupied'), lamps = el<HTMLInputElement>('lamps');
  const steady = el<HTMLInputElement>('steady'), wheels = el<HTMLInputElement>('wheels'), angle = el<HTMLInputElement>('angle'), view = el<HTMLSelectElement>('view');
  const street = el<HTMLInputElement>('street'), shuffle = el<HTMLButtonElement>('shuffle');
  let streetSeed = 1;
  const list = el<HTMLUListElement>('model-list'), preview = el<HTMLDivElement>('preview'), labels = el<HTMLDivElement>('sheet-labels');
  const inspector = el<HTMLElement>('inspector'), controls = el<HTMLElement>('controls'), details = el<HTMLElement>('details');
  const sheetButton = el<HTMLButtonElement>('sheet'), previous = el<HTMLButtonElement>('previous'), next = el<HTMLButtonElement>('next');
  const title = el<HTMLHeadingElement>('model-title'), subtitle = el<HTMLParagraphElement>('model-subtitle');
  const human = (value: string) => value.split('-').map(word => word[0]?.toUpperCase() + word.slice(1)).join(' ');
  const fmt = (value: number) => Number(value.toFixed(2)).toString();
  const eligible = (model: VehicleDefinition, source: 'traffic' | 'parked') => model.availability.regional
    ? Object.values(model.availability.regional).some(weights => weights[source] > 0)
    : (source === 'traffic' ? model.availability.trafficWeight : model.availability.parkedWeight) > 0;
  const reserved = (model: VehicleDefinition) => !eligible(model, 'traffic') && !eligible(model, 'parked');
  const representatives = [...new Set(VEHICLE_CATALOG.map(model => model.visual.body))].map(body => VEHICLE_CATALOG.find(model => model.visual.body === body)!);
  for (const name of [...new Set(VEHICLE_CATALOG.map(model => model.category))].sort()) {
    const option = new Option(human(name), name); category.add(option);
  }
  const query = new URL(location.href).searchParams;
  let selected: VehicleDefinition | undefined = vehicleDefinition(query.get('model') ?? '') ?? VEHICLE_CATALOG[0];
  let sheetMode = query.get('grid') === '1';
  let currentModel: THREE.Group | undefined;
  let yaw = 20 * Math.PI / 180, elapsed = 0, wheelSpin = 0, dirty = true, last = performance.now(), frameId = 0;
  let renderer: THREE.WebGLRenderer | undefined;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' }); }
  catch {
    const error = document.createElement('p'); error.className = 'graphics-error'; error.setAttribute('role', 'alert');
    error.textContent = 'WebGL 2 is unavailable. Enable hardware acceleration and reload for the live preview. All catalogue specifications and availability filters remain available below.';
    preview.append(error); sheetMode = false; sheetButton.disabled = true;
  }
  if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor(0x142b30);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('role', 'img');
    preview.prepend(renderer.domElement);
  }
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, .1, 100);
  scene.add(new THREE.HemisphereLight(0xdcebdc, 0x3e5555, 2.5));
  const key = new THREE.DirectionalLight(0xffe4b1, 3.5); key.position.set(-6, 10, -8); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: .1, far: 35 });
  key.shadow.normalBias = .04; key.shadow.bias = -.0003; scene.add(key);
  const fill = new THREE.DirectionalLight(0x8cc7cb, 1.4); fill.position.set(8, 5, 4); scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), new THREE.MeshStandardMaterial({ color: 0x1b3639, roughness: .95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.015; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(28, 28, 0x46625c, 0x29494a); grid.position.y = -.007; scene.add(grid);
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  if (motionPreference.matches) rotate.checked = false;

  function filtered(): VehicleDefinition[] {
    const needle = search.value.trim().toLowerCase();
    return VEHICLE_CATALOG.filter(model => {
      const a = model.availability;
      const haystack = [model.id, model.name, model.category, model.visual.body, ...Object.keys(a.regional ?? {}), ...a.missions, ...a.events, a.emergency?.service ?? ''].join(' ').toLowerCase();
      const allowed = !access.value || access.value === 'traffic' && eligible(model, 'traffic') || access.value === 'parked' && eligible(model, 'parked')
        || access.value === 'regional' && !!a.regional
        || access.value === 'reserved' && reserved(model) || access.value === 'mission' && a.missions.length > 0
        || access.value === 'event' && a.events.length > 0 || access.value === 'emergency' && !!a.emergency;
      return (!needle || haystack.includes(needle)) && (!category.value || model.category === category.value) && allowed;
    });
  }
  function remember(): void {
    const url = new URL(location.href);
    if (selected) url.searchParams.set('model', selected.id); else url.searchParams.delete('model');
    if (sheetMode) url.searchParams.set('grid', '1'); else url.searchParams.delete('grid');
    history.replaceState(null, '', url);
  }
  function releaseVehicle(): void {
    if (currentModel) disposeModel(currentModel);
    currentModel = undefined;
  }
  function updateList(): void {
    const models = sheetMode ? representatives : filtered();
    list.replaceChildren();
    el('result-count').textContent = sheetMode ? `${representatives.length} body families · ${VEHICLE_CATALOG.length} models total` : `${models.length} of ${VEHICLE_CATALOG.length} models`;
    el('no-results').hidden = models.length > 0;
    for (const model of models) {
      const li = document.createElement('li'), button = document.createElement('button'); button.type = 'button'; button.className = 'model-button';
      button.setAttribute('aria-current', String(!sheetMode && model.id === selected?.id));
      const name = document.createElement('strong'); name.textContent = model.name;
      const meta = document.createElement('small'); meta.textContent = `${human(model.visual.body)} · ${model.availability.regional ? 'Regional' : reserved(model) ? 'Reserved' : 'Ambient'}`;
      button.append(name, meta); button.addEventListener('click', () => choose(model)); li.append(button); list.append(li);
    }
    previous.disabled = sheetMode || models.length < 2; next.disabled = previous.disabled;
  }
  function updateDetails(model: VehicleDefinition): void {
    const spec = model.spec, a = model.availability;
    const values: [string, string][] = [
      ['Length', `${fmt(spec.length)} m`], ['Width', `${fmt(spec.width)} m`], ['Body height', `${fmt(model.visual.height)} m`],
      ['Top speed', `${fmt(spec.topSpeed)} m/s`], ['Acceleration', `${fmt(spec.acceleration)} m/s²`], ['Reverse', `${fmt(spec.reverseSpeed)} m/s`],
      ['Seats', String(model.seats)], ['Mass', `${fmt(spec.mass)}×`], ['Resistance', `${fmt(model.damageResistance)}×`],
      ['Grip', fmt(spec.grip)], ['Turn rate', fmt(spec.turnRate)], ['Brake force', fmt(spec.brakeForce)],
    ];
    const specs = el('specs'); specs.replaceChildren();
    for (const [label, value] of values) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value; const pair = document.createElement('div'); pair.append(dt, dd); specs.append(pair); }
    const badges = el('badges'); badges.replaceChildren();
    const entries = [a.regional ? 'Regional fleet' : '', eligible(model, 'traffic') ? 'Traffic' : '', eligible(model, 'parked') ? 'Parking eligible' : '', a.missions.length ? 'Mission' : '', a.events.length ? 'Event' : '', a.emergency ? `${human(a.emergency.service)} response` : ''].filter(Boolean);
    if (reserved(model)) entries.unshift('Reserved only');
    for (const text of entries) { const badge = document.createElement('span'); badge.className = `badge${text === 'Reserved only' ? ' reserved' : ''}`; badge.textContent = text; badges.append(badge); }
    el('access-note').textContent = a.regional
      ? 'Local traffic requires one of the listed areas. Vesper Bay renews district stock offscreen; Bellwether uses farm and road duties with authored parking. Parking weights describe eligibility, not extra curbside spawns.'
        + (model.id === 'threshing-king' ? ' The cutter engages in occupied forward drive; its front header is lethal. It stops when reversing, empty or wrecked.' : '')
      : reserved(model) ? 'Excluded from all ambient traffic and random curbside parking. An allowed mission, event or response request must explicitly select this vehicle.' : 'Eligible for the ambient pools shown below. District weights control how often it appears; adding models does not raise the active vehicle budget.';
    const response = a.emergency;
    const tiers = response ? [1, 2, 3, 4, 5].filter(tier => canSpawnVehicle(model.id, { source: 'emergency', service: response.service, tier })) : [];
    const pools: [string, string][] = [['Missions', a.missions.join(' · ') || 'None'], ['Events', a.events.join(' · ') || 'None'],
      ['Response', response ? `${human(response.service)} · eligible tiers ${tiers.join(', ')}` : 'None']];
    el('pools').replaceChildren();
    for (const [label, value] of pools) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value; el('pools').append(dt, dd); }
    el('districts').replaceChildren();
    const areas: { id: VehicleTrafficZone; name: string }[] = [...CITY_DISTRICTS];
    if (a.regional) areas.push({ id: 'bellwether-farms', name: 'Bellwether · farms' },
      { id: 'bellwether-roads', name: 'Bellwether · county roads' }, { id: 'bellwether-village', name: 'Bellwether · village' });
    for (const area of areas) {
      const row = document.createElement('tr'), name = document.createElement('th'); name.scope = 'row'; name.textContent = area.name; row.append(name);
      for (const source of ['traffic', 'parked'] as const) {
        const district = CITY_DISTRICTS.find(item => item.id === area.id)?.id;
        const value = document.createElement('td'); const weight = a.regional ? a.regional[area.id]?.[source] ?? 0
          : (source === 'traffic' ? a.trafficWeight : a.parkedWeight) * (district ? a.districts[district] ?? 1 : 1);
        value.textContent = canSpawnVehicle(model.id, { source, district, zone: area.id }) ? fmt(weight) : '—'; row.append(value);
      }
      el('districts').append(row);
    }
  }
  function frameCamera(model: VehicleDefinition, aspect: number, mode = view.value): void {
    const span = Math.max(model.spec.length, model.spec.width * 1.5, model.visual.height * 2) * 1.18 / Math.min(1, aspect);
    camera.left = -span * aspect / 2; camera.right = span * aspect / 2; camera.top = span / 2; camera.bottom = -span / 2;
    camera.up.set(0, 1, 0);
    if (mode === 'top') { camera.position.set(0, 25, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); }
    else if (mode === 'side') { camera.position.set(-25, model.visual.height * .5, 0); camera.lookAt(0, model.visual.height * .5, 0); }
    else { camera.position.set(-14, 12, -18); camera.lookAt(0, model.visual.height * .4, 0); }
    camera.updateProjectionMatrix();
  }
  function resize(): void {
    if (sheetMode) {
      const columns = Math.max(2, Math.min(5, Math.floor(preview.clientWidth / 175)));
      preview.style.height = `${Math.ceil(representatives.length / columns) * 190}px`;
    } else preview.style.height = '';
    renderer?.setSize(Math.max(1, preview.clientWidth), Math.max(1, preview.clientHeight), false);
    dirty = true;
  }
  function updateSelection(): void {
    releaseVehicle();
    inspector.classList.toggle('sheet-mode', sheetMode);
    sheetButton.setAttribute('aria-pressed', String(sheetMode)); sheetButton.textContent = sheetMode ? 'Single model view' : 'Body contact sheet';
    search.disabled = sheetMode; category.disabled = sheetMode; access.disabled = sheetMode;
    controls.hidden = sheetMode || !selected || !renderer; details.hidden = sheetMode || !selected; labels.hidden = !sheetMode;
    preview.hidden = !sheetMode && !selected; el('empty').hidden = sheetMode || !!selected;
    if (sheetMode) {
      title.textContent = 'Body contact sheet';
      subtitle.textContent = `${representatives.length} distinct body families · ${VEHICLE_CATALOG.length} authored models · select any silhouette to inspect`;
      el('eyebrow').textContent = 'The complete visual range';
      renderer?.domElement.setAttribute('aria-label', `Contact sheet of ${representatives.length} voxel vehicle body families`);
    } else if (selected) {
      title.textContent = selected.name; subtitle.textContent = `${selected.id} · ${human(selected.category)} · ${human(selected.visual.body)}`;
      el('eyebrow').textContent = selected.availability.regional ? 'Regional fleet record' : reserved(selected) ? 'Reserved vehicle record' : 'City fleet record';
      renderer?.domElement.setAttribute('aria-label', `Live voxel model of ${selected.name}. Rotate it using the angle control.`);
      if (renderer) {
        // Street look previews what an ambient city car of this model can look like.
        const streetLook = street.checked && selected.visual.livery === 'none', key = `showroom-${streetSeed}`;
        currentModel = createVehicleMesh(selected.kind, streetLook ? civilianPaint(key, selected) : selected.spec.color, selected.id,
          undefined, undefined, streetLook ? stableHash(key) : undefined);
        scene.add(currentModel);
        let meshes = 0, triangles = 0;
        currentModel.traverse(object => { if (object instanceof THREE.Mesh) { meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3; } });
        el('render-summary').textContent = `1 model · ${meshes} material batches · ${triangles.toLocaleString()} triangles${streetLook ? ` · street look ${streetSeed}` : ''}`;
      } else el('render-summary').textContent = 'Catalogue details available';
      updateDetails(selected);
    } else {
      title.textContent = 'No matching vehicles'; subtitle.textContent = 'Adjust the catalogue filters to continue.';
      el('eyebrow').textContent = 'Fleet archive';
    }
    resize(); dirty = true;
  }
  function choose(model: VehicleDefinition): void {
    if (sheetMode) { search.value = ''; category.value = ''; access.value = ''; }
    sheetMode = false; selected = model; updateList(); updateSelection(); remember();
  }
  function renderSheet(): void {
    if (!renderer) return;
    const width = preview.clientWidth, height = preview.clientHeight;
    const columns = Math.max(2, Math.min(5, Math.floor(width / 175))), cellWidth = width / columns, cellHeight = 190;
    labels.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    labels.style.gridAutoRows = `${cellHeight}px`; labels.replaceChildren();
    renderer.setScissorTest(false); renderer.setViewport(0, 0, width, height); renderer.clear();
    renderer.setScissorTest(true);
    for (const [index, definition] of representatives.entries()) {
      const col = index % columns, row = Math.floor(index / columns), y = height - (row + 1) * cellHeight;
      renderer.setScissor(col * cellWidth, y, cellWidth, cellHeight);
      renderer.setViewport(col * cellWidth, y + 27, cellWidth, cellHeight - 27); renderer.clear();
      const model = createVehicleMesh(definition.kind, definition.spec.color, definition.id);
      try {
        model.rotation.y = .35; scene.add(model);
        poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: true, driver: 'player' }, 0, true);
        frameCamera(definition, cellWidth / (cellHeight - 27), 'three-quarter'); renderer.render(scene, camera);
      } finally { disposeModel(model); }
      const button = document.createElement('button'); button.type = 'button'; button.className = 'sheet-cell';
      button.setAttribute('aria-label', `Inspect ${human(definition.visual.body)}: ${definition.name}`);
      const body = document.createElement('strong'), name = document.createElement('small'); body.textContent = human(definition.visual.body); name.textContent = definition.name;
      button.append(body, name); button.addEventListener('click', () => choose(definition)); labels.append(button);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, width, height);
  }
  function animate(now: number): void {
    if (!renderer) return;
    frameId = requestAnimationFrame(animate);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (document.hidden) return;
    if (sheetMode) { if (dirty) { renderSheet(); dirty = false; } return; }
    if (!currentModel || !selected) return;
    const animated = rotate.checked || wheels.checked || lamps.checked && !steady.checked;
    if (!dirty && !animated) return;
    elapsed += dt;
    if (rotate.checked) { yaw = (yaw + dt * .28) % (Math.PI * 2); angle.value = String(Math.round(yaw * 180 / Math.PI)); }
    if (wheels.checked) wheelSpin += dt * 6;
    currentModel.rotation.y = yaw;
    poseVehicle(currentModel, { steering: wheels.checked ? .35 : 0, wheelSpin, vx: 0, vz: wheels.checked ? -2 : 0, heading: 0,
      brakeLight: lamps.checked, siren: lamps.checked, driver: occupied.checked ? 'player' : null }, elapsed, steady.checked);
    frameCamera(selected, Math.max(.1, preview.clientWidth / Math.max(1, preview.clientHeight)));
    renderer.setScissorTest(false); renderer.setViewport(0, 0, preview.clientWidth, preview.clientHeight); renderer.render(scene, camera); dirty = false;
  }
  for (const filter of [search, category, access]) filter.addEventListener(filter === search ? 'input' : 'change', () => {
    const matches = filtered(); if (!matches.some(model => model.id === selected?.id)) selected = matches[0];
    updateList(); updateSelection(); remember();
  });
  const move = (offset: number) => { const models = filtered(); if (!models.length) return; const index = models.findIndex(model => model.id === selected?.id); choose(models[(index + offset + models.length) % models.length]); };
  previous.addEventListener('click', () => move(-1)); next.addEventListener('click', () => move(1));
  sheetButton.addEventListener('click', () => { sheetMode = !sheetMode; updateList(); updateSelection(); remember(); });
  angle.addEventListener('input', () => { rotate.checked = false; yaw = Number(angle.value) * Math.PI / 180; dirty = true; });
  for (const control of [rotate, occupied, lamps, steady, wheels, view]) control.addEventListener('change', () => { dirty = true; });
  street.addEventListener('change', updateSelection);
  shuffle.addEventListener('click', () => { streetSeed++; street.checked = true; updateSelection(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); dirty = true; });
  const reduceMotion = () => { if (motionPreference.matches) { rotate.checked = false; wheels.checked = false; steady.checked = true; dirty = true; } };
  motionPreference.addEventListener('change', reduceMotion);
  const observer = new ResizeObserver(resize); observer.observe(preview);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer.disconnect(); motionPreference.removeEventListener('change', reduceMotion); cancelAnimationFrame(frameId); releaseVehicle();
    floor.geometry.dispose(); floor.material.dispose(); grid.geometry.dispose();
    for (const material of Array.isArray(grid.material) ? grid.material : [grid.material]) material.dispose();
    key.shadow.map?.dispose(); renderer?.dispose();
  });
  updateList(); updateSelection(); remember(); if (renderer) frameId = requestAnimationFrame(animate);
}
