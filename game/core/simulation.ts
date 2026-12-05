import { coverCanFire, releasePlayerCover, stepPlayerCover, validatePlayerCover } from './cover';
import { createEmergencyResponse } from '../emergency-response';
import { claimEmergencyVehicle, emergencyVehicleInput, resetEmergencyResponse, stepEmergencyResponse, type EmergencyHooks } from './emergency-response';
import { HELIPADS } from '../helicopter-content';
import { freshWorkshop, WORKSHOP_LOCATION, type WorkshopAction } from '../workshop';
import { adoptClassifiedCar, syncWorkshop, transaction as workshopTransaction, workshopAccess, workshopSafety } from './workshop';
import { freshClassifieds } from '../classifieds';
import { classifiedEntryBlocked, classifiedKeysPrompt, classifiedsBusy, classifiedsCommand, classifiedsExit, classifiedsInteract, classifiedsObjective,
  classifiedsPrompt, listedCar, stepClassifieds, syncClassifieds, type ClassifiedsAction, type ClassifiedsHooks } from './classifieds';
import { effectiveDamageResistance } from '../vehicle-catalog';
import { createRailTransit, stepRailTransit, railRiding, railPrompt, interactRail, railObjective,
  railCheckpointPose, resetRailRide, type RailHooks } from './rail-transit';
import { MARINAS, supportsMarineWorld } from '../marine-world';
import { marineDockAt, marineWaterAt } from './marine-navigation';
import { displaceMarineSkipper, ensureWatercraft, isWatercraft, marineCanSee, nearbyBoardableWatercraft,
  resolveWatercraftWorld, safeSwimmingPosition, shoreSwimmingEntry, stepMarineCastaways, stepSwimming, stepWatercraft, swimmingLadder,
  watercraftExitPosition, type WatercraftHooks } from './watercraft';
import { MARINE_RETAINED_LIMIT, MARINE_VEHICLE_BUDGET, marineInput, spawnMarinaFleet, stepMarineEnforcement, stepMarineTraffic } from './marine-traffic';
import { freshLottery, snapshotLottery, stepLottery, purchaseLottery, revealLottery, claimLottery } from './lottery';
import { lotteryRetailer } from '../lottery-retailers';
import { lotteryServiceReason } from './venues';
import { vacationPrompt, vacationInteract, vacationObjective, moveOnVacation, vacationBoardingPoint } from './vacation-island';
import type { LotteryResult } from '../lottery';
import { animalSnapshot, createAnimalState, restoreAnimalState, signalAnimalNoise, stepAnimals } from './animals';
import { ANIMAL_SPECIES } from './animal-catalog';
import { blastAnimals, burnAnimals, stepAnimalVehicleContacts } from './animal-impacts';
import { clearAnimalContact } from './animal-targeting';
import { clearAnimalInjury, freshAnimalInjury, recordAnimalInjury, restoreAnimalInjury, stepAnimalInjury, syncAnimalInjury } from './animal-injuries';
import { ensureHelicopter, helicopterAltitude, helicopterCanSee, helicopterLineOfSight, isAirborne, isHelicopter, resolveHelicopterWorld, spawnHelipadAircraft, stepAirSupport, stepHelicopter, type HelicopterHooks } from './helicopters';
import { WEAPON_ORDER } from '../weapon-catalog';
import { freshWardrobe } from '../clothing-catalog';
import { nearbyClothingStore, purchaseClothing, clothingAccessReason, type ClothingAction } from './clothing';
import { atDockThreshold, inLoadingBay, YARD } from '../m11-yard';
import { crownObjective, crownUse, EXECUTIVE, useCrown } from './crown-access';
import { inspectSedanHit, highImpact, highObjective, highPrompt, resumeHigh, stepHigh, useHigh } from './high-water';
import { BEATS as HIGH_BEATS, memoryBeat, poolId, sedanId, unarmedBeat } from '../high-water';
import { constrainSouthGate, finishRateYard, rateCollisionWorld, rateImpact, rateObjective, ratePrompt, stepRate, useRate, yardWatch } from './retaliation-rate';
import { stageYard, stepYard, yardLeadDown, yardObjective, yieldToYardVehicles } from './m11-yard';
import { HOME, atOpenHomeBay, freshSafehouse, type HomeRoom } from '../safehouse';
import { freshStory, relayOwner, PLACES, REPO_CAR, STAGES as STORY_STAGES, SUPPLIER_TRUCK, storyBusy, yardRepairRate } from '../people-like-us';
import { holdsMercerJack, meetMercerPalletInVehicle, meetMercerPalletOnFoot, mercerHandle, mercerLaneOpen, pushMercerJack, releaseMercerJack } from './mercer-lane';
import { resetStoryScene, stepStory, storyObjective, storyPrompt, repoGuardHoldsKeys, useStory } from './people-like-us';
import { betweenJobs, canReceiveHomeCall, homeInteraction, homeObjective, moveIndoors, restoreIndoorFooting } from './safehouse';
import { moveInVenue, purchaseRestaurantFood, useVenue, venueInteractionPrompt, venueNightlifeEnabled, venueObjective, type VenueHooks } from './venues';
import { freshNutrition, nutritionFrame, snapshotNutrition, stepNutrition } from '../nutrition';
import { freshNightlife, snapshotNightlife } from '../nightlife';
import { setNightlifeWeather } from './nightlife';
import { boardwalkNightlifePrompt, nightlifeParticipationObjective, stepNightlifeParticipation, useBoardwalkNightlife } from './nightlife-activities';
import type { PoolCommand } from '../pool-types';
import { poolConcede, poolLeave, poolPlace, poolRematch, poolShoot, startPool, stepPool } from './pool';
import { freshHoldups, snapshotHoldups } from '../holdups';
import { freshNoScript, noScriptVenue, snapshotNoScript } from '../no-script';
import { interactNoScript, interruptNoScript, noScriptAvailable, noScriptInteractionPrompt, prepareNoScript, restoreNoScript,
  stepNoScript, syncNoScriptActors, type NoScriptHooks } from './no-script';
import { captureNoScriptEvidence } from './no-script-evidence';
import { forfeitHoldup, holdupObjective, secureHoldup, stepHoldup, type HoldupHooks } from './holdups';
import { armoredBusy, armoredDamage, armoredDriving, armoredHealthFloor, armoredInteract, armoredObjective, armoredPrompt, armoredRam,
  forfeitArmored, freshArmored, snapshotArmored, stepArmored, type ArmoredHooks } from './armored';
import { freshHeist, heistBusy, heistInteract, heistInteriorPrompt, heistObjective, heistPrompt, snapshotHeist, stepHeist,
  stepHeistInterior, type HeistHooks } from './heist';
import { HEIST_VENUE_ID } from '../heist-types';
import { freshSlack, restoreSlack, slackBench, slackBusy, slackInteract, slackInteriorPrompt, slackObjective, slackPrompt, snapshotSlack, stepSlack, type SlackHooks } from './slack';
import { kianOnCall } from '../heist';
import { HEIST } from '../heist';
import { venueById, venueEntrance } from '../venues';
import { lowerCounty, regionalDrivingSurface, regionAt, crossingAt, regionalAccess } from '../regions/world';
import { onBoardwalk } from '../boardwalk';
import { STORM_MODELS } from './act-vi-save';
import {prepPrompt,prepUse,prepStep,prepObjective} from './storm-preparation';
import { FRIDAY, drivingFridayLift, fridayHandling, fridayPhone } from '../friday-list';
import { fridayUse, fridayPrompt, fridayObjective, fridayDrive, fridayHandlingSpec, fridayFootContact, stepFriday, type FridayHooks } from './friday-list';
import { isDecember } from '../regions/finale';
import { stormObjective, stormPrompt, stormUse, stormStep, swapStormDriver,retainGetawayCheckpoint } from './act-vi';
import { actPrompt, actObjective, useAct, stepAct, resetActTransient } from './act-v';
import { finishRegionalStatement, regionalDismount, regionalObjective, regionalPrompt, stepRegional, useRegional } from './regional-campaign';
import { chapterNumber, regionalBeat, freshRegional } from '../regions/chapter';
import { playableWorld, COACH_ID, COUNTY_EDGE, COUNTY_ROADS, countyDrivingSurface, countyOpen, countySurface, openCountyWorld, isCountyWorld } from '../bellwether';
import { streamCountyResidents } from './county-residents';
import { busStopSpeed, scheduledRegionalBus, countyCruiseSpeed, COUNTY_FLEET_LIMIT, isCountyFleetCar } from './county-vehicles';
import { newCounty, placeCountyVehicle, countySnapshot, rememberParked, countyPrompt, countyInteract, countyObjective, farmWorking, stepCounty, stepCoach, populateCounty } from './bellwether';
import { APRON, CIRCUIT, PUMP_STOP, RELAY, SHOP_RETURN, TEST_CAR, TEST_DONE } from '../siren-test';
import type { Checkpoint, Collider, DamageSource, GameEvent, GameInput, GameState, MissionStage, Objective, Vec2, VehicleDamageState, VehicleKind, VehicleCollisionSurface, VehicleRole, VehicleSnapshot, VehicleSpec, VehicleState, ViewBounds, WorldDefinition } from './types';
import { NAVIGATION_CLEARANCE, clearRouteSegment, clearIndexedRouteSegment, findStreetRoute, prepareStreetNavigation, routeDistance, worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import { actorWitnessSubject, seekWitness, DISPATCH_SECONDS, type Incident, type WitnessSubject } from './street-report';
import { creditCash, cappedPaymentNote } from './cash';
import { hearsAt, streetLineOfSight } from './street-senses';
import { patrolDestination, recordPatrolSighting } from './patrol-search';
import { policeHuntEvidence, policeHuntOrder, policeHuntRouteFailed, recordHuntClue, reportPoliceHuntProgress, stepPoliceHunt } from './police-hunt';
import type { PoliceHuntOrder } from '../police-hunt';
import { createPoliceIdentification, policeIdentifies, recordObservedTransfer, recordSuspectEvidence,
  snapshotSuspect, stepPoliceIdentification } from './police-identification';
import type { PoliceSightObservation, SuspectObservation } from '../police-identification';
import { availableOfficer, deployFootOfficer, ensurePoliceCrew, firedOnPeople, isCatalogFirearm, isStreetFirearm, noScriptPartnerPoliceContact, officerCanSee, patrolCanSee, patrolExitForPursuit, stepFootOfficer, subduePlayer, updatePoliceCrews } from './police-pursuit';
import { createTrafficLaw, performTrafficAction, stepTrafficLaw, trafficInteractionPrompt, trafficLawEnabled, trafficLawState, trafficOfficerDoor,
  type TrafficLawHooks, type TrafficStopAction } from './traffic-law';
import { prepareTrafficControls, trafficApproachDistance, trafficControlDecision, trafficStopBarrier } from './traffic-controls';
import { pursuitSearchDuration, responseProfile } from './police-response';
import { createPoliceContainment } from '../police-containment';
import { containmentReservedSlots, containmentVehicleInput, isContainmentVehicle, retirePoliceContainment,
  stepContainmentContacts, stepPoliceContainment, type ContainmentVehicleRequest, type PoliceContainmentHooks } from './police-containment';
import { policeAgencyMayRespond, policeUnitProfile, selectPoliceVehicle } from '../police-fleet';
import { groundPoliceAssignments, observePoliceDispatch, policeAssignmentPriority, policeCarHasFieldCrew, policeDispatchPlan, rememberPoliceDispatch } from './police-dispatch';
import { campaignDestination, campaignObjective, CAMPAIGN_VEHICLE_IDS, createCampaign, currentCampaignVehicle } from './campaign';
import { CAMPAIGN_CONTACTS, CAMPAIGN_LOCATIONS, CAMPAIGN_MISSIONS, CAMPAIGN_RIVAL_ROUTE } from '../campaign-content';
import { actorSnapshots, alertActorsToNoise, companionExitVehicle, createFootState, damageNpc, restoreActors, stepActors, stepFootActions } from './actors';
import { hasDrawnGun, stepPalace } from './palace-witness';
import { streetWitness } from './street-encounters';
import { applyPlayerDamage, createCombatState, hasCombatStatus, hasMissingAmmo, refillCombat, restoreCombat, snapshotCombat, stepCombat } from './combat';
import { createCrowd, damageCivilian, panicCrowd, safeWalk, stepCrowd } from './crowd';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import { interactMission03, mission03Interaction, updateMission03, type Mission03Hooks } from './mission03';
import { alarmCourtesy, courtesyBusy, courtesyInteraction, courtesyOwnsHeat, courtesyPursuitCleared, courtesyUnarmed, performCourtesy, resetCourtesyScene, updateCourtesy, type Mission05Hooks } from './mission05';
import { COURTESY_RULES, M05_SITE, MARR_CAR, MARR_MODEL, NO_GUN_TEXT } from '../m05-content';
import { HARBOR_PHONE } from '../content';
import { dispatchOffice, recoveryBay, yardEvacuating } from '../dispatch-office';
import { awaitingTicket, canRecoverBag, interactPrologue, prologueInteraction, prologueObjective } from './prologue';
import { clearFootSegment, FOOT_RADIUS } from './foot-navigation';
import { PedestrianFlow } from './pedestrian-flow';
import { createArsenal, equipWeapon, stepArsenal } from './weapons';
import { createStreetDamage, impactStreetPropByVehicle, blastStreetProps, stepStreetDamage } from './street-damage';
import { streetWaterAt } from '../street-damage';
import { snapshotLoadout } from '../arsenal';
import { supplyLead } from '../supplies';
import { claimNearbyLocker, lockerPrompt, nearbyLocker, stepSupplies } from './supplies';
import { cancelCityContract, createCityState, snapshotCity, cityInteractionPrompt, interactCity, stepCity, cityObjective, recordCityVehicleDamage, cityCanStart, type CityHooks } from './city-life';
import { suspendBusinessShift, createBusinessState, snapshotBusinesses, businessInteractionPrompt, interactBusiness, businessObjective, stepBusinesses, stepBusinessIncome, recordBusinessVehicleDamage, performBusinessAction } from './businesses';
import { businessDefinition, businessMission } from '../business-content';
import { nearbyWeaponStore, purchaseWeaponStore, storeAccessReason, type StoreAction } from './weapon-stores';
import type { BusinessAction, BusinessHooks, BusinessId } from '../business-types';
import { createNightState, interactNight, nightInteractionPrompt, snapshotNight, stepNightDirector } from './night-director';
import { clearCityCrime, createCrimeState, crimeActor, crimeImpact, crimeObjective, crimePrompt, interactCrime, snapshotCrime, stepCityCrime } from './city-crime';
import { createRivals, forfeitRivalOperation, interactRivals, performRivalAction, recordRivalImpact, rivalActionReason, rivalObjective, rivalPrompt, stepRivalEscape } from './rivals';
import type { RivalAction, RivalHooks } from '../rival-types';
import { createOpenFile, recordOpenFileReport, observeOpenFileEvidence, stepOpenFile, restoreOpenFilePending,
  interruptOpenFile, openFileBusy, openFileAvailable, openFileActionReason, performOpenFileAction,
  openFilePrompt, interactOpenFile, openFileObjective, openFileVehicleInput } from './open-file';
import type { OpenFileAction, OpenFileHooks } from '../open-file-types';
import { claimWorldIncidentVehicle, clearWorldIncidents, createWorldIncidentState, interactWorldIncident, snapshotWorldIncidents, stepWorldIncidents, worldIncidentImpact,
  worldIncidentObjective, worldIncidentPrompt, worldIncidentVehicleInput, type WorldIncidentHooks } from './world-incidents';
import { claimCivicVehicle, clearCivicServices, civicImpact, civicVehicleInput, createCivicState, snapshotCivicServices, stepCivicServices } from './civic-services';
import { newStreet, restoreResidents } from './street-memory';
import { createPagerState, payphonePrompt, placePagerCall, stepPager, usePayphone, type PagerHooks } from './pager';
import type { PagerCallResult } from '../pager-types';
import { interactSamaritan, samaritanHit, samaritanPrompt } from './samaritan';
import { nightObjective } from './night-work';
import { districtAt } from '../city-content';
import { canSpawnVehicle, defaultVehicleModel, resolveVehicleModel, selectVehicleModel, vehicleCandidates, vehicleDefinition, vehicleSpec, type VehicleDefinition, type VehicleSpawnContext } from '../vehicle-catalog';
import { civilianPaint } from '../vehicle-paint';
import { distanceToVehicle, maxVehicleRadius, pointVehicleContact, vehicleBounds, vehicleContact, vehicleExitPositions, vehicleObstacleContact, vehicleObstacleCorrections, type VehiclePose } from './vehicle-footprint';
import { cloneVehicleDamage, ensureVehicleDamage, extinguishVehicleFire, recordVehicleDamage, repairVehicleDamage, stepVehicleThermals,
  stepVehicleWear, vehicleDamageHandling, vehicleWheelLayout, vehicleWheelAtContact, vehicleNeedsRepair, type VehicleDamageTransition } from './vehicle-damage';
import { activeProtagonist, checkpointTravelReason, freshProtagonists, protagonistSwitchReason, rememberProtagonist, evacuateLead } from '../protagonists';
import { completePartnerSwap, freshPartner, isPartnerActor, partnerActor, partnerCommand, partnerPrompt, interactPartner, partnerObjective, preparePartner, preparePartnerSwap,
  stepPartner, snapshotPartner, restorePartner, suspendPartner, switchIncidentPartner, type PartnerHooks } from './partner';
import type { PartnerAction } from '../partner-types';
import { createRareState, interactRare, leaveRareActivity, rareAvailable, rareInteractionPrompt, rareObjective, recordRareVehicleDamage, rememberRareWreck, restoreRareActors, snapshotRare, stepRareDirector } from './rare-events';
import type { RareDirectorHooks } from '../rare-types';
import { longInterruption } from './long-events/director';
import { frightenTraffic, hearPlayerHorn, trafficCollision, trafficInput } from './traffic';
import { ensureTrafficDriver, isAmbientTrafficDriver, provokeTrafficDriver } from './traffic-personality';
import { prepareTrafficFrame, trafficManeuverClear } from './traffic-perception';
import { streamRegionalTraffic } from './regional-traffic';
import { abortStreetRace, claimStreetRaceVehicle, createStreetRacing, interactStreetRace, restoreStreetRacing, snapshotStreetRacing, stepStreetRacing, streetRaceCollision, streetRaceGunfire, streetRaceImpact, streetRaceInput, streetRaceObjective, streetRacePlayerInput, streetRacePrompt } from './street-racing';
import type { StreetRaceHooks } from '../street-racing-types';
import { abortRampage, createRampage, interactRampage, rampageImpact, rampageObjective, rampagePrompt, restoreRampage, snapshotRampage, stepRampage } from './rampage';
import type { RampageHooks } from '../rampage-types';
import { createIndustrialState, snapshotIndustrial, restoreIndustrial, industrialPrompt, interactIndustrial, stepIndustrial, industrialObjective, industrialPlayerInput, industrialOperating, leaveIndustrial } from './industrial';
import type { IndustrialHooks } from '../industrial-types';
import type { ClimateFrame } from '../climate';
import { roadClimateAt, roadExposureAt, sampleRoadConditions, type RoadClimate } from './weather-driving';

export const FIXED_STEP = 1 / 60;
export const EMPTY_INPUT: GameInput = { throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false, attack: false, dodge: false, sneak: false, command: false, aimX: 0, aimZ: 0 };
export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  compact: defaultVehicleModel('compact').spec,
  sedan: defaultVehicleModel('sedan').spec,
  coupe: defaultVehicleModel('coupe').spec,
  van: defaultVehicleModel('van').spec,
  patrol: defaultVehicleModel('patrol').spec,
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const copyPoint = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const near = (a: Vec2, b: Vec2, r: number) => distance(a, b) < r;
const outsideView = (p: Vec2, view: ViewBounds, margin = 8) => p.x < view.minX - margin || p.x > view.maxX + margin || p.z < view.minZ - margin || p.z > view.maxZ + margin;
const snapshotVehicle = (car: VehicleState, minimumHealth = 0): VehicleSnapshot => {
  if (car.damage && car.health > car.damage.lastHealth) repairVehicleDamage(car, car.health - car.damage.lastHealth);
  // Registered cars keep their exact condition across every mission snapshot.
  // Recovery floors on a second copy would otherwise disagree with the garage.
  const health = car.health <= 0 ? 0 : Math.max(car.workshop ? 0 : minimumHealth, car.health);
  return { id: car.id, kind: car.kind, modelId: resolveVehicleModel(car).id, x: car.x, z: car.z, heading: car.heading, health, color: car.color,
    ...(car.workshop ? { workshop: structuredClone(car.workshop) } : {}),
    ...(car.damage ? { damage: { ...structuredClone(car.damage), lastHealth: health } } : {}),
    ...(car.flight ? { flight: { altitude: car.flight.altitude, claimed: car.flight.claimed } } : {}),
    ...(car.marine ? { marine: { claimed: car.marine.claimed, moored: car.marine.moored,
      ...(car.marine.temporary ? { temporary: true } : {}) } } : {}) };
};
function random(s: Pick<GameState, 'rng'>) { s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0; return s.rng / 4294967296; }
// Combat and arsenal callers already emit their own impact receipts after applying damage.
// Bridge that synchronous handoff without adding a duplicate event or a persistent save field.
const pendingVehicleDamage = new WeakMap<VehicleState, { tick: number; damage: VehicleDamageState }>();
function emit(s: GameState, type: GameEvent['type'], key: string, extra: Partial<GameEvent> = {}) {
  const vehicleId = extra.impact?.targetKind === 'vehicle' ? extra.impact.targetId
    : key === 'vehicle_exploded' ? extra.ref : undefined;
  const car = vehicleId ? s.vehicles.find(item => item.id === vehicleId) : undefined;
  if (car) {
    const previous = pendingVehicleDamage.get(car);
    pendingVehicleDamage.delete(car);
    // Multiple impacts can resolve before one render. Copy the body and its nested condition
    // now so an earlier crash cannot borrow a later explosion's missing panels or paint.
    extra = { ...extra,
      vehicleState: { id: car.id, kind: car.kind, modelId: car.modelId, x: car.x, z: car.z,
        heading: car.heading, color: car.color, vx: car.vx, vz: car.vz, health: car.health,
        ...(car.damage ? { damage: cloneVehicleDamage(car.damage) } : {}),
        ...(car.flight ? { flight: { altitude: car.flight.altitude } } : {}),
        ...(car.marine ? { marine: { bob: car.marine.bob } } : {}) },
      ...(extra.vehiclePreviousDamage ? {} : previous?.tick === s.tick ? { vehiclePreviousDamage: previous.damage } : {}),
    };
  }
  s.events.push({ ...extra, id: ++s.eventSerial, type, key });
  if (type === 'recovery' && s.recoveryTimer > 0 && s.noScript?.active)
    interruptNoScript(s, s.recoveryReason === 'arrested' ? 'arrested' : 'defeated', {
      capture: () => {}, reportCrime: () => {}, emit: (type, key, extra) => emit(s, type, key, extra),
    });
  // Every source reaches this observer, including crew fire and delayed flames.
  // The rival controller records the actual culprit before updating any memory.
  if (extra.impact) recordRivalImpact(s, extra.impact);
  // Observe impacts here; the director settles after damage and arrest decisions.
  rampageImpact(s, { ...extra, id: s.eventSerial, type, key });
  // Arrest/injury is already committed when its recovery event is emitted.
  // Settle the take now: reloading during the recovery animation must not undo
  // the loss. The follow-up event persists the adjusted checkpoint immediately.
  if (type === 'recovery' && s.recoveryTimer > 0 && s.holdups.pending)
    forfeitHoldup(s, { emit: (key, extra) => emit(s, 'mission', key, extra) });
  // Crown bags are never in a checkpoint: an arrest or injury loses whatever was being carried.
  if (type === 'recovery' && s.recoveryTimer > 0 && (s.armored.run || s.armored.bags.length))
    forfeitArmored(s, { emit: (type, key, extra) => emit(s, type, key, extra) });
  if (type === 'recovery' && s.recoveryTimer > 0 && s.rivals?.operation)
    forfeitRivalOperation(s, rivalHooks(s), 'Recovery ended the crew operation.');
  if (type === 'recovery' && s.recoveryTimer > 0 && s.openFile?.active)
    interruptOpenFile(s, openFileHooks(s), s.recoveryReason === 'arrested' ? 'custody' : 'recovery');
  if (s.events.length > EVENT_RING) trimEvents(s);
}
const EVENT_RING = 80, EVENT_HARD_LIMIT = 320;
/** Mission, reward, repair and recovery events carry payouts, checkpoints and story beats the frame
 * must show. Dialogue, collision, combat, vehicle, pursuit and companion events are presentation. */
const durableEvent = (event: GameEvent) => event.type === 'mission' || event.type === 'reward' || event.type === 'repair' || event.type === 'recovery';
/** A busy frame trims handled events first, then unhandled presentation events, oldest first.
 * Unhandled receipts stay until the frame reads them, within a hard bound that keeps memory fixed. */
function trimEvents(s: GameState): void {
  const ack = s.eventAck ?? -1, kept: GameEvent[] = [];
  let excess = s.events.length - EVENT_RING, dropped = 0;
  for (const event of s.events) {
    if (excess > 0 && (event.id <= ack || !durableEvent(event))) { excess--; if (event.id > ack) dropped++; continue; }
    kept.push(event);
  }
  if (kept.length > EVENT_HARD_LIMIT) { dropped += kept.length - EVENT_HARD_LIMIT; kept.splice(0, kept.length - EVENT_HARD_LIMIT); }
  if (dropped) s.eventsDropped = (s.eventsDropped ?? 0) + dropped;
  s.events.splice(0, s.events.length, ...kept);
}
function vehicle(id: string, kind: VehicleKind, role: VehicleRole, p: Vec2, heading = 0, modelId?: string): VehicleState {
  const model = resolveVehicleModel({ kind, modelId });
  return { id, kind, modelId: model.id, role, name: model.name, ...copyPoint(p), heading, vx: 0, vz: 0, speed: 0, health: 100,
    previous: { ...copyPoint(p), heading }, color: model.spec.color, steering: 0, wheelSpin: 0, brakeLight: false, siren: false,
    driver: role === 'traffic' ? 'traffic' : role === 'police' ? 'police' : null,
    route: [], routeIndex: 0, aiTimer: 0, stuckTimer: 0, reverseTimer: 0, damageCooldown: 0, wreckTimer: 0 };
}
function restoreVehicle(car: VehicleState, snapshot: VehicleSnapshot): void {
  const model = resolveVehicleModel(snapshot);
  Object.assign(car, snapshot, { modelId: model.id, name: model.name, damage: snapshot.damage ? structuredClone(snapshot.damage) : undefined,
    workshop: snapshot.workshop ? structuredClone(snapshot.workshop) : undefined,
    traffic: undefined, flight: undefined, marine: undefined, policeCrew: undefined,
    previous: { x: snapshot.x, z: snapshot.z, heading: snapshot.heading } });
  if (isHelicopter(car)) {
    const flight = ensureHelicopter(car), altitude = snapshot.flight?.altitude ?? 0;
    Object.assign(flight, { altitude, previousAltitude: altitude, rotor: altitude > 0 ? 1 : 0, grounded: altitude === 0, claimed: snapshot.flight?.claimed ?? false });
  }
  if (isWatercraft(car)) Object.assign(ensureWatercraft(car), snapshot.marine ?? { claimed: false, moored: true });
}
function clearWanted(p: Vec2): GameState['wanted'] { return { phase: 'clear', tier: 0, timer: 0, elapsed: 0, lostTimer: 0, captureTimer: 0, lastKnown: copyPoint(p), spawned: false }; }
function makeLoop(x0: number, z0: number, x1: number, z1: number): Vec2[] {
  return [{ x: x0 + 3, z: z0 + 3 }, { x: x1 - 3, z: z0 + 3 }, { x: x1 - 3, z: z1 - 3 }, { x: x0 + 3, z: z1 - 3 }];
}
function populationTargets(w: WorldDefinition) {
  const blocks = Math.max(0, w.roads.vertical.length - 1) * Math.max(0, w.roads.horizontal.length - 1);
  const broadStreets = blocks > 12 && w.roads.width >= 14;
  return { traffic: blocks ? Math.min(56, Math.max(8, Math.ceil(blocks * .45))) : 0,
    parked: blocks > 12 ? Math.min(30, Math.floor(blocks / 4)) : 0,
    extraTraffic: broadStreets ? Math.min(105, Math.ceil(blocks * .88)) : 0 };
}
/** Global ceiling retains the road allocation and a separate bounded harbor reserve. */
export function vehiclePopulationLimit(w: WorldDefinition): number {
  const targets = populationTargets(w);
  return Math.max(19, targets.traffic + targets.parked + targets.extraTraffic + 40
    + (isCountyWorld(w) ? 6 + COUNTY_FLEET_LIMIT : 0) + (supportsMarineWorld(w) ? MARINE_VEHICLE_BUDGET : 0));
}
function movingCar(id: string, model: VehicleDefinition, p: Vec2, route: Vec2[], leg: number): VehicleState {
  const a = route[leg], b = route[(leg + 1) % route.length];
  const car = vehicle(id, model.kind, 'traffic', p, Math.atan2(b.x - a.x, -(b.z - a.z)), model.id);
  car.route = route.map(copyPoint);
  car.routeIndex = (leg + 1) % route.length;
  car.speed = 8; car.vx = Math.sin(car.heading) * 8; car.vz = -Math.cos(car.heading) * 8;
  return car;
}

// Keep the original slots for existing checkpoints and authored street scenes.
function spawnTraffic(s: GameState, w: WorldDefinition) {
  const xs = [...w.roads.vertical].sort((a, b) => a - b), zs = [...w.roads.horizontal].sort((a, b) => a - b);
  const index = worldCollisionIndex(w), targets = populationTargets(w);
  const originalGrid = [-80, 0, 80].every(n => xs.includes(n) && zs.includes(n));
  const coreLoops = originalGrid ? [makeLoop(-80, -80, 0, 0), makeLoop(0, -80, 80, 0), makeLoop(-80, 0, 0, 80), makeLoop(0, 0, 80, 80)] : [];
  const outerLoops: Vec2[][] = [];
  for (let x = 0; x < xs.length - 1; x++) for (let z = 0; z < zs.length - 1; z++) {
    if (originalGrid && [-80, 0].includes(xs[x]) && [-80, 0].includes(zs[z])) continue;
    const loop = makeLoop(xs[x], zs[z], xs[x + 1], zs[z + 1]);
    if (loop.every((p, i) => clearIndexedRouteSegment(p, loop[(i + 1) % loop.length], w, index, 1.4))) outerLoops.push(loop);
  }
  const coreCount = originalGrid ? Math.min(8, targets.traffic) : 0;
  const extraCount = targets.traffic - coreCount;
  for (let i = 0; i < targets.traffic; i++) {
    const route = i < coreCount ? coreLoops[i % coreLoops.length]
      : outerLoops[Math.floor((i - coreCount) * outerLoops.length / Math.max(1, extraCount))];
    if (!route) continue;
    const leg = Math.floor(i / 2) % 4, a = route[leg], b = route[(leg + 1) % 4];
    const t = .23 + random(s) * .45;
    const position = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    const model = selectVehicleModel({ source: 'traffic', district: districtAt(position.x, position.z)?.id }, random(s));
    if (!model || !route.every((p, j) => clearIndexedRouteSegment(p, route[(j + 1) % route.length], w, index, model.spec.width / 2 + .25))) continue;
    const car = movingCar(`traffic-${i}`, model, position, route, leg);
    if (i >= coreCount && s.vehicles.some(other => distance(car, other) < 8)) continue;
    if (!clearVehiclePlacement(car, s, w, index)) continue;
    if (model.visual.livery === 'none') car.color = civilianPaint(car.id, model);
    ensureTrafficDriver(s, car);
    s.vehicles.push(car);
  }
  // Curbside cars outside the original mission cluster provide rides throughout the city.
  // The inner edge leaves the widest civilian model room to settle onto its
  // lane after a corner, without entering the AI's parked-vehicle stop envelope.
  const parkingInnerEdge = 3 + Math.max(...vehicleCandidates({ source: 'traffic' }).map(model => model.spec.width / 2)) + 2;
  const spaces: Vec2[] = [];
  for (const x of xs) for (let z = 0; z < zs.length - 1; z++) {
    const point = { x: x + parkingInnerEdge, z: (zs[z] + zs[z + 1]) / 2 };
    if (point.x > -140 && point.x < 300 && point.z > -140) continue;
    if (clearIndexedRouteSegment(point, point, w, index, 2.7)
      && Object.values(w.locations).every(p => distance(p, point) > 14)) spaces.push(point);
  }
  for (let i = 0; i < targets.parked && spaces.length; i++) {
    const innerEdge = spaces[Math.floor(i * spaces.length / targets.parked)];
    const model = selectVehicleModel({ source: 'parked', district: districtAt(innerEdge.x, innerEdge.z)?.id }, random(s));
    if (!model) continue;
    // Keep the whole body on the asphalt: the outer flank stops just inside the curb.
    const curbSide = innerEdge.x - parkingInnerEdge + w.roads.width / 2 - .2;
    const point = { x: Math.min(innerEdge.x + model.spec.width / 2, curbSide - model.spec.width / 2), z: innerEdge.z };
    if (s.vehicles.some(car => distance(car, point) < 8) || !clearIndexedRouteSegment(point, point, w, index, 2.7)) continue;
    const car = vehicle(`city-parked-${i}`, model.kind, 'parked', point, i % 2 ? Math.PI : 0, model.id);
    if (model.visual.livery === 'none') car.color = civilianPaint(car.id, model);
    if (clearVehiclePlacement(car, s, w, index)) s.vehicles.push(car);
  }
}

function fillMovingTraffic(s: GameState, w: WorldDefinition): void {
  const targets = populationTargets(w);
  if (!targets.extraTraffic) return;

  const xs = [...w.roads.vertical].sort((a, b) => a - b), zs = [...w.roads.horizontal].sort((a, b) => a - b);
  const index = worldCollisionIndex(w), fleetRng = { rng: (s.seed ^ 0x8e62b7d5) >>> 0 };
  const occupied = new Set(s.vehicles.map(car => car.id));
  if (s.safehouse.garage) occupied.add(s.safehouse.garage.id);
  const seen = new Set(s.vehicles.map(car => car.modelId));
  const routeKey = (p: Vec2) => `${p.x}:${p.z}`;
  const legsByBlock = new Map<string, number[]>();
  for (const car of s.vehicles) {
    if (car.driver !== 'traffic' || !car.route.length) continue;
    const key = routeKey(car.route[0]), leg = (car.routeIndex + 3) % 4;
    const legs = legsByBlock.get(key);
    if (legs) legs.push(leg); else legsByBlock.set(key, [leg]);
  }

  const blocks = xs.slice(0, -1).flatMap((x, ix) => zs.slice(0, -1).flatMap((z, iz) => {
    // The original narrow approaches around Saint Electric and Rook & Venn
    // already share traffic with delivery cars entering from their driveways.
    if (x >= -80 && x < 80 && z >= -160 && z < 80) return [];
    return [{
      route: makeLoop(x, z, xs[ix + 1], zs[iz + 1]), id: ix * (zs.length - 1) + iz,
      breakwaterCenter: x >= -160 && x < 160 && z >= -160,
      alternateBlock: (ix + iz) % 2 === 0,
    }];
  }));
  const breakwater = blocks.filter(block => block.breakwaterCenter);
  const outerBlocks = blocks.filter(block => !block.breakwaterCenter && block.alternateBlock);
  const passes = [
    { blocks, load: 1 },
    { blocks: breakwater, load: 2 },
    { blocks: breakwater, load: 3 },
    { blocks: outerBlocks, load: 2 },
  ];
  // Give every clear block a first car, then prioritize the roads used by the opening drive.
  let moving = 0;
  for (const { blocks: candidates, load } of passes) for (const { route, id } of candidates) {
    if (moving >= targets.extraTraffic) return;
    const key = routeKey(route[0]), legs = legsByBlock.get(key) ?? [];
    if (legs.length >= load) continue;
    const carId = `traffic-${targets.traffic + id * 3 + load - 1}`;
    if (occupied.has(carId)) continue;
    const widths = new Map<number, boolean>();
    const fitsRoute = (model: VehicleDefinition) => {
      const width = model.spec.width;
      if (!widths.has(width)) widths.set(width, route.every((p, i) =>
        clearIndexedRouteSegment(p, route[(i + 1) % 4], w, index, Math.max(NAVIGATION_CLEARANCE, width / 2 + .25))));
      return widths.get(width)!;
    };
    for (let offset = 0; offset < 4; offset++) {
      const leg = ((legs.length ? legs[0] + 2 : id + load) + offset) % 4;
      if (legs.includes(leg)) continue;
      const a = route[leg], b = route[(leg + 1) % 4], t = .38 + random(fleetRng) * .24;
      const point = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      // Check the lane being filled. Traffic six metres away in the opposite lane
      // leaves room here, and full footprint checks still apply to every vehicle.
      const eastWest = a.z === b.z;
      if (s.vehicles.some(car => {
        const dx = Math.abs(car.x - point.x), dz = Math.abs(car.z - point.z);
        if (car.driver !== 'traffic') return dx * dx + dz * dz < 121;
        return eastWest ? dz < 3 && dx < 11 : dx < 3 && dz < 11;
      })) continue;
      const context = { source: 'traffic' as const, district: districtAt(point.x, point.z)?.id };
      const roll = random(fleetRng);
      const model = selectVehicleModel(context, roll, candidate => !seen.has(candidate.id) && fitsRoute(candidate))
        ?? selectVehicleModel(context, roll, fitsRoute);
      if (!model) continue;
      const car = movingCar(carId, model, point, route, leg);
      if (!clearVehiclePlacement(car, s, w, index)) continue;
      if (model.visual.livery === 'none') car.color = civilianPaint(car.id, model);
      ensureTrafficDriver(s, car);
      s.vehicles.push(car);
      seen.add(model.id);
      legsByBlock.set(key, [...legs, leg]);
      moving++;
      break;
    }
  }
}

function refreshRegionalTraffic(s: GameState, w: WorldDefinition, view?: ViewBounds): void {
  streamRegionalTraffic(s, w, view, {
    capacity: vehiclePopulationLimit(w),
    spawn(id, modelId, point, heading, route, routeIndex) {
      const model = vehicleDefinition(modelId);
      if (!model || s.vehicles.length >= vehiclePopulationLimit(w) || s.vehicles.some(car => car.id === id)) return;
      const car = vehicle(id, model.kind, 'traffic', point, heading, modelId);
      if (!clearVehiclePlacement(car, s, w) || s.crowd.some(ped => pointVehicleContact(ped, .6, car))
        || s.peds.some(ped => ped.mode !== 'riding' && pointVehicleContact(ped, .6, car))) return;
      car.route = route.map(copyPoint); car.routeIndex = routeIndex;
      car.speed = 6; car.vx = Math.sin(heading) * 6; car.vz = -Math.cos(heading) * 6;
      if (model.visual.livery === 'none') car.color = civilianPaint(id, model);
      ensureTrafficDriver(s, car); s.vehicles.push(car);
      return car;
    },
  });
}

function createBaseGame(w: WorldDefinition, seed: number, nightSeed: number, inventory: 'starter' | 'complete' = 'complete'): GameState {
  const starter = vehicle('starter', 'compact', 'parked', w.locations.starter); starter.driver = 'player';
  const target = vehicle('crown', 'sedan', 'mission', w.locations.target, Math.PI / 2, 'crown-fleet'); target.name = 'Crown fleet sedan';
  const s: GameState = {
    rivals: createRivals(seed),
    openFile: createOpenFile(seed),
    emergency: createEmergencyResponse(), civic: createCivicState(nightSeed),
    workshop: freshWorkshop(),
    classifieds: freshClassifieds(),
    rail: createRailTransit(),
    lottery: freshLottery(nightSeed),
    animals: createAnimalState(seed),
    animalInjury: freshAnimalInjury(),
    time: 0, tick: 0, seed: seed >>> 0, rng: seed >>> 0, wardrobe: freshWardrobe(), nutrition: freshNutrition(), nightlife: freshNightlife(),
    protagonists: freshProtagonists(starter, 0, starter.id), rare: createRareState(nightSeed), racing: createStreetRacing(nightSeed), rampage: createRampage(nightSeed), industrial: createIndustrialState(),
    vehicles: [starter, target, vehicle('parked-coupe', 'coupe', 'parked', { x: -90, z: 34 }), vehicle('parked-van', 'van', 'parked', { x: 15, z: 91 }, Math.PI / 2)],
    player: { ...copyPoint(starter), heading: 0, vehicleId: starter.id, health: 100, cash: 250, moving: false, sprinting: false, damageCooldown: 0 },
    wanted: clearWanted(starter), trafficLaw: createTrafficLaw(), containment: createPoliceContainment(), street: newStreet(nightSeed), crime: createCrimeState(nightSeed), worldIncidents: createWorldIncidentState(nightSeed),
    mission: { id: 'P00', stage: 'offer', completed: false, elapsed: 0, stageTime: 0, deliveryRewarded: false, rewarded: false, evidence: false, satchelRecovered: false, targetWrecked: false, failures: 0 },
    campaign: createCampaign(), story: freshStory(), city: createCityState(), businesses: createBusinessState(), night: createNightState(nightSeed), safehouse: freshSafehouse(), county: newCounty(),
    venue: null, venueWaypoint: null, holdups: freshHoldups(), noScript: freshNoScript(), armored: freshArmored(), heist: freshHeist(), slack: freshSlack(),
    peds: [], foot: createFootState(), arsenal: createArsenal(), crowd: createCrowd(w, seed), combat: createCombatState(seed, inventory),
    sideJob: { active: false, carId: null, completed: 0, payout: 175 }, events: [], eventSerial: 0, rewardLedger: [], checkpoint: null as unknown as Checkpoint,
    stats: { distance: 0, collisions: 0, topSpeed: 0, pursuitsEscaped: 0, completedJobs: 0 }, interactHeld: false, recoveryTimer: 0, recoveryReason: null,
    disturbance: { incidents: [], lastIncidentAt: -10 },
    pager: createPagerState(nightSeed), streetDamage: createStreetDamage(),
    partner: freshPartner(),
  };
  spawnTraffic(s, w);
  spawnHelipadAircraft(s, w);
  spawnMarinaFleet(s, w, vehiclePopulationLimit(w));
  return s;
}
/** Authored chapters and rehearsals retain their supplied kit; a new campaign requests the starter kit. */
export function createGame(w: WorldDefinition, seed = 1998, nightSeed = seed, inventory: 'starter' | 'complete' = 'complete'): GameState {
  const s = createBaseGame(w, seed, nightSeed, inventory);
  fillMovingTraffic(s, w);
  captureCheckpoint(s, w);
  emit(s, 'dialogue', 'welcome'); return s;
}
/** Standalone rehearsal. It has its own vehicles and never commits a campaign checkpoint. */
export function createYardRehearsal(w: WorldDefinition): GameState {
  const s = createGame(w);
  const at = YARD.truck, mast = YARD.lift, crew = YARD.van;
  const truck = vehicle(at.id, 'van', 'mission', at, at.heading, at.model);
  const lift = vehicle(mast.id, 'compact', 'mission', mast, mast.heading, mast.model);
  const van = vehicle(crew.id, 'van', 'mission', crew, crew.heading, crew.model);
  const street = s.vehicles.filter(car => !isWatercraft(car) && (car.role === 'traffic' || car.role === 'parked' && !car.driver)
    && (car.x < 165 || car.x > 235 || car.z < 8 || car.z > 72));
  s.vehicles = [...street, truck, lift, van];
  s.yard = stageYard(truck, lift, van, street);
  s.peds = s.yard.crew.map(member => member.actor);
  Object.assign(s.player, { x: truck.x, z: truck.z, heading: truck.heading, vehicleId: truck.id });
  s.events.length = 0;
  return s;
}

function ensureRateTruck(s:GameState) {
  if(s.retaliation && ['cab','taking','yard'].includes(s.retaliation.stage)){
    ensureRateRig(s,YARD.lift,'compact').driver='kian';
    ensureRateRig(s,YARD.van,'van');
  }
  const truck=ensureRateRig(s,YARD.truck,'van');
  truck.name='Crown freight truck';
  return truck;
}
function ensureRateRig(s:GameState, at:typeof YARD.truck|typeof YARD.lift|typeof YARD.van, kind:VehicleKind){
  let car=s.vehicles.find(v=>v.id===at.id);
  if(!car){car=vehicle(at.id,kind,'mission',at,at.heading,at.model);s.vehicles.push(car);}
  car.role='mission';
  return car;
}
function enterRateYard(s:GameState){
  const truck=ensureRateTruck(s), lift=ensureRateRig(s,YARD.lift,'compact'), van=ensureRateRig(s,YARD.van,'van');
  const street=s.vehicles.filter(v=>!isWatercraft(v) && (v.role==='traffic'||v.role==='parked'&&!v.driver) && (v.x<165||v.x>235||v.z<8||v.z>72));
  s.yard=stageYard(truck,lift,van,street);
  s.peds=s.peds.filter(p=>!p.id.startsWith('m11-docker-')).concat(s.yard.crew.map(m=>m.actor));
  Object.assign(s.player,{x:truck.x,z:truck.z,vehicleId:truck.id,heading:truck.heading});
}
function rateHooks(s:GameState,w:WorldDefinition){
  return {truck:()=>ensureRateTruck(s), enterTruck:(truck:VehicleState)=>enterVehicle(s,truck,w),
    yard:()=>enterRateYard(s), capture:()=>captureCheckpoint(s,w),
    reward:(id:string,n:number)=>rewardOnce(s,id,n),pursuit:()=>beginPursuit(s,2),
    damage:(car:VehicleState,n:number,from:Vec2)=>damageVehicleByWeapon(s,car,n,car.x-from.x,car.z-from.z),
    emit:(key:string,extra?:Partial<GameEvent>)=>emit(s,key==='m11_pursuer_shot'||extra?.impact?'combat':'mission',key,extra)};
}
function highHooks(s:GameState,w:WorldDefinition){
  return {exit:()=>exitVehicle(s,w),snapshot:snapshotVehicle,release:(record:VehicleSnapshot)=>{
      const v=vehicle(record.id,record.kind,'parked',record,record.heading,record.modelId);restoreVehicle(v,record);
      const existing=s.vehicles.find(c=>c.id===record.id);
      if(existing){emit(s,'mission','hw_notice',{text:'The motor pool already has this vehicle on the street.'});return;}
      const physical=rateCollisionWorld(s,w),index=worldCollisionIndex(physical);
      for(const dx of [0,-6,6,-12,12])for(const dz of [0,3,-3]){
        v.x=record.x+dx;v.z=record.z+dz;if(!clearVehiclePlacement(v,s,physical,index))continue;
        Object.assign(v.previous,{x:v.x,z:v.z,heading:v.heading});s.vehicles.push(v);return v;
      }
      emit(s,'mission','hw_notice',{text:'The motor pool exit is blocked. Clear the lane first.'});
    },event:(type:GameEvent['type'],key:string,extra?:Partial<GameEvent>)=>emit(s,type,key,extra),save:()=>{captureCheckpoint(s,w);emit(s,'mission','hw_checkpoint');},
    signal:(key:string,text?:string)=>emit(s,'mission',key,{text}),pursuit:(n:number)=>beginPursuit(s,n),
    spawn:(id:string,at:Vec2,heading:number)=>{
      let car=s.vehicles.find(v=>v.id===id);
      if(!car){car=vehicle(id,id===sedanId?'patrol':'sedan','mission',at,heading,id===sedanId?MARR_MODEL:'dispatch-pool-89');s.vehicles.push(car);}
      return car;
    }};
}
function regionalHooks(s:GameState,w:WorldDefinition){
  return {signal:(id:string)=>emit(s,'mission',id),chase:(tier:number)=>beginPursuit(s,tier),enter:(car:VehicleState)=>enterVehicle(s,car,w),
    cue:(id:string)=>emit(s,'mission','av_'+id),save:()=>{captureCheckpoint(s,w);emit(s,'mission','regional_checkpoint');},notice:(text:string)=>emit(s,'mission','regional_notice',{text}),
    door:()=>emit(s,'vehicle','story_passenger_door',{x:s.player.x,z:s.player.z}),banner:(id:string)=>emit(s,'mission','regional_complete',{ref:id}),
    spawn:(id:string,model:string,at:Vec2,heading:number)=>{
      const spec=vehicleDefinition(model);if(!spec)return;
      const v=vehicle(id,spec.kind,'mission',at,heading,model);
      for(const [dx,dz] of [[0,0],[3,0],[-3,0],[0,5],[0,-5],[6,0]]){
        Object.assign(v,{x:at.x+dx,z:at.z+dz});if(!clearVehiclePlacement(v,s,w))continue;
        Object.assign(v.previous,{x:v.x,z:v.z,heading});s.vehicles.push(v);return v;
      }
    }};
}
export function completeWitnessStatement(s:GameState,w:WorldDefinition,cue:'depot'|'testimony') {
  return finishRegionalStatement(s,cue,regionalHooks(s,w));
}
export function activeVehicle(s: GameState): VehicleState | undefined { return s.vehicles.find(car => car.id === s.player.vehicleId); }
export function activePosition(s: GameState): Vec2 { return activeVehicle(s) ?? s.player; }

/** Counter actions share the exact placement and checkpoint rules of the street. */
export function workshopCommand(s: GameState, world: WorldDefinition, action: WorkshopAction) {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before using Bell Auto.', cost: 0 };
  if (!canCaptureCheckpoint(s)) return { ok: false, message: 'Finish the current job or recovery before using Bell Auto.', cost: 0 };
  const physical = playableWorld(s, world);
  const candidate = (snapshot: VehicleSnapshot) => {
    const car = vehicle(snapshot.id, snapshot.kind, 'parked', snapshot, snapshot.heading, snapshot.modelId);
    restoreVehicle(car, snapshot);
    return car;
  };
  const canPlace = (snapshot: VehicleSnapshot) => {
    if (s.vehicles.some(car => car.id === snapshot.id) || s.vehicles.length >= vehiclePopulationLimit(physical)) return false;
    const car = candidate(snapshot);
    return clearVehiclePlacement(car, s, physical)
      && s.crowd.every(ped => !pointVehicleContact(ped, .7, car));
  };
  return workshopTransaction(s, physical, action, {
    snapshot: snapshotVehicle,
    canPlace,
    spawn: snapshot => {
      if (!canPlace(snapshot)) return null;
      const car = candidate(snapshot);
      s.vehicles.push(car);
      return car;
    },
    remove: id => { s.vehicles = s.vehicles.filter(car => car.id !== id); },
    capture: () => captureCheckpoint(s, world),
  });
}

/** The Evening Register's private sales share the street's placement, entry and checkpoint rules. */
function classifiedsReady(s: GameState): boolean { return !s.noScript?.active && canCaptureCheckpoint(s) && workshopSafety(s).ok; }
function classifiedsHooks(s: GameState, world: WorldDefinition): ClassifiedsHooks {
  const physical = playableWorld(s, world);
  return {
    world: physical, countyOpen: countyOpen(s), unlocked: s.mission.completed,
    snapshot: snapshotVehicle,
    spawn: snapshot => {
      if (s.vehicles.some(car => car.id === snapshot.id) || s.vehicles.length >= vehiclePopulationLimit(physical)) return null;
      const car = vehicle(snapshot.id, snapshot.kind, 'parked', snapshot, snapshot.heading, snapshot.modelId);
      restoreVehicle(car, snapshot);
      Object.assign(car, { driver: null, vx: 0, vz: 0, speed: 0 });
      if (!clearVehiclePlacement(car, s, physical) || pointVehicleContact(s.player, .7, car)
        || s.crowd.some(ped => pointVehicleContact(ped, .7, car))) return null;
      s.vehicles.push(car);
      return car;
    },
    remove: id => { s.vehicles = s.vehicles.filter(car => car.id !== id); },
    enter: car => { enterVehicle(s, car, physical); return s.player.vehicleId === car.id; },
    walkable: point => !blocked(point, .45, physical),
    report: at => reportHeat(s, 1, at, true),
    emit: (key, extra) => emit(s, 'mission', key, extra),
    canSave: () => classifiedsReady(s),
    capture: () => captureCheckpoint(s, world),
    adopt: car => adoptClassifiedCar(s, car, snapshotVehicle),
    away: () => !!s.safehouse.inside || !!s.lottery.vacation.trip || !!s.yard,
  };
}
/** Paper and visit-sheet actions: circling an ad, the papers, a test drive, offers, resale. */
export function classifiedsAction(s: GameState, world: WorldDefinition, action: ClassifiedsAction) {
  return classifiedsCommand(s, action, classifiedsHooks(s, world));
}

function workshopInteraction(s: GameState, world: WorldDefinition): string | null {
  if (s.player.vehicleId || s.safehouse.inside || s.venue || s.player.swimming || s.player.health <= 0 || s.recoveryTimer > 0) return null;
  const nearby = near(s.player, WORKSHOP_LOCATION.counter, 2.8) && clearFootSegment(s.player, WORKSHOP_LOCATION.counter, world, .12);
  if (!nearby) return null;
  const access = workshopAccess(s, world);
  return access.ok ? 'Bell Auto · personal garage & workshop' : access.message;
}

function railHooks(s: GameState, world: WorldDefinition): RailHooks {
  return { world, emit: (type, key, extra) => emit(s, type, key, extra), checkpoint: () => captureCheckpoint(s, world) };
}

export function prepareSimulation(world: WorldDefinition, state: GameState): void {
  prepareStreetNavigation(world);
  if (countyOpen(state)) prepareStreetNavigation(playableWorld(state,world));
}
/** Shared, side-effect-free gate for checkpoint-backed transactions. */
function canCaptureCheckpoint(s: GameState): boolean {
  if (s.trafficLaw?.stop) return false;
  if (s.rampage?.active) return false;
  if (s.yard || s.recoveryTimer > 0 || s.night.active || s.county.ride || s.player.swimming) return false;
  // A downed lead never becomes a retry point, even when a director runs later in the same tick.
  if (s.player.health <= 0) return false;
  // Loose or carried Crown bags and the Vesper Mutual night resume from the last safe stage.
  if (armoredBusy(s) || heistBusy(s) || classifiedsBusy(s) || slackBench(s)) return false;
  const usable = (id: string | null) => id !== null && s.vehicles.some(v => v.id === id && v.health > 0);
  if (!s.city.freeRoam && s.mission.stage === 'delivery' && !usable('starter')) return false;
  if (s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE && !usable(TEST_CAR)) return false;
  // A paused map action can arrive before the next simulation tick reports a
  // wrecked contract. Keep the last valid recovery point until failure commits.
  if (s.city.active?.vehicleId && !usable(s.city.active.vehicleId)) return false;
  if (s.businesses.active && !s.businesses.active.suspended && !usable(s.businesses.active.vehicleId)) return false;
  if (s.businesses.active?.serviceVehicleId && !s.businesses.active.suspended && !usable(s.businesses.active.serviceVehicleId)) return false;
  if (s.regional?.ride && !usable(s.regional.ride)) return false;
  if(fridayHandling(s)&&s.vehicles.some(v=>(v.id===FRIDAY.lift.id||v.id===FRIDAY.van.id)&&v.health<=0))return false;
  if (s.story.ride && !usable(s.story.ride) || s.highWater?.ride && !usable(s.highWater.ride)) return false;
  if (s.sideJob.active && !usable(s.sideJob.carId)) return false;
  if (s.retaliation && ['cab', 'taking', 'yard', 'shops', 'clinic', 'exchange', 'books'].includes(s.retaliation.stage)
    && s.vehicles.some(v => v.id === YARD.truck.id && v.health <= 0)) return false;
  return true;
}

/** A nearby working vehicle is not automatically a saved car or contract transport. */
function unclaimedStreetService(s: GameState, car: VehicleState): boolean {
  if (car.id === s.player.vehicleId || ['player', 'mara', 'kian'].includes(car.driver ?? '')
    || car.id === s.checkpoint?.vehicle?.id || s.checkpoint?.protagonistVehicles?.some(vehicle => vehicle.id === car.id)
    || car.id === s.safehouse.garage?.id || car.id === s.crownAccess?.stored?.id
    || s.workshop.cars.some(record => record.id === car.id)
    || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id)) return false;
  return !!(s.civic?.scenes.some(scene => scene.vehicleId === car.id && !scene.claimed
      || scene.stop?.vehicleId === car.id && !scene.stop.released)
    || s.worldIncidents?.scene?.vehicles.some(entry => entry.id === car.id && !entry.taken && !entry.claimed)
    || s.emergency?.incidents.some(call => call.vehicleId === car.id && !call.claimed));
}

export function captureCheckpoint(s: GameState, w: WorldDefinition) {
  if (!canCaptureCheckpoint(s)||retainGetawayCheckpoint(s)) return;
  syncNoScriptActors(s);
  captureNoScriptEvidence(s);
  syncAnimalInjury(s, activeProtagonist(s));
  const car = activeVehicle(s), crown = s.vehicles.find(v => v.id === 'crown');
  const starter = s.vehicles.find(v => v.id === 'starter');
  const jobCar = s.city.active?.vehicleId ? s.vehicles.find(v => v.id === s.city.active!.vehicleId) : undefined;
  const businessCar = s.businesses.active ? s.vehicles.find(v => v.id === s.businesses.active!.vehicleId) : undefined;
  const serviceCar = s.businesses.active?.serviceVehicleId ? s.vehicles.find(v => v.id === s.businesses.active!.serviceVehicleId) : undefined;
  const storyCar = s.story.ride ? s.vehicles.find(v => v.id === s.story.ride) : undefined;
  const sideCar = s.sideJob.carId ? s.vehicles.find(v => v.id === s.sideJob.carId) : undefined;
  const inspectionCar=(s.highWater?.beat==='pursuit'||s.highWater?.beat==='case')?s.vehicles.find(v=>v.id===sedanId):undefined;
  const freightTruck = s.retaliation && ['cab','taking','yard','shops','clinic','exchange','books'].includes(s.retaliation.stage)
    ? s.vehicles.find(v=>v.id===YARD.truck.id) : undefined;
  if(freightTruck && freightTruck.health<=0)return;
  refreshCampaignCondition(s);
  const campaignCar = (id: string) => CAMPAIGN_VEHICLE_IDS.some(value => value === id);
  const actorsPresent = s.peds.length > 0 || !!(s.retaliation && s.checkpoint.peds?.length);
  const cityPresent = s.city.freeRoam || !!s.city.active || !!s.city.trackedContractId || s.mission.completed && s.city.discovered.length > 0
    || s.city.found.length > 0 || Object.keys(s.city.completed).length > 0;
  // Story actors, city progress and an active ticket persist their recovery
  // floor. An on-foot or wrecked-car player also needs an exact pose, but keeps
  // the ordinary floor for an unrelated retained car.
  const persistentPose = actorsPresent || cityPresent || !!s.businesses.active || s.sideJob.active || countyOpen(s) || !!s.industrial.active || !!s.industrial.tracked || Object.keys(s.industrial.completed).length > 0 || !!s.rare.active || !!s.racing.active || s.racing.starts > 0 || s.rampage.starts > 0 || s.protagonists.switchedAt > 0;
  const posePresent = persistentPose || s.player.vehicleId === null || car?.health === 0;
  const deliveryCar = !s.city.freeRoam && starter && starter.health > 0 && (awaitingTicket(s.mission.stage) || s.mission.stage === 'collect') ? starter : undefined;
  recordCityVehicleDamage(s);
  recordBusinessVehicleDamage(s);
  const citySnapshot = snapshotCity(s.city), cityVehicle = jobCar ? snapshotVehicle(jobCar, 1) : undefined;
  const businesses = snapshotBusinesses(s.businesses);
  // Minimum viable checkpoint condition belongs only to the snapshot. Applying
  // it to live lastHealth would count the same sub-1 damage on every save.
  if (citySnapshot.active && cityVehicle) citySnapshot.active.lastHealth = cityVehicle.health;
  // Saving beside a crew does not grant ownership of its parked apparatus.
  const retainedCar = car ?? (posePresent ? s.vehicles.filter(v => v.id!==COACH_ID && v.health > 0 && v.driver === null && !listedCar(s, v.id) && !unclaimedStreetService(s, v))
    .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0] : undefined);
  const passenger = s.peds.find(ped => ped.role === 'worker' && ped.mode === 'riding'), companionCar = passenger ? s.vehicles.find(v => v.id === passenger.vehicleId) : undefined;
  // A car can be both cargo and a city/companion transport. Apply one recovery
  // floor to every copy, even when Mara is currently driving a different car.
  const bayDeparture = car && betweenJobs(s) && !passenger && atOpenHomeBay(s.safehouse, car) ? car : undefined;
  const recoveryFloor = (vehicle: VehicleState): number => vehicle.health <= 0 || vehicle === bayDeparture ? 0
    : s.workshop.cars.some(record => record.id === vehicle.id) ? 0
    : vehicle === retainedCar ? persistentPose || vehicle === starter || vehicle === crown || vehicle === sideCar && s.sideJob.active || campaignCar(vehicle.id) ? 1 : 35
      : vehicle === jobCar || vehicle === businessCar || vehicle === serviceCar || vehicle === storyCar || vehicle === companionCar || vehicle === deliveryCar || vehicle === sideCar && s.sideJob.active ? 1 : 0;
  const businessVehicle = businessCar ? snapshotVehicle(businessCar, recoveryFloor(businessCar)) : undefined;
  const businessServiceVehicle = serviceCar ? snapshotVehicle(serviceCar, recoveryFloor(serviceCar)) : undefined;
  if (businesses.active && businessVehicle) businesses.active.lastHealth = businessVehicle.health;
  rememberProtagonist(s);
  const fridayLift=s.friday&&s.vehicles.find(v=>v.id===FRIDAY.lift.id);
  if(fridayLift&&fridayHandling(s))Object.assign(s.friday!.lift,{x:fridayLift.x,z:fridayLift.z,heading:fridayLift.heading,health:fridayLift.health});
  if(s.regional?.storm){
    const storm=s.regional.storm;
    if(s.regional.finale||['seat','escape','shake','lastTail'].includes(storm.beat))storm.pursuitTier=s.wanted.tier;
    storm.vehicles=s.vehicles.filter(v=>Object.hasOwn(STORM_MODELS,v.id)&&v.health>0).map(v=>snapshotVehicle(v,1));
  }
  const rareProgress = snapshotRare(s, v => snapshotVehicle(v, recoveryFloor(v)));
  const countyProgress = countySnapshot(s, recoveryFloor);
  if(s.regional?.ride){const ride=s.vehicles.find(v=>v.id===s.regional!.ride);if(!ride||ride.health<=0)return;s.regional.transport=snapshotVehicle(ride,1);}
  // A scripted handoff can put Kian on foot while his own car is still parked across town.
  const parkedLeadCars = new Set(Object.values(s.protagonists.poses).map(pose => pose.vehicleId));
  const protagonistVehicles = s.vehicles.filter(v => v !== car && parkedLeadCars.has(v.id))
    .map(v => snapshotVehicle(v, recoveryFloor(v)));
  s.lottery.vehicles = s.vehicles.filter(v => s.lottery.ownedCars.includes(v.id) && v.id !== s.safehouse.garage?.id)
    .map(v => snapshotVehicle(v, recoveryFloor(v)));
  syncWorkshop(s, snapshotVehicle);
  syncClassifieds(s, snapshotVehicle, text => emit(s, 'mission', 'classifieds_notice', { text }));
  const reserved = new Set([
    ...s.workshop.cars.map(record => record.id),
    ...s.lottery.ownedCars, s.regional?.ride, ...rareProgress.vehicles.map(v => v.id), ...protagonistVehicles.map(v => v.id),
    ...s.vehicles.filter(v => campaignCar(v.id)).map(v => v.id),
    crown?.id, deliveryCar?.id, jobCar?.id, businessCar?.id, serviceCar?.id, storyCar?.id, companionCar?.id, freightTruck?.id, sideCar?.id,
    countyProgress?.truck?.id, countyProgress?.wagon?.id, countyProgress?.parked?.id, countyProgress?.workCar?.id,
    s.safehouse.garage?.id,
  ]);
  // A committed wreck and a healthy recovery spare must never share an identity.
  let spareId = 'starter';
  for (let index = 0; reserved.has(spareId); index++) spareId = index === 0 ? 'yard-spare' : `recovery-spare-${index}`;
  s.checkpoint = { mission: { ...s.mission }, cash: s.player.cash, health: s.player.health,
    partner: snapshotPartner(s),
    workshop: structuredClone(s.workshop),
    classifieds: structuredClone(s.classifieds),
    friday:s.friday && structuredClone(s.friday),regional:s.regional && structuredClone(s.regional),
    lottery: snapshotLottery(s.lottery),
    animals: animalSnapshot(s.animals),
    animalInjury: structuredClone(s.animalInjury),
    holdups: snapshotHoldups(s.holdups),
    noScript: s.noScript && snapshotNoScript(s.noScript),
    armored: snapshotArmored(s.armored), heist: snapshotHeist(s.heist), slack: snapshotSlack(s.slack),
    protagonists: structuredClone(s.protagonists), wardrobe: structuredClone(s.wardrobe), nutrition: snapshotNutrition(s.nutrition), nightlife: snapshotNightlife(s.nightlife),
    helicopters: s.vehicles.filter(v => HELIPADS.some(pad => v.id === `helicopter-${pad.id}`)).map(v => snapshotVehicle(v, recoveryFloor(v))),
    watercraft: s.vehicles.filter(v => isWatercraft(v) && (v.marine?.claimed || MARINAS.some(dock => v.id === `marine-${dock.id}`)))
      .sort((a, b) => Number(b === retainedCar) - Number(a === retainedCar) || distance(a, s.player) - distance(b, s.player))
      .slice(0, MARINE_RETAINED_LIMIT).map(v => snapshotVehicle(v, recoveryFloor(v))),
    protagonistVehicles,
    rare: rareProgress,
    racing: snapshotStreetRacing(s.racing),
    rampage: snapshotRampage(s.rampage),
    industrial: snapshotIndustrial(s.industrial),
    vehicle: retainedCar && retainedCar.health > 0 ? snapshotVehicle(retainedCar, recoveryFloor(retainedCar))
      : { id: spareId, kind: 'compact', modelId: defaultVehicleModel('compact').id, ...copyPoint(w.locations.yard), heading: Math.PI / 2, health: 100, color: VEHICLE_SPECS.compact.color },
    // The active and unattended records represent one car, including the legacy
    // minimum viable recovery condition used by the opening chase checkpoint.
    targetVehicle: crown ? snapshotVehicle(crown, recoveryFloor(crown)) : undefined,
    deliveryVehicle: deliveryCar ? snapshotVehicle(deliveryCar, recoveryFloor(deliveryCar)) : undefined,
    loadout: snapshotLoadout(s.arsenal), safehouse: structuredClone(s.safehouse),
    story: { ...s.story }, storyVehicle: storyCar && snapshotVehicle(storyCar, recoveryFloor(storyCar)),
    crownAccess:s.crownAccess && structuredClone(s.crownAccess),
    crownFleet:s.crownAccess?s.vehicles.filter(v=>(v.id===EXECUTIVE||v.id==='reva-relief')&&v.health>0).map(v=>snapshotVehicle(v,1)):undefined,
    inspectionCar:inspectionCar && snapshotVehicle(inspectionCar),
    highWater: s.highWater && structuredClone(s.highWater),
    highRide: s.highWater?.ride ? snapshotVehicle(s.vehicles.find(v=>v.id===s.highWater!.ride)!,1) : undefined,
    retaliation: s.retaliation && structuredClone(s.retaliation), freightTruck: freightTruck && snapshotVehicle(freightTruck,1),
    campaign: { ...s.campaign },
    campaignVehicles: s.vehicles.filter(v => campaignCar(v.id)).map(v => snapshotVehicle(v, recoveryFloor(v))),
    // Public venue visits keep s.player at the validated exterior threshold.
    // Their local room pose and temporary activity never enter the save format.
    playerPose: railCheckpointPose(s) ?? (posePresent ? { ...copyPoint(car ?? s.player), heading: car?.heading ?? s.player.heading, vehicleId: car && car.health <= 0 ? null : s.player.vehicleId } : undefined),
    peds: actorsPresent ? actorSnapshots(s) : undefined,
    companionVehicle: companionCar ? snapshotVehicle(companionCar, recoveryFloor(companionCar)) : undefined,
    city: citySnapshot, cityVehicle, night: snapshotNight(s.night), crime: snapshotCrime(s.crime), worldIncidents: s.worldIncidents && snapshotWorldIncidents(s.worldIncidents),
    civic: s.civic && snapshotCivicServices(s.civic), county: countyProgress, combat: snapshotCombat(s.combat),
    businesses, businessVehicle, businessServiceVehicle,
    rewardLedger: [...s.rewardLedger], sideCompleted: s.sideJob.completed,
    sideJob: { ...s.sideJob, carId: sideCar?.id ?? null }, sideVehicle: sideCar ? snapshotVehicle(sideCar, recoveryFloor(sideCar)) : undefined };
  if (s.retaliation && s.peds.some(actor => actor.id.startsWith('m03-'))) {
    s.peds = s.peds.filter(actor => !actor.id.startsWith('m03-'));
  }
}
/** Old builds allowed the ordinary door prompt and saved the dock handoff on a city street. */
function repairDockCheckpoint(cp: Checkpoint): void {
  const q = cp.retaliation, truck = cp.freightTruck;
  if (!q || !truck || !['cab','taking','yard'].includes(q.stage)) return;
  const driving = cp.playerPose ? cp.playerPose.vehicleId === truck.id : cp.vehicle.id === truck.id;
  if (q.stage === 'cab' && driving) q.stage = 'taking';
  if (q.stage === 'yard' ? atDockThreshold(truck) : inLoadingBay(truck) && !atDockThreshold(truck)) return;
  const besideTruck = cp.playerPose?.vehicleId === null && distance(cp.playerPose, truck) <= 7;
  const dock = q.stage === 'yard' ? YARD.threshold : YARD.truck;
  const pose = {x:dock.x, z:dock.z, heading:YARD.truck.heading};
  Object.assign(truck, pose);
  for (const snapshot of [cp.vehicle, ...(cp.protagonistVehicles ?? []), ...(cp.rare?.vehicles ?? [])])
    if (snapshot.id === truck.id) Object.assign(snapshot, pose);
  for (const character of Object.values(cp.protagonists?.poses ?? {}))
    if (character.vehicleId === truck.id) Object.assign(character, pose);
  if (driving && cp.playerPose) Object.assign(cp.playerPose, pose);
  else if (besideTruck && cp.playerPose) {
    Object.assign(cp.playerPose, {x:dock.x-6,z:dock.z});
    if (cp.protagonists) Object.assign(cp.protagonists.poses[cp.protagonists.active], cp.playerPose);
  }
}
/** Transaction boundaries preserve cash and evidence across retries. */
export function resetCheckpoint(s: GameState, w: WorldDefinition, recoverFires = false, loadingSave = false) {
  if (!loadingSave && s.openFile?.active) interruptOpenFile(s, openFileHooks(s, w), 'retry');
  if (!loadingSave) interruptNoScript(s, 'interrupted', noScriptHooks(s, playableWorld(s, w)));
  if (!loadingSave && s.rivals?.operation)
    forfeitRivalOperation(s, rivalHooks(s), 'Returning to the checkpoint ended the crew operation.');
  if (!loadingSave) suspendPartner(s, 'You both take a breather after recovery. Your partner rejoins from where you left them.', { emit: (type, key, extra) => emit(s, type, key, extra) }, { resume: true });
  resetEmergencyResponse(s);
  resetRailRide(s);
  if (s.rampage?.active) abortRampage(s, rampageHooks(s, w), 'Recovery ended the contract. No payout.');
  if (!loadingSave) forfeitHoldup(s, { emit: (key, extra) => emit(s, 'mission', key, extra) });
  if (s.racing?.active) abortStreetRace(s, w, racingHooks(s, w), 'You left the race to recover. Your stake stays with the pot.');
  if (!loadingSave) {
    // Late NPC shots and a manual retry can occur after this tick's ordinary wildlife commit.
    s.checkpoint.animals = animalSnapshot(s.animals);
    s.checkpoint.animalInjury = structuredClone(s.animalInjury);
  }
  const inventoryRevision = s.arsenal.inventoryRevision;
  const street = newStreet(s.seed, s.street.history); street.revision = s.street.revision;
  const cp = structuredClone(s.checkpoint), events = s.events, serial = s.eventSerial, time = s.time, tick = s.tick, stats = s.stats, failures = s.mission.failures + 1;
  // Body progress travels with played time. A failed job does not undo a meal,
  // exercise or its cooldown; loading alone restores the persisted body snapshot.
  const nutrition = snapshotNutrition(loadingSave ? cp.nutrition ?? freshNutrition() : s.nutrition);
  const partner = loadingSave ? cp.partner : snapshotPartner(s);
  // The pager travels with played time, like street memory: a retry never unsends a page.
  const pager = s.pager;
  // Captains, deaths and dismantled rackets belong to the played city, not a mission retry.
  const rivals = s.rivals;
  const openFile = s.openFile;
  // Environmental damage belongs to the played world, including loaded saves;
  // rebuilding checkpoint traffic must not repair the street around the player.
  const streetDamage = s.streetDamage;
  repairDockCheckpoint(cp);
  // createBaseGame replaces trafficLaw as well as the fleet: no stop, observer
  // dwell, patrol circuit or officer assignment survives a checkpoint reset.
  Object.assign(s, createBaseGame(w, s.seed, s.seed)); s.streetDamage = streetDamage ?? createStreetDamage();
  s.marinePeople = []; s.palace = undefined; s.mission = { ...cp.mission, failures }; s.rewardLedger = [...cp.rewardLedger];
  s.animals = restoreAnimalState(s.seed, cp.animals);
  s.street = street; restoreResidents(s);
  s.pager = pager ?? createPagerState(s.seed);
  s.rivals = rivals ?? createRivals(s.seed);
  s.openFile = openFile ?? createOpenFile(s.seed);
  resetStoryScene(s); s.story = cp.story ? { ...cp.story } : freshStory();
  s.friday=cp.friday&&structuredClone(cp.friday);
  s.crownAccess=cp.crownAccess && structuredClone(cp.crownAccess);
  resetActTransient(s);
  s.regional=cp.regional && structuredClone(cp.regional);
  s.highWater=cp.highWater && structuredClone(cp.highWater);
  s.vehicles=s.vehicles.filter(v=>v.id!==sedanId && v.id!==poolId);
  s.yard=undefined;s.retaliation=cp.retaliation && structuredClone(cp.retaliation);
  s.campaign = cp.campaign ? { ...cp.campaign } : createCampaign();
  s.city = cp.city ? snapshotCity(cp.city) : createCityState();
  s.businesses = cp.businesses ? snapshotBusinesses(cp.businesses) : createBusinessState();
  if (cp.night) s.night = { ...snapshotNight(cp.night), active: null };
  s.crime = createCrimeState(s.seed, cp.crime);
  s.worldIncidents = createWorldIncidentState(s.seed, cp.worldIncidents);
  s.civic = createCivicState(s.seed, cp.civic);
  s.holdups = freshHoldups(cp.holdups);
  s.noScript = freshNoScript(cp.noScript);
  s.armored = freshArmored(cp.armored);
  s.heist = freshHeist(cp.heist);
  s.slack = freshSlack(cp.slack); restoreSlack(s);
  s.lottery = cp.lottery ? snapshotLottery(cp.lottery) : freshLottery(s.seed);
  s.workshop = cp.workshop ? structuredClone(cp.workshop) : freshWorkshop();
  s.classifieds = cp.classifieds ? structuredClone(cp.classifieds) : freshClassifieds();
  s.classifiedVisit = undefined;
  s.crime.cooldown = Math.max(60, s.crime.cooldown);
  s.crime.victimCooldown = Math.max(150, s.crime.victimCooldown);
  if (cp.safehouse) restoreIndoorFooting(cp.safehouse);
  s.safehouse = cp.safehouse ? structuredClone(cp.safehouse) : freshSafehouse(); s.trackHome = false;
  s.county = { ...newCounty(), ...structuredClone(cp.county) };
  s.rare = cp.rare ? structuredClone(cp.rare) : createRareState(s.seed);
  s.racing = restoreStreetRacing(cp.racing, s.seed);
  s.rampage = restoreRampage(cp.rampage, s.seed);
  s.industrial = createIndustrialState(cp.industrial);
  s.protagonists = cp.protagonists ? structuredClone(cp.protagonists) : freshProtagonists(cp.playerPose ?? cp.vehicle, cp.playerPose?.heading ?? cp.vehicle.heading, cp.playerPose ? cp.playerPose.vehicleId : cp.vehicle.id);
  s.wardrobe = cp.wardrobe ? structuredClone(cp.wardrobe) : freshWardrobe();
  s.nutrition = nutrition;
  s.nightlife = cp.nightlife ? snapshotNightlife(cp.nightlife) : freshNightlife();
  w=playableWorld(s,w);
  s.arsenal = createArsenal(cp.loadout);
  s.arsenal.inventoryRevision = inventoryRevision;
  s.combat = restoreCombat(cp.combat, s.seed);
  // A checkpoint can only ever restore one drawn weapon.
  if (s.arsenal.equipped !== 'unarmed' && s.combat.equipped !== 'unarmed') s.combat.equipped = 'unarmed';
  if (cp.sideJob) s.sideJob = { ...cp.sideJob };
  else s.sideJob.completed = cp.sideCompleted;
  ensureCampaignVehicles(s, w);
  for (const snapshot of cp.campaignVehicles ?? []) {
    const car = s.vehicles.find(v => v.id === snapshot.id);
    if (car) restoreVehicle(car, snapshot);
  }
  const homeStoredIds = new Set([s.safehouse.garage?.id, s.crownAccess?.stored?.id]);
  const personalStreetCars = s.workshop.cars.filter(record => record.status === 'out' && !homeStoredIds.has(record.id)).map(record => record.vehicle);
  // High Water keeps an exit-time bookmark. Personal ownership holds the newer
  // condition and position, including damage sustained while the car was parked.
  const presentCar = cp.highWater?.presentCar?.workshop ? undefined : cp.highWater?.presentCar;
  for (const snapshot of [...personalStreetCars, ...s.lottery.vehicles, ...(cp.helicopters ?? []),...(cp.watercraft??[]),...(cp.crownFleet??[]),...(cp.regional?.storm?.vehicles??[]),cp.regional?.transport,cp.inspectionCar,presentCar,cp.highRide, cp.deliveryVehicle, cp.companionVehicle, cp.storyVehicle, cp.freightTruck, cp.cityVehicle, cp.businessVehicle, cp.businessServiceVehicle, cp.sideVehicle, cp.county?.truck, cp.county?.wagon, cp.county?.parked, cp.county?.workCar, ...(cp.protagonistVehicles ?? []), ...s.rare.vehicles].filter((v): v is VehicleSnapshot => !!v)) {
    let car = s.vehicles.find(v => v.id === snapshot.id);
    if (!car) { car = vehicle(snapshot.id, snapshot.kind, snapshot === cp.sideVehicle ? 'mission' : 'parked', snapshot, snapshot.heading, snapshot.modelId); s.vehicles.push(car); }
    restoreVehicle(car, snapshot); Object.assign(car, { driver: null, vx: 0, vz: 0, speed: 0 });
  }
  s.player.cash = cp.cash; s.player.health = Math.max(60, cp.health);
  s.animalInjury = restoreAnimalInjury(cp.animalInjury, s.player.health, activeProtagonist(s));
  if (cp.targetVehicle) {
    const crown = s.vehicles.find(car => car.id === 'crown')!;
    restoreVehicle(crown, cp.targetVehicle);
  }
  let restored = s.vehicles.find(car => car.id === cp.vehicle.id);
  if (!restored) { restored = vehicle(cp.vehicle.id, cp.vehicle.kind, 'parked', cp.vehicle, cp.vehicle.heading, cp.vehicle.modelId); s.vehicles.push(restored); }
  const v = cp.vehicle;
  restoreVehicle(restored, v); Object.assign(restored, { vx: 0, vz: 0, speed: 0, driver: 'player' });
  for (const car of s.vehicles) if (car !== restored && car.driver === 'player') car.driver = null;
  s.player.vehicleId = restored.id; s.player.x = restored.x; s.player.z = restored.z; s.player.heading = restored.heading;
  if (cp.playerPose) {
    Object.assign(s.player, cp.playerPose);
    if (cp.playerPose.vehicleId === null) restored.driver = null;
  }
  const inactive = s.protagonists.active === 'mara' ? 'kian' : 'mara';
  const reserved = s.vehicles.find(car => car.id === s.protagonists.poses[inactive].vehicleId);
  if (reserved && reserved.health > 0 && reserved.id !== s.player.vehicleId) reserved.driver = inactive;
  // Kian is still at the wheel outside Vesper Mutual; without his car the job waits for a new rally.
  if (s.heist.stage === 'walk') {
    const wheel = s.vehicles.find(car => car.id === s.protagonists.poses.kian.vehicleId && car.health > 0);
    if (wheel) s.heist.getawayId = wheel.id; else s.heist.stage = 'case';
  }
  if (s.county.stage === 'growers') placeCountyVehicle(s, countyHooks(s, w), 'growers-pickup', 'workhorse', { x: 1593, z: -352 }, Math.PI / 2);
  if(s.crownAccess?.stored)s.vehicles=s.vehicles.filter(car=>car.id!==s.crownAccess!.stored!.id);
  if (s.safehouse.garage) s.vehicles = s.vehicles.filter(car => car.id !== s.safehouse.garage!.id);
  const workshopStored = new Set(s.workshop.cars.filter(record => record.status === 'stored').map(record => record.id));
  s.vehicles = s.vehicles.filter(car => !workshopStored.has(car.id));
  restoreActors(s, cp.peds ?? []);
  restoreRareActors(s);
  for (const car of s.vehicles) if (car.id.startsWith('rare-')) car.role = 'mission';
  for (const car of s.vehicles) {
    if (car.id === s.businesses.active?.vehicleId) {
      car.role = 'mission';
      const definition = businessDefinition(s.businesses.active.businessId);
      if (definition) car.name = `${definition.name} · company vehicle`;
    } else if (car.id === s.businesses.active?.serviceVehicleId) {
      const run = s.businesses.active, subject = businessMission(run.businessId, run.missionId)?.steps[run.step]?.subject;
      car.role = 'mission'; car.name = subject ? `${subject} · customer vehicle` : 'Patchwork customer vehicle';
    }
  }
  resetCourtesyScene(s);
  // New saves retain the exact ticket; only older saves reconstruct its model.
  // restoreSave migrates the dispatch-era active `sideVehicle` into `sideJob`.
  // Legacy checkpoints and saved wrecked offers both get a drivable offer back.
  if (s.mission.completed && !s.sideJob.active && !dispatchVehicleReady(s)) ensureSideVehicle(s, w);
  if (cp.sideVehicle) setSideVehicleName(s, s.vehicles.find(car => car.id === cp.sideVehicle!.id)!);
  if(s.friday && ['load','settle','practice'].includes(s.friday.stage))restoreFridayVehicles(s);
  fillMovingTraffic(s, w);
  s.checkpoint = cp; s.checkpoint.mission.failures = failures; s.events = events; s.eventSerial = serial;
  s.checkpoint.nutrition = snapshotNutrition(s.nutrition);
  s.checkpoint.racing = snapshotStreetRacing(s.racing);
  s.checkpoint.rampage = snapshotRampage(s.rampage);
  s.time = time; s.tick = tick; s.stats = stats; s.wanted = clearWanted(restored);
  restorePartner(s, w, partner);
  s.checkpoint.partner = snapshotPartner(s);
  if (loadingSave && cp.noScript?.active) s.player.health = cp.health;
  restoreIndustrial(s, w);
  syncAnimalInjury(s, activeProtagonist(s));
  if (!loadingSave) clearAnimalInjury(s);
  s.checkpoint.animalInjury = structuredClone(s.animalInjury);
  s.rare.offer = s.rare.offers[activeProtagonist(s)];
  // Loading resumes the exact fuse. Failure recovery must not repeatedly restore
  // a nearly exploded car with obstructed doors and trap the player in retries.
  let putOutFires = false;
  if (recoverFires) {
    for (const car of s.vehicles) putOutFires = extinguishVehicleFire(car) || putOutFires;
    if (putOutFires) captureCheckpoint(s, w);
  }
  if(s.regional?.storm?.pursuitTier)beginPursuit(s,s.regional.storm.pursuitTier);
  if (s.mission.stage === 'escape') beginPursuit(s);
  if (s.campaign.courtesy === 'escape' || s.story.stage === 'm08_escape') beginPursuit(s, COURTESY_RULES.unmarkedTier);
  resumeHigh(s,w,highHooks(s,w));
  if(cp.freightTruck)ensureRateTruck(s);
  if(s.retaliation?.stage==='yard')enterRateYard(s);
  if(s.retaliation?.alarm && !s.retaliation.escaped && ['shops','clinic'].includes(s.retaliation.stage))beginPursuit(s,2);
  if (s.holdups.pending) {
    const alarm = s.holdups.pending;
    beginPursuit(s, alarm.tier, alarm.position);
    const remaining = Math.max(0, DISPATCH_SECONDS - (s.time - alarm.reportedAt));
    s.wanted.dispatchIn = remaining; s.wanted.dispatchTotal = DISPATCH_SECONDS;
    s.wanted.nextDispatchAt = s.time + remaining; s.wanted.reportedAt = alarm.reportedAt;
    s.wanted.civilianReport = true;
  }
  restoreNoScript(s, w, noScriptHooks(s, w));
  restoreOpenFilePending(s, openFileHooks(s, playableWorld(s, w)));
  emit(s, 'recovery', 'checkpoint_recovered', { text: putOutFires
    ? 'Recovered. The active fires are out; your vehicle still needs repairs. Your progress is safe.'
    : 'Back on the road. Your progress is safe.' });
}
function rewardOnce(s: GameState, id: string, amount: number) {
  if (s.rewardLedger.includes(id)) return false;
  // One ceiling for every payout (#74): pay what fits, say what did not, keep the job complete.
  s.rewardLedger.push(id); const paid = creditCash(s, amount);
  emit(s, 'reward', id, paid < amount ? { value: paid, text: cappedPaymentNote(paid, amount) } : { value: paid }); return true;
}
function industrialHooks(s: GameState, w: WorldDefinition): IndustrialHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    reward: (id, amount) => rewardOnce(s, id, amount),
    capture: () => {
      if (s.recoveryTimer <= 0 && s.player.health > 0) captureCheckpoint(s, w);
      s.checkpoint.industrial = snapshotIndustrial(s.industrial);
      s.checkpoint.cash = s.player.cash;
      s.checkpoint.rewardLedger = [...s.rewardLedger];
    },
  };
}
function rampageHooks(s: GameState, w: WorldDefinition): RampageHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    reward: (id, amount) => rewardOnce(s, id, amount),
    capture: (preservePose = false) => {
      if (!preservePose && s.recoveryTimer <= 0 && s.player.health > 0) captureCheckpoint(s, w);
      // An interrupted attempt is durable without moving its safe recovery pose.
      s.checkpoint.rampage = snapshotRampage(s.rampage);
      s.checkpoint.cash = s.player.cash;
      s.checkpoint.rewardLedger = [...s.rewardLedger];
    },
    startHeat: tier => beginPursuit(s, tier),
    damageVehicle: (car, amount, source, instigatorId, direction) => {
      const before = car.health;
      damageVehicleByWeapon(s, car, amount, direction.x, direction.z, source);
      if (car.health >= before) return;
      emit(s, 'combat', 'damage_impact', { x: car.x, z: car.z,
        impact: { source, targetKind: 'vehicle', targetId: car.id, instigatorId,
          directionX: direction.x, directionZ: direction.z, damage: before - car.health,
          fatal: car.health <= 0, strength: Math.min(1, amount / 40) } });
    },
    clearHeat: () => {
      // The paid contract retires outstanding player ordnance and damaging fire.
      // Those old attacks must not report a new crime after the promised wipe.
      // Smoke and non-damaging stun effects may finish normally; fresh attacks
      // on the following frame still use the ordinary crime/reporting path.
      s.combat.projectiles = [];
      s.arsenal.flights = [];
      s.combat.hazards = s.combat.hazards.filter(hazard => hazard.kind !== 'fire');
      s.combat.statuses = s.combat.statuses.filter(status => status.kind !== 'burn');
      s.wanted = clearWanted(activePosition(s));
      s.disturbance = { incidents: [], collisionIncidents: [], lastIncidentAt: -100, lastViolenceAt: -100 };
      for (const car of s.vehicles) if (car.driver === 'police' || car.role === 'police' || car.role === 'marine-police') {
        car.siren = false;
        if (car.flight) { car.flight.retiring = true; car.flight.burstRemaining = 0; car.flight.burstTimer = 0; }
        if (car.marine) car.marine.retiring = true;
      }
    },
    spawn: ({ id, modelId, position, heading = 0 }) => {
      const model = vehicleDefinition(modelId);
      if (!model || !/^rampage-[1-9]\d{0,4}-car-\d+$/.test(id)) return;
      const existing = s.vehicles.find(car => car.id === id);
      if (existing) return existing;
      const car = vehicle(id, model.kind, 'mission', position, heading, modelId);
      if (!clearVehiclePlacement(car, s, w)) return;
      if (s.vehicles.length >= vehiclePopulationLimit(w)) {
        const protectedIds = new Set([s.player.vehicleId, s.checkpoint.vehicle.id, s.safehouse.garage?.id,
          ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId),
          ...s.workshop.cars.map(owned => owned.id)]);
        const ambient = s.vehicles.find(other => !isWatercraft(other) && other.role === 'traffic' && other.driver === 'traffic'
          && !protectedIds.has(other.id) && distance(other, activePosition(s)) > 180);
        if (!ambient) return;
        s.vehicles = s.vehicles.filter(other => other !== ambient);
      }
      s.vehicles.push(car); return car;
    },
  };
}
function racingHooks(s: GameState, w: WorldDefinition): StreetRaceHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    reward: (id, amount) => rewardOnce(s, id, amount),
    capture: () => {
      if (s.recoveryTimer <= 0 && s.player.health > 0) captureCheckpoint(s, w);
      // A forfeit must survive arrest or injury without moving the recovery pose.
      s.checkpoint.racing = snapshotStreetRacing(s.racing);
      s.checkpoint.cash = s.player.cash;
      s.checkpoint.rewardLedger = [...s.rewardLedger];
    },
    reportCrime: (tier, at) => {
      requestStreetReport(s,{kind:'violence',tier,at:copyPoint(at),armed:false},w,42);
    },
    spawn: ({ id, modelId, context, position, heading = 0 }) => {
      const existing = s.vehicles.find(car => car.id === id);
      if (existing) return existing;
      const model = vehicleDefinition(modelId);
      if (!model || !/^street-race-[a-z0-9-]{1,28}$/.test(id) || !canSpawnVehicle(modelId, context) || s.safehouse.garage?.id === id) return;
      const car = vehicle(id, model.kind, 'mission', position, heading, modelId);
      if (!clearVehiclePlacement(car, s, w)) return;
      if (s.vehicles.length >= vehiclePopulationLimit(w)) {
        const protectedIds = new Set([s.player.vehicleId, s.checkpoint.vehicle.id, ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId)]);
        const ambient = s.vehicles.find(other => !isWatercraft(other) && other.role === 'traffic' && other.driver === 'traffic' && !protectedIds.has(other.id) && distance(other, activePosition(s)) > 180);
        if (!ambient) return;
        s.vehicles = s.vehicles.filter(other => other !== ambient);
      }
      s.vehicles.push(car); return car;
    },
  };
}
function rareHooks(s: GameState, w: WorldDefinition): RareDirectorHooks {
  return { emit: (type, key, extra) => emit(s, type, key, extra), capture: () => captureCheckpoint(s, w),
    canCapture: () => canCaptureCheckpoint(s),
    reward: (key, amount) => { rewardOnce(s, key, amount); },
    spawnVehicle(id, modelId, at, heading = 0) {
      const existing = s.vehicles.find(v => v.id === id);
      if (existing) return existing;
      const model = vehicleDefinition(modelId);
      if (!model || !/^rare-[a-z0-9-]{1,35}$/.test(id) || s.safehouse.garage?.id === id) return;
      const car = vehicle(id, model.kind, 'mission', at, heading, modelId);
      // Authored encounters may use public street models or their explicitly reserved equipment.
      // Keep their geometry out of traffic and never remove a retained/occupied car to make room.
      for (const [dx, dz] of [[0, 0], [0, 5], [0, -5], [5, 0], [-5, 0], [0, 10], [0, -10], [10, 0], [-10, 0]]) {
        car.x = at.x + dx; car.z = at.z + dz;
        if (!clearVehiclePlacement(car, s, w)) continue;
        if (s.vehicles.length >= vehiclePopulationLimit(w)) {
          const ambient = s.vehicles.find(v => !isWatercraft(v) && v.role === 'traffic' && v.driver === 'traffic' && distance(v, s.player) > 160);
          if (!ambient) return;
          s.vehicles = s.vehicles.filter(v => v !== ambient);
        }
        car.previous = { x: car.x, z: car.z, heading: car.heading }; s.vehicles.push(car); return car;
      }
    } };
}
export function leaveCurrentActivity(s: GameState, world: WorldDefinition): boolean {
  const w = playableWorld(s,world);
  if (openFileBusy(s)) { interruptOpenFile(s, openFileHooks(s, w), 'abandoned'); return true; }
  if (s.rivals?.operation && s.rivals.operation.phase !== 'marked') { forfeitRivalOperation(s, rivalHooks(s), 'You walked away. Your history with the crew remains.'); return true; }
  if (s.rampage?.active) { abortRampage(s, rampageHooks(s, w), 'You walked away from the contract. No payout. Your heat remains.'); return true; }
  if (s.industrial.active) return leaveIndustrial(s, industrialHooks(s, w));
  if (s.racing.active) { abortStreetRace(s, w, racingHooks(s, w)); return true; }
  return leaveRareActivity(s, w, rareHooks(s, w));
}
/** Safely pauses a long-event chapter where its stage allows it. */
export function pauseCurrentActivity(s: GameState, world: WorldDefinition): boolean {
  const w = playableWorld(s, world);
  return leaveRareActivity(s, w, rareHooks(s, w), 'pause');
}
/** Pause-menu controls for the running long chapter: whether it can pause, and what leaving costs. */
export function longActivityControls(s: GameState, world: WorldDefinition): { pause: string | null; warning: string } | null {
  const w = playableWorld(s, world);
  return longInterruption(s, w, { ...rareHooks(s, w), finish: () => {}, fail: () => {} });
}
function partnerHooks(s: GameState, w: WorldDefinition): PartnerHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => { if (!checkpointTravelReason(s) && s.wanted.phase === 'clear' && s.recoveryTimer <= 0 && s.player.health > 0) captureCheckpoint(s, w); },
  };
}
/** UI commands and contextual interaction share the same authoritative partner controller. */
export function partnerOrder(s: GameState, world: WorldDefinition, action: PartnerAction): { ok: boolean; message: string } {
  const w = playableWorld(s, world);
  return partnerCommand(s, w, action, partnerHooks(s, w));
}
export function switchProtagonist(s: GameState, world: WorldDefinition): boolean {
  if (s.rampage?.active) { emit(s, 'companion', 'protagonist_locked', { text: 'Finish or abandon the Rampage before switching characters.' }); return false; }
  const joint=swapStormDriver(s,regionalHooks(s,playableWorld(s,world)));
  if(joint!==undefined)return joint;
  const reason = protagonistSwitchReason(s);
  if (reason) { emit(s, 'companion', 'protagonist_locked', { text: reason }); return false; }
  const w = playableWorld(s,world);
  if (s.noScript?.active) return switchIncidentPartner(s, w, {
    emit: (type, key, extra) => emit(s, type, key, extra), capture: () => captureCheckpoint(s, w),
  });
  // A nearby partner on foot trades places with the player; otherwise the outing ends safely first.
  const swap = s.partner && s.partner.phase !== 'idle' ? preparePartnerSwap(s) : null;
  if (!swap && s.partner && s.partner.phase !== 'idle') {
    const release = partnerCommand(s, w, 'dismiss', partnerHooks(s, w));
    if (!release.ok) { emit(s, 'companion', 'protagonist_locked', { text: release.message }); return false; }
  }
  const from = activeProtagonist(s), to = from === 'mara' ? 'kian' : 'mara';
  clearStreetScenes(s);
  const companion = s.peds.find(actor => actor.id === 'm03-worker' && actor.mode === 'safe' && actor.health > 0);
  if (to === 'kian' && companion && !s.protagonists.companionRetired) {
    s.checkpoint.peds = actorSnapshots(s);
    s.protagonists.poses.kian = { x: companion.x, z: companion.z, heading: companion.heading, health: companion.health, vehicleId: null };
    s.protagonists.companionRetired = true;
    s.peds = s.peds.filter(actor => actor !== companion);
  }
  // Finish M11's existing temporary handoff before entering permanent free roam.
  if (s.retaliation?.stage === 'done') s.retaliation.handedBack = true;
  s.protagonists.active = from; rememberProtagonist(s);
  const previous = activeVehicle(s);
  if (previous) previous.driver = from;
  const incoming=s.protagonists.poses[to];
  releaseMercerJack(s);
  if(to==='kian'&&(mercerLaneOpen(s)||s.story.stage==='m06_sign')){
    const marker=mercerLaneOpen(s)?mercerHandle(s):PLACES.counterSign;
    if(incoming.vehicleId||distance(incoming,marker)>16){
      const parked=s.vehicles.find(v=>v.id===incoming.vehicleId);if(parked)parked.driver=null;
      Object.assign(incoming,{x:marker.x,z:marker.z-1.2,heading:Math.PI,vehicleId:null});
    }
  }else if(to==='kian'&&s.friday?.stage==='travel'){
    const old=s.vehicles.find(v=>v.id===incoming.vehicleId);if(old)old.driver=null;
    Object.assign(incoming,fridayPhone(s),{vehicleId:null});
  }else if(s.story.stage==='m07_ride'&&relayOwner(s.story)===to&&previous?.id===s.story.ride&&previous){
    // A returning single-driver checkpoint may already have Kit buckled into Mara's car.
    const exit=vehicleExitPositions(previous,1.6).find(p=>clearFootSegment(p,p,w,.5))??s.player;
    const old=s.vehicles.find(v=>v.id===incoming.vehicleId);if(old)old.driver=null;
    Object.assign(s.protagonists.poses[from],{x:exit.x,z:exit.z,vehicleId:null});
    Object.assign(incoming,{x:previous.x,z:previous.z,heading:previous.heading,vehicleId:previous.id});
  }else if(to==='kian'&&s.story.stage==='m07_pick'&&!incoming.vehicleId){
    Object.assign(incoming,{x:PLACES.kit.x+2,z:PLACES.kit.z+1,heading:Math.PI});
  }
  s.protagonists.active = to;
  const pose = s.protagonists.poses[to];
  const car = pose.vehicleId ? s.vehicles.find(v => v.id === pose.vehicleId && v.health > 0) : undefined;
  Object.assign(s.player, pose, { vehicleId: car?.id ?? null, moving: false, sprinting: false, damageCooldown: .5 });
  syncAnimalInjury(s, to);
  if (car) { car.driver = 'player'; Object.assign(s.player, copyPoint(car), { heading: car.heading }); }
  else resolveFoot(s.player, w);
  if(s.story.stage==='m07_pick')peopleHooks(s,w).relayCars();
  s.protagonists.switchedAt = s.time;
  s.rare.offer = s.rare.offers[to];
  s.foot = createFootState(); s.interactHeld = true;
  s.wanted = clearWanted(s.player);
  emit(s, 'companion', 'protagonist_switched', { text: (to === 'mara' ? 'Mara' : 'Kian')+' · '+(s.player.x>COUNTY_EDGE?'Bellwether County':'Vesper Bay'), ref: to });
  // The partner's line follows the switch notice, so it is the one left on screen.
  if (swap) completePartnerSwap(s, w, swap, partnerHooks(s, w));
  captureCheckpoint(s, w);
  return true;
}
function restoreFridayVehicles(s:GameState){
  const f=s.friday!;
  for(const [site,pose] of [[FRIDAY.lift,f.lift],[FRIDAY.van,f.buyer]] as const){
    let car=s.vehicles.find(v=>v.id===site.id);
    if(!car){car=vehicle(site.id,vehicleDefinition(site.model)!.kind,'mission',pose,pose.heading,site.model);s.vehicles.push(car);}
    car.role='mission';car.name=site===FRIDAY.lift?'Roz’s quay lift':'Buyer’s panel van';
    if(site===FRIDAY.lift){car.health=f.lift.health;car.siren=true;}
    if(car.id!==s.player.vehicleId){Object.assign(car,{x:pose.x,z:pose.z,heading:pose.heading});Object.assign(car.previous,{x:pose.x,z:pose.z,heading:pose.heading});}
  }
}
function fridayHooks(s:GameState,w:WorldDefinition):FridayHooks {
  return {save:()=>{captureCheckpoint(s,w);emit(s,'mission','story_checkpoint');},
    say:key=>emit(s,'dialogue',key),note:text=>emit(s,'mission','friday_note',{text}),sound:key=>emit(s,'mission','friday_'+key),
    switchLead:()=>switchProtagonist(s,w),reward:n=>rewardOnce(s,'friday_pay',n),spawn:regionalHooks(s,w).spawn};
}
function mission03Hooks(s: GameState, w: WorldDefinition): Mission03Hooks {
  return { checkpoint: () => captureCheckpoint(s, w), rewardOnce: (id, amount) => rewardOnce(s, id, amount), emit: (type, key, extra) => emit(s, type, key, extra) };
}
function courtesyHooks(s: GameState, w: WorldDefinition): Mission05Hooks {
  return {
    checkpoint: () => captureCheckpoint(s, w), emit: (type, key, extra) => emit(s, type, key, extra),
    placeCar: () => ensureCampaignVehicles(s, w, s.campaign.stage, s.campaign.testGate, 'paged'),
    route: (from, to) => routeTo(from, to, w), pursuit: tier => beginPursuit(s, tier),
    cancelCity: () => { cancelCityContract(s, cityHooks(s, w)); },
  };
}
function peopleHooks(s: GameState, w: WorldDefinition) {
  return {
    checkpoint: () => captureCheckpoint(s,w), reward: (key:string, amount:number) => rewardOnce(s,key,amount),
    emit: (type:GameEvent['type'], key:string, extra?:Partial<GameEvent>) => emit(s,type,key,extra),
    pursuit: () => beginPursuit(s,2),
    handOver: () => exitVehicle(s,w,true),
    relay:()=>switchProtagonist(s,w),
    relayCars:()=>{
      const spawn=regionalHooks(s,w).spawn;
      if(!s.vehicles.some(v=>v.id==='m07-reva-wagon'))spawn('m07-reva-wagon','aster-estate',{x:354,z:-326},Math.PI/2);
      if(!s.vehicles.some(v=>v.id==='m07-house-car'))spawn('m07-house-car','aster-estate',{x:42,z:-4},Math.PI/2);
    },
    placeVehicle: (id:typeof REPO_CAR | typeof SUPPLIER_TRUCK) => {
      const existing=s.vehicles.find(v=>v.id===id);
      if (existing) return existing;
      const stock=id===SUPPLIER_TRUCK, bay=stock?PLACES.truck:PLACES.car;
      const model=vehicleDefinition(stock?'union-refrigerated':'meridian-gt')!;
      for (const offset of [5,-5,12,-12,18,-18,0]) {
        const pos={x:bay.x+offset,z:bay.z+2};
        const car=vehicle(id,model.kind,'mission',pos,Math.PI/2,model.id);
        if (!clearVehiclePlacement(car,s,w)) continue;
        if (s.vehicles.length>=vehiclePopulationLimit(w)) {
          const ambient=s.vehicles.find(v=>!isWatercraft(v) && v.role==='traffic' && v.driver==='traffic' && distance(v,s.player)>85 && v.id!==s.county.parked?.id);
          if(!ambient) return;
          s.vehicles=s.vehicles.filter(v=>v!==ambient);
        }
        if (stock) car.name='Lou’s refrigerated truck'; else car.color=0x743a51;
        s.vehicles.push(car); return car;
      }
    },
  };
}
function countyHooks(s: GameState, w: WorldDefinition, view?: ViewBounds) {
  return {
    view,
    trySpawn(id:string,modelId:string,p:Vec2,heading:number){
      if(s.vehicles.length>=vehiclePopulationLimit(w)-5 || s.safehouse.garage?.id===id)return;
      const model=vehicleDefinition(modelId)!;
      const car=vehicle(id,model.kind,'parked',p,heading,modelId);
      if(!clearVehiclePlacement(car,s,w) || s.crowd.some(ped=>Math.abs(ped.x-p.x)<7 && Math.abs(ped.z-p.z)<7 && pointVehicleContact(ped,.5,car)))return;
      s.vehicles.push(car);return car;
    },
    fits(id:string,modelId:string,p:Vec2,heading:number,boarding=false){
      const existing=s.vehicles.find(v=>v.id===id), model=vehicleDefinition(modelId);
      if(!model || !existing && s.vehicles.length>=vehiclePopulationLimit(w) || s.safehouse.garage?.id===id)return false;
      const car=vehicle(id,model.kind,'parked',p,heading,modelId);
      // The vehicle being placed (an existing coach or a wrecked truck) never blocks itself.
      return clearVehicleWorld(car,w,worldCollisionIndex(w),.15)
        && s.vehicles.every(other=>other===existing||!vehicleContact(car,other,.4))
        && (boarding || s.player.vehicleId!==null || !pointVehicleContact(s.player,.8,car))
        && s.peds.every(ped=>ped.mode==='riding'||!pointVehicleContact(ped,.8,car))
        && !s.crowd.some(ped=>Math.abs(ped.x-p.x)<7 && Math.abs(ped.z-p.z)<7 && pointVehicleContact(ped,.5,car));
    },
    world: w,
    spawn(id:string, modelId:string, p:Vec2, heading:number) {
      const existing=s.vehicles.find(v=>v.id===id);
      if(existing) return existing;
      const model=vehicleDefinition(modelId)!;
      const car=vehicle(id,model.kind,'parked',p,heading,modelId);
      s.vehicles.push(car); return car;
    },
    checkpoint:()=>captureCheckpoint(s,w), reward:(id:string,amount:number)=>rewardOnce(s,id,amount),
    emit:(type:GameEvent['type'],key:string,extra:Partial<GameEvent>)=>emit(s,type,key,extra),
  };
}
function cityHooks(s: GameState, w: WorldDefinition): CityHooks {
  return { reward: (id, amount) => rewardOnce(s, id, amount), emit: (type, key, extra) => emit(s, type, key, extra), roadVehicle: roadContractVehicle(s), capture: () => {
    if (s.city.active?.vehicleId && !s.vehicles.some(v => v.id === s.city.active!.vehicleId && v.health > 0)) return;
    captureCheckpoint(s, w);
  } };
}
function businessHooks(s: GameState, w: WorldDefinition): BusinessHooks {
  return {
    reward: (id, amount) => rewardOnce(s, id, amount),
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => captureCheckpoint(s, w),
    persist: () => {
      // Income is independent of the current story retry point. Do not copy
      // live vehicle condition into an older checkpoint's vehicle snapshot.
      const committed = s.checkpoint.businesses ?? createBusinessState();
      for (const id of Object.keys(committed.records) as BusinessId[]) {
        const live = s.businesses.records[id], record = committed.records[id];
        if (record.owned && record.chapter === live.chapter) {
          record.treasury = live.treasury; record.incomeSeconds = live.incomeSeconds;
        }
      }
      committed.revision = s.businesses.revision;
      s.checkpoint.businesses = committed;
    },
    spawn(id, modelId, at, heading) {
      const existing = s.vehicles.find(car => car.id === id);
      if (existing) return existing;
      const model = vehicleDefinition(modelId);
      if (!model || !/^business-[a-z0-9-]{1,31}$/.test(id) || s.safehouse.garage?.id === id) return;
      const car = vehicle(id, model.kind, 'mission', at, heading, modelId);
      const attached = new Set([s.player.vehicleId, s.city.active?.vehicleId, s.sideJob.carId, s.story.ride,
        s.county.work?.vehicleId, s.county.parked?.id,
        ...s.rare.vehicles.map(snapshot => snapshot.id),
        ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId), ...s.peds.map(ped => ped.vehicleId)]);
      const fleetPrefix = id.match(/^business-(taxi|medical|recovery|courier)-/)?.[0];
      // Dispatch replaces its unattended fleet before consuming another slot.
      // Occupied or borrowed vehicles keep their real positions.
      const retired = fleetPrefix ? s.vehicles.filter(other => other.id.startsWith(fleetPrefix)
        && other.driver === null && !attached.has(other.id)) : [];
      const retained = new Set([...attached, s.checkpoint.vehicle.id, s.businesses.active?.vehicleId, s.businesses.active?.serviceVehicleId]);
      const required = Math.max(0, s.vehicles.length - retired.length + 1 - vehiclePopulationLimit(w));
      const disposable = required ? s.vehicles.filter(other => !retired.includes(other) && !retained.has(other.id)
        && (/^(traffic|city-parked)-\d+$/.test(other.id) || other.id.startsWith('business-'))
        && !builtInVehicleIds.has(other.id) && (other.driver === 'traffic' || other.driver === null)
        && (other.role === 'traffic' || other.role === 'parked') && distance(other, activePosition(s)) > 160)
        .sort((a, b) => distance(b, activePosition(s)) - distance(a, activePosition(s))).slice(0, required) : [];
      if (disposable.length < required) return;
      const removed = [...retired, ...disposable], index = worldCollisionIndex(w);
      // Preflight clearance and capacity; a failed dispatch changes nothing.
      for (const [dx, dz] of [[0, 0], [-6, 0], [6, 0], [0, 6], [0, -6], [-10, 6], [10, 6], [-10, 0], [10, 0]]) {
        car.x = at.x + dx; car.z = at.z + dz;
        if (!clearVehiclePlacement(car, s, w, index, undefined, removed)) continue;
        if (removed.length) s.vehicles = s.vehicles.filter(other => !removed.includes(other));
        car.previous = { x: car.x, z: car.z, heading: car.heading };
        s.vehicles.push(car); return car;
      }
    },
  };
}

/** Menu actions and street work share the same authoritative simulation. */
export function lotteryCommand(s: GameState, world: WorldDefinition, retailerId: string,
  action: 'buy' | 'reveal' | 'claim', value: string): LotteryResult {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before using the lottery terminal.' };
  const access = lotteryServiceReason(s, retailerId);
  if (access) return { ok: false, message: access };
  if (!canCaptureCheckpoint(s)) return { ok: false, message: 'Finish the current job or recovery before using the lottery terminal.' };
  const physicalWorld = countyOpen(s) ? openCountyWorld(world) : world;
  const result = action === 'buy' ? purchaseLottery(s, retailerId, value)
    : action === 'reveal' ? revealLottery(s, Number(value))
    : action === 'claim' ? claimLottery(s, Number(value), { spawn: request => {
      const shop = lotteryRetailer(retailerId)!;
      const model = vehicleDefinition(request.modelId);
      if (!model) return undefined;
      // Keep the delivery within the retailer's clear apron. Do not remove a
      // population slot until a physically clear handover has been found.
      for (const [dx, dz] of [[0, 0], [0, -6], [-5, 0], [-5, -6]]) {
        const position = { x: shop.handover.x + dx, z: shop.handover.z + dz };
        const candidate = vehicle(request.id, model.kind, 'parked', position, request.heading, model.id);
        if (!clearVehiclePlacement(candidate, s, physicalWorld) || s.crowd.some(ped => pointVehicleContact(ped, .6, candidate))) continue;
        let retired: VehicleState | undefined, index = -1;
        if (s.vehicles.length >= vehiclePopulationLimit(physicalWorld)) {
          index = s.vehicles.findIndex(car => /^(traffic-|city-parked-)/.test(car.id)
            && !s.lottery.ownedCars.includes(car.id) && car.id !== s.player.vehicleId && car.id !== s.checkpoint.vehicle.id
            && !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id)
            && !unclaimedStreetService(s, car)
            && (car.driver === null || car.driver === 'traffic') && distance(car, s.player) > 100);
          if (index < 0) return undefined;
          retired = s.vehicles.splice(index, 1)[0];
        }
        const delivered = spawnReservedVehicle(s, physicalWorld, { ...request, position });
        if (delivered) return delivered;
        if (retired) s.vehicles.splice(index, 0, retired);
      }
      return undefined;
    } }) : { ok: false, message: 'Choose a valid lottery action.' };
  if (result.ok) captureCheckpoint(s, physicalWorld);
  return result;
}

/** Menu actions and street work share the same authoritative simulation. */
export function restaurantCommand(s: GameState, world: WorldDefinition, venueId: string, foodId: string): { ok: boolean; message: string } {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before ordering food.' };
  return purchaseRestaurantFood(s, venueId, foodId, venueHooks(s, world));
}

/** The Back Room table: the paused panel and the table controls both commit through the simulation's hooks. */
export function poolCommand(s: GameState, world: WorldDefinition, command: PoolCommand): { ok: boolean; message: string } {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before using the pool table.' };
  const hooks = venueHooks(s, world), result = (reason: string | null) => ({ ok: !reason, message: reason ?? '' });
  switch (command.kind) {
    case 'start': return startPool(s, command.opponent, command.stake, hooks);
    case 'rematch': return poolRematch(s, hooks, !!command.offer);
    case 'place': return result(poolPlace(s, command.side, command.x, command.y));
    case 'shoot': return result(poolShoot(s, command.side, command.stroke, command.called, command.intent));
    case 'concede': return result(poolConcede(s, hooks));
    case 'leave': return result(poolLeave(s, hooks));
  }
}

/** Menu actions and street work share the same authoritative simulation. */
export function businessCommand(s: GameState, world: WorldDefinition, id: BusinessId, action: BusinessAction): boolean {
  if (s.noScript?.active || s.venue || !canCaptureCheckpoint(s)) {
    emit(s, 'mission', 'business_blocked', { text: 'Return to the street and resolve the current recovery before changing company work.', ref: id });
    return false;
  }
  const w=playableWorld(s,world);
  const changed = performBusinessAction(s, w, businessHooks(s, w), id, action);
  if (changed && ['start', 'repeat', 'retry'].includes(action)) clearStreetScenes(s);
  return changed;
}

/** A counter receipt commits money, both inventories and the recovery point together. */
export function weaponStoreCommand(s: GameState, world: WorldDefinition, id: string, productId: string, action: StoreAction): ReturnType<typeof purchaseWeaponStore> {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before using a store counter.' };
  if (s.venue) return { ok: false, message: 'Return to the street before visiting the weapon counter.' };
  if (!canCaptureCheckpoint(s)) return { ok: false, message: 'Finish the current job or recovery before making a purchase.' };
  const physicalWorld=playableWorld(s,world);
  const branch = nearbyWeaponStore(s, physicalWorld);
  if (!branch || branch.id !== id) return { ok: false, message: 'Visit the store counter on foot to trade.' };
  const result = purchaseWeaponStore(s, id, productId, action);
  if (result.ok) captureCheckpoint(s, physicalWorld);
  return result;
}
/** Outfit ownership, the worn look and cash commit to the same recovery point. */
export function clothingStoreCommand(s: GameState, world: WorldDefinition, storeId: string, outfitId: string, action: ClothingAction): ReturnType<typeof purchaseClothing> {
  if (s.venue) return { ok: false, message: 'Return to the street before visiting the fitting room.' };
  if (!canCaptureCheckpoint(s)) return { ok: false, message: 'Finish the current job or recovery before changing clothes.' };
  const physicalWorld = countyOpen(s) ? openCountyWorld(world) : world;
  const store = nearbyClothingStore(s, physicalWorld);
  if (!store || store.id !== storeId) return { ok: false, message: 'Visit the clothing store on foot to use the fitting room.' };
  const result = purchaseClothing(s, storeId, outfitId, action);
  if (result.ok) captureCheckpoint(s, physicalWorld);
  return result;
}
/** Ambient receipts commit their own money and memory without moving a story retry point. */
/** Crime scenes and world incidents leave together whenever the street must be quiet. */
function clearStreetScenes(s: GameState): void { clearCityCrime(s); clearWorldIncidents(s); clearCivicServices(s); }
function worldIncidentHooks(s: GameState, w: WorldDefinition): WorldIncidentHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => {
      if (s.worldIncidents) s.checkpoint.worldIncidents = snapshotWorldIncidents(s.worldIncidents);
      s.checkpoint.crime = snapshotCrime(s.crime); s.checkpoint.cash = s.player.cash;
    },
    spawnVehicle: request => spawnReservedVehicle(s, w, request),
    report: (tier, at, delayed, suspect) => {
      const observed = suspect ?? snapshotSuspect(s);
      // Service witnesses add evidence to the existing search. They cannot
      // erase an identification or promote a radio report to a patrol sighting.
      dispatchIncident(s, { kind: 'violence', tier, at: copyPoint(suspect?.at ?? at),
        observedAt: observed.observedAt, armed: false, suspect: observed }, true,
      'A street incident was reported. Patrols are responding to the recorded sighting.');
      if (!delayed && (s.wanted.dispatchIn ?? 0) > 0) {
        s.wanted.dispatchIn = 0; s.wanted.dispatchTotal = 0;
        s.wanted.nextDispatchAt = Math.min(s.wanted.nextDispatchAt ?? s.time, s.time);
      }
    },
  };
}
function crimeHooks(s: GameState) {
  return {
    emit: (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => emit(s, type, key, extra),
    reportCrime: (tier: number, at: Vec2) => reportRivalCrime(s, tier, at),
    damageVehicle: (car: VehicleState, damage: number, dx: number, dz: number, instigatorId: string, hit: Vec2) =>
      damageVehicleByWeapon(s, car, damage, dx, dz, 'firearm', hit, instigatorId),
    capture: () => {
      s.checkpoint.crime = snapshotCrime(s.crime);
      s.checkpoint.cash = s.player.cash;
    },
  };
}

/** Rival outcomes and their cash commit together without moving a story retry point. */
function rivalHooks(s: GameState): RivalHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => {
      s.checkpoint.crime = snapshotCrime(s.crime);
      s.checkpoint.cash = s.player.cash;
    },
    reportCrime: (tier, at) => reportRivalCrime(s, tier, at),
  };
}

/** Case outcomes and the crew cost are one durable transaction; a case never
 * moves a story retry point or pays for clearing a live police search. */
function openFileHooks(s: GameState, world?: WorldDefinition): OpenFileHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => { if (s.checkpoint) s.checkpoint.crime = snapshotCrime(s.crime); },
    reportCrime: (tier, at, suspect) => dispatchIncident(s, {
      kind: 'robbery', tier, at: copyPoint(at), observedAt: suspect?.observedAt ?? s.time,
      armed: false, suspect: suspect ?? snapshotSuspect(s),
    }, true, 'An open-file report reached dispatch. Patrols are responding to the recorded sighting.', false),
    spawn: (id, modelId, at, heading) => world ? spawnJobVehicle(s, world, id, modelId, at, heading) : undefined,
  };
}

/** The dossier uses exactly the same reach, activity and evidence rules as USE. */
export function openFileOrder(s: GameState, world: WorldDefinition, action: OpenFileAction,
  gangId?: string): { ok: boolean; message: string } {
  const physical = playableWorld(s, world);
  if (action === 'inform' && (!canCaptureCheckpoint(s) || retainGetawayCheckpoint(s)))
    return { ok: false, message: 'Finish the current encounter before making a deal.' };
  const reason = openFileActionReason(s, physical, action, gangId);
  if (reason) return { ok: false, message: reason };
  const ok = performOpenFileAction(s, physical, openFileHooks(s, physical), action, gangId);
  return { ok, message: ok ? '' : 'The case changed. Review the file before choosing again.' };
}

/** The collection alarm captures the thief on foot, never a later getaway car. */
function reportRivalCrime(s: GameState, tier: number, at: Vec2): void {
  dispatchIncident(s, { kind: 'violence', tier, at: copyPoint(at), observedAt: s.time,
    armed: false, suspect: snapshotSuspect(s) }, true, 'Collection alarm reported. A patrol is responding.');
}

/** Paused dossier choices pass the same physical checks as street interaction. */
export function rivalOrder(s: GameState, world: WorldDefinition, gangId: string, action: RivalAction): { ok: boolean; message: string } {
  if (s.noScript?.active) return { ok: false, message: 'Leave the confrontation before starting or changing crew work.' };
  if ((action === 'sell' || action === 'expose') && (!canCaptureCheckpoint(s) || retainGetawayCheckpoint(s)))
    return { ok: false, message: 'Finish the current encounter before handing over the ledger.' };
  const physical = playableWorld(s, world), reason = rivalActionReason(s, physical, gangId, action);
  if (reason) return { ok: false, message: reason };
  const ok = performRivalAction(s, physical, rivalHooks(s), gangId, action);
  return { ok, message: ok ? '' : 'The crew operation changed. Review the dossier and try again.' };
}
function setStage(s: GameState, stage: MissionStage) { s.mission.stage = stage; s.mission.stageTime = 0; }
function ensureCampaignVehicles(s: GameState, w: WorldDefinition, stage = s.campaign.stage, testGate = s.campaign.testGate, courtesy = s.campaign.courtesy): boolean {
  const requiredIds: string[] = testGate >= 0 ? [TEST_CAR] : [];
  if (courtesy === 'paged') requiredIds.push(MARR_CAR);
  if (stage !== 'm01_offer') requiredIds.push('m01-recovery');
  if (!['m01_offer', 'm01_collect', 'm01_return', 'm02_offer'].includes(stage)) {
    requiredIds.push('m02-freight');
    if (!s.campaign.m02Complete) requiredIds.push('m02-rival', 'm02-partner');
  }
  const missing = requiredIds.filter(id => !s.vehicles.some(car => car.id === id));
  const requiredSlots = Math.max(0, s.vehicles.length + missing.length - vehiclePopulationLimit(w));
  const protectedIds = new Set([...s.lottery.ownedCars, s.story.ride, s.regional?.ride, ...Object.values(s.protagonists.poses).map(p=>p.vehicleId), s.county.work?.vehicleId, s.county.parked?.id, s.player.vehicleId, s.checkpoint?.vehicle.id, s.sideJob.carId, s.city.active?.vehicleId, s.businesses.active?.vehicleId, s.businesses.active?.serviceVehicleId,
    ...s.peds.map(ped => ped.vehicleId)]);
  // Only generated ambient cars can yield their slots. Authored/reserved units,
  // story cars and attached transports remain intact, even with a parked role.
  const disposable = requiredSlots ? s.vehicles.filter(car => /^(traffic|city-parked)-\d+$/.test(car.id)
    && !builtInVehicleIds.has(car.id) && !protectedIds.has(car.id)
    && (car.role === 'traffic' || car.role === 'parked') && (car.driver === null || car.driver === 'traffic')
    && distance(car, activePosition(s)) > 70)
    .sort((a, b) => distance(b, activePosition(s)) - distance(a, activePosition(s))).slice(0, requiredSlots) : [];
  // Preflight the whole encounter before removing anything or creating its
  // first vehicle; M02 needs its freight, rival and partner as one allocation.
  if (disposable.length < requiredSlots) return false;
  if (disposable.length) s.vehicles = s.vehicles.filter(car => !disposable.includes(car));
  const ensure = (id: string, kind: VehicleKind, point: Vec2, name: string, heading: number, health = 100, color = VEHICLE_SPECS[kind].color, modelId?: string) => {
    let car = s.vehicles.find(v => v.id === id);
    if (!car) { car = vehicle(id, kind, 'mission', point, heading, modelId); car.name = name; car.health = health; car.color = color; s.vehicles.push(car); }
    return car;
  };
  if (testGate >= 0) ensure(TEST_CAR, 'coupe', APRON, 'Bell Vandal GT', -Math.PI / 2, 100, 0x387eac, 'vandal-gt');
  if (courtesy === 'paged') {
    // Marr's sedan idles with him in it: occupied, never enterable, never wrecked.
    const marr = ensure(MARR_CAR, 'patrol', M05_SITE.car, 'Unmarked sedan', M05_SITE.carHeading, 100, vehicleDefinition(MARR_MODEL)!.spec.color, MARR_MODEL);
    marr.driver = 'police'; marr.siren = false;
  }
  if (stage !== 'm01_offer') ensure('m01-recovery', 'compact', CAMPAIGN_LOCATIONS.dockPickup, 'Tess’s customer car', -Math.PI / 2, 62, 0xcfb369, 'tess-hatch');
  if (!['m01_offer', 'm01_collect', 'm01_return', 'm02_offer'].includes(stage)) {
    ensure('m02-freight', 'van', CAMPAIGN_LOCATIONS.freightPickup, 'Breakwater freight van', Math.PI / 2, 100, 0x557b78, 'breakwater-freight');
    if (!s.campaign.m02Complete) {
      const rival = ensure('m02-rival', 'coupe', CAMPAIGN_LOCATIONS.rivalStart, 'Rival courier', Math.PI, 100, 0x943d3a, 'rival-courier');
      rival.route = CAMPAIGN_RIVAL_ROUTE.map(copyPoint);
      if (s.campaign.pressureTriggered && !s.campaign.partnerRescued && rival.driver !== 'player') rival.driver = 'rival';
      ensure('m02-partner', 'van', CAMPAIGN_LOCATIONS.partner, 'Lou’s disabled van', Math.PI, 0, 0xb98d4f, 'lou-panel');
    }
  }
  return true;
}
function refreshCampaignCondition(s: GameState) {
  if (!['m01_collect', 'm01_return'].includes(s.campaign.stage) || !s.campaign.carefulDelivery) return;
  const car = s.vehicles.find(v => v.id === 'm01-recovery');
  if (car && car.health < s.campaign.m01StartHealth - 5) {
    s.campaign.carefulDelivery = false;
    emit(s, 'mission', 'm01_bonus_lost', { text: 'The condition bonus is gone. Tess’s base payment is still safe.' });
  }
}
type CampaignAction = 'test_accept' | 'test_relay' | 'test_finish' | 'test_setup' | 'test_trial' | 'm01_accept' | 'm01_finish' | 'm02_accept' | 'm02_help' | 'm02_finish' | 'm05_talk' | 'm05_denny' | 'workshop' | 'blocked';
function campaignInteraction(s: GameState, w: WorldDefinition): { action: CampaignAction; prompt: string } | null {
  if (!s.mission.completed || farmWorking(s)) return null;
  const c = s.campaign, car = activeVehicle(s), p = activePosition(s), contract = currentCampaignVehicle(s);
  if (contract && contract.health <= 0) return { action: 'blocked', prompt: 'Contract recovery in progress' };
  if (car && car.speed >= 3.5) return null;
  let action: CampaignAction | null = null, prompt = '';
  if (c.stage === 'm01_offer' && !car && near(p, CAMPAIGN_CONTACTS.tess, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.tess, w, .12)) { action = 'm01_accept'; prompt = 'Accept Tess’s recovery job'; }
  if (c.stage === 'm01_return' && car?.id === 'm01-recovery' && near(p, w.locations.yard, 10)) { action = 'm01_finish'; prompt = 'Hand over Tess’s customer car'; }
  if (c.stage === 'm02_offer' && !car && near(p, CAMPAIGN_CONTACTS.vince, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.vince, w, .12)) { action = 'm02_accept'; prompt = 'Meet Vince · accept the freight'; }
  if ((c.stage === 'm02_choice' || c.stage === 'm02_assist') && car?.id === 'm02-freight' && near(p, CAMPAIGN_LOCATIONS.partner, 10)) { action = 'm02_help'; prompt = 'Leave bonus cargo · give Lou a ride'; }
  if ((c.stage === 'm02_choice' || c.stage === 'm02_deliver') && car?.id === 'm02-freight'
    && near(p, c.stage === 'm02_choice' ? CAMPAIGN_LOCATIONS.cargoDropoff : campaignDestination(s), 10)) {
    action = 'm02_finish'; prompt = c.partnerRescued ? 'Drop off Lou and the freight' : 'Deliver freight · keep the cargo bonus';
  }
  if (c.m03Complete) {
    if (c.testGate === -1 && !car && near(p, CAMPAIGN_CONTACTS.tess, 3.2) && clearFootSegment(p, CAMPAIGN_CONTACTS.tess, w, .12)) { action = 'test_accept'; prompt = 'Talk to Tess · Siren Test'; }
    if (car?.id === TEST_CAR) {
      if (c.testGate === PUMP_STOP && near(p, RELAY, 4.5)) { action = 'test_relay'; prompt = 'Let Tess replace the pump relay'; }
      if (c.testGate === SHOP_RETURN && near(p, APRON, 8)) { action = 'test_finish'; prompt = 'Park at Bell Auto'; }
      if (c.testGate === TEST_DONE && near(p, APRON, 8)) { action = 'test_setup'; prompt = c.testSport ? 'Fit road setup' : 'Fit sport setup'; }
      if (!storyBusy(s) && c.testGate === TEST_DONE && near(p, CIRCUIT[0], 7)) { action = 'test_trial'; prompt = 'Start a timed lap · best ' + c.testBest.toFixed(1) + ' s'; }
    }
  }
  const courtesy = courtesyInteraction(s, w);
  if (courtesy) ({ action, prompt } = courtesy);
  if (!action && c.workshopUnlocked && car && vehicleNeedsRepair(car) && near(p, CAMPAIGN_LOCATIONS.workshop, 10)) {
    action = 'workshop'; prompt = `Tess’s repair · $${Math.min(35, s.player.cash)}`;
  }
  if (!action) return null;
  if (s.sideJob.active) return { action: 'blocked', prompt: sideJobIsFreight(s) ? 'Finish the current freight job first' : 'Finish the current repo first' };
  if (s.wanted.phase !== 'clear') return { action: 'blocked', prompt: 'Lose the tail before meeting' };
  return { action, prompt };
}
function performCampaignInteraction(s: GameState, w: WorldDefinition): boolean {
  const interaction = campaignInteraction(s, w); if (!interaction) return false;
  const c = s.campaign, car = activeVehicle(s);
  if (interaction.action === 'blocked') { emit(s, 'vehicle', 'campaign_blocked', { text: interaction.prompt }); return true; }
  const nextStage = interaction.action === 'm01_accept' ? 'm01_collect' : interaction.action === 'm02_accept' ? 'm02_collect' : undefined;
  // Every accepted job preflights its whole vehicle allocation before any change.
  if ((nextStage || interaction.action === 'test_accept')
    && !ensureCampaignVehicles(s, w, nextStage ?? c.stage, interaction.action === 'test_accept' ? 0 : c.testGate)) {
    emit(s, 'vehicle', 'campaign_capacity_blocked', { text: 'No room for this job’s vehicles yet. Try again after traffic clears.' }); return true;
  }
  if (car) { car.vx = 0; car.vz = 0; car.speed = 0; }
  switch (interaction.action) {
    case 'test_accept':
      c.testGate = 0; captureCheckpoint(s,w); emit(s,'mission','m04_started'); break;
    case 'test_relay':
      c.testGate = SHOP_RETURN; captureCheckpoint(s,w); emit(s,'mission','m04_relay'); break;
    case 'test_finish':
      c.testGate = TEST_DONE; c.testBest = c.testTime; s.stats.completedJobs++; captureCheckpoint(s,w); emit(s,'mission','m04_completed'); break;
    case 'test_setup':
      c.testSport = !c.testSport; captureCheckpoint(s,w); emit(s,'mission','m04_setup',{text:c.testSport?'Sport setup fitted':'Road setup fitted'}); break;
    case 'test_trial':
      c.testGate = 1; c.testTime = 0; captureCheckpoint(s,w); emit(s,'mission','m04_split',{text:'Flying lap started'}); break;
    case 'm01_accept':
      c.stage = 'm01_collect'; captureCheckpoint(s, w); emit(s, 'mission', 'm01_started'); break;
    case 'm01_finish': {
      refreshCampaignCondition(s);
      const amount = CAMPAIGN_MISSIONS.M01.baseReward + (c.carefulDelivery ? CAMPAIGN_MISSIONS.M01.bonus : 0);
      rewardOnce(s, 'm01_pay', CAMPAIGN_MISSIONS.M01.baseReward);
      if (c.carefulDelivery) rewardOnce(s, 'm01_bonus', CAMPAIGN_MISSIONS.M01.bonus);
      c.m01Complete = true; c.workshopUnlocked = true; c.lastPayout = amount; c.stage = 'm02_offer'; s.stats.completedJobs++;
      captureCheckpoint(s, w); emit(s, 'mission', 'm01_stranger'); emit(s, 'mission', 'm01_completed', { value: amount }); break;
    }
    case 'm02_accept':
      c.stage = 'm02_collect'; captureCheckpoint(s, w); emit(s, 'mission', 'm02_started'); break;
    case 'm02_help':
      if (c.stage === 'm02_choice') { c.m02Choice = 'partner'; emit(s, 'mission', 'm02_choice_partner'); }
      c.partnerRescued = true; c.stage = 'm02_deliver';
      captureCheckpoint(s, w); emit(s, 'mission', 'm02_partner_rescued'); break;
    case 'm02_finish': {
      if (c.stage === 'm02_choice') { c.m02Choice = 'cargo'; emit(s, 'mission', 'm02_choice_cargo'); }
      const cargo = c.m02Choice === 'cargo';
      const amount = CAMPAIGN_MISSIONS.M02.baseReward + (cargo ? CAMPAIGN_MISSIONS.M02.bonus : 0);
      rewardOnce(s, 'm02_pay', CAMPAIGN_MISSIONS.M02.baseReward);
      if (cargo) rewardOnce(s, 'm02_cargo_bonus', CAMPAIGN_MISSIONS.M02.bonus);
      c.m02Complete = true; c.freightUnlocked = true; c.lastPayout = amount; c.stage = 'm03_offer';
      c.breakwaterTrust = cargo ? CAMPAIGN_MISSIONS.M02.cargoTrust : CAMPAIGN_MISSIONS.M02.partnerTrust;
      s.stats.completedJobs++; ensureSideVehicle(s, w); captureCheckpoint(s, w);
      emit(s, 'mission', cargo ? 'm02_completed_cargo' : 'm02_completed_help'); emit(s, 'mission', 'm02_completed', { value: amount }); break;
    }
    case 'm05_talk': case 'm05_denny':
      performCourtesy(s, interaction.action, courtesyHooks(s, w)); break;
    case 'workshop': {
      recordCityVehicleDamage(s); recordBusinessVehicleDamage(s);
      const cost = Math.min(35, s.player.cash); s.player.cash -= cost; car!.health = 100; repairVehicleDamage(car!); s.player.health = 100; clearAnimalInjury(s);
      captureCheckpoint(s, w); emit(s, 'repair', 'workshop_repaired', { value: cost }); break;
    }
  }
  return true;
}
function updateCampaign(s: GameState, dt: number, w: WorldDefinition) {
  if (!s.mission.completed) return;
  const c = s.campaign, test = s.vehicles.find(v => v.id === TEST_CAR);
  if (test && c.testGate >= 0 && c.testGate < TEST_DONE && test.health <= 0 && !awaitingVehicleBlast(test) && s.recoveryTimer === 0) {
    s.recoveryTimer = 2; s.recoveryReason = 'contract_wrecked'; emit(s,'recovery','campaign_vehicle_wrecked',{text:'Test coupe disabled. Returning to the last driving checkpoint.'}); return;
  }
  if (c.testGate > 0 && c.testGate < PUMP_STOP) c.testTime += dt;
  if (test && s.player.vehicleId === TEST_CAR && c.testGate >= 0 && c.testGate < PUMP_STOP && near(test,CIRCUIT[c.testGate],6)) {
    c.testGate++;
    if (c.testGate === PUMP_STOP && c.testBest > 0) {
      c.testBest = Math.min(c.testBest,c.testTime); c.testGate = TEST_DONE;
      emit(s,'mission','m04_split',{text:'Lap '+c.testTime.toFixed(1)+' s · best '+c.testBest.toFixed(1)+' s'});
    } else if (c.testGate === PUMP_STOP) emit(s,'mission','m04_siren');
    else if (c.testGate === 1) emit(s,'mission','m04_line');
    else emit(s,'mission','m04_split',{text:'Gate '+(c.testGate-1)+' · '+c.testTime.toFixed(1)+' s'});
    captureCheckpoint(s,w);
  }
  refreshCampaignCondition(s);
  const car = currentCampaignVehicle(s);
  if (car && car.health <= 0 && !awaitingVehicleBlast(car) && s.recoveryTimer === 0) {
    s.recoveryTimer = 2; s.recoveryReason = 'contract_wrecked';
    emit(s, 'recovery', 'campaign_vehicle_wrecked', { text: 'The contract vehicle is disabled. Retrying from the last safe job checkpoint.' }); return;
  }
  if (s.campaign.stage === 'm02_drive' && car?.id === s.player.vehicleId) {
    s.campaign.distance += car.speed * dt;
    if (s.campaign.distance >= 85 || near(car, CAMPAIGN_LOCATIONS.cargoDropoff, 45)) {
      s.campaign.pressureTriggered = true; s.campaign.stage = 'm02_choice';
      const rival = s.vehicles.find(v => v.id === 'm02-rival'); if (rival && rival.health > 0 && rival.driver !== 'player') rival.driver = 'rival';
      captureCheckpoint(s, w); emit(s, 'mission', 'm02_pressure');
    }
  }
}
export function hasLineOfSight(a: Vec2, b: Vec2, w: WorldDefinition): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const box of w.obstacles) {
    if (box.height < 1.6) continue;
    let lo = 0, hi = 1, hit = true;
    const axes: [number, number, number, number][] = [[a.x, dx, box.x - box.width / 2, box.x + box.width / 2], [a.z, dz, box.z - box.depth / 2, box.z + box.depth / 2]];
    for (const [p, d, min, max] of axes) {
      if (Math.abs(d) < 1e-8) { if (p < min || p > max) hit = false; }
      else { const t1 = (min - p) / d, t2 = (max - p) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
    }
    if (hit && lo < hi && hi > 0.005 && lo < 0.995) return false;
  }
  return true;
}
function circleBox(p: Vec2, radius: number, box: Collider): { nx: number; nz: number; depth: number } | null {
  const minX = box.x - box.width / 2, maxX = box.x + box.width / 2, minZ = box.z - box.depth / 2, maxZ = box.z + box.depth / 2;
  const dx = p.x - clamp(p.x, minX, maxX), dz = p.z - clamp(p.z, minZ, maxZ), length = Math.hypot(dx, dz);
  if (length >= radius) return null;
  if (length > 0.00001) return { nx: dx / length, nz: dz / length, depth: radius - length };
  const sides = [{ nx: -1, nz: 0, depth: p.x - minX + radius }, { nx: 1, nz: 0, depth: maxX - p.x + radius }, { nx: 0, nz: -1, depth: p.z - minZ + radius }, { nx: 0, nz: 1, depth: maxZ - p.z + radius }];
  return sides.reduce((best, side) => side.depth < best.depth ? side : best);
}
function blocked(p: Vec2, r: number, w: WorldDefinition, index = worldCollisionIndex(w)) {
  const b = w.bounds;
  return p.x < b.minX + r || p.x > b.maxX - r || p.z < b.minZ + r || p.z > b.maxZ - r || index.query(p.x - r, p.z - r, p.x + r, p.z + r).some(box => circleBox(p, r, box) !== null);
}
function insideVehicleBounds(bounds: ViewBounds, world: ViewBounds): boolean {
  return bounds.minX >= world.minX - 1e-7 && bounds.maxX <= world.maxX + 1e-7
    && bounds.minZ >= world.minZ - 1e-7 && bounds.maxZ <= world.maxZ + 1e-7;
}
function clearVehicleWorld(car: VehiclePose, w: WorldDefinition, index: WorldCollisionIndex, padding = 0): boolean {
  const bounds = vehicleBounds(car, padding);
  return insideVehicleBounds(bounds, w.bounds)
    && !index.query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ).some(box => (vehicleObstacleContact(car, box, padding)?.depth ?? 0) > 1e-7);
}
function clearVehiclePlacement(car: VehicleState, s: GameState, w: WorldDefinition, index = worldCollisionIndex(w), replaced?: VehicleState, removed: readonly VehicleState[] = []): boolean {
  return clearVehicleWorld(car, w, index, .15)
    && s.vehicles.every(other => other === car || other === replaced || removed.includes(other) || !vehicleContact(car, other, .4))
    && (s.player.vehicleId !== null || !pointVehicleContact(s.player, .8, car))
    && s.peds.every(ped => ped.mode === 'riding' || !pointVehicleContact(ped, .8, car));
}

export interface ReservedVehicleRequest {
  id: string;
  modelId: string;
  context: Exclude<VehicleSpawnContext, { source: 'traffic' | 'parked' }>;
  position: Vec2;
  heading?: number;
}
const builtInVehicleIds = new Set(['starter', 'crown', 'parked-coupe', 'parked-van', 'm01-recovery', 'm02-freight', 'm02-rival', 'm02-partner', TEST_CAR, MARR_CAR]);
/** Authored callers explicitly place a reserved unit. A rejected request changes nothing.
 * These vehicles wait for mission/event logic; this API never starts a pursuit or
 * invents an emergency. Routine dispatch uses the police response selector below. */
export function spawnReservedVehicle(s: GameState, w: WorldDefinition, request: ReservedVehicleRequest): VehicleState | undefined {
  if (!request || typeof request !== 'object') return undefined;
  const { id, modelId, context, position } = request, heading = request.heading ?? 0;
  if (typeof id !== 'string' || typeof modelId !== 'string' || !context || !position
    || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(id) || s.vehicles.some(car => car.id === id) || s.safehouse.garage?.id === id
    || builtInVehicleIds.has(id) || isCountyFleetCar(id) || /^(traffic-|city-parked-|patrol-|side-)/.test(id)
    || !['mission', 'event', 'emergency'].includes(context.source)
    || ![position.x, position.z, heading].every(Number.isFinite)
    || s.vehicles.length >= vehiclePopulationLimit(w) || !canSpawnVehicle(modelId, context)) return undefined;
  const model = vehicleDefinition(modelId); if (!model) return undefined;
  const car = vehicle(id, model.kind, 'mission', position, Math.atan2(Math.sin(heading), Math.cos(heading)), model.id);
  if (!clearVehiclePlacement(car, s, w)) return undefined;
  car.siren = context.source === 'emergency'; s.vehicles.push(car); return car;
}
function emergencyHooks(s: GameState, w: WorldDefinition): EmergencyHooks {
  return {
    spawn: request => {
      const car = spawnReservedVehicle(s, w, { id: request.id, modelId: request.modelId,
        position: request.position, heading: request.heading,
        context: { source: 'emergency', service: request.service, tier: 1 } });
      if (car) { car.role = 'emergency'; car.driver = 'emergency'; car.beacons = true; }
      return car;
    },
    emit: (type, key, extra) => emit(s, type, key, extra),
  };
}
function resolveFoot(p: Vec2, w: WorldDefinition, index = worldCollisionIndex(w)) {
  const b = w.bounds, r = FOOT_RADIUS;
  p.x = clamp(p.x, b.minX + r, b.maxX - r);
  p.z = clamp(p.z, b.minZ + r, b.maxZ - r);
  for (let pass = 0; pass < 2; pass++) {
    let corrected = false;
    for (const box of index.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      const hit = circleBox(p, r, box);
      if (!hit || hit.depth <= 1e-7) continue;
      p.x += hit.nx * hit.depth; p.z += hit.nz * hit.depth;
      corrected = true;
    }
    if (!corrected) break;
  }
}

/** Preserve shoulder contact after pedestrians react, even while injury is on cooldown. */
function resolvePlayerContacts(s: GameState, from: Vec2, w: WorldDefinition, index: WorldCollisionIndex) {
  const p = s.player, reach = maxVehicleRadius + FOOT_RADIUS + 1;
  const cars = s.vehicles.filter(car => Math.abs(p.x - car.x) < reach && Math.abs(p.z - car.z) < reach);
  const bodies = PedestrianFlow.current(s)?.around(p) ?? [];
  for (let pass = 0; pass < 4; pass++) {
    const x = p.x, z = p.z;
    for (const {person} of bodies) {
      if (person.health <= 0 || person.mode === 'downed' || person.mode === 'riding' || person.mode === 'safe'
        || person.id === s.noScript?.active?.hostage?.actorId) continue;
      const dx = p.x - person.x, dz = p.z - person.z, gap = Math.hypot(dx, dz);
      if (gap >= 1) continue;
      const nx = gap > .0001 ? dx : from.x - person.x, nz = gap > .0001 ? dz : from.z - person.z;
      const normal = Math.hypot(nx, nz);
      p.x += (normal ? nx / normal : Math.cos(person.heading)) * (1 - gap);
      p.z += (normal ? nz / normal : Math.sin(person.heading)) * (1 - gap);
    }
    for (const car of cars) {
      const hit = pointVehicleContact(p, FOOT_RADIUS, car);
      if (hit && hit.depth > 1e-7) { p.x += hit.nx * hit.depth; p.z += hit.nz * hit.depth; }
    }
    if(s.friday)fridayFootContact(s,FOOT_RADIUS);
    if(mercerLaneOpen(s))meetMercerPalletOnFoot(s,FOOT_RADIUS);
    resolveFoot(p, w, index);
    if (Math.abs(p.x - x) + Math.abs(p.z - z) < 1e-6) break;
  }
  // A vehicle can pin the player against a wall. Keep a clear approach-side pose when one exists.
  if (cars.some(car => (pointVehicleContact(p, FOOT_RADIUS, car)?.depth ?? 0) > .001)
      && !blocked(from, FOOT_RADIUS, w, index) && cars.every(car => !pointVehicleContact(from, FOOT_RADIUS, car))) {
    p.x = from.x; p.z = from.z;
  }
}

function vehicleComponentEvents(s: GameState, car: VehicleState, changes: readonly VehicleDamageTransition[]): void {
  if (!changes.length) return;
  const layout = vehicleWheelLayout(car), c = Math.cos(car.heading), n = Math.sin(car.heading);
  for (const change of changes) {
    const index = layout.findIndex(wheel => wheel.id === change.wheelId), wheel = layout[index];
    if (!wheel) continue;
    const name = change.wheelId.replaceAll('-', ' ');
    const text = change.kind === 'blowout' ? `${name} tire blew out. Ease off and countersteer.`
      : change.kind === 'shred' ? `${name} tire lost its rubber. The rim is grinding on the road.`
      : change.kind === 'flat' ? `${name} tire is flat. Stop for repairs.`
      : `${name} tire is losing pressure.`;
    emit(s, 'vehicle', `vehicle_tire_${change.kind}`, { ref: car.id, value: index,
      x: car.x + c * wheel.x - n * wheel.z, z: car.z + n * wheel.x + c * wheel.z,
      ...(car.id === s.player.vehicleId ? { text: text[0].toUpperCase() + text.slice(1) } : {}) });
  }
}

/** A cordon spends an ordinary response slot and uses the same car/crew geometry. */
function containmentHooks(s: GameState, w: WorldDefinition): PoliceContainmentHooks {
  const candidate = (request: ContainmentVehicleRequest, relief?: VehicleState): VehicleState | undefined => {
    const model = vehicleDefinition(request.modelId);
    if (relief && (!s.vehicles.includes(relief) || relief.role !== 'police' || relief.driver !== 'police'
      || !/^(patrol-|containment-)/.test(relief.id) || policeCarHasFieldCrew(s, relief)
      || relief.id === s.player.vehicleId || relief.id === s.checkpoint?.vehicle.id
      || s.workshop.cars.some(record => record.id === relief.id) || s.lottery.ownedCars.includes(relief.id)
      || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === relief.id))) return;
    if (!model || s.vehicles.some(car => car.id === request.id)
      || s.vehicles.length - (relief ? 1 : 0) >= vehiclePopulationLimit(w)) return;
    const car = vehicle(request.id, model.kind, 'police', request.position, request.heading, model.id);
    return clearVehiclePlacement(car, s, w) ? car : undefined;
  };
  return {
    canPlace: (request, relief) => !!candidate(request, relief),
    spawn: (request, relief) => {
      const car = candidate(request, relief); if (!car) return;
      ensurePoliceCrew(car); car.siren = true;
      // The director offers only a remote, unseen crew. Validate the complete
      // replacement first so a rejected placement cannot consume an assignment.
      if (relief) s.vehicles.splice(s.vehicles.indexOf(relief), 1, car);
      else s.vehicles.push(car);
      rememberPoliceDispatch(s, car.modelId);
      return car;
    },
    emit: (key, extra) => emit(s, 'pursuit', key, extra),
    wheelEvents: (car, events) => vehicleComponentEvents(s, car, events),
  };
}

/** Approximate the contact patch on the struck face, preserving which corner
 * meets a narrow obstacle or the other car. The footprint remains authoritative. */
function vehicleImpactPoint(car: VehicleState, other: Vec2, nx: number, nz: number): Vec2 {
  const spec = vehicleSpec(car), c = Math.cos(car.heading), n = Math.sin(car.heading);
  const dx = other.x - car.x, dz = other.z - car.z;
  let x = clamp(dx * c + dz * n, -spec.width / 2, spec.width / 2);
  let z = clamp(-dx * n + dz * c, -spec.length / 2, spec.length / 2);
  const localX = nx * c + nz * n, localZ = -nx * n + nz * c;
  if (Math.abs(localX) > Math.abs(localZ)) x = -Math.sign(localX) * spec.width / 2;
  else z = -Math.sign(localZ || 1) * spec.length / 2;
  return { x: car.x + c * x - n * z, z: car.z + n * x + c * z };
}

function damageVehicle(s: GameState, car: VehicleState, impulse: number, x: number, z: number, dx: number, dz: number, scrape = false, collisionSurface?: VehicleCollisionSurface, contact?: Vec2, instigatorId?: string) {
  if (impulse < 3.5 || car.damageCooldown > 0 || car.health <= 0) return;
  if (car.id === MARR_CAR) { alarmCourtesy(s); return; }
  const raw = Math.min(48, (impulse - 3) * 1.75 + (impulse - 3) ** 2 * .018);
  // A Crown truck under attack takes ram damage on its plate and rear doors instead.
  const damage = armoredRam(s, car, raw, contact ?? { x, z }) ?? raw / effectiveDamageResistance(car);
  const before = car.health;
  const previousDamage = cloneVehicleDamage(ensureVehicleDamage(car));
  car.health = Math.max(0, car.health - damage); car.damageCooldown = 0.45;
  armoredHealthFloor(s, car);
  vehicleComponentEvents(s, car, recordVehicleDamage(car, before - car.health, dx, dz, 'vehicle', contact));
  const length = Math.hypot(dx, dz) || 1;
  emit(s, 'combat', 'damage_impact', { x, z, vehiclePreviousDamage: previousDamage,
    ...(car.flight ? { y: car.flight.altitude + 1 } : {}), impact: { source: 'vehicle', targetId: car.id, targetKind: 'vehicle', instigatorId,
    directionX: dx / length, directionZ: dz / length, damage: before - car.health, fatal: car.health <= 0, strength: Math.min(1, impulse / 24) } });
  if (car.id === s.player.vehicleId) { s.stats.collisions++; applyPlayerDamage(s, damage * .09); emit(s, 'collision', 'collision', { value: impulse, x, z, ref: scrape ? 'side-scrape' : undefined, ...(collisionSurface ? { collisionSurface } : {}) }); }
  finishVehicleDamage(s, car, before);
}
function helicopterHooks(s: GameState, w: WorldDefinition): HelicopterHooks {
  return { emit: (type, key, extra) => emit(s, type, key, extra),
    collision: (car, impulse, dx, dz) => damageVehicle(s, car, impulse, car.x, car.z, dx, dz),
    hitVehicle: (car, amount, dx, dz) => damageVehicleByWeapon(s, car, amount, dx, dz),
    hitPlayer: amount => applyPlayerDamage(s, amount), crash: car => explodeVehicle(s, car, w) };
}
function watercraftHooks(s: GameState, w: WorldDefinition): WatercraftHooks {
  return helicopterHooks(s, w);
}
function finishVehicleDamage(s: GameState, car: VehicleState, before: number): void {
  if (before > car.health && !isHelicopter(car) && !isWatercraft(car)) recordRareVehicleDamage(s, car);
  if (car.health <= 0) car.traffic = undefined;
  // The moment a car is disabled is heard where it happens; it is presentation only.
  if (before > 0 && car.health <= 0) emit(s, 'vehicle', 'vehicle_wrecked', { x: car.x, z: car.z, ...(car.flight ? { y: car.flight.altitude } : {}), ref: car.id });
  if (!s.city.freeRoam && before > 0 && car.health <= 0 && car.id === 'crown' && !s.mission.evidence) {
    s.mission.targetWrecked = true;
    if (canRecoverBag(s.mission.stage)) emit(s, 'mission', 'target_wrecked', { text: 'The sedan is finished. Get out and recover the satchel.' });
  }
  if (car.health <= 0 && (car.role === 'police' || car.role === 'marine-police' || isWatercraft(car) && car.driver === 'traffic')) {
    if (isWatercraft(car)) displaceMarineSkipper(s, car);
    car.role = 'parked'; car.driver = null; car.siren = false;
  }
}
function awaitingVehicleBlast(car: VehicleState): boolean { return !!car.damage?.burning && !car.damage.exploded; }

function damageVehicleByWeapon(s: GameState, car: VehicleState, damage: number, dx = car.x - s.player.x, dz = car.z - s.player.z, source: DamageSource = 'firearm', hit?: Vec2 & { y?: number }, instigatorId?: string): void {
  pendingVehicleDamage.delete(car);
  if (car.health <= 0 || !Number.isFinite(damage) || damage <= 0) return;
  // Only the player's own attack alarms Marr; NPC fire is not the player's deed.
  if (car.id === MARR_CAR) { if (!instigatorId) alarmCourtesy(s); return; }
  const before = car.health;
  pendingVehicleDamage.set(car, { tick: s.tick, damage: cloneVehicleDamage(ensureVehicleDamage(car)) });
  const componentAmount = damage / effectiveDamageResistance(car);
  const tireHit = source === 'firearm' && !!hit && vehicleWheelAtContact(car, hit) >= 0;
  // Crown's plate: only the rear doors give, and only to heavy work. Melee lands where the attacker stands.
  const plated = armoredDamage(s, car, damage, source, hit ?? (source === 'melee' || source === 'firearm' ? s.player : undefined), dx, dz);
  car.health = Math.max(0, car.health - (plated ?? componentAmount * (tireHit ? .08 : 1)));
  armoredHealthFloor(s, car);
  vehicleComponentEvents(s, car, recordVehicleDamage(car, tireHit ? componentAmount : before - car.health, dx, dz, source, hit));
  // Ballistic cadence is independent of the chassis collision cooldown.
  finishVehicleDamage(s, car, before);
}

/** An explosion is an authoritative one-shot transaction. Neighbors may ignite,
 * but each receives its own full escape window instead of recursive same-tick blasts. */
function explodeVehicle(s: GameState, car: VehicleState, w: WorldDefinition): void {
  const damage = ensureVehicleDamage(car); if (damage.exploded) return;
  const previousDamage = cloneVehicleDamage(damage), motion = { vx: car.vx, vz: car.vz };
  damage.exploded = true; damage.heat = 1; damage.burning = true;
  const before = car.health; car.health = 0; damage.lastHealth = 0;
  vehicleComponentEvents(s, car, recordVehicleDamage(car, 90, 0, 0, 'explosion'));
  damage.front = Math.max(.9, damage.front); damage.rear = Math.max(.72, damage.rear);
  damage.left = Math.max(.78, damage.left); damage.right = Math.max(.78, damage.right);
  car.vx *= .15; car.vz *= .15; car.speed = Math.hypot(car.vx, car.vz); car.siren = false;
  finishVehicleDamage(s, car, before);
  const controlled = s.player.vehicleId === car.id;
  if (controlled) {
    s.player.x = car.x; s.player.z = car.z;
    if (!exitVehicle(s, w, true)) {
      s.recoveryTimer = 1.4; s.recoveryReason = 'stranded';
      emit(s, 'recovery', 'vehicle_stranded', { text: isAirborne(car)
        ? 'Aircraft lost. Returning to your last safe checkpoint.'
        : 'The wreck is blocked in. Returning to your last safe checkpoint.' });
    }
  }
  if (!companionExitVehicle(s, car, w, (type, key, extra) => emit(s, type, key, extra))) {
    s.recoveryTimer = 1.4; s.recoveryReason = 'worker_trapped';
    emit(s, 'recovery', 'worker_down', { text: 'No safe exit for Kian. Returning both of you to the checkpoint.' });
  }
  car.driver = null; car.traffic = undefined;
  const spec = vehicleSpec(car), radius = clamp(7.5 + Math.sqrt(spec.mass) * 1.1, 7.5, 11);
  emit(s, 'vehicle', 'vehicle_exploded', { x: car.x, z: car.z, ...(car.flight ? { y: car.flight.altitude } : {}),
    ref: car.id, value: radius, vehiclePreviousDamage: previousDamage, vehicleMotion: motion });
  const explosionEmit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => emit(s, type, key, extra);
  blastAnimals(s, car, radius, w, explosionEmit);
  // Preserve the street blast's cover policy; height-aware rays are needed only across elevations.
  const blastVisible = (target: Vec2, altitude = 0) => helicopterAltitude(car) > 0 || altitude > 0
    ? helicopterLineOfSight(car, helicopterAltitude(car) + 1, target, altitude + 1, w) : hasLineOfSight(car, target, w);
  for (const other of s.vehicles) {
    if (other === car || other.damage?.exploded) continue;
    const dx = other.x - car.x, dz = other.z - car.z, length = Math.hypot(dx, dz, helicopterAltitude(other) - helicopterAltitude(car));
    const reach = radius + Math.min(vehicleSpec(other).width, vehicleSpec(other).length) / 2;
    if (length >= reach || !blastVisible(other, helicopterAltitude(other))) continue;
    const strength = Math.max(0, 1 - length / reach), nx = dx / (length || 1), nz = dz / (length || 1);
    const health = other.health;
    damageVehicleByWeapon(s, other, 105 * strength, nx, nz, 'explosion');
    const impulse = Math.min(11, 6.5 / vehicleSpec(other).mass) * strength;
    other.vx += nx * impulse; other.vz += nz * impulse; other.speed = Math.hypot(other.vx, other.vz);
    if (health > other.health) emit(s, 'combat', 'damage_impact', { x: other.x, z: other.z,
      ...(other.flight ? { y: other.flight.altitude + 1 } : {}), impact: {
      source: 'explosion', targetId: other.id, targetKind: 'vehicle', instigatorId: car.id,
      directionX: nx, directionZ: nz, damage: health - other.health, fatal: other.health <= 0, strength } });
  }
  for (const target of [...s.peds, ...s.crowd]) {
    const dx = target.x - car.x, dz = target.z - car.z, length = Math.hypot(dx, dz, helicopterAltitude(car));
    if (target.health <= 0 || length >= radius || !blastVisible(target)) continue;
    const strength = 1 - length / radius, nx = dx / (length || 1), nz = dz / (length || 1);
    if ('awareness' in target) damageNpc(s, target, 85 * strength, 'explosion', nx, nz, strength, explosionEmit, w, car.id);
    else damageCivilian(s, target, 85 * strength, 'explosion', nx, nz, strength, explosionEmit, car.id, w);
  }
  const playerPosition = activePosition(s), dx = playerPosition.x - car.x, dz = playerPosition.z - car.z, length = Math.hypot(dx, dz, helicopterAltitude(activeVehicle(s)) - helicopterAltitude(car));
  if (s.player.health > 0 && s.recoveryTimer <= 0 && length < radius && blastVisible(playerPosition, helicopterAltitude(activeVehicle(s)))) {
    const strength = 1 - length / radius;
    const amount = applyPlayerDamage(s, 70 * strength * (s.player.vehicleId ? .42 : 1));
    emit(s, 'combat', 'damage_impact', { x: playerPosition.x, z: playerPosition.z,
      ...(helicopterAltitude(activeVehicle(s)) > 0 ? { y: helicopterAltitude(activeVehicle(s)) + 1 } : {}), impact: {
      source: 'explosion', targetId: 'player', targetKind: 'player', instigatorId: car.id,
      directionX: dx / (length || 1), directionZ: dz / (length || 1), damage: amount, fatal: s.player.health <= 0, strength } });
  }
  blastStreetProps(s, w, { x: car.x, z: car.z, y: helicopterAltitude(car) + 1 }, radius, 105, explosionEmit, car.id);
  panicCrowd(s, car, radius * 4, w); alertActorsToNoise(s, car, radius * 5, explosionEmit, w);
  frightenTraffic(s, car, radius * 4, w, car.id);
  signalAnimalNoise(s, car, radius * 5);
}

function stepVehicleFires(s: GameState, dt: number, w: WorldDefinition): void {
  // Collect first: an explosion cannot advance a newly ignited neighbor in this tick.
  const explosions: VehicleState[] = [];
  for (const car of s.vehicles) {
    const before = car.health, thermal = stepVehicleThermals(car, dt);
    if (thermal.ignited) {
      const occupied = car.id === s.player.vehicleId;
      emit(s, 'vehicle', 'vehicle_ignited', { x: car.x, z: car.z, ...(car.flight ? { y: car.flight.altitude } : {}), ref: car.id,
        ...(occupied ? { text: car.flight ? 'ENGINE FIRE — land immediately, then exit and use an extinguisher!'
          : isWatercraft(car) ? 'ENGINE FIRE — slow down and abandon the vessel!'
          : 'ENGINE FIRE — stop, get out and use an extinguisher!' } : {}) });
      if (!occupied && car.driver) {
        if (isWatercraft(car)) displaceMarineSkipper(s, car);
        // A lead left waiting in the car bails out too, so switching back never reboards a burning car.
        else if (car.driver === 'mara' || car.driver === 'kian') evacuateLead(s.protagonists.poses[car.driver], car, (p) => clearFootSegment(car, p, w, .2));
        car.driver = null; car.traffic = undefined;
        if (car.role === 'traffic' || car.role === 'police' || car.role === 'marine-police') car.role = 'parked';
        car.siren = false;
      }
    }
    finishVehicleDamage(s, car, before);
    if (thermal.explode) explosions.push(car);
    if (!thermal.fireTick || !car.damage?.burning || car.damage.fireTime < 2) continue;
    burnAnimals(s, car, w, (type, key, extra) => emit(s, type, key, extra));
    // Close flames are dangerous, with a grace period for an occupied car's exit.
    const player = activePosition(s), occupied = s.player.vehicleId === car.id;
    const playerAltitude = helicopterAltitude(activeVehicle(s)), fireAltitude = helicopterAltitude(car);
    const closeToFlames = occupied || Math.abs(playerAltitude - fireAltitude) < 2
      && distanceToVehicle(player, car.flight ? { ...car, flight: undefined } : car) < 1.6
      && (playerAltitude > 0 || fireAltitude > 0
        ? helicopterLineOfSight(car, fireAltitude + 1, player, playerAltitude + 1, w) : hasLineOfSight(car, player, w));
    if (s.player.health > 0 && s.recoveryTimer <= 0 && (!occupied || car.damage.fireTime >= 3) && closeToFlames) {
      const amount = applyPlayerDamage(s, occupied ? 2 : 3);
      emit(s, 'combat', 'damage_impact', { x: player.x, z: player.z, ...(playerAltitude > 0 ? { y: playerAltitude + 1 } : {}), impact: {
        source: 'fire', targetId: 'player', targetKind: 'player', instigatorId: car.id, directionX: 0, directionZ: -1,
        damage: amount, fatal: s.player.health <= 0, strength: .1 } });
    }
  }
  for (const car of explosions) explodeVehicle(s, car, w);
}

function dispatchIncident(s: GameState, incident: Incident, civilian: boolean, reportMessage?: string, trackFile = true) {
  if (incident.officerDown && s.highWater && !s.highWater.officerDown) {
    s.highWater.officerDown=true;
    if (s.checkpoint?.highWater) s.checkpoint.highWater.officerDown = true;
    emit(s,'mission','hw_officer_down');
    emit(s,'mission','hw_checkpoint');
  }
  const report = incident.at;
  const observedAt = Math.min(s.time, incident.observedAt ?? s.time);
  if (s.wanted.phase === 'clear') {
    beginPursuit(s, incident.tier, report, 'observed');
    if (incident.suspect && cityCanStart(s, false, true, true) && !s.city.active)
      s.wanted.identity = createPoliceIdentification(incident.suspect, civilian ? 'witness' : 'crime');
    s.wanted.reportedAt = observedAt;
    if (civilian) {
      s.wanted.dispatchIn = Math.max(DISPATCH_SECONDS, s.wanted.dispatchIn ?? 0);
      s.wanted.dispatchTotal = s.wanted.dispatchIn;
      s.wanted.civilianReport = true;
    } else {
      // Officers already at the scene can react while incoming backup keeps
      // its scheduled arrival. Dispatch delay is not immunity from witnesses.
      s.wanted.dispatchIn = 0; s.wanted.dispatchTotal = 0; s.wanted.sightTimer = 1;
      recordPatrolSighting(s.wanted, report, s.time);
    }
    const text = {gunfire:'Gunfire', collisions:'Repeated collisions', aircraft:'Aircraft theft', violence:'An injury', robbery:'A robbery'}[incident.kind];
    emit(s,'pursuit','disturbance_reported',{text:reportMessage ?? text+' reported. A patrol is responding.',x:report.x,z:report.z});
  } else {
    const wanted = s.wanted;
    const fresh = observedAt > Math.max(wanted.sightedAt ?? -Infinity, wanted.reportedAt ?? -Infinity,
      wanted.identity?.lastConfirmed.observedAt ?? -Infinity);
    // A caller reports where the suspect WAS. It cannot replace newer visual
    // evidence or turn a hidden suspect into a confirmed live target.
    if (civilian) {
      if (fresh) {
        wanted.lastKnown = copyPoint(report); wanted.reportedAt = observedAt;
        wanted.travelHeading = undefined;
        if (wanted.phase === 'search' || wanted.phase === 'cooldown') {
          wanted.phase = 'search';
          wanted.searchDuration = pursuitSearchDuration(Math.max(wanted.tier, incident.tier), !!wanted.identity);
          wanted.timer = Math.max(wanted.timer, wanted.searchDuration);
        }
      }
    } else {
      recordPatrolSighting(wanted, report, s.time);
      wanted.dispatchIn = 0; wanted.dispatchTotal = 0;
      wanted.reportedAt = s.time; wanted.lostTimer = 0; wanted.sightTimer = 1;
      if (wanted.phase === 'search' || wanted.phase === 'cooldown') {
        wanted.phase = 'pursuit'; wanted.timer = 0; wanted.captureTimer = 0;
        for (const car of s.vehicles) if (car.role === 'police' && car.health > 0) { car.siren = true; car.aiTimer = 0; }
        emit(s, 'pursuit', 'pursuit_reacquired');
      }
    }
    if (incident.tier > wanted.tier) {
      wanted.tier = Math.min(5, incident.tier); wanted.spawned = false;
      if (wanted.phase !== 'alert')
        wanted.nextDispatchAt = Math.max(wanted.nextDispatchAt ?? 0, s.time + responseProfile(wanted.tier).backupInterval);
      emit(s, 'pursuit', 'pursuit_escalated', { text: 'Backup requested. Additional units are being assigned.', value: wanted.tier });
    }
  }
  if (incident.suspect) recordSuspectEvidence(s, incident.suspect, civilian ? 'witness' : 'crime');
  if (incident.armed) s.wanted.firedOnPeople=true;
  if (trackFile) recordOpenFileReport(s, incident, civilian ? 'witness' : 'police');
}
function requestStreetReport(s: GameState, incident: Incident, w: WorldDefinition, radius: number, subject?: WitnessSubject) {
  return seekWitness(s,incident,w,radius,(t,k,e)=>emit(s,t,k,e),(i,c)=>dispatchIncident(s,i,c),subject);
}
/** Sound gives a search area, never a subject identity or permission to fire. */
function policeHearGunshot(s: GameState, at: Vec2, radius: number, w: WorldDefinition): void {
  if (!s.wanted.hunt || s.wanted.phase === 'clear' || s.recoveryTimer > 0) return;
  const listeners: (Vec2 & { id: string })[] = [
    ...s.vehicles.filter(car => car.driver === 'police' && car.health > 0 && !car.flight &&
      !car.damage?.burning && !car.policeCrew?.detached && !hasCombatStatus(s, car.id, 'stun') &&
      (car.marine || policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, s.wanted.tier))),
    ...s.peds.filter(officer => availableOfficer(s, officer) && officer.pursuit?.action !== 'return' &&
      policeAgencyMayRespond(officer.pursuit?.agency ?? 'city', s.wanted.tier)),
  ];
  const witness = listeners.filter(listener => hearsAt(listener, at, radius, w))
    .sort((a, b) => distance(a, at) - distance(b, at) || a.id.localeCompare(b.id))[0];
  if (!witness) return;
  // Hearing is intentionally less precise than sight, even beside an open road.
  const uncertain = { x: Math.round(at.x / 8) * 8, z: Math.round(at.z / 8) * 8 };
  recordHuntClue(s, { at: uncertain, heardAt: s.time, observerId: witness.id,
    radius: Math.min(24, 9 + distance(witness, at) * .2), kind: 'gunshot' });
}
function recordWitnessedViolence(s: GameState, p: Vec2, w: WorldDefinition, gunshot = false, noiseRadius = 52, reportAsGunfire = gunshot, armed = false, minimumTier = 1, subject?: WitnessSubject) {
  if (!s.city.freeRoam && courtesyOwnsHeat(s,p)) { alarmCourtesy(s); return; }
  if (!s.city.freeRoam && !s.mission.completed && s.mission.stage !== 'offer') return;
  const pending = s.disturbance.call;
  const lostCaller = pending && !s.crowd.some(p=>p.id===pending.witness && p.generation===pending.generation && p.health>0 && p.mode!=='downed');
  if (lostCaller) s.disturbance.call=undefined;
  if (!lostCaller && s.time - (s.disturbance.lastViolenceAt ?? -10) < 1.2) {
    // The weapon trace and impact callbacks can arrive in either order in the same frame.
    if (armed && s.disturbance.lastViolenceAt === s.time) {
      if (s.disturbance.call) s.disturbance.call.armed = true;
      else if (s.wanted.phase !== 'clear') s.wanted.firedOnPeople = true;
    }
    if (minimumTier > Math.max(s.wanted.tier, s.disturbance.call?.tier ?? 0))
      requestStreetReport(s, { kind: 'violence', at: copyPoint(p), tier: minimumTier, armed }, w, noiseRadius, subject);
    return;
  }
  const sameIncident=s.disturbance.lastViolenceAt===s.time;
  const count=s.disturbance.incidents.length+Number(!sameIncident);
  const tier=Math.max(minimumTier,count>=14?5:count>=10?4:count>=6?3:count>=3?2:1);
  if (requestStreetReport(s,{kind:reportAsGunfire?'gunfire':'violence',at:copyPoint(p),tier,armed:armed||!!(lostCaller&&pending.armed)},w,gunshot?noiseRadius:32,subject)) {
    s.disturbance.lastIncidentAt=s.disturbance.lastViolenceAt=s.time;
    if (!sameIncident) s.disturbance.incidents.push(s.time);
  }
}

function recordWitnessedCollision(s: GameState, impulse: number, point: Vec2, w: WorldDefinition) {
  if ((!s.city.freeRoam && (!s.mission.completed && s.mission.stage!=='offer' || courtesyOwnsHeat(s,point)))
    || impulse<=9 || s.time-(s.disturbance.lastCollisionAt ?? -10)<1.2) return;
  const suspect=activeVehicle(s)??s.player;
  const sees=(p:Vec2)=>distance(p,point)<42 && streetLineOfSight(s,p,suspect,w);
  if (!s.crowd.some(p=>p.health>0 && p.mode!=='downed' && sees(p)) &&
      !s.vehicles.some(car=>car.driver==='police' && car.health>0 && sees(car))) return;
  s.disturbance.lastCollisionAt=s.time;
  const collisions = s.disturbance.collisionIncidents ??= [];
  collisions.push(s.time);
  if(collisions.length<3) return;
  if(requestStreetReport(s,{kind:'collisions',at:copyPoint(point),tier:s.wanted.tier?2:1,armed:false},w,42))
    s.disturbance.collisionIncidents=[];
}

/** Apply this after both integration and pair separation: contact corrections
 * can move a stationary vehicle that did not run the integration step. */
function constrainVehicleToWorld(car: VehicleState, w: WorldDefinition): number {
  const b = w.bounds, bounds = vehicleBounds(car);
  // Placement and runtime both use the actual rotated body. A fixed minimum
  // radius would move a correctly placed small vehicle into nearby scenery.
  const halfX = (bounds.maxX - bounds.minX) / 2, halfZ = (bounds.maxZ - bounds.minZ) / 2;
  const bx = clamp(car.x, b.minX + halfX, b.maxX - halfX), bz = clamp(car.z, b.minZ + halfZ, b.maxZ - halfZ);
  let impulse = 0;
  if (bx !== car.x) {
    const outward = car.x < bx ? car.vx < 0 : car.vx > 0;
    if (outward) { impulse = Math.max(impulse, Math.abs(car.vx)); car.vx *= -.15; }
    car.x = bx;
  }
  if (bz !== car.z) {
    const outward = car.z < bz ? car.vz < 0 : car.vz > 0;
    if (outward) { impulse = Math.max(impulse, Math.abs(car.vz)); car.vz *= -.15; }
    car.z = bz;
  }
  return impulse;
}
/** Bounded, indexed static repair also runs after pair separation, including
 * stationary cars. A blocked corner cannot leave an actor inside a building. */
function roadsideMaterial(collider: Collider): VehicleCollisionSurface | undefined {
  const { kind, detailKind } = collider as Collider & { kind?: string; detailKind?: string };
  if (/^foot-(bin|paper)-/.test(collider.id)) return 'bin';
  if (/^foot-(lamp|hydrant)-/.test(collider.id)) return 'bollard';
  if (kind === 'fence') return 'fence';
  if (kind === 'dumpster' || detailKind === 'service-bin' || detailKind === 'refuse-pickup') return 'bin';
  if (detailKind === 'market-crates' || detailKind === 'work-stock' || collider.id.includes('-crate')) return 'crate';
  // The concrete clip also suits low planters and similar street furniture.
  if (kind === 'monument' || kind === 'planter' || detailKind === 'planter') return 'bollard';
  return undefined;
}

function resolveVehicleWorld(s: GameState, car: VehicleState, w: WorldDefinition, index: WorldCollisionIndex): {
  moved: boolean; clear: boolean; impulse: number; surface?: VehicleCollisionSurface; point?: Vec2;
} {
  const beforeX = car.x, beforeZ = car.z, beforeHeading = car.heading;
  let impulse = constrainVehicleToWorld(car, w);
  let surface: VehicleCollisionSurface | undefined;
  let point: Vec2 | undefined;
  let clearPose = false;
  for (let pass = 0; pass < 6; pass++) {
    const bounds = vehicleBounds(car);
    let corrected = false, overlaps = false;
    for (const box of index.query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ)) {
      let hit = vehicleObstacleContact(car, box); if (!hit || hit.depth <= 1e-7) continue;
      const approach = -(car.vx * hit.nx + car.vz * hit.nz);
      if (approach > .05) {
        const contactPoint = vehicleImpactPoint(car, box, hit.nx, hit.nz);
        const prop = impactStreetPropByVehicle(s, w, car, box, approach, { nx: hit.nx, nz: hit.nz },
          (type, key, extra) => emit(s, type, key, extra));
        if (prop.broken) {
          // A breakable object absorbs momentum without bouncing the body back
          // off an invisible wall. Remaining scenery still resolves below.
          car.vx *= prop.momentumRetention; car.vz *= prop.momentumRetention;
          if (prop.newlyBroken) {
            const beforeHealth = car.health;
            damageVehicleByWeapon(s, car, prop.vehicleDamage, hit.nx, hit.nz, 'vehicle', contactPoint);
            if (car.health < beforeHealth) emit(s, 'combat', 'damage_impact', {
              ...contactPoint, impact: { source: 'vehicle', targetId: car.id, targetKind: 'vehicle', instigatorId: box.id,
                directionX: hit.nx, directionZ: hit.nz, damage: beforeHealth - car.health,
                fatal: car.health <= 0, strength: Math.min(1, approach / 24) },
            });
            if (car.id === s.player.vehicleId) {
              s.stats.collisions++;
              recordWitnessedCollision(s, approach, contactPoint, w);
            }
            panicCrowd(s, box, Math.min(24, 7 + approach), w);
          }
          corrected = true;
          continue;
        }
      }
      overlaps = true;
      const fits = (contact: { nx: number; nz: number; depth: number }) => insideVehicleBounds(vehicleBounds({ kind: car.kind, modelId: car.modelId, heading: car.heading,
        x: car.x + contact.nx * contact.depth, z: car.z + contact.nz * contact.depth }), w.bounds);
      if (!fits(hit)) hit = vehicleObstacleCorrections(car, box).find(fits) ?? null;
      if (!hit) continue;
      car.x += hit.nx * hit.depth; car.z += hit.nz * hit.depth; corrected = true;
      const inward = car.vx * hit.nx + car.vz * hit.nz;
      if (inward < 0) {
        if (-inward > impulse) { impulse = -inward; surface = roadsideMaterial(box); point = vehicleImpactPoint(car, box, hit.nx, hit.nz); }
        car.vx -= hit.nx * inward * 1.12; car.vz -= hit.nz * inward * 1.12;
        car.vx *= .86; car.vz *= .86;
      }
    }
    if (!overlaps && insideVehicleBounds(bounds, w.bounds)) {
      clearPose = true;
      break;
    }
    const boundary = constrainVehicleToWorld(car, w);
    if (boundary > impulse) { impulse = boundary; surface = undefined; point = undefined; }
    if (!corrected) break;
  }
  // Sequential constraints can disagree in a narrow corner. Restore the last
  // clear pose instead of teleporting through a wall or leaving a penetration.
  clearPose ||= clearVehicleWorld(car, w, index);
  if (!clearPose) {
    const previous = { kind: car.kind, modelId: car.modelId, ...car.previous };
    if (clearVehicleWorld(previous, w, index)) {
      const unresolved = Math.hypot(car.vx, car.vz);
      if (unresolved > impulse) { impulse = unresolved; surface = undefined; point = undefined; }
      car.x = previous.x; car.z = previous.z; car.heading = previous.heading; car.vx = 0; car.vz = 0;
      clearPose = true;
    }
  }
  return { moved: Math.abs(car.x - beforeX) + Math.abs(car.z - beforeZ) + Math.abs(car.heading - beforeHeading) > 1e-7,
    clear: clearPose, impulse, surface, point };
}
function integrateCar(s: GameState, car: VehicleState, input: GameInput, dt: number, w: WorldDefinition, index: WorldCollisionIndex, spec = vehicleSpec(car), climate?: RoadClimate) {
  if (isHelicopter(car)) { stepHelicopter(s, car, input, dt, w, helicopterHooks(s, w)); return true; }
  if (isWatercraft(car)) { stepWatercraft(s, car, input, dt, w, watercraftHooks(s, w)); return true; }
  car.previous.x = car.x; car.previous.z = car.z; car.previous.heading = car.heading; car.damageCooldown = Math.max(0, car.damageCooldown - dt);
  let throttle = car.health > 0 ? clamp(input.throttle, -1, 1) : 0;
  const steering = clamp(input.steer, -1, 1);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), forward = car.vx * fx + car.vz * fz;
  const onWeighbridge = Math.abs(car.x + 200) <= 32 && Math.abs(car.z - 40) <= 32;
  const region=regionAt(car);
  const rural = region ? regionalDrivingSurface(region,car) : lowerCounty(car) && isCountyWorld(w) ? countyDrivingSurface(car) : crossingAt(car)?'paved':null;
  const offroad = rural ? rural !== 'paved' : !onWeighbridge && !w.roads.vertical.some(x => Math.abs(car.x - x) < w.roads.width / 2) && !w.roads.horizontal.some(z => Math.abs(car.z - z) < w.roads.width / 2);
  let brake = clamp(input.brake, 0, 1);
  const exposure = roadExposureAt(car.x, car.z, !!s.yard);
  const water = streetWaterAt(s.streetDamage, w, car);
  const roadClimate = water > 0 ? { wet: Math.max(climate?.wet ?? 0, water * .95), snow: climate?.snow ?? 0,
    severity: climate?.severity ?? 0, blizzard: climate?.blizzard ?? 0, wind: climate?.wind ?? 0 } : climate;
  const road = sampleRoadConditions(roadClimate, car.x, car.z, Math.hypot(car.vx, car.vz), offroad, exposure);
  if (road.grip < 1 && (car.driver === 'traffic' || car.driver === 'police' || car.driver === 'emergency' || car.driver === 'rival' || car.driver === 'racer')) {
    // The route follower still owns direction. Give it a longer approach to a
    // corner on ice, instead of letting every civilian hit it at dry-road speed.
    const hazard = 1 - road.grip;
    const safeSpeed = spec.topSpeed * (1 - .62 * hazard) / (1 + Math.abs(steering) * hazard * 1.4);
    if (forward > safeSpeed) {
      throttle = Math.min(0, throttle);
      brake = Math.max(brake, clamp((forward - safeSpeed) / 5, 0, 1));
    } else if (throttle > 0) throttle *= 1 - hazard * .28;
  }
  const stopBarrier = trafficStopBarrier(s, car);
  if (stopBarrier) {
    // Brake earlier when actual tires, weather or damaged brakes cannot deliver
    // the ordinary controller's comfortable approach to the stop bar.
    const gap = Math.max(0, trafficApproachDistance(car, stopBarrier) - .65);
    const approachSpeed = Math.max(0, car.vx * stopBarrier.forward.x + car.vz * stopBarrier.forward.z);
    const availableBrake = Math.max(.3, spec.brakeForce * vehicleDamageHandling(car, s.time).braking * road.braking);
    const requiredBrake = approachSpeed * approachSpeed / (2 * Math.max(.08, gap));
    if (approachSpeed >= Math.sqrt(2 * availableBrake * .55 * gap) - .15) throttle = Math.min(0, throttle);
    if (requiredBrake > availableBrake * .45) {
      throttle = Math.min(0, throttle);
      brake = Math.max(brake, clamp(requiredBrake / availableBrake + .06, .1, 1));
    }
    if (gap < .25) { throttle = 0; brake = 1; }
  }
  vehicleComponentEvents(s, car, stepVehicleWear(car, dt, { throttle, brake, handbrake: input.handbrake, offroad,
    lateralSpeed: car.vx * -fz + car.vz * fx }));
  const condition = vehicleDamageHandling(car, s.time);
  const enginePower = (.36 + .64 * clamp(car.health / 42, 0, 1)) * condition.acceleration * road.drive;
  let acceleration = 0;
  if (throttle > 0) acceleration = spec.acceleration * enginePower * throttle * (1 - 0.38 * Math.min(1, Math.max(0, forward) / spec.topSpeed) ** 2);
  else if (throttle < 0) acceleration = forward > 1.3 ? -spec.brakeForce * condition.braking * road.braking * -throttle : spec.acceleration * enginePower * 0.65 * throttle;
  acceleration -= Math.sign(forward) * (0.45 + Math.abs(forward) * 0.022 + forward * forward * 0.004);
  acceleration -= Math.sign(forward) * (1 - condition.topSpeed) * Math.min(8, Math.abs(forward) * .28);
  acceleration -= Math.sign(forward) * Math.min(Math.abs(forward) / dt, road.resistance);
  if (brake > 0) acceleration -= Math.sign(forward) * Math.min(Math.abs(forward) / dt, spec.brakeForce * condition.braking * road.braking * brake);
  if (car.health <= 0) acceleration -= Math.sign(forward) * Math.min(Math.abs(forward) / dt, 5);
  car.vx += fx * acceleration * dt; car.vz += fz * acceleration * dt;
  car.steering += (steering - car.steering) * Math.min(1, 12 * dt);
  car.heading += car.steering * spec.turnRate * (.4 + condition.grip * .6) * road.steering * (car.id === TEST_CAR && s.campaign.testSport ? 1.14 : 1) * clamp(forward / 6.5, -1, 1) / (1 + Math.abs(forward) / spec.topSpeed * 0.55) * dt * (input.handbrake ? 1.28 : 1);
  car.heading += (condition.pull + condition.wobble) * clamp(forward / 12, -1, 1) * dt;
  car.heading = Math.atan2(Math.sin(car.heading), Math.cos(car.heading));
  // A long bus must not swing its front bumper over a held bar while queued.
  if (stopBarrier && trafficApproachDistance(car, stopBarrier) < .12) car.heading = car.previous.heading;
  const nx = Math.sin(car.heading), nz = -Math.cos(car.heading), rx = -nz, rz = nx;
  let longitudinal = car.vx * nx + car.vz * nz, lateral = car.vx * rx + car.vz * rz;
  // Tire capacity is shared by acceleration/braking and cornering. Lifting off
  // restores lateral bite; a locked handbrake leaves considerably more slide.
  const combinedGrip = road.grip * (1 - (1 - road.grip) * .28 * Math.max(brake, Math.abs(throttle)));
  lateral *= Math.exp(-(input.handbrake ? 1.45 : spec.grip * (car.id === TEST_CAR ? (s.campaign.testSport ? 1.05 : 1.25) : 1)) * condition.grip * combinedGrip * (offroad ? 0.83 : 1) * dt);
  const crosswind = road.wind * (rx * .9604 + rz * .2785) / Math.max(.7, Math.sqrt(spec.mass));
  lateral += clamp(crosswind, -2.5, 2.5) * dt;
  longitudinal = clamp(longitudinal, -spec.reverseSpeed, spec.topSpeed * (car.health < 20 ? 0.7 : 1));
  // A tire failure slows the car through rolling resistance; it never snaps velocity to a lower cap.
  const damagedLimit = (longitudinal < 0 ? spec.reverseSpeed : spec.topSpeed) * condition.topSpeed;
  if (Math.abs(longitudinal) > damagedLimit) longitudinal -= Math.sign(longitudinal) * (Math.abs(longitudinal) - damagedLimit) * Math.min(1, dt * .65);
  if (rural === 'field' || rural === 'gravel') longitudinal *= Math.exp(-(rural === 'field' ? .34 : .085) * dt);
  if (input.handbrake) longitudinal *= Math.exp(-0.5 * road.braking * dt);
  if (!car.driver && Math.abs(throttle) < 0.01) longitudinal *= Math.exp(-0.8 * dt);
  car.vx = nx * longitudinal + rx * lateral; car.vz = nz * longitudinal + rz * lateral;
  // A loaded lift starts slowly in reverse. Let an engaged pedal build momentum across ticks.
  const poweringLift = car.id === YARD.lift.id && car.health > 0 && Math.abs(throttle) > .08 && !brake && !input.handbrake;
  // Snow can reduce a gentle pedal's first impulse below the resting cutoff.
  // Accumulate that impulse while powered, or controller input would never get
  // the car moving. Releasing the pedal still lets the normal rest lock engage.
  const poweringOnSnow = road.snow > .08 && car.health > 0 && Math.abs(throttle) > .08 && !brake && !input.handbrake;
  if (!poweringLift && !poweringOnSnow && Math.abs(car.vx) + Math.abs(car.vz) < .025) { car.vx = 0; car.vz = 0; }
  if (stopBarrier && dt > 0) {
    // Last-resort swept stop: constrain this driver's next forward step. Normal
    // braking stops .65m back, so the .12m limit only catches a large frame, ice
    // or a low-speed overshoot. Collisions still retain their physical response.
    const available = Math.max(0, trafficApproachDistance(car, stopBarrier) - .12);
    const along = car.vx * stopBarrier.forward.x + car.vz * stopBarrier.forward.z;
    if (along * dt > available) {
      const excess = along - available / dt;
      car.vx -= stopBarrier.forward.x * excess; car.vz -= stopBarrier.forward.z * excess;
      longitudinal = car.vx * nx + car.vz * nz; brake = 1; throttle = 0;
    }
  }
  car.x += car.vx * dt; car.z += car.vz * dt;
  const preImpactX = car.vx, preImpactZ = car.vz, contact = resolveVehicleWorld(s, car, w, index);
  damageVehicle(s, car, contact.impulse, contact.point?.x ?? car.x, contact.point?.z ?? car.z, car.vx - preImpactX, car.vz - preImpactZ, false, contact.surface, contact.point); car.speed = Math.hypot(car.vx, car.vz);
  const wheelSlip = Math.sign(throttle) * Math.max(0, Math.abs(throttle) - .35) * (1 - road.drive) * clamp(14 - Math.abs(longitudinal), 0, 10);
  car.wheelSpin += (longitudinal + wheelSlip) * dt / 0.36; car.brakeLight = brake > 0.1 || throttle < -0.1 || input.handbrake;
  return contact.clear;
}
function resolveVehiclePairs(s: GameState, w: WorldDefinition, index: WorldCollisionIndex, clearVehiclePoses: Set<VehicleState>, cars = s.vehicles) {
  // Rebuild the broad phase after corrections move actors between buckets.
  // Four passes bound dense pileups; static constraints win every pass.
  for (let pass = 0; pass < 4; pass++) {
    let corrected = false;
    const cells = new Map<string, number[]>(), size = 16;
    cars.forEach((car, i) => {
      const bounds = vehicleBounds(car);
      for (let x = Math.floor(bounds.minX / size); x <= Math.floor(bounds.maxX / size); x++) for (let z = Math.floor(bounds.minZ / size); z <= Math.floor(bounds.maxZ / size); z++) {
        const key = `${x}:${z}`, cell = cells.get(key);
        if (cell) cell.push(i); else cells.set(key, [i]);
      }
    });
    for (let i = 0; i < cars.length; i++) {
      const bounds = vehicleBounds(cars[i]), candidates = new Set<number>();
      for (let x = Math.floor(bounds.minX / size); x <= Math.floor(bounds.maxX / size); x++) for (let z = Math.floor(bounds.minZ / size); z <= Math.floor(bounds.maxZ / size); z++) {
        for (const j of cells.get(`${x}:${z}`) ?? []) if (j > i) candidates.add(j);
      }
      for (const j of [...candidates].sort((a, b) => a - b)) {
        const a = cars[i], b = cars[j], as = vehicleSpec(a), bs = vehicleSpec(b);
        if (a.towedBy === b.id || b.towedBy === a.id) continue;
        if (isWatercraft(a) !== isWatercraft(b)) continue;
        const best = vehicleContact(a, b);
        if (!best || best.depth <= 1e-7) continue;
        corrected = true;
        clearVehiclePoses.delete(a); clearVehiclePoses.delete(b);
        const ia = 1 / as.mass, ib = 1 / bs.mass, total = ia + ib;
        a.x += best.nx * best.depth * ia / total; a.z += best.nz * best.depth * ia / total; b.x -= best.nx * best.depth * ib / total; b.z -= best.nz * best.depth * ib / total;
        const closing = (a.vx - b.vx) * best.nx + (a.vz - b.vz) * best.nz;
        if (closing < 0) {
          inspectSedanHit(s,a,b,-closing);
          const impulse = -closing * 1.1 / total;
          const sliding = Math.abs((a.vx - b.vx) * best.nz - (a.vz - b.vz) * best.nx);
          const glancing = sliding > 3.5 && -closing < sliding * .65;
          trafficCollision(s, a, b, best.nx, best.nz, -closing);
          streetRaceCollision(s, a, b, best.nx, best.nz, -closing, racingHooks(s, w));
          // Attribute a traffic offence from pre-impact motion. Being rear-ended
          // or pushed by a patrol is not the player's reckless-driving offence.
          const playerApproach = a.id === s.player.vehicleId ? -(a.vx * best.nx + a.vz * best.nz)
            : b.id === s.player.vehicleId ? b.vx * best.nx + b.vz * best.nz : 0;
          const otherApproach = a.id === s.player.vehicleId ? b.vx * best.nx + b.vz * best.nz
            : b.id === s.player.vehicleId ? -(a.vx * best.nx + a.vz * best.nz) : 0;
          a.vx += best.nx * impulse * ia; a.vz += best.nz * impulse * ia; b.vx -= best.nx * impulse * ib; b.vz -= best.nz * impulse * ib;
          if (playerApproach > 5 && playerApproach >= Math.max(0, otherApproach) * .75)
            recordWitnessedCollision(s, -closing, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, w);
          const aPoint = vehicleImpactPoint(a, b, best.nx, best.nz), bPoint = vehicleImpactPoint(b, a, -best.nx, -best.nz);
          const instigator = playerApproach > 5 && playerApproach >= Math.max(0, otherApproach) * .75 ? s.player.vehicleId ?? undefined : undefined;
          damageVehicle(s, a, impulse * ia, aPoint.x, aPoint.z, best.nx, best.nz, glancing, undefined, aPoint, a.id === instigator ? undefined : instigator);
          damageVehicle(s, b, impulse * ib, bPoint.x, bPoint.z, -best.nx, -best.nz, glancing, undefined, bPoint, b.id === instigator ? undefined : instigator);
        }
      }
    }
    // Integration already checked moving vehicles. Only repair poses that
    // pair separation changed or that have yet to pass the world check.
    for (const car of cars) {
      if (clearVehiclePoses.has(car)) continue;
      if (isWatercraft(car)) {
        const moved = resolveWatercraftWorld(car, w, watercraftHooks(s, w));
        corrected ||= moved;
        if (!moved) clearVehiclePoses.add(car);
        continue;
      }
      if (isHelicopter(car)) {
        const moved = resolveHelicopterWorld(car, w, helicopterHooks(s, w));
        corrected ||= moved;
        if (!moved) clearVehiclePoses.add(car);
        continue;
      }
      const preImpactX = car.vx, preImpactZ = car.vz, repair = resolveVehicleWorld(s, car, w, index); corrected ||= repair.moved;
      if (repair.clear) clearVehiclePoses.add(car);
      if (repair.impulse > 0) damageVehicle(s, car, repair.impulse, repair.point?.x ?? car.x, repair.point?.z ?? car.z, car.vx - preImpactX, car.vz - preImpactZ, false, repair.surface, repair.point);
    }
    if (!corrected) break;
  }
  // Contact impulses change velocity after integration. Publish that same speed to
  // capture checks, exit checks, damage effects and the HUD in this simulation tick.
  for (const car of cars) car.speed = Math.hypot(car.vx, car.vz);
}
/** Pursuers share the atlas's clear streets and authored driveway entrances. */
export function routeTo(start: Vec2, end: Vec2, w: WorldDefinition): Vec2[] {
  if (distance(start, end) < 28 && clearRouteSegment(start, end, w)) return [copyPoint(end)];
  return findStreetRoute(start, end, w).slice(1);
}
const huntRoutes = new WeakMap<VehicleState, { wanted: GameState['wanted']; target: Vec2; action: string }>();
interface HuntTurnaround {
  wanted: GameState['wanted']; target: Vec2; origin: Vec2; steer: number; until: number; retryAt: number;
}
const huntTurnarounds = new WeakMap<VehicleState, HuntTurnaround>();

/** A reassigned patrol can back away from a stopped queue to turn. Every step
 * checks the rotating hull and predicted people/traffic before applying power. */
function huntTurnaroundInput(s: GameState, car: VehicleState, order: Readonly<PoliceHuntOrder>,
  turn: number, yielding: boolean, dt: number, w: WorldDefinition): GameInput | undefined {
  let memory = huntTurnarounds.get(car);
  if (memory && memory.wanted !== s.wanted) {
    huntTurnarounds.delete(car); memory = undefined; car.reverseTimer = 0;
  }
  const reversing = !!memory && memory.until > s.time && car.reverseTimer > 0;
  if (memory?.until && (!reversing || order.speed < 2 || distance(order.target, memory.target) > 12
    || distance(car, memory.origin) >= 4 || Math.abs(turn) < .7)) {
    memory.until = 0; car.reverseTimer = car.stuckTimer = 0; car.aiTimer = 0;
    return { ...EMPTY_INPUT, brake: 1 };
  }
  if (!reversing) {
    if (!yielding || order.speed < 2 || car.speed > .6 || Math.abs(turn) < 1.35
      || distance(car, order.target) < 8 || s.time < (memory?.retryAt ?? 0)) return;
    memory = { wanted: s.wanted, target: copyPoint(order.target), origin: copyPoint(car),
      steer: -Math.sign(turn) * .8, until: s.time + 2.4, retryAt: s.time + 6 };
    huntTurnarounds.set(car, memory); car.reverseTimer = 2.4; car.stuckTimer = 0;
  }
  const spec = vehicleSpec(car), forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  const horizon = 1.2, yaw = -memory!.steer * spec.turnRate * (2.4 / 6.5) * horizon;
  const reach = Math.max(2.8, Math.abs(forward) * horizon + forward * forward / (2 * spec.brakeForce) + .6);
  const middle = car.heading + yaw / 2;
  const rear = { x: car.x - Math.sin(middle) * reach, z: car.z + Math.cos(middle) * reach, heading: car.heading + yaw };
  if (!trafficManeuverClear(s, car, w, rear, horizon)) {
    memory!.until = 0; memory!.retryAt = s.time + 1.25; car.reverseTimer = car.stuckTimer = 0;
    return { ...EMPTY_INPUT, brake: 1 };
  }
  car.reverseTimer = Math.max(0, car.reverseTimer - dt);
  return { ...EMPTY_INPUT, steer: memory!.steer, throttle: forward > -2.2 ? -.28 : 0,
    brake: forward < -2.4 ? .85 : 0 };
}

function aiInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput {
  const civic = civicVehicleInput(s, car, dt, w); if (civic) return civic;
  const emergency = emergencyVehicleInput(s, car, dt, w);
  if (emergency) {
    // Released crews rejoin ordinary road rules; an active response retains
    // siren priority while the shared collision sensor still protects people.
    if (!car.siren) {
      const authority = trafficControlDecision(s, car, w, dt);
      const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
      if (forward >= authority.speedLimit - .1) emergency.throttle = 0;
      if (forward > authority.speedLimit + .15) emergency.brake = Math.max(emergency.brake, .85);
      if (authority.speedLimit < .35) { emergency.throttle = 0; emergency.brake = 1; emergency.handbrake = true; }
    }
    return emergency;
  }
  const containment = containmentVehicleInput(s, car); if (containment) return containment;
  const caseTransfer = openFileVehicleInput(s, car, dt, w); if (caseTransfer) return caseTransfer;
  const incident = worldIncidentVehicleInput(s, car, dt, w); if (incident) return incident;
  const racing = streetRaceInput(s, car, dt, w); if (racing) return racing;
  if (isAmbientTrafficDriver(car) && !scheduledRegionalBus(car.id)) return trafficInput(s, car, dt, w);
  const c = { ...EMPTY_INPUT }; if (car.health <= 0) return c; car.aiTimer -= dt;
  const civilStop = s.wanted.phase === 'clear' && s.trafficLaw?.stop?.patrolId === car.id ? s.trafficLaw.stop : undefined;
  const huntOrder = !civilStop && car.role === 'police' ? policeHuntOrder(s, car.id) : undefined;
  const patrolCircuit = s.trafficLaw?.patrolRoutes[car.id];
  if (car.role === 'police' && car.driver === 'police' && patrolCircuit && !civilStop &&
    (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown') && !car.policeCrew?.detached &&
    (!car.policeCrew || car.policeCrew.mode === 'aboard')) {
    car.siren = false;
    if (car.route !== patrolCircuit) { car.route = patrolCircuit; car.routeIndex = 0; car.stuckTimer = car.reverseTimer = 0; }
    return trafficInput(s, car, dt, w);
  }
  // Crown's crew: curbside stops, a calm route, a panicked run, then a sealed box.
  const armored = armoredDriving(s, car);
  if (armored === 'hold') { car.stuckTimer = 0; car.reverseTimer = 0; c.brake = 1; return c; }
  const rival = car.driver === 'rival', freight = s.vehicles.find(v => v.id === 'm02-freight');
  if (rival) {
    if (!freight || s.campaign.m02Complete || s.campaign.partnerRescued) { c.brake = .8; return c; }
    if (car.aiTimer <= 0) { car.route = routeTo(car, freight, w); car.routeIndex = 0; car.aiTimer = 1.25; }
  }
  if (car.role === 'police') {
    if (car.policeCrew?.detached || !civilStop && !policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, s.wanted.tier)) {
      car.siren = false; car.stuckTimer = 0; car.reverseTimer = 0; c.brake = 1; return c;
    }
    if (car.policeCrew && car.policeCrew.mode !== 'aboard') { c.brake = 1; return c; }
    if (!civilStop && (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown')) { car.siren = false; c.brake = 0.45; return c; }
    if (!civilStop && patrolExitForPursuit(s, car, activePosition(s), w)) {
      car.stuckTimer = 0; car.reverseTimer = 0; c.brake = 1; return c;
    }
    if (huntOrder) {
      const previous = huntRoutes.get(car);
      if (!previous || previous.wanted !== s.wanted || previous.action !== huntOrder.action ||
        distance(previous.target, huntOrder.target) > 9) car.aiTimer = 0;
    }
    if (car.aiTimer <= 0) {
      const subject = s.vehicles.find(candidate => candidate.id === civilStop?.vehicleId);
      const sees = civilStop && subject && patrolCanSee(s, car, subject, w);
      const destination = civilStop ? sees && subject
        ? { x: subject.x - Math.sin(subject.heading) * 8, z: subject.z + Math.cos(subject.heading) * 8 }
        : civilStop.lastSeen : patrolDestination(s, car, w);
      car.route = routeTo(car, destination, w); car.routeIndex = 0; car.aiTimer = civilStop ? .65 : 1.25;
      if (huntOrder) {
        huntRoutes.set(car, { wanted: s.wanted, target: copyPoint(destination), action: huntOrder.action });
        if (!car.route.length && distance(car, destination) > 4) policeHuntRouteFailed(s, car.id);
      }
    }
  }
  if (!car.route.length) { if (car.role === 'police') c.brake = 1; return c; }
  let target = car.route[Math.min(car.routeIndex, car.route.length - 1)];
  let skipped = 0;
  const ruralSpeed=car.role==='traffic'?countyCruiseSpeed(car.id):undefined;
  let stopSpeed=ruralSpeed===undefined?undefined:busStopSpeed(s,car);
  while (stopSpeed===undefined && distance(car, target) < (ruralSpeed ? Math.min(6,ruralSpeed*.72) : car.role === 'traffic' ? 8 : 10) && skipped++ < car.route.length) {
    if (car.role !== 'traffic' && car.routeIndex === car.route.length - 1) break;
    car.routeIndex = car.role === 'traffic' ? (car.routeIndex + 1) % car.route.length : Math.min(car.routeIndex + 1, car.route.length - 1);
    target = car.route[car.routeIndex];
    if(ruralSpeed!==undefined)stopSpeed=busStopSpeed(s,car);
  }
  if(stopSpeed===0){car.stuckTimer=0;car.reverseTimer=0;c.brake=1;return c;}
  const turn = angleDelta(Math.atan2(target.x - car.x, -(target.z - car.z)), car.heading); c.steer = clamp(turn * 1.65, -1, 1);
  const policing = car.role === 'police';
  const response = responseProfile(s.wanted.tier);
  const policeSpeed = civilStop ? Math.min(14, Math.max(5, (activeVehicle(s)?.speed ?? 0) + 2)) : huntOrder?.speed ?? (s.wanted.phase === 'search' ? response.searchSpeed
    : s.wanted.phase === 'alert' ? Math.min(12, response.driveSpeed) : response.driveSpeed);
  let desiredSpeed = (rival ? 14 : policing ? policeSpeed : armored ? armored.speed : ruralSpeed ?? 10.5) * clamp(1 - Math.abs(turn) * 0.45, 0.28, 1);
  if(stopSpeed!==undefined)desiredSpeed=Math.min(desiredSpeed,stopSpeed);
  const roadAuthority = car.driver === 'traffic' && car.role === 'traffic' ? trafficControlDecision(s, car, w, dt) : undefined;
  if (roadAuthority) desiredSpeed = Math.min(desiredSpeed, roadAuthority.speedLimit);
  if (policing) {
    const remaining = distance(car, target);
    if (car.routeIndex === car.route.length - 1) {
      desiredSpeed = Math.min(desiredSpeed, Math.sqrt(12 * Math.max(0, remaining - 3)));
      if (remaining < 3.5 && car.speed < .9) {
        car.stuckTimer = 0; car.reverseTimer = 0; c.brake = 1; return c;
      }
    } else {
      const next = car.route[car.routeIndex + 1];
      const corner = Math.abs(angleDelta(Math.atan2(next.x - target.x, target.z - next.z), car.heading));
      if (corner > .55) desiredSpeed = Math.min(desiredSpeed, 4.5 + Math.max(0, remaining - 5) * .6);
    }
  }
  if (rival && freight && distance(car, freight) < 7) desiredSpeed = Math.min(8, freight.speed + 1);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), spec = vehicleSpec(car);
  const stoppingRoom = policing ? Math.max(8, car.speed * 1.15 + car.speed * car.speed / 16) : 6;
  const scanAhead = spec.length / 2 + maxVehicleRadius + stoppingRoom, scanAcross = spec.width / 2 + maxVehicleRadius + .35;
  const scanRadius = Math.hypot(scanAhead, scanAcross);
  let yielding = roadAuthority?.holding ?? false;
  for (const other of s.vehicles) {
    if (other === car || isAirborne(other) || (rival && other === freight)) continue;
    const dx = other.x - car.x, dz = other.z - car.z;
    if (Math.abs(dx) > scanRadius || Math.abs(dz) > scanRadius) continue;
    const ahead = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx);
    if (ahead <= 0 || ahead >= scanAhead || across >= scanAcross) continue;
    const otherSpec = vehicleSpec(other), difference = other.heading - car.heading;
    const otherLength = Math.abs(Math.cos(difference)) * otherSpec.length / 2 + Math.abs(Math.sin(difference)) * otherSpec.width / 2;
    const otherWidth = Math.abs(Math.sin(difference)) * otherSpec.length / 2 + Math.abs(Math.cos(difference)) * otherSpec.width / 2;
    const clearance = spec.length / 2 + otherLength;
    if (ahead < clearance + stoppingRoom && across < spec.width / 2 + otherWidth + .35) {
      const gap = Math.max(0, ahead - clearance - (policing ? 2.25 + car.speed * .18 : .75));
      // A fleeing cash truck shoves through rather than waiting in line.
      const safeSpeed = policing ? Math.min(Math.sqrt(12 * gap), gap * 1.4) : armored && !armored.yieldToPeople ? Math.max(4, gap) * 2 : gap * 2;
      yielding ||= policing && safeSpeed < desiredSpeed;
      desiredSpeed = Math.min(desiredSpeed, safeSpeed);
    }
  }
  if (!s.player.vehicleId && !s.rail?.ride && (car.role === 'traffic' || armored?.yieldToPeople) && distanceToVehicle(s.player, car) < 4) {
    const dx=s.player.x-car.x,dz=s.player.z-car.z;
    // A person beside a stopped vehicle can stand on the pavement without holding the whole lane.
    const sweep=Math.min(1.1,Math.abs(turn)*spec.length*.28);
    if(dx*fx+dz*fz>=-spec.length*.5 && Math.abs(dx*fz-dz*fx)<spec.width*.5+.82+sweep)desiredSpeed=0;
  }
  if (policing) {
    // Patrol drivers brake for people as well as bodywork. An officer on foot
    // makes the arrest; a patrol car must not run down an unarmed suspect.
    const yieldToPerson = (person: Vec2) => {
      const dx = person.x - car.x, dz = person.z - car.z;
      const ahead = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx);
      if (ahead < -spec.length * .35 || ahead > scanAhead || across > spec.width / 2 + .95) return;
      const safeSpeed = Math.sqrt(12 * Math.max(0, ahead - spec.length / 2 - 1.7));
      yielding ||= safeSpeed < desiredSpeed;
      desiredSpeed = Math.min(desiredSpeed, safeSpeed);
    };
    if (!s.player.vehicleId && s.player.health > 0) yieldToPerson(s.player);
    for (const person of s.crowd) if (person.health > 0) yieldToPerson(person);
    for (const person of s.peds) if (person.health > 0 && person.mode !== 'riding' && person.mode !== 'safe') yieldToPerson(person);
  }
  const turnaround = huntOrder && huntTurnaroundInput(s, car, huntOrder, turn, yielding, dt, w);
  if (turnaround) return turnaround;
  if((car.role==='traffic' || policing && yielding) && desiredSpeed<.75 && car.speed<.9){
    car.stuckTimer=0;car.reverseTimer=0;c.brake=1;return c;
  }
  const forwardSpeed = car.vx * fx + car.vz * fz;
  c.throttle = forwardSpeed < desiredSpeed ? policing ? .62 : .75 : 0;
  c.brake = forwardSpeed > desiredSpeed + (policing ? .6 : 2) ? policing ? .85 : .65 : 0;
  if (roadAuthority) {
    // Scheduled buses use this follower. Its old 2m/s coast band let a bus roll
    // over a red bar even when the authority demanded a complete stop.
    const error = desiredSpeed - forwardSpeed;
    c.throttle = error > .05 ? clamp(error * .25 + .07, 0, .75) : 0;
    c.brake = error < -.15 ? clamp(-error * .38, .08, 1) : 0;
    if (desiredSpeed < .15) { c.throttle = 0; c.brake = 1; }
  }
  // Stuck means the driver wants to move and cannot. Queuing or a commanded stop is not failed navigation (#129).
  const queued = desiredSpeed < 1;
  car.stuckTimer = car.speed < 1 && !yielding && !queued ? car.stuckTimer + dt : 0;
  if (yielding || queued) car.reverseTimer = 0;
  if (car.stuckTimer > 2.4) {
    car.stuckTimer = 0;
    // Back out only along a swept, clear path to a valid pose, as civilian and race recovery do.
    const reach = spec.length / 2 + 2.6, steer = -c.steer * .7;
    for (const yaw of [0, -steer * spec.turnRate * (2.4 / 6.5) * 1.15]) {
      const middle = car.heading + yaw / 2;
      const rear = { x: car.x - Math.sin(middle) * reach, z: car.z + Math.cos(middle) * reach, heading: car.heading + yaw };
      if (!trafficManeuverClear(s, car, w, rear, 1.15)) { car.reverseTimer = 0; break; }
      car.reverseTimer = 1.15;
    }
  }
  if (car.reverseTimer > 0) { car.reverseTimer -= dt; c.throttle = -0.7; c.brake = 0; c.steer *= -0.7; }
  return c;
}

/** A small visible patrol presence exists before any offence. Replacing an
 * unseen civilian slot keeps the population ceiling and never pops in a unit. */
function streamTrafficPatrols(s: GameState, w: WorldDefinition, viewBounds?: ViewBounds): void {
  const law = trafficLawState(s), at = activePosition(s);
  for (const id of Object.keys(law.patrolRoutes)) if (!s.vehicles.some(car => car.id === id)) delete law.patrolRoutes[id];
  if (!w.streetFixtures || !trafficLawEnabled(s) || s.wanted.phase !== 'clear' || law.stop || s.time < law.nextPatrolAt) return;
  law.nextPatrolAt = s.time + 6;
  const live = s.vehicles.filter(car => !!law.patrolRoutes[car.id] && car.role === 'police' && car.health > 0 &&
    !car.damage?.burning && distance(car, at) < 230 && (car.driver === 'police' ||
      car.policeCrew?.members.some(member => member.health > 0 && member.state !== 'dead' && member.state !== 'missing')));
  if (live.length >= 2) return;
  const sources = s.vehicles.filter(car => isAmbientTrafficDriver(car) && !scheduledRegionalBus(car.id) &&
    car.health > 60 && car.route.length >= 3 && distance(car, at) > 65 && distance(car, at) < 190 &&
    (!viewBounds || outsideView(car, viewBounds)) && !s.workshop.cars.some(record => record.id === car.id) &&
    !s.lottery.ownedCars.includes(car.id) && !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id))
    .sort((a, b) => distance(a, at) - distance(b, at) || a.id.localeCompare(b.id));
  for (const source of sources.slice(0, 18)) {
    const jurisdiction = lowerCounty(source) || regionAt(source)?.id === 'upper' ? 'county' as const : 'city' as const;
    const serial = law.patrolSerial + 1, id = `traffic-patrol-${serial}`;
    const roll = ((Math.imul(serial + s.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const request = { jurisdiction, tier: 1, escalationAge: 0, activeModelIds: live.map(car => car.modelId), recentModelIds: [] };
    const model = selectPoliceVehicle(request, roll, model => {
      if (policeUnitProfile(model.id).agency !== jurisdiction) return false;
      const candidate = vehicle(id, model.kind, 'police', source, source.heading, model.id);
      return clearVehiclePlacement(candidate, s, w, undefined, source) && source.route.every((p, i) =>
        clearIndexedRouteSegment(p, source.route[(i + 1) % source.route.length], w, worldCollisionIndex(w), model.spec.width / 2 + .25));
    });
    if (!model) continue;
    const car = vehicle(id, model.kind, 'police', source, source.heading, model.id);
    law.patrolSerial = serial;
    car.route = law.patrolRoutes[id] = source.route.map(copyPoint); car.routeIndex = source.routeIndex;
    car.speed = Math.min(10, source.speed); car.vx = Math.sin(car.heading) * car.speed; car.vz = -Math.cos(car.heading) * car.speed;
    ensurePoliceCrew(car);
    const driver = ensureTrafficDriver(s, car);
    Object.assign(driver.profile, { kind: 'professional', speedFactor: .93, headway: 1.8, minGap: 2.2,
      patience: 18, temper: 0, acceleration: .6, comfortableBrake: 4.2 });
    s.vehicles.splice(s.vehicles.indexOf(source), 1, car);
    return;
  }
}

const pursuitSearch = new WeakMap<GameState, { wanted: GameState['wanted']; offset: number; retryAt: number;
  preference?: string; fallback?: boolean; view?: ViewBounds }>();
function spawnPursuit(s: GameState, w: WorldDefinition, active: number, viewBounds?: ViewBounds) {
  const p = activePosition(s), candidates: Vec2[] = [], index = worldCollisionIndex(w);
  const response = responseProfile(s.wanted.tier);
  const offCamera = (point: Vec2) => viewBounds
    ? outsideView(point, viewBounds)
    : distance(p, point) > 95;
  const heightened=s.highWater?.officerDown && districtAt(s.player.x,s.player.z)?.id==='blackglass';
  const desired = Math.max(1, Math.min(4, response.groundUnits + (heightened || s.highWater?.beat === 'clear' ? 1 : 0))
    - containmentReservedSlots(s));
  const authoredUnmarked = !s.city.freeRoam && (s.highWater?.beat === 'clear' || s.highWater?.beat === 'cordon' ||
    s.highWater?.officerDown && districtAt(s.wanted.lastKnown.x, s.wanted.lastKnown.z)?.id === 'blackglass' ||
    s.retaliation?.alarm && ['shops', 'clinic'].includes(s.retaliation.stage) || s.story.stage === 'm08_escape' || s.campaign.courtesy === 'escape');
  const assignments = groundPoliceAssignments(s), plan = policeDispatchPlan(s, assignments, !!authoredUnmarked);
  s.wanted.spawned = active >= desired;
  if (!plan) return;
  if (s.time < (s.wanted.nextDispatchAt ?? 0) || s.wanted.phase === 'search' || s.wanted.phase === 'cooldown') return;
  // A specialist relieves a lower-priority assignment only after that entire
  // vehicle is out of sight. Never add a fifth vehicle or erase a visible crew.
  const priority = plan.heavy ? 4 : plan.agency === 'military' ? 3 : plan.agency === 'swat' ? 2 : 1;
  const relief = active >= desired ? assignments.map(unit => unit.car).filter((car): car is VehicleState =>
    !!car && car.driver === 'police' && car.health > 0 && !policeCarHasFieldCrew(s, car) && !isContainmentVehicle(s, car) &&
    policeAssignmentPriority(car.modelId) < priority && distance(car, p) > 160 && offCamera(car))
    .sort((a, b) => policeAssignmentPriority(a.modelId) - policeAssignmentPriority(b.modelId) || distance(b, p) - distance(a, p))[0] : undefined;
  if (active >= desired && !relief) return;
  let search = pursuitSearch.get(s);
  if (!search || search.wanted !== s.wanted) {
    search = { wanted: s.wanted, offset: 0, retryAt: 0 }; pursuitSearch.set(s, search);
  }
  const preference = `${plan.agency}:${plan.heavy}`;
  if (search.preference !== preference) {
    search.preference = preference; search.offset = 0; search.retryAt = 0; search.fallback = false;
  }
  const viewChanged = !!viewBounds !== !!search.view || !!viewBounds && !!search.view &&
    (Math.abs(viewBounds.minX - search.view.minX) + Math.abs(viewBounds.maxX - search.view.maxX) +
      Math.abs(viewBounds.minZ - search.view.minZ) + Math.abs(viewBounds.maxZ - search.view.maxZ) > 8);
  if (!viewChanged && s.time < search.retryAt) return;
  search.view = viewBounds ? { ...viewBounds } : undefined;
  const district=regionAt(s.wanted.lastKnown);
  if(district){for(const road of district.roads)for(let i=1;i<road.nodes.length;i++){
    const a=road.nodes[i-1],b=road.nodes[i];candidates.push(a,{x:(a.x+b.x)/2,z:(a.z+b.z)/2});
  }}else{
  for (const x of w.roads.vertical) candidates.push({ x: x + 3, z: w.bounds.minZ + 10 }, { x: x - 3, z: w.bounds.maxZ - 10 });
  for (const z of w.roads.horizontal) candidates.push({ x: w.bounds.minX + 10, z: z - 3 }, { x: w.bounds.maxX - 10, z: z + 3 });
  for (const x of w.roads.vertical) for (let z = w.bounds.minZ + 10; z < w.bounds.maxZ - 10; z += 16) candidates.push({ x: x + 3, z });
  for (const z of w.roads.horizontal) for (let x = w.bounds.minX + 10; x < w.bounds.maxX - 10; x += 16) candidates.push({ x, z: z + 3 });
  if (lowerCounty(s.wanted.lastKnown) && isCountyWorld(w)) for (const road of COUNTY_ROADS) candidates.push(...road.nodes);
  }
  const possible = candidates.filter(v => (district || v.x <= COUNTY_EDGE || !isCountyWorld(w) || countySurface(v) !== 'field') && offCamera(v)
    && distance(v, p) >= response.spawnDistance && distance(v, s.wanted.lastKnown) >= response.spawnDistance
    && !blocked(v, 2.5, w, index) && s.vehicles.every(car => distance(car, v) > 7))
    .sort((a, b) => distance(a, s.wanted.lastKnown) - distance(b, s.wanted.lastKnown));
  if (search.offset >= possible.length) search.offset = 0;
  // A failed batch advances on the next tick, so an obstructed nearest road cannot
  // prevent a farther valid responder. Never build hundreds of routes in one frame.
  const batch = possible.slice(search.offset, search.offset + 24); search.offset += batch.length;
  const available = batch.map(position => ({ position, route: routeTo(position, s.wanted.lastKnown, w) }))
    .filter(candidate => candidate.route.length > 0)
    .sort((a, b) => routeDistance([a.position, ...a.route]) - routeDistance([b.position, ...b.route]));
  let added = 0;
  for (const { position, route } of available) {
    // Dispatch one unit at a time; a tier change never materializes a convoy.
    if (added >= 1) break;
    if (s.vehicles.some(car => distance(car, position) < 8)) continue;
    const roll = random(s);
    // Marr's chase is all unmarked sedans. Afterwards they work Municipal Core patrols too.
    const blueRoom = authoredUnmarked || !s.city.freeRoam && plan.agency === 'city' &&
      s.campaign.courtesy === 'done' && districtAt(position.x, position.z)?.id === 'municipal-core' && roll < .5;
    const id = `patrol-${s.tick}-${added}`;
    const first = route[0] ?? s.wanted.lastKnown;
    const heading = Math.atan2(first.x - position.x, position.z - first.z);
    const model = blueRoom ? vehicleDefinition(MARR_MODEL) : selectPoliceVehicle(plan.request, roll, model => {
      const profile = policeUnitProfile(model.id);
      if (!search.fallback && (profile.agency !== plan.agency || !!profile.heavyTransport !== plan.heavy)) return false;
      const modelPriority = policeAssignmentPriority(model.id);
      if (modelPriority > priority || relief && modelPriority <= policeAssignmentPriority(relief.modelId)) return false;
      const candidate = vehicle(id, model.kind, 'police', position, heading, model.id);
      if (!clearVehiclePlacement(candidate, s, w, index)) return false;
      if (model.spec.length < 5.8 && model.spec.width <= 2.3) return true;
      // Larger tactical bodies need their actual width through the approach,
      // instead of inheriting a sedan's clearance at their spawn point.
      const clearance = Math.max(NAVIGATION_CLEARANCE, model.spec.width / 2 + .18);
      const approach = [position, ...route.slice(0, 3)];
      return approach.slice(1).every((point, i) => clearIndexedRouteSegment(approach[i], point, w, index, clearance));
    });
    if (!model) continue;
    const car = vehicle(id, model.kind, 'police', position, heading, model.id);
    if (!clearVehiclePlacement(car, s, w, index)) continue;
    if (!relief && s.vehicles.length >= vehiclePopulationLimit(w)) {
      // Only genuinely disposable ambient traffic or parked cars make room; with none, the dispatch waits.
      const disposable = s.vehicles.findIndex(car => !reservedVehicle(s, car) && !policeCarHasFieldCrew(s, car) && (car.role === 'traffic' || car.role === 'parked') && !isHelicopter(car) && !isWatercraft(car) && offCamera(car));
      if (disposable < 0) break;
      s.vehicles.splice(disposable, 1);
    }
    if (relief) { s.vehicles = s.vehicles.filter(unit => unit !== relief); active--; }
    ensurePoliceCrew(car);
    car.siren = true; car.route = route; s.vehicles.push(car); added++;
    rememberPoliceDispatch(s, model.id);
    const profile = policeUnitProfile(model.id);
    if (profile.agency === 'swat' || profile.agency === 'military')
      emit(s, 'pursuit', 'police_specialist_dispatched', { ref: car.id, text:
        profile.heavyTransport ? 'Military police transport inbound. Eight-person crew.' :
          `${profile.agency === 'swat' ? 'SWAT' : 'Military police'} response inbound · ${model.name}.` });
  }
  if (added) {
    s.wanted.nextDispatchAt = s.time + response.backupInterval;
    search.offset = 0; search.fallback = false;
  } else if (search.offset >= possible.length) {
    // First exhaust the preferred vehicle's physical approaches. A second
    // bounded pass can fill the slot with a smaller eligible unit. A narrow
    // street must not leave all future backup waiting for a truck that cannot fit.
    search.fallback = priority > 1 && !search.fallback;
    search.offset = 0; search.retryAt = s.time + (search.fallback ? .2 : 1);
  }
  // A wide or zoomed-out camera may expose every valid lane. Retry later instead
  // of materializing a responder in view or claiming that a missing unit exists.
  s.wanted.spawned = active + added >= desired;
}
function beginPursuit(s: GameState, tier = 1, reportedAt = activePosition(s), mode: 'scripted' | 'observed' = 'scripted') {
  tier = Math.max(1, Math.min(5, Math.floor(tier)));
  const response = responseProfile(tier);
  if (s.wanted.phase !== 'clear') {
    // A fresh offence can strengthen an existing response, never reset its
    // dispatch clock or erase the threat and evidence already known to police.
    const wanted = s.wanted;
    // An authored chase can take ownership of an existing systemic alert.
    // It must retain its staged vehicle and mission-specific escape conditions.
    if (mode === 'scripted') { wanted.identity = undefined; wanted.hunt = undefined; }
    if (tier > wanted.tier) {
      wanted.tier = tier; wanted.spawned = false;
      if (wanted.phase !== 'alert')
        wanted.nextDispatchAt = Math.max(wanted.nextDispatchAt ?? 0, s.time + response.backupInterval);
    }
    wanted.lastKnown = copyPoint(reportedAt); wanted.reportedAt = s.time;
    if (wanted.phase === 'cooldown') {
      wanted.phase = 'search'; wanted.searchDuration = pursuitSearchDuration(wanted.tier, !!wanted.identity); wanted.timer = wanted.searchDuration;
    }
    return;
  }
  const delay = s.city.freeRoam || s.mission.completed ? response.dispatchDelay : 0;
  s.wanted = { phase: 'alert', tier, timer: 3.25, alertDuration: 3.25,
    dispatchIn: delay, dispatchTotal: delay, nextDispatchAt: s.time + delay,
    elapsed: 0, lostTimer: 0, captureTimer: 0, reportedAt: s.time, lastKnown: copyPoint(reportedAt), spawned: false };
  emit(s, 'pursuit', 'pursuit_alert');
  for (const car of s.vehicles) if (car.driver === 'police')
    car.siren = !!car.flight || !!car.marine || policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, tier);
}
/** Physical observations stay separate from recognition so new crimes remain observable. */
function policeSightObservations(s: GameState, w: WorldDefinition): PoliceSightObservation[] {
  const target = activePosition(s), observations: PoliceSightObservation[] = [];
  const tier = Math.max(1, s.wanted.tier); // Civil traffic stops also have active observers.
  for (const car of s.vehicles) {
    if (car.driver !== 'police' || car.health <= 0) continue;
    const kind = isHelicopter(car) ? 'air' : isWatercraft(car) ? 'marine' : 'ground';
    if (kind === 'ground' && (car.policeCrew?.detached ||
      !policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, tier))) continue;
    observations.push({ id: car.id, kind, x: car.x, z: car.z,
      visible: kind === 'air' ? helicopterCanSee(s, car, w) : kind === 'marine'
        ? marineCanSee(s, car, w) : patrolCanSee(s, car, target, w) });
  }
  for (const officer of s.peds) {
    if (!officer.pursuit?.carId || officer.pursuit.action === 'return' ||
      !policeAgencyMayRespond(officer.pursuit.agency ?? 'city', tier)) continue;
    observations.push({ id: officer.id, kind: 'foot', x: officer.x, z: officer.z,
      visible: officerCanSee(s, officer, target, w) });
  }
  return observations;
}
interface TransferEvidence { before: SuspectObservation; visible: boolean }
function observeTransfer(s: GameState, w: WorldDefinition): TransferEvidence | undefined {
  if ((!s.wanted.identity || s.wanted.phase === 'clear') && !s.trafficLaw?.stop) return;
  return { before: snapshotSuspect(s), visible: policeSightObservations(s, rateCollisionWorld(s, playableWorld(s, w)))
    .some(observer => observer.visible) };
}
function finishObservedTransfer(s: GameState, w: WorldDefinition, transfer: TransferEvidence | undefined): void {
  if (!transfer) return;
  // A view of the roof after entry is not a sighting of the hidden driver.
  // Seeing the exposed person after an exit does connect them to the old car.
  const observed = transfer.visible || !s.player.vehicleId &&
    policeSightObservations(s, rateCollisionWorld(s, playableWorld(s, w))).some(observer => observer.visible);
  const stop = s.trafficLaw?.stop;
  if (observed && stop && s.wanted.phase === 'clear') {
    stop.suspect = snapshotSuspect(s);
    stop.lastSeen = copyPoint(stop.suspect.at); stop.lastSeenAt = stop.suspect.observedAt;
  }
  // Seeing an exposed driver leave also identifies the previously unconfirmed car.
  if (observed) recordSuspectEvidence(s, transfer.before, 'transfer');
  recordObservedTransfer(s, observed, (key, extra) => emit(s, 'pursuit', key, extra));
}
function trafficLawHooks(s: GameState, w: WorldDefinition): TrafficLawHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    escalate(tier, reportedAt, visible, evidence) {
      beginPursuit(s, tier, reportedAt, 'observed');
      const first = evidence?.original ?? evidence?.latest;
      if (first) s.wanted.identity = createPoliceIdentification(first, 'police');
      if (evidence?.latest) recordSuspectEvidence(s, evidence.latest, 'police');
      s.wanted.dispatchIn = 0; s.wanted.dispatchTotal = 0;
      s.wanted.phase = visible ? 'pursuit' : 'search';
      s.wanted.lastKnown = copyPoint(reportedAt);
      s.wanted.reportedAt = Math.min(s.time, evidence?.latest?.observedAt ?? first?.observedAt ?? s.time);
      s.wanted.searchDuration = pursuitSearchDuration(tier, !!s.wanted.identity);
      s.wanted.timer = visible ? 0 : s.wanted.searchDuration;
      s.wanted.sightTimer = visible ? 1 : 0;
      if (visible) recordPatrolSighting(s.wanted, reportedAt, s.time);
      for (const car of s.vehicles) if (car.driver === 'police') { car.siren = true; car.aiTimer = 0; }
    },
    arrest(officer) {
      const ride = activeVehicle(s);
      if (ride) {
        const stop = s.trafficLaw?.stop, door = stop && trafficOfficerDoor(s, stop, w);
        if (!door || !exitVehicle(s, w, true, door)) return false;
      }
      subduePlayer(s, officer, false, (type, key, extra) => emit(s, type, key, extra));
      return s.recoveryTimer > 0 && (s.recoveryReason === 'arrested' || s.recoveryReason === 'taken');
    },
  };
}

/** UI and remappable/controller interaction share the same validated transaction. */
export function performTrafficStopAction(s: GameState, action: TrafficStopAction, w: WorldDefinition): boolean {
  return performTrafficAction(s, action, playableWorld(s, w), trafficLawHooks(s, playableWorld(s, w)));
}

function updatePursuit(s: GameState, dt: number, w: WorldDefinition, stopped: boolean, viewBounds?: ViewBounds) {
  const wanted = s.wanted;
  observePoliceDispatch(s);
  const p = activePosition(s);
  const partnerContact = noScriptPartnerPoliceContact(s, w);
  const partnerObservers = new Set(partnerContact?.observers.map(observer => observer.id) ?? []);
  // Resolve a real renewed contact before the cooldown's return-to-car branch
  // can retire its observer. This does not acquire the controlled person's body.
  const partnerReacquired = partnerObservers.size > 0 && s.recoveryTimer <= 0 && s.player.health > 0 &&
    (wanted.phase === 'search' || wanted.phase === 'cooldown');
  if (partnerReacquired) {
    wanted.phase = 'pursuit'; wanted.timer = 0; wanted.lostTimer = 0;
    recordPatrolSighting(wanted, partnerContact!.suspect.at, s.time);
    emit(s, 'pursuit', 'pursuit_reacquired');
  }
  if (!wanted.identity && partnerContact && partnerObservers.size)
    wanted.identity = createPoliceIdentification(partnerContact.suspect, 'police');
  if (s.recoveryTimer <= 0 && s.player.health > 0 && wanted.identity) {
    const observations = policeSightObservations(s, w);
    // Scrutiny still belongs exclusively to the controlled person's actual
    // appearance. A visible partner cannot identify their unseen replacement car.
    stepPoliceIdentification(s, dt, observations, (key, extra) => emit(s, 'pursuit', key, extra));
    const playerContacts = new Set(observations.filter(observer => observer.visible && policeIdentifies(s, observer.id))
      .map(observer => observer.id));
    if (!playerContacts.size && partnerContact && partnerObservers.size)
      recordSuspectEvidence(s, partnerContact.suspect, 'police');
    const contacts = new Set([...playerContacts, ...partnerObservers]);
    // Completion is measured after physical vehicle movement. Planning a goal
    // never counts as checking it, and a blocked approach stays unsearched.
    for (const car of s.vehicles) {
      if (car.role !== 'police' || car.driver !== 'police' || car.flight || car.marine ||
        car.health <= 0 || car.damage?.burning || isContainmentVehicle(s, car)) continue;
      const order = policeHuntOrder(s, car.id); if (!order) continue;
      const arrived = distance(car, order.target) < 3.8 && car.speed < 1.1;
      reportPoliceHuntProgress(s, car.id, { at: car, dt, arrived, scanning: arrived && !contacts.has(car.id),
        blocked: !arrived && car.route.length === 0 });
    }
    const subject = snapshotSuspect(s);
    // The planner only receives a suspect sample after physical sight AND
    // recognition. A hidden replacement car never becomes a tactical target.
    stepPoliceHunt(s, dt, w, observations.map(observer => ({ ...observer,
      visible: observer.visible || partnerObservers.has(observer.id),
      suspect: playerContacts.has(observer.id) ? subject
        : partnerObservers.has(observer.id) ? partnerContact!.suspect : undefined,
    })), (key, extra) => emit(s, 'pursuit', key, extra));
  } else wanted.hunt = undefined;
  stepPoliceContainment(s, dt, w, containmentHooks(s, w), viewBounds);
  wanted.captureTimer = 0; wanted.arrestingOfficerId = undefined;
  const officers = s.peds.filter(actor => !!actor.pursuit?.carId);
  const farFromScene = (actor: Vec2) => distance(actor, p) > 115 &&
    (!partnerContact || distance(actor, partnerContact.actor) > 115) && (!viewBounds || outsideView(actor, viewBounds));
  const gone = new Set(officers.filter(farFromScene));
  const playerCar = activeVehicle(s);
  for (const officer of officers) {
    if (s.recoveryTimer > 0 || s.player.health <= 0) break;
    if (!gone.has(officer) && stepFootOfficer(s, officer, playerCar, stopped, dt, w,
      (type, key, extra) => emit(s, type, key, extra), door => exitVehicle(s, w, true, door))) gone.add(officer);
  }
  if (gone.size) s.peds = s.peds.filter(actor => !gone.has(actor));
  updatePoliceCrews(s, dt, w, (type, key, extra) => emit(s, type, key, extra));
  if (s.recoveryTimer > 0 || s.player.health <= 0 || wanted.phase === 'clear') return;
  if ((wanted.dispatchIn ?? 0) > 0) {
    wanted.dispatchIn = Math.max(0, wanted.dispatchIn! - dt);
    return;
  }
  const activeGroundPatrol = (car: VehicleState) => car.role === 'police' && car.health > 0 &&
    car.driver === 'police' && !isHelicopter(car) && !isWatercraft(car) &&
    !car.policeCrew?.detached &&
    policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, wanted.tier);
  let police = s.vehicles.filter(activeGroundPatrol);
  if (partnerReacquired) for (const car of police) { car.siren = true; car.aiTimer = 0; }
  const aerialSight = s.vehicles.some(car => isHelicopter(car) && policeIdentifies(s, car.id) && helicopterCanSee(s, car, w));
  const marineUnits = s.vehicles.filter(car => isWatercraft(car) && car.driver === 'police' && car.health > 0 && !car.marine?.retiring);
  const marineSight = marineUnits.some(car => policeIdentifies(s, car.id) && marineCanSee(s, car, w));
  const footUnits = s.peds.filter(actor => !!actor.pursuit?.carId && actor.health > 0 && actor.mode !== 'downed' &&
    actor.pursuit.action !== 'return' && policeAgencyMayRespond(actor.pursuit.agency ?? 'city', wanted.tier));
  const marineBudget = wanted.tier <= 2 ? marineUnits.filter(car => distance(car, wanted.lastKnown) < 180).length : 0;
  let units = groundPoliceAssignments(s).length + marineBudget;
  // A dispatched officer and their empty car count as one unit, including on a return to the car.
  const report = policeHuntEvidence(s);
  const knownWaterSuspect = report
    ? report.subject.kind === 'vehicle' && report.subject.body === 'watercraft' || !!marineWaterAt(report.at)
    : policeIdentifies(s) ? isWatercraft(playerCar) || !!s.player.swimming : !!marineWaterAt(wanted.lastKnown);
  // Ground response is a maintained count, not a finite dispatch: every alert or
  // pursuit tick recounts live assignments against the tier's complement, so a
  // disabled patrol or removed crew reopens its slot. Replacement stays bounded
  // by backupInterval, off-camera placement and the four-vehicle cap; search and
  // cooldown dispatch nothing, and wanted.spawned only reports a full complement.
  if ((wanted.phase === 'alert' || wanted.phase === 'pursuit') && !knownWaterSuspect) {
    spawnPursuit(s, w, units, viewBounds);
    police = s.vehicles.filter(activeGroundPatrol);
    units = groundPoliceAssignments(s).length + marineBudget;
  }
  const marineResponse = marineSight || knownWaterSuspect && marineUnits.length > 0;
  const witnesses = police.filter(car => policeIdentifies(s, car.id) && patrolCanSee(s, car, p, w));
  const footWitnesses = !isAirborne(playerCar) ? footUnits.filter(officer => policeIdentifies(s, officer.id) && officerCanSee(s, officer, p, w)) : [];
  const visible = aerialSight || marineSight || witnesses.length > 0 || footWitnesses.length > 0;
  const nearOfficer = witnesses.some(car => distance(car, p) < 8) || footWitnesses.some(officer => distance(officer, p) < 6);
  wanted.sightTimer = visible ? Math.min(1, (wanted.sightTimer ?? 0) + dt) : 0;
  const seen = visible && (nearOfficer || (wanted.sightTimer ?? 0) >= .6 ||
    wanted.phase === 'pursuit' && s.time - (wanted.sightedAt ?? -Infinity) < .75);
  const partnerSeen = partnerObservers.size > 0 && partnerContact && partnerContact.actor.health > 0 && !partnerContact.actor.vehicleId;
  const seenAt = seen ? p : partnerSeen ? partnerContact.suspect.at : undefined;
  wanted.elapsed += dt;
  if (wanted.phase === 'alert') {
    if (seenAt) recordPatrolSighting(wanted, seenAt, s.time);
    // A lack of safe spawn lanes must not leave an escapable report permanently
    // stuck on the HUD. Dispatch can time out into an ordinary area search.
    // Once the response has started, losing its only unit cannot freeze the
    // alert clock and keep a stale report active until replacement arrives.
    const responding = units > 0 || marineResponse || aerialSight || wanted.spawned ||
      wanted.timer < (wanted.alertDuration ?? 3.25);
    if (!responding && wanted.elapsed < 8) return;
    wanted.timer = Math.max(0, wanted.timer - dt);
    if (wanted.timer <= 0) { wanted.phase = 'pursuit'; wanted.timer = 0; emit(s, 'pursuit', 'pursuit_active'); }
    return;
  }
  if (seenAt) {
    recordPatrolSighting(wanted, seenAt, s.time); wanted.lostTimer = 0;
    if (wanted.phase === 'search' || wanted.phase === 'cooldown') {
      wanted.phase = 'pursuit'; wanted.timer = 0;
      for (const car of police) { car.siren = true; car.aiTimer = 0; }
      emit(s, 'pursuit', 'pursuit_reacquired');
    }
  } else wanted.lostTimer += dt;
  if (wanted.phase === 'pursuit') {
    const response = responseProfile(wanted.tier);
    if (wanted.lostTimer > response.lostSightDelay && wanted.elapsed > 11) {
      wanted.phase = 'search'; wanted.searchDuration = pursuitSearchDuration(wanted.tier, !!wanted.identity);
      wanted.timer = wanted.searchDuration; wanted.sightTimer = 0;
      emit(s, 'pursuit', 'pursuit_searching');
    }
  } else if (wanted.phase === 'search') {
    wanted.timer = Math.max(0, wanted.timer - dt); if (wanted.timer <= 0) { wanted.phase = 'cooldown'; wanted.timer = 2; }
  } else if (wanted.phase === 'cooldown') {
    wanted.timer = Math.max(0, wanted.timer - dt);
    if (wanted.timer <= 0) {
      s.wanted = clearWanted(p); s.stats.pursuitsEscaped++;
      for (const car of s.vehicles) if (car.driver === 'police' || car.role === 'police' || car.role === 'marine-police') car.siren = false;
      emit(s, 'pursuit', 'pursuit_cleared');
      secureHoldup(s, holdupHooks(s, w));
      if (s.retaliation?.alarm && !s.retaliation.escaped && ['shops','clinic'].includes(s.retaliation.stage)) {
        s.retaliation.escaped = true;
        captureCheckpoint(s,w);
        emit(s,'mission','m11_checkpoint');
      }
      if (s.mission.stage === 'escape') { setStage(s, 'return'); captureCheckpoint(s, w); }
      if (!s.city.freeRoam) courtesyPursuitCleared(s, { checkpoint: () => captureCheckpoint(s, w), emit: (type, key, extra) => emit(s, type, key, extra) });
    }
  }
  if (wanted.phase === 'pursuit' || wanted.phase === 'search') for (const car of police) {
    if (car.speed > .8) continue;
    const door = patrolExitForPursuit(s, car, p, w);
    if (door) deployFootOfficer(s, car, door, (type, key, extra) => emit(s, type, key, extra));
  }
}
/** The one rule for whether the player may take a vehicle, whatever the distance: boarding and
 * city contract assignment both use it. Locked, reserved and crewed vehicles never qualify. */
function boardingAllowed(s: GameState, car: VehicleState): boolean {
  const returned=s.story.stage==='m06_sign'||s.story.stage==='m06_meal' || s.rewardLedger.includes('m06_pay');
  const dockPrep=s.retaliation?.stage==='cab'||s.retaliation?.stage==='taking';
  const kianAtMarket=mercerLaneOpen(s)&&s.protagonists.active==='kian';
  // A Crown truck on a run is locked from inside: the crew never open a door for anyone.
  return car.id !== s.armored.run?.vehicleId && !(kianAtMarket&&car.id===SUPPLIER_TRUCK) && car.id!==FRIDAY.van.id && !(car.id===FRIDAY.lift.id && !fridayHandling(s)) && !(car.id==='end-escort'&&s.regional?.finale?.beat==='bConvoy') && car.id !== s.businesses.active?.serviceVehicleId && !(car.id===sedanId && s.highWater?.beat==='pursuit') && !(s.highWater?.beat==='commute' && car.id!==poolId) && !(dockPrep && (car.id===YARD.lift.id||car.id===YARD.van.id)) && !(returned && (car.id===REPO_CAR || car.id===SUPPLIER_TRUCK)) && car.health > 0 && (!isHelicopter(car) || helicopterAltitude(car) < .15 && !!car.flight?.grounded) && car.driver !== 'police' && car.driver !== 'mara' && car.driver !== 'kian' && car.role !== 'police';
}
/** Road contracts run on wheels: no aircraft or boats, and nothing boarding would refuse. */
const roadContractVehicle = (s: GameState) => (car: VehicleState) =>
  !isHelicopter(car) && !isWatercraft(car) && !unclaimedStreetService(s, car)
    && (car.id === s.player.vehicleId || boardingAllowed(s, car));
/** A foot path that passes through no other vehicle's body; airborne aircraft never block. */
function clearOfVehicles(s: GameState, a: Vec2, b: Vec2, own?: VehicleState): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.max(1, Math.ceil(length / .5));
  const near = s.vehicles.filter(other => other !== own && !isAirborne(other) && distance(other, a) < length + maxVehicleRadius + 1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    if (near.some(other => pointVehicleContact(p, .3, other))) return false;
  }
  return true;
}
/** A car is boardable from a door the player can actually walk to: clear of walls and other cars. */
function reachableDoor(s: GameState, car: VehicleState, w: WorldDefinition): boolean {
  if (distanceToVehicle(s.player, car) < .9) return true;
  return vehicleExitPositions(car, 1.4, 2.4).some(door => distance(s.player, door) < 4.2
    && clearFootSegment(s.player, door, w, .1) && clearOfVehicles(s, s.player, door, car));
}
function nearestEnterable(s: GameState, w: WorldDefinition, groundOnly = false) {
  w = rateCollisionWorld(s, w);
  const vessel = groundOnly ? undefined : nearbyBoardableWatercraft(s, w);
  if (vessel || s.player.swimming) return vessel;
  return s.vehicles.filter(car => boardingAllowed(s, car) && car.speed < 5 && distanceToVehicle(s.player, car) < 3.8 && reachableDoor(s, car, w))
    .filter(car => !groundOnly || !isHelicopter(car) && !isWatercraft(car) && car.role !== 'mission')
    .sort((a, b) => {
      const da=distanceToVehicle(s.player,a), db=distanceToVehicle(s.player,b);
      const ticketDoor=(car:VehicleState,d:number)=>car.id===s.story.ride && d<1.7 ? 1 : 0;
      return ticketDoor(b,db)-ticketDoor(a,da) || da-db;
    })[0];
}
function exitVehicle(s: GameState, w: WorldDefinition, quiet = false, arrestExit?: Vec2) {
  const car = activeVehicle(s); if (!car) return false;
  if (isWatercraft(car)) {
    if (car.speed > 3) { if (!quiet) emit(s, 'vehicle', 'marine_slow_exit', { text: 'Slow below 6 knots before leaving the helm.' }); return false; }
    const exit = watercraftExitPosition(s, car);
    if (!exit) { if (!quiet) emit(s, 'vehicle', 'marine_exit_blocked', { text: 'The side is blocked. Move the hull clear before disembarking.' }); return false; }
    const transfer = observeTransfer(s, w);
    Object.assign(s.player, exit.position, { heading: car.heading, vehicleId: null, swimming: exit.swimming, swimStamina: 1 });
    if (exit.swimming) { s.arsenal.equipped = 'unarmed'; s.combat.equipped = 'unarmed'; }
    car.driver = null; car.role = 'parked'; car.siren = false;
    const marine = ensureWatercraft(car); marine.throttle = 0; marine.moored = !exit.swimming;
    if (marine.moored) { car.vx = 0; car.vz = 0; car.speed = 0; }
    s.foot.dodgeTimer = 0;
    emit(s, 'vehicle', 'exit_vehicle', { ref: car.id, x: car.x, z: car.z });
    emit(s, 'vehicle', exit.swimming ? 'marine_swim' : 'marine_ashore', { ref: car.id,
      text: exit.swimming ? 'W/A/S/D swim · Shift fast stroke · E boards a slow vessel or climbs a dock ladder.' : 'Vessel secured. Your boat remains at this berth.' });
    finishObservedTransfer(s, w, transfer);
    return true;
  }
  if (isHelicopter(car) && (helicopterAltitude(car) > .15 || !ensureHelicopter(car).grounded || Math.abs(car.flight!.verticalSpeed) > .2)) {
    if (!quiet) emit(s, 'vehicle', 'helicopter_land_to_exit', { text: 'Land on clear ground before leaving the helicopter.' }); return false;
  }
  if (car.speed > (isHelicopter(car) ? 2 : 8)) { if (!quiet) emit(s, 'vehicle', 'slow_to_exit', { text: 'Slow down before getting out.' }); return false; }
  const candidates = arrestExit ? [arrestExit] : vehicleExitPositions(car);
  // A disabled vehicle cannot maneuver away from a blocked door. Search a bounded
  // ring for a nearby exit, while retaining line of sight so walls are not crossed.
  if (!arrestExit && (car.health <= 0 || car.damage?.burning)) for (const radius of [3.2, 4.8, 6]) for (let i = 0; i < 12; i++) {
    const angle = car.heading + i * Math.PI / 6; candidates.push({ x: car.x + Math.sin(angle) * radius, z: car.z - Math.cos(angle) * radius });
  }
  const physical = rateCollisionWorld(s, w);
  // The route from the seat to the exit must also clear every other vehicle's body, not just its endpoint.
  const safe = candidates.find(p => !blocked(p, 0.65, physical) && clearFootSegment(car, p, physical, .1)
    && s.vehicles.every(other => isAirborne(other) || !pointVehicleContact(p, .65, other)) && clearOfVehicles(s, car, p, car));
  if (!safe) { if (!quiet) emit(s, 'vehicle', 'exit_blocked', { text: 'The door is blocked. Move into open space.' }); return false; }
  const transfer = observeTransfer(s, w);
  s.player.vehicleId = null; s.player.x = safe.x; s.player.z = safe.z; s.player.heading = car.heading; car.driver = null;
  if (!arrestExit && !companionExitVehicle(s, car, w, (type, key, extra) => emit(s, type, key, extra))) {
    s.recoveryTimer = 1.4; s.recoveryReason = 'worker_trapped';
    emit(s, 'recovery', 'worker_down', { text: 'No safe exit for Kian. Returning both of you to the checkpoint.' });
  }
  // Aircraft have their own persistent fleet; road-parking and abandoned-car stories cannot claim them.
  const listing = listedCar(s, car.id);
  if (!isHelicopter(car) && !listing) { rememberParked(s,car); rememberRareWreck(s,car); }
  if(!isHelicopter(car) && s.highWater && (s.highWater.beat==='witness'||s.highWater.beat==='file') && car.health>0)s.highWater.presentCar=snapshotVehicle(car,1);
  if (car.role === 'traffic') car.role = 'parked';
  emit(s, 'vehicle', 'exit_vehicle', { ref: car.id, x: car.x, z: car.z });
  finishObservedTransfer(s, w, transfer);
  if (listing) classifiedsExit(s, car, classifiedsHooks(s, w));
  return true;
}
function enterVehicle(s: GameState, car: VehicleState, w: WorldDefinition) {
  if (isWatercraft(car)) {
    const companionReason = marineCompanionReason(s);
    if (companionReason) { emit(s, 'companion', 'marine_companion_wait', { text: companionReason }); return; }
    const transfer = observeTransfer(s, w);
    const previous = activeVehicle(s), skipper = car.driver, police = car.role === 'police' || car.modelId === 'vesper-police-boat';
    const marine = ensureWatercraft(car), hijacked = skipper === 'traffic' || skipper === 'police';
    if (previous && previous !== car) { previous.driver = null; previous.role = 'parked'; previous.siren = false; }
    displaceMarineSkipper(s, car);
    const firstClaim = !marine.claimed && !marine.temporary;
    const retained = s.vehicles.filter(v => isWatercraft(v) && (v.marine?.claimed || MARINAS.some(dock => v.id === `marine-${dock.id}`)));
    const temporary = !marine.claimed && !retained.includes(car) && retained.length >= MARINE_RETAINED_LIMIT;
    marine.claimed = !temporary; marine.temporary = temporary;
    marine.moored = false; marine.retiring = false; marine.panicTimer = 0;
    car.driver = 'player'; car.role = 'parked'; car.route = []; car.aiTimer = 0;
    car.siren = false; car.traffic = undefined;
    Object.assign(s.player, copyPoint(car), { heading: car.heading, vehicleId: car.id, swimming: false, swimStamina: 1 });
    s.foot.dodgeTimer = 0; s.foot.sneaking = false;
    emit(s, 'vehicle', 'enter_vehicle', { text: car.name, ref: skipper ? 'engine-running' : undefined });
    emit(s, 'vehicle', 'marine_boarded', { ref: car.id, text: `${hijacked ? 'Helm taken. ' : ''}W/S throttle & reverse · A/D helm · Space water brake · E leave or board alongside.` });
    finishObservedTransfer(s, w, transfer);
    if (temporary && firstClaim) emit(s, 'vehicle', 'marine_temporary_use', { ref: car.id,
      text: `Temporary use · Your ${MARINE_RETAINED_LIMIT} retained vessels are safe. This boat is saved while you use it and reclaimed after you leave it behind.` });
    if (hijacked || police && firstClaim) {
      const tier = Math.max(police ? 2 : 1, s.wanted.tier);
      const systemic = s.wanted.phase === 'clear' && cityCanStart(s, false, true, true) && !s.city.active;
      if (s.wanted.phase === 'clear' || tier > s.wanted.tier) beginPursuit(s, tier, activePosition(s), 'observed');
      else { s.wanted.lastKnown = copyPoint(car); s.wanted.lostTimer = 0; }
      const evidence = snapshotSuspect(s);
      if (systemic) s.wanted.identity = createPoliceIdentification(evidence, 'crime');
      recordSuspectEvidence(s, evidence, 'crime');
      for (const vessel of s.vehicles) if (vessel.marine && vessel !== car && vessel.driver === 'traffic' && distance(vessel, car) < 60) vessel.marine.panicTimer = 12;
      emit(s, 'pursuit', 'marine_theft', { text: police ? 'Police launch stolen. Marine patrol is intercepting.' : 'Skipper reports a hijacking. Harbor patrol is responding.' });
    }
    return;
  }
  if(car.id===COACH_ID){countyInteract(s,countyHooks(s,w));return;}
  if (listedCar(s, car.id)) {
    const reason = classifiedEntryBlocked(s, car, classifiedsHooks(s, w));
    if (reason) { emit(s, 'vehicle', 'classifieds_keys', { text: reason, ref: car.id }); return; }
  }
  if (car.id === REPO_CAR && repoGuardHoldsKeys(s)) {
    emit(s, 'mission', 'story_note', { text: 'The bodyguard still has the Meridian’s keys.' }); return;
  }
  if (!s.city.freeRoam && car.id === 'crown' && awaitingTicket(s.mission.stage) && s.city.active?.vehicleId !== 'crown') { emit(s, 'vehicle', 'finish_delivery', { text: 'You need Denny’s signed repo ticket.' }); return; }
  if (!s.city.freeRoam && car.id === s.sideJob.carId && !s.sideJob.active) { emit(s, 'vehicle', 'repo_ticket_needed', { text: dispatchOffice(s.regional).clerk+' has the dispatch slip at '+dispatchOffice(s.regional).name+'.' }); return; }
  if (!s.city.freeRoam && car.id === 'crown' && s.mission.stage === 'collect') captureCheckpoint(s, w);
  const helicopter = isHelicopter(car) ? ensureHelicopter(car) : undefined;
  const reportTheft = helicopter && !helicopter.claimed;
  if (helicopter) helicopter.claimed = true;
  const alreadyRunning = car.driver !== null;
  const transfer = observeTransfer(s, w);
  const entryWorld = rateCollisionWorld(s, playableWorld(s, w));
  if (!claimCivicVehicle(s, car, entryWorld) || !claimWorldIncidentVehicle(s, car, entryWorld)
    || car.role === 'emergency' && !claimEmergencyVehicle(s, car, entryWorld)) {
    emit(s, 'vehicle', 'exit_blocked', { text: 'Clear a door for the crew before taking this vehicle.' });
    return;
  }
  claimStreetRaceVehicle(s, car.id);
  s.player.vehicleId = car.id; car.driver = 'player'; s.player.x = car.x; s.player.z = car.z; s.player.heading = car.heading;
  car.traffic = undefined; car.stuckTimer = 0; car.reverseTimer = 0;
  if (car.role === 'traffic') car.role = 'parked';
  emit(s, 'vehicle', 'enter_vehicle', { text: car.modelId === 'threshing-king'
    ? `${car.name} · Drive forward to engage the header.` : car.name, ref: alreadyRunning ? 'engine-running' : undefined });
  finishObservedTransfer(s, w, transfer);
  if (helicopter) {
    emit(s, 'vehicle', 'helicopter_boarded', { text: 'Spin up, then lift off. Space climbs · C descends · W/S fly · A/D turn · Shift stabilizes.', ref: car.id });
    if (reportTheft) {
      requestStreetReport(s, {kind:'aircraft', tier:3, at:copyPoint(car), armed:false}, playableWorld(s,w), 42);
    }
  }
  if (car.id === YARD.truck.id && s.retaliation?.stage === 'cab') {
    s.retaliation.stage = 'taking';
    captureCheckpoint(s, w); emit(s, 'mission', 'm11_checkpoint');
  }
  if (!s.city.freeRoam && car.id === 'crown' && s.mission.stage === 'collect') { setStage(s, 'escape'); emit(s, 'mission', 'target_entered'); beginPursuit(s); }
  if (!s.city.freeRoam && car.id === 'm01-recovery' && s.campaign.stage === 'm01_collect') { s.campaign.stage = 'm01_return'; captureCheckpoint(s, w); emit(s, 'mission', 'm01_collected'); }
  if (!s.city.freeRoam && car.id === 'm02-freight' && s.campaign.stage === 'm02_collect') { s.campaign.stage = 'm02_drive'; captureCheckpoint(s, w); emit(s, 'mission', 'm02_collected'); }
}
function sideJobIsFreight(s: GameState): boolean {
  const car = s.vehicles.find(v => v.id === s.sideJob.carId);
  return s.campaign.freightUnlocked && (!car || canSpawnVehicle(car.modelId, { source: 'mission', tag: 'freight' }));
}
function setSideVehicleName(s: GameState, car: VehicleState): void {
  car.name = sideJobIsFreight(s) ? 'Breakwater freight contract' : `Repo contract · ${resolveVehicleModel(car).name}`;
}
/** Avalanche adjacent ticket numbers independently of the simulation RNG. */
function sideTicketRoll(seed: number, completed: number, freight: boolean): number {
  let value = (seed ^ Math.imul(completed + 1, 0x9e3779b9) ^ (freight ? 0x8f13b65d : 0x3a7c9421)) >>> 0;
  value = Math.imul(value ^ value >>> 16, 0x7feb352d);
  value = Math.imul(value ^ value >>> 15, 0x846ca68b);
  return ((value ^ value >>> 16) >>> 0) / 4294967296;
}
/** The one record of vehicles nothing may evict to make room: either lead's car (seated or
 * reserved), the player's car, contract, story and campaign vehicles, and owned or listed cars.
 * The dispatch offer counts unless the caller is the dispatch placement itself. */
function reservedVehicle(s: GameState, car: VehicleState, includeSideOffer = true): boolean {
  return car.id === s.player.vehicleId || car.driver === 'mara' || car.driver === 'kian'
    || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id)
    || includeSideOffer && car.id === s.sideJob.carId || car.id === s.city.active?.vehicleId
    || car.id === s.businesses.active?.vehicleId || car.id === s.businesses.active?.serviceVehicleId
    || s.workshop.cars.some(record => record.id === car.id) || listedCar(s, car.id) || s.lottery.ownedCars.includes(car.id)
    || car.id === s.regional?.ride || car.id === s.story.ride || car.id === s.highWater?.ride || car.id === s.highWater?.presentCar?.id
    || [EXECUTIVE, 'reva-relief', 'starter', 'crown', s.county.parked?.id, s.county.work?.vehicleId, 'three-elms-truck', 'coop-wagon', 'growers-pickup', 'bellwether-coach'].includes(car.id)
    || CAMPAIGN_VEHICLE_IDS.some(id => id === car.id) || car.id.startsWith('m02-');
}
function ensureSideVehicle(s: GameState, w: WorldDefinition): boolean {
  const id = `side-${s.sideJob.completed}`, existing = s.vehicles.find(car => car.id === id);
  s.sideJob.carId = existing?.id ?? null;
  const attached = (car: VehicleState) => reservedVehicle(s, car, false) || s.peds.some(ped => ped.vehicleId === car.id) || car.driver !== null;
  const context = { source: 'mission', tag: s.campaign.freightUnlocked ? 'freight' : 'recovery' } as const;
  // A collected or occupied car remains the same contract through unlocks.
  // Only an untouched, unattached offer can be replaced by a freight vehicle.
  // A wrecked offer nobody accepted is retired under the same ticket once its blast has resolved.
  const usable = !!existing && existing.health > 0;
  if (existing && !usable && awaitingVehicleBlast(existing)) return false;
  if (existing && (s.sideJob.active || attached(existing) || usable && canSpawnVehicle(existing.modelId, context))) {
    setSideVehicleName(s, existing); return false;
  }
  const model = selectVehicleModel(context, sideTicketRoll(s.seed, s.sideJob.completed, s.campaign.freightUnlocked));
  if (!model) return false;
  const required = Math.max(0, s.vehicles.length + (existing ? 0 : 1) - vehiclePopulationLimit(w));
  const disposable = s.vehicles.filter(car => car !== existing && !isWatercraft(car) && !attached(car) && !builtInVehicleIds.has(car.id)
    && car.role === 'parked' && (distance(car, activePosition(s)) > 70 || car.id.startsWith('side-'))).slice(0, required);
  if (disposable.length < required) return false;
  // A replacement for a wreck goes back to the dispatch bay rather than where the wreck lies.
  const origin = usable ? existing! : w.locations.sideJob;
  const car = vehicle(id, model.kind, 'mission', origin, usable ? existing!.heading : Math.PI, model.id);
  const index = worldCollisionIndex(w);
  const positions = [copyPoint(origin), copyPoint(w.locations.sideJob)];
  // A longer replacement may need a nearby clear bay. Find it before removing
  // either the previous offer or any disposable population slot.
  for (const radius of [6, 12, 18, 24, 30]) for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6; positions.push({ x: origin.x + Math.sin(angle) * radius, z: origin.z + Math.cos(angle) * radius });
  }
  const position = positions.find(point => {
    car.x = point.x; car.z = point.z;
    return clearVehiclePlacement(car, s, w, index, existing, disposable);
  });
  if (!position) { if (existing) setSideVehicleName(s, existing); return false; }
  car.previous = { ...copyPoint(car), heading: car.heading };
  s.vehicles = s.vehicles.filter(other => other !== existing && !disposable.includes(other));
  s.vehicles.push(car); s.sideJob.carId = id; setSideVehicleName(s, car); return true;
}
function atDispatchSlip(s: GameState, w: WorldDefinition): boolean {
  const { desk } = dispatchOffice(s.regional);
  return !yardEvacuating(s.regional) && !s.regional?.storm && !s.regional?.pendingStatement && !s.regional?.cargo && s.mission.completed && !s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active && !farmWorking(s) && !s.sideJob.active && !s.player.vehicleId &&
    !(s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE) && !courtesyBusy(s) && !storyBusy(s) && s.wanted.phase === 'clear' && ['m01_offer', 'm02_offer', 'm03_offer', 'complete'].includes(s.campaign.stage) &&
    near(s.player, desk, 3.1) && clearFootSegment(s.player, desk, w, .14);
}
/** A dispatch slip is only issued against a placed, drivable ticket vehicle. */
function dispatchVehicleReady(s: GameState): boolean {
  return !!s.sideJob.carId && s.vehicles.some(car => car.id === s.sideJob.carId && car.health > 0);
}
function atAmmoLocker(s: GameState, w: WorldDefinition): boolean {
  return !s.player.vehicleId && s.wanted.phase === 'clear' && hasMissingAmmo(s.combat, s.safehouse.stowed)
    && !yardEvacuating(s.regional) && near(s.player, recoveryBay(s.regional,w.locations.repair), 7) && clearFootSegment(s.player, recoveryBay(s.regional,w.locations.repair), w, .1);
}
function supplyPickedUp(s: GameState, w: WorldDefinition, text: string, weapon: boolean): void {
  if ((s.city.freeRoam || s.mission.stage === 'offer') && !s.city.active && s.wanted.phase === 'clear') captureCheckpoint(s, w);
  emit(s, 'combat', weapon ? 'supply_weapon' : 'supply_ammo', { text });
}
const courtesyFirst = (s: GameState, w: WorldDefinition) => !s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active && !!courtesyInteraction(s, w);
/** Start the call once the mission debrief has finished on the dialogue clock. */
export function deliverHomeCall(s: GameState, w: WorldDefinition): boolean {
  if (!canReceiveHomeCall(s) || !canCaptureCheckpoint(s)) return false;
  s.safehouse.stage = 'keys'; captureCheckpoint(s, w); emit(s, 'mission', 'home_call');
  return true;
}

function visitRoom(s: GameState, room: HomeRoom, spawn: Vec2): void {
  s.safehouse.inside = { room, ...spawn };
  s.safehouse.stage = 'home'; s.trackHome = false;
  s.player.vehicleId = null;
  Object.assign(s.player, HOME.door, { heading: 0, moving: false, sprinting: false });
  Object.assign(s.foot, { attackTimer: 0, dodgeTimer: 0, sneaking: false });
}
function interactHome(s: GameState, w: WorldDefinition): boolean {
  const use = homeInteraction(s, w);
  if (!use) return false;
  const h = s.safehouse;
  if (use.action === 'blocked' || !canCaptureCheckpoint(s)) {
    emit(s, 'vehicle', 'home_blocked', { text: use.prompt }); return true;
  }
  let text: string | undefined;
  switch (use.action) {
    case 'exit': exitVehicle(s, w); return true;
    case 'keys':
      h.stage = 'directions'; text = 'Two keys on a brass ring. West Tenements, Flat 4.'; break;
    case 'flat': visitRoom(s, 'flat', { x: HOME.flatDoor.x, z: 3.65 }); break;
    case 'garage': visitRoom(s, 'garage', { x: 2.75, z: 3.5 }); break;
    case 'stairs':
      if (h.inside?.room === 'flat') visitRoom(s, 'garage', { x: 3.85, z: -2.6 });
      else visitRoom(s, 'flat', { x: 6.85, z: 1.85 });
      break;
    case 'street':
      Object.assign(s.player, h.inside?.room === 'flat' ? HOME.door : HOME.bay, { heading: Math.PI, moving: false, sprinting: false });
      h.inside = null; break;
    case 'record': emit(s, 'vehicle', 'home_record'); return true;
    case 'cabinet': emit(s, 'vehicle', 'home_cabinet'); return true;
    case 'rest': s.player.health = 100; clearAnimalInjury(s); text = 'Rested. Health restored.'; break;
    case 'park': {
      const car = activeVehicle(s)!;
      h.garage = snapshotVehicle(car);
      s.vehicles.splice(s.vehicles.indexOf(car), 1);
      visitRoom(s, 'garage', { x: -2.65, z: .65 });
      text = car.name + ' stored · ' + Math.round(car.health) + '% condition'; break;
    }
    case 'drive': {
      const saved = h.garage!;
      const car = vehicle(saved.id, saved.kind, 'parked', HOME.bay, Math.PI, saved.modelId);
      restoreVehicle(car, { ...saved, ...HOME.bay, heading: Math.PI });
      const apron = Math.max(HOME.bay.z, -11.5 + vehicleSpec(car).length / 2 + .75);
      const exits = [apron, apron + 2.8, apron + 5.6];
      if (s.vehicles.length >= vehiclePopulationLimit(w) || !exits.some(z => {
        car.z = z; return clearVehiclePlacement(car, s, w);
      })) {
        emit(s, 'vehicle', 'home_blocked', { text: 'The exit is obstructed. Your car is still in the bay.' }); return true;
      }
      car.previous = { ...copyPoint(car), heading: car.heading }; car.driver = 'player';
      s.vehicles.push(car);
      Object.assign(s.player, copyPoint(car), { vehicleId: car.id, heading: car.heading, moving: false, sprinting: false });
      h.garage = null; h.inside = null;
      text = car.name + ' released from the garage'; break;
    }
  }
  captureCheckpoint(s, w); emit(s, 'vehicle', 'home_' + use.action, { text });
  return true;
}
function venueHooks(s: GameState, w: WorldDefinition): VenueHooks {
  return { canCapture: () => canCaptureCheckpoint(s), capture: () => captureCheckpoint(s, w),
    emit: (key, extra) => emit(s, 'mission', key, extra) };
}
function holdupHooks(s: GameState, w: WorldDefinition): HoldupHooks {
  return { canCapture: () => canCaptureCheckpoint(s), capture: () => captureCheckpoint(s, w),
    reportCrime: (tier, at) => {
      dispatchIncident(s, { kind: 'violence', tier, at: copyPoint(at), observedAt: s.time, armed: false,
        suspect: snapshotSuspect(s) }, true);
    }, emit: (key, extra) => emit(s, 'mission', key, extra) };
}
function noScriptHooks(s: GameState, w: WorldDefinition): NoScriptHooks {
  return { capture: () => captureCheckpoint(s, w),
    reportCrime: (tier, at, observedAt, armed) => {
      const incident = s.noScript?.active, venue = noScriptVenue(incident?.venueId);
      const protagonist = incident?.participants[0] ?? activeProtagonist(s);
      dispatchIncident(s, { kind: 'robbery', tier, at: copyPoint(at), observedAt, armed,
        suspect: { subject: { kind: 'person', protagonist }, at: copyPoint(venue?.center ?? at), observedAt } }, true);
    },
    emit: (type, key, extra) => emit(s, type, key, extra) };
}
/** Robbery reports follow the hold-up dispatch rules; a bank alarm brings patrols at once. */
function reportHeat(s: GameState, tier: number, at: Vec2, delayed: boolean): void {
  if (s.wanted.phase === 'clear') {
    beginPursuit(s, tier, at);
    if (delayed) { s.wanted.dispatchIn = DISPATCH_SECONDS; s.wanted.civilianReport = true; }
  } else {
    s.wanted.identity = undefined; s.wanted.hunt = undefined;
    s.wanted.tier = Math.max(s.wanted.tier, tier); s.wanted.lastKnown = copyPoint(at);
    s.wanted.lostTimer = 0; s.wanted.spawned = false;
  }
}
/** Authored job vehicles keep clear of traffic and never displace a retained or occupied car. */
function spawnJobVehicle(s: GameState, w: WorldDefinition, id: string, modelId: string, at: Vec2, heading: number): VehicleState | undefined {
  const existing = s.vehicles.find(v => v.id === id);
  if (existing) return existing;
  const model = vehicleDefinition(modelId);
  if (!model || s.safehouse.garage?.id === id) return;
  const car = vehicle(id, model.kind, 'mission', at, heading, modelId);
  const keep = new Set([s.player.vehicleId, s.checkpoint.vehicle.id, ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId)]);
  for (const [dx, dz] of [[0, 0], [0, 5], [0, -5], [5, 0], [-5, 0], [0, 10], [0, -10], [10, 0], [-10, 0]]) {
    car.x = at.x + dx; car.z = at.z + dz;
    if (!clearVehiclePlacement(car, s, w)) continue;
    if (s.vehicles.length >= vehiclePopulationLimit(w)) {
      const ambient = s.vehicles.find(v => !isWatercraft(v) && v.role === 'traffic' && v.driver === 'traffic' && !keep.has(v.id) && distance(v, activePosition(s)) > 160);
      if (!ambient) return;
      s.vehicles = s.vehicles.filter(v => v !== ambient);
    }
    car.previous = { x: car.x, z: car.z, heading: car.heading }; s.vehicles.push(car); return car;
  }
}
function armoredHooks(s: GameState, w: WorldDefinition, viewBounds?: ViewBounds): ArmoredHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => captureCheckpoint(s, w), canCapture: () => canCaptureCheckpoint(s),
    reportCrime: (tier, at) => reportHeat(s, tier, at, true),
    spawnVehicle: (id, modelId, at, heading) => spawnJobVehicle(s, w, id, modelId, at, heading),
    route: (from, to) => routeTo(from, to, w),
    clear: (p, radius) => !blocked(p, radius, w),
    hidden: p => viewBounds ? outsideView(p, viewBounds, 12) : distance(p, activePosition(s)) > 90,
  };
}
function heistHooks(s: GameState, w: WorldDefinition): HeistHooks {
  const bank = venueById(HEIST_VENUE_ID);
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => captureCheckpoint(s, w), canCapture: () => canCaptureCheckpoint(s),
    reportCrime: (tier, at) => reportHeat(s, tier, at, false),
    coolPursuit: at => {
      if (s.wanted.phase === 'clear') return;
      // Every patrol is now looking for the car left under the overpass.
      Object.assign(s.wanted, { phase: 'search', tier: Math.max(1, s.wanted.tier - 1), timer: 14, lostTimer: 0,
        elapsed: Math.max(s.wanted.elapsed, 12), lastKnown: copyPoint(at), dispatchIn: 6 });
      emit(s, 'pursuit', 'pursuit_searching');
    },
    spawnVehicle: (id, modelId, at, heading) => spawnJobVehicle(s, w, id, modelId, at, heading),
    clear: (p, radius) => !blocked(p, radius, w),
    exitVehicle: () => exitVehicle(s, w),
    takeWheel: (door, carId) => {
      // Mara waits behind the loading door with the duffels; Kian already has the engine running.
      s.protagonists.active = 'mara'; rememberProtagonist(s);
      Object.assign(s.protagonists.poses.mara, { x: door.x, z: door.z, heading: Math.PI, vehicleId: null });
      s.venue = null;
      clearStreetScenes(s);
      let car = carId ? s.vehicles.find(v => v.id === carId && v.health > 0) : undefined;
      car ??= spawnJobVehicle(s, w, 'heist-getaway', HEIST.coldCar.modelId, { x: door.x + 8, z: door.z + 8 }, Math.PI / 2);
      s.protagonists.active = 'kian';
      const pose = s.protagonists.poses.kian;
      Object.assign(s.player, pose, { vehicleId: car?.id ?? null, moving: false, sprinting: false, damageCooldown: .5 });
      syncAnimalInjury(s, 'kian');
      if (car) { car.driver = 'player'; car.role = 'mission'; Object.assign(s.player, copyPoint(car), { heading: car.heading }); }
      else resolveFoot(s.player, w);
      s.protagonists.switchedAt = s.time;
      s.rare.offer = s.rare.offers.kian;
      s.foot = createFootState(); s.interactHeld = true;
      return car;
    },
    bankEntrance: () => bank ? venueEntrance(bank, w) : undefined,
    bankBuilding: () => bank ? w.obstacles.find(box => box.id === bank.buildingId) : undefined,
  };
}

/** Main-story chapter in progress, 1 to 36, or 99 in free roam. Slack Water's gates read it. */
export function storyChapter(s: GameState): number {
  if (s.city.freeRoam) return 99;
  if (s.regional) return chapterNumber(s.regional);
  if (s.highWater) return s.highWater.beat === 'done' ? 17 : Number(HIGH_BEATS[s.highWater.beat].mission.slice(1));
  if (s.retaliation) return s.retaliation.stage === 'done' ? 12 : 11;
  if (!s.campaign.m03Complete) return s.campaign.m02Complete ? 3 : s.campaign.m01Complete ? 2 : 1;
  const started = s.story.stage !== Object.keys(STORY_STAGES)[0];
  if (!started && s.friday?.stage !== 'done' && s.friday?.stage !== 'practice') return s.friday ? 5 : 4;
  return s.story.stage === 'done' ? 11 : Number(/^m(dd)_/.exec(s.story.stage)?.[1] ?? 6);
}
function slackHooks(s: GameState, w: WorldDefinition): SlackHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    capture: () => captureCheckpoint(s, w), canCapture: () => canCaptureCheckpoint(s),
    reportCrime: (tier, at) => reportHeat(s, tier, at, false),
    spawnVehicle: (id, modelId, at, heading) => spawnJobVehicle(s, w, id, modelId, at, heading),
    clear: (p, radius) => !blocked(p, radius, w),
    world: w, chapter: () => storyChapter(s), kianOnCall: () => kianOnCall(s),
    venueEntrance: id => { const venue = venueById(id); return venue ? venueEntrance(venue, w) : undefined; },
  };
}

function marineCompanionReason(s: GameState): string | null {
  const worker = s.peds.find(ped => ped.role === 'worker' && ped.health > 0 && ['following', 'riding'].includes(ped.mode));
  return worker ? ['m03_escort', 'm03_return'].includes(s.campaign.stage)
    ? 'Get Kian to safety by road before taking a boat.'
    : 'Ask Kian to wait on shore before entering the water.' : null;
}
function marineInteractionPrompt(s: GameState, w: WorldDefinition): string | null {
  if (!supportsMarineWorld(w) || isDecember(s.regional?.finale)) return null;
  const car = activeVehicle(s), nearby = nearbyBoardableWatercraft(s, w);
  if (nearby) return marineCompanionReason(s) ?? `${nearby.driver === 'traffic' || nearby.driver === 'police' ? 'Hijack' : 'Board'} ${nearby.name}`;
  if (isWatercraft(car)) {
    if (car!.speed > 3) return 'Slow below 6 knots to disembark';
    const dock = marineDockAt(car!, 10, 'berth');
    return dock ? `Moor at ${dock.name} · step ashore` : 'Leave helm · enter the water';
  }
  const ladder = swimmingLadder(s);
  if (ladder) return `Climb ladder · ${ladder.name}`;
  if (s.player.swimming) return 'Swim alongside a slow vessel or to a dock ladder';
  const entry = shoreSwimmingEntry(s, w);
  return entry ? marineCompanionReason(s) ?? `Enter water · ${entry.name} ladder` : null;
}

export function interactionPrompt(s: GameState, w: WorldDefinition): string | null {
  const robberyPrompt = noScriptInteractionPrompt(s, playableWorld(s, w)); if (robberyPrompt) return robberyPrompt;
  if (s.noScript?.active) {
    const partner = partnerPrompt(s, playableWorld(s, w)); if (partner) return partner;
    const car = activeVehicle(s);
    if (car) return Math.abs(car.speed) > 8 ? 'Slow down to exit' : 'Exit vehicle';
    const nearby = nearestEnterable(s, playableWorld(s, w), true);
    return nearby ? `Enter ${nearby.name}` : null;
  }
  const trafficPrompt = trafficInteractionPrompt(s); if (trafficPrompt) return trafficPrompt;
  if (s.rampage?.active) {
    if (s.recoveryTimer > 0) return null;
    const car = activeVehicle(s);
    if (car) return car.speed > 8 ? 'Slow down to exit' : 'Exit vehicle';
    const nearby = nearestEnterable(s, playableWorld(s, w), true);
    return nearby && !isHelicopter(nearby) && !isWatercraft(nearby) && nearby.role !== 'mission' ? `Enter ${nearby.name}` : null;
  }
  const holiday = vacationPrompt(s, w); if (s.lottery.vacation.trip || holiday) return holiday;
  if (s.venue) return heistInteriorPrompt(s) ?? slackInteriorPrompt(s, slackHooks(s, playableWorld(s, w))) ?? venueInteractionPrompt(s, w);
  if (s.yard) return null;
  if (s.recoveryTimer > 0) return null;
  const partner = partnerPrompt(s, playableWorld(s, w)); if (partner) return partner;
  const rail = !isDecember(s.regional?.finale) && railPrompt(s, playableWorld(s, w)); if (rail) return rail;
  const marine = marineInteractionPrompt(s, w); if (marine) return marine;
  const aircraft = activeVehicle(s);
  if (isHelicopter(aircraft)) return helicopterAltitude(aircraft) > .15 || !aircraft!.flight?.grounded
    ? 'Land on clear ground to exit' : aircraft!.speed > 2 ? 'Stabilize before exiting' : 'Exit helicopter';
  if(s.regional?.storm){
    const prompt=stormPrompt(s);if(prompt)return prompt;
    if(isDecember(s.regional.finale))return null;
    const car=activeVehicle(s);if(car)return Math.abs(car.speed)>8?'Slow down to exit':'Exit vehicle';
    const nearby=nearestEnterable(s,playableWorld(s,w));return nearby?'Enter '+nearby.name:null;
  }
  const friday=fridayPrompt(s,w);if(friday)return friday;
  const prep=prepPrompt(s);if(prep)return prep;
  const act=actPrompt(s);if(act)return act;
  const regional=regionalPrompt(s);if(regional)return regional;
  if(regionalDismount(s))return Math.abs(activeVehicle(s)!.speed)>8?'Slow down to exit':'Exit vehicle';
  const access=crownUse(s);if(access)return access.prompt;
  const high=highPrompt(s);if(high)return high;
  if(memoryBeat(s.highWater?.beat)){
    if(s.highWater?.beat!=='commute')return null;
    if(s.player.vehicleId===poolId)return 'Exit the dispatch car';
    return nearestEnterable(s,w)?.id===poolId?'Enter the dispatch pool car':null;
  }
  const physicalWorld = playableWorld(s,w);
  const filePrompt = openFilePrompt(s, physicalWorld); if (filePrompt) return filePrompt;
  const rival = rivalPrompt(s, physicalWorld); if (rival) return rival;
  const robbery = heistPrompt(s) ?? armoredPrompt(s) ?? slackPrompt(s, slackHooks(s, physicalWorld)); if (robbery) return robbery;
  const rampage = rampagePrompt(s, physicalWorld); if (rampage) return rampage;
  const industrial = industrialPrompt(s, physicalWorld); if (industrial) return industrial;
  const racing = streetRacePrompt(s, physicalWorld); if (racing) return racing;
  const rare = rareInteractionPrompt(s, physicalWorld); if (rare) return rare;
  const business = businessInteractionPrompt(s, physicalWorld); if (business) return business;
  const classified = classifiedsPrompt(s); if (classified) return classified;
  const workshop = workshopInteraction(s, physicalWorld); if (workshop) return workshop;
  const clothing = s.racing.active ? null : nearbyClothingStore(s, physicalWorld);
  if (clothing) return clothingAccessReason(s, clothing) ?? (!canCaptureCheckpoint(s)
    ? `${clothing.name} · finish the current job first` : `Browse ${clothing.name} · clothing & fitting room`);
  const store = s.racing.active ? null : nearbyWeaponStore(s, physicalWorld);
  if (store) return storeAccessReason(s, store) ?? (!canCaptureCheckpoint(s)
    ? 'Brass & Iron · finish the current job first' : `Browse Brass & Iron · ${store.name}`);
  if (s.industrial.active || s.racing.active || s.rare.active || activeProtagonist(s) === 'kian' && !storyBusy(s)) {
    if (!s.industrial.active && !s.rare.active && !s.racing.active) {
      const crime = crimePrompt(s, physicalWorld); if (crime) return crime;
      const incident = worldIncidentPrompt(s, physicalWorld); if (incident) return incident;
      const home = homeInteraction(s, physicalWorld); if (home || s.safehouse.inside) return home?.prompt ?? null;
      const county = countyPrompt(s, physicalWorld); if (county) return county;
      if(s.regional||s.friday?.payee){const job=cityInteractionPrompt(s,physicalWorld,roadContractVehicle(s));if(job)return job;}
    }
    const ride = activeVehicle(s);
    if (ride) return ride.speed > 8 ? 'Slow down to exit' : 'Exit vehicle';
    const nearby = nearestEnterable(s, physicalWorld);
    const venue = venueInteractionPrompt(s, physicalWorld, !!nearby); if (venue) return venue;
    const phone = payphonePrompt(s); if (phone) return phone;
    const promenade = boardwalkNightlifePrompt(s, physicalWorld, !!nearby); if (promenade) return promenade;
    return nearby ? `Enter ${nearby.name}` : null;
  }
  const dock=ratePrompt(s,w);if(dock)return dock;
  const nextStory = storyPrompt(s,w); if (nextStory) return nextStory;
  const home = homeInteraction(s, w);
  if (home || s.safehouse.inside) return home?.prompt ?? null;
  const rural = countyPrompt(s, w); if (rural) return rural;
  w=playableWorld(s,w);
  const opening = prologueInteraction(s, w); if (opening) return opening.prompt;
  if (atDispatchSlip(s, w)) {
    const { clerk } = dispatchOffice(s.regional);
    return dispatchVehicleReady(s) || !s.sideJob.carId ? 'Take a dispatch slip from '+clerk : clerk+' is lining up the next dispatch';
  }
  // Marr's meeting outranks the archive's street find beside his sedan.
  const marr = courtesyFirst(s, w) ? campaignInteraction(s, w) : null; if (marr) return marr.prompt;
  const passerby = samaritanPrompt(s,w); if (passerby) return passerby;
  const crime = crimePrompt(s, w); if (crime) return crime;
  const incident = worldIncidentPrompt(s, w); if (incident) return incident;
  const night = nightInteractionPrompt(s, w); if (night) return night;
  const city = cityInteractionPrompt(s, w, roadContractVehicle(s)); if (city) return city;
  if (!s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active) {
    const extraction = mission03Interaction(s, w); if (extraction) return extraction.prompt;
    const campaign = campaignInteraction(s, w); if (campaign) return campaign.prompt;
  }
  const locker = nearbyLocker(s, w); if (locker) return lockerPrompt(s, locker);
  const car = activeVehicle(s), p = activePosition(s);
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, recoveryBay(s.regional,w.locations.yard), 10) && car.speed < 3.5) return s.wanted.phase === 'clear' ? sideJobIsFreight(s) ? 'Hand over the freight' : 'Hand over the repo' : 'Lose the tail before handover';
  if (car) {
    if (car.speed > 8) return 'Slow down to exit';
    if (!yardEvacuating(s.regional) && near(p, recoveryBay(s.regional,w.locations.repair), 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && vehicleNeedsRepair(car)) return s.mission.completed || s.city.freeRoam ? `Repair vehicle · $${Math.min(yardRepairRate(s), s.player.cash)}` : 'Repair vehicle · on the house';
    return 'Exit vehicle';
  }
  if (atAmmoLocker(s, w)) {
    if (!canCaptureCheckpoint(s)) return 'Ammunition restock unavailable · resolve active job';
    return s.player.cash >= 35 ? 'Restock ammunition at the yard · $35' : 'Ammunition restock · need $35';
  }
  const nearest = nearestEnterable(s, w);
  const venue = venueInteractionPrompt(s, w, !!nearest); if (venue) return venue;
  const phone = payphonePrompt(s); if (phone) return phone;
  const promenade = boardwalkNightlifePrompt(s, w, !!nearest); if (promenade) return promenade;
  if (!nearest) return null;
  if (nearest.id === REPO_CAR && repoGuardHoldsKeys(s)) return 'Meridian locked · drive off the bodyguard';
  if (!s.city.freeRoam && nearest.id === 'crown' && awaitingTicket(s.mission.stage) && s.city.active?.vehicleId !== 'crown') return 'Get the signed ticket from Denny';
  if (nearest.id === s.sideJob.carId && !s.sideJob.active) return 'Collect the dispatch slip at '+dispatchOffice(s.regional).name;
  const keys = classifiedKeysPrompt(s, nearest); if (keys) return keys;
  return `Enter ${nearest.name}`;
}
export function interact(s: GameState, w: WorldDefinition) {
  if (s.recoveryTimer > 0) return;
  if (s.noScript?.active && !s.noScript.active.hostage && !s.noScript.active.surrenderSeconds &&
    interactPartner(s, playableWorld(s, w), partnerHooks(s, w))) return;
  if (interactNoScript(s, playableWorld(s, w), noScriptHooks(s, playableWorld(s, w)))) return;
  if (s.noScript?.active) {
    const physical = playableWorld(s, w);
    if (activeVehicle(s)) exitVehicle(s, physical);
    else { const nearby = nearestEnterable(s, physical, true); if (nearby) enterVehicle(s, nearby, physical); }
    return;
  }
  const trafficStop = s.trafficLaw?.stop;
  if (trafficStop) {
    if (s.recoveryTimer > 0) return;
    if (trafficStop.phase === 'citation') performTrafficStopAction(s, 'pay', w);
    else if (trafficStop.phase === 'custody') performTrafficStopAction(s, 'surrender', w);
    else if (s.player.vehicleId) exitVehicle(s, playableWorld(s, w));
    else {
      const original = s.vehicles.find(car => car.id === trafficStop.vehicleId), physical = playableWorld(s, w);
      if (original && original.driver === null && original.health > 0 && original.speed < 5 &&
        distanceToVehicle(s.player, original) < 3.8 && clearFootSegment(s.player, original, physical, .1))
        enterVehicle(s, original, physical);
    }
    return;
  }
  if (s.rampage?.active) {
    if (s.recoveryTimer > 0) return;
    const physical = playableWorld(s, w);
    if (activeVehicle(s)) exitVehicle(s, physical);
    else {
      const nearby = nearestEnterable(s, physical, true);
      if (nearby && !isHelicopter(nearby) && !isWatercraft(nearby) && nearby.role !== 'mission') enterVehicle(s, nearby, physical);
    }
    return;
  }
  if (vacationInteract(s, w, venueHooks(s, w))) return;
  if (s.venue) { useVenue(s, w, venueHooks(s, w)); return; }
  if (s.recoveryTimer > 0) return;
  if (interactPartner(s, playableWorld(s, w), partnerHooks(s, w))) return;
  // December advances foot movement only; keep its authored interaction path in control.
  if (!isDecember(s.regional?.finale)) {
    if (interactRail(s, railHooks(s, playableWorld(s, w)))) return;
    const nearbyVessel = nearbyBoardableWatercraft(s, w);
    if (nearbyVessel) { enterVehicle(s, nearbyVessel, w); return; }
    if (isWatercraft(activeVehicle(s))) { exitVehicle(s, w); return; }
    const ladder = swimmingLadder(s);
    if (ladder) {
      Object.assign(s.player, ladder.access, { swimming: false, moving: false, sprinting: false, swimStamina: 1 });
      emit(s, 'vehicle', 'marine_ashore', { text: `${ladder.name} · back on the quay.` }); return;
    }
    if (s.player.swimming) return;
    const waterEntry = shoreSwimmingEntry(s, w);
    if (waterEntry) {
      const companionReason = marineCompanionReason(s);
      if (companionReason) { emit(s, 'companion', 'marine_companion_wait', { text: companionReason }); return; }
      const entry = safeSwimmingPosition(s, waterEntry.berth);
      if (!entry) { emit(s, 'vehicle', 'marine_ladder_blocked', { text: 'The water below this ladder is blocked. Use another landing.' }); return; }
      Object.assign(s.player, entry, { swimming: true, swimStamina: 1 });
      s.arsenal.equipped = 'unarmed'; s.combat.equipped = 'unarmed';
      emit(s, 'vehicle', 'marine_swim', { text: 'W/A/S/D swim · Shift fast stroke · E boards a slow vessel or climbs a ladder.' }); return;
    }
  }
  if (isHelicopter(activeVehicle(s))) { exitVehicle(s, w); return; }
  const regionalWorld=playableWorld(s,w);
  if(s.regional?.storm){
    const physical=rateCollisionWorld(s,regionalWorld);
    if(stormUse(s,physical,regionalHooks(s,regionalWorld)))return;
    if(isDecember(s.regional.finale))return;
    if(activeVehicle(s))exitVehicle(s,physical);
    else {const car=nearestEnterable(s,physical);if(car)enterVehicle(s,car,physical);}
    return;
  }
  if(fridayPrompt(s,regionalWorld)&&fridayUse(s,regionalWorld,fridayHooks(s,regionalWorld)))return;
  if(s.regional?.stormPrep?.active&&prepUse(s,regionalWorld,regionalHooks(s,regionalWorld)))return;
  if(s.regional && !s.regional.storm && useAct(s,rateCollisionWorld(s,regionalWorld),regionalHooks(s,regionalWorld)))return;
  if(useRegional(s,regionalWorld,regionalHooks(s,w)))return;
  if(regionalDismount(s)){exitVehicle(s,regionalWorld);return;}
  if(useCrown(s,highHooks(s,w)) || useHigh(s,w,highHooks(s,w)))return;
  if(memoryBeat(s.highWater?.beat)){
    if(s.highWater?.beat==='commute'){
      if(s.player.vehicleId===poolId)exitVehicle(s,w);
      else{const pool=nearestEnterable(s,w);if(pool?.id===poolId)enterVehicle(s,pool,w);}
    }
    return;
  }
  const physicalWorld = playableWorld(s,w);
  if (interactOpenFile(s, physicalWorld, openFileHooks(s, physicalWorld))) return;
  if (interactRivals(s, physicalWorld, rivalHooks(s))) return;
  if (heistInteract(s, heistHooks(s, physicalWorld)) || armoredInteract(s, armoredHooks(s, physicalWorld))) return;
  if (slackInteract(s, slackHooks(s, physicalWorld))) return;
  if (interactRampage(s, physicalWorld, rampageHooks(s, physicalWorld))) return;
  if (interactIndustrial(s, physicalWorld, industrialHooks(s, physicalWorld))) return;
  if (interactStreetRace(s, physicalWorld, racingHooks(s, physicalWorld))) return;
  if (interactRare(s, physicalWorld, rareHooks(s, physicalWorld))) return;
  if (interactBusiness(s, physicalWorld, businessHooks(s, physicalWorld))) return;
  if (s.mission.completed && classifiedsInteract(s, classifiedsHooks(s, physicalWorld))) return;
  const workshop = workshopInteraction(s, physicalWorld);
  if (workshop) {
    const access = workshopAccess(s, physicalWorld);
    emit(s, 'vehicle', access.ok ? 'workshop_open' : 'workshop_blocked', { text: access.message });
    return;
  }
  const clothing = s.racing.active ? null : nearbyClothingStore(s, physicalWorld);
  if (clothing) {
    const reason = clothingAccessReason(s, clothing) ?? (!canCaptureCheckpoint(s) ? 'Finish the current job or recovery before using the fitting room.' : null);
    emit(s, 'mission', reason ? 'clothing_store_blocked' : 'clothing_store_open', { ref: clothing.id, ...(reason ? { text: reason } : {}) });
    return;
  }
  const store = s.racing.active ? null : nearbyWeaponStore(s, physicalWorld);
  if (store) {
    const reason = storeAccessReason(s, store) ?? (!canCaptureCheckpoint(s) ? 'Finish the current job or recovery before visiting the counter.' : null);
    emit(s, 'combat', reason ? 'weapon_store_blocked' : 'weapon_store_open', { ref: store.id, ...(reason ? { text: reason } : {}) });
    return;
  }
  if (s.industrial.active || s.racing.active || s.rare.active || activeProtagonist(s) === 'kian' && !storyBusy(s)) {
    if (!s.industrial.active && !s.rare.active && !s.racing.active) {
      if (interactCrime(s, physicalWorld, crimeHooks(s))) return;
      if (interactWorldIncident(s, physicalWorld, worldIncidentHooks(s, physicalWorld))) return;
      if (interactHome(s, physicalWorld) || s.safehouse.inside) return;
      if (countyInteract(s, countyHooks(s, physicalWorld))) return;
      if((s.regional||s.friday?.payee)&&interactCity(s,physicalWorld,cityHooks(s,physicalWorld)))return;
    }
    if (activeVehicle(s)) exitVehicle(s, physicalWorld);
    else {
      const nearby = nearestEnterable(s, physicalWorld);
      if (useVenue(s, physicalWorld, venueHooks(s, physicalWorld), !!nearby)) return;
      if (usePayphone(s, pagerHooks(s))) return;
      if (useBoardwalkNightlife(s, physicalWorld, (key, extra) => emit(s, 'mission', key, extra), !!nearby)) return;
      if (nearby) enterVehicle(s, nearby, physicalWorld);
    }
    return;
  }
  if(useRate(s,w,rateHooks(s,w)))return;
  if (useStory(s,w,peopleHooks(s,w))) return;
  if (interactHome(s, w) || s.safehouse.inside) return;
  w=playableWorld(s,w);
  if (countyInteract(s,countyHooks(s,w))) return;
  if (interactPrologue(s, w, {
    checkpoint: () => captureCheckpoint(s, w), reward: (id, amount) => rewardOnce(s, id, amount), pursuit: () => beginPursuit(s),
    finish: () => ensureSideVehicle(s, w), emit: (type, key, extra) => emit(s, type, key, extra),
  })) return;
  if (atDispatchSlip(s, w)) {
    // Issue a missing ticket on demand; never activate a job without its vehicle.
    if (!dispatchVehicleReady(s)) ensureSideVehicle(s, w);
    if (!dispatchVehicleReady(s)) { emit(s, 'vehicle', 'dispatch_unavailable', { text: 'No dispatch vehicle is ready yet. Try again shortly.' }); return; }
    s.sideJob.active = true; captureCheckpoint(s, w); emit(s, 'mission', 'courier_started'); return;
  }
  if (courtesyFirst(s, w) && performCampaignInteraction(s, w)) return;
  if (interactSamaritan(s,w,(type,key,extra) => emit(s,type,key,extra))) return;
  if (interactCrime(s, w, crimeHooks(s))) return;
  if (interactWorldIncident(s, w, worldIncidentHooks(s, w))) return;
  if (interactNight(s, w, cityHooks(s, w))) return;
  if (interactCity(s, w, cityHooks(s, w))) return;
  if (!s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active) {
    if (interactMission03(s, w, mission03Hooks(s, w))) return;
    if (performCampaignInteraction(s, w)) return;
  }
  if (claimNearbyLocker(s, w, (text, weapon) => supplyPickedUp(s, w, text, weapon))) return;
  const car = activeVehicle(s), p = activePosition(s);
  if (s.sideJob.active && car?.id === s.sideJob.carId && near(p, recoveryBay(s.regional,w.locations.yard), 10) && car.speed < 3.5) {
    if (s.wanted.phase !== 'clear') { emit(s, 'vehicle', 'handover_blocked', { text: 'Lose the tail before bringing it inside.' }); return; }
    const payout=s.sideJob.payout+(sideJobIsFreight(s) && s.county.stage==='buyer' ? 75 : 0);
    rewardOnce(s, `repo_pay_${s.sideJob.completed}`, payout); s.sideJob.active = false; s.sideJob.completed++; s.stats.completedJobs++;
    car.role = 'parked'; car.vx = 0; car.vz = 0; car.speed = 0; ensureSideVehicle(s, w); captureCheckpoint(s, w); emit(s, 'mission', 'courier_completed', { value: payout }); return;
  }
  if (car) {
    if (!yardEvacuating(s.regional) && near(p, recoveryBay(s.regional,w.locations.repair), 10) && car.speed < 3.5 && s.wanted.phase === 'clear' && vehicleNeedsRepair(car)) {
      recordCityVehicleDamage(s); recordBusinessVehicleDamage(s);
      const cost = s.mission.completed || s.city.freeRoam ? Math.min(yardRepairRate(s), s.player.cash) : 0; s.player.cash -= cost; car.health = 100; repairVehicleDamage(car); s.player.health = 100; clearAnimalInjury(s);
      captureCheckpoint(s, w); emit(s, 'repair', 'vehicle_repaired', { value: cost }); return;
    }
    exitVehicle(s, w); return;
  }
  if (atAmmoLocker(s, w)) {
    // Never debit cash or alter reload state when capture would keep the old save.
    if (!canCaptureCheckpoint(s)) {
      emit(s, 'combat', 'supply_empty', { text: 'Ammunition restock unavailable. Resolve the active job or restore the checkpoint first.' }); return;
    }
    if (s.player.cash < 35) { emit(s, 'combat', 'supply_empty', { text: 'Ammunition restock costs $35.' }); return; }
    s.player.cash -= 35; refillCombat(s.combat, s.safehouse.stowed); captureCheckpoint(s, w);
    emit(s, 'combat', 'supply_ammo', { text: 'Ammunition restocked · $35.' }); return;
  }
  const nearest = nearestEnterable(s, w);
  if (useVenue(s, w, venueHooks(s, w), !!nearest)) return;
  if (usePayphone(s, pagerHooks(s))) return;
  if (useBoardwalkNightlife(s, w, (key, extra) => emit(s, 'mission', key, extra), !!nearest)) return;
  if (nearest) enterVehicle(s, nearest, w);
}
export function objectiveFor(s: GameState, w: WorldDefinition): Objective {
  const rampage = rampageObjective(s); if (rampage && s.rampage?.active) return rampage;
  const rail = railObjective(s); if (rail) return rail;
  const holiday = vacationObjective(s); if (holiday) return holiday;
  if (s.venueWaypoint === 'saltwind-departure' && !s.venue && !s.safehouse.inside) {
    const boarding = vacationBoardingPoint(w);
    if (boarding) return { title: 'A boat out of town', detail: 'Park at South Ferry and walk to the outdoor ticket window. Your holiday includes the return crossing.', target: boarding, label: 'SOUTH FERRY · SALTWIND DEPARTURE', progress: 0 };
  }
  const holdup = holdupObjective(s, w); if (holdup) return holdup;
  const caseObjective = openFileObjective(s);
  if (caseObjective && openFileAvailable(s) && !s.noScript?.active && !s.trafficLaw?.stop) return caseObjective;
  const rival = rivalObjective(s);
  if (rival && cityCanStart(s, false, true) && !s.city.active && !s.safehouse.inside && !s.venue && !s.trafficLaw?.stop
    && (s.rivals.operation?.phase !== 'marked' || !crimeObjective(s) && !worldIncidentObjective(s))) return rival;
  const robbery = armoredObjective(s); if (robbery) return robbery;
  if (heistBusy(s) || s.heist.stage === 'walk' || s.venue?.venueId === HEIST_VENUE_ID && s.heist.stage === 'case') {
    const job = heistObjective(s); if (job) return job;
  }
  if (slackBusy(s)) { const job = slackObjective(s, slackHooks(s, playableWorld(s, w))); if (job) return job; }
  const promenade = nightlifeParticipationObjective(s); if (promenade) return promenade;
  const venue = venueObjective(s, w); if (venue) return venue;
  if (s.yard) return yardObjective(s.yard, s.vehicles);
  const industrial = industrialObjective(s);
  if (industrial && s.industrial.active) return industrial;
  const racing = streetRaceObjective(s); if (racing && s.racing.active) return racing;
  const rare = rareObjective(s); if (rare) return rare;
  const testDrive = classifiedsObjective(s, false); if (testDrive) return testDrive;
  const business = businessObjective(s, w); if (business) return business;
  const access=crownObjective(s);if(access)return access;
  if(s.regional&&s.sideJob.active) return dispatchObjective(s,w);
  if(s.city.active){const job=cityObjective(s,w);if(job)return job;}
  if(farmWorking(s)){const trip=countyObjective(s);if(trip)return trip;}
  const friday=fridayObjective(s);if(friday)return friday;
  const storm=stormObjective(s);if(storm)return storm;
  const prep=prepObjective(s);if(prep)return prep;
  const late=actObjective(s);if(late)return late;
  if (s.retaliation?.stage==='done' && s.retaliation.handedBack===false)
    return {mission:'M11',title:'Switch to Mara',detail:'Lot four is settled. Return to Mara in the freight truck.',label:'FREIGHT EXCHANGE',target:null,progress:1};
  const regional=regionalObjective(s);if(regional)return regional;
  const activeHigh=s.highWater?.beat && s.highWater.beat!=='done' ? highObjective(s):null; if(activeHigh)return activeHigh;
  const partner = partnerObjective(s); if (partner) return partner;
  // A page, an open invitation or a paged dead drop waits behind active story work.
  if (!storyBusy(s) && !s.city.active && !s.night.active && !s.sideJob.active && !s.safehouse.inside) {
    const lead = heistObjective(s) ?? slackObjective(s, slackHooks(s, playableWorld(s, w))); if (lead) return lead;
  }
  // A circled ad is a route the player chose; it waits behind active story work.
  const advert = classifiedsObjective(s, !storyBusy(s) && !s.city.active && !s.night.active && !s.sideJob.active && !s.safehouse.inside && !s.venue);
  if (advert) return advert;
  if (s.city.freeRoam && onBoardwalk(s.player) && cityCanStart(s) && !s.city.active
    && !s.safehouse.inside && !s.venue && !s.city.trackedContractId && !industrial && !racing
    && !crimeObjective(s) && !worldIncidentObjective(s) && !homeObjective(s)
    && (s.county.survey === 'available' || s.county.survey === 'filed')) {
    return { title: 'Welcome to Palace Boardwalk',
      detail: 'Follow the timber promenade past the seaside shops. The wheel and carousel wait at Palace Pier.',
      target: { x: 1850, z: 762 }, label: 'PALACE PIER', progress: 1 };
  }
  if (activeProtagonist(s) === 'kian' && !storyBusy(s)) {
    const crime = crimeObjective(s); if (crime && !s.safehouse.inside) return crime;
    const incident = worldIncidentObjective(s); if (incident && !s.safehouse.inside) return incident;
    const home = homeObjective(s); if (home) return home;
    const rural = countyOpen(s) ? countyObjective(s) : null; if (rural) return rural;
    return { title: 'Kian · on your own time', detail: countyOpen(s) ? 'Explore Bellwether County. Listen for people who need a moment. T switches to Mara between activities.' : 'Explore the city. T switches to Mara between activities. The county opens through the city story and Night Work.', target: null, label: 'FREE ROAM', progress: 1 };
  }
  if (s.night.active) { const objective = nightObjective(s); if (objective) return objective; }
  const high=highObjective(s);if(high)return high;
  const dock=rateObjective(s);if(dock)return {...dock,mission:'M11'};
  const crime = crimeObjective(s);
  if (crime && !storyBusy(s) && !s.city.active && !s.sideJob.active && !s.safehouse.inside) return crime;
  const incident = worldIncidentObjective(s);
  if (incident && !storyBusy(s) && !s.city.active && !s.sideJob.active && !s.safehouse.inside) return incident;
  const nextStory = storyObjective(s);
  if (nextStory && (storyBusy(s) || s.player.x<=COUNTY_EDGE && !s.trackHome && !s.city.trackedContractId)) return nextStory;
  if (industrial && cityCanStart(s)) return industrial;
  if (racing) return racing;
  const rural = countyObjective(s);
  if(rural && (s.county.ride || s.player.x>COUNTY_EDGE || farmWorking(s)) && !s.safehouse.inside) return rural;
  const home = homeObjective(s);
  if (home) {
    if (s.safehouse.stage === 'keys' && !s.safehouse.inside && !s.trackHome && !s.city.trackedContractId) {
      const job = campaignObjective(s, w);
      if (job) return job;
    }
    return home;
  }
  if(rural && !s.city.trackedContractId) return rural;
  const city = cityObjective(s, w); if (city) return city;
  const continuation = campaignObjective(s, w); if (continuation) return continuation;
  const opening = prologueObjective(s, w); if (opening) return opening;
  return dispatchObjective(s,w);
}
function dispatchObjective(s:GameState,w:WorldDefinition):Objective {
  const { clerk, name, desk } = dispatchOffice(s.regional);
  const side = s.vehicles.find(car => car.id === s.sideJob.carId), freight = sideJobIsFreight(s);
  if (side && side.health <= 0) return { title: freight ? 'Freight vehicle disabled' : 'Repo vehicle disabled', detail: 'Open the pause menu and recover your checkpoint to try this job again.', target: null, label: 'CHECKPOINT RECOVERY', progress: 0.5 };
  if (s.sideJob.active && side && s.player.vehicleId !== side.id) return { title: freight ? 'Retrieve the freight vehicle' : 'Retrieve the repo', detail: 'Your contract vehicle is still marked. Bring it back to '+name+'.', target: copyPoint(side), label: freight ? 'FREIGHT VEHICLE' : 'REPO VEHICLE', progress: 0.5 };
  return s.sideJob.active ? { title: freight ? 'Harbor work' : 'Night work', detail: (freight?'Bring the freight vehicle to ':'Deliver the repossessed vehicle to ')+name+'. Stop and press E.', target: recoveryBay(s.regional,w.locations.yard), label: name.toUpperCase()+' · $'+(s.sideJob.payout+(freight&&s.county.stage==='buyer'?75:0)), progress: 0.5 }
    : { title: 'The city is yours', detail: clerk+' keeps paid dispatch slips at '+name+'.', target: desk, label: clerk.toUpperCase()+' · DISPATCH DESK', progress: 1 };
}
/** Mutates only its state argument. Run at FIXED_STEP; render previous/current transforms.
 * The game passes its resolved visual/story climate. Omission keeps authored
 * vehicle rehearsals on their original dry baseline without reading UI settings. */
export function stepGame(s: GameState, input: GameInput, dt: number, w: WorldDefinition, viewBounds?: ViewBounds, climate?: ClimateFrame) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  setNightlifeWeather(s, climate?.weather, venueNightlifeEnabled(s));
  // A clearance inside this frame must not erase the last genuine observation.
  observeOpenFileEvidence(s);
  // Scene ownership is resolved before any interior/transit early return.
  if (s.noScript?.active && (s.recoveryTimer > 0 || s.player.health <= 0 || !noScriptAvailable(s, true))) interruptNoScript(s,
    s.recoveryTimer > 0 || s.player.health <= 0 ? s.recoveryReason === 'arrested' ? 'arrested' : 'defeated' : 'interrupted',
    noScriptHooks(s, playableWorld(s, w)));
  if (s.recoveryTimer > 0 || s.player.health <= 0 || s.safehouse.inside || s.venue || s.yard
    || s.rail?.ride || s.county.ride || s.lottery.vacation.trip) { resetEmergencyResponse(s); clearCivicServices(s); }
  if (s.trafficLaw?.stop && !trafficLawEnabled(s))
    stepTrafficLaw(s, input, 0, playableWorld(s, w), trafficLawHooks(s, playableWorld(s, w)));
  // A clear record or an interior transition disarms equipment before any
  // vehicle movement, including frames that return before the pursuit director.
  if (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown' || s.recoveryTimer > 0 || s.player.health <= 0
    || s.safehouse.inside || s.venue || s.yard || s.rail?.ride || s.lottery.vacation.trip)
    retirePoliceContainment(s);
  validatePlayerCover(s, input);
  if ((railRiding(s) || industrialOperating(s) || holdsMercerJack(s)) && (s.foot.cover || s.foot.coverCandidate)) releasePlayerCover(s);
  syncAnimalInjury(s, activeProtagonist(s));
  const before = nutritionFrame(s);
  const wasRailRiding = railRiding(s);
  stepRailTransit(s, Math.min(dt, 1 / 20), railHooks(s, playableWorld(s, w)));
  if (wasRailRiding && !railRiding(s)) {
    // Arrival owns this frame: a held use press cannot board the same train
    // again, and passenger controls must not become a street attack on exit.
    s.interactHeld = input.interact;
    input = { ...EMPTY_INPUT, interact: input.interact };
  }
  stepGameFrame(s, input, dt, w, viewBounds, climate ? roadClimateAt(climate, s.time) : undefined);
  stepNightlifeParticipation(s, input);
  stepOpenFile(s, Math.min(dt, Math.max(0, s.time - before.time)), playableWorld(s, w), openFileHooks(s, playableWorld(s, w)), viewBounds);
  stepRivalEscape(s, rivalHooks(s));
  const aftermathWorld = playableWorld(s, w);
  stepStreetDamage(s, Math.max(0, s.time - before.time), aftermathWorld, viewBounds);
  // Ground-only early returns must not strand a crew or a failed junction.
  const civicWorld = rateCollisionWorld(s, aftermathWorld);
  stepCivicServices(s, Math.min(dt, Math.max(0, s.time - before.time)), civicWorld, worldIncidentHooks(s, civicWorld), viewBounds);
  validatePlayerCover(s, undefined, aftermathWorld);
  stepNutrition(s, s.time - before.time, before);
  stepLottery(s, Math.min(dt, Math.max(0, s.time - before.time)), { emit: (type, key, extra) => emit(s, type, key, extra) });
  stepPager(s, Math.min(dt, Math.max(0, s.time - before.time)), w, pagerHooks(s));
}

/** Pager rewards bank straight into the retry point: pages travel with played time, like street memory. */
function pagerHooks(s: GameState): PagerHooks {
  return {
    emit: (type, key, extra) => emit(s, type, key, extra),
    pay(id, amount) {
      if (!rewardOnce(s, id, amount)) return false;
      const cp = s.checkpoint;
      if (cp && !cp.rewardLedger.includes(id)) { cp.rewardLedger.push(id); cp.cash = Math.min(100_000_000, cp.cash + amount); }
      return true;
    },
  };
}

/** A payphone call chosen on the dial screen. */
export function pagerCall(s: GameState, w: WorldDefinition, id: number): PagerCallResult {
  return placePagerCall(s, w, id, pagerHooks(s));
}

function stepGameFrame(s: GameState, input: GameInput, dt: number, w: WorldDefinition, viewBounds?: ViewBounds, climate?: RoadClimate) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  // A Slack Water instrument has the player's hands: the street keeps moving, the player does not.
  const hands = input;
  if (slackBench(s)) input = { ...EMPTY_INPUT };
  preparePartner(s, playableWorld(s, w), partnerHooks(s, w));
  if (railRiding(s)) {
    dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++;
    s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
    clearStreetScenes(s);
    stepBusinessIncome(s, dt, businessHooks(s, w));
    if (input.interact && !s.interactHeld) interactRail(s, railHooks(s, playableWorld(s, w)));
    s.interactHeld = input.interact;
    // Passenger movement and foot combat cannot act at the train's ground shadow.
    const physical = playableWorld(s, w), index = worldCollisionIndex(physical);
    const clear = new Set<VehicleState>();
    const localCars: VehicleState[] = [];
    prepareTrafficFrame(s);
    prepareTrafficControls(s, physical, dt);
    for (const car of s.vehicles) {
      if (isWatercraft(car) || isHelicopter(car)) continue;
      const nearby = distance(car, s.player);
      if (nearby < 200) localCars.push(car);
      if (nearby < 180 && (car.driver === 'traffic' || !car.driver && Math.hypot(car.vx, car.vz) > .05)) {
        const controls = car.driver === 'traffic' ? aiInput(s, car, dt, physical) : EMPTY_INPUT;
        if (integrateCar(s, car, controls, dt, physical, index, undefined, climate)) clear.add(car);
      } else {
        Object.assign(car.previous, { x: car.x, z: car.z, heading: car.heading });
        if (nearby < 200) car.damageCooldown = Math.max(0, car.damageCooldown - dt);
      }
    }
    resolveVehiclePairs(s, physical, index, clear, localCars);
    stepCrowd(s, dt, physical, (type, key, extra) => emit(s, type, key, extra), viewBounds);
    return;
  }
  if (s.lottery.vacation.trip) {
    dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++;
    clearStreetScenes(s);
    stepBusinessIncome(s, dt, businessHooks(s, w));
    if (input.interact && !s.interactHeld) vacationInteract(s, w, venueHooks(s, w));
    s.interactHeld = input.interact;
    if (s.lottery.vacation.trip) moveOnVacation(s, input, dt);
    return;
  }
  if (s.venue || s.safehouse.inside || s.county.ride || s.yard || s.industrial.active || s.businesses.active || s.racing.active || s.recoveryTimer > 0) clearStreetScenes(s);
  if (s.venue) {
    // The local room owns movement and interactions. Street scenes cannot use
    // the retained exterior position while the player is behind its doorway.
    dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++;
    s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
    stepBusinessIncome(s, dt, businessHooks(s, w));
    // A rack at the pool table owns the visitor's controls. The room, its tills and the city clock keep running.
    const racking = !!s.venue.pool, roomInput = racking ? EMPTY_INPUT : input;
    stepHoldup(s, roomInput, dt, w, holdupHooks(s, w));
    // The Vesper Mutual job owns its presses; an alarm can also end the visit by handing control to Kian.
    const job = stepHeistInterior(s, roomInput, dt, heistHooks(s, w))
      || !!s.venue && !!slackInteriorPrompt(s, slackHooks(s, w)) && roomInput.interact && !s.interactHeld && slackInteract(s, slackHooks(s, w));
    stepSlack(s, slackBench(s) ? hands : roomInput, dt, slackHooks(s, w));
    if (racking) {
      if (s.venue?.pool) stepPool(s, dt, venueHooks(s, w));
      s.interactHeld = input.interact; s.player.moving = false; s.player.sprinting = false;
      return;
    }
    if (input.interact && !input.holdup && !s.interactHeld && !job && s.venue) useVenue(s, w, venueHooks(s, w));
    s.interactHeld = input.interact;
    if (s.venue) moveInVenue(s, input, dt, venueHooks(s, w));
    return;
  }
  if (s.yard) {
    dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++;
    // Hit grace periods run down in the yard exactly as on the street.
    s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
    if (s.retaliation) stepBusinessIncome(s, dt, businessHooks(s, w));
    const index = worldCollisionIndex(w);
    const clear = new Set<VehicleState>();
    const rigs = [s.yard.truck, s.yard.lift, s.yard.van];
    hearPlayerHorn(s, input, w);
    prepareTrafficFrame(s, [...s.yard.street, ...rigs]);
    prepareTrafficControls(s, w, dt, [...s.yard.street, ...rigs]);
    for (const car of s.yard.street) {
      if (!car.driver && car.speed === 0) {
        Object.assign(car.previous, {x: car.x, z: car.z, heading: car.heading});
        if (car.damage) vehicleComponentEvents(s, car, stepVehicleWear(car, dt, { throttle: 0, brake: 0, handbrake: false, offroad: false, lateralSpeed: 0 }));
        clear.add(car); continue;
      }
      const controls = car.driver === 'traffic' ? aiInput(s, car, dt, w) : EMPTY_INPUT;
      if (integrateCar(s, car, controls, dt, w, index, undefined, climate)) clear.add(car);
    }
    resolveVehiclePairs(s, w, index, clear, s.yard.street);
    for (const car of s.yard.street) yieldToYardVehicles(car, rigs);
    const report = (key: string, extra?: Partial<GameEvent>) => emit(s, 'mission', key, extra);
    stepYard(s, s.yard, input, dt, w, index, (car, controls, spec) => {
      integrateCar(s, car, controls, dt, w, index, spec, climate);
    }, report);
    if(s.retaliation){
      const cover=rateCollisionWorld(s,w), hooks=rateHooks(s,w);
      if(!s.yard.outcome && s.retaliation.alarm){
        stepActors(s,dt,cover,(type,key,extra)=>{
          emit(s,type,key,extra);
          if(extra?.impact)rateImpact(s,extra.impact,{x:extra.x??s.player.x,z:extra.z??s.player.z});
        });
        yardWatch(s,cover,hooks);
      }
      // The guards act after the rigs move, so their hits are checked in this same step.
      yardLeadDown(s,s.yard,report);
      if(s.yard.outcome)finishRateYard(s,hooks);
      // Any other recovery raised here leaves the yard, so the street frame counts it down
      // and restores the dock checkpoint instead of leaving it frozen until the yard ends.
      else if(s.recoveryTimer>0)s.yard=undefined;
    }
    stepCrowd(s, dt, w, (type, key, extra) => emit(s, type, key, extra), viewBounds);
    return;
  }
  w=playableWorld(s,w);
  if(isDecember(s.regional?.finale)&&s.recoveryTimer===0){
    dt=Math.min(dt,1/20);s.time+=dt;s.tick++;
    if(input.interact&&!s.interactHeld)interact(s,w);s.interactHeld=input.interact;
    const length=Math.hypot(input.moveX,input.moveZ),old=copyPoint(s.player);
    s.player.moving=length>.06&&!s.regional?.finale?.credits;s.player.sprinting=s.player.moving&&input.sprint;
    if(s.player.moving){
      const scale=(input.sprint?7.2:4.5)*dt/Math.max(1,length);
      s.player.x+=input.moveX*scale;s.player.z+=input.moveZ*scale;
      s.player.heading=Math.atan2(input.moveX,-input.moveZ);resolveFoot(s.player,w);
      s.stats.distance+=distance(old,s.player);
    }
    rememberProtagonist(s);return;
  }
  dt = Math.min(dt, 1 / 20); s.time += dt; s.tick++; s.mission.elapsed += s.mission.completed || s.mission.stage === 'offer' || s.city.freeRoam ? 0 : dt; s.mission.stageTime += dt;
  s.disturbance.incidents = s.disturbance.incidents.filter(time => s.time - time <= 15);
  if (s.disturbance.collisionIncidents)
    s.disturbance.collisionIncidents = s.disturbance.collisionIncidents.filter(time => s.time - time <= 15);
  s.player.damageCooldown = Math.max(0, s.player.damageCooldown - dt);
  if (s.recoveryTimer > 0) {
    // Also cover a restored/reconciled recovery state that did not emit an event.
    if (s.rampage.active) abortRampage(s, rampageHooks(s, w), s.recoveryReason === 'arrested' ? 'Arrest ended the contract. No payout.' : 'You were taken out. No payout.');
    forfeitHoldup(s, { emit: (key, extra) => emit(s, 'mission', key, extra) });
    forfeitArmored(s, { emit: (type, key, extra) => emit(s, type, key, extra) });
    if (s.racing.active) abortStreetRace(s, w, racingHooks(s, w), s.recoveryReason === 'arrested' ? 'Arrest ended your race. The stake is forfeited.' : 'You were taken out. The stake is forfeited.');
    if (s.businesses.active && !s.businesses.active.suspended) {
      const recovery = s.recoveryTimer; s.recoveryTimer = 0;
      suspendBusinessShift(s, businessHooks(s, w), s.recoveryReason === 'arrested'
        ? 'Dispatch paused the shift after your arrest.' : 'Dispatch paused the shift while you recover.');
      s.recoveryTimer = recovery;
    }
    if (s.rare.active) { const recovery = s.recoveryTimer; s.recoveryTimer = 0; leaveCurrentActivity(s, w); s.recoveryTimer = recovery; }
    s.recoveryTimer = Math.max(0, s.recoveryTimer - dt); if (s.recoveryTimer === 0) resetCheckpoint(s, w, true); return;
  }
  stepBusinessIncome(s, dt, businessHooks(s, w));
  if (activeProtagonist(s) === 'mara' && !s.rampage.active && !s.industrial.active && !s.racing.active && !s.rare.active && !s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active && s.mission.stage === 'offer' && near(s.player, HARBOR_PHONE, 30) &&
    Math.floor((s.mission.stageTime + 3.7) / 4) !== Math.floor((s.mission.stageTime + 3.7 - dt) / 4)) emit(s, 'dialogue', 'harbor_phone_ring');
  const delivery = s.vehicles.find(v => v.id === 'starter');
  if (!s.city.freeRoam && s.mission.stage === 'delivery' && delivery?.health === 0 && !awaitingVehicleBlast(delivery)) {
    s.recoveryTimer = 1.8; s.recoveryReason = 'delivery_lost';
    emit(s, 'recovery', 'p00_delivery_lost', { text: 'The Aster is disabled. Returning to the last checkpoint.' }); return;
  }
  if(isCountyWorld(w))streamCountyResidents(s,w);
  const wasInside = !!s.safehouse.inside, wasRiding = !!s.county.ride;
  // The console owns the raw controls. Its operator stays on the ground while
  // traffic, weather, actors and consequences continue around the machine.
  const industrialInput = input, industrialWasOperating = industrialOperating(s);
  input = industrialPlayerInput(s, input);
  if (s.trafficLaw?.stop) {
    const refused = input.command && s.trafficLaw.stop.phase === 'citation' && performTrafficStopAction(s, 'refuse', w);
    input = { ...input, command: false, holdup: false, interact: refused ? false : input.interact };
  }
  const incidentInput = input;
  input = prepareNoScript(s, input, dt, w, noScriptHooks(s, w));
  stepHoldup(s, input, dt, w, holdupHooks(s, w));
  if (input.holdup || s.holdups.active) input = { ...input, interact: false, attack: false, command: false, reload: false,
    equip: undefined, weaponCycle: false, weaponSlot: undefined,
    // The held threat faces the selected clerk throughout the normal foot/combat
    // update, which would otherwise turn back toward a stale mouse aim vector.
    ...(s.holdups.active ? { aimX: Math.sin(s.player.heading), aimZ: -Math.cos(s.player.heading) } : {}) };
  if (input.interact && !s.interactHeld) interact(s, w); s.interactHeld = input.interact;
  input = industrialPlayerInput(s, input);
  if (s.lottery.vacation.trip) { moveOnVacation(s, input, dt); return; }
  if (railRiding(s)) return;
  if (s.venue) { moveInVenue(s, input, dt, venueHooks(s, w)); return; }
  // Crossing to December replaces the physical world in the middle of this input frame.
  if (isDecember(s.regional?.finale)) return;
  if (s.safehouse.inside) { moveIndoors(s, input, dt); return; }
  if (wasInside) return;
  if (s.county.ride) {
    const hooks=countyHooks(s,w,viewBounds), index=worldCollisionIndex(w);
    populateCounty(s,hooks);
    hearPlayerHorn(s, EMPTY_INPUT, w);
    prepareTrafficFrame(s);
    prepareTrafficControls(s, w, dt);
    for(const car of s.vehicles) if(car.driver==='traffic' && distance(car,s.player)<150) {
      integrateCar(s,car,aiInput(s,car,dt,w),dt,w,index,undefined,climate);
    }
    if(s.player.x>COUNTY_EDGE)stepCrowd(s,dt,w,(type,key,extra)=>emit(s,type,key,extra),viewBounds);
    stepCoach(s,dt,hooks); return;
  }
  if (wasRiding) return;
  const physical=rateCollisionWorld(s,w);
  const animalRevision = s.animals.revision;
  hearPlayerHorn(s, input, physical);
  const combatEmit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => {
    emit(s, type, key, extra);
    if (extra?.impact) streetRaceImpact(s, { ...extra, id: s.eventSerial, type, key }, racingHooks(s, physical));
    const hit = extra?.impact;
    if (hit?.targetId.startsWith('rare-')) {
      s.rare.revision++;
      if (s.rare.active || rareAvailable(s)) captureCheckpoint(s, w);
      else if (hit.targetKind === 'npc' && s.checkpoint.rare) {
        // A settled person's injury is durable without moving another story's
        // retry point or replacing any shared vehicle recovery snapshot.
        const injured = snapshotRare(s).actors.find(actor => actor.id === hit.targetId);
        if (injured) {
          s.checkpoint.rare.actors = s.checkpoint.rare.actors.filter(actor => actor.id !== injured.id).concat(injured);
          s.checkpoint.rare.revision = s.rare.revision;
        }
      }
    }
    if (hit && highImpact(s,hit,physical)) {
      const at={x:extra?.x??s.player.x,z:extra?.z??s.player.z};
      requestStreetReport(s,{kind:'violence',tier:3,at,armed:hit.source==='firearm',officerDown:true},physical,35);
      highHooks(s,w).save();
    }
    if(hit)rateImpact(s,hit,{x:extra?.x??s.player.x,z:extra?.z??s.player.z});
    if (hit) crimeImpact(s, hit, physical);
    if (hit) { worldIncidentImpact(s, hit); civicImpact(s, hit, physical); }
    const byPlayer = hit?.instigatorId === 'player' || !!s.player.vehicleId && hit?.instigatorId === s.player.vehicleId;
    // The partner's fire on police is the crew's violence: it draws the same response as the player's own.
    const byCrew = !!hit && isPartnerActor(hit.instigatorId ?? '');
    const crewActor = byCrew ? s.peds.find(actor => actor.id === hit!.instigatorId) : undefined;
    const crewSubject = crewActor ? actorWitnessSubject(s, crewActor, crewActor.id === 'partner-mara' ? 'mara' : 'kian') : undefined;
    if (byPlayer && hit?.targetKind === 'animal') {
      const animal = s.animals.actors.find(actor => actor.id === hit.targetId);
      if (animal?.ownerId && hit.source !== 'vehicle') recordWitnessedViolence(s, animal, physical);
      if (animal) panicCrowd(s, animal, animal.ownerId ? 12 : 6, physical);
    }
    const intervention = hit?.targetKind === 'civilian' && samaritanHit(s,hit.targetId,
      !!byPlayer,w,(t,k,e) => emit(s,t,k,e),hit.source) === 'rescue';
    const crimeLocal = hit?.targetKind === 'npc' ? crimeActor(s, hit.targetId) : undefined;
    const policeVictim = hit?.targetKind === 'npc' ? s.peds.find(actor => actor.id === hit.targetId && actor.role === 'officer' && actor.pursuit) : undefined;
    const culprit = byCrew ? crewSubject?.target : activePosition(s);
    if ((byPlayer || byCrew) && culprit && hit && hit.damage > 0 && hit.source !== 'fire' && policeVictim && policeVictim.health > 0 &&
      (hit.source !== 'vehicle' || hit.damage >= 20) &&
      officerCanSee(s, { ...policeVictim, stunTimer: 0 }, culprit, physical, crewSubject?.altitude)) {
      // Bypass only the immediate hit reaction; range, facing, cover and actual
      // stun effects still gate identification. Burning is not a fresh sighting.
      dispatchIncident(s, { kind: 'violence', tier: 2, at: copyPoint(culprit),
        observedAt: s.time, suspect: crewSubject?.evidence ?? snapshotSuspect(s), armed: hit.source === 'firearm' || hit.source === 'explosion' }, false);
    }
    if (!intervention && (byPlayer || byCrew && !!policeVictim && !!crewSubject) && hit && hit.damage > 0 && (hit.source !== 'vehicle' || hit.fatal || hit.damage >= 20) &&
      (hit.targetKind === 'civilian' || crimeLocal && crimeLocal.role !== 'offender' || policeVictim))
      recordWitnessedViolence(s, { x: extra?.x ?? s.player.x, z: extra?.z ?? s.player.z }, physical,
        false, 52, false, hit.source === 'firearm' || hit.source === 'explosion', policeVictim ? hit.fatal ? 3 : 2 : 1, crewSubject);
  };
  const flying = isHelicopter(activeVehicle(s));
  // Aircraft controls own the trigger and collective; street attacks stay holstered in flight.
  if (flying || s.player.swimming || isWatercraft(activeVehicle(s))) input = { ...input, attack: false, dodge: false, command: false, reload: false, equip: undefined, weaponCycle: false, weaponSlot: undefined };
  const wasArmed = hasDrawnGun(s);
  const beforeFoot = { x: s.player.x, z: s.player.z };
  const weaponNoise = (p: Vec2, radius: number, gun = true) => {
    streetRaceGunfire(s, p, racingHooks(s, physical), gun); streetWitness(s,p,physical,combatEmit);
    panicCrowd(s,p,radius,physical); alertActorsToNoise(s,p,radius,combatEmit,physical);
    recordWitnessedViolence(s,p,physical,true,radius,gun);
    if (gun) policeHearGunshot(s, p, radius, physical);
    frightenTraffic(s,p,radius,physical,'player'); signalAnimalNoise(s,p,radius);
  };
  // Only the player's weapon callbacks attribute a hit to the player. The shared
  // damage helper also handles NPC fire and vehicle blasts with other sources.
  const playerWeaponHit = (car: VehicleState, amount: number, dx?: number, dz?: number, source?: DamageSource, hit?: Vec2 & { y?: number }) => {
    const before = car.health;
    damageVehicleByWeapon(s, car, amount, dx, dz, source, hit);
    if (car.health < before) {
      const event: GameEvent = { id: s.eventSerial, type: 'combat', key: 'damage_impact', x: car.x, z: car.z,
        impact: { source: source ?? 'firearm', targetId: car.id, targetKind: 'vehicle', instigatorId: 'player',
          directionX: dx ?? 0, directionZ: dz ?? 0, damage: before - car.health, fatal: car.health <= 0, strength: Math.min(1, amount / 40) } };
      streetRaceImpact(s, event, racingHooks(s, physical));
      rampageImpact(s, event);
    }
    if (car.health < before) provokeTrafficDriver(s, car, { kind: 'weapon', offenderId: 'player',
      severity: clamp((before - car.health) / 35, .08, 1), at: activePosition(s) });
  };
  const firearmTrace = (from: Vec2, to: Vec2) => {
    if (!s.wanted.firedOnPeople && firedOnPeople(s,from,to,physical))
      recordWitnessedViolence(s,from,physical,true,52,true,true);
  };
  // Marr's men are taking her alive and Mara has no gun yet: the seizure holsters anything in hand and refuses a draw.
  if(unarmedBeat(s.highWater?.beat)) {
    equipWeapon(s,'unarmed');s.combat.equipped='unarmed';
    input={...input,equip:undefined,weaponCycle:false,weaponSlot:0,attack:false};
  }
  if (!s.city.freeRoam && courtesyUnarmed(s)) {
    if (input.equip && input.equip !== 'unarmed' || input.weaponCycle || input.weaponSlot !== undefined && input.weaponSlot !== 0) emit(s, 'mission', 'm05_no_gun', { text: NO_GUN_TEXT });
    const holster = s.combat.equipped !== 'unarmed' || s.arsenal.equipped !== 'unarmed';
    input = { ...input, equip: undefined, weaponCycle: false, weaponSlot: holster ? 0 : undefined };
  }
  // Two arsenals share one trigger. Drawing from either holsters the other, so
  // a single press can never fire a street-supply weapon and a catalog weapon together.
  if (input.equip && !equipWeapon(s, input.equip) && input.equip !== 'unarmed')
    emit(s, 'combat', 'weapon_unavailable', { text: s.safehouse.stowed.includes(input.equip) ? 'Stored in the steel cabinet at Flat 4.' : supplyLead(s, input.equip).text });
  else if (input.equip) s.combat.equipped = 'unarmed';
  if (!industrialOperating(s) && !holdsMercerJack(s)) stepPlayerCover(s, input, dt, physical, combatEmit);
  // A held trigger becomes a fresh press only when the body reaches its firing position.
  // This preserves semi-automatic input and spends no ammunition against the attached wall.
  const firingInput = coverCanFire(s) ? input : { ...input, attack: false };
  stepFootActions(s, firingInput, dt, physical, combatEmit);
  stepArsenal(s, firingInput, dt, physical, { sizes: VEHICLE_SPECS, emit: combatEmit,
    hitCar: (car, amount, dx, dz, source, hit) => playerWeaponHit(car, amount, dx, dz, source, hit), report: () => weaponNoise(activePosition(s), 48, isStreetFirearm(s.arsenal.equipped)),
    firearmTrace: (weapon, from, to) => { if (isStreetFirearm(weapon)) firearmTrace(from, to); },
  });
  const catalogBefore = s.combat.equipped;
  stepCombat(s, firingInput, dt, physical, combatEmit, {
    damageNpc: (ped, damage, dx, dz, strength, source = 'firearm') => { damageNpc(s, ped, damage, source, dx, dz, strength, combatEmit, physical); },
    damageCivilian: (ped, damage, dx, dz, strength, source = 'firearm') => { damageCivilian(s, ped, damage, source, dx, dz, strength, combatEmit, 'player', physical); },
    damageVehicle: playerWeaponHit,
    noise: (p, radius, incident) => {
      // A missed bat swing and a canister leaving the hand are not gunshots.
      // Actual hits have their own attribution; thrown threats resolve where
      // they detonate, even if the player has since selected another weapon.
      if (incident?.phase === 'swing' || incident?.phase === 'throw') {
        alertActorsToNoise(s, p, radius, combatEmit, physical);
        return;
      }
      weaponNoise(p, radius, !incident || incident.phase === 'discharge' && isCatalogFirearm(incident.weapon));
    },
    firearmTrace: (weapon, from, to) => { if (isCatalogFirearm(weapon)) firearmTrace(from, to); },
  });
  // Only a catalog draw that took effect, or slot 0, puts the street weapon away. A refused
  // slot (unowned or stowed) leaves the drawn street weapon and its reload as they were.
  const selected = input.weaponSlot === undefined ? undefined : WEAPON_ORDER[input.weaponSlot];
  const catalogTookOver = s.combat.equipped !== catalogBefore || selected !== undefined && s.combat.equipped === selected;
  if (s.arsenal.equipped !== 'unarmed' && catalogTookOver) equipWeapon(s, 'unarmed');
  const controlled = activeVehicle(s), collisionIndex = worldCollisionIndex(physical);
  const liftSpeed=drivingFridayLift(s)&&controlled?controlled.speed:0;
  const clearVehiclePoses = new Set<VehicleState>();
  refreshRegionalTraffic(s, physical, viewBounds);
  streamTrafficPatrols(s, physical, viewBounds);
  stepMarineTraffic(s, dt, physical, viewBounds, vehiclePopulationLimit(physical));
  prepareTrafficFrame(s);
  prepareTrafficControls(s, physical, dt);
  for (const car of s.vehicles) {
    if (isWatercraft(car)) {
      stepWatercraft(s, car, car === controlled ? input : marineInput(s, car, dt, physical), dt, physical, watercraftHooks(s, physical));
      clearVehiclePoses.add(car); continue;
    }
    if (isHelicopter(car)) {
      if (car.role === 'police' && car.driver === 'police' && car.health > 0) continue;
      stepHelicopter(s, car, car === controlled ? input : EMPTY_INPUT, dt, physical, helicopterHooks(s, physical));
      clearVehiclePoses.add(car); continue;
    }
    if (!car.driver && Math.abs(car.vx) + Math.abs(car.vz) < .025) {
      car.previous = { x: car.x, z: car.z, heading: car.heading }; car.speed = 0;
      if (car.damage) vehicleComponentEvents(s, car, stepVehicleWear(car, dt, { throttle: 0, brake: 0, handbrake: false, offroad: false, lateralSpeed: 0 }));
      car.damageCooldown = Math.max(0, car.damageCooldown - dt); continue;
    }
    const clearPose = integrateCar(s, car, hasCombatStatus(s, car.id, 'stun') ? { ...EMPTY_INPUT, brake: 1, handbrake: true }
      : car === controlled ? fridayDrive(s,car,streetRacePlayerInput(s, input)) : car.driver === 'traffic' || car.driver === 'police' || car.driver === 'emergency' || car.driver === 'rival' || car.driver === 'racer'
        ? aiInput(s, car, dt, isAmbientTrafficDriver(car) || car.role === 'emergency' || unclaimedStreetService(s, car) ? physical : w) : EMPTY_INPUT, dt, w, collisionIndex,fridayHandlingSpec(s,car),climate);
    if (clearPose) clearVehiclePoses.add(car);
  }
  stepAirSupport(s, dt, physical, helicopterHooks(s, physical), viewBounds, vehiclePopulationLimit(physical));
  resolveVehiclePairs(s, physical, collisionIndex, clearVehiclePoses);
  stepContainmentContacts(s, containmentHooks(s, physical));
  if(mercerLaneOpen(s))for(const car of s.vehicles)if(car.driver)meetMercerPalletInVehicle(s,car);
  if(s.friday&&(fridayHandling(s)||s.friday.stage==='travel'||s.friday.stage==='settle'||s.player.vehicleId===FRIDAY.lift.id||s.friday.payee&&!s.friday.leftBay))stepFriday(s,input,dt,collisionIndex,fridayHooks(s,w),liftSpeed);
  if (controlled) {
    s.player.x = controlled.x; s.player.z = controlled.z; s.player.heading = controlled.heading; s.player.moving = controlled.speed > 0.25; s.player.sprinting = false;
    s.stats.distance += controlled.speed * dt; s.stats.topSpeed = Math.max(s.stats.topSpeed, controlled.speed);
    if (controlled.health <= 0) {
      controlled.wreckTimer += dt;
      if (controlled.wreckTimer > 1.25 && (!isHelicopter(controlled) || controlled.flight?.grounded || controlled.wreckTimer > 9) && controlled.speed < 8 && !exitVehicle(s, w, true) && controlled.wreckTimer > 4) {
        s.recoveryTimer = 1.4; s.recoveryReason = 'stranded'; emit(s, 'recovery', 'vehicle_stranded', { text: 'No safe exit. Returning to your last checkpoint.' });
      }
    }
  } else if (s.player.swimming) {
    stepSwimming(s, input, dt, watercraftHooks(s, physical));
    s.stats.distance += distance(beforeFoot, s.player);
  } else if(holdsMercerJack(s)){
    if(pushMercerJack(s,input,dt)){
      captureCheckpoint(s,w);emit(s,'mission','story_checkpoint');emit(s,'mission','story_note',{text:'East turn clear. Mara has room to bring the truck in.'});
    }
  } else {
    const length = Math.hypot(input.moveX, input.moveZ), dodging = s.foot.dodgeTimer > 0;
    const covered = !!s.foot.cover, coverDistance = covered ? distance(beforeFoot, s.player) : 0;
    const magnitude = covered ? Math.min(1, coverDistance / Math.max(.001, 2.6 * dt)) : dodging ? 1 : Math.min(1, length);
    const mx = covered ? (s.player.x - beforeFoot.x) / Math.max(.001, coverDistance) : dodging ? s.foot.dodgeX : length ? input.moveX / length : 0;
    const mz = covered ? (s.player.z - beforeFoot.z) / Math.max(.001, coverDistance) : dodging ? s.foot.dodgeZ : length ? input.moveZ / length : 0;
    const injuryPace = s.animalInjury.limpRemaining > 0 ? .78 : 1;
    const speed = hasCombatStatus(s, 'player', 'stun') ? 0 : dodging ? 13 : (s.foot.sneaking ? 2.6 : input.sprint ? 8 : 4.5) * injuryPace;
    const oldZ=s.player.z;
    if (!covered) { s.player.x += mx * speed * magnitude * dt; s.player.z += mz * speed * magnitude * dt; }
    if(s.highWater?.beat==='phone'||s.highWater?.beat==='signature'){
      s.player.x=clamp(s.player.x,-362.05,-350.9);s.player.z=clamp(s.player.z,-413.7,-406.65);
    }
    if(s.retaliation)constrainSouthGate(s,oldZ);
    s.player.moving = speed > 0 && magnitude > .05; s.player.sprinting = input.sprint && s.player.moving && !s.foot.sneaking;
    if (!covered) {
      if (s.foot.attackTimer > 0 && s.foot.strikeX !== undefined) s.player.heading = Math.atan2(s.foot.strikeX, -s.foot.strikeZ!);
      else if (Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > .12) s.player.heading = Math.atan2(s.foot.aimX, -s.foot.aimZ);
      else if (s.player.moving) s.player.heading = Math.atan2(mx, -mz);
    }
    resolveFoot(s.player, physical, collisionIndex);
    for (const car of s.vehicles) {
      if (s.player.damageCooldown > 0) break;
      const hit = sweptVehiclePedestrianContact(s.player, .5, car, { x: mx * speed * magnitude, z: mz * speed * magnitude }, dt);
      if (!hit || hit.vehicleClosingSpeed <= 2.8 || hit.closingSpeed <= 4) continue;
      const damage = applyPlayerDamage(s, (hit.closingSpeed - 3) * 3.5); s.player.damageCooldown = 1.2;
      s.player.x += hit.nx * Math.min(3, hit.depth + .7); s.player.z += hit.nz * Math.min(3, hit.depth + .7); resolveFoot(s.player, physical, collisionIndex);
      combatEmit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: damage,
        impact: { source: 'vehicle', targetId: 'player', targetKind: 'player', instigatorId: car.id, directionX: hit.nx, directionZ: hit.nz,
          damage, fatal: s.player.health === 0, strength: Math.min(1, hit.closingSpeed / 22) } });
    }
  }
  validatePlayerCover(s, undefined, physical);
  stepAnimalInjury(s, dt, amount => applyPlayerDamage(s, amount));
  for (const attack of stepAnimals(s, dt, physical, input)) {
    if (s.player.vehicleId || s.player.health <= 0 || s.recoveryTimer > 0 || s.foot.dodgeTimer > 0 || s.player.damageCooldown > 0) continue;
    const animal = s.animals.actors.find(actor => actor.id === attack.animalId);
    if (!animal || !clearAnimalContact(s, physical, s.player, animal, .75)) continue;
    const damage = applyPlayerDamage(s, attack.damage);
    if (damage <= 0) continue;
    s.player.damageCooldown = .75;
    recordAnimalInjury(s, animal, damage, combatEmit);
    panicCrowd(s, animal, Math.min(14, ANIMAL_SPECIES[animal.speciesId].mass * .25 + 3), physical);
    combatEmit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: damage,
      impact: { source: 'melee', targetId: 'player', targetKind: 'player', instigatorId: attack.animalId,
        directionX: attack.directionX, directionZ: attack.directionZ, damage, fatal: s.player.health <= 0, strength: attack.strength } });
  }
  stepAnimalVehicleContacts(s, dt, physical, combatEmit);
  stepMarineCastaways(s, dt);
  stepVehicleFires(s, dt, physical);
  if (s.animals.revision !== animalRevision) {
    s.checkpoint.animals = animalSnapshot(s.animals);
    s.checkpoint.animalInjury = structuredClone(s.animalInjury);
  }
  // Only a lead still standing can collect a find or advance the campaign this tick.
  if (s.player.health > 0 && !s.rampage.active && !isHelicopter(activeVehicle(s)) && !isWatercraft(activeVehicle(s)) && !s.player.swimming) stepSupplies(s, w, (text, weapon) => supplyPickedUp(s, w, text, weapon));
  // The campaign advances only from its own vehicle, so its lap clock and wreck check also run off the ground.
  if (s.player.health > 0 && activeProtagonist(s) === 'mara' && !s.rampage.active && !s.industrial.active && !s.racing.active && !s.rare.active && !s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active) updateCampaign(s, dt, w);
  stepCrowd(s, dt, physical, combatEmit, viewBounds, input, {x:s.player.x-beforeFoot.x,z:s.player.z-beforeFoot.z}, true);
  const call=s.disturbance.call;
  if (call?.stage==='reported') {
    s.disturbance.call=undefined;
    dispatchIncident(s,call,true);
  }
  if (activeProtagonist(s) === 'mara' && !s.rampage.active && !s.industrial.active && !s.racing.active && !s.rare.active && !s.businesses.active && !s.night.active) stepPalace(s, dt, w, wasArmed, combatEmit, (ped,dx,dz)=>safeWalk(ped,dx,dz,s,w), (suspect,evidence)=>{
    if(suspect==='player' && s.wanted.phase==='clear' && (s.city.freeRoam || s.mission.completed || s.mission.stage==='offer')) {
      beginPursuit(s,1,{x:291,z:-575},'observed'); s.wanted.dispatchIn=DISPATCH_SECONDS;s.wanted.civilianReport=true;
      if (evidence && cityCanStart(s, false, true, true) && !s.city.active) s.wanted.identity = createPoliceIdentification(evidence, 'witness');
    }
    if (suspect === 'player' && evidence) recordSuspectEvidence(s, evidence, 'witness');
    emit(s,'pursuit','palace_report',{ref:suspect,text:suspect==='player'
      ? 'Grand Palace bartender reports a woman drew on the doorman.'
      : 'Grand Palace bartender identifies the doorman as the armed suspect.'});
  });
  stepActors(s, dt, physical, combatEmit);
  stepPartner(s, input, dt, physical, { ...partnerHooks(s, physical), emit: combatEmit });
  stepEmergencyResponse(s, dt, physical, emergencyHooks(s, physical), viewBounds);
  if (!s.player.vehicleId && !s.player.swimming) {
    resolvePlayerContacts(s, beforeFoot, physical, collisionIndex);
    const traveled = distance(beforeFoot, s.player);
    s.player.moving &&= traveled > .001;
    s.player.sprinting &&= s.player.moving;
    if (s.player.moving) s.stats.distance += traveled;
  }
  const ride = activeVehicle(s);
  // Aircraft, boats and swimming lift the player off the street. Their vertical projection must not
  // reach street objectives, but activity clocks, failure checks and recovery keep running.
  const grounded = !isHelicopter(ride) && !isWatercraft(ride) && !s.player.swimming;
  const stopped = ride ? !isAirborne(ride) && ride.speed < 1.15 && Math.abs(input.throttle) < .08
    : Math.hypot(input.moveX, input.moveZ) <= .05 && s.foot.dodgeTimer === 0 && s.foot.attackTimer === 0;
  stepTrafficLaw(s, input, dt, physical, trafficLawHooks(s, physical));
  updatePursuit(s, dt, physical, stopped, viewBounds);
  stepMarineEnforcement(s, dt, physical, watercraftHooks(s, physical));
  stepIndustrial(s, industrialWasOperating || !industrialOperating(s) ? industrialInput : { ...industrialInput, interact: false, dodge: false, handbrake: false }, dt, w, industrialHooks(s, w));
  // An entered race keeps its clock off the ground; leaving the car retires it exactly as on the street.
  if (grounded || s.racing.active) stepStreetRacing(s, dt, w, racingHooks(s, w));
  if (grounded) stepRareDirector(s, input, dt, w, rareHooks(s, w));
  stepArmored(s, input, dt, physical, armoredHooks(s, physical, viewBounds));
  stepHeist(s, input, dt, heistHooks(s, physical));
  stepSlack(s, slackBench(s) ? hands : input, dt, slackHooks(s, physical));
  if (s.mission.completed) stepClassifieds(s, dt, classifiedsHooks(s, w));
  if (s.recoveryTimer > 0) return;
  if (!grounded && s.rampage.active) abortRampage(s, rampageHooks(s, w), 'You left the streets. Contract abandoned; no payout.');
  const hurt = () => {
    s.recoveryTimer = 1.4; s.recoveryReason = 'hurt';
    emit(s, 'recovery', 'hurt', { text: grounded ? 'Back to the checkpoint. Essential evidence is safe.' : 'Returning to your last safe checkpoint.' });
  };
  // Fatal damage settles first. A downed lead cannot complete an objective, collect a payout
  // or replace the retry checkpoint through any director below in the same tick.
  if (s.player.health <= 0) {
    if (!s.player.swimming) rememberProtagonist(s);
    hurt();
    // A street contract records its own failure; it can no longer pay out.
    if (s.rampage.active) stepRampage(s, dt, physical, rampageHooks(s, physical));
    return;
  }
  if (grounded) {
    // Story beats advance by location, so they wait for the street. None of them runs a deadline,
    // and their vehicle and passenger failure checks resolve on the first grounded tick.
    if (activeProtagonist(s) === 'mara' && !s.rampage.active && !s.industrial.active && !s.racing.active && !s.rare.active && !s.city.freeRoam && !s.city.active && !s.businesses.active && !s.night.active) updateMission03(s, dt, w, mission03Hooks(s, w));
    if (activeProtagonist(s) === 'mara' && !s.rampage.active && !s.industrial.active && !s.racing.active && !s.rare.active && !s.businesses.active && !s.city.freeRoam) updateCourtesy(s, dt, w, courtesyHooks(s, w));
    if (!s.rampage.active && !s.industrial.active && !s.rare.active && s.story.stage!=='done' && storyBusy(s)) stepStory(s,dt,w,peopleHooks(s,w));
    if(!s.rampage.active && !s.industrial.active && !s.rare.active && s.story.stage==='done' && (activeProtagonist(s) === 'mara' || storyBusy(s)))stepRate(s,physical,rateHooks(s,w));
    if (!s.rampage.active && !s.industrial.active && !s.rare.active && s.retaliation?.stage === 'done') stepHigh(s,physical,highHooks(s,w),dt);
    if(!s.rampage.active && !s.industrial.active && s.highWater?.beat==='done'){
      const hooks=regionalHooks(s,physical);
      stepRegional(s,physical,hooks,dt);
      if(s.regional?.storm)stormStep(s,physical,hooks,dt);
      else if(s.regional?.stormPrep?.active)prepStep(s,hooks,dt);
      else stepAct(s,physical,hooks,dt);
    }
  }
  // Job clocks and failure checks run in every mode. Handoffs, gates and deliveries still need the
  // job vehicle or a foot handoff, so a flight or a swim cannot complete them.
  stepBusinesses(s, dt, w, businessHooks(s, w));
  stepCity(s, dt, w, cityHooks(s, w), grounded);
  if (grounded || s.night.active) stepNightDirector(s, input, dt, w, cityHooks(s, w));
  stepCounty(s, dt, countyHooks(s,w,viewBounds), grounded);
  if (grounded) {
    stepCityCrime(s, input, dt, physical, crimeHooks(s), viewBounds);
    stepWorldIncidents(s, dt, physical, worldIncidentHooks(s, physical), viewBounds);
    // All damage, witness reports and arrest decisions precede contract settlement.
    stepRampage(s, dt, physical, rampageHooks(s, physical));
    stepNoScript(s, incidentInput, dt, physical, noScriptHooks(s, physical));
  } else if (s.worldIncidents?.scene) {
    // A crew already fighting a fire keeps working when the player leaves the road.
    stepWorldIncidents(s, dt, physical, worldIncidentHooks(s, physical), viewBounds);
  }
  if (!s.player.swimming) rememberProtagonist(s);
  // A missing, wrecked or blocked offer is retried every second until a drivable one is placed.
  if (grounded && s.mission.completed && !s.sideJob.active && !dispatchVehicleReady(s) && s.tick % 60 === 0 && ensureSideVehicle(s, w)) captureCheckpoint(s, w);
  if (s.player.health <= 0 && s.recoveryTimer === 0) hurt();
  s.vehicles = s.vehicles.filter(car => car.flight || car.marine || car.role !== 'police' ||
    s.trafficLaw?.stop?.patrolId === car.id ||
    s.trafficLaw?.patrolRoutes[car.id] && distance(car, activePosition(s)) < 250 ||
    s.wanted.phase !== 'clear' && policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, s.wanted.tier) ||
    car.id === s.regional?.ride || car.id === s.player.vehicleId || policeCarHasFieldCrew(s, car) ||
    distance(car, activePosition(s)) < 100 || (viewBounds && !outsideView(car, viewBounds)));
}
