import { ferryBoardingWindow } from '../city-content';
import { ISLAND_ENTRY, ISLAND_NAME, VACATION_POSTCARDS, islandAttractionAt, islandCanStand, restoreIslandFooting } from '../vacation-island';
import { consumeFood, nutritionPurchaseReason } from '../nutrition';
import { clearAnimalInjury } from './animal-injuries';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { betweenJobs } from './safehouse';
import { clearFootSegment } from './foot-navigation';
import { distanceToVehicle, pointVehicleContact } from './vehicle-footprint';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

export interface VacationHooks {
  canCapture(): boolean;
  capture(): void;
  emit(key: string, extra?: Partial<GameEvent>): void;
}
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const cooler = { id: 'saltwind-welcome-cooler', name: 'Saltwind welcome cooler', price: 0, heal: 15, calories: 120, fullness: 8 };

export function vacationBoardingPoint(world: WorldDefinition): Vec2 | null {
  const terminal = world.obstacles.find(box => box.id === 'city-ferry-terminal');
  return terminal ? ferryBoardingWindow(terminal) : null;
}

/** Shared by boarding prompts and the actual transaction; menus cannot bypass this gate. */
export function vacationAccessReason(s: GameState): string | null {
  if (s.lottery.vacation.trip) return 'Your return launch is waiting at the island jetty.';
  if (!s.rewardLedger.includes('m06_pay')) return 'Saltwind departures resume after the state lottery injunction is lifted.';
  if (s.lottery.vacation.vouchers < 1) return 'Win and claim a Saltwind Escapes holiday at a licensed lottery counter.';
  if (s.player.vehicleId) return 'Park nearby and board the launch on foot.';
  if (s.venue || s.safehouse.inside) return 'Step outside and walk to the South Ferry boarding window.';
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete before travelling.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before boarding the launch.';
  if (s.holdups.active || s.holdups.pending) return 'Resolve the shop incident before travelling.';
  if (s.yard || s.city.active || s.night.active || s.sideJob.active || s.businesses.active || s.racing.active || s.rare.active
    || s.county.ride || crimePlayerBusy(s) || !cityCanStart(s) || !(s.city.freeRoam || betweenJobs(s))
    || s.palace && s.palace.phase !== 'finished') return 'Finish your current work before taking a holiday.';
  if (s.combat.projectiles.length || s.arsenal.flights.length
    || s.combat.statuses.some(status => status.targetId === 'player' && status.remaining > 0)
    || s.animalInjury.bleedRemaining > 0 || s.animalInjury.limpRemaining > 0)
    return 'Let the danger pass and treat your wounds before boarding.';
  return null;
}

function hazardous(s: GameState, point: Vec2): boolean {
  return s.combat.hazards.some(hazard => hazard.kind === 'fire' && hazard.remaining > 0 && distance(hazard, point) < hazard.radius + 1.2)
    || s.vehicles.some(car => car.damage?.burning && distanceToVehicle(point, car) < 5);
}

/** Arrival is checked before consuming the voucher and again against revised scenery on return. */
function mainlandLanding(s: GameState, world: WorldDefinition): Vec2 | null {
  const boarding = vacationBoardingPoint(world);
  if (!boarding) return null;
  const clear = (p: Vec2) => p.x > world.bounds.minX + .7 && p.x < world.bounds.maxX - .7
    && p.z > world.bounds.minZ + .7 && p.z < world.bounds.maxZ - .7
    && !hazardous(s, p) && clearFootSegment(p, p, world, .62)
    && clearFootSegment(boarding, p, world, .30)
    && !s.vehicles.some(car => distance(car, p) < 18 && pointVehicleContact(p, .75, car));
  if (distance(s.player, boarding) <= 4 && clear(s.player)) return { x: s.player.x, z: s.player.z };
  if (clear(boarding)) return { ...boarding };
  for (const radius of [.8, 1.6, 2.5, 4, 6, 9, 12, 18, 25]) for (let step = 0; step < 24; step++) {
    const angle = step * Math.PI / 12;
    const candidate = { x: boarding.x + Math.sin(angle) * radius, z: boarding.z + Math.cos(angle) * radius };
    if (clear(candidate)) return candidate;
  }
  return null;
}

export function vacationPrompt(s: GameState, world: WorldDefinition): string | null {
  const vacation = s.lottery.vacation;
  if (vacation.trip) {
    const attraction = islandAttractionAt(vacation.trip);
    if (!attraction) return null;
    if (attraction.kind === 'rest' && vacation.trip.rested) return 'Save your island visit on the bungalow porch';
    if (attraction.kind === 'refresh' && vacation.trip.refreshed) return 'Read the café chalkboard';
    if (attraction.postcard && vacation.postcards.includes(attraction.postcard)) return `Enjoy ${attraction.name} · postcard collected`;
    return attraction.prompt;
  }
  // South Ferry serves the evacuation and its December crossing once Founders’ Night begins.
  if (s.regional?.storm || s.venue || s.safehouse.inside || s.player.vehicleId) return null;
  const boarding = vacationBoardingPoint(world);
  if (!boarding || distance(s.player, boarding) > 2.8 || !clearFootSegment(s.player, boarding, world, .28)) return null;
  return vacationAccessReason(s) ?? `Board for ${ISLAND_NAME} · use 1 holiday voucher`;
}

