import type { GameEvent, GameState } from './core/types';

const scripts = {
  rusty: {
    mugging: 'That was my whole week. Thank you.',
    carjacking: 'Keys and all. Owe you one.',
    favor: 'You looked out for me. My turn.',
  },
  meaghan: {
    mugging: 'Rent was due tomorrow. Thank you.',
    carjacking: 'My keys. Oh, thank God.',
    favor: 'Hey. Remember me? I got you.',
  },
};

export interface NeighborLine { file: string; text: string }

export function neighborPerformance(state: GameState, event: GameEvent) {
  if (!event.ref || (event.key !== 'neighbor_rescued' && event.key !== 'neighbor_repaid')) return;
  const memory = state.street.history.people[event.ref];
  if (!memory?.rescue) return;
  const ped = state.crowd.find(person => person.id === event.ref);
  if (!ped || ped.health <= 0 || Math.hypot(ped.x - state.player.x, ped.z - state.player.z) > 22) return;
  // The same resident keeps their register on every visit, whichever property they lost.
  let identity = ped.generation;
  for (const letter of ped.id) identity = (Math.imul(31, identity) + letter.charCodeAt(0)) >>> 0;
  const actor = identity % 2 ? 'rusty' : 'meaghan';
  const cue = event.key === 'neighbor_repaid' ? 'favor' : memory.rescue;
  return { ped, line: { file: 'neighbors/' + actor + '-' + cue, text: scripts[actor][cue] } };
}
