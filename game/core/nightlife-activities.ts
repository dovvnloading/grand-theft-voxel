import { onBoardwalk } from '../boardwalk';
import { nightlifeHoursLabel, severeNightlifeWeather, spotNightlife, type NightlifeSpotFrame } from '../nightlife-events';
import { clearFootSegment } from './foot-navigation';
import { nightlifeWeather } from './nightlife';
import { venueAccessReason, venueNightlifeEnabled } from './venues';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

type ParticipationKind = 'dance' | 'listen' | 'watch';
interface Stop extends Vec2 { spotId: string; kind: ParticipationKind | 'program'; target: Vec2 }
export interface NightlifeParticipation {
  spotId: string; kind: ParticipationKind; startedAt: number;
  origin: Vec2; health: number; source: GameState['street'];
}

// Standing points are on existing clear timber, away from the equipment enclosure,
// ride fences, benches and shop footprint. Taking part never teleports the player.
const stops: readonly Stop[] = [
  { spotId: 'strand-promenade', kind: 'program', x: 1812.1, z: 684.6, target: { x: 1813.92, z: 684.6 } },
  { spotId: 'strand-pavilion', kind: 'dance', x: 1816, z: 910, target: { x: 1822, z: 908 } },
  { spotId: 'strand-pier', kind: 'watch', x: 1884, z: 762, target: { x: 1907, z: 762 } },
];
const visits = new WeakMap<GameState, NightlifeParticipation>();
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

function available(s: GameState): boolean {
  return onBoardwalk(s.player) && venueNightlifeEnabled(s) && !venueAccessReason(s)
    && !s.player.swimming && !s.noScript?.active && !s.rampage?.active && !s.trafficLaw?.stop
    && !s.foot.cover && !s.foot.attackTimer && !s.foot.dodgeTimer && !s.foot.sneaking
    && s.arsenal.equipped === 'unarmed' && s.combat.equipped === 'unarmed'
    && !s.combat.statuses.some(status => status.targetKind === 'player' && status.kind === 'stun')
    && !severeNightlifeWeather(nightlifeWeather(s));
}

function participationKind(stop: Stop, spot: NightlifeSpotFrame): ParticipationKind {
  const event = spot.event;
  if (event && ['live', 'ending'].includes(event.phase)) {
    if (event.kind === 'cinema' || event.kind === 'fireworks') return 'watch';
    if (['interval', 'doors', 'last-orders', 'closing'].includes(event.stage)) return 'listen';
  }
  return stop.kind === 'dance' ? 'dance' : 'watch';
}

function nearby(s: GameState, world: WorldDefinition): { stop: Stop; spot: NightlifeSpotFrame } | undefined {
  if (!available(s)) return;
  for (const stop of stops) {
    if (distance(s.player, stop) > 2.8 || !clearFootSegment(s.player, stop, world, .3)) continue;
    const spot = spotNightlife(stop.spotId, s.time, nightlifeWeather(s));
    if (spot && (stop.kind === 'program' || spot.energy > .09)) return { stop, spot };
  }
}

/** A visit is transient: checkpoint replacement, movement and danger all end it. */
export function nightlifeParticipation(s: GameState): NightlifeParticipation | undefined {
  const visit = visits.get(s);
  if (!visit || visit.source !== s.street || s.time < visit.startedAt || s.player.health < visit.health
    || s.player.moving || distance(s.player, visit.origin) > .18 || !available(s)) return;
  const spot = spotNightlife(visit.spotId, s.time, nightlifeWeather(s));
  return spot && spot.energy > .09 ? visit : undefined;
}

export function stepNightlifeParticipation(s: GameState, input: GameInput): void {
  if (!visits.has(s)) return;
  const visit = nightlifeParticipation(s);
  if (!visit || Math.hypot(input.moveX, input.moveZ) > .05 || input.attack || input.dodge || input.sneak
    || input.deliberateAim || input.holdup || input.command || input.reload || input.weaponCycle
    || input.weaponSlot !== undefined || input.equip !== undefined) { visits.delete(s); return; }
  const stop = stops.find(item => item.spotId === visit.spotId)!;
  visit.kind = participationKind(stop, spotNightlife(visit.spotId, s.time, nightlifeWeather(s))!);
}

