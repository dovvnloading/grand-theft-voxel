import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alight, alive, car, cast, chapterEnd, conclude, dead, decide, gap, goto, note, offset, person,
  prop, say, stageName, stopped, target, vehicle, walk, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareTarget } from '../../rare-types';
import type { Vec2 } from '../types';

/**
 * LE14 — Everybody Gets a Stop. A driver's unauthorized last circuit, a stolen farebox and
 * passengers who each keep their own choice. Facts: order, ride.<slot>, dest.<slot>, farebox,
 * bramDisclosed, backedDemand, supportTruth, volunteers, plan.
 */
const ID = 'LE14';
interface Stop { road: Vec2; pad: Vec2; name: string }
const STOPS: Record<string, Stop> = {
  mill: { road: { x: 1053, z: -482 }, pad: { x: 1053, z: -493 }, name: 'Mill stop' },
  dock: { road: { x: 1349, z: -79 }, pad: { x: 1349, z: -67 }, name: 'Dairy dock' },
  clinic: { road: { x: 1549, z: -401 }, pad: { x: 1549, z: -410 }, name: 'Clinic' },
  bay: { road: { x: 1546, z: -320 }, pad: { x: 1546, z: -331 }, name: 'Latchford bay' },
  lift: { road: { x: 1562, z: -410 }, pad: { x: 1562, z: -410 }, name: 'Lift spot' },
};
const RIDERS = ['etta', 'bram', 'yara', 'dot'] as const;
const WAIT: Record<string, [number, number]> = { etta: [-4, -1], bram: [4, -2], yara: [8, -1], dot: [0, -3], hollis: [-14, -4] };
const TABLE: [number, number] = [-14, -2];
const BOARD: [number, number] = [-8, -3];
const LANE_PAD = { x: 1556, z: -306 }, LIFT_SPOT = { x: 1562, z: -410 }, SIGN_A = { x: 1553, z: -410 }, SIGN_B = { x: 1559, z: -332 };
const PLANS: Record<string, { label: string; stops: string[] }> = {
  limited_public_route: { label: 'Limited public route', stops: ['clinic', 'mill', 'bay'] },
  community_lifts: { label: 'Community lifts', stops: ['clinic', 'bay'] },
  operator_contract: { label: 'Operator route', stops: ['clinic', 'dock', 'bay'] },
};
const first = (slot: string, c: { meta: { cast: Record<string, { name: string }> } }) => c.meta.cast[slot]?.name.split(' ')[0] ?? slot;

const service = (c: LongCtx) => vehicle(c, c.run.text.ride === 'van' ? 'van' : 'coach');
const route = (c: LongCtx): string[] => (c.run.text.route ?? '').split(',').filter(Boolean);
const ride = (c: LongCtx, slot: string): string => c.run.text[`ride.${slot}`] ?? 'out';
const setRide = (c: LongCtx, slot: string, state: string) => { c.run.text[`ride.${slot}`] = state; };
const aboard = (c: LongCtx) => RIDERS.filter(slot => ride(c, slot) === 'aboard' && alive(c, slot));
const driving = (c: LongCtx) => { const coach = service(c); return !!coach && c.s.player.vehicleId === coach.id; };

