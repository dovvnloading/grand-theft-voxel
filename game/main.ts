import './style.css';
import { AudioEngine } from './audio';
import { GameRenderer } from './render/renderer';
import { InputController, DEFAULT_BINDINGS, type BindingAction } from './input';
import { GameUI, DEFAULT_SETTINGS, type Settings, type Screen } from './ui';
import { WORLD } from './world';
import { createGame, stepGame, resetCheckpoint, captureCheckpoint, activeVehicle, objectiveFor, chooseHarborOutcome, FIXED_STEP, EMPTY_INPUT } from './core/simulation';
import { loadCheckpoint, storeCheckpoint, SAVE_PREFIX, CHAPTER_SAVE_PREFIX, CITY_SAVE_PREFIX, type LoadedCheckpoint } from './storage';
import { createM03ChapterState, createCityExplorationState } from './core/chapter';
import { trackCityContract, cancelCityContract, cityCanStart, type CityHooks } from './core/city-life';
import type { GameEvent, GameInput, GameState } from './core/types';
import { MISSION_BEATS, EVENT_DIALOGUE } from './content';
import { CAMPAIGN_DIALOGUE } from './campaign-content';
import { M03_DIALOGUE } from './m03-content';
import { PerformanceCapture } from './performance';
import { CarRadio } from './radio';
import { availableStations, stationById, type RadioStationId } from './radio-content';
import { districtAt } from './city-content';
import { version } from '../package.json';

const SETTINGS_KEY = 'low-water:settings:v1';
const root = document.querySelector<HTMLElement>('#app')!;
const input = new InputController();
const audio = new AudioEngine();
const carRadio = new CarRadio(audio);
const lifecycle = new AbortController();
const performanceCapture = new PerformanceCapture();
let settings = readSettings();
let restored = readCheckpoint();
let state = restored.state ?? createGame(WORLD);
let menuState = createGame(WORLD, 1998);
const ui = new GameUI(root, settings, restored.state !== null);
if (readCheckpoint(CHAPTER_SAVE_PREFIX).state) ui.setHasSave(true);
if (readCheckpoint(CITY_SAVE_PREFIX).state) ui.setCityHasSave();
let renderer: GameRenderer;
let started = false, disposed = false;
let accumulator = 0, lastTime = performance.now(), elapsedRender = 0;
let lastEventId = state.eventSerial, pendingInteract = false;
let pendingAttack = false, pendingDodge = false, pendingCommand = false;
let activeSavePrefix = SAVE_PREFIX;
let completionPending: 'P00' | 'M01' | 'M02' | 'M03' | null = null;
let radioPriority = 0, frames = 0, fps = 60;
let frameHandle = 0;
let confirmNewUntil = 0;
let confirmChapterUntil = 0;
let lastQuality: Settings['quality'] | null = null;
let gameplayFrameAt: number | null = null;
let performanceUiAt = 0;
let captureConditions = '';
let captureObserver: ResizeObserver | undefined;

function performanceMetadata() {
  return {
    version, viewport: { width: ui.viewport.clientWidth, height: ui.viewport.clientHeight },
    pixelRatio: renderer.renderer.getPixelRatio(), quality: settings.quality,
    reducedMotion: settings.reducedMotion, reducedFlashes: settings.reducedFlashes,
  };
}

function refreshPerformance(): void { ui.updatePerformance(performanceCapture.snapshot()); }

function stopCapture(reason: string): void {
  if (!performanceCapture.active) return;
  performanceCapture.stop(reason); gameplayFrameAt = null; refreshPerformance();
}

function validateCaptureConditions(): void {
  if (!performanceCapture.active || captureConditions === JSON.stringify(performanceMetadata())) return;
  stopCapture('Viewport or graphics settings changed');
  ui.notify('Capture stopped because the viewport or graphics settings changed. Start a new capture to compare the same conditions.', 'PERFORMANCE', 7);
}

