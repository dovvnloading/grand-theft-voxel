import { maraRareAnchor, maraRareDefinition } from '../rare-mara';
import {
  rareDistance as gap, rarePlayer, rareRecord, rareStage,
  type RareCastView, type RareDirectorHooks, type RareHooks, type RareId, type RarePropView, type RareRecord,
  type RareRun, type RareTarget, type RareView, type RareWreck,
} from '../rare-types';
import { createActor, walkTo } from './actors';
import { clearFootSegment } from './foot-navigation';
import { createVehicleDamage } from './vehicle-damage';
import type { GameInput, GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';

const point = (origin: Vec2, x = 0, z = 0): Vec2 => ({ x: origin.x + x, z: origin.z + z });
const entityId = (run: RareRun, slot: string): string => `rare-${run.id.toLowerCase()}-${slot}`;
const carFor = (s: GameState, run: RareRun, slot: string): VehicleState | undefined =>
  s.vehicles.find(car => car.id === (run.text[slot] ?? entityId(run, slot)));
const actorFor = (s: GameState, run: RareRun, slot: string): NpcState | undefined =>
  s.peds.find(actor => actor.id === entityId(run, slot));
const stopped = (car: VehicleState | undefined): car is VehicleState => !!car && car.health > 0 && Math.abs(car.speed) < .7;
const forward = (car: VehicleState): number => car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
const scalar = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));
const flagsCount = (run: RareRun, names: string[]): number => names.filter(name => run.flags[name]).length;

function say(run: RareRun, h: RareHooks, speaker: string, text: string): void {
  h.emit('dialogue', 'rare_line', { ref: run.id, speaker, text, ...run.origin });
}
function once(run: RareRun, h: RareHooks, key: string, speaker: string, text: string): void {
  const flag = `e${run.episode}:${key}`;
  if (run.flags[flag]) return;
  run.flags[flag] = true; say(run, h, speaker, text);
}
function settle(s: GameState, run: RareRun, h: RareHooks, outcome: string, payout = 0, followup = false): void {
  if (run.id === 'M01') {
    const car = s.vehicles.find(item => item.id === run.text.lampCar);
    if (car) car.workLights = false;
  }
  run.text.lastOutcome = outcome;
  h.finish(outcome, payout, followup);
}
function spawnPerson(s: GameState, run: RareRun, slot: string, at: Vec2, heading = Math.PI): NpcState {
  const id = entityId(run, slot);
  let actor = s.peds.find(item => item.id === id);
  if (!actor) { actor = createActor(id, 'incident-local', at, heading); actor.health = 80; s.peds.push(actor); }
  if (!run.actors.includes(id)) run.actors.push(id);
  return actor;
}
function spawnCar(s: GameState, run: RareRun, h: RareHooks, slot: string, model: string, at: Vec2, heading = 0): VehicleState | undefined {
  const id = run.text[slot] ?? entityId(run, slot);
  let car = s.vehicles.find(item => item.id === id);
  if (!car) {
    // A few bounded, authored apron alternatives; never erase a pedestrian or a parked car.
    for (const [dx, dz] of [[0, 0], [3.5, 0], [-3.5, 0], [0, 4.5], [0, -4.5]]) {
      car = h.spawnVehicle(id, model, point(at, dx, dz), heading);
      if (car) break;
    }
  }
  if (car) {
    run.text[slot] = car.id;
    if (!run.vehicles.includes(car.id)) run.vehicles.push(car.id);
  }
  return car;
}
function requireCar(s: GameState, run: RareRun, h: RareHooks, slot: string, model: string, at: Vec2, heading = 0): VehicleState | undefined {
  const car = spawnCar(s, run, h, slot, model, at, heading);
  if (!car) h.fail('The court is blocked. The people here will have to make room before this can continue.');
  return car;
}
function availableWreck(s: GameState): RareWreck | undefined {
  return s.rare.wrecks.find(wreck => wreck.owner === 'mara' && wreck.health > 0 && wreck.health < 85 && !wreck.damage?.exploded &&
    !wreck.workshop && !s.workshop.cars.some(owned => owned.id === wreck.id) && !s.lottery.ownedCars.includes(wreck.id) &&
    wreck.id !== s.player.vehicleId && wreck.id !== s.safehouse.garage?.id && wreck.id !== s.checkpoint.vehicle?.id &&
    !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === wreck.id) &&
    !wreck.id.startsWith('rare-') && !wreck.id.startsWith('m0') && !wreck.id.startsWith('m11') &&
    s.time - wreck.abandonedAt >= 90 &&
    (!s.vehicles.some(car => car.id === wreck.id) || gap(s.vehicles.find(car => car.id === wreck.id)!, s.player) > 130));
}

export function maraRareEligible(s: GameState, id: RareId): boolean {
  if (id === 'M04') return !!availableWreck(s);
  if (id === 'M01') return s.vehicles.some(car => car.health > 0 && !car.damage?.exploded &&
    (car.damage?.front ?? 0) < .85 && gap(car, s.player) < 35);
  if (id === 'M06') {
    const record = s.rare.records.M06;
    const car = s.vehicles.find(item => item.id === record?.text.sleeping);
    return !!record?.flags.seedLeft && !record.flags.disturbed && s.time - (record.values.seededAt ?? s.time) > 75 && !!car && car.health > 90 && gap(car, point(maraRareAnchor('M06'), 9, -6)) < 3 &&
      car.id !== s.player.vehicleId && car.id !== s.safehouse.garage?.id &&
      !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id);
  }
  if (id === 'M11') {
    const record = s.rare.records.M11;
    if (record && record.episode > 0) {
      const estate = s.vehicles.find(car => car.id === record.text.estate);
      return !!estate && (record.episode !== 2 || !!record.flags.returned);
    }
  }
  return true;
}

