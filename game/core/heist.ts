import { BANK_LAYOUT, HEIST, HEIST_DROP_SPOTS, HEIST_ITEMS, kianOnCall, money } from '../heist';
import { HEIST_BUSY_STAGES, HEIST_COLD_CAR, HEIST_SAVED_STAGES, HEIST_VENUE_ID, type HeistDrop, type HeistProgress,
  type HeistStage, type HeistState } from '../heist-types';
import { WEAPON_IDS, type EquipmentId } from '../weapon-catalog';
import { armoredBusy, grantSupply } from './armored';
import { cityCanStart } from './city-life';
import type { GameEvent, GameInput, GameState, Objective, Vec2, VehicleState } from './types';
import { CASH_LIMIT } from './cash';

/* The Late Drop. Mara takes the bank from the inside while Kian keeps the getaway car
 * running. When the first patrol reaches the front, control passes to Kian for the drive
 * to the loading door; Mara rides with him to the cold car and on to Flat 4. Tally washes
 * the vault money and pays it out as dead drops over the following days. */

export interface HeistHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  canCapture(): boolean;
  reportCrime(tier: number, at: Vec2): void;
  /** The description goes out for the abandoned car: drop to a search around it. */
  coolPursuit(at: Vec2): void;
  spawnVehicle(id: string, modelId: string, at: Vec2, heading: number): VehicleState | undefined;
  clear(p: Vec2, radius: number): boolean;
  /** Exit the current vehicle on foot through the game's normal door checks. */
  exitVehicle(): boolean;
  /** Leave Mara at the loading door and hand control to Kian at the wheel of the waiting car. */
  takeWheel(door: Vec2, carId: string | null): VehicleState | undefined;
  bankEntrance(): Vec2 | undefined;
  bankBuilding(): { x: number; z: number; width: number; depth: number } | undefined;
}

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const isEquipment = (id: string): id is EquipmentId => (WEAPON_IDS as readonly string[]).includes(id);
const INSIDE: readonly HeistStage[] = ['vestibule', 'takeover', 'office', 'code', 'vault'];
const DRIVING: readonly HeistStage[] = ['handoff', 'getaway', 'clean', 'stash'];
/** The lobby's street door in room coordinates; the venue's entry sits just inside it. */
const FRONT = { x: 0, z: 8.6 } as const;

export function freshHeist(progress?: HeistProgress): HeistState {
  return {
    stage: progress?.stage ?? 'none', cased: { camera: false, pedal: false, cart: false, ...progress?.cased },
    duffels: progress?.duffels ?? 0, choice: progress?.choice ?? '', take: progress?.take ?? 0,
    drops: structuredClone(progress?.drops ?? []), completedAt: progress?.completedAt ?? 0,
    stageTime: 0, eta: HEIST.eta, etaMax: HEIST.eta, filling: 0, coldCarId: null, getawayId: null, door: null,
    aboard: false, warned: false, commandHeld: false, lines: {},
  };
}
/** Checkpoints only ever hold a resumable stage; the night itself restarts at the bank door. */
export function snapshotHeist(state: HeistState): HeistProgress {
  const stage: HeistStage = HEIST_SAVED_STAGES.includes(state.stage) ? state.stage : state.stage === 'call' ? 'case' : 'walk';
  const night = stage === 'done';
  return { stage, cased: { ...state.cased }, duffels: night ? state.duffels : 0, choice: night ? state.choice : '',
    take: night ? state.take : 0, drops: structuredClone(state.drops), completedAt: night ? state.completedAt : 0 };
}
export function heistBusy(s: GameState): boolean { return HEIST_BUSY_STAGES.includes(s.heist.stage); }
export function heistInside(s: GameState): boolean { return INSIDE.includes(s.heist.stage); }
export function heistDriving(s: GameState): boolean { return DRIVING.includes(s.heist.stage); }

