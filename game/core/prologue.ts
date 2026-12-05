import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { clearFootSegment } from './foot-navigation';
import { repairVehicleDamage } from './vehicle-damage';
import type { GameEvent, GameState, MissionStage, Objective, Vec2, VehicleState, WorldDefinition } from './types';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const within = (s: GameState, point: Vec2, w: WorldDefinition, range = 3.1) =>
  !s.player.vehicleId && distance(s.player, point) <= range && clearFootSegment(s.player, point, w, .14);
export const awaitingTicket = (stage: MissionStage) => stage === 'offer' || stage === 'delivery' || stage === 'ticket';
export const canRecoverBag = (stage: MissionStage) => stage === 'collect' || stage === 'escape' || stage === 'return';

/** The satchel falls outside the car, on whichever side the player can actually reach. */
export function satchelDrop(car: VehicleState, w: WorldDefinition): Vec2 {
  const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
  for (const [side, back] of [[1.75, 1], [-1.75, 1], [0, 3.05], [0, -3.05]]) {
    const p = { x: car.x + side * cos - back * sin, z: car.z + side * sin + back * cos };
    if (clearFootSegment(car, p, w, .12) && clearFootSegment(p, p, w, .65)) return p;
  }
  return { x: car.x, z: car.z };
}
function parkedAster(s: GameState, w: WorldDefinition): boolean {
  const car = s.vehicles.find(v => v.id === 'starter');
  return !!car && car.health > 0 && car.speed < 1 && distance(car, w.locations.yard) < 10 &&
    (s.player.vehicleId === car.id || within(s, car, w, 6));
}
type Action = 'answer' | 'park' | 'ticket' | 'bag' | 'unload' | 'open' | 'blocked';
export function prologueInteraction(s: GameState, w: WorldDefinition): { action: Action; prompt: string } | undefined {
  if (s.city.freeRoam || s.city.active || s.businesses?.active || s.night.active || s.mission.completed || s.recoveryTimer > 0 || s.player.health <= 0) return;
  const stage = s.mission.stage;
  if (stage === 'offer' && within(s, HARBOR_PHONE, w)) return s.wanted.phase === 'clear'
    ? { action: 'answer', prompt: 'Answer the harbor phone' } : { action: 'blocked', prompt: 'Lose the tail before answering' };
  if (stage === 'delivery' && parkedAster(s, w)) return { action: 'park', prompt: 'Finish the delivery' };
  if (stage === 'ticket' && within(s, DENNY_DESK, w)) return { action: 'ticket', prompt: 'Take the repo ticket from Denny' };
  const crown = s.vehicles.find(v => v.id === 'crown');
  if (canRecoverBag(stage) && crown && crown.health <= 0 && !s.mission.satchelRecovered && within(s, satchelDrop(crown, w), w, 3.2))
    return { action: 'bag', prompt: 'Recover the satchel' };
  if (stage === 'return') {
    const car = s.vehicles.find(v => v.id === s.player.vehicleId);
    const delivered = crown && crown.health > 0 && crown.speed < 1 && distance(crown, w.locations.yard) < 10 &&
      (car === crown || within(s, crown, w, 5));
    if ((delivered || s.mission.satchelRecovered && distance(s.player, w.locations.yard) < 10 && (!car || car.speed < 1))) {
      if (s.wanted.phase !== 'clear') return { action: 'blocked', prompt: 'Lose the tail before handover' };
      return { action: 'unload', prompt: 'Bring the satchel inside' };
    }
    if (s.mission.satchelRecovered && within(s, DENNY_DESK, w) && s.wanted.phase === 'clear')
      return { action: 'unload', prompt: 'Give the satchel to Denny' };
  }
  if (stage === 'debrief' && within(s, DENNY_DESK, w)) return { action: 'open', prompt: 'Open Lark’s satchel with Denny' };
}
interface Hooks {
  checkpoint(): void;
  reward(id: string, amount: number): void;
  pursuit(): void;
  finish(): void;
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
}
export function interactPrologue(s: GameState, w: WorldDefinition, h: Hooks): boolean {
  const interaction = prologueInteraction(s, w);
  if (!interaction) return false;
  const m = s.mission;
  const next = (stage: MissionStage, key: string) => {
    m.stage = stage; m.stageTime = 0; h.checkpoint(); h.emit('mission', key);
  };
  switch (interaction.action) {
    case 'answer': {
      const aster = s.vehicles.find(v => v.id === 'starter');
      if (aster && aster.health <= 0) {
        Object.assign(aster, w.locations.starter, { health: 100, heading: 0, speed: 0, vx: 0, vz: 0, driver: null });
        repairVehicleDamage(aster);
        aster.previous = { ...w.locations.starter, heading: 0 };
      }
      m.elapsed = 0; next('delivery', 'p00_accepted'); break;
    }
    case 'park': {
      const aster = s.vehicles.find(v => v.id === 'starter')!;
      aster.vx = aster.vz = aster.speed = 0;
      h.reward('delivery_pay', 80); m.deliveryRewarded = true;
      next('ticket', 'delivery_completed'); break;
    }
    case 'ticket': next('collect', 'p00_ticket_taken'); break;
    case 'bag':
      m.satchelRecovered = m.evidence = true;
      if (m.stage === 'collect') { m.stage = 'escape'; m.stageTime = 0; h.pursuit(); }
      h.checkpoint(); h.emit('mission', 'evidence_recovered', { text: 'Satchel recovered. Bring it back to Denny when the streets are clear.' }); break;
    case 'unload': m.satchelRecovered = m.evidence = true; next('debrief', 'p00_bag_delivered'); break;
    case 'open':
      h.reward('p00_pay', 450); m.completed = m.rewarded = true; s.stats.completedJobs++;
      h.finish(); next('complete', 'p00_completed'); break;
    case 'blocked': h.emit('vehicle', 'handover_blocked', { text: interaction.prompt }); break;
  }
  return true;
}
export function prologueObjective(s: GameState, w: WorldDefinition): Objective | undefined {
  const stage = s.mission.stage, car = s.vehicles.find(v => v.id === 'crown');
  if (stage === 'offer') return { title: 'The harbor phone is ringing', detail: 'Across the pull-off, the light above the payphone keeps flashing. Answer it on foot.', target: HARBOR_PHONE, label: 'HARBOR MASTER · PAYPHONE', progress: 0 };
  if (stage === 'delivery') {
    const starter = s.vehicles.find(v => v.id === 'starter');
    if (!starter || starter.health <= 0) return { title: 'The Aster is disabled', detail: 'Denny needs the delivery car. Returning to the last checkpoint.', target: null, label: 'DELIVERY LOST', progress: .12 };
    if (s.player.vehicleId !== 'starter' && !parkedAster(s, w)) return { title: 'Pick up the Aster', detail: 'The yellow hatch is Denny’s delivery. Get in and bring it to the west gate.', target: { x: starter.x, z: starter.z }, label: 'ASTER HATCH', progress: .1 };
    return { title: 'One last delivery', detail: 'Bring the Aster through the west gate at Rook & Venn. Stop in the bay and press E.', target: w.locations.yard, label: 'ROOK & VENN · WEST GATE', progress: .16 };
  }
  if (stage === 'ticket') return { title: 'See Denny at the desk', detail: 'Step out. Denny has the next repo ticket on the workbench beside the garage.', target: DENNY_DESK, label: 'DENNY · DISPATCH DESK', progress: .26 };
  if (canRecoverBag(stage) && car && car.health <= 0 && !s.mission.satchelRecovered) return { title: 'Recover the satchel', detail: 'A leather bag fell beside the wreck. Pick it up on foot and find another ride.', target: satchelDrop(car, w), label: 'LARK’S SATCHEL', progress: .55 };
  if (stage === 'collect') {
    const target = car ?? w.locations.target;
    return { title: 'Collect the Crown Regent', detail: distance(target, w.locations.target) < 15 ? 'Drive to the Grand Palace loading court in Blackglass. Take the pale fleet sedan.' : 'The Crown fleet sedan is marked on your ticket. Get out beside it and take the wheel.', target: { x: target.x, z: target.z }, label: 'CROWN FLEET SEDAN', progress: .4 };
  }
  if (stage === 'escape') return { title: s.wanted.phase === 'search' || s.wanted.phase === 'cooldown' ? 'Stay out of sight' : 'Lose the tail', detail: 'The ticket was cancelled. Get clear before bringing the car back to Denny.', target: null, label: 'CANCELED TICKET', progress: .58 };
  if (stage === 'return') {
    if (!s.mission.satchelRecovered && s.player.vehicleId !== 'crown' && car && !prologueInteraction(s, w)) return { title: 'Retrieve the Crown', detail: 'Your satchel is still in the sedan. Return to it and drive it back to the yard.', target: { x: car.x, z: car.z }, label: 'CROWN FLEET SEDAN', progress: .74 };
    return { title: 'Bring it home', detail: s.mission.satchelRecovered ? 'Bring the salvaged bag back to Denny at Rook & Venn.' : 'Park the Crown in the yard and bring the bag inside.', target: w.locations.yard, label: 'ROOK & VENN', progress: .78 };
  }
  if (stage === 'debrief') return { title: 'Open the satchel with Denny', detail: 'The bag is under the work light. Approach the bench on foot to open it.', target: DENNY_DESK, label: 'DENNY · GARAGE WORKBENCH', progress: .93 };
}
