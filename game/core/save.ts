import { HELIPADS } from '../helicopter-content';
import { animalSnapshot, restoreAnimalState } from './animals';
import { restoreAnimalInjury } from './animal-injuries';
import { FLIGHT_CEILING } from './helicopters';
import { CLOTHING_OUTFITS, clothingOutfit, freshWardrobe, type WardrobeState } from '../clothing-catalog';
import { SURVEY_STAGES, type SurveyStage } from '../county-places';
import { readFinale } from './finale-save';
import { atFarShore, isFarShore } from '../regions/finale';
import { readStorm, readStormPrep, STORM_MODELS } from './act-vi-save';
import { ACT_CARGO, ACT_STEPS, type ActProgress, type MemorialBeat } from '../regions/act-v';
import { chapterNumber, STEPS, type RegionalProgress } from '../regions/chapter';
import { inOpenLand } from '../regions/world';
import { playableWorld, countyOpen, FARM_STAGES, openCountyWorld, TRUCK_ID, WAGON_ID, COACH_ID, type FarmStage } from '../bellwether';
import type { CountyRecord } from './bellwether';
import { WORK_KINDS, recoveryIds, type Connection, type CountyOrder, type WorkKind } from './county-work';
import { COUNTY_TRAFFIC, isCountyFleetCar } from './county-vehicles';
import { COUNTY_PARKING } from '../county-businesses';
import { TEST_DONE, TEST_CAR } from '../siren-test';
import { createGame, resetCheckpoint } from './simulation';
import { AMMO, freshLoadout, isWeapon, WEAPONS, WEAPON_IDS, type AmmoId, type Loadout } from '../arsenal';
import { SUPPLY_SITES, weaponReleased } from '../supplies';
import { freshStory, PEOPLE_JOBS, REPO_CAR, SUPPLIER_TRUCK, STAGES, storyJob, type StoryProgress } from '../people-like-us';
import { createCampaign } from './campaign';
import { storyActor } from './people-like-us';
import { PROLOGUE_STAGES } from '../content';
import { awaitingTicket } from './prologue';
import { M03_ENCOUNTER } from '../m03-content';
import { COURTESY_RULES, OFFICER_IDS } from '../m05-content';
import { ALL_CONTRACTS, CITY_FINDS, CITY_JOB_LIMIT, cityContract } from '../city-activities';
import { CITY_DISTRICTS } from '../city-content';
import { NIGHT_JOBS } from '../night-work';
import { CRIME_GANGS, crimeDefinition } from '../city-crime-content';
import type { CrimeOutcome, CrimeProgress } from './crime-types';
import type { WorldIncidentDeed, WorldIncidentFamily, WorldIncidentOutcome, WorldIncidentProgress, WorldIncidentRecord } from './world-incident-types';
import { readCivicServices } from './civic-save';
import { DEEDS, VISITS, newStreet, type PersonalMemory, type StreetHistory } from './street-memory';
import { createCityState } from './city-life';
import { defaultVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import { WEAPON_CATALOG, WEAPON_ORDER, type FirearmId, type WeaponId } from '../weapon-catalog';
import { createCombatState, type CombatSnapshot, type WeaponAmmo } from './combat';
import type { CampaignState, Checkpoint, CityState, CourtesyStage, GameState, MissionState, NightProgress, NpcSnapshot, SideJobState, VehicleDamageState, VehicleKind, VehicleSnapshot, WorldDefinition } from './types';
import { VEHICLE_FIRE_SUPPRESSION_TIME, VEHICLE_WRECK_FIRE_TIME, VEHICLE_ODOMETER_LIMIT, vehicleWheelLayout } from './vehicle-damage';
import { readFriday } from './friday-save';
import { readProtagonists, readRare } from './rare-save';
import { MARINE_BOUNDS, MARINAS, supportsMarineWorld } from '../marine-world';
import { isWatercraftModel } from '../watercraft-roster';
import { marineHullFits } from './marine-navigation';
import { rareDefinition } from '../rare-events';
import { BUSINESSES, businessDefinition, businessMission } from '../business-content';
import { BUSINESS_CUSTOMER_ID, BUSINESS_REPEAT_LIMIT, businessCustomerId } from './businesses';
import { readBusinesses } from './business-save';
import { readStreetRacing } from './street-racing-save';
import { readRampage } from './rampage-save';
import { RAMPAGE_LIMIT } from '../rampage-content';
import { readIndustrial } from './industrial-save';
import { readVehicleBuild, readWorkshop, validateWorkshopOwnership } from './workshop-save';
import { readClassifieds, validateClassifiedsOwnership } from './classifieds-save';
import { readLottery } from './lottery-save';
import { readPager, snapshotPager } from './pager-save';
import { readPartner, savePartner } from './partner-save';
import { readNoScript, saveNoScript } from './no-script-save';
import { createStreetDamage, snapshotStreetDamage } from './street-damage';
import { readStreetDamage } from './street-damage-save';
import { createRivals, snapshotRivals } from './rivals';
import { readRivals } from './rival-save';
import { createOpenFile, snapshotOpenFile } from './open-file';
import { readOpenFile } from './open-file-save';
import { LOTTERY_PRIZE_CARS, isLotteryPrizeVehicle } from '../lottery';
import { ferryBoardingWindow } from '../city-content';
import { HOLDUP_COOLDOWN, HOLDUP_TARGETS, holdupTarget, type HoldupProgress } from '../holdups';
import { readArmored, readHeist } from './heist-save';
import { readSlack } from './slack-save';
import { venueById, venueEntrance } from '../venues';
import { freshNutrition, NUTRITION, snapshotNutrition, type BodyCondition, type NutritionState } from '../nutrition';
import { freshNightlife, NIGHTLIFE_LIMITS, type NightlifeProgress } from '../nightlife';
import { POOL_REGULAR_IDS, type PoolRegularId } from '../pool-types';

import { freshSafehouse, ROOM_BOUNDS, hasHomeKeys, atOpenHomeBay, type SafehouseState, type CabinetItem } from '../safehouse';

/** Missing data is a legacy save. Explicit records remain bounded and strict. */
function readNutrition(value: unknown): NutritionState {
  if (value === undefined) return freshNutrition();
  const source = object(value, 'Nutrition');
  if (Object.keys(source).some(key => key !== 'mara' && key !== 'kian')) fail('Unknown nutrition owner.');
  const read = (protagonist: 'mara' | 'kian'): BodyCondition => {
    const body = object(source[protagonist], 'Body condition'), baseline = NUTRITION.baselineKg[protagonist];
    if (Object.keys(body).some(key => !['weightKg', 'fullness', 'reserve', 'mealCooldown', 'mealsEaten', 'distanceWalked'].includes(key)))
      fail('Unknown body condition.');
    return { weightKg: number(body.weightKg, 'Body weight', baseline + NUTRITION.minimumOffsetKg, baseline + NUTRITION.maximumOffsetKg),
      fullness: number(body.fullness, 'Fullness', 0, 100), reserve: number(body.reserve, 'Food energy', 0, NUTRITION.maximumReserve),
      mealCooldown: number(body.mealCooldown, 'Meal cooldown', 0, NUTRITION.mealCooldown),
      mealsEaten: number(body.mealsEaten, 'Meals eaten', 0, 1_000_000, true),
      distanceWalked: number(body.distanceWalked, 'Distance walked', 0, 1e9) };
  };
  return { mara: read('mara'), kian: read('kian') };
}

/** Missing data is a legacy save. Present pool records name known regulars and stay bounded. */
function readNightlife(value: unknown): NightlifeProgress {
  if (value === undefined) return freshNightlife();
  const source = object(value, 'Nightlife');
  if (Object.keys(source).some(key => key !== 'pool')) fail('Unknown nightlife record.');
  const pool = object(source.pool, 'Pool record');
  if (Object.keys(pool).some(key => !['records', 'practice', 'ireneSerious'].includes(key))) fail('Unknown pool record.');
  const result = freshNightlife();
  for (const [id, entry] of Object.entries(object(pool.records, 'Pool opponents'))) {
    if (!(POOL_REGULAR_IDS as readonly string[]).includes(id)) fail('Unknown pool opponent.');
    const record = object(entry, 'Pool opponent record');
    if (Object.keys(record).some(key => !['racks', 'won', 'net'].includes(key))) fail('Unknown pool opponent record.');
    const racks = number(record.racks, 'Racks played', 0, NIGHTLIFE_LIMITS.racks, true);
    result.pool.records[id as PoolRegularId] = { racks, won: number(record.won, 'Racks won', 0, racks, true),
      net: number(record.net, 'Pool winnings', -NIGHTLIFE_LIMITS.net, NIGHTLIFE_LIMITS.net, true) };
  }
  result.pool.practice = number(pool.practice, 'Practice racks', 0, NIGHTLIFE_LIMITS.practice, true);
  result.pool.ireneSerious = boolean(pool.ireneSerious, 'Pool hustle');
  return result;
}

/** Legacy checkpoints start with untouched tills; reported hold-ups survive reloads. */
function readHoldups(value: unknown, time: number, world: WorldDefinition): HoldupProgress | undefined {
  if (value === undefined) return;
  const src = object(value, 'Hold-up progress');
  if (Object.keys(src).some(key => key !== 'records' && key !== 'pending')) fail('Unknown hold-up progress.');
  const entries = Object.entries(object(src.records, 'Till records'));
  if (entries.length > HOLDUP_TARGETS.length) fail('Too many till records.');
  const records: HoldupProgress['records'] = {};
  for (const [id, value] of entries) {
    if (!holdupTarget(id)) fail('Unknown hold-up counter.');
    const record = object(value, 'Till record');
    if (Object.keys(record).some(key => !['attempts', 'reportedAt', 'cooldownUntil'].includes(key))) fail('Unknown till record.');
    const reportedAt = number(record.reportedAt, 'Hold-up report time', 0, time);
    const cooldownUntil = number(record.cooldownUntil, 'Till lockout', 0, time + HOLDUP_COOLDOWN);
    if (Math.abs(cooldownUntil - reportedAt - HOLDUP_COOLDOWN) > .001) fail('Inconsistent till lockout.');
    records[id] = { attempts: number(record.attempts, 'Till attempts', 1, 1_000_000, true), reportedAt, cooldownUntil };
  }
  let pending: HoldupProgress['pending'] = null;
  if (src.pending !== null) {
    const report = object(src.pending, 'Outstanding hold-up report');
    if (Object.keys(report).some(key => !['targetId', 'position', 'reportedAt', 'tier', 'cashTaken'].includes(key))) fail('Unknown hold-up report.');
    const target = typeof report.targetId === 'string' ? holdupTarget(report.targetId) : undefined;
    if (!target || !records[target.id]) return fail('The hold-up report has no matching till record.');
    const reportedAt = number(report.reportedAt, 'Police report time', 0, time);
    if (reportedAt !== records[target.id].reportedAt || report.tier !== target.tier) fail('Inconsistent hold-up police report.');
    const position = object(report.position, 'Reported counter position');
    const at = { x: number(position.x, 'Counter X', world.bounds.minX, world.bounds.maxX),
      z: number(position.z, 'Counter Z', world.bounds.minZ, world.bounds.maxZ) };
    const venue = target.venueId ? venueById(target.venueId) : undefined;
    const expected = venue ? venueEntrance(venue, world) : target.reportPosition ?? target.position;
    // Earlier clothing receipts pointed at the indoor till, which police cars
    // cannot route to. Accept that exact legacy address and move the response
    // to its authored storefront entrance so existing saves can finish the pursuit.
    const legacyTill = !!target.reportPosition && Math.hypot(at.x - target.position.x, at.z - target.position.z) <= .001;
    if (!expected || !legacyTill && Math.hypot(at.x - expected.x, at.z - expected.z) > .001) return fail('The report does not belong to its counter.');
    pending = { targetId: target.id, position: { ...expected }, reportedAt, tier: target.tier,
      cashTaken: number(report.cashTaken, 'Unsecured take', 0, target.payout, true) };
  }
  return { records, pending };
}

/** Older version-1 saves predate shopping; explicit wardrobe data remains strict. */
function readWardrobe(value: unknown): WardrobeState {
  if (value === undefined) return freshWardrobe();
  const source = object(value, 'Wardrobe');
  if (Object.keys(source).some(key => !['owned', 'equipped', 'revision'].includes(key))) fail('Unknown wardrobe state.');
  const owned = source.owned;
  if (!Array.isArray(owned) || owned.length > CLOTHING_OUTFITS.length || !owned.includes('original')
    || owned.some(id => typeof id !== 'string' || !clothingOutfit(id)) || new Set(owned).size !== owned.length)
    return fail('Invalid outfit ownership.');
  const equipped = object(source.equipped, 'Worn outfits');
  if (Object.keys(equipped).some(key => key !== 'mara' && key !== 'kian')) fail('Unknown wardrobe owner.');
  if (typeof equipped.mara !== 'string' || typeof equipped.kian !== 'string'
    || !owned.includes(equipped.mara) || !owned.includes(equipped.kian)) return fail('A worn outfit is not owned.');
  return { owned: [...owned], equipped: { mara: equipped.mara, kian: equipped.kian },
    revision: number(source.revision, 'Wardrobe revision', 0, Number.MAX_SAFE_INTEGER, true) };
}

function readSafehouse(value: unknown, world: WorldDefinition, complete: boolean, loadout: Loadout, combat?: CombatSnapshot): SafehouseState {
  const h = freshSafehouse();
  if (value === undefined) return h;
  const src = object(value, 'Safehouse');
  if (src.stage !== 'waiting' && src.stage !== 'keys' && src.stage !== 'directions' && src.stage !== 'home') return fail('Unknown safehouse progress.');
  h.stage = src.stage;
  if (!complete && h.stage !== 'waiting') fail('The keys cannot precede the first mission.');
  if (src.inside !== null) {
    const p = object(src.inside, 'Interior position'), room = p.room;
    if (room !== 'flat' && room !== 'garage') return fail('Unknown safehouse floor.');
    const b = ROOM_BOUNDS[room];
    h.inside = { room, x: number(p.x, 'Interior X', -b.x, b.x), z: number(p.z, 'Interior Z', -b.z, b.z) };
  }
  h.garage = src.garage === null ? null : readVehicle(src.garage, world, 'Garaged vehicle', Number.MIN_VALUE);
  if (!Array.isArray(src.stowed) || !src.stowed.every(id => isWeapon(id) ? loadout.owned.includes(id) :
    typeof id === 'string' && WEAPON_CATALOG.some(w => w.id === id) && (!combat?.owned || combat.owned.includes(id as FirearmId))) || new Set(src.stowed).size !== src.stowed.length) return fail('Unknown, unowned or duplicate cabinet item.');
  h.stowed = [...src.stowed] as CabinetItem[];
  if (h.stowed.some(id => id === loadout.equipped || id === combat?.equipped)) fail('A stowed weapon cannot be equipped.');
  if ((!hasHomeKeys(h) && (h.garage || h.stowed.length)) || (h.inside && h.stage !== 'home')) fail('Safehouse contents require the keys.');
  return h;
}

import { EXECUTIVE, type CrownAccess } from './crown-access';
import { BEATS, isInspectionDeputy, type Beat, type HighWaterProgress } from '../high-water';
import { isCrownWatch, rateOnFootKian, RATE_STAGES, WATCH_POSTS, watchOnDuty, type RateProgress } from '../retaliation-rate';
import { YARD } from '../m11-yard';

function readRate(value:unknown,paid:Set<string>,approach:string|null):RateProgress|undefined {
  if(value===undefined){if(paid.has('m11_pay'))fail('Missing freight settlement.');return;}
  const p=object(value,'Retaliation Rate');
  const stage=RATE_STAGES.find(k=>k===p.stage);
  if(!stage||!paid.has('m10_pay'))return fail('Freight mission is out of sequence.');
  const index=RATE_STAGES.indexOf(stage), after=(k:RateProgress['stage'])=>index>=RATE_STAGES.indexOf(k);
  const {gate,lane,share}=p;
  if(gate!==null && gate!=='staffed' && gate!=='front' && gate!=='south' || (gate!==null)!==after('cab') || gate==='south' && approach!=='quiet')return fail('Invalid Crown gate.');
  if(lane!==null && lane!=='wide' && lane!=='short' || (lane!==null)!==after('shops'))return fail('Invalid yard exit.');
  if(share!==null && share!=='lease' && share!=='wages' || (share!==null)!==(stage==='done') || paid.has('m11_pay')!==(stage==='done'))return fail('Invalid freight settlement.');
  const alarm=boolean(p.alarm,'Freight alarm'),recognized=boolean(p.recognized,'Gate recognition');
  if(!after('cab') && (alarm||recognized) || gate==='front' && (!alarm||recognized) || gate==='staffed' && !recognized)return fail('Inconsistent Crown alarm.');
  if(!Array.isArray(p.hurt)||p.hurt.length>128||!p.hurt.every(validId)||new Set(p.hurt).size!==p.hurt.length)return fail('Invalid clinic intake.');
  const wait=object(p.maraWait,'Quay muster');
  const crewAboard=number(p.crewAboard,'Crew van',0,2,true),cargo=number(p.cargo,'Lot four condition',0,100);
  if(!after('shops') && (cargo!==100||crewAboard!==0))return fail('Premature freight delivery.');
  const handedBack=p.handedBack===undefined?undefined:boolean(p.handedBack,'Exchange handoff');
  if(handedBack!==undefined && stage!=='done')return fail('Premature lead handoff.');
  const escaped=p.escaped===undefined?undefined:boolean(p.escaped,'Crown pursuit');
  if(escaped && (!alarm || !after('shops')))return fail('Premature end of Crown pursuit.');
  let yardFloor:RateProgress['yardFloor'];
  if(p.yardFloor!==undefined){
    if(!after('shops'))return fail('Premature yard handoff.');
    const floor=object(p.yardFloor,'Parked freight');
    yardFloor={x:number(floor.x,'Pallet X',160,238),z:number(floor.z,'Pallet Z',5,76),
      heading:number(floor.heading,'Pallet heading',-Math.PI*2,Math.PI*2),clear:boolean(floor.clear,'Cleared bay')};
  }
  return {stage,gate,alarm,escaped,recognized,hurt:[...p.hurt],lane,share,cargo,crewAboard,handedBack,yardFloor,
    maraWait:{x:number(wait.x,'Muster X',157,172),z:number(wait.z,'Muster Z',49,64)}};
}
export const SAVE_VERSION = 1;
/** Regulars’ envelopes, one per open shift, and one thank-you per resident. */
const PAGER_LEDGER_LIMIT = 4 * (BUSINESS_REPEAT_LIMIT + 1) + 3450;
export const SAVE_KEY = 'low-water.save.v1';
export class SaveValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'SaveValidationError'; }
}
const fail = (message: string): never => { throw new SaveValidationError(message); };
const object = (v: unknown, label: string): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail(`${label} is missing or invalid.`);
const number = (v: unknown, label: string, lo = 0, hi = 1e9, integer = false): number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!integer || Number.isInteger(v)) ? v : fail(`${label} is out of range.`);
const boolean = (v: unknown, label: string): boolean => typeof v === 'boolean' ? v : fail(`${label} is invalid.`);
function readLoadout(value: unknown, progress: Pick<GameState, 'city' | 'campaign' | 'mission'>, time: number): Loadout {
  const base = freshLoadout();
  if (value === undefined) return base;
  const source = object(value, 'Equipment'), loaded = object(source.loaded, 'Loaded ammunition');
  if (source.equipped !== 'unarmed' && !isWeapon(source.equipped)) return fail('Unknown equipped weapon.');
  if (Object.keys(loaded).some(id => !isWeapon(id))) fail('Unknown magazine.');
  for (const id of WEAPON_IDS) base.loaded[id] = number(loaded[id], WEAPONS[id].name, 0, WEAPONS[id].capacity, true);
  if (!('owned' in source || 'reserve' in source || 'restockAt' in source || 'partialPacks' in source)) {
    // Old saves initialized every magazine. Only the equipped slot records an actual player choice.
    const legacy = freshLoadout(), id = source.equipped;
    if (id !== 'unarmed' && weaponReleased(progress, id)) {
      legacy.owned.push(id); legacy.equipped = id; legacy.loaded[id] = base.loaded[id];
    }
    return legacy;
  }
  if (!Array.isArray(source.owned) || !source.owned.every(isWeapon) ||
    new Set(source.owned).size !== source.owned.length) return fail('Invalid weapon ownership.');
  base.owned = [...source.owned];
  base.equipped = source.equipped;
  if (base.equipped !== 'unarmed' && !base.owned.includes(base.equipped) ||
    WEAPON_IDS.some(id => base.loaded[id] > 0 && !base.owned.includes(id)) ||
    base.owned.some(id => !weaponReleased(progress, id))) fail('The loadout disagrees with earned access.');
  const reserve = object(source.reserve, 'Ammunition reserve');
  if (Object.keys(reserve).some(id => !Object.hasOwn(AMMO, id))) fail('Unknown ammunition.');
  for (const id of Object.keys(AMMO) as AmmoId[]) base.reserve[id] = number(reserve[id], AMMO[id].name, 0, AMMO[id].cap, true);
  const restocks = object(source.restockAt, 'Supply replenishment');
  for (const [id, due] of Object.entries(restocks)) {
    const site = SUPPLY_SITES.find(site => site.id === id);
    if (!site || site.kind === 'case' || site.kind === 'locker' && !base.owned.includes(site.weapon)) return fail('Invalid supply source.');
    base.restockAt[id] = number(due, 'Supply replenishment time', 0, time + site.refill.interval + .001);
  }
  const partial = source.partialPacks === undefined ? {} : object(source.partialPacks, 'Open ammunition tins');
  for (const [id, rounds] of Object.entries(partial)) {
    const site = SUPPLY_SITES.find(site => site.id === id);
    if (!site || site.kind !== 'ammo' || base.restockAt[id] !== undefined) return fail('Invalid open ammunition tin.');
    base.partialPacks[id] = number(rounds, 'Rounds remaining in tin', 1, site.refill.amount - 1, true);
  }
  return base;
}
function readCombat(value: unknown): CombatSnapshot | undefined {
  if (value === undefined) return undefined;
  const data = object(value, 'Equipment');
  if (Object.keys(data).some(key => !['version', 'equipped', 'ammo', 'armor', 'owned'].includes(key)) || !WEAPON_ORDER.includes(data.equipped as WeaponId)) fail('Unknown equipment state.');
  const source = object(data.ammo, 'Ammunition');
  const legacyIds = ['sidearm', 'automatic', 'scattergun'];
  const legacy = data.version === undefined;
  if (legacy ? data.armor !== undefined || data.owned !== undefined || !['unarmed', ...legacyIds].includes(data.equipped as string)
    || Object.keys(source).length !== legacyIds.length || Object.keys(source).some(key => !legacyIds.includes(key))
    : data.version !== 2 || Object.keys(source).length !== WEAPON_CATALOG.length
      || Object.keys(source).some(key => !WEAPON_CATALOG.some(weapon => weapon.id === key))) fail('Unknown or incomplete ammunition state.');
  const ammo = createCombatState().ammo as Record<FirearmId, WeaponAmmo>;
  // Store ownership is additive. Older saves retain every item they could already draw.
  const owned = data.owned === undefined ? WEAPON_CATALOG.map(weapon => weapon.id)
    : Array.isArray(data.owned) && data.owned.every(id => typeof id === 'string' && WEAPON_CATALOG.some(weapon => weapon.id === id))
      && new Set(data.owned).size === data.owned.length ? [...data.owned] as FirearmId[] : fail('Invalid equipment ownership.');
  if (data.equipped !== 'unarmed' && !owned.includes(data.equipped as FirearmId)) fail('An unowned item cannot be equipped.');
  for (const weapon of WEAPON_CATALOG) {
    if (legacy && !legacyIds.includes(weapon.id)) continue;
    const item = object(source[weapon.id], `${weapon.name} ammunition`);
    if (Object.keys(item).some(key => !['magazine', 'reserve'].includes(key))) fail('Unknown ammunition fields.');
    ammo[weapon.id] = { magazine: number(item.magazine, 'Magazine', 0, weapon.magazineSize, true),
      reserve: number(item.reserve, 'Reserve ammunition', 0, weapon.maxReserve, true) };
    if (!owned.includes(weapon.id) && (ammo[weapon.id].magazine > 0 || ammo[weapon.id].reserve > 0)) fail('An unowned item cannot carry ammunition.');
  }
  return { version: 2, equipped: data.equipped as WeaponId, ammo, armor: legacy ? 0 : number(data.armor, 'Armor', 0, 100), owned };
}
const authoredModels = new Map<string, readonly string[]>([
  ...LOTTERY_PRIZE_CARS.map(car => [car.id, [car.modelId]] as const),
  ...HELIPADS.map(pad => [`helicopter-${pad.id}`, [pad.modelId]] as const),
  ...MARINAS.map(dock => [`marine-${dock.id}`, [dock.modelId]] as const),
  ...[...COUNTY_PARKING,...COUNTY_TRAFFIC].map(v=>[v.id,[v.model]] as const),
  // Existing county slots retain the model a player acquired before the regional fleet.
  ['bw-drove-pickup', ['ridgeback-crew', 'bramble-farmstead']],
  ['bw-elms-tractor', ['fieldhand-tractor', 'fieldhand-rowcrop']],
  ['bw-baler-tractor', ['fieldhand-tractor', 'fieldhand-rowcrop']],
  ['bw-orchard-tractor', ['fieldhand-tractor', 'fieldhand-orchard']],
  ['bw-stock-pickup', ['workhorse', 'bramble-farmstead']],
  [TRUCK_ID,['harbor-flatbed']], [WAGON_ID,['alder-country']], ['growers-pickup',['workhorse']],
  ['crown', ['crown-regent', 'crown-fleet']],
  ['m01-recovery', ['aster-hatch', 'tess-hatch']],
  ['m02-freight', ['union-panel', 'breakwater-freight']],
  ['m02-rival', ['vandal-gt', 'rival-courier']],
  ['m02-partner', ['union-panel', 'lou-panel']],
  [TEST_CAR, ['vandal-gt']],
]);
function readVehicleDamage(value: unknown, health: number, label: string, car: { kind: VehicleKind; modelId: string }): VehicleDamageState | undefined {
  // Version-one saves remain valid without the additive damage record.
  if (value === undefined) return undefined;
  const source = object(value, `${label} damage`);
  const keys = ['front', 'rear', 'left', 'right', 'heat', 'burning', 'fireTime', 'exploded', 'suppression', 'lastHealth',
    'wheels', 'lamps', 'engine', 'grime', 'odometer'];
  if (Object.keys(source).some(key => !keys.includes(key))) fail(`${label} damage has unknown fields.`);
  const damage: VehicleDamageState = {
    front: number(source.front, `${label} front panel`, 0, 1), rear: number(source.rear, `${label} rear panel`, 0, 1),
    left: number(source.left, `${label} left panel`, 0, 1), right: number(source.right, `${label} right panel`, 0, 1),
    heat: number(source.heat, `${label} engine heat`, 0, 1), burning: boolean(source.burning, `${label} fire`),
    fireTime: number(source.fireTime, `${label} fire age`, 0, VEHICLE_WRECK_FIRE_TIME),
    exploded: boolean(source.exploded, `${label} explosion`),
    suppression: number(source.suppression, `${label} fire suppression`, 0, VEHICLE_FIRE_SUPPRESSION_TIME),
    lastHealth: number(source.lastHealth, `${label} last condition`, 0, 100),
  };
  if (damage.lastHealth !== health || damage.exploded && health > 0 || damage.burning && damage.heat !== 1)
    fail(`${label} damage disagrees with its condition.`);
  for (const key of ['engine', 'grime'] as const) if (source[key] !== undefined)
    damage[key] = number(source[key], `${label} ${key}`, 0, 1);
  if (source.odometer !== undefined) damage.odometer = number(source.odometer, `${label} distance`, 0, VEHICLE_ODOMETER_LIMIT);
  if (source.lamps !== undefined) {
    const lamps = object(source.lamps, `${label} lamps`), lampKeys = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const;
    if (Object.keys(lamps).some(key => !(lampKeys as readonly string[]).includes(key))) fail(`${label} lamps have unknown fields.`);
    damage.lamps = { frontLeft: number(lamps.frontLeft, `${label} left headlight`, 0, 1),
      frontRight: number(lamps.frontRight, `${label} right headlight`, 0, 1),
      rearLeft: number(lamps.rearLeft, `${label} left tail light`, 0, 1),
      rearRight: number(lamps.rearRight, `${label} right tail light`, 0, 1) };
  }
  if (source.wheels !== undefined) {
    const layout = vehicleWheelLayout(car), wheelKeys = ['id', 'integrity', 'pressure', 'tread', 'temperature', 'rubber', 'rim', 'suspension', 'punctured', 'blown'];
    if (!Array.isArray(source.wheels) || source.wheels.length !== layout.length) fail(`${label} wheel layout does not match its model.`);
    const seen = new Set<string>();
    damage.wheels = (source.wheels as unknown[]).map((value, index) => {
      const wheel = object(value, `${label} wheel ${index + 1}`);
      const location = layout.find(item => item.id === wheel.id) ?? fail(`${label} wheel identity is invalid.`);
      if (seen.has(location.id)) fail(`${label} wheel identity is invalid.`);
      if (Object.keys(wheel).some(key => !wheelKeys.includes(key))) fail(`${label} wheel has unknown fields.`);
      seen.add(location.id);
      const condition = { id: location.id,
        integrity: number(wheel.integrity, `${label} tire integrity`, 0, 1), pressure: number(wheel.pressure, `${label} tire pressure`, 0, 1),
        tread: number(wheel.tread, `${label} tire tread`, 0, 1), temperature: number(wheel.temperature, `${label} tire heat`, 0, 1),
        rubber: number(wheel.rubber, `${label} tire rubber`, 0, 1), rim: number(wheel.rim, `${label} rim condition`, 0, 1),
        suspension: number(wheel.suspension, `${label} suspension condition`, 0, 1),
        punctured: boolean(wheel.punctured, `${label} puncture`), blown: boolean(wheel.blown, `${label} blowout`) };
      if (condition.blown && (!condition.punctured || condition.pressure !== 0)
        || location.solid && (condition.punctured || condition.blown || condition.pressure !== 1)) fail(`${label} tire state is inconsistent.`);
      return condition;
    });
  }
  return damage;
}

