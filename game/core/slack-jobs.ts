import { ARCHIVE_TERMINAL, CONDUIT_MAP, OUTFALL_MAP, SLACK, type SlackPlace } from '../slack';
import type { CrawlerBench, FireBench, TerminalBench } from '../slack-types';
import { worldClock } from '../world-clock';
import { ROPE, crawlerBench, crawlerRope, fireBench, gantryBench, pickBench, terminalBench, testerBench } from './slack-bench';
import { P, ask, beside, car, cast, dismiss, distance, down, driving, find, finish, go, has, here, hostiles, jobCar, loud, mark, meter,
  near, note, onFoot, open, playerCar, prop, retry, rouse, say, sayOnce, sound, standing, unprop, walk, watched, bleed,
  type Beat, type Ctx } from './slack-kit';
import type { Vec2 } from './types';

/* The ten jobs (docs/54 §6). A job is a list of beats; the first is where it starts and every
 * beat marked `save` is a quiet point it can resume from. */

const slow = (c: Ctx) => { const ride = playerCar(c.s); return !ride || Math.abs(ride.speed) < 2; };
const calm = (c: Ctx) => c.s.wanted.phase === 'clear';
const take = (n: number) => SLACK.jobs[n - 1].take;
const SEAT = 'Two contacts. Press USE as the needle crosses the gap. Keep your hands still between them.';

/** The walk home that ends most jobs. */
function split(n: number, scene: (c: Ctx) => string, amount: (c: Ctx) => number = () => take(n), place: SlackPlace = 'home'): Beat {
  return { id: 'split', title: place === 'home' ? 'Go home' : 'Meet Nettie', detail: place === 'home'
    ? 'The step outside Flat 4. Walk up like you live there, because you do.' : 'Not Flat 4. Her door, at Sutter Court.',
  label: place === 'home' ? 'FLAT 4' : 'SUTTER COURT', at: c => P(c, place), radius: 3.4,
  prompt: c => calm(c) ? place === 'home' ? 'Settle up on the step' : 'Knock' : 'Lose the police first',
  use(c) { if (calm(c)) finish(c, amount(c), scene(c)); } };
}
/** The crew goes to ground. The player is free until the hour named. */
function lieLow(id: string, seconds: number, next: string, why: string, scene?: string): Beat {
  return { id, save: true, free: true, title: 'Lie low', label: 'LIE LOW', at: () => null,
    detail: c => `${why} Stay clear of the police until ${worldClock(c.j.readyAt).label}. Nettie will page.`,
    enter(c) { if (!(c.j.readyAt > c.s.time)) c.j.readyAt = c.s.time + seconds; },
    step(c) {
      if (c.s.time < c.j.readyAt || !calm(c) || c.s.venue || c.s.safehouse.inside) return;
      if (scene) say(c, scene);
      sound(c, 'page'); go(c, next);
    } };
}
function crew(c: Ctx, at: Vec2, names: readonly string[]): void {
  names.forEach((name, i) => cast(c, 'npc', name, beside(c, at, i % 2 ? 1.8 + i * .5 : -1.8 - i * .5, i < 2 ? 1.4 : -1.6), at));
}
const trunk = (c: Ctx): Vec2 => { const ride = jobCar(c, 'dale'); return ride ? { x: ride.x - Math.sin(ride.heading) * 2.6, z: ride.z + Math.cos(ride.heading) * 2.6 } : P(c, 'daleCar'); };

// 1 · The Count
const DOORS = ['door1', 'door2', 'door3'] as const;
const J1: Beat[] = [
  { id: 'stake', save: true, title: 'Find somewhere to watch from', label: 'CANAL STREET MARKET', at: c => P(c, 'market'), radius: 36,
    detail: 'Canal Street Market. Stop a car within sight of the stalls, or stand across the road. Give him room.',
    step(c) { if (near(c, P(c, 'market'), 36) && slow(c)) go(c, 'clock'); } },
  { id: 'clock', title: 'Clock Dale Finch', label: 'DALE FINCH', at: c => find(c, 'npc', 'dale') ?? P(c, 'market'),
    detail: c => `Watch him through three doors and stay back. Doors clocked: ${c.j.vars.doors ?? 0} of 3.`,
    enter(c) {
      car(c, 'dale', 'marlow-four', P(c, 'daleCar'), Math.PI / 2, 'Dale’s Marlow Four', 0x6f6a5c);
      cast(c, 'npc', 'dale', P(c, 'door1')); sayOnce(c, 'sw1_stake');
    },
    step(c) {
      const dale = find(c, 'npc', 'dale'), v = c.j.vars; if (!dale) return;
      const gap = distance(here(c.s), dale), visible = gap < 50;
      v.crowd = Math.max(0, (v.crowd ?? 0) + (gap < 6 && onFoot(c) ? c.dt : -c.dt));
      if (v.crowd > 2.5) { go(c, 'loud'); return; }
      meter(c, visible ? 'STOPWATCH' : 'YOU HAVE LOST HIM', (v.doors ?? 0) / 3, visible ? 'paper' : 'red', `${Math.floor(c.j.beatTime)} s`);
      if ((v.dwell ?? 0) > 0) {
        v.dwell -= c.dt;
        if (v.dwell <= 0) { if (visible) { v.doors = (v.doors ?? 0) + 1; sound(c, 'tick'); } v.leg = (v.leg ?? 0) + 1; }
        return;
      }
      if ((v.leg ?? 0) >= 3) {
        if ((v.doors ?? 0) >= 3) { go(c, 'trunk'); return; }
        v.leg = 0; note(c, 'You lost him between doors. He is starting the block again.', 'STOPWATCH');
      }
      if (walk(c, dale, P(c, DOORS[v.leg ?? 0]))) v.dwell = 5;
    } },
  { id: 'trunk', title: 'Swap the bag', label: 'DALE’S TRUNK', at: trunk, radius: 2.8, prompt: 'Pop the trunk',
    detail: 'He is up at the fourth door. The week’s money is in his trunk. Pop it, swap it for the newspaper, walk away.',
    enter(c) { sayOnce(c, 'sw1_trunk'); c.j.vars.back = 36; },
    use(c) { open(c, pickBench('TRUNK LOCK · MARLOW FOUR', 'Three pins. Press USE as the needle crosses the gap.', 3, .9, .2)); },
    bench(c, r) {
      if (r === 'win') { const left = c.j.vars.back ?? 0; sound(c, 'trunk'); go(c, 'walk'); c.j.vars.back = left; }
      else if (r === 'fail') go(c, 'loud');
    },
    step(c) {
      const dale = find(c, 'npc', 'dale'), v = c.j.vars; if (!dale) return;
      if (v.back > 0) {
        v.back -= c.dt; walk(c, dale, P(c, 'door4'));
        meter(c, 'DALE IS BACK IN', v.back / 36, v.back < 10 ? 'red' : 'rose', `${Math.ceil(v.back)} s`);
        return;
      }
      meter(c, 'DALE IS COMING BACK', 0, 'red');
      if (distance(dale, here(c.s)) < 8) { go(c, 'loud'); return; }
      if (walk(c, dale, trunk(c))) retry(c, 'Dale drove off with the bag. It will be another Friday before he walks that block again.');
    } },
  { id: 'walk', title: 'Walk away', label: 'LEAVE', at: () => null,
    detail: 'Newspaper in his trunk, his week in your hand. Be somewhere else when he gets back to the car.',
    step(c) {
      const dale = find(c, 'npc', 'dale'), v = c.j.vars; if (!dale) return;
      if (distance(dale, here(c.s)) < 8) { go(c, 'loud'); return; }
      if ((v.back ?? 0) > 0) { v.back -= c.dt; walk(c, dale, P(c, 'door4')); return; }
      if (!walk(c, dale, trunk(c)) || near(c, trunk(c), 26)) return;
      // He drives the route's last mile with a bag of newspaper. Crown counts it on Monday.
      dismiss(c, 'npc', 'dale'); c.s.vehicles = c.s.vehicles.filter(v => v !== jobCar(c, 'dale'));
      c.L.dale = 'blamed'; c.L.dead++; go(c, 'split');
    } },
  { id: 'loud', title: 'Take it off him', label: 'DALE FINCH', at: c => find(c, 'fist', 'dale') ?? null,
    detail: 'He has seen your face and he is between you and the bag. Put him down.',
    enter(c) {
      const dale = find(c, 'npc', 'dale'), at = dale ? { x: dale.x, z: dale.z } : trunk(c);
      dismiss(c, 'npc', 'dale'); cast(c, 'fist', 'dale', at, here(c.s), 90); loud(c); sayOnce(c, 'sw1_made');
    },
    step(c) { if (down(find(c, 'fist', 'dale'))) go(c, 'bag'); } },
  { id: 'bag', title: 'Take the bag', label: 'COLLECTION BAG', at: c => find(c, 'fist', 'dale') ?? trunk(c), radius: 2.8, prompt: 'Take the collection bag',
    detail: 'He is down and he is breathing. The bag is under him.',
    use(c) { c.L.dale = 'talked'; c.h.reportCrime(1, here(c.s)); sayOnce(c, 'sw1_bag'); go(c, 'split'); } },
  split(1, c => c.L.dale === 'blamed' ? 'sw1_clean' : 'sw1_loud'),
];

