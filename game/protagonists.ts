import type { GameState, Vec2 } from './core/types';
import type { Protagonist, ProtagonistState } from './rare-types';
import { cityCanStart } from './core/city-life';
import { crimePlayerBusy } from './core/city-crime';
import { rateOnFootKian } from './retaliation-rate';

export function freshProtagonists(at: Vec2, heading = 0, vehicleId: string | null = null): ProtagonistState {
  return { active: 'mara', switchedAt: 0, poses: {
    mara: { ...at, heading, health: 100, vehicleId },
    kian: { x: at.x + 6, z: at.z + 3, heading: Math.PI, health: 100, vehicleId: null },
  } };
}

/** Mission handoffs override presentation only for their explicitly controlled segment. */
export function activeProtagonist(s: GameState): Protagonist {
  return s.yard ? s.yard.lead : rateOnFootKian(s) ? 'kian' : s.protagonists?.active ?? 'mara';
}

/** Ordinary travel may refresh its checkpoint only outside active encounters.
 * Flight is valid saved transport; it does not permit handing control to another lead. */
export function checkpointTravelReason(s: GameState): string | null {
  if (s.player.swimming) return 'Board a vessel or climb a dock ladder before saving travel or switching characters.';
  if (s.industrial?.active) return 'Finish or leave the industrial assignment before switching characters.';
  if (s.lottery?.vacation.trip) return 'Return from Saltwind Cay before switching characters.';
  if (s.racing?.active) return 'Finish or leave the street race before switching characters.';
  if (s.rare?.active) return 'Finish or leave this activity before switching characters.';
  if (crimePlayerBusy(s)) return 'Resolve the street incident before switching characters.';
  if (s.yard || s.night.active || s.city.active || s.sideJob.active || !cityCanStart(s))
    return 'Finish the current activity before switching characters.';
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before switching characters.';
  if (s.safehouse.inside || s.venue) return 'Step outside before switching characters.';
  return null;
}

export function protagonistSwitchReason(s: GameState): string | null {
  const vessel = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (vessel?.marine && !vessel.marine.moored) return 'Moor the vessel and step ashore before switching characters.';
  const flight = s.vehicles.find(car => car.id === s.player.vehicleId)?.flight;
  if (flight && (!flight.grounded || flight.altitude > .15)) return 'Land the helicopter on clear ground before switching characters.';
  return checkpointTravelReason(s);
}

export function rememberProtagonist(s: GameState): void {
  if (!s.protagonists || s.yard || rateOnFootKian(s) || s.player.swimming) return;
  const car = s.vehicles.find(v => v.id === s.player.vehicleId);
  s.protagonists.poses[s.protagonists.active] = { x: car?.x ?? s.player.x, z: car?.z ?? s.player.z,
    heading: car?.heading ?? s.player.heading, health: s.player.health, vehicleId: car && car.health > 0 ? car.id : null };
  for (const pose of Object.values(s.protagonists.poses)) {
    if (pose.vehicleId && !s.vehicles.some(v => v.id === pose.vehicleId && v.health > 0)) pose.vehicleId = null;
  }
}