function stage(s: GameState, next: HeistStage): void { s.heist.stage = next; s.heist.stageTime = 0; }
function activeCar(s: GameState): VehicleState | undefined { return s.vehicles.find(car => car.id === s.player.vehicleId); }
function mara(s: GameState): boolean { return s.protagonists.active === 'mara'; }
function once(s: GameState, key: string): boolean { if (s.heist.lines[key]) return false; s.heist.lines[key] = true; return true; }
function free(s: GameState): boolean {
  return cityCanStart(s) && s.wanted.phase === 'clear' && !s.venue && !s.safehouse.inside && !s.yard
    && s.recoveryTimer <= 0 && !armoredBusy(s);
}
/** Mara, stopped in a working car within sight of the bank, with Kian on call. */
function canRally(s: GameState, car: VehicleState): boolean {
  return s.heist.stage === 'case' && mara(s) && kianOnCall(s) && Math.abs(car.speed) < 1.5
    && distance(car, HEIST.bankFront) < HEIST.rallyRadius && s.wanted.phase === 'clear' && cityCanStart(s);
}
function coldCarBeside(s: GameState, car: VehicleState): VehicleState | undefined {
  return s.vehicles.find(v => v.id === HEIST_COLD_CAR && v !== car && v.health > 0 && distance(v, car) < 10);
}
const atColdSpot = (car: Vec2) => distance(car, HEIST.coldCar) < 12;

/** A loading door on clear ground beside the bank; the street front is the last resort. */
function loadingDoor(s: GameState, hooks: HeistHooks): Vec2 {
  if (s.heist.door) return s.heist.door;
  const b = hooks.bankBuilding(), entrance = hooks.bankEntrance() ?? HEIST.bankFront;
  const candidates: Vec2[] = b ? [
    { x: b.x + b.width / 2 + 3.4, z: b.z }, { x: b.x - b.width / 2 - 3.4, z: b.z },
    { x: b.x + b.width / 2 + 3.4, z: b.z + b.depth / 4 }, { x: b.x - b.width / 2 - 3.4, z: b.z + b.depth / 4 },
    { x: b.x, z: b.z - b.depth / 2 - 3.6 }, { x: b.x + b.width / 2 - 2, z: b.z + b.depth / 2 + 5 },
  ] : [];
  const door = candidates.find(p => hooks.clear(p, 2.8)) ?? { x: entrance.x + 9, z: entrance.z + 3 };
  s.heist.door = door;
  return door;
}

function ensureColdCar(s: GameState, hooks: HeistHooks): void {
  if (s.vehicles.some(car => car.id === HEIST_COLD_CAR)) { s.heist.coldCarId = HEIST_COLD_CAR; return; }
  if (Math.floor(s.time * 2) % 6 !== 0) return;
  const spec = HEIST.coldCar;
  const car = hooks.spawnVehicle(HEIST_COLD_CAR, spec.modelId, spec, spec.heading);
  if (!car) return;
  car.role = 'parked'; car.driver = null; car.color = spec.color; car.name = spec.name; car.health = 100;
  s.heist.coldCarId = car.id;
}

function scheduleDrops(s: GameState): void {
  const h = s.heist, net = Math.round(h.take * (1 - HEIST.tallyCut));
  const per = Math.round(net / HEIST.drops / 100) * 100;
  const drops: HeistDrop[] = [];
  for (let i = 0; i < HEIST.drops; i++) {
    const item = i % 3 === 1 ? HEIST_ITEMS[(i * 2 + h.duffels) % HEIST_ITEMS.length] : undefined;
    let cash = per;
    if (item && item.id !== 'none') cash = Math.round(per * .7 / 100) * 100;
    if (item && item.id === 'none') cash = per - Math.round(item.value * .5 / 100) * 100 + item.value;
    if (i === 0 && h.choice === 'refused') cash = Math.max(0, cash - HEIST.refusalFee);
    drops.push({ at: s.time + HEIST.dropGap * (i + 1), spot: (i * 3 + h.duffels) % HEIST_DROP_SPOTS.length, cash,
      ...(item && item.id !== 'none' ? { item: item.id, quantity: item.quantity } : {}),
      note: item?.note ?? (i === 0 && h.choice === 'refused' ? `Short ${money(HEIST.refusalFee)}. A dentist’s bill for Lorraine Hatch is folded around the bills.` : ''),
      paged: false, collected: false });
  }
  h.drops = drops;
}

function nextDrop(s: GameState): HeistDrop | undefined {
  return s.heist.drops.filter(drop => drop.paged && !drop.collected)
    .sort((a, b) => distance(HEIST_DROP_SPOTS[a.spot].at, s.player) - distance(HEIST_DROP_SPOTS[b.spot].at, s.player))[0];
}