// 2 · Party Line
const J2: Beat[] = [
  { id: 'pole', save: true, title: 'Meet Nettie at the pole', label: 'EAST QUAY', at: c => P(c, 'pole'), radius: 3, prompt: 'Clip onto the block',
    detail: 'Behind Cold Storage on East Quay. She has a lineman’s test set on the junction box. Find the count room’s line.',
    enter(c) { prop(c, 'box', 'box', P(c, 'pole')); crew(c, P(c, 'pole'), ['nettie', 'milo', 'kian']); },
    use(c) { sayOnce(c, 'sw2_pole'); open(c, testerBench('JUNCTION BOX 14 · EAST QUAY', 27)); },
    bench(c, r) { if (r === 'win') { say(c, c.L.dale === 'blamed' ? 'sw2_wire_dale' : 'sw2_wire'); go(c, 'wait'); } } },
  { id: 'wait', title: 'Wait for the second guard to leave', label: 'EAST QUAY', at: c => P(c, 'pole'),
    detail: 'He goes for food on the hour. Stay by the pole.',
    enter(c) { cast(c, 'sentry', 'one', P(c, 'sentry'), P(c, 'sentryWalk'), 95); cast(c, 'npc', 'two', P(c, 'countDoor')); c.j.vars.t = 22; },
    step(c) {
      const v = c.j.vars, two = find(c, 'npc', 'two'); v.t -= c.dt;
      meter(c, 'SECOND GUARD LEAVES', v.t / 22, 'paper', `${Math.max(0, Math.ceil(v.t))} s`);
      if (v.t < 8 && two) walk(c, two, P(c, 'guardOut'), 1.9);
      if (v.t <= 0) { dismiss(c, 'npc', 'two'); go(c, 'yard'); }
    } },
  { id: 'yard', title: 'Get to the count-room door', label: 'COUNT ROOM', at: c => P(c, 'countDoor'), radius: 2.6, prompt: 'Work the lock',
    detail: 'One man left on the yard. Crouch to stay under his eye, or put him down before he shouts.',
    enter(c) { cast(c, 'sentry', 'one', P(c, 'sentry'), P(c, 'sentryWalk'), 95); },
    use(c) { open(c, pickBench('COUNT ROOM · MORTICE', 'Three levers. He is thirty feet behind you.', 3, 1, .19)); },
    bench(c, r) { if (r === 'win') go(c, 'count'); else if (r === 'fail') { loud(c, 1); rouse(c, 'one'); sayOnce(c, 'sw2_made'); } },
    step(c) {
      const guard = find(c, 'sentry', 'one'); if (!guard) { c.j.meter = null; return; }
      if (down(guard)) { meter(c, 'HE IS DOWN', 0, 'rose'); return; }
      if (guard.health < 95) { loud(c, 1); rouse(c, 'one'); sayOnce(c, 'sw2_made'); return; }
      const v = c.j.vars; v.leg = v.leg ?? 0;
      if (walk(c, guard, P(c, v.leg ? 'sentryWalk' : 'sentry'), 1.1)) v.leg = v.leg ? 0 : 1;
      const seen = watched(c, guard, 15);
      meter(c, seen > .05 ? 'HE IS LOOKING' : 'UNSEEN', seen, seen > .6 ? 'red' : 'rose');
      if (seen >= 1) { loud(c, 1); rouse(c, 'one'); sayOnce(c, 'sw2_made'); }
    } },
  { id: 'count', title: 'Take the count', label: 'COUNT ROOM', at: c => P(c, 'countDoor'),
    detail: 'Stay in the doorway while you bag it. Take the book too: it says who counts, and when.',
    step(c) {
      const v = c.j.vars, inside = near(c, P(c, 'countDoor'), 3.2) && onFoot(c);
      v.fill = (v.fill ?? 0) + (inside ? c.dt / 8 : 0);
      meter(c, 'BAGGING THE COUNT', v.fill, 'green');
      if (v.fill >= 1) { sayOnce(c, 'sw2_book'); go(c, 'out'); }
    } },
  { id: 'out', title: 'Back to the pole', label: 'EAST QUAY', at: c => P(c, 'pole'), radius: 4,
    detail: 'Milo has the alley. Walk. Running is how people remember you.',
    step(c) {
      if (has(c, 'loud') && c.j.beatTime > 6 && !find(c, 'gun', 'two') && !has(c, 'second')) { mark(c, 'second'); cast(c, 'gun', 'two', P(c, 'guardOut'), here(c.s), 80); }
      if (near(c, P(c, 'pole'), 4) && standing(c) === 0) go(c, 'milo');
    } },
  { id: 'milo', title: 'Milo wants in', label: 'MILO', at: c => find(c, 'npc', 'milo') ?? P(c, 'pole'),
    detail: 'He held an alley for an hour for nothing. Decide what he is to you.',
    enter(c) { crew(c, P(c, 'pole'), ['nettie', 'milo', 'kian']); say(c, 'sw2_ask'); ask(c, 'Cut him in', 'Pay him off'); },
    pick(c, key) { c.L.milo = key === 'e' ? 'crew' : 'hired'; c.L.miloFate = 'alive'; say(c, key === 'e' ? 'sw2_crew' : 'sw2_hired'); go(c, 'split'); } },
  split(2, c => has(c, 'loud') ? 'sw2_loud' : 'sw2_clean', c => take(2) - (c.L.milo === 'hired' ? SLACK.miloPayoff : 0)),
];