function readVehicle(value: unknown, world: WorldDefinition, label: string, minimumHealth: number): VehicleSnapshot {
  const car = object(value, label), kinds: VehicleKind[] = ['compact', 'sedan', 'coupe', 'van', 'patrol'];
  if (!kinds.includes(car.kind as VehicleKind)) fail(`${label} type is unknown.`);
  if (typeof car.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(car.id)) fail(`${label} identity is invalid.`);
  // Version 1 checkpoints predate model IDs. Normalize them before comparing
  // shared snapshots so legacy omission cannot hide conflicting vehicle models.
  const model = (car.modelId === undefined ? defaultVehicleModel(car.kind as VehicleKind)
    : typeof car.modelId === 'string' ? vehicleDefinition(car.modelId) : undefined)
    ?? fail(`${label} model is unknown.`);
  if (model.kind !== car.kind) fail(`${label} model does not match its type.`);
  const authored = authoredModels.get(car.id as string);
  if (authored && !authored.includes(model.id)) fail(`${label} model does not match the authored vehicle.`);
  // Personal cars preserve fractional condition; collection storage is not a free repair.
  const health = number(car.health, `${label} condition`, (car.id as string).startsWith('personal-')
    ? Math.min(minimumHealth, Number.MIN_VALUE) : minimumHealth, 100);
  const damage = readVehicleDamage(car.damage, health, label, { kind: model.kind, modelId: model.id });
  let flight: VehicleSnapshot['flight'];
  if (car.flight !== undefined) {
    if (model.visual.body !== 'helicopter') fail(`${label} cannot carry flight state.`);
    const data = object(car.flight, `${label} flight`);
    if (Object.keys(data).some(key => key !== 'altitude' && key !== 'claimed')) fail(`${label} flight has unknown fields.`);
    flight = { altitude: number(data.altitude, `${label} altitude`, 0, FLIGHT_CEILING), claimed: boolean(data.claimed, `${label} ownership`) };
  } else if (model.visual.body === 'helicopter') flight = { altitude: 0, claimed: false };
  let marine: VehicleSnapshot['marine'];
  if (car.marine !== undefined) {
    if (!isWatercraftModel(model.id)) fail(`${label} cannot carry marine state.`);
    const data = object(car.marine, `${label} marine state`);
    if (Object.keys(data).some(key => key !== 'claimed' && key !== 'moored' && key !== 'temporary')) fail(`${label} marine state has unknown fields.`);
    marine = { claimed: boolean(data.claimed, `${label} ownership`), moored: boolean(data.moored, `${label} mooring`) };
    if (data.temporary !== undefined) marine.temporary = boolean(data.temporary, `${label} temporary use`);
    if (marine.claimed && marine.temporary) fail(`${label} cannot be retained and temporary.`);
  } else if (isWatercraftModel(model.id)) marine = { claimed: false, moored: true };
  if (marine && !supportsMarineWorld(world)) fail(`${label} requires harbor water.`);
  const bounds = marine ? MARINE_BOUNDS : world.bounds;
  const x = number(car.x, `${label} X`, bounds.minX, bounds.maxX), z = number(car.z, `${label} Z`, bounds.minZ, bounds.maxZ);
  const heading = number(car.heading, `${label} heading`, -Math.PI * 2, Math.PI * 2);
  if (marine && !marineHullFits({ x, z, heading, width: model.spec.width, length: model.spec.length })) fail(`${label} hull is outside navigable water.`);
  if(!marine && !(flight && flight.altitude > .15) && !inOpenLand(world,{x,z}))fail(`${label} is outside accessible land.`);
  const color = number(car.color, `${label} paint`, 0, 0xffffff, true);
  const workshop = readVehicleBuild(car.workshop, model.id, car.id as string, color, fail);
  return { id: car.id as string, kind: car.kind as VehicleKind, modelId: model.id,
    x, z, heading, health, color,
    ...(workshop ? { workshop } : {}), ...(damage ? { damage } : {}), ...(flight ? { flight } : {}), ...(marine ? { marine } : {}) };
}