/** Kian slides behind the wheel; Mara walks into the bank wearing Benny Ruiz's badge. */
function rally(s: GameState, car: VehicleState, hooks: HeistHooks): void {
  if (car.flight || car.marine || car.role === 'police' || car.health < 30) {
    hooks.emit('mission', 'hx_blocked', { text: car.health < 30 ? 'This car will not make it. Bring one that runs.' : 'Not this vehicle. Bring a car.' });
    return;
  }
  const kian = s.protagonists.poses.kian;
  if (!hooks.exitVehicle() || s.player.vehicleId) return;
  // Kian leaves whatever he was driving where it stands.
  const previous = kian.vehicleId && kian.vehicleId !== car.id ? s.vehicles.find(v => v.id === kian.vehicleId) : undefined;
  if (previous?.driver === 'kian') previous.driver = null;
  s.protagonists.poses.kian = { x: car.x, z: car.z, heading: car.heading, health: kian.health, vehicleId: car.id };
  car.driver = 'kian'; s.heist.getawayId = car.id;
  stage(s, 'walk');
  if (hooks.canCapture()) hooks.capture();
  hooks.emit('mission', 'hx_rally', { x: car.x, z: car.z, text: 'Kian slides behind the wheel. Walk into Vesper Mutual like you’re late for the drop.' });
}

/** The first patrol reaches the front: control passes to Kian for the loading door. */
function handoff(s: GameState, hooks: HeistHooks): void {
  const door = loadingDoor(s, hooks);
  const car = hooks.takeWheel(door, s.heist.getawayId);
  s.heist.getawayId = car?.id ?? null;
  stage(s, 'handoff');
  hooks.reportCrime(3, hooks.bankEntrance() ?? HEIST.bankFront);
  hooks.emit('mission', 'hx_handoff', { x: door.x, z: door.z, value: s.heist.duffels,
    text: 'Kian · two patrols at the front. Bring the car around to the loading door.' });
}

function complete(s: GameState, hooks: HeistHooks): void {
  const h = s.heist;
  h.take = h.duffels * HEIST.duffelValue;
  const cash = Math.max(0, Math.min(HEIST.drawers, CASH_LIMIT - Math.floor(s.player.cash)));
  s.player.cash += cash;
  scheduleDrops(s);
  h.completedAt = s.time; h.aboard = false;
  const stash = HEIST.stash;
  s.protagonists.poses.mara = { x: stash.x + 2.5, z: stash.z + 3, heading: Math.PI, health: s.protagonists.poses.mara.health, vehicleId: null };
  const getaway = activeCar(s);
  if (getaway) getaway.role = 'parked';
  stage(s, 'done');
  hooks.capture();
  hooks.emit('mission', 'hx_complete', { value: cash, ref: h.choice,
    text: `${h.duffels} duffels, ${money(h.take)} on paper. ${money(cash)} in clean drawer money tonight; Tally washes the rest and pays it out in ${HEIST.drops} drops.` });
}

function fail(s: GameState, hooks: HeistHooks, key: string, text: string): void {
  if (s.recoveryTimer > 0) return;
  s.recoveryTimer = 1.8; s.recoveryReason = 'arrested';
  hooks.emit('recovery', key, { text });
}

