import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alive, at, cast, chapterEnd, conclude, dead, decide, escort, face, gap, goto, near, note, notice, offset, person, prop, say,
  stageIs, stageName, target, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareRun, RareTarget } from '../../rare-types';
import type { Vec2 } from '../types';

/**
 * LE04 — The Light We Owe. One borrowed generator, four uses, only two loads at once.
 * Facts: loads, rotation, spareTruthKnown, celiaAccountPublic, operators, cond.rig, terms, cycles.
 */
const ID = 'LE04';
const STATIONS = ['cold', 'repair', 'meal', 'notice'] as const;
type Station = typeof STATIONS[number];
const LABEL: Record<Station, string> = { cold: 'Cold room', repair: 'Repair table', meal: 'Meal table', notice: 'Notice light' };
const KIND: Record<Station, string> = { cold: 'cold-room', repair: 'repair-table', meal: 'meal-table', notice: 'notice-light' };
// Court layout relative to the frontage anchor (40, -338); everything stays inside the open court.
const COURT: Record<string, [number, number]> = {
  rig: [0, -18], cold: [-12, -31], repair: [12, -31], meal: [-11, -9], notice: [11, -9], board: [12, -14],
  standStart: [2, -5], standSpot: [-12, -19], coverA: [-6, -24], coverB: [6, -24], street: [0, 7],
  spare: [-2, 3], chair: [-8, -7], celia: [3, -16], mads: [-9, -28], nuri: [9, -28], collector: [-4, -6],
};
const MARKET: Record<string, [number, number]> = {
  spare: [-10, -12], mads: [-6, -8], celia: [6, -4], collector: [12, -18],
};
const ROTATIONS: Record<string, { label: string; phases: Station[][] }> = {
  'cold-nights': { label: 'Cold room nights', phases: [['meal', 'cold'], ['repair', 'notice'], ['cold', 'notice']] },
  'tables-first': { label: 'Tables first', phases: [['meal', 'repair'], ['repair', 'notice'], ['cold', 'notice']] },
  alternate: { label: 'Alternate evenings', phases: [['meal', 'cold'], ['repair', 'cold'], ['notice', 'repair']] },
};
const LEASE_PHASES: Station[][] = [['meal'], ['repair'], ['notice']];
const PHASE_NAMES = ['Dinner', 'Mending', 'Late stock'];
const PHASE = 30, LEAD = 12;

const court = (c: { run: { origin: Vec2 } } | Vec2, key: string): Vec2 => {
  const origin = 'run' in c ? c.run.origin : c, [x, z] = COURT[key];
  return offset(origin, x, z);
};
const market = (c: LongCtx, key: string): Vec2 => at(c, MARKET[key][0], MARKET[key][1]);
const loads = (memory: { text: Record<string, string> }): Station[] =>
  (memory.text.loads ?? '').split(',').filter((key): key is Station => (STATIONS as readonly string[]).includes(key));
const operators = (memory: { text: Record<string, string> }): string[] => (memory.text.operators ?? '').split(',').filter(Boolean);
const leased = (memory: { text: Record<string, string> }): boolean => memory.text.terms === 'private_lease';
const capacity = (memory: { text: Record<string, string> }): number => leased(memory) ? 1 : 2;

function setLoads(c: LongCtx, next: Station[]): void {
  c.run.text.loads = next.join(',');
  c.run.values.stable = 0;
}
function toggle(c: LongCtx, station: Station): void {
  if (c.run.flags.tripped) { notice(c, 'The rig has tripped. Pull the red handle on the rig to reset it.'); return; }
  if (leased(c.run) && station === 'cold') { notice(c, "The cold room runs on the traders' leased feed now."); return; }
  const current = loads(c.run);
  if (current.includes(station)) { setLoads(c, current.filter(key => key !== station)); return; }
  const next = [...current, station];
  const counted = next.filter(key => !(leased(c.run) && key === 'cold'));
  if (counted.length > capacity(c.run)) {
    c.run.flags.tripped = true; setLoads(c, []);
    c.run.values.trips = (c.run.values.trips ?? 0) + 1;
    say(c, 'le04.v1.trip');
    notice(c, `Three loads tripped the rig. Every board is dark until the reset.`);
    return;
  }
  setLoads(c, next);
}
/** Where each named adult goes, given what is actually lit. Configuration changes what people do. */
function homes(origin: Vec2, memory: RareRun | { text: Record<string, string>; flags: Record<string, boolean> }): Record<string, Vec2> {
  const lit = loads(memory);
  return {
    celia: lit.includes('notice') ? court(origin, 'board') : court(origin, 'celia'),
    mads: lit.includes('cold') ? offset(court(origin, 'cold'), 1.6, 1.4) : court(origin, 'mads'),
    nuri: lit.includes('repair') ? offset(court(origin, 'repair'), -1.4, 1.2) : lit.includes('meal') ? offset(court(origin, 'meal'), 1.5, .2) : court(origin, 'nuri'),
  };
}

