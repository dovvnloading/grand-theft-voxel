import { TERMINALS, TESTER_CHATTER, type TerminalScript } from '../slack';
import type { CrawlerBench, FireBench, GantryBench, PickBench, SlackBench, SlackLedger, TerminalBench, TesterBench } from '../slack-types';
import type { GameInput } from './types';

/* Slack Water's instruments (docs/54 §5). Each is a small deterministic state machine: the
 * simulation steps it with the player's ordinary controls, the interface only draws it. An
 * instrument ends by setting `result`; the job that opened it reads the result and moves on. */

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
/** A repeatable spread in [0, 1) from a small integer. */
/** The use control held down. `interact` alone is the edge of the press. */
const down = (input: GameInput) => !!input.interactDown || input.interact;
const spread = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function pickBench(title: string, hint: string, need: number, speed: number, width: number, allow = 2, shake = 0): PickBench {
  return { kind: 'pick', title, hint, needle: .1, dir: 1, speed, center: .62, width, hits: 0, need, misses: 0, allow,
    shake, calm: .35, held: true, flash: 0, result: '' };
}
function stepPick(b: PickBench, input: GameInput, dt: number): void {
  b.flash = Math.max(0, b.flash - dt);
  const still = !input.moveX && !input.moveZ && !down(input);
  b.shake = clamp(b.shake + (still ? -b.calm : .05) * dt);
  b.needle += b.dir * b.speed * (1 + b.shake * 1.4) * dt;
  if (b.needle >= 1) { b.needle = 1; b.dir = -1; } else if (b.needle <= 0) { b.needle = 0; b.dir = 1; }
  if (input.interact && !b.held) {
    const at = clamp(b.needle + Math.sin(b.needle * 61 + b.hits * 7) * b.shake * .09);
    if (Math.abs(at - b.center) <= b.width / 2) {
      b.hits++; b.flash = .25; b.width *= .82; b.center = .2 + spread(b.hits * 3 + b.need) * .6;
      if (b.hits >= b.need) b.result = 'win';
    } else {
      b.misses++; b.flash = -.3; b.shake = clamp(b.shake + .18);
      if (b.misses > b.allow) b.result = 'fail';
    }
  }
  b.held = input.interact;
}

export function testerBench(title: string, target: number): TesterBench {
  return { kind: 'tester', title, pair: 1, target, lock: 0, heard: [], said: -1, result: '' };
}
/** 0 to 1: how much of the far end comes through on the pair under the clips. */
export function testerSignal(b: TesterBench): number { return clamp(1 - Math.abs(b.pair - b.target) / 2.2); }
function stepTester(b: TesterBench, input: GameInput, dt: number): void {
  b.pair = clamp(b.pair + input.moveX * (input.sprint ? 9 : 3.2) * dt, 1, 40);
  const on = Math.abs(b.pair - b.target) < .55;
  // Other people's evenings bleed through on the way past.
  const slot = Math.round(b.pair);
  if (!on && slot !== b.said && Math.abs(b.pair - slot) < .2 && slot % 4 === 1) {
    b.said = slot; b.heard = [TESTER_CHATTER[(slot >> 2) % TESTER_CHATTER.length]];
  }
  if (on && down(input)) b.lock = clamp(b.lock + dt / 1.8);
  else b.lock = clamp(b.lock - dt * .8);
  if (b.lock >= 1) b.result = 'win';
}