export function stepHeist(s: GameState, input: GameInput, dt: number, hooks: HeistHooks): void {
  const h = s.heist;
  const commanded = !!input.command && !h.commandHeld;
  h.commandHeld = !!input.command;
  h.stageTime += dt;
  // Tally's dead drops page in as they come due.
  for (const drop of h.drops) if (!drop.paged && drop.at <= s.time && s.recoveryTimer <= 0) {
    drop.paged = true;
    const where = HEIST_DROP_SPOTS[drop.spot], left = h.drops.filter(item => !item.collected).length;
    hooks.emit('mission', 'hx_drop_paged', { x: where.at.x, z: where.at.z, value: left,
      text: `TALLY · ${left} OF ${h.drops.length} LEFT · ${where.place.toUpperCase()}.` });
    if (hooks.canCapture()) hooks.capture();
  }
  switch (h.stage) {
    case 'none':
      if (s.armored.robberies >= 1 && s.armored.badge && kianOnCall(s) && s.time >= s.armored.lastDropAt + HEIST.pageDelay && free(s)) {
        stage(s, 'paged');
        hooks.capture();
        hooks.emit('mission', 'hx_paged', { text: 'NICE WORK ON THE CROWN TRUCK. THE REST OF IT SLEEPS AT VESPER MUTUAL. BIGGER BITE IF YOU HAVE THE STOMACH. PAYPHONE, CANAL ST MARKET. —T' });
      }
      break;
    case 'case': {
      const car = activeCar(s);
      if (commanded && car && canRally(s, car)) rally(s, car, hooks);
      break;
    }
    case 'walk': {
      const getaway = s.vehicles.find(car => car.id === h.getawayId && car.health > 0);
      if (mara(s) && getaway && s.protagonists.poses.kian.vehicleId === getaway.id) break;
      if (!getaway) s.protagonists.poses.kian = { ...s.protagonists.poses.kian, vehicleId: null };
      h.getawayId = null; stage(s, 'case');
      hooks.emit('mission', 'hx_car_lost', { text: !mara(s) ? 'Kian has the car. The job waits until Mara parks near Vesper Mutual and hands him the wheel again.'
        : getaway ? 'Kian left the car. Park near the bank and hand him the wheel again.' : 'Kian: “The car’s finished. Bring me another one.”' });
      if (hooks.canCapture()) hooks.capture();
      break;
    }
    case 'handoff': {
      ensureColdCar(s, hooks);
      const car = activeCar(s), door = loadingDoor(s, hooks);
      if (!car || car.health <= 0) { fail(s, hooks, 'hx_failed', 'The getaway car is finished. Mara is taken at the loading door.'); break; }
      if (h.stageTime > 32 && once(s, 'late')) hooks.emit('mission', 'hx_late', { text: 'Mara: “Kian! Where the hell are you?”' });
      if (h.stageTime > 85) { fail(s, hooks, 'hx_failed', 'Too slow. The first patrol finds Mara at the loading door.'); break; }
      if (distance(car, door) < 5.2 && Math.abs(car.speed) < 2.6) {
        h.aboard = true; stage(s, 'getaway');
        s.protagonists.poses.mara = { ...s.protagonists.poses.mara, x: car.x, z: car.z };
        // Casing the cameras pays off here: nothing filmed the loading door, so dispatch has less to go on.
        hooks.reportCrime(h.cased.camera ? HEIST.getawayTier - 1 : HEIST.getawayTier, door);
        hooks.emit('mission', 'hx_pickup', { x: car.x, z: car.z, value: h.duffels, ref: h.cased.camera ? 'camera' : '',
          text: h.cased.camera ? 'Mara is in with the duffels. Nothing filmed the loading door: dispatch has a description, not a plate. Get to the cold Marlow under the Archive overpass.'
            : 'Mara is in with the duffels. Lose this car at the cold Marlow under the Archive overpass.' });
      }
      break;
    }
    case 'getaway': case 'clean': case 'stash': {
      const car = activeCar(s);
      if (!car || car.health <= 0) { fail(s, hooks, 'hx_failed', 'The car is finished with the duffels in it. Both of you are taken.'); break; }
      s.protagonists.poses.mara = { ...s.protagonists.poses.mara, x: car.x, z: car.z };
      if (h.stage === 'getaway') ensureColdCar(s, hooks);
      if (h.stage === 'clean' && s.wanted.phase === 'clear') {
        stage(s, 'stash');
        hooks.emit('mission', 'hx_clear', { text: 'Clear. Drive the speed limit to Flat 4 and stop in the garage bay.' });
      }
      break;
    }
    default: break;
  }
}