/** Called only on deliberate acceptance. Restore uses the saved entities and reached run. */
export function startMaraRare(s: GameState, run: RareRun, _w: WorldDefinition, h: RareHooks): void {
  run.origin = maraRareAnchor(run.id, run.episode, rarePlayer(s));
  const at = run.origin, definition = maraRareDefinition(run.id)!;
  run.values.seenEvent = s.eventSerial;
  switch (run.id) {
    case 'M01':
      spawnPerson(s, run, 'barber', point(at, -1.6, -10), Math.PI / 2);
      spawnPerson(s, run, 'customer', point(at, 0, -12), Math.PI);
      break;
    case 'M02': {
      const blue = requireCar(s, run, h, 'blue', 'union-panel', point(at, -8, -14), Math.PI / 2); if (!blue) return;
      const rust = requireCar(s, run, h, 'rust', 'union-panel', point(at, 8, -14), -Math.PI / 2); if (!rust) return;
      const little = requireCar(s, run, h, 'little', 'aster-hatch', point(at, 0, -3), Math.PI / 2); if (!little) return;
      blue.color = 0x51778c; rust.color = 0x9e6650;
      run.values.blueHealth = blue.health; run.values.rustHealth = rust.health;
      spawnPerson(s, run, 'mal', point(at, -13, -7));
      spawnPerson(s, run, 'enzo', point(at, 13, -7));
      spawnPerson(s, run, 'lunch', point(at, 16, 1));
      break;
    }
    case 'M03': {
      if (run.episode < 2) {
        const car = requireCar(s, run, h, 'film', 'vandal-gt', point(at, -9, 3), Math.PI / 2); if (!car) return;
        run.values.takeHealth = car.health;
        if (run.episode === 1 && gap(car, at) > 70) {
          h.fail('The prop car has not returned to the set. Bring it back before the next take.'); return;
        }
      }
      spawnPerson(s, run, 'bea', point(at, 1, -5));
      spawnPerson(s, run, 'actor', point(at, 2, 0));
      spawnPerson(s, run, 'camera', point(at, -8, -3));
      if (run.episode === 1) say(run, h, 'Bea', 'Second setup. Take the curve, stop on the chalk, and wait for the smoke cue.');
      if (run.episode === 2) say(run, h, 'Bea', 'There you are. We kept the bit you thought we would cut.');
      break;
    }
    case 'M04': {
      const old = availableWreck(s); if (!old) { h.fail('That car is no longer available for inspection.'); return; }
      const car = requireCar(s, run, h, 'history', old.modelId ?? 'crown-regent', point(at, 0, -7), 0); if (!car) return;
      car.health = old.health; car.color = old.color; car.damage = structuredClone(old.damage ?? createVehicleDamage(old.health));
      run.text.archiveId = old.id; run.text.radio = old.radio;
      run.values.price = Math.round(100 + old.health * 1.4);
      // Relocate the same relinquished non-owned vehicle; do not leave a second copy in traffic.
      s.vehicles = s.vehicles.filter(item => item.id !== old.id || item.id === car.id);
      spawnPerson(s, run, 'dealer', point(at, -6, 2));
      break;
    }
    case 'M05': {
      if (!requireCar(s, run, h, 'blocking', 'union-panel', point(at, 0, -4), Math.PI / 2)) return;
      const ambulance = requireCar(s, run, h, 'ambulance', 'vesper-ambulance', point(at, 0, 12), 0); if (!ambulance) return;
      ambulance.siren = false;
      spawnPerson(s, run, 'jo', point(at, -8, -3));
      const worker = spawnPerson(s, run, 'worker', point(at, -5, -12));
      worker.health = 40; worker.mode = 'downed';
      spawnPerson(s, run, 'medic', point(at, -7, 9));
      break;
    }
    case 'M06':
      if (!requireCar(s, run, h, 'sleeping', 'harbor-longroof', point(at, 9, -6), 0)) return;
      spawnPerson(s, run, 'cleaner', point(at, -1, -2));
      break;
    case 'M07':
      run.values.callLine = 0;
      if (run.episode === 2) {
        run.text.view = at.z < -300 ? 'garden' : 'harbor';
        run.values.phoneX = at.x; run.values.phoneZ = at.z; run.stage = 1;
      }
      say(run, h, CALLS[run.episode][0][0], CALLS[run.episode][0][1]);
      break;
    case 'M08':
      run.values.queueWork = 0;
      spawnPerson(s, run, 'viv', point(at, -5, 1));
      spawnPerson(s, run, 'cook', point(at, 0, -8));
      spawnPerson(s, run, 'cutter', point(at, 5, 1));
      spawnPerson(s, run, 'regular', point(at, 0, -5));
      break;
    case 'M09': {
      const car = requireCar(s, run, h, 'hybrid', 'meridian-240', point(at, 0, -9), 0); if (!car) return;
      car.color = 0xb4a57b;
      spawnPerson(s, run, 'buyer', point(at, 7, -4));
      spawnPerson(s, run, 'seller', point(at, -7, -4));
      break;
    }
    case 'M10':
      if (run.episode === 0 && !requireCar(s, run, h, 'release', 'marlow-four', point(at, 5, -9), 0)) return;
      spawnPerson(s, run, 'owner', point(at, 12, 1));
      spawnPerson(s, run, 'attendant', point(at, -3, -3));
      say(run, h, run.episode ? 'Mrs Keene' : 'Attendant', run.episode ?
        'I checked. There was no second fee. Eighty dollars. I want it back.' :
        'Release is paid. There is no second fee. Just bring her car out.');
      break;
    case 'M11': {
      if (run.episode === 0) {
        const estate = requireCar(s, run, h, 'estate', 'aster-estate', point(at, 10, -3), 0); if (!estate) return;
        estate.color = 0x829d89; estate.health = 77; estate.damage = createVehicleDamage(77);
      } else {
        const estate = carFor(s, run, 'estate');
        if (!estate) { h.fail('Bring the estate back before arranging another handover.'); return; }
        if (!run.vehicles.includes(estate.id)) run.vehicles.push(estate.id);
        if (estate.health <= 0) { settle(s, run, h, 'The estate did not survive its last journey. Nobody pretended there was a replacement.'); return; }
      }
      spawnPerson(s, run, run.episode ? 'borrower' : 'arthur', point(at, -4, 0));
      if (run.episode === 2) {
        const borrower = actorFor(s, run, 'borrower');
        if (borrower && gap(borrower, at) > 130) { borrower.x = at.x - 4; borrower.z = at.z; }
      }
      if (run.episode === 1) say(run, h, 'Lena', 'May I borrow the estate? Your choice. I will return it at Union Garage. It may come back scruffier.');
      if (run.episode === 2) say(run, h, 'Lena', 'The seat cover is new. The dent is mine. People have started asking when it is free.');
      break;
    }
    case 'M12':
      spawnPerson(s, run, 'oren', point(at, -3, -2));
      if (run.flags.modelPaused) {
        run.stage = run.values.resumeStage ?? 0; run.elapsed = run.values.resumeElapsed ?? 0;
        run.stageTime = run.values.resumeStageTime ?? 0; run.progress = run.values.resumeProgress ?? 0;
        run.flags.modelPaused = false;
        say(run, h, 'Oren', 'Exactly where we left it. The real city took more damage while you were out.');
      }
      break;
    case 'M13':
      spawnPerson(s, run, 'paz', point(at, 4, 0));
      spawnPerson(s, run, 'customer', point(at, 8, 2));
      break;
  }
  if (!(run.id === 'M03' && run.episode > 0) && run.id !== 'M07' && run.id !== 'M10' && !(run.id === 'M11' && run.episode > 0))
    say(run, h, definition.contact, definition.invitation);
}

/** The model has a safe stopping point; shelving it commits the work without completing it. */
export function suspendMaraRare(s: GameState, run: RareRun, h: RareDirectorHooks): boolean {
  if (run.id !== 'M12' || run.actors.some(id => s.peds.some(actor => actor.id === id && actor.health <= 0))) return false;
  const record = rareRecord(s.rare, run.id);
  record.flags = { ...run.flags, modelPaused: true };
  record.values = { ...run.values, resumeStage: run.stage, resumeElapsed: run.elapsed,
    resumeStageTime: run.stageTime, resumeProgress: run.progress };
  record.text = { ...run.text };
  record.outcome = 'Oren kept the unfinished model. Mara can resume at the Freight Exchange.';
  record.known = true; record.completed = false; record.nextAt = 0; record.leftSite = false;
  s.rare.active = null; s.rare.offer = null; s.rare.offers.mara = null; s.rare.revision++;
  h.capture(); h.emit('mission', 'rare_settled', { ref: run.id, text: record.outcome, value: 0 });
  return true;
}

const CALLS: readonly (readonly [string, string][])[] = [
  [ ['Caller', 'Hello? The hatchback still rattles. You said it was the exhaust.'],
    ['Mara', 'Wrong number. Unless everybody owes you an exhaust.'],
    ['Caller', 'Then I have been rude to a stranger. Sorry. It only does it on left turns.'],
    ['Mara', 'Take the bottles out of the passenger door.'],
    ['Caller', '...You have improved my evening. Same phone another night?'],
    ['Mara', 'If I am passing. That is as much as I promise.'] ],
  [ ['Caller', 'It was the bottles. I owe a mechanic an apology.'],
    ['Mara', 'They will frame it.'],
    ['Caller', 'I got the Saturday shift I wanted. Then remembered I hate Saturdays.'],
    ['Mara', 'A successful negotiation, then.'],
    ['Caller', 'What about you?'], ['Mara', 'The cars remain more straightforward than the owners.'],
    ['Caller', 'Next time: the phone at South Ferry, or by Highwater gardens. I can ring either. Tell me what you can see.'],
    ['Mara', 'If I am passing. No appointments.'] ],
  [ ['Caller', 'So. What can you see?'], ['Mara', 'The harbor. From here the bad paint is somebody else\'s problem.'],
    ['Caller', 'Is it nice?'], ['Mara', 'From this distance.'],
    ['Caller', 'Fair enough. I will leave you to your evening.'], ['Mara', 'Good luck with Saturday.'] ],
];

function target(view: RareView, id: string, label: string, at: Vec2, kind = 'inspection-mark', radius = 3.2, inVehicle = false): void {
  const item: RareTarget = { id, label, x: at.x, z: at.z, radius, ...(inVehicle ? { inVehicle: true } : {}) };
  view.targets.push(item);
  view.props.push({ id: `target-${id}`, kind, label, x: at.x, z: at.z, status: 'target' });
}
function prop(view: RareView, id: string, kind: string, label: string, at: Vec2,
  options: Partial<Pick<RarePropView, 'status' | 'progress' | 'heading' | 'variant' | 'color' | 'scale'>> = {}): void {
  view.props.push({ id, kind, label, x: at.x, z: at.z, status: 'idle', ...options });
}
function cast(view: RareView, s: GameState, run: RareRun | null, slot: string, name: string, color: number, at: Vec2,
  pose: RareCastView['pose'] = 'standing'): void {
  const actor = s.peds.find(item => item.id === `rare-${view.id.toLowerCase()}-${slot}`);
  view.actors ??= [];
  view.actors.push({ id: actor?.id ?? `rare-${view.id.toLowerCase()}-${slot}-${run?.episode ?? 'ambient'}`, name, color,
    x: actor?.x ?? at.x, z: actor?.z ?? at.z, heading: actor?.heading ?? Math.PI,
    pose: actor?.health === 0 || actor?.mode === 'downed' ? 'down' : pose });
}

const modelSites: Record<string, { at: Vec2; label: string; line: string }> = {
  ramp: { at: { x: 200, z: -257 }, label: 'Union Garage · patched service ramp', line: 'The patched ramp lets a trolley reach the working door. Pretty steps would stop it.' },
  awning: { at: { x: -40, z: -180 }, label: 'Canal Market · repaired awning', line: 'The patched awning covers the scales, not the sign. Someone chose the useful side.' },
  gate: { at: { x: 40, z: -345 }, label: 'Sutter Court · side entrance', line: 'A narrow service opening lets the bins through without taking them across the laundry.' },
};