function spawnCoach(c: LongCtx): boolean {
  if (c.run.text.ride === 'van') return !!car(c, 'van', 'union-panel', offset(STOPS.bay.road, 12, 0), Math.PI / 2);
  const coach = car(c, 'coach', 'intercity-coach', STOPS.bay.road, Math.PI / 2);
  if (coach && c.run.values.coachHealth !== undefined && coach.health > c.run.values.coachHealth) coach.health = Math.max(1, c.run.values.coachHealth);
  return !!coach;
}
function setup(c: LongCtx, fresh: boolean): boolean {
  const ep = c.run.episode;
  if (fresh) c.run.values.coachHealth ??= c.record.values.coachHealth ?? 100;
  if (!spawnCoach(c)) return false;
  if (fresh && ep > 0) {
    // Between chapters the depot brings the coach back to the bay, keeping its condition.
    const old = service(c);
    if (old && gap(old, STOPS.bay.road) > 25 && !c.s.peds.some(p => p.vehicleId === old.id)) {
      c.s.vehicles = c.s.vehicles.filter(v => v !== old);
      if (!spawnCoach(c)) return false;
    }
  }
  if (ep === 2) riders3(c);
  const people = ep === 1 ? [...RIDERS, 'hollis'] : ep === 2 ? ['etta', 'hollis', 'bram', 'yara', 'dot'] : [...RIDERS];
  for (const slot of people) {
    if (dead(c, slot)) continue;
    const state = ride(c, slot);
    if (state.startsWith('off:') && !fresh) {
      const stop = STOPS[state.slice(4)];
      if (stop && !who(c, slot)) person(c, slot, stop.pad, 0);
      continue;
    }
    if (!who(c, slot)) person(c, slot, ep === 1 && slot === 'hollis' ? at3(c, WAIT.hollis) : at3(c, WAIT[slot] ?? [0, -3]), Math.PI);
  }
  if (fresh) {
    if (ep === 0) {
      c.run.text.route = ''; for (const slot of RIDERS) setRide(c, slot, 'wait');
      c.run.text['dest.etta'] = 'bay'; c.run.text['dest.bram'] = 'bay'; c.run.text['dest.yara'] = 'mill'; c.run.text['dest.dot'] = 'clinic';
      note(c, 'Etta drives one unauthorized last circuit. Nobody boards before saying yes to where it goes.');
    } else if (ep === 1) {
      for (const slot of RIDERS) setRide(c, slot, 'out');
    } else {
      const plan = PLANS[c.run.text.plan] ?? PLANS.limited_public_route;
      c.run.text.route = plan.stops.join(','); c.run.values.leg = 0;
      for (const slot of RIDERS) setRide(c, slot, riders3(c).includes(slot) || slot === 'etta' ? 'wait' : 'out');
      note(c, `Agreed service: ${plan.label}. Stops: ${plan.stops.map(key => STOPS[key].name).join(', ')}.`);
    }
  }
  return true;
}
const at3 = (c: LongCtx, [x, z]: [number, number]): Vec2 => offset(c.meta.chapters[0].at, x, z);
/** Who agreed to ride the final service. Bram does not ride the operator's route. */
function riders3(c: LongCtx): string[] {
  const plan = c.run.text.plan ?? c.record.text.plan;
  const willing = plan === 'operator_contract' ? ['yara', 'dot'] : ['yara', 'dot', 'bram'];
  for (const slot of willing) {
    if (plan === 'limited_public_route') c.run.text[`dest.${slot}`] = slot === 'yara' ? 'mill' : 'clinic';
    else if (plan === 'community_lifts') c.run.text[`dest.${slot}`] = 'clinic';
    else c.run.text[`dest.${slot}`] = slot === 'yara' ? 'dock' : 'clinic';
  }
  c.run.text['dest.etta'] = 'bay';
  return willing.filter(slot => !dead(c, slot));
}

function serviceLoss(c: LongCtx): boolean {
  const coach = service(c);
  if (coach && coach.health > 0) { if (c.run.text.ride !== 'van') c.run.values.coachHealth = coach.health; return false; }
  if (!c.run.flags.replacement) {
    c.run.flags.replacement = true; c.run.text.ride = 'van';
    say(c, 'le14.shared.vehicle-loss', { urgent: true });
    for (const slot of RIDERS) { const actor = who(c, slot); if (actor?.mode === 'riding') { alight(c, actor); setRide(c, slot, ride(c, slot) === 'aboard' ? 'wait' : ride(c, slot)); } }
    const van = car(c, 'van', 'union-panel', offset(coach ?? c.s.player, 6, 0), coach?.heading ?? 0);
    if (van) { note(c, 'The coach was disabled. A six-seat depot van carries the people who still want to ride.'); return false; }
  }
  note(c, 'With no seats left that fit the group, Etta split the handoff at a safe stop.');
  conclude(c, 'last_loop_only'); return true;
}

function boarding(c: LongCtx, dt: number): void {
  const coach = service(c);
  if (!coach) return;
  const clear = c.s.wanted.phase === 'clear';
  for (const slot of RIDERS) {
    const actor = who(c, slot), state = ride(c, slot);
    if (!actor || actor.health <= 0) continue;
    if (actor.mode === 'riding') {
      // Under pursuit, passengers choose a safe exit as soon as the coach stops.
      if (!clear && stopped(coach) && alight(c, actor, coach)) { setRide(c, slot, 'wait'); if (!c.run.flags.scattered) { c.run.flags.scattered = true; note(c, 'With police behind the coach, the passengers got off at the first stop.'); } }
      continue;
    }
    if (state !== 'wait' && state !== 'aboard') continue;
    if (!clear || !driving(c) || gap(actor, coach) > 34) { actor.moving = false; continue; }
    if (stopped(coach) && gap(actor, coach) < 6) {
      actor.mode = 'riding'; actor.vehicleId = coach.id; actor.moving = false; setRide(c, slot, 'aboard');
      continue;
    }
    if (stopped(coach)) walk(c, actor, coach, dt, 1.9, 1.5); else actor.moving = false;
  }
}