function bill(spot: NightlifeSpotFrame): string {
  const event = spot.event;
  if (event && ['live', 'ending'].includes(event.phase)) return `${event.title} · ${event.stageLabel}. ${event.description}`;
  if (event?.phase === 'upcoming') return `${event.title} later tonight · ${nightlifeHoursLabel(event.hours)}. ${spot.moment?.description ?? spot.description}`;
  return spot.moment?.description ?? spot.description;
}

export function boardwalkNightlifePrompt(s: GameState, world: WorldDefinition, vehicleAvailable = false): string | null {
  const visit = nightlifeParticipation(s);
  if (visit) return visit.kind === 'dance' ? 'Step out of the pavilion dance' : visit.kind === 'watch'
    ? visit.spotId === 'strand-pavilion' ? 'Leave the picture' : 'Step back from the lookout' : 'Leave the listening spot';
  if (vehicleAvailable) return null;
  const found = nearby(s, world);
  if (!found) return null;
  if (found.stop.kind === 'program') return 'Read tonight’s boardwalk program';
  const kind = participationKind(found.stop, found.spot);
  return kind === 'dance' ? 'Join the pavilion dance' : kind === 'listen' ? 'Listen at the pavilion'
    : found.spot.event?.kind === 'cinema' ? 'Watch Pictures on the Pier'
      : found.spot.event?.kind === 'fireworks' && found.spot.event.phase !== 'finished' ? 'Watch the sky above the bay' : 'Watch the lights across the water';
}

export function useBoardwalkNightlife(s: GameState, world: WorldDefinition,
  emit: (key: string, extra: Partial<GameEvent>) => void, vehicleAvailable = false): boolean {
  const visit = nightlifeParticipation(s);
  if (visit) {
    visits.delete(s); emit('nightlife_activity', { ref: visit.spotId, text: 'You step back into the evening.' }); return true;
  }
  if (vehicleAvailable) return false;
  const found = nearby(s, world);
  if (!found) return false;
  const { stop, spot } = found;
  if (stop.kind === 'program') {
    const pavilion = spotNightlife('strand-pavilion', s.time, nightlifeWeather(s))!;
    const pier = spotNightlife('strand-pier', s.time, nightlifeWeather(s))!;
    const scheduled = [pavilion, pier].filter(place => place.event && place.event.phase !== 'finished');
    const program = scheduled.length ? scheduled.map(place => `${place.name}: ${bill(place)}`).join(' ')
      : `A local evening: music at the pavilion, takeaway windows on the promenade, and the pier lights over the water. ${spot.moment?.description ?? ''}`;
    emit('nightlife_activity', { ref: spot.id, text: `${program} The full city bill is in Tonight in Vesper.` }); return true;
  }
  const kind = participationKind(stop, spot);
  visits.set(s, { spotId: spot.id, kind, startedAt: s.time, origin: { x: s.player.x, z: s.player.z },
    health: s.player.health, source: s.street });
  s.player.heading = Math.atan2(stop.target.x - s.player.x, s.player.z - stop.target.z);
  emit('nightlife_activity', { ref: spot.id, text: `${bill(spot)} Move or use again when you are ready to leave.` });
  return true;
}

export function nightlifeParticipationObjective(s: GameState): Objective | undefined {
  const visit = nightlifeParticipation(s);
  if (!visit) return;
  const spot = spotNightlife(visit.spotId, s.time, nightlifeWeather(s))!;
  return { title: spot.event && ['live', 'ending'].includes(spot.event.phase) ? spot.event.title : spot.name,
    detail: `${bill(spot)} Move or use again to leave.`, target: null, label: 'PALACE STRAND · AFTER HOURS', progress: 1 };
}
