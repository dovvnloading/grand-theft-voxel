import { GRID, POWER_NODES, freshPowerGrid, gridAccessReason, gridActivityReason, gridFlows, invalidateGrid, powerNode,
  snapshotPowerGrid, type GridNodeId, type PowerGridCommand, type PowerGridState } from '../power-grid';
import { clearFootSegment } from './foot-navigation';
import { worldCollisionIndex } from '../navigation';
import { isFarShore } from '../regions/finale';
import type { GameEvent, GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

export interface PowerGridHooks {
  emit: (key: string, extra?: Partial<GameEvent>) => void;
  report: (at: Vec2) => void;
}
const receipts = new WeakMap<GameState, number>();
const lastImpact = new WeakMap<PowerGridState, Map<GridNodeId, number>>();
const near = (a: Vec2, b: Vec2, radius: number) => Math.hypot(a.x - b.x, a.z - b.z) <= radius;
function state(s: GameState): PowerGridState { return s.powerGrid ??= freshPowerGrid(); }
function log(s: GameState, id: GridNodeId, text: string, hooks: PowerGridHooks, key = 'power_grid_changed'): void {
  const grid = state(s); grid.revision++; invalidateGrid(grid);
  grid.history.unshift({ node: id, at: grid.clock, text }); grid.history.length = Math.min(grid.history.length, GRID.historyLimit);
  const node = powerNode(id)!;
  hooks.emit(key, { text, ref: id, x: node.x, z: node.z });
}
export function nearbyPowerConsole(s: GameState, world: WorldDefinition) {
  if (s.player.vehicleId || s.safehouse.inside || s.venue || s.player.swimming || s.lottery.vacation.trip || s.rail?.ride
    || s.recoveryTimer > 0 || s.player.health <= 0) return;
  return POWER_NODES.find(node => near(s.player, node.console, GRID.reach)
    && !gridAccessReason(s, node.id)
    && clearFootSegment(s.player, node.console, world, .1));
}
export function powerGridPrompt(s: GameState, world: WorldDefinition): string | undefined {
  const node = nearbyPowerConsole(s, world); if (!node) return;
  const work = s.powerGrid?.work;
  return work ? `Repairing ${powerNode(work.node)!.name} · ${Math.round(work.progress * 100)}% · move to cancel`
    : `Lifeline · ${node.name} power cabinet`;
}
export function powerGridInteract(s: GameState, world: WorldDefinition, hooks: PowerGridHooks): boolean {
  const node = nearbyPowerConsole(s, world); if (!node) return false;
  if (s.powerGrid?.work) return true;
  hooks.emit('power_grid_open', { ref: node.id }); return true;
}

export function operatePowerGrid(s: GameState, world: WorldDefinition, command: PowerGridCommand, hooks: PowerGridHooks) {
  const node = powerNode(command.node), reason = gridAccessReason(s, command.node);
  if (!node || reason) return { ok: false, message: reason ?? 'Unknown circuit.' };
  if (!clearFootSegment(s.player, node.console, world, .1)) return { ok: false, message: 'The cabinet must be within clear reach.' };
  const grid = state(s), circuit = grid.nodes[node.id];
  if (grid.work) return { ok: false, message: 'Finish the repair, or move away to cancel it.' };
  if (command.type === 'repair') {
    if (circuit.condition >= .995 && circuit.tripRemaining <= 0 && circuit.heat < .1)
      return { ok: false, message: 'The local equipment is already sound.' };
    if (circuit.feed !== 'isolated') return { ok: false, message: 'Isolate this cabinet before replacing its damaged components.' };
    if (s.wanted.phase !== 'clear') return { ok: false, message: 'Lose the pursuit before beginning an eight-second repair.' };
    grid.work = { node: node.id, progress: 0, health: s.player.health };
    hooks.emit('power_grid_work', { ref: node.id, text: 'Replacing the cutout. Stay at the cabinet; movement or injury interrupts the work.' });
    return { ok: true, message: 'Repair started. Stay still for eight seconds.', working: true };
  }
  if (command.type === 'route') {
    if (!node.neighbors.includes(command.source)) return { ok: false, message: 'Those districts have no connecting tie line.' };
    if (circuit.tripRemaining > 0) return { ok: false, message: 'The protection breaker is cooling. Repair it or wait for reclosure.' };
    const candidate = snapshotPowerGrid(grid); candidate.nodes[node.id].feed = command.source;
    if (!gridFlows({ powerGrid: candidate, time: s.time })[node.id].path.length)
      return { ok: false, message: 'That tie has no live source or would form a loop. Choose a different feed.' };
    if (circuit.feed === command.source) return { ok: false, message: 'That tie line is already carrying this district.' };
    circuit.feed = command.source;
    log(s, node.id, `${node.name} now draws through ${powerNode(command.source)!.name}. Watch the shared load.`, hooks);
  } else if (command.type === 'isolate') {
    if (circuit.feed === 'isolated') return { ok: false, message: 'The cabinet is already isolated.' };
    const wasPowered = gridFlows(s)[node.id].supply > 0;
    circuit.feed = 'isolated'; circuit.recoveryRemaining = Math.max(circuit.recoveryRemaining, GRID.serviceSeconds);
    log(s, node.id, `${node.name} isolated. Its district and dependent tie lines have lost supply.`, hooks);
    if (wasPowered) hooks.report(node.console);
  } else if (command.type === 'restore') {
    if (circuit.condition < GRID.minimumCondition) return { ok: false, message: 'Local mains are damaged. Repair here or borrow a neighbor’s live feed.' };
    if (circuit.tripRemaining > 0) return { ok: false, message: `Protection cooling · ${Math.ceil(circuit.tripRemaining)} seconds. Isolate and repair to reset it sooner.` };
    if (circuit.feed === 'mains') return { ok: false, message: 'This district is already connected to local mains.' };
    circuit.feed = 'mains'; circuit.recoveryRemaining = 0;
    log(s, node.id, `${node.name} reconnected to local mains.`, hooks);
  } else if (command.type === 'conserve') {
    circuit.conserved = !circuit.conserved;
    log(s, node.id, `${node.name}: ${circuit.conserved ? 'essential service only. Lighting and business income are reduced; reserve capacity is released.' : 'full demand restored. Check the upstream load.'}`, hooks);
  } else return { ok: false, message: 'Unknown cabinet command.' };
  return { ok: true, message: grid.history[0].text };
}

export function powerGridObjective(s: GameState): Objective | undefined {
  const work = s.powerGrid?.work; if (!work) return;
  const node = powerNode(work.node)!;
  return { title: `Lifeline · repairing ${node.name}`, detail: 'Stay still at the cabinet. Moving, fighting or taking damage interrupts the repair.',
    target: node.console, label: 'UTILITY REPAIR', progress: work.progress };
}

function blastClear(from: Vec2, nodeId: GridNodeId, world: WorldDefinition): boolean {
  const node = powerNode(nodeId)!, dx = node.x - from.x, dz = node.z - from.z;
  return !worldCollisionIndex(world).query(Math.min(from.x, node.x), Math.min(from.z, node.z), Math.max(from.x, node.x), Math.max(from.z, node.z))
    .some(obstacle => {
      if (obstacle.id === `power-grid-${nodeId}` || obstacle.height < 1.1) return false;
      let enter = 0, exit = 1;
      for (const [origin, delta, low, high] of [[from.x, dx, obstacle.x - obstacle.width / 2, obstacle.x + obstacle.width / 2],
        [from.z, dz, obstacle.z - obstacle.depth / 2, obstacle.z + obstacle.depth / 2]]) {
        if (Math.abs(delta) < .00001) { if (origin < low || origin > high) return false; }
        else { const a = (low - origin) / delta, b = (high - origin) / delta; enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b)); }
        if (enter > exit) return false;
      }
      return exit > .001 && enter < .999;
    });
}
export function damagePowerCabinet(s: GameState, id: GridNodeId, amount: number, hooks: PowerGridHooks): void {
  if (!Number.isFinite(amount) || amount <= 0 || !powerNode(id)) return;
  const grid = state(s), circuit = grid.nodes[id];
  let recent = lastImpact.get(grid); if (!recent) { recent = new Map(); lastImpact.set(grid, recent); }
  if (s.time - (recent.get(id) ?? -Infinity) < .08 || circuit.condition <= 0) return;
  recent.set(id, s.time);
  const previous = circuit.condition; circuit.condition = Math.max(0, previous - amount);
  circuit.rewardEligible = false; circuit.fault = 'impact'; circuit.recoveryRemaining = GRID.serviceSeconds;
  grid.revision++; invalidateGrid(grid);
  if (previous >= GRID.minimumCondition && circuit.condition < GRID.minimumCondition)
    log(s, id, `${powerNode(id)!.name} mains failed after an impact. Borrow a live tie or isolate and repair.`, hooks, 'power_grid_failed');
}
function damageFromEvents(s: GameState, world: WorldDefinition, hooks: PowerGridHooks): void {
  const previous = receipts.get(s) ?? 0;
  // Ordinary retries preserve event serials. A replaced event stream starts a new receipt epoch.
  const after = s.eventSerial < previous ? 0 : previous, pending = s.events.filter(event => event.id > after);
  receipts.set(s, s.eventSerial);
  // Independent scenes reuse coordinates; their presentation events cannot hit mainland equipment.
  if (s.venue || s.safehouse.inside || s.lottery.vacation.trip || s.yard || isFarShore(s.regional?.finale)) return;
  for (const event of pending) {
    const points: { x: number; z: number; y?: number; amount: number }[] = [];
    if (event.shot && event.shot.hitKind !== 'none') points.push({ x: event.shot.toX, z: event.shot.toZ, y: event.shot.toY, amount: .16 });
    if (event.weaponFx?.kind === 'shot') for (const trace of event.weaponFx.traces ?? [])
      if (trace.hit) points.push({ ...trace.to, amount: .15 });
    const blast = event.key === 'vehicle_exploded' ? event.value ?? 8
      : event.effect?.kind === 'explosion' ? event.effect.radius : event.weaponFx?.kind === 'blast' ? 7 : 0;
    if (!points.length && !blast) continue;
    for (const node of POWER_NODES) {
      let damage = 0;
      for (const point of points) if ((point.y ?? 1) <= 2.5 && (point.y ?? 1) >= 0
        && Math.abs(point.x - node.x) <= 2.15 && Math.abs(point.z - node.z) <= 1.55) damage += point.amount;
      if (blast > 0 && event.x !== undefined && event.z !== undefined) {
        const distance = Math.hypot(event.x - node.x, event.z - node.z, event.y ?? 0);
        if (distance < blast && blastClear({ x: event.x, z: event.z }, node.id, world)) damage += (1 - distance / blast) * 1.1;
      }
      if (damage > 0) damagePowerCabinet(s, node.id, damage, hooks);
    }
  }
}