export function maraRareView(s: GameState, id: RareId, run: RareRun | null, record?: RareRecord): RareView {
  const definition = maraRareDefinition(id)!;
  const episode = run?.episode ?? record?.episode ?? 0,
    at = run?.origin ?? maraRareAnchor(id, episode, rarePlayer(s), !!record?.completed);
  const memory = run ?? record;
  const view: RareView = { id, title: definition.title, phase: record?.completed && !run ? record.outcome : definition.cue,
    accent: definition.accent, progress: run?.progress ?? (record?.completed ? 1 : 0), props: [], targets: [] };
  if (!run) {
    if (!record?.completed && episode > 0) {
      const callbacks: Partial<Record<RareId, string>> = {
        M03: episode === 1 ? 'Bea has another driving setup ready.' : 'Bea saved Mara a place at the neighborhood screening.',
        M07: episode === 1 ? 'The wrong number calls again. The rattle turned out to be bottles.' : 'A familiar voice is waiting to hear what Mara can see.',
        M10: 'Mrs Keene checked the invented fee. She wants her $80 back.',
        M11: episode === 1 ? 'Lena asks whether she can borrow Arthur\'s estate. The choice is Mara\'s.' : 'Lena has returned the estate to Union Garage, with its history disclosed.',
      };
      view.phase = callbacks[id] ?? view.phase;
    }
    if (record?.flags.modelPaused) view.phase = 'Oren kept the unfinished model. Resume where Mara left off.';
    if (!record?.completed) target(view, 'accept', episode ? `Continue · ${definition.title}` : `Stop · ${definition.title}`, at,
      id === 'M07' ? 'phone' : id === 'M01' ? 'barber-chair' : id === 'M13' ? 'bonnet-grill' : 'inspection-mark');
    if (id !== 'M07' && !s.peds.some(actor => actor.id.startsWith(`rare-${id.toLowerCase()}-`)))
      cast(view, s, null, 'contact', definition.contact, definition.accent, point(at, -1.4, -1));
    if (id === 'M11' && episode > 0 && !record?.completed && !s.peds.some(actor => actor.id === 'rare-m11-borrower'))
      cast(view, s, null, 'borrower', 'Lena', 0x81967f, point(at, -4, 0));
    if (record?.completed) {
      const variants: Partial<Record<RareId, [string, string]>> = {
        M01: ['barber-chair', record.outcome], M03: ['screen', memory?.flags.left || memory?.flags.failed ? 'abandoned' : memory?.flags.messy ? 'messy' : 'clean'],
        M05: ['barricade', memory?.flags.accessCleared ? 'Access kept clear' : 'Loading approach'],
        M06: ['report', memory?.flags.reported ? 'The cleaner checks this curb now' : 'An unfinished report'],
        M08: ['food-window', record.outcome], M09: ['sale-board', record.outcome], M10: ['key-board', record.outcome],
        M12: ['miniature-table', memory?.text.model ?? 'pristine'], M13: ['bonnet-grill', memory?.flags.spoiled ? 'spoiled' : 'cooking'],
      };
      const variant = variants[id];
      if (variant && !(id === 'M12' && !record.text.model))
        prop(view, 'aftermath', variant[0], record.outcome, point(at, 0, -3), { variant: variant[1], status: 'spent' });
      if (id === 'M07') prop(view, 'phone', 'phone', 'A familiar number', at, { status: 'spent' });
      if (id === 'M02' && record.flags.sharedDepot) {
        const van = s.vehicles.find(car => car.id === record.text.blue);
        prop(view, 'shared-keys', 'key-board', 'MAL + ENZO · SHARED DELIVERIES', point(van ?? at, -4, 0), { status: 'spent' });
      }
      if (id === 'M09' && record.flags.honest)
        prop(view, 'true-appraisal', 'sale-board', 'HYBRID · ESTATE ENGINE · REBUILT REAR', point(at, 4, -4), { status: 'spent' });
      if (id === 'M10' && record.flags.falseFee)
        prop(view, 'fee-policy', 'sale-board', 'RELEASE PAID MEANS PAID · NO EXTRA FEES', point(at, -3, -3), { status: 'spent' });
      if (id === 'M11' && (record.flags.shared || record.flags.soldEstate))
        prop(view, 'estate-arrangement', 'key-board', record.flags.shared ? 'NEIGHBORHOOD ESTATE · SIGN OUT THE KEYS' : 'SOLD · CONDITION DISCLOSED', point(at, -4, 0), { status: 'spent' });
      if (id === 'M11' && record.flags.seatCover) {
        const estate = s.vehicles.find(car => car.id === record.text.estate);
        if (estate) prop(view, 'new-cover', 'seat-cover', 'Lena\'s replacement seat cover', estate, { color: 0xbb8e6b, status: 'spent' });
      }
      if (id === 'M13' && record.flags.queueCleared)
        prop(view, 'queue-barrier', 'barricade', 'Customers queue inside the curb', point(at, 5, -2), { status: 'spent' });
      if (id === 'M13' && record.flags.spoiled)
        prop(view, 'no-extinguishers', 'sale-board', 'NO EXTINGUISHERS', point(at, 2, 3), { status: 'spent' });
    }
    for (const actor of s.peds.filter(item => item.id.startsWith(`rare-${id.toLowerCase()}-`))) {
      view.actors ??= [];
      view.actors.push({ id: actor.id, name: actor.id.endsWith('-cleaner') ? 'Mo' : definition.contact,
        color: definition.accent, x: actor.x, z: actor.z, heading: actor.heading,
        pose: actor.mode === 'downed' ? 'down' : 'standing' });
    }
    return view;
  }
  switch (id) {
    case 'M01': {
      prop(view, 'chair', 'barber-chair', 'A haircut by headlight', point(at, 0, -12), { progress: run.progress });
      prop(view, 'light', 'work-light', 'Face the chair from this bay', point(at, 0, 5), { heading: 0, progress: run.progress });
      cast(view, s, run, 'barber', 'Sol', 0xc9ad81, point(at, -1.6, -10), 'working');
      cast(view, s, run, 'customer', 'Tariq', 0x547b81, point(at, 0, -12), 'sitting');
      if (run.stage === 0) {
        view.phase = 'Light the chair';
        target(view, 'lamps', 'Park, face the chair and leave work lamps on', point(at, 0, 5), 'parking-bay', 7, true);
      } else {
        view.phase = 'Give Sol enough steady light';
        view.pressure = `${Math.floor(run.values.lightWork ?? 0)} / 35 seconds of usable light`;
        target(view, 'finish-short', 'Tell Sol you have to leave', point(at, -1.6, -10), 'inspection-mark', 3);
      }
      break;
    }
    case 'M02': {
      view.phase = 'Exchange the vans without sealing the court';
      const blueAt = point(at, -8, -1), rustAt = point(at, 8, -1);
      prop(view, 'blue-bay', 'parking-bay', 'BLUE VAN', blueAt, { color: 0x648ca0, status: run.flags.blueParked ? 'spent' : 'target', heading: 0 });
      prop(view, 'rust-bay', 'parking-bay', 'RUST VAN', rustAt, { color: 0xb67e5d, status: run.flags.rustParked ? 'spent' : 'target', heading: 0 });
      cast(view, s, run, 'mal', 'Mal', 0x5d8391, point(at, -13, -7));
      cast(view, s, run, 'enzo', 'Enzo', 0xa97354, point(at, 13, -7));
      cast(view, s, run, 'lunch', 'Toby', 0x828976, point(at, 16, 1), 'sitting');
      if (run.flags.blueParked && run.flags.rustParked) target(view, 'settle-vans', 'Return both sets of keys', point(at, -13, -7), 'key-board');
      view.pressure = `${Number(run.flags.blueParked ?? false) + Number(run.flags.rustParked ?? false)} / 2 vans in place`;
      break;
    }
    case 'M03': {
      cast(view, s, run, 'bea', 'Bea', 0x9d7e97, point(at, 1, -5));
      cast(view, s, run, 'actor', 'Cal', 0x7b917f, point(at, 2, 0));
      prop(view, 'camera', 'camera', 'Practical take · real steering', point(at, -8, -3));
      prop(view, 'clapper', 'clapper', run.episode === 0 ? 'TAKE ONE' : 'TAKE TWO', point(at, 1, -5));
      if (run.episode === 2) {
        view.phase = 'Your small part';
        prop(view, 'screen', 'screen', 'LOW CLEARANCE · featuring Mara Venn', point(at, 0, -10), { variant: run.flags.messy ? 'messy' : 'clean', progress: scalar(run.stageTime / 18) });
        if (run.stageTime >= 18) target(view, 'screening', 'Talk after your scene', point(at, 0, 0), 'inspection-mark', 5);
        else view.pressure = 'Watch the practical take and its credits.';
      } else {
        const gate = run.stage === 0 ? point(at, -18, 3) : run.stage === 1 ? point(at, -3, 3) :
          run.episode === 1 ? point(at, 18, 9) : point(at, 23, 3);
        view.phase = run.stage === 0 ? 'Reverse the prop car into frame' : run.stage === 1 ? 'Stop while Cal finds the door' : 'Take the exit on Bea\'s cue';
        prop(view, 'take-mark', 'parking-bay', view.phase, gate, { status: 'target', heading: Math.PI / 2 });
        view.pressure = run.stage === 1 ? `${Math.floor(run.values.actorWait ?? 0)} / 8 seconds for the actor` : 'The prop car is marked with the clapper';
      }
      break;
    }
    case 'M04': {
      const car = carFor(s, run, 'history'), position = car ?? point(at, 0, -7);
      prop(view, 'card', 'sale-board', `ONE CAREFUL OWNER · $${run.values.price}`, point(at, -4, -4));
      cast(view, s, run, 'dealer', 'Dale', 0xa89a78, point(at, -6, 2));
      view.phase = run.stage === 0 ? 'Recognize what the paint cannot hide' : 'The car is sold as it stands';
      if (run.stage === 0) {
        if (!run.flags.panel) target(view, 'old-panel', 'Inspect the familiar damaged panel', point(position, 3.5, 0));
        if (!run.flags.radio) target(view, 'old-radio', 'Listen at the window', point(position, -3.5, 0));
      } else {
        target(view, 'buy-history', `Buy as-is · $${run.values.price}`, point(at, -6, 2), 'key-board');
        target(view, 'leave-history', 'Leave it with the dealer', point(at, 6, 2), 'sale-board');
      }
      break;
    }
    case 'M05': {
      view.phase = run.stage === 0 ? 'Clear the ambulance approach' : run.stage === 1 ? 'Stand at the marshal point and keep access clear' : 'Let the crew take over';
      cast(view, s, run, 'jo', 'Jo', 0xbb935f, point(at, -8, -3));
      cast(view, s, run, 'worker', 'Perry', 0x817a5f, point(at, -5, -12), 'down');
      cast(view, s, run, 'medic', 'Medic', 0xd1cbb4, point(at, -7, 9));
      prop(view, 'stretcher', 'stretcher', 'Crew equipment · load stabilized', point(at, -5, -14.5));
      prop(view, 'van-bay', 'parking-bay', 'Blocking van goes here', point(at, 14, -1), { heading: 0, status: run.stage > 0 ? 'spent' : 'target' });
      prop(view, 'corridor', 'barricade', 'KEEP CLEAR', point(at, 4, 1));
      if (run.stage === 1) target(view, 'marshal', 'Signal the clear approach', point(at, -8, 5), 'traffic-cone');
      if (run.stage === 2) view.pressure = 'The crew is moving in. Keep people and cars out of the marked approach.';
      break;
    }
    case 'M06': {
      cast(view, s, run, 'cleaner', 'Mo', 0xa4b09b, point(at, -1, -2));
      prop(view, 'phone', 'phone', 'Public telephone', point(at, -9, -3));
      if (run.stage === 0) {
        view.phase = 'Look through the window'; target(view, 'window', 'Look inside the stationary car', point(at, 6, -6));
      } else {
        view.phase = run.stage === 1 ? 'One name, then the telephone' : 'The report has been made';
        cast(view, s, null, 'deceased', 'A resident', 0x777f7c, point(at, 9, -6), 'sitting');
        if (!run.flags.name) target(view, 'name', 'Read the visible work badge', point(at, 12, -6), 'report');
        if (!run.flags.reported) target(view, 'report', run.flags.name ? 'Report the death · give the name' : 'Report the death · identity unknown', point(at, -9, -3), 'phone');
        if (run.flags.reported && run.stage === 2) {
          target(view, 'wait-responder', 'Remain with Mo for the responder', point(at, -1, -2), 'report');
          target(view, 'leave-reported', 'Leave after making the report', point(at, -9, 3));
        }
        if (run.stage === 3) {
          view.phase = 'Remain while the responder reaches the car';
          cast(view, s, run, 'responder', 'Responder', 0xa9c3b9, point(at, -11, 6));
          view.progress = scalar(run.stageTime / 12);
        }
      }
      break;
    }
    case 'M07': {
      const line = Math.floor(run.values.callLine ?? 0);
      if (episode === 2 && run.stage === 0) {
        view.phase = 'Choose what you want to tell him about';
        target(view, 'harbor-phone', 'Call from the harbor phone', { x: -349, z: 70 }, 'phone');
        target(view, 'garden-phone', 'Call from the garden phone', { x: -350, z: -574 }, 'phone');
      } else {
        const phone = episode === 2 ? { x: run.values.phoneX, z: run.values.phoneZ } : at;
        prop(view, 'phone', 'phone', 'The Other End', phone);
        view.phase = 'A familiar voice on the telephone';
        if (run.stageTime >= 1.5) target(view, 'next-line', line >= CALLS[episode].length - 1 ? 'Finish the call' : 'Keep talking', phone, 'phone');
        view.progress = line / CALLS[episode].length;
      }
      break;
    }
    case 'M08': {
      const work = run.values.queueWork ?? 0, z = work < 14 ? 0 : work < 28 ? -2 : -4;
      view.phase = 'One supper; several opinions';
      prop(view, 'window', 'food-window', 'ONE SUPPER LEFT', point(at, 0, -8));
      prop(view, 'place', 'queue-mark', 'The place you agreed to keep', point(at, 0, z), { status: 'target', progress: work / 42 });
      cast(view, s, run, 'cook', 'Rae', 0xc2a17b, point(at, 0, -8), 'working');
      cast(view, s, run, 'cutter', 'A man in a hurry', 0x967c8b, point(at, 5, 1));
      cast(view, s, run, 'regular', 'Queue regular', 0x899c84, point(at, 0, -5));
      target(view, 'keep-place', 'Keep Viv\'s place', point(at, 0, z), 'queue-mark', 2.6);
      if (work >= 14) target(view, 'sell-place', 'Sell the place · $15', point(at, 5, 1), 'cash-tin', 2.6);
      if (work >= 28) target(view, 'buy-supper', 'Buy the last supper for yourself · $6', point(at, -3, -7), 'food-window', 2.6);
      view.pressure = `${Math.floor(work)} / 42 seconds · advance with the queue`;
      break;
    }
    case 'M09': {
      const car = carFor(s, run, 'hybrid') ?? point(at, 0, -9);
      cast(view, s, run, 'buyer', 'Nolan', 0x9a9d80, point(at, 7, -4));
      cast(view, s, run, 'seller', 'Drew', 0xa38a77, point(at, -7, -4));
      prop(view, 'bench', 'appraisal-bench', 'Original? Useful? Both?', point(at, 0, 1));
      if (run.stage === 0) {
        view.phase = 'Give an informed opinion';
        if (!run.flags.body) target(view, 'body', 'Inspect the body and panel seams', point(car, 3.5, 0));
        if (!run.flags.engine) target(view, 'engine', 'Read the engine marking', point(car, 0, -4));
        if (!run.flags.stamp) target(view, 'stamp', 'Compare the rear production stamp', point(car, 0, 4));
      } else {
        view.phase = 'The car is useful; the provenance is false';
        target(view, 'explain', 'Explain the competent hybrid · $35 appraisal', point(at, 7, -4), 'appraisal-bench');
        target(view, 'dismiss', 'Call it a fake and walk away', point(at, 0, 3));
        target(view, 'endorse', 'Knowingly endorse the false claim · $120', point(at, -7, -4), 'cash-tin');
      }
      break;
    }
    case 'M10':
      cast(view, s, run, 'owner', 'Mrs Keene', 0x93a8aa, point(at, 12, 1));
      cast(view, s, run, 'attendant', 'Attendant', 0xbda374, point(at, -3, -3));
      prop(view, 'keys', 'key-board', 'RELEASE ALREADY PAID', point(at, -3, -3));
      if (episode > 0) {
        view.phase = 'An invented fee has a real owner';
        target(view, 'repay-fee', 'Return the $80 you took', point(at, 12, 1), 'cash-tin');
        target(view, 'refuse-repayment', 'Keep the money and refuse her', point(at, -3, -3), 'key-board');
      } else if (run.stage === 0) {
        view.phase = 'Bring the car clear of the bay';
        prop(view, 'handoff', 'parking-bay', 'Owner\'s handover', point(at, 5, 2), { status: 'target', heading: 0 });
      } else {
        view.phase = 'The customer owes nothing more';
        target(view, 'release-free', 'Hand over the keys without charge', point(at, 12, 1), 'estate-keys');
        target(view, 'false-fee', 'Lie about a second release fee · $80', point(at, -3, -3), 'cash-tin');
      }
      break;
    case 'M11': {
      const estate = carFor(s, run, 'estate');
      cast(view, s, run, episode ? 'borrower' : 'arthur', episode ? 'Lena' : 'Arthur', 0x81967f, point(at, -4, 0));
      prop(view, 'keys', 'estate-keys', episode ? 'Your estate, your decision' : 'A separately offered car', point(at, -4, 0));
      if (episode === 0) {
        view.phase = run.stage === 0 ? 'Look at what is being offered' : 'Your existing car remains yours';
        if (run.stage === 0) target(view, 'inspect-estate', 'Inspect the offered estate', estate ? point(estate, 3, 0) : point(at, 13, -3));
        else {
          target(view, 'accept-estate', 'Accept this estate and its keys', point(at, -4, 0), 'estate-keys');
          target(view, 'decline-estate', 'Leave it for somebody else', point(at, 4, 5));
        }
      } else if (episode === 1) {
        view.phase = 'A loan requires your separate consent';
        target(view, 'lend-estate', 'Lend the estate; return at Union Garage', point(at, -4, 0), 'estate-keys');
        target(view, 'keep-estate', 'Keep the estate for your own use', point(at, 5, 3));
        if (estate && gap(estate, at) > 18) {
          view.pressure = `Arthur's estate is ${Math.round(gap(estate, at))} m from Lena. Bring it here if you want to lend it.`;
          target(view, 'estate-location', "Arthur's estate · retrieve it for this handover", estate, 'estate-keys', 0);
        }
      } else {
        view.phase = 'The car has acquired a little history';
        if (estate && run.flags.seatCover) prop(view, 'new-cover', 'seat-cover', 'Lena\'s replacement seat cover', estate, { color: 0xbb8e6b, status: 'spent' });
        target(view, 'reclaim-estate', 'Reclaim it with its new dents and cover', point(at, -4, 0), 'estate-keys');
        target(view, 'share-estate', 'Let the sharing arrangement continue', point(at, 5, 3), 'estate-keys');
        target(view, 'sell-estate', 'Sell with its history disclosed · $260', point(at, -9, 5), 'cash-tin');
      }
      break;
    }
    case 'M12': {
      cast(view, s, run, 'oren', 'Oren', 0xb99576, point(at, -3, -2), 'working');
      prop(view, 'model', 'miniature-table', 'A city that fits in a boot', point(at, 0, -3), { variant: run.text.model ?? 'pristine', progress: run.progress });
      if (run.stage === 0) {
        view.phase = 'Choose which working frontage to model';
        target(view, 'choose-ramp', 'Study the garage ramp', point(at, -6, 2), 'miniature-ramp');
        target(view, 'choose-awning', 'Study the market awning', point(at, 0, 3), 'miniature-awning');
        target(view, 'choose-gate', 'Study the court side entrance', point(at, 6, 2), 'miniature-gate');
      } else if (run.stage === 1) {
        const site = modelSites[run.text.site];
        view.phase = `Observe · ${site.label}`;
        target(view, 'observe', 'Watch how this frontage is actually used', site.at, `miniature-${run.text.site}`, 4);
      } else if (run.stage === 2) {
        view.phase = 'Bring the practical detail into the model';
        target(view, 'lift-module', 'Lift the repaired service detail', point(at, -6, 2), `miniature-${run.text.site}`);
        target(view, 'pristine', 'Keep Oren\'s pristine version', point(at, 6, 2), 'miniature-table');
      } else {
        view.phase = 'Place the module without crushing the frontage';
        target(view, 'place-module', 'Set the working detail into the model', point(at, 0, -3), 'miniature-table', 3);
      }
      break;
    }
    case 'M13':
      cast(view, s, run, 'paz', 'Paz', 0xd1ad7b, point(at, 4, 0), 'working');
      cast(view, s, run, 'customer', 'Customer', 0x809c87, point(at, 8, 2));
      prop(view, 'grill', 'bonnet-grill', run.flags.spoiled ? 'The onions were not on fire' : 'CURBSIDE CUISINE · $6', point(at, -3, 0), { variant: run.flags.spoiled ? 'spoiled' : 'cooking' });
      prop(view, 'barrier', 'barricade', 'Keep the queue off the curb', point(at, run.flags.barrierLifted ? 5 : 9, run.flags.barrierLifted ? -2 : 3));
      view.phase = run.flags.spoiled ? 'You put out dinner' : 'Smoke, onions and a missing engine';
      if (run.flags.spoiled) {
        target(view, 'make-good', 'Pay for the spoiled service · $18', point(at, 4, 0), 'cash-tin');
        target(view, 'leave-grill', 'Leave without making good', point(at, 9, 3));
      } else {
        target(view, 'buy-food', 'Buy supper · $6', point(at, 4, 0), 'food-window');
        target(view, run.flags.barrierLifted ? 'set-barrier' : 'lift-barrier', run.flags.barrierLifted ? 'Place the barrier beside the queue' : 'Help move the queue barrier',
          point(at, run.flags.barrierLifted ? 5 : 9, run.flags.barrierLifted ? -2 : 3), 'barricade');
      }
      break;
  }
  return view;
}