function setup(c: LongCtx, fresh: boolean): boolean {
  const ep = c.run.episode;
  if (ep === 1 && !['return', 'trial', 'operators', 'break'].includes(stageName(c))) {
    person(c, 'celia', market(c, 'celia'), Math.PI);
    person(c, 'mads', market(c, 'mads'), Math.PI / 2);
    if (!c.run.flags.collectorDead && !dead(c, 'collector')) person(c, 'collector', market(c, 'collector'), -Math.PI / 2);
  } else {
    const origin = ep === 1 ? c.meta.chapters[0].at : c.run.origin, home = homes(origin, c.run);
    if (ep === 1) {
      // The court part of chapter two: whoever came back with Mara stands at the court.
      for (const slot of ['celia', 'mads'] as const) if (!who(c, slot)) person(c, slot, home[slot]);
    } else {
      person(c, 'celia', home.celia, Math.PI);
      person(c, 'mads', home.mads, Math.PI);
    }
    person(c, 'nuri', home.nuri, Math.PI);
    if (ep === 0 && stageIs(c, 'claim') || ep === 2 && c.run.text.terms === 'capacity_sold' && !dead(c, 'collector'))
      person(c, 'collector', offset(c.run.origin, COURT.collector[0], COURT.collector[1]), 0);
  }
  if (fresh) {
    c.run.values['cond.rig'] ??= c.record.values['cond.rig'] ?? 100;
    if (ep === 0) { c.run.text.loads = ''; note(c, 'The court generator can run two loads at once. A third trips it.'); }
    if (ep === 1) note(c, 'Mads asked Mara to the market to explain something before anyone else did.');
    if (ep === 2) note(c, `Operators who agreed: ${operators(c.run).map(slot => c.meta.cast[slot]?.name.split(' ')[0]).join(', ') || 'none'}.`);
  }
  return true;
}

function harmGate(c: LongCtx): boolean {
  for (const slot of ['celia', 'mads', 'nuri']) if (dead(c, slot)) { conclude(c, 'court_harmed'); return true; }
  if (dead(c, 'collector') && !c.run.flags.collectorDead) {
    c.run.flags.collectorDead = true;
    note(c, c.run.flags.offerHeard ? "The Hookline collector was killed. Hookline's standing offer is still on paper." : 'The Hookline collector was killed.');
  }
  // A wrecked rig ends the story unless the traders' lease already covers a replacement.
  if ((c.run.values['cond.rig'] ?? 100) <= 0) {
    if (leased(c.run) && !c.run.flags.replacement) {
      c.run.flags.replacement = true; c.run.values['cond.rig'] = 70;
      say(c, 'le04.shared.object-loss'); note(c, "The rig was wrecked; the traders' lease paid for a replacement unit.");
      return false;
    }
    say(c, 'le04.shared.object-loss'); conclude(c, 'rig_lost'); return true;
  }
  return false;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  const stage = stageName(c), ep = c.run.episode, origin = ep === 1 ? c.meta.chapters[0].at : c.run.origin;
  if (ep !== 1 || ['trial', 'operators', 'break'].includes(stage)) wear(c, 'rig', court(origin, 'rig'), dt);
  // Volunteers stop while a weapon is out; nobody is forced back to work.
  const working = !c.run.flags.threat && c.s.wanted.phase === 'clear';
  if (ep !== 1 || ['trial', 'operators', 'break'].includes(stage)) {
    const home = homes(origin, c.run);
    for (const slot of ['celia', 'mads', 'nuri']) {
      const actor = who(c, slot);
      if (!actor || actor.health <= 0 || actor.mode === 'riding') continue;
      if (!working) { actor.moving = false; face(actor, c.s.player); continue; }
      if (!walk(c, actor, home[slot], dt, 1.5, .6)) continue;
      face(actor, court(origin, slot === 'mads' ? 'cold' : slot === 'nuri' ? 'repair' : 'rig'));
    }
  }
  if (!working) return;
  if (ep === 0) stepOne(c, dt);
  else if (ep === 1) stepTwo(c, dt);
  else stepThree(c, dt);
}

function stepOne(c: LongCtx, dt: number): void {
  const stage = stageName(c);
  if (stage === 'switch') {
    const lit = loads(c.run);
    c.run.progress = .25 + lit.length * .1;
    if (lit.length === 2 && !c.run.flags.tripped) {
      c.run.values.stable = (c.run.values.stable ?? 0) + dt;
      if (c.run.values.stable >= 6) {
        say(c, 'le04.v1.first-light');
        note(c, `First steady pair: ${lit.map(key => LABEL[key]).join(' and ')}.`);
        goto(c, 'path');
      }
    }
  } else if (stage === 'claim') {
    const collector = who(c, 'collector');
    if (collector && !c.run.flags.claimHeard) walk(c, collector, court(c, 'collector'), dt, 1.6, .5);
  } else if (stage === 'rotation' || stage === 'evening') {
    const collector = who(c, 'collector');
    if (collector && collector.health > 0 && walk(c, collector, court(c, 'street'), dt, 1.7, .8)) {
      c.s.peds = c.s.peds.filter(actor => actor !== collector);
      c.run.actors = c.run.actors.filter(id => id !== collector.id);
    }
    if (stage === 'evening') {
      c.run.values.evening = (c.run.values.evening ?? 0) + dt;
      c.run.progress = .85 + Math.min(.15, c.run.values.evening / 120);
      if (c.run.values.evening >= 18) chapterEnd(c, `The court ran its first agreed pair of loads under the "${ROTATIONS[c.run.text.rotation]?.label ?? 'temporary'}" rotation. Hookline says the generator is theirs.`);
    }
  }
}