function readCampaign(value: unknown, prologueComplete: boolean, paid: Set<string>): CampaignState {
  const defaults = createCampaign();
  const source = value === undefined ? defaults : object(value, 'Campaign');
  if (Object.keys(source).some(key => !Object.hasOwn(defaults, key))) fail('Unknown campaign state.');
  const m03Keys = ['m03Complete', 'workerRecruited', 'workerSafe', 'yardProtected', 'm03Approach'] as const;
  const legacy = m03Keys.every(key => !Object.hasOwn(source, key));
  if (!legacy && m03Keys.some(key => !Object.hasOwn(source, key))) fail('The extraction state is incomplete.');
  // A complete v0.2 campaign ended at Harbor Rate. Only wholly legacy state migrates.
  if (legacy && String(source.stage).startsWith('m03_')) fail('An extraction checkpoint has no extraction state.');
  const data = legacy ? { ...source, m03Complete: false, workerRecruited: false, workerSafe: false,
    yardProtected: false, m03Approach: null, stage: source.stage === 'complete' ? 'm03_offer' : source.stage } : source;
  const stages: CampaignState['stage'][] = ['m01_offer', 'm01_collect', 'm01_return', 'm02_offer', 'm02_collect', 'm02_drive', 'm02_choice', 'm02_assist', 'm02_deliver', 'm03_offer', 'm03_reach_worker', 'm03_escort', 'm03_return', 'complete'];
  if (!stages.includes(data.stage as CampaignState['stage'])) fail('Unknown campaign stage.');
  if (data.m02Choice !== null && data.m02Choice !== 'cargo' && data.m02Choice !== 'partner') fail('Unknown harbor choice.');
  if (data.m03Approach !== null && data.m03Approach !== 'quiet' && data.m03Approach !== 'confront') fail('Unknown extraction approach.');
  const courtesyStages: CourtesyStage[] = ['locked', 'paged', 'seized', 'escape', 'return', 'done'];
  if (data.courtesy !== undefined && !courtesyStages.includes(data.courtesy as CourtesyStage)) fail('Unknown Courtesy Call progress.');
  const campaign: CampaignState = {
    stage: data.stage as CampaignState['stage'],
    testGate: number(data.testGate === undefined ? -1 : data.testGate, 'Test gate', -1, TEST_DONE, true),
    testTime: number(data.testTime ?? 0, 'Lap clock', 0, 1e9), testBest: number(data.testBest ?? 0, 'Best lap', 0, 1e9),
    testSport: boolean(data.testSport ?? false, 'Handling setup'),
    m01Complete: boolean(data.m01Complete, 'M01 completion'),
    m02Complete: boolean(data.m02Complete, 'M02 completion'),
    m03Complete: boolean(data.m03Complete, 'M03 completion'),
    workerRecruited: boolean(data.workerRecruited, 'Worker recruitment'),
    workerSafe: boolean(data.workerSafe, 'Worker safety'),
    yardProtected: boolean(data.yardProtected, 'Yard protection'),
    m03Approach: data.m03Approach as CampaignState['m03Approach'],
    courtesy: (data.courtesy ?? 'locked') as CourtesyStage,
    carefulDelivery: boolean(data.carefulDelivery, 'Careful delivery'),
    m01StartHealth: number(data.m01StartHealth, 'Recovery starting condition', 62, 62),
    m02Choice: data.m02Choice as CampaignState['m02Choice'],
    partnerRescued: boolean(data.partnerRescued, 'Partner rescue'),
    pressureTriggered: boolean(data.pressureTriggered, 'Freight interception'),
    distance: number(data.distance, 'Freight distance', 0, 1e9),
    breakwaterTrust: number(data.breakwaterTrust, 'Breakwater trust', 0, 7, true),
    workshopUnlocked: boolean(data.workshopUnlocked, 'Workshop access'),
    freightUnlocked: boolean(data.freightUnlocked, 'Freight access'),
    lastPayout: number(data.lastPayout, 'Last campaign payment', 0, 420, true),
  };
  if ((campaign.testGate < 0 && (campaign.testBest > 0 || campaign.testTime > 0)) || (!campaign.m03Complete && campaign.testGate !== -1) || (campaign.testSport && !campaign.testBest) || (campaign.testGate === TEST_DONE && campaign.testBest <= 0)) fail('Invalid Siren Test progress.');
  // Marr only pages after the Siren Test has been passed once.
  if (campaign.courtesy !== 'locked' && (campaign.stage !== 'complete' || campaign.testBest <= 0)) fail('Courtesy Call cannot precede the Siren Test.');
  const stageIndex = stages.indexOf(campaign.stage);
  if (campaign.m01Complete !== (stageIndex >= 3) || campaign.m02Complete !== (stageIndex >= 9) || campaign.m03Complete !== (campaign.stage === 'complete')) fail('Campaign milestones disagree with the active job.');
  if (campaign.workshopUnlocked !== campaign.m01Complete || campaign.freightUnlocked !== campaign.m02Complete || campaign.yardProtected !== campaign.m03Complete) fail('Campaign services disagree with completed jobs.');
  if (!prologueComplete && Object.keys(defaults).some(key => campaign[key as keyof CampaignState] !== defaults[key as keyof CampaignState])) fail('Campaign jobs cannot precede the prologue.');
  if (campaign.stage === 'm01_offer' && !campaign.carefulDelivery) fail('The recovery offer has no committed delivery damage.');
  if (stageIndex < 5 && campaign.distance !== 0) fail('Freight travel cannot precede the freight pickup.');
  if (campaign.pressureTriggered !== (stageIndex >= 6)) fail('The freight interception is inconsistent.');
  if (stageIndex <= 6 && (campaign.m02Choice !== null || campaign.partnerRescued)) fail('The harbor choice has not been made.');
  if (campaign.stage === 'm02_assist' && (campaign.m02Choice !== 'partner' || campaign.partnerRescued)) fail('The partner rescue is inconsistent.');
  if (stageIndex >= 8 && (campaign.m02Choice === null || campaign.partnerRescued !== (campaign.m02Choice === 'partner'))) fail('The harbor delivery has no valid committed choice.');
  if (campaign.workerRecruited !== (stageIndex >= 11) || campaign.workerSafe !== campaign.m03Complete) fail('The worker milestones disagree with the extraction.');
  if (stageIndex < 10 && campaign.m03Approach !== null) fail('The extraction approach cannot precede the encounter.');
  if (stageIndex < 12 && campaign.m03Approach === 'quiet') fail('The quiet extraction has not reached an exit.');
  if (stageIndex >= 12 && campaign.m03Approach === null) fail('The worker has no committed extraction route.');
  const expectedTrust = (campaign.m02Complete ? campaign.m02Choice === 'partner' ? 3 : 1 : 0) + (campaign.m03Complete ? 4 : 0);
  if (campaign.breakwaterTrust !== expectedTrust) fail('Trust does not match the committed harbor outcome.');
  const expectedPayout = campaign.m03Complete ? 400 : campaign.m02Complete ? campaign.m02Choice === 'cargo' ? 420 : 300
    : campaign.m01Complete ? campaign.carefulDelivery ? 300 : 220 : 0;
  if (campaign.lastPayout !== expectedPayout) fail('The campaign payment summary is inconsistent.');
  if (paid.has('m01_pay') !== campaign.m01Complete
    || paid.has('m01_bonus') !== (campaign.m01Complete && campaign.carefulDelivery)
    || paid.has('m02_pay') !== campaign.m02Complete
    || paid.has('m02_cargo_bonus') !== (campaign.m02Complete && campaign.m02Choice === 'cargo')
    || paid.has('m03_pay') !== campaign.m03Complete) fail('Campaign rewards do not match the checkpoint.');
  return campaign;
}

function readStory(value:unknown, courtesy:CourtesyStage, paid:Set<string>):StoryProgress {
  const defaults=freshStory();
  const p=value===undefined?defaults:object(value,'Story continuation');
  if (Object.keys(p).some(key=>!Object.hasOwn(defaults,key)) || typeof p.stage!=='string' || !Object.hasOwn(STAGES,p.stage)) return fail('Unknown story continuation.');
  const stage=p.stage as StoryProgress['stage'], job=storyJob(stage);
  const passed=(id:keyof typeof PEOPLE_JOBS)=>!job || job>id;
  for (const id of Object.keys(PEOPLE_JOBS) as (keyof typeof PEOPLE_JOBS)[])
    if (paid.has(id+'_pay')!==passed(id)) fail('Story payments disagree with completed missions.');
  if ((stage!=='m06_offer' && courtesy!=='done') || ![null,'protected','moved'].includes(p.mercer as null) ||
      ![null,'nia','kit'].includes(p.first as null) || ![null,'kept','sold'].includes(p.privacy as null)) fail('Invalid story choice.');
  const fares=number(p.fares,'Completed rides',0,2,true);
  const choseMercer=!['m06_offer','m06_choice'].includes(stage);
  if (choseMercer!==(p.mercer!==null) || ['m06_supplier','m06_hold','m06_freight','m06_stock'].includes(stage) && p.mercer!=='protected' ||
      ['m06_repo','m06_keys','m06_drive','m06_sign'].includes(stage) && p.mercer!=='moved') fail('The Mercer order contradicts the route.');
  if (passed('m09')!==(p.privacy!==null) || ((passed('m07') || stage==='m07_coat') !== (fares===2)) ||
      (stage!=='m07_pick' && (p.first!==null)!==(fares>0 || stage==='m07_ride')) || (fares>0&&p.first===null) || fares===1 && !['m07_pick','m07_ride'].includes(stage)) fail('Invalid passenger or coat-check record.');
  const supplierRide=['m06_hold','m06_freight','m06_stock'].includes(stage);
  const hasRide=supplierRide || ['m06_keys','m06_drive','m07_ride','m09_ride'].includes(stage);
  if (supplierRide && p.ride!==SUPPLIER_TRUCK || hasRide!== (p.ride!==null) || p.ride!==null && !validId(p.ride) ||
      (stage==='m06_drive'||stage==='m06_keys') && p.ride!==REPO_CAR) fail('Story transport is inconsistent.');
  const palletTravel=p.palletTravel===undefined?0:number(p.palletTravel,'Mercer’s pallet position',0,1);
  if(palletTravel>0&&p.mercer!=='protected')fail('The consignment belongs to the supplier route.');
  return {stage,mercer:p.mercer as StoryProgress['mercer'],palletTravel,first:p.first as StoryProgress['first'],fares,privacy:p.privacy as StoryProgress['privacy'],ride:p.ride as string|null};
}
function readCampaignVehicles(value: unknown, world: WorldDefinition): VehicleSnapshot[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 3) fail('Campaign vehicles are invalid.');
  const vehicles = (value as unknown[]).map((car, index) => readVehicle(car, world, `Campaign vehicle ${index + 1}`, 0));
  if (new Set(vehicles.map(car => car.id)).size !== vehicles.length) fail('A campaign vehicle is duplicated.');
  for (const car of vehicles) {
    if ((car.id !== 'm01-recovery' || car.kind !== 'compact') && (car.id !== 'm02-freight' || car.kind !== 'van') && (car.id !== TEST_CAR || car.kind !== 'coupe')) fail('Unknown campaign vehicle.');
  }
  return vehicles;
}

