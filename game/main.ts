import { sign } from './ui-art';
import { clothierEmblems } from './clothing-sign';
import { venueEmblem } from './venue-sign';
import { buskerPulse } from './busker';
import { streetActivity } from './core/crowd';
import { streetWaterAt } from './street-damage';
import { hearsAt, streetLineOfSight } from './core/street-senses';
import { incidentTake } from './incident-voice-takes';
import { palaceLines } from './core/palace-witness';
import { SIREN_DIALOGUE } from './siren-test';
import { drivingFridayLift, fridayPhone } from './friday-list';
import { fridayPump } from './core/friday-list';
import { dialogueFile,isCampaignScene,shelterExcerpt } from './prologue-cues';
import './style.css';
import './safehouse.css';
import { HOME_CALL } from './safehouse';
import { canReceiveHomeCall, transferCabinetItem } from './core/safehouse';
import './armory.css';
import './interface.css';
import './menu-print.css';
import './pool.css';
import './yard.css';
import './pager.css';
import { activeProtagonist } from './protagonists';
import { pagerCall } from './core/simulation';
import { partnerOrder } from './core/simulation';
import { rivalOrder } from './core/simulation';
import { openFileOrder } from './core/simulation';
import type { OpenFileAction } from './open-file-types';
import type { RivalAction } from './rival-types';
import type { PartnerAction } from './partner-types';
import { erasePagerMessage, markPagerRead, pagerMeetingLines, pagerUnread, trackPagerMessage } from './core/pager';
import type { PagerCallResult } from './pager-types';
import { pagerThought } from './pager-content';
import thoughtTimes from './pager-thought-times.json';
const pagerThoughtLength = (id: string): number | undefined => (thoughtTimes as Record<string, number>)[id];
const pagerThoughtRecording = (id: string): string => 'audio/pager/thoughts/' + id + '.ogg';
import './crime.css';
import { stageForChapter,regionAt } from './regions/world';
import { chapterNumber, REGIONAL_TITLES, type RegionalMission } from './regions/chapter';
import { STORM_BEATS, STORM_TITLES, FERRY_OPTIONS, type FerryDestination } from './regions/act-vi';
import {startPreparation} from './core/storm-preparation';
import { canStartStorm, startStorm } from './core/act-vi';
import { storeFerrySnapshot, commitFerryRoute, loadFerryArrival, saveFinaleChange, completedEndings, finishFerryEnding, openFerrySandbox, leaveFerrySandbox, campaignPrefix, loadFerryMode } from './storage';
import { finalePrompt } from './core/finale';
import { ENDINGS, endTitle, isDecember, isFarShore } from './regions/finale';
import { ACT_STEPS, ACT_V_TITLES, insideActRoom, type ActMission } from './regions/act-v';
import actScript from './act-v-dialogue.json';
import actTimes from './act-v-times.json';
import stormTimes from './act-vi-times.json';
import stormScript from './act-vi-dialogue.json';
import endingScript from './finale-dialogue.json';
import endingTimes from './finale-times.json';
import earlyDialogue from './early-leads-dialogue.json';
import regionalStatements from './regional-statements.json';
import { completeWitnessStatement } from './core/simulation';
import { activeAct, quietActExchange } from './core/act-v';
import chapterScript from './high-water-dialogue.json';
import chapterTimes from './high-water-times.json';
import { BEATS, HIGH_WATER, memoryBeat, unarmedBeat, type HighMission } from './high-water';
import './businesses.css';
import './weapon-store.css';
import './weapon-store-atlas.css';
import './rail.css';
import { ensureRailTransit, railBoardingReason } from './core/rail-transit';
import { interact } from './core/simulation';
import { performTrafficStopAction } from './core/simulation';
import { TRANSIT_STATIONS, TRANSIT_RAIL_HEIGHT } from './rail-transit';
import './clothing.css';
import './workshop.css';
import './classifieds.css';
import { classifiedsAction, workshopCommand } from './core/simulation';
import { classifiedPresence } from './core/classifieds';
import { workshopAccess, workshopTravelReady } from './core/workshop';
import './venues.css';
import './restaurants.css';
import './holdups.css';
import './lottery.css';
import { lotteryRetailer } from './lottery-retailers';
import { lotteryServiceReason } from './core/venues';
import { lotteryCommand } from './core/simulation';
import { holdupStatus } from './core/holdups';
import { noScriptStatus } from './core/no-script';
import { NoScriptUI } from './ui-no-script';
import { venueById, venueIsLive } from './venues';
import { NIGHTLIFE_SPOTS } from './nightlife-events';
import { venueAccessReason, venueEntryReason, venueNightlifeEnabled, venueNightlifeReason, restaurantServiceReason } from './core/venues';
import { poolCommand, restaurantCommand } from './core/simulation';
import { PoolController, type PoolLinks } from './pool-play';
import type { PoolPresentation } from './pool-types';
import { clothingStore } from './clothing-stores';
import { clothingAccessReason, type ClothingAction } from './core/clothing';
import './combat-feedback.css';
import './cover.css';
import './counter-print.css';
import './atlas.css';
import './save-archive.css';
import './field-print.css';
import { ArchiveController, archiveErrorMessage } from './archive-controller';
import { withArchiveLock } from './archive-lock';
import { activateArchive, selectArchiveCampaign, type ArchiveBundle } from './save-archive';
import { restoreSave, serializeSave } from './core/save';
import { ARCHIVE_SELECTION_KEY, applyLegacyShiftMigration, getArchiveSelectionToken, getCurrentArchivePrefix, isQuotaError, loadCampaignAt, selectCurrentShift } from './storage';
import { WEAPON_STORES, weaponStore } from './weapon-stores';
import { storeAccessReason, storeRouteReason, type StoreAction } from './core/weapon-stores';
import { countyOpen } from './bellwether';
import { freightValue, isRateCue, rateLine, type RateCue } from './retaliation-rate';
import { isWeapon, WEAPONS, WEAPON_IDS, type Equipment, type WeaponId } from './arsenal';
import { equipWeapon } from './core/weapons';
import { supplyLead, weaponReleased } from './supplies';
import { AudioEngine, type InterfaceCue } from './audio';
import { themeHeat } from './theme-score';
import { emergencyTone, engineFamilyFor, type EmergencyTone, type RideBody, type TrafficSample } from './city-audio';
import { resolveVehicleModel } from './vehicle-catalog';
import { nearestVehicleFire, vehicleFeedback } from './vehicle-feedback';
import type { HelicopterSound } from './helicopter-audio';
import type { MarineSound } from './marine-audio';
import { isWatercraft } from './core/watercraft';
import { HELIPADS } from './helicopter-content';
import { cityContract, CITY_CONTRACTS } from './city-activities';
import { BUSINESSES, businessDefinition, businessMission } from './business-content';
import type { BusinessAction } from './business-types';
import { businessIncomeRate } from './core/businesses';
import { NIGHT_JOBS } from './night-work';
import { nightBroadcast } from './core/night-work';
import { GameRenderer } from './render/renderer';
import { InputController, DEFAULT_BINDINGS, keyLabel, type BindingAction } from './input';
import { GameUI, DEFAULT_SETTINGS, type Settings, type Screen } from './ui';
import { neighborPerformance } from './neighbor-voice';
import { ArsenalPicker } from './ui-encounter';
import { WEAPON_ORDER } from './weapon-catalog';
import { WORLD } from './world';
import { acknowledgeLongTransaction, revertLongTransaction } from './core/long-events/kit';
import { createGame, createYardRehearsal, prepareSimulation, stepGame, deliverHomeCall, resetCheckpoint, captureCheckpoint, activeVehicle, objectiveFor, switchProtagonist, leaveCurrentActivity, pauseCurrentActivity, longActivityControls, businessCommand, weaponStoreCommand, clothingStoreCommand, FIXED_STEP, EMPTY_INPUT } from './core/simulation';
import { checkpointTravelReason, protagonistSwitchReason } from './protagonists';
import { rareDefinition } from './rare-events';
import { encounterSign } from './chapter-sign';
import { AMBITION_DIALOGUE, isAmbition, type AmbitionId } from './ambitions';
import { finishAmbitionScene, interruptAmbitionScene, finishAmbitionMemory, interruptAmbitionMemory, ambitionHum, ambitionPerformance,
  ambitionRadioHeard, ambitionRadioSpot } from './core/ambitions';
import { rareAnchor, rareAvailable } from './core/rare-events';
import type { RareRecord } from './rare-types';
import { createMercerChapter, createRetaliationChapter, createBoardwalkVisit } from './core/chapter';
import { loadCheckpoint, loadCurrentShift, storeCheckpoint, SAVE_PREFIX, HIGH_WATER_REVIEW_PREFIX, REGIONAL_REVIEW_PREFIX, MERCER_SAVE_PREFIX, RATE_SAVE_PREFIX, BOARDWALK_SAVE_PREFIX } from './storage';
import { cancelCityContract, cityCanStart, type CityHooks } from './core/city-life';
import type { GameEvent, GameInput, GameState, Vec2, WantedPhase } from './core/types';
import { HEIST_SCRIPT, HEIST_TAKES, heistRecording } from './heist-dialogue';
import { HEIST } from './heist';
import { heistThemeHot } from './core/heist';
import { freshSlack, restoreSlack, slackKey, slackThemeHot } from './core/slack';
import { slackScene, slackTakes } from './slack-dialogue';
import { money as slackMoney } from './slack';
import { freshLedger, type SlackLedger } from './slack-types';
import type { AudioCue } from './audio';
import { armoredThemeHot } from './core/armored';
import { ANIMAL_SPECIES } from './core/animal-catalog';
import { MISSION_BEATS, EVENT_DIALOGUE } from './content';
import { CAMPAIGN_DIALOGUE } from './campaign-content';
import { M03_DIALOGUE } from './m03-content';
import { PEOPLE_DIALOGUE, PEOPLE_JOBS, type JobId } from './people-like-us';
import { M05_DIALOGUE } from './m05-content';
import { endCourtesyDebrief } from './core/mission05';
import { PerformanceCapture } from './performance';
import { CarRadio } from './radio';
import { availableStations, stationById, type RadioStationId } from './radio-content';
import { districtAt } from './city-content';
import { blizzardStrength, climateAt, climateLevel, conditions, SEASONS, stormGust, stormPulse, stormSeverity, surfaceLevel, WEATHER, windAt, type ClimateFrame } from './climate';
import { version } from '../package.json';
import { streetRaceDefinition } from './street-racing-content';
import { industrialAvailable, industrialOffers, industrialOperating, trackIndustrial } from './core/industrial';
import { industrialMission } from './industrial-content';
import { industrialJobRecordings, industrialRecording, industrialVoiceLength } from './industrial-voice';

const SETTINGS_KEY = 'low-water:settings:v1';
const root = document.querySelector<HTMLElement>('#app')!;
const input = new InputController();
const audio = new AudioEngine();
const carRadio = new CarRadio(audio);
const lifecycle = new AbortController();
const performanceCapture = new PerformanceCapture();
let settings = readSettings();
const mercerChapter = new URLSearchParams(location.search).get('chapter') === 'people-like-us';
const rateChapter = new URLSearchParams(location.search).get('chapter') === 'm11';
const boardwalkVisit = new URLSearchParams(location.search).get('chapter') === 'palace-boardwalk';
const yardLab = import.meta.env.DEV && new URLSearchParams(location.search).get('chapter') === 'm11-yard';
const traceCheckpoints = rateChapter && new URLSearchParams(location.search).get('review') === 'mix';
const localReview = import.meta.env.DEV && ['localhost','127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('review') : null;
const regionalReview = localReview === 'regional';
let reviewRoadControls: ((s:GameState, controls:GameInput, dt:number)=>GameInput)|undefined;
if (import.meta.env.DEV && regionalReview && new URLSearchParams(location.search).has('roadReview')) {
  void import('../scripts/regional-review/act-v-road-panel').then(module=>{ reviewRoadControls=module.roadPanel(()=>state); });
}
const reviewFps = regionalReview ? Number(new URLSearchParams(location.search).get('limitFps')) : 0;
const reviewFramePeriod = reviewFps >= 10 && reviewFps <= 30 ? 1000 / reviewFps : 0;
const highReview = localReview === 'high-water-mix';
const chapterPrefix = boardwalkVisit ? BOARDWALK_SAVE_PREFIX : regionalReview ? REGIONAL_REVIEW_PREFIX+(new URLSearchParams(location.search).has('finaleReview')?'endings:':new URLSearchParams(location.search).has('earlyLeadReview')?'early-leads:':'') : highReview ? HIGH_WATER_REVIEW_PREFIX : rateChapter ? RATE_SAVE_PREFIX : MERCER_SAVE_PREFIX;
const restored = readCheckpoint();
let state = restored.state ?? createGame(WORLD);
let menuState = createGame(WORLD, 1998);
const ui = new GameUI(root, settings, restored.state !== null, () => audio.opening);
const noScriptUI = new NoScriptUI(root);
const poolPlay = new PoolController();
ui.pool.bind(poolPlay);
function updateCampaignTitle(current: GameState | null){
  const high=current?.highWater, regional=high?.beat==='done'?chapterNumber(current?.regional):0;
  let act='I', title='Bad Debt';
  if(current?.regional?.finale){act=isDecember(current.regional.finale)?'EPILOGUE':'VI';title=endTitle(current.regional.finale);}
  else if(regional>=31){act='VI';title='Low Water';}
  else if(regional>=25){act='V';title='All the King’s Horses';}
  else if(regional>=19){act='IV';title='The Price of a Name';}
  else if(high&&high.beat!=='ride'&&(high.beat==='done'||BEATS[high.beat].mission!=='M12')){act='III';title='High Water';}
  else if(rateChapter||current?.retaliation){act='II';title='People Like Us';}
  if(boardwalkVisit){act='COAST';title='Palace Boardwalk';}
  document.title='Rising Tides: Syndicate — '+title;
  root.querySelector('.build-badge')!.innerHTML='<i></i> '+(act==='EPILOGUE'||act==='COAST'?act:'ACT '+act)+' <b>'+title.toUpperCase()+'</b>';
}
updateCampaignTitle(restored.state);
if (mercerChapter) root.querySelector('#start-btn span')!.textContent='START · A BAD INVESTMENT';
if (boardwalkVisit) {
  root.querySelector('.title-screen')!.classList.add('pier-title');
  root.querySelector('#start-btn span')!.textContent='TAKE A SEASIDE WALK';
  (root.querySelector('#start-btn') as HTMLButtonElement).dataset.newGameLabel='START A NEW WALK';
  root.querySelector('.title-deck')!.innerHTML='Salt air. Warm lights.<br>An evening on Palace Pier.';
  root.querySelector('#boardwalk-btn')!.innerHTML = `${sign('left')}<span>Return to the story</span>`;
}
const arsenal = new ArsenalPicker(root, slot => { setArsenal(false); pendingWeaponSlot = slot; }, () => setArsenal(false));
let renderer: GameRenderer;
/** The Union Taproom table: the controller runs on the client and sends every change through the simulation. */
const poolLinks: PoolLinks = {
  command: command => poolCommand(state, WORLD, command),
  ready: side => renderer.poolReady(side, state),
  impact: impact => { const at = renderer.poolScreen(impact.x, impact.y); audio.poolImpact(impact.kind, impact.speed, at ? at.x / Math.max(1, innerWidth) * 2 - 1 : 0); },
  portrait: () => renderer.poolPortrait,
};
let poolView: PoolPresentation | null = null;
let started = false, disposed = false;
let accumulator = 0, lastTime = performance.now(), elapsedRender = 0;
let wasPaused = true, holdResumePose = false;
let lastEventId = state.eventSerial, pendingInteract = false;
let pendingYardCall = false, pendingCrewHorn = false;
let yardHornUntil = 0;
let pendingEquip: Equipment | undefined;
let pendingAttack = false, pendingDodge = false, pendingCommand = false;
/** A digital movement tap from a frame that ran no simulation step, held for the next step. */
let carriedMove: Pick<GameInput, 'throttle' | 'steer' | 'moveX' | 'moveZ'> | null = null;
let pendingReload = false, pendingWeaponCycle = false, pendingWeaponSlot: number | undefined;
/** 0–1: how far the M05 rain front has rolled in. */
let storyRain = 0;

function naturalClimate(current: GameState): ClimateFrame {
  const season = isDecember(current.regional?.finale) && settings.season === 'auto' ? 'winter' : boardwalkVisit && settings.season === 'auto' ? 'summer' : settings.season;
  return climateAt(current.time, current.city.freeRoam, season, boardwalkVisit && settings.weather === 'auto' ? 'clear' : settings.weather);
}

function wantsStoryRain(current: GameState): boolean {
  const forecast = naturalClimate(current);
  return started && settings.weather === 'auto' && !current.city.freeRoam && !isDecember(current.regional?.finale)
    && conditions[forecast.weather].snow === 0 && surfaceLevel(forecast, current.time, 'snow') === 0 && (
    !!current.regional?.storm
    || current.campaign.courtesy === 'paged' || current.campaign.courtesy === 'seized'
    || current.regional?.act?.beat === 'walkOut' || current.regional?.act?.beat === 'preparation'
    || current.regional?.beat === 'wet' || current.regional?.beat === 'testimony');
}

/** Physics, sound and picture resolve the same saved-time front and manual hold. */
function currentClimate(current: GameState): ClimateFrame {
  const forecast = naturalClimate(current), from = conditions[forecast.previousWeather], to = conditions[forecast.weather];
  // The authored winter and its thaw own their surface history. Replacing the
  // outgoing snowy front with a dry endpoint would erase accumulated snow.
  if (!started || current.city.freeRoam || settings.weather !== 'auto' || storyRain <= 0
      || to.snow > 0 || surfaceLevel(forecast, current.time, 'snow') > 0) return forecast;
  if (storyRain >= 1) return { ...forecast,
    previousWeather: from.rain > 0 ? forecast.previousWeather : 'rain',
    weather: to.rain > 0 ? forecast.weather : 'rain' };
  const strength = storyRain * storyRain * (3 - 2 * storyRain);
  if (to.rain > 0) {
    // An incoming storm retains the rain already established by the story.
    return from.rain > 0 ? forecast : { ...forecast,
      blend: forecast.blend + (1 - forecast.blend) * strength * conditions.rain.rain / to.rain };
  }
  // Let a stronger outgoing front finish naturally during the story's ramp.
  if (from.rain * (1 - forecast.blend) > conditions.rain.rain * strength) return forecast;
  return { ...forecast, previousSeason: forecast.season, previousWeather: forecast.weather, weather: 'rain', blend: strength };
}

let warmStoryJob = '';
let activeSavePrefix = restored.prefix;
let selectedEnding:FerryDestination|null=null, pendingCredits=false;
let currentStatement:{state:GameState;cue:keyof typeof regionalStatements}|undefined;
type AmbitionCaptionScene = {
  state:GameState;owner:GameState['protagonists']['active'];cue:string;revision:number;sequence:number;
} & ({kind:'visit';run:NonNullable<GameState['rare']['active']>}|{kind:'memory';id:AmbitionId;record:RareRecord});
let currentAmbitionScene:AmbitionCaptionScene|undefined;
let quietAmbitionRun:GameState['rare']['active']=null;
// The line a lead is performing at an Ambition microphone, the story spot last on the radio,
// and whether the radio was on last frame (Mara hums once when she switches it off).
let ambitionPerformCaption:string|undefined;
let lastRadioSpot:string|undefined;
let lastRadioEnabled=true;
function interruptAmbitionCaptions():void {
  const pending=currentAmbitionScene;if(!pending)return;
  ui.cancelSceneCaptions(pending.sequence);
  if(pending.kind==='visit')interruptAmbitionScene(pending.state,pending.cue);
  else interruptAmbitionMemory(pending.state,pending.cue);
  currentAmbitionScene=undefined;
}
let storedHoldupReceipt = '';
let storedNoScriptRevision = -1;
let checkpointSavePending = false;
let storedNutrition = '';
let storedLottery = '';
let storedInventoryRevision = 0, storedStreetRevision = 0, storedStreetDamageRevision = 0, storedSupplyTime = 0, inventorySaveAt = 0, storedRareRevision = 0, storedAnimalRevision = 0;
let storedStreetDamageTime = 0;
let storedBusinessRevision = 0, storedBusinessTime = 0, storedWardrobeRevision = 0;
let storedWorkshopRevision = 0, storedPagerRevision = 0;
let storedClassifiedsRevision = 0;
let storedRivalRevision = 0;
let storedOpenFileRevision = 0;
let storedPartner = '';
let availableWeapons: WeaponId[] = [];
let searchExchangeHeard = false;
let homeQuietTime = 0;
let completionPending: 'P00' | 'M01' | 'M02' | 'M03' | 'M04' | 'M05' | Uppercase<JobId> | null = null;
let preparationAfterTape = false;
let heldDeparture:{state:GameState;beat:string}|undefined;
let radioPriority = 0, frames = 0, fps = 60;
let frameHandle = 0;
let graphicsLost = false;
let confirmNewUntil = 0;
let lastQuality: Settings['quality'] | null = null;
let gameplayFrameAt: number | null = null;
let performanceUiAt = 0;
let captureConditions = '';
let captureObserver: ResizeObserver | undefined;
let clothingBackdropKey = '';
let backdropState: GameState | null = null;
// The weapon in hand across both arsenals, and whether the street weapon is mid-reload.
let heldWeapon = '', streetReloading = false;
let lastRide: RideBody | undefined;
let lastMenuSound = 0, lastPointerDown = 0;
let sessionSelectionToken: string | null = null;
let externalSaveConflict = false;
let sessionOnlySave = false;
let campaignSwitchPending = false;
try { sessionSelectionToken = getArchiveSelectionToken(localStorage); } catch { /* Session play is still available. */ }

const separateChapter = () => boardwalkVisit || mercerChapter || rateChapter || highReview || regionalReview || yardLab;
const archive = new ArchiveController(root, {
  storage: () => localStorage,
  world: WORLD,
  context: () => started ? 'pause' : 'title',
  sourcePrefix: () => started && !separateChapter() ? activeSavePrefix : getCurrentArchivePrefix(localStorage, WORLD),
  saveReason: () => {
    if (separateChapter()) return 'This standalone visit keeps a separate save. Return to the story to archive its current checkpoint.';
    if (sessionOnlySave) return 'Browser storage is unavailable for this session.';
    if (started && externalSaveConflict) return 'Another tab changed Continue. Return to the main menu and continue that campaign before saving here.';
    if (started && state.trafficLaw?.stop) return 'Resolve the traffic stop before saving a checkpoint.';
    if (started && (state.recoveryTimer > 0 || state.player.health <= 0)) return 'Wait for recovery to finish before saving a checkpoint.';
    return null;
  },
  prepareCheckpoint: () => {
    if (started && inventoryNeedsSave() && !saveCheckpoint()) throw new Error('The current checkpoint could not be saved. Keep this session open and retry, or export an existing record.');
  },
  prepareSwitch: () => {
    if (started && externalSaveConflict) throw new Error('Another tab changed Continue. Return to the main menu before loading a campaign here.');
    if (started && (state.trafficLaw?.stop || state.recoveryTimer > 0 || state.player.health <= 0))
      throw new Error('Finish the traffic stop or recovery before loading another campaign.');
    if (started && inventoryNeedsSave() && !saveCheckpoint()) throw new Error('Your current checkpoint could not be preserved. Resolve the save notice before loading another campaign.');
  },
  load: (bundle, expectedSelection) => {
    // Construct the replacement before committing the selection. A restore
    // failure must leave Continue and the running world exactly where they were.
    const next = separateChapter() ? null : applyLegacyShiftMigration(restoreSave(bundle.activeMode === 'free-roam' ? bundle.freeRoam! : bundle.campaign, WORLD));
    const activated = activateArchive(localStorage, WORLD, bundle, expectedSelection);
    if (!next) {
      const target = new URL(location.href); target.search = ''; target.hash = '';
      location.assign(target.href); return;
    }
    beginPrepared(true, false, { state: next, prefix: activated.prefix, selectionToken: activated.selectionToken });
  },
  resume: (prefix, expectedSelection) => {
    // Read the kept game before selecting it, so a failure leaves Continue and this session unchanged.
    const loaded = loadCampaignAt(localStorage, WORLD, prefix);
    if (!loaded.state) throw new Error('This game could not be read. Export it from Backups to keep a copy.');
    const selectionToken = selectArchiveCampaign(localStorage, WORLD, prefix, expectedSelection);
    if (separateChapter()) {
      const target = new URL(location.href); target.search = ''; target.hash = '';
      location.assign(target.href); return;
    }
    beginPrepared(true, false, { state: loaded.state, prefix: loaded.prefix, selectionToken });
  },
  close: () => screen(ui.back()),
});

window.addEventListener('storage', event => {
  if (event.key !== ARCHIVE_SELECTION_KEY && event.key !== null) return;
  if (!started || separateChapter()) return;
  try { if (getArchiveSelectionToken(localStorage) === sessionSelectionToken) return; } catch { return; }
  externalSaveConflict = true;
  if (ui.screen === 'game') screen('pause');
  ui.setSaveStatus('CONTINUE CHANGED IN ANOTHER TAB', 'save-index');
  ui.saveNotice('Another tab changed Continue. This tab has stopped saving. Continue from the main menu to use the selected campaign.');
  if (ui.screen === 'save-archive') archive.refresh();
}, { signal: lifecycle.signal });

/** Storage events arrive asynchronously. Check again before finale helpers can
 * write outside the ordinary saveCheckpoint path. */
function campaignSelectionCurrent(): boolean {
  if (!started || separateChapter() || sessionOnlySave) return true;
  if (!externalSaveConflict) {
    try { if (getArchiveSelectionToken(localStorage) === sessionSelectionToken) return true; }
    catch { return true; } // Unavailable storage follows the existing save-error paths.
  }
  externalSaveConflict = true;
  ui.setSaveStatus('CONTINUE CHANGED IN ANOTHER TAB', 'save-index');
  ui.saveNotice('Another tab changed Continue. Return to the main menu to use the selected campaign.');
  if (ui.screen === 'game') screen('pause');
  return false;
}

function performanceMetadata() {
  return {
    version, viewport: { width: ui.viewport.clientWidth, height: ui.viewport.clientHeight },
    pixelRatio: renderer.renderer.getPixelRatio(), quality: settings.quality,
    season: settings.season, weather: settings.weather,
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
  ui.notify('Capture stopped because the viewport or graphics settings changed. Start a new capture to compare the same conditions.', 'PERFORMANCE', 7, 'road-capture');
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
    return { master: bounded('master', 0, 1), music: bounded('music', 0, 1), subtitleScale: bounded('subtitleScale', .85, 1.5), sensitivity: bounded('sensitivity', .5, 1.5), quality: raw.quality === 'low' ? 'low' : 'high', reducedMotion: raw.reducedMotion === true, reducedFlashes: raw.reducedFlashes === true, bloodIntensity: ['off', 'reduced', 'full'].includes(raw.bloodIntensity) ? raw.bloodIntensity : defaults.bloodIntensity, bindings,
      season: SEASONS.find(season => season === raw.season) ?? 'auto', weather: WEATHER.find(weather => weather === raw.weather) ?? 'auto',
      radioStation: stationById(raw.radioStation)?.id ?? defaults.radioStation, radioEnabled: raw.radioEnabled !== false };
  } catch { return defaults; }
}

function readCheckpoint(): ReturnType<typeof loadCurrentShift> {
  try { return boardwalkVisit || mercerChapter || rateChapter || highReview || regionalReview ? loadFerryMode(localStorage,WORLD,chapterPrefix,loadCheckpoint(localStorage,WORLD,chapterPrefix)) : loadCurrentShift(localStorage, WORLD); }
  catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: false, unavailable: true }; }
}