function stepTwo(c: LongCtx, dt: number): void {
  const stage = stageName(c);
  if (stage === 'return') {
    const celia = who(c, 'celia'), mads = who(c, 'mads');
    escort(c, celia, dt); escort(c, mads, dt);
    const rig = court(c.meta.chapters[0].at, 'rig');
    const arrived = (actor: typeof celia) => !actor || actor.health <= 0 || actor.mode !== 'riding' && gap(actor, rig) < 16;
    if (near(c, rig, 16) && !c.s.player.vehicleId && arrived(celia) && arrived(mads)) {
      c.run.origin = { ...c.meta.chapters[0].at };
      // Nuri never left the court; she is at her board when Mara comes back.
      person(c, 'nuri', homes(c.run.origin, c.run).nuri, Math.PI);
      say(c, 'le04.v2.load');
      if (c.run.flags.celiaAccountPublic) { say(c, 'le04.v2.priority'); c.run.flags.nuriKnows = true; note(c, 'Nuri heard Celia’s account and asked who authorized deciding for everybody.'); }
      goto(c, 'trial');
    }
    c.run.progress = .45;
  } else if (stage === 'trial' && c.run.text.trialRunning) {
    c.run.values.trialTime = (c.run.values.trialTime ?? 0) + dt;
    c.run.progress = .55 + Math.min(.15, c.run.values.trialTime / 80);
    if (c.run.values.trialTime >= 12) {
      const which = c.run.text.trialRunning;
      c.run.flags[`trial.${which}`] = true; delete c.run.text.trialRunning; c.run.values.trialTime = 0;
      if (which === 'path') note(c, 'Trial one: the second stand lit the path. The meal table waited and two neighbors ate upstairs.');
      else note(c, 'Trial two: both tables ran. The path stayed dim, but the cable covers kept it passable.');
      if (c.run.flags['trial.path'] && c.run.flags['trial.tables']) goto(c, 'operators');
    }
  } else if (stage === 'break') {
    c.run.values.breakTime = (c.run.values.breakTime ?? 0) + dt;
    if (c.run.values.breakTime >= 8) {
      const names = operators(c.run).map(slot => c.meta.cast[slot]?.name.split(' ')[0]).join(' and ') || 'nobody yet';
      chapterEnd(c, `Celia's account is ${c.run.flags.celiaAccountPublic ? 'public' : 'still private'}. Willing operators: ${names}. The rig runs the agreed pair tonight.`);
    }
  }
}

function phaseNeeds(memory: RareRun): Station[][] {
  return leased(memory) ? LEASE_PHASES : ROTATIONS[memory.text.rotation]?.phases ?? ROTATIONS['cold-nights'].phases;
}
function stepThree(c: LongCtx, dt: number): void {
  const stage = stageName(c);
  if (stage !== 'operate') return;
  const needs = phaseNeeds(c.run), clock = c.run.values.clock = (c.run.values.clock ?? 0) + dt;
  const index = Math.min(2, Math.floor(clock / PHASE)), within = clock - index * PHASE;
  c.run.progress = .45 + Math.min(.45, clock / (PHASE * 3) * .45);
  const announce = index + 1;
  if (announce < 3 && within >= PHASE - LEAD && !c.run.flags[`announced.${announce}`]) {
    c.run.flags[`announced.${announce}`] = true;
    notice(c, `In ${LEAD} seconds: ${PHASE_NAMES[announce]} · ${needs[announce].map(key => LABEL[key]).join(' + ')}`);
  }
  if (!c.run.flags[`phase.${index}`]) {
    c.run.flags[`phase.${index}`] = true;
    if (index === 0) notice(c, `${PHASE_NAMES[0]} · ${needs[0].map(key => LABEL[key]).join(' + ')}`);
  }
  const lit = loads(c.run).filter(key => !(leased(c.run) && key === 'cold'));
  const served = needs[index].every(key => lit.includes(key)) && lit.length === needs[index].length && !c.run.flags.tripped;
  if (served && within <= 10 && !c.run.flags[`served.${index}`]) {
    c.run.flags[`served.${index}`] = true; c.run.values.cycles = (c.run.values.cycles ?? 0) + 1;
  }
  if (within > 10 && !c.run.flags[`served.${index}`] && !c.run.flags[`missed.${index}`]) {
    c.run.flags[`missed.${index}`] = true;
    note(c, `${PHASE_NAMES[index]} started late; people waited, then made do.`);
  }
  if (clock >= PHASE * 3) {
    if (alive(c, 'nuri')) say(c, 'le04.v3.steady');
    note(c, `The evening ran: ${c.run.values.cycles ?? 0} of 3 changes called on time.`);
    goto(c, 'walk');
  }
}