const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value);
function readPlayerPose(value: unknown, world: WorldDefinition, transport: VehicleSnapshot): Checkpoint['playerPose'] {
  if (value === undefined) return undefined;
  const pose = object(value, 'Player position');
  if (Object.keys(pose).some(key => !['x', 'z', 'heading', 'vehicleId'].includes(key))) fail('Unknown player position state.');
  if (pose.vehicleId !== null && !validId(pose.vehicleId)) fail('The player vehicle attachment is invalid.');
  const aboard=!!transport.marine && pose.vehicleId===transport.id;
  const bounds=aboard ? MARINE_BOUNDS : world.bounds;
  const x=number(pose.x, 'Player X', bounds.minX, bounds.maxX), z=number(pose.z, 'Player Z', bounds.minZ, bounds.maxZ);
  const inFlight=pose.vehicleId===transport.id && (transport.flight?.altitude??0)>.15;
  if(!aboard && !inFlight && !inOpenLand(world,{x,z}))fail('Player is outside accessible land.');
  return {x,z,
    heading: number(pose.heading, 'Player heading', -Math.PI * 2, Math.PI * 2), vehicleId: pose.vehicleId as string | null };
}
function readActors(value: unknown, world: WorldDefinition, campaign: CampaignState, rate?:RateProgress): NpcSnapshot[] {
  const encounter = ['m03_reach_worker', 'm03_escort', 'm03_return', 'complete'].includes(campaign.stage);
  // Marr's two men are saved only while his trap is set or sprung.
  const courtesy = campaign.courtesy === 'paged' || campaign.courtesy === 'seized';
  if (value === undefined) { if (encounter) fail('The extraction actors are missing.'); return []; }
  const actorIds = [...(encounter ? ['m03-guard-1', 'm03-guard-2', 'm03-worker'] : []), ...(courtesy ? OFFICER_IDS : [])];
  const onWatch=watchOnDuty(rate?.stage);
  if (!Array.isArray(value) || value.length<actorIds.length || value.length>actorIds.length+(onWatch?WATCH_POSTS.length:0)) fail('The extraction actor count is invalid.');
  const fields = ['id', 'role', 'x', 'z', 'heading', 'health', 'mode', 'awareness', 'attackCooldown', 'actionTimer', 'stunTimer', 'searchTimer', 'damageCooldown', 'patrolIndex', 'lastKnown', 'vehicleId'];
  const result = (value as unknown[]).map((raw, index): NpcSnapshot => {
    const actor = object(raw, `Actor ${index + 1}`);
    const watch=onWatch && isCrownWatch(actor.id);
    if (Object.keys(actor).some(key => !fields.includes(key)) || !watch && !actorIds.includes(String(actor.id))) fail('Unknown extraction actor.');
    const worker = actor.id === 'm03-worker', officer = OFFICER_IDS.some(id => id === actor.id);
    const role=watch?'incident-hostile':worker?'worker':officer?'officer':'guard';
    if (actor.role !== role) fail('An extraction actor has the wrong role.');
    const modes = watch ? ['waiting','windup','stunned','chase','downed','retreat'] : worker ? ['waiting', 'following', 'riding', 'safe', 'downed']
      : officer ? campaign.courtesy === 'paged' ? ['waiting'] : ['chase', 'windup', 'stunned', 'retreat', 'downed']
        : ['patrol', 'suspicious', 'chase', 'windup', 'stunned', 'retreat', 'downed'];
    if (!modes.includes(String(actor.mode))) fail('An extraction actor mode is invalid.');
    if (actor.vehicleId !== null && !validId(actor.vehicleId)) fail('An actor vehicle attachment is invalid.');
    if ((actor.mode === 'riding') !== (actor.vehicleId !== null)) fail('An actor has an inconsistent vehicle attachment.');
    const last = object(actor.lastKnown, 'Actor last known position');
    if (Object.keys(last).some(key => key !== 'x' && key !== 'z')) fail('Unknown actor position state.');
    const patrolLimit = worker || officer || watch ? 0 : M03_ENCOUNTER.guardPatrols[actor.id === 'm03-guard-1' ? 0 : 1].length - 1;
    const snapshot: NpcSnapshot = {
      id: actor.id as string, role, mode: actor.mode as NpcSnapshot['mode'],
      x: number(actor.x, 'Actor X', world.bounds.minX, world.bounds.maxX), z: number(actor.z, 'Actor Z', world.bounds.minZ, world.bounds.maxZ),
      heading: number(actor.heading, 'Actor heading', -Math.PI * 2, Math.PI * 2), health: number(actor.health, 'Actor health', worker ? 1 : 0, 100),
      awareness: number(actor.awareness, 'Actor awareness', 0, 1), attackCooldown: number(actor.attackCooldown, 'Actor attack timer', 0, 60),
      actionTimer: number(actor.actionTimer, 'Actor action timer', 0, 60), stunTimer: number(actor.stunTimer, 'Actor stagger timer', 0, 60),
      searchTimer: number(actor.searchTimer, 'Actor search timer', 0, 60), damageCooldown: number(actor.damageCooldown, 'Actor damage timer', 0, 60),
      patrolIndex: number(actor.patrolIndex, 'Actor patrol point', 0, patrolLimit, true),
      lastKnown: { x: number(last.x, 'Actor last known X', world.bounds.minX, world.bounds.maxX), z: number(last.z, 'Actor last known Z', world.bounds.minZ, world.bounds.maxZ) },
      vehicleId: actor.vehicleId as string | null,
    };
    if (!worker && snapshot.mode === 'downed' && snapshot.health !== 0) fail('A downed guard still has health.');
    if (officer && (snapshot.health > COURTESY_RULES.officerHealth || snapshot.vehicleId !== null
      || campaign.courtesy === 'paged' && (snapshot.health !== COURTESY_RULES.officerHealth || snapshot.awareness !== 0 || snapshot.stunTimer !== 0))) fail('An officer contradicts the Courtesy Call checkpoint.');
    if (worker && (snapshot.mode === 'downed' || (!campaign.workerRecruited && snapshot.mode !== 'waiting')
      || (snapshot.mode === 'safe') !== campaign.workerSafe)) fail('The worker state disagrees with the safe checkpoint.');
    if (!worker && (snapshot.mode === 'downed' && snapshot.health !== 0 || snapshot.health === 0 && !['retreat', 'downed'].includes(snapshot.mode))) fail('A downed guard has inconsistent health.');
    return snapshot;
  });
  if (new Set(result.map(actor => actor.id)).size !== result.length) fail('An extraction actor is duplicated.');
  if (actorIds.some(id=>!result.some(actor=>actor.id===id))) fail('A required extraction actor is missing.');
  if (['m03_reach_worker', 'm03_escort'].includes(campaign.stage) && campaign.m03Approach !== 'confront'
    && result.some(actor => actor.role === 'guard' && (actor.awareness >= 1 || ['chase', 'windup', 'stunned', 'retreat', 'downed'].includes(actor.mode)))) fail('The guard encounter contradicts the saved approach.');
  const worker = result.find(actor => actor.role === 'worker');
  if (campaign.workerSafe && worker && Math.hypot(worker.x - M03_ENCOUNTER.delivery.x, worker.z - M03_ENCOUNTER.delivery.z) >= 14) fail('The safe worker has not reached Mercer.');
  return result;
}
const vehicleFields = ['id', 'kind', 'modelId', 'x', 'z', 'heading', 'health', 'color'] as const;
const sameVehicle = (a: VehicleSnapshot, b: VehicleSnapshot) => vehicleFields.every(key => a[key] === b[key])
  && JSON.stringify(a.damage) === JSON.stringify(b.damage) && JSON.stringify(a.flight) === JSON.stringify(b.flight)
  && JSON.stringify(a.marine) === JSON.stringify(b.marine) && JSON.stringify(a.workshop) === JSON.stringify(b.workshop);

function readNight(value: unknown, paid: Set<string>): NightProgress | undefined {
  const receipts = [...paid].filter(id => id.startsWith('night_pay_'));
  if (value === undefined) {
    if (receipts.length) fail('Night work payments have no city record.');
    return;
  }
  const data = object(value, 'Night work');
  const known = new Map(NIGHT_JOBS.map(job => [job.id, job]));
  const completed: NightProgress['completed'] = {};
  for (const [id, value] of Object.entries(object(data.completed, 'Night work results'))) {
    const job = known.get(id);
    if (!job || !paid.has(`night_pay_${id}`)) return fail('A night work result has no matching payment.');
    const result = object(value, 'Night work result');
    const endings = [job.pay, ...job.stages.flatMap(stage => Object.values(stage.choices ?? {}))];
    const ending = endings.find(end => end.outcome === result.outcome && end.payout === result.payout);
    if (!ending) return fail('Unknown night work outcome or payment.');
    completed[id] = { ...ending };
  }
  if (Object.keys(completed).length !== receipts.length) fail('A night work payment has no matching result.');
  let offer: NightProgress['offer'] = null;
  if (data.offer !== null) {
    const id = object(data.offer, 'Street contact').id;
    if (typeof id !== 'string' || !known.has(id) || Object.hasOwn(completed, id)) fail('The street contact is unavailable.');
    offer = { id: id as string };
  }
  return { offer, completed, rng: number(data.rng, 'Night work seed', 0, 0xffffffff, true),
    cooldown: number(data.cooldown, 'Street contact delay', 0, 60) };
}

function readCounty(value:unknown,world:WorldDefinition,open:boolean,paid:Set<string>):CountyRecord|undefined {
  const reward=paid.has('county_short_weight');
  const receipts=[...paid].filter(id=>id.startsWith('county_'));
  if(value===undefined) { if(receipts.length) fail('The county payment has no work record.'); return; }
  if(!open) return fail('The county pass is locked.');
  const data=object(value,'County checkpoint'), stage=data.stage as FarmStage;
  if(!FARM_STAGES.includes(stage) || (data.home!=='municipal' && data.home!=='switchyard')) return fail('Unknown county waybill or coach stop.');
  const finished=stage==='growers'||stage==='buyer';
  if(finished!==reward) fail('The farm payment disagrees with the tickets.');
  const visited=boolean(data.visited,'County discovery'), east=boolean(data.east,'County bank');
  if((east || stage!=='available')&&!visited) fail('The county visit is missing.');
  const get=(field:string)=>data[field]===undefined?undefined:readVehicle(data[field],world,'County '+field,0);
  const truck=get('truck'),wagon=get('wagon'),parked=get('parked');
  if((stage!=='available')!==!!truck || (stage!=='available')!==!!wagon || truck && truck.id!==TRUCK_ID || wagon && wagon.id!==WAGON_ID) fail('The farm vehicles disagree with the waybill.');
  if(parked && [TRUCK_ID,WAGON_ID,COACH_ID].includes(parked.id)) fail('Invalid parked coach passenger vehicle.');
  const cleanLoad=boolean(data.cleanLoad??false,'Delivered grain condition');
  if(cleanLoad && !['ticket','growers','buyer'].includes(stage)) fail('A clean-load receipt requires delivery.');
  const survey=(data.survey??'available') as SurveyStage;
  if(!SURVEY_STAGES.includes(survey) || survey!=='available'&&!visited) fail('The county survey disagrees with the visit.');
  const connection=(data.connection??'waiting') as Connection;
  if(!['waiting','caught','missed'].includes(connection) || (connection==='caught')!==paid.has('county_last_connection'))fail('The port coach slip is inconsistent.');
  const countRuns=(value:unknown,kind:string)=>{
    const count=number(value??0,'County '+kind+' runs',0,10_000,true),prefix='county_'+kind+'_';
    if(receipts.filter(id=>id.startsWith(prefix)).length!==count)fail('County work receipts disagree.');
    for(let i=0;i<count;i++)if(!paid.has(prefix+i))fail('A county work receipt is missing.');
    return count;
  };
  const freightRuns=countRuns(data.freightRuns,'freight'),recoveries=countRuns(data.recoveries,'recovery'),workCar=get('workCar');
  let work:CountyOrder|null=null;
  if(data.work!=null){
    const order=object(data.work,'County work slip'),kind=order.kind as WorkKind,phase=order.phase;
    if(!WORK_KINDS.includes(kind) || (phase!=='collect' && phase!=='deliver') || !['available','growers','buyer'].includes(stage))return fail('Unknown or overlapping county work.');
    if(kind==='lift' && connection!=='waiting')fail('The port coach slip is closed.');
    const bound=phase==='deliver' || kind==='breakdown';
    if(bound!==!!workCar || order.vehicleId!==(workCar?.id??null) || kind==='breakdown' && !recoveryIds.includes(workCar!.id))fail('The vehicle on the county slip is missing.');
    const seconds=number(order.seconds,'Coach departure',0,185);
    if((kind==='lift')!==(seconds>0))fail('Invalid coach departure.');
    work={kind,phase,seconds,vehicleId:workCar?.id??null,condition:number(order.condition,'Load condition',0,100)};
  }else if(workCar)fail('A work vehicle needs an open slip.');
  if((work || connection!=='waiting' || freightRuns || recoveries) && !visited)fail('County work requires a visit.');
  return {stage,home:data.home,cleanLoad,survey,announced:boolean(data.announced,'County introduction'),visited,east,truck,wagon,parked,connection,freightRuns,recoveries,work,workCar};
}