/** Arrival at the next stop: riders bound here step off and walk to the pad. */
function arrive(c: LongCtx, dt: number): string | null {
  const stops = route(c), leg = c.run.values.leg ?? 0, key = stops[leg];
  const coach = service(c);
  if (!key || !coach || !driving(c) || !stopped(coach) || gap(coach, STOPS[key].road) > 12) { c.run.values.dwell = 0; return null; }
  c.run.values.dwell = (c.run.values.dwell ?? 0) + dt;
  if (c.run.values.dwell < 1.2 || aboard(c).some(slot => who(c, slot)?.mode !== 'riding')) return null;
  c.run.values.dwell = 0; c.run.values.leg = leg + 1;
  for (const slot of aboard(c)) {
    if (c.run.text[`dest.${slot}`] !== key) continue;
    const actor = who(c, slot);
    if (actor && alight(c, actor, coach)) { setRide(c, slot, `off:${key}`); note(c, `${first(slot, c)} got off at ${STOPS[key].name}.`); }
  }
  return key;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  const killed = [...RIDERS, 'hollis'].find(slot => dead(c, slot));
  if (killed) { say(c, 'le14.end.journey_harmed'); conclude(c, 'journey_harmed'); return; }
  if (serviceLoss(c)) return;
  // The scene is wherever the coach is: at a stop it is that stop's pavement, where a pause sets everyone down.
  // Threats and chases are measured from it too.
  {
    const v = service(c), stop = v && Object.values(STOPS).find(p => gap(v, p.road) < 25);
    if (v && v.health > 0) c.run.origin = stop ? { ...stop.pad } : { x: Math.round(v.x * 10) / 10, z: Math.round(v.z * 10) / 10 };
  }
  boarding(c, dt);
  for (const slot of RIDERS) {
    const state = ride(c, slot);
    if (!state.startsWith('off:')) continue;
    const actor = who(c, slot), stop = STOPS[state.slice(4)];
    if (actor && stop && actor.mode !== 'riding') walk(c, actor, stop.pad, dt, 1.5, .8);
  }
  if (c.s.wanted.phase !== 'clear') return;
  const stage = stageName(c), ep = c.run.episode;
  if (ep === 0) stepOne(c, stage, dt);
  else if (ep === 1) stepTwo(c, stage, dt);
  else stepThree(c, stage, dt);
}

function stepOne(c: LongCtx, stage: string, dt: number): void {
  if (stage === 'board') {
    const waiting = RIDERS.filter(slot => ride(c, slot) === 'wait' && alive(c, slot));
    c.run.progress = .2 + (4 - waiting.length) * .04;
    if (!waiting.length && aboard(c).every(slot => who(c, slot)?.mode === 'riding')) {
      say(c, 'le14.v1.board'); c.run.values.leg = 0; goto(c, 'leg');
    }
  } else if (stage === 'leg' || stage === 'fare' || stage === 'finish') {
    const reached = arrive(c, dt);
    const leg = c.run.values.leg ?? 0;
    c.run.progress = .35 + leg * .15;
    if (!reached) return;
    if (stage === 'leg') {
      // First stop: plans change at a safe stop, and both decisions are honored.
      for (const slot of ['dot', 'yara'] as const) {
        const actor = who(c, slot), coach = service(c);
        if (actor?.mode === 'riding' && coach && alight(c, actor, coach)) setRide(c, slot, `off:${reached}`);
      }
      c.run.text.exits = `dot@${reached},yara@${reached}`;
      say(c, 'le14.v1.first-stop'); say(c, 'le14.v1.pay'); say(c, 'le14.v1.fare');
      c.run.text.farebox = 'bram'; c.run.flags.bramDisclosed = true;
      note(c, `Dot stayed at ${STOPS[reached].name} with a friend; Yara asked for the earlier exit there.`);
      note(c, 'Bram took the farebox to force Etta to keep running. Nobody could pay.');
      goto(c, 'fare');
    } else if (stage === 'fare') {
      const bram = who(c, 'bram'), coach = service(c);
      if (bram?.mode === 'riding' && coach) alight(c, bram, coach);
      setRide(c, 'bram', 'door');
      say(c, 'le14.v1.stop'); goto(c, 'demand');
    } else if (reached === 'bay') {
      const coach = service(c);
      for (const slot of aboard(c)) { const actor = who(c, slot); if (actor && coach) { alight(c, actor, coach); setRide(c, slot, 'off:bay'); } }
      say(c, 'le14.v1.finish');
      const custody = c.run.text.farebox === 'kian' ? 'Kian holds the farebox, disclosed, until they meet again'
        : c.run.text.backedDemand ? 'Bram handed the farebox back after Kian backed his demand' : 'The farebox is back with Etta';
      chapterEnd(c, `Stop order: ${(c.run.text.order ?? '').split(',').map(key => STOPS[key]?.name).join(' → ')}. ${custody}. Etta will talk about tomorrow at the bay.`);
    }
  }
}

