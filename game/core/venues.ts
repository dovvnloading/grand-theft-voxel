import { VENUES, venueById, venueDoor, venueEntrance, venueIsLive } from '../venues';
import type { VenueDefinition, VenueInteraction } from '../venue-types';
import { HEIST_VENUE_ID } from '../heist-types';
import { slackRoom } from './slack';
import { foodById, restaurantByVenue } from '../food';
import { consumeFood, nutritionPurchaseReason } from '../nutrition';
import { clearAnimalInjury } from './animal-injuries';
import { lotteryRetailer } from '../lottery-retailers';
import { betweenJobs, hazardousThreshold, insideDangerReason } from './safehouse';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { courtesyTalking } from './mission05';
import { clearFootSegment } from './foot-navigation';
import { pointVehicleContact } from './vehicle-footprint';
import { POOL_REGULARS, poolRegular, regularPresent } from '../pool-regulars';
import { POOL_VENUE_ID } from '../pool-types';
import { spotNightlife } from '../nightlife-events';
import { nightlifeWeather } from './nightlife';
import { HOLDUP_TARGETS } from '../holdups';
import { holdupServiceReason } from './holdups';
import { regionalMorning } from '../regions/chapter';
import { isDecember, isFarShore } from '../regions/finale';
import { memoryBeat } from '../high-water';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

const RADIUS = .3;
const ARCADE_SECONDS = 8;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });

/** The bill heard inside is the same one advertised outside. Outdoor events keep their own weather status. */
function roomProgram(venue: VenueDefinition, state: GameState): string | undefined {
  if (!venueNightlifeEnabled(state) || venueNightlifeReason(state, venue)) return;
  const place = spotNightlife(venue.id, state.time, nightlifeWeather(state)), event = place?.event;
  if (event && !event.outdoors && (event.phase === 'live' || event.phase === 'ending'))
    return `${event.title} · ${event.stageLabel}. ${place?.moment?.description ?? event.description}`;
  return place && place.energy > .09 ? place.moment?.description : undefined;
}

export interface VenueHooks {
  canCapture(): boolean;
  capture(): void;
  emit(key: string, extra: Partial<GameEvent>): void;
}

/** The directory can plan a drive, while actually entering always requires walking. */
export function venueAccessReason(s: GameState, allowVehicle = false, venueId?: string): string | null {
  // A Slack Water beat set indoors is the one job that sends its lead through a public door.
  const jobRoom = !!venueId && slackRoom(s) === venueId;
  if (s.venue || s.safehouse.inside) return 'Step outside before choosing another place.';
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before going inside.';
  if (!allowVehicle && s.player.vehicleId) return 'Park and enter on foot.';
  if (s.yard || s.city.active || crimePlayerBusy(s) || courtesyTalking(s) || !(jobRoom || cityCanStart(s))
    || s.palace && s.palace.phase !== 'finished'
    || !(s.mission.stage === 'offer' || s.city.freeRoam || betweenJobs(s))) return 'Finish the current job before visiting.';
  return insideDangerReason(s);
}

/** Public rooms respect permanent changes made by the story. */
export function venueEntryReason(s: GameState, venue: VenueDefinition): string | null {
  if (venue.id === 'mercer-diner' && s.story.mercer === 'moved'
    && (s.rewardLedger.includes('m06_pay') || s.story.stage === 'm06_meal'))
    return 'Mercer moved to East Quay. The diner is shuttered.';
  if (venue.id === HEIST_VENUE_ID && s.heist?.stage === 'done')
    return 'Vesper Mutual is closed. A notice taped inside the glass refers depositors to Crown Development.';
  return null;
}

/** Story daylight and memories do not acquire a night program from the saved clock. */
export function venueNightlifeEnabled(s: GameState): boolean {
  return (s.city.freeRoam || !regionalMorning(s.regional)) && !isDecember(s.regional?.finale)
    && !isFarShore(s.regional?.finale) && !memoryBeat(s.highWater?.beat);
}

/** A local closure affects that address, without darkening every other late venue. */
export function venueNightlifeReason(s: GameState, venue: VenueDefinition): string | null {
  const closure = venueEntryReason(s, venue);
  if (closure) return closure;
  const till = HOLDUP_TARGETS.find(target => target.venueId === venue.id);
  return till ? holdupServiceReason(s, till.id) : null;
}