function downloadPerformance(): void {
  const report = performanceCapture.snapshot();
  if (!report.sampleCount) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = `low-water-performance-${version}.json`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readSettings(): Settings {
  const defaults = structuredClone(DEFAULT_SETTINGS);
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    const bounded = (key: string, min: number, max: number) => typeof raw[key] === 'number' && Number.isFinite(raw[key]) ? Math.max(min, Math.min(max, raw[key])) : defaults[key as 'master'];
    const bindings = { ...DEFAULT_BINDINGS };
    if (raw.bindings && typeof raw.bindings === 'object') {
      const entries = Object.entries(raw.bindings), values = entries.map(([, value]) => value);
      if (entries.every(([key]) => key in DEFAULT_BINDINGS) && new Set(values).size === values.length && values.every(v => typeof v === 'string' && !['KeyM', 'KeyR'].includes(v) && /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight)$/.test(v))) {
        Object.assign(bindings, raw.bindings);
        // Retain custom controls from older saves; assign free keys to new actions.
        const used = new Set(values as string[]);
        for (const action of Object.keys(DEFAULT_BINDINGS) as BindingAction[]) if (!(action in raw.bindings)) {
          const available = [DEFAULT_BINDINGS[action], 'KeyF', 'KeyC', 'KeyQ', ...Array.from({ length: 26 }, (_, i) => 'Key' + String.fromCharCode(65 + i))];
          const candidate = available.find(key => !used.has(key) && key !== 'KeyM' && key !== 'KeyR');
          if (candidate) { bindings[action] = candidate; used.add(candidate); }
        }
      }
    }
    return { master: bounded('master', 0, 1), music: bounded('music', 0, 1), subtitleScale: bounded('subtitleScale', .85, 1.5), sensitivity: bounded('sensitivity', .5, 1.5), quality: raw.quality === 'low' ? 'low' : 'high', reducedMotion: raw.reducedMotion === true, reducedFlashes: raw.reducedFlashes === true, bindings,
      radioStation: stationById(raw.radioStation)?.id ?? defaults.radioStation, radioEnabled: raw.radioEnabled !== false };
  } catch { return defaults; }
}

function readCheckpoint(prefix = SAVE_PREFIX): LoadedCheckpoint {
  try { return loadCheckpoint(localStorage, WORLD, prefix); }
  catch { return { state: null, recovered: false, corrupt: false, unavailable: true }; }
}

function saveCheckpoint(): void {
  try {
    storeCheckpoint(localStorage, state, WORLD, activeSavePrefix);
    ui.setSaveStatus(activeSavePrefix === SAVE_PREFIX ? 'CHECKPOINT SAVED' : activeSavePrefix === CITY_SAVE_PREFIX ? 'CITY SAVED' : 'CHAPTER SAVED');
    if (activeSavePrefix === CITY_SAVE_PREFIX) ui.setCityHasSave(); else ui.setHasSave(activeSavePrefix === CHAPTER_SAVE_PREFIX);
  } catch { ui.setSaveStatus('SAVE UNAVAILABLE'); ui.notify('Your browser could not store this checkpoint. Keep this tab open to retain the session.', 'SAVE NOTICE', 9); }
}

function applySettings(next: Settings): void {
  settings = next; input.bindings = { ...settings.bindings }; input.steeringSensitivity = settings.sensitivity;
  audio.setVolume(settings.master);
  if (renderer) {
    renderer.reducedMotion = settings.reducedMotion; renderer.reducedFlashes = settings.reducedFlashes;
    if (lastQuality !== settings.quality) { renderer.setQuality(settings.quality); lastQuality = settings.quality; }
    validateCaptureConditions();
  }
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Settings remain usable for this session. */ }
}

function screen(next: Screen): void {
  if (ui.screen === 'game' && next !== 'game') performanceCapture.interrupt();
  gameplayFrameAt = null;
  if (next !== 'settings' && input.onBinding) { input.onBinding = null; ui.updateSettings(settings); }
  input.clear(); accumulator = 0; pendingInteract = false; pendingAttack = false; pendingDodge = false; pendingCommand = false; ui.setScreen(next); input.enabled = next === 'game';
  audio.setPaused(next !== 'game');
  if (next === 'game') { void audio.start(); carRadio.wake(); }
  else carRadio.pause();
  if (next === 'performance') refreshPerformance();
}

function begin(continuing: boolean): void {
  stopCapture('Shift changed');
  activeSavePrefix = SAVE_PREFIX; ui.setChapterMode(false);
  if (continuing) {
    const loaded = readCheckpoint();
    if (!loaded.state) { ui.notify('The saved checkpoint could not be read. Start a new shift to play.', 'SAVE NOTICE', 8); return; }
    state = loaded.state;
    if (loaded.recovered) ui.notify('Recovered your previous checkpoint. The unreadable save is preserved.', 'SAVE RECOVERED', 7);
  } else state = createGame(WORLD);
  started = true; completionPending = null; confirmNewUntil = 0; lastEventId = state.eventSerial; radioPriority = 0;
  carRadio.newShift();
  ui.clearDialogue(); renderer.snapToPlayer(state); screen('game');
  if (!continuing) { ui.queueDialogue(MISSION_BEATS.delivery.dialogue); saveCheckpoint(); }
  else { ui.notify(objectiveFor(state, WORLD).title, 'SHIFT RESUMED', 5); }
}