// 3 · Night Batch
const J3: Beat[] = [
  { id: 'bay', save: true, title: 'Read the courier’s manifest', label: 'CROWN TITLE', at: c => P(c, 'courierBay'), radius: 3.2, prompt: 'Read the dash manifest',
    detail: 'A Crown Title van idles in the bay beside the office. Walk past the windscreen. Look, do not stop.',
    enter(c) { car(c, 'courier', 'crown-fleet', beside(c, P(c, 'courierBay'), 3, 0), 0, 'Crown Title courier · C-14'); },
    use(c) { note(c, 'COURIER C-14 · NIGHT SAFE RUN · 02:10', 'MANIFEST'); sayOnce(c, 'sw3_bay'); go(c, 'dial'); } },
  { id: 'dial', save: true, title: 'Dial the Title Desk', label: 'PAYPHONE', at: c => P(c, 'dialPhone'), radius: 2.6, prompt: 'Pick up the handset',
    detail: 'Nettie has an acoustic coupler on the payphone by the radio mast. Type like you have worked there for years.',
    enter(c) { prop(c, 'dial', 'phone', P(c, 'dialPhone')); crew(c, P(c, 'dialPhone'), ['nettie']); },
    use(c) { sayOnce(c, 'sw3_dial'); open(c, terminalBench('titledesk')); },
    bench(c, r, b) {
      const flags = (b as TerminalBench).flags, routed = flags.includes('routed');
      if (r === 'locked') { retry(c, 'Three bad passwords. The desk dropped the line and logged the number.'); return; }
      if (r === 'traced' && !routed) { retry(c, 'They traced the call before the courier moved.'); return; }
      if (!routed) return;
      c.L.block = flags.includes('printed') ? 'taken' : 'left';
      if (r === 'traced') { loud(c); mark(c, 'traced'); }
      if (flags.includes('seen')) say(c, c.L.block === 'taken' ? 'sw3_eli_taken' : 'sw3_eli');
      go(c, 'meet');
    } },
  { id: 'meet', save: true, title: 'Meet the courier at bay seven', label: 'BAY 7', at: c => P(c, 'bay7'), radius: 3.2,
    prompt: c => standing(c) ? null : 'Sign for the float',
    detail: c => has(c, 'traced') ? 'They traced the session. He has not come alone.' : 'Freight Exchange, the unstaffed bay. He expects a night clerk. Be one.',
    enter(c) {
      const spot = beside(c, P(c, 'bay7'), 4, 0), van = car(c, 'courier', 'crown-fleet', spot, 0, 'Crown Title courier · C-14');
      if (van && c.s.player.vehicleId !== van.id && distance(van, spot) > 12) Object.assign(van, { x: spot.x, z: spot.z, vx: 0, vz: 0, speed: 0 });
      cast(c, 'npc', 'courier', P(c, 'bay7'));
      if (has(c, 'traced')) for (const name of ['esc1', 'esc2']) cast(c, 'sentry', name, beside(c, P(c, 'bay7'), name === 'esc1' ? 7 : -7, 3), P(c, 'bay7'), 80);
    },
    step(c) { if (has(c, 'traced') && near(c, P(c, 'bay7'), 20) && find(c, 'sentry', 'esc1')) { rouse(c, 'esc1', 'gun'); rouse(c, 'esc2', 'gun'); sayOnce(c, 'sw3_traced'); c.h.reportCrime(2, here(c.s)); } },
    use(c) {
      if (standing(c)) return;
      if (has(c, 'traced')) { sayOnce(c, 'sw3_taken'); go(c, 'cool'); }
      else open(c, pickBench('SIGNATURE · H. L. MARSH', 'Sign it like you have signed it a thousand nights.', 2, .8, .24, 1));
    },
    bench(c, r) {
      if (r === 'win') { sayOnce(c, 'sw3_signed'); go(c, 'cool'); }
      else if (r === 'fail') {
        const man = find(c, 'npc', 'courier'), at = man ? { x: man.x, z: man.z } : P(c, 'bay7');
        dismiss(c, 'npc', 'courier'); cast(c, 'fist', 'courier', at, here(c.s), 70); loud(c, 1); sayOnce(c, 'sw3_blown'); go(c, 'grab');
      }
    } },
  { id: 'grab', title: 'Take the float', label: 'COURIER', at: c => find(c, 'fist', 'courier') ?? P(c, 'bay7'), radius: 2.8,
    prompt: c => down(find(c, 'fist', 'courier')) ? 'Take the float' : null,
    detail: 'He did not believe the signature. Put him down and take the case.',
    use(c) { if (down(find(c, 'fist', 'courier'))) { sayOnce(c, 'sw3_taken'); go(c, 'cool'); } } },
  lieLow('cool', 110, 'split', 'The batch closes at three and the desk counts at four.', 'sw3_page'),
  split(3, c => has(c, 'loud') ? 'sw3_loud' : 'sw3_clean'),
];

