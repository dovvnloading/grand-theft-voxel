import { markup } from './ui-markup';
import { WORLD } from './world';
import { activePosition, objectiveFor, interactionPrompt } from './core/simulation';
import type { GameState } from './core/types';
import { MISSION_BEATS, CHECKPOINT_LOG, type DialogueLine } from './content';
import { streetRoute, routeDistance } from './navigation';
import { DEFAULT_BINDINGS, keyLabel, type Bindings } from './input';
import { drawMap } from './ui-map';

export interface Settings { master: number; music: number; reducedMotion: boolean; reducedFlashes: boolean; quality: 'high' | 'low'; subtitleScale: number; sensitivity: number; bindings: Bindings }
export const DEFAULT_SETTINGS: Settings = { master: .6, music: .48, reducedMotion: false, reducedFlashes: false, quality: 'high', subtitleScale: 1, sensitivity: 1, bindings: { ...DEFAULT_BINDINGS } };
export type Screen = 'title' | 'game' | 'pause' | 'map' | 'guide' | 'complete' | 'settings';
const money = (n: number) => '$' + Math.floor(n).toLocaleString('en-US');

export class GameUI {
  screen: Screen = 'title';
  onAction: (action: string, value?: string) => void = () => {};
  onSettings: (settings: Settings) => void = () => {};
  private refs: Record<string, HTMLElement> = {};
  private dialogue: { line: DialogueLine; duration: number }[] = [];
  private currentLine: { line: DialogueLine; duration: number } | null = null;
  private dialogueTime = 0;
  private toastTime = 0;
  private stage = '';
  private mapFrame = 0;
  private returnScreen: Screen = 'title';
  private lastState: GameState | null = null;
  private log: DialogueLine[] = [];
  private abort = new AbortController();

