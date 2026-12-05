import { freshFriday } from '../friday-list';
import { PLACES } from '../people-like-us';
import { DOCK, newRate } from '../retaliation-rate';
import { APRON, TEST_DONE, TEST_CAR } from '../siren-test';
import { WEAPONS } from '../weapon-catalog';
import { actorSnapshots, spawnM03Actors } from './actors';
import { CAMPAIGN_LOCATIONS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import { createCampaign } from './campaign';
import { createGame, resetCheckpoint, captureCheckpoint } from './simulation';
import { createCityState } from './city-life';
import { freshRegional } from '../regions/chapter';
import { freshHighWater } from '../high-water';
import { defaultVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import type { GameState, VehicleSnapshot, WorldDefinition } from './types';

/** A separate, authored chapter entry. The caller owns its separate save slot. */
export function createM03ChapterState(world: WorldDefinition): GameState {
  const state = createGame(world);
  const campaign = createCampaign();
  Object.assign(campaign, {
    stage: 'm03_offer', m01Complete: true, m02Complete: true,
    m02Choice: 'partner', partnerRescued: true, pressureTriggered: true,
    distance: 120, breakwaterTrust: 3, workshopUnlocked: true, freightUnlocked: true, lastPayout: 300,
  });
  // Fresh chapter snapshots carry model identity. An omitted ID is reserved for
  // actual legacy saves, whose original archetypes are intentionally preserved.
  const snapshot = (id: string, modelId: string, x: number, z: number, health: number): VehicleSnapshot => {
    const model = vehicleDefinition(modelId);
    if (!model) throw new Error(`Unknown chapter vehicle model: ${modelId}`);
    return { id, kind: model.kind, modelId: model.id, x, z, heading: Math.PI / 2, health, color: model.spec.color };
  };
  const contact = M03_ENCOUNTER.contact;
  state.checkpoint = {
    mission: { ...state.mission, stage: 'complete', completed: true, deliveryRewarded: true,
      rewarded: true, evidence: true, satchelRecovered: true, failures: 0 },
    // Starting cash plus the ordinary delivery, P00, careful M01 and partner M02.
    cash: 250 + 80 + 450 + 220 + 80 + 300, health: 100,
    vehicle: snapshot('starter', defaultVehicleModel('compact').id, contact.x - 10, contact.z + 1, 100),
    targetVehicle: snapshot('crown', 'crown-fleet', world.locations.yard.x - 17, world.locations.yard.z, 100),
    campaign, campaignVehicles: [
      snapshot('m01-recovery', 'tess-hatch', world.locations.yard.x, world.locations.yard.z, 62),
      snapshot('m02-freight', 'breakwater-freight', CAMPAIGN_LOCATIONS.partnerDropoff.x + 10, CAMPAIGN_LOCATIONS.partnerDropoff.z, 100),
    ],
    playerPose: { x: contact.x, z: contact.z + 3, heading: 0, vehicleId: null },
    peds: [], rewardLedger: ['delivery_pay', 'p00_pay', 'm01_pay', 'm01_bonus', 'm02_pay'], sideCompleted: 0,
  };
  state.stats.completedJobs = 3;
  resetCheckpoint(state, world);
  state.mission.failures = 0; state.checkpoint.mission.failures = 0;
  state.events = []; state.eventSerial = 0;
  return state;
}

/** A separate M06 chapter slot starts with the partner and quiet-extraction outcomes. */
export function createMercerChapter(world:WorldDefinition):GameState {
  const s=createM03ChapterState(world), cp=s.checkpoint, c=cp.campaign!;
  Object.assign(c,{stage:'complete',m03Complete:true,workerRecruited:true,workerSafe:true,yardProtected:true,m03Approach:'quiet',
    breakwaterTrust:7,lastPayout:400,testGate:TEST_DONE,testBest:74.2,testTime:74.2,courtesy:'done'});
  spawnM03Actors(s);
  const worker=s.peds.find(a=>a.role==='worker')!;
  Object.assign(worker,M03_ENCOUNTER.delivery,{mode:'safe'});
  for (const guard of s.peds.filter(a=>a.role==='guard')) guard.mode='retreat';
  cp.peds=actorSnapshots(s); cp.cash+=400; cp.rewardLedger.push('m03_pay');
  const tuned=vehicleDefinition('vandal-gt')!;
  cp.campaignVehicles!.push({id:TEST_CAR,modelId:tuned.id,kind:tuned.kind,x:APRON.x,z:APRON.z,heading:Math.PI/2,color:tuned.spec.color,health:100});
  cp.playerPose={x:PLACES.apron.x+1.3,z:PLACES.apron.z+1.4,vehicleId:null,heading:0};
  resetCheckpoint(s,world);
  s.friday=freshFriday(true);
  s.safehouse.stage = 'home';
  s.combat.ammo.sidearm.magazine=WEAPONS.sidearm.magazineSize;
  s.combat.ammo.sidearm.reserve=WEAPONS.sidearm.startingReserve;
  s.stats.completedJobs=6; s.mission.failures=0; s.events=[];s.eventSerial=0;
  captureCheckpoint(s,world);return s;
}

/** A stand-alone Act II save. The ordinary campaign keeps its own M03 and Mercer choices. */
export function createRetaliationChapter(world:WorldDefinition):GameState {
  const s=createMercerChapter(world);
  Object.assign(s.story,{stage:'done',mercer:'protected',first:'kit',fares:2,privacy:'kept',ride:null});
  s.rewardLedger.push('m06_pay','m07_pay','m08_pay','m09_pay','m10_pay');
  s.player.cash+=340+370+180+280+360;
  s.stats.completedJobs+=5;s.retaliation=newRate();
  Object.assign(s.player,{x:DOCK.meeting.x-1.2,z:DOCK.meeting.z+1.4,heading:Math.PI/2,vehicleId:null});
  captureCheckpoint(s,world);return s;
}

/** Independent open-city shift. Campaign milestones stay unearned. */
export function createCityExplorationState(world: WorldDefinition): GameState {
  const state = createGame(world);
  state.city = createCityState(true);
  state.events = []; state.eventSerial = 0;
  captureCheckpoint(state, world);
  return state;
}

/** An independent seaside visit, using the normal simulation and its own save slot. */
export function createBoardwalkVisit(world: WorldDefinition): GameState {
  // Regional saves retain their prerequisite settlements even while story
  // activity is suspended. These belong only to this independent visit slot.
  const state = createRetaliationChapter(world);
  Object.assign(state.retaliation!, { stage: 'done', lane: 'wide', gate: 'south', share: 'wages', handedBack: true });
  state.rewardLedger.push('m11_pay');
  state.highWater = { ...freshHighWater(), beat: 'done', answer: 'challenged' };
  state.city = createCityState(true);
  state.regional = { ...freshRegional(), beat: 'baird', copies: true, sale: 'shutter', saleStarted: true,
    denny: 'spared', tenants: 'public' };
  state.county.announced = true; state.county.visited = true; state.county.east = true;
  state.lottery.announced = true;
  state.protagonists.companionRetired = true;
  Object.assign(state.player, { x: 1806, z: 712, heading: Math.PI, vehicleId: null });
  const car = state.vehicles.find(vehicle => vehicle.id === 'starter');
  if (car) {
    Object.assign(car, { x: 1784, z: 712, heading: 0, driver: null, speed: 0, vx: 0, vz: 0 });
    Object.assign(car.previous, { x: car.x, z: car.z, heading: car.heading });
  }
  state.time = 2280; // Arrive at golden hour; the saved clock continues into evening.
  captureCheckpoint(state, world);
  return state;
}