// 4 · The Outfall
const J4: Beat[] = [
  { id: 'quay', save: true, title: 'Drive the camera up the storm main', label: 'SOUTH FERRY OUTFALL', at: c => P(c, 'outfall'), radius: 3.2,
    prompt: 'Take the crawler’s controls',
    detail: 'Low water at South Ferry. Crown’s float is in a strongbox up the old main. Two grates on the plan: the rope will snag on whichever you leave.',
    enter(c) { prop(c, 'crawler', 'crawler', P(c, 'outfall')); crew(c, P(c, 'outfall'), ['nettie', 'milo', 'kian']); sayOnce(c, 'sw4_quay'); },
    use(c) { open(c, crawlerBench('STORM MAIN 3 · SOUTH FERRY', OUTFALL_MAP, 1 / 70)); },
    step(c) {
      const b = c.j.bench; if (b?.kind !== 'crawler' || b.phase !== 'rope') return;
      if (b.rope > ROPE.reach) sayOnce(c, 'sw4_reach');
      if (b.rope > ROPE.warn) sayOnce(c, 'sw4_warn');
      if (b.rope > ROPE.got && !b.haul) sayOnce(c, 'sw4_got');
    },
    bench(c, r, b) {
      const tube = b as CrawlerBench;
      if (r === 'found') { say(c, 'sw4_found'); crawlerRope(tube); open(c, tube); dismiss(c, 'npc', 'milo'); return; }
      if (r === 'flooded') { retry(c, 'The main filled before the camera found the box. Next low water.'); return; }
      if (r === 'saved' || r === 'empty') {
        c.L.miloFate = 'alive'; if (r === 'saved') mark(c, 'box');
        crew(c, P(c, 'outfall'), ['nettie', 'milo', 'kian']); say(c, r === 'saved' ? 'sw4_saved' : 'sw4_empty'); go(c, 'split');
      } else if (r === 'drowned') { c.L.miloFate = 'drowned'; c.L.dead++; mark(c, 'box'); say(c, 'sw4_drowned'); go(c, 'after'); }
    } },
  { id: 'after', title: 'Get him out of the water', label: 'MILO', at: c => P(c, 'outfall'), radius: 3.4, prompt: 'Pull him onto the quay',
    detail: 'Kian has the rope. He has had it for two minutes and he will not let go of it.',
    enter(c) { prop(c, 'milo', 'body', beside(c, P(c, 'outfall'), 1.6, -1.2), { tone: 1 }); },
    use(c) { say(c, 'sw4_body'); go(c, 'split'); } },
  split(4, c => c.L.miloFate === 'drowned' ? 'sw4_done_dead' : 'sw4_done', c => has(c, 'box') ? take(4) : SLACK.emptyRope),
];

// 5 · Test Pattern
const CHARGES = ['chargeA', 'chargeB', 'chargeC'] as const;
const unset = (c: Ctx) => CHARGES.find(name => !has(c, name));
const J5: Beat[] = [
  { id: 'meet', save: true, title: 'Meet the powderman', label: 'CIVIC HALL', at: c => P(c, 'hatch'), radius: 3.2, prompt: 'Talk to Iggy',
    detail: 'Behind Vesper Civic Hall. Nettie says he is the best hand in the quarry and the worst at cards.',
    enter(c) { crew(c, P(c, 'hatch'), ['iggy', 'nettie']); },
    use(c) { say(c, 'sw5_meet'); go(c, 'set'); } },
  { id: 'set', title: 'Set three charges', label: 'CHARGE', at: c => { const next = unset(c); return next ? P(c, next) : null; }, radius: 2.2, prompt: 'Seat the charge',
    detail: c => `The fire safe is under the basement hatch. Seat each charge by hand. Set: ${CHARGES.filter(name => has(c, name)).length} of 3.`,
    enter(c) { crew(c, P(c, 'hatch'), ['iggy', 'nettie']); },
    use(c) { open(c, pickBench('SHAPED CHARGE · SEATING', SEAT, 2, .85, .2, 3)); },
    bench(c, r) {
      const next = unset(c); if (r !== 'win' || !next) return;
      mark(c, next); prop(c, next, 'charge', P(c, next), { live: true });
      if (!unset(c)) go(c, 'siren');
    } },
  { id: 'siren', title: 'Wait for the noon test', label: 'FIRING BOARD', at: c => P(c, 'hatch'), radius: 4,
    detail: 'The flood siren covers a bang for about a second and a half. Stand at the hatch. Fire each one under a blast.',
    enter(c) { c.j.vars.t = 18; say(c, 'sw5_wait'); for (const name of CHARGES) prop(c, name, 'charge', P(c, name), { live: true }); },
    step(c) {
      const v = c.j.vars; if (c.j.bench) return;
      v.t -= c.dt; meter(c, 'SIREN TEST', v.t / 18, 'rose', `${Math.max(0, Math.ceil(v.t))} s`);
      if (v.t <= 0 && near(c, P(c, 'hatch'), 5) && onFoot(c)) { sound(c, 'siren'); open(c, fireBench('FIRING BOARD · CIVIC HALL', 3, 6, true)); }
    },
    bench(c, r, b) {
      const heard = (b as FireBench).heard;
      for (const name of CHARGES) unprop(c, name);
      sound(c, 'boom', P(c, 'safe'));
      if (r === 'fumble') { c.L.iggy = 'maimed'; loud(c, 2); prop(c, 'hand', 'blood', beside(c, P(c, 'hatch'), 1, 1)); say(c, 'sw5_maimed'); }
      else { c.L.iggy = 'whole'; if (heard) loud(c, 2); say(c, heard ? 'sw5_heard' : 'sw5_quiet'); }
      go(c, 'cards');
    } },
  { id: 'cards', title: 'The subscription cards', label: 'FIRE SAFE', at: c => P(c, 'safe'), radius: 2.8,
    detail: 'Four hundred families in one drawer. Every card is a debt. They burn, or they sell.',
    enter(c) { crew(c, P(c, 'hatch'), ['iggy', 'nettie']); },
    step(c) {
      if (!near(c, P(c, 'safe'), 2.8) || !onFoot(c)) { c.j.choice = null; return; }
      if (sayOnce(c, 'sw5_cards') || !c.j.choice) ask(c, 'Burn them', 'Sell them');
    },
    pick(c, key) {
      c.L.cards = key === 'e' ? 'burned' : 'sold';
      if (key === 'e') prop(c, 'cards', 'fire', P(c, 'safe'));
      say(c, key === 'e' ? 'sw5_burn' : 'sw5_sell'); go(c, 'out');
    } },
  { id: 'out', title: 'Get clear of Civic Hall', label: 'LEAVE', at: () => null,
    detail: 'Different streets, different directions. Nobody runs.',
    step(c) { if (!near(c, P(c, 'hatch'), 120) && calm(c)) go(c, 'split'); } },
  split(5, c => c.L.iggy === 'maimed' ? 'sw5_done_hand' : 'sw5_done', c => take(5) + (c.L.cards === 'sold' ? SLACK.cardsSale : 0)),
];