export function terminalBench(script: string): TerminalBench {
  const t = TERMINALS[script];
  return { kind: 'terminal', script, screen: [...t.boot], input: '', mode: 'idle', user: '', busy: 0, queue: [],
    trace: 0, tracing: false, flags: [], tries: 0, result: '' };
}
function print(b: TerminalBench, ...lines: string[]): void {
  b.screen.push(...lines);
  if (b.screen.length > 120) b.screen.splice(0, b.screen.length - 120);
}
function stepTerminal(b: TerminalBench, dt: number): void {
  const t = TERMINALS[b.script];
  if (b.queue.length) {
    b.busy -= dt;
    while (b.queue.length && b.busy <= 0) { print(b, b.queue.shift()!); b.busy += .32; }
    if (!b.queue.length && b.mode === 'dial') { b.mode = 'user'; print(b, ...t.banner, ''); }
    return;
  }
  if (b.tracing && b.mode === 'shell') {
    b.trace = clamp(b.trace + t.trace * dt);
    if (b.trace >= 1) { print(b, '', 'NO CARRIER'); b.result = 'traced'; }
  }
}
/** One line typed and entered. The ledger lets a host print what the city knows about the crew. */
function submit(b: TerminalBench, raw: string, ledger: SlackLedger): void {
  const t: TerminalScript = TERMINALS[b.script];
  const line = raw.trim().toUpperCase(), [verb, ...rest] = line.split(/\s+/), arg = rest.join(' ');
  if (b.mode === 'idle') {
    print(b, '> ' + line);
    if (verb === 'DIAL' && arg.replace(/\D/g, '') === t.number.replace(/\D/g, '')) {
      b.mode = 'dial'; b.busy = .5; b.queue = ['ATDT ' + t.number, 'RINGING...', '~~ carrier ~~', 'CONNECT 2400', ''];
    } else if (verb === 'DIAL') print(b, 'BUSY');
    else if (verb === 'BYE' || verb === 'QUIT') b.result = 'quit';
    else print(b, 'OFFLINE. DIAL <NUMBER> TO CONNECT.');
    return;
  }
  if (b.mode === 'user') { b.user = line; b.mode = 'pass'; print(b, 'OPERATOR: ' + line); return; }
  if (b.mode === 'pass') {
    print(b, 'PASSWORD: ' + '*'.repeat(line.length));
    if (b.user === t.user && line === t.pass) {
      b.mode = 'shell'; b.tracing = true; print(b, '', ...t.welcome, '');
    } else {
      b.tries++; b.mode = 'user';
      if (b.tries >= 3) { print(b, 'ACCESS DENIED. LINE RELEASED.', 'NO CARRIER'); b.result = 'locked'; }
      else print(b, 'ACCESS DENIED.', '');
    }
    return;
  }
  print(b, t.prompt + line);
  if (verb === 'HELP' || verb === '?') print(b, ...t.help);
  else if (verb === 'DIR' || verb === 'LS') print(b, ...Object.keys(t.files).map(name => '  ' + name));
  else if (verb === 'READ' || verb === 'TYPE') {
    const file = t.files[arg];
    if (!file) print(b, 'NO SUCH FILE.');
    else { print(b, ...(typeof file.text === 'function' ? file.text(ledger, b.flags) : file.text)); if (file.flag && !b.flags.includes(file.flag)) b.flags.push(file.flag); }
  } else if (verb === 'BYE' || verb === 'LOGOUT' || verb === 'QUIT') {
    print(b, 'SESSION CLOSED.', 'NO CARRIER'); b.result = t.need.every(flag => b.flags.includes(flag)) ? 'win' : 'quit';
  } else {
    const action = t.actions[verb];
    if (!action) print(b, 'BAD COMMAND. TYPE HELP.');
    else { const out = action(arg, b.flags, ledger); print(b, ...out.say); for (const flag of out.flags ?? []) if (!b.flags.includes(flag)) b.flags.push(flag); }
  }
}
/** A key from the keyboard while the terminal has the player's hands. */
export function terminalKey(b: TerminalBench, key: string, ledger: SlackLedger): void {
  if (b.result || b.queue.length) return;
  if (key === 'Enter') { const line = b.input; b.input = ''; if (line.trim()) submit(b, line, ledger); }
  else if (key === 'Backspace') b.input = b.input.slice(0, -1);
  else if (key === 'Escape') b.result = b.mode === 'shell' && TERMINALS[b.script].need.every(flag => b.flags.includes(flag)) ? 'win' : 'quit';
  else if (key.length === 1 && b.input.length < 40 && /[ -~]/.test(key)) b.input += key.toUpperCase();
}