function use(c: LongCtx, id: string): void {
  const stage = stageName(c), ep = c.run.episode;
  if (id === 'calm') {
    c.run.flags.threat = false;
    if (!c.run.flags.threatAtCollector && who(c, 'collector') && gap(who(c, 'collector')!, c.s.player) < 20) {
      c.run.flags.threatAtCollector = true; c.run.flags.offerWithdrawn = true; say(c, 'le04.shared.changed-terms');
      note(c, "Hookline withdrew its offer after Mara drew a weapon near the collector.");
    }
    notice(c, 'Celia waits until the weapon is away. People go back to their boards.');
    return;
  }
  if (id.startsWith('switch-')) { toggle(c, id.slice(7) as Station); return; }
  if (id === 'reset') { c.run.flags.tripped = false; setLoads(c, []); notice(c, 'Reset. All four boards are off.'); return; }
  if (ep === 0) {
    if (stage === 'walk' && id.startsWith('see-')) {
      const station = id.slice(4) as Station;
      c.run.flags[`seen.${station}`] = true;
      say(c, `le04.v1.station-${station}`);
      if (STATIONS.every(key => c.run.flags[`seen.${key}`])) { note(c, 'Four uses, one rig: cold room, repair table, meal table, notice light.'); goto(c, 'switch'); }
    } else if (stage === 'path') {
      if (id === 'stand-lift') { c.run.flags.carryStand = true; notice(c, 'Mara lifts the work-light stand clear of the walkway.'); }
      else if (id === 'stand-set') { c.run.flags.carryStand = false; c.run.flags.standPlaced = true; }
      else if (id === 'cover-a' || id === 'cover-b') c.run.flags[id] = true;
      if (c.run.flags.standPlaced && c.run.flags['cover-a'] && c.run.flags['cover-b']) {
        say(c, 'le04.v1.path'); note(c, 'The walkway is clear: stand by the wall, cables covered.');
        goto(c, 'claim');
        person(c, 'collector', court(c, 'street'), 0);
      }
    } else if (stage === 'claim' && id === 'collector') {
      c.run.flags.claimHeard = true;
      say(c, 'le04.v1.claim');
      note(c, 'Hookline claims the generator is leased through them: forty a week, cash, to the collector.');
      note(c, "Celia says Hookline stole the court's spare. The cold-room unit carries a red stencil: 'Court two'.");
      goto(c, 'rotation');
    } else if (stage === 'rotation' && id.startsWith('rota-')) {
      const key = id.slice(5);
      if (c.run.text.rotation) {
        const slot = key;
        if (!['mads', 'nuri', 'celia'].includes(slot) || c.run.flags[`ack.${slot}`]) return;
        c.run.flags[`ack.${slot}`] = true; say(c, `le04.v1.ack-${slot}`);
        if (['mads', 'nuri', 'celia'].every(name => c.run.flags[`ack.${name}`] || dead(c, name))) {
          say(c, 'le04.v1.evening'); goto(c, 'evening');
        }
        return;
      }
      decide(c, `rotation-${key}`, () => {
        c.run.text.rotation = key; say(c, 'le04.v1.rotation');
        note(c, `Temporary rotation: ${ROTATIONS[key].label}. It needs the users' acknowledgment.`);
      });
    }
    return;
  }
  if (ep === 1) {
    if (stage === 'spare') {
      if (id === 'spare') {
        c.run.flags.spareTruthKnown = true; say(c, 'le04.v2.marking');
        note(c, "The spare in Mads's market cold store is the court's own, stenciled 'Court two'.");
      } else if (id === 'ask-celia' && c.run.flags.spareTruthKnown) {
        say(c, 'le04.v2.spare');
        note(c, 'Celia gave the spare to the traders herself during a bad week, then blamed Hookline.');
        goto(c, 'account');
      }
    } else if (stage === 'account' && (id === 'private' || id === 'public')) {
      decide(c, `account-${id}`, () => {
        c.run.flags.celiaAccountPublic = id === 'public';
        say(c, id === 'public' ? 'le04.v2.public' : 'le04.v2.private');
        note(c, id === 'public' ? 'Celia told the users herself that she moved the spare.' : 'Mara kept Celia’s admission between the two of them.');
        goto(c, 'market');
      });
    } else if (stage === 'market') {
      if (id === 'offer' && !c.run.flags.offerHeard) {
        c.run.flags.offerHeard = true; say(c, 'le04.v2.offer');
        note(c, 'Hookline offered to buy the spare capacity outright. Standing offer.');
      } else if (id === 'head-back') {
        notice(c, 'Celia and Mads come back to the court with Mara.');
        goto(c, 'return');
      }
    } else if (stage === 'trial') {
      if (id === 'stand2-lift') c.run.flags.carryStand2 = true;
      else if (id === 'stand2-set') { c.run.flags.carryStand2 = false; c.run.flags.stand2Placed = true; note(c, 'A second work-light stand lights the path from the street.'); }
      else if ((id === 'card-path' || id === 'card-tables') && !c.run.text.trialRunning && c.run.flags.stand2Placed) {
        const which = id === 'card-path' ? 'path' : 'tables';
        if (c.run.flags[`trial.${which}`]) return;
        c.run.text.trialRunning = which; c.run.values.trialTime = 0;
        setLoads(c, which === 'path' ? ['notice', 'cold'] : ['meal', 'repair']);
        notice(c, which === 'path' ? 'Trial: notice light and path stand, cold room on. The meal table waits.' : 'Trial: meal table and repair table. The path stand stays off.');
      }
    } else if (stage === 'operators') {
      const ask = (slot: string, cue: string, consent: boolean) => {
        if (c.run.flags[`asked.${slot}`] || !alive(c, slot)) return;
        c.run.flags[`asked.${slot}`] = true; say(c, cue);
        if (consent) { c.run.text.operators = [...operators(c.run), slot].join(','); note(c, `${c.meta.cast[slot].name.split(' ')[0]} agreed to operate.`); }
        else note(c, `${c.meta.cast[slot].name.split(' ')[0]} refused to administer the rota unpaid.`);
      };
      if (id === 'op-celia') ask('celia', 'le04.v2.op-celia', true);
      else if (id === 'op-mads') ask('mads', 'le04.v2.op-mads', true);
      else if (id === 'op-nuri') ask('nuri', 'le04.v2.op-nuri', true);
      else if (id === 'admin-nuri') ask('nuri', 'le04.v2.rota', false);
      else if (id === 'enough' && operators(c.run).length > 0) {
        setLoads(c, (ROTATIONS[c.run.text.rotation]?.phases[0] ?? ['meal', 'cold']) as Station[]);
        say(c, 'le04.v2.break'); goto(c, 'break');
      }
    }
    return;
  }
  // Chapter three
  if (stage === 'recap' && id === 'terms-talk') { say(c, 'le04.v3.choice'); goto(c, 'terms'); return; }
  if (stage === 'terms' && id.startsWith('terms-')) {
    const key = id.slice(6);
    decide(c, `terms-${key}`, () => {
      c.run.text.terms = key;
      if (key === 'shared_rotation') { say(c, 'le04.v3.terms-shared'); note(c, 'Terms: the spare returns to collective use under two consenting operators.'); }
      else if (key === 'private_lease') { say(c, 'le04.v3.terms-lease'); c.run.flags.leaseAccepted = true; note(c, "Terms: the traders fund a lease; Mads takes the running obligation."); }
      else {
        if (who(c, 'collector')) say(c, 'le04.v3.terms-sold');
        note(c, dead(c, 'collector') ? "Terms: Hookline's standing offer is honored. The collector's death is not forgotten." : 'Terms: Hookline buys the spare capacity.');
        if (!who(c, 'collector') && !dead(c, 'collector')) person(c, 'collector', court(c, 'street'), 0);
      }
      goto(c, 'arrange');
    });
    return;
  }
  if (stage === 'arrange') {
    const terms = c.run.text.terms;
    if (terms === 'shared_rotation') {
      if (id === 'spare-lift') c.run.flags.carrySpare = true;
      else if (id === 'spare-set') { c.run.flags.carrySpare = false; c.run.flags.spareReturned = true; note(c, 'The spare is back on the court rig.'); }
      else if (id === 'place-meal' || id === 'place-repair') c.run.flags[id] = true;
      if (c.run.flags.spareReturned && c.run.flags['place-meal'] && c.run.flags['place-repair']) {
        setLoads(c, []); say(c, 'le04.v3.switch'); goto(c, 'operate');
      }
    } else if (terms === 'private_lease') {
      if (id === 'unit-lift') c.run.flags.carryUnit = true;
      else if (id === 'unit-set') { c.run.flags.carryUnit = false; c.run.flags.unitMoved = true; c.run.text.loads = 'cold'; note(c, "The traders' unit sits on its own leased feed."); }
      else if (id === 'table-move') { c.run.flags.tableMoved = true; note(c, 'The communal table moved under the smaller lamp.'); }
      if (c.run.flags.unitMoved && c.run.flags.tableMoved) { say(c, 'le04.v3.switch'); goto(c, 'operate'); }
    } else if (terms === 'capacity_sold') {
      if (id.startsWith('tell-')) {
        const slot = id.slice(5);
        if (!c.run.flags[`told.${slot}`]) { c.run.flags[`told.${slot}`] = true; say(c, `le04.v3.tell-${slot}`); }
      } else if (id.startsWith('cut-')) {
        const station = id.slice(4) as Station;
        c.run.flags[`cut.${station}`] = true;
        setLoads(c, loads(c.run).filter(key => key !== station));
      }
      const told = ['nuri', 'mads', 'celia'].every(slot => c.run.flags[`told.${slot}`] || dead(c, slot));
      if (told && ['repair', 'meal', 'notice'].every(key => c.run.flags[`cut.${key}`])) {
        c.run.text.loads = 'cold';
        note(c, 'Mara told the users, then disconnected the repair table, meal table and notice light. A lease plate replaces the rota card.');
        goto(c, 'walk');
      }
    }
    return;
  }
  if (stage === 'walk') {
    if (id === 'sit') { c.run.flags.sat = true; notice(c, 'Mara sits for a minute. Nobody asks her for anything.'); }
    if (id === 'look' || id === 'sit') {
      const terms = c.run.text.terms!;
      note(c, `Mara walked the court and saw who stayed.`);
      say(c, `le04.end.${terms}`);
      conclude(c, terms);
    }
  }
}