/** The hand the player holds across both arsenals: a street weapon, a catalog weapon or nothing. */
function weaponInHand(current: GameState): string {
  return current.arsenal.equipped !== 'unarmed' ? current.arsenal.equipped : current.combat.equipped;
}
function syncHeldWeapon(): void { heldWeapon = weaponInHand(state); streetReloading = state.arsenal.reloadLeft > 0; }

/** Motorcycles and scooters use their own engine loop and mount sound. */
function rideBody(car: { kind: GameState['vehicles'][number]['kind']; modelId?: string } | undefined): RideBody | undefined {
  const body = car ? resolveVehicleModel(car).visual.body : undefined;
  return body === 'motorcycle' || body === 'scooter' ? body : undefined;
}

/** Menu clicks. Audio starts on the first menu gesture, so the title screen is not silent. */
function menuSound(cue: InterfaceCue): void {
  // A new screen focuses its first control a frame or two after the select or back that opened it.
  if (cue !== 'ui-move') lastMenuSound = performance.now();
  audio.setPaused(ui.screen !== 'game' || arsenal.opened);
  startAudio();
  if (!started && !document.hidden) {
    audio.setScorePlaying(true);
    audio.theme?.playTitle();
  }
  audio.ui(cue);
}

function startAudio(): void {
  void audio.start();
  audio.theme?.setVolume(settings.music);
  audio.theme?.prepare();
}

function questSuccessSound(delay = 0): void {
  if (!audio.theme?.success(delay)) audio.play(settings.music > 0 ? 'interact' : 'complete', delay);
}
const BACK_ACTIONS = new Set(['close', 'resume', 'arsenal-close', 'clear-supply', 'store-close', 'clothing-close', 'workshop-close', 'classifieds-close', 'classifieds-clear-route', 'restaurant-close', 'pool-close', 'pool-leave', 'lottery-close', 'store-clear-route', 'workshop-clear-route', 'helipad-clear-route', 'quit']);
// In-game buttons with their own sound, or none.
const QUIET_ACTIONS = new Set(['radio', 'skip-line', 'weapon-slot', 'reload', 'cabinet-store', 'cabinet-take', 'store-buy', 'store-ammo', 'store-fill', 'store-equip', 'store-armor', 'store-health', 'clothing-buy', 'clothing-equip', 'workshop-commit', 'classifieds-track', 'classifieds-drive', 'classifieds-buy', 'classifieds-offer', 'classifieds-report', 'classifieds-advertise', 'classifieds-accept', 'restaurant-buy', 'lottery-buy', 'lottery-reveal', 'lottery-claim', 'pool-nudge', 'pool-strike', 'pool-pocket', 'pool-guide', 'pool-place', 'pool-pick', 'pool-stake']);
// These paused-menu transactions can start work, move the player, or replace a
// checkpoint. They must not bypass a live roadside encounter.
const TRAFFIC_STOP_BLOCKED_ACTIONS = new Set([
  'rival-command',
  'open-file-command',
  'workshop-commit', 'cabinet-store', 'cabinet-take', 'restaurant-buy',
  'lottery-buy', 'lottery-reveal', 'lottery-claim', 'clothing-buy', 'clothing-equip',
  'store-buy', 'store-ammo', 'store-fill', 'store-equip', 'store-armor', 'store-health',
  'business-buy', 'business-start', 'business-repeat', 'business-collect', 'business-retry', 'business-abandon',
  'classifieds-track', 'classifieds-untrack', 'classifieds-papers', 'classifieds-drive', 'classifieds-buy', 'classifieds-offer', 'classifieds-report',
  'classifieds-confront', 'classifieds-advertise', 'classifieds-withdraw', 'classifieds-accept', 'classifieds-trade',
  'storm-help', 'storm-start', 'boardwalk', 'ending-confirm', 'ending-replay', 'ending-sandbox', 'ending-leave-sandbox',
]);

function holdupReceipt(): string { return JSON.stringify(state.checkpoint.holdups ?? null); }
/** Only outing lifecycle changes save immediately; orders and time together use the routine save cadence. */
const PARTNER_SAVE_EVENTS = new Set(['partner_invited', 'partner_summoned', 'partner_joined', 'partner_arrived', 'partner_resumed',
  'partner_swapped', 'partner_revived', 'partner_ended']);
function partnerReceipt(): string {
  const p = state.partner;
  // Time together counts in whole minutes so an outing does not mark the save dirty every frame.
  return JSON.stringify(p ? [p.phase, p.lead, p.order, p.stance, p.tracked, Math.round(p.pose?.health ?? 0), p.stats.outings,
    p.stats.assists, p.stats.revives, Math.floor(p.stats.togetherSeconds / 60), p.recoveryUntil, p.resume?.mode ?? null, p.resume?.lead ?? null] : null);
}

function resumeInventory(loaded = false): void {
  if (loaded) { storedStreetDamageRevision = state.streetDamage.revision; storedStreetDamageTime = state.streetDamage.time; }
  if (loaded) storedHoldupReceipt = holdupReceipt();
  if (loaded) storedNoScriptRevision = state.noScript?.revision ?? 0;
  if (loaded) storedNutrition = JSON.stringify(state.nutrition);
  if (loaded) storedLottery = JSON.stringify(state.lottery);
  storedInventoryRevision = state.arsenal.inventoryRevision;
  storedPagerRevision = state.pager.revision;
  storedStreetRevision = state.street.revision;
  storedRivalRevision = state.rivals.revision;
  storedOpenFileRevision = state.openFile.revision;
  if (loaded) storedAnimalRevision = state.animals.revision;
  storedRareRevision = state.rare.revision;
  storedBusinessRevision = state.businesses.revision;
  storedWorkshopRevision = state.workshop.revision;
  storedClassifiedsRevision = state.classifieds.revision;
  storedPartner = partnerReceipt();
  storedBusinessTime = state.time;
  storedSupplyTime = state.time;
  availableWeapons = WEAPON_IDS.filter(id => weaponReleased(state, id));
}
function businessIncomeRunning(): boolean {
  return BUSINESSES.some(business => {
    const record = state.businesses.records[business.id];
    return businessIncomeRate(business, record) > 0 && record.treasury < business.incomeCap;
  });
}
function inventoryNeedsSave(): boolean {
  if (checkpointSavePending) return true;
  if (state.yard) return false;
  return state.openFile.revision !== storedOpenFileRevision || (state.noScript?.revision ?? 0) !== storedNoScriptRevision || state.rivals.revision !== storedRivalRevision || partnerReceipt() !== storedPartner || state.streetDamage.revision !== storedStreetDamageRevision || state.streetDamage.records.length > 0 && state.streetDamage.time - storedStreetDamageTime > 1 ||
    state.pager.revision !== storedPagerRevision || JSON.stringify(state.lottery) !== storedLottery || JSON.stringify(state.nutrition) !== storedNutrition || state.animals.revision !== storedAnimalRevision ||
    state.workshop.revision !== storedWorkshopRevision || state.classifieds.revision !== storedClassifiedsRevision || workshopTravelNeedsSave() ||
    holdupReceipt() !== storedHoldupReceipt || (!!activeVehicle(state)?.flight || isWatercraft(activeVehicle(state))) && !checkpointTravelReason(state) ||
    state.industrial.active !== null || state.racing.active !== null || state.racing.meet !== null || state.businesses.active !== null || state.businesses.revision !== storedBusinessRevision || state.time > storedBusinessTime && businessIncomeRunning() ||
    state.rare.active !== null || state.rare.revision !== storedRareRevision || state.wardrobe.revision !== storedWardrobeRevision || state.arsenal.inventoryRevision !== storedInventoryRevision || state.street.revision !== storedStreetRevision ||
    state.time - storedSupplyTime > 1 && Object.keys(state.arsenal.restockAt).length > 0;
}
function workshopTravelNeedsSave(): boolean {
  return state.workshop.cars.some(car => car.status === 'out') && workshopTravelReady(state);
}
function saveCheckpoint(): boolean {
  if (state.yard && !state.retaliation) return false;
  // A roadside encounter stays live until it is resolved; a paid receipt saves
  // only after the core has cleared the stop and committed the cash debit.
  if (state.trafficLaw?.stop) return false;
  inventorySaveAt = performance.now();
  try {
    if (sessionOnlySave) throw new Error('Session-only play.');
    if (!separateChapter() && (externalSaveConflict || getArchiveSelectionToken(localStorage) !== sessionSelectionToken)) {
      externalSaveConflict = true;
      ui.setSaveStatus('CONTINUE CHANGED IN ANOTHER TAB', 'save-index');
      return false;
    }
    if (state.noScript?.active || state.lottery.vacation.trip || state.industrial.active || state.racing.active || state.businesses.active || state.rare.active || workshopTravelNeedsSave() || !checkpointTravelReason(state)) captureCheckpoint(state, WORLD);
    storeCheckpoint(localStorage, state, WORLD, activeSavePrefix);
    checkpointSavePending = false;
    if (state.retaliation && traceCheckpoints) performance.measure('m11.checkpoint.' + state.retaliation.stage, { start: inventorySaveAt });
    storedHoldupReceipt = holdupReceipt();
    storedNoScriptRevision = state.noScript?.revision ?? 0;
    storedNutrition = JSON.stringify(state.nutrition);
    storedLottery = JSON.stringify(state.lottery);
    ui.lottery.setPersistenceBlocked(false);
    storedInventoryRevision = state.arsenal.inventoryRevision;
    storedPagerRevision = state.pager.revision;
    storedStreetRevision = state.street.revision;
    storedRivalRevision = state.rivals.revision;
    storedOpenFileRevision = state.openFile.revision;
    storedStreetDamageRevision = state.streetDamage.revision;
    storedStreetDamageTime = state.streetDamage.time;
    storedAnimalRevision = state.animals.revision;
    storedRareRevision = state.rare.revision;
    storedBusinessRevision = state.businesses.revision;
    storedWardrobeRevision = state.wardrobe.revision;
    storedWorkshopRevision = state.workshop.revision;
    storedClassifiedsRevision = state.classifieds.revision;
    storedPartner = partnerReceipt();
    storedBusinessTime = state.time;
    storedSupplyTime = state.time;
    ui.setSaveStatus('CHECKPOINT SAVED'); ui.setHasSave();
    ui.clothing.confirmSaved();
    ui.workshop.confirmSaved();
    return true;
  } catch (error) {
    checkpointSavePending = true;
    ui.lottery.setPersistenceBlocked(true);
    ui.setSaveStatus(isQuotaError(error) ? 'STORAGE FULL' : 'SAVE UNAVAILABLE', 'save-damaged');
    ui.notify(isQuotaError(error)
      ? 'Browser storage is full, so this checkpoint was not saved. Open Save / Load from the pause menu, export saves you want to keep, then delete some.'
      : 'Your browser could not store this checkpoint. Keep this tab open to retain the session.', 'SAVE NOTICE', 9, 'save-damaged');
    return false;
  }
}

function applySettings(next: Settings): void {
  settings = next; input.bindings = { ...settings.bindings }; input.steeringSensitivity = settings.sensitivity;
  audio.setVolume(settings.master);
  audio.theme?.setVolume(settings.music);
  if (renderer) {
    clothingBackdropKey = '';
    renderer.reducedMotion = settings.reducedMotion; renderer.reducedFlashes = settings.reducedFlashes;
    renderer.bloodIntensity = settings.bloodIntensity;
    if (lastQuality !== settings.quality) { renderer.setQuality(settings.quality); lastQuality = settings.quality; }
    validateCaptureConditions();
  }
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Settings remain usable for this session. */ }
}

function setArsenal(open: boolean): void {
  if (open && state.rail?.ride) return;
  if (open && industrialOperating(state)) return;
  if (open && (unarmedBeat(state.highWater?.beat) || !started || ui.screen !== 'game' || state.player.vehicleId || state.safehouse.inside || state.venue || state.lottery.vacation.trip || state.recoveryTimer > 0)) return;
  input.clear(); accumulator = 0; pendingInteract = false; pendingAttack = false; pendingDodge = false; pendingCommand = false; pendingEquip = undefined;
  pendingReload = false; pendingWeaponCycle = false; pendingWeaponSlot = undefined;
  // Every gameplay-only buffer resets across the arsenal, including yard calls, the horn and a held shot.
  pendingYardCall = pendingCrewHorn = false; carriedMove = null; state.combat.shotBuffer = 0;
  if (open) { arsenal.open(state); performanceCapture.interrupt(); } else arsenal.close();
  input.enabled = ui.screen === 'game' && !open; audio.setPaused(open || ui.screen !== 'game');
  gameplayFrameAt = null;
}

function selectFerryDestination(destination: FerryDestination | null) {
  selectedEnding = destination;
  for (const button of root.querySelectorAll<HTMLButtonElement>('#storm-ferry-cards button')) {
    button.setAttribute('aria-pressed', String(button.dataset.value === destination));
  }
}
function clearFerrySelection(){
  if (selectedEnding) selectFerryDestination(null);
  root.querySelector<HTMLElement>('#ending-confirm')!.hidden=true;
  root.querySelector('#storm-destination-description')!.textContent='';
}
function changeCampaignState(next:GameState,prefix:string,menu:Screen){
  state=next;activeSavePrefix=prefix;lastEventId=state.eventSerial;pendingCredits=false;currentStatement=undefined;
  audio.opening?.stop();ui.clearDialogue();clearFerrySelection();resumeInventory();syncHeldWeapon();
  updateCampaignTitle(state);renderer.snapToPlayer(state);screen(menu);
}
function showEndingMarks(){
  const id=state.regional?.storm?.id;if(!id)return;
  try{
    const seen=completedEndings(localStorage,id,campaignPrefix(activeSavePrefix));
    root.querySelector('#ending-record')!.textContent=seen.length?'Completed endings · '+seen.map(k=>FERRY_OPTIONS[k].title).join(' / '):'';
  }catch{root.querySelector('#ending-record')!.textContent='The saved ending record is unavailable.';}
}
function screen(next: Screen): void {
  if (next === 'game' && externalSaveConflict) next = 'pause';
  if (ui.screen === 'save-archive' && next !== 'save-archive') archive.close();
  if (started && state.rail?.ride && ['armory', 'cabinet', 'weapon-store', 'clothing'].includes(next)) {
    ui.notify('Leave the train at a station before opening equipment or visiting a counter.', 'BAYLINK', 5, 'train'); return;
  }
  if (started && industrialOperating(state) && next === 'armory') { ui.notify('Leave the gantry controls before opening the locker.', 'INDUSTRIAL WORK', 5, 'work-ticket'); return; }
  if (started && state.lottery.vacation.trip && ['armory', 'cabinet', 'businesses', 'weapon-store', 'clothing', 'venues', 'restaurant', 'radio'].includes(next)) {
    ui.notify('Return to Vesper Bay before using city services.', 'ON HOLIDAY', 5, 'ferry'); return;
  }
  if(next!=='campaign')clearFerrySelection();
  if(next==='campaign'&&state.regional?.finale?.credits)showEndingMarks();
  if (started && state.yard && (next === 'map' || next === 'campaign' || next === 'armory' || next === 'businesses' || next === 'weapon-store' || next === 'clothing')) return;
  pendingYardCall = pendingCrewHorn = false;
  if (started && ui.screen === 'game' && next !== 'game' && next !== 'save-archive' && inventoryNeedsSave()) saveCheckpoint();
  if (arsenal.opened) arsenal.close();
  if (ui.screen === 'game' && next !== 'game') performanceCapture.interrupt();
  gameplayFrameAt = null;
  clothingBackdropKey = '';
  if (next !== 'settings' && input.onBinding) { input.onBinding = null; ui.updateSettings(settings); }
  input.clear(); accumulator = 0; pendingInteract = false; pendingAttack = false; pendingDodge = false; pendingCommand = false; pendingEquip = undefined;
  pendingYardCall = pendingCrewHorn = false; carriedMove = null; state.combat.shotBuffer = 0; ui.setScreen(next); input.enabled = next === 'game';
  input.inVehicle = !!state.player.vehicleId;
  input.continuousCommand = industrialOperating(state) || state.rare.active?.id === 'K03';
  pendingReload = false; pendingWeaponCycle = false; pendingWeaponSlot = undefined;
  audio.setPaused(next !== 'game');
  if (next === 'game') { startAudio(); carRadio.wake(); }
  else carRadio.pause();
  if (next === 'performance') refreshPerformance();
}

function begin(continuing: boolean, yard = false): void {
  if (campaignSwitchPending) return;
  if (separateChapter()) { beginPrepared(continuing, yard); return; }
  let viewedSelection: string | null;
  try { viewedSelection = getArchiveSelectionToken(localStorage); }
  catch { beginPrepared(continuing, yard); return; }
  campaignSwitchPending = true;
  const buttons = [root.querySelector<HTMLButtonElement>('#start-btn')!, root.querySelector<HTMLButtonElement>('#continue-btn')!];
  buttons.forEach(button => button.disabled = true);
  void withArchiveLock(() => {
    if (ui.screen !== 'title') return;
    if (getArchiveSelectionToken(localStorage) !== viewedSelection)
      throw new Error('Continue changed in another tab. Select Continue or New Game again after reviewing the archive.');
    beginPrepared(continuing, yard);
  }).catch(error => ui.saveNotice(error instanceof Error ? error.message : 'The campaign could not be selected.'))
    .finally(() => { campaignSwitchPending = false; buttons.forEach(button => button.disabled = false); });
}

/** Called inside the campaign storage lock, or for isolated chapter visits. */
function beginPrepared(continuing: boolean, yard = false, prepared?: { state: GameState; prefix: string; selectionToken: string }): void {
  let next: GameState;
  let prefix = boardwalkVisit || mercerChapter || rateChapter || highReview || regionalReview ? chapterPrefix : SAVE_PREFIX;
  let recovered = false;
  let selectedToken = sessionSelectionToken;
  if (prepared) {
    next = prepared.state; prefix = prepared.prefix;
    selectedToken = prepared.selectionToken;
  } else if (continuing) {
    try {
      selectedToken = getArchiveSelectionToken(localStorage);
      const loaded = readCheckpoint();
      if (getArchiveSelectionToken(localStorage) !== selectedToken) throw new Error('Continue changed while it was being read. Try again.');
      if (!loaded.state) throw new Error('Your autosave could not be read. Open Load Game to load a backup or another save.');
      next = loaded.state; prefix = loaded.prefix; recovered = loaded.recovered;
      if (!separateChapter()) selectedToken = selectCurrentShift(localStorage, campaignPrefix(prefix), selectedToken);
    } catch (error) {
      ui.saveNotice(archiveErrorMessage(error));
      return;
    }
  } else {
    next = yard ? createYardRehearsal(WORLD) : boardwalkVisit ? createBoardwalkVisit(WORLD) : rateChapter ? createRetaliationChapter(WORLD)
      : mercerChapter ? createMercerChapter(WORLD) : createGame(WORLD, 1998, crypto.getRandomValues(new Uint32Array(1))[0], 'starter');
    if (!separateChapter()) {
      let readableStorage = true;
      try { getArchiveSelectionToken(localStorage); } catch { readableStorage = false; }
      if (!readableStorage) {
        sessionOnlySave = true;
        ui.saveNotice('Browser storage is unavailable. This new game is session only; keep the tab open.');
      } else {
        try {
          const expectedSelection = archive.preserveCurrent('before-new');
          const bundle: ArchiveBundle = {
            format: 'rising-tides-campaign', version: 1, name: 'New game', savedAt: Date.now(),
            campaign: serializeSave(next), ferry: null, freeRoam: null, activeMode: 'campaign', endings: [],
          };
          const activated = activateArchive(localStorage, WORLD, bundle, expectedSelection);
          prefix = activated.prefix;
          selectedToken = activated.selectionToken;
          sessionOnlySave = false;
        } catch (error) {
          ui.saveNotice(archiveErrorMessage(error) + ' Your current game has not changed.');
          return;
        }
      }
    }
  }
  preparationAfterTape = false;
  heldDeparture = undefined; currentStatement = undefined; pendingCredits = false;
  stopCapture('Shift changed');
  audio.clearRacing();
  audio.opening?.stop(); clearFerrySelection();
  state = next; activeSavePrefix = prefix; sessionSelectionToken = selectedToken;
  externalSaveConflict = false; checkpointSavePending = false;
  if (continuing) sessionOnlySave = false;
  ui.atlas.clearRoute(); ui.routeToHelipad(); ui.locker.waypoint = undefined; ui.storeWaypoint = undefined;
  ui.workshopWaypoint = false; ui.classifiedsWaypoint = false;
  if (recovered) ui.notify('Recovered your previous checkpoint. The unreadable save is preserved.', 'SAVE RECOVERED', 7, 'save-backup');
  updateCampaignTitle(state);
  root.classList.toggle('yard-rehearsal', !!state.yard);
  input.yardControls = !!state.yard||drivingFridayLift(state);
  yardHornUntil = 0;
  resumeInventory(true); syncHeldWeapon();
  // A loaded/new campaign starts clean; checkpoint recovery must retain a pending storage retry.
  storedWardrobeRevision = state.wardrobe.revision;
  started = true; searchExchangeHeard = false; homeQuietTime = 0; completionPending = null; confirmNewUntil = 0; lastEventId = state.eventSerial; radioPriority = 0;
  carRadio.newShift();
  ui.clearDialogue(!!state.yard); renderer.snapToPlayer(state); screen('game');
  audio.theme?.leaveTitle();
  audio.theme?.clear();
  if(rateChapter || state.retaliation || state.yard)audio.opening?.prepareChapter('m11');
  if (state.yard) {
    ui.setSaveStatus(state.retaliation?'DOCK THRESHOLD SAVED':'YARD REHEARSAL');
    return;
  }
  if (continuing) ui.setSaveStatus('CHECKPOINT READY');
  if (!continuing && !boardwalkVisit) audio.theme?.queue('opening', .20);
  if (!continuing && boardwalkVisit) ui.notify('Follow the lights along the promenade. Palace Pier is to the east.', 'WELCOME TO PALACE STRAND', 9, 'pier');
  if (!continuing) saveCheckpoint();
  else { ui.notify(objectiveFor(state, WORLD).title, 'SHIFT RESUMED', 5); }
}

function cityMenuHooks(): CityHooks {
  return { capture: () => { captureCheckpoint(state, WORLD); saveCheckpoint(); }, reward: () => false,
    emit: (_type, _key, extra) => { if (extra?.text) ui.notify(extra.text, 'CITY DISPATCH', 6); } };
}

function activeRadioStation() {
  const stations = availableStations(true,stageForChapter(chapterNumber(state.regional)));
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
  audio.play('radio-toggle');
  if (settings.radioEnabled) carRadio.wake();
  else { carRadio.pause(); audio.setMusicVolume(0); }
  applySettings(settings);
}

function openLocker(): void {
  if (!started || state.yard) return;
  if (state.safehouse.inside || state.venue) return;
  if (ui.screen === 'armory') { screen(ui.back()); return; }
  if (ui.screen !== 'game' && ui.screen !== 'pause') return;
  screen('armory');
  const equipped = state.arsenal.equipped;
  ui.locker.inspect(equipped === 'unarmed' ? ui.locker.selected : equipped, state);
}

function openBusinesses(id?: string): void {
  if (!started || state.yard) return;
  ui.showBusinesses(state, id);
  screen('businesses');
}

function openWeaponStore(id: string): void {
  const branch = weaponStore(id);
  if (!started || !branch || state.yard) return;
  const reason = storeAccessReason(state, branch);
  if (reason) { ui.notify(reason, 'BRASS & IRON', 5, 'anvil'); return; }
  if (ui.storeWaypoint?.id === branch.id) ui.storeWaypoint = undefined;
  screen('weapon-store');
  ui.weaponStore.open(branch.id, state);
  startAudio(); audio.store('door');
}

function openClothingStore(id: string): void {
  const store = clothingStore(id);
  if (!started || !store || state.yard) return;
  const reason = clothingAccessReason(state, store);
  if (reason) { ui.notify(reason, store.name.toUpperCase(), 5, clothierEmblems[store.id]); return; }
  if (ui.storeWaypoint?.id === store.id) ui.storeWaypoint = undefined;
  screen('clothing');
  ui.clothing.open(store.id, state);
  startAudio(); audio.store('door');
}

function clearPartnerRoute(): void {
  if (!state.partner?.tracked) return;
  state.partner.tracked = false;
  checkpointSavePending = true;
}
function clearOpenFileContactRoute(): void {
  if (state.openFile.tracked !== 'deal') return;
  state.openFile.tracked = null;
  state.openFile.revision = Math.min(1_000_000_000, state.openFile.revision + 1);
  checkpointSavePending = true;
}
function clearActivityRoutes(keepPartner = false, keepOpenFile = false): void {
  if (!keepPartner) clearPartnerRoute();
  if (!keepOpenFile) clearOpenFileContactRoute();
  ui.atlas.clearRoute();
  ui.workshopWaypoint = false;
  ui.classifiedsWaypoint = false;
  if (state.rail) state.rail.waypoint = null;
  if (!state.industrial.tracked || !trackIndustrial(state, null)) return;
  if (state.checkpoint.industrial) state.checkpoint.industrial.tracked = null;
  checkpointSavePending = true;
}

function routeToClothingStore(id?: string): void {
  const store = clothingStore(id);
  if (!started || !store || state.yard) return;
  const reason = storeRouteReason(state);
  if (reason) { ui.notify(reason, store.name.toUpperCase(), 6, clothierEmblems[store.id]); return; }
  clearActivityRoutes();
  ui.routeToHelipad();
  ui.storeWaypoint = store; ui.locker.waypoint = undefined; state.venueWaypoint = null;
  state.trackHome = false; state.city.trackedContractId = null;
  if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
  screen('game');
  ui.notify(`${store.address} · ${store.district}. Visit on foot to try on the collection.`, store.name.toUpperCase(), 6, clothierEmblems[store.id]);
}

function routeToWeaponStore(id?: string): void {
  if (!started || state.yard) return;
  const reason = storeRouteReason(state);
  if (reason) { ui.notify(reason, 'BRASS & IRON', 6, 'anvil'); return; }
  const branches = WEAPON_STORES.filter(branch => !branch.county || countyOpen(state));
  const branch = id ? branches.find(item => item.id === id) : [...branches].sort((a, b) =>
    Math.hypot(a.position.x - state.player.x, a.position.z - state.player.z) - Math.hypot(b.position.x - state.player.x, b.position.z - state.player.z))[0];
  if (!branch) return;
  clearActivityRoutes();
  ui.routeToHelipad();
  ui.storeWaypoint = branch; ui.locker.waypoint = undefined; state.venueWaypoint = null;
  state.trackHome = false; state.city.trackedContractId = null;
  if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
  screen('game');
  ui.notify(`${branch.name} · ${branch.address}. Visit the counter on foot.`, 'BRASS & IRON', 6, 'anvil');
}

