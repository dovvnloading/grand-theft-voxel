import cast from './pedestrian-dialogue.json';
import opportunities from './sidewalk-dialogue.json';
import { streetActivity, type CrowdPedestrian } from './core/crowd';
import type { CityAudioFrame } from './city-audio';

const extra = new Map(opportunities.map(row => [row.key, row]));
export const sidewalkCast = new Map(cast.map(row => {
  const script = extra.get(row.key);
  return [row.pedestrian, {
    ambient: { file: row.key, text: row.text },
    extra: script && { file: 'sidewalk/' + row.key, text: script.text, when: script.when },
  }];
}));

export interface SidewalkListening {
  fog: number;
  gait?: 'sprint' | 'sneak';
  musicAudible: boolean;
  canSee: (ped: CrowdPedestrian) => boolean;
  canHear: (ped: CrowdPedestrian) => boolean;
  caption: (text?: string) => void;
}

/** Higher scores reserve brief player-driven opportunities ahead of everyday conversation. */
export function opportunityPriority(when: string, ped: CrowdPedestrian, frame: CityAudioFrame, horn: boolean): number {
  const street = frame.sidewalk;
  if (!street) return 0;
  const distance = Math.hypot(ped.x - frame.listener.x, ped.z - frame.listener.z);
  switch (when) {
    case 'horn': return frame.inVehicle && horn && distance < 15 ? 4 : 0;
    case 'sprint': case 'sneak':
      return !frame.inVehicle && street.gait === when && distance < 8 && street.canSee(ped) ? 3 : 0;
    case 'wreck':
      return frame.inVehicle && frame.vehicleHealth < 42 && Math.abs(frame.speed) < 5 && distance < 12 && street.canSee(ped) ? 3 : 0;
    case 'radio':
      return frame.inVehicle && street.musicAudible && Math.abs(frame.speed) < 2 && distance < 9 ? 3 : 0;
    case 'rain': return frame.rain > .46 ? 2 : 0;
    case 'snow': return (frame.snowCover ?? 0) > .35 ? 2 : 0;
    case 'fog': return street.fog > .6 ? 2 : 0;
    case 'busker':
      return frame.musician && Math.hypot(ped.x - frame.musician.x, ped.z - frame.musician.z) < 12 ? 2 : 0;
    case 'company': {
      const friend = ped.friend && frame.crowd?.find(other => other.id === ped.friend);
      return friend && (friend.mode === 'walk' || friend.mode === 'idle') && Math.hypot(friend.x - ped.x, friend.z - ped.z) < 5 ? 2 : 0;
    }
    default: {
      const activity = streetActivity(ped);
      if (when === 'break') return activity === 'talk' ? 1.5 : 0;
      if (when === 'counter') return activity === 'pay' ? 1.5 : 0;
      return activity === when ? 1.5 : 0;
    }
  }
}

export interface StreetTake { file: string; text: string; when?: string }
export interface StreetChoice { ped: CrowdPedestrian; take: StreetTake }

/** Weighted reservoir sampling chooses a nearby speaker without sorting the whole crowd. */
export function chooseStreetLine(frame: CityAudioFrame, horn: boolean, ready: (ped: CrowdPedestrian, take: StreetTake) => boolean, random = Math.random): StreetChoice | undefined {
  let choice: StreetChoice | undefined, priority = 0, totalWeight = 0;
  for (const ped of frame.crowd ?? []) {
    const dx = ped.x - frame.listener.x, dz = ped.z - frame.listener.z;
    if (Math.abs(dx) >= 18 || Math.abs(dz) >= 18 || ped.encounter?.until || (ped.mode !== 'walk' && ped.mode !== 'idle')) continue;
    if (ped.alarm || ped.activity?.kind === 'attend' || ped.streetPose === 'surrender' || ped.streetPose === 'guard') continue;
    const script = sidewalkCast.get(ped.id);
    const distance = Math.hypot(dx, dz);
    if (!script || distance >= 18 || (frame.sidewalk && !frame.sidewalk.canHear(ped))) continue;
    const score = script.extra && ready(ped, script.extra) ? opportunityPriority(script.extra.when, ped, frame, horn) : 0;
    const take = score ? script.extra! : script.ambient;
    const rank = score || 1;
    if (rank < priority || !ready(ped, take)) continue;
    if (rank > priority) { priority = rank; totalWeight = 0; }
    const weight = (1 - distance / 20) ** 2;
    totalWeight += weight;
    if (random() * totalWeight < weight) choice = { ped, take };
  }
  return choice;
}