export function vacationInteract(s: GameState, world: WorldDefinition, hooks: VacationHooks): boolean {
  const vacation = s.lottery.vacation, trip = vacation.trip;
  if (trip) {
    const attraction = islandAttractionAt(trip);
    if (!attraction) return true;
    if (!hooks.canCapture()) { hooks.emit('vacation_note', { text: 'The launch clerk is securing your record. Try again in a moment.' }); return true; }
    if (attraction.kind === 'return') {
      const landing = mainlandLanding(s, world);
      if (!landing) { hooks.emit('vacation_note', { text: 'The mainland landing is obstructed. Your holiday and free return remain valid.' }); return true; }
      Object.assign(s.player, landing, { heading: Math.PI, vehicleId: null, moving: false, sprinting: false });
      vacation.trip = null;
      hooks.capture(); hooks.emit('vacation_return', { text: 'Back in Vesper Bay. The crossing was included; your parked transport is where you left it.' });
    } else if (attraction.kind === 'rest') {
      if (!trip.rested) { s.player.health = 100; clearAnimalInjury(s); trip.rested = true; }
      hooks.capture(); hooks.emit('vacation_rest', { text: attraction.text });
    } else if (attraction.kind === 'refresh') {
      if (trip.refreshed) { hooks.emit('vacation_note', { text: 'TODAY: lime cooler, sea breeze, no appointments. Your welcome drink has already been served.' }); return true; }
      const reason = nutritionPurchaseReason(s, cooler);
      if (reason) { hooks.emit('vacation_note', { text: reason }); return true; }
      if (!consumeFood(s, cooler)) return true;
      s.player.health = Math.min(100, s.player.health + cooler.heal); clearAnimalInjury(s); trip.refreshed = true;
      hooks.capture(); hooks.emit('vacation_refresh', { text: attraction.text });
    } else if (attraction.postcard) {
      const fresh = !vacation.postcards.includes(attraction.postcard);
      if (fresh) { vacation.postcards.push(attraction.postcard); hooks.capture(); }
      const collected = vacation.postcards.length;
      hooks.emit(fresh ? 'vacation_postcard' : 'vacation_note', { ref: attraction.postcard,
        text: attraction.text + (fresh ? ` Postcard ${collected}/${VACATION_POSTCARDS.length} added to your scrapbook.` : '') });
    }
    return true;
  }
  if (!vacationPrompt(s, world)) return false;
  const reason = vacationAccessReason(s);
  if (reason) { hooks.emit('vacation_note', { text: reason }); return true; }
  const landing = mainlandLanding(s, world);
  if (!landing || !hooks.canCapture()) { hooks.emit('vacation_note', { text: 'Wait for a clear, safe landing before boarding. Your voucher is still yours.' }); return true; }
  vacation.vouchers--; vacation.visits++;
  vacation.trip = { ...ISLAND_ENTRY, heading: 0, refreshed: false, rested: false };
  Object.assign(s.player, landing, { moving: false, sprinting: false });
  // Boarding ends the same transient foot and weapon actions as a venue door.
  // Mainland simulation is suspended, so a dodge or burst must not resume on return.
  Object.assign(s.foot, { attackTimer: 0, attackHeld: false, commandHeld: false, dodgeTimer: 0, sneaking: false });
  Object.assign(s.combat, { reloadTimer: 0, reloadWeapon: null, burstRemaining: 0, burstWeapon: null, actionTimer: 0, muzzleTimer: 0, aimBlend: 0 });
  Object.assign(s.arsenal, { aiming: false, aimBlend: 0, reloadLeft: 0 });
  s.venueWaypoint = null; s.trackHome = false;
  hooks.capture(); hooks.emit('vacation_depart', { text: 'Welcome to Saltwind Cay. Café, bungalow and three postcard views are yours to explore. The launch includes your return whenever you choose.' });
  return true;
}

export function moveOnVacation(s: GameState, input: GameInput, dt: number): void {
  const trip = s.lottery.vacation.trip;
  if (!trip) return;
  restoreIslandFooting(trip);
  const length = Math.hypot(input.moveX, input.moveZ);
  const scale = Math.min(1, length) / (length || 1) * Math.min(.05, Math.max(0, dt)) * (input.sprint ? 6.2 : 4.2);
  const beforeX = trip.x, beforeZ = trip.z;
  if (islandCanStand({ x: trip.x + input.moveX * scale, z: trip.z })) trip.x += input.moveX * scale;
  if (islandCanStand({ x: trip.x, z: trip.z + input.moveZ * scale })) trip.z += input.moveZ * scale;
  s.player.moving = trip.x !== beforeX || trip.z !== beforeZ;
  s.player.sprinting = s.player.moving && input.sprint;
  if (length > .1) trip.heading = Math.atan2(input.moveX, -input.moveZ);
}

export function vacationObjective(s: GameState): Objective | null {
  const vacation = s.lottery.vacation;
  if (!vacation.trip) return null;
  return { title: ISLAND_NAME, detail: 'Your time is your own. Explore the café, bungalow and coastal views. Return free from the southern jetty whenever you are ready.',
    target: null, label: `HOLIDAY · ${vacation.postcards.length}/${VACATION_POSTCARDS.length} POSTCARDS`, progress: vacation.postcards.length / VACATION_POSTCARDS.length };
}