function readCity(value: unknown, paid: Set<string>): CityState {
  if (value === undefined) {
    if ([...paid].some(id => id.startsWith('city_'))) fail('City rewards have no city progress.');
    return createCityState();
  }
  const data = object(value, 'City progress');
  const fields = ['freeRoam', 'active', 'completed', 'found', 'discovered', 'trackedContractId', 'totalEarned', 'lastResult'];
  if (Object.keys(data).some(key => !fields.includes(key)) || fields.some(key => !Object.hasOwn(data, key))) fail('City progress is incomplete or unknown.');
  const completedData = object(data.completed, 'City contract record'), completed: Record<string, number> = {};
  for (const [id, count] of Object.entries(completedData)) {
    if (!cityContract(id)) fail('Unknown completed city contract.');
    completed[id] = number(count, 'City contract completion count', 1, CITY_JOB_LIMIT, true);
  }
  const count = Object.values(completed).reduce((sum, value) => sum + value, 0);
  if (count > CITY_JOB_LIMIT) fail('Too many city contract records.');
  const ids = (value: unknown, known: readonly string[], label: string): string[] => {
    if (!Array.isArray(value) || value.length > known.length || value.some(id => typeof id !== 'string' || !known.includes(id)) || new Set(value).size !== value.length) fail(`${label} is invalid.`);
    return [...value as string[]];
  };
  const found = ids(data.found, CITY_FINDS.map(item => item.id), 'Street finds');
  const discovered = ids(data.discovered, CITY_DISTRICTS.map(item => item.id), 'Discovered districts');
  if (data.trackedContractId !== null && (typeof data.trackedContractId !== 'string' || !cityContract(data.trackedContractId))) fail('Unknown tracked city contract.');
  if (data.lastResult !== null && (typeof data.lastResult !== 'string' || data.lastResult.length > 400)) fail('City result text is invalid.');
  let active: CityState['active'] = null;
  if (data.active !== null) {
    const item = object(data.active, 'Active city contract');
    const activeFields = ['contractId', 'step', 'elapsed', 'vehicleId', 'startHealth', 'damageTaken', 'lastHealth'];
    if (Object.keys(item).some(key => !activeFields.includes(key)) || activeFields.some(key => !Object.hasOwn(item, key))) fail('The city contract state is incomplete or unknown.');
    const contract = typeof item.contractId === 'string' ? cityContract(item.contractId) : undefined;
    if (!contract || count >= CITY_JOB_LIMIT) fail('The active city contract is invalid.');
    if (contract!.kind === 'salvage' ? item.vehicleId !== null : !validId(item.vehicleId)) fail('The city contract vehicle is invalid.');
    active = {
      contractId: contract!.id, step: number(item.step, 'City contract stop', 0, contract!.stops.length - 1, true),
      elapsed: number(item.elapsed, 'City contract time', 0, contract!.timeLimit),
      vehicleId: item.vehicleId as string | null, startHealth: number(item.startHealth, 'City contract starting condition', 25, 100),
      damageTaken: number(item.damageTaken, 'City contract damage', 0, 1000), lastHealth: number(item.lastHealth, 'City contract last condition', 0, 100),
    };
    if (active.elapsed >= contract!.timeLimit || contract!.kind === 'taxi' && active.damageTaken >= 45) fail('A failed city contract cannot remain active.');
    if (contract!.kind === 'salvage' && (active.startHealth !== 100 || active.lastHealth !== 100 || active.damageTaken !== 0)) fail('An on-foot contract has invalid vehicle damage.');
    if (data.trackedContractId !== active.contractId) fail('The active city contract is not tracked.');
  }
  let earned = 0;
  for (const contract of ALL_CONTRACTS) {
    for (let index = 0; index < (completed[contract.id] ?? 0); index++) {
      if (!paid.has(`city_job_${contract.id}_${index}`)) fail('A city contract payment is missing.');
      earned += contract.payout;
    }
  }
  for (const item of CITY_FINDS) {
    if (paid.has(`city_find_${item.id}`) !== found.includes(item.id)) fail('Street find rewards disagree with the collection.');
    if (found.includes(item.id)) earned += item.amount;
  }
  for (const id of paid) {
    if (!id.startsWith('city_')) continue;
    if (id.startsWith('city_find_')) {
      if (!CITY_FINDS.some(item => id === `city_find_${item.id}`)) fail('Unknown street find reward.');
      continue;
    }
    const match = /^city_(job|bonus)_([a-z0-9-]+)_(\d+)$/.exec(id);
    const contract = match ? cityContract(match[2]) : undefined;
    const index = match ? Number(match[3]) : -1;
    if (!match || !contract || !Number.isInteger(index) || String(index) !== match[3] || index < 0 || index >= (completed[contract.id] ?? 0)) fail('A city reward has no matching completion.');
    if (match![1] === 'bonus') earned += contract!.bonus;
  }
  const totalEarned = number(data.totalEarned, 'City earnings', 0, 10_000_000, true);
  if (totalEarned !== earned) fail('City earnings disagree with the payment record.');
  return { freeRoam: boolean(data.freeRoam, 'City exploration mode'), active, completed, found, discovered,
    trackedContractId: active?.contractId ?? null, totalEarned, lastResult: data.lastResult as string | null };
}

/** Version-one saves gain bounded incident receipts; active actors are never trusted from disk. */
const INCIDENT_FAMILIES: readonly WorldIncidentFamily[] = ['collision', 'breakdown', 'shop-fire'];
const INCIDENT_OUTCOMES: readonly WorldIncidentOutcome[] = ['assisted', 'exploited', 'cleared', 'passed'];
const INCIDENT_DEEDS: readonly WorldIncidentDeed[] = ['first-aid', 'comfort', 'lane', 'recovery', 'glovebox', 'repair', 'patch', 'lift',
  'tool-roll', 'evacuation', 'extinguished', 'helped-fire', 'till', 'vehicle-theft', 'harm'];
/** Doc 53 director progress. Anything malformed starts the director fresh rather than failing the load. */
function readWorldIncidents(value: unknown): WorldIncidentProgress | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>, count = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
  const stats = v.stats as Record<string, unknown> | undefined, keys = ['witnessed', 'assisted', 'exploited', 'cleared', 'passed', 'earned'] as const;
  if (!count(v.rng, 4294967295) || !Number.isInteger(v.rng) || !count(v.serial, 999_999) || !Number.isInteger(v.serial) || !count(v.cooldown, 10_000)) return undefined;
  if (!Array.isArray(v.recent) || v.recent.length > 8 || !v.recent.every(f => INCIDENT_FAMILIES.includes(f as WorldIncidentFamily))) return undefined;
  if (!stats || typeof stats !== 'object' || !keys.every(key => count(stats[key], 1e9))) return undefined;
  if (!Array.isArray(v.history) || v.history.length > 24) return undefined;
  const history: WorldIncidentRecord[] = [];
  for (const item of v.history as unknown[]) {
    const r = item as Record<string, unknown> | null;
    if (!r || typeof r !== 'object' || !count(r.serial, 999_999) || !INCIDENT_FAMILIES.includes(r.family as WorldIncidentFamily)
      || typeof r.title !== 'string' || r.title.length > 120 || !CITY_DISTRICTS.some(district => district.id === r.district)
      || !INCIDENT_OUTCOMES.includes(r.outcome as WorldIncidentOutcome) || !Array.isArray(r.deeds) || r.deeds.length > 16
      || !r.deeds.every(deed => INCIDENT_DEEDS.includes(deed as WorldIncidentDeed)) || !count(r.cash, 1e6) || !count(r.at, 1e9)) return undefined;
    history.push({ serial: r.serial as number, family: r.family as WorldIncidentFamily, title: r.title, district: r.district as WorldIncidentRecord['district'],
      outcome: r.outcome as WorldIncidentOutcome, deeds: [...r.deeds] as WorldIncidentDeed[], cash: r.cash as number, at: r.at as number });
  }
  return { rng: v.rng as number, serial: v.serial as number, cooldown: v.cooldown as number, recent: [...v.recent] as WorldIncidentFamily[], history,
    stats: Object.fromEntries(keys.map(key => [key, stats[key] as number])) as unknown as WorldIncidentProgress['stats'] };
}
function readCrime(value: unknown, time: number): CrimeProgress | undefined {
  if (value === undefined) return undefined;
  const source = object(value, 'City crime');
  const fields = ['rng', 'serial', 'cooldown', 'victimCooldown', 'recent', 'gangHeat', 'districtPressure', 'communityGoodwill', 'history', 'stats'];
  if (Object.keys(source).some(key => !fields.includes(key))) fail('Unknown city crime state.');
  const serial = number(source.serial, 'Incident serial', 0, 1e8, true);
  if (!Array.isArray(source.recent) || source.recent.length > 8 ||
    !source.recent.every(id => typeof id === 'string' && crimeDefinition(id))) fail('Invalid recent incident catalog.');
  const recent = [...source.recent as string[]];
  const readScores = (raw: unknown, known: readonly string[], label: string, minimum: number) => {
    const entries = object(raw, label), result: Record<string, number> = {};
    if (Object.keys(entries).some(id => !known.includes(id))) fail(`Unknown ${label.toLowerCase()} identity.`);
    for (const id of known) result[id] = number(entries[id] ?? 0, label, minimum, 100);
    return result;
  };
  const gangHeat = readScores(source.gangHeat, CRIME_GANGS.map(gang => gang.id), 'Crew hostility', -100);
  const districtPressure = readScores(source.districtPressure, CITY_DISTRICTS.map(district => district.id), 'District pressure', 0);
  const outcomes: readonly CrimeOutcome[] = ['prevented', 'escaped', 'paid', 'lost', 'recovered', 'reported', 'dispersed'];
  if (!Array.isArray(source.history) || source.history.length > 24) fail('Invalid incident journal.');
  const seenSerials = new Set<number>();
  let previousTime = 0;
  const history: CrimeProgress['history'] = (source.history as unknown[]).map(raw => {
    const record = object(raw, 'Incident receipt');
    if (Object.keys(record).some(key => !['serial', 'definitionId', 'district', 'gangId', 'outcome', 'cash', 'at'].includes(key))) fail('Unknown incident receipt state.');
    const id = number(record.serial, 'Recorded incident serial', 1, serial, true);
    if (seenSerials.has(id)) fail('Incident receipts are duplicated.');
    seenSerials.add(id);
    if (typeof record.definitionId !== 'string' || !crimeDefinition(record.definitionId)) fail('Unknown recorded incident.');
    const definitionId = record.definitionId as string;
    const district = CITY_DISTRICTS.find(item => item.id === record.district);
    const gang = CRIME_GANGS.find(item => item.id === record.gangId);
    if (!district || !gang || !outcomes.includes(record.outcome as CrimeOutcome)) return fail('Invalid incident identity or outcome.');
    const cash = number(record.cash, 'Incident cash', -10_000, 10_000, true);
    const outcome = record.outcome as CrimeOutcome;
    if (cash < 0 && outcome !== 'paid' && outcome !== 'lost') fail('An incident loss has no matching outcome.');
    const at = number(record.at, 'Incident time', previousTime, time + .001);
    previousTime = at;
    return { serial: id, definitionId, district: district.id, gangId: gang.id, outcome, cash, at };
  });
  const rawStats = object(source.stats, 'City crime totals');
  const stats: CrimeProgress['stats'] = { witnessed: 0, prevented: 0, escaped: 0, victimized: 0, cashLost: 0, cashRecovered: 0 };
  if (Object.keys(rawStats).some(key => !Object.hasOwn(stats, key))) fail('Unknown city crime total.');
  for (const key of Object.keys(stats) as (keyof typeof stats)[])
    stats[key] = number(rawStats[key], 'City crime ' + key, 0, key.startsWith('cash') ? 1e12 : 1e8, true);
  return {
    rng: number(source.rng, 'Crime seed', 0, 0xffffffff, true), serial,
    cooldown: number(source.cooldown, 'Incident cooldown', 0, 600),
    victimCooldown: number(source.victimCooldown, 'Victim protection', 0, 600), recent, gangHeat, districtPressure,
    communityGoodwill: number(source.communityGoodwill, 'Community goodwill', -100, 100), history, stats,
  };
}