/** A reachable standing point belongs to the actual facade, never to a roof center. */
export function nearbyVenue(s: GameState, world: WorldDefinition): VenueDefinition | undefined {
  if (s.venue || s.safehouse.inside || s.player.vehicleId) return;
  let closest: VenueDefinition | undefined, best = 2.85;
  for (const venue of VENUES) {
    const entrance = venueEntrance(venue, world);
    if (!entrance) continue;
    const gap = distance(s.player, entrance);
    if (gap < best && clearFootSegment(s.player, entrance, world, .28)) {
      closest = venue; best = gap;
    }
  }
  return closest;
}

/** Same dimensions and rotation as the rendered fixtures; rugs and wall signs opt out. */
export function venueCanStand(venue: VenueDefinition, p: Vec2, radius = RADIUS): boolean {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)
    || Math.abs(p.x) > venue.width / 2 - radius - .12
    || Math.abs(p.z) > venue.depth / 2 - radius - .12) return false;
  return !venue.props.some(prop => {
    if (prop.solid === false) return false;
    const turn = prop.rotation ?? 0, c = Math.cos(turn), s = Math.sin(turn);
    const dx = p.x - prop.x, dz = p.z - prop.z;
    // THREE's Y rotation: local +X turns toward world -Z.
    const x = dx * c - dz * s, z = dx * s + dz * c;
    return Math.abs(x) < prop.w / 2 + radius && Math.abs(z) < prop.d / 2 + radius;
  });
}

function clearRoomSegment(venue: VenueDefinition, a: Vec2, b: Vec2): boolean {
  const steps = Math.max(1, Math.ceil(distance(a, b) / .16));
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    if (!venueCanStand(venue, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, .04)) return false;
  }
  return true;
}

function indoorSpawn(venue: VenueDefinition): Vec2 | undefined {
  if (venueCanStand(venue, venue.entry)) return point(venue.entry);
  // A furnishing revision cannot leave a visitor embedded in a cabinet.
  for (let radius = .25; radius <= 4; radius += .25) for (let step = 0; step < 24; step++) {
    const angle = step * Math.PI / 12;
    const p = { x: venue.entry.x + Math.sin(angle) * radius, z: venue.entry.z + Math.cos(angle) * radius };
    if (venueCanStand(venue, p)) return p;
  }
}

function exteriorPosition(s: GameState, venue: VenueDefinition, world: WorldDefinition): Vec2 | undefined {
  const entrance = venueEntrance(venue, world), door = venueDoor(venue, world);
  if (!entrance || !door) return;
  const clear = (p: Vec2) => p.x > world.bounds.minX + .7 && p.x < world.bounds.maxX - .7
    && p.z > world.bounds.minZ + .7 && p.z < world.bounds.maxZ - .7 && p.z >= door.z + .7
    && !hazardousThreshold(s, p)
    && clearFootSegment(p, p, world, .62)
    && clearFootSegment(entrance, p, world, .32)
    && !s.vehicles.some(car => distance(car, p) < 18 && pointVehicleContact(p, .75, car));
  // Keep the original safe threshold if it remains free; street actors freeze during a visit.
  if (distance(s.player, entrance) <= 3.5 && clear(s.player)) return point(s.player);
  if (clear(entrance)) return point(entrance);
  for (const radius of [.8, 1.6, 2.5, 3.5, 5, 7, 9, 12]) for (let step = 0; step < 24; step++) {
    const angle = step * Math.PI / 12;
    const p = { x: entrance.x + Math.sin(angle) * radius, z: entrance.z + Math.cos(angle) * radius };
    if (clear(p)) return p;
  }
}

export function venueArcadeMeter(s: GameState): { position: number; secondsLeft: number; targetMin: number; targetMax: number } | null {
  const round = s.venue?.arcade;
  if (!round) return null;
  const elapsed = Math.max(0, s.time - round.startedAt);
  return { position: .5 - .5 * Math.cos(elapsed * Math.PI * 2 / 1.8),
    secondsLeft: Math.max(0, ARCADE_SECONDS - elapsed), targetMin: .42, targetMax: .58 };
}

type IndoorAction = { kind: 'exit'; venue: VenueDefinition } | { kind: 'activity'; venue: VenueDefinition; item: VenueInteraction };
function indoorAction(s: GameState): IndoorAction | undefined {
  const visit = s.venue, venue = venueById(visit?.venueId);
  if (!visit || !venue) return;
  if (distance(visit, venue.entry) <= 1.6 && clearRoomSegment(venue, visit, venue.entry)) return { kind: 'exit', venue };
  let selected: VenueInteraction | undefined, nearest = 1.8;
  for (const item of venue.interactions) {
    const gap = distance(visit, item);
    if (gap < nearest && clearRoomSegment(venue, visit, item)) { selected = item; nearest = gap; }
  }
  return selected ? { kind: 'activity', venue, item: selected } : undefined;
}

