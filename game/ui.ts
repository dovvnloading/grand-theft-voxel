import { encounterSign } from './chapter-sign';
import { PagerPanel } from './ui-pager';
import { PartnerUI } from './ui-partner';
import { PARTNER_PROMPTS } from './partner-content';
import { RivalsUI } from './ui-rivals';
import { OpenFileUI } from './ui-open-file';
import { pocketAlignment } from './core/fork-pockets';
import { drivingFridayLift, FRIDAY } from './friday-list';
import { isDecember, isFarShore } from './regions/finale';
import { finalePrompt } from './core/finale';
import { FERRY_OPTIONS } from './regions/act-vi';
import {knownStormPlace} from './core/storm-staging';
import { STORM_TITLES } from './regions/act-vi';
import { ACT_V_TITLES, insideActRoom } from './regions/act-v';
import { clinicDeliveryRoute, rateCollisionWorld } from './core/retaliation-rate';
import { openMenuPage } from './ui-menu-print';
import { ANIMAL_SPECIES } from './core/animal-catalog';
import { animalWarningPhase } from './core/animals';
import { drawYardMap, updateYardControls } from './ui-yard';
import { sign, setSign, type Sign, interfaceArt, signArtEpoch } from './ui-art';
import { vehicleFeedback } from './vehicle-feedback';
import { HELIPADS, HELIPAD_STATUS_LABEL, helipadStatus, type Helipad } from './helicopter-content';
import { FLIGHT_CEILING } from './core/helicopters';
import { isWatercraft, nearbyBoardableWatercraft, swimmingLadder } from './core/watercraft';
import { findMarineRoute, marineWaterAt, nearestMarina } from './core/marine-navigation';
import { marinePlace } from './marine-world';
import { resolveVehicleModel } from './vehicle-catalog';
import { homeRecord, renderCabinet } from './ui-safehouse';
import { BusinessesView } from './ui-businesses';
import { WeaponStoreView } from './ui-weapon-store';
import { ClothingView } from './ui-clothing';
import { WorkshopView } from './ui-workshop';
import { ClassifiedsView } from './ui-classifieds';
import { classifiedRoute } from './core/classifieds';
import { WORKSHOP_LOCATION } from './workshop';
import { VenueUI } from './ui-venues';
import { RestaurantUI } from './ui-restaurants';
import { PoolUI } from './ui-pool';
import { LotteryUI } from './ui-lottery';
import { updateHoldupUI } from './ui-holdups';
import { venueById } from './venues';
import { venueObjective } from './core/venues';
import { CLOTHING_STORES, clothingStore, type ClothingStore } from './clothing-stores';
import { WEAPON_STORES, type WeaponStore } from './weapon-stores';
import { findRetailStoreRoute } from './weapon-store-navigation';
import { storeRouteReason } from './core/weapon-stores';
import { homeObjective, betweenJobs } from './core/safehouse';
import { TEST_DONE } from './siren-test';
import { PEOPLE_JOBS,storyJob } from './people-like-us';
import { storyVisible } from './core/people-like-us';
import { availableStations } from './radio-content';
import { REGIONAL_TITLES, regionalMorning, chapterNumber } from './regions/chapter';
import { regionAt, regionById, crossingAt, regionalDrivingSurface } from './regions/world';
import { districtIn } from './regions/atlas';
import { playableWorld } from './bellwether';
import { activeProtagonist } from './protagonists';
import { RareUI } from './ui-rare';
import { HIGH_WATER, memoryBeat } from './high-water';
import { rateOnFootKian } from './retaliation-rate';
import { RacingUI } from './ui-racing';
import { RampageUI } from './ui-rampage';
import { ContainmentUI } from './ui-containment';
import { PoliceIdentificationUI } from './ui-police-identification';
import { PoliceHuntUI } from './ui-police-hunt';
import { EmergencyResponseUI } from './ui-emergency-response';
import { TrafficLawUI } from './ui-traffic-law';
import { IndustrialUI } from './ui-industrial';
import { SlackUI } from './ui-slack';
import { worldClock } from './world-clock';
import { SCENE_TIMES, type OpeningScene } from './prologue-cues';
import { dispatchOffice } from './dispatch-office';
import type { OpeningVoicePlayer } from './opening-voice';
import { STREET_JOB_TURNS, STREET_TESTIMONY_TURNS, streetJobRecording, type StreetJobTurn } from './street-job-takes';
import { LONG_SCRIPT } from './long-events/script';
import { LONG_VOICE } from './long-events/voice-manifest';
import { nightView, type nightBroadcast } from './core/night-work';
import { NIGHT_JOBS } from './night-work';

interface Caption {
  line: DialogueLine;
  duration: number;
  scene?: string;
  at?: Vec2;
  start: number;
  long?: boolean;
  sequence?: number;
}
import { markup } from './ui-markup';
import { COUNTY, COUNTY_EDGE, EAST_BANK, countyPlace, countyOpen, countySurface, openCountyWorld } from './bellwether';
import { WORLD } from './world';
import { activePosition, objectiveFor, interactionPrompt } from './core/simulation';
import type { GameState, Vec2 } from './core/types';
import { districtAt } from './city-content';
import { missionJournal } from './mission-journal';
import { courtesyDebrief, courtesyTalking } from './core/mission05';
import { ARREST_HOLD } from './core/police-pursuit';
import { MARINE_ARREST_HOLD } from './core/marine-traffic';
import { responseProfile } from './core/police-response';
import { groundPoliceAssignments } from './core/police-dispatch';
import { CITY_SERVICES, CITY_FINDS, cityContract } from './city-activities';
import { PROLOGUE_STAGES, type DialogueLine } from './content';
import { findStreetRoute, routeDistance } from './navigation';
import { DEFAULT_BINDINGS, keyLabel, type Bindings, type PointerPosition } from './input';
import { missionCurbRoute } from './core/mission-curb';
import { mercerDeliveryRoute } from './core/mercer-lane';
import { drawMap, drawStillMap, fitCanvasToBox } from './ui-map';
import { AtlasController } from './ui-atlas';
import { RailUI } from './ui-rail-transit';
import { LockerView } from './ui-armory';
import { AMMO, WEAPON_IDS } from './arsenal';
import { siteOffer, supplyAmmo } from './supplies';
import { updateEncounter } from './ui-encounter';
import { updateCoverUI } from './ui-cover';
import { updateCrimeUI } from './ui-crime';
import { findFootRoute } from './core/foot-navigation';
import { updatePerformanceView, updatePerformanceHud } from './ui-performance';
import type { PerformanceCapture, PerformanceProgress } from './performance';
import type { RadioStationId } from './radio-content';
import type { RadioStatus } from './radio';
import { blizzardStrength, conditions, seasonMonths, seasonNames, stormSeverity, surfaceLevel, weatherNames, type ClimateFrame, type SeasonSetting, type WeatherSetting } from './climate';
import { roadConditionsAt, roadExposureAt } from './core/weather-driving';

export interface Settings { master: number; music: number; radioStation: RadioStationId; radioEnabled: boolean; reducedMotion: boolean; reducedFlashes: boolean; bloodIntensity: 'full' | 'reduced' | 'off'; quality: 'high' | 'low'; season: SeasonSetting; weather: WeatherSetting; subtitleScale: number; sensitivity: number; bindings: Bindings }
export const DEFAULT_SETTINGS: Settings = { master: .6, music: .48, radioStation: 'blue-hour', radioEnabled: true, reducedMotion: false, reducedFlashes: false, bloodIntensity: 'full', quality: 'high', season: 'auto', weather: 'auto', subtitleScale: 1, sensitivity: 1, bindings: { ...DEFAULT_BINDINGS } };
export type Screen = 'title' | 'game' | 'pause' | 'pager' | 'partner' | 'rivals' | 'open-file' | 'map' | 'guide' | 'settings' | 'performance' | 'campaign' | 'radio' | 'armory' | 'cabinet' | 'businesses' | 'weapon-store' | 'clothing' | 'venues' | 'restaurant' | 'lottery' | 'workshop' | 'pool' | 'classifieds' | 'save-archive';
const childScreens = ['pager', 'partner', 'rivals', 'open-file', 'settings', 'guide', 'performance', 'campaign', 'radio', 'armory', 'businesses', 'weapon-store', 'clothing', 'venues', 'restaurant', 'lottery', 'workshop', 'pool', 'classifieds', 'save-archive'];
const money = (n: number) => '$' + Math.floor(n).toLocaleString('en-US');

export class GameUI {
  readonly atlas: AtlasController;
  readonly locker: LockerView;
  readonly weaponStore: WeaponStoreView;
  readonly clothing: ClothingView;
  readonly workshop: WorkshopView;
  workshopWaypoint = false;
  readonly classifieds: ClassifiedsView;
  /** The circled ad's kerb, chosen from the paper over the current objective. */
  classifiedsWaypoint = false;
  readonly venues: VenueUI;
  readonly restaurants: RestaurantUI;
  readonly pool: PoolUI;
  readonly lottery: LotteryUI;
  storeWaypoint?: WeaponStore | ClothingStore;
  /** This frame's driving feedback from main, resolved from the same throttle and brake as the engine sound (#91). */
  drivingFeedback?: { id: string; sample: ReturnType<typeof vehicleFeedback> };
  private helipadWaypoint?: Helipad;
  private rare: RareUI;
  private racing: RacingUI;
  private rampage: RampageUI;
  private containment: ContainmentUI;
  private policeIdentification: PoliceIdentificationUI;
  private policeHunt: PoliceHuntUI;
  private emergency: EmergencyResponseUI;
  private trafficLaw: TrafficLawUI;
  private industrial: IndustrialUI;
  private slack: SlackUI;
  private rail: RailUI;
  private businesses: BusinessesView;
  screen: Screen = 'title';
  onAction: (action: string, value?: string) => void = () => {};
  /** Supplied by the game loop: whether the running long chapter can pause, and what leaving it costs. */
  activityControls: () => { pause: string | null; warning: string } | null = () => null;
  onSettings: (settings: Settings) => void = () => {};
  private refs: Record<string, HTMLElement> = {};
  /** Mara’s and Kian’s pagers: device, dial screen and HUD glance. */
  readonly pager = new PagerPanel();
  readonly partner: PartnerUI;
  readonly rivals: RivalsUI;
  readonly openFile: OpenFileUI;
  private dialogue: Caption[] = [];
  private currentLine: Caption | null = null;
  private dialogueTime = 0;
  private dialogueRevision = 0;
  private captionSequence = 0;
  private toastTime = 0;
  private huntNoticeAt = -Infinity;
  private huntNotice = '';
  private bannerTime = 0;
  private stage = '';
  private mapFrame = 0;
  private pauseMapArt = -1;
  private readonly pauseMapBox: ResizeObserver;
  private routeAge = 0;
  private cachedRoute: Vec2[] = [];
  private routeOrigin: Vec2 | null = null;
  private routeDestination: Vec2 | null = null;
  private routeMode: 'walk' | 'road' | 'air' | 'water' = 'walk';
  private returnScreens: Screen[] = [];
  private lastState: GameState | null = null;
  private log: DialogueLine[] = [];
  private focusMemory = new Map<Screen, HTMLElement>();
  private promptMode = '';
  private radioDisplay = '';
  private abort = new AbortController();