// 6 · Sealed Freight
const J6: Beat[] = [
  { id: 'yard', save: true, title: 'Walk up to the foreman', label: 'FREIGHT EXCHANGE', at: c => P(c, 'foreman'), radius: 3.2, prompt: 'Start talking',
    detail: 'Kian is already in the gantry cab in a borrowed vest. Keep the foreman looking at you while he swaps the boxes.',
    enter(c) { cast(c, 'npc', 'foreman', P(c, 'foreman')); car(c, 'truck', 'harbor-flatbed', P(c, 'truck'), Math.PI / 2, 'Flatbed · Crown seal 0611'); },
    use(c) {
      sayOnce(c, 'sw6_start');
      open(c, gantryBench('GANTRY 2 · FREIGHT EXCHANGE', [[], ['a', 'T'], ['C', 'd'], ['b']], 2, .05,
        { stallLabel: 'FOREMAN’S PATIENCE', yardLabel: 'MARA · THE YARD', yardHint: 'Hold USE to keep him talking', goal: 'Cash box (C) onto the truck. Twin (T) into its place.' }));
    },
    bench(c, r) {
      if (r === 'win') { say(c, 'sw6_swapped'); go(c, 'drive'); }
      else if (r === 'caught') {
        loud(c, 2); say(c, 'sw6_caught');
        for (const name of ['yard1', 'yard2']) cast(c, 'fist', name, beside(c, P(c, 'foreman'), name === 'yard1' ? 9 : -9, 4), here(c.s), 85);
        go(c, 'drive');
      }
    } },
  { id: 'drive', title: 'Take the truck somewhere quiet', label: 'QUINN SCRAPWORKS', at: c => driving(c, 'truck') ? P(c, 'quiet') : jobCar(c, 'truck') ?? P(c, 'truck'),
    detail: c => driving(c, 'truck') ? 'Behind the crusher at Quinn Scrapworks. Nobody looks at a truck in a scrapyard.' : 'The box is on the flatbed. Get in and go.',
    enter(c) { car(c, 'truck', 'harbor-flatbed', P(c, 'truck'), Math.PI / 2, 'Flatbed · Crown seal 0611'); },
    step(c) { if (driving(c, 'truck') && near(c, P(c, 'quiet'), 10) && slow(c) && calm(c)) go(c, 'box'); } },
  { id: 'box', title: 'Break the seal', label: 'CONTAINER', at: c => jobCar(c, 'truck') ?? P(c, 'quiet'), radius: 5, prompt: 'Break the seal',
    detail: 'Get out and open it up. Count it here, not at home.',
    use(c) { open(c, pickBench('CONTAINER SEAL · 0611', 'Two bolts. Something inside just moved.', 2, .9, .22, 3)); },
    bench(c, r) { if (r === 'win') go(c, 'man'); } },
  { id: 'man', title: 'There is a man in the box', label: 'CONTAINER', at: c => jobCar(c, 'truck') ?? P(c, 'quiet'),
    detail: 'Three days in the dark with Crown’s money for company. He is alive. He has seen both of you.',
    enter(c) {
      const ride = jobCar(c, 'truck') ?? P(c, 'quiet');
      prop(c, 'boxman', 'body', beside(c, ride, 0, 4.2), { live: true, tone: 2 });
      say(c, c.L.dale === 'talked' ? 'sw6_dale' : 'sw6_stranger'); ask(c, 'Get him out', 'Close the door');
    },
    pick(c, key) { if (key === 'e') { c.L.box = 'freed'; say(c, 'sw6_freed'); go(c, 'clinic'); } else go(c, 'shut'); } },
  { id: 'shut', title: 'Close the door', label: 'CONTAINER', at: () => null,
    detail: 'Then decide what is behind it.',
    enter(c) { say(c, 'sw6_shut'); ask(c, 'Leave him breathing', 'Make sure'); },
    pick(c, key) {
      c.L.box = key === 'e' ? 'left' : 'silenced'; c.L.dead++;
      if (key === 'q') { sound(c, 'shot'); c.j.props.forEach(item => { if (item.id === 'boxman') item.live = false; }); }
      say(c, key === 'e' ? 'sw6_left' : 'sw6_silenced'); go(c, 'split');
    } },
  { id: 'clinic', title: 'Get him to Luis', label: 'LOW WARD CLINIC', at: c => P(c, 'clinic'),
    detail: 'The back door of the Low Ward Clinic. Luis does not ask and he does not write it down.',
    enter(c) { unprop(c, 'boxman'); },
    step(c) { if (playerCar(c.s) && near(c, P(c, 'clinic'), 9) && slow(c)) { say(c, 'sw6_luis'); go(c, 'split'); } } },
  split(6, c => c.L.box === 'freed' ? 'sw6_done_freed' : c.L.box === 'silenced' ? 'sw6_done_shot' : 'sw6_done_left'),
];