const STEP: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function crawlerBench(title: string, map: readonly string[], rate: number): CrawlerBench {
  let x = 0, y = 0;
  map.forEach((row, j) => { const i = row.indexOf('S'); if (i >= 0) { x = i; y = j; } });
  const b: CrawlerBench = { kind: 'crawler', title, map: [...map], x, y, face: 0, move: 0, seen: [], water: 0, rate,
    found: false, cut: 0, grates: [], phase: 'drive', rope: 0, depth: 0, haul: 0, hasBox: false, note: '', result: '' };
  reveal(b);
  return b;
}
export const crawlerCell = (b: CrawlerBench, x: number, y: number): string => {
  const cell = b.map[y]?.[x] ?? '#';
  return cell === 'G' && b.grates.includes(x + ',' + y) ? '.' : cell;
};
function reveal(b: CrawlerBench): void {
  const add = (x: number, y: number) => { const key = x + ',' + y; if (!b.seen.includes(key)) b.seen.push(key); };
  add(b.x, b.y);
  // The lamp carries a few cells down the pipe it is facing, and shows the walls beside it.
  for (const [dx, dz] of STEP) add(b.x + dx, b.y + dz);
  const [fx, fy] = STEP[b.face];
  for (let i = 1; i <= 3; i++) {
    const x = b.x + fx * i, y = b.y + fy * i; add(x, y);
    if (crawlerCell(b, x, y) !== '.' && crawlerCell(b, x, y) !== 'S') break;
    add(x + fy, y + fx); add(x - fy, y - fx);
  }
}
/** Seconds into the rope: Milo reaches the box, the water is called, he has it, the main fills. */
export const ROPE = { reach: 7, warn: 12, got: 17, full: 24, haulClear: 5, haulSnag: 7.8 } as const;
function stepCrawler(b: CrawlerBench, input: GameInput, dt: number): void {
  if (b.phase === 'rope') {
    b.rope += dt;
    b.depth = clamp(b.rope / ROPE.reach) * (1 - b.haul);
    b.hasBox = b.hasBox || b.rope >= ROPE.got && b.haul === 0;
    b.water = clamp(.25 + .75 * Math.pow(clamp(b.rope / ROPE.full), 2.2));
    if (down(input) && b.rope > 1.5) b.haul = clamp(b.haul + dt / (b.grates.length >= 2 ? ROPE.haulClear : ROPE.haulSnag));
    if (b.haul >= 1) b.result = b.hasBox ? 'saved' : 'empty';
    else if (b.rope >= ROPE.full) b.result = 'drowned';
    return;
  }
  b.water = clamp(b.water + b.rate * dt);
  if (b.water >= 1) { b.result = 'flooded'; return; }
  b.move = Math.max(0, b.move - dt);
  const [fx, fy] = STEP[b.face], ahead = crawlerCell(b, b.x + fx, b.y + fy);
  if (ahead === 'G' && down(input)) {
    b.cut = clamp(b.cut + dt / 2.2); b.note = 'CUTTING';
    if (b.cut >= 1) { b.grates.push((b.x + fx) + ',' + (b.y + fy)); b.cut = 0; b.note = 'GRATE CLEAR'; reveal(b); }
    return;
  }
  b.cut = 0;
  if (b.move > 0) return;
  if (input.moveX > .5 || input.moveX < -.5) { b.face = (b.face + (input.moveX > 0 ? 1 : 3)) % 4; b.move = .26; b.note = ''; reveal(b); return; }
  const drive = input.moveZ < -.5 || input.throttle > .5 ? 1 : input.moveZ > .5 || input.throttle < -.5 ? -1 : 0;
  if (!drive) return;
  const x = b.x + fx * drive, y = b.y + fy * drive, cell = crawlerCell(b, x, y);
  if (cell === '#') { b.note = 'WALL'; b.move = .2; return; }
  if (cell === 'G') { b.note = 'GRATE · HOLD USE TO CUT'; b.move = .2; return; }
  b.x = x; b.y = y; b.move = .24; b.note = ''; reveal(b);
  if (cell === 'B') { b.found = true; b.note = 'CONTACT'; b.result = 'found'; }
}
/** Put a person on the rope. The camera stays where it found the box. */
export function crawlerRope(b: CrawlerBench): void { b.phase = 'rope'; b.rope = 0; b.haul = 0; b.depth = 0; b.hasBox = false; b.result = ''; b.note = ''; }