  constructor(private root: HTMLElement, private settings: Settings, hasSave: boolean, private voice: () => OpeningVoicePlayer | undefined = () => undefined) {
    root.innerHTML = markup;
    root.querySelectorAll<HTMLElement>('[id]').forEach(el => this.refs[el.id] = el);
    this.partner = new PartnerUI(root);
    this.rivals = new RivalsUI(root, WORLD);
    this.openFile = new OpenFileUI(root, WORLD);
    this.locker = new LockerView(this.refs);
    this.weaponStore = new WeaponStoreView(this.refs);
    this.clothing = new ClothingView(this.refs);
    this.workshop = new WorkshopView(this.refs, WORLD);
    this.classifieds = new ClassifiedsView(this.refs);
    this.venues = new VenueUI(this.refs);
    this.restaurants = new RestaurantUI(this.refs);
    this.pool = new PoolUI(root); this.refs['pool-screen'] = this.pool.panel;
    this.lottery = new LotteryUI(this.refs);
    this.businesses = new BusinessesView(this.refs);
    this.rare = new RareUI(root, {
      switchCharacter: () => this.onAction('protagonist-switch'),
      leaveActivity: () => this.onAction('rare-leave'),
      pauseActivity: () => this.onAction('rare-pause'),
      activityControls: () => this.activityControls(),
    });
    this.racing = new RacingUI(root, () => this.onAction('race-leave'));
    this.rampage = new RampageUI(root, () => this.onAction('rampage-leave'));
    this.containment = new ContainmentUI(root);
    this.policeIdentification = new PoliceIdentificationUI(root);
    this.policeHunt = new PoliceHuntUI(root);
    this.emergency = new EmergencyResponseUI(root);
    this.trafficLaw = new TrafficLawUI(root);
    this.industrial = new IndustrialUI(root);
    this.slack = new SlackUI(root);
    this.rail = new RailUI(root);
    // The pause map is as large as its column, so it is redrawn at the size the layout gives it.
    this.pauseMapBox = new ResizeObserver(() => { if (this.screen === 'pause') this.drawPauseMap(); });
    this.pauseMapBox.observe(this.refs['pause-map']);
    this.atlas = new AtlasController(root, {
      changed: () => {
        this.routeOrigin = this.routeDestination = null; this.cachedRoute = []; this.routeAge = 2; this.mapFrame = 1;
      },
      follow: objective => {
        if (objective) {
          this.storeWaypoint = undefined; this.locker.waypoint = undefined; this.workshopWaypoint = false; this.routeToHelipad();
        }
        this.onAction('atlas-follow');
      },
      notify: message => this.notify(message, 'STREET ATLAS', 5, 'map'),
    });
    this.refs['cabinet-filter'].addEventListener('change', () => { if (this.lastState) this.showCabinet(this.lastState); }, { signal: this.abort.signal });
    const actions = { pager: 'PAGER', accelerate: 'ACCELERATE / FORWARD', reverse: 'BRAKE / BACK', left: 'STEER / MOVE LEFT', right: 'STEER / MOVE RIGHT', handbrake: 'HANDBRAKE / DODGE / CLIMB', interact: 'ENTER / INTERACT', sprint: 'SPRINT / FLIGHT HOVER', attack: 'FIRE / STRIKE (ALSO LEFT CLICK)', sneak: 'COVER / SNEAK / FLIGHT DESCEND', command: 'FOLLOW / WAIT / HOLD UP COUNTER', reload: 'RELOAD', weaponCycle: 'NEXT WEAPON', locker: 'STREET WEAPON LOCKER', horn: 'HORN' };
    this.refs['binding-list'].innerHTML = Object.entries(actions).map(([action, name]) => `<div><span id="bind-label-${action}">${name}</span><button data-action="bind" data-value="${action}" id="bind-${action}" aria-labelledby="bind-label-${action} bind-${action}">${keyLabel(settings.bindings[action as keyof Bindings])}</button></div>`).join('');
    root.querySelectorAll<HTMLElement>('[id^="bind-"]').forEach(el => this.refs[el.id] = el);
    root.addEventListener('click', e => {
      const page = (e.target as HTMLElement).closest<HTMLElement>('[data-menu-page]');
      if (page) { openMenuPage(page); return; }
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
      if (this.screen === 'armory' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^Digit[0-8]$/.test(e.code)) {
        e.preventDefault();
        const slot = Number(e.code.slice(-1));
        if (slot === 0) this.onAction('holster');
        else {
          this.onAction('inspect-weapon', WEAPON_IDS[slot - 1]);
          const equip = this.refs['locker-equip'] as HTMLButtonElement, route = this.refs['locker-route'];
          const selected = this.refs['armory-screen'].querySelector<HTMLElement>('[aria-pressed="true"]');
          (equip.disabled ? route.hidden ? selected : route : equip)?.focus({ preventScroll: true });
        }
      }
      const registerTab = (e.target as HTMLElement)?.closest<HTMLButtonElement>('.register-tabs [role="tab"]');
      if (registerTab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const tabs = Array.from(registerTab.parentElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
        const index = tabs.indexOf(registerTab);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
          : (index + tabs.length + (e.key === 'ArrowLeft' ? -1 : 1)) % tabs.length;
        e.preventDefault();
        tabs[next].click();
        tabs[next].focus();
        return;
      }
      if ((e.target as HTMLElement)?.closest('.pause-tabs') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        this.onAction(e.key === 'Home' ? 'pause' : e.key === 'End' ? 'campaign' : this.screen === 'campaign' ? 'pause' : 'campaign');
        return;
      }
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

  showCabinet(s: GameState, moved?: string): void { renderCabinet(this.root, s, moved); }
  showBusinesses(s: GameState, selectedId?: string): void { this.businesses.select(selectedId); this.businesses.render(s); }
  showStoreDirectory(weaponsOnly = false): void {
    const directory = this.refs[weaponsOnly ? 'store-directory' : 'clothing-directory'];
    (this.refs['store-directory'] as HTMLDetailsElement).open = weaponsOnly;
    // Both directories live inside the atlas's collapsed records drawer.
    const records = directory.closest<HTMLDetailsElement>('details.atlas-records');
    if (records) records.open = true;
    if (this.lastState) this.updateStoreDirectory(this.lastState);
    requestAnimationFrame(() => {
      directory.scrollIntoView({ block: 'nearest' });
      directory.querySelector<HTMLElement>('summary,button')?.focus({ preventScroll: true });
    });
  }
  get businessSelection(): string { return this.businesses.selected; }
  showRailDirectory(): void { this.rail.show(); }
  routeToHelipad(id?: string): boolean {
    const pad = id === undefined ? undefined : HELIPADS.find(site => site.id === id);
    if (id !== undefined && !pad) return false;
    this.helipadWaypoint = pad;
    if (pad) { this.storeWaypoint = undefined; this.locker.waypoint = undefined; }
    this.routeOrigin = this.routeDestination = null;
    this.cachedRoute = []; this.routeAge = 2; this.mapFrame = 1;
    return true;
  }
  private updateHelipadDirectory(state: GameState): void {
    for (const pad of HELIPADS) {
      const status = helipadStatus(pad, state.vehicles), label = this.refs[`helipad-status-${pad.id}`];
      label.textContent = HELIPAD_STATUS_LABEL[status]; label.dataset.state = status;
    }
  }
  get viewport(): HTMLElement { return this.refs.viewport; }
  get touchRoot(): HTMLElement { return this.refs.hud; }
  ready(): void {
    if (this.screen === 'title') this.refs['title-screen'].inert = false;
    this.refs.loading.classList.add('loaded');
    setTimeout(() => this.refs.loading.hidden = true, 500);
  }
  /** Leave the error screen after a recoverable fault, keeping whichever menu is open. */
  recover(): void {
    if (this.refs['error-screen'].hidden) return;
    this.refs['error-screen'].hidden = true;
    for (const id of ['hud', 'title-screen', 'modal-backdrop']) this.refs[id].inert = false;
    requestAnimationFrame(() => this.menuControls()[0]?.focus());
  }
  fail(message: string): void {
    this.refs.loading.hidden = true;
    this.refs['error-screen'].hidden = false;
    this.refs['error-message'].textContent = message;
    for (const id of ['hud', 'title-screen', 'modal-backdrop']) this.refs[id].inert = true;
    requestAnimationFrame(() => this.menuControls()[0]?.focus());
  }
  setScreen(screen: Screen): void {
    if (this.screen === 'clothing' && screen !== 'clothing') this.clothing.close();
    if (this.screen === 'workshop' && screen !== 'workshop') this.workshop.close();
    if (this.screen === 'classifieds' && screen !== 'classifieds') this.classifieds.close();
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.root.contains(focused)) this.focusMemory.set(this.screen, focused);
    if (this.screen !== screen) {
      if (screen === 'businesses' && this.screen === 'campaign') {
        // The portfolio returns to the pause overview, including from its journal tab.
        this.returnScreens = ['pause'];
      } else {
        const returning = this.returnScreens.lastIndexOf(screen);
        // Returning to a parent consumes that path instead of recording the child
        // as a new parent. Nested Lottery / Places visits can then close normally.
        if (returning >= 0) this.returnScreens.length = returning;
        else if (childScreens.includes(screen)) this.returnScreens.push(this.screen);
        else this.returnScreens.length = 0;
      }
    }
    const switchingTab = (screen === 'pause' && this.screen === 'campaign') || (screen === 'campaign' && this.screen === 'pause');
    this.screen = screen;
    this.viewport.classList.remove('cursor-aiming');
    const modal = !['title', 'game'].includes(screen);
    this.refs['title-screen'].hidden = screen !== 'title';
    this.refs.hud.hidden = screen === 'title';
    this.refs.hud.classList.toggle('dimmed', modal);
    this.refs.hud.inert = modal;
    this.refs['title-screen'].inert = modal;
    this.refs['modal-backdrop'].hidden = !modal;
    for (const name of ['pager', 'partner', 'rivals', 'open-file', 'pause', 'guide', 'settings', 'map', 'performance', 'campaign', 'radio', 'armory', 'cabinet', 'businesses', 'weapon-store', 'clothing', 'venues', 'restaurant', 'lottery', 'workshop', 'pool', 'classifieds', 'save-archive']) this.refs[name + '-screen'].hidden = screen !== name;
    const journal = screen === 'campaign';
    this.refs['pause-screen'].hidden = screen !== 'pause' && !journal;
    this.refs['pause-screen'].classList.toggle('show-journal', journal);
    this.refs['pause-overview'].hidden = journal;
    for (const [id, selected] of [['pause-overview-tab', !journal], ['pause-journal-tab', journal]] as const) {
      this.refs[id].tabIndex = selected ? 0 : -1;
      this.refs[id].setAttribute('aria-selected', String(selected));
    }
    if (modal || screen === 'title') requestAnimationFrame(() => {
      if (this.screen !== screen) return;
      const controls = this.menuControls();
      // Store opening chooses its featured product; focusing an old row would
      // select that product again. Start this fresh counter visit on Leave.
      const remembered = screen === 'weapon-store' || screen === 'clothing' || screen === 'restaurant' || screen === 'workshop' ? undefined
        : screen === 'classifieds' ? this.classifieds.initialFocus() : this.focusMemory.get(screen);
      (switchingTab ? this.refs[journal ? 'pause-journal-tab' : 'pause-overview-tab'] : remembered && controls.includes(remembered) ? remembered : controls[0])?.focus({ preventScroll: true });
    });
    else (document.activeElement as HTMLElement)?.blur();
    if (this.lastState) {
      if (screen === 'venues') this.venues.directory(this.lastState);
      this.updateJournal(this.lastState);
      if (screen === 'guide' && this.lastState.yard && this.root.classList.contains('yard-rehearsal')) {
        const page = this.refs['yard-guide'].closest('.book-page')!;
        openMenuPage(this.refs['guide-screen'].querySelector('[aria-controls="' + page.id + '"]')!);
        this.refs['yard-guide'].scrollIntoView({ block: 'start' });
      }
      if (screen === 'pause') this.drawPauseMap();
      if (screen === 'map') {
        this.atlas.show(this.lastState, this.cachedRoute, this.workshopWaypoint ? 'personal-workshop' : this.storeWaypoint?.id ?? this.helipadWaypoint?.id);
        this.updateStoreDirectory(this.lastState);
        this.updateHelipadDirectory(this.lastState);
        this.mapFrame = 1;
      }
    }
  }
  back(): Screen { return !this.refs['error-screen'].hidden ? this.screen : childScreens.includes(this.screen) ? this.returnScreens.at(-1) ?? 'game' : 'game'; }
  updatePerformance(snapshot: ReturnType<PerformanceCapture['snapshot']>): void { updatePerformanceView(this.root, snapshot); }
  updateCaptureProgress(progress: PerformanceProgress): void { updatePerformanceHud(this.root, progress); }
  missionBanner(label: string, title: string, detail = '', missionId = ''): void {
    setSign(this.refs['mission-banner-mark'], missionId === 'M11' ? 'yard-load' : 'city-edition');
    this.refs['mission-banner-label'].textContent = label;
    this.refs['mission-banner-title'].textContent = title;
    this.refs['mission-banner-detail'].textContent = detail;
    this.refs['mission-banner'].dataset.mission = missionId;
    this.refs['mission-banner'].hidden = false;
    this.bannerTime = 4.5;
  }
  private menuControls(): HTMLElement[] {
    const menu = !this.refs['error-screen'].hidden ? this.refs['error-screen'] : this.screen === 'game' ? null : this.refs[(this.screen === 'campaign' ? 'pause' : this.screen) + '-screen'];
    return [...(menu?.querySelectorAll<HTMLElement>('button,input,select,a[href],summary,[data-scroll-panel],[data-atlas-map]') ?? [])]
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
    document.documentElement.classList.toggle('reduced-flashes', settings.reducedFlashes);
    for (const key of ['master', 'music', 'subtitleScale', 'sensitivity'] as const) {
      this.refs[key + '-output'].textContent = Math.round(settings[key] * 100) + '%';
      (this.refs[key] as HTMLInputElement).value = String(settings[key]);
    }
    for (const key of ['quality', 'season', 'weather'] as const) (this.refs[key] as HTMLSelectElement).value = settings[key];
    (this.refs.bloodIntensity as HTMLSelectElement).value = settings.bloodIntensity;
    for (const key of ['reducedMotion', 'reducedFlashes'] as const) (this.refs[key] as HTMLInputElement).checked = settings[key];
    for (const [action, key] of Object.entries(settings.bindings)) this.refs['bind-' + action].textContent = keyLabel(key);
    this.root.querySelectorAll<HTMLElement>('[data-binding]').forEach(el => {
      const action = el.dataset.binding as keyof Bindings;
      el.textContent = keyLabel(settings.bindings[action]);
    });
    this.promptMode = '';
    this.refs['interaction-key'].textContent = keyLabel(settings.bindings.interact);
    this.pager.key = keyLabel(settings.bindings.pager);
  }
  waitingForBinding(action: string): void { this.refs['bind-' + action].textContent = 'PRESS KEY…'; }
  setRadio(status: RadioStatus, enabled: boolean, inVehicle: boolean,regionalStage=0): void {
    const { station, nowPlaying, caption } = status;
    const display = `${station.id}/${nowPlaying}/${caption ?? ''}/${enabled}/${inVehicle}/${regionalStage}`;
    if (this.radioDisplay === display) return;
    this.radioDisplay = display;
    this.refs['radio-hud'].hidden = !inVehicle;
    this.refs['radio-header'].hidden = !inVehicle;
    this.refs['radio-hud'].classList.toggle('muted', !enabled);
    this.refs['tuned-art'].dataset.station = station.id;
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
    this.refs['radio-dial-power-label'].textContent = enabled ? 'Switch off' : 'Switch on';
    this.refs['radio-caption'].hidden = !caption;
    this.refs['radio-caption-station'].textContent = `${station.name} / ${station.frequency} ${station.band}`;
    this.refs['radio-caption-text'].textContent = caption ?? '';
    for (const button of this.refs['radio-screen'].querySelectorAll<HTMLButtonElement>('.radio-preset')) {
      button.hidden=!availableStations(true,regionalStage).some(s=>s.id===button.dataset.value);
      const active = button.dataset.value === station.id;
      button.setAttribute('aria-pressed', String(active));
      button.querySelector('[data-radio-label]')!.innerHTML = active ? 'TUNED' : sign('right');
    }
  }
  setSaveStatus(message: string, icon: Sign = 'save-auto'): void {
    setSign(this.refs['save-status-mark'], icon);
    this.refs['save-status-copy'].textContent = message;
  }
  saveNotice(message: string, icon: Sign = 'save-index'): void {
    setSign(this.refs['save-notice-mark'], icon);
    this.refs['save-notice-copy'].textContent = message;
    this.refs['save-notice'].hidden = false;
  }
  setHasSave(): void {
    this.refs['continue-btn'].hidden = false;
    this.refs['start-btn'].className = 'text-button new-shift';
    this.refs['start-btn'].innerHTML = `<span>${this.refs['start-btn'].dataset.newGameLabel ?? 'NEW GAME'}</span>${sign('right')}`;
  }
  notify(text: string, label = 'PAGER', duration = 5, icon: Sign = 'pager'): void {
    setSign(this.refs['notification-sign'], icon);
    this.refs['notification-label'].textContent = label;
    this.refs['notification-text'].textContent = text;
    this.refs.notification.hidden = false;
    this.toastTime = duration;
  }
  /** Routine search traffic must not overwrite a story, an arrest warning or a physical hazard. */
  notifyPoliceHunt(text: string, simulationTime: number): boolean {
    if (this.screen !== 'game' || this.dialogueBusy || this.toastTime > 0 && this.refs['notification-label'].textContent !== 'POLICE SEARCH') return false;
    const elapsed = simulationTime - this.huntNoticeAt;
    if (elapsed >= 0 && (elapsed < 4 || text === this.huntNotice && elapsed < 12)) return false;
    this.huntNoticeAt = simulationTime; this.huntNotice = text;
    this.notify(text, 'POLICE SEARCH', 5, 'field-report');
    return true;
  }
  clearYardNotice(): void {
    if (this.refs['notification-label'].textContent !== 'CROWN YARD') return;
    this.toastTime = 0;
    this.refs.notification.hidden = true;
  }
  queueDialogue(lines: readonly DialogueLine[], replace = false, scene?: OpeningScene): void {
    if (replace) { this.dialogueRevision++; this.voice()?.stop(); this.dialogue = []; this.currentLine = null; }
    let index = 0;
    for (const line of lines) {
      const voiced = scene && !line.speaker.startsWith('PAGER') ? scene : undefined;
      const times = voiced && SCENE_TIMES[voiced];
      const start = times ? times[index] : 0;
      const duration = times ? times[++index] - start : Math.max(3, Math.min(6.5, 1.8 + line.text.length * .052));
      this.dialogue.push({ line, duration, start, scene: voiced });
      // Mission changes can interrupt captions; preserve every transmission so
      // driving quickly never erases the story from the journal.
      this.log.push(line);
    }
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }
  /** A scene finishes with its own last caption, even when another call is queued behind it. */
  queueSceneCaptions(lines: readonly DialogueLine[]): number {
    const sequence = ++this.captionSequence, first = this.dialogue.length;
    this.queueDialogue(lines);
    for (let i = first; i < this.dialogue.length; i++) this.dialogue[i].sequence = sequence;
    return sequence;
  }
  sceneCaptionsPending(sequence: number): boolean {
    return this.currentLine?.sequence === sequence || this.dialogue.some(caption => caption.sequence === sequence);
  }
  /** A departed scene cannot keep speaking over its replacement; unrelated speech is preserved. */
  cancelSceneCaptions(sequence: number): void {
    this.dialogue = this.dialogue.filter(caption => caption.sequence !== sequence);
    if (this.currentLine?.sequence === sequence) {
      if (this.currentLine.scene) this.voice()?.stop();
      this.currentLine = null;
      this.refs.subtitle.hidden = true;
    }
  }
  queueNightDialogue(id: string, fallback: DialogueLine, at: Vec2): void {
    const turns = STREET_JOB_TURNS[id];
    if (!turns?.length) { this.queueDialogue([fallback]); return; }
    this.queueRecordedDialogue('night-'+id,streetJobRecording(id,'vo'),turns,at);
  }
  queueRecordedDialogue(scene:string,file:string,turns:readonly StreetJobTurn[],at?:Vec2):void {
    this.voice()?.prepare(scene,file);
    for (const {speaker,text,start,end} of turns) {
      const line = {speaker,text};
      this.dialogue.push({line,scene,start,duration:end-start,at});
      this.log.push(line);
    }
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }
  /** Long-event cues are voiced when a mastered take exists and captioned either way. Urgent cues cut in. */
  queueLongCue(cue: string, urgent = false): boolean {
    const lines = LONG_SCRIPT[cue];
    if (!lines?.length) return false;
    if (urgent) this.cancelLongDialogue();
    const take = LONG_VOICE[cue], scene = take ? 'le:' + cue : undefined;
    if (take && scene) {
      this.voice()?.prepare(scene, take.file);
      this.longScenes = [...this.longScenes.filter(key => key !== scene), scene];
      while (this.longScenes.length > 10) this.voice()?.discard(this.longScenes.shift()!);
    }
    let turn = 0;
    for (const { speaker, text, written } of lines) {
      const line = { speaker, text }, timing = take && !written ? take.turns[turn++] : undefined;
      if (timing) this.dialogue.push({ line, scene, start: timing[0], duration: timing[1] - timing[0], long: true });
      else this.dialogue.push({ line, start: 0, duration: Math.max(3, Math.min(6.5, 1.8 + text.length * .052)), long: true });
      this.log.push(line);
    }
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
    return true;
  }
  /** Drops queued long-event speech, for example when the protagonist changes or a cue cuts in. */
  cancelLongDialogue(): void {
    this.dialogue = this.dialogue.filter(entry => !entry.long);
    if (this.currentLine?.long) { if (this.currentLine.scene) this.voice()?.stop(); this.currentLine = null; }
  }
  private longScenes: string[] = [];
  skipLine(): void {
    if (this.currentLine?.scene) {
      const next = this.dialogue[0];
      if (next?.scene === this.currentLine.scene && next.start > 0) this.voice()?.play(next.scene, next.start, next.at);
      else this.voice()?.stop();
    }
    this.currentLine = null;
  }
  clearDialogue(clearNotice = false): void {
    this.dialogueRevision++;
    this.voice()?.stop(); this.dialogue = []; this.currentLine = null; this.lastTestimonyTurn = undefined;
    this.testimonyLive = false; this.log = []; this.bannerTime = 0;
    this.refs['mission-banner'].hidden = true; this.refs.subtitle.hidden = true;
    if (clearNotice) { this.toastTime = 0; this.refs.notification.hidden = true; this.streetText = undefined; }
  }
  private streetText?: string;
  private streetSpeaker = 'PEDESTRIAN';
  private lastTestimonyTurn?: StreetJobTurn;
  private testimonyLive = false;
  streetCaption(text?: string, speaker = 'PEDESTRIAN'): void {
    this.streetText = text;
    this.streetSpeaker = speaker;
    if (this.screen === 'game' && !this.currentLine && !this.testimonyLive) this.showStreetCaption();
  }
  private showStreetCaption(): void {
    this.refs.subtitle.hidden = !this.streetText;
    if (!this.streetText) return;
    this.refs['subtitle-speaker'].textContent = this.streetSpeaker;
    this.refs['subtitle-text'].textContent = this.streetText;
    this.refs['subtitle-progress'].style.transform = 'scaleX(0)';
  }
  private updateDialogue(dt: number, broadcast: ReturnType<typeof nightBroadcast>): void {
    if (this.screen !== 'game') return;
    const restoreCaption = this.testimonyLive;
    this.testimonyLive = !!broadcast?.live;
    if (!broadcast) this.lastTestimonyTurn = undefined;
    if (!this.currentLine && this.dialogue.length) {
      this.currentLine = this.dialogue.shift()!; this.dialogueTime = 0;
      const { scene, start } = this.currentLine;
      if (scene && (start === 0 || this.voice()?.scene !== scene)) this.voice()?.play(scene, start, this.currentLine.at);
      this.refs['subtitle-speaker'].textContent = this.currentLine.line.speaker; this.refs['subtitle-text'].textContent = this.currentLine.line.text;
    } else if (this.currentLine && restoreCaption && !this.testimonyLive) {
      this.refs['subtitle-speaker'].textContent = this.currentLine.line.speaker; this.refs['subtitle-text'].textContent = this.currentLine.line.text;
    }
    if (this.currentLine) this.refs.subtitle.hidden = false;
    else this.showStreetCaption();
    if (this.currentLine) {
      const { scene, start } = this.currentLine;
      const player = this.voice();
      const clock = scene && player?.scene === scene ? player.time : undefined;
      this.dialogueTime = clock === undefined ? this.dialogueTime + dt : clock - start;
      this.refs['subtitle-progress'].style.transform = `scaleX(${Math.max(0, 1 - this.dialogueTime / this.currentLine.duration)})`;
      if (this.dialogueTime >= this.currentLine.duration) {
        if (scene && (this.dialogue[0]?.scene !== scene || this.dialogue[0].start === 0)) player?.stop();
        this.currentLine = null;
      }
    }
    if (broadcast?.live) {
      const turn = STREET_TESTIMONY_TURNS.find(turn => broadcast.time >= turn.start && broadcast.time < turn.end);
      if (turn) {
        this.refs['subtitle-speaker'].textContent = turn.speaker;
        this.refs['subtitle-text'].textContent = turn.text;
        this.refs['subtitle-progress'].style.transform = 'scaleX(' + (turn.end-broadcast.time)/(turn.end-turn.start) + ')';
        this.refs.subtitle.hidden = false;
        if (this.lastTestimonyTurn !== turn) {
          this.log.push({speaker:turn.speaker,text:turn.text});
          if (this.log.length > 60) this.log.shift();
          this.lastTestimonyTurn = turn;
        }
      }
    }
  }
  get yardVisitorSpeaking(): boolean {
    const isVisitor = (cue: Caption) => cue.scene === 'm01_stranger' && cue.line.speaker === 'STRANGER';
    return !!(this.currentLine && isVisitor(this.currentLine)) || this.dialogue.some(isVisitor);
  }
  get workerRecoveryPlaying(): boolean {
    return this.currentLine?.scene === 'm03_worker_downed' || this.dialogue[0]?.scene === 'm03_worker_downed';
  }
  get boothRecordingPlaying(): boolean {
    const isTape = (caption: Caption) => caption.scene === 'av_statement' || caption.scene === 'av_playback';
    return !!(this.currentLine && isTape(this.currentLine)) || this.dialogue.some(isTape);
  }
  endingDepartureLine(state:GameState):string|null {
    const beat=state.regional?.finale?.beat;
    const cue=beat==='cGangway'?'end_clerk':beat==='bLeave'?'end_reva':beat==='aCounsel'?'av_playback':null;
    if(!cue||!(this.currentLine?.scene===cue||this.dialogue.some(line=>line.scene===cue)))return null;
    return beat==='cGangway'?'The clerk is clearing the gangway':beat==='bLeave'?'Reva is still on the line':'Mara’s statement is on air';
  }
  /** Clears and replacements advance this token; ordinary playback and manual skips do not. */
  get dialogueInterruptionRevision(): number { return this.dialogueRevision; }
  get dialogueBusy(): boolean {
    const freightBanner = this.bannerTime > 0 && this.refs['mission-banner'].dataset.mission === 'M11';
    return this.testimonyLive || !!this.currentLine || this.dialogue.length > 0 || freightBanner;
  }
  get crownRadioSpeaking(): boolean {
    return this.currentLine?.scene === 'm11_radio' || this.dialogue.some(line => line.scene === 'm11_radio');
  }
  private updateControlPrompts(gamepad: boolean, inVehicle: boolean, inHelicopter = false, inWatercraft = false, swimming = false): void {
    const mode = `${gamepad}:${inVehicle}:${inHelicopter}:${inWatercraft}:${swimming}`;
    if (this.promptMode === mode) return;
    this.promptMode = mode;
    const keys = (id: string, labels: string[]) => this.refs[id].replaceChildren(...labels.map(label => {
      const kbd = document.createElement('kbd'); kbd.textContent = label; return kbd;
    }));
    const binding = (action: keyof Bindings) => keyLabel(this.settings.bindings[action]);
    keys('hint-drive-keys', gamepad ? inVehicle ? ['RT', 'LT'] : ['LS'] : [binding('accelerate'), binding('reverse')]);
    keys('hint-steer-keys', gamepad ? ['LS'] : [binding('left'), binding('right')]);
    this.refs['hint-drive-label'].textContent = inHelicopter ? 'FORWARD / BACK' : inWatercraft ? 'THROTTLE / REVERSE' : inVehicle ? 'ACCELERATE / BRAKE' : swimming ? 'SWIM' : gamepad ? 'MOVE' : 'MOVE UP / DOWN';
    this.refs['hint-steer-label'].textContent = inHelicopter ? 'TURN' : inWatercraft ? 'HELM' : inVehicle ? 'STEER' : swimming ? 'SWIM LEFT / RIGHT' : 'MOVE LEFT / RIGHT';
    this.refs['hint-steer-keys'].parentElement!.hidden = gamepad && !inVehicle;
    this.refs['hint-action-key'].textContent = gamepad ? 'A' : binding(inVehicle ? 'handbrake' : 'sprint');
    this.refs['hint-action-label'].textContent = inHelicopter ? 'CLIMB' : inWatercraft ? 'WATER BRAKE' : inVehicle ? 'HANDBRAKE' : swimming ? 'FAST SWIM' : 'SPRINT';
    this.refs['flight-control-hint'].hidden = !inHelicopter;
    this.refs['hint-descend-key'].textContent = gamepad ? 'B' : binding('sneak');
    this.refs['hint-hover-key'].textContent = gamepad ? 'L3' : binding('sprint');
    this.refs['touch-flight-actions'].hidden = !inHelicopter;
    const brakeButton = this.root.querySelector<HTMLElement>('[data-drive="brake"]')!;
    setSign(this.refs['touch-brake-sign'], inHelicopter ? 'air-hover' : inWatercraft ? 'anchor' : inVehicle ? 'field-brake' : swimming ? 'swim-fast' : 'foot-sprint');
    this.refs['touch-brake-label'].textContent = inHelicopter ? 'HOVER' : inWatercraft ? 'BRAKE' : inVehicle ? 'H.BRAKE' : swimming ? 'SWIM+' : 'SPRINT';
    brakeButton.setAttribute('aria-label', inHelicopter ? 'Hold to brake into a hover' : inWatercraft ? 'Hold the water brake' : inVehicle ? 'Hold handbrake' : swimming ? 'Hold to swim faster' : 'Hold to sprint');
  }

  update(state: GameState, dt: number, project: (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean }, gamepad: boolean, climate: ClimateFrame, broadcast?: ReturnType<typeof nightBroadcast>, mousePointer?: PointerPosition | null): void {
    this.pager.hud(state);
    const fridayLift=drivingFridayLift(state),forkControls=!!state.yard||fridayLift;
    if (this.lastState !== state || this.refs['yard-controls'].hidden === forkControls) {
      this.refs['yard-controls'].hidden = !forkControls;
      this.refs['yard-partner'].hidden = true;
      this.refs['recover-label'].textContent = state.yard ? state.retaliation ? 'Return to dock threshold' : 'Restart yard rehearsal' : 'Restore checkpoint';
      (this.refs.minimap as HTMLCanvasElement).setAttribute('aria-label', state.yard ? 'Crown yard, both vehicles and the two marked routes' : 'Street map, player position and destination');
      this.locker.waypoint = undefined;
      this.storeWaypoint = undefined;
      this.workshopWaypoint = false;
      this.classifiedsWaypoint = false;
      this.helipadWaypoint = undefined;
      this.routeOrigin = this.routeDestination = null;
      this.cachedRoute = [];
      this.mapFrame = 1;
    }
    this.lastState = state; this.updateDialogue(dt,broadcast);
    // Symbols painted before their artwork arrived are placeholders. Paint the still again once it has.
    if (this.screen === 'pause' && this.pauseMapArt !== signArtEpoch()) this.drawPauseMap();
    this.atlas.update(state, dt, this.screen === 'map');
    if (this.screen === 'weapon-store') this.weaponStore.render(state);
    if (this.screen === 'clothing') this.clothing.render(state);
    if (this.screen === 'workshop') this.workshop.render(state);
    if (this.screen === 'classifieds') this.classifieds.render(state);
    if (this.screen === 'venues') this.venues.directory(state);
    if (this.screen === 'restaurant') this.restaurants.update(state);
    if (this.screen === 'lottery') this.lottery.render(state);
    this.restaurants.updateHud(state, this.screen === 'game');
    if (this.screen === 'pool') this.pool.updatePanel(state);
    this.pool.updateHud(state, this.screen === 'game', this.viewport.clientWidth < this.viewport.clientHeight * .92);
    this.rare.update(state,this.screen);
    this.partner.update(state, this.refs['arsenal-menu'].hidden ? this.screen : 'armory', gamepad ? 'Y' : keyLabel(this.settings.bindings.interact), gamepad ? 'X' : keyLabel(this.settings.bindings.command), gamepad);
    this.rivals.update(state, this.refs['arsenal-menu'].hidden ? this.screen : 'armory');
    this.openFile.update(state, this.refs['arsenal-menu'].hidden ? this.screen : 'armory');
    this.rampage.update(state, this.screen, gamepad ? 'Y' : keyLabel(this.settings.bindings.interact), this.refs['arsenal-menu'].hidden);
    this.racing.update(state, this.screen, gamepad ? 'Y' : keyLabel(this.settings.bindings.interact), this.refs['arsenal-menu'].hidden && !this.refs.hud.classList.contains('has-rampage-view'));
    this.industrial.update(state, this.screen, this.settings.bindings, gamepad, this.refs['arsenal-menu'].hidden);
    this.slack.update(state, this.screen === 'game');
    this.rail.update(state, this.screen, gamepad ? 'Y' : keyLabel(this.settings.bindings.interact), this.refs['arsenal-menu'].hidden);
    this.containment.update(state, this.screen === 'game' && this.refs['arsenal-menu'].hidden);
    this.policeIdentification.update(state, this.screen === 'game' && this.refs['arsenal-menu'].hidden);
    this.policeHunt.update(state, this.screen === 'game' && this.refs['arsenal-menu'].hidden);
    this.emergency.update(state, this.screen === 'game' && this.refs['arsenal-menu'].hidden);
    this.trafficLaw.update(state, this.screen === 'game' && this.refs['arsenal-menu'].hidden,
      gamepad ? 'Y' : keyLabel(this.settings.bindings.interact), gamepad ? 'X' : keyLabel(this.settings.bindings.command));
    if (this.bannerTime > 0 && this.screen === 'game') {
      this.bannerTime -= dt; if (this.bannerTime <= 0) this.refs['mission-banner'].hidden = true;
    }
    if (this.toastTime > 0 && this.screen === 'game') {
      const quietRoom = state.regional?.act && insideActRoom(state.player) && this.refs['notification-label'].textContent === 'DISTRICT DISCOVERED';
      this.toastTime = quietRoom ? 0 : this.toastTime - dt;
      if (this.toastTime <= 0) this.refs.notification.hidden = true;
    }
    if (this.screen === 'title') return;
    const position = state.lottery.vacation.trip ?? activePosition(state), vehicle = state.vehicles.find(v => v.id === state.player.vehicleId);
    const kianOnFoot = activeProtagonist(state) === 'kian';
    this.refs['map-lead'].textContent = kianOnFoot ? 'KIAN' : 'MARA';
    const flight = vehicle?.flight;
    const marine = isWatercraft(vehicle), swimming = !vehicle && !!state.player.swimming;
    const onWater = marine || swimming;
    this.updateControlPrompts(gamepad, !!vehicle, !!flight, marine, swimming);
    this.refs['vehicle-cluster'].classList.toggle('in-helicopter', !!flight);
    this.refs['vehicle-cluster'].classList.toggle('in-watercraft', marine);
    this.refs['vehicle-cluster'].classList.toggle('swimming', swimming);
    this.refs.hud.classList.toggle('flying', !!flight);
    updateEncounter(this.refs, state, this.settings.bindings, gamepad, project, mousePointer);
    updateCoverUI(this.refs, state, this.screen === 'game' && this.refs['arsenal-menu'].hidden,
      this.settings.bindings, gamepad, project);
    if (swimming) {
      this.refs['foot-controls'].hidden = true;
      this.refs['touch-foot-actions'].hidden = true;
      this.refs['aim-reticle'].hidden = true;
    }
    updateCrimeUI(this.refs, state, this.screen === 'game' && !state.rare.active && this.refs['arsenal-menu'].hidden, this.screen === 'map');
    const objective = objectiveFor(state, WORLD);
    const night = nightView(state);
    const pin = this.locker.waypoint;
    if (pin) {
      const offer = siteOffer(state, pin), ammo = supplyAmmo(pin);
      if (!offer || offer === 'ammo' && state.arsenal.reserve[ammo] >= AMMO[ammo].cap) this.locker.waypoint = undefined;
    }
    if (this.storeWaypoint && ('county' in this.storeWaypoint && this.storeWaypoint.county && !countyOpen(state) || storeRouteReason(state))) this.storeWaypoint = undefined;
    if (this.helipadWaypoint && storeRouteReason(state)) this.routeToHelipad();
    if (this.workshopWaypoint && (storeRouteReason(state) || this.storeWaypoint || this.locker.waypoint || this.helipadWaypoint
      || state.venueWaypoint || state.trackHome || state.city.trackedContractId || state.businesses.trackedId || state.rail?.waypoint)) this.workshopWaypoint = false;
    const workshopWaypoint = this.workshopWaypoint ? vehicle ? WORKSHOP_LOCATION.bay : WORKSHOP_LOCATION.counter : undefined;
    const circled = this.classifiedsWaypoint ? classifiedRoute(state) : null;
    if (this.classifiedsWaypoint && (!circled || storeRouteReason(state) || this.storeWaypoint || this.locker.waypoint || this.helipadWaypoint || workshopWaypoint
      || state.venueWaypoint || state.trackHome || state.city.trackedContractId || state.businesses.trackedId || state.rail?.waypoint)) this.classifiedsWaypoint = false;
    const classifiedsWaypoint = this.classifiedsWaypoint && circled ? circled : undefined;
    const waypoint = (state.rampage.active || state.industrial.active || state.racing.active) ? undefined : this.locker.waypoint;
    const storeWaypoint = (state.rampage.active || state.industrial.active || state.racing.active) ? undefined : this.storeWaypoint;
    if (storeWaypoint || waypoint || (!flight || flight.grounded && flight.altitude <= .15) && this.helipadWaypoint &&
      Math.hypot(position.x - this.helipadWaypoint.x, position.z - this.helipadWaypoint.z) < this.helipadWaypoint.radius + 1) this.helipadWaypoint = undefined;
    const helipadWaypoint = (state.rampage.active || state.industrial.active || state.racing.active) ? undefined : this.helipadWaypoint;
    const atlasPlan = this.atlas.navigationPlan(state), atlasWaypoint = atlasPlan ? this.atlas.routeSelection : null;
    const pagerTarget = this.pager.target(state);
    const target = atlasPlan?.target ?? workshopWaypoint ?? classifiedsWaypoint?.target ?? storeWaypoint?.position ?? waypoint ?? pagerTarget ?? (helipadWaypoint ? vehicle && !flight ? helipadWaypoint.approach : helipadWaypoint : objective.target);
    // A swimmer needs the nearest ladder; a vessel needs a landing near its land destination.
    // Keep the chart, distance, destination label and world marker on that same water endpoint.
    const waterLanding = atlasPlan ? undefined : swimming ? nearestMarina(position)
      : marine && (!target || !marineWaterAt(target)) ? nearestMarina(target ?? position) : undefined;
    const navigationTarget = waterLanding?.berth ?? target;
    const showingObjective = navigationTarget === objective.target;
    const partnerDestination = showingObjective ? objective.partner : undefined;
    const destinationSign = showingObjective && objective.chapter ? encounterSign(objective.chapter)
      : partnerDestination === 'rescue' ? 'ride-rescue' : partnerDestination === 'meet' ? 'ride-meet' : partnerDestination ? 'ride-crew' : 'diamond';
    setSign(this.refs['objective-destination-mark'], destinationSign);
    this.refs['map-clear-helipad'].hidden = !helipadWaypoint;
    this.refs['map-clear-supply'].hidden = !waypoint;
    if (waypoint) this.refs['map-clear-supply'].textContent = 'Clear route to ' + waypoint.place;
    this.refs['map-clear-store'].hidden = !storeWaypoint;
    if (storeWaypoint) this.refs['map-clear-store'].textContent = 'Clear route to ' + storeWaypoint.name;
    this.refs['map-clear-venue'].hidden = !state.venueWaypoint;
    this.refs['map-clear-workshop'].hidden = !workshopWaypoint;
    this.refs['map-clear-classifieds'].hidden = !classifiedsWaypoint;
    const interactionKey = gamepad ? 'Y' : keyLabel(this.settings.bindings.interact);
    const inside = state.safehouse.inside;
    const venue = venueById(state.venue?.venueId);
    this.venues.update(state, this.screen === 'game', interactionKey);
    updateHoldupUI(this.refs, state, this.screen === 'game' && this.refs['arsenal-menu'].hidden, gamepad ? 'X' : keyLabel(this.settings.bindings.command));
    this.refs.hud.classList.toggle('at-home', !!inside);
    this.refs.hud.classList.toggle('in-venue', !!venue);
    const holiday = state.lottery.vacation.trip;
    this.refs.hud.classList.toggle('on-vacation', !!holiday);
    this.refs['map-screen'].classList.toggle('on-vacation', !!holiday);
    const island = isFarShore(state.regional?.finale);
    this.refs['map-title'].textContent = holiday ? 'Saltwind Cay' : island ? 'Far Shore atlas' : 'Harbor & street atlas';
    this.refs['vacation-hud'].hidden = !holiday || this.screen !== 'game';
    this.refs['vacation-postcard-count'].textContent = `${state.lottery.vacation.postcards.length} / 3 postcards collected`;
    const mapScale = this.refs['map-screen'].querySelector<HTMLElement>('.map-scale');
    if (mapScale) mapScale.textContent = holiday ? 'SALTWIND CAY / VISITOR GUIDE' : 'VESPER BAY / CITY, QUAYS & OPEN WATER';
    this.refs.hud.classList.toggle('december-walk', isDecember(state.regional?.finale));
    const ruralBank = !inside && !venue && position.x >= EAST_BANK;
    const region=regionAt(position), crossing=region?undefined:crossingAt(position);
    this.refs['region-name'].textContent = holiday ? 'THE OUTER ISLANDS' : island?'FAR SHORE':(region?.name ?? (crossing ? regionById(crossing.region).name : ruralBank ? 'Bellwether County' : 'Vesper Bay')).toUpperCase();
    const district = holiday ? 'SALTWIND CAY' : onWater ? marinePlace(position).toUpperCase() : venue ? venue.name.toUpperCase() : region ? districtIn(region,position).name.toUpperCase() : crossing ? crossing.name.toUpperCase() : inside ? (inside.room === 'flat' ? 'FLAT 4' : 'PRIVATE GARAGE') : (position.x > COUNTY_EDGE ? countyPlace(position) : districtAt(position.x, position.z)?.name ?? 'Vesper Bay').toUpperCase();
    this.refs.district.textContent = island?'CROSSING HOUSE':state.regional?.storm?knownStormPlace(position)??district:district; this.refs['map-district'].textContent = island?'FERRY QUARTER':district;
    const forecast = holiday ? 'Sea breeze · No appointments' : seasonNames[climate.season] + ' · ' + weatherNames[climate.weather];
    if (this.refs.forecast.textContent !== forecast) this.refs.forecast.textContent = forecast;
    const morning=regionalMorning(state.regional)&&!state.city.freeRoam;
    this.refs['world-clock'].textContent=morning?'MORNING':worldClock(state.time).label;
    this.refs['shift-date'].textContent = isDecember(state.regional?.finale)?'DEC 12, 1998':memoryBeat(state.highWater?.beat)?'OCTOBER 1989':state.regional?.storm?'OCT 31, 1998':state.regional?.act&&!state.city.freeRoam?(chapterNumber(state.regional)<=27?'OCT 28, 1998':chapterNumber(state.regional)<=29?'OCT 29, 1998':'OCT 30, 1998'):seasonMonths[climate.season];
    this.refs.cash.textContent = money(state.player.cash);
    this.refs['objective-title'].textContent = objective.title; this.refs['objective-detail'].textContent = objective.detail.replace(/(\bpress\s+)E\b/gi, `$1${interactionKey}`);
    this.refs['objective-destination'].textContent = atlasWaypoint ? atlasWaypoint.name.toUpperCase() : waterLanding ? `${swimming ? 'LADDER' : 'LANDING'} · ${waterLanding.name.toUpperCase()}`
      : workshopWaypoint ? 'BELL AUTO · PERSONAL GARAGE'
      : classifiedsWaypoint ? classifiedsWaypoint.label
      : storeWaypoint ? (clothingStore(storeWaypoint.id) ? 'CLOTHING · ' : 'BRASS & IRON · ') + storeWaypoint.name.toUpperCase()
      : waypoint ? 'SUPPLY · ' + waypoint.place.toUpperCase() : pagerTarget ? 'PAGER · ' + pagerTarget.label.toUpperCase() : helipadWaypoint ? helipadWaypoint.shortName : objective.label;
    const stageIndex = PROLOGUE_STAGES.indexOf(state.mission.stage);
    const sirenActive = state.campaign.m03Complete && state.campaign.testGate < TEST_DONE;
    // Marr's seizure and chase outrank a dispatch run already in hand; his page alone does not.
    const courtesy = state.campaign.courtesy, courtesyLive = courtesy === 'seized' || courtesy === 'escape';
    const courtesyActive = state.campaign.stage === 'complete' && !sirenActive && courtesy !== 'locked' && (courtesy !== 'done' || courtesyDebrief(state));
    const campaignActive = state.mission.completed && (courtesyLive || !state.sideJob.active && (state.campaign.stage !== 'complete' || sirenActive || courtesyActive));
    const nextMission = courtesyActive || courtesyLive ? 'M05 / COURTESY CALL' : state.campaign.m03Complete ? 'M04 / SIREN TEST' : state.campaign.m02Complete ? 'M03 / EVERYBODY EATS' : state.campaign.m01Complete ? 'M02 / HARBOR RATE' : 'M01 / OUTSTANDING BALANCE';
    const localLead = state.campaign.stage.endsWith('_offer') || courtesyActive && courtesy === 'paged' && !courtesyTalking(state);
    this.refs['objective-id'].textContent = !state.mission.completed ? state.mission.stage === 'offer' ? 'BREAKWATER / HARBOR MASTER' : 'THE WRONG CAR' : courtesyLive ? nextMission : state.sideJob.active ? dispatchOffice(state.regional).name.toUpperCase()+(state.campaign.freightUnlocked?' / FREIGHT':' / RECOVERY') : campaignActive ? nextMission : 'VESPER BAY / AFTER HOURS';
    this.refs['objective-count'].textContent = !state.mission.completed ? stageIndex === 0 ? 'OFF DUTY' : `0${stageIndex} / 06` : campaignActive ? localLead ? 'LOCAL LEAD' : `${Math.round(objective.progress * 100)}%` : 'FREE ROAM';
    const cityActive = state.city.active, cityJob = cityContract(cityActive?.contractId);
    this.refs['objective-count'].classList.toggle('stroke-ready', !!state.night.active && night?.pressure?.startsWith('READY') === true);
    if (night && state.night.active) {
      this.refs['objective-id'].textContent = 'NIGHT WORK / ' + night.title.toUpperCase();
      this.refs['objective-count'].textContent = night.pressure ?? 'IN PROGRESS';
      const pressure = night.pressure ?? '';
      const coldTime = /^(\d+)s · Cold stock$/.exec(pressure);
      this.refs['objective-count'].classList.toggle('urgent', pressure.startsWith('Off air') || !!coldTime && Number(coldTime[1]) < 15);
    } else if (cityActive && cityJob) {
      const seconds = Math.max(0, Math.ceil(cityJob.timeLimit - cityActive.elapsed));
      this.refs['objective-id'].textContent = `CITY DISPATCH / ${cityJob.kind.toUpperCase()}`;
      this.refs['objective-count'].textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} LEFT`;
      this.refs['objective-count'].classList.toggle('urgent', seconds < 30);
    } else if (state.city.freeRoam) {
      this.refs['objective-id'].textContent = `VESPER BAY / ${worldClock(state.time).night ? 'AFTER HOURS' : 'OPEN CITY'}`;
      this.refs['objective-count'].textContent = `${state.city.discovered.length} / 06 DISTRICTS`;
      this.refs['objective-count'].classList.remove('urgent');
    } else this.refs['objective-count'].classList.remove('urgent');
    const nextStory=storyJob(state.story.stage);
    const showingStory=!!nextStory && storyVisible(state) && !objective.industrial && !state.rare.active && objective.crime === undefined && !objective.county && !state.trackHome && !state.city.trackedContractId;
    if (objective.crime !== undefined) {
      this.refs['objective-id'].textContent = 'ON THE STREET';
      this.refs['objective-count'].textContent = objective.label;
      this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    } else if (objective.partner) {
      this.refs['objective-id'].textContent = 'RIDE TOGETHER';
      if (objective.partner === 'rescue') this.refs['objective-detail'].textContent = objective.detail.replace('USE', this.partner.interactionLabel);
      this.refs['objective-count'].textContent = objective.partner === 'rescue' ? 'HELP UP' : objective.partner === 'meet' ? 'MEET UP' : 'REGROUP';
      this.refs['objective-count'].classList.toggle('urgent', objective.partner === 'rescue');
      this.refs['objective-count'].classList.remove('stroke-ready');
    } else if (nextStory && showingStory) {
      this.refs['objective-id'].textContent = nextStory.toUpperCase()+' / '+PEOPLE_JOBS[nextStory].title.toUpperCase();
      this.refs['objective-count'].textContent = state.story.stage.endsWith('_offer')?'STORY LEAD':Math.round(objective.progress*100)+'%';
    } else if (objective.mission && objective.mission!=='M11') {
      this.refs['objective-id'].textContent=objective.mission+' / '+({...HIGH_WATER,...REGIONAL_TITLES,...ACT_V_TITLES,...STORM_TITLES,M36A:FERRY_OPTIONS.books.title,M36B:FERRY_OPTIONS.city.title,M36C:FERRY_OPTIONS.dawn.title,E01:'The City After'})[objective.mission].toUpperCase();
      this.refs['objective-count'].textContent=activeProtagonist(state)==='kian'?'KIAN':'MARA';
    } else if (objective.mission === 'M11') {
      this.refs['objective-id'].textContent = 'M11 / RETALIATION RATE';
      this.refs['objective-count'].textContent = activeProtagonist(state) === 'kian' ? 'KIAN' : 'MARA';
    } else if (objective.county) {
      this.refs['objective-id'].textContent = objective.county === 'work' ? 'BELLWETHER COUNTY / WORK SLIP' : objective.county === 'waybill' ? 'LATCHFORD CO-OP / SHORT WEIGHT' : objective.county === 'survey' ? 'LATCHFORD GRANGE / THE OLD LINE' : 'BELLWETHER COUNTY / COUNTY 8';
      this.refs['objective-count'].textContent = objective.county === 'coach' ? 'PASSENGER' : objective.county === 'pass' ? 'COUNTY PASS' : Math.round(objective.progress*100)+'%';
    } else if (homeObjective(state)?.label === objective.label) {
      this.refs['objective-id'].textContent = inside ? 'WEST TENEMENTS' : 'TESS BELL / FLAT 4';
      this.refs['objective-count'].textContent = inside || state.safehouse.stage === 'home' ? 'SAFEHOUSE' : 'PERSONAL';
    }
    if(objective.friday){
      this.refs['objective-id'].textContent='ACT I / FRIDAY LIST';
      this.refs['objective-count'].textContent='KIAN · FREIGHT';
    }
    this.rare.updateHud(this.refs,state);
    this.businesses.updateHud(state, objective);
    if (objective.industrial) {
      this.refs['objective-id'].textContent = 'INDUSTRIAL WORK / DEADWEIGHT';
      this.refs['objective-count'].textContent = state.industrial.active ? `${Math.round(objective.progress * 100)}%` : 'WORK ROUTE';
      this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    }
    if (venueObjective(state, WORLD)) {
      this.refs['objective-id'].textContent = 'OPEN DOORS / VESPER BAY';
      this.refs['objective-count'].textContent = venue ? 'INSIDE' : 'ON FOOT TO ENTER';
      this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    }
    if (helipadWaypoint) {
      const status = helipadStatus(helipadWaypoint, state.vehicles);
      this.refs['objective-id'].textContent = 'HELICOPTER ACCESS';
      this.refs['objective-title'].textContent = helipadWaypoint.name;
      this.refs['objective-detail'].textContent = flight ? 'Brake into a hover, descend gently and stop on the apron.'
        : vehicle ? 'Follow the road to the street entrance, then walk to the cabin.'
        : status === 'ready' ? `Walk up to the cabin and press ${interactionKey} to board.` : helipadWaypoint.description;
      this.refs['objective-count'].textContent = { ready: 'AIRCRAFT READY', occupied: 'IN USE', away: 'AWAY FROM PAD', unavailable: 'UNAVAILABLE' }[status];
      this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    }
    // A store or supply route that is the guided goal describes that stop, not the paused mission (#92).
    const routeStop = atlasPlan || workshopWaypoint || classifiedsWaypoint ? undefined
      : storeWaypoint ? { kind: clothingStore(storeWaypoint.id) ? 'CLOTHING STORE' : 'BRASS & IRON', name: storeWaypoint.name,
        detail: `Walk in and press ${interactionKey} to browse.` }
      : waypoint ? { kind: 'SUPPLY RUN', name: waypoint.place, detail: `Walk in and press ${interactionKey} to pick up supplies.` } : undefined;
    if (routeStop && !helipadWaypoint) {
      const paused = objective.title && navigationTarget !== objective.target ? ` Clear the route to resume: ${objective.title}.` : '';
      this.refs['objective-id'].textContent = 'ROUTE · ' + routeStop.kind;
      this.refs['objective-title'].textContent = routeStop.name;
      this.refs['objective-detail'].textContent = routeStop.detail + paused;
      this.refs['objective-count'].textContent = 'ON ROUTE';
      this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    }
    if (this.screen === 'businesses') this.businesses.render(state);
    this.refs['mission-progress'].style.width = `${helipadWaypoint || routeStop ? 0 : objective.progress * 100}%`;
    const speed = Math.round(Math.abs(vehicle?.speed ?? 0) * (marine ? 1.94384449 : 3.6));
    this.refs['speed-unit'].textContent = marine ? 'KNOTS' : 'KM/H';
    this.refs.speed.textContent = String(speed).padStart(2, '0');
    const shared = this.drivingFeedback;
    const driving = vehicle ? shared?.id === vehicle.id ? shared.sample : vehicleFeedback(vehicle) : undefined;
    this.refs.gear.textContent = flight ? flight.grounded ? 'PAD' : 'AIR' : driving?.gear ?? '—';
    this.refs['engine-rpm'].textContent = driving?.running ? `${(Math.round(driving.rpm / 100) / 10).toFixed(1)} × 1000 RPM` : 'ENGINE OFF';
    this.refs['engine-revs'].style.width = `${(driving?.revs ?? 0) * 100}%`;
    this.refs['engine-tach'].setAttribute('aria-valuenow', String(driving?.rpm ?? 0));
    this.refs['engine-tach'].setAttribute('aria-valuemax', String(driving?.redline ?? 6800));
    this.refs['flight-instruments'].hidden = !flight;
    this.refs['marine-instruments'].hidden = !marine;
    if (marine && vehicle) {
      const heading = (Math.round(vehicle.heading * 180 / Math.PI) % 360 + 360) % 360;
      const bearing = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8];
      const landing = nearestMarina(vehicle), gap = Math.hypot(vehicle.x - landing.berth.x, vehicle.z - landing.berth.z);
      this.refs['marine-heading'].textContent = `${bearing} · ${String(heading).padStart(3, '0')}°`;
      this.refs['marine-berth'].textContent = landing.name.toUpperCase();
      this.refs['marine-distance'].textContent = `${Math.round(gap)} M TO BERTH`;
      const burning = !!vehicle.damage?.burning, disabled = vehicle.health <= 0;
      this.refs['marine-phase'].textContent = burning ? 'ENGINE FIRE · ABANDON VESSEL' : disabled ? 'DISABLED · SWIM TO SAFETY'
        : vehicle.marine?.moored ? 'MOORED · THROTTLE TO CAST OFF'
        : gap < 32 && vehicle.speed > 2.2 ? 'NO WAKE · SLOW FOR THE BERTH'
        : gap < 9 ? `BERTH ALONGSIDE · ${interactionKey} TO DISEMBARK`
        : vehicle.speed < 1 ? 'IDLE · HOLD WATER BRAKE TO STOP' : 'UNDERWAY · WATCH CROSSING TRAFFIC';
      this.refs['marine-instruments'].dataset.tone = burning || disabled ? 'danger' : gap < 32 && vehicle.speed > 2.2 ? 'caution' : 'normal';
    }
    this.refs['swim-instruments'].hidden = !swimming;
    if (swimming) {
      const stamina = Math.round(Math.max(0, Math.min(1, state.player.swimStamina ?? 1)) * 100);
      const boardable = nearbyBoardableWatercraft(state, WORLD), ladder = swimmingLadder(state);
      this.refs['swim-stamina-value'].textContent = `${stamina}%`;
      this.refs['swim-stamina'].setAttribute('aria-valuenow', String(stamina));
      this.refs['swim-stamina-fill'].style.width = `${stamina}%`;
      this.refs['swim-help'].textContent = boardable
        ? `${interactionKey} · ${boardable.driver === 'traffic' || boardable.driver === 'police' ? 'Hijack' : 'Board'} ${boardable.name}.`
        : ladder ? `${interactionKey} · Climb the ladder at ${ladder.name}.`
        : stamina < 20 ? 'Stop moving to recover stamina. Follow the dashed route to a dock ladder.'
        : `The dashed route leads to the ${waterLanding!.name} ladder. ${interactionKey} boards slow vessels or climbs ladders.`;
      this.refs['swim-instruments'].dataset.tone = stamina < 10 ? 'danger' : stamina < 25 ? 'caution' : 'normal';
    }
    if (flight) {
      const clearance = Math.max(0, flight.clearance ?? flight.altitude - flight.supportHeight);
      const heading = (Math.round(vehicle!.heading * 180 / Math.PI) % 360 + 360) % 360;
      const bearing = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8];
      this.refs['flight-heading'].textContent = `${bearing} · ${String(heading).padStart(3, '0')}°`;
      this.refs['flight-altitude'].textContent = String(Math.max(0, Math.round(flight.altitude)));
      this.refs['flight-clearance'].textContent = clearance < 10 ? clearance.toFixed(1) : String(Math.round(clearance));
      this.refs['flight-vertical'].textContent = `${flight.verticalSpeed > .05 ? '+' : ''}${Math.abs(flight.verticalSpeed) < .05 ? '0.0' : flight.verticalSpeed.toFixed(1)}`;
      this.refs['flight-rotor'].textContent = String(Math.round(flight.rotor * 100));
      let phase: string, tone = 'normal';
      if (vehicle!.health <= 0) { phase = flight.grounded ? 'AIRFRAME DISABLED' : 'EMERGENCY DESCENT'; tone = 'danger'; }
      else if (flight.grounded) phase = flight.rotor < .75 ? 'ROTOR SPIN-UP · WAIT' : flight.altitude > .15 ? 'ROOFTOP · EXIT AT STREET LEVEL' : 'READY TO LIFT';
      else if (clearance < 6 && vehicle!.speed > 10) { phase = 'LOW CLEARANCE · CLIMB'; tone = 'caution'; }
      else if (flight.verticalSpeed < -3.5) { phase = 'FAST DESCENT · EASE OFF'; tone = 'caution'; }
      else if (flight.altitude >= FLIGHT_CEILING - 1) { phase = 'FLIGHT CEILING · LEVEL OFF'; tone = 'caution'; }
      else if (flight.stabilizing) phase = 'STABILIZING · HOVER BRAKE';
      else if (vehicle!.speed < 1.5 && Math.abs(flight.verticalSpeed) < .6) phase = 'HOVER HOLD';
      else phase =Math.abs(flight.verticalSpeed) < .6 ? 'ALTITUDE HOLD' : flight.verticalSpeed > 0 ? 'CLIMBING' : 'DESCENDING';
      this.refs['flight-phase'].textContent = phase;
      this.refs['flight-instruments'].dataset.tone = tone;
    }
    const animalThreat = !holiday && !vehicle && !inside && !venue && !state.yard ? state.animals.actors
      .filter(animal => animalWarningPhase(animal) && Math.hypot(animal.x - position.x, animal.z - position.z) < 24)
      .sort((a, b) => Number(animalWarningPhase(b) === 'strike') - Number(animalWarningPhase(a) === 'strike')
        || Math.hypot(a.x - position.x, a.z - position.z) - Math.hypot(b.x - position.x, b.z - position.z))[0] : undefined;
    const animalPhase = animalThreat && animalWarningPhase(animalThreat);
    const animalWarning = animalThreat ? `${animalThreat.rabid ? 'RABID ' : ''}${ANIMAL_SPECIES[animalThreat.speciesId].name.toUpperCase()} · ${
      animalPhase === 'strike' ? 'DODGE NOW' : animalPhase === 'warning' ? 'WARNING · BACK AWAY' : 'KEEP YOUR DISTANCE'}` : '';
    const injuryWarning = state.animalInjury.bleedRemaining > 0 ? 'BLEEDING · USE A MEDKIT'
      : state.animalInjury.limpRemaining > 0 ? 'LEG INJURY · MOVEMENT SLOWED' : '';
    const drivingSurface = region ? regionalDrivingSurface(region, position) : crossing ? 'paved' : ruralBank ? countySurface(position) : 'paved';
    const roadExposure = roadExposureAt(position.x, position.z, !!state.yard);
    const road = vehicle && !flight && !marine
      ? roadConditionsAt(climate, state.time, position.x, position.z, vehicle.speed, drivingSurface !== 'paved', roadExposure) : undefined;
    const weatherWarning = road && Math.abs(vehicle!.speed) > 2
      ? road.hydroplane > .16 ? 'AQUAPLANING · EASE OFF THROTTLE'
        : road.grip < .30 ? 'ICE & SNOW · BRAKE EARLY'
          : stormSeverity(climate) > .7 && road.wind > .18 ? 'STRONG CROSSWINDS · REDUCE SPEED' : '' : '';
    const warning = !vehicle ? swimming ? (state.player.swimStamina ?? 1) < .2 ? 'LOW STAMINA · TREAD WATER' : '' : animalWarning || injuryWarning : vehicle.damage?.burning ? flight ? 'ENGINE FIRE · LAND NOW' : marine ? 'ENGINE FIRE · ABANDON VESSEL' : 'ENGINE FIRE · GET OUT'
      : vehicle.health <= 0 ? 'VEHICLE DISABLED'
        : (vehicle.damage?.heat ?? 0) >= .65 ? 'ENGINE OVERHEATING'
          : vehicle.health < 25 ? 'ENGINE DAMAGE · REPAIR NEEDED' : driving?.condition.warning || injuryWarning || weatherWarning;
    this.refs['vehicle-warning'].hidden = !warning;
    const warningText = this.refs['vehicle-warning-text'];
    if (warningText.textContent !== warning) {
      warningText.textContent = warning;
      this.refs['vehicle-warning'].dataset.kind = warning && warning === animalWarning ? 'wildlife' : warning && warning === injuryWarning ? 'injury' : 'general';
    }
    this.refs['vehicle-cluster'].classList.toggle('vehicle-danger', !!vehicle?.damage?.burning || !!animalThreat || !!driving?.condition.blownMask);
    this.refs['vehicle-name'].textContent = vehicle?.name ?? (kianOnFoot ? 'KIAN' : 'MARA VENN');
    let roadCondition:string=conditions[climate.weather].road;
    const settledSnow = surfaceLevel(climate, state.time, 'snow'), settledWater = surfaceLevel(climate, state.time, 'wet');
    if (blizzardStrength(climate) > .35) roadCondition = 'WHITEOUT · PACKED SNOW';
    else if (settledSnow > .3) roadCondition = 'SNOW & ICE';
    else if (settledWater > .85) roadCondition = 'STANDING WATER';
    else if (settledWater > .35) roadCondition = 'WET ASPHALT';
    if(vehicle && (region || ruralBank || crossing)){
      const surface=drivingSurface, wet=settledWater>.35;
      if([COUNTY.publicScale,COUNTY.privateScale].some(p=>Math.hypot(p.x-position.x,p.z-position.z)<5.2))roadCondition='WEIGHBRIDGE DECK';
      else if(settledSnow<.35 && surface!=='paved')roadCondition=surface==='gravel'?(wet?'WET GRAVEL':'PACKED GRAVEL'):(wet?'SOFT GROUND':'FIELD TRACK');
    }
    if (road && roadExposure < .1) roadCondition = 'COVERED PAVEMENT';
    const condition = Math.round(vehicle?.health ?? state.player.health);
    this.refs['condition-label'].textContent = flight ? 'AIRFRAME CONDITION' : marine ? 'HULL CONDITION' : vehicle ? 'VEHICLE CONDITION' : 'HEALTH';
    this.refs['condition-value'].textContent = condition + '%'; this.refs['condition-bar'].style.width = condition + '%';
    this.refs['condition-bar'].classList.toggle('damaged', condition < 35);
    this.refs['vehicle-status'].textContent = marine ? vehicle?.marine?.temporary ? 'TEMPORARY USE · FLEET FULL' : vehicle?.marine?.moored ? 'LINES MADE FAST' : 'HARBOR NAVIGATION'
      : swimming ? state.player.sprinting ? 'FAST SWIM · USING STAMINA' : state.player.moving ? 'SWIMMING' : 'TREADING WATER'
      : flight ? flight.grounded ? flight.altitude > 1 ? 'EXIT AT GROUND LEVEL' : 'LANDED · EXIT WHEN STOPPED' : 'LAND GENTLY TO EXIT'
      : vehicle ? condition < 25 ? 'ENGINE DAMAGE'
      : vehicle.id === 'm02-freight' && !state.campaign.m02Complete ? state.campaign.partnerRescued ? 'LOU ABOARD' : state.campaign.m02Choice === 'partner' ? 'SEAT CLEARED FOR LOU' : 'FREIGHT / BONUS LOAD'
        : state.peds.some(ped => ped.role === 'worker' && ped.vehicleId === vehicle.id && ped.mode === 'riding') ? 'KIAN ABOARD' : roadCondition : state.foot.cover ? state.foot.cover.exposure > .12 ? 'COVER / EXPOSED' : 'IN COVER' : state.foot.sneaking ? 'MOVING QUIETLY' : state.foot.dodgeTimer > 0 ? 'DODGING' : state.player.sprinting ? 'ON FOOT / SPRINTING' : 'ON FOOT';
    const prompt = interactionPrompt(state, WORLD);
    const lines = state.partner?.lead ? PARTNER_PROMPTS[state.partner.lead] : undefined;
    const partnerCue = !lines ? undefined : prompt === lines.meet ? 'ride-meet' : prompt === lines.rescue ? 'ride-rescue' : undefined;
    this.refs['interaction-partner-mark'].hidden = !partnerCue;
    if (partnerCue) setSign(this.refs['interaction-partner-mark'], partnerCue);
    this.refs.interaction.hidden = !prompt || this.screen !== 'game'; this.refs['interaction-text'].textContent = prompt&&(state.regional?.finale&&finalePrompt(state)?this.endingDepartureLine(state)??prompt:prompt);
    this.refs['interaction-key'].textContent = partnerCue ? this.partner.interactionLabel : interactionKey;
    this.refs['driving-hint'].hidden = !flight && !onWater && state.time > 45 || !!this.currentLine;
    if (holiday) {
      this.refs['vehicle-status'].textContent = state.player.sprinting ? 'ISLAND / RUNNING' : 'ISLAND / ON FOOT';
      this.refs['objective-id'].textContent = 'SALTWIND ESCAPES / ON HOLIDAY';
      this.refs['objective-count'].textContent = 'RETURN FARE PAID';
      this.refs['objective-distance'].textContent = atlasPlan?.path.length ? `${Math.round(routeDistance(atlasPlan.path))} M` : '';
      this.refs['pause-district'].textContent = 'SALTWIND CAY';
      this.mapFrame += dt;
      if (this.mapFrame >= .12) {
        this.mapFrame = 0; drawMap(this.refs.minimap as HTMLCanvasElement, state, atlasPlan?.path ?? [], false);
        if (this.screen === 'map') this.atlas.draw(state, atlasPlan?.path ?? [], atlasWaypoint?.id);
      }
      this.atlas.updateGuidance(state, atlasPlan?.path ?? [], 'walk', atlasPlan?.target, atlasWaypoint?.name ?? '', this.screen === 'game' && !!atlasPlan, atlasPlan);
      return;
    }
    if(fridayLift&&state.friday){
      const f=state.friday,controls=this.refs['yard-controls'];controls.dataset.lead='friday';
      for(const id of ['yard-switch','yard-call','yard-crew','yard-again','yard-back'])this.refs[id].hidden=true;
      this.refs['yard-forks'].hidden=false;
      this.refs['yard-signal'].textContent=f.load.attached?'LOAD ON FORKS':vehicle&&pocketAlignment(vehicle,f.load).seated?'FORKS SEATED':'FORK POCKETS';
      this.refs['yard-signal'].classList.toggle('clear',f.load.attached);
      this.refs['yard-freight'].textContent='CRATE '+f.load.condition+'%';
      this.refs['yard-height'].textContent=(f.load.attached?'SKID '+Math.round(f.load.height*100):'FORKS '+Math.round(f.forks*100))+' CM · SILL '+Math.round(FRIDAY.sill*100)+' CM';
      (this.refs['yard-meter'] as HTMLMeterElement).value=f.forks;
      this.refs['yard-lift-keys'].textContent=gamepad?'Hold B + RT / LT':'Hold '+keyLabel(this.settings.bindings.command)+' + '+keyLabel(this.settings.bindings.accelerate)+' / '+keyLabel(this.settings.bindings.reverse);
    }
    if (state.yard) {
      const yard = state.yard;
      updateYardControls(this.refs, yard, this.settings.bindings, gamepad);
      const partner = yard.lead === 'mara' ? yard.lift : yard.truck;
      const at = project(partner.x, partner.z, 3.3), tag = this.refs['yard-partner'];
      tag.hidden = !at.visible || !!yard.outcome || this.screen !== 'game';
      tag.dataset.lead = partner === yard.truck ? 'mara' : 'kian';
      setSign(this.refs['yard-partner-mark'], partner === yard.truck ? 'yard-load' : 'fork-up');
      this.refs['yard-partner-label'].textContent = partner === yard.truck ? (partner.speed > .2 ? 'MARA · ROLLING' : 'MARA · HOLDING')
        : (yard.order ? 'KIAN · ON THE LIFT' : 'KIAN · READY');
      tag.style.transform = 'translate(' + at.x + 'px,' + (at.y - 4) + 'px) translate(-50%, -100%)';
      this.refs['district'].textContent = this.refs['map-district'].textContent = 'CROWN SERVICE YARD';
      this.refs['destination-marker'].hidden = true;
      this.refs['objective-distance'].textContent = target ? Math.round(Math.hypot(position.x - target.x, position.z - target.z)) + ' M' : '';
      this.mapFrame += dt;
      if (this.mapFrame >= .1) {
        this.mapFrame = 0; drawYardMap(this.refs.minimap as HTMLCanvasElement, yard);
      }
      this.atlas.updateGuidance(state, [], 'walk', undefined, '', false);
      return;
    }
    const journalKey = `${state.safehouse.stage}:${state.safehouse.inside?.room}:${state.safehouse.stowed.length}:${state.safehouse.garage?.id}:${state.trackHome}:${state.mission.stage}:${state.campaign.stage}:${state.campaign.testGate}:${state.campaign.carefulDelivery}:${state.sideJob.active}:${state.sideJob.completed}:${state.city.active?.contractId}:${state.city.active?.step}:${state.city.trackedContractId}:${state.city.found.length}:${state.city.discovered.length}:${state.city.totalEarned}:${state.city.lastResult}`;
    const recordKey = journalKey + '/' + (state.friday?.stage??'')+'/'+(state.friday?.payee??'')+'/'+!!state.friday?.iouPaid+'/'+(state.regional?.pendingStatement??'')+'/'+state.story.stage+'/'+state.story.fares+'/'+state.protagonists.active+'/' + (state.regional?.finale?.beat??state.regional?.storm?.beat??state.regional?.act?.beat??state.regional?.beat??'')+'/'+(state.regional?.storm?.heard??'')+'/'+(state.regional?.stormPrep?.active??'') + '/' + (state.regional?.memorial?.beat??'') + '/' + (night?.id ?? '') + '/' + (night?.phase ?? '') + '/' + Object.keys(state.night.completed).length + '/' + (objective.crime ?? '') + '/' + (objective.crime === undefined ? '' : objective.label) + '/rare/' + state.rare.revision + '/' + state.rare.active?.stage;
    if (this.stage !== recordKey) { this.stage = recordKey; this.updateJournal(state); }
    const phase = state.wanted.phase;
    const dispatchRemaining = Math.max(0, state.wanted.dispatchIn ?? 0);
    const responsePending = phase === 'alert' && dispatchRemaining > 0;
    const arrest = state.recoveryReason === 'arrested' || state.recoveryReason === 'taken';
    const contact = state.wanted.captureTimer > 0;
    const footPursuit = state.peds.find(actor => actor.pursuit?.carId && actor.health > 0 &&
      Math.hypot(actor.x - position.x, actor.z - position.z) < 42 &&
      (actor.pursuit.action === 'chase' || actor.mode === 'windup' || actor.pursuit.action === 'tackle'));
    const officerAiming = state.peds.some(actor => actor.pursuit?.action === 'aim' && actor.mode === 'windup');
    const airSupport = state.vehicles.some(car => car.role === 'police' && car.driver === 'police' && car.health > 0 && car.flight && !car.flight.retiring);
    const marineSupport = onWater && state.vehicles.some(car => car.driver === 'police' && car.siren && car.health > 0 && isWatercraft(car) && !car.marine?.retiring);
    const marineContact = contact && state.vehicles.some(car => car.id === state.wanted.arrestingOfficerId && isWatercraft(car));
    const groundAssignments = groundPoliceAssignments(state);
    const groundAgencies = new Set(groundAssignments.map(unit => unit.agency));
    const groundAgency = groundAgencies.has('military') ? 'MILITARY POLICE' : groundAgencies.has('swat') ? 'SWAT' :
      groundAgencies.has('county') && !groundAgencies.has('city') ? 'COUNTY SHERIFF' : 'PATROL';
    const deploying = groundAssignments.find(unit => unit.car?.policeCrew?.mode === 'deploying' &&
      unit.car.policeCrew.members.length > 1 && Math.hypot(unit.car.x - position.x, unit.car.z - position.z) < 70);
    this.refs.wanted.classList.toggle('active', phase !== 'clear');
    this.refs.wanted.classList.toggle('searching', phase === 'search' || phase === 'cooldown');
    this.refs['wanted-report-mark'].hidden = !responsePending || !!arrest || !!contact;
    this.refs['wanted-status'].textContent = arrest ? state.recoveryReason === 'taken' ? 'TAKEN' : 'BUSTED' :
      contact ? marineContact ? 'PATROL BOARDING' : 'OFFICER IN REACH' : responsePending ? 'REPORT RECEIVED' :
      ({ clear: 'NO ACTIVE PURSUIT', alert: marineSupport ? 'MARINE PATROL RESPONDING' : `${groundAgency} RESPONDING`, pursuit: marineSupport ? airSupport ? 'AIR & MARINE PURSUIT' : 'MARINE PURSUIT' : airSupport ? 'AIR & GROUND PURSUIT' : groundAgency !== 'PATROL' ? `${groundAgency} PURSUIT` : footPursuit ? 'FOOT PURSUIT' : 'ACTIVE PURSUIT', search: 'SEARCHING LAST SEEN AREA', cooldown: 'LOSING THE TAIL' })[phase];
    this.refs['wanted-detail'].textContent = arrest ? 'RETURNING TO CHECKPOINT' : contact ? marine ? 'POWER AWAY FROM THE PATROL' : swimming ? 'SWIM OUT OF REACH' : vehicle ? 'DRIVE TO BREAK AWAY' : 'MOVE OUT OF REACH' :
      officerAiming ? 'OFFICER AIMING · GET TO COVER' : phase === 'clear' ? 'KEEP THE NIGHT QUIET' :
      deploying ? `${deploying.agency === 'military' ? 'MP' : 'SWAT'} TEAM DEPLOYING · BREAK CONTACT` :
      phase === 'pursuit' ? airSupport ? 'AIR SUPPORT · BREAK VISUAL CONTACT' : 'BREAK THEIR LINE OF SIGHT' :
      responsePending ? `RESPONSE PENDING · ${Math.ceil(dispatchRemaining)} SEC` : phase === 'alert' ? 'BREAK SIGHTLINES BEFORE THEY ARRIVE' : `${Math.max(0, Math.ceil(state.wanted.timer))} SEC / STAY OUT OF SIGHT`;
    const duration = phase === 'search' ? state.wanted.searchDuration ?? responseProfile(state.wanted.tier).searchDuration
      : phase === 'cooldown' ? 2 : responsePending ? state.wanted.dispatchTotal ?? Math.max(dispatchRemaining, responseProfile(state.wanted.tier).dispatchDelay)
        : state.wanted.alertDuration ?? 3.25;
    const remaining = responsePending ? dispatchRemaining : state.wanted.timer;
    const progress = arrest ? 100 : contact ? Math.min(100, state.wanted.captureTimer / (marineContact ? MARINE_ARREST_HOLD : ARREST_HOLD) * 100) :
      phase === 'clear' ? 0 : phase === 'pursuit' ? 100 : Math.max(0, Math.min(100, remaining / Math.max(.01, duration) * 100));
    this.refs['wanted-progress'].style.width = `${progress}%`;
    this.refs['wanted-level'].setAttribute('aria-label', `Wanted level ${state.wanted.tier} of 5`);
    this.refs.wanted.querySelectorAll('.heat-blocks i').forEach((el, i) => el.classList.toggle('on', i < state.wanted.tier));
    const marker = this.refs['destination-marker'];
    const screenPoint = navigationTarget && !inside && !venue && (onWater || !state.rare.active) && this.screen === 'game' && this.refs['arsenal-menu'].hidden
      ? project(navigationTarget.x, navigationTarget.z, 1)
      : null;
    marker.hidden = !screenPoint?.visible;
    if (screenPoint?.visible) {
      marker.style.transform = `translate(${screenPoint.x}px, ${screenPoint.y}px) translate(-50%, -100%)`;
    }
    const footEncounter = (!!state.rampage.active || !!state.industrial.active || !!state.night.active || !!state.rare.active || objective.crime !== undefined) && !vehicle && !swimming && !waypoint && !storeWaypoint && !helipadWaypoint && !workshopWaypoint && !classifiedsWaypoint && !atlasWaypoint;
    if (footEncounter) this.refs['objective-distance'].textContent = target ? Math.round(Math.hypot(position.x-target.x,position.z-target.z)) + ' M' : '—';
    if (venue && this.screen === 'game') { this.atlas.updateGuidance(state, [], 'walk', undefined, '', false); return; }
    this.mapFrame += dt; this.routeAge += dt;
    if (this.mapFrame > .15) {
      this.mapFrame = 0;
      const destinationChanged = !!navigationTarget !== !!this.routeDestination || !!navigationTarget && !!this.routeDestination && Math.hypot(navigationTarget.x - this.routeDestination.x, navigationTarget.z - this.routeDestination.z) > 2;
      const routeMode = flight ? 'air' : onWater ? 'water' : vehicle ? 'road' : 'walk';
      if (destinationChanged || routeMode !== this.routeMode || this.routeAge > 1.25 || !this.routeOrigin || Math.hypot(position.x - this.routeOrigin.x, position.z - this.routeOrigin.z) > 7) {
        const regionWorld=playableWorld(state,WORLD);
        const dockApproach=state.retaliation?.stage==='cab'||state.retaliation?.stage==='clinic'||state.retaliation?.stage==='exchange';
        const world=state.regional || state.highWater || dockApproach ?rateCollisionWorld(state,regionWorld):regionWorld;
        const onCityStreets=(p:Vec2)=>p.x<=COUNTY_EDGE&&p.z>=WORLD.bounds.minZ&&p.z<=WORLD.bounds.maxZ;
        const localWalk=target && !vehicle && (onCityStreets(position)&&onCityStreets(target) || Math.hypot(position.x-target.x,position.z-target.z)<100);
        const bayRoute=!!target&&!waypoint&&!storeWaypoint&&!workshopWaypoint&&!classifiedsWaypoint&&!!state.friday&&['load','settle','practice'].includes(state.friday.stage);
        const deliveryRoute=target && !waypoint && !storeWaypoint && !workshopWaypoint && !classifiedsWaypoint ? clinicDeliveryRoute(state,position,target,world) ?? mercerDeliveryRoute(state,position,target,world) : undefined;
                this.cachedRoute = atlasPlan ? atlasPlan.path : onWater && navigationTarget ? findMarineRoute(position, navigationTarget, vehicle ? resolveVehicleModel(vehicle).spec.width / 2 + .25 : .6)
          : deliveryRoute ?? (flight && target ? [position,target] : bayRoute?[position,target!]:storeWaypoint ? findRetailStoreRoute(position, storeWaypoint, world, !!vehicle)
          : target ? localWalk ? findFootRoute(position,target,world) : vehicle && !waypoint && !storeWaypoint && !workshopWaypoint && !classifiedsWaypoint && (state.regional || state.highWater) ? missionCurbRoute(position,target,world) : findStreetRoute(position,target,world) : []);
        this.routeOrigin = { ...position }; this.routeDestination = navigationTarget ? { ...navigationTarget } : null;
        this.routeMode = routeMode; this.routeAge = 0;
      }
      const path = this.cachedRoute;
      if(!footEncounter){
        const nearby=target&&state.regional?.storm?Math.hypot(target.x-position.x,target.z-position.z):Infinity;
        const meters=nearby<=12?nearby:path.length?routeDistance(path) + (atlasPlan?.finalWalk ? routeDistance(atlasPlan.finalWalk) : 0):Infinity;
        this.refs['objective-distance'].textContent=Number.isFinite(meters)?Math.round(meters)+' M':'—';
      }
      if (!footEncounter && onWater && !atlasPlan) this.refs['objective-distance'].textContent = onWater && path.length
        ? `${Math.max(0, Math.round(routeDistance(path)))} M${waterLanding ? swimming ? ' TO LADDER' : ' TO BERTH' : ''}`
        : target && path.length ? Math.max(0, Math.round(routeDistance(path))) + ' M' : '—';
      const mapSelection = atlasWaypoint?.id ?? (workshopWaypoint ? 'personal-workshop' : waterLanding?.id ?? storeWaypoint?.id ?? helipadWaypoint?.id);
      drawMap(this.refs.minimap as HTMLCanvasElement, state, path, false, mapSelection);
      if (this.screen === 'map') {
        this.atlas.draw(state, path, mapSelection);
        this.updateStoreDirectory(state);
        this.updateHelipadDirectory(state);
      }
    }
    this.atlas.updateGuidance(state, this.cachedRoute, atlasPlan?.mode ?? this.routeMode, navigationTarget ?? undefined,
      atlasWaypoint?.name ?? waterLanding?.name ?? (workshopWaypoint ? 'Bell Auto' : storeWaypoint?.name ?? waypoint?.place ?? helipadWaypoint?.shortName ?? objective.label),
      this.screen === 'game' && this.refs['arsenal-menu'].hidden && !footEncounter, atlasPlan);
  }

  private buildCityBoard(): void {
    this.refs['city-service-list'].replaceChildren(...CITY_SERVICES.map(service => {
      const p = document.createElement('p'); p.textContent = `${service.kind === 'repair' ? 'R' : '+'} ${service.title} · $${service.price}`; return p;
    }));
  }
  private updateStoreDirectory(state: GameState): void {
    const position = activePosition(state), county = countyOpen(state);
    const reason = storeRouteReason(state);
    this.refs['map-clothing-route-note'].textContent = reason
      ?? 'Visit on foot to try on and buy. Your owned wardrobe is available at every clothing counter.';
    for (const store of CLOTHING_STORES) {
      const button = this.refs['clothing-route-' + store.id] as HTMLButtonElement;
      const selected = this.storeWaypoint?.id === store.id;
      button.disabled = !!reason;
      button.title = reason ?? store.address;
      button.setAttribute('aria-pressed', String(selected));
      this.refs['clothing-distance-' + store.id].textContent = selected ? 'Route selected · ' + store.address
        : Math.round(Math.hypot(position.x - store.position.x, position.z - store.position.z)) + ' m · Set route';
    }
    (this.refs['map-store-nearest'] as HTMLButtonElement).disabled = !!reason;
    this.refs['map-store-route-note'].hidden = false;
    this.refs['map-store-route-note'].textContent = reason
      ?? 'Visit a counter on foot. All branches share your inventory. Lose any police pursuit before trading.';
    for (const branch of WEAPON_STORES) {
      const button = this.refs['store-route-' + branch.id] as HTMLButtonElement;
      const available = !branch.county || county, selected = this.storeWaypoint?.id === branch.id;
      button.disabled = !available || !!reason;
      button.title = !available ? 'County pass required' : reason ?? '';
      button.setAttribute('aria-describedby', 'map-store-route-note');
      button.setAttribute('aria-pressed', String(selected));
      this.refs['store-distance-' + branch.id].textContent = !available ? 'County pass required' : selected ? 'Route selected'
        : Math.round(Math.hypot(position.x - branch.position.x, position.z - branch.position.z)) + ' m · Set route';
    }
    this.refs['map-store-count'].textContent = county ? '9 branches · city & county' : '6 city branches · 3 across the county bridge';
  }
  private updateCityBoard(state: GameState): void {
    const city = state.city, total = Object.values(city.completed).reduce((sum, n) => sum + n, 0);
    this.refs['city-progress'].textContent = `${city.discovered.length}/6 DISTRICTS · ${city.found.length}/${CITY_FINDS.length} FINDS · ${total} JOBS · $${city.totalEarned.toLocaleString('en-US')} EARNED`;
    this.refs['city-cancel'].hidden = !city.active;

  }

  private updateJournal(state: GameState): void {
    this.rivals.update(state, this.screen);
    this.openFile.update(state, this.screen);
    this.partner.update(state, this.screen, this.promptMode.startsWith('true:') ? 'Y' : keyLabel(this.settings.bindings.interact), this.promptMode.startsWith('true:') ? 'X' : keyLabel(this.settings.bindings.command), this.promptMode.startsWith('true:'));
    this.rare.update(state,this.screen);
    this.rampage.update(state, this.screen, this.promptMode.startsWith('true:') ? 'Y' : keyLabel(this.settings.bindings.interact), this.refs['arsenal-menu'].hidden);
    this.racing.update(state, this.screen, this.promptMode.startsWith('true:') ? 'Y' : keyLabel(this.settings.bindings.interact), this.refs['arsenal-menu'].hidden && !this.refs.hud.classList.contains('has-rampage-view'));
    this.industrial.update(state, this.screen, this.settings.bindings, this.promptMode.startsWith('true:'), this.refs['arsenal-menu'].hidden);
    if (this.screen === 'businesses') this.businesses.render(state);
    if (state.yard) {
      const objective = objectiveFor(state, WORLD);
      this.refs['pause-objective'].textContent = objective.title;
      this.refs['pause-detail'].textContent = objective.detail;
      this.refs['pause-district'].textContent = 'CROWN SERVICE YARD';
      this.refs['pause-art'].classList.remove('partner-shot');
      (this.refs['pause-art'] as HTMLImageElement).src = interfaceArt('display/breakwater.webp');
      return;
    }
    this.updateCityBoard(state);
    this.refs['map-home'].hidden = state.safehouse.stage === 'waiting';
    this.refs['home-record'].textContent = homeRecord(state);
    this.refs['home-route'].hidden = state.safehouse.stage !== 'home' || !!state.safehouse.inside || !betweenJobs(state);
    this.refs['home-route'].textContent = state.trackHome ? 'Clear route home' : 'Route home';
    const objective = objectiveFor(state, WORLD);
    const partnerBrief = !!objective.partner && !this.helipadWaypoint;
    const chapterBrief = !!objective.chapter && !this.helipadWaypoint;
    const art = state.yard && !this.helipadWaypoint ? 'menus/yard-docket' : chapterBrief ? 'menus/encounter-journal' : partnerBrief ? 'menus/ride-together' : state.safehouse.inside ? 'menus/cabinet' : state.mission.stage === 'offer' ? 'payphone' : 'ledger';
    const missionArt = this.refs['pause-art'] as HTMLImageElement;
    missionArt.classList.toggle('partner-shot', partnerBrief);
    missionArt.classList.toggle('chapter-shot', chapterBrief);
    const source = interfaceArt('display/' + art + '.webp');
    if (missionArt.getAttribute('src') !== source) missionArt.setAttribute('src', source);
    const routePad = this.helipadWaypoint;
    this.refs['pause-objective'].textContent = routePad?.name ?? objective.title;
    this.refs['journal-title'].textContent = routePad?.name ?? objective.title;
    const interactionKey = this.promptMode.startsWith('true:') ? 'Y' : keyLabel(this.settings.bindings.interact);
    const journal = objective.partner === 'rescue' ? objective.detail.replace('USE', this.partner.interactionLabel) : objective.detail.replace(/(\bpress\s+)E\b/gi, `$1${interactionKey}`);
    this.refs['journal-text'].textContent = routePad ? `${routePad.description} ${HELIPAD_STATUS_LABEL[helipadStatus(routePad, state.vehicles)]}.` : journal;
    this.refs['pause-detail'].textContent = this.refs['journal-text'].textContent;
    this.refs['pause-district'].textContent = this.refs.district.textContent;
    const last = this.log.at(-1);
    this.refs['journal-dialogue'].textContent = last ? `${last.speaker} — “${last.text}”` : 'Another night in Vesper Bay.';
    this.refs['transcript-count'].textContent = String(this.log.length);
    this.refs['transcript-log'].replaceChildren(...[...this.log].reverse().map(line => {
      const item = document.createElement('li'), speaker = document.createElement('strong'), text = document.createElement('p');
      speaker.textContent = line.speaker; text.textContent = line.text;
      item.append(speaker, text); return item;
    }));
    this.refs['transcript-log'].hidden = this.log.length === 0;
    this.refs['storm-prep-panel'].hidden=state.regional?.act?.beat!=='preparation'||!!state.regional?.storm||!!state.regional?.memorial?.active;
    (this.refs['storm-prep-panel'].querySelector('[data-action="storm-start"]') as HTMLButtonElement).hidden=!!state.regional?.sandboxFerry;
    if(state.regional?.sandboxFerry){this.refs['storm-prep-title'].textContent='Deferred storm work';this.refs['storm-prep-panel'].querySelector('p')!.textContent='Pick up an unfinished shift in this free-roam copy.';}
    else{this.refs['storm-prep-title'].textContent='October 31 · Founders’ Night';this.refs['storm-prep-panel'].querySelector('p')!.textContent='Starting freezes your support for the storm. Unfinished side stories are deferred to postgame free roam.';}
    const ending=state.regional?.finale;
    this.refs['storm-ferry-panel'].hidden=!state.regional?.storm?.sealed||!!ending;
    this.refs['ending-credits'].hidden=!ending?.credits;
    this.refs['ending-free-roam'].hidden=!state.regional?.sandboxFerry;
    if(ending?.credits){
      this.refs['ending-credit-title'].textContent=FERRY_OPTIONS[ending.route].title;
      this.refs['ending-credit-outcome'].textContent=ending.route==='books'?'The bond deal stalls. The people who signed the record have to answer for it.':ending.route==='city'?'The coalition has the waterfront. A resident is still waiting for a call.':'The board passed the vote. The morning ferry keeps crossing.';
      this.refs['ending-credit-work'].textContent=ending.route==='books'?'Ada’s broadcast · Vesper Community Radio':ending.route==='city'?'Harbor office · Charter waterfront coalition':'Crossing House · The far shore';
    }
    const record = missionJournal(state);
    this.refs['mission-state'].textContent = record.label;
    this.refs['campaign-next-title'].textContent = objective.title;
    this.refs['campaign-next-detail'].textContent = journal;
    this.refs['mission-contact'].textContent = record.contact;
    const activeJob = state.night.active && NIGHT_JOBS.find(job => job.id === state.night.active?.id);
    if (activeJob) {
      this.refs['mission-state'].textContent = 'NIGHT WORK / ' + activeJob.title.toUpperCase();
      this.refs['mission-contact'].textContent = activeJob.contact;
    }
    const finished = NIGHT_JOBS.filter(job => state.night.completed[job.id]);
    this.refs['night-record-section'].hidden = !finished.length;
    this.refs['night-record-count'].textContent = finished.length + ' / ' + NIGHT_JOBS.length;
    this.refs['night-record'].replaceChildren(...finished.map(job => {
      const li = document.createElement('li'), result = document.createElement('small');
      const {outcome,payout} = state.night.completed[job.id];
      result.textContent = outcome + ' · ' + money(payout);
      li.append(document.createTextNode(job.title),result); return li;
    }));
    this.refs['mission-log-section'].hidden = !record.entries.length;
    this.refs['mission-log'].replaceChildren(...record.entries.map(entry => {
      const li = document.createElement('li'), status = document.createElement('small');
      status.textContent = entry.status;
      li.append(document.createTextNode(entry.text), status); return li;
    }));
  }
  /** The ground around the player, drawn when the pause screen opens and whenever its box changes. */
  private drawPauseMap(): void {
    const state = this.lastState, map = this.refs['pause-map'] as HTMLCanvasElement;
    if (!state) return;
    this.pauseMapArt = signArtEpoch();
    if (state.yard) { if (fitCanvasToBox(map)) drawYardMap(map, state.yard); }
    else {
      const caption = map.nextElementSibling as HTMLElement | null;
      drawStillMap(map, state, this.cachedRoute, this.workshopWaypoint ? 'personal-workshop' : this.storeWaypoint?.id ?? this.helipadWaypoint?.id,
        caption ? { x: caption.offsetLeft, y: caption.offsetTop, w: caption.offsetWidth, h: caption.offsetHeight } : undefined);
    }
  }

  dispose(): void { this.pauseMapBox.disconnect(); this.rivals.dispose(); this.openFile.dispose(); this.partner.dispose(); this.atlas.dispose(); this.locker.dispose(); this.weaponStore.dispose(); this.clothing.dispose(); this.workshop.dispose(); this.classifieds.dispose(); this.restaurants.dispose(); this.rare.dispose(); this.racing.dispose(); this.rampage.dispose(); this.containment.dispose(); this.policeIdentification.dispose(); this.policeHunt.dispose(); this.emergency.dispose(); this.trafficLaw.dispose(); this.industrial.dispose(); this.rail.dispose(); this.businesses.dispose(); this.abort.abort(); }
}
