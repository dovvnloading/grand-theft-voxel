/** Development-only capture entry: original simulation, renderer and HUD. */
import '../../game/style.css';
import { GameRenderer } from '../../game/render/renderer';
import { GameUI, DEFAULT_SETTINGS } from '../../game/ui';
import { EMPTY_INPUT, FIXED_STEP, stepGame } from '../../game/core/simulation';
import { MISSION_BEATS, EVENT_DIALOGUE } from '../../game/content';
import { CAMPAIGN_DIALOGUE } from '../../game/campaign-content';
import { M03_DIALOGUE } from '../../game/m03-content';
import type { GameInput } from '../../game/core/types';
import type { OpeningScene } from '../../game/prologue-cues';
import { WORLD } from '../../game/world';
import { createShowcaseScene } from './scenes';

const name = new URLSearchParams(location.search).get('scene') ?? 'night-drive';
if (!['night-drive', 'street-life', 'after-hours'].includes(name)) throw new Error('Unknown showcase scene');
const scene = createShowcaseScene(name as 'night-drive' | 'street-life' | 'after-hours');
const root = document.querySelector<HTMLElement>('#app')!;
const ui = new GameUI(root, structuredClone(DEFAULT_SETTINGS), false);
const renderer = new GameRenderer(ui.viewport);
renderer.zoom = scene.zoom;
renderer.snapToPlayer(scene.state);
ui.ready();
ui.setScreen('game');
let tick = 0;
let lastEvent = scene.state.eventSerial;
let input: GameInput = { ...EMPTY_INPUT };

function events(): void {
  for (const event of scene.state.events) {
    if (event.id <= lastEvent) continue;
    lastEvent = event.id;
    if (event.type === 'collision') renderer.impact(event.x ?? 0, event.z ?? 0, event.value ?? 5);
    const opening: Record<string, keyof typeof MISSION_BEATS> = {
      p00_accepted: 'delivery', delivery_completed: 'ticket', p00_ticket_taken: 'collect',
      target_entered: 'escape', p00_bag_delivered: 'debrief', p00_completed: 'complete',
    };
    const beat = opening[event.key];
    if (beat) ui.queueDialogue(MISSION_BEATS[beat].dialogue, true, beat as OpeningScene);
    const dialogue = CAMPAIGN_DIALOGUE[event.key] ?? M03_DIALOGUE[event.key] ?? EVENT_DIALOGUE[event.key];
    if (dialogue) ui.queueDialogue(dialogue, false);
    if (event.key === 'p00_accepted') ui.missionBanner('DENNY ROOK', 'The Wrong Car');
    if (event.key === 'pursuit_searching') ui.notify('Contact lost. Stay out of sight.', 'PURSUIT', 4);
    if (event.key.startsWith('city_') && event.text) {
      const label = event.key === 'city_district' ? 'DISTRICT DISCOVERED' : event.key === 'city_find' ? 'CITY RECORD' : 'CITY DISPATCH';
      ui.notify(event.text, label, event.key === 'city_find' ? 9 : 6);
    }
  }
}

function draw(dt: number): void {
  renderer.render(scene.state, input, dt, 1, false, false);
  ui.update(scene.state, dt, (x, z, y) => renderer.project(x, z, y), false);
}

draw(0);

// Let the initial district announcement finish before the first recorded input.
// These are six seconds of ordinary idle simulation, not hidden HUD elements.
if (name !== 'after-hours') {
  for (let warmup = 0; warmup < 361; warmup++) {
    renderer.capturePrevious(scene.state);
    stepGame(scene.state, EMPTY_INPUT, FIXED_STEP, WORLD, renderer.groundViewBounds());
    events();
    ui.update(scene.state, FIXED_STEP, (x, z, y) => renderer.project(x, z, y), false);
  }
  renderer.snapToPlayer(scene.state);
  draw(0);
}

Object.defineProperty(window, '__SHOWCASE__', { value: {
  metadata: { name, title: scene.title, description: scene.description, duration: scene.duration, zoom: scene.zoom },
  advance(steps = 4) {
    for (let i = 0; i < steps; i++) {
      input = { ...EMPTY_INPUT, ...scene.input(tick++) };
      renderer.capturePrevious(scene.state);
      stepGame(scene.state, input, FIXED_STEP, WORLD, renderer.groundViewBounds());
      events();
    }
    draw(steps * FIXED_STEP);
    return { tick, time: scene.state.time, position: { x: scene.state.player.x, z: scene.state.player.z },
      vehicle: scene.state.player.vehicleId, wanted: scene.state.wanted.phase, mission: scene.state.mission.stage };
  },
  atlas() { ui.setScreen('map'); ui.update(scene.state, 0, (x, z, y) => renderer.project(x, z, y), false); },
  state() { return structuredClone(scene.state); },
} });