export function stepPowerGrid(s: GameState, input: GameInput, dt: number, world: WorldDefinition, hooks: PowerGridHooks): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, .1);
  const grid = state(s); grid.clock += dt;
  damageFromEvents(s, world, hooks);
  const work = grid.work;
  if (work) {
    const blocked = gridAccessReason(s, work.node);
    if (blocked || s.player.health < work.health || s.wanted.phase !== 'clear' || Math.hypot(input.moveX, input.moveZ) > .05
      || input.attack || input.dodge || s.player.moving) {
      delete grid.work; hooks.emit('power_grid_notice', { text: 'Repair interrupted. The cabinet is still isolated; return when the street is clear.' });
    } else {
      work.progress = Math.min(1, work.progress + dt / GRID.repairSeconds);
      if (work.progress >= 1) {
        const circuit = grid.nodes[work.node], paid = circuit.rewardEligible;
        Object.assign(circuit, { condition: 1, heat: 0, tripRemaining: 0, recoveryRemaining: GRID.serviceSeconds, fault: null, rewardEligible: false });
        delete grid.work; grid.repaired = Math.min(GRID.maxSerial, grid.repaired + 1);
        const payment = paid ? Math.min(GRID.repairPay, Math.max(0, 100_000_000 - s.player.cash)) : 0;
        if (payment > 0) { s.player.cash += payment; grid.earnings += payment; if (s.checkpoint) s.checkpoint.cash = Math.min(100_000_000, s.checkpoint.cash + payment); }
        log(s, work.node, `${powerNode(work.node)!.name} repaired${payment ? ` · $${payment} utility stipend` : ''}. Select local mains to restore supply.`, hooks, 'power_grid_repaired');
      }
    }
  }
  const flow = gridFlows(s);
  for (const node of POWER_NODES) {
    const circuit = grid.nodes[node.id];
    if (circuit.tripRemaining > 0) {
      circuit.tripRemaining = Math.max(0, circuit.tripRemaining - dt);
      circuit.heat = Math.max(0, circuit.heat - dt * .03);
      if (circuit.tripRemaining === 0) {
        const manuallyIsolated = circuit.feed === 'isolated';
        if (!manuallyIsolated) circuit.feed = circuit.condition >= GRID.minimumCondition ? 'mains' : 'isolated';
        if (circuit.fault === 'overload') circuit.fault = null;
        log(s, node.id, `${node.name} protection cooled. ${manuallyIsolated ? 'The cabinet remains manually isolated.'
          : circuit.feed === 'mains' ? 'Local supply reclosed.' : 'Damaged mains remain isolated.'}`, hooks);
      }
    } else {
      const ratio = flow[node.id].load / Math.max(1, flow[node.id].capacity), previous = circuit.heat;
      circuit.heat = Math.max(0, Math.min(1, circuit.heat + dt * (ratio > 1 ? Math.max(.015, (ratio - 1) * .13) : -.055)));
      if (previous < .55 && circuit.heat >= .55) hooks.emit('power_grid_warning', { ref: node.id,
        text: `${node.name} protection heating. Reduce demand or change the feed before the breaker trips.` });
      if (circuit.heat >= 1) {
        circuit.tripRemaining = GRID.tripSeconds; circuit.fault ??= 'overload';
        log(s, node.id, `${node.name} breaker tripped under shared load. Dependent districts lost their feed.`, hooks, 'power_grid_failed');
      }
    }
    if (circuit.recoveryRemaining > 0 && grid.work?.node !== node.id) {
      circuit.recoveryRemaining = Math.max(0, circuit.recoveryRemaining - dt);
      if (circuit.recoveryRemaining === 0) {
        Object.assign(circuit, { condition: 1, feed: 'mains', heat: 0, tripRemaining: 0, fault: null, rewardEligible: false });
        log(s, node.id, `${node.name} returned to local supply through municipal maintenance. No player stipend.`, hooks);
      }
    }
  }
  const free = !gridActivityReason(s) && !s.venue && !s.safehouse.inside && !s.lottery.vacation.trip
    && !s.player.swimming && s.player.health > 0 && s.wanted.phase === 'clear' && s.recoveryTimer <= 0;
  if (!grid.introduced && free) {
    grid.introduced = true; grid.revision++;
    hooks.emit('power_grid_intro', { text: 'Vesper’s lights run on six connected circuits. Open Pause → Lifeline to inspect the network, then visit a cabinet to reroute power or repair a fault.' });
  }
  if (free && !grid.work) {
    grid.nextFault = Math.max(0, grid.nextFault - dt);
    if (grid.nextFault === 0 && grid.serial < GRID.maxSerial && POWER_NODES.every(node => grid.nodes[node.id].condition >= GRID.minimumCondition
      && grid.nodes[node.id].tripRemaining <= 0 && grid.nodes[node.id].feed !== 'isolated')) {
      const index = grid.serial === 0 ? 1 : (Math.imul(s.seed, 31) + grid.serial * 7) >>> 0;
      const node = POWER_NODES[index % POWER_NODES.length], circuit = grid.nodes[node.id];
      grid.serial++; grid.nextFault = GRID.faultInterval;
      Object.assign(circuit, { condition: .22, fault: 'wear', recoveryRemaining: GRID.serviceSeconds, rewardEligible: true });
      log(s, node.id, `${node.name} local mains failed. Tie-line reserve or an eight-second isolated repair can restore the district. $${GRID.repairPay} for fixing this wear fault.`, hooks, 'power_grid_fault');
    }
  }
}