function beginChapter(restart = false): void {
  stopCapture('Chapter changed');
  const loaded = restart ? null : readCheckpoint(CHAPTER_SAVE_PREFIX);
  state = loaded?.state ?? createM03ChapterState(WORLD);
  activeSavePrefix = CHAPTER_SAVE_PREFIX; started = true; completionPending = null;
  confirmChapterUntil = 0; lastEventId = state.eventSerial; radioPriority = 0;
  carRadio.newShift();
  ui.clearDialogue(); ui.setChapterMode(true); renderer.snapToPlayer(state); screen('game');
  if (!loaded?.state) saveCheckpoint();
  ui.notify(loaded?.state ? objectiveFor(state, WORLD).title : 'Meet Inez outside Mercer. She has a worker who needs a way out.', 'EVERYBODY EATS / CHAPTER', 7);
}

function beginCity(): void {
  stopCapture('City shift changed');
  const loaded = readCheckpoint(CITY_SAVE_PREFIX);
  state = loaded.state ?? createCityExplorationState(WORLD);
  activeSavePrefix = CITY_SAVE_PREFIX; started = true; completionPending = null;
  lastEventId = state.eventSerial; radioPriority = 0;
  carRadio.newShift();
  ui.clearDialogue(); ui.setChapterMode(false); renderer.snapToPlayer(state); screen('game');
  if (!loaded.state) saveCheckpoint();
  ui.notify(loaded.state ? 'Your city shift is ready. Open the atlas to pick your next ticket.' : 'Your car, six districts, twelve contracts. The ferry dispatcher has your first ticket. M opens the atlas.', 'VESPER BAY / AFTER HOURS', 8);
}
function cityMenuHooks(): CityHooks {
  return { capture: () => { captureCheckpoint(state, WORLD); saveCheckpoint(); }, reward: () => false,
    emit: (_type, _key, extra) => { if (extra?.text) ui.notify(extra.text, 'CITY DISPATCH', 6); } };
}

function activeRadioStation() {
  const stations = availableStations(state.city.freeRoam);
  return stations.find(station => station.id === settings.radioStation) ?? stations[0];
}

function tuneRadio(id: RadioStationId): void {
  settings.radioStation = id;
  settings.radioEnabled = true;
  applySettings(settings);
  carRadio.wake();
}

function toggleRadio(): void {
  settings.radioEnabled = !settings.radioEnabled;
  if (settings.radioEnabled) carRadio.wake();
  else { carRadio.pause(); audio.setMusicVolume(0); }
  applySettings(settings);
}