function policy(c: LongCtx) { return c.run.flags.threat ? 'withdraw' as const : 'suspend' as const; }
function warning(c: LongCtx): string {
  if (c.run.text.terms) return `The court carries out the terms you already agreed without you, and you are not paid for this evening.`;
  return 'You step away for good. The temporary rota stays taped to the board and nothing about the switch is settled.';
}
function withdraw(c: LongCtx): void {
  const terms = c.run.text.terms;
  if (terms) {
    note(c, 'Mara left before the evening ran; the court carried out the agreed terms without her.');
    say(c, `le04.end.${terms}`);
    conclude(c, terms, 0);
    return;
  }
  say(c, 'le04.end.temporary_only');
  conclude(c, 'temporary_only');
}

// ── Presentation ────────────────────────────────────────────────────────────
function stationProps(v: LongViewCtx, memory: { text: Record<string, string>; flags: Record<string, boolean> } | undefined, origin: Vec2): RarePropView[] {
  const lit = memory ? loads(memory) : [], terms = memory?.text.terms;
  return STATIONS.map(key => {
    const [x, z] = COURT[key];
    const cut = terms === 'capacity_sold' && key !== 'cold' && (memory?.flags[`cut.${key}`] || v.record?.completed);
    const moved = key === 'meal' && memory?.flags.tableMoved;
    return prop(key, KIND[key], `${LABEL[key]}${cut ? ' · disconnected' : lit.includes(key) ? ' · lit' : ''}`, offset(origin, x + (moved ? 2 : 0), z + (moved ? -6 : 0)),
      { status: lit.includes(key) ? 'spent' : 'idle', variant: cut ? 'cut' : lit.includes(key) ? 'lit' : 'dark', heading: z < -20 ? 0 : Math.PI });
  });
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, memory = run ?? record, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const courtOrigin = v.meta.chapters[0].at;
  const completed = !run && !!record?.completed;
  const ending = record?.long?.terminal || record?.long?.ending || '';
  const rig = court(courtOrigin, 'rig'), lit = memory ? loads(memory) : [];
  const rigCondition = (run ?? record)?.values['cond.rig'] ?? 100;
  props.push(prop('rig', 'generator', ending === 'rig_lost' ? 'Wrecked generator' : `Generator · ${lit.length} on`, rig,
    { progress: lit.length / 2, variant: ending === 'rig_lost' || rigCondition <= 0 ? 'wrecked' : memory?.flags.tripped ? 'tripped' : lit.length ? 'running' : 'idle' }));
  props.push(...stationProps(v, memory, courtOrigin));
  const anyLit = lit.length > 0 && ending !== 'rig_lost' && ending !== 'court_harmed';
  props.push(prop('bulbs-a', 'string-lights', 'String lights', offset(courtOrigin, 0, -12), { variant: anyLit ? 'lit' : 'dark', heading: Math.PI / 2 }));
  props.push(prop('bulbs-b', 'string-lights', 'String lights', offset(courtOrigin, 0, -26), { variant: anyLit ? 'lit' : 'dark', heading: Math.PI / 2 }));
  const standPlaced = memory?.flags.standPlaced, carrying = run?.flags.carryStand;
  if (!carrying) props.push(prop('stand', 'work-light', 'Work light', court(courtOrigin, standPlaced ? 'standSpot' : 'standStart')));
  if (memory?.flags['cover-a'] || record?.episode) props.push(prop('cover-a', 'cable-cover', 'Cable cover', court(courtOrigin, 'coverA')));
  if (memory?.flags['cover-b'] || record?.episode) props.push(prop('cover-b', 'cable-cover', 'Cable cover', court(courtOrigin, 'coverB')));
  if (memory?.flags.stand2Placed && !run?.flags.carryStand2) props.push(prop('stand2', 'work-light', 'Path light', offset(courtOrigin, -4, -3)));
  const rotation = memory?.text.rotation;
  if (ending === 'capacity_sold' || completed && ending === 'capacity_sold') props.push(prop('plate', 'lease-plate', 'Lease plate · Hookline', court(courtOrigin, 'board')));
  else if (rotation) props.push(prop('card', 'rotation-card', `Rota · ${ROTATIONS[rotation]?.label ?? rotation}`, court(courtOrigin, 'board')));
  if (completed || ep === 2 && run && v.chapter.stages[run.stage] === 'walk')
    props.push(prop('chair', 'folding-chair', ending === 'capacity_sold' || memory?.text.terms === 'capacity_sold' ? 'Folded chair' : 'A saved seat', court(courtOrigin, 'chair'),
      { variant: ending === 'capacity_sold' || memory?.text.terms === 'capacity_sold' ? 'folded' : 'open' }));
  // The market scene in chapter two.
  if (ep === 1 && run && ['spare', 'account', 'market'].includes(v.chapter.stages[run.stage])) {
    props.push(prop('spare', 'spare-unit', run.flags.spareTruthKnown ? "Spare · stencil 'Court two'" : 'Repurposed cold-store unit', offset(run.origin, MARKET.spare[0], MARKET.spare[1]), { variant: 'stenciled' }));
  }
  if (ep === 2 && run?.text.terms === 'shared_rotation' && !run.flags.spareReturned && !run.flags.carrySpare)
    props.push(prop('spare', 'spare-unit', "The court's spare, on a handcart", court(courtOrigin, 'spare'), { variant: 'cart' }));

  // People: live bodies during a chapter; between chapters and in aftercare, faithful stand-ins.
  const sitting = (slot: string): RareCastView['pose'] => slot === 'nuri' && lit.includes('repair') ? 'working' : 'standing';
  const homesNow = homes(courtOrigin, memory ?? { text: {}, flags: {} });
  for (const slot of ['celia', 'mads', 'nuri']) {
    if (completed && (ending === 'capacity_sold' && slot === 'nuri' || ending === 'court_harmed' && slot !== 'celia')) continue;
    const spot = completed && ending === 'shared_rotation' && slot === 'nuri' ? offset(court(courtOrigin, 'repair'), -1.4, 1.2) : homesNow[slot];
    const view = cast(v, slot, spot, { pose: completed && slot === 'nuri' ? 'working' : sitting(slot) });
    if (view) actors.push(view);
  }
  if (run && who({ s: v.s, run }, 'collector')) { const view = cast(v, 'collector', court(courtOrigin, 'collector')); if (view) actors.push(view); }
  else if (completed && ending === 'capacity_sold' && record && !record.text['fate.collector']) {
    const view = cast(v, 'collector', offset(rig, 2, 2)); if (view) actors.push(view);
  }
  if (!run) return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
    progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };

  const c = { ...v, run, h: undefined, w: undefined } as unknown as LongCtx, stage = stageName(c);
  const T = (id: string, label: string, p: Vec2, r = 3) => targets.push(target(id, label, p, r));
  if (run.flags.threat) {
    const celia = who(c, 'celia');
    if (celia) T('calm', 'Put the weapon away · Celia', celia);
    return { phase: 'A weapon is out. The volunteers have stopped.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to Celia.' };
  }
  const switches = () => {
    if (run.flags.tripped) { T('reset', 'Pull the red handle · Reset', offset(rig, 0, 1.6)); return; }
    STATIONS.forEach((key, i) => {
      if (leased(run) && key === 'cold') return;
      if (run.text.terms === 'capacity_sold') return;
      T(`switch-${key}`, `${loads(run).includes(key) ? 'Switch off' : 'Switch on'} · ${LABEL[key]}`, offset(rig, -2.4 + i * 1.6, 1.8), 1);
    });
  };
  let phase = v.chapter.directions, pressure: string | undefined;
  if (ep === 0) {
    if (stage === 'walk') {
      STATIONS.filter(key => !run.flags[`seen.${key}`]).forEach(key => T(`see-${key}`, `Look · ${LABEL[key]}`, court(courtOrigin, key)));
      phase = 'Walk the court and see what each board is for.';
    } else if (stage === 'switch') { switches(); phase = 'Run two loads at once and keep them steady.'; pressure = `Lit: ${lit.map(key => LABEL[key]).join(' + ') || 'nothing'}`; }
    else if (stage === 'path') {
      if (!run.flags.standPlaced) T(run.flags.carryStand ? 'stand-set' : 'stand-lift', run.flags.carryStand ? 'Set the stand by the wall' : 'Lift the work light', court(courtOrigin, run.flags.carryStand ? 'standSpot' : 'standStart'));
      if (!run.flags['cover-a']) T('cover-a', 'Lay a cable cover', court(courtOrigin, 'coverA'));
      if (!run.flags['cover-b']) T('cover-b', 'Lay a cable cover', court(courtOrigin, 'coverB'));
      phase = 'Clear the walkway: move the stand and cover the cables.';
    } else if (stage === 'claim') {
      const collector = who(c, 'collector');
      if (collector) T('collector', 'Hear him out · Collector', collector);
      phase = 'A Hookline collector has walked into the court.';
    } else if (stage === 'rotation') {
      if (!run.text.rotation) Object.entries(ROTATIONS).forEach(([key, value], i) => T(`rota-${key}`, `Rota · ${value.label}`, offset(court(courtOrigin, 'board'), -3 + i * 2.6, 1.6), 1.1));
      else for (const slot of ['mads', 'nuri', 'celia']) { const actor = who(c, slot); if (actor && !run.flags[`ack.${slot}`]) T(`rota-${slot}`, `Show the rota · ${c.meta.cast[slot].name.split(' ')[0]}`, actor); }
      phase = run.text.rotation ? 'Get the users to acknowledge the rota.' : 'Choose a temporary rotation for the board.';
    } else phase = 'The court is using the light.';
  } else if (ep === 1) {
    if (stage === 'spare') {
      if (!run.flags.spareTruthKnown) T('spare', 'Look at the marking · Spare', offset(run.origin, MARKET.spare[0], MARKET.spare[1]));
      else { const celia = who(c, 'celia'); if (celia) T('ask-celia', 'Ask Celia about it', celia); }
      phase = 'Mads wants you to see what is running his cold store.';
    } else if (stage === 'account') {
      const celia = who(c, 'celia');
      if (celia) { T('private', 'Keep it between you · Celia', offset(celia, -1.2, 0), 1.1); T('public', 'Bring Mads in · Celia', offset(celia, 1.2, 0), 1.1); }
      phase = 'Decide who hears Celia’s account.';
    } else if (stage === 'market') {
      const collector = who(c, 'collector'), celia = who(c, 'celia');
      if (collector && !run.flags.offerHeard && collector.health > 0) T('offer', 'Hear the collector’s offer', collector);
      if (celia) T('head-back', 'Head back to the court · Celia', celia);
      phase = 'Optional: hear Hookline out. Then head back with Celia and Mads.';
    } else if (stage === 'return') { T('court', 'Sutter Court', court(courtOrigin, 'rig'), 8); phase = 'Bring Celia and Mads back to Sutter Court.'; }
    else if (stage === 'trial') {
      if (!run.flags.stand2Placed) T(run.flags.carryStand2 ? 'stand2-set' : 'stand2-lift', run.flags.carryStand2 ? 'Set it to light the path' : 'Lift the second stand',
        run.flags.carryStand2 ? offset(courtOrigin, -4, -3) : court(courtOrigin, 'street'));
      else if (!run.text.trialRunning) {
        if (!run.flags['trial.path']) T('card-path', 'Trial · Path lit first', offset(court(courtOrigin, 'board'), -1.4, 1.6), 1.1);
        if (!run.flags['trial.tables']) T('card-tables', 'Trial · Tables first', offset(court(courtOrigin, 'board'), 1.4, 1.6), 1.1);
      }
      phase = run.text.trialRunning ? 'Watch whether people can reach and use each station.' : 'Place the second stand, then trial both arrangements.';
    } else if (stage === 'operators') {
      for (const slot of ['celia', 'mads']) { const actor = who(c, slot); if (actor && !run.flags[`asked.${slot}`] && actor.health > 0) T(`op-${slot}`, `Ask to operate · ${c.meta.cast[slot].name.split(' ')[0]}`, actor); }
      const nuri = who(c, 'nuri');
      if (nuri && nuri.health > 0 && !run.flags['asked.nuri']) { T('op-nuri', 'Ask Nuri for one evening', offset(nuri, -1.1, 0), 1.1); T('admin-nuri', 'Ask Nuri to run the rota', offset(nuri, 1.1, 0), 1.1); }
      const celia = who(c, 'celia');
      if (celia && operators(run).length > 0) T('enough', 'That is the list · Celia', offset(celia, 0, 1.4), 1.1);
      phase = 'Find people willing to operate. Nobody gets volunteered.';
      pressure = `Willing: ${operators(run).map(slot => c.meta.cast[slot]?.name.split(' ')[0]).join(', ') || 'none yet'}`;
    } else phase = 'The court settles for the night.';
  } else {
    if (stage === 'recap') { const celia = who(c, 'celia'); if (celia) T('terms-talk', 'Talk terms · Celia', celia); phase = 'Celia has the court together.'; }
    else if (stage === 'terms') {
      const options: [string, string, boolean][] = [
        ['shared_rotation', 'Shared rotation · return the spare', operators(run).filter(slot => alive(c, slot)).length >= 2],
        ['private_lease', 'Private lease · traders pay', alive(c, 'mads')],
        ['capacity_sold', 'Sell the capacity · Hookline', !run.flags.offerWithdrawn && (alive(c, 'collector') || !!run.flags.offerHeard)],
      ];
      options.filter(([, , ok]) => ok).forEach(([key, label], i) => T(`terms-${key}`, label, offset(rig, -3 + i * 3, 2.4), 1.2));
      phase = 'Who controls tomorrow’s switch?';
      if (operators(run).filter(slot => alive(c, slot)).length < 2) pressure = 'A shared rotation needs two consenting operators.';
    } else if (stage === 'arrange') {
      const terms = run.text.terms;
      if (terms === 'shared_rotation') {
        if (!run.flags.spareReturned) T(run.flags.carrySpare ? 'spare-set' : 'spare-lift', run.flags.carrySpare ? 'Wire the spare into the rig' : 'Wheel the spare in', run.flags.carrySpare ? offset(rig, 1.8, 0) : court(courtOrigin, 'spare'));
        if (!run.flags['place-meal']) T('place-meal', 'Set out the meal table', court(courtOrigin, 'meal'));
        if (!run.flags['place-repair']) T('place-repair', 'Set out the repair table', court(courtOrigin, 'repair'));
        phase = 'Return the spare to the court and set out the stations.';
      } else if (terms === 'private_lease') {
        if (!run.flags.unitMoved) T(run.flags.carryUnit ? 'unit-set' : 'unit-lift', run.flags.carryUnit ? "Set it on the leased feed" : "Move the traders' unit", run.flags.carryUnit ? offset(rig, -3, -4) : court(courtOrigin, 'cold'));
        if (!run.flags.tableMoved) T('table-move', 'Move the table under the small lamp', court(courtOrigin, 'meal'));
        phase = "Reposition the traders' unit and move the communal table.";
      } else {
        for (const slot of ['nuri', 'mads', 'celia']) { const actor = who(c, slot); if (actor && actor.health > 0 && !run.flags[`told.${slot}`]) T(`tell-${slot}`, `Tell ${c.meta.cast[slot].name.split(' ')[0]} first`, actor); }
        const user: Record<string, string> = { repair: 'nuri', meal: 'celia', notice: 'celia' };
        for (const key of ['repair', 'meal', 'notice'] as Station[])
          if (!run.flags[`cut.${key}`] && (run.flags[`told.${user[key]}`] || dead(c, user[key]))) T(`cut-${key}`, `Disconnect · ${LABEL[key]}`, court(courtOrigin, key));
        phase = 'Tell each user, then disconnect the public boards.';
      }
    } else if (stage === 'operate') {
      switches();
      const needs = phaseNeeds(run), clock = run.values.clock ?? 0, index = Math.min(2, Math.floor(clock / PHASE));
      phase = `${PHASE_NAMES[index]} · ${needs[index].map(key => LABEL[key]).join(' + ')}${leased(run) ? ' (cold room on its lease)' : ''}`;
      pressure = `Next change in ${Math.max(0, Math.ceil(PHASE - (clock - index * PHASE)))}s`;
    } else if (stage === 'walk') {
      if (run.text.terms !== 'capacity_sold') T('sit', 'Sit a moment', court(courtOrigin, 'chair'));
      T('look', 'Look around the court', offset(court(courtOrigin, 'board'), -2, 3));
      phase = 'Walk the court and see who stayed.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => ['celia', 'mads', 'nuri', 'collector'],
});