/** Runs only while a venue is open. Returns true when the press belonged to the job. */
export function stepHeistInterior(s: GameState, input: GameInput, dt: number, hooks: HeistHooks): boolean {
  const h = s.heist, visit = s.venue;
  if (!visit || visit.venueId !== HEIST_VENUE_ID) return false;
  const pressed = input.interact && !s.interactHeld, commanded = !!input.command && !h.commandHeld;
  h.commandHeld = !!input.command;
  h.stageTime += dt;
  const near = (p: Vec2, r = 1.7) => distance(visit, p) < r;
  if (h.stage === 'walk') {
    // Only Mara wears the badge; Kian is at the wheel.
    if (!mara(s)) return false;
    stage(s, 'vestibule');
    hooks.emit('mission', 'hx_inside', { text: 'Closing time at Vesper Mutual. The guard by the inner door is watching the clock, not you.' });
    return false;
  }
  if (h.stage === 'case') {
    if (!pressed) return false;
    const key = near(BANK_LAYOUT.camera) ? 'camera' : near(BANK_LAYOUT.pedal) ? 'pedal' : near(BANK_LAYOUT.cart) ? 'cart' : undefined;
    if (!key || h.cased[key]) return false;
    h.cased[key] = true;
    hooks.emit('mission', 'hx_cased', { ref: key, value: Object.values(h.cased).filter(Boolean).length,
      text: key === 'camera' ? 'Two cameras, both on the teller line. Nothing films the vault corridor or the loading door.'
        : key === 'pedal' ? 'Darlene’s left foot never strays from a steel pedal under her window. Silent alarm.'
          : 'A tag on the empty cart: CROWN ARMORED · LATE DROP · FRI 18:40. Strapped bundles, pre-counted. Grab, don’t count.' });
    return true;
  }
  if (h.stage === 'office' || h.stage === 'code' || h.stage === 'vault') {
    h.eta = Math.max(0, h.eta - dt);
    if (h.eta <= 15 && !h.warned) { h.warned = true; hooks.emit('mission', 'hx_scanner', { text: 'Kian: “It’s on the scanner. You’ve got a minute, maybe less!”' }); }
    if (h.eta <= 0) { handoff(s, hooks); return true; }
  }
  // The front door is covered from the moment the room is taken.
  if (pressed && INSIDE.includes(h.stage) && h.stage !== 'vestibule' && near(FRONT, 1.9)) {
    hooks.emit('mission', 'hx_blocked', { text: 'Not the front. Use the loading door past the vault.' });
    return true;
  }
  switch (h.stage) {
    case 'vestibule':
      if (pressed && near(BANK_LAYOUT.badge, 2)) {
        stage(s, 'takeover');
        hooks.emit('mission', 'hx_badge', { text: 'Otis buzzes you through on Benny Ruiz’s badge.' });
        return true;
      }
      return false;
    case 'takeover':
      if (pressed && near(BANK_LAYOUT.room, 2.4)) {
        stage(s, 'office');
        h.etaMax = HEIST.eta + (h.cased.pedal ? HEIST.pedalBonus : 0); h.eta = h.etaMax;
        hooks.emit('mission', 'hx_takeover', { ref: h.cased.pedal ? 'pedal' : '', value: h.eta,
          text: `The room is yours. ${h.cased.pedal ? 'Darlene keeps her foot off the pedal until you turn your back.' : 'Somebody hit the silent alarm.'} Get Gordon Pell’s key.` });
        return true;
      }
      return false;
    case 'office':
      if (pressed && near(BANK_LAYOUT.key, 2.2)) {
        stage(s, 'code');
        hooks.emit('mission', 'hx_key', { text: 'Gordon’s key. Now the other half of dual control.' });
        return true;
      }
      return false;
    case 'code':
      if (near(BANK_LAYOUT.code, 2.2) && (pressed || commanded)) {
        h.choice = pressed ? 'hit' : 'refused';
        stage(s, 'vault');
        hooks.emit('mission', pressed ? 'hx_hit' : 'hx_refuse', { text: pressed ? 'One hard backhand. Lorraine gives you the code through a split lip: 4-9-1-1.'
          : 'You won’t do it. Lorraine slams her own face into the counter edge, then gives you the code: 4-9-1-1.' });
        return pressed;
      }
      return false;
    case 'vault': {
      if (pressed && near(BANK_LAYOUT.loading, 2)) {
        if (h.duffels < 1) { hooks.emit('mission', 'hx_blocked', { text: 'Not empty-handed. Fill at least one duffel.' }); return true; }
        handoff(s, hooks); return true;
      }
      const filling = !!input.interact && near(BANK_LAYOUT.fill, 2) && h.duffels < HEIST.duffels;
      h.filling = filling ? h.filling + dt : 0;
      if (h.filling >= (h.cased.cart ? HEIST.cartFillSeconds : HEIST.fillSeconds)) {
        h.filling = 0; h.duffels++;
        hooks.emit('mission', 'hx_duffel', { value: h.duffels * HEIST.duffelValue, ref: String(h.duffels),
          text: h.duffels >= HEIST.duffels ? 'Six duffels. The cage is bare. Go.' : `Duffel ${h.duffels} of ${HEIST.duffels} zipped · ${money(h.duffels * HEIST.duffelValue)}.` });
      }
      return near(BANK_LAYOUT.fill, 2) && !!input.interact;
    }
    default: return false;
  }
}