ui.onAction = (action, value) => {
  if (action === 'start') {
    if (hasStoredCheckpoint() && performance.now() > confirmNewUntil) {
      confirmNewUntil = performance.now() + 5000;
      const button = document.querySelector<HTMLElement>('#start-btn')!;
      button.innerHTML = '<span>RESTART P00? CLICK AGAIN</span><span>↻</span>';
      setTimeout(() => { if (ui.screen === 'title') ui.setHasSave(); }, 5000);
      return;
    }
    begin(false);
  }
  if (action === 'continue') begin(true);
  if (action === 'chapter') beginChapter();
  if (action === 'city') beginCity();
  if (action === 'city-track' && value) {
    if (state.city.active?.contractId === value) { screen('game'); ui.notify('Your current route is marked. The clock resumes with the city.', 'CITY DISPATCH', 4); return; }
    if (!cityCanStart(state) && !state.city.active) ui.notify('Finish your current story job first. City contracts are available between story jobs and in Explore Vesper Bay.', 'CITY DISPATCH', 7);
    else if (trackCityContract(state, value)) { captureCheckpoint(state, WORLD); saveCheckpoint(); screen('game'); ui.notify('Pickup marked. Meet the contact to accept the ticket.', 'CITY DISPATCH', 5); }
  }
  if (action === 'city-untrack' && trackCityContract(state, null)) {
    if (cityCanStart(state) && state.recoveryTimer <= 0) captureCheckpoint(state, WORLD);
    else if (state.checkpoint.city) state.checkpoint.city.trackedContractId = null;
    saveCheckpoint(); screen('game');
  }
  if (action === 'city-cancel' && cancelCityContract(state, cityMenuHooks())) screen('game');
  if (action === 'chapter-restart') {
    if (performance.now() > confirmChapterUntil) {
      confirmChapterUntil = performance.now() + 5000; ui.confirmChapterRestart();
      setTimeout(() => ui.setHasSave(true), 5000); return;
    }
    beginChapter(true);
  }
  if (action === 'resume' || action === 'free-roam') { completionPending = null; screen('game'); }
  if (action === 'pause') screen('pause');
  if (action === 'map') screen(ui.screen === 'map' ? 'game' : 'map');
  if (action === 'guide') screen('guide');
  if (action === 'campaign') screen('campaign');
  if (action === 'harbor-choice' && (value === 'cargo' || value === 'partner') && state.campaign.stage === 'm02_choice') {
    chooseHarborOutcome(state, value, WORLD); screen('game');
  }
  if (action === 'settings') screen('settings');
  if (action === 'performance') screen('performance');
  if (action === 'capture-start') {
    if (!performanceCapture.active) {
      const metadata = performanceMetadata();
      performanceCapture.start(metadata); captureConditions = JSON.stringify(metadata);
    }
    refreshPerformance(); screen('game');
  }
  if (action === 'capture-stop') stopCapture('Stopped by player');
  if (action === 'capture-export') downloadPerformance();
  if (action === 'close') screen(ui.back());
  if (action === 'quit') { stopCapture('Returned to main menu'); started = false; ui.clearDialogue(); screen('title'); }
  if (action === 'radio') toggleRadio();
  if (action === 'radio-menu' && started) screen('radio');
  if (action === 'radio-station') {
    const station = availableStations(state.city.freeRoam).find(item => item.id === value);
    if (station) { tuneRadio(station.id); screen('game'); }
  }
  if (action === 'recover') { stopCapture('Checkpoint restored'); resetCheckpoint(state, WORLD); renderer.snapToPlayer(state); completionPending = null; ui.clearDialogue(); screen('game'); }
  if (action === 'skip-line') ui.skipLine();
  if (action === 'reload') location.reload();
  if (action === 'reset-bindings') { settings.bindings = { ...DEFAULT_BINDINGS }; ui.updateSettings(settings); applySettings(settings); }
  if (action === 'bind' && value) {
    const binding = value as BindingAction;
    ui.waitingForBinding(binding);
    input.onBinding = code => {
      if (code === 'Escape') { input.onBinding = null; ui.updateSettings(settings); return; }
      if (!/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight)$/.test(code) || ['KeyM', 'KeyR'].includes(code)) return;
      const other = Object.entries(settings.bindings).find(([key, bound]) => key !== binding && bound === code);
      if (other) settings.bindings[other[0] as BindingAction] = settings.bindings[binding];
      settings.bindings[binding] = code; input.onBinding = null; ui.updateSettings(settings); applySettings(settings);
    };
  }
};
ui.onSettings = applySettings;
input.onPause = () => {
  if (ui.screen === 'title') return;
  if (ui.screen === 'game') screen('pause');
  else if (ui.screen === 'complete') { completionPending = null; screen('game'); }
  else screen(ui.back());
};
input.onMap = () => { if (started && ['game', 'map'].includes(ui.screen)) { screen(ui.screen === 'map' ? 'game' : 'map'); return true; } return false; };
input.onRadio = () => { if (started && ui.screen === 'game') toggleRadio(); };
input.onTune = direction => {
  if (!started || ui.screen !== 'game' || !state.player.vehicleId) return;
  const stations = availableStations(state.city.freeRoam);
  const index = stations.indexOf(activeRadioStation());
  tuneRadio(stations[(index + direction + stations.length) % stations.length].id);
};
input.onZoom = delta => { if (renderer && ui.screen === 'game') renderer.zoom = Math.max(.72, Math.min(1.55, renderer.zoom + delta * .07)); };
input.onNavigate = direction => ui.navigateMenu(direction);
input.onActivate = () => ui.activateMenuSelection();
input.onBack = () => {
  if (input.onBinding) { input.onBinding = null; ui.updateSettings(settings); return; }
  input.onPause();
};
input.attachTouch(ui.touchRoot);