  constructor(private root: HTMLElement, private settings: Settings, hasSave: boolean) {
    root.innerHTML = markup;
    root.querySelectorAll<HTMLElement>('[id]').forEach(el => this.refs[el.id] = el);
    const actions = { accelerate: 'ACCELERATE / FORWARD', reverse: 'BRAKE / BACK', left: 'STEER / MOVE LEFT', right: 'STEER / MOVE RIGHT', handbrake: 'HANDBRAKE', interact: 'ENTER / INTERACT', sprint: 'SPRINT' };
    this.refs['binding-list'].innerHTML = Object.entries(actions).map(([action, name]) => `<div><span>${name}</span><button data-action="bind" data-value="${action}" id="bind-${action}">${keyLabel(settings.bindings[action as keyof Bindings])}</button></div>`).join('');
    root.querySelectorAll<HTMLElement>('[id^="bind-"]').forEach(el => this.refs[el.id] = el);
    root.addEventListener('click', e => {
      const button = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (button) this.onAction(button.dataset.action!, button.dataset.value);
    }, { signal: this.abort.signal });
    root.addEventListener('input', e => {
      const input = e.target as HTMLInputElement;
      const key = input.id as keyof Settings;
      if (!(key in this.settings) || key === 'bindings') return;
      (this.settings as unknown as Record<string, unknown>)[key] = input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : Number(input.value);
      this.updateSettings(this.settings); this.onSettings(this.settings);
    }, { signal: this.abort.signal });
    window.addEventListener('keydown', e => {
      if (e.code === 'Enter' && this.screen === 'game' && this.currentLine) this.skipLine();
      if (e.key === 'Tab' && !this.refs['modal-backdrop'].hidden) {
        const active = this.root.querySelector<HTMLElement>('.modal:not([hidden])');
        const focusable = [...(active?.querySelectorAll<HTMLElement>('button:not([hidden]),input,select') ?? [])];
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }, { signal: this.abort.signal });
    this.updateSettings(settings);
    if (hasSave) this.setHasSave();
  }

  get viewport(): HTMLElement { return this.refs.viewport; }
  get touchRoot(): HTMLElement { return this.refs.hud; }
  ready(): void { this.refs.loading.classList.add('loaded'); setTimeout(() => this.refs.loading.hidden = true, 500); }
  fail(message: string): void { this.refs.loading.hidden = true; this.refs['error-screen'].hidden = false; this.refs['error-message'].textContent = message; }
  setScreen(screen: Screen): void {
    if (['settings', 'guide'].includes(screen) && this.screen !== screen) this.returnScreen = this.screen;
    this.screen = screen;
    const modal = !['title', 'game'].includes(screen);
    this.refs['title-screen'].hidden = screen !== 'title';
    this.refs.hud.hidden = screen === 'title';
    this.refs.hud.classList.toggle('dimmed', modal);
    this.refs.hud.inert = modal;
    this.refs['title-screen'].inert = modal;
    this.refs['modal-backdrop'].hidden = !modal;
    for (const name of ['pause', 'guide', 'settings', 'map', 'complete']) this.refs[name + '-screen'].hidden = screen !== name;
    if (modal) requestAnimationFrame(() => this.refs[screen + '-screen'].querySelector<HTMLElement>('button,input,select')?.focus());
    else (document.activeElement as HTMLElement)?.blur();
    if (this.lastState) this.updateJournal(this.lastState);
  }
  back(): Screen { return ['guide', 'settings'].includes(this.screen) ? this.returnScreen : 'game'; }
  updateSettings(settings: Settings): void {
    this.settings = settings;
    document.documentElement.style.setProperty('--subtitle-scale', String(settings.subtitleScale));
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
    for (const key of ['master', 'music', 'subtitleScale', 'sensitivity'] as const) {
      this.refs[key + '-output'].textContent = Math.round(settings[key] * 100) + '%';
      (this.refs[key] as HTMLInputElement).value = String(settings[key]);
    }
    (this.refs.quality as HTMLSelectElement).value = settings.quality;
    for (const key of ['reducedMotion', 'reducedFlashes'] as const) (this.refs[key] as HTMLInputElement).checked = settings[key];
    for (const [action, key] of Object.entries(settings.bindings)) this.refs['bind-' + action].textContent = keyLabel(key);
    this.refs['interaction-key'].textContent = keyLabel(settings.bindings.interact);
  }
  waitingForBinding(action: string): void { this.refs['bind-' + action].textContent = 'PRESS KEY…'; }
  setRadio(enabled: boolean): void { this.refs['radio-toggle'].classList.toggle('muted', !enabled); this.refs['radio-toggle'].setAttribute('aria-label', enabled ? 'Turn radio music off' : 'Turn radio music on'); }
  setSaveStatus(message: string): void { this.refs['save-status'].textContent = message; }
  saveNotice(message: string): void { this.refs['save-notice'].textContent = message; this.refs['save-notice'].hidden = false; }
  setHasSave(): void { this.refs['continue-btn'].hidden = false; this.refs['start-btn'].className = 'text-button new-shift'; this.refs['start-btn'].innerHTML = '<span>START A NEW SHIFT</span><span>↗</span>'; }
  notify(text: string, label = 'PAGER', duration = 5): void { this.refs['notification-label'].textContent = label; this.refs['notification-text'].textContent = text; this.refs.notification.hidden = false; this.toastTime = duration; }
  queueDialogue(lines: readonly DialogueLine[], replace = false): void {
    if (replace) { this.dialogue = []; this.currentLine = null; }
    for (const line of lines) this.dialogue.push({ line, duration: Math.max(3, Math.min(6.5, 1.8 + line.text.length * .052)) });
  }
  skipLine(): void { this.currentLine = null; }
  clearDialogue(): void { this.dialogue = []; this.currentLine = null; this.refs.subtitle.hidden = true; }
  private updateDialogue(dt: number): void {
    if (this.screen !== 'game') return;
    if (!this.currentLine && this.dialogue.length) {
      this.currentLine = this.dialogue.shift()!; this.dialogueTime = 0;
      this.log.push(this.currentLine.line); if (this.log.length > 40) this.log.shift();
      this.refs['subtitle-speaker'].textContent = this.currentLine.line.speaker; this.refs['subtitle-text'].textContent = this.currentLine.line.text;
    }
    this.refs.subtitle.hidden = !this.currentLine;
    if (this.currentLine) {
      this.dialogueTime += dt;
      this.refs['subtitle-progress'].style.transform = `scaleX(${Math.max(0, 1 - this.dialogueTime / this.currentLine.duration)})`;
      if (this.dialogueTime >= this.currentLine.duration) this.currentLine = null;
    }
  }
  get dialogueBusy(): boolean { return !!this.currentLine || this.dialogue.length > 0; }

  update(state: GameState, dt: number, project: (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean }, gamepad = false): void {
    this.lastState = state; this.updateDialogue(dt);
    if (this.toastTime > 0 && this.screen === 'game') { this.toastTime -= dt; if (this.toastTime <= 0) this.refs.notification.hidden = true; }
    if (this.screen === 'title') return;
    const position = activePosition(state), vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    const objective = objectiveFor(state, WORLD);
    const district = position.z < -6 ? 'BLACKGLASS' : position.z > 88 ? 'THE WATERFRONT' : 'BREAKWATER';
    this.refs.district.textContent = district; this.refs['map-district'].textContent = district;
    this.refs.cash.textContent = money(state.player.cash);
    this.refs['objective-title'].textContent = objective.title; this.refs['objective-detail'].textContent = objective.detail;
    this.refs['objective-destination'].textContent = objective.label;
    const stageIndex = ['delivery', 'collect', 'escape', 'return', 'complete'].indexOf(state.mission.stage);
    this.refs['objective-id'].textContent = state.mission.completed ? state.sideJob.active ? 'ROOK & VENN / RECOVERY' : 'VESPER BAY / AFTER HOURS' : 'P00 / THE WRONG CAR';
    this.refs['objective-count'].textContent = state.mission.completed ? 'FREE ROAM' : `0${stageIndex + 1} / 04`;
    this.refs['mission-progress'].style.width = `${state.mission.completed ? 100 : (stageIndex + 1) * 25}%`;
    const path = objective.target ? streetRoute(position, objective.target) : [];
    this.refs['objective-distance'].textContent = objective.target ? Math.max(0, Math.round(routeDistance(path))) + ' M' : '—';
    const speed = Math.round(Math.abs(vehicle?.speed ?? 0) * 3.6);
    this.refs.speed.textContent = String(speed).padStart(2, '0');
    const signedSpeed = vehicle ? vehicle.vx * Math.sin(vehicle.heading) - vehicle.vz * Math.cos(vehicle.heading) : 0;
    this.refs.gear.textContent = !vehicle ? '—' : signedSpeed < -.8 ? 'R' : signedSpeed > .8 ? 'D' : 'N';
    this.refs['vehicle-name'].textContent = vehicle?.name ?? 'MARA VENN';
    const condition = Math.round(vehicle?.health ?? state.player.health);
    this.refs['condition-label'].textContent = vehicle ? 'VEHICLE CONDITION' : 'HEALTH';
    this.refs['condition-value'].textContent = condition + '%'; this.refs['condition-bar'].style.width = condition + '%';
    this.refs['condition-bar'].classList.toggle('damaged', condition < 35);
    this.refs['vehicle-status'].textContent = vehicle ? condition < 25 ? 'ENGINE DAMAGE' : 'WET ASPHALT' : state.player.sprinting ? 'ON FOOT / SPRINTING' : 'ON FOOT';
    const prompt = interactionPrompt(state, WORLD);
    this.refs.interaction.hidden = !prompt || this.screen !== 'game'; this.refs['interaction-text'].textContent = prompt;
    this.refs['interaction-key'].textContent = gamepad ? 'Y' : keyLabel(this.settings.bindings.interact);
    this.refs['driving-hint'].hidden = state.time > 45 || !!this.currentLine;
    if (this.stage !== state.mission.stage) { this.stage = state.mission.stage; this.updateJournal(state); }
    const phase = state.wanted.phase;
    this.refs.wanted.classList.toggle('active', phase !== 'clear');
    this.refs.wanted.classList.toggle('searching', phase === 'search' || phase === 'cooldown');
    this.refs['wanted-status'].textContent = ({ clear: 'NO ACTIVE PURSUIT', alert: 'VEHICLE FLAGGED', pursuit: 'ACTIVE PURSUIT', search: 'SEARCHING FOR YOU', cooldown: 'LOSING THE TAIL' })[phase];
    this.refs['wanted-detail'].textContent = phase === 'clear' ? 'KEEP THE NIGHT QUIET' : phase === 'pursuit' ? 'BREAK THEIR LINE OF SIGHT' : phase === 'alert' ? 'GET MOVING' : `${Math.max(0, Math.ceil(state.wanted.timer))} SEC / STAY OUT OF SIGHT`;
    this.refs['wanted-progress'].style.width = phase === 'clear' ? '0' : phase === 'pursuit' ? '100%' : `${Math.max(5, Math.min(100, state.wanted.timer / (phase === 'search' ? 12 : 5) * 100))}%`;
    this.refs.wanted.querySelectorAll('.heat-blocks i').forEach((el, i) => el.classList.toggle('on', i < state.wanted.tier));
    this.refs['destination-label'].hidden = !objective.target || this.screen !== 'game';
    if (objective.target) {
      const screenPoint = project(objective.target.x, objective.target.z, 1);
      this.refs['destination-label'].hidden = !screenPoint.visible || this.screen !== 'game';
      this.refs['destination-label'].style.transform = `translate(${screenPoint.x}px, ${screenPoint.y - 25}px) translate(-50%, -100%)`;
      this.refs['destination-text'].textContent = objective.label;
    }
    this.mapFrame += dt;
    if (this.mapFrame > .1) {
      this.mapFrame = 0; drawMap(this.refs.minimap as HTMLCanvasElement, state, path, false);
      if (this.screen === 'map') drawMap(this.refs['full-map'] as HTMLCanvasElement, state, path, true);
    }
  }

  private updateJournal(state: GameState): void {
    this.refs['pause-objective'].textContent = objectiveFor(state, WORLD).title;
    this.refs['journal-title'].textContent = MISSION_BEATS[state.mission.stage].title;
    this.refs['journal-text'].textContent = CHECKPOINT_LOG[state.mission.stage];
    const last = this.log.at(-1);
    this.refs['journal-dialogue'].textContent = last ? `${last.speaker} — “${last.text}”` : 'Another night in Vesper Bay.';
    this.refs['complete-cash'].textContent = money(Math.max(0, state.player.cash - 250));
    this.refs['complete-distance'].textContent = (state.stats.distance / 1000).toFixed(2) + ' KM';
  }
  dispose(): void { this.abort.abort(); }
}