ui.activityControls = () => longActivityControls(state, WORLD);
ui.onAction = (action, value) => {
  handleAction(action, value);
  // After the action, so a pause that silences gameplay sound does not cut the click.
  if (!QUIET_ACTIONS.has(action)) menuSound(BACK_ACTIONS.has(action) ? 'ui-back' : 'ui-select');
};
function poolAction(action: string, value?: string): void {
  if (!started) return;
  if (action === 'pool-close') { screen('game'); return; }
  if (action === 'pool-pick' && value) { ui.pool.pick(value, state); return; }
  if (action === 'pool-stake' && value) { ui.pool.stake(Number(value), state); return; }
  if (action === 'pool-start') {
    const result = poolCommand(state, WORLD, { kind: 'start', opponent: ui.pool.opponent, stake: ui.pool.wager });
    if (result.ok) screen('game'); else ui.pool.error(result.message);
    return;
  }
  const say = (result: { ok: boolean; message: string }) => { if (!result.ok && result.message) ui.notify(result.message, 'UNION TAPROOM', 4, 'pool-rack'); };
  if (action === 'pool-rematch' || action === 'pool-offer') say(poolCommand(state, WORLD, { kind: 'rematch', offer: action === 'pool-offer' }));
  else if (action === 'pool-leave') say(poolCommand(state, WORLD, { kind: 'leave' }));
  else if (action === 'pool-nudge') poolPlay.nudge(Number(value) || 0);
  else if (action === 'pool-strike') poolPlay.act('strike');
  else if (action === 'pool-pocket') poolPlay.act('pocket');
  else if (action === 'pool-guide') poolPlay.act('guide');
  else if (action === 'pool-place') poolPlay.act('place');
  else if (action === 'pool-concede') poolPlay.act('concede');
}
/** The Evening Register: the paper itself, or the kerbside sheet for the car in front of you. */
function openClassifieds(focus: { listing?: string; tab?: 'market' | 'garage' | 'book' } = {}): void {
  if (!started || state.yard) return;
  if (!state.mission.completed) { ui.notify('The motor classifieds open once the opening job is done.', 'EVENING REGISTER', 5, 'motor-ads'); return; }
  screen('classifieds'); ui.classifieds.open(state, focus);
  startAudio(); audio.play('forms');
}
function classifiedsSelection(action: string, value?: string): void {
  const command = ui.classifieds.handle(action, value, state); if (!command) return;
  const result = classifiedsAction(state, WORLD, command);
  const persisted = result.ok && command.kind !== 'drive' && saveCheckpoint();
  ui.classifieds.receipt(result, command, state, persisted);
  startAudio();
  if (!result.ok) { audio.play('fail'); return; }
  if (command.kind === 'track') {
    clearActivityRoutes(); ui.routeToHelipad();
    ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
    state.venueWaypoint = null; state.trackHome = false; state.city.trackedContractId = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    ui.classifiedsWaypoint = true;
    audio.play('pager');
  } else if (command.kind === 'untrack') ui.classifiedsWaypoint = false;
  else if (command.kind === 'drive') { screen('game'); audio.play('ignition'); }
  else if ((result.cost ?? 0) > 0) audio.store('purchase');
  else if ((result.cost ?? 0) < 0) audio.play('cash');
  else if (command.kind === 'offer' || command.kind === 'advertise' || command.kind === 'accept') audio.play('forms');
}
function handleAction(action: string, value?: string): void {
  campaignSelectionCurrent();
  if (started && externalSaveConflict && !['quit', 'save-archive', 'close', 'pause', 'guide', 'settings', 'performance', 'capture-export', 'capture-stop', 'reload'].includes(action)) {
    ui.setSaveStatus('CONTINUE CHANGED IN ANOTHER TAB', 'save-index');
    ui.saveNotice('Another tab changed Continue. Return to the main menu to choose the current campaign. This tab cannot overwrite it.');
    return;
  }
  if (action.startsWith('pool-')) { poolAction(action, value); return; }
  if (action === 'pager' || action.startsWith('pager-')) { pagerAction(action, value); return; }
  if (action === 'partner') { screen('partner'); ui.partner.render(state); return; }
  if (action === 'rivals') {
    if (!started || state.yard) return;
    screen('rivals'); ui.rivals.open(state); return;
  }
  if (action === 'open-file') {
    if (!started || state.yard) return;
    screen('open-file'); ui.openFile.open(state); return;
  }
  if (action === 'partner-command') {
    const actions: readonly string[] = ['invite', 'summon', 'follow', 'hold', 'defensive', 'passive', 'dismiss', 'track'];
    if (!value || !actions.includes(value)) return;
    const result = partnerOrder(state, WORLD, value as PartnerAction);
    ui.partner.feedback(result.ok ? '' : result.message);
    if (result.ok) {
      if (value === 'invite' || value === 'track' && state.partner?.tracked) {
        clearActivityRoutes(true);
        ui.storeWaypoint = undefined; ui.locker.waypoint = undefined; ui.routeToHelipad();
        ui.pager.phoneTarget = null; state.pager.tracked = null;
        state.trackHome = false; state.venueWaypoint = null;
        state.city.trackedContractId = null; state.businesses.trackedId = null;
        screen('game');
      } else if (value === 'summon') screen('game');
      // Lifecycle events save on their own; orders ride along with the next routine save.
    } else ui.notify(result.message, 'RIDE TOGETHER', 5, 'ride-crew');
    ui.partner.render(state); return;
  }
  if (action === 'atlas-follow') {
    if (started && ui.screen === 'map') {
      clearPartnerRoute();
      const destination = ui.atlas.routeSelection;
      if (destination && !destination.id.startsWith('open-file:')) clearOpenFileContactRoute();
      screen('game');
    }
    return;
  }
  if (action === 'traffic_pay' || action === 'traffic_refuse' || action === 'traffic_surrender') {
    if (!started || ui.screen !== 'game' || arsenal.opened) return;
    performTrafficStopAction(state, action === 'traffic_pay' ? 'pay' : action === 'traffic_refuse' ? 'refuse' : 'surrender', WORLD);
    input.clear(); pendingInteract = false; pendingCommand = false;
    return;
  }
  if (started && state.trafficLaw?.stop && TRAFFIC_STOP_BLOCKED_ACTIONS.has(action)) {
    screen('game');
    ui.notify('Resolve the traffic stop before starting work, travelling, or using a service.', 'TRAFFIC STOP', 6, 'citation');
    return;
  }
  if (action === 'open-file-command') {
    if (!started || !value || ui.screen !== 'open-file') return;
    const [command, gangId, extra] = value.split(':');
    if (extra !== undefined || !['trace', 'cancel', 'route-deal', 'inform'].includes(command)
      || command === 'inform' && !gangId || command !== 'inform' && gangId !== undefined) return;
    const result = openFileOrder(state, WORLD, command as OpenFileAction, gangId);
    ui.openFile.feedback(result.ok ? '' : result.message);
    if (result.ok) {
      if (command === 'trace' || command === 'route-deal') {
        clearActivityRoutes(true, true); ui.routeToHelipad();
        ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
        ui.pager.phoneTarget = null; state.pager.tracked = null;
        state.trackHome = false; state.venueWaypoint = null;
        state.city.trackedContractId = null; state.businesses.trackedId = null;
        screen('game');
      }
      saveCheckpoint();
    } else ui.notify(result.message, 'OPEN FILE', 6, 'case-file');
    ui.openFile.render(state); return;
  }
  if (action === 'rival-command') {
    if (!started || !value || ui.screen !== 'rivals') return;
    const [command, gangId, extra] = value.split(':');
    if (!gangId || extra !== undefined || !['mark', 'cancel', 'sell', 'expose', 'route-sell', 'route-expose'].includes(command)) return;
    const result = rivalOrder(state, WORLD, gangId, command as RivalAction);
    if (result.ok) {
      if (command === 'mark' || command === 'route-sell' || command === 'route-expose') {
        clearActivityRoutes(true); ui.routeToHelipad();
        ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
        ui.pager.phoneTarget = null; state.pager.tracked = null;
        state.trackHome = false; state.venueWaypoint = null;
        state.city.trackedContractId = null; state.businesses.trackedId = null;
        screen('game');
      }
      saveCheckpoint();
    } else ui.notify(result.message, 'UNDERWORLD RIVALS', 6, 'rival-ledger');
    ui.rivals.render(state); return;
  }
  if (action === 'classifieds') { openClassifieds(); return; }
  if (action === 'classifieds-clear-route') { ui.classifiedsWaypoint = false; return; }
  if (ui.screen === 'classifieds' && action.startsWith('classifieds-')) {
    if (action === 'classifieds-close') { screen(ui.back()); return; }
    classifiedsSelection(action, value); return;
  }
  if (action === 'workshop') {
    if (!started || state.yard) return;
    screen('workshop'); ui.workshop.open(state); return;
  }
  if (action === 'workshop-clear-route') { ui.workshopWaypoint = false; screen('game'); return; }
  if (action === 'workshop-route') {
    if (!started || state.yard || state.lottery.vacation.trip) return;
    const reason = storeRouteReason(state);
    if (reason) { ui.notify(reason.replace(/a store|the store/g, 'Bell Auto'), 'BELL AUTO', 6, 'bell-auto'); return; }
    clearActivityRoutes(); ui.routeToHelipad();
    ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
    state.venueWaypoint = null; state.trackHome = false; state.city.trackedContractId = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    ui.workshopWaypoint = true;
    screen('game');
    ui.notify('Park on Bell Auto’s south apron, step out, and use the service counter. Your collection is in Pause → Personal garage.', 'BELL AUTO', 7, 'bell-auto');
    return;
  }
  if (ui.screen === 'workshop' && action.startsWith('workshop-')) {
    if (action === 'workshop-close') { screen(ui.back()); return; }
    if (action === 'workshop-select' && value) { ui.workshop.select(value, state); return; }
    if (action === 'workshop-category' && (value === 'garage' || value === 'stock')) { ui.workshop.category(value, state); return; }
    if (action === 'workshop-section' && (value === 'overview' || value === 'paint' || value === 'tuning')) { ui.workshop.section(value, state); return; }
    if (action === 'workshop-paint' && value) { ui.workshop.choosePaint(value, state); return; }
    if (action === 'workshop-part' && value) { ui.workshop.choosePart(value, state); return; }
    if (action === 'workshop-reset') { ui.workshop.resetPreview(state); return; }
    if (action === 'workshop-release') { ui.workshop.beginRelease(state); return; }
    if (action === 'workshop-release-cancel') { ui.workshop.cancelRelease(state); return; }
    if (action === 'workshop-view' && (value === 'front' || value === 'rear' || value === 'side')) { ui.workshop.view(value); return; }
    if (action === 'workshop-turn-left' || action === 'workshop-turn-right') { ui.workshop.rotate(action === 'workshop-turn-left' ? -.4 : .4); return; }
    if (action === 'workshop-commit' && value) {
      const command = ui.workshop.action(value); if (!command) return;
      const result = workshopCommand(state, WORLD, command);
      const persisted = result.ok && saveCheckpoint();
      ui.workshop.receipt(result.message, result.ok, persisted); ui.workshop.render(state);
      if (result.ok) {
        startAudio(); audio.store(result.cost > 0 ? 'purchase' : 'equip');
        renderer.snapToPlayer(state);
      }
    }
    return;
  }
  if (action.startsWith('rail-')) {
    if (!started || state.yard || state.lottery.vacation.trip) return;
    if (action === 'rail-directory') { screen('map'); ui.showRailDirectory(); return; }
    if (action === 'rail-use') {
      if (state.rail?.ride) { interact(state, WORLD); screen('game'); }
      return;
    }
    if (action === 'rail-clear-route') { ensureRailTransit(state).waypoint = null; return; }
    if (action === 'rail-route') {
      const station = TRANSIT_STATIONS.find(stop => stop.id === value); if (!station) return;
      const reason = state.rail?.ride ? 'Leave the train before setting a walking route.'
        : railBoardingReason(state, true);
      if (reason) { ui.notify(reason, 'BAYLINK', 5, 'train'); return; }
      clearActivityRoutes();
      ensureRailTransit(state).waypoint = station.id;
      state.city.trackedContractId = null;
      if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
      state.venueWaypoint = null; state.trackHome = false;
      ui.storeWaypoint = undefined; ui.locker.waypoint = undefined; ui.routeToHelipad();
      screen('game'); ui.notify('Route set to ' + station.name + '. Park nearby and walk to the illuminated station lift.', 'BAYLINK · VESPER CIRCLE', 6, 'train');
    }
    return;
  }
  if (action === 'lottery') {
    if (!started || state.yard) return;
    const retailer = lotteryRetailer(state.venue?.venueId);
    screen('lottery');
    ui.lottery.open(state, retailer && !lotteryServiceReason(state, retailer.id) ? retailer.id : '');
    ui.lottery.setPersistenceBlocked(checkpointSavePending);
    return;
  }
  if (action === 'lottery-locations') {
    if (!started || state.lottery.vacation.trip) return;
    screen('venues'); ui.venues.filter('lottery'); ui.venues.directory(state); return;
  }
  if (action === 'lottery-ferry') {
    if (!started || !state.lottery.vacation.vouchers || state.lottery.vacation.trip) return;
    const routeReason = storeRouteReason(state);
    if (routeReason) { ui.notify(routeReason.replace(/a store|the store/g, 'the ferry'), 'HOLIDAY ROUTE', 7, 'ferry'); return; }
    clearActivityRoutes();
    ui.routeToHelipad(); ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
    state.venueWaypoint = 'saltwind-departure'; state.trackHome = false; state.city.trackedContractId = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    screen('game');
    ui.notify(`${state.venue ? 'Leave the shop, then follow' : 'Follow'} your route to the outdoor ticket window at South Ferry. Park and board on foot.`, 'YOUR SALTWIND HOLIDAY', 9, 'ferry');
    return;
  }
  if (ui.screen === 'lottery' && action.startsWith('lottery-')) {
    if (action === 'lottery-close') { screen(ui.back()); return; }
    if (action === 'lottery-product' && value) { ui.lottery.select(value, state); return; }
    if (action === 'lottery-wallet') { ui.lottery.showWallet(state); return; }
    if (action === 'lottery-ticket' && value) { ui.lottery.selectTicket(Number(value), state); return; }
    if (!started || !value || !['lottery-buy', 'lottery-reveal', 'lottery-claim'].includes(action)) return;
    if (checkpointSavePending && !saveCheckpoint()) {
      ui.lottery.setPersistenceBlocked(true);
      ui.lottery.receipt('The previous receipt is still waiting to save. Keep this session open; no further payment was taken.', false);
      ui.lottery.render(state); return;
    }
    const command = action.slice('lottery-'.length) as 'buy' | 'reveal' | 'claim';
    const result = lotteryCommand(state, WORLD, ui.lottery.retailerId, command, value);
    const persisted = !result.ok || saveCheckpoint();
    ui.lottery.setPersistenceBlocked(!persisted || checkpointSavePending);
    ui.lottery.receipt(result.message + (result.ok && !persisted ? ' This receipt is held in this session while saving retries. Keep the tab open.' : ''), result.ok && persisted, result.ticketId);
    ui.lottery.render(state);
    startAudio();
    if (command === 'reveal' && result.ok) audio.play('interact');
    else audio.store(result.ok ? 'purchase' : 'decline');
    return;
  }
  if (action === 'helipad-clear-route') { ui.routeToHelipad(); screen('game'); return; }
  if (action === 'helipad-route') {
    const pad = HELIPADS.find(site => site.id === value);
    if (!started || !pad || state.yard) return;
    const reason = storeRouteReason(state);
    if (reason) { ui.notify(reason.replace(/\bstore\b/g, 'helipad'), 'FLIGHT ROUTE', 6, 'helicopter'); return; }
    if (!ui.routeToHelipad(pad.id)) return;
    clearActivityRoutes();
    ui.storeWaypoint = undefined; ui.locker.waypoint = undefined; state.venueWaypoint = null;
    state.trackHome = false; state.city.trackedContractId = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    screen('game');
    ui.notify(pad.description, pad.name.toUpperCase(), 6, 'helicopter');
    return;
  }
  if (ui.screen === 'restaurant' && action.startsWith('restaurant-')) {
    if (action === 'restaurant-close') { screen('game'); return; }
    if (action === 'restaurant-select' && value) { ui.restaurants.select(value, state); return; }
    if (action === 'restaurant-category' && value) { ui.restaurants.category(value, state); return; }
    if (action !== 'restaurant-buy' || !started) return;
    const result = restaurantCommand(state, WORLD, ui.restaurants.venueId, value ?? ui.restaurants.selected);
    const persisted = !result.ok || saveCheckpoint();
    ui.restaurants.update(state);
    ui.restaurants.receipt(result.message + (result.ok && !persisted
      ? ' This order is kept in this session, but your browser could not save it. Keep this tab open.' : ''), result.ok);
    startAudio(); audio.store(result.ok ? 'purchase' : 'decline');
    return;
  }
  if (action === 'venues' || action === 'restaurants' || action === 'nightlife') {
    if (!started || state.yard) return;
    screen('venues'); ui.venues.filter(action === 'restaurants' ? 'food' : action === 'nightlife' ? 'tonight' : 'all'); ui.venues.directory(state); return;
  }
  if (action === 'venue-filter') { ui.venues.filter(value); return; }
  if (action === 'nightlife-route') {
    if (!started || state.yard || !NIGHTLIFE_SPOTS.some(spot => spot.id === value)) return;
    screen('map'); ui.atlas.show(state, [], 'nightlife:' + value); return;
  }
  if (action === 'venue-clear-route') { state.venueWaypoint = null; screen('game'); return; }
  if (action === 'venue-route') {
    const venue = venueById(value);
    if (!started || !venue) return;
    const reason = venueAccessReason(state, true) ?? venueEntryReason(state, venue);
    if (reason) { ui.notify(reason, 'OPEN DOORS', 6, 'door'); return; }
    clearActivityRoutes();
    ui.routeToHelipad();
    state.venueWaypoint = venue.id;
    ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
    state.trackHome = false; state.city.trackedContractId = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    screen('game');
    ui.notify(`${venue.address}. Look for the lit doorway and enter on foot.`, venue.name.toUpperCase(), 6, venueEmblem(venue));
    return;
  }
  if (action === 'store-locations') {
    if (!started || state.yard) return;
    screen('map'); ui.showStoreDirectory(value === 'weapons'); return;
  }
  if (action === 'clothing-route') { routeToClothingStore(value); return; }
  if (ui.screen === 'clothing' && action.startsWith('clothing-')) {
    if (action === 'clothing-close') { screen('game'); return; }
    if (action === 'clothing-select' && value) { ui.clothing.select(value, state); return; }
    if (action === 'clothing-category' && (value === 'collection' || value === 'wardrobe')) { ui.clothing.category(value, state); return; }
    if (action === 'clothing-edit' && (value === 'mara' || value === 'kian' || value === 'all')) { ui.clothing.edit(value, state); return; }
    if (action === 'clothing-view' && (value === 'front' || value === 'back')) { ui.clothing.view(value); return; }
    if (action === 'clothing-turn-left' || action === 'clothing-turn-right') { ui.clothing.rotate(action === 'clothing-turn-left' ? -.4 : .4); return; }
    const command = action.slice('clothing-'.length) as ClothingAction;
    if (command !== 'buy' && command !== 'equip') return;
    const result = clothingStoreCommand(state, WORLD, ui.clothing.storeId, ui.clothing.selected, command);
    const persisted = !result.ok || saveCheckpoint();
    ui.clothing.render(state);
    ui.clothing.receipt(result.message + (result.ok && !persisted
      ? ' Session only: your browser could not save this wardrobe change. Keep this tab open to retain your clothes and balance.' : ''), result.ok, persisted);
    startAudio(); audio.store(result.ok ? command === 'equip' ? 'equip' : 'purchase' : 'decline');
    return;
  }
  if (action === 'store-nearest' || action === 'store-route') { routeToWeaponStore(action === 'store-route' ? value : undefined); return; }
  if (action === 'store-clear-route') { ui.storeWaypoint = undefined; screen('game'); return; }
  if (ui.screen === 'weapon-store' && action.startsWith('store-')) {
    if (action === 'store-close') { screen('game'); return; }
    if (action === 'store-select' && value) { ui.weaponStore.select(value, state); return; }
    if (action === 'store-category' && value) { ui.weaponStore.category(value, state); return; }
    if (action === 'store-turn-left' || action === 'store-turn-right') { ui.weaponStore.rotate(action === 'store-turn-left' ? -.34 : .34); return; }
    const command = action.slice('store-'.length) as StoreAction;
    if (!(['buy', 'ammo', 'fill', 'equip', 'armor', 'health'] as StoreAction[]).includes(command)) return;
    const result = weaponStoreCommand(state, WORLD, ui.weaponStore.branchId, ui.weaponStore.selected, command);
    let persisted = true;
    if (result.ok) { persisted = saveCheckpoint(); syncHeldWeapon(); }
    ui.weaponStore.render(state);
    ui.weaponStore.receipt(result.message + (result.ok && !persisted
      ? ' Session only: your browser could not save this purchase. Keep this tab open to retain your equipment and balance.' : ''), result.ok, persisted);
    startAudio(); audio.store(result.ok ? command === 'equip' ? 'equip' : 'purchase' : 'decline');
    return;
  }
  if (started && state.yard) {
    if ((action === 'yard-restart' || action === 'recover') && !state.retaliation) { begin(false, true); return; }
    if (ui.screen === 'game') {
      if (action === 'yard-switch') pendingInteract = true;
      if (action === 'yard-call') pendingYardCall = true;
      if (action === 'yard-crew') pendingCrewHorn = true;
    }
  }
  if (ui.screen === 'cabinet' && (action === 'cabinet-store' || action === 'cabinet-take')) {
    if (value && transferCabinetItem(state, value, action === 'cabinet-store')) {
      captureCheckpoint(state, WORLD); saveCheckpoint(); ui.showCabinet(state, value); audio.home('cabinet');
    }
    return;
  }
  if (action === 'businesses') { openBusinesses(value); return; }
  if (action.startsWith('business-')) {
    if (!started || state.yard || ui.screen !== 'businesses') return;
    const business = businessDefinition(value ?? ui.businessSelection);
    if (!business) return;
    if (action === 'business-select') { ui.showBusinesses(state, business.id); return; }
    if (action === 'business-route') {
      const run = state.businesses.active;
      if (state.city.active || !cityCanStart(state, true) || run && (run.businessId !== business.id || !run.suspended)) {
        screen('game');
        ui.notify('Finish or leave your current activity before routing to an office. Your current destination is still selected.', 'COMPANY DISPATCH', 6, 'work-ticket');
        return;
      }
      state.businesses.trackedId = business.id; state.businesses.revision++;
      clearActivityRoutes();
      ui.routeToHelipad();
      state.trackHome = false; state.city.trackedContractId = null; ui.locker.waypoint = undefined; ui.storeWaypoint = undefined; state.venueWaypoint = null;
      saveCheckpoint(); screen('game'); return;
    }
    const command = action.slice('business-'.length) as BusinessAction;
    if (!(['buy', 'start', 'repeat', 'collect', 'retry', 'abandon'] as BusinessAction[]).includes(command)) return;
    // Paused menu input still goes through the core transaction and checkpoint gate.
    if (!businessCommand(state, WORLD, business.id, command)) {
      ui.showBusinesses(state, business.id); return;
    }
    if (command === 'start' || command === 'repeat' || command === 'retry') {
      clearActivityRoutes();
      ui.routeToHelipad();
      state.trackHome = false; state.city.trackedContractId = null; ui.locker.waypoint = undefined; ui.storeWaypoint = undefined; state.venueWaypoint = null;
      completionPending = null; ui.clearDialogue();
    }
    saveCheckpoint();
    if (command === 'buy' || command === 'collect') ui.showBusinesses(state, business.id);
    else screen('game');
    return;
  }
  if (ui.screen === 'map' && action === 'home-route') {
    clearActivityRoutes();
    ui.routeToHelipad();
    state.trackHome = !state.trackHome; state.venueWaypoint = null;
    if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
    ui.locker.waypoint = undefined; ui.storeWaypoint = undefined; screen('game'); return;
  }
  if (ui.screen === 'map' && action === 'home-replay' && state.safehouse.stage !== 'waiting') {
    screen('game'); ui.queueDialogue(HOME_CALL, false, 'home_call'); return;
  }
  if (action === 'armory') openLocker();
  if (ui.screen === 'armory') {
    if (action === 'supply-route') {
      const lead = supplyLead(state, ui.locker.selected);
      if (!lead.site) return;
      clearActivityRoutes();
      ui.routeToHelipad();
      ui.locker.waypoint = ui.locker.waypoint === lead.site ? undefined : lead.site;
      ui.storeWaypoint = undefined; state.venueWaypoint = null;
      if (state.businesses.trackedId) { state.businesses.trackedId = null; state.businesses.revision++; }
      screen('game'); return;
    }
    if (action === 'inspect-weapon' && isWeapon(value)) ui.locker.inspect(value, state);
    if (action === 'turn-left' || action === 'turn-right') ui.locker.rotate(action === 'turn-left' ? -.34 : .34);
    if (action === 'equip-weapon' || action === 'holster') {
      if (!equipWeapon(state, action === 'holster' ? 'unarmed' : ui.locker.selected)) return;
      // The street-supply locker and the catalog share one trigger hand.
      state.combat.equipped = 'unarmed';
      if (state.arsenal.inventoryRevision !== storedInventoryRevision) saveCheckpoint();
      screen('game');
    }
  }
  if (action === 'arsenal') { setArsenal(!arsenal.opened); return; }
  if (action === 'arsenal-close') { setArsenal(false); return; }
  if (action === 'arsenal-category') { arsenal.category(value ?? ''); return; }
  if (action === 'arsenal-equip') { arsenal.equip(value); return; }
  if (action === 'weapon-slot' && ui.screen === 'game' && !state.player.vehicleId) {
    const slot = Number(value); if (Number.isInteger(slot) && slot >= 0 && slot < WEAPON_ORDER.length) pendingWeaponSlot = slot;
  }
  if (action === 'start') {
    if (!yardLab && hasStoredCheckpoint() && performance.now() > confirmNewUntil) {
      confirmNewUntil = performance.now() + 5000;
      const button = document.querySelector<HTMLElement>('#start-btn')!;
      button.innerHTML = `<span>${separateChapter() ? 'START A NEW GAME? CLICK AGAIN' : 'KEEP COPY &amp; START NEW GAME'}</span>${sign(separateChapter() ? 'reset' : 'save-backup')}`;
      if (!separateChapter()) ui.saveNotice('Your current game will be backed up under Load Game → Backups.', 'save-backup');
      setTimeout(() => { if (ui.screen === 'title') ui.setHasSave(); }, 5000);
      return;
    }
    begin(false, yardLab);
  }
  if (action === 'boardwalk') {
    const destination = new URL(location.href);
    if(boardwalkVisit)destination.searchParams.delete('chapter');else destination.searchParams.set('chapter','palace-boardwalk');
    location.assign(destination.href);return;
  }
  if(action==='storm-help'&&(value==='clinic'||value==='union'||value==='gate'||value==='defer')){
    if(startPreparation(state,value)){captureCheckpoint(state,WORLD);saveCheckpoint();screen('game');}
    else ui.notify('Finish or defer your current work. Completed shifts are recorded in the journal.','PREPARATION',5);
    return;
  }
  if(action==='storm-start'){
    const previous=state.checkpoint;
    if(canStartStorm(state)&&startStorm(state,crypto.randomUUID())){
      captureCheckpoint(state,WORLD);
      if(saveCheckpoint()){updateCampaignTitle(state);screen('game');}
      else {delete state.regional!.storm;state.checkpoint=previous;ui.notify('The October 30 save is still available. Try again.','SAVE UNAVAILABLE',7, 'save-damaged');}
    }else ui.notify('Finish or leave the current job before starting the storm.','FOUNDERS’ NIGHT',5);
    return;
  }
  if(action==='storm-destination'&&state.regional?.storm?.sealed&&value&&Object.hasOwn(FERRY_OPTIONS,value)){
    const route=FERRY_OPTIONS[value as FerryDestination];
    if(state.regional.finale||state.regional.sandboxFerry)return;
    selectFerryDestination(value as FerryDestination);
    root.querySelector('#storm-destination-description')!.textContent=route.place+' · '+route.detail;
    const button=root.querySelector<HTMLButtonElement>('#ending-confirm')!;button.textContent='Commit to '+route.title;button.hidden=false;
    return;
  }
  if(action==='storm-map-back'){clearFerrySelection();return;}
  if(action==='ending-confirm'&&selectedEnding&&ui.screen==='campaign'&&state.regional?.storm?.sealed&&!state.regional.finale){
    try{const route=selectedEnding,next=commitFerryRoute(localStorage,WORLD,state.regional.storm.id,route,activeSavePrefix);
      changeCampaignState(next,activeSavePrefix,'game');ui.missionBanner('ACT VI',FERRY_OPTIONS[route].title,'',ENDINGS[route]);}
    catch{ui.notify('Your ferry arrival is still available. Try the destination again.','SAVE UNAVAILABLE',6, 'save-damaged');}return;
  }
  if((action==='ending-replay'||action==='ending-sandbox')&&state.regional?.finale?.credits){
    const id=state.regional.storm!.id,base=campaignPrefix(activeSavePrefix);
    try{
      if(action==='ending-replay'){
        const next=loadFerryArrival(localStorage,WORLD,id,base);saveFinaleChange(localStorage,next,WORLD,base);
        leaveFerrySandbox(localStorage,base);changeCampaignState(next,base,'campaign');
      }else{const copy=openFerrySandbox(localStorage,WORLD,id,base);changeCampaignState(copy.state,copy.prefix,'game');}
    }catch{ui.notify('Your completed ending is still available. Retry from the credits.','SAVE UNAVAILABLE',6, 'save-damaged');}
    return;
  }
  if(action==='ending-leave-sandbox'&&state.regional?.sandboxFerry){
    const base=campaignPrefix(activeSavePrefix);
    try{captureCheckpoint(state,WORLD);if(!saveCheckpoint())return;
      const original=loadCheckpoint(localStorage,WORLD,base).state;if(!original)throw Error();
      leaveFerrySandbox(localStorage,base);changeCampaignState(original,base,'campaign');
    }catch{ui.notify('The campaign save could not be read. Your free roam is still available.','SAVE UNAVAILABLE',6, 'save-damaged');}return;
  }
  if (action === 'continue') begin(true);
  if (action === 'save-archive') {
    // A preview is the checkpoint the player will actually keep. Freeze first,
    // then capture through the same rules as ordinary game saving.
    screen('save-archive');
    if (started && !separateChapter() && !externalSaveConflict && !state.trafficLaw?.stop && state.recoveryTimer <= 0 && state.player.health > 0)
      saveCheckpoint();
    archive.open(); return;
  }
  if (action === 'clear-supply') { ui.locker.waypoint = undefined; screen('game'); }
  if (action === 'city-cancel' && cancelCityContract(state, cityMenuHooks())) screen('game');
  if (action === 'resume') screen('game');
  if (action === 'pause') screen('pause');
  if (action === 'map') screen(ui.screen === 'map' ? 'game' : 'map');
  if (action === 'guide') screen('guide');
  if (action === 'campaign') screen('campaign');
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
  if (action === 'quit') {
    // Keep the live session and its retry loop when storage is unavailable.
    // Otherwise Continue would silently replace it with the older disk save.
    if (started && !externalSaveConflict && inventoryNeedsSave() && !saveCheckpoint()) return;
    stopCapture('Returned to main menu'); started = false; input.yardControls = false;
    root.classList.remove('yard-rehearsal');
    audio.clearRacing(); audio.theme?.clear(); ui.clearDialogue(!!state.yard); screen('title');
  }
  if (action === 'radio') toggleRadio();
  if (action === 'radio-menu' && started) screen('radio');
  if (action === 'radio-station') {
    const station = availableStations(true,stageForChapter(chapterNumber(state.regional))).find(item => item.id === value);
    if (station) { tuneRadio(station.id); screen('game'); }
  }
  if (action === 'protagonist-switch') { if (!state.venue?.pool) changeProtagonist(); }
  if (started && (action === 'industrial-next' || action === 'industrial-track' || action === 'industrial-clear')) {
    if (action !== 'industrial-clear' && !industrialAvailable(state)) { ui.notify('Finish the current activity, step outside and lose the heat before taking a work route.', 'INDUSTRIAL WORK', 6, 'work-ticket'); return; }
    const offers = industrialOffers(state);
    const id = action === 'industrial-clear' ? null : action === 'industrial-track' ? value ?? null : offers.find(job => !job.repeatable)?.id ?? offers[0]?.id ?? null;
    if (trackIndustrial(state, id)) {
      if (id) clearPartnerRoute();
      ui.atlas.clearRoute();
      if (state.rail) state.rail.waypoint = null;
      ui.routeToHelipad(); ui.locker.waypoint = undefined; ui.storeWaypoint = undefined;
      state.trackHome = false; state.venueWaypoint = null; state.city.trackedContractId = null; state.businesses.trackedId = null;
      captureCheckpoint(state, WORLD); saveCheckpoint(); screen('game');
      ui.notify(id ? `${industrialMission(id)?.title} · drive to the work board and sign on foot.` : 'Industrial route cleared.', 'INDUSTRIAL WORK', 7, 'work-ticket');
    }
  }
  if (action === 'industrial-leave' && leaveCurrentActivity(state, WORLD)) { ui.clearDialogue(); saveCheckpoint(); screen('game'); }
  if (action === 'rampage-leave' && leaveCurrentActivity(state, WORLD)) { ui.clearDialogue(); saveCheckpoint(); screen('game'); }
  if ((action === 'rare-leave' || action === 'race-leave') && leaveCurrentActivity(state, WORLD)) { audio.clearRacing(); ui.clearDialogue(); saveCheckpoint(); screen('game'); }
  if (action === 'rare-pause' && pauseCurrentActivity(state, WORLD)) { ui.clearDialogue(); saveCheckpoint(); screen('game'); }
  if (action === 'recover') { heldDeparture=undefined;stopCapture('Checkpoint restored'); audio.clearRacing(); audio.theme?.clear(); if (state.rampage.active || state.rare.active || state.racing.active) leaveCurrentActivity(state, WORLD); resetCheckpoint(state, WORLD, true); resumeInventory(); syncHeldWeapon(); renderer.snapToPlayer(state); completionPending = null; ui.clearDialogue(); screen('game'); }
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
}
ui.onSettings = applySettings;
input.onPause = () => {
  if (ui.screen === 'save-archive' && archive.cancel()) { menuSound('ui-back'); return; }
  if (arsenal.opened) { setArsenal(false); menuSound('ui-back'); return; }
  if (ui.screen === 'title') return;
  if (ui.screen === 'game') { screen('pause'); menuSound('ui-select'); }
  else { screen(ui.back()); menuSound('ui-back'); }
};
// Keyboard, D-pad and stick focus moves tick; a click's own focus change does not.
root.addEventListener('pointerdown', () => { lastPointerDown = performance.now(); }, { capture: true, signal: lifecycle.signal });
root.addEventListener('click', event => {
  if (ui.screen !== 'title' || (event.target as Element).closest('[data-action]')) return;
  startAudio();
  audio.setScorePlaying(true);
  audio.theme?.playTitle();
}, { signal: lifecycle.signal });
root.addEventListener('focusin', () => {
  const now = performance.now();
  if ((ui.screen !== 'game' || arsenal.opened) && now - lastPointerDown > 400 && now - lastMenuSound > 250) menuSound('ui-move');
}, { signal: lifecycle.signal });
function changeProtagonist(): void {
  if (!started || arsenal.opened || externalSaveConflict) return;
  if (!switchProtagonist(state, WORLD)) return;
  ui.routeToHelipad();
  input.clear(); ui.clearDialogue(); completionPending = null; syncHeldWeapon();
  renderer.snapToPlayer(state); saveCheckpoint(); screen('game');
  // Pages for the other lead waited quietly; switching to them plays one summary.
  const waiting = pagerUnread(state);
  if (waiting) { audio.pagerAlert(); ui.pager.summary(waiting); }
}
input.onProtagonist = changeProtagonist;
input.onPager = () => pagerAction('pager');
input.onMap = () => { if (started && !state.yard && ['game', 'map'].includes(ui.screen)) { screen(ui.screen === 'map' ? 'game' : 'map'); return true; } return false; };
input.onLocker = openLocker;
input.onArsenal = () => setArsenal(!arsenal.opened);
input.onRadio = () => { if (started && ui.screen === 'game') toggleRadio(); };
input.onTune = direction => {
  if (!started || ui.screen !== 'game' || !state.player.vehicleId) return;
  const stations = availableStations(true,stageForChapter(chapterNumber(state.regional)));
  const index = stations.indexOf(activeRadioStation());
  tuneRadio(stations[(index + direction + stations.length) % stations.length].id);
};
input.onZoom = delta => { if (renderer && ui.screen === 'game' && state.venue?.pool) { poolPlay.nudge(delta); return; } if (renderer && ui.screen === 'game') renderer.zoom = Math.max(.72, Math.min(1.55, renderer.zoom + delta * .07)); };
input.onAtlasInput = (x, y, zoom, center, pin) => ui.screen === 'map' && ui.atlas.gamepad(x, y, zoom, center, pin);
input.onNavigate = direction => {
  const focused = document.activeElement;
  if (arsenal.opened) arsenal.navigate(direction); else ui.navigateMenu(direction);
  // A slider, list or scroll step keeps focus, so the focus listener does not hear it.
  if (document.activeElement === focused) menuSound('ui-move');
};
input.onActivate = () => {
  const focused = document.activeElement as HTMLElement | null;
  if (arsenal.opened) arsenal.activate(); else ui.activateMenuSelection();
  // Buttons with an action click through ui.onAction; toggles and lists do not.
  if (!focused?.closest('[data-action]')) menuSound('ui-select');
};
input.onBack = () => {
  if (input.onBinding) { input.onBinding = null; ui.updateSettings(settings); return; }
  input.onPause();
};
input.attachTouch(ui.touchRoot);

