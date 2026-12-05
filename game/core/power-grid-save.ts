import { GRID, POWER_NODES, freshPowerGrid, type GridCircuit, type GridFeed, type GridHistory,
  type GridNodeId, type PowerGridState } from '../power-grid';

type Fail = (message: string) => never;
const NODE_IDS = POWER_NODES.map(node => node.id);
const STATE_KEYS = ['version', 'nodes', 'clock', 'nextFault', 'revision', 'serial', 'introduced', 'history', 'repaired', 'earnings'] as const;
const CIRCUIT_KEYS = ['feed', 'condition', 'heat', 'tripRemaining', 'recoveryRemaining', 'conserved', 'fault', 'rewardEligible'] as const;

function record(value: unknown, fields: readonly string[], label: string, fail: Fail): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(`${label} must be an object.`);
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return fail(`${label} must be a plain record.`);
  const source = value as Record<string, unknown>;
  if (Object.keys(source).some(key => !fields.includes(key))) fail(`${label} has unknown fields.`);
  if (fields.some(key => !Object.prototype.hasOwnProperty.call(source, key))) fail(`${label} is missing a required field.`);
  return source;
}
function finite(value: unknown, high: number, label: string, fail: Fail): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > high) return fail(`${label} is out of range.`);
  return value;
}
function integer(value: unknown, high: number, label: string, fail: Fail): number {
  const result = finite(value, high, label, fail);
  if (!Number.isSafeInteger(result)) fail(`${label} must be a whole number.`);
  return result;
}
function flag(value: unknown, label: string, fail: Fail): boolean {
  return typeof value === 'boolean' ? value : fail(`${label} must be a boolean.`);
}
function nodeId(value: unknown, label: string, fail: Fail): GridNodeId {
  return typeof value === 'string' && NODE_IDS.includes(value as GridNodeId) ? value as GridNodeId : fail(`${label} is unknown.`);
}

/** Additive v1 state: old checkpoints start healthy. Explicit records retain
 * their exact routing, including a valid dependency on a currently dark feed.
 * Physical work never survives a reload; snapshots omit its transient field. */
export function readPowerGrid(value: unknown, fail: Fail): PowerGridState {
  if (value === undefined) return freshPowerGrid();
  const source = record(value, STATE_KEYS, 'Lifeline grid', fail);
  if (source.version !== 1) fail('Unknown Lifeline grid version.');
  const clock = finite(source.clock, 1_000_000_000, 'Lifeline clock', fail);
  const nextFault = finite(source.nextFault, GRID.faultInterval, 'Lifeline fault schedule', fail);
  const revision = integer(source.revision, 1_000_000_000_000, 'Lifeline revision', fail);
  const serial = integer(source.serial, GRID.maxSerial, 'Lifeline fault count', fail);
  const introduced = flag(source.introduced, 'Lifeline introduction', fail);
  const repaired = integer(source.repaired, GRID.maxSerial, 'Lifeline repair count', fail);
  const earnings = integer(source.earnings, GRID.repairPay * GRID.maxSerial, 'Lifeline earnings', fail);
  const savedNodes = record(source.nodes, NODE_IDS, 'Lifeline circuits', fail);
  const nodes = {} as Record<GridNodeId, GridCircuit>;
  for (const node of POWER_NODES) {
    const label = `${node.name} circuit`, circuit = record(savedNodes[node.id], CIRCUIT_KEYS, label, fail);
    let feed: GridFeed;
    if (circuit.feed === 'mains' || circuit.feed === 'isolated') feed = circuit.feed;
    else {
      feed = nodeId(circuit.feed, `${label} feed`, fail);
      if (!node.neighbors.includes(feed)) fail(`${label} has no tie line to the saved source.`);
    }
    const condition = finite(circuit.condition, 1, `${label} condition`, fail);
    const heat = finite(circuit.heat, 1, `${label} heat`, fail);
    const tripRemaining = finite(circuit.tripRemaining, GRID.tripSeconds, `${label} protection timer`, fail);
    const recoveryRemaining = finite(circuit.recoveryRemaining, GRID.serviceSeconds, `${label} maintenance timer`, fail);
    const conserved = flag(circuit.conserved, `${label} essential supply`, fail);
    const rewardEligible = flag(circuit.rewardEligible, `${label} utility stipend`, fail);
    const fault = circuit.fault;
    if (fault !== null && fault !== 'wear' && fault !== 'impact' && fault !== 'overload') fail(`${label} fault is unknown.`);
    if (rewardEligible && (fault !== 'wear' || condition >= GRID.minimumCondition || recoveryRemaining <= 0))
      fail(`${label} stipend has no outstanding natural wear fault.`);
    nodes[node.id] = { feed, condition, heat, tripRemaining, recoveryRemaining, conserved,
      fault: fault as GridCircuit['fault'], rewardEligible };
  }

  // Validate topology, not live power: an isolated or tripped source may retain
  // legitimate downstream connections. Even an unpowered loop is invalid.
  for (const node of POWER_NODES) {
    const visited = new Set<GridNodeId>();
    let cursor: GridFeed = node.id;
    while (cursor !== 'mains' && cursor !== 'isolated') {
      if (visited.has(cursor)) fail('Lifeline tie lines form a loop.');
      visited.add(cursor); cursor = nodes[cursor].feed;
    }
  }
  if (!Array.isArray(source.history) || source.history.length > GRID.historyLimit) fail('Lifeline dispatch history exceeds its limit.');
  const history: GridHistory[] = Array.from(source.history as unknown[], value => {
    const item = record(value, ['node', 'at', 'text'], 'Lifeline dispatch record', fail);
    const node = nodeId(item.node, 'Lifeline dispatch circuit', fail);
    const at = finite(item.at, clock, 'Lifeline dispatch time', fail);
    if (typeof item.text !== 'string' || item.text.length > 400) fail('Lifeline dispatch text is invalid.');
    return { node, at, text: item.text as string };
  });
  return { version: 1, nodes, clock, nextFault, revision, serial, introduced, history, repaired, earnings };
}