function healthAmount(s: GameState, item: VenueInteraction): number {
  return Math.max(0, Math.min(100 - s.player.health, item.heal ?? (item.kind === 'care' ? 40 : item.kind === 'food' ? 24 : 8)));
}

export function venueInteractionPrompt(s: GameState, world: WorldDefinition, vehicleAvailable = false): string | null {
  if (!s.venue) {
    const venue = nearbyVenue(s, world);
    if (!venue) return null;
    const reason = venueAccessReason(s, false, venue.id) ?? venueEntryReason(s, venue);
    return reason && vehicleAvailable ? null : reason ?? `Enter ${venue.name}`;
  }
  if (s.venue.pool) return null;
  const action = indoorAction(s);
  if (!action) return null;
  if (action.kind === 'exit') return `Leave ${action.venue.name}`;
  if (s.holdups.active || s.holdups.pending) return 'Service suspended · leave through the marked exit';
  const { item, venue } = action, visit = s.venue;
  if (visit.arcade) return 'Stop the marker in the gold window';
  if (item.kind === 'pool') {
    const here = POOL_REGULARS.filter(regular => regularPresent(regular, s.time)).length;
    return `${item.label} · ${here ? `${here} ${here === 1 ? 'regular' : 'regulars'} looking for a game` : 'practice rack'}`;
  }
  if (item.kind === 'dance') return !venueIsLive(venue, s.time) ? 'Dance floor opens with the night program'
    : visit.activity === 'dance' ? 'Stop dancing' : item.label;
  if (item.kind === 'listen' && visit.activity === 'listen') return 'Stop listening';
  if (item.kind === 'arcade') return `${item.label} · free timing game`;
  if ((item.kind === 'food' || item.kind === 'coffee') && restaurantByVenue(venue.id)
    && (item.cost || item.heal)) return `Browse ${restaurantByVenue(venue.id)!.name} menu`;
  if (item.kind === 'food' || item.kind === 'coffee' || item.kind === 'care') {
    const cost = item.cost ?? 0, amount = Math.ceil(healthAmount(s, item));
    if (!cost && item.heal === 0) return `${item.label} · complimentary`;
    return `${item.label} · $${cost} · ${amount ? `+${amount} health` : 'health full'}`;
  }
  return item.label;
}

function feedback(s: GameState, hooks: VenueHooks, text: string, key = 'venue_activity', value?: number): void {
  const visit = s.venue;
  if (!visit) return;
  visit.feedback = text; visit.feedbackUntil = s.time + 9;
  hooks.emit(key, { ref: visit.venueId, text, ...(value === undefined ? {} : { value }) });
}