function hasStoredCheckpoint(): boolean {
  try { return [0, 1, 2].some(slot => localStorage.getItem((separateChapter() ? chapterPrefix : getCurrentArchivePrefix(localStorage, WORLD)) + slot) !== null); }
  catch { return false; }
}

function speakAtDock(cue: RateCue): void {
  // The horn, the forks and the driver's inputs take effect immediately. Only current lines belong in the cab.
  if((cue==='m11_call'||cue==='m11_clear') && ui.crownRadioSpeaking)return;
  ui.queueDialogue([rateLine(cue)],true,cue);
}
/** Spoken scenes for the van and the bank: the recorded master when there is one, timed captions otherwise.
 *  A scene given a place is heard from it: the sealed truck's loudspeaker, the crew at the breached doors. */
function crownScene(scene: string, at?: Vec2): void {
  const turns = HEIST_TAKES[scene];
  if (turns?.length) { ui.queueRecordedDialogue('late-drop-' + scene, heistRecording(scene), turns, at); return; }
  const lines = HEIST_SCRIPT[scene];
  if (lines?.length) ui.queueDialogue(lines);
}
const DOOR_NOTES: Record<string, string> = {
  ca_dented: 'The rear doors are dented. Keep hitting them.',
  ca_buckled: 'The doors are buckling at the seam.',
  ca_hinges: 'The hinges are going. Don’t stop now.',
};
/** A sealed Crown truck and the bank job score as pursuit: the main theme's tension edit. */
function scoreHeat(current: GameState): WantedPhase {
  const heat = themeHeat(current);
  return heat === 'clear' && (heistThemeHot(current) || armoredThemeHot(current) || slackThemeHot(current) || !!current.noScript?.active) ? 'pursuit' : heat;
}
/** Slack Water (docs/54): Nettie's pages, spoken scenes, instrument sounds and the split. */
const SLACK_CUES: Record<string, readonly [file: string, level: number]> = { tick: ['knock', .7], trunk: ['boot', .9], siren: ['siren', .8], boom: ['safe-blast', 1], shot: ['shot', 1], fire: ['petrol-fire', .9] };
/** A recording that opens a spoken scene: the place the scene happens in, under the first line. */
const SLACK_SCENE_SFX: Record<string, readonly [file: string, level: number]> = {
  sw2_pole: ['pole', .55], sw2_wire: ['tap', .55], sw3_dial: ['modem', .5], sw4_quay: ['quay', .5], sw4_found: ['pipe', .5],
  sw6_start: ['crane', .5], sw6_stranger: ['container-open', .8], sw6_dale: ['container-open', .8], sw6_left: ['container-shut', .9], sw6_luis: ['clinic', .5],
  sw7_ambush: ['ambush', .9], sw7_ambush_warned: ['ambush', .9], sw7_drive_1: ['skid', .6], sw7_luis: ['clinic', .5],
  sw8_sit: ['terminal', .5], sw8_raid: ['ransacked', .5],
  sw9_blow: ['fuel-dock', .9], sw9_room_hand: ['hook-chain', .5], sw9_room_cards: ['hook-chain', .5], sw9_room_debt: ['hook-chain', .5], sw9_cut: ['chain-cut', .8],
  sw10_start: ['fireworks', .5], sw10_wire: ['alarm-hum', .5], sw10_found: ['fireworks', .5], sw10_choice: ['flood', .7],
  sw10_sluice_milo: ['sluice', .7], sw10_sluice_iggy: ['sluice', .7], sw10_sluice_alone: ['sluice', .7],
  sw10_door_milo: ['door-night', .6], sw10_door_dale: ['door-night', .6], sw10_door_nettie: ['radio-room', .5],
};
function slackEvent(event: GameEvent): void {
  const text = event.text ?? '', ref = event.ref ?? '';
  switch (event.key) {
    case 'sw_paged': audio.play('pager'); ui.notify(text, 'PAGER', 9); saveCheckpoint(); break;
    case 'sw_open': audio.theme?.queue('opening', 1.2); ui.missionBanner('SLACK WATER', text, 'Job ' + ref + ' of 10'); break;
    case 'sw_say': {
      const place = SLACK_SCENE_SFX[ref]; if (place) void audio.slackEffect(place[0], place[1]);
      const takes = slackTakes(ref, state.slack.ledger);
      if (takes.length) { for (const take of takes) ui.queueRecordedDialogue('slack-water-' + take.name, take.file, take.turns); break; }
      const lines = slackScene(ref, state.slack.ledger);
      if (lines.length) ui.queueDialogue(lines);
      break;
    }
    case 'sw_note': audio.play('notice'); ui.notify(text, ref || 'SLACK WATER', 7); break;
    case 'sw_fx': { const cue = SLACK_CUES[ref]; if (cue) void audio.slackEffect(cue[0], cue[1]); else if (ref === 'page') audio.play('pager'); break; }
    case 'sw_done': audio.play('cash', .2); questSuccessSound(.6); ui.missionBanner('SLACK WATER', text, event.value ? slackMoney(event.value) + ' split' : 'No money in it'); saveCheckpoint(); break;
  }
}
// The terminal is typed by hand. While it is open the keyboard belongs to it, Escape included.
window.addEventListener('keydown', event => {
  if (state.slack?.bench?.kind !== 'terminal' || ui.screen !== 'game' || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length !== 1 && !['Enter', 'Backspace', 'Escape'].includes(event.key)) return;
  event.preventDefault(); event.stopImmediatePropagation();
  if (slackKey(state, event.key)) audio.play('interact');
}, true);
/** Crown Armored and The Late Drop: pages, receipts, spoken scenes and the score's hot points. */
function crownEvent(event: GameEvent): void {
  const key = event.key, text = event.text ?? '';
  const at = event.x !== undefined && event.z !== undefined ? { x: event.x, z: event.z } : undefined;
  if (Object.hasOwn(HEIST_SCRIPT, key)) crownScene(key, key === 'ca_lockdown' || key === 'ca_breached' ? at : undefined);
  switch (key) {
    case 'ca_sighted': audio.play('notice'); ui.notify(text, 'POLICE SCANNER', 7); break;
    case 'ca_alarm': audio.play('alert', 0, at, { strength: .8 }); radioPriority = Math.max(radioPriority, 5); ui.notify(text, 'CROWN ARMORED', 6); break;
    case 'ca_lockdown': audio.play('metal-impact', 0, at); ui.notify(text, 'CROWN ARMORED', 7); break;
    case 'ca_dented': case 'ca_buckled': case 'ca_hinges':
      audio.play('metal-impact', 0, at); ui.notify(`${DOOR_NOTES[key]} ${event.value ?? 0}%`, 'REAR DOORS', 3); break;
    case 'ca_port': audio.play('door', 0, at, { strength: .5 }); break;
    case 'ca_response': audio.play('alert', 0, at); radioPriority = Math.max(radioPriority, 5); ui.notify(text, 'CROWN RESPONSE', 6); break;
    case 'ca_breached': audio.play('wreck', 0, at, { strength: .6 }); ui.notify(text, 'CROWN ARMORED', 6); break;
    case 'ca_badge': audio.play('pickup'); ui.notify(text, 'ROUTE NINE', 7); break;
    case 'ca_bag': audio.play('pickup', 0, at); ui.notify(text, 'CASH BAG', 4); break;
    case 'ca_dye': audio.play('explosion', 0, at, { strength: .2 }); ui.notify(text, 'DYE PACK', 5); break;
    case 'ca_ping': audio.play('notice'); ui.notify(text, 'TRANSPONDER', 5); break;
    case 'ca_stripped': audio.play('interact'); ui.notify(text, 'TRANSPONDER', 4); break;
    case 'ca_blocked': ui.notify(text, 'AUGIE', 4); break;
    case 'ca_drop':
      audio.play('cash'); questSuccessSound(.3); saveCheckpoint();
      if (event.ref === 'first') { crownScene('ca_drop_first'); ui.missionBanner('SCORE', 'Crown Armored', text); }
      else ui.notify(text, 'BRINE SHIP REPAIR · DRUM SIX', 8);
      break;
    case 'ca_installment': audio.play('cash', .4); saveCheckpoint(); break;
    case 'ca_forfeit': audio.play('fail'); ui.notify(text, 'CROWN ARMORED', 6); saveCheckpoint(); break;
    case 'ca_escaped': case 'ca_cleared': ui.notify(text, 'CROWN ARMORED', 6); break;
    case 'hx_paged': case 'hx_drop_paged': saveCheckpoint(); break;
    case 'hx_call': audio.theme?.queue('opening', 1.2); ui.missionBanner('THE LATE DROP', 'Vesper Mutual', 'Case the bank if you like, then hand Kian the wheel.'); saveCheckpoint(); break;
    case 'hx_rally': audio.play('door'); saveCheckpoint(); break;
    case 'hx_car_lost': ui.notify(text, 'THE LATE DROP', 6); saveCheckpoint(); break;
    case 'hx_inside': ui.notify(text, 'VESPER MUTUAL', 5); break;
    case 'hx_cased': audio.play('interact'); ui.notify(text, `CASED · ${event.value ?? 0} OF 3`, 7); break;
    case 'hx_badge': audio.play('door'); break;
    case 'hx_takeover': audio.play('alert', .2); radioPriority = Math.max(radioPriority, 8); ui.notify(text, 'VESPER MUTUAL', 6); break;
    case 'hx_key': audio.play('pickup'); break;
    case 'hx_hit': audio.play('hit'); ui.notify(text, 'DUAL CONTROL', 6); break;
    // Lorraine's face meets the counter inside the recording, after "Then look away."
    case 'hx_refuse': ui.notify(text, 'DUAL CONTROL', 6); break;
    case 'hx_duffel': audio.play('pickup'); ui.notify(text, 'STRONGROOM', 3); break;
    case 'hx_scanner': audio.play('alert'); break;
    case 'hx_late': break;
    case 'hx_blocked': ui.notify(text, 'THE LATE DROP', 3); break;
    case 'hx_handoff': audio.play('handoff'); ui.missionBanner('KIAN', 'The loading door', 'Bring the car around and stop for Mara.'); break;
    case 'hx_pickup': audio.play('door'); ui.notify(text, 'THE LATE DROP', 6); break;
    case 'hx_switch': audio.play('door'); ui.notify(text, 'COLD CAR', 6); break;
    case 'hx_clear': audio.theme?.queue('escape', .6); ui.notify(text, 'THE LATE DROP', 6); break;
    case 'hx_complete': audio.play('cash', .2); questSuccessSound(.6); ui.missionBanner('SCORE', HEIST.title, text); saveCheckpoint(); break;
    case 'hx_failed': audio.play('busted'); ui.notify(text, 'THE LATE DROP', 7); break;
    case 'hx_drop': audio.play('cash'); ui.notify(text, 'TALLY’S DROP', 9); saveCheckpoint(); break;
    default: if (text) ui.notify(text, key.startsWith('hx_') ? 'THE LATE DROP' : 'CROWN ARMORED', 5);
  }
}