function canPay(s: GameState, run: RareRun, h: RareHooks, amount: number): boolean {
  if (s.player.cash >= amount) return true;
  say(run, h, 'Mara', `I do not have $${amount}.`); return false;
}
function usefulLight(car: VehicleState, chair: Vec2): boolean {
  const dx = chair.x - car.x, dz = chair.z - car.z, length = Math.hypot(dx, dz);
  return car.health > 0 && (car.damage?.front ?? 0) < .85 && length > 6 && length < 29 &&
    (dx * Math.sin(car.heading) - dz * Math.cos(car.heading)) / length > .94 && Math.abs(car.speed) < .7;
}
/** Only reachable current-stage selections can mutate an event. */
export function useMaraRare(s: GameState, run: RareRun, targetId: string, w: WorldDefinition, h: RareHooks): boolean {
  const chosen = maraRareView(s, run.id, run).targets.find(item => item.id === targetId);
  if (!chosen || gap(rarePlayer(s), chosen) > (chosen.radius ?? 3.2) ||
    (s.player.vehicleId && !chosen.inVehicle) ||
    (!s.player.vehicleId && !clearFootSegment(s.player, chosen, w, .08))) return false;
  if (['M01', 'M02', 'M03'].includes(run.id)) return useWorkScene(s, run, chosen, h);
  if (['M04', 'M05', 'M06'].includes(run.id)) return useStreetScene(s, run, chosen, h);
  if (['M07', 'M08', 'M09', 'M10'].includes(run.id)) return useSocialScene(s, run, chosen, h);
  return useLaterScene(s, run, chosen, h);
}
function useWorkScene(s: GameState, run: RareRun, chosen: RareTarget, h: RareHooks): boolean {
  const at = run.origin;
  if (run.id === 'M01') {
    if (chosen.id === 'finish-short') {
      run.flags.shortHaircut = true;
      settle(s, run, h, 'Sol finished with the torch. The uneven side became a running joke.'); return true;
    }
    const car = s.vehicles.find(item => item.id === s.player.vehicleId);
    if (!car || !usefulLight(car, point(at, 0, -12))) {
      say(run, h, 'Sol', 'Face the chair, stop the car, and use lamps that still work.'); return true;
    }
    car.workLights = true; run.text.lampCar = car.id; run.values.lightWork = 0;
    if (!run.vehicles.includes(car.id)) run.vehicles.push(car.id);
    rareStage(run, 1, h);
    say(run, h, 'Sol', 'Leave the work lamps on. You can get out now. He has been holding his breath since Tuesday.'); return true;
  }
  if (run.id === 'M02') {
    if (!run.flags.blueParked || !run.flags.rustParked) return false;
    const blue = carFor(s, run, 'blue'), rust = carFor(s, run, 'rust');
    const damage = Math.max(0, run.values.blueHealth - (blue?.health ?? 0)) + Math.max(0, run.values.rustHealth - (rust?.health ?? 0));
    run.values.bodywork = damage;
    run.flags.sharedVan = damage < 5;
    say(run, h, 'Mara', 'Next time, one of you could try being wrong for thirty seconds.');
    settle(s, run, h, damage < 5 ? 'Both vans left straight. Mal and Enzo agreed to share the blue delivery van.' :
      'The vans got out, with a scrape they will keep mentioning.', Math.max(0, Math.round(70 - damage * 2))); return true;
  }
  if (chosen.id === 'screening') {
    run.flags.screeningSeen = true;
    say(run, h, 'Bea', run.flags.messy ? 'The dent got the biggest laugh. I told you it belonged in the picture.' : 'That is your name. No stunt double. We could not afford one.');
    settle(s, run, h, run.flags.messy ? 'LOW CLEARANCE kept Mara\'s messy take and credited her on the poster.' : 'Mara\'s clean driving take made the neighborhood screening.'); return true;
  }
  return false;
}

