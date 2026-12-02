import { sirenObjective } from '../siren-test';
import { courtesyObjective } from './mission05';
import { CAMPAIGN_CONTACTS, CAMPAIGN_LOCATIONS } from '../campaign-content';
import { M03_ENCOUNTER } from '../m03-content';
import type { CampaignState, GameState, Objective, Vec2, WorldDefinition } from './types';

export const CAMPAIGN_VEHICLE_IDS = ['m01-recovery', 'm02-freight', 'm04-bell'] as const;
export function createCampaign(): CampaignState {
  return { stage: 'm01_offer', m01Complete: false, m02Complete: false, carefulDelivery: true, m01StartHealth: 62,
    m02Choice: null, partnerRescued: false, pressureTriggered: false, distance: 0,
    testGate: -1, testTime: 0, testBest: 0, testSport: false,
    m03Complete: false, workerRecruited: false, workerSafe: false, yardProtected: false, m03Approach: null, courtesy: 'locked',
    breakwaterTrust: 0, workshopUnlocked: false, freightUnlocked: false, lastPayout: 0 };
}
export function currentCampaignVehicle(s: GameState) {
  const id = s.campaign.stage === 'm01_collect' || s.campaign.stage === 'm01_return' ? 'm01-recovery'
    : ['m02_collect', 'm02_drive', 'm02_choice', 'm02_assist', 'm02_deliver'].includes(s.campaign.stage) ? 'm02-freight' : null;
  return s.vehicles.find(car => car.id === id);
}
export function campaignDestination(s: GameState): Vec2 {
  return s.campaign.m02Choice === 'partner' ? CAMPAIGN_LOCATIONS.partnerDropoff : CAMPAIGN_LOCATIONS.cargoDropoff;
}
export function campaignObjective(s: GameState, world: WorldDefinition): Objective | null {
  if (!s.mission.completed) return null;
  // Marr's seizure and chase outrank a repo ticket that was already running.
  if (s.campaign.courtesy === 'seized' || s.campaign.courtesy === 'escape') return courtesyObjective(s);
  if (s.sideJob.active) return null;
  const c = s.campaign, car = currentCampaignVehicle(s);
  if (car && car.health <= 0) return { title: 'Contract vehicle disabled', detail: 'Returning to the last safe job checkpoint. Payments and evidence are safe.', target: null, label: 'CONTRACT RECOVERY', progress: .5 };
  if (car && c.stage !== 'm01_collect' && c.stage !== 'm02_collect' && s.player.vehicleId !== car.id) return {
    title: c.stage.startsWith('m01') ? 'Retrieve Tess’s recovery car' : 'Retrieve the freight van',
    detail: 'Your contract vehicle is still marked. Return to it to continue the job.', target: { x: car.x, z: car.z }, label: car.name, progress: .4,
  };
  switch (c.stage) {
    case 'm01_offer': return { title: 'Meet Tess at Bell Auto', detail: 'Tess Bell has a paying recovery job. Park and speak to her on foot.', target: CAMPAIGN_CONTACTS.tess, label: 'TESS · BELL AUTO', progress: 0 };
    case 'm01_collect': return { title: 'Recover the damaged car', detail: 'Find Tess’s stranded customer car at the docks. Enter it to begin the return trip.', target: car ?? CAMPAIGN_LOCATIONS.dockPickup, label: 'CUSTOMER RECOVERY', progress: .2 };
    case 'm01_return': return { title: 'Bring the customer car home', detail: c.carefulDelivery ? 'Return to Rook & Venn. Avoid further damage for an $80 bonus. Stop and press E.' : 'The condition bonus is gone; the $220 job payment is safe. Return to the yard and press E.', target: world.locations.yard, label: 'ROOK & VENN', progress: .6 };
    case 'm02_offer': return { title: 'Meet Vince at the freight yard', detail: 'Inez’s runner has a freight job. Meet Vince at the northern loading apron on foot.', target: CAMPAIGN_CONTACTS.vince, label: 'VINCE · FREIGHT YARD', progress: 0 };
    case 'm02_collect': return { title: 'Take the freight van', detail: 'Enter the marked Union Panel. The streets and waterfront both reach the receiving yard.', target: car ?? CAMPAIGN_LOCATIONS.freightPickup, label: 'BREAKWATER FREIGHT', progress: .2 };
    case 'm02_drive': return { title: 'Carry the harbor freight', detail: 'Drive to the east receiving yard. Take the fast streets or the wider waterfront route.', target: CAMPAIGN_LOCATIONS.cargoDropoff, label: 'FREIGHT RECEIVING', progress: .35 };
    case 'm02_choice': return { title: 'Lou needs a ride', detail: 'Stop at Lou’s van for the $300 Mercer run, or keep the full load for $420 at East Receiving. Vince will get Lou if you take the cargo. Press E at your stop.', target: CAMPAIGN_LOCATIONS.partner, label: 'A DRIVER OR THE BONUS', progress: .5 };
    case 'm02_assist': return { title: 'Get Lou off the roadside', detail: 'Stop the freight van beside Lou’s disabled vehicle and press E. The base payment remains yours.', target: CAMPAIGN_LOCATIONS.partner, label: 'LOU · STRANDED DRIVER', progress: .6 };
    case 'm02_deliver': return { title: c.partnerRescued ? 'Bring Lou and the freight in' : 'Deliver the bonus cargo', detail: c.partnerRescued ? 'Lou is aboard. Drive to Mercer’s receiving bay, stop and press E.' : 'Vince will collect Lou. Deliver the freight at the east receiving yard and press E.', target: campaignDestination(s), label: c.partnerRescued ? 'MERCER RECEIVING' : 'EAST RECEIVING', progress: .8 };
    case 'm03_offer': return { title: 'Meet Inez at Mercer', detail: 'Inez is waiting at Mercer. Park nearby, step out and meet her on foot.', target: M03_ENCOUNTER.contact, label: M03_ENCOUNTER.labels.contact, progress: 0 };
    case 'm03_reach_worker': {
      const worker = s.peds.find(actor => actor.id === 'm03-worker');
      return { title: 'Find Kian in the Crown yard', detail: s.player.vehicleId ? 'Drive east beyond the old quay. Park outside the service yard and go in on foot.' : 'Kian is in the worker shelter. Face the guards or sneak through the south service gate. Speak to him up close.', target: s.player.vehicleId ? M03_ENCOUNTER.entry : worker ?? M03_ENCOUNTER.worker, label: s.player.vehicleId ? M03_ENCOUNTER.labels.entry : M03_ENCOUNTER.labels.worker, progress: .2 };
    }
    case 'm03_escort': {
      const worker = s.peds.find(actor => actor.id === 'm03-worker');
      const separated = worker && Math.hypot(worker.x - s.player.x, worker.z - s.player.z) > 12;
      return { title: separated ? 'Stay with Kian' : 'Get Kian through the gate', detail: worker?.mode === 'waiting' ? 'Kian is waiting where you left him. Return and call him to follow.' : 'He follows your route. Keep him clear of guards; leave by the south gate or the front entrance.', target: separated ? worker : c.m03Approach === 'confront' ? M03_ENCOUNTER.entry : M03_ENCOUNTER.quietExit, label: separated ? 'KIAN · COMPANION' : 'LEAVE THE CROWN YARD', progress: .5 };
    }
    case 'm03_return': {
      const worker = s.peds.find(actor => actor.id === 'm03-worker');
      const separated = worker && worker.mode !== 'riding' && Math.hypot(worker.x - s.player.x, worker.z - s.player.z) > 18;
      return { title: separated ? 'Bring Kian with you' : 'Bring Kian to Mercer', detail: separated ? 'Your passenger is still outside. Stop close by so he can reach the car, or return on foot.' : s.player.vehicleId ? 'Wait for Kian to board before driving away. At Mercer, park and step out with him to meet Inez.' : 'Kian must reach Mercer with you. Walk together or board a nearby stopped car, then speak to Inez.', target: separated ? worker : s.player.vehicleId ? M03_ENCOUNTER.delivery : M03_ENCOUNTER.contact, label: separated ? 'KIAN · COMPANION' : M03_ENCOUNTER.labels.delivery, progress: .8 };
    }
    case 'complete': return sirenObjective(s) ?? courtesyObjective(s);
  }
}