/** Pages, payphone calls and meetings arranged through the pager. */
function pagerEvent(event: GameEvent): void {
  if (event.key === 'pager_page') {
    const message = state.pager.messages.find(item => item.id === Number(event.ref));
    // A page for the other lead waits on their pager without a sound.
    if (message && message.lead === activeProtagonist(state)) {
      audio.pagerAlert(); input.rumble(); ui.pager.glance(state, message.id);
      // The lead reads it and thinks one line to themselves.
      // Personal invitations carry their own voice; the generic rare-event
      // thought assumes a troubling old acquaintance and does not fit a first break.
      const thought = message.source==='rare'&&isAmbition(String(message.data.event??''))?null:pagerThought(message);
      if (thought) {
        const thoughtState = state;
        const line = { speaker: `${message.lead.toUpperCase()} · THINKING`, text: thought.text }, length = pagerThoughtLength(thought.id);
        // A beat after the tone, while they read it; the take decodes in that time.
        if (length) { audio.opening?.prepare(thought.id, pagerThoughtRecording(thought.id)); window.setTimeout(() => { if (started && state === thoughtState&&message.lead===activeProtagonist(state)&&!currentAmbitionScene&&!(state.rare.active&&isAmbition(state.rare.active.id))) ui.queueRecordedDialogue(thought.id, pagerThoughtRecording(thought.id), [{ ...line, start: 0, end: length }]); }, 1100); }
        else ui.queueDialogue([line]);
      }
    }
  } else if (event.key === 'pager_phone') {
    if (!started || ui.screen !== 'game') return;
    ui.pager.open('phone', event.text ?? 'Payphone'); screen('pager'); ui.pager.render(state);
  } else if (event.key === 'pager_blocked') {
    if (event.text) ui.notify(event.text, 'PAYPHONE', 4, 'phone');
  } else if (event.key === 'pager_meet') {
    const lines = pagerMeetingLines(state, Number(event.ref));
    if (lines.length) ui.queueDialogue(lines, !currentAmbitionScene&&!(state.rare.active&&isAmbition(state.rare.active.id)));
    saveCheckpoint();
  } else if (event.key === 'pager_paid') {
    audio.play('cash'); if (event.text) ui.notify(event.text, 'PAGER · ENVELOPE', 5, 'belt-pager'); saveCheckpoint();
  }
}
function pagerAction(action: string, value?: string): void {
  if (!started || arsenal.opened || state.yard) return;
  const id = Number(value);
  if (action === 'pager') {
    if (ui.screen === 'pager') { screen(ui.back()); return; }
    if (!['game', 'pause', 'map'].includes(ui.screen)) return;
    ui.pager.open('device');
    const shown = ui.pager.select(state); if (shown !== null) markPagerRead(state, shown);
    screen('pager'); ui.pager.render(state); return;
  }
  if (ui.screen !== 'pager') return;
  if (action === 'pager-select') { ui.pager.selected = id; markPagerRead(state, id); }
  else if (action === 'pager-erase') { erasePagerMessage(state, id); ui.pager.selected = null; }
  else if (action === 'pager-track') { trackPagerMessage(state, id > 0 ? id : null); if (state.pager.tracked) clearPartnerRoute(); }
  else if (action === 'pager-nearest') { if (ui.pager.routeToNearest(state)) { clearPartnerRoute(); screen('game'); return; } }
  else if (action === 'pager-call') {
    const result = pagerCall(state, WORLD, id);
    if (result.ok) { playCall(result); return; }
    ui.pager.flash = result.reason ?? '';
  }
  ui.pager.render(state);
}
/** The call plays out on the street: keypad and ring first, then the conversation. */
function playCall(result: PagerCallResult): void {
  screen('game');
  const callState = state,callOwner=activeProtagonist(state),callRevision=ui.dialogueInterruptionRevision;
  const message = result.message!, lines = result.lines;
  const talk = lines.reduce((sum, line) => sum + Math.max(3, Math.min(6.5, 1.8 + line.text.length * .052)), 0);
  const answerIn = audio.telephone(message.phone.replace(/\D/g, '').slice(-7), result.rings, result.answer, talk);
  window.setTimeout(() => {
    // A call made earlier can connect after a personal scene has started.
    // Keep that scene queued so its completion still means the captions finished.
    if (started && state === callState && activeProtagonist(state)===callOwner&&ui.dialogueInterruptionRevision===callRevision&&lines.length)
      ui.queueDialogue(lines, !currentAmbitionScene&&!(state.rare.active&&isAmbition(state.rare.active.id)));
  }, Math.max(0, answerIn) * 1000);
  ui.pager.phoneTarget = null;
  saveCheckpoint();
}
/** Pager toasts, kerbside findings and the seller's words, from the motor classifieds. */
function classifiedsEvent(event: GameEvent): void {
  const text = event.text ?? '';
  switch (event.key) {
    case 'classifieds_edition': audio.play('pager'); ui.notify(text, 'EVENING REGISTER · MOTOR CLASSIFIEDS', 6, 'motor-ads'); return;
    case 'classifieds_offer': audio.play('pager'); ui.notify(text, 'EVENING REGISTER · A BUYER RINGS', 9, 'phone'); return;
    case 'classifieds_notice': if (text) { audio.play('pager'); ui.notify(text, 'EVENING REGISTER', 7, 'motor-ads'); } return;
    case 'classifieds_stolen': audio.play('alert'); ui.notify(text, 'EVENING REGISTER', 7, 'motor-ads'); return;
    case 'classifieds_inspect': if (event.ref) audio.play('interact'); else if (text) ui.notify(text, 'INSPECTION', 3, 'inspection'); return;
    case 'classifieds_note':
      audio.play((event.value ?? 0) >= 3 ? 'alert' : 'forms');
      ui.notify(text, `INSPECTION · ${(event.speaker ?? '').toUpperCase()}`, 10, 'inspection'); return;
    case 'classifieds_visit': if (ui.screen === 'game' && event.ref) openClassifieds({ listing: event.ref }); return;
    case 'classifieds_line': if (text) ui.queueDialogue([{ speaker: (event.speaker ?? 'SELLER').toUpperCase(), text }]); return;
    case 'classifieds_drive': audio.play('ignition'); ui.notify(text, 'TEST DRIVE', 8, 'car'); return;
    case 'classifieds_drive_end':
      saveCheckpoint();
      if (event.value === 1 && event.ref && ui.screen === 'game' && classifiedPresence(state, event.ref).atCar) openClassifieds({ listing: event.ref });
      else if (text) ui.notify(text, 'TEST DRIVE', 8, 'car');
      return;
    case 'classifieds_keys': ui.notify(text, 'PRIVATE SALE', 4, 'car-title'); return;
  }
}
function handleEvent(event: GameEvent): void {
  if (!campaignSelectionCurrent()) return;
  if (event.key.startsWith('civic_')) { audio.civicEvent(event); return; }
  if (event.key.startsWith('no_script_')) {
    if (event.key === 'no_script_saved') { saveCheckpoint(); return; }
    const at = event.x !== undefined && event.z !== undefined ? { x: event.x, z: event.z } : undefined;
    if (event.key === 'no_script_glass') audio.play('lamp-break', 0, at, { strength: .65 });
    else if (event.key === 'no_script_prop_hit') audio.play('concrete-impact', 0, at, { strength: .3 });
    else if (event.key === 'no_script_collected') audio.play('pickup', 0, at);
    else if (event.key === 'no_script_reported') { audio.play('alert', 0, at); radioPriority = Math.max(radioPriority, 4); }
    else if (event.key === 'no_script_resolved') audio.play(state.noScript?.history.at(-1)?.outcome === 'escaped' ? 'cash' : 'handoff');
    else if (event.key.startsWith('no_script_police_')) {
      radioPriority = Math.max(radioPriority, 2);
      if (event.text && !ui.dialogueBusy) ui.queueDialogue([{ speaker: 'POLICE', text: event.text }]);
      audio.play('notice', 0, at, { strength: .35 }); return;
    } else if (event.key === 'no_script_held' || event.key === 'no_script_released') audio.play('interact', 0, at, { strength: .4 });
    const incident = state.noScript?.active, shop = clothingStore(incident?.venueId);
    // Reuse complete authored turns, spoken only by the person actually here.
    // The release command is Mara's existing short call; Kian recognizes a
    // successfully cleared escape. Neither line describes a new mission.
    const releaseBeat = event.key === 'no_script_released' && incident && state.time >= incident.nextDialogueAt;
    const clearBeat = event.key === 'no_script_resolved' && state.noScript?.history.at(-1)?.outcome === 'escaped';
    if (!ui.dialogueBusy && !state.recoveryTimer && (releaseBeat || clearBeat)) {
      const lead = releaseBeat ? 'mara' : 'kian', scene = releaseBeat ? 'hx_pickup' : 'hx_clear';
      const speaker = activeProtagonist(state) === lead ? state.player : state.peds.find(actor => actor.id === `partner-${lead}`);
      const turn = HEIST_TAKES[scene]?.[0];
      if (turn && speaker && speaker.health > 0 && Math.hypot(speaker.x - state.player.x, speaker.z - state.player.z) < 32) {
        ui.queueRecordedDialogue('no-script-' + scene, heistRecording(scene), [turn], speaker);
        if (incident) incident.nextDialogueAt = Math.max(incident.nextDialogueAt, state.time + 8);
        radioPriority = Math.max(radioPriority, turn.end - turn.start);
      }
    }
    // Existing shopkeeper performances fit these two beats. Use the actual
    // nearby clerk and the shared dialogue gap; never queue over another line.
    const shopText = event.key === 'no_script_started' ? 'The register, the stock… oh, God.'
      : event.key === 'no_script_released' ? 'Is everyone out? Is everyone out?' : null;
    if (shopText && incident && shop && !ui.dialogueBusy && !state.recoveryTimer
      && (event.key === 'no_script_started' || state.time >= incident.nextDialogueAt)) {
      const clerk = state.peds.find(actor => actor.id === `incident-no-script-${shop.id}-staff`);
      const take = incidentTake(shopText, 'shopkeeper');
      if (clerk && clerk.health > 0 && clerk.stunTimer <= 0 && !clerk.reaction && take
        && Math.hypot(clerk.x - state.player.x, clerk.z - state.player.z) < 32) {
        ui.queueRecordedDialogue('no-script-' + take.key, take.file,
          [{ speaker: shop.clerk.toUpperCase(), text: shopText, start: 0, end: take.seconds }], clerk);
        incident.nextDialogueAt = Math.max(incident.nextDialogueAt, state.time + 8);
        radioPriority = Math.max(radioPriority, take.seconds);
      }
    }
    if (event.text) {
      const reported = event.key === 'no_script_reported';
      ui.notify(event.text, reported ? 'POLICE DISPATCH' : 'NO SCRIPT', 5, reported ? 'citation' : 'incident-register');
    }
    return;
  }
  if (event.key.startsWith('open_file_') && !event.shot && !event.impact && !event.effect) {
    if (event.key === 'open_file_deal') {
      if (ui.screen === 'game') { screen('open-file'); ui.openFile.open(state); audio.play('forms'); }
      return;
    }
    if (event.type === 'dialogue') {
      if (event.text) ui.streetCaption(event.text, event.speaker ?? 'OPEN FILE');
    } else {
      if (event.text) ui.notify(event.text, 'OPEN FILE', 7, 'case-file');
      audio.play(event.key === 'open_file_warning' || event.key === 'open_file_taken' ? 'alert' : 'notice');
      // Warnings have no durable transaction. Saves acknowledge revisions only
      // after the existing storage layer succeeds.
      if (event.key !== 'open_file_warning') saveCheckpoint();
    }
    return;
  }
  if (event.key.startsWith('rival_') && !event.shot && !event.impact && !event.effect) {
    if (event.key === 'rival_handoff') {
      if (ui.screen === 'game') { screen('rivals'); ui.rivals.open(state); audio.play('forms'); }
      return;
    }
    if (event.type === 'dialogue') {
      if (event.text) ui.streetCaption(event.text, event.speaker ?? 'UNDERWORLD RIVALS');
    } else {
      if (event.text) ui.notify(event.text, 'UNDERWORLD RIVALS', 7, 'rival-ledger');
      audio.play(event.key === 'rival_sold' ? 'cash' : event.key === 'rival_stolen' ? 'alert' : 'notice');
      saveCheckpoint();
    }
    return;
  }
  if (event.key.startsWith('partner_') && !event.shot && !event.impact && !event.effect) {
    // In-character lines play as captions; instructions and status changes stay notices.
    if (event.text && event.speaker) ui.queueDialogue([{ speaker: event.speaker, text: event.text }]);
    else if (event.text) {
      const rescue = event.key === 'partner_downed' || event.key === 'partner_revived';
      ui.notify(event.text, 'RIDE TOGETHER', event.key === 'partner_downed' ? 7 : 4, rescue ? 'ride-rescue' : 'ride-crew');
    }
    if (event.key === 'partner_downed') audio.play('alert');
    else if (['partner_joined', 'partner_revived', 'partner_arrived', 'partner_resumed', 'partner_swapped'].includes(event.key)) audio.play('interact');
    if (PARTNER_SAVE_EVENTS.has(event.key)) saveCheckpoint();
    return;
  }
  if (event.key === 'street_prop_hit' || event.key === 'street_prop_broken') {
    audio.streetDamageEvent(event, activeVehicle(state) ?? state.player, WORLD);
    if (event.key === 'street_prop_broken' && event.impact?.instigatorId === state.player.vehicleId)
      renderer.impact(event.x ?? state.player.x, event.z ?? state.player.z, (event.value ?? .5) * 9);
    return;
  }
  if (event.key.startsWith('classifieds_')) { classifiedsEvent(event); return; }
  if (event.key.startsWith('pager_')) { pagerEvent(event); return; }
  if (event.type === 'pursuit' && event.key.startsWith('police_hunt_')) {
    // Search transmissions describe decisions the responding units actually made.
    // Drop superseded routine chatter instead of queuing stale orders over a scene.
    if (event.text && state.wanted.identity && state.wanted.hunt && state.wanted.phase !== 'clear'
      && ui.notifyPoliceHunt(event.text, state.time)) {
      audio.play('notice'); radioPriority = Math.max(radioPriority, 1.4);
    }
    return;
  }
  if (event.key.startsWith('emergency_') && !event.impact && !event.shot && !event.effect) {
    // Routine service calls do not steal the story's dialogue channel or save
    // transient responders. Nearby dispatch notices use the existing pager.
    if (event.text && event.x !== undefined && event.z !== undefined
      && Math.hypot(event.x - state.player.x, event.z - state.player.z) < 140) {
      ui.notify(event.text, 'CITY SERVICES', 5, 'work-ticket');
      if (event.key === 'emergency_dispatched') audio.play('notice');
    }
    return;
  }
  if ((event.key.startsWith('ca_') && event.key !== 'ca_shot') || event.key.startsWith('hx_')) { crownEvent(event); return; }
  if (event.key.startsWith('sw_') && !event.shot) { slackEvent(event); return; }
  if (event.key.startsWith('rampage_') && !event.shot && !event.impact && !event.effect) {
    if (['rampage_started', 'rampage_completed', 'rampage_failed', 'rampage_abandoned', 'rampage_offer', 'rampage_checkpoint'].includes(event.key)) saveCheckpoint();
    if (event.key === 'rampage_started') {
      ui.clearDialogue(); pendingAttack = false; input.clear();
      audio.play('notice');
      ui.notify(event.text ?? 'One life. Finish the contract to erase your wanted rank.', 'RAMPAGE / CONTRACT ACCEPTED', 5, 'contract');
    } else if (event.key === 'rampage_completed') {
      questSuccessSound();
      ui.notify(event.text ?? 'Contract paid. Wanted rank cleared.', 'RAMPAGE / FILE BURNED', 6, 'contract');
    } else if (event.key === 'rampage_failed' || event.key === 'rampage_abandoned') {
      audio.play('fail');
      ui.notify(event.text ?? 'No payout. Your heat remains.', 'RAMPAGE / CONTRACT VOID', 6, 'contract');
    } else if (event.key === 'rampage_offer') {
      audio.play('notice');
      if (event.text) ui.notify(event.text, 'RAMPAGE / R ON THE ATLAS', 5, 'contract');
    } else if (event.text) ui.notify(event.text, 'RAMPAGE', 3, 'contract');
    return;
  }
  if (event.key.startsWith('rail_')) {
    if (event.text) ui.notify(event.text.replaceAll('Press USE', 'Use the interaction control'), 'BAYLINK · VESPER CIRCLE', 6, 'train');
    if (event.key === 'rail_boarded' || event.key === 'rail_disembarked') {
      input.clear(); pendingAttack = pendingDodge = pendingCommand = pendingInteract = false;
      pendingReload = false; pendingEquip = undefined; pendingWeaponSlot = undefined; pendingWeaponCycle = false;
      renderer.snapToPlayer(state); saveCheckpoint();
    }
    return;
  }
  if (event.key === 'lottery_open') {
    const retailer = lotteryRetailer(event.ref); if (!retailer) return;
    screen('lottery'); ui.lottery.open(state, retailer.id); ui.lottery.setPersistenceBlocked(checkpointSavePending); return;
  }
  if (event.key.startsWith('lottery_')) {
    if (event.text) ui.notify(event.text, event.key === 'lottery_reopened' ? 'STATE LOTTERY / SALES RESUME' : 'SALTWIND ESCAPES / DRAW RESULTS', 12, 'ticket');
    saveCheckpoint(); audio.play('interact'); return;
  }
  if (event.key.startsWith('vacation_')) {
    if (event.key === 'vacation_depart' || event.key === 'vacation_return') {
      input.clear(); pendingAttack = pendingDodge = pendingCommand = pendingInteract = false;
      pendingReload = false; pendingEquip = undefined; pendingWeaponSlot = undefined; pendingWeaponCycle = false;
      ui.clearDialogue(); audio.theme?.clear(); carRadio.pause();
      ui.locker.waypoint = undefined; ui.storeWaypoint = undefined; ui.routeToHelipad();
      renderer.snapToPlayer(state);
    }
    if (event.key !== 'vacation_note') saveCheckpoint();
    if (event.key === 'vacation_postcard') audio.play('interact');
    else if (event.key === 'vacation_depart' || event.key === 'vacation_return') audio.play('door');
    if (event.text) ui.notify(event.text, event.key === 'vacation_return' ? 'VESPER BAY / WELCOME BACK' : 'SALTWIND CAY', 12, 'ferry');
    return;
  }
  if (event.key === 'animal_injury') {
    if (event.text) ui.notify(event.text, 'ANIMAL ATTACK', 7, 'wildlife');
    return;
  }
  if (event.key === 'restaurant_open') {
    if (!event.ref || ui.screen !== 'game' || restaurantServiceReason(state, event.ref)) return;
    ui.restaurants.open(event.ref, state); screen('restaurant');
    return;
  }
  if (event.key === 'restaurant_purchase') {
    if (event.text) ui.notify(event.text, venueById(event.ref)?.name.toUpperCase() ?? 'ORDER SERVED', 7, 'dining');
    return;
  }
  if (event.key.startsWith('holdup_')) {
    if (event.key === 'holdup_reported') { audio.play('alert'); radioPriority = Math.max(radioPriority, 5); }
    else if (event.key === 'holdup_paid') audio.play('cash');
    else if (event.key === 'holdup_forfeited') audio.play('fail');
    else if (event.key === 'holdup_started') audio.play('interact');
    else if (event.key === 'holdup_escaped') audio.play('handoff');
    if (['holdup_reported', 'holdup_paid', 'holdup_escaped', 'holdup_forfeited'].includes(event.key)) saveCheckpoint();
    if (event.text) ui.notify(event.text, event.key === 'holdup_reported' ? 'POLICE DISPATCH' : 'CASH COUNTER', 5);
    return;
  }
  if (event.key.startsWith('pool_')) {
    if (event.key === 'pool_open') { if (ui.screen === 'game' && started) { ui.pool.open(state); screen('pool'); } return; }
    if (event.key === 'pool_settled') { if (event.value) audio.play('cash'); saveCheckpoint(); }
    if (event.key === 'pool_left' && event.text) ui.notify(event.text, 'UNION TAPROOM', 5, 'pool-rack');
    return;
  }
  if (event.key === 'nightlife_activity') {
    const place = NIGHTLIFE_SPOTS.find(spot => spot.id === event.ref);
    audio.play('interact');
    if (event.text) ui.notify(event.text, place?.name.toUpperCase() ?? 'AFTER HOURS', 12, 'pier');
    return;
  }
  if (event.key.startsWith('venue_')) {
    const venue = venueById(event.ref);
    if (event.key === 'venue_enter') {
      audio.theme?.clear(); ui.storeWaypoint = undefined; ui.locker.waypoint = undefined;
      audio.play('door'); saveCheckpoint();
    } else if (event.key === 'venue_exit') {
      audio.play('door'); renderer.snapToPlayer(state); saveCheckpoint();
    } else if (event.key === 'venue_purchase') { audio.play('cash'); saveCheckpoint(); }
    else if (event.key === 'venue_activity') audio.play('interact');
    if (event.text) ui.notify(event.text, venue?.name.toUpperCase() ?? 'OPEN DOORS', event.key === 'venue_activity' || event.key === 'venue_purchase' ? 9 : 5, venue ? venueEmblem(venue) : 'door');
    return;
  }
  if (event.key.startsWith('race_pay_')) return;
  if (event.key.startsWith('industrial_')) {
    if (event.key === 'industrial_line' && event.text) {
      const line = { speaker: event.speaker ?? 'DISPATCH', text: event.text };
      const length = event.ref ? industrialVoiceLength(event.ref) : undefined;
      // The subtitle is held for the mastered take; a cue without a recording keeps the text-only timing.
      if (event.ref && length) ui.queueRecordedDialogue(event.ref, industrialRecording(event.ref), [{ ...line, start: 0, end: length }]);
      else ui.queueDialogue([line]);
      radioPriority = Math.max(radioPriority, 4); return;
    }
    if (event.key === 'industrial_checkpoint') { saveCheckpoint(); return; }
    if (event.key === 'industrial_started') {
      // Warm this job's takes so stage lines and barks start on cue; release the previous job's.
      const job = event.ref ? industrialJobRecordings(event.ref) : [];
      audio.opening?.forget(scene => scene.startsWith('ind-') && !job.includes(scene));
      for (const id of job) audio.opening?.prepare(id, industrialRecording(id));
      ui.routeToHelipad(); ui.locker.waypoint = undefined; ui.storeWaypoint = undefined;
      state.trackHome = false; state.venueWaypoint = null; state.city.trackedContractId = null; state.businesses.trackedId = null;
      completionPending = null; audio.play('interact'); saveCheckpoint();
    }
    if (event.key === 'industrial_completed') { questSuccessSound(); audio.play('cash'); saveCheckpoint(); }
    if (event.key === 'industrial_failed') { audio.play('fail'); saveCheckpoint(); }
    if (event.key === 'industrial_load_latched' || event.key === 'industrial_load_released' || event.key === 'industrial_load_landed') audio.play('metal-impact', 0, event.x === undefined || event.z === undefined ? undefined : { x: event.x, z: event.z });
    if (event.key === 'industrial_handled') audio.play('interact');
    if (event.text && event.key !== 'industrial_stage') ui.notify(event.text, industrialMission(event.ref ?? '')?.title.toUpperCase() ?? 'INDUSTRIAL WORK', event.key === 'industrial_completed' ? 9 : 6, event.key === 'industrial_completed' ? 'work-receipt' : 'work-ticket');
    return;
  }
  if (event.key.startsWith('racing_')) {
    if (event.key === 'racing_checkpoint') { saveCheckpoint(); return; }
    const definition = event.ref ? streetRaceDefinition(event.ref) : undefined;
    if (event.key === 'racing_discovered') { audio.prepareRacing(); audio.play('notice'); }
    audio.racingCue(event, (text, speaker) => ui.streetCaption(text, speaker),
      event.x === undefined || event.z === undefined ? undefined : { x: event.x, z: event.z });
    if (event.type !== 'dialogue' && !['racing_countdown', 'racing_gate', 'racing_go', 'racing_clean_pass', 'racing_contact', 'racing_clean_bonus'].includes(event.key) && event.text)
      ui.notify(event.text, definition?.title.toUpperCase() ?? 'AFTER HOURS', ['racing_result', 'racing_disqualified', 'racing_violence'].includes(event.key) ? 8 : 5, event.key === 'racing_result' ? 'race-podium' : 'race-grid');
    if (event.key === 'racing_entered') {
      ui.routeToHelipad();
      ui.locker.waypoint = undefined; ui.storeWaypoint = undefined; state.trackHome = false; state.venueWaypoint = null;
      state.city.trackedContractId = null; state.businesses.trackedId = null;
      completionPending = null; ui.clearDialogue(); renderer.snapToPlayer(state);
    }
    if (event.key === 'racing_result') {
      audio.play((event.value ?? 0) > 0 ? 'cash' : 'fail'); saveCheckpoint();
    }
    radioPriority = Math.max(radioPriority, 2);
    return;
  }
  if (event.key === 'weapon_store_open') { if (event.ref) openWeaponStore(event.ref); return; }
  if (event.key === 'workshop_open') {
    if (!workshopAccess(state, WORLD).ok) return;
    ui.workshopWaypoint = false;
    screen('workshop'); ui.workshop.open(state); startAudio(); audio.store('door'); return;
  }
  if (event.key === 'workshop_blocked') { ui.notify(event.text ?? 'The workshop is unavailable right now.', 'BELL AUTO', 5, 'bell-auto'); return; }
  if (event.key === 'weapon_store_blocked') { ui.notify(event.text ?? 'The counter is unavailable right now.', 'BRASS & IRON', 5, 'anvil'); return; }
  if (event.key === 'clothing_store_open') { if (event.ref) openClothingStore(event.ref); return; }
  if (event.key === 'clothing_store_blocked') { ui.notify(event.text ?? 'The fitting room is unavailable right now.', clothingStore(event.ref)?.name.toUpperCase() ?? 'CLOTHING', 5, 'hanger'); return; }
  if (event.key === 'exit_vehicle' && event.ref) {
    const remembered = state.rare.wrecks.find(car => car.id === event.ref);
    if (remembered) remembered.radio = settings.radioEnabled ? activeRadioStation().name : 'Radio off';
  }
  if(event.key==='storm_parade'||event.key==='storm_warning'){audio.playStormSignal(event.key==='storm_parade');return;}
  if(event.key==='witness_depot'||event.key==='witness_testimony'){
    const cue=event.key==='witness_depot'?'depot':'testimony';
    currentStatement={state,cue};
    const take=regionalStatements[cue],ends:readonly number[]=take.ends;
    const lines=take.turns.map(([speaker,,text])=>({speaker,text}));
    ui.queueDialogue([],true);
    if(ends.length===lines.length){
      const turns=lines.map((line,i)=>({...line,start:i?ends[i-1]:0,end:ends[i]}));
      ui.queueRecordedDialogue(event.key,'audio/witness/'+cue+'.ogg',turns);
    }else ui.queueDialogue(lines);
    return;
  }
  if(Object.hasOwn(earlyDialogue,event.key)){
    const cue=event.key as keyof typeof earlyDialogue;
    audio.opening?.prepare(cue,dialogueFile(cue));
    ui.queueDialogue(earlyDialogue[cue].map(([speaker,text])=>({speaker,text})),false,cue);
    return;
  }
  if(Object.hasOwn(endingTimes,event.key)){
    const cue=event.key as keyof typeof endingTimes;
    const lines=Object.values(endingScript).flat().filter(row=>row[0]===cue).map(row=>({speaker:String(row[1]),text:String(row[3])}));
    audio.opening?.prepare(cue,dialogueFile(cue));ui.queueDialogue(lines,false,cue);
    if(cue==='end_release'){
      audio.opening?.prepare('av_playback',dialogueFile('av_playback'));
      ui.queueDialogue([{speaker:'MARA · ON AIR',text:'I took money to sign a piece of paper I knew was wrong.'}],false,'av_playback');
    }
    return;
  }
  if(event.key==='ending_december'){
    updateCampaignTitle(state);renderer.snapToPlayer(state);ui.missionBanner('SIX WEEKS LATER','The City After','December 12, 1998','E01');return;
  }
  if(event.key==='ending_papers'){renderer.releaseFerryPapers(state.time);ui.notify('The loose pages slip beyond the rail. The clerk lifts the chain.','SOUTH FERRY',4, 'ferry');return;}
  if(event.key==='ending_pager'){audio.pagerAlert();return;}
  if(event.key==='ending_finish'||event.key==='ending_credits'){
    const f=state.regional?.finale;if(!f)return;
    if(pendingCredits)return;
    try{
      finishFerryEnding(localStorage,state,WORLD,activeSavePrefix);
      pendingCredits=true;
    }catch{ui.notify('The ending could not be recorded. Use the last interaction again.','SAVE UNAVAILABLE',6, 'save-damaged');}
    return;
  }
  if(event.key==='storm_ferry'){
    const q=state.regional?.storm;
    if(!q||state.wanted.phase!=='clear')return;
    const before=state.checkpoint,first=!q.sealed;
    try{
      q.beat='terminal';q.sealed=true;
      if(first)state.stats.completedJobs++;
      captureCheckpoint(state,WORLD);
      storeFerrySnapshot(localStorage,state,WORLD,activeSavePrefix);
      if(!saveCheckpoint())throw Error('Continue unavailable');
      if(first)ui.missionBanner('MISSION COMPLETE',STORM_TITLES.M35,'','M35');
      screen('campaign');
    }catch{
      if(first){q.beat='window';q.sealed=false;state.stats.completedJobs--;state.checkpoint=before;}
      ui.notify('The ferry record could not be saved. Use the ticket window to retry.','SAVE UNAVAILABLE',8, 'save-damaged');
    }
    return;
  }
  if(event.key==='av_preparation'){preparationAfterTape = true;return;}
  if(event.key==='av6_shelter_curb'||event.key==='av6_shelter_desk'){
    const scene=event.key,part=shelterExcerpt(scene)!;
    const lines=stormScript.M34.filter(row=>Number(row[4])>=part.start&&Number(row[4])<part.end)
      .map(row=>({speaker:String(row[1]),text:String(row[3])}));
    audio.opening?.prepare(scene,dialogueFile(scene));ui.queueDialogue(lines,false,scene);return;
  }
  if(Object.hasOwn(stormTimes,event.key)){
    const key=event.key as keyof typeof stormTimes;
    const lines=Object.values(stormScript).flat().filter(row=>row[0]===key)
      .map(row=>({speaker:String(row[1]),text:String(row[3])}));
    audio.opening?.prepare(key,'audio/act-vi/'+key+'.ogg');
    ui.queueDialogue(lines,false,key);return;
  }
  if(Object.hasOwn(actTimes,event.key)){
    const key=event.key as keyof typeof actTimes;
    const lines=key==='av_playback'?[{speaker:'MARA · TAPE',text:'I took money to sign a piece of paper I knew was wrong.'}]:
      Object.values(actScript).flat().filter(row=>row[0]===key).map(row=>({speaker:String(row[1]),text:String(row[3])}));
    audio.opening?.prepare(key,'audio/act-v/'+key+'.ogg');
    ui.queueDialogue(lines,false,key);return;
  }
  if(event.key==='regional_checkpoint'){saveCheckpoint();return;}
  if(event.key==='regional_notice'){ui.notify(event.text??'','DISPATCH',5);return;}
  if(event.key==='regional_complete'&&event.ref){updateCampaignTitle(state);ui.missionBanner('MISSION COMPLETE',({...REGIONAL_TITLES,...ACT_V_TITLES,...STORM_TITLES})[event.ref as RegionalMission|ActMission|keyof typeof STORM_TITLES],'',event.ref);return;}
  if (event.key.startsWith('business_') && event.type !== 'reward') {
    const business = event.ref ? businessDefinition(event.ref) : undefined;
    if (event.key === 'business_open') { if (business) openBusinesses(business.id); return; }
    const run = state.businesses.active;
    const mission = run ? businessMission(run.businessId, run.missionId) : undefined;
    const title = business?.name.toUpperCase() ?? 'COMPANY DISPATCH';
    if (event.text) ui.notify(event.text, title, event.key === 'business_arrival' || event.key === 'business_completed' || event.key === 'business_suspended' ? 9 : 6, event.key === 'business_completed' ? 'work-receipt' : 'work-ticket');
    // Dispatch shares the dialogue journal so a fleeting pager notification
    // never becomes the only place to read a customer's story or instructions.
    if (business && event.text) {
      const speaker = business.contact;
      if (event.key === 'business_started' && mission) {
        ui.queueDialogue([{ speaker, text: mission.briefing }, { speaker, text: mission.steps[0].message }], true);
      } else if (event.key === 'business_handoff' && run && mission) {
        const completed = mission.steps[run.step - 1], current = mission.steps[run.step];
        ui.queueDialogue([
          ...(completed?.completion ? [{ speaker, text: completed.completion }] : []),
          ...(current ? [{ speaker, text: current.message }] : []),
        ], true);
      } else if (event.key === 'business_arrival') {
        ui.queueDialogue([{ speaker, text: event.text }]);
      } else if (['business_completed', 'business_resumed', 'business_suspended', 'business_cancelled'].includes(event.key)) {
        ui.queueDialogue([{ speaker, text: event.text }], true);
      }
    }
    radioPriority = 1.4;
    if (event.key === 'business_started') {
      audio.play('notice');
      ui.missionBanner(run?.repeat ? 'REGULAR DISPATCH' : 'BUSINESS CHAPTER', mission?.title ?? business?.name ?? 'Company work', business?.name ?? '');
    } else if (event.key === 'business_resumed' || event.key === 'business_arrival') audio.play('notice');
    else if (event.key === 'business_bought') audio.play('forms');
    else if (event.key === 'business_income') audio.play('cash');
    else if (event.key === 'business_suspended') audio.play('fail');
    else if (event.key === 'business_handoff') {
      const handedOver = run && mission ? mission.steps[run.step - 1]?.action : undefined;
      if (handedOver === 'pickup' || handedOver === 'dropoff') {
        if (run?.businessId === 'medical') audio.streetFoley('door-van'); else audio.play('door');
      } else audio.play(handedOver === 'repair' ? 'repair' : 'handoff');
    } else if (event.key === 'business_completed') {
      audio.play('handoff'); questSuccessSound(.25);
      const chapterTitle = event.text?.split(' complete · ')[0] ?? business?.name ?? 'Company shift';
      ui.missionBanner('SHIFT COMPLETE', chapterTitle, `${business?.name ?? 'Company work'} · $${event.value ?? 0}`);
    }
    // Menu transactions save immediately; street handoffs and failures save here.
    if (['business_bought', 'business_income', 'business_started', 'business_resumed', 'business_arrival', 'business_handoff', 'business_completed', 'business_cancelled', 'business_suspended'].includes(event.key)
      && state.businesses.revision !== storedBusinessRevision) saveCheckpoint();
    if (ui.screen === 'businesses' && business) ui.showBusinesses(state, business.id);
    return;
  }
  if (event.key === 'ambition_bill') { if (event.text) ui.notify(event.text, 'SAINT ELECTRIC · COURTYARD BILL', 7, 'companion'); return; }
  if (event.key === 'ambition_scene') {
    // Lines the lead already performed at the microphone are not captioned again.
    const cue=event.ref,lines=cue?AMBITION_DIALOGUE[cue]?.slice(event.value??0):undefined;
    // Recordings attach to these stable cues later. Captions keep the full
    // exchange readable now and remain in the conversation transcript.
    if(!cue||!lines?.length)return;
    const owner=activeProtagonist(state),run=state.rare.active;
    const visit=run&&isAmbition(run.id)&&run.owner===owner&&run.text.pendingCue===cue?run:undefined;
    let memory:{id:AmbitionId;record:RareRecord}|undefined;
    if(!run&&rareAvailable(state))for(const [id,record] of Object.entries(state.rare.records)){
      if(isAmbition(id)&&record?.completed&&record.text.pendingMemoryCue===cue&&rareDefinition(id)?.owner===owner){memory={id,record};break;}
    }
    // A cue emitted before an interruption in this simulation frame must not
    // leave orphaned captions over the next activity or protagonist.
    if(!visit&&!memory)return;
    const previous=currentAmbitionScene;
    const sameCue=previous&&previous.state===state&&previous.cue===cue&&previous.owner===owner&&
      (previous.kind==='visit'?previous.run===visit:previous.record===memory?.record);
    if(previous&&sameCue&&previous.revision===ui.dialogueInterruptionRevision)return;
    if(previous&&sameCue){ui.cancelSceneCaptions(previous.sequence);currentAmbitionScene=undefined;}
    else interruptAmbitionCaptions();
    const playback={state,owner,cue,sequence:ui.queueSceneCaptions(lines),revision:ui.dialogueInterruptionRevision};
    currentAmbitionScene=visit?{...playback,kind:'visit',run:visit}:{...playback,kind:'memory',...memory!};
    return;
  }
  if (event.key === 'rare_checkpoint') { saveCheckpoint(); return; }
  // A long-event decision is only real once it is stored; otherwise it is undone on the spot.
  if (event.key === 'rare_commit') {
    if (saveCheckpoint()) acknowledgeLongTransaction(state);
    else if (revertLongTransaction(state)) ui.notify('That decision could not be saved, so it has been undone. It is still yours to make.', 'SAVE NOTICE', 8, 'save-damaged');
    return;
  }
  if (event.key === 'protagonist_locked') { ui.notify(event.text ?? '', 'CHARACTER SWITCH', 4); return; }
  if (event.key === 'protagonist_switched') {
    ui.cancelLongDialogue(); audio.play('radio-toggle');
    const ending=state.regional?.finale;
    if(state.story.stage.startsWith('m07_')&&state.story.stage!=='m07_offer')ui.notify(event.text??'','COVER CHARGE',3);
    else if(state.friday?.stage==='travel')ui.notify('Kian · Mercer Diner','FRIDAY LIST',3);
    else if(ending)ui.notify(state.protagonists.active==='kian'?'Kian':'Mara',endTitle(ending),3);
    else ui.notify(event.text??'','ON YOUR OWN TIME',4);
    return;
  }
  if (event.key.startsWith('rare_') && event.type !== 'combat') {
    const encounter = event.ref ? rareDefinition(event.ref) : undefined;
    const ambition=!!encounter&&isAmbition(encounter.id);
    const noticeSign = ambition ? 'companion' : encounter?.long ? encounterSign(encounter.id) : 'pager';
    if (event.key.startsWith('rare_pay_')) return;
    if (event.key === 'rare_line' && event.cue && ui.queueLongCue(event.cue, event.value === 1)) {
      // Long-event cues carry their whole exchange; the event text is only the first line.
    } else if (event.key === 'rare_line' && event.text) {
      ui.queueDialogue([{ speaker: event.speaker ?? encounter?.contact ?? 'PASSERBY', text: event.text }]);
    } else if (event.key === 'rare_bell') {
      audio.rareBell(event.value ?? 0, { x: event.x ?? state.player.x, z: event.z ?? state.player.z }, state.player);
      if (event.text) ui.streetCaption(event.text);
    } else if (event.key === 'rare_started' && ambition) {
      ui.notify(encounter.title,'AMBITIONS',5,noticeSign);
    } else if (event.key === 'rare_started' && encounter?.long) {
      const chapter = Math.min(2, state.rare.active?.episode ?? 0), plan = encounter.long.chapters[chapter];
      ui.notify(plan.title + ' · ' + plan.directions, encounter.title.toUpperCase() + ' · CHAPTER ' + (chapter + 1) + '/3', 9, noticeSign);
    } else if (event.key === 'rare_started') {
      ui.notify(encounter?.directions ?? event.text ?? '', encounter?.title.toUpperCase() ?? 'ENCOUNTER', 8, noticeSign);
    } else if (event.key === 'rare_settled') {
      if(ambition&&(event.value??0)>0)audio.play('handoff');
      ui.notify(event.text ?? '', ambition?'AMBITIONS · '+encounter.title:encounter?.title.toUpperCase() ?? 'ENCOUNTER', 9, noticeSign); saveCheckpoint();
    } else if (event.text) ui.notify(event.text, ambition?'AMBITIONS · '+encounter.title:encounter?.title.toUpperCase() ?? 'ON THE STREET', event.key === 'rare_offer' ? 8 : 5, noticeSign);
    return;
  }
  if(event.key.startsWith('hw_')){
    if(event.key==='hw_checkpoint')saveCheckpoint();
    else if(event.key==='hw_start'){
      const m=event.text as HighMission;ui.missionBanner(m==='M12'?'ACT II':'ACT III',HIGH_WATER[m],m==='M12'?'People Like Us':'High Water',m);
      if(m==='M13'){document.title='Rising Tides: Syndicate — High Water';root.querySelector('.build-badge')!.innerHTML='<i></i> ACT III <b>HIGH WATER</b>';}
    }
    else if(event.key==='hw_complete'){const m=event.text as HighMission;ui.missionBanner('MISSION COMPLETE',HIGH_WATER[m],m==='M12'?'End of Act II':'High Water',m);}
    else if(event.key==='hw_memory'){audio.theme?.clear();void audio.chapterEffect('paper');}
    else if(event.key==='hw_case_close')void audio.chapterEffect('case');
    else if(event.key==='hw_notice'||event.key==='hw_retry'||event.key==='hw_officer_down')ui.notify(event.text??'Officer down. Blackglass patrols have been reinforced.','DISPATCH',5);
    else if(Object.hasOwn(chapterTimes,event.key)){
      const lines=Object.values(chapterScript).flat().filter(row=>row[0]===event.key).map(row=>({speaker:String(row[1]),text:String(row[3])}));
      ui.queueDialogue(lines,false,event.key as keyof typeof chapterTimes);
    }
    return;
  }
  if(event.key==='m11_checkpoint'){saveCheckpoint();return;}
  if(event.key==='m11_pay')return; // The proceeds go to the workers or the lease. Mara receives no cash.
  if(event.key==='m11_notice'){ui.notify(event.text!,'CROWN FREIGHT',5, 'yard-load');return;}
  if(isRateCue(event.key)){
    if(event.key==='m11_terms'){audio.opening?.prepareChapter('m11');ui.missionBanner('ACT II','Retaliation Rate','East Quay','M11');}
    if(event.key==='m11_call')audio.play('notice');
    speakAtDock(event.key);
    return;
  }
  if((event.key==='m11_lease'||event.key==='m11_wages') && state.retaliation){
    ui.missionBanner('MISSION COMPLETE','Retaliation Rate','$'+freightValue(state.retaliation)+(event.key==='m11_wages'?' · wages paid':' · lease credited'),'M11');
    return;
  }
  if (event.key.startsWith('m11_') && (state.yard || state.retaliation) && !event.shot && event.key!=='m11_pay') {
    const at = event.x === undefined || event.z === undefined ? undefined : { x: event.x, z: event.z };
    switch (event.key) {
      case 'm11_switch':
        audio.play('radio-toggle');
        break;
      case 'm11_latched':
        audio.play('yard-latch', 0, at);break;
      case 'm11_set_down':
        audio.play('yard-land', 0, at);break;
      case 'm11_obstruction': case 'm11_take_lift':
        ui.notify(event.text!, 'CROWN YARD', 3, 'yard-load'); break;
      case 'm11_dropped':
        audio.play('yard-land', 0, at);
        ui.notify('Freight damaged. Lower the forks and pick it up again.', 'PALLET DISLODGED', 5, 'yard-load'); break;
      case 'm11_call_crew':
        yardHornUntil = state.time + .4;break;
      case 'm11_crew_boarded':
        audio.streetFoley('door-van', 0, at);
        break;
      case 'm11_finished':
        ui.clearYardNotice();
        if (event.ref === 'disabled' || event.ref === 'hurt') {
          const hurt = event.ref === 'hurt';
          audio.play(hurt ? 'down' : 'fail');
          ui.notify(state.retaliation?'Returning to the dock threshold.':'Restart from the yard card to take another run.', hurt ? 'TAKEN OUT' : 'VEHICLE DISABLED', 5);
        } else {
          audio.play('handoff');
          const exit = event.ref === 'wide' ? 'wide' : 'short';
          speakAtDock(exit==='wide'?'m11_wide':'m11_short');
          if(!state.retaliation)ui.missionBanner('YARD CLEAR',exit==='wide'?'Wide loop':'Short turn','Freight · '+state.yard?.pallet.condition+'%','M11');
        }
        break;
    }
    return;
  }
  if (event.key === 'vehicle_exploded') {
    renderer.vehicleEvent(event);
    const listener = activeVehicle(state) ?? state.player;
    const at = { x: event.x ?? listener.x, z: event.z ?? listener.z };
    const distance = Math.hypot(at.x - listener.x, at.z - listener.z);
    if (distance < 95) audio.play('explosion', distance / 343, at, { strength: Math.max(.03, (1 - distance / 95) ** 1.5) });
  }
  if (event.key === 'vehicle_ignited' && (event.ref === state.player.vehicleId || event.text)) {
    ui.notify(event.text ?? 'Engine fire. Get out and stand clear, or use an extinguisher.', 'VEHICLE FIRE', 8);
    audio.play('alert');
    radioPriority = 3;
  }
  if (event.key.startsWith('vehicle_tire_')) {
    audio.vehicleDamageEvent(event, activeVehicle(state) ?? state.player, state.player.vehicleId ?? undefined);
    if (event.text && event.ref === state.player.vehicleId) {
      ui.notify(event.text, 'VEHICLE DAMAGE', event.key.endsWith('puncture') ? 4 : 6);
      radioPriority = 2;
    }
    return;
  }
  if (event.key.startsWith('neighbor_')) {
    if (event.text) ui.notify(event.text, event.speaker ?? 'ON THE STREET', 5);
    const performance = neighborPerformance(state, event);
    if (performance && !ui.dialogueBusy && !state.recoveryTimer && !quietActExchange(state) && !insideActRoom(state.player)) {
      const { ped, line } = performance;
      audio.streetReaction(ped, line, active => ui.streetCaption(active ? line.text : undefined, event.speaker));
    }
    return;
  }
  if (event.key.startsWith('county_')) {
    if (event.key === 'county_depart' || event.key === 'county_arrival') audio.streetFoley('door-bus');
    if (event.key!=='county_notice' && event.key!=='county_reading') saveCheckpoint();
    if (event.key==='county_open') { audio.play('notice'); ui.missionBanner('NEW REGION','Bellwether County','County 8 and the Latchford coach are open'); }
    else if (event.key==='county_paid') { questSuccessSound(); ui.missionBanner('MISSION PASSED','Short Weight',event.text??''); }
    else if(event.key==='county_minutes_filed'){questSuccessSound();ui.missionBanner('FILED AT THE GRANGE','The Old Line',event.text??'');}
    else if (['county_print','county_carbon','county_rubbing'].includes(event.key)) audio.play('forms');
    else if (event.key==='county_arrival' || event.key==='county_bank') audio.play('notice');
    if (event.key==='county_arrival') renderer.snapToPlayer(state);
    ui.notify(event.text??'', 'BELLWETHER COUNTY', 7);return;
  }
  if (event.key === 'night_guard') {
    audio.play('hit', 0, {x:event.x ?? state.player.x,z:event.z ?? state.player.z}, {strength:.25});
    return;
  }
  if (event.key === 'night_offer' || event.key === 'night_accepted' || event.key === 'night_settled' || event.key === 'night_failed') saveCheckpoint();
  if (event.key.startsWith('night_') && event.ref) {
    const job = NIGHT_JOBS.find(candidate => candidate.id === event.ref);
    if (!job) return;
    switch (event.key) {
      case 'night_offer':
        audio.prepareNight(job.id);
        ui.notify(event.text ?? job.title,'STREET LEAD · ◇ ON MAP',5);
        break;
      case 'night_accepted':
        audio.prepareNight(job.id);
        ui.missionBanner('NIGHT WORK',job.title);
        break;
      case 'night_voice':
        if (event.text && event.speaker) ui.queueNightDialogue(job.id,{speaker:event.speaker,text:event.text},{x:event.x ?? state.player.x,z:event.z ?? state.player.z});
        break;
      case 'night_foley':
        audio.nightFoley(job.id,{x:event.x ?? state.player.x,z:event.z ?? state.player.z});
        break;
      case 'night_beat':
        if (event.text) ui.notify(event.text,job.title.toUpperCase(),3.2);
        break;
      case 'night_settled': {
        const result = state.night.completed[job.id];
        questSuccessSound();
        ui.missionBanner('NIGHT WORK COMPLETE',job.title,result ? result.outcome + ' · $' + result.payout : event.text);
        break;
      }
      case 'night_failed':
        audio.play('fail');
        ui.missionBanner('NIGHT WORK LOST',job.title,event.text);
        break;
    }
    return;
  }
  if (event.key.startsWith('home_')) {
    if (event.key === 'home_call') {
      ui.queueDialogue(HOME_CALL, false, 'home_call'); radioPriority = 4;
    } else if (event.key === 'home_record') {
      const title = audio.tuneHome();
      ui.notify(settings.radioEnabled && settings.music && title ? title : 'Radio switched off', 'FLAT 4 RADIO', 3, 'radio');
      return;
    } else if (event.key === 'home_cabinet') {
      ui.showCabinet(state); screen('cabinet'); audio.home('cabinet'); return;
    } else if (event.key === 'home_blocked') {
      if (event.text) ui.notify(event.text, 'FLAT 4', 4, 'home'); return;
    } else {
      if (event.key === 'home_keys') audio.home('keys');
      else if (['home_park','home_drive','home_garage'].includes(event.key)) audio.home('shutter');
      else if (event.key !== 'home_rest') audio.home('latch');
      if (event.key === 'home_keys') ui.missionBanner('KEYS RECEIVED', 'West Tenements', 'Flat 4 · Private garage');
      if (event.key === 'home_drive' || event.key === 'home_street') renderer.snapToPlayer(state);
      if (event.text) ui.notify(event.text, 'FLAT 4', 4, 'home');
    }
    saveCheckpoint(); return;
  }
  if (event.key === 'weapon_unavailable' || event.key === 'weapon_empty') {
    // Both arsenals report a dry trigger as weapon_empty: the street locker with a resupply lead,
    // the catalog with none. Either way the trigger clicks.
    if (event.key === 'weapon_empty') audio.play('empty');
    if (event.text) ui.notify(event.text, event.key === 'weapon_empty' ? 'OUT OF AMMO' : 'WEAPON LOCKER', 5);
    return;
  }
  if (event.key === 'supply_weapon' || event.key === 'supply_ammo') {
    audio.play('pickup'); ui.notify(event.text!, event.key === 'supply_weapon' ? 'WEAPON ACQUIRED' : 'AMMUNITION', 5);
    saveCheckpoint(); return;
  }
  if (event.key === 'weapon_wound') {
    // The authoritative damage_impact already supplies blood settings and one body-contact sound.
    return;
  }
  if(event.key==='palace_call' && (event.ref==='player' || event.ref==='bouncer')){
    if(!ui.dialogueBusy && Math.hypot(state.player.x-event.x!,state.player.z-event.z!)<25)
      ui.queueDialogue(palaceLines[event.ref],false,event.ref==='player'?'palace_player':'palace_bouncer');
    return;
  }
  if(event.key==='street_reaction'){
    const ped=state.crowd.find(candidate=>candidate.id===event.speaker);
    if(ped && event.ref && event.text && !ui.dialogueBusy && !state.recoveryTimer)
      audio.streetReaction(ped,event.ref,active=>ui.streetCaption(active ? event.text : undefined));
    return;
  }
  if (event.weaponFx) {
    renderer.weaponEvent(event, !!state.player.vehicleId);
    audio.playWeapon(event.weaponFx, { x: event.x ?? state.player.x, z: event.z ?? state.player.z }, state.player, WORLD);
    return;
  }
  if (event.impact || event.shot || event.effect || event.key === 'police_tackle_land') renderer.combatEvent(event);
  // A player's long-range shot is heard at its muzzle, not at the distant hit point.
  const audible = Math.hypot((event.shot?.fromX ?? event.x ?? state.player.x) - state.player.x, (event.shot?.fromZ ?? event.z ?? state.player.z) - state.player.z) < 70;
  // The procedural stand-in adds a surface hit only when the hit point itself is in earshot.
  const impactAudible = !event.shot || Math.hypot(event.shot.toX - state.player.x, event.shot.toZ - state.player.z) < 70;
  if (audible) audio.combatEvent(event.key === 'story_guard_shot' || event.key === 'm11_pursuer_shot' || event.key === 'police_shot' || event.key === 'helicopter_shot' || event.key === 'crime_shot' || event.key === 'rare_duel_shot' || event.key === 'ca_shot' || event.key === 'rampage_enemy_shot'
    ? { ...event, key: 'weapon_fired' } : event.key === 'crime_damage' ? { ...event, key: 'damage_impact' } : event,
    state.player, state.combat.equipped, impactAudible, WORLD);
  if (event.key === 'police_tackle_land') audio.play('hit');
  if (event.key.startsWith('crime_')) {
    // The core has captured the complete consequence before either receipt.
    // No interrupted chase can save a debit without its corresponding outcome.
    if (event.key === 'crime_started' || event.key === 'crime_resolved') saveCheckpoint();
    const incident = state.crime.scenes.find(scene => scene.definitionId === event.ref);
    const offender = incident && state.peds.find(actor => incident.cast.some(cast => cast.role === 'offender' && cast.id === actor.id));
    const at = (event.key === 'crime_dropped' ? incident?.drop : offender) ?? { x: event.x ?? state.player.x, z: event.z ?? state.player.z };
    const record = event.key === 'crime_resolved' ? [...state.crime.history].reverse().find(record => record.definitionId === event.ref) : undefined;
    const personalOutcome = event.key === 'crime_resolved' && (incident?.playerTarget || incident?.engaged || incident?.assisted ||
      record && (record.cash !== 0 || record.outcome === 'escaped'));
    const local = personalOutcome || Math.hypot(at.x - state.player.x, at.z - state.player.z) < 75;
    if (!local) return;
    if (event.key === 'crime_bark') {
      if (event.text && !ui.dialogueBusy && !state.recoveryTimer && Math.hypot(at.x - state.player.x, at.z - state.player.z) < 32)
        ui.queueDialogue([{ speaker: event.speaker ?? 'ON THE STREET', text: event.text }]);
      return;
    }
    if (event.key === 'crime_warning') { audio.play('alert', 0, at, { strength: .55 }); radioPriority = Math.max(3, radioPriority); }
    if (event.key === 'crime_reported') audio.play('notice');
    if (event.key === 'crime_dropped') audio.play('pickup', 0, at, { strength: .45 });
    const labels: Record<string, string> = {
      crime_warning: 'STREET WARNING', crime_reported: 'INCIDENT REPORTED', crime_response: 'POLICE RESPONSE',
      crime_dropped: 'PROPERTY RECOVERY', crime_resolved: 'STREET RECORD',
    };
    if (event.text && labels[event.key]) ui.notify(event.text, labels[event.key], event.key === 'crime_warning' ? 6 : 5);
    return;
  }
  if (event.key.startsWith('incident_')) {
    // Doc 53 receipts. The director has captured progress and cash before these.
    if (event.key === 'incident_started' || event.key === 'incident_resolved') saveCheckpoint();
    const at = { x: event.x ?? state.player.x, z: event.z ?? state.player.z };
    if (event.key === 'incident_bark') {
      if (event.text && !ui.dialogueBusy && !state.recoveryTimer && Math.hypot(at.x - state.player.x, at.z - state.player.z) < 32) {
        const line = { speaker: event.speaker ?? 'ON THE STREET', text: event.text }, take = incidentTake(event.text, event.ref);
        if (take) ui.queueRecordedDialogue('incident-' + take.key, take.file, [{ ...line, start: 0, end: take.seconds }], at);
        else ui.queueDialogue([line]);
      }
      return;
    }
    if (event.key === 'incident_started') audio.play('alert', 0, at, { strength: .4 });
    if (event.key === 'incident_arrived') audio.play('pager');
    const labels: Record<string, string> = { incident_started: 'CITY INCIDENT', incident_arrived: 'CITY SERVICES', incident_deed: 'CITY INCIDENT',
      incident_job: 'CITY INCIDENT', incident_resolved: 'STREET RECORD' };
    if (event.text && labels[event.key]) ui.notify(event.text, labels[event.key], 5);
    return;
  }
  if (event.key === 'supply_empty' || event.key === 'item_unneeded') ui.notify(event.text ?? '', 'EQUIPMENT', 4, 'case');
  let newLeads = '';
  if (['city_completed', 'city_find', 'p00_completed', 'm01_completed', 'm03_completed'].includes(event.key)) {
    const available = WEAPON_IDS.filter(id => weaponReleased(state, id));
    const names = available.filter(id => !availableWeapons.includes(id)).map(id => WEAPONS[id].name);
    availableWeapons = available;
    if (names.length) {
      newLeads = 'New pickup leads in your locker for ' + names.join(' and ') + '.';
      if (!event.key.startsWith('city_')) ui.notify(newLeads, 'WEAPON LOCKER', 7, 'case');
    }
  }
  if (event.type === 'mission' || event.type === 'pursuit' || event.type === 'recovery' || event.type === 'reward' || event.key === 'm03_alarm') radioPriority = 1.4;
  if (event.type === 'pursuit' && event.key.startsWith('traffic_') && event.text) {
    const paid = event.key === 'traffic_paid';
    ui.notify(event.text, paid ? 'CITATION PAID · RELEASED'
      : event.key === 'traffic_escalated' ? 'FAILURE TO COMPLY'
      : event.key === 'traffic_lost' ? 'TRAFFIC STOP ENDED' : 'TRAFFIC DIVISION', paid ? 7 : 6, 'citation');
    if (paid) { audio.play('forms'); saveCheckpoint(); }
    else if (event.key === 'traffic_stop' || event.key === 'traffic_escalated') audio.play('notice');
    else if (event.key === 'traffic_citation') audio.play('forms');
  }
  if (event.type === 'pursuit' && event.key.startsWith('helicopter_') && event.text) {
    ui.notify(event.text, event.key === 'helicopter_lock' ? 'AIR SUPPORT · TAKE COVER' : 'POLICE DISPATCH', 5, 'helicopter');
    if (event.key !== 'helicopter_theft') audio.play('alert');
  }
  if (event.type === 'pursuit' && event.key.startsWith('containment_') && event.text) {
    ui.notify(event.text, event.key === 'containment_tires' ? 'SPIKE STRIP · EASE OFF' : 'POLICE DISPATCH', 6, 'field-barrier');
    if (event.key === 'containment_deployed') audio.play('notice');
  }
  if (event.key.startsWith('city_') && event.text && event.type !== 'reward') {
    ui.notify(newLeads ? event.text + ' ' + newLeads : event.text, event.key === 'city_district' ? 'DISTRICT DISCOVERED' : event.key === 'city_find' ? 'CITY RECORD' : 'CITY DISPATCH', event.key === 'city_find' || newLeads ? 9 : 6);
    const contract = cityContract(event.ref);
    if (event.key === 'city_started') audio.play('notice');
    // Taxi stops get the car door, deliveries and salvage a physical handoff.
    if (event.key === 'city_stop') audio.play(contract?.kind === 'taxi' ? 'door' : contract?.kind === 'circuit' ? 'pager' : 'handoff');
    if (event.key === 'city_service') audio.play(event.ref === 'clinic' ? 'first-aid' : 'repair');
    if (event.key === 'city_find') audio.play(event.ref === 'radio-reel' ? 'reel' : 'pickup');
    if (event.key === 'city_completed') {
      if (contract?.id === 'paper-trail') audio.play('forms');
      else if (contract && contract.kind !== 'circuit') audio.play(contract.kind === 'taxi' ? 'door' : 'handoff');
      questSuccessSound(contract && contract.kind !== 'circuit' ? .35 : 0);
    }
    if (event.key !== 'city_blocked') saveCheckpoint();
  }
  if (event.type === 'collision') { audio.collision(event.value ?? 5, { x: event.x ?? state.player.x, z: event.z ?? state.player.z }, event.ref === 'side-scrape', event.collisionSurface); renderer.impact(event.x ?? 0, event.z ?? 0, event.value ?? 5); }
  if (event.type === 'reward') {
    // Every payment counts its bills; the mission chord follows separately once the scene ends.
    audio.play('cash');
    ui.notify(event.text ?? `+$${event.value ?? 0}`, 'PAYMENT RECEIVED', event.text ? 6 : 4, 'cash');
  }
  if (event.type === 'vehicle') {
    // Two-wheelers have no door: a stand kick and a seat take its place.
    if (event.key === 'helicopter_boarded') {
      ui.notify('Rotor starting. Lift off when the rotor is ready; the flight panel shows your controls.', 'KESTREL · FLIGHT CONTROLS', 7, 'helicopter');
    } else if (event.key === 'helicopter_landed') {
      audio.collision(Math.max(2, event.value ?? 2), { x: event.x ?? state.player.x, z: event.z ?? state.player.z });
      if (event.ref === state.player.vehicleId && !checkpointTravelReason(state)) saveCheckpoint();
    } else if (event.key === 'enter_vehicle') {
      const car = activeVehicle(state);
      if (rideBody(car)) {
        audio.play('bike-mount');
        if (event.ref !== 'engine-running') audio.play('ignition', .3);
      } else {
        const model = car ? resolveVehicleModel(car) : undefined;
        audio.vehicleDoor(true, model ? engineFamilyFor(model) : undefined, event.ref === 'engine-running', model?.visual.body);
      }
    } else if (event.key === 'exit_vehicle') {
      const car = state.vehicles.find(item => item.id === event.ref);
      const model = car ? resolveVehicleModel(car) : undefined;
      const at = car ? { x: car.x, z: car.z } : undefined;
      if (lastRide) audio.play('bike-mount'); else audio.vehicleDoor(false, undefined, false, model?.visual.body, at);
      if (model && car && car.health > 0 && !car.flight && !isWatercraft(car)) audio.vehicleShutdown(engineFamilyFor(model), at);
      if (car?.workshop && workshopTravelReady(state)
        || (car?.flight || isWatercraft(car)) && !checkpointTravelReason(state)) saveCheckpoint();
    } else if (event.key === 'police_dismount') {
      const car = state.vehicles.find(item => item.id === event.ref);
      audio.vehicleDoor(false, undefined, false, car ? resolveVehicleModel(car).visual.body : undefined,
        { x: event.x ?? state.player.x, z: event.z ?? state.player.z });
    } else if (event.key === 'home_stairs') {
      audio.streetFoley('stone-step');
      audio.streetFoley('stone-step', .24);
    }
    else if (event.key === 'vehicle_wrecked') audio.play('wreck', 0, { x: event.x ?? state.player.x, z: event.z ?? state.player.z });
    else if (event.text) ui.notify(event.text, event.key.startsWith('helicopter_') ? 'FLIGHT' : event.key.startsWith('marine_') ? 'HARBOR' : 'MARA', event.key === 'marine_boarded' ? 7 : 4);
    if ((event.key === 'marine_ashore' || event.key === 'marine_boarded') && !checkpointTravelReason(state)) saveCheckpoint();
  }
  if (event.type === 'pursuit' && event.key.startsWith('marine_') && event.text) {
    ui.notify(event.text, 'MARINE POLICE', 5, 'anchor'); audio.play('alert');
  }
  if (event.key === 'worker_boarded' || event.key === 'worker_exited') {
    const car = activeVehicle(state);
    const body = car ? resolveVehicleModel(car).visual.body : undefined;
    if (body === 'van' || body === 'minibus') audio.streetFoley('door-van');
    else if (body === 'bus') audio.streetFoley('door-bus');
  }
  if (event.key === 'arrested') audio.play('busted');
  if (event.key === 'hurt') audio.play('down');
  if (['city_failed', 'campaign_vehicle_wrecked', 'p00_delivery_lost'].includes(event.key)) audio.play('fail');
  const stageMap: Record<string, Exclude<keyof typeof MISSION_BEATS, 'offer'>> = { p00_accepted: 'delivery', delivery_completed: 'ticket', p00_ticket_taken: 'collect', target_entered: 'escape', p00_bag_delivered: 'debrief', p00_completed: 'complete' };
  if (event.key === 'pursuit_cleared') {
    audio.theme?.queue('escape', .18);
    if (workshopTravelNeedsSave()
      || (activeVehicle(state)?.flight || isWatercraft(activeVehicle(state))) && !checkpointTravelReason(state)) saveCheckpoint();
    if (state.mission.stage === 'return') stageMap.pursuit_cleared = 'return';
  }
  if (stageMap[event.key]) {
    const scene = stageMap[event.key];
    // Desk interactions may arrive mid-sentence. Let those exchanges finish,
    // while a new pursuit state supersedes a call about the old one.
    const interrupt = scene === 'delivery' || scene === 'escape' || scene === 'return';
    ui.queueDialogue(MISSION_BEATS[scene].dialogue, interrupt, scene);
    if (scene === 'escape') { searchExchangeHeard = false; audio.play('notice'); }
    saveCheckpoint();
  }
  if (event.key === 'p00_accepted') ui.missionBanner('DENNY ROOK', 'The Wrong Car');
  if (event.key === 'harbor_phone_ring') audio.playPhoneRing(state.player);
  if (event.key === 'p00_delivery_lost') ui.notify('The Aster is disabled. Returning to the last checkpoint.', 'DELIVERY LOST', 5);
  if (event.key === 'p00_completed') completionPending = 'P00';
  if (event.key === 'm01_completed') completionPending = 'M01';
  if (event.key === 'm02_completed') completionPending = 'M02';
  if (event.key === 'm03_completed'){completionPending='M03';audio.playPhoneRing(state.player,fridayPhone(state));}
  if(event.key==='friday_note'){ui.notify(event.text??'','FRIDAY LIST',5);return;}
  if(event.key==='friday_receiver'){audio.play('radio-toggle');ui.missionBanner('ROZ HARKER','Friday List');}
  if(event.key==='friday_settled'){questSuccessSound();ui.missionBanner('SHIFT SETTLED','Friday List','Dispatch key · Freight Exchange');}
  if(event.key==='friday_catch'||event.key==='friday_drop'||event.key==='friday_loaded')audio.play(event.key==='friday_drop'?'hit':'handoff');
  if (event.key === 'm01_started' || event.key === 'm02_started' || event.key === 'm03_started') {
    const contact = event.key === 'm01_started' ? ['TESS BELL', 'Outstanding Balance'] : event.key === 'm02_started' ? ['VINCE', 'Harbor Rate'] : ['INEZ CALDER', 'Everybody Eats'];
    ui.missionBanner(contact[0], contact[1]); completionPending = null;
  }
  if (event.key.startsWith('m04_')) {
    saveCheckpoint();
    if(event.key==='m04_started') ui.missionBanner('TESS BELL','Siren Test');
    if(event.key==='m04_split' || event.key==='m04_setup') ui.notify(event.text ?? '', 'BELL AUTO', 2, 'bell-auto');
    if(event.key==='m04_completed') completionPending='M04';
  }
  if (Object.hasOwn(PEOPLE_DIALOGUE,event.key) && isCampaignScene(event.key)) {
    ui.queueDialogue(PEOPLE_DIALOGUE[event.key], false, event.key);
  }
  if (event.key==='story_checkpoint') saveCheckpoint();
  if (event.key==='story_passenger_door') audio.play('door');
  if (event.key==='story_service') {
    audio.play(event.ref==='repair'?'repair':'first-aid');
    ui.notify(event.text??'',event.ref==='repair'?'UNION GARAGE':'MERCER',5);
  }
  if (event.key==='story_started' || event.key==='story_passed') {
    const job=PEOPLE_JOBS[event.ref as JobId];
    if (event.key==='story_started') ui.missionBanner(job.contact.toUpperCase(),job.title,job.act);
    else { completionPending=event.ref!.toUpperCase() as Uppercase<JobId>; audio.play('handoff'); }
  }
  if (event.key==='story_failed' || event.key==='story_note' || event.key==='story_match' || event.key==='story_shutter') {
    ui.notify(event.text??'',event.key==='story_failed'?'CHECKPOINT RECOVERY':event.key==='story_match'?'EVIDENCE':'NIGHT SHIFT',5);
    if (event.key==='story_shutter') audio.nightFoley('last-boat',state.player);
    if (event.key==='story_match') audio.nightFoley('carbon-copy',state.player);
  }
  if (event.key==='m09_private'||event.key==='m09_sold') audio.nightFoley('white-glove',state.player);
  if (event.key.startsWith('m05_')) {
    const lines = M05_DIALOGUE[event.key];
    // Marr's page and his radio calls wait their turn; the meeting, the seizure and Denny's desk cut in.
    if (lines && event.key !== 'm05_paged') ui.queueDialogue(lines, event.key === 'm05_offer' || event.key === 'm05_seize' || event.key === 'm05_denny', isCampaignScene(event.key) ? event.key : undefined);
    if (event.key === 'm05_offer') ui.missionBanner('LEONARD MARR', 'Courtesy Call');
    if (event.key === 'm05_grabbed') ui.notify(event.text ?? '', `GRABBED ${event.value ?? 1} / 3`, 4);
    if (event.key === 'm05_taken') { audio.play('busted'); ui.notify(event.text ?? '', 'TAKEN', 7); }
    if (event.key === 'm05_no_gun') ui.notify(event.text ?? '', 'NO GUN', 3);
    if (event.key === 'm05_sidearm') ui.notify(event.text ?? '', 'ROOK SIDEARM', 6);
    if (event.key === 'm05_completed') completionPending = 'M05';
    if (['m05_paged', 'm05_seize', 'm05_dispatch', 'm05_clear', 'm05_completed'].includes(event.key)) saveCheckpoint();
  }
  const dialogue = SIREN_DIALOGUE[event.key] ?? CAMPAIGN_DIALOGUE[event.key] ?? M03_DIALOGUE[event.key];
  if (dialogue) {
    ui.queueDialogue(dialogue, event.key === 'm04_siren' || event.key === 'm04_started' || event.key === 'm01_started' || event.key === 'm02_started' || event.key === 'm03_started' || event.key === 'm03_worker_downed', isCampaignScene(event.key) ? event.key : undefined);
    if (!isCampaignScene(event.key) && !event.key.includes('_completed')) audio.play('notice');
  }
  if (['m01_started', 'm01_collected', 'm01_completed', 'm02_started', 'm02_collected', 'm02_pressure', 'm02_partner_rescued', 'm02_completed', 'workshop_repaired'].includes(event.key)) saveCheckpoint();
  if (['m03_started', 'm03_arrived', 'm03_worker_recruited', 'm03_extracted', 'm03_worker_boarded', 'm03_worker_safe', 'm03_completed'].includes(event.key)) saveCheckpoint();
  if (event.key === 'm03_arrived' || event.key === 'm03_extracted' || event.key === 'm03_blocked') ui.notify(event.text ?? '', 'EVERYBODY EATS', 6);
  if (event.key === 'player_strike') audio.play('swing');
  if (event.key === 'player_dodge') audio.play('dodge');
  if (event.key === 'm03_alarm') audio.play('alert');
  if (event.key === 'delivery_completed' || event.key === 'p00_bag_delivered' || event.key === 'courier_completed') audio.play('handoff');
  if (event.key === 'worker_waiting' || event.key === 'worker_following' || event.key === 'worker_boarded' || event.key === 'worker_down' || event.key === 'worker_too_far') ui.notify(event.text ?? 'Kian is aboard. You can drive.', event.key === 'worker_down' ? 'EXTRACTION INTERRUPTED' : 'KIAN', 5);
  if (event.key === 'm01_bonus_lost') ui.notify('The careful delivery bonus is lost. Bring the customer’s car back for the base payment.', 'TESS / OUTSTANDING BALANCE', 7);
  if (event.key === 'campaign_vehicle_wrecked') ui.notify(event.text ?? 'The job vehicle is disabled. Restore the checkpoint to retry without losing story progress.', 'JOB VEHICLE DISABLED', 8);
  if (event.key === 'workshop_repaired') { audio.play('repair'); ui.notify('Tess has you back on the road.', 'BELL AUTO', 5, 'bell-auto'); }
  const reactiveKey = state.campaign.freightUnlocked ? event.key.replace(/^courier_/, 'freight_') : event.key;
  if (reactiveKey === 'pursuit_searching') {
    if (!searchExchangeHeard && state.mission.stage === 'escape') {
      ui.queueDialogue(EVENT_DIALOGUE[reactiveKey], false, reactiveKey);
      searchExchangeHeard = true;
    }
  } else if (EVENT_DIALOGUE[reactiveKey]) {
    const scene = reactiveKey === 'target_wrecked' || reactiveKey === 'vehicle_repaired' ? reactiveKey : undefined;
    ui.queueDialogue(EVENT_DIALOGUE[reactiveKey], false, scene);
  }
  if (event.key === 'vehicle_repaired') { audio.play('repair'); saveCheckpoint(); }
  if (event.key === 'courier_started' || event.key === 'courier_completed') saveCheckpoint();
  if (event.key === 'evidence_recovered') saveCheckpoint();
  if (event.key === 'checkpoint_recovered') {
    ui.routeToHelipad();
    searchExchangeHeard = false; syncHeldWeapon();
    audio.clearRacing();
    audio.theme?.clear();
    stopCapture('Checkpoint restored'); completionPending = null; renderer.snapToPlayer(state);
    if (!ui.workerRecoveryPlaying) ui.queueDialogue([], true);
    ui.notify(event.text ?? objectiveFor(state, WORLD).title, 'CHECKPOINT RESTORED', 5, 'save-backup');
  }
  if (event.key === 'target_wrecked' || event.key === 'evidence_recovered' || event.key === 'arrested' || event.key === 'hurt' || event.key === 'vehicle_stranded') ui.notify(event.text ?? 'Return to the checkpoint.', 'NIGHT SHIFT', 7);
  if (event.key === 'pursuit_searching') ui.notify('Contact lost. Stay out of sight.', 'PURSUIT', 4, 'field-report');
  if (event.key === 'police_identification_warning') audio.play('notice');
  if (event.key === 'police_transfer_seen' || event.key === 'police_vehicle_identified') {
    audio.play('notice'); ui.notify(event.text ?? 'Dispatch has updated the suspect description.', 'POLICE DESCRIPTION', 5, 'case-person');
  }
  if (event.key === 'police_transfer_hidden') ui.notify(event.text ?? 'The search continues.', 'VEHICLE DESCRIPTION', 5, 'case-plate');
  if (event.key === 'palace_report' || event.key === 'disturbance_reported' || event.key === 'pursuit_escalated' || event.key === 'police_specialist_dispatched') { audio.play('notice'); ui.notify(event.text ?? 'More patrols are responding.', 'POLICE DISPATCH', 6, 'field-report'); }
}