// 7 · Red Ball
const wounded = (c: Ctx) => c.L.miloFate === 'alive' ? 'milo' : 'nettie';
const J7: Beat[] = [
  { id: 'meet', save: true, title: 'Take the courier car at Lantern Court', label: 'LANTERN COURT', at: c => P(c, 'redBall'),
    detail: c => c.L.box === 'freed' ? 'A man you pulled out of a box rang Nettie’s line an hour ago. “It is a room with no doors.” Go in ready.'
      : 'Iggy walked the route and says it is clean. One car, one driver, a week of Highwater money.',
    enter(c) {
      crew(c, P(c, 'redBall'), c.L.miloFate === 'alive' ? ['nettie', 'milo', 'iggy'] : ['nettie', 'iggy']);
      car(c, 'red', 'crown-wagon', beside(c, P(c, 'redBall'), 0, 6), Math.PI / 2, 'Crown courier wagon');
    },
    step(c) { if (near(c, P(c, 'redBall'), 13)) go(c, 'box'); } },
  { id: 'box', title: 'It is a box. Get out of it.', label: 'DUNN’S MEN', at: c => hostiles(c).find(a => !down(a)) ?? null,
    detail: 'Dunn’s men at both ends of the street. Use the cars for cover. Put them down or you do not leave.',
    enter(c) {
      const warned = c.L.box === 'freed', at = P(c, 'redBall');
      for (let i = 0; i < (warned ? 3 : 5); i++) {
        const angle = i * Math.PI * 2 / 5 + .4, man = cast(c, 'gun', 'dunn' + i, beside(c, at, Math.sin(angle) * 22, Math.cos(angle) * 22), at, 75);
        man.attackCooldown = (warned ? 4 : 1.2) + i * .5;
      }
      loud(c); say(c, warned ? 'sw7_ambush_warned' : 'sw7_ambush');
    },
    step(c) { if (standing(c) === 0 || c.j.beatTime > 80) go(c, 'hit'); } },
  { id: 'hit', title: 'Somebody is hit', label: 'WOUNDED', at: c => c.j.props.find(item => item.id === 'hurt') ?? null, radius: 2.8, prompt: 'Get them up',
    detail: c => `${wounded(c) === 'milo' ? 'Milo' : 'Nettie'} is on the ground and the ground is wet. Get them to a car. Any car.`,
    enter(c) {
      const who = wounded(c), body = find(c, 'npc', who), at = body ? { x: body.x, z: body.z } : beside(c, P(c, 'redBall'), 2, 2);
      dismiss(c, 'npc', who); dismiss(c, 'npc', 'iggy');
      if (who === 'nettie') c.L.nettieHit = true;
      prop(c, 'hurt', 'body', at, { live: true, tone: who === 'milo' ? 1 : 3 }); prop(c, 'hurtblood', 'blood', at);
      say(c, who === 'milo' ? 'sw7_hit_milo' : 'sw7_hit_nettie');
    },
    use(c) { unprop(c, 'hurt'); go(c, 'drive'); } },
  { id: 'drive', title: 'Drive. Smooth.', label: 'LOW WARD CLINIC', at: c => P(c, 'clinic'),
    detail: 'Low Ward Clinic. Every hard stop opens them up again. Kian is in the back with both hands on it.',
    step(c) {
      const seated = !!playerCar(c.s), blood = bleed(c, seated ? .0072 : .014), who = wounded(c);
      meter(c, seated ? 'BLOOD' : 'GET THEM TO A CAR', blood, 'red', who === 'milo' ? 'MILO' : 'NETTIE');
      if (blood < .66) sayOnce(c, 'sw7_drive_1');
      if (blood < .33) sayOnce(c, who === 'milo' ? 'sw7_drive_milo' : 'sw7_drive_nettie');
      if (blood <= 0) {
        if (who === 'nettie') { retry(c, 'Nettie bled out on the back seat with the clinic in sight.'); return; }
        c.L.miloFate = 'shot'; c.L.dead++; say(c, 'sw7_dies'); go(c, 'burn'); return;
      }
      if (seated && near(c, P(c, 'clinic'), 9) && slow(c)) { say(c, 'sw7_luis'); go(c, 'burn'); }
    } },
  { id: 'burn', title: 'Burn the car', label: 'QUINN SCRAPWORKS', at: c => P(c, 'torch'), radius: 7, prompt: 'Torch it',
    detail: 'It has their blood and your prints in it. Leave it behind the crusher and walk away from the light.',
    use(c) {
      const me = here(c.s), wreck = c.s.vehicles.filter(v => distance(v, me) < 14).sort((a, b) => distance(a, me) - distance(b, me))[0];
      prop(c, 'torch', 'fire', wreck ?? me); sound(c, 'fire'); say(c, 'sw7_burn'); go(c, 'split');
    } },
  split(7, c => c.L.miloFate === 'shot' ? 'sw7_done_dead' : 'sw7_done'),
];

// 8 · The File
const J8: Beat[] = [
  { id: 'archive', save: true, title: 'Sit down at the archive terminal', label: 'DISPATCH ARCHIVE', room: ARCHIVE_TERMINAL.venue, at: () => ARCHIVE_TERMINAL.at,
    radius: 3.6, prompt: 'Sit down at the terminal',
    detail: 'Municipal Dispatch Archive, the public catalogue just inside the door. It still reaches the shared index. So does a login you have not used since you were nineteen.',
    use(c) { sayOnce(c, 'sw8_sit'); open(c, terminalBench('dispatch')); },
    bench(c, r, b) {
      const flags = (b as TerminalBench).flags, done = flags.includes('read') && flags.includes('source');
      if (r === 'locked') { retry(c, 'Three bad passwords. The index dropped the line.'); return; }
      if (!done) { if (r === 'traced') retry(c, 'They traced the session before you found the name.'); return; }
      if (r === 'traced') loud(c, 2);
      say(c, c.L.iggy === 'maimed' ? 'sw8_source_hand' : c.L.cards === 'burned' ? 'sw8_source_cards' : 'sw8_source_debt');
      go(c, 'home');
    } },
  { id: 'home', title: 'Go home', label: 'FLAT 4', at: c => P(c, 'home'), radius: 3.4, prompt: 'Go up',
    detail: 'The step outside Flat 4. Tell them who it was.',
    use(c) { say(c, 'sw8_raid'); go(c, 'ground'); } },
  lieLow('ground', 120, 'split', 'They have been through Flat 4 with a crowbar.', 'sw8_page'),
  split(8, () => 'sw8_done', () => take(8), 'nettieDoor'),
];