function stepTwo(c: LongCtx, stage: string, dt: number): void {
  if (stage !== 'trial') return;
  const coach = service(c);
  if (c.run.text.trial === 'boarding') {
    const ready = ['dot', 'bram'].filter(slot => alive(c, slot)).every(slot => who(c, slot)?.mode === 'riding');
    if (ready) { c.run.text.route = 'clinic'; c.run.values.leg = 0; c.run.text.trial = 'driving'; }
  } else if (c.run.text.trial === 'driving') {
    const reached = arrive(c, dt);
    if (reached === 'clinic') {
      for (const slot of ['dot', 'bram']) { const actor = who(c, slot); if (actor?.mode === 'riding' && coach) { alight(c, actor, coach); setRide(c, slot, 'off:clinic'); } }
      say(c, 'le14.v2.trial-transfer');
      note(c, 'The short loop reached the clinic. Said in advance: the Thursday lift leaves before the bus arrives, so that connection is missed.');
      c.run.text.trial = 'transfer';
    }
  } else if (c.run.text.trial === 'transfer') {
    for (const slot of ['dot', 'bram']) { const actor = who(c, slot); if (actor) { walk(c, actor, offset(LIFT_SPOT, slot === 'dot' ? -1 : 1, 0), dt, slot === 'dot' ? 1 : 1.5, .6); setRide(c, slot, 'off:lift'); } }
  }
  c.run.progress = .5 + (c.run.text.trial === 'transfer' ? .1 : 0);
}

function stepThree(c: LongCtx, stage: string, dt: number): void {
  if (stage === 'board') {
    const waiting = RIDERS.filter(slot => ride(c, slot) === 'wait' && alive(c, slot));
    c.run.progress = .2;
    if (!waiting.length && aboard(c).every(slot => who(c, slot)?.mode === 'riding')) { say(c, 'le14.v3.board'); goto(c, 'route'); }
  } else if (stage === 'route') {
    const reached = arrive(c, dt);
    c.run.progress = .3 + (c.run.values.leg ?? 0) * .18;
    if (reached && ride(c, 'yara') === `off:${reached}`) say(c, 'le14.v3.destination');
    if (reached === 'clinic' && c.run.text.plan === 'community_lifts') {
      say(c, 'le14.v3.transfer');
      for (const slot of ['dot', 'yara', 'bram']) if (ride(c, slot) === 'off:clinic') setRide(c, slot, 'off:lift');
      note(c, 'At the clinic, the riders walked with Bram to the lift spot.');
    }
    if (reached === 'bay') {
      const coach = service(c);
      const etta = who(c, 'etta');
      if (etta?.mode === 'riding' && coach) { alight(c, etta, coach); setRide(c, 'etta', 'off:bay'); }
      goto(c, 'handover');
    }
  }
  if (c.run.text.plan === 'operator_contract') {
    const bram = who(c, 'bram');
    if (bram && bram.health > 0) walk(c, bram, offset(STOPS.bay.pad, 22, -2), dt, 1.3, .8);
  }
}