function useActivity(s: GameState, venue: VenueDefinition, item: VenueInteraction, hooks: VenueHooks): void {
  const visit = s.venue!;
  if (s.holdups.active || s.holdups.pending) {
    if (s.time >= visit.cooldownUntil) {
      visit.cooldownUntil = s.time + 1;
      feedback(s, hooks, 'Service is suspended. Leave through the marked exit.', 'venue_blocked');
    }
    return;
  }
  if (s.time < visit.cooldownUntil) return;
  // Choosing an opponent and a stake happens on the paused Back Room panel.
  if (item.kind === 'pool') {
    visit.activity = null; visit.activityTime = 0; visit.arcade = undefined;
    hooks.emit('pool_open', { ref: venue.id });
    return;
  }
  if (item.id === 'lottery-terminal' && lotteryRetailer(venue.id)) {
    visit.activity = null; visit.activityTime = 0; visit.arcade = undefined;
    hooks.emit('lottery_open', { ref: venue.id });
    return;
  }
  // Reading the menu is free. The paused counter screen submits one validated
  // dish transaction; holding the world interaction control never buys food.
  if ((item.kind === 'food' || item.kind === 'coffee') && (item.cost || item.heal)
    && restaurantByVenue(venue.id)) {
    visit.activity = null; visit.activityTime = 0; visit.arcade = undefined;
    hooks.emit('restaurant_open', { ref: venue.id });
    return;
  }
  visit.cooldownUntil = s.time + .4;
  if (visit.arcade) {
    const meter = venueArcadeMeter(s)!;
    const precise = meter.position >= meter.targetMin && meter.position <= meter.targetMax;
    const accuracy = Math.round((1 - Math.abs(meter.position - .5) * 2) * 100);
    visit.arcade = undefined;
    feedback(s, hooks, `${precise ? 'Clean hit' : 'Missed the mark'} · ${accuracy}% precision. ${precise ? 'Right in the target window.' : 'Watch the sweep and try another free round.'}`);
    return;
  }
  if (item.kind === 'food' || item.kind === 'coffee' || item.kind === 'care') {
    const cost = Math.max(0, item.cost ?? 0), amount = healthAmount(s, item);
    if (!cost && item.heal === 0) { feedback(s, hooks, item.text); return; }
    if (!amount) { feedback(s, hooks, 'You are already at full health. No charge.'); return; }
    if (s.player.cash < cost) { feedback(s, hooks, `You need $${cost} for ${item.label.toLowerCase()}. No charge.`, 'venue_blocked'); return; }
    if (!hooks.canCapture()) { feedback(s, hooks, 'Service is unavailable until the current job is resolved. No charge.', 'venue_blocked'); return; }
    s.player.cash -= cost; s.player.health = Math.min(100, s.player.health + amount);
    clearAnimalInjury(s);
    visit.cooldownUntil = s.time + 1.3;
    hooks.capture();
    feedback(s, hooks, `${item.text} · +${Math.ceil(amount)} health · $${cost}`, 'venue_purchase', cost);
    return;
  }
  if (item.kind === 'dance') {
    if (!venueIsLive(venue, s.time)) { feedback(s, hooks, 'The room is open. Dancing starts with the night program.'); return; }
    visit.activity = visit.activity === 'dance' ? null : 'dance'; visit.activityTime = 0;
    feedback(s, hooks, visit.activity ? `${roomProgram(venue,s)??item.text} Move to step off the floor.` : 'You step out of the rhythm.');
    return;
  }
  if (item.kind === 'listen') {
    visit.activity = visit.activity === 'listen' ? null : 'listen'; visit.activityTime = 0;
    feedback(s, hooks, visit.activity ? `${roomProgram(venue,s)??item.text} Move when you are ready.` : 'You leave the listening spot.');
    return;
  }
  visit.activity = null; visit.activityTime = 0;
  if (item.kind === 'arcade') {
    visit.arcade = { interactionId: item.id, startedAt: s.time };
    feedback(s, hooks, 'Free play. Stop the moving marker inside the gold window. Walking away cancels the round.');
    return;
  }
  const localNotice = venue.id === 'harbor-hotel' && ['porter', 'register'].includes(item.id)
    || venue.id === 'sutter-washhouse' && ['machine', 'folding'].includes(item.id)
    || venue.id === 'vesper-radio' && ['records', 'requests', 'booth'].includes(item.id)
    || venue.id === 'south-ferry' && ['departures', 'stories'].includes(item.id);
  const program = localNotice ? roomProgram(venue, s) : undefined;
  feedback(s, hooks, program ? `${item.text} ${program}` : item.text);
}