// 9 · Gaff
const SLIP = ['a', 'b', 'c', 'd'] as const;
/** Walk up to Dunn's men and they stop being scenery. */
function slipWatch(c: Ctx): void {
  if (!SLIP.some(name => { const man = find(c, 'sentry', name); return !!man && distance(man, here(c.s)) < 10; })) return;
  for (const name of SLIP) rouse(c, name, 'gun');
  loud(c, 2);
}
const J9: Beat[] = [
  { id: 'dock', save: true, title: 'Set a charge on the fuel dock', label: 'BRINE SHIP REPAIR', at: c => P(c, 'fuelDock'), radius: 2.6, prompt: 'Seat the charge',
    detail: 'Dunn has four men on the slip and Iggy inside. Give them something else to look at.',
    enter(c) {
      const shed = P(c, 'shed');
      ['a', 'b', 'c', 'd'].forEach((name, i) => cast(c, 'sentry', name, beside(c, shed, i < 2 ? -5 + i * 10 : -9 + (i - 2) * 18, i < 2 ? 4 : 9), P(c, 'fuelDock'), 80));
      car(c, 'gaff', 'marlow-four', P(c, 'gaffCar'), 0, 'Marlow Four · no plates', 0x4a4d52);
    },
    use(c) { open(c, pickBench('SHAPED CHARGE · SEATING', SEAT, 2, .85, .2, 3)); },
    step: slipWatch,
    bench(c, r) { if (r === 'win') { prop(c, 'fuel', 'charge', P(c, 'fuelDock'), { live: true }); go(c, 'blow'); } } },
  { id: 'blow', title: 'Get back and fire it', label: 'COVER', at: c => P(c, 'cover'), radius: 6, prompt: 'Fire the charge',
    detail: 'Behind the stacked hulls, well back. Then press USE.',
    step: slipWatch,
    use(c) {
      sound(c, 'boom', P(c, 'fuelDock')); unprop(c, 'fuel'); prop(c, 'fuelfire', 'fire', P(c, 'fuelDock'));
      mark(c, 'blown'); say(c, 'sw9_blow'); c.h.reportCrime(2, P(c, 'fuelDock')); go(c, 'shed');
    } },
  { id: 'shed', title: 'Go in through the gutting floor', label: 'THE SHED', at: c => P(c, 'shed'), radius: 3.4,
    detail: 'Two went to the fire. Two stayed with him.',
    step(c) {
      for (const name of ['c', 'd']) { const man = find(c, 'sentry', name); if (man) walk(c, man, beside(c, P(c, 'fuelDock'), name === 'c' ? 4 : -4, 5), 2.4); }
      if (near(c, P(c, 'shed'), 19)) { rouse(c, 'a', 'gun'); rouse(c, 'b', 'gun'); }
      if (near(c, P(c, 'shed'), 3.4) && standing(c) === 0 && onFoot(c)) go(c, 'room');
    } },
  { id: 'room', title: 'Iggy', label: 'THE SHED', at: c => P(c, 'shed'),
    detail: 'Dunn hung him on a gaff through the shoulder and left him to think about it. He is still thinking.',
    enter(c) {
      prop(c, 'iggy', 'hung', P(c, 'shed'), { live: true }); prop(c, 'iggyblood', 'blood', P(c, 'shed'));
      say(c, c.L.iggy === 'maimed' ? 'sw9_room_hand' : c.L.cards === 'burned' ? 'sw9_room_cards' : 'sw9_room_debt');
      ask(c, 'Cut him down', 'Leave him up');
    },
    pick(c, key) { if (key === 'e') { c.L.iggyFate = 'carried'; say(c, 'sw9_cut'); go(c, 'carry'); } else go(c, 'end'); } },
  { id: 'end', title: 'He is asking you for something', label: 'THE SHED', at: () => null,
    detail: 'You know what he is asking.',
    enter(c) { say(c, 'sw9_ask'); ask(c, 'Walk out', 'End it for him'); },
    pick(c, key) {
      c.L.iggyFate = key === 'e' ? 'hung' : 'finished'; c.L.dead++;
      if (key === 'q') { sound(c, 'shot'); c.j.props.forEach(item => { if (item.id === 'iggy') item.live = false; }); }
      say(c, key === 'e' ? 'sw9_hung' : 'sw9_finished'); go(c, 'out');
    } },
  { id: 'carry', title: 'Carry him out', label: 'THE CAR', at: c => jobCar(c, 'gaff') ?? P(c, 'gaffCar'), radius: 5,
    detail: 'He weighs what a man weighs. The two from the dock are coming back. Running tears him open.',
    enter(c) { unprop(c, 'iggy'); rouse(c, 'c', 'gun'); rouse(c, 'd', 'gun'); c.j.vars.blood = 1; },
    step(c) {
      const v = c.j.vars; v.blood = Math.max(0, v.blood - (c.s.player.sprinting ? .03 : .011) * c.dt);
      prop(c, 'carried', 'body', { x: c.s.player.x - Math.sin(c.s.player.heading) * .7, z: c.s.player.z + Math.cos(c.s.player.heading) * .7 }, { live: true, tone: 4 });
      meter(c, 'IGGY', v.blood, 'red', c.s.player.sprinting ? 'YOU ARE TEARING HIM' : 'WALK');
      if (v.blood <= 0) { unprop(c, 'carried'); c.L.iggyFate = 'finished'; c.L.dead++; say(c, 'sw9_dies'); go(c, 'out'); return; }
      if (near(c, jobCar(c, 'gaff') ?? P(c, 'gaffCar'), 5)) { unprop(c, 'carried'); say(c, 'sw9_loaded'); go(c, 'out'); }
    } },
  { id: 'out', title: 'Get off the slip', label: 'LEAVE', at: () => null,
    detail: 'Whatever still runs. Do not stop for the sirens.',
    step(c) { if (!near(c, P(c, 'shed'), 200) && calm(c)) go(c, 'split'); } },
  split(9, c => c.L.iggyFate === 'carried' ? 'sw9_done_carried' : c.L.iggyFate === 'hung' ? 'sw9_done_hung' : 'sw9_done_finished', () => 0, 'nettieDoor'),
];