export function heistInteriorPrompt(s: GameState): string | null {
  const h = s.heist, visit = s.venue;
  if (!visit || visit.venueId !== HEIST_VENUE_ID) return null;
  const near = (p: Vec2, r = 1.7) => distance(visit, p) < r;
  if (h.stage === 'case') {
    if (near(BANK_LAYOUT.camera) && !h.cased.camera) return 'Case it · count the cameras';
    if (near(BANK_LAYOUT.pedal) && !h.cased.pedal) return 'Case it · watch the teller’s feet';
    if (near(BANK_LAYOUT.cart) && !h.cased.cart) return 'Case it · read the delivery tag';
    return null;
  }
  if (INSIDE.includes(h.stage) && h.stage !== 'vestibule' && near(FRONT, 1.9)) return 'The front is covered';
  switch (h.stage) {
    case 'vestibule': return near(BANK_LAYOUT.badge, 2) ? 'Show Otis the Route Nine badge' : null;
    case 'takeover': return near(BANK_LAYOUT.room, 2.4) ? 'Take the room' : null;
    case 'office': return near(BANK_LAYOUT.key, 2.2) ? 'Take Gordon Pell’s key' : null;
    case 'code': return near(BANK_LAYOUT.code, 2.2) ? 'Make it look real · Q to refuse' : null;
    case 'vault':
      if (near(BANK_LAYOUT.loading, 2)) return h.duffels ? `Out the loading door · ${h.duffels} duffels` : 'Fill a duffel first';
      if (near(BANK_LAYOUT.fill, 2)) return h.duffels >= HEIST.duffels ? 'The cage is empty' : `Hold to fill duffel ${h.duffels + 1} of ${HEIST.duffels}`;
      return null;
    default: return null;
  }
}

/** Street prompts. Mara drives the car to the bank; Kian drives it away. */
export function heistPrompt(s: GameState): string | null {
  const h = s.heist, car = activeCar(s);
  if (h.stage === 'paged' && !car && distance(s.player, HEIST.payphone) < 2.3)
    return mara(s) ? 'Answer the payphone' : 'The page was for Mara · switch characters first';
  if (car && canRally(s, car)) return 'Exit vehicle · Q hands Kian the wheel';
  if (h.stage === 'getaway' && car && Math.abs(car.speed) < 2.6) {
    if (coldCarBeside(s, car)) return 'Switch to the cold car';
    if (atColdSpot(car)) return 'No cold car · keep going';
  }
  if (h.stage === 'stash' && car && distance(car, HEIST.stash) < 7 && Math.abs(car.speed) < 2) return 'Stash the duffels at Flat 4';
  if (heistDriving(s) && car) return 'Keep driving';
  if (h.stage === 'done' && !car) {
    const drop = nextDrop(s);
    if (drop && distance(s.player, HEIST_DROP_SPOTS[drop.spot].at) < 2.4) return 'Collect Tally’s drop';
  }
  return null;
}