function readStreet(value: unknown, seed: number): StreetHistory {
  const h = newStreet(seed).history;
  if (value === undefined) return h;
  const src = object(value,'Street history');
  h.rng = number(src.rng,'Street seed',0,0xffffffff,true);
  h.nextScene = number(src.nextScene,'Street clock',0,1e8+300);
  const lives = Object.entries(object(src.lives,'Residents'));
  const people = Object.entries(object(src.people,'Personal memories'));
  if (lives.length > 4000 || people.length > 4150) fail('Too many people in street history.');
  for (const [id,life] of lives) {
    if (!/^(?:civilian-\d{1,5}|resident-\d{1,5}|county-[a-z][a-z-]{0,38})$/.test(id)) fail('Unknown resident identity.');
    h.lives[id] = number(life,'Resident generation',1,1e7,true);
  }
  for (const [id,entry] of people) {
    if (!/^(civilian-\d{1,5}|resident-\d{1,5}|county-[a-z][a-z-]{0,38}|m03-guard-[12]|m05-officer-[12]|m11-watch-(?:gate|bay)|incident-[a-z0-9-]{1,64})$/.test(id) && !storyActor(id) && !isInspectionDeputy(id) && !/^rare-[mk]\d{2}-[a-z][a-z0-9-]{0,35}$/.test(id)) fail('Unknown personal memory.');
    const r = object(entry,'Personal memory');
    const deed = DEEDS.find(v => v === r.deed), visit = VISITS.find(v => v === r.visit);
    if (!deed || !visit) return fail('Unknown remembered encounter.');
    const memory: PersonalMemory = {deed, visit, after:number(r.after,'Next reunion',0,1e8+300),repaid:boolean(r.repaid,'Returned favor')};
    if (r.rescue !== undefined && r.rescue !== 'mugging' && r.rescue !== 'carjacking') fail('Unknown remembered rescue.');
    if (r.rescue === 'mugging' || r.rescue === 'carjacking') memory.rescue = r.rescue;
    if (deed === 'mugging' || deed === 'carjacking') memory.rescue = deed;
    if (memory.repaid && deed !== 'mugging' && deed !== 'carjacking') fail('A returned favor needs a rescue.');
    // Older records have no lead and stay that way: they meant Mara, the only lead at the time (#90).
    if (r.lead !== undefined && r.lead !== 'mara' && r.lead !== 'kian') fail('Unknown remembered lead.');
    if (r.lead === 'mara' || r.lead === 'kian') memory.lead = r.lead;
    h.people[id] = memory;
  }
  return h;
}
/** Street memories travel with play time while mission progress stays at the last committed checkpoint. */
export function serializeSave(state: GameState): string {
  const checkpoint = structuredClone(state.checkpoint);
  saveNoScript(state, checkpoint);
  checkpoint.partner = savePartner(state, checkpoint);
  checkpoint.animals = animalSnapshot(state.animals);
  checkpoint.animalInjury = structuredClone(state.animalInjury);
  // Exercise and digestion belong to played time without moving a mission's retry point.
  checkpoint.nutrition = snapshotNutrition(state.nutrition);
  // An island stroll has no mainland mission retry point to advance. Preserve the
  // local footing whenever an already-committed holiday is saved or auto-saved.
  if (checkpoint.lottery?.vacation.trip && state.lottery.vacation.trip)
    checkpoint.lottery.vacation.trip = { ...state.lottery.vacation.trip };
  return JSON.stringify({ version: SAVE_VERSION, seed: state.seed, checkpoint, stats: { ...state.stats }, time: state.time,
    street: state.street.history, pager: snapshotPager(state.pager), streetDamage: snapshotStreetDamage(state.streetDamage),
    rivals: snapshotRivals(state.rivals), openFile: snapshotOpenFile(state.openFile) });
}
/** Never deletes or replaces bad input. Callers can preserve it and offer another slot. */
export function decodeSave(raw: string, world: WorldDefinition) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 768_000) fail('The save is empty or too large.');
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { fail('The save could not be read.'); }
  const data = object(parsed, 'Save');
  if (data.version !== SAVE_VERSION) fail('This save uses an unsupported version.');
  const seed = number(data.seed, 'World seed', 0, 0xffffffff, true);
  const time = number(data.time, 'Play time', 0, 1e8);
  const cp = object(data.checkpoint, 'Checkpoint'), mission = object(cp.mission, 'Mission');
  const stage = mission.stage;
  if (!PROLOGUE_STAGES.includes(stage as MissionState['stage'])) fail('Unknown mission stage.');
  if (mission.id !== 'P00') fail('Unknown mission.');
  const missionState: MissionState = {
    id: 'P00', stage: stage as MissionState['stage'], completed: boolean(mission.completed, 'Mission completion'),
    elapsed: number(mission.elapsed, 'Mission time', 0, 1e8), stageTime: number(mission.stageTime, 'Stage time', 0, 1e8),
    deliveryRewarded: boolean(mission.deliveryRewarded, 'Delivery reward'), rewarded: boolean(mission.rewarded, 'Mission reward'),
    evidence: boolean(mission.evidence, 'Evidence'), satchelRecovered: boolean(mission.satchelRecovered, 'Satchel'),
    targetWrecked: boolean(mission.targetWrecked, 'Target condition'), failures: number(mission.failures, 'Retries', 0, 1e6, true),
  };
  if (missionState.completed !== (stage === 'complete') || missionState.rewarded !== missionState.completed) fail('Mission completion and reward disagree.');
  if (missionState.deliveryRewarded !== (stage !== 'offer' && stage !== 'delivery')) fail('The delivery checkpoint is inconsistent.');
  if (missionState.evidence !== missionState.satchelRecovered || (missionState.completed && !missionState.evidence)) fail('Essential evidence is missing.');
  if (awaitingTicket(missionState.stage) && missionState.evidence || stage === 'debrief' && !missionState.evidence) fail('The evidence checkpoint is inconsistent.');
  const ledger = cp.rewardLedger;
  const businessReceiptLimit = BUSINESSES.reduce((count, definition) => count + (BUSINESS_REPEAT_LIMIT + definition.missions.length) * 2, 0);
  if (!Array.isArray(ledger) || ledger.length > 60_123 + RAMPAGE_LIMIT + CITY_JOB_LIMIT * 2 + CITY_FINDS.length + NIGHT_JOBS.length + businessReceiptLimit + PAGER_LEDGER_LIMIT || !ledger.every(id => typeof id === 'string' && /^(pager_tip_(?:taxi|medical|recovery|courier)_\d{1,4}|pager_favor_(?:civilian|resident)-\d{1,5}|delivery_pay|p00_pay|m01_pay|m01_bonus|m02_pay|m02_cargo_bonus|m03_pay|friday_pay|m0[6-9]_pay|m1[01]_pay|repo_pay_\d+|city_(job|bonus)_[a-z0-9-]+_\d+|city_find_[a-z0-9-]+|night_pay_[a-z0-9-]+|industrial_pay_[a-z0-9-]+_\d+|race_pay_[1-9]\d{0,4}|rampage_pay_[1-9]\d{0,4}|rare_pay_(?:[mk]|le)\d{2}_[0-2]|county_short_weight|county_last_connection|county_(freight|recovery)_\d+|business_(job|bonus)_(taxi|medical|recovery|courier)_[a-z0-9-]+_\d+)$/.test(id)) || new Set(ledger).size !== ledger.length) fail('The reward ledger is invalid.');
  const rewards = ledger as string[], paid = new Set(rewards);
  if (paid.has('delivery_pay') !== missionState.deliveryRewarded || paid.has('p00_pay') !== missionState.rewarded) fail('Reward records do not match the checkpoint.');
  const sideCompleted = number(cp.sideCompleted, 'Repo count', 0, 10_000, true);
  if (sideCompleted > 0 && !missionState.completed) fail('Repo jobs cannot precede the prologue.');
  if (rewards.filter(id => id.startsWith('repo_pay_')).length !== sideCompleted) fail('Repo rewards do not match the checkpoint.');
  for (let i = 0; i < sideCompleted; i++) if (!paid.has(`repo_pay_${i}`)) fail('A repo reward is missing.');
  // Older version 1 checkpoints did not record the unattended mission vehicle.
  // Retain their original authored spawn while validating new snapshots strictly.
  const campaign = readCampaign(cp.campaign, missionState.completed, paid);
  const story = readStory(cp.story,campaign.courtesy,paid);
  const night = readNight(cp.night,paid);
  let regional:RegionalProgress|undefined;
  if(cp.regional!==undefined){
    const q=object(cp.regional,'Regional chapter'),v=q.beat;
    if(typeof v!=='string'||v!=='done'&&!Object.hasOwn(STEPS,v))fail('Unknown regional checkpoint.');
    const choice=<T extends string>(value:unknown,options:readonly T[]):T|null=>value===null?null:options.includes(value as T)?value as T:fail('Invalid regional decision.');
    regional={beat:v as RegionalProgress['beat'],copies:boolean(q.copies,'Evidence copies'),saleStarted:boolean(q.saleStarted,'Freight shutter'),sale:choice(q.sale,['van','shutter']),denny:choice(q.denny,['spared','killed']),tenants:choice(q.tenants,['public','quiet']),pass:choice(q.pass,['invited','service']),ride:q.ride===null?null:validId(q.ride)?q.ride as string:fail('Invalid regional transport.'),cargo:choice(q.cargo,['Market family','Clinic tenants','Baird','Sonny DeWitt','Exhibition cases',...ACT_CARGO,'Both leads','Mill Row household','Company Row household','Market clinic worker','Storm volunteers','Storm supplies','Studio engineers','Portable transmitter','Ferry departures','Breakwater neighbors']),...(q.buyerSeconds===undefined?{}:{buyerSeconds:number(q.buyerSeconds,'Buyer journey',0,30)})};
    if(q.pendingStatement!==undefined){
      if(!(q.pendingStatement==='depot'&&v==='decide'||q.pendingStatement==='testimony'&&v==='testimony'))fail('The statement is outside its scene.');
      regional.pendingStatement=q.pendingStatement as 'depot'|'testimony';
    }
    if(q.memorial!==undefined){
      const m=object(q.memorial,'Memorial work');
      if(!['paint','wall','survivors','meeting','gathering','complete'].includes(String(m.beat))||chapterNumber(regional)<20)fail('Invalid memorial visit.');
      regional.memorial={beat:m.beat as MemorialBeat,active:boolean(m.active,'Memorial visit')};
    }
    if(q.act!==undefined){
      const a=object(q.act,'Act V');
      if(v!=='done'||!regional.pass||typeof a.beat!=='string'||a.beat!=='preparation'&&!Object.hasOwn(ACT_STEPS,a.beat))fail('Act V precedes delivery of the pass.');
      const act:ActProgress={beat:a.beat as ActProgress['beat'],extra:choice(a.extra,['delivered','off-shift']),titleExit:choice(a.titleExit,['staff','guard']),
        originals:boolean(a.originals,'Original exhibits'),copies:boolean(a.copies,'Working copies'),inez:choice(a.inez,['cooperating','excluded']),
        lease:choice(a.lease,['financed','crew']),bairdPublic:a.bairdPublic===null?null:boolean(a.bairdPublic,'Baird willingness'),
        denny:choice(a.denny,['absent','accepted','declined']),millLodged:boolean(a.millLodged,'Mill Row lodging'),
        upperLodged:boolean(a.upperLodged,'Company Row lodging'),masterSealed:boolean(a.masterSealed,'Statement master')};
      if(act.copies&&!act.originals||act.upperLodged&&!act.millLodged||act.masterSealed&&(!act.upperLodged||!act.copies)||act.beat==='preparation'&&!act.masterSealed)fail('Inconsistent Act V custody or lodging.');
      regional.act=act;
    }
    if(q.stormPrep!==undefined)regional.stormPrep=readStormPrep(q.stormPrep,fail);
    if(q.storm!==undefined){
      if(regional.act?.beat!=='preparation'||!regional.act.lease||!regional.act.masterSealed||regional.memorial?.active||regional.stormPrep?.active)fail('Storm precedes preparation.');
      regional.storm=readStorm(q.storm,fail);
    }
    if(q.charterClosingAt!==undefined){
      if(chapterNumber(regional)<25)fail('Charter closing shift precedes the city opening.');
      regional.charterClosingAt=number(q.charterClosingAt,'Charter closing shift',0,time);
    }
    if(chapterNumber(regional)>17&&(!regional.copies||!regional.sale)||regional.sale&&!regional.saleStarted)fail('Incomplete freight and evidence handoff.');
    if(q.finale!==undefined)regional.finale=readFinale(q.finale,regional,fail);
    if(q.sandboxFerry!==undefined){
      if(typeof q.sandboxFerry!=='string'||!/^[a-z0-9-]{1,64}$/.test(q.sandboxFerry)||regional.storm||regional.finale||regional.act?.beat!=='preparation')fail('Invalid pre-finale free roam.');
      regional.sandboxFerry=q.sandboxFerry as string;
    }
    if(object(cp.highWater,'High Water').beat!=='done')fail('Regional work precedes High Water.');
  }
  const access={mission:missionState,campaign,night:night??{completed:{}},regional};
  const open=countyOpen(access);world=playableWorld(access,world);
  if(regional){
    if(regional.storm){
      const raw=object(object(cp.regional,'Regional chapter').storm,'Storm').vehicles;
      if(!Array.isArray(raw)||raw.length>Object.keys(STORM_MODELS).length)fail('Invalid storm fleet.');
      regional.storm.vehicles=(raw as unknown[]).map(v=>readVehicle(v,world,'Storm vehicle',1));
      if(regional.storm.vehicles.some(v=>STORM_MODELS[v.id]!==v.modelId)||new Set(regional.storm.vehicles.map(v=>v.id)).size!==regional.storm.vehicles.length)fail('Unrecognized storm vehicle.');
    }
    const stock=object(cp.regional,'Regional chapter').transport;
    if(stock!==undefined)regional.transport=readVehicle(stock,world,'Regional transport',1);
    if((regional.transport?.id??null)!==regional.ride||Boolean(regional.cargo)!==Boolean(regional.ride))fail('Regional passenger and vehicle disagree.');
  }
  let crownAccess:CrownAccess|undefined;
  if(cp.crownAccess!==undefined){
    const a=object(cp.crownAccess,'Crown motor pool');
    if(a.ticket!==null && a.ticket!=='pickup' && a.ticket!=='deliver' || a.kian!==null && a.kian!=='work' && a.kian!=='settled')fail('Invalid optional shift.');
    crownAccess={bay:boolean(a.bay,'Second bay'),stored:a.stored===null?null:readVehicle(a.stored,world,'Second bay vehicle',1),
      executive:boolean(a.executive,'Executive purchase'), jobs:number(a.jobs,'Crown shifts',0,1e9,true),
      kian:a.kian as CrownAccess['kian'],ticket:a.ticket as CrownAccess['ticket'],support:boolean(a.support,'Crew dispatch')};
    if(crownAccess.stored&&!crownAccess.bay)fail('Unleased motor pool bay.');
  }
  const fleet=cp.crownFleet;
  if(fleet!==undefined&&(!crownAccess || !Array.isArray(fleet)||fleet.length>2))fail('Invalid motor pool cars.');
  const crownFleet=Array.isArray(fleet)?fleet.map(v=>readVehicle(v,world,'Motor pool car',1)):undefined;
  if(crownFleet?.some(v=>v.id===EXECUTIVE?!crownAccess?.executive||v.modelId!=='alder-executive':v.id!=='reva-relief'||!crownAccess?.support||v.modelId!=='crown-regent'))fail('Invalid motor pool assignment.');
  let highWater:HighWaterProgress|undefined;
  const inspectionCar=cp.inspectionCar===undefined?undefined:readVehicle(cp.inspectionCar,world,'Inspection sedan',0);
  if(inspectionCar && (inspectionCar.id!=='m14-inspection-sedan'||inspectionCar.modelId!=='detective-unmarked'))fail('Invalid inspection sedan.');
  const highRide=cp.highRide===undefined?undefined:readVehicle(cp.highRide,world,'Chapter transport',1);
  if(cp.highWater!==undefined){
    const q=object(cp.highWater,'High Water'),b=q.beat;
    if(typeof b!=='string'||b!=='done'&&!Object.hasOwn(BEATS,b))fail('Unknown High Water checkpoint.');
    if(q.ride!==(highRide?.id??null))fail('Chapter transport is missing.');
    if(q.answer!==null && q.answer!=='challenged' && q.answer!=='walked' || (q.answer!==null)!==(b==='done'))fail('Invalid payroll decision.');
    const at=q.kitAt===null?null:object(q.kitAt,'Broadcast kit');
    highWater={beat:b as Beat|'done',ride:highRide?.id??null,answer:q.answer as HighWaterProgress['answer'],
      officerDown:boolean(q.officerDown,'Officer report'),intervened:boolean(q.intervened,'Inspection'),
      kitAt:at && {x:number(at.x,'Kit x',world.bounds.minX,world.bounds.maxX),z:number(at.z,'Kit z',world.bounds.minZ,world.bounds.maxZ)}};
    if(q.lostOfficers!==undefined){
      const ids=q.lostOfficers;if(!Array.isArray(ids)||ids.some(id=>!isInspectionDeputy(id))||new Set(ids).size!==ids.length)fail('Invalid inspection crew.');
      highWater.lostOfficers=[...(ids as string[])];
    }
    if(q.presentCar!==undefined)highWater.presentCar=readVehicle(q.presentCar,world,'Present day transport',1);
    if(q.maraAtShow!==undefined){
      const m=object(q.maraAtShow,'Civic Hall');
      highWater.maraAtShow={x:number(m.x,'Exhibition x',world.bounds.minX,world.bounds.maxX),z:number(m.z,'Exhibition z',world.bounds.minZ,world.bounds.maxZ)};
    }
  }else if(highRide)fail('Unexpected chapter transport.');
  const retaliation=readRate(cp.retaliation,paid,campaign.m03Approach);

  const industrial = readIndustrial(cp.industrial, paid, fail);
  const lottery = readLottery(cp.lottery, seed, paid, time, world, readVehicle, fail);
  const rare = readRare(cp.rare, world, readVehicle, fail), protagonists = readProtagonists(cp.protagonists, world, fail);
  const partner = readPartner(cp.partner, world, time, fail);
  if (partner && partner.phase !== 'idle' && (!protagonists || partner.leader !== protagonists.active))
    fail('The partnership belongs to another active protagonist.');
  if (cp.protagonistVehicles !== undefined && (!Array.isArray(cp.protagonistVehicles) || cp.protagonistVehicles.length > 2)) fail('Invalid protagonist vehicles.');
  if (cp.helicopters !== undefined && (!Array.isArray(cp.helicopters) || cp.helicopters.length > HELIPADS.length)) fail('Invalid helipad fleet.');
  const helicopters = cp.helicopters === undefined ? undefined : (cp.helicopters as unknown[]).map(v => readVehicle(v, world, 'Helipad aircraft', 0));
  if (cp.watercraft !== undefined && (!Array.isArray(cp.watercraft) || cp.watercraft.length > 32)) fail('Invalid retained watercraft fleet.');
  const watercraft = cp.watercraft === undefined ? undefined : (cp.watercraft as unknown[]).map(v => readVehicle(v, world, 'Watercraft', 0));
  if (watercraft && (new Set(watercraft.map(v => v.id)).size !== watercraft.length || watercraft.some(v => !isWatercraftModel(v.modelId))))
    fail('Unknown or duplicate retained watercraft.');
  if (helicopters && (new Set(helicopters.map(v => v.id)).size !== helicopters.length || helicopters.some(v => !HELIPADS.some(pad => v.id === `helicopter-${pad.id}` && v.modelId === pad.modelId)))) fail('Unknown or duplicate helipad aircraft.');
  if(isFarShore(regional?.finale)&&(!protagonists||protagonists.active!=='mara'||!atFarShore(protagonists.poses.mara)||protagonists.poses.mara.vehicleId||atFarShore(protagonists.poses.kian)))fail('Invalid far-shore walking checkpoint.');
  const protagonistVehicles = cp.protagonistVehicles === undefined ? undefined : (cp.protagonistVehicles as unknown[]).map(v => readVehicle(v, world, 'Protagonist vehicle', 0));
  for (const receipt of rewards.filter(key => key.startsWith('rare_pay_'))) {
    const match = /^rare_pay_((?:[mk]|le)\d{2})_([0-2])$/.exec(receipt)!;
    const def = rareDefinition(match[1].toUpperCase()), episode = Number(match[2]);
    if (!def || !rare || episode >= def.episodes || episode >= (rare.records[def.id]?.episode ?? 0)) fail('An encounter reward has no completed visit.');
  }
  for (const [id, record] of Object.entries(rare?.records ?? {})) {
    for (let episode = 0; episode < record!.visits; episode++) if (!paid.has(`rare_pay_${id.toLowerCase()}_${episode}`)) fail('A completed encounter visit is missing its receipt.');
  }
  if (rare?.active && (!protagonists || rare.active.owner !== protagonists.active)) fail('The active encounter belongs to a different protagonist.');
  // Region comes from the catalog, never from an ID prefix.
  if (!open && Object.entries(rare?.records ?? {}).some(([id, record]) => rareDefinition(id)?.region === 'county' && record?.known)) fail('County encounters require county access.');
  for (const [id, record] of Object.entries(rare?.records ?? {})) {
    const paused = record?.long?.suspended;
    if (paused && rareDefinition(id)?.owner !== paused.owner) fail('A paused chapter belongs to a different protagonist.');
  }
  const county=readCounty(cp.county,world,open,paid);
  const targetVehicle = cp.targetVehicle === undefined ? undefined : readVehicle(cp.targetVehicle, world, 'Crown', 0);
  if (targetVehicle && (targetVehicle.id !== 'crown' || targetVehicle.kind !== 'sedan')) fail('The mission vehicle is invalid.');
  const campaignVehicles = readCampaignVehicles(cp.campaignVehicles, world);
  const recoveryCar = campaignVehicles.find(car => car.id === 'm01-recovery');
  if (campaignVehicles.some(v => v.id === TEST_CAR) !== (campaign.testGate >= 0)) fail('Test coupe checkpoint disagrees with mission.');
  const freightVan = campaignVehicles.find(car => car.id === 'm02-freight');
  if (!!recoveryCar !== (campaign.stage !== 'm01_offer')) fail('The recovery vehicle checkpoint is missing or premature.');
  const needsFreightVan = !['m01_offer', 'm01_collect', 'm01_return', 'm02_offer'].includes(campaign.stage);
  if (!!freightVan !== needsFreightVan) fail('The freight vehicle checkpoint is missing or premature.');
  if (recoveryCar && !campaign.m01Complete && recoveryCar.health < 57 && campaign.carefulDelivery) fail('The careful delivery record contradicts vehicle damage.');
  const storyVehicle=cp.storyVehicle===undefined?undefined:readVehicle(cp.storyVehicle,world,'Story transport',1);
  if(highWater && retaliation?.stage!=='done')fail('High Water precedes the freight settlement.');
  const freightTruck=cp.freightTruck===undefined?undefined:readVehicle(cp.freightTruck,world,'Disputed truck',1);
  if(!!freightTruck!==!!(retaliation && ['cab','taking','yard','shops','clinic','exchange','books'].includes(retaliation.stage)) ||
    freightTruck && (freightTruck.id!==YARD.truck.id || freightTruck.modelId!==YARD.truck.model || freightTruck.kind!=='van'))fail('Invalid disputed truck.');
  if ((storyVehicle?.id??null)!==story.ride || story.ride===REPO_CAR && storyVehicle?.modelId!=='meridian-gt' || story.ride===SUPPLIER_TRUCK && storyVehicle?.modelId!=='union-refrigerated') fail('Story transport is missing or inconsistent.');
  const playerVehicle = readVehicle(cp.vehicle, world, 'Vehicle', Number.MIN_VALUE);
  const deliveryVehicle = cp.deliveryVehicle === undefined ? undefined : readVehicle(cp.deliveryVehicle, world, 'Delivery car', 1);
  if (deliveryVehicle && (deliveryVehicle.id !== 'starter' || deliveryVehicle.kind !== 'compact')) fail('The delivery car is invalid.');
  if (playerVehicle.id === 'm01-recovery' || playerVehicle.id === 'm02-freight' || playerVehicle.id === TEST_CAR) {
    const essential = campaignVehicles.find(car => car.id === playerVehicle.id);
    if (!essential || !sameVehicle(essential, playerVehicle)) fail('The active campaign vehicle snapshots disagree.');
  }
  const playerPose = readPlayerPose(cp.playerPose, world, playerVehicle);
  if(isFarShore(regional?.finale)&&(!playerPose||!atFarShore(playerPose)||playerPose.vehicleId!==null))fail('Far-shore arrival requires Mara on foot.');
  const peds = readActors(cp.peds, world, campaign, retaliation);
  const companionVehicle = cp.companionVehicle === undefined ? undefined : readVehicle(cp.companionVehicle, world, 'Companion vehicle', 1);
  if (peds.length && !playerPose) fail('The extraction player position is missing.');
  if (playerPose?.vehicleId !== null && playerPose?.vehicleId !== undefined) {
    if (playerPose.vehicleId !== playerVehicle.id || Math.hypot(playerPose.x - playerVehicle.x, playerPose.z - playerVehicle.z) > .01
      || Math.abs(playerPose.heading - playerVehicle.heading) > .01) fail('The player position disagrees with the active vehicle.');
  }
  const worker = peds.find(actor => actor.role === 'worker');
  if (worker?.mode === 'riding') {
    if (!companionVehicle || worker.vehicleId !== companionVehicle.id
      || Math.hypot(worker.x - companionVehicle.x, worker.z - companionVehicle.z) > 1) fail('The worker transport is missing or inconsistent.');
    const transport = companionVehicle!;
    if (vehicleDefinition(transport.modelId!)!.seats < 2) fail('The companion transport has no passenger seat.');
    if (transport.id === playerVehicle.id && !sameVehicle(transport, playerVehicle)) fail('The shared transport snapshots disagree.');
    const essential = campaignVehicles.find(car => car.id === transport.id);
    if (essential && !sameVehicle(transport, essential)) fail('The companion campaign vehicle snapshots disagree.');
  } else if (companionVehicle) fail('An unoccupied companion vehicle was attached to the checkpoint.');
  const city = readCity(cp.city, paid);
  const businesses = readBusinesses(cp.businesses, paid), businessRun = businesses.active;
  const businessVehicle = cp.businessVehicle === undefined ? undefined : readVehicle(cp.businessVehicle, world, 'Company vehicle', businessRun?.suspended ? 0 : 1);
  const businessServiceVehicle = cp.businessServiceVehicle === undefined ? undefined : readVehicle(cp.businessServiceVehicle, world, 'Roadside customer vehicle', businessRun?.suspended ? 0 : 1);
  if (businessRun) {
    const definition = businessDefinition(businessRun.businessId)!;
    const step = businessMission(businessRun.businessId, businessRun.missionId)!.steps[businessRun.step];
    if ((!businessRun.suspended && !businessVehicle) || businessVehicle && (businessVehicle.id !== businessRun.vehicleId
      || businessVehicle.modelId !== definition.modelId || businessVehicle.health !== businessRun.lastHealth))
      fail('The company vehicle is missing or inconsistent with its dispatch.');
    if ((businessServiceVehicle?.id ?? null) !== businessRun.serviceVehicleId || businessServiceVehicle &&
      (![BUSINESS_CUSTOMER_ID, businessCustomerId(businessRun)].includes(businessServiceVehicle.id) || businessServiceVehicle.modelId !== (step.customerModelId ?? 'mica-lx')))
      fail('The roadside customer vehicle does not match the current callout.');
    if (!playerPose) fail('The business shift player position is missing.');
  } else if (businessVehicle || businessServiceVehicle) fail('Company transport was saved without an active shift.');
  const cityVehicle = cp.cityVehicle === undefined ? undefined : readVehicle(cp.cityVehicle, world, 'City contract vehicle', 1);
  if (city.active?.vehicleId) {
    if (!cityVehicle || cityVehicle.id !== city.active.vehicleId || cityVehicle.health !== city.active.lastHealth) fail('The active city contract vehicle is missing or inconsistent.');
    if (cityContract(city.active.contractId)?.kind === 'taxi' && vehicleDefinition(cityVehicle!.modelId!)!.seats < 2) fail('The taxi transport has no passenger seat.');
    if (cityVehicle!.id === playerVehicle.id && !sameVehicle(cityVehicle!, playerVehicle)) fail('The active city transport snapshots disagree.');
    if (companionVehicle?.id === cityVehicle!.id && !sameVehicle(companionVehicle, cityVehicle!)) fail('The companion city transport snapshots disagree.');
    const essential = campaignVehicles.find(car => car.id === cityVehicle!.id);
    if (essential && !sameVehicle(essential, cityVehicle!)) fail('The city campaign transport snapshots disagree.');
  } else if (cityVehicle) fail('A city vehicle was saved without an active driving contract.');
  if (city.active && !city.freeRoam && stage !== 'offer' && (!missionState.completed || !['m01_offer', 'm02_offer', 'm03_offer', 'complete'].includes(campaign.stage))) fail('The city contract overlaps an active story encounter.');
  const sirenTestActive = campaign.testGate >= 0 && campaign.testGate < TEST_DONE;
  if (city.active && sirenTestActive) fail('A city job overlaps the circuit or detour.');
  if (city.active && ['seized', 'escape', 'return'].includes(campaign.courtesy)) fail('A city job overlaps Marr’s seizure.');
  if ((city.freeRoam || city.active || city.trackedContractId || city.found.length || Object.keys(city.completed).length) && !playerPose) fail('The city checkpoint player position is missing.');
  // Version 1 originally persisted only the completed ticket count. When the
  // additive fields are present, restore the issued ticket rather than rolling
  // a replacement from the current mission pool (which may have since changed).
  let sideJob: SideJobState | undefined, sideVehicle: VehicleSnapshot | undefined;
  if (cp.sideJob === undefined) {
    // The dispatch-desk writer (before vehicle models) recorded only an
    // accepted ticket, as a model-less `sideVehicle` with no ticket state.
    // Migrate exactly that shape; any model-aware vehicle needs its ticket.
    if (cp.sideVehicle !== undefined) {
      if (Object.hasOwn(object(cp.sideVehicle, 'Dispatch vehicle'), 'modelId')) fail('A repo vehicle has no ticket state.');
      sideVehicle = readVehicle(cp.sideVehicle, world, 'Dispatch vehicle', 1);
      if (!missionState.completed || sideVehicle.id !== `side-${sideCompleted}`) fail('The dispatch vehicle is invalid.');
      sideJob = { active: true, carId: sideVehicle.id, completed: sideCompleted, payout: 175 };
      if (city.freeRoam || city.active || ['m03_reach_worker', 'm03_escort', 'm03_return'].includes(campaign.stage)) fail('The active repo ticket overlaps unavailable work.');
    }
  } else {
    const ticket = object(cp.sideJob, 'Repo ticket');
    const fields = ['active', 'carId', 'completed', 'payout'];
    if (Object.keys(ticket).some(key => !fields.includes(key)) || fields.some(key => !Object.hasOwn(ticket, key))) fail('The repo ticket state is incomplete or unknown.');
    if (ticket.carId !== null && ticket.carId !== `side-${sideCompleted}`) fail('The repo ticket identity is invalid.');
    sideJob = {
      active: boolean(ticket.active, 'Repo collection'), carId: ticket.carId as string | null,
      completed: number(ticket.completed, 'Repo ticket count', sideCompleted, sideCompleted, true),
      payout: number(ticket.payout, 'Repo ticket payment', 175, 175, true),
    };
    if (sideJob.carId !== null && !missionState.completed) fail('The repo ticket cannot precede the prologue.');
    if (sideJob.active && (!sideJob.carId || city.freeRoam || city.active || ['m03_reach_worker', 'm03_escort', 'm03_return'].includes(campaign.stage))) fail('The active repo ticket overlaps unavailable work.');
    if (sideJob.active && !playerPose) fail('The active repo player position is missing.');
    if (sideJob.carId !== null) {
      sideVehicle = readVehicle(cp.sideVehicle, world, 'Repo vehicle', sideJob.active ? 1 : 0);
      if (sideVehicle.id !== sideJob.carId) fail('The repo vehicle does not match the issued ticket.');
    } else if (cp.sideVehicle !== undefined) fail('A repo vehicle was saved without an issued ticket.');
  }
  // Only an accepted ticket is a job. A pending offer may coexist with others.
  if (sideJob?.active && sirenTestActive) fail('A city job overlaps the circuit or detour.');
  if (businessRun && (city.active || sideJob?.active || rare?.active || county?.work || sirenTestActive
    || ['seized', 'escape', 'return'].includes(campaign.courtesy)
    || story.stage !== 'done' && !story.stage.endsWith('_offer')
    || retaliation && !['meeting', 'terms', 'done'].includes(retaliation.stage)
    || !city.freeRoam && stage !== 'offer' && (!missionState.completed || !['m01_offer', 'm02_offer', 'm03_offer', 'complete'].includes(campaign.stage))))
    fail('The business shift overlaps another activity.');
  // The pre-model v1 writer saved the Crown's live condition separately from
  // recovery copies: 35% for ordinary P00, 1% for a retained city/actor vehicle,
  // and 1% for city/companion transport even when another vehicle was retained.
  // Migrate only those historic floors with every other field identical. New
  // model-aware snapshots must agree without this exception.
  // The later dispatch-desk writer floored a retained Crown at 1% even without
  // a saved pose, so a pose-less player copy may carry either historical floor.
  const crownRecoveryCopies = [
    { car: playerVehicle, raw: cp.vehicle, floors: playerPose ? [1] : [35, 1] },
    { car: cityVehicle, raw: cp.cityVehicle, floors: [1] },
    { car: companionVehicle, raw: cp.companionVehicle, floors: [1] },
  ].filter(({ car }) => car?.id === 'crown');
  if (targetVehicle && crownRecoveryCopies.length && !Object.hasOwn(cp.targetVehicle as object, 'modelId')) {
    const floor = crownRecoveryCopies[0].car!.health;
    if (targetVehicle.health > 0 && targetVehicle.health < floor
      && crownRecoveryCopies.every(({ car, raw, floors }) => floors.includes(floor) && car!.health === floor
        && !Object.hasOwn(raw as object, 'modelId')
        && vehicleFields.every(key => key === 'health' || targetVehicle[key] === car![key]))) {
      targetVehicle.health = floor;
    }
  }
  // Any saved role can refer to the same physical vehicle, including the Crown
  // used as a city/companion transport. Check the entire set symmetrically.
  const identities = new Map<string, VehicleSnapshot>();
  for (const car of [...lottery.vehicles, ...(helicopters ?? []), ...(watercraft ?? []), playerVehicle, regional?.transport, highRide, targetVehicle, deliveryVehicle, ...campaignVehicles, companionVehicle, storyVehicle, freightTruck, cityVehicle, businessVehicle, businessServiceVehicle, sideVehicle, county?.truck, county?.wagon, county?.parked, county?.workCar, ...(protagonistVehicles ?? []), ...(rare?.vehicles ?? [])]) {
    if (!car) continue;
    const existing = identities.get(car.id);
    if (existing && !sameVehicle(existing, car)) fail('The shared vehicle snapshots disagree.');
    identities.set(car.id, car);
  }
  if(identities.has(COACH_ID)) fail('A coach ride resumes at a passenger stop.');
  if(!open && (identities.has(TRUCK_ID)||identities.has(WAGON_ID)||identities.has('growers-pickup')||[...identities.keys()].some(isCountyFleetCar))) fail('County vehicles require a county pass.');
  if (sideJob?.carId === null && identities.has(`side-${sideCompleted}`)) fail('An unissued repo ticket has a retained vehicle.');
  const loadout = readLoadout(cp.loadout, { city, campaign, mission: missionState }, time), combat = readCombat(cp.combat);
  const safehouse = readSafehouse(cp.safehouse, world, missionState.completed, loadout, combat);
  const workshop = readWorkshop(cp.workshop, (value, label, minimumHealth) => readVehicle(value, world, label, minimumHealth), fail);
  if (!missionState.completed && (workshop.cars.length || workshop.slots !== 2 || workshop.serial || workshop.revision))
    fail('Personal garage purchases cannot precede the opening assignment.');
  validateWorkshopOwnership(workshop, identities,
    [safehouse.garage, crownAccess?.stored].filter((car): car is VehicleSnapshot => !!car), sameVehicle, fail);
  // The present-day transport is an intentional historical pose during the flashback,
  // but a personal identity still requires its current ownership ledger.
  if (highWater?.presentCar?.workshop && !workshop.cars.some(car => car.id === highWater.presentCar!.id && car.status === 'out'))
    fail('The present-day transport has no active personal ownership record.');
  const classifieds = readClassifieds(cp.classifieds, { time, missionComplete: missionState.completed, countyOpen: open },
    (value, label, minimumHealth) => readVehicle(value, world, label, minimumHealth), fail);
  validateClassifiedsOwnership(classifieds, workshop, identities,
    [safehouse.garage, crownAccess?.stored].filter((car): car is VehicleSnapshot => !!car), fail);
  const racing = readStreetRacing(cp.racing, paid, fail), holdups = readHoldups(cp.holdups, time, world);
  const noScript = readNoScript(cp.noScript, time, world, fail);
  const rivals = readRivals(data.rivals, time, fail);
  const openFile = readOpenFile(data.openFile, time, world, fail);
  const armored = readArmored(cp.armored, time, fail), heist = readHeist(cp.heist, time, armored, fail);
  const slack = readSlack(cp.slack, time, fail);
  const rampage = readRampage(cp.rampage, paid, fail);
  if (noScript?.active && (!protagonists || !noScript.active.participants.includes(protagonists.active)
    || city.active || businessRun || sideJob?.active || rare?.active || county?.work || racing?.entry || rampage?.entry
    || industrial?.active || lottery.vacation.trip || safehouse.inside || holdups?.pending
    || rivals?.operation && rivals.operation.phase !== 'marked'
    || sirenTestActive || ['seized', 'escape', 'return'].includes(campaign.courtesy)
    || story.stage !== 'done' && !story.stage.endsWith('_offer')
    || retaliation && !['meeting', 'terms', 'done'].includes(retaliation.stage)))
    fail('The NO SCRIPT incident overlaps an owned assignment or has no active participant.');
  if (noScript?.active && noScript.active.participants.length > 1 &&
    (!partner || partner.phase === 'idle' || !partner.lead || !noScript.active.participants.includes(partner.lead)))
    fail('A shared NO SCRIPT incident is missing its physical partner.');
  if (industrial?.active && (city.active || businessRun || sideJob?.active || rare?.active || county?.work || racing?.entry
    || safehouse.inside || lottery.vacation.trip || protagonists?.active === 'kian'
    || sirenTestActive || ['seized', 'escape', 'return'].includes(campaign.courtesy)
    || story.stage !== 'done' && !story.stage.endsWith('_offer')
    || retaliation && !['meeting', 'terms', 'done'].includes(retaliation.stage)))
    fail('The industrial assignment overlaps another activity.');
  if(!open && safehouse.garage && isCountyFleetCar(safehouse.garage.id))fail('The garaged county vehicle requires a pass.');
  if (playerVehicle.health < 1 && !atOpenHomeBay(safehouse, playerVehicle)
    && !(playerVehicle.health > 0 && workshop.cars.some(car => car.id === playerVehicle.id && car.status === 'out')))
    fail('Vehicle condition is out of range.');
  if (safehouse.inside && (!playerPose || playerPose.vehicleId !== null)) fail('An interior save requires an on-foot player.');
  if (safehouse.inside && businessRun) fail('A company shift cannot resume inside the safehouse.');
  if (safehouse.garage && identities.has(safehouse.garage.id)) fail('A garaged car also appears on the street.');
  for (const id of lottery.ownedCars) {
    if (!lottery.vehicles.some(car => car.id === id) && safehouse.garage?.id !== id)
      fail('An owned lottery car has no street or garage snapshot.');
  }
  for (const car of [...identities.values(), ...(safehouse.garage ? [safehouse.garage] : [])]) {
    if (isLotteryPrizeVehicle(car.id) && (!lottery.ownedCars.includes(car.id)
      || safehouse.garage?.id !== car.id && !lottery.vehicles.some(prize => prize.id === car.id)))
      fail('A lottery vehicle has no matching prize ownership.');
  }
  if (lottery.vacation.trip) {
    const ferry = world.obstacles.find(box => box.id === 'city-ferry-terminal');
    const boarding = ferry && ferryBoardingWindow(ferry);
    if (!playerPose || playerPose.vehicleId !== null || safehouse.inside || !boarding
      || Math.hypot(playerPose.x - boarding.x, playerPose.z - boarding.z) > 26)
      fail('The island visit has no valid mainland ferry landing.');
    if (city.active || businessRun || sideJob?.active || rare?.active || county?.work || racing?.entry || holdups?.pending
      || sirenTestActive || ['seized', 'escape', 'return'].includes(campaign.courtesy)
      || story.stage !== 'done' && !story.stage.endsWith('_offer')
      || retaliation && !['meeting', 'terms', 'done'].includes(retaliation.stage))
      fail('The island visit overlaps an active assignment.');
  }
  if (protagonists) {
    // The established checkpoint pose owns the controlled character. Its duplicated
    // bookmark follows legacy vehicle migration and authored recovery repairs.
    // Scripted Kian scenes borrow control without moving the permanent lead's bookmark.
    const temporaryKian = rateOnFootKian({retaliation,highWater,crownAccess});
    if (!temporaryKian) protagonists.poses[protagonists.active] = {
      ...(playerPose ?? { x: playerVehicle.x, z: playerVehicle.z, heading: playerVehicle.heading, vehicleId: playerVehicle.id }),
      health: number(cp.health, 'Health', 0, 100),
    };
    if (protagonists.poses.mara.vehicleId && protagonists.poses.mara.vehicleId === protagonists.poses.kian.vehicleId)
      fail('Both protagonists claim the same vehicle.');
    for (const pose of Object.values(protagonists.poses)) {
      const vehicle=pose.vehicleId ? identities.get(pose.vehicleId) : undefined;
      if(pose.vehicleId && !vehicle)fail('A protagonist is attached to a missing vehicle.');
      const inFlight=vehicle && (vehicle.flight?.altitude??0)>.15 && Math.hypot(pose.x-vehicle.x,pose.z-vehicle.z)<.02;
      const aboard=vehicle?.marine && Math.hypot(pose.x-vehicle.x,pose.z-vehicle.z)<=.05;
      if(!aboard && !inFlight && !inOpenLand(world,pose))fail('Protagonist is outside accessible land.');
    }
    if (rare?.active && (city.active || sideJob?.active || county?.work || story.stage !== 'done' && !story.stage.endsWith('_offer') || retaliation && !['meeting','terms','done'].includes(retaliation.stage))) fail('The rare encounter overlaps another activity.');
  }
  const checkpoint: Checkpoint = {
    partner,
    workshop,
    classifieds,
    industrial,
    rampage,
    lottery,
    animals: animalSnapshot(restoreAnimalState(seed, cp.animals)),
    animalInjury: restoreAnimalInjury(cp.animalInjury, 100, protagonists?.active ?? 'mara'),
    nutrition: readNutrition(cp.nutrition),
    nightlife: readNightlife(cp.nightlife),
    holdups, armored, heist, slack, noScript,
    wardrobe: readWardrobe(cp.wardrobe), helicopters, watercraft,
    friday:readFriday(cp.friday,paid.has('friday_pay'),campaign.m03Complete),regional, protagonists, protagonistVehicles, rare, racing, businesses, businessVehicle, businessServiceVehicle,
    inspectionCar,crownAccess,crownFleet,highWater,highRide,retaliation,freightTruck,
    mission: missionState, cash: number(cp.cash, 'Cash', 0, 100_000_000, true), health: number(cp.health, 'Health', 0, 100),
    vehicle: playerVehicle, targetVehicle, deliveryVehicle, loadout, safehouse,
    rewardLedger: [...rewards], sideCompleted, sideJob, sideVehicle, story, storyVehicle, campaign, campaignVehicles, playerPose, peds, companionVehicle, city, cityVehicle, night, crime: readCrime(cp.crime, time), worldIncidents: readWorldIncidents(cp.worldIncidents), civic: readCivicServices(cp.civic), county, combat,
  };
  const st = object(data.stats, 'Statistics');
  const stats: GameState['stats'] = {
    distance: number(st.distance, 'Distance', 0, 1e9), collisions: number(st.collisions, 'Collisions', 0, 1e8, true), topSpeed: number(st.topSpeed, 'Top speed', 0, 300),
    pursuitsEscaped: number(st.pursuitsEscaped, 'Pursuits', 0, 1e8, true), completedJobs: number(st.completedJobs, 'Completed jobs', 0, 1e8, true),
  };
  return {seed,time,checkpoint,stats,history:readStreet(data.street,seed),pager:readPager(data.pager,seed),
    streetDamage:readStreetDamage(data.streetDamage,world,fail), rivals, openFile};
}

export function restoreSave(raw: string, world: WorldDefinition): GameState {
  const {seed,time,checkpoint,stats,history,pager,streetDamage,rivals,openFile}=decodeSave(raw,world);
  const failures=checkpoint.mission.failures;
  const state = createGame(world, seed);
  state.street = newStreet(seed, history);
  state.streetDamage = createStreetDamage(streetDamage);
  // Rival identities and settled outcomes belong to the played city. Restoring
  // mission footing must not resurrect an old captain or repay a spent ledger.
  state.rivals = createRivals(seed, rivals);
  state.openFile = createOpenFile(seed, openFile);
  state.checkpoint = checkpoint; state.stats = stats; state.time = time; state.tick = Math.floor(state.time * 60);
  resetCheckpoint(state, world, false, true);
  state.pager = pager;
  state.mission.failures = failures; state.checkpoint.mission.failures = failures;
  return state;
}
