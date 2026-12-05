import { storyBusy } from '../people-like-us';
import { isWeapon } from '../arsenal';
import { WEAPON_IDS } from '../weapon-catalog';
import { combatOwns } from './combat';
import { resolveVehicleModel } from '../vehicle-catalog';
import { TEST_DONE } from '../siren-test';
import { farmWorking } from './bellwether';
import { TRUCK_ID, WAGON_ID } from '../bellwether';
import { FURNITURE, HOME, ROOM_BOUNDS, ROOM_SOLIDS, garageParkingX, hasHomeKeys, type SafehouseState, type HomeRoom, type CabinetItem } from '../safehouse';
import { clearFootSegment } from './foot-navigation';
import { distanceToVehicle } from './vehicle-footprint';
import type { GameInput, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

const near = (a: Vec2, b: Vec2, reach = 1.55) => Math.hypot(a.x - b.x, a.z - b.z) <= reach;
export function betweenJobs(s: GameState): boolean {
  if (s.rampage?.active) return false;
  if (s.rail?.ride) return false;
  if (s.industrial?.active) return false;
  if (s.racing?.active) return false;
  if (s.businesses?.active) return false;
  if (s.rare?.active) return false;
  const c = s.campaign;
  return s.mission.completed && !storyBusy(s) && !farmWorking(s) && !s.county.ride && !s.city.active && !s.sideJob.active && !s.night.active && (c.stage.endsWith('_offer') || c.stage === 'complete')
    && (c.testGate < 0 || c.testGate >= TEST_DONE) && !['seized', 'escape', 'return'].includes(c.courtesy);
}
export function canReceiveHomeCall(s: GameState): boolean {
  return s.protagonists.active==='mara' && s.safehouse.stage === 'waiting' && betweenJobs(s) && s.wanted.phase === 'clear' && s.recoveryTimer <= 0 && s.player.health > 0;
}
export function homeObjective(s: GameState): Objective | undefined {
  const h = s.safehouse;
  if (h.inside) return { title: h.inside.room === 'flat' ? 'West Tenements · Flat 4' : 'Private garage', detail: h.inside.room === 'flat'
    ? 'The steel cabinet is by the kitchen. Rest and save beside the bed. The east landing leads downstairs.'
    : h.garage ? 'Approach the driver’s side to take your car out. The stairs lead back to the flat.' : 'One empty bay. Bring a car to the shutter from the street.',
    target: null, label: 'WEST TENEMENTS', progress: 1 };
  if (!betweenJobs(s)) return;
  if (h.stage === 'keys') return { title: 'Pick up Tess’s keys', detail: 'On foot, look in the coffee tin by the back shutter at Bell Auto.', target: HOME.keys, label: 'BELL AUTO · KEY PICKUP', progress: .35 };
  if (s.trackHome && h.stage === 'home') return { title: 'Return to Flat 4', detail: 'West Tenements, across from Bell Auto. The garage opens onto the same street.', target: s.player.vehicleId ? HOME.bay : HOME.door, label: 'WEST TENEMENTS · HOME', progress: 1 };
  if (h.stage === 'directions') return { title: 'Let yourself in', detail: 'Cross the street to West Tenements. Look for the green door marked 4, beside the garage.', target: HOME.door, label: 'WEST TENEMENTS · FLAT 4', progress: .75 };
}

/** A live fire or a burning car at a doorway. Public rooms also use it to pick a safe exterior spot. */
export function hazardousThreshold(s: GameState, at: Vec2): boolean {
  return s.combat.hazards.some(hazard => hazard.kind === 'fire' && hazard.remaining > 0 && Math.hypot(hazard.x - at.x, hazard.z - at.z) < hazard.radius + 1.2)
    || s.vehicles.some(car => car.damage?.burning && distanceToVehicle(at, car) < 5);
}
/** The one door rule for public rooms and Flat 4: nobody goes inside while shots, thrown
 * ordnance, an effect on the player or a fire at the threshold are still live. */
export function insideDangerReason(s: GameState, at: Vec2 = s.player): string | null {
  if (s.combat.projectiles.length || s.arsenal.flights.length
    || s.combat.statuses.some(status => status.targetId === 'player' && status.remaining > 0)
    || hazardousThreshold(s, at)) return 'Let the danger pass before going inside.';
  return null;
}
type HomeAction = 'keys' | 'flat' | 'garage' | 'stairs' | 'street' | 'rest' | 'cabinet' | 'record' | 'park' | 'drive' | 'exit' | 'blocked';
export function homeInteraction(s: GameState, w: WorldDefinition): { action: HomeAction; prompt: string } | undefined {
  const h = s.safehouse, p = h.inside, car = s.vehicles.find(v => v.id === s.player.vehicleId);
  if (p) {
    if (p.room === 'flat') {
      if (near(p, HOME.flatDoor)) return { action: 'street', prompt: 'Leave Flat 4' };
      if (near(p, HOME.flatStairs)) return { action: 'stairs', prompt: 'Go down to the garage' };
      if (near(p, FURNITURE.radio, 1.45) && !near(p, HOME.cabinet, 1.25)) return { action: 'record', prompt: 'Tune the mantel radio' };
      if (near(p, HOME.cabinet)) return { action: 'cabinet', prompt: 'Open the steel cabinet' };
      if (near(p, HOME.bedside, 1.8)) return { action: 'rest', prompt: 'Rest and save' };
    } else {
      if (near(p, HOME.garageStairs)) return { action: 'stairs', prompt: 'Go upstairs to Flat 4' };
      if (near(p, HOME.garageDoor, 1.85)) return { action: 'street', prompt: 'Leave the garage on foot' };
      if (h.garage && near(p, HOME.driverDoor, 1.9)) return { action: 'drive', prompt: 'Drive out · ' + resolveVehicleModel(h.garage).name };
    }
    return;
  }
  if (h.stage === 'waiting' || !s.mission.completed) return;
  const reach = (point: Vec2, r: number) => near(s.player, point, r) && clearFootSegment(s.player, point, w, .12);
  if (!car && h.stage === 'keys' && betweenJobs(s) && reach(HOME.keys, 2.7)) return { action: 'keys', prompt: 'Take the keys from the coffee tin' };
  if (!hasHomeKeys(h)) return;
  const porch = !car && reach(HOME.door, 2.65), apron = car ? near(car, HOME.bay, 4.7) : reach(HOME.bay, 3.25);
  if (!porch && !apron) return;
  if (s.wanted.phase !== 'clear' || !betweenJobs(s)) return car ? undefined : { action: 'blocked', prompt: s.wanted.phase !== 'clear' ? 'Lose the tail before coming home' : 'Finish the active job to use the safehouse' };
  // Flat 4 follows the same door rule as public rooms: a room change never erases live danger.
  const danger = insideDangerReason(s, car ?? s.player);
  if (danger && !car) return { action: 'blocked', prompt: danger };
  if (porch) return { action: 'flat', prompt: 'Unlock Flat 4' };
  if (!car) return { action: 'garage', prompt: 'Open your garage' };
  if (Math.abs(car.speed) > 1 || car.health <= 0) return;
  if (car.damage?.burning || (car.damage?.heat ?? 0) >= .65)
    return { action: 'exit', prompt: 'Engine too hot for the garage · exit and extinguish the fire' };
  if (danger) return { action: 'blocked', prompt: danger };
  if (h.garage) return { action: 'exit', prompt: 'Bay occupied · exit vehicle' };
  if (!canStoreCar(s, car)) return { action: 'exit', prompt: 'Garage unavailable for this vehicle · exit vehicle' };
  return { action: 'park', prompt: 'Store ' + car.name + ' in your garage' };
}
export function canStoreCar(s: GameState, car: VehicleState): boolean {
  // Story and dispatch snapshots retain their own actors. The Crown is released after P00.
  return !car.damage?.burning && !car.damage?.exploded && (car.damage?.heat ?? 0) < .65
    && car.id !== s.regional?.ride && car.id !== TRUCK_ID && car.id !== WAGON_ID && (car.role !== 'mission' || car.id === 'crown' && s.mission.completed)
    && !/^(m0[1-9]-|side-|siren-|marr-|business-)/.test(car.id) && s.sideJob.carId !== car.id
    && !s.peds.some(ped => ped.vehicleId === car.id);
}
function canStand(home: SafehouseState, room: HomeRoom, x: number, z: number): boolean {
  const bounds = ROOM_BOUNDS[room];
  if (Math.abs(x)>bounds.x || Math.abs(z)>bounds.z) return false;
  if (ROOM_SOLIDS[room].some(b => Math.abs(x-b.x)<b.w/2+.28 && Math.abs(z-b.z)<b.d/2+.28)) return false;
  if (room==='flat' || !home.garage) return true;
  const spec=resolveVehicleModel(home.garage).spec;
  return Math.abs(x-garageParkingX(spec))>=spec.width/2+.26 || Math.abs(z)>=spec.length/2+.26;
}

/** An older checkpoint can occupy floor space now taken up by the TV or trolley. */
export function restoreIndoorFooting(home: SafehouseState): void {
  const p=home.inside;
  if (!p || canStand(home,p.room,p.x,p.z)) return;
  for (let radius=.20;radius<=4;radius+=.20) {
    for (let direction=0;direction<16;direction++) {
      const angle=direction*Math.PI/8;
      const x=p.x+radius*Math.cos(angle), z=p.z+radius*Math.sin(angle);
      if (canStand(home,p.room,x,z)) { p.x=x; p.z=z; return; }
    }
  }
  Object.assign(p,p.room==='flat'?HOME.flatDoor:HOME.garageStairs);
}

export function moveIndoors(s: GameState, input: GameInput, dt: number): void {
  const p = s.safehouse.inside!;
  const length = Math.hypot(input.moveX, input.moveZ), scale = Math.min(1, length) / (length || 1) * dt * (input.sprint ? 4.6 : 3.1);
  const beforeX = p.x, beforeZ = p.z;
  if (canStand(s.safehouse,p.room,p.x + input.moveX * scale,p.z)) p.x += input.moveX * scale;
  if (canStand(s.safehouse,p.room,p.x,p.z + input.moveZ * scale)) p.z += input.moveZ * scale;
  s.player.moving = p.x !== beforeX || p.z !== beforeZ;
  s.player.sprinting = s.player.moving && input.sprint;
  if (length > .1) s.player.heading = Math.atan2(input.moveX, -input.moveZ);
}

/** Ownership and ammunition have one ledger. The cabinet changes where the item can be drawn. */
export function transferCabinetItem(s: GameState, item: string, store: boolean): boolean {
  const h = s.safehouse;
  if (h.inside?.room !== 'flat' || !near(h.inside, HOME.cabinet) || !hasHomeKeys(h)) return false;
  if (isWeapon(item) ? !s.arsenal.owned.includes(item) : !WEAPON_IDS.some(id => id === item && combatOwns(s.combat, id))) return false;
  const id = item as CabinetItem;
  if (h.stowed.includes(id) === store) return false;
  if (store) {
    h.stowed.push(id);
    if (s.combat.equipped === id) {
      Object.assign(s.combat, { equipped: 'unarmed', reloadTimer: 0, reloadWeapon: null, burstRemaining: 0, burstWeapon: null });
    }
    if (s.arsenal.equipped === id) Object.assign(s.arsenal, { equipped: 'unarmed', reloadLeft: 0, aiming: false });
  } else h.stowed.splice(h.stowed.indexOf(id), 1);
  return true;
}
