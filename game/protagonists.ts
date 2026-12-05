import type { GameState, Vec2 } from './core/types';
import type { Protagonist, ProtagonistState } from './rare-types';
import { cityCanStart } from './core/city-life';
import { crimePlayerBusy } from './core/city-crime';
import { STORM_BEATS, STORM_TITLES, stormOwner,sharesStormCab,stormSeatReason } from './regions/act-vi';
import { END_BEATS, endTitle, isDecember } from './regions/finale';
import { fridayBusy, fridayRequired } from './friday-list';
import { mercerLaneOpen } from './core/mercer-lane';
import { relayOwner } from './people-like-us';
import { rateOnFootKian } from './retaliation-rate';
import { HEIST_BUSY_STAGES } from './heist-types';
import { railCheckpointPose } from './core/rail-transit';
import { hasCombatStatus } from './core/combat';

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
  if (s.noScript?.active) return 'The active incident keeps its own recovery checkpoint.';
  return travelReason(s);
}

/** Incident control can change without discarding a report or pursuit. Every
 * story/activity ownership gate remains authoritative for both protagonists. */
function travelReason(s: GameState, incidentHandoff = false): string | null {
  if (s.openFile?.operation && s.openFile.operation.phase !== 'marked') return 'Finish or leave the evidence transfer before switching characters.';
  if (s.rivals?.operation && s.rivals.operation.phase !== 'marked') return 'Finish or abandon the crew operation before switching characters.';
  if (s.trafficLaw?.stop) return 'Resolve the traffic stop before saving travel or switching characters.';
  if (s.rampage?.active) return 'Finish or abandon the Rampage before switching characters.';
  if (s.rail?.ride) return 'Leave the train at a station before switching characters.';
  if (s.classifiedVisit?.drive) return 'Take the car back to the seller before switching characters.';
  if (s.player.swimming) return 'Board a vessel or climb a dock ladder before saving travel or switching characters.';
  if (s.industrial?.active) return 'Finish or leave the industrial assignment before switching characters.';
  if (s.lottery?.vacation.trip) return 'Return from Saltwind Cay before switching characters.';
  if(s.regional?.pendingStatement)return s.regional.pendingStatement==='depot'?'Hear Denny out at the depot.':'Baird is still on the recorder.';
  if (s.disturbance.call && !incidentHandoff) return 'Wait for the witness report to resolve before switching.';
  const relay=relayOwner(s.story);
  if(relay||fridayBusy(s)||mercerLaneOpen(s)){
    if(!mercerLaneOpen(s)&&s.protagonists.active===(relay??'kian'))return relay?(s.story.stage.startsWith('m06_')?'Finish this part of Mercer’s order before handing over.':'Finish this part of Cover Charge before handing over.'):'Finish this freight shift before switching.';
    if(s.recoveryTimer>0||s.wanted.phase!=='clear')return 'Finish the search or recovery before handing over.';
    if(s.safehouse.inside)return 'Step outside for the handoff.';
    const car=s.vehicles.find(v=>v.id===s.player.vehicleId);
    return car&&Math.abs(car.speed)>1?'Park before handing over.':null;
  }
  if(!s.city.freeRoam&&(!s.campaign.m03Complete||fridayRequired(s)))return s.campaign.m03Complete?'Answer Roz at Mercer’s and finish Friday List to switch freely.':'Meet Kian in Everybody Eats first.';
  const finale=s.regional?.finale;
  if(finale){
    if(s.protagonists.active===END_BEATS[finale.beat].owner){
      return isDecember(finale)?'Mara is the playable lead in this epilogue.':'Finish this part of '+endTitle(finale)+' before switching.';
    }
    return s.recoveryTimer>0?'Wait for recovery.':s.wanted.phase!=='clear'?'Lose the search before switching.':null;
  }
  const storm=s.regional?.storm;
  if(storm){
    if(sharesStormCab(storm))return stormSeatReason(s);
    const wanted=stormOwner(storm);
    if(s.protagonists.active===wanted)return 'Finish this part of '+STORM_TITLES[STORM_BEATS[storm.beat].mission]+' before switching.';
  }
  if(s.regional?.memorial?.active)return 'Finish the memorial visit before switching.';
  if(s.regional?.cargo)return s.regional.cargo==='Exhibition cases'?'Deliver the exhibition cases before switching.':'Drop off your passengers before switching.';
  if(s.highWater&&s.highWater.beat!=='done')return 'Finish this chapter handoff before switching.';
  if (s.racing?.active) return 'Finish or leave the street race before switching characters.';
  if (s.rare?.active) return 'Finish or leave this activity before switching characters.';
  if (crimePlayerBusy(s)) return 'Resolve the street incident before switching characters.';
  if (s.heist && HEIST_BUSY_STAGES.includes(s.heist.stage)) return 'Not now. Mara and Kian are both in this until the money is home.';
  if (s.slack?.phase === 'run' && !s.slack.resting) return 'Not now. Nettie’s job is open and Mara is the one on the wire.';
  if (s.armored?.bags.length) return 'Get the Crown bags to Augie before switching characters.';
  if (s.yard || s.night.active || s.city.active || s.sideJob.active || !cityCanStart(s))
    return 'Finish the current activity before switching characters.';
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear' && !incidentHandoff) return 'Lose the pursuit before switching characters.';
  if (s.safehouse.inside || s.venue) return 'Step outside before switching characters.';
  return null;
}