export function heistInteract(s: GameState, hooks: HeistHooks): boolean {
  const h = s.heist, car = activeCar(s);
  if (h.stage === 'paged' && !car && distance(s.player, HEIST.payphone) < 2.3) {
    if (!mara(s)) { hooks.emit('mission', 'hx_blocked', { text: 'The page was for Mara. Switch characters to take the call.' }); return true; }
    stage(s, 'case');
    hooks.capture();
    hooks.emit('mission', 'hx_call', { x: HEIST.payphone.x, z: HEIST.payphone.z,
      text: 'Tally: Friday at closing. Vesper Mutual, Crown Hill. Case it if you like, then park nearby and hand Kian the wheel.' });
    return true;
  }
  if (h.stage === 'getaway' && car && Math.abs(car.speed) < 2.6 && (coldCarBeside(s, car) || atColdSpot(car))) {
    const cold = coldCarBeside(s, car);
    if (!cold) {
      stage(s, 'clean');
      hooks.emit('mission', 'hx_no_cold', { text: 'The cold car is gone. Lose them the hard way, then get to Flat 4.' });
      return true;
    }
    const abandoned = { x: car.x, z: car.z };
    car.driver = null; car.role = 'parked'; car.vx = car.vz = car.speed = 0;
    cold.driver = 'player'; cold.role = 'mission';
    Object.assign(s.player, { x: cold.x, z: cold.z, heading: cold.heading, vehicleId: cold.id });
    h.getawayId = cold.id;
    hooks.coolPursuit(abandoned);
    stage(s, 'clean');
    hooks.emit('mission', 'hx_switch', { x: cold.x, z: cold.z, text: 'Duffels in the Marlow. The getaway car stays under the overpass with its engine ticking.' });
    return true;
  }
  if (h.stage === 'stash' && car && distance(car, HEIST.stash) < 7 && Math.abs(car.speed) < 2) { complete(s, hooks); return true; }
  // No stopping to stretch your legs with six duffels in the back.
  if (heistDriving(s) && car) { hooks.emit('mission', 'hx_blocked', { text: 'Mara: “Don’t you dare stop this car.”' }); return true; }
  if (h.stage === 'done' && !car) {
    const drop = nextDrop(s);
    if (drop && distance(s.player, HEIST_DROP_SPOTS[drop.spot].at) < 2.4) {
      drop.collected = true;
      let note = drop.note;
      if (drop.item && isEquipment(drop.item) && !grantSupply(s, drop.item, drop.quantity ?? 1)) { drop.cash += 2500; note = 'No room for the rest, so Tally left cash instead.'; }
      const cash = Math.max(0, Math.min(drop.cash, CASH_LIMIT - Math.floor(s.player.cash)));
      s.player.cash += cash;
      const left = h.drops.filter(item => !item.collected).length;
      if (hooks.canCapture()) hooks.capture();
      hooks.emit('mission', 'hx_drop', { value: cash, ref: String(left),
        text: `${money(cash)} in a dry-cleaning bag.${note ? ' ' + note : ''} ${left ? `${left} drops still to come.` : 'That is the last of it. Tally is gone.'}` });
      return true;
    }
  }
  return false;
}

export function heistObjective(s: GameState): Objective | undefined {
  const h = s.heist, car = activeCar(s);
  switch (h.stage) {
    case 'paged': return { title: 'A page from T', detail: mara(s) ? 'Answer the payphone outside Canal Street Market.' : 'The page was for Mara. Switch characters, then answer the payphone outside Canal Street Market.',
      target: { ...HEIST.payphone }, label: 'CANAL ST MARKET · PAYPHONE', progress: .05 };
    case 'case': return { title: HEIST.title, detail: `Walk Vesper Mutual first if you want to case it (${Object.values(h.cased).filter(Boolean).length}/3 noted). Then stop a car within sight of the bank and press Q to hand Kian the wheel.`,
      target: { ...HEIST.bankFront }, label: 'VESPER MUTUAL · CROWN HILL', progress: .15 };
    case 'walk': return { title: 'Walk in like you’re late', detail: 'Kian has the engine running. Wear Benny Ruiz’s badge through the front door.',
      target: { ...HEIST.bankFront }, label: 'VESPER MUTUAL · FRONT DOOR', progress: .25 };
    case 'vestibule': return { title: 'The inner door', detail: 'Show the guard the Route Nine badge.', target: null, label: 'VESPER MUTUAL · CLOSING', progress: .3 };
    case 'takeover': return { title: 'Take the room', detail: 'Step into the middle of the lobby and take control.', target: null, label: 'VESPER MUTUAL · LOBBY', progress: .35 };
    case 'office': case 'code': case 'vault': {
      const step = h.stage === 'office' ? 'Get Gordon Pell’s key from the manager’s office.' : h.stage === 'code' ? 'Lorraine Hatch has the other half of dual control. She wants it to look real.'
        : `Hold at the strongroom door to fill duffels (${h.duffels}/${HEIST.duffels}). Leave by the loading door past the vault whenever you choose.`;
      return { title: `Police in ${Math.ceil(h.eta)}s`, detail: step, target: null, label: `${money(h.duffels * HEIST.duffelValue)} · ${h.duffels}/${HEIST.duffels} DUFFELS`, progress: 1 - h.eta / Math.max(1, h.etaMax) };
    }
    case 'handoff': return { title: 'Kian · the loading door', detail: 'Two patrols at the front. Bring the car around to Mara at the loading door and stop.',
      target: h.door ? { ...h.door } : null, label: 'VESPER MUTUAL · LOADING DOOR', progress: Math.min(1, h.stageTime / 85) };
    case 'getaway': return { title: 'Get to the cold car', detail: 'Every patrol has this car’s description. The clean Marlow waits under the Archive overpass.',
      target: { x: HEIST.coldCar.x, z: HEIST.coldCar.z }, label: 'ARCHIVE OVERPASS · COLD CAR', progress: .7 };
    case 'clean': return { title: 'Lose the search', detail: 'They are looking for the car you left. Drive like a citizen until the search ends.', target: null, label: 'SEARCH · DIFFERENT CAR', progress: .82 };
    case 'stash': return { title: 'Flat 4', detail: 'Stop in the garage bay and stash the duffels.', target: { ...HEIST.stash }, label: 'FLAT 4 · GARAGE BAY', progress: .92 };
    case 'done': {
      if (car) return;
      const drop = nextDrop(s);
      if (!drop) return;
      const where = HEIST_DROP_SPOTS[drop.spot];
      return { title: 'Tally’s drop', detail: `Collect it ${where.place}.`, target: { ...where.at }, label: `TALLY · ${where.name.toUpperCase()}`,
        progress: h.drops.filter(item => item.collected).length / Math.max(1, h.drops.length) };
    }
    default: return;
  }
}