/** The menu can preview anywhere, but money changes hands only at its live counter. */
export function lotteryServiceReason(s: GameState, retailerId: string): string | null {
  const retailer = lotteryRetailer(retailerId);
  if (!retailer || s.venue?.venueId !== retailer.id)
    return 'Visit a licensed gas station or convenience-store terminal to buy, reveal, and collect tickets.';
  if (s.player.health <= 0 || s.recoveryTimer > 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before using the terminal.';
  if (s.holdups.active || s.holdups.pending) return 'The counter is closed while a police report is outstanding.';
  const action = indoorAction(s);
  if (!action || action.kind !== 'activity' || action.item.id !== 'lottery-terminal')
    return 'Walk up to the lottery terminal on the customer side of the counter.';
  return null;
}

/** The menu can preview anywhere, but money changes hands only at its live counter. */
export function restaurantServiceReason(s: GameState, venueId: string): string | null {
  const venue = venueById(venueId);
  if (!venue || !restaurantByVenue(venueId) || s.venue?.venueId !== venueId)
    return 'Visit the restaurant counter to place an order.';
  if (s.player.health <= 0 || s.recoveryTimer > 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before placing an order.';
  if (s.holdups.active || s.holdups.pending) return 'Service is suspended. Leave through the marked exit.';
  const action = indoorAction(s);
  if (!action || action.kind !== 'activity' || !['food', 'coffee'].includes(action.item.kind)
    || !(action.item.cost || action.item.heal)) return 'Walk up to the service counter to order.';
  return venueEntryReason(s, venue);
}

/** The Back Room panel can only rack from the cue rack, and never during a reported robbery. */
export function poolServiceReason(s: GameState): string | null {
  const visit = s.venue;
  if (!visit || visit.venueId !== POOL_VENUE_ID) return 'The pool table is in the back room at Union Taproom.';
  if (s.player.health <= 0 || s.recoveryTimer > 0) return 'Wait until recovery is complete.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before playing.';
  if (s.holdups.active || s.holdups.pending) return 'Service is suspended. Leave through the marked exit.';
  if (visit.pool) return null;
  const action = indoorAction(s);
  if (!action || action.kind !== 'activity' || action.item.kind !== 'pool') return 'Walk up to the cue rack beside the table.';
  return null;
}

/** Cash, healing, fullness and calories share one checkpoint transaction. */
export function purchaseRestaurantFood(s: GameState, venueId: string, foodId: string, hooks: VenueHooks): { ok: boolean; message: string } {
  const food = foodById(venueId, foodId);
  const reason = restaurantServiceReason(s, venueId)
    ?? (!food ? 'That dish is not on this menu.' : null)
    ?? (food ? nutritionPurchaseReason(s, food) : null)
    ?? (food && s.player.cash < food.price ? `You need $${food.price} for ${food.name.toLowerCase()}. No charge.` : null)
    ?? (!hooks.canCapture() ? 'Finish the current job before ordering. No charge.' : null);
  if (reason || !food) return { ok: false, message: reason ?? 'That dish is unavailable.' };
  if (!consumeFood(s, food)) return { ok: false, message: nutritionPurchaseReason(s, food) ?? 'This order is unavailable. No charge.' };
  const restored = Math.max(0, Math.min(100 - s.player.health, food.heal));
  s.player.cash -= food.price;
  s.player.health = Math.min(100, s.player.health + restored);
  // Interior frames do not tick wildlife injuries; commit ordinary healing
  // before the receipt is saved so reloading cannot restore the treated wound.
  if (restored > .1) clearAnimalInjury(s);
  s.venue!.activity = null; s.venue!.activityTime = 0;
  s.venue!.cooldownUntil = s.time + .6;
  const message = `${food.name} · $${food.price} · ${restored > 0 ? `+${Math.ceil(restored)} health` : 'Health already full'} · ${food.calories} cal`;
  hooks.capture();
  feedback(s, hooks, message, 'restaurant_purchase', food.price);
  return { ok: true, message };
}

/** Returning true consumes the input, including empty floor inside a public room. */
export function useVenue(s: GameState, world: WorldDefinition, hooks: VenueHooks, vehicleAvailable = false): boolean {
  if (s.venue) {
    const action = indoorAction(s);
    if (!action) return true;
    if (action.kind === 'activity') { useActivity(s, action.venue, action.item, hooks); return true; }
    const outside = exteriorPosition(s, action.venue, world);
    if (!outside) { feedback(s, hooks, 'The doorway is obstructed. The room remains open while the exit clears.', 'venue_blocked'); return true; }
    s.venue = null;
    Object.assign(s.player, outside, { heading: Math.PI, moving: false, sprinting: false, vehicleId: null, damageCooldown: .75 });
    hooks.capture();
    hooks.emit('venue_exit', { ref: action.venue.id, text: `${action.venue.name} · back on the street` });
    return true;
  }
  const venue = nearbyVenue(s, world);
  if (!venue) return false;
  const reason = venueAccessReason(s, false, venue.id) ?? venueEntryReason(s, venue);
  if (reason || !hooks.canCapture()) {
    // A closed public door cannot strand a driver beside a parked job vehicle.
    if (vehicleAvailable) return false;
    hooks.emit('venue_blocked', { ref: venue.id, text: reason ?? 'Finish the current job before visiting.' }); return true;
  }
  const spawn = indoorSpawn(venue), outside = exteriorPosition(s, venue, world);
  if (!spawn || !outside) {
    hooks.emit('venue_blocked', { ref: venue.id, text: 'The doorway is obstructed. Clear the entrance before going inside.' }); return true;
  }
  // Exterior coordinates are the persistent recovery point. The local visit is never serialized.
  Object.assign(s.player, outside, { heading: 0, moving: false, sprinting: false });
  s.venue = { venueId: venue.id, ...spawn, activity: null, activityTime: 0,
    feedback: roomProgram(venue,s)??venue.description, feedbackUntil: s.time + 9, cooldownUntil: s.time + .35 };
  s.venueWaypoint = null;
  Object.assign(s.foot, { attackTimer: 0, attackHeld: false, dodgeTimer: 0, sneaking: false });
  Object.assign(s.combat, { reloadTimer: 0, reloadWeapon: null, burstRemaining: 0, burstWeapon: null, actionTimer: 0, muzzleTimer: 0, aimBlend: 0 });
  Object.assign(s.arsenal, { aiming: false, aimBlend: 0, reloadLeft: 0 });
  hooks.capture();
  hooks.emit('venue_enter', { ref: venue.id, text: `${venue.name} · ${venue.subtitle}` });
  return true;
}

export function moveInVenue(s: GameState, input: GameInput, dt: number, hooks: VenueHooks): void {
  const visit = s.venue, venue = venueById(visit?.venueId);
  if (!visit || !venue) return;
  const magnitude = Math.hypot(input.moveX, input.moveZ);
  if (magnitude > .12) {
    visit.activity = null; visit.activityTime = 0;
    if (visit.arcade) { visit.arcade = undefined; feedback(s, hooks, 'You leave the cabinet. The free round is cancelled.'); }
  } else if (visit.activity) visit.activityTime += dt;
  if (visit.activity === 'dance' && !venueIsLive(venue, s.time)) {
    visit.activity = null; feedback(s, hooks, 'The last track fades. The public room remains open.');
  }
  if (visit.arcade && !venueArcadeMeter(s)!.secondsLeft) {
    visit.arcade = undefined; feedback(s, hooks, 'Time is up. Start another free round at the cabinet.');
  }
  if (!venueCanStand(venue, visit)) {
    const restored = indoorSpawn(venue);
    if (restored) Object.assign(visit, restored);
  }
  const before = point(visit), scale = Math.min(1, magnitude) / (magnitude || 1) * Math.min(dt, .05) * (input.sprint ? 4.6 : 3.1);
  const dx = input.moveX * scale, dz = input.moveZ * scale;
  const slices = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
  for (let index = 0; index < slices; index++) {
    if (venueCanStand(venue, { x: visit.x + dx / slices, z: visit.z })) visit.x += dx / slices;
    if (venueCanStand(venue, { x: visit.x, z: visit.z + dz / slices })) visit.z += dz / slices;
  }
  s.player.moving = distance(before, visit) > .00001;
  s.player.sprinting = s.player.moving && input.sprint;
  // Slow analog movement is still movement, even below the heading deadzone.
  if (s.player.moving) {
    visit.activity = null; visit.activityTime = 0;
    if (visit.arcade) { visit.arcade = undefined; feedback(s, hooks, 'You leave the cabinet. The free round is cancelled.'); }
  }
  if (magnitude > .12) s.player.heading = Math.atan2(input.moveX, -input.moveZ);
}

export function venueObjective(s: GameState, world: WorldDefinition): Objective | undefined {
  if (s.venue) {
    const venue = venueById(s.venue.venueId);
    if (!venue) return;
    const match = s.venue.pool;
    if (match) {
      const regular = poolRegular(match.opponent);
      return { title: 'The Back Room', detail: regular ? `Eight-ball against ${regular.name} · ${match.stake ? `$${match.stake} a rack` : 'friendly'}` : 'Practice rack',
        target: null, label: 'INSIDE · ' + venue.name.toUpperCase(), progress: 1 };
    }
    const detail = s.venue.arcade ? 'Stop the marker in the gold window. Walking away cancels the free round.'
      : s.venue.feedbackUntil > s.time ? s.venue.feedback
        : `${roomProgram(venue,s)??venue.subtitle} Explore the room. Return to the entrance to leave.`;
    return { title: venue.name, detail, target: null, label: 'INSIDE · ' + venue.name.toUpperCase(), progress: 1 };
  }
  const venue = venueById(s.venueWaypoint);
  if (!venue || venueAccessReason(s, true, venue.id) || venueEntryReason(s, venue)) return;
  const entrance = venueEntrance(venue, world);
  if (!entrance) return;
  return { title: venue.name, detail: `${venue.address} · ${venue.subtitle} Enter through the marked street door on foot.`,
    target: entrance, label: venue.name.toUpperCase(), progress: 1 - Math.min(1, distance(s.player, entrance) / 500) };
}