function hasStoredCheckpoint(): boolean {
  try { return [0, 1, 2].some(slot => localStorage.getItem(SAVE_PREFIX + slot) !== null); }
  catch { return false; }
}

function handleEvent(event: GameEvent): void {
  if (event.type === 'mission' || event.type === 'pursuit' || event.type === 'recovery' || event.type === 'reward' || event.key === 'm03_alarm') radioPriority = 1.4;
  if (event.key.startsWith('city_') && event.text && event.type !== 'reward') {
    ui.notify(event.text, event.key === 'city_district' ? 'DISTRICT DISCOVERED' : event.key === 'city_find' ? 'CITY RECORD' : 'CITY DISPATCH', event.key === 'city_find' ? 9 : 6);
    if (event.key === 'city_started' || event.key === 'city_stop') audio.play('pager');
    if (event.key === 'city_service') audio.play('repair');
    if (event.key === 'city_completed') audio.play('complete');
    if (event.key !== 'city_blocked') saveCheckpoint();
  }
  if (event.type === 'collision') { audio.play('impact'); renderer.impact(event.x ?? 0, event.z ?? 0, event.value ?? 5); }
  if (event.type === 'reward') { audio.play('reward'); ui.notify(`+$${event.value ?? 0}`, 'PAYMENT RECEIVED', 4); }
  if (event.type === 'vehicle') {
    if (event.key === 'enter_vehicle' || event.key === 'exit_vehicle') audio.play('interact');
    else if (event.text) ui.notify(event.text, 'MARA', 4);
  }
  const stageMap: Record<string, keyof typeof MISSION_BEATS> = { delivery_completed: 'collect', target_entered: 'escape', p00_completed: 'complete' };
  if (event.key === 'pursuit_cleared' && state.mission.stage === 'return') stageMap.pursuit_cleared = 'return';
  if (stageMap[event.key]) {
    ui.queueDialogue(MISSION_BEATS[stageMap[event.key]].dialogue, true);
    audio.play(event.key === 'p00_completed' ? 'complete' : 'pager');
    if (event.key !== 'target_entered') saveCheckpoint();
  }
  if (event.key === 'p00_completed') completionPending = 'P00';
  if (event.key === 'm01_completed') { completionPending = 'M01'; audio.play('complete'); }
  if (event.key === 'm02_completed') { completionPending = 'M02'; audio.play('complete'); }
  if (event.key === 'm03_completed') { completionPending = 'M03'; audio.play('complete'); }
  if (event.key === 'm01_started' || event.key === 'm02_started' || event.key === 'm03_started') completionPending = null;
  const dialogue = CAMPAIGN_DIALOGUE[event.key] ?? M03_DIALOGUE[event.key];
  if (dialogue) {
    ui.queueDialogue(dialogue, event.key === 'm01_started' || event.key === 'm02_started' || event.key === 'm02_pressure' || event.key === 'm03_started');
    if (!event.key.includes('_completed')) audio.play('pager');
  }
  if (['m01_started', 'm01_collected', 'm01_completed', 'm02_started', 'm02_collected', 'm02_pressure', 'm02_choice_cargo', 'm02_choice_partner', 'm02_partner_rescued', 'm02_completed', 'workshop_repaired'].includes(event.key)) saveCheckpoint();
  if (['m03_started', 'm03_arrived', 'm03_worker_recruited', 'm03_extracted', 'm03_worker_boarded', 'm03_worker_safe', 'm03_completed'].includes(event.key)) saveCheckpoint();
  if (event.key === 'm03_arrived' || event.key === 'm03_extracted' || event.key === 'm03_blocked') ui.notify(event.text ?? '', 'EVERYBODY EATS', 6);
  if (event.key === 'player_strike') audio.play('swing');
  if (event.key === 'guard_hit' || event.key === 'guard_retreat' || event.key === 'player_hit' || event.key === 'worker_hit') audio.play('hit');
  if (event.key === 'player_dodge') audio.play('dodge');
  if (event.key === 'm03_alarm') audio.play('alert');
  if (event.key === 'worker_waiting' || event.key === 'worker_following' || event.key === 'worker_boarded' || event.key === 'worker_down' || event.key === 'worker_too_far') ui.notify(event.text ?? 'Kian is aboard. You can drive.', event.key === 'worker_down' ? 'EXTRACTION INTERRUPTED' : 'KIAN', 5);
  if (event.key === 'm01_bonus_lost') ui.notify('The careful delivery bonus is lost. Bring the customer’s car back for the base payment.', 'TESS / OUTSTANDING BALANCE', 7);
  if (event.key === 'campaign_vehicle_wrecked') ui.notify(event.text ?? 'The job vehicle is disabled. Restore the checkpoint to retry without losing story progress.', 'JOB VEHICLE DISABLED', 8);
  if (event.key === 'workshop_repaired') { audio.play('repair'); ui.notify('Tess has you back on the road.', 'BELL AUTO', 5); }
  const reactiveKey = state.campaign.freightUnlocked ? event.key.replace(/^courier_/, 'freight_') : event.key;
  if (EVENT_DIALOGUE[reactiveKey] && event.key !== 'pursuit_searching') ui.queueDialogue(EVENT_DIALOGUE[reactiveKey]);
  if (event.key === 'vehicle_repaired') { audio.play('repair'); saveCheckpoint(); }
  if (event.key === 'courier_completed') saveCheckpoint();
  if (event.key === 'evidence_recovered') saveCheckpoint();
  if (event.key === 'checkpoint_recovered') {
    stopCapture('Checkpoint restored'); completionPending = null; renderer.snapToPlayer(state);
    ui.queueDialogue([], true); ui.notify(objectiveFor(state, WORLD).title, 'CHECKPOINT RESTORED', 5);
  }
  if (event.key === 'target_wrecked' || event.key === 'evidence_recovered' || event.key === 'arrested' || event.key === 'hurt' || event.key === 'vehicle_stranded') ui.notify(event.text ?? 'Return to the checkpoint.', 'NIGHT SHIFT', 7);
  if (event.key === 'pursuit_searching') ui.notify('Contact lost. Stay out of sight.', 'PURSUIT', 4);
  if (event.key === 'disturbance_reported' || event.key === 'pursuit_escalated') { audio.play('pager'); ui.notify(event.text ?? 'More patrols are responding.', 'CITY DISPATCH', 6); }
}