export function protagonistSwitchReason(s: GameState): string | null {
  const incident = s.noScript?.active;
  if (incident) {
    if (s.yard || rateOnFootKian(s) || relayOwner(s.story) || fridayBusy(s) || mercerLaneOpen(s) ||
      s.regional?.storm || s.regional?.finale || s.armored?.run && s.armored.run.phase !== 'route')
      return 'The current assignment owns the character handoff.';
    const reason = travelReason(s, true);
    if (reason) return reason;
    if (incident.hostage) return 'Release the hostage before switching characters.';
    if (incident.surrenderSeconds > 0) return 'Finish surrendering before switching characters.';
    if (s.noScript?.playerAction && s.time - s.noScript.playerAction.since < .55)
      return 'Finish the current interaction before switching characters.';
    if (s.combat.projectiles.length || s.arsenal.flights.length)
      return 'Let the current projectile resolve before switching characters.';
    const partner = s.partner;
    const actor = partner?.lead ? s.peds.find(person => person.id === `partner-${partner.lead}`) : undefined;
    if (!partner || partner.phase !== 'together' || partner.leader !== s.protagonists.active || !partner.lead || !actor)
      return 'Head out together before switching during an incident.';
    if (!incident.participants.includes(partner.lead)) return 'Your partner is not participating in this incident.';
    if (s.player.vehicleId || actor.vehicleId || s.player.swimming)
      return 'Both characters must be on foot before switching during an incident.';
    if (actor.health <= 0) return 'Help your partner up before switching.';
    if (s.foot.dodgeTimer > 0 || actor.stunTimer > 0 || actor.reaction ||
      hasCombatStatus(s, 'player', 'stun') || hasCombatStatus(s, actor.id, 'stun') ||
      hasCombatStatus(s, 'player', 'burn') || hasCombatStatus(s, actor.id, 'burn'))
      return 'Finish the current reaction before switching characters.';
    return null;
  }
  // Burn and stun belong to the lead who took them (#67). The handoff waits until they wear off,
  // so the incoming lead never inherits them and a waiting lead never carries a running status.
  if (hasCombatStatus(s, 'player', 'stun') || hasCombatStatus(s, 'player', 'burn'))
    return 'Let the burn or stun wear off before switching characters.';
  const vessel = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (vessel?.marine && !vessel.marine.moored) return 'Moor the vessel and step ashore before switching characters.';
  const flight = s.vehicles.find(car => car.id === s.player.vehicleId)?.flight;
  if (flight && (!flight.grounded || flight.altitude > .15)) return 'Land the helicopter on clear ground before switching characters.';
  return checkpointTravelReason(s);
}

/** Puts a waiting lead on foot beside their car's door, unhurt: they got out before it burned or
 * as it was lost. `clear` picks the first side with a walkable path; otherwise they stand at the car. */
export function evacuateLead(pose: { x: number; z: number; heading: number; vehicleId: string | null }, car: { x: number; z: number; heading: number },
  clear: (at: { x: number; z: number }) => boolean = () => true): void {
  const sides = [1, -1].map(side => ({ x: car.x + Math.cos(car.heading) * 2.2 * side, z: car.z - Math.sin(car.heading) * 2.2 * side }));
  const spot = sides.find(clear) ?? { x: car.x, z: car.z };
  Object.assign(pose, { x: spot.x, z: spot.z, heading: car.heading, vehicleId: null });
}
export function rememberProtagonist(s: GameState): void {
  if (!s.protagonists || s.player.swimming) return;
  const station = railCheckpointPose(s);
  if (station) {
    s.protagonists.poses[s.protagonists.active] = { ...station, health: s.player.health };
    return;
  }
  if (!s.yard && !rateOnFootKian(s)) {
    const car = s.vehicles.find(v => v.id === s.player.vehicleId);
    s.protagonists.poses[s.protagonists.active] = { x: car?.x ?? s.player.x, z: car?.z ?? s.player.z,
      heading: car?.heading ?? s.player.heading, health: s.player.health, vehicleId: car && car.health > 0 ? car.id : null };
  }
  for (const pose of Object.values(s.protagonists.poses)) {
    // A lost or wrecked car leaves its waiting lead beside it, not inside the wreck.
    if (pose.vehicleId && !s.vehicles.some(v => v.id === pose.vehicleId && v.health > 0)) evacuateLead(pose, pose);
  }
}