function use(c: LongCtx, id: string): void {
  const stage = stageName(c), ep = c.run.episode;
  if (ep === 0) {
    if (stage === 'meet' && (id === 'ask-bram' || id === 'ask-dot')) {
      c.run.flags[id] = true; say(c, `le14.v1.meet-${id.slice(4)}`);
      if (c.run.flags['ask-bram'] && c.run.flags['ask-dot'] || dead(c, 'dot') || dead(c, 'bram')) goto(c, 'order');
    } else if (stage === 'order' && (id === 'mill-first' || id === 'dock-first')) {
      decide(c, `order-${id}`, () => {
        const order = id === 'mill-first' ? ['mill', 'dock', 'bay'] : ['dock', 'mill', 'bay'];
        c.run.text.order = order.slice(0, 2).join(','); c.run.text.route = order.join(',');
        say(c, 'le14.v1.order'); note(c, `Stop order on the board: ${order.slice(0, 2).map(key => STOPS[key].name).join(', then ')}.`);
        goto(c, 'board');
      });
    } else if (stage === 'demand' && ['surrender', 'hold', 'back'].includes(id)) {
      decide(c, `farebox-${id}`, () => {
        say(c, `le14.v1.${id}`);
        if (id === 'surrender') { c.run.text.farebox = 'etta'; note(c, 'Bram surrendered the farebox to Etta.'); }
        else if (id === 'hold') { c.run.text.farebox = 'kian'; note(c, 'Kian holds the farebox, untouched and disclosed, pending a proper meeting.'); }
        else {
          c.run.flags.backedDemand = true; c.run.text.farebox = 'etta';
          c.run.text.route = ['clinic', 'bay'].join(','); c.run.values.leg = 0;
          note(c, "Kian knowingly backed Bram's demand. Etta objected and drove the extra stop under protest.");
        }
        if (id !== 'back') { c.run.text.route = 'bay'; c.run.values.leg = 0; }
        setRide(c, 'bram', 'wait'); c.run.text['dest.bram'] = 'bay';
        goto(c, 'finish');
      });
    }
    return;
  }
  if (ep === 1) {
    if (stage === 'table' && id === 'old-board') { say(c, 'le14.v2.board'); goto(c, 'pads'); }
    else if (stage === 'pads' && (id === 'pad-clinic' || id === 'pad-lane')) {
      c.run.flags[id] = true; say(c, `le14.v2.${id}`);
      note(c, id === 'pad-clinic' ? 'The clinic pad fits the coach; the door lands on the curb.' : 'The lane pad would force the coach to reverse across a junction.');
      if (c.run.flags['pad-clinic'] && c.run.flags['pad-lane']) goto(c, 'signs');
    } else if (stage === 'signs') {
      if (id === 'sign-take') { c.run.flags.carrySign = true; if (!c.run.flags.signsSaid) { c.run.flags.signsSaid = true; say(c, 'le14.v2.signs'); } }
      else if ((id === 'sign-a' || id === 'sign-b') && c.run.flags.carrySign) { c.run.flags.carrySign = false; c.run.flags[id] = true; }
      if (c.run.flags['sign-a'] && c.run.flags['sign-b']) { note(c, 'Two trial stop signs stand where people would actually wait.'); goto(c, 'truth'); }
    } else if (stage === 'truth' && (id === 'yara' || id === 'bram')) {
      c.run.flags[`heard.${id}`] = true; say(c, id === 'yara' ? 'le14.v2.choice' : 'le14.v2.coercion');
      if (id === 'yara') note(c, 'Yara: she signed nothing, rode a bus, and wants a ride out, not a cause.');
      else note(c, 'Bram counted unwilling passengers as supporters when he took the box.');
      if ((c.run.flags['heard.yara'] || dead(c, 'yara')) && (c.run.flags['heard.bram'] || dead(c, 'bram'))) {
        say(c, 'le14.v2.trial-short'); c.run.text.trial = 'boarding';
        for (const slot of ['dot', 'bram']) setRide(c, slot, 'wait');
        c.run.text['dest.dot'] = 'clinic'; c.run.text['dest.bram'] = 'clinic';
        goto(c, 'trial');
      }
    } else if (stage === 'trial' && c.run.text.trial === 'transfer' && (id === 'vol-dot' || id === 'vol-bram')) {
      c.run.flags[id] = true; say(c, `le14.v2.volunteer-${id.slice(4)}`);
      if (id === 'vol-bram') { c.run.text.volunteers = 'bram'; note(c, 'Bram volunteered to drive lifts on Tuesdays and Thursdays.'); }
      else note(c, 'Dot refused a rota she could not keep. Sundays, maybe.');
      if ((c.run.flags['vol-dot'] || dead(c, 'dot')) && (c.run.flags['vol-bram'] || dead(c, 'bram'))) {
        say(c, 'le14.v2.routes'); c.run.text.trial = 'done'; goto(c, 'farebox');
      }
    } else if (stage === 'farebox') {
      if (id === 'return-box' || id === 'custody') {
        decide(c, id, () => {
          say(c, id === 'return-box' ? 'le14.v2.return-box' : 'le14.v2.custody');
          c.run.text.farebox = id === 'return-box' ? 'hollis' : 'kian-disclosed';
          note(c, id === 'return-box' ? 'Kian returned the farebox to Hollis, every coin counted.' : 'Kian keeps the farebox in disclosed custody until the route is settled.');
        });
      } else if (id === 'honest' || id === 'fabricated') {
        decide(c, `support-${id}`, () => {
          c.run.text.supportTruth = id;
          if (id === 'fabricated') { say(c, 'le14.v2.fake-support'); note(c, 'Kian told Hollis everyone backed his route. Etta was not there to hear it.'); }
          else note(c, 'Kian told Hollis plainly who supported what, including who did not.');
          goto(c, 'plan');
        });
      }
    } else if (stage === 'plan' && id.startsWith('plan-')) {
      const key = id.slice(5);
      decide(c, `plan-${key}`, () => {
        c.run.text.plan = key;
        say(c, key === 'limited_public_route' ? 'le14.v2.plan-limited' : key === 'community_lifts' ? 'le14.v2.plan-lifts' : 'le14.v2.plan-operator');
        note(c, `Feasible plan: ${PLANS[key].label}.`);
        chapterEnd(c, `${PLANS[key].label} agreed, with its dissent on record. ${c.run.text.supportTruth === 'fabricated' ? 'Hollis believes everyone backs his route.' : 'Hollis knows who actually agreed.'}`);
      });
    }
    return;
  }
  if (stage === 'recap' && id === 'ready') { goto(c, 'board'); return; }
  if (stage === 'handover') {
    if (id === 'box' && (c.run.text.farebox === 'kian' || c.run.text.farebox === 'kian-disclosed')) {
      c.run.text.farebox = 'etta'; say(c, 'le14.v3.box'); note(c, 'Kian returned the farebox to Etta.');
    } else if (id === 'lift-board') { c.run.flags.liftBoard = true; note(c, 'The handwritten lift board is pinned where the riders can use it.'); }
    else if (id === 'keys') { c.run.flags.keysReturned = true; note(c, "Kian returned the coach keys to Hollis."); }
    const plan = c.run.text.plan ?? 'limited_public_route';
    const done = (plan !== 'community_lifts' || c.run.flags.liftBoard) && (plan !== 'operator_contract' || c.run.flags.keysReturned)
      && !['kian', 'kian-disclosed'].includes(c.run.text.farebox ?? '');
    if (done) {
      say(c, 'le14.v3.last-stop');
      const fabricated = plan === 'operator_contract' && c.run.text.supportTruth === 'fabricated';
      say(c, fabricated ? 'le14.end.operator_contract-fabricated' : `le14.end.${plan}`);
      if (fabricated) note(c, 'Etta told Hollis the support Kian claimed was never there.');
      conclude(c, plan);
    }
  }
}