function useStreetScene(s: GameState, run: RareRun, chosen: RareTarget, h: RareHooks): boolean {
  const targetId = chosen.id, at = run.origin;
  if (run.id === 'M04') {
    if (targetId === 'old-panel') {
      run.flags.panel = true; say(run, h, 'Mara', 'That crease is mine. New paint did not straighten it.');
    } else if (targetId === 'old-radio') {
      run.flags.radio = true; say(run, h, 'Mara', `Still on ${run.text.radio || 'the same station'}. Nobody even changed the dial.`);
    } else if (targetId === 'buy-history') {
      if (!canPay(s, run, h, run.values.price)) return true;
      s.player.cash -= run.values.price; run.flags.boughtHistory = true; run.text.ownedVehicleId = run.text.history;
      say(run, h, 'Dale', 'As it stands. You heard me say it.');
      settle(s, run, h, 'Mara bought back the car as it stood, with the damage she recognized intact.'); return true;
    } else if (targetId === 'leave-history') {
      run.flags.leftHistory = true;
      settle(s, run, h, 'The dealer kept the old car. Its damage did not become somebody else\'s past.'); return true;
    }
    if (run.stage === 0 && run.flags.panel && run.flags.radio) rareStage(run, 1, h); else h.capture();
    return true;
  }
  if (run.id === 'M05') {
    const van = carFor(s, run, 'blocking');
    if (targetId !== 'marshal' || !van || gap(van, point(at, 14, -1)) > 4.5 || !stopped(van)) {
      say(run, h, 'Jo', 'The van needs to stay in the side bay. We need the whole approach.'); return true;
    }
    const ambulance = carFor(s, run, 'ambulance');
    if (!ambulance || ambulance.health <= 0) { h.fail('The ambulance cannot move. Jo has called another crew.'); return true; }
    ambulance.driver = 'traffic'; ambulance.role = 'mission'; ambulance.route = [point(at, 0, -10)]; ambulance.routeIndex = 0;
    run.flags.signaled = true; rareStage(run, 2, h); say(run, h, 'Jo', 'That is enough. Stay clear and let them get him.'); return true;
  }
  if (targetId === 'window') {
    run.flags.discoveredDeath = true; rareStage(run, 1, h); say(run, h, 'Mara', 'Mo. He is not sleeping. We need the telephone.');
  } else if (targetId === 'name') {
    run.flags.name = true; run.text.residentName = 'Martin Vale';
    say(run, h, 'Mara', 'Martin Vale. Night cleaner. That is enough to give them a name.'); h.capture();
  } else if (targetId === 'report') {
    run.flags.reported = true; rareStage(run, 2, h);
    spawnPerson(s, run, 'responder', point(at, -11, 6));
    say(run, h, 'Mara', run.flags.name ? 'A man has died in a parked car. His name is Martin Vale. Civic Hall curb.' : 'A man has died in a parked car. I do not know his name. Civic Hall curb.');
  } else if (targetId === 'wait-responder') {
    run.flags.stayed = true; rareStage(run, 3, h);
    say(run, h, 'Mo', 'I will check the occupied ones from now on. Not bang on the glass. Just check.');
  } else if (targetId === 'leave-reported') {
    settle(s, run, h, run.flags.name ? 'Martin\'s name went into the report. Mo waited for the responding crew.' : 'Mara reported the death and left Mo with the responding crew.');
  }
  return true;
}