/** Listener, nearby traffic and the nearest sounding patrol for the recorded street layers. */
function cityAudioContext(current: GameState, listener: { x: number; z: number }, vehicle: ReturnType<typeof activeVehicle>) {
  const traffic: TrafficSample[] = [];
  const helicopters: HelicopterSound[] = [];
  const watercraft: MarineSound[] = [];
  const emergency: Partial<Record<EmergencyTone, { x: number; z: number }>> = {};
  const toneDistances: Record<EmergencyTone, number> = { ambulance: Infinity, fire: Infinity };
  let serviceSpray: { x: number; z: number } | undefined, sprayDistance = Infinity;
  for (const call of current.emergency?.incidents ?? []) for (const member of call.crew) {
    if (member.action !== 'spray' || !member.sprayTarget) continue;
    const actor = current.peds.find(ped => ped.id === member.actorId);
    if (!actor || actor.health <= 0) continue;
    const distance = (actor.x - listener.x) ** 2 + (actor.z - listener.z) ** 2;
    if (distance < sprayDistance) { serviceSpray = actor; sprayDistance = distance; }
  }
  for (const cast of current.worldIncidents?.scene?.cast ?? []) {
    if (!cast.spray) continue;
    const actor = current.peds.find(actor => actor.id === cast.id);
    if (!actor || actor.health <= 0 || actor.stunTimer > 0 || actor.reaction || actor.mode === 'riding') continue;
    const distance = (actor.x - listener.x) ** 2 + (actor.z - listener.z) ** 2;
    if (distance < sprayDistance) { serviceSpray = actor; sprayDistance = distance; }
  }
  const marinePaused = isDecember(current.regional?.finale);
  let patrol: { x: number; z: number } | undefined, patrolDistance = Infinity;
  for (const car of current.vehicles) {
    if (isWatercraft(car)) {
      // December advances only its on-foot scene; saved hull motion is not an audible engine or wake.
      if (marinePaused) continue;
      watercraft.push({ id: car.id, x: car.x, z: car.z, speed: car.speed, throttle: car.marine?.throttle ?? 0,
        running: !!car.driver && car.health > 0, occupied: car === vehicle, modelId: car.modelId, health: car.health });
      const range = (car.x - listener.x) ** 2 + (car.z - listener.z) ** 2;
      if (car.siren && car.driver === 'police' && range < patrolDistance) { patrol = car; patrolDistance = range; }
      continue;
    }
    if (car.flight) {
      if (car.flight.rotor > .01) helicopters.push({ id: car.id, x: car.x, z: car.z, altitude: car.flight.altitude,
        rotor: car.flight.rotor, speed: Math.hypot(car.vx, car.vz), lift: car.flight.verticalSpeed, load: car.flight.load, occupied: car === vehicle });
      continue;
    }
    if (car === vehicle) continue;
    const dx = car.x - listener.x, dz = car.z - listener.z, distance = dx * dx + dz * dz;
    const service = car.role === 'emergency' || car.id.startsWith('civic-') || car.id.startsWith('world-incident-');
    if ((car.role === 'traffic' || service || car.driver === 'racer' || car.driver === 'mara' || car.driver === 'kian')
      && distance < 1764 && car.health > 0 && (car.driver || service && car.workLights)) {
      const model = resolveVehicleModel(car);
      const large = engineFamilyFor(model) === 'heavy-diesel';
      const driver = car.driver === 'traffic' ? car.traffic : undefined;
      traffic.push({ id: car.id, x: car.x, z: car.z, speed: Math.abs(car.speed), vx: car.vx, vz: car.vz,
        family: engineFamilyFor(model), body: model.visual.body, large, braking: car.brakeLight,
        hornSerial: driver?.hornSerial, honking: !!driver && current.time < driver.hornUntil });
    }
    if (car.siren) {
      const tone = emergencyTone(resolveVehicleModel(car).visual.body);
      if (tone) {
        if (distance < toneDistances[tone]) { emergency[tone] = car; toneDistances[tone] = distance; }
      } else if (car.role === 'police' && distance < patrolDistance) { patrol = car; patrolDistance = distance; }
    }
  }
  let count = 0, px = 0, pz = 0, sidewalkDensity = 0;
  let musician: { x: number; z: number; pulse: number } | undefined;
  for (const ped of current.crowd) {
    if (ped.post?.activity === 'play' && streetActivity(ped) === 'play') {
      musician = { x: ped.x, z: ped.z, pulse: Math.floor(buskerPulse(current.time)) };
    }
    const distance = (ped.x - listener.x) ** 2 + (ped.z - listener.z) ** 2;
    if (ped.mode === 'idle' || ped.mode === 'walk') {
      if (distance < 784) sidewalkDensity += 1 - Math.sqrt(distance) / 28;
    }
    if (ped.mode !== 'panic' || distance > 1600) continue;
    count++; px += ped.x; pz += ped.z;
  }
  return {
    helicopters, helicopter: !!vehicle?.flight, watercraft, marine: isWatercraft(vehicle), swimming: !!current.player.swimming,
    listenerAltitude: vehicle?.flight?.altitude ?? 0,
    x: listener.x, z: listener.z, vehicleKind: vehicle?.kind, vehicleBody: rideBody(vehicle), vehicleHealth: vehicle?.health ?? 100,
    engineFamily: vehicle ? engineFamilyFor(resolveVehicleModel(vehicle)) : undefined,
    patrol, emergency, serviceSpray, traffic, sidewalkDensity, station: activeRadioStation().id,
    musician, crowd: current.crowd, dialogueBusy: ui.dialogueBusy || current.recoveryTimer > 0 || quietActExchange(current),
    panic: count ? { count, x: px / count, z: pz / count } : undefined,
  };
}