export function fireBench(title: string, total: number, period: number, panic: boolean): FireBench {
  return { kind: 'fire', title, total, fired: 0, heard: 0, clock: 0, period, blast: 1.5, shake: panic ? .25 : 0,
    needle: .5, dir: 1, held: true, flash: 0, panic, result: '' };
}
/** True while the siren (or the fireworks) covers the sound. */
export function fireCovered(b: FireBench): boolean { return b.clock % b.period < b.blast; }
function stepFire(b: FireBench, input: GameInput, dt: number): void {
  const before = Math.floor(b.clock / b.period);
  b.clock += dt; b.flash = Math.max(0, b.flash - dt);
  // Every blast is the night of the flood again. Hands still, breathe, and it settles.
  if (b.panic && Math.floor(b.clock / b.period) > before) b.shake = clamp(b.shake + .3);
  const still = !input.moveX && !input.moveZ && !down(input);
  b.shake = clamp(b.shake - (still ? .22 : 0) * dt);
  b.needle += b.dir * (.7 + b.shake * 2.6) * dt;
  if (b.needle >= 1) { b.needle = 1; b.dir = -1; } else if (b.needle <= 0) { b.needle = 0; b.dir = 1; }
  if (input.interact && !b.held) {
    const steady = Math.abs(b.needle - .5) <= .16;
    if (!steady) { b.flash = -.4; b.shake = clamp(b.shake + .15); if (b.fired === b.total - 1) b.result = 'fumble'; }
    else {
      if (!fireCovered(b)) b.heard++;
      b.fired++; b.flash = .4;
      if (b.fired >= b.total) b.result = 'win';
    }
  }
  b.held = input.interact;
}

export function gantryBench(title: string, stacks: readonly (readonly string[])[], target: number, stallRate: number,
  text: { stallLabel: string; yardLabel: string; yardHint: string; goal: string }): GantryBench {
  return { kind: 'gantry', title, stacks: stacks.map(stack => [...stack]), hook: 0, holding: '', travel: 0, target,
    stall: 1, stallRate, view: 'cab', talk: 0, moves: 0, held: true, result: '', ...text };
}
/** Done when the cash box is on the truck (column 0) and the twin sits at the bottom of the column it came from. */
export function gantryDone(b: GantryBench): boolean {
  return !b.holding && b.stacks[0].at(-1) === 'C' && b.stacks[b.target][0] === 'T';
}
function stepGantry(b: GantryBench, input: GameInput, dt: number, command: boolean): void {
  if (command) b.view = b.view === 'cab' ? 'yard' : 'cab';
  if (b.view === 'yard') {
    // Mara keeps the foreman looking at her instead of the crane.
    b.talk = down(input) ? clamp(b.talk + dt) : 0;
    b.stall = clamp(b.stall + (down(input) ? .16 : -b.stallRate * .5) * dt);
  } else {
    b.stall = clamp(b.stall - b.stallRate * dt);
    b.travel = Math.max(0, b.travel - dt);
    if (b.travel <= 0 && Math.abs(input.moveX) > .5) {
      const next = b.hook + (input.moveX > 0 ? 1 : -1);
      if (next >= 0 && next < b.stacks.length) { b.hook = next; b.travel = .42; }
    }
    if (input.interact && !b.held && b.travel <= 0) {
      const stack = b.stacks[b.hook];
      if (!b.holding && stack.length) { b.holding = stack.pop()!; b.moves++; }
      else if (b.holding && stack.length < 3) { stack.push(b.holding); b.holding = ''; b.moves++; }
    }
  }
  b.held = input.interact;
  if (b.stall <= 0) b.result = 'caught';
  else if (gantryDone(b)) b.result = 'win';
}

/** Step the open instrument. `command` is the edge of the command key (leave, or change view). */
export function stepBench(b: SlackBench, input: GameInput, dt: number, command: boolean): void {
  if (b.result) return;
  switch (b.kind) {
    case 'pick': stepPick(b, input, dt); if (command && !b.result) b.result = 'quit'; break;
    case 'tester': stepTester(b, input, dt); if (command && !b.result) b.result = 'quit'; break;
    case 'terminal': stepTerminal(b, dt); break;
    case 'crawler': stepCrawler(b, input, dt); if (command && !b.result && b.phase === 'drive') b.result = 'quit'; break;
    case 'fire': stepFire(b, input, dt); break;
    case 'gantry': stepGantry(b, input, dt, command); break;
  }
}