function useSocialScene(s: GameState, run: RareRun, chosen: RareTarget, h: RareHooks): boolean {
  const targetId = chosen.id;
  if (run.id === 'M07') {
    if (targetId === 'harbor-phone' || targetId === 'garden-phone') {
      run.text.view = targetId === 'garden-phone' ? 'garden' : 'harbor';
      run.values.phoneX = chosen.x; run.values.phoneZ = chosen.z;
      rareStage(run, 1, h); say(run, h, CALLS[2][0][0], CALLS[2][0][1]); return true;
    }
    const line = Math.floor(run.values.callLine ?? 0);
    if (line >= CALLS[run.episode].length - 1) {
      settle(s, run, h, run.episode === 0 ? 'A wrong number became a conversation. They may speak again at the Community Radio phone.' :
        run.episode === 1 ? 'The caller can ring South Ferry or Highwater gardens. Mara can answer either phone when passing.' :
        run.text.view === 'garden' ? 'Mara described Highwater\'s gardens to someone who owed her nothing.' :
        'Mara described the harbor to someone who owed her nothing.', 0, run.episode < 2);
    } else {
      run.values.callLine = line + 1; run.stageTime = 0;
      const [speaker, words] = CALLS[run.episode][line + 1];
      say(run, h, speaker, run.episode === 2 && line + 1 === 1 && run.text.view === 'garden'
        ? 'Gardens. Everything clipped straight. Somebody gets paid to keep it that way.'
        : run.episode === 2 && line + 1 === 3 && run.text.view === 'garden' ? 'It is. I do not usually stop to look.' : words);
      h.capture();
    }
    return true;
  }
  if (run.id === 'M08') {
    if (targetId === 'keep-place') {
      once(run, h, 'held', 'Mara', 'I am holding a place. Apparently it is valuable property.'); run.flags.defendedPlace = true; return true;
    }
    if (targetId === 'sell-place') {
      run.flags.soldPlace = true; settle(s, run, h, 'Mara sold Viv\'s place for $15. The night-window regulars remember the price.', 15); return true;
    }
    if (!canPay(s, run, h, 6)) return true;
    s.player.cash -= 6; run.flags.tookSupper = true;
    settle(s, run, h, 'Mara bought the last supper for herself. Viv found food elsewhere, and remembered.'); return true;
  }
  if (run.id === 'M09') {
    if (targetId === 'body' || targetId === 'engine' || targetId === 'stamp') {
      run.flags[targetId] = true;
      const lines = { body: 'Good panel work. Wrong seams for an original body.', engine: 'Estate engine marking. A sensible fit. Not the original unit.', stamp: 'Rear section came from another production run. Somebody built this; nobody preserved it.' };
      say(run, h, 'Mara', lines[targetId]);
      if (flagsCount(run, ['body', 'engine', 'stamp']) === 3) rareStage(run, 1, h); else h.capture();
    } else if (targetId === 'explain') {
      run.flags.honest = true; say(run, h, 'Mara', 'It is three cars. Two of them were good. Judge the work, not the story.');
      settle(s, run, h, 'Nolan bought a useful hybrid with his eyes open. The appraisal board now describes the actual parts.', 35);
    } else if (targetId === 'dismiss') {
      run.flags.dismissed = true; settle(s, run, h, 'Mara called out the false provenance and left the sale to its participants.');
    } else if (targetId === 'endorse') {
      run.flags.lied = true; settle(s, run, h, 'Mara took $120 to endorse a false provenance. Nolan remembers whose opinion he bought.', 120);
    }
    return true;
  }
  if (targetId === 'repay-fee') {
    if (!canPay(s, run, h, 80)) return true;
    s.player.cash -= 80; run.flags.refunded = true;
    say(run, h, 'Mrs Keene', 'That was mine. We are square on the money. That is all.');
    settle(s, run, h, 'Mara returned the invented $80 fee. The release window now displays NO EXTRA FEES.');
  } else if (targetId === 'refuse-repayment') {
    run.flags.refusedRefund = true;
    say(run, h, 'Mrs Keene', 'Then say that plainly. You took it because you could.');
    settle(s, run, h, 'Mara kept the invented fee. Mrs Keene warned the attendant; the window displays NO EXTRA FEES.');
  } else if (targetId === 'release-free') {
    run.flags.honestRelease = true; say(run, h, 'Mrs Keene', 'Thank you. I thought this was going to be another argument.');
    settle(s, run, h, 'Mara returned the paid-up car without inventing a fee. Mrs Keene remembers her help.');
  } else if (targetId === 'false-fee') {
    run.flags.falseFee = true; run.values.fee = 80;
    say(run, h, 'Mrs Keene', 'He said it was paid. I heard him. Eighty dollars. I will remember that.');
    settle(s, run, h, 'Mara invented an $80 release fee. Mrs Keene will return to this window after checking the charge.', 80, true);
  }
  return true;
}

function useLaterScene(s: GameState, run: RareRun, chosen: RareTarget, h: RareHooks): boolean {
  const id = chosen.id;
  if (run.id === 'M11') return useEstate(s, run, chosen, h);
  if (run.id === 'M12') {
    if (id.startsWith('choose-')) {
      const site = id.slice(7); if (!modelSites[site]) return false;
      run.text.site = site; rareStage(run, 1, h);
      say(run, h, 'Oren', 'Look at what people actually use. I can draw a beautiful wall without your help.');
    } else if (id === 'observe') {
      run.flags.observed = true; rareStage(run, 2, h); say(run, h, 'Mara', modelSites[run.text.site].line);
    } else if (id === 'lift-module') {
      run.flags.carryingModule = true; rareStage(run, 3, h); say(run, h, 'Oren', 'Careful. That tiny drainpipe took longer than the real one.');
    } else if (id === 'pristine') {
      run.text.model = 'pristine'; settle(s, run, h, 'Mara left Oren\'s clean architectural version intact. It later appeared at Canal Market.');
    } else if (id === 'place-module') {
      run.text.model = run.text.site; run.flags.carryingModule = false; say(run, h, 'Mara', 'Pretty. Now they can bring the bins through.');
      settle(s, run, h, `The market miniature included the working ${run.text.site}${run.flags.patchedModule ? ', with a repair to the model itself' : ''}.`);
    }
    return true;
  }
  if (id === 'buy-food') {
    if (!canPay(s, run, h, 6)) return true;
    s.player.cash -= 6; run.flags.boughtFood = true; say(run, h, 'Paz', 'Six dollars. No mileage.');
    settle(s, run, h, 'Mara recognized a grill under the bonnet and bought supper.');
  } else if (id === 'lift-barrier') {
    run.flags.barrierLifted = true; say(run, h, 'Paz', 'Beside the queue, not across it. You would be surprised.'); h.capture();
  } else if (id === 'set-barrier') {
    run.flags.queueCleared = true; settle(s, run, h, 'Mara moved the barrier so customers could queue clear of the curb.');
  } else if (id === 'make-good') {
    if (!canPay(s, run, h, 18)) return true;
    s.player.cash -= 18; run.flags.madeGood = true;
    settle(s, run, h, 'Mara paid for the onions she extinguished. The grill acquired a NO EXTINGUISHERS sign.');
  } else if (id === 'leave-grill') {
    settle(s, run, h, 'Mara left the spoiled grill unpaid. Paz\'s NO EXTINGUISHERS sign is not a joke to him.');
  }
  return true;
}