// 10 · Slack Water
const doors = (c: Ctx): { place: SlackPlace; scene: string; label: string }[] => [
  ...(c.L.miloFate !== 'alive' ? [{ place: 'miloDoor' as const, scene: 'sw10_door_milo', label: 'MILO’S MOTHER' }] : []),
  ...(c.L.nettieFate === 'drowned' ? [{ place: 'nettieDoor' as const, scene: 'sw10_door_nettie', label: 'NETTIE’S FLAT' }] : []),
  ...(c.L.dale === 'blamed' ? [{ place: 'daleDoor' as const, scene: 'sw10_door_dale', label: 'MRS FINCH' }] : []),
];
const J10: Beat[] = [
  { id: 'wire', save: true, title: 'Find the alarm pair', label: 'HIGHWATER TERRACE', at: c => P(c, 'vaultPole'), radius: 3, prompt: 'Clip onto the block',
    detail: 'Founders’ eve. The pole behind Crown Title. One pair carries the gallery alarm. It hums. It does not talk.',
    enter(c) { prop(c, 'vbox', 'box', P(c, 'vaultPole')); crew(c, P(c, 'vaultPole'), c.L.miloFate === 'alive' ? ['nettie', 'kian', 'milo'] : ['nettie', 'kian']); },
    use(c) { sayOnce(c, 'sw10_start'); open(c, testerBench('JUNCTION BOX 3 · HIGHWATER TERRACE', 14)); },
    bench(c, r) { if (r === 'win') { say(c, 'sw10_wire'); go(c, 'post'); } } },
  { id: 'post', save: true, title: 'Send the gallery guard to the parade', label: 'PAYPHONE', at: c => P(c, 'vaultPhone'), radius: 2.6, prompt: 'Pick up the handset',
    detail: 'Same desk as the Night Batch, a different operator. Everything you need to be him is in the file you read.',
    enter(c) { prop(c, 'vphone', 'phone', P(c, 'vaultPhone')); },
    use(c) { open(c, terminalBench('vault')); },
    bench(c, r, b) {
      const posted = (b as TerminalBench).flags.includes('posted');
      if (r === 'locked' || !posted && r === 'traced') { retry(c, 'The desk dropped the line. The guard is still on the gallery door.'); return; }
      if (!posted) return;
      if (r === 'traced') loud(c, 3);
      say(c, 'sw10_post'); go(c, 'conduit');
    } },
  { id: 'conduit', save: true, title: 'Run the camera up the service conduit', label: 'SERVICE CONDUIT', at: c => P(c, 'conduit'), radius: 3.2, prompt: 'Take the crawler’s controls',
    detail: 'The conduit floods from the harbour end. Find the gallery lock before the tube goes dark.',
    enter(c) { prop(c, 'vcrawler', 'crawler', P(c, 'conduit')); crew(c, P(c, 'conduit'), c.L.miloFate === 'alive' ? ['nettie', 'kian', 'milo'] : ['nettie', 'kian']); },
    use(c) { open(c, crawlerBench('SERVICE CONDUIT · CROWN TITLE', CONDUIT_MAP, 1 / 60)); },
    bench(c, r) {
      if (r === 'found') { say(c, 'sw10_found'); go(c, 'door'); }
      else if (r === 'flooded') retry(c, 'The conduit filled before the camera reached the lock.');
    } },
  { id: 'door', title: 'Blow the gallery door under the fireworks', label: 'GALLERY DOOR', at: c => P(c, 'gallery'), radius: 3.2,
    prompt: c => c.L.iggyFate === 'carried' ? null : 'Take the firing board',
    detail: c => c.L.iggyFate === 'carried' ? 'Iggy has the board, one-handed, from a car across the terrace. Stand clear.'
      : 'There is nobody left who does this for a living. Two charges. Fire each one under a burst.',
    enter(c) { say(c, c.L.iggyFate === 'carried' ? 'sw10_iggy_fires' : 'sw10_mara_fires'); },
    step(c) {
      if (c.L.iggyFate !== 'carried' || c.j.beatTime < 7) return;
      sound(c, 'boom', P(c, 'gallery')); mark(c, 'minute'); go(c, 'cage');
    },
    use(c) { if (c.L.iggyFate !== 'carried') { const board = fireBench('FIRING BOARD · FOUNDERS’ EVE', 2, 4.5, false); board.shake = .35; open(c, board); } },
    bench(c, r, b) {
      sound(c, 'boom', P(c, 'gallery'));
      if (r === 'fumble' || (b as FireBench).heard) { loud(c, 3); say(c, 'sw10_heard'); }
      go(c, 'cage');
    } },
  { id: 'cage', title: 'Lift the cage', label: 'VAULT GALLERY', at: c => P(c, 'gallery'), radius: 3.4, prompt: 'Work the hoist',
    detail: 'Kian on the chain hoist, you on the sluice wheel. The gallery is filling behind you both.',
    use(c) {
      open(c, gantryBench('CHAIN HOIST · VAULT GALLERY', [[], ['C', 'g', 'h'], ['T'], []], 2, has(c, 'minute') ? .04 : .058,
        { stallLabel: 'AIR LEFT IN THE GALLERY', yardLabel: 'MARA · THE SLUICE WHEEL', yardHint: 'Hold USE to hold the wheel', goal: 'Clear the cage (g, h) off the case (C). Case onto the trolley.' }));
    },
    bench(c, r) {
      if (r === 'win') go(c, 'carry');
      else if (r === 'caught') retry(c, 'The gallery filled to the ceiling.');
    } },
  { id: 'carry', title: 'One thing fits', label: 'THE CONDUIT', at: () => null,
    detail: 'The conduit takes one case before the water shuts it. The bearer certificates, or the subscription ledgers.',
    enter(c) { say(c, 'sw10_choice'); ask(c, 'Take the certificates', 'Take the ledgers'); },
    pick(c, key) { c.L.carry = key === 'e' ? 'bearer' : 'ledgers'; go(c, 'sluice'); } },
  { id: 'sluice', title: 'Get out', label: 'THE CAR', at: c => jobCar(c, 'out') ?? P(c, 'vaultCar'), radius: 6,
    detail: c => c.L.nettieFate === 'drowned' ? 'She has the wheel and she is not letting go of it. Do not make it for nothing.'
      : 'The sluice is held. Go, before whoever is holding it cannot.',
    enter(c) {
      const held = c.L.miloFate === 'alive' || c.L.iggyFate === 'carried';
      c.L.nettieFate = held ? 'alive' : 'drowned'; if (!held) c.L.dead++;
      car(c, 'out', 'marlow-four', P(c, 'vaultCar'), 0, 'Marlow Four · no plates', 0x4a4d52);
      say(c, c.L.miloFate === 'alive' ? 'sw10_sluice_milo' : held ? 'sw10_sluice_iggy' : 'sw10_sluice_alone');
      c.j.vars.t = 30;
    },
    step(c) {
      const v = c.j.vars; v.t -= c.dt;
      meter(c, 'WATER', v.t / 30, 'red', `${Math.max(0, Math.ceil(v.t))} s`);
      if (v.t <= 0) { retry(c, 'The water closed the conduit with you still in it.'); return; }
      if (near(c, jobCar(c, 'out') ?? P(c, 'vaultCar'), 6)) go(c, 'doors');
    } },
  { id: 'doors', save: true, title: 'Take the shares round', label: 'A DOOR',
    at: c => { const stop = doors(c)[c.j.vars.i ?? 0]; return stop ? P(c, stop.place) : P(c, 'home'); }, radius: 3.4,
    prompt: c => doors(c)[c.j.vars.i ?? 0] ? 'Leave it at the door' : calm(c) ? 'Settle up on the step' : 'Lose the police first',
    detail: c => { const stop = doors(c)[c.j.vars.i ?? 0]; return stop ? `${stop.label}. An envelope, and nothing you can say.` : 'Nobody left to pay but the living. Go home.'; },
    use(c) {
      const stop = doors(c)[c.j.vars.i ?? 0];
      if (stop) { say(c, stop.scene); c.j.vars.i = (c.j.vars.i ?? 0) + 1; return; }
      if (calm(c)) finish(c, c.L.carry === 'bearer' ? take(10) : 0, c.L.carry === 'bearer' ? 'sw10_end_bearer' : 'sw10_end_ledgers');
    } },
];

export const SLACK_BEATS: readonly (readonly Beat[])[] = [J1, J2, J3, J4, J5, J6, J7, J8, J9, J10];
export function slackBeat(job: number, id: string): Beat | undefined { return SLACK_BEATS[job - 1]?.find(beat => beat.id === id); }
/** Beats a checkpoint may hold for a job. */
export function slackSavedBeats(job: number): string[] { return (SLACK_BEATS[job - 1] ?? []).filter(beat => beat.save).map(beat => beat.id); }