/** Both roadside and building fires belong to the same restrained exterior mix. */
function nearestStreetFire(current: GameState, listener: { x: number; z: number }, december: boolean) {
  let nearest = nearestVehicleFire(december ? current.vehicles.filter(car => !isWatercraft(car)) : current.vehicles, listener);
  let distance = nearest ? (nearest.x - listener.x) ** 2 + (nearest.z - listener.z) ** 2 : 50 * 50;
  for (const patch of current.worldIncidents?.scene?.fire?.patches ?? []) {
    if (patch.heat <= .01) continue;
    const next = (patch.x - listener.x) ** 2 + (patch.z - listener.z) ** 2;
    if (next < distance) { nearest = { x: patch.x, z: patch.z, intensity: Math.min(1, patch.heat) }; distance = next; }
  }
  return nearest;
}

let warmActMission: ActMission|undefined;
let warmHighMission: string|undefined;
let warmStormMission: keyof typeof stormScript|undefined;
let warmEnding: string|undefined;
function frame(now: number): void {
  if (disposed) return;
  frameHandle = requestAnimationFrame(frame);
  // One loop keeps running, but nothing simulates or touches the GPU while the context is lost.
  if (graphicsLost) { lastTime = now; return; }
  if (reviewFramePeriod && now - lastTime < reviewFramePeriod) return;
  const actBeat=state.regional?.beat==='done'?activeAct(state):undefined;
  const actMission=actBeat?ACT_STEPS[actBeat].mission:undefined;
  if(actMission&&actMission!==warmActMission&&audio.opening){
    const ids=new Set(actScript[actMission].map(row=>String(row[0])));
    if(actMission==='M30')ids.add('av_playback');
    for(const id of ids)audio.opening.prepare(id,'audio/act-v/'+id+'.ogg');
    warmActMission=actMission;
  }
  const f=state.regional?.finale;
  const group=f?(isDecember(f)?'E01'+ENDINGS[f.route].slice(-1):ENDINGS[f.route]):undefined;
  if(group&&group!==warmEnding&&audio.opening){
    const decCues=f?.route==='books'?['end_calls']:f?.route==='city'?['end_office']:['end_news',state.regional?.act?.lease==='crew'?'end_crew':'end_dispatch'];
    const rows=group.startsWith('E01')?endingScript.E01.filter(row=>decCues.includes(String(row[0]))):endingScript[group as keyof typeof endingScript]??[];
    for(const id of new Set(rows.map(row=>String(row[0]))))audio.opening.prepare(id,'audio/finale/'+id+'.ogg');
    if(group==='M36A')audio.opening.prepare('av_playback',dialogueFile('av_playback'));
    warmEnding=group;
  }
  const stormBeat=state.regional?.storm?.beat;
  const stormMission=stormBeat&&STORM_BEATS[stormBeat].mission;
  if(stormMission&&stormMission!==warmStormMission&&audio.opening){
    if(stormMission==='M34'){
      for(const cue of ['av6_shelter_curb','av6_shelter_desk'] as const)audio.opening.prepare(cue,dialogueFile(cue));
    }else for(const cue of new Set(stormScript[stormMission].map(row=>String(row[0]))))audio.opening.prepare(cue,'audio/act-vi/'+cue+'.ogg');
    warmStormMission=stormMission;
  }
  const highBeat=state.highWater?.beat;
  const nextHigh=highBeat==='done'?null:highBeat?BEATS[highBeat].mission:state.retaliation?.stage==='done'?'M12':null;
  if(nextHigh && nextHigh!==warmHighMission && audio.opening){
    const rows=chapterScript[nextHigh.toLowerCase() as 'm12'|'m13'|'m14'|'m15'|'m16'];
    for(const id of new Set([...rows,...(nextHigh==='M14'?chapterScript.outcome:nextHigh==='M12'?chapterScript.exhibit:[])].map(row=>String(row[0]))))audio.opening.prepare(id,'audio/high-water/'+id+'.ogg');
    warmHighMission=nextHigh;
  }
  root.classList.toggle('dispatch-memory',memoryBeat(state.highWater?.beat));
  root.classList.toggle('weapons-checked',unarmedBeat(state.highWater?.beat));
  const frameWorkStartedAt = performance.now();
  const rawFrameMs = Math.max(0, now - lastTime);
  const dt = Math.min(rawFrameMs / 1000, .1); lastTime = now;
  elapsedRender += rawFrameMs / 1000; frames++;
  if (elapsedRender >= 1) { fps = frames / elapsedRender; frames = 0; elapsedRender = 0; }
  input.inVehicle = !!state.player.vehicleId;
  input.inHelicopter = !!activeVehicle(state)?.flight;
  const upcoming = state.campaign.courtesy==='done'?state.story.stage.slice(0,3):'';
  if (audio.opening && upcoming && upcoming!==warmStoryJob && Object.hasOwn(PEOPLE_JOBS,upcoming)) {
    audio.opening.prepareChapter(upcoming); warmStoryJob=upcoming;
  }
  const equipped = state.arsenal.equipped;
  input.driveBy = !input.inHelicopter && equipped !== 'unarmed' && !!WEAPONS[equipped].oneHanded;
  input.continuousCommand = industrialOperating(state) || state.rare.active?.id === 'K03';
  const till = holdupStatus(state, WORLD);
  input.trafficStopControls = state.trafficLaw?.stop?.phase === 'citation';
  input.holdupControls = started && ui.screen === 'game' && !arsenal.opened && !state.trafficLaw?.stop && !!till?.canHold;
  input.noScriptControls = started && ui.screen === 'game' && !arsenal.opened && !!state.noScript?.active;
  const sampled = input.sample(); pendingInteract ||= sampled.interact;
  if (started && ui.screen === 'game' && !state.retaliation && state.yard?.outcome && pendingInteract) begin(false, true);
  if (state.yard?.lead === 'mara' && input.yardControls) pendingYardCall ||= !!sampled.yardWork || !!sampled.command;
  if (state.yard?.lead === 'kian' && input.yardControls) pendingCrewHorn ||= !!sampled.horn;
  pendingEquip = sampled.equip ?? pendingEquip;
  pendingAttack ||= !!sampled.attack; pendingDodge ||= !!sampled.dodge; pendingCommand ||= !!sampled.command;
  pendingReload ||= !!sampled.reload; pendingWeaponCycle ||= !!sampled.weaponCycle;
  if (sampled.weaponSlot !== undefined) pendingWeaponSlot = sampled.weaponSlot;
  const pointerActive = !state.safehouse.inside && !state.venue && !state.lottery.vacation.trip && input.enabled && !input.controllerActive;
  const pointer = pointerActive ? input.aimPointer : null;
  const pointerAiming = input.inVehicle ? input.driveBy
    : weaponInHand(state) !== 'unarmed' || input.aimHeld || pendingAttack;
  if (pointer && pointerAiming) {
    let target = renderer.groundAtScreen(pointer.x, pointer.y);
    const seeker = equipped === 'roman-candle' || equipped === 'unarmed' && state.combat.equipped === 'rocket-launcher';
    if (!seeker) {
      const viewport = ui.viewport.getBoundingClientRect();
      let closest = Infinity;
      // The cursor picks the visible body. Ground-plane projection alone aims
      // behind elevated birds and above tiny rodents in the overhead camera.
      for (const animal of state.animals.actors) {
        if (animal.health <= 0 || Math.abs(animal.x - state.player.x) > 110 || Math.abs(animal.z - state.player.z) > 110) continue;
        // Pick the body where it was drawn this frame; culled, over-budget and building-hidden animals are not targets (#109).
        const body = ANIMAL_SPECIES[animal.speciesId], drawn = renderer.animalPickPoint(animal.id, body.height * .55);
        if (!drawn) continue;
        const point = renderer.project(drawn.x, drawn.z, drawn.y);
        if (!point.visible) continue;
        const edge = renderer.project(drawn.x + body.width * .6, drawn.z + body.length * .4, drawn.y);
        const radius = Math.max(4, Math.min(16, Math.hypot(edge.x - point.x, edge.y - point.y)));
        const distance = Math.hypot(point.x + viewport.left - pointer.x, point.y + viewport.top - pointer.y);
        if (distance <= radius && distance < closest && !renderer.buildingCovers(state, drawn)) { target = animal; closest = distance; }
      }
    }
    // Seekers can acquire the visible aircraft, instead of the pavement behind it.
    if (!input.inVehicle && seeker) {
      const viewport = ui.viewport.getBoundingClientRect();
      let closest = 38;
      for (const aircraft of state.vehicles) {
        if (!aircraft.flight || aircraft.flight.altitude < 3 || aircraft.health <= 0) continue;
        const point = renderer.project(aircraft.x, aircraft.z, aircraft.flight.altitude + 1.25);
        const distance = Math.hypot(point.x + viewport.left - pointer.x, point.y + viewport.top - pointer.y);
        if (point.visible && distance < closest) { target = aircraft; closest = distance; }
      }
    }
    if (target) {
      const dx = target.x - state.player.x, dz = target.z - state.player.z, length = Math.hypot(dx, dz);
      if (length > .2) { sampled.aimX = dx / length; sampled.aimZ = dz / length; sampled.aimDistance = length; }
    }
  }
  sampled.deliberateAim = input.aimHeld || input.controllerActive && Math.hypot(sampled.aimX ?? 0, sampled.aimZ ?? 0) > .12;
  const paused = ui.screen !== 'game' || arsenal.opened;
  // The paused frame shows current poses. Until the first step after resuming, keep showing them
  // instead of replaying the stale previous-to-current segment backwards (#117).
  if (wasPaused && !paused) holdResumePose = true;
  wasPaused = paused;
  const gameplayFrameMs = !paused && started && !document.hidden && gameplayFrameAt !== null ? now - gameplayFrameAt : null;
  gameplayFrameAt = !paused && started && !document.hidden ? now : null;
  const current = started ? state : menuState;
  let steps = 0;
  let droppedSimulationMs = Math.max(0, rawFrameMs - 100);
  if (!paused || !started) {
    accumulator += dt;
    // A tap that landed in a frame too short for a step still moves the lead on the next step.
    const tapped = carriedMove && !sampled.moveX && !sampled.moveZ && !sampled.throttle && !sampled.steer ? carriedMove : null;
    while (accumulator >= FIXED_STEP && steps < 6) {
      renderer.capturePrevious(current);
      const controls: GameInput = started && !current.venue?.pool ? { ...sampled, ...(steps === 0 ? tapped : null), interact: pendingInteract, attack: pendingAttack || sampled.attack, dodge: pendingDodge, command: input.continuousCommand ? sampled.command : pendingCommand,
        equip: pendingEquip, reload: pendingReload, weaponCycle: pendingWeaponCycle, weaponSlot: pendingWeaponSlot,
        yardWork: sampled.yardWork || pendingYardCall, horn: sampled.horn || pendingCrewHorn } : EMPTY_INPUT;
      const closing=current.regional?.finale?.beat;
      if(started&&(closing==='cGangway'||closing==='bLeave'||closing==='aCounsel')){
        const wantsDeparture=controls.interact||heldDeparture?.state===current&&heldDeparture.beat===closing;
        if(wantsDeparture&&finalePrompt(current)){
          const wait=!!ui.endingDepartureLine(current);
          controls.interact=!wait;heldDeparture=wait?{state:current,beat:closing}:undefined;
        }else heldDeparture=undefined;
      }else heldDeparture=undefined;
      const drivingInput = started && reviewRoadControls ? reviewRoadControls(current, controls, FIXED_STEP) : controls;
      if (started) storyRain = Math.max(0, Math.min(1, storyRain + (wantsStoryRain(current) ? FIXED_STEP : -FIXED_STEP) / 8));
      stepGame(current, drivingInput, FIXED_STEP, WORLD, renderer.groundViewBounds(), currentClimate(current));
      pendingYardCall = pendingCrewHorn = false;
      pendingInteract = false; pendingAttack = false; pendingDodge = false; pendingCommand = false; pendingEquip = undefined; accumulator -= FIXED_STEP; steps++;
      pendingReload = false; pendingWeaponCycle = false; pendingWeaponSlot = undefined;
    }
    if (steps === 6) { droppedSimulationMs += Math.max(0, accumulator * 1000); accumulator = 0; }
    if (steps > 0) holdResumePose = false;
    carriedMove = steps === 0 && (sampled.moveX || sampled.moveZ || sampled.throttle || sampled.steer)
      ? { throttle: sampled.throttle, steer: sampled.steer, moveX: sampled.moveX, moveZ: sampled.moveZ } : steps === 0 ? carriedMove : null;
  }
  // Key events between frames must see the completed boarding/exit transition.
  // Otherwise an immediate arsenal press can be rejected using the old context.
  input.inVehicle = !!state.player.vehicleId;
  input.inHelicopter = !!activeVehicle(state)?.flight;
  const forkControls=!!state.yard||drivingFridayLift(state);
  if(started && input.yardControls!==forkControls){
    input.yardControls=forkControls;root.classList.toggle('yard-rehearsal',!!state.yard);renderer.snapToPlayer(state);
  }
  if (started) {
    for (const event of state.events) if (event.id > lastEventId) { handleEvent(event); lastEventId = event.id; }
    // Tell the simulation what has been shown, so a busy frame never trims an unread receipt.
    state.eventAck = lastEventId;
    if (preparationAfterTape && !ui.boothRecordingPlaying && ui.screen === 'game') {
      preparationAfterTape = false;
      if (state.regional?.act?.beat === 'preparation') screen('campaign');
    }
    // Both arsenals draw, holster and finish a reload through the same hand.
    const hand = weaponInHand(state), reloading = state.arsenal.reloadLeft > 0;
    if (hand !== heldWeapon) audio.play(hand === 'unarmed' ? 'holster' : 'draw');
    if (streetReloading && !reloading && hand === state.arsenal.equipped) audio.play('ready');
    heldWeapon = hand; streetReloading = reloading;
    lastRide = rideBody(activeVehicle(state));
    if ((checkpointSavePending && now - inventorySaveAt >= 5000) ||
      ((state.arsenal.inventoryRevision !== storedInventoryRevision || state.wardrobe.revision !== storedWardrobeRevision) && now - inventorySaveAt >= 10000) ||
      (now - inventorySaveAt >= 5000 && holdupReceipt() !== storedHoldupReceipt) ||
      (now - inventorySaveAt >= 5000 && (state.noScript?.revision ?? 0) !== storedNoScriptRevision) ||
      (state.animals.revision !== storedAnimalRevision && now - inventorySaveAt >= 5000) ||
      (state.street.revision !== storedStreetRevision && now - inventorySaveAt >= 30000) ||
      (state.rivals.revision !== storedRivalRevision && now - inventorySaveAt >= 5000) ||
      (state.openFile.revision !== storedOpenFileRevision && now - inventorySaveAt >= 5000) ||
      (state.streetDamage.revision !== storedStreetDamageRevision && now - inventorySaveAt >= 10000) ||
      (state.businesses.revision !== storedBusinessRevision && now - inventorySaveAt >= 5000) ||
      (state.workshop.revision !== storedWorkshopRevision && now - inventorySaveAt >= 5000) ||
      (state.classifieds.revision !== storedClassifiedsRevision && now - inventorySaveAt >= 5000) ||
      (now - inventorySaveAt >= 30000 && workshopTravelNeedsSave()) ||
      (state.businesses.active !== null && state.time - storedBusinessTime >= 5 && now - inventorySaveAt >= 5000) ||
      (businessIncomeRunning() && state.time - storedBusinessTime >= 30 && now - inventorySaveAt >= 30000) ||
      ((activeVehicle(state)?.flight || isWatercraft(activeVehicle(state))) && !checkpointTravelReason(state) && now - inventorySaveAt >= 30000) ||
      (now - inventorySaveAt >= 30000 && (partnerReceipt() !== storedPartner || JSON.stringify(state.nutrition) !== storedNutrition || JSON.stringify(state.lottery) !== storedLottery))) saveCheckpoint();
    if (!state.yard && !paused && !completionPending && !ui.dialogueBusy && canReceiveHomeCall(state)) {
      homeQuietTime += dt;
      if (homeQuietTime >= 2.5) deliverHomeCall(state, WORLD);
    } else homeQuietTime = 0;
    if (completionPending && !ui.dialogueBusy && ui.screen === 'game') {
      const titles = { P00: 'The Wrong Car', M01: 'Outstanding Balance', M02: 'Harbor Rate', M03: 'Everybody Eats', M04: 'Siren Test', M05: 'Courtesy Call', M06: PEOPLE_JOBS.m06.title, M07: PEOPLE_JOBS.m07.title, M08: PEOPLE_JOBS.m08.title, M09: PEOPLE_JOBS.m09.title, M10: PEOPLE_JOBS.m10.title };
      questSuccessSound();
      ui.missionBanner('MISSION PASSED', titles[completionPending], completionPending === 'M04' ? 'Handling setups and timed laps unlocked' : completionPending === 'M05' ? 'Offer refused  ·  Rook Sidearm from Denny' : completionPending === 'P00' ? '$450  ·  Red Book and cassette recovered' : Object.hasOwn(PEOPLE_JOBS,completionPending.toLowerCase()) ? 'Recorded in Missions & Objectives' : '$' + state.campaign.lastPayout);
      // Denny's scene has played out on the audio clock, which can run ahead of a hitching simulation.
      if (completionPending === 'M05') endCourtesyDebrief(state);
      completionPending = null;
    }
  }
  const vehicle = activeVehicle(current);
  const december=isDecember(current.regional?.finale);
  if(currentStatement&&currentStatement.state===state&&!ui.dialogueBusy&&ui.screen==='game'){
    completeWitnessStatement(state,WORLD,currentStatement.cue);
    currentStatement=undefined;
  }
  if(currentAmbitionScene){
    const pending=currentAmbitionScene;
    const sceneAt=rareAnchor(state,pending.kind==='visit'?pending.run.id:pending.id);
    const sameSource=pending.kind==='visit'
      ?pending.run===state.rare.active&&pending.run.text.pendingCue===pending.cue
      :rareAvailable(state)&&state.rare.records[pending.id]===pending.record&&pending.record.text.pendingMemoryCue===pending.cue;
    if(!started||pending.state!==state||pending.owner!==activeProtagonist(state)||!sameSource||
      pending.revision!==ui.dialogueInterruptionRevision||state.recoveryTimer>0||state.player.health<=0||state.wanted.phase!=='clear'||
      state.venue||state.safehouse.inside||state.player.swimming||state.player.vehicleId||
      Math.hypot(state.player.x-sceneAt.x,state.player.z-sceneAt.z)>8){
      interruptAmbitionCaptions();
    } else if(ui.screen==='game'&&!paused&&!document.hidden&&!ui.sceneCaptionsPending(pending.sequence)){
      const finished=pending.kind==='visit'?finishAmbitionScene(state,pending.cue):finishAmbitionMemory(state,pending.cue);
      if(finished)currentAmbitionScene=undefined;
    }
  }
  if(pendingCredits&&!ui.dialogueBusy&&ui.screen==='game'){pendingCredits=false;screen('campaign');}
  const climate = currentClimate(current);
  ui.venues.setWeather(climate.weather); ui.atlas.setWeather(climate.weather);
  if(started && !paused && current.player.x>612)current.county.sheltering=climateLevel(climate,'rain')>.35 || climateLevel(climate,'snow')>.4;
  const audioPaused = paused || !started || document.hidden;
  const broadcast = started ? nightBroadcast(current) : undefined;
  const ferryQuiet=current.regional?.finale?december||current.regional.finale.beat==='cClerk':['park','window','terminal'].includes(current.regional?.storm?.beat??'');
  const quietAmbition=current.rare.active&&isAmbition(current.rare.active.id)&&current.rare.active.episode===2?current.rare.active:null;
  if(quietAmbition!==quietAmbitionRun){
    // Also discard score cues queued during the quiet visit, so returning to
    // ordinary play cannot celebrate the end of a difficult conversation.
    audio.theme?.clear();
    quietAmbitionRun=quietAmbition;
  }
  const dispatchSilence=!!quietAmbition||ferryQuiet||!!current.regional?.pendingStatement||memoryBeat(current.highWater?.beat)||current.highWater?.beat==='keep';
  const scoreActive = !current.lottery.vacation.trip && !dispatchSilence && !audioPaused && !!audio.theme?.update(dt, scoreHeat(current),
    ui.dialogueBusy || !!broadcast?.live, current.recoveryTimer > 0);
  audio.setScorePlaying(!started || scoreActive || !!quietAmbition);
  if (!audioPaused) radioPriority = Math.max(0, radioPriority - dt);
  const radioStatus = carRadio.update({
    // Recorded broadcasts and the media element both advance on the wall clock.
    dt: rawFrameMs / 1000, station: activeRadioStation(), volume: settings.music, enabled: settings.radioEnabled && !dispatchSilence, paused: audioPaused,
    inVehicle: !!vehicle && current.recoveryTimer <= 0, score: scoreActive,
    priority: !!broadcast?.live || ui.dialogueBusy || audio.racingBusy || radioPriority > 0 || current.wanted.phase !== 'clear' || current.campaign.stage === 'm03_escort' || current.campaign.stage === 'm03_return',
    district: vehicle ? regionAt(vehicle)?.id ?? districtAt(vehicle.x, vehicle.z)?.id : undefined,
    extraSpot: started ? ambitionRadioSpot(current) : undefined,
  });
  ui.setRadio(radioStatus, settings.radioEnabled, !!vehicle && started,stageForChapter(chapterNumber(current.regional)));
  // Kian's read airs as a station spot. Once it has finished, a lead may react, once.
  if (radioStatus.spot !== lastRadioSpot) {
    const finished = lastRadioSpot; lastRadioSpot = radioStatus.spot;
    const cue = finished && started ? ambitionRadioHeard(current, finished) : null;
    if (cue) ui.queueDialogue(AMBITION_DIALOGUE[cue]);
  }
  if (lastRadioEnabled && !settings.radioEnabled && vehicle && started && !paused) {
    const hum = ambitionHum(current);
    if (hum) ui.queueDialogue(hum);
  }
  lastRadioEnabled = settings.radioEnabled;
  // Holding USE at an Ambition microphone writes the performed line into the subtitle as it goes.
  const ambitionLine = started && ui.screen === 'game' ? ambitionPerformance(current) : null;
  const performed = ambitionLine ? ambitionLine.speaker + '|' + ambitionLine.text : undefined;
  if (performed !== ambitionPerformCaption) {
    ambitionPerformCaption = performed;
    ui.streetCaption(ambitionLine?.text || undefined, ambitionLine?.speaker);
  }
  const listener = vehicle ?? current.player;
  const drivingThrottle = (current.yard?.lead === 'kian'||drivingFridayLift(current)) && sampled.yardWork ? 0 : sampled.throttle;
  const driving = vehicle ? vehicleFeedback(vehicle, drivingThrottle, sampled.handbrake) : undefined;
  ui.drivingFeedback = vehicle && driving ? { id: vehicle.id, sample: driving } : undefined;
  const lift = current.yard?.lift;
  const yardPump = current.yard && lift ? Math.sign(current.yard.forkHeight - current.yard.previousForkHeight)
    / (1 + Math.hypot(lift.x - listener.x, lift.z - listener.z) * .095) : fridayPump(current);
  const localWater = !current.safehouse.inside && !current.venue && !current.lottery.vacation.trip && !current.yard
    ? streetWaterAt(current.streetDamage, WORLD, listener) : 0;
  const wet = surfaceLevel(climate, current.time, 'wet');
  let puddle = 0;
  if (!audioPaused && !current.safehouse.inside && !current.venue && !current.lottery.vacation.trip && wet >= .35) {
    if (vehicle && !vehicle.flight && !isWatercraft(vehicle) && vehicle.speed > 2) {
      const { width, length } = resolveVehicleModel(vehicle).spec;
      const sine = Math.sin(vehicle.heading), cosine = Math.cos(vehicle.heading);
      const frontX = vehicle.x + sine * length * .33, frontZ = vehicle.z - cosine * length * .33;
      const offset = width * .36;
      puddle = Math.max(renderer.roadPuddleAt(frontX + cosine * offset, frontZ + sine * offset, wet),
        renderer.roadPuddleAt(frontX - cosine * offset, frontZ - sine * offset, wet));
    } else if (!vehicle && current.player.moving) puddle = renderer.roadPuddleAt(listener.x, listener.z, wet);
  }
  if (!audioPaused && ((!vehicle && current.player.moving) || vehicle && !vehicle.flight && !isWatercraft(vehicle) && vehicle.speed > 2))
    puddle = Math.max(puddle, localWater);
  const braking = vehicle && !vehicle.flight && !isWatercraft(vehicle) && vehicle.health > 0
    ? Math.max(sampled.brake, driving?.gear !== 'R' ? -drivingThrottle : 0) : 0;
  audio.update({
    nightlife: started && !dispatchSilence && !current.yard && !current.safehouse.inside && !current.venue
      && !current.lottery.vacation.trip && !isFarShore(current.regional?.finale) && !december
      && !insideActRoom(listener) && venueNightlifeEnabled(current)
      ? { time: current.time, weather: climate.weather, music: settings.music,
        closedVenues: NIGHTLIFE_SPOTS.flatMap(spot => {
          const venue = venueById(spot.venueId);
          return venue && venueNightlifeReason(current, venue) ? [venue.id] : [];
        }) } : undefined,
    broadcast,
    streetDamage: started && !current.yard ? current.streetDamage : undefined,
    rail: started && !current.yard && !current.safehouse.inside && !current.venue && !current.lottery.vacation.trip
      && !isDecember(current.regional?.finale) && !isFarShore(current.regional?.finale) ? current.rail : undefined, railTime: current.time,
    animals: started && !current.yard ? current.animals.actors : [],
    speed: vehicle?.speed ?? 0, throttle: drivingThrottle, yardPump, handbrake: sampled.handbrake, inVehicle: !!vehicle && started, pursuit: current.wanted.phase === 'search' ? 'searching' : current.wanted.phase, paused: audioPaused, walking: current.player.moving, sprinting: current.player.sprinting, sneaking: current.foot.sneaking,
    rain: climateLevel(climate, 'rain'), wind: windAt(climate, current.time), wet: Math.max(wet, localWater), puddle, braking,
    snowCover: surfaceLevel(climate, current.time, 'snow'), thunder: stormPulse(climate, current.time, 1.8),
    storm: stormSeverity(climate), blizzard: blizzardStrength(climate), gust: stormGust(climate, current.time),
    horn: !!vehicle && !vehicle.flight && (!december || !isWatercraft(vehicle)) && started && (input.horn || !!current.yard && current.time < yardHornUntil),
    engineRevs: driving?.revs, engineRunning: driving?.running, tireSlip: driving?.tireSlip,
    vehicleDamage: vehicle && driving ? { ...driving.condition, id: vehicle.id, time: current.time } : undefined,
    driving: vehicle && driving ? { id: vehicle.id, body: resolveVehicleModel(vehicle).visual.body, gear: driving.gear,
      steering: vehicle.steering, glassStress: vehicle.damage
        ? Math.max(vehicle.damage.front * .85, vehicle.damage.rear * .85, vehicle.damage.left * .95, vehicle.damage.right * .95)
        : (1 - vehicle.health / 100) * .85 } : undefined,
    vehicleFire: started && !current.safehouse.inside && !current.venue && !current.lottery.vacation.trip
      ? nearestStreetFire(current, listener, december) : undefined,
    // Reload handling follows the simulation clock, so a cancelled reload stays silent.
    combat: current.combat, arsenal: current.arsenal,
    weaponLock: current.player.health > 0 && !current.recoveryTimer && !current.safehouse.inside && !current.venue && !current.lottery.vacation.trip
      ? current.arsenal.equipped === 'roman-candle' ? current.arsenal.lock
        : current.arsenal.equipped === 'unarmed' && current.combat.equipped === 'rocket-launcher' ? current.combat.lock : undefined
      : undefined,
    indoors: !!current.safehouse.inside || !!current.venue || !!current.lottery.vacation.trip || insideActRoom(listener),
    vacation: !!current.lottery.vacation.trip,
    venue: current.venue && venueById(current.venue.venueId) ? {
      time: venueNightlifeEnabled(current) && !venueNightlifeReason(current, venueById(current.venue.venueId)!) ? current.time : undefined,
      weather: climate.weather,
      venue: venueById(current.venue.venueId)!, listener: current.venue,
      live: venueIsLive(venueById(current.venue.venueId)!, current.time), music: settings.music,
      listening: current.venue.activity === 'listen', speaking: ui.dialogueBusy,
    } : undefined,
    home: current.safehouse.inside ? {
      listener: current.safehouse.inside, music: settings.radioEnabled ? settings.music : 0,
      parked: !!current.safehouse.garage, speaking: ui.dialogueBusy,
    } : undefined,
    ...(started ? cityAudioContext(current, listener, vehicle) : {}),
    radioOn: settings.radioEnabled && !scoreActive,
    radioSpeech: radioStatus.speechLevel,
    sidewalk: {
      fog: climateLevel(climate, 'haze'),
      gait: current.player.moving ? (current.foot.sneaking ? 'sneak' : current.player.sprinting ? 'sprint' : undefined) : undefined,
      musicAudible: radioStatus.musicAudible && !broadcast?.live,
      canSee: ped => streetLineOfSight(current, ped, listener, WORLD),
      canHear: ped => hearsAt(listener, ped, 18, WORLD),
      caption: text => ui.streetCaption(text),
    },
    ...(current.regional?.act?.beat === 'walkOut' || preparationAfterTape ? {crowd:[]} : {}),
    ...(insideActRoom(listener) ? {crowd:[],traffic:[],patrol:undefined,panic:undefined,thunder:0,rain:0,wind:0,storm:0,blizzard:0,gust:0} : {}),
    ...(current.safehouse.inside || current.venue || current.lottery.vacation.trip ? { crowd: [], traffic: [], patrol: undefined, panic: undefined, musician: undefined, emergency: undefined, serviceSpray: undefined, thunder: 0, snowCover: 0, rain: 0, wind: 0, storm: 0, blizzard: 0, gust: 0 } : {}),
    ...(current.lottery.vacation.trip ? { x: current.lottery.vacation.trip.x, z: current.lottery.vacation.trip.z, helicopters: [], animals: [], broadcast: undefined, radioOn: false, vehicleFire: undefined, sidewalk: undefined, pursuit: 'clear' as const } : {}),
    ...(current.rail?.ride ? { listenerAltitude: TRANSIT_RAIL_HEIGHT + 1.4, walking: false, sprinting: false,
      sidewalk: undefined, crowd: [], panic: undefined, musician: undefined } : {}),
  });
  renderer.holdYardVisitor = ui.yardVisitorSpeaking;
  // The fitting mirror and vehicle studio render separately; retain the paused city behind them.
  // Include the backing size because a canvas resize clears its previous image.
  // Behind any menu the world is frozen (dt 0), so the backdrop renders once per change, not every frame (#98).
  // The arsenal overlay stays live: it poses the held weapon on the player.
  const freezeClothingBackdrop = started && (ui.screen === 'clothing' || ui.screen === 'workshop' || paused && ui.screen !== 'game');
  if (!started) poolView = null;
  else if (!paused) {
    const pointer = input.aimPointer;
    poolView = poolPlay.frame(state, sampled, { at: pointer ? renderer.poolTableAt(pointer.x, pointer.y) : null, held: input.mouseHeld, aim: input.aimHeld, touch: input.touchActive, clicks: input.mouseClicks }, input.controllerActive, poolLinks);
  }
  renderer.setPoolView(poolView);
  const backdropKey = freezeClothingBackdrop
    ? `${ui.screen}/${ui.viewport.clientWidth}/${ui.viewport.clientHeight}/${renderer.canvas.width}/${renderer.canvas.height}/${window.devicePixelRatio || 1}`
    : '';
  if (!freezeClothingBackdrop || clothingBackdropKey !== backdropKey || backdropState !== current) {
    backdropState = current;
    renderer.render(current, sampled, dt, paused && started || holdResumePose ? 1 : accumulator / FIXED_STEP, !started, paused && started, climate);
    clothingBackdropKey = freezeClothingBackdrop ? backdropKey : '';
  }
  ui.update(state, arsenal.opened ? 0 : dt, (x, z, y) => renderer.project(x, z, y), input.controllerActive, climate, broadcast,
    pointerActive ? input.mousePointer : null);
  const useKey = input.controllerActive ? 'Y' : keyLabel(settings.bindings.interact);
  const commandKey = input.controllerActive ? 'X' : keyLabel(settings.bindings.command);
  noScriptUI.update(noScriptStatus(state, WORLD), started && ui.screen === 'game' && !arsenal.opened,
    { interact: useKey, command: commandKey, surrender: `${commandKey} + ${useKey}` });
  if (performanceCapture.active) {
    if (gameplayFrameMs !== null && gameplayFrameAt !== null && ui.screen === 'game') {
      performanceCapture.record({ frameMs: gameplayFrameMs, ...renderer.getStats(), entities: state.vehicles.length, simulationSteps: steps, droppedSimulationMs,
        frameWorkMs: Math.max(0, performance.now() - frameWorkStartedAt), context: { focused: document.hasFocus(), visible: !document.hidden } });
      if (!performanceCapture.active) {
        refreshPerformance();
        ui.notify('Your capture is ready. Open Performance check in the pause menu to review or download it.', 'PERFORMANCE', 7, 'road-capture');
      }
    }
    if (now - performanceUiAt >= 500) { performanceUiAt = now; ui.updateCaptureProgress(performanceCapture.progress()); }
  }
}

