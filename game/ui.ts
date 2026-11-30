import { markup } from './ui-markup';
import { WORLD } from './world';
import { activePosition, objectiveFor, interactionPrompt } from './core/simulation';
import type { GameState, Vec2 } from './core/types';
import { CITY_DISTRICTS, districtAt } from './city-content';
import { cityCanStart } from './core/city-life';
import { CITY_CONTRACTS, CITY_SERVICES, CITY_FINDS, cityContract } from './city-activities';
import { CHECKPOINT_LOG, type DialogueLine } from './content';
import { streetRoute, routeDistance } from './navigation';
import { DEFAULT_BINDINGS, keyLabel, type Bindings } from './input';
import { drawMap } from './ui-map';
import { updateEncounter } from './ui-encounter';
import { findFootRoute } from './core/foot-navigation';
import { updatePerformanceView, updatePerformanceHud } from './ui-performance';
import type { PerformanceCapture, PerformanceProgress } from './performance';
import type { RadioStationId } from './radio-content';
import type { RadioStatus } from './radio';

export interface Settings { master: number; music: number; radioStation: RadioStationId; radioEnabled: boolean; reducedMotion: boolean; reducedFlashes: boolean; quality: 'high' | 'low'; subtitleScale: number; sensitivity: number; bindings: Bindings }
export const DEFAULT_SETTINGS: Settings = { master: .6, music: .48, radioStation: 'blue-hour', radioEnabled: true, reducedMotion: false, reducedFlashes: false, quality: 'high', subtitleScale: 1, sensitivity: 1, bindings: { ...DEFAULT_BINDINGS } };
export type Screen = 'title' | 'game' | 'pause' | 'map' | 'guide' | 'complete' | 'settings' | 'performance' | 'campaign' | 'choice' | 'radio';
const childScreens = ['settings', 'guide', 'performance', 'campaign', 'radio'];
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
  private routeAge = 0;
  private cachedRoute: Vec2[] = [];
  private routeOrigin: Vec2 | null = null;
  private routeDestination: Vec2 | null = null;
  private routeVehicle = false;
  private returnScreen: Screen = 'title';
  private lastState: GameState | null = null;
  private log: DialogueLine[] = [];
  private focusMemory = new Map<Screen, HTMLElement>();
  private promptMode = '';
  private radioDisplay = '';
  private abort = new AbortController();

  constructor(private root: HTMLElement, private settings: Settings, hasSave: boolean) {
    root.innerHTML = markup;
    root.querySelectorAll<HTMLElement>('[id]').forEach(el => this.refs[el.id] = el);
    const actions = { accelerate: 'ACCELERATE / FORWARD', reverse: 'BRAKE / BACK', left: 'STEER / MOVE LEFT', right: 'STEER / MOVE RIGHT', handbrake: 'HANDBRAKE / DODGE', interact: 'ENTER / INTERACT', sprint: 'SPRINT', attack: 'STRIKE (ALSO LEFT CLICK)', sneak: 'HOLD TO SNEAK', command: 'COMPANION FOLLOW / WAIT' };
    this.refs['binding-list'].innerHTML = Object.entries(actions).map(([action, name]) => `<div><span id="bind-label-${action}">${name}</span><button data-action="bind" data-value="${action}" id="bind-${action}" aria-labelledby="bind-label-${action} bind-${action}">${keyLabel(settings.bindings[action as keyof Bindings])}</button></div>`).join('');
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
    root.addEventListener('pointerdown', () => root.classList.remove('menu-controller'), { signal: this.abort.signal });
    window.addEventListener('keydown', e => {
      root.classList.remove('menu-controller');
      if (e.code === 'Enter' && this.screen === 'game' && this.currentLine) this.skipLine();
      if (e.key === 'Tab' && (!this.refs['modal-backdrop'].hidden || !this.refs['error-screen'].hidden)) {
        const focusable = this.menuControls();
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (!focusable.includes(document.activeElement as HTMLElement)) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }, { signal: this.abort.signal });
    this.buildCityBoard();
    this.updateSettings(settings);
    if (hasSave) this.setHasSave();
  }

  get viewport(): HTMLElement { return this.refs.viewport; }
  get touchRoot(): HTMLElement { return this.refs.hud; }
  ready(): void { this.refs.loading.classList.add('loaded'); setTimeout(() => this.refs.loading.hidden = true, 500); }
  fail(message: string): void {
    this.refs.loading.hidden = true;
    this.refs['error-screen'].hidden = false;
    this.refs['error-message'].textContent = message;
    for (const id of ['hud', 'title-screen', 'modal-backdrop']) this.refs[id].inert = true;
    requestAnimationFrame(() => this.menuControls()[0]?.focus());
  }
  setScreen(screen: Screen): void {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.root.contains(focused)) this.focusMemory.set(this.screen, focused);
    if (childScreens.includes(screen) && this.screen !== screen) this.returnScreen = this.screen;
    this.screen = screen;
    const modal = !['title', 'game'].includes(screen);
    this.refs['title-screen'].hidden = screen !== 'title';
    this.refs.hud.hidden = screen === 'title';
    this.refs.hud.classList.toggle('dimmed', modal);
    this.refs.hud.inert = modal;
    this.refs['title-screen'].inert = modal;
    this.refs['modal-backdrop'].hidden = !modal;
    for (const name of ['pause', 'guide', 'settings', 'map', 'complete', 'performance', 'campaign', 'choice', 'radio']) this.refs[name + '-screen'].hidden = screen !== name;
    if (modal || screen === 'title') requestAnimationFrame(() => {
      if (this.screen !== screen) return;
      const controls = this.menuControls(), remembered = this.focusMemory.get(screen);
      (remembered && controls.includes(remembered) ? remembered : controls[0])?.focus({ preventScroll: true });
    });
    else (document.activeElement as HTMLElement)?.blur();
    if (this.lastState) this.updateJournal(this.lastState);
  }
  back(): Screen { return !this.refs['error-screen'].hidden || this.screen === 'choice' ? this.screen : childScreens.includes(this.screen) ? this.returnScreen : 'game'; }
  updatePerformance(snapshot: ReturnType<PerformanceCapture['snapshot']>): void { updatePerformanceView(this.root, snapshot); }
  updateCaptureProgress(progress: PerformanceProgress): void { updatePerformanceHud(this.root, progress); }
  prepareCompletion(mission: 'P00' | 'M01' | 'M02' | 'M03', state: GameState): void {
    const campaign = state.campaign;
    this.refs['complete-eyebrow'].textContent = `${mission} / JOB CLOSED`;
    this.refs['complete-evidence'].hidden = mission !== 'P00';
    this.refs['complete-reward-note'].hidden = mission === 'P00';
    this.refs['complete-title'].textContent = mission === 'P00' ? 'The wrong car.' : mission === 'M01' ? 'Outstanding balance.' : mission === 'M02' ? 'Harbor rate.' : 'Everybody eats.';
    this.refs['complete-stamp'].textContent = mission === 'P00' ? 'EVIDENCE RECOVERED' : mission === 'M01' ? 'BELL AUTO UNLOCKED' : mission === 'M03' ? 'KIAN HOME SAFE' : campaign.partnerRescued ? 'PARTNER HOME SAFE' : 'FREIGHT DELIVERED';
    this.refs['complete-lead'].textContent = mission === 'P00'
      ? 'Everybody in this city owes somebody. Tonight, you brought home more than a debt.'
      : mission === 'M01' ? 'The customer has their car. Tess has your number. The stranger at the yard knows more than he’s saying.'
        : mission === 'M03' ? campaign.m03Approach === 'quiet' ? 'Out through the service gate. No one at Crown got to decide where Kian spent the night.' : 'You got Kian through the yard and back to Mercer. Inez keeps her promises. She remembers yours, too.'
        : campaign.partnerRescued ? 'The bonus stayed behind. Lou didn’t. People on this waterfront remember who comes back.' : 'The load arrived. You got the money. On the waterfront, the way you finish a job becomes part of your name.';
    this.refs['complete-reward-note'].textContent = mission === 'M01'
      ? `${money(campaign.lastPayout)} received${campaign.carefulDelivery ? ' · $80 careful delivery bonus included' : ' · Careful delivery bonus lost'}. Bell Auto repairs and the Harbor Rate story job are available.`
      : mission === 'M03' ? `${money(campaign.lastPayout)} received · Breakwater trust +4. Inez’s provisional protection is active: repairs at Rook & Venn now cost up to $25.`
        : `${money(campaign.lastPayout)} received · Breakwater trust +${campaign.partnerRescued ? 3 : 1}. Freight contacts unlocked. Your choice is saved.`;
    this.refs['complete-next-title'].textContent = mission === 'P00' ? 'MEET TESS AT BELL AUTO' : mission === 'M01' ? 'HEAD TO THE FREIGHT YARD' : mission === 'M02' ? 'MEET INEZ AT MERCER' : 'BACK TO VESPER BAY';
    this.refs['complete-next-subtitle'].textContent = mission === 'P00' ? 'NEXT STORY JOB / OUTSTANDING BALANCE' : mission === 'M01' ? 'NEXT STORY JOB / HARBOR RATE' : mission === 'M02' ? 'NEXT STORY JOB / EVERYBODY EATS' : 'PROTECTED YARD · REPAIRS · FREIGHT WORK';
    this.refs['complete-next-copy'].textContent = mission === 'P00'
      ? 'Tess has a customer stranded at the docks. Follow the marker to Bell Auto to start Outstanding Balance.'
      : mission === 'M01' ? 'Inez’s runner has paid freight work. Follow the new marker to the northern loading yard. You can still take optional recovery jobs along the way.'
        : mission === 'M02' ? 'Inez is waiting outside Mercer Diner. A Crown worker needs a way out of the east quay service yard. Meet her to start Everybody Eats.'
          : 'Kian is safe, and Breakwater has a presence at your yard. Explore the east quay or take optional work. The next campaign chapter is still in development.';
  }
  private menuControls(): HTMLElement[] {
    const menu = !this.refs['error-screen'].hidden ? this.refs['error-screen'] : this.screen === 'game' ? null : this.refs[this.screen + '-screen'];
    return [...(menu?.querySelectorAll<HTMLElement>('button,input,select,a[href],summary,[data-scroll-panel]') ?? [])]
      .filter(el => !el.matches(':disabled') && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0);
  }
  /** D-pad/stick navigation shares the same focus order as keyboard navigation. */
  navigateMenu(direction: 'up' | 'down' | 'left' | 'right'): void {
    const controls = this.menuControls();
    if (!controls.length) return;
    this.root.classList.add('menu-controller');
    const index = controls.indexOf(document.activeElement as HTMLElement);
    const current = controls[index];
    const delta = direction === 'up' || direction === 'left' ? -1 : 1;
    if (current && (direction === 'left' || direction === 'right')) {
      if (current instanceof HTMLInputElement && current.type === 'range') {
        if (delta > 0) current.stepUp(); else current.stepDown();
        current.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (current instanceof HTMLSelectElement) {
        current.selectedIndex = Math.max(0, Math.min(current.options.length - 1, current.selectedIndex + delta));
        current.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
    }
    if (current?.hasAttribute('data-scroll-panel') && (direction === 'up' || direction === 'down')) {
      const maximum = current.scrollHeight - current.clientHeight;
      if ((delta < 0 && current.scrollTop > 0) || (delta > 0 && current.scrollTop < maximum - 1)) {
        current.scrollTop = Math.max(0, Math.min(maximum, current.scrollTop + delta * 90));
        return;
      }
    }
    const next = index < 0 ? delta < 0 ? controls.length - 1 : 0 : (index + delta + controls.length) % controls.length;
    controls[next].focus({ preventScroll: true });
    controls[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  activateMenuSelection(): void {
    const controls = this.menuControls();
    if (!controls.length) return;
    this.root.classList.add('menu-controller');
    const selected = controls.includes(document.activeElement as HTMLElement) ? document.activeElement as HTMLElement : controls[0];
    selected.focus({ preventScroll: true });
    if (selected instanceof HTMLSelectElement) {
      selected.selectedIndex = (selected.selectedIndex + 1) % selected.options.length;
      selected.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (!(selected instanceof HTMLInputElement && selected.type === 'range')) selected.click();
  }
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
    this.root.querySelectorAll<HTMLElement>('[data-binding]').forEach(el => {
      const action = el.dataset.binding as keyof Bindings;
      el.textContent = keyLabel(settings.bindings[action]);
    });
    this.promptMode = '';
    this.refs['interaction-key'].textContent = keyLabel(settings.bindings.interact);
  }
  waitingForBinding(action: string): void { this.refs['bind-' + action].textContent = 'PRESS KEY…'; }
  setRadio(status: RadioStatus, enabled: boolean, cityShift: boolean, inVehicle: boolean): void {
    const { station, nowPlaying, caption } = status;
    const display = `${station.id}/${nowPlaying}/${caption ?? ''}/${enabled}/${cityShift}/${inVehicle}`;
    if (this.radioDisplay === display) return;
    this.radioDisplay = display;
    this.refs['radio-hud'].hidden = !inVehicle;
    this.refs['radio-header'].hidden = !inVehicle;
    this.refs['radio-hud'].style.setProperty('--station-color', station.color);
    this.refs['radio-hud'].classList.toggle('muted', !enabled);
    this.refs['radio-station-name'].textContent = station.name;
    this.refs['radio-station-frequency'].textContent = `${station.frequency} ${station.band}`;
    this.refs['radio-track'].textContent = nowPlaying;
    this.refs['radio-dial-name'].textContent = `${station.frequency} ${station.band}  ·  ${station.name}`;
    this.refs['radio-dial-track'].textContent = nowPlaying;
    for (const id of ['radio-toggle', 'radio-dial-power']) {
      const button = this.refs[id];
      button.setAttribute('aria-pressed', String(enabled));
      button.setAttribute('aria-label', enabled ? 'Turn radio off' : 'Turn radio on');
    }
    this.refs['radio-dial-power'].textContent = enabled ? 'Switch off' : 'Switch on';
    this.refs['radio-caption'].hidden = !caption;
    this.refs['radio-caption-station'].textContent = `${station.name} / ${station.frequency} ${station.band}`;
    this.refs['radio-caption-text'].textContent = caption ?? '';
    for (const button of this.refs['radio-screen'].querySelectorAll<HTMLButtonElement>('.radio-preset')) {
      const active = button.dataset.value === station.id;
      button.disabled = !cityShift && button.dataset.value === 'dead-air';
      button.title = button.disabled ? 'Tune to Dead Air in Explore Vesper Bay' : '';
      button.setAttribute('aria-pressed', String(active));
      button.querySelector('[data-radio-label]')!.textContent = button.disabled ? 'CITY SHIFT' : active ? 'TUNED' : '↗';
    }
  }
  setSaveStatus(message: string): void { this.refs['save-status'].textContent = message; this.refs['complete-save-status'].textContent = message === 'CHECKPOINT SAVED' || message === 'CHAPTER SAVED' || message === 'CITY SAVED' ? 'SAVED' : 'SESSION ONLY'; }
  saveNotice(message: string): void { this.refs['save-notice'].textContent = message; this.refs['save-notice'].hidden = false; }
  setHasSave(chapter = false): void {
    if (chapter) { this.refs['chapter-button-label'].textContent = 'CONTINUE EVERYBODY EATS'; this.refs['chapter-restart'].hidden = false; this.refs['chapter-restart'].textContent = 'RESTART CHAPTER ↻'; return; }
    this.refs['continue-btn'].hidden = false; this.refs['start-btn'].className = 'text-button new-shift'; this.refs['start-btn'].innerHTML = '<span>START A NEW SHIFT</span><span>↗</span>';
  }
  setCityHasSave(): void { this.refs['city-button-label'].textContent = 'CONTINUE CITY SHIFT'; }
  setChapterMode(chapter: boolean): void { this.root.classList.toggle('chapter-mode', chapter); }
  confirmChapterRestart(): void { this.refs['chapter-restart'].textContent = 'RESTART CHAPTER? CLICK AGAIN'; }
  notify(text: string, label = 'PAGER', duration = 5): void { this.refs['notification-label'].textContent = label; this.refs['notification-text'].textContent = text; this.refs.notification.hidden = false; this.toastTime = duration; }
  queueDialogue(lines: readonly DialogueLine[], replace = false): void {
    if (replace) { this.dialogue = []; this.currentLine = null; }
    for (const line of lines) {
      this.dialogue.push({ line, duration: Math.max(3, Math.min(6.5, 1.8 + line.text.length * .052)) });
      // Mission changes can interrupt captions; preserve every transmission so
      // driving quickly never erases the story from the journal.
      this.log.push(line);
    }
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }
  skipLine(): void { this.currentLine = null; }
  clearDialogue(): void { this.dialogue = []; this.currentLine = null; this.log = []; this.refs.subtitle.hidden = true; }
  private updateDialogue(dt: number): void {
    if (this.screen !== 'game') return;
    if (!this.currentLine && this.dialogue.length) {
      this.currentLine = this.dialogue.shift()!; this.dialogueTime = 0;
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
  private updateControlPrompts(gamepad: boolean, inVehicle: boolean): void {
    const mode = `${gamepad}:${inVehicle}`;
    if (this.promptMode === mode) return;
    this.promptMode = mode;
    const keys = (id: string, labels: string[]) => this.refs[id].replaceChildren(...labels.map(label => {
      const kbd = document.createElement('kbd'); kbd.textContent = label; return kbd;
    }));
    const binding = (action: keyof Bindings) => keyLabel(this.settings.bindings[action]);
    keys('hint-drive-keys', gamepad ? inVehicle ? ['RT', 'LT'] : ['LS'] : [binding('accelerate'), binding('reverse')]);
    keys('hint-steer-keys', gamepad ? ['LS'] : [binding('left'), binding('right')]);
    this.refs['hint-drive-label'].textContent = inVehicle ? 'ACCELERATE / BRAKE' : gamepad ? 'MOVE' : 'MOVE UP / DOWN';
    this.refs['hint-steer-label'].textContent = inVehicle ? 'STEER' : 'MOVE LEFT / RIGHT';
    this.refs['hint-steer-keys'].parentElement!.hidden = gamepad && !inVehicle;
    this.refs['hint-action-key'].textContent = gamepad ? 'A' : binding(inVehicle ? 'handbrake' : 'sprint');
    this.refs['hint-action-label'].textContent = inVehicle ? 'HANDBRAKE' : 'SPRINT';
    this.root.querySelector<HTMLElement>('[data-drive="brake"]')!.textContent = inVehicle ? 'H.BRAKE' : 'SPRINT';
  }

  update(state: GameState, dt: number, project: (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean }, gamepad = false): void {
    this.lastState = state; this.updateDialogue(dt);
    if (this.toastTime > 0 && this.screen === 'game') { this.toastTime -= dt; if (this.toastTime <= 0) this.refs.notification.hidden = true; }
    if (this.screen === 'title') return;
    const position = activePosition(state), vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    this.updateControlPrompts(gamepad, !!vehicle);
    updateEncounter(this.refs, state, this.settings.bindings, gamepad, project);
    const objective = objectiveFor(state, WORLD);
    const interactionKey = gamepad ? 'Y' : keyLabel(this.settings.bindings.interact);
    const district = (districtAt(position.x, position.z)?.name ?? 'Vesper Bay').toUpperCase();
    this.refs.district.textContent = district; this.refs['map-district'].textContent = district;
    this.refs.cash.textContent = money(state.player.cash);
    this.refs['objective-title'].textContent = objective.title; this.refs['objective-detail'].textContent = objective.detail.replace(/(\bpress\s+)E\b/gi, `$1${interactionKey}`);
    this.refs['objective-destination'].textContent = objective.label;
    const stageIndex = ['delivery', 'collect', 'escape', 'return', 'complete'].indexOf(state.mission.stage);
    const campaignActive = state.mission.completed && !state.sideJob.active && state.campaign.stage !== 'complete';
    const nextMission = state.campaign.m02Complete ? 'M03 / EVERYBODY EATS' : state.campaign.m01Complete ? 'M02 / HARBOR RATE' : 'M01 / OUTSTANDING BALANCE';
    this.refs['objective-id'].textContent = !state.mission.completed ? 'P00 / THE WRONG CAR' : state.sideJob.active ? state.campaign.freightUnlocked ? 'BREAKWATER / FREIGHT' : 'ROOK & VENN / RECOVERY' : campaignActive ? nextMission : 'VESPER BAY / AFTER HOURS';
    this.refs['objective-count'].textContent = !state.mission.completed ? `0${stageIndex + 1} / 04` : campaignActive ? state.campaign.stage.endsWith('_offer') ? 'JOB AVAILABLE' : `${Math.round(objective.progress * 100)}%` : 'FREE ROAM';
    const cityActive = state.city.active, cityJob = cityContract(cityActive?.contractId);
    if (cityActive && cityJob) {
      const seconds = Math.max(0, Math.ceil(cityJob.timeLimit - cityActive.elapsed));
      this.refs['objective-id'].textContent = `CITY DISPATCH / ${cityJob.kind.toUpperCase()}`;
      this.refs['objective-count'].textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} LEFT`;
      this.refs['objective-count'].classList.toggle('urgent', seconds < 30);
    } else if (state.city.trackedContractId || state.city.freeRoam) {
      this.refs['objective-id'].textContent = 'VESPER BAY / AFTER HOURS';
      this.refs['objective-count'].textContent = state.city.trackedContractId ? 'PICKUP MARKED' : `${state.city.discovered.length} / 06 DISTRICTS`;
      this.refs['objective-count'].classList.remove('urgent');
    } else this.refs['objective-count'].classList.remove('urgent');
    this.refs['mission-progress'].style.width = `${cityActive || state.city.trackedContractId || state.city.freeRoam || state.mission.completed ? objective.progress * 100 : (stageIndex + 1) * 25}%`;
    const speed = Math.round(Math.abs(vehicle?.speed ?? 0) * 3.6);
    this.refs.speed.textContent = String(speed).padStart(2, '0');
    const signedSpeed = vehicle ? vehicle.vx * Math.sin(vehicle.heading) - vehicle.vz * Math.cos(vehicle.heading) : 0;
    this.refs.gear.textContent = !vehicle ? '—' : signedSpeed < -.8 ? 'R' : signedSpeed > .8 ? 'D' : 'N';
    this.refs['vehicle-name'].textContent = vehicle?.name ?? 'MARA VENN';
    const condition = Math.round(vehicle?.health ?? state.player.health);
    this.refs['condition-label'].textContent = vehicle ? 'VEHICLE CONDITION' : 'HEALTH';
    this.refs['condition-value'].textContent = condition + '%'; this.refs['condition-bar'].style.width = condition + '%';
    this.refs['condition-bar'].classList.toggle('damaged', condition < 35);
    this.refs['vehicle-status'].textContent = vehicle ? condition < 25 ? 'ENGINE DAMAGE'
      : vehicle.id === 'm02-freight' && !state.campaign.m02Complete ? state.campaign.partnerRescued ? 'LOU ABOARD' : state.campaign.m02Choice === 'partner' ? 'SEAT CLEARED FOR LOU' : 'FREIGHT / BONUS LOAD'
        : state.peds.some(ped => ped.role === 'worker' && ped.vehicleId === vehicle.id && ped.mode === 'riding') ? 'KIAN ABOARD' : 'WET ASPHALT' : state.foot.sneaking ? 'MOVING QUIETLY' : state.foot.dodgeTimer > 0 ? 'DODGING' : state.player.sprinting ? 'ON FOOT / SPRINTING' : 'ON FOOT';
    const prompt = interactionPrompt(state, WORLD);
    this.refs.interaction.hidden = !prompt || this.screen !== 'game'; this.refs['interaction-text'].textContent = prompt;
    this.refs['interaction-key'].textContent = interactionKey;
    this.refs['driving-hint'].hidden = state.time > 45 || !!this.currentLine;
    const journalKey = `${state.mission.stage}:${state.campaign.stage}:${state.campaign.carefulDelivery}:${state.sideJob.active}:${state.sideJob.completed}:${state.city.active?.contractId}:${state.city.active?.step}:${state.city.trackedContractId}:${state.city.found.length}:${state.city.discovered.length}:${state.city.totalEarned}:${state.city.lastResult}`;
    if (this.stage !== journalKey) { this.stage = journalKey; this.updateJournal(state); }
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
      const nearActor = state.campaign.stage === 'm03_reach_worker' && !vehicle && Math.hypot(position.x - objective.target.x, position.z - objective.target.z) < 14;
      this.refs['destination-label'].hidden = !screenPoint.visible || this.screen !== 'game' || nearActor;
      this.refs['destination-label'].style.transform = `translate(${screenPoint.x}px, ${screenPoint.y - 25}px) translate(-50%, -100%)`;
      this.refs['destination-text'].textContent = objective.label;
    }
    this.mapFrame += dt; this.routeAge += dt;
    if (this.mapFrame > .15) {
      this.mapFrame = 0;
      const destinationChanged = !!objective.target !== !!this.routeDestination || !!objective.target && !!this.routeDestination && Math.hypot(objective.target.x - this.routeDestination.x, objective.target.z - this.routeDestination.z) > 2;
      if (destinationChanged || !!vehicle !== this.routeVehicle || this.routeAge > 1.25 || !this.routeOrigin || Math.hypot(position.x - this.routeOrigin.x, position.z - this.routeOrigin.z) > 7) {
        this.cachedRoute = objective.target ? vehicle ? streetRoute(position, objective.target) : findFootRoute(position, objective.target, WORLD) : [];
        this.routeOrigin = { ...position }; this.routeDestination = objective.target ? { ...objective.target } : null;
        this.routeVehicle = !!vehicle; this.routeAge = 0;
      }
      const path = this.cachedRoute;
      this.refs['objective-distance'].textContent = objective.target && path.length ? Math.max(0, Math.round(routeDistance(path))) + ' M' : '—';
      drawMap(this.refs.minimap as HTMLCanvasElement, state, path, false);
      if (this.screen === 'map') drawMap(this.refs['full-map'] as HTMLCanvasElement, state, path, true);
    }
  }

  private buildCityBoard(): void {
    this.refs['city-contract-list'].replaceChildren(...CITY_CONTRACTS.map((job, index) => {
      const button = document.createElement('button');
      button.className = 'city-ticket'; button.dataset.action = 'city-track'; button.dataset.value = job.id;
      const number = document.createElement('span'); number.className = 'city-ticket-number'; number.textContent = String(index + 1).padStart(2, '0');
      const body = document.createElement('span'), title = document.createElement('strong'), subtitle = document.createElement('small');
      title.textContent = job.title;
      subtitle.textContent = `${job.kind.toUpperCase()} · ${CITY_DISTRICTS.find(d => d.id === job.districtId)?.name} · $${job.payout} + BONUS`;
      body.append(title, subtitle);
      const status = document.createElement('span'); status.className = 'city-ticket-status'; status.textContent = '↗';
      button.append(number, body, status); button.title = job.description; return button;
    }));
    this.refs['city-service-list'].replaceChildren(...CITY_SERVICES.map(service => {
      const p = document.createElement('p'); p.textContent = `${service.kind === 'repair' ? 'R' : '+'} ${service.title} · $${service.price}`; return p;
    }));
  }
  private updateCityBoard(state: GameState): void {
    const city = state.city, total = Object.values(city.completed).reduce((sum, n) => sum + n, 0);
    const eligible = cityCanStart(state) && state.recoveryTimer <= 0;
    this.root.querySelector<HTMLElement>('.city-board-hint')!.textContent = eligible || city.active ? 'Choose a ticket to mark its pickup. Meet the contact to accept. Select a live ticket to resume.' : 'Finish the current story job before accepting city work, or choose Explore Vesper Bay from the title screen.';
    this.refs['city-progress'].textContent = `${city.discovered.length}/6 DISTRICTS · ${city.found.length}/${CITY_FINDS.length} FINDS · ${total} JOBS · $${city.totalEarned.toLocaleString('en-US')} EARNED`;
    this.refs['city-cancel'].hidden = !city.active;
    this.refs['city-untrack'].hidden = !city.trackedContractId || !!city.active;
    for (const button of this.refs['city-contract-list'].querySelectorAll<HTMLButtonElement>('button')) {
      const id = button.dataset.value!;
      button.classList.toggle('selected', city.trackedContractId === id || city.active?.contractId === id);
      button.disabled = state.recoveryTimer > 0 || (city.active ? city.active.contractId !== id : !eligible);
      const status = button.querySelector<HTMLElement>('.city-ticket-status')!;
      status.textContent = city.active?.contractId === id ? 'LIVE' : city.completed[id] ? `✓ ${city.completed[id]}` : '↗';
      button.setAttribute('aria-label', `${cityContract(id)?.title}. ${city.active?.contractId === id ? 'Current job' : 'Navigate to pickup'}`);
    }
  }

  private updateJournal(state: GameState): void {
    this.updateCityBoard(state);
    const objective = objectiveFor(state, WORLD);
    this.refs['pause-objective'].textContent = objective.title;
    this.refs['journal-title'].textContent = objective.title;
    const journal = state.city.active || state.city.trackedContractId || state.city.freeRoam ? objective.detail : state.mission.completed && !state.sideJob.active
      ? objective.detail + (state.campaign.stage === 'm01_return' ? state.campaign.carefulDelivery ? ' The $80 careful delivery bonus is still available.' : ' The careful delivery bonus is lost; the $220 base payment is still available.' : '')
      : state.mission.targetWrecked && !state.mission.satchelRecovered
      ? 'The Crown sedan is disabled. The satchel can still be recovered. ' + objective.detail
      : state.mission.stage === 'return' && state.mission.satchelRecovered
        ? 'Mara has cleared the pursuit and secured the satchel. Bring it to Rook & Venn in any usable car or on foot.'
        : state.mission.completed && state.sideJob.active
          ? (state.campaign.freightUnlocked ? 'Optional Breakwater freight contract. ' : 'Optional recovery contract. ') + objective.detail
          : CHECKPOINT_LOG[state.mission.stage];
    const interactionKey = this.promptMode.startsWith('true:') ? 'Y' : keyLabel(this.settings.bindings.interact);
    this.refs['journal-text'].textContent = journal.replace(/(\bpress\s+)E\b/gi, `$1${interactionKey}`);
    const last = this.log.at(-1);
    this.refs['journal-dialogue'].textContent = last ? `${last.speaker} — “${last.text}”` : 'Another night in Vesper Bay.';
    this.refs['transcript-count'].textContent = String(this.log.length);
    this.refs['transcript-log'].replaceChildren(...[...this.log].reverse().map(line => {
      const item = document.createElement('li'), speaker = document.createElement('strong'), text = document.createElement('p');
      speaker.textContent = line.speaker; text.textContent = line.text;
      item.append(speaker, text); return item;
    }));
    this.refs['transcript-log'].hidden = this.log.length === 0;
    this.refs['complete-cash'].textContent = money(Math.max(0, state.player.cash - 250));
    this.refs['complete-distance'].textContent = (state.stats.distance / 1000).toFixed(2) + ' KM';
    const campaign = state.campaign;
    const tickets = [
      { id: 'p00', done: state.mission.completed, open: true, offered: false },
      { id: 'm01', done: campaign.m01Complete, open: state.mission.completed, offered: campaign.stage === 'm01_offer' },
      { id: 'm02', done: campaign.m02Complete, open: campaign.m01Complete, offered: campaign.stage === 'm02_offer' },
      { id: 'm03', done: campaign.m03Complete, open: campaign.m02Complete, offered: campaign.stage === 'm03_offer' },
    ];
    for (const ticket of tickets) {
      this.refs[`ticket-${ticket.id}`].className = `story-ticket ${ticket.done ? 'done' : ticket.open ? ticket.offered ? 'available' : 'current' : ''}`;
      this.refs[`ticket-${ticket.id}-status`].textContent = ticket.done ? 'COMPLETED' : !ticket.open ? ticket.id === 'm01' ? 'AFTER P00' : ticket.id === 'm02' ? 'AFTER M01' : 'AFTER M02' : ticket.offered ? 'AVAILABLE IN CITY' : 'IN PROGRESS';
    }
    this.refs['campaign-workshop'].textContent = campaign.workshopUnlocked ? 'REPAIRS AVAILABLE' : state.mission.completed ? 'JOB AVAILABLE' : 'MEET TESS AFTER P00';
    this.refs['campaign-freight'].textContent = campaign.freightUnlocked ? 'CONTACT ESTABLISHED' : campaign.m01Complete ? 'HARBOR RATE AVAILABLE' : 'AFTER M01';
    this.refs['campaign-protection'].textContent = campaign.yardProtected ? 'ACTIVE · REPAIRS UP TO $25' : 'MEET INEZ AFTER HARBOR RATE';
    this.refs['campaign-trust'].textContent = campaign.breakwaterTrust ? `+${campaign.breakwaterTrust} · ${campaign.m03Complete ? 'KIAN HOME SAFE' : campaign.partnerRescued ? 'YOU CAME BACK' : 'JOB DELIVERED'}` : 'NO STANDING YET';
    this.refs['campaign-next-title'].textContent = objective.title;
    this.refs['campaign-next-detail'].textContent = objective.detail.replace(/(\bpress\s+)E\b/gi, `$1${interactionKey}`);
    this.refs['campaign-evidence'].hidden = !state.mission.evidence;
  }
  dispose(): void { this.abort.abort(); }
}