function useEstate(s: GameState, run: RareRun, chosen: RareTarget, h: RareHooks): boolean {
  const id = chosen.id, estate = carFor(s, run, 'estate');
  if (id === 'inspect-estate') {
    rareStage(run, 1, h); say(run, h, 'Mara', 'Tired, straight enough, and offered by its actual owner. That is unusual.'); return true;
  }
  if (id === 'accept-estate') {
    run.flags.acceptedEstate = true; run.text.ownedVehicleId = run.text.estate;
    settle(s, run, h, 'Arthur gave Mara his estate. Her existing car remained hers. Lena can be met by the Low Ward memorial frontage.', 0, true); return true;
  }
  if (id === 'decline-estate') {
    run.flags.declinedEstate = true; settle(s, run, h, 'Mara left Arthur\'s estate for somebody who needed it.'); return true;
  }
  if (id === 'lend-estate') {
    if (!estate || gap(estate, run.origin) > 18 || s.player.vehicleId === estate.id || !stopped(estate)) {
      say(run, h, 'Lena', 'Bring Arthur\'s estate here, stop, and get out before handing over its keys. No rush.'); return true;
    }
    run.flags.loaned = true; run.values.loanHealth = estate.health; run.values.loanedAt = s.time;
    if (s.safehouse.garage?.id === estate.id) s.safehouse.garage = null;
    settle(s, run, h, 'Mara explicitly lent the estate. Lena promised to return it at Union Garage.', 0, true); return true;
  }
  if (id === 'keep-estate') {
    run.flags.keptEstate = true; settle(s, run, h, 'Mara kept her estate for her own work. Lena accepted the answer.'); return true;
  }
  if (id === 'reclaim-estate') {
    run.flags.reclaimed = true; run.flags.loaned = false;
    settle(s, run, h, 'Mara reclaimed the estate with its dent, new seat cover and shared history.'); return true;
  }
  if (id === 'share-estate' || id === 'sell-estate') {
    run.flags.shared = id === 'share-estate'; run.flags.soldEstate = id === 'sell-estate'; run.flags.loaned = false;
    run.text.ownedVehicleId = '';
    settle(s, run, h, id === 'share-estate' ? 'The estate stayed in the small neighborhood sharing arrangement.' :
      'Mara sold the estate for $260 with its condition and history disclosed.', id === 'sell-estate' ? 260 : 0); return true;
  }
  return false;
}

function stepWorkingScene(s: GameState, run: RareRun, dt: number, w: WorldDefinition, h: RareHooks): void {
  const at = run.origin;
  if (run.id === 'M01') {
    if (run.stage !== 1) return;
    const car = s.vehicles.find(item => item.id === run.text.lampCar);
    if (!car || car.health <= 0) { h.fail('Sol returned to the torch after losing the usable lights.'); return; }
    car.workLights = true;
    if (!run.vehicles.includes(car.id)) run.vehicles.push(car.id);
    if (usefulLight(car, point(at, 0, -12))) run.values.lightWork = (run.values.lightWork ?? 0) + dt;
    run.progress = scalar((run.values.lightWork ?? 0) / 35);
    if ((run.values.lightWork ?? 0) > 8) once(run, h, 'large-light', 'Mara', 'You asked for a light. This is the large one.');
    if ((run.values.lightWork ?? 0) > 20) once(run, h, 'cut', 'Tariq', 'If I wanted the cheap side twice I would have said.');
    if (run.progress >= 1) { run.flags.haircutFinished = true; settle(s, run, h, 'Sol finished the haircut by Mara\'s lamps. He knows her as Lights now.'); }
    return;
  }
  if (run.id === 'M02') {
    const blue = carFor(s, run, 'blue'), rust = carFor(s, run, 'rust');
    if (!blue || !rust || blue.health <= 0 || rust.health <= 0) { h.fail('A van was disabled. The keys went back with the damage recorded.'); return; }
    run.flags.blueParked = stopped(blue) && gap(blue, point(at, -8, -1)) < 3.5;
    run.flags.rustParked = stopped(rust) && gap(rust, point(at, 8, -1)) < 3.5;
    run.progress = (Number(run.flags.blueParked) + Number(run.flags.rustParked)) / 2;
    if (run.elapsed > 8) once(run, h, 'charge', 'Mara', 'I charge extra if either of you helps.');
    if (run.elapsed > 24) once(run, h, 'lunch', 'Toby', 'He is always first. Especially when he is second.');
    return;
  }
  if (run.id === 'M03') {
    if (run.episode === 2) { run.progress = scalar(run.stageTime / 18); return; }
    const car = carFor(s, run, 'film');
    if (!car || car.health <= 0) { run.flags.messy = true; run.flags.failed = true; h.fail('The prop car was disabled. Filming stopped with the damage recorded.'); return; }
    if (car.health < run.values.takeHealth - 3) run.flags.messy = true;
    if (s.player.vehicleId !== car.id) return;
    if (run.stage === 0 && gap(car, point(at, -18, 3)) < 4 && forward(car) < -.2) {
      rareStage(run, 1, h); say(run, h, 'Bea', 'Good. Forward to the next chalk mark. Cal, find the door this time.');
    } else if (run.stage === 1 && gap(car, point(at, -3, 3)) < 4 && stopped(car)) {
      run.values.actorWait = (run.values.actorWait ?? 0) + dt;
      const actor = actorFor(s, run, 'actor');
      const door = point(car, Math.cos(car.heading) * 2.2, Math.sin(car.heading) * 2.2);
      if (actor) walkTo(actor, door, 1.2, dt, s, w, .6);
      if (run.values.actorWait >= 8 && actor && gap(actor, door) < 1.4) {
        actor.mode = 'riding'; actor.vehicleId = car.id;
        rareStage(run, 2, h); say(run, h, 'Bea', run.episode ? 'Smoke cue. Make the curved exit. Keep driving.' : 'Door is shut. Exit, exit, exit.');
      }
    } else if (run.stage === 2) {
      const exit = run.episode === 1 ? point(at, 18, 9) : point(at, 23, 3);
      if (gap(car, exit) < 5) {
        run.values.actorWait = 0;
        settle(s, run, h, run.flags.messy ? 'Bea kept the messy practical take. Mara has another invitation.' : 'Mara delivered the driving take. Bea kept her name for the credits.', 45, true);
      }
    }
    run.progress = run.stage / 3; return;
  }
  const van = carFor(s, run, 'blocking'), ambulance = carFor(s, run, 'ambulance');
  if (!van || !ambulance || ambulance.health <= 0) { h.fail('The approach could not be completed. Jo called another crew.'); return; }
  if (run.stage === 0 && stopped(van) && gap(van, point(at, 14, -1)) < 4.5) {
    rareStage(run, 1, h); say(run, h, 'Jo', 'That is room. Come to the cone and wave them through.');
  }
  if (run.stage === 2) {
    // Driver/route are transient in ordinary vehicle snapshots: reconstruct them on resume.
    if (gap(ambulance, point(at, 0, -10)) >= 3.5 && !run.flags.ambulanceArrived) {
      ambulance.driver = 'traffic'; ambulance.route = [point(at, 0, -10)]; ambulance.routeIndex = 0;
    } else {
      run.flags.ambulanceArrived = true;
      ambulance.driver = null; ambulance.vx = 0; ambulance.vz = 0; ambulance.speed = 0;
      const medic = actorFor(s, run, 'medic'), worker = actorFor(s, run, 'worker');
      if (medic && worker) walkTo(medic, point(worker, -1.5, 0), 2.2, dt, s, w, .6);
      run.values.medicalWork = (run.values.medicalWork ?? 0) + dt;
      if (run.values.medicalWork > 5) {
        if (worker) { worker.mode = 'riding'; worker.vehicleId = ambulance.id; }
        run.flags.accessCleared = true;
        settle(s, run, h, 'The ambulance reached Perry. The loading apron now keeps its access marked.');
      }
    }
    run.progress = .65 + scalar((run.values.medicalWork ?? 0) / 5) * .35;
  } else run.progress = run.stage / 3;
}