function initializeGame(): void {
  try {
    prepareSimulation(WORLD, state);
    renderer = new GameRenderer(ui.viewport); applySettings(settings);
    input.attachPointer(renderer.canvas);
    captureObserver = new ResizeObserver(() => { clothingBackdropKey = ''; validateCaptureConditions(); }); captureObserver.observe(ui.viewport);
    // Graphics states: ready, lost (no GPU work; the game is paused behind an error
    // screen that still offers reload) and restored (three.js re-uploads resources;
    // the error clears to the pause menu so the player resumes in place).
    renderer.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); graphicsLost = true; screen('pause');
      ui.fail('The graphics context was interrupted. Waiting for the browser to restore it. If it does not return, reload to resume from your latest checkpoint.');
    }, { signal: lifecycle.signal });
    renderer.canvas.addEventListener('webglcontextrestored', () => {
      graphicsLost = false; clothingBackdropKey = ''; renderer.graphicsRestored(); ui.recover();
    }, { signal: lifecycle.signal });
    const updateAudioFocus = () => {
      const focused = !document.hidden && document.hasFocus();
      if (focused) clothingBackdropKey = '';
      audio.theme?.setTitleFocus(focused && !started);
      if (!focused && ui.screen === 'game') screen('pause');
    };
    window.addEventListener('blur', updateAudioFocus, { signal: lifecycle.signal });
    window.addEventListener('focus', updateAudioFocus, { signal: lifecycle.signal });
    window.addEventListener('pagehide', () => { if (started && inventoryNeedsSave()) saveCheckpoint(); }, { signal: lifecycle.signal });
    document.addEventListener('visibilitychange', updateAudioFocus, { signal: lifecycle.signal });

    stepGame(menuState, EMPTY_INPUT, FIXED_STEP, WORLD, renderer.groundViewBounds());
    const climate = climateAt(menuState.time, menuState.city.freeRoam, settings.season, settings.weather);
    renderer.render(menuState, EMPTY_INPUT, 0, 1, true, false, climate);
    if (restored.corrupt) ui.saveNotice(restored.state ? 'An older valid checkpoint is ready to continue. The unreadable save has been preserved.' : 'Your saved checkpoint could not be read. Its original data is preserved. You can start a new shift.');
    else if (restored.unavailable) ui.saveNotice('Browser storage is unavailable. You can play this session, but checkpoints will not persist after closing the tab.');
    ui.ready();
    lastTime = performance.now();
    frameHandle = requestAnimationFrame(frame);
  } catch (error) {
    console.error('LOW WATER engine initialization failed', error);
    ui.fail('This build needs a browser with WebGL 2 graphics enabled. Check hardware acceleration, then reload. Your saved checkpoint is preserved.');
  }
}

// Give the loading screen a paint before building the world and its GPU resources.
frameHandle = requestAnimationFrame(() => { frameHandle = requestAnimationFrame(initializeGame); });

/** Read-only development diagnostics: no gameplay mutation or production shortcuts. */
let pumpHandle = 0;
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__LOW_WATER__', { configurable: true, value: {
    snapshot: () => structuredClone(state),
    diagnostics: () => ({ fps: Math.round(fps), screen: ui.screen, ...renderer?.getStats(), version, droppedEvents: state.eventsDropped ?? 0 }),
    performance: () => performanceCapture.snapshot(),
    theme: () => audio.theme?.diagnostics(),
    // Local rehearsal of docs/54: open job n at Nettie's page with a chosen track record, or stand somewhere.
    slack: (n: number, ledger: Partial<SlackLedger> = {}) => { restoreSlack(state); state.slack = freshSlack({ done: n - 1, phase: 'paged', beat: '', readyAt: 0, ledger: { ...freshLedger(), ...ledger }, marks: [] }); },
    warp: (x: number, z: number) => { state.player.vehicleId = null; state.player.x = x; state.player.z = z; },
    live: () => state,
    objective: () => objectiveFor(state, WORLD),
    // A covered preview pane gets one animation frame a second: run frames from a timer, or ahead of the clock.
    pump: (on: boolean) => { window.clearInterval(pumpHandle); if (on) pumpHandle = window.setInterval(() => { cancelAnimationFrame(frameHandle); frame(performance.now()); }, 16); },
    advance: (seconds: number) => { for (let left = seconds; left > 0; left -= .05) { cancelAnimationFrame(frameHandle); frame(lastTime + 50); } },
  } });
}
if (import.meta.hot) import.meta.hot.dispose(() => { disposed = true; lifecycle.abort(); archive.dispose(); captureObserver?.disconnect(); cancelAnimationFrame(frameHandle); input.dispose(); arsenal.dispose(); carRadio.dispose(); audio.dispose(); noScriptUI.dispose(); ui.dispose(); renderer?.dispose(); });