export interface HeistVenueScene {
  stage: HeistStage; incident: boolean; alarm: boolean; targets: Vec2[];
  /** The strongroom door swings open once Lorraine gives up the code. */
  vaultOpen: boolean; duffels: number; filling: number;
}
/** Interior presentation: everyone's hands go up once the room is taken. */
export function heistVenueScene(s: GameState): HeistVenueScene | undefined {
  const h = s.heist;
  if (s.venue?.venueId !== HEIST_VENUE_ID) return;
  const targets: Vec2[] = [];
  if (h.stage === 'case') {
    if (!h.cased.camera) targets.push(BANK_LAYOUT.camera);
    if (!h.cased.pedal) targets.push(BANK_LAYOUT.pedal);
    if (!h.cased.cart) targets.push(BANK_LAYOUT.cart);
  } else if (h.stage === 'vestibule') targets.push(BANK_LAYOUT.badge);
  else if (h.stage === 'takeover') targets.push(BANK_LAYOUT.room);
  else if (h.stage === 'office') targets.push(BANK_LAYOUT.key);
  else if (h.stage === 'code') targets.push(BANK_LAYOUT.code);
  else if (h.stage === 'vault') targets.push(BANK_LAYOUT.fill, BANK_LAYOUT.loading);
  const taken = h.stage === 'office' || h.stage === 'code' || h.stage === 'vault';
  const vault = h.stage === 'vault', fill = h.cased.cart ? HEIST.cartFillSeconds : HEIST.fillSeconds;
  return { stage: h.stage, incident: taken, alarm: taken && !(h.cased.pedal && h.eta > h.etaMax - HEIST.pedalBonus), targets,
    vaultOpen: vault, duffels: vault ? h.duffels : 0, filling: vault ? Math.min(1, h.filling / fill) : 0 };
}

export function heistThemeHot(s: GameState): boolean {
  return ['office', 'code', 'vault', 'handoff'].includes(s.heist.stage);
}

export interface HeistPropView extends Vec2 { id: string; kind: 'payphone' | 'drop' | 'door'; heading: number; label: string }
export function heistProps(s: GameState): HeistPropView[] {
  const h = s.heist, props: HeistPropView[] = [];
  if (h.stage === 'paged') props.push({ id: 'payphone', kind: 'payphone', ...HEIST.payphone, heading: 0, label: 'PAYPHONE' });
  if (h.stage === 'handoff' && h.door) props.push({ id: 'door', kind: 'door', ...h.door, heading: 0, label: 'LOADING DOOR' });
  if (h.stage === 'done') for (const drop of h.drops) if (drop.paged && !drop.collected)
    props.push({ id: `drop-${drop.spot}-${Math.round(drop.at)}`, kind: 'drop', ...HEIST_DROP_SPOTS[drop.spot].at, heading: 0, label: 'TALLY' });
  return props;
}