function policy(c: LongCtx) {
  const coach = service(c);
  return aboard(c).some(slot => who(c, slot)?.mode === 'riding') && coach && !stopped(coach) ? 'atomic' as const : 'suspend' as const;
}
function warning(c: LongCtx): string {
  return c.run.text.farebox === 'kian' || c.run.text.farebox === 'kian-disclosed'
    ? 'Etta finishes the loop alone and sets everyone down where they agreed. You hand the farebox to her, and the route ends there.'
    : 'Etta finishes the loop alone and sets everyone down where they agreed. The route ends there.';
}
function withdraw(c: LongCtx): void {
  const coach = service(c);
  for (const slot of RIDERS) { const actor = who(c, slot); if (actor?.mode === 'riding' && coach) alight(c, actor, coach); }
  if (c.run.text.farebox === 'kian' || c.run.text.farebox === 'kian-disclosed') { c.run.text.farebox = 'etta'; note(c, 'Kian handed the farebox to Etta before leaving.'); }
  say(c, 'le14.end.last_loop_only');
  conclude(c, 'last_loop_only');
}

// ── Presentation ────────────────────────────────────────────────────────────
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, memory = run ?? record, ep = v.episode, bay = v.meta.chapters[0].at;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = record?.long?.terminal || record?.long?.ending || '';
  const board = offset(bay, BOARD[0], BOARD[1]);
  const plan = memory?.text.plan;
  const boardVariant = completed ? ending : plan ?? (memory?.text.order ? 'ordered' : 'old');
  const boardLabel = completed ? (ending === 'community_lifts' ? 'Lift board · handwritten' : ending === 'operator_contract' ? 'Official stop board'
    : ending === 'limited_public_route' ? 'Stop board · four stops, limits written' : 'Stop board') : 'Route board';
  props.push(prop('board', 'stop-board', boardLabel, board, { variant: boardVariant, heading: Math.PI }));
  if (ep === 1 || completed) props.push(prop('table', 'picnic-seat', "Hollis's table", offset(bay, TABLE[0], TABLE[1])));
  if (memory?.flags['sign-a']) props.push(prop('sign-a', 'stop-sign', 'Trial stop', SIGN_A));
  if (memory?.flags['sign-b']) props.push(prop('sign-b', 'stop-sign', 'Trial stop', SIGN_B));
  for (const [key, stop] of Object.entries(STOPS)) if (key !== 'bay' && key !== 'lift') props.push(prop(`pad-${key}`, 'stop-pad', stop.name, stop.pad, { heading: Math.PI / 2 }));
  if (memory?.text.farebox === 'kian' || memory?.text.farebox === 'kian-disclosed') props.push(prop('farebox', 'farebox', 'Farebox · held by Kian', offset(bay, -6, -1), { scale: .8 }));
  // Ending crowds reflect actual participation; nobody excluded appears celebrating.
  const present = (slot: string): boolean => !(memory?.text[`fate.${slot}`] === 'dead');
  if (!run) {
    if (completed) {
      const crowd: string[] = ending === 'limited_public_route' ? ['etta', 'dot'] : ending === 'community_lifts' ? ['bram', 'etta'] : ending === 'operator_contract' ? ['yara', 'hollis'] : ['etta'];
      crowd.filter(present).forEach((slot, i) => { const view = cast(v, slot, offset(board, 1.5 + i * 1.4, 1.4)); if (view) actors.push(view); });
      if (ending === 'operator_contract') { const bram = cast(v, 'bram', offset(bay, 20, -2), { heading: Math.PI / 2 }); if (bram && present('bram')) actors.push(bram); }
    } else for (const slot of ['etta']) { const view = cast(v, slot, offset(bay, WAIT[slot][0], WAIT[slot][1])); if (view) actors.push(view); }
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  for (const slot of [...RIDERS, 'hollis']) { const actor = who({ s: v.s, run }, slot); if (actor) { const view = cast(v, slot, actor); if (view) actors.push(view); } }
  const c = { ...v, run } as unknown as LongCtx, stage = v.chapter.stages[run.stage] ?? '';
  const T = (id: string, label: string, p: Vec2, r = 3) => targets.push(target(id, label, p, r));
  const marker = (id: string, label: string, p: Vec2) => targets.push(target(id, label, p, .01, true));
  const coach = vehicle(c, run.text.ride === 'van' ? 'van' : 'coach');
  const inCoach = !!coach && v.s.player.vehicleId === coach.id;
  const nextStop = () => { const key = (run.text.route ?? '').split(',').filter(Boolean)[run.values.leg ?? 0]; return key ? STOPS[key] : undefined; };
  let phase = v.chapter.directions, pressure: string | undefined;
  const manifest = RIDERS.filter(slot => run.text[`ride.${slot}`] === 'aboard').map(slot => first(slot, v)).join(', ');
  if (manifest) pressure = `Aboard: ${manifest}`;
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police nearby. The passengers have stepped off. Lose them, then come back.', progress: run.progress, props, actors, targets, pressure };
  const boardStage = (label: string) => {
    if (!inCoach && coach) marker('coach', 'Get in the coach', coach);
    phase = inCoach ? 'Hold at the bay while the passengers who agreed step aboard.' : label;
  };
  const driveStage = () => {
    const stop = nextStop();
    if (stop) marker('stop', stop.name, stop.road);
    if (!inCoach && coach) marker('coach', 'Back to the coach', coach);
    phase = stop ? `Drive to ${stop.name} and stop where the door fits.` : phase;
  };
  if (ep === 0) {
    if (stage === 'meet') {
      for (const slot of ['bram', 'dot']) { const actor = who(c, slot); if (actor && !run.flags[`ask-${slot}`]) T(`ask-${slot}`, `Ask where they're going · ${first(slot, v)}`, actor); }
      phase = 'Meet the passengers. Each one has somewhere to be.';
    } else if (stage === 'order') {
      T('mill-first', 'Board · Mill stop first', offset(board, -1.3, 1.6), 1.1);
      T('dock-first', 'Board · Dairy dock first', offset(board, 1.3, 1.6), 1.1);
      phase = 'Set the stop order on the board.';
    } else if (stage === 'board') boardStage('Get in the coach. Etta works the door.');
    else if (stage === 'leg' || stage === 'fare' || stage === 'finish') {
      driveStage();
      if (stage === 'fare') phase = 'Bram has the farebox. Etta wants the next safe bay.';
      if (stage === 'finish' && nextStop() === STOPS.bay) phase = 'Bring the coach back to Latchford.';
    } else if (stage === 'demand') {
      const bram = who(c, 'bram');
      if (bram) {
        T('surrender', 'Ask Bram to give it back', offset(bram, -1.4, 0), 1.1);
        T('hold', 'Offer to hold it till a meeting', offset(bram, 0, 1.3), 1.1);
        T('back', 'Back his demand (coercion)', offset(bram, 1.4, 0), 1.1);
      }
      phase = 'The door is open. Decide what happens to the farebox.';
    }
  } else if (ep === 1) {
    if (stage === 'table') { const etta = who(c, 'etta'); if (etta) T('old-board', 'Look at the old board · Etta', etta); phase = 'Hollis has his route on the table. Etta brought the old one.'; }
    else if (stage === 'pads') {
      if (!run.flags['pad-clinic']) T('pad-clinic', 'Check the clinic pad', STOPS.clinic.pad);
      if (!run.flags['pad-lane']) T('pad-lane', 'Check the lane pad', LANE_PAD);
      phase = 'Walk the proposed stop pads and check the turning space.';
    } else if (stage === 'signs') {
      if (!run.flags.carrySign && !(run.flags['sign-a'] && run.flags['sign-b'])) T('sign-take', 'Take a trial stop sign', offset(bay, TABLE[0] + 1.6, TABLE[1]));
      if (run.flags.carrySign) { if (!run.flags['sign-a']) T('sign-a', 'Plant it by the clinic', SIGN_A); if (!run.flags['sign-b']) T('sign-b', 'Plant it at the bay', SIGN_B); }
      phase = 'Place two trial stop signs where people would really wait.';
    } else if (stage === 'truth') {
      for (const slot of ['yara', 'bram']) { const actor = who(c, slot); if (actor && !run.flags[`heard.${slot}`]) T(slot, `Hear them out · ${first(slot, v)}`, actor); }
      phase = 'Hear what Yara and Bram actually agreed to.';
    } else if (stage === 'trial') {
      if (run.text.trial === 'boarding') boardStage('Get in the coach for the short trial loop.');
      else if (run.text.trial === 'driving') driveStage();
      else if (run.text.trial === 'transfer') {
        for (const slot of ['dot', 'bram']) { const actor = who(c, slot); if (actor && !run.flags[`vol-${slot}`]) T(`vol-${slot}`, `Ask about a lift rota · ${first(slot, v)}`, actor); }
        phase = 'Walk the transfer with them, then ask who can keep a rota.';
      }
    } else if (stage === 'farebox') {
      const hollis = who(c, 'hollis');
      if (hollis) {
        const holding = run.text.farebox === 'kian';
        if (holding) { T('return-box', 'Return the farebox · Hollis', offset(hollis, -1.3, 0), 1.1); T('custody', 'Keep it, disclosed', offset(hollis, 1.3, 0), 1.1); }
        else { T('honest', 'Tell Hollis what people said', offset(hollis, -1.3, 0), 1.1); T('fabricated', 'Tell him everyone backs his route', offset(hollis, 1.3, 0), 1.1); }
      }
      phase = run.text.farebox === 'kian' ? 'You still hold the farebox.' : 'Hollis asks who really supports what.';
    } else if (stage === 'plan') {
      const hollis = who(c, 'hollis');
      const lifts = run.text.volunteers?.includes('bram') && alive(c, 'bram');
      if (hollis) {
        T('plan-limited_public_route', 'Plan · Limited public route', offset(hollis, -1.6, 1), 1.1);
        if (lifts) T('plan-community_lifts', 'Plan · Community lifts', offset(hollis, 0, 1.6), 1.1);
        T('plan-operator_contract', "Plan · Hollis's route", offset(hollis, 1.6, 1), 1.1);
      }
      phase = 'Settle one feasible plan. The dissent stays on the record.';
      if (!lifts) pressure = 'No willing lift drivers: lifts are not on the table.';
    }
  } else {
    if (stage === 'recap') { const etta = who(c, 'etta'); if (etta) T('ready', 'Ready · Etta', etta); phase = 'Etta and Hollis are at the bay.'; }
    else if (stage === 'board') boardStage('Get in. Only the people who agreed are riding.');
    else if (stage === 'route') driveStage();
    else if (stage === 'handover') {
      const etta = who(c, 'etta'), hollis = who(c, 'hollis');
      const holding = run.text.farebox === 'kian' || run.text.farebox === 'kian-disclosed';
      if (holding && etta) T('box', 'Return the farebox · Etta', etta);
      if (run.text.plan === 'community_lifts' && !run.flags.liftBoard) T('lift-board', 'Pin the lift board', offset(board, 0, 1.4));
      if (run.text.plan === 'operator_contract' && !run.flags.keysReturned && hollis) T('keys', 'Hand the keys to Hollis', hollis);
      if (!targets.length && etta) T('box', 'Last word · Etta', etta);
      phase = 'Hand the service over.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

const STOP_AT: Record<string, string> = { mill: 'the Mill stop', dock: 'the Dairy dock', clinic: 'the Clinic stop' };
/** A route paused away from the bay waits at its stop, or wherever the coach was parked. */
function where(c: LongCtx): string | undefined {
  const v = service(c);
  if (!v || gap(v, STOPS.bay.road) < 30) return undefined;
  const stop = Object.keys(STOP_AT).find(key => gap(v, STOPS[key].road) < 25);
  return stop ? STOP_AT[stop] : c.run.text.ride === 'van' ? 'the parked van' : 'the parked coach';
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, where,
  eligible: () => true,
  cast: () => [...RIDERS, 'hollis'],
});