function frame(now: number): void {
  if (disposed) return;
  frameHandle = requestAnimationFrame(frame);
  const rawFrameMs = Math.max(0, now - lastTime);
  const dt = Math.min(rawFrameMs / 1000, .1); lastTime = now;
  elapsedRender += rawFrameMs / 1000; frames++;
  if (elapsedRender >= 1) { fps = frames / elapsedRender; frames = 0; elapsedRender = 0; }
  input.inVehicle = !!state.player.vehicleId;
  const sampled = input.sample(); pendingInteract ||= sampled.interact;
  pendingAttack ||= !!sampled.attack; pendingDodge ||= !!sampled.dodge; pendingCommand ||= !!sampled.command;
  if (!input.controllerActive && input.aimPointer && !input.inVehicle) {
    const target = renderer.groundAtScreen(input.aimPointer.x, input.aimPointer.y);
    if (target) {
      const dx = target.x - state.player.x, dz = target.z - state.player.z, length = Math.hypot(dx, dz);
      if (length > .2) { sampled.aimX = dx / length; sampled.aimZ = dz / length; }
    }
  }
  const paused = ui.screen !== 'game';
  const gameplayFrameMs = !paused && started && !document.hidden && gameplayFrameAt !== null ? now - gameplayFrameAt : null;
  gameplayFrameAt = !paused && started && !document.hidden ? now : null;
  const current = started ? state : menuState;
  let steps = 0;
  let droppedSimulationMs = Math.max(0, rawFrameMs - 100);
  if (!paused || !started) {
    accumulator += dt;
    while (accumulator >= FIXED_STEP && steps < 6) {
      renderer.capturePrevious(current);
      const controls: GameInput = started ? { ...sampled, interact: pendingInteract, attack: pendingAttack || sampled.attack, dodge: pendingDodge, command: pendingCommand } : EMPTY_INPUT;
      stepGame(current, controls, FIXED_STEP, WORLD, renderer.groundViewBounds());
      pendingInteract = false; pendingAttack = false; pendingDodge = false; pendingCommand = false; accumulator -= FIXED_STEP; steps++;
    }
    if (steps === 6) { droppedSimulationMs += Math.max(0, accumulator * 1000); accumulator = 0; }
  }
  if (started) {
    for (const event of state.events) if (event.id > lastEventId) { handleEvent(event); lastEventId = event.id; }
    if (completionPending && !ui.dialogueBusy && ui.screen === 'game') {
      ui.prepareCompletion(completionPending, state); completionPending = null; screen('complete');
    }
    if (state.mission.completed && state.campaign.stage === 'm02_choice' && state.recoveryTimer === 0
      && state.vehicles.some(car => car.id === 'm02-freight' && car.health > 0) && !ui.dialogueBusy && ui.screen === 'game') screen('choice');
  }
  const vehicle = activeVehicle(current);
  const audioPaused = ui.screen !== 'game' || !started || document.hidden;
  if (!audioPaused) radioPriority = Math.max(0, radioPriority - dt);
  const radioStatus = carRadio.update({
    dt, station: activeRadioStation(), volume: settings.music, enabled: settings.radioEnabled, paused: audioPaused,
    inVehicle: !!vehicle && current.recoveryTimer <= 0,
    priority: ui.dialogueBusy || radioPriority > 0 || current.wanted.phase !== 'clear' || current.campaign.stage === 'm03_escort' || current.campaign.stage === 'm03_return',
    district: vehicle ? districtAt(vehicle.x, vehicle.z)?.id : undefined,
  });
  ui.setRadio(radioStatus, settings.radioEnabled, state.city.freeRoam, !!vehicle && started);
  audio.update({ speed: vehicle?.speed ?? 0, throttle: sampled.throttle, handbrake: sampled.handbrake, inVehicle: !!vehicle && started, pursuit: current.wanted.phase === 'search' ? 'searching' : current.wanted.phase, paused: audioPaused, walking: current.player.moving, sprinting: current.player.sprinting, sneaking: current.foot.sneaking });
  renderer.render(current, sampled, dt, paused && started ? 1 : accumulator / FIXED_STEP, !started, paused && started);
  ui.update(state, dt, (x, z, y) => renderer.project(x, z, y), input.controllerActive);
  if (performanceCapture.active) {
    if (gameplayFrameMs !== null && gameplayFrameAt !== null && ui.screen === 'game') {
      performanceCapture.record({ frameMs: gameplayFrameMs, ...renderer.getStats(), entities: state.vehicles.length, simulationSteps: steps, droppedSimulationMs });
      if (!performanceCapture.active) {
        refreshPerformance();
        ui.notify('Your capture is ready. Open Performance check in the pause menu to review or download it.', 'PERFORMANCE', 7);
      }
    }
    if (now - performanceUiAt >= 500) { performanceUiAt = now; ui.updateCaptureProgress(performanceCapture.progress()); }
  }
}