/** Actual driving, light alignment, actor movement and queue position determine progress. */
export function stepMaraRare(s: GameState, run: RareRun, input: GameInput, dt: number, w: WorldDefinition, h: RareHooks): void {
  const casualty = run.actors.map(id => s.peds.find(actor => actor.id === id)).find(actor => actor && actor.health <= 0);
  if (casualty) { run.flags.failed = true; h.fail('The encounter ended after somebody was killed. The consequence stays with this visit.'); return; }
  if (['M01', 'M02', 'M03', 'M05'].includes(run.id)) { stepWorkingScene(s, run, dt, w, h); return; }
  if (run.id === 'M04') run.progress = flagsCount(run, ['panel', 'radio']) / 3;
  if (run.id === 'M06') {
    run.progress = flagsCount(run, ['discoveredDeath', 'name', 'reported']) / 3;
    const responder = actorFor(s, run, 'responder');
    if (responder && run.flags.reported) walkTo(responder, point(run.origin, 6, -6), 1.8, dt, s, w, 1.3);
    if (run.stage === 3 && run.stageTime >= 12 && responder && gap(responder, point(run.origin, 6, -6)) < 3) {
      settle(s, run, h, run.flags.name ? 'Martin was identified and reported. Mara remained with Mo; the cleaner now checks the curb.' :
        'The death was reported. Mara stayed with Mo while the responding crew took over.');
    }
  }
  if (run.id === 'M07') run.progress = (run.values.callLine ?? 0) / CALLS[run.episode].length;
  if (run.id === 'M09') run.progress = flagsCount(run, ['body', 'engine', 'stamp']) / 4;
  if (run.id === 'M11') run.progress = run.episode === 0 ? run.stage / 2 : .5;
  if (run.id === 'M10' && run.episode === 0) {
    const car = carFor(s, run, 'release');
    if (!car || car.health <= 0) { h.fail('The paid-up car was disabled before its owner received it.'); return; }
    if (run.stage === 0 && stopped(car) && gap(car, point(run.origin, 5, 2)) < 3.7) {
      rareStage(run, 1, h); say(run, h, 'Mrs Keene', 'That is mine. Thank you. He said everything was already paid.');
    }
    run.progress = run.stage / 2;
  }
  if (run.id === 'M12') {
    run.progress = run.stage / 4;
    if (run.flags.carryingModule && (input.sprint || input.attack) && !run.flags.patchedModule) {
      run.flags.patchedModule = true; say(run, h, 'Oren', 'All right. Now the model needs a repair too.'); h.capture();
    }
  }
  if (run.id === 'M08') stepQueue(s, run, input, dt, w, h);
  if (run.id === 'M13') stepGrill(s, run, h);
}

function stepQueue(s: GameState, run: RareRun, input: GameInput, dt: number, w: WorldDefinition, h: RareHooks): void {
  const work = run.values.queueWork ?? 0, position = point(run.origin, 0, work < 14 ? 0 : work < 28 ? -2 : -4);
  if (!s.player.vehicleId && gap(s.player, position) < 2.8 && !input.attack) run.values.queueWork = work + dt;
  const cutter = actorFor(s, run, 'cutter');
  const viv = actorFor(s, run, 'viv');
  if (viv) walkTo(viv, work < 32 ? point(run.origin, -13, 8) : point(run.origin, -2, -6), 2, dt, s, w, .5);
  if (cutter && work > 8 && work < 28) walkTo(cutter, point(run.origin, 3.8, work < 14 ? 1 : -1), 1.4, dt, s, w, .4);
  if (work > 8) once(run, h, 'friend', 'Queue cutter', 'My friend! You were keeping my place, weren\'t you?');
  if (work > 14) once(run, h, 'forfeit', 'Queue regular', 'She asked the woman. Not the entire city.');
  if (work > 26) once(run, h, 'offer', 'Queue cutter', 'Fifteen dollars. For standing somewhere else.');
  run.progress = scalar(work / 42);
  if (work >= 42) {
    run.flags.keptPlace = true; say(run, h, 'Viv', 'Thanks. Yes, I really was coming back.');
    settle(s, run, h, 'Mara held Viv\'s place. The night-window regulars remember that she kept her word.');
  }
}
function stepGrill(s: GameState, run: RareRun, h: RareHooks): void {
  const grill = point(run.origin, -3, 0);
  for (const event of s.events) {
    if (event.id <= (run.values.seenEvent ?? 0) || event.effect?.kind !== 'extinguish' || event.x === undefined || event.z === undefined) continue;
    const dx = grill.x - event.x, dz = grill.z - event.z, distance = Math.hypot(dx, dz);
    const aimed = distance < 1 || ((event.effect.directionX ?? 0) * dx + (event.effect.directionZ ?? -1) * dz) / distance > .45;
    if (distance <= event.effect.radius + 1 && aimed && !run.flags.spoiled) {
      run.flags.spoiled = true; say(run, h, 'Paz', 'Those were ONIONS. You have put out dinner.'); h.capture();
    }
  }
  run.values.seenEvent = s.eventSerial;
}

/** Environment changes happen outside the camera; active choices remain in the episode. */
export function stepMaraRareWorld(s: GameState, w: WorldDefinition, h: RareDirectorHooks): void {
  const at = rarePlayer(s), city = s.protagonists.active === 'mara';
  const sleepingAt = point(maraRareAnchor('M06'), 9, -6);
  let sleeping = s.rare.records.M06;
  if (city && !sleeping?.flags.seeded && !sleeping?.known && gap(at, sleepingAt) > 65 && gap(at, sleepingAt) < 145 &&
    !s.rare.active && s.time - (sleeping?.values.seedAttemptAt ?? -100) > 10) {
    sleeping ??= rareRecord(s.rare, 'M06'); sleeping.values.seedAttemptAt = s.time;
    const car = h.spawnVehicle('rare-m06-sleeping', 'harbor-longroof', sleepingAt, 0);
    if (car) {
      sleeping.text.sleeping = car.id;
      sleeping.values.seededAt = s.time; sleeping.flags.seeded = true;
      car.color = 0x899b8d; h.capture();
    }
  }
  if (sleeping?.flags.seeded && !sleeping.flags.seedLeft && gap(at, sleepingAt) > 155) {
    sleeping.flags.seedLeft = true; h.capture();
  }
  if (sleeping?.flags.seeded && !sleeping.known && !sleeping.flags.disturbed) {
    const car = s.vehicles.find(item => item.id === sleeping!.text.sleeping);
    if (car && (car.id === s.player.vehicleId || car.health < 99 || gap(car, sleepingAt) > 3)) {
      // A car the player drove or damaged cannot retroactively acquire this unattended death.
      sleeping.flags.disturbed = true; h.capture();
    }
  }
  if (sleeping?.completed && sleeping.flags.reported && !sleeping.flags.curbCleared && gap(at, sleepingAt) > 150) {
    const car = s.vehicles.find(item => item.id === sleeping!.text.sleeping);
    if (!car || (car.id !== s.player.vehicleId && car.id !== s.safehouse.garage?.id &&
      !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id))) {
      s.vehicles = s.vehicles.filter(item => item.id !== sleeping!.text.sleeping);
      s.rare.vehicles = s.rare.vehicles.filter(item => item.id !== sleeping!.text.sleeping);
      s.peds = s.peds.filter(actor => actor.id !== 'rare-m06-responder');
      sleeping.flags.curbCleared = true; h.capture();
    }
  }
  if (sleeping?.completed && sleeping.flags.reported) {
    const cleaner = s.peds.find(actor => actor.id === 'rare-m06-cleaner');
    const dt = Math.min(.1, Math.max(0, s.time - (sleeping.values.cleanerTime ?? s.time)));
    sleeping.values.cleanerTime = s.time;
    if (cleaner && cleaner.health > 0) walkTo(cleaner,
      Math.floor(s.time / 18) % 2 ? point(sleepingAt, -3, 0) : point(sleepingAt, -10, 4), 1.1, dt, s, w, .6);
  }
  const vans = s.rare.records.M02;
  if (vans?.completed && vans.flags.sharedVan && !vans.flags.sharedDepot && gap(at, maraRareAnchor('M02')) > 150) {
    const blue = s.vehicles.find(car => car.id === vans.text.blue);
    if (blue && blue.health > 0 && blue.id !== s.player.vehicleId && blue.id !== s.safehouse.garage?.id &&
      blue.id !== s.checkpoint.vehicle?.id &&
      !Object.values(s.protagonists.poses).some(pose => pose.vehicleId === blue.id)) {
      blue.color = 0x688d78;
      for (const [slot, dx] of [['mal', -3], ['enzo', 3]] as const) {
        const worker = s.peds.find(actor => actor.id === `rare-m02-${slot}`);
        if (worker && worker.health > 0) { worker.x = blue.x + dx; worker.z = blue.z + 3; }
      }
      vans.flags.sharedDepot = true; h.capture();
    }
  }
  returnLoanedEstate(s, w, h);
}

/** A loan's return is authored offscreen travel, following the player's explicit consent. */
function returnLoanedEstate(s: GameState, w: WorldDefinition, h: RareDirectorHooks): void {
  const record = s.rare.records.M11;
  if (!record || record.completed || record.episode !== 2 || !record.flags.loaned || record.flags.returned || s.rare.active?.id === 'M11') return;
  const estate = s.vehicles.find(car => car.id === record.text.estate), destination = point(maraRareAnchor('M11', 2), 8, -5);
  if (!estate || estate.id === s.player.vehicleId || gap(estate, s.player) < 130 || gap(destination, s.player) < 130 ||
    s.time - (record.values.loanedAt ?? s.time) < 75 || !clearFootSegment(destination, destination, w, 2.5) ||
    s.vehicles.some(car => car !== estate && gap(car, destination) < 7)) return;
  estate.x = destination.x; estate.z = destination.z; estate.heading = 0;
  estate.previous = { ...destination, heading: 0 }; estate.vx = 0; estate.vz = 0; estate.speed = 0; estate.driver = null;
  estate.health = Math.max(1, estate.health - 4); estate.damage ??= createVehicleDamage(estate.health);
  estate.damage.left = Math.min(1, estate.damage.left + .11); estate.damage.lastHealth = estate.health;
  record.flags.returned = true; record.flags.seatCover = true;
  record.text.returnMemory = 'Lena returned the estate with a new seat cover and one disclosed dent.';
  s.rare.revision++; h.capture();
}
