import { CAMPAIGN_LOCATIONS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import { createCampaign } from './campaign';
import { createGame, resetCheckpoint, captureCheckpoint } from './simulation';
import { createCityState } from './city-life';
import { CITY_CONTRACTS } from '../city-activities';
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
  const snapshot = (id: string, kind: VehicleSnapshot['kind'], x: number, z: number, health: number, color: number): VehicleSnapshot =>
    ({ id, kind, x, z, heading: Math.PI / 2, health, color });
  const contact = M03_ENCOUNTER.contact;
  state.checkpoint = {
    mission: { ...state.mission, stage: 'complete', completed: true, deliveryRewarded: true,
      rewarded: true, evidence: true, satchelRecovered: true, failures: 0 },
    // Starting cash plus the ordinary delivery, P00, careful M01 and partner M02.
    cash: 250 + 80 + 450 + 220 + 80 + 300, health: 100,
    vehicle: snapshot('starter', 'compact', contact.x - 10, contact.z + 1, 100, 0xd6a348),
    targetVehicle: snapshot('crown', 'sedan', world.locations.yard.x - 17, world.locations.yard.z, 100, 0xd7d4c3),
    campaign, campaignVehicles: [
      snapshot('m01-recovery', 'compact', world.locations.yard.x, world.locations.yard.z, 62, 0xcfb369),
      snapshot('m02-freight', 'van', CAMPAIGN_LOCATIONS.partnerDropoff.x + 10, CAMPAIGN_LOCATIONS.partnerDropoff.z, 100, 0x557b78),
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

/** Independent open-city shift. Campaign milestones stay unearned. */
export function createCityExplorationState(world: WorldDefinition): GameState {
  const state = createGame(world);
  state.city = createCityState(true);
  state.city.trackedContractId = CITY_CONTRACTS[0].id;
  state.events = []; state.eventSerial = 0;
  captureCheckpoint(state, world);
  return state;
}