try {
  renderer = new GameRenderer(ui.viewport); applySettings(settings); ui.ready();
  input.attachPointer(renderer.canvas);
  captureObserver = new ResizeObserver(validateCaptureConditions); captureObserver.observe(ui.viewport);
  renderer.canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); screen('pause'); ui.fail('The graphics context was interrupted. Reload to resume from your latest checkpoint.'); });
  window.addEventListener('blur', () => { if (ui.screen === 'game') screen('pause'); }, { signal: lifecycle.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui.screen === 'game') screen('pause'); }, { signal: lifecycle.signal });
  if (restored.corrupt) ui.saveNotice(restored.state ? 'An older valid checkpoint is ready to continue. The unreadable save has been preserved.' : 'Your saved checkpoint could not be read. Its original data is preserved. You can start a new shift.');
  else if (restored.unavailable) ui.saveNotice('Browser storage is unavailable. You can play this session, but checkpoints will not persist after closing the tab.');
  frameHandle = requestAnimationFrame(frame);
} catch (error) {
  console.error('LOW WATER engine initialization failed', error);
  ui.fail('This build needs a browser with WebGL 2 graphics enabled. Check hardware acceleration, then reload. Your saved checkpoint is preserved.');
}

/** Read-only development diagnostics: no gameplay mutation or production shortcuts. */
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__LOW_WATER__', { configurable: true, value: {
    snapshot: () => structuredClone(state),
    diagnostics: () => ({ fps: Math.round(fps), screen: ui.screen, ...renderer?.getStats(), version }),
    performance: () => performanceCapture.snapshot(),
  } });
}
if (import.meta.hot) import.meta.hot.dispose(() => { disposed = true; lifecycle.abort(); captureObserver?.disconnect(); cancelAnimationFrame(frameHandle); input.dispose(); carRadio.dispose(); audio.dispose(); ui.dispose(); renderer?.dispose(); });
