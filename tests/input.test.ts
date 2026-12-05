import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BINDINGS, InputController } from '../game/input';

function setup() {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const windowTarget = new EventTarget();
  const pad = {
    index: 0, connected: true, axes: [0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  };
  let time = 0, connected = true;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: windowTarget });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => connected ? [pad] : [] } });
  const input = new InputController(() => time);
  return {
    input, pad, windowTarget,
    advance(ms: number) { time += ms; },
    disconnect() { connected = false; },
    key(type: 'keydown' | 'keyup', code: string, target?: { matches(selector: string): boolean }) {
      const event = Object.assign(new Event(type, { cancelable: true }), { code, repeat: false });
      if (target) Object.defineProperty(event, 'target', { value: target });
      windowTarget.dispatchEvent(event);
      return event;
    },
    close() {
      input.dispose();
      if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else Reflect.deleteProperty(globalThis, 'window');
      if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator); else Reflect.deleteProperty(globalThis, 'navigator');
    },
  };
}

test('both arsenals have edge-triggered hotkeys that respect custom bindings and the radio key', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    let locker = 0, radio = 0, arsenal = 0;
    env.input.onLocker = () => locker++; env.input.onRadio = () => radio++; env.input.onArsenal = () => arsenal++;
    env.key('keydown', 'KeyL'); assert.equal(locker, 1);
    env.key('keydown', 'KeyB'); assert.equal(arsenal, 1, 'B still opens the catalog arsenal');
    // Shift+1-8 draws a street-supply weapon; plain 1-4 select catalog slots.
    env.key('keydown', 'ShiftLeft'); env.key('keydown', 'Digit8');
    let sampled = env.input.sample(); assert.equal(sampled.equip, 'eventide'); assert.equal(sampled.weaponSlot, undefined);
    assert.equal(env.input.sample().equip, undefined, 'edge-triggered');
    env.key('keyup', 'ShiftLeft');
    env.key('keydown', 'Digit2'); sampled = env.input.sample(); assert.equal(sampled.weaponSlot, 1); assert.equal(sampled.equip, undefined);
    env.key('keydown', 'Digit0'); assert.equal(env.input.sample().equip, 'unarmed');
    env.key('keydown', 'KeyX'); assert.equal(env.input.sample().reload, true);
    env.key('keydown', 'KeyR'); assert.equal(radio, 1); assert.equal(env.input.sample().reload, false);
    env.input.bindings = { ...env.input.bindings, attack: 'Digit2' };
    env.key('keydown', 'Digit2'); sampled = env.input.sample();
    assert.equal(sampled.attack, true); assert.equal(sampled.equip, undefined); assert.equal(sampled.weaponSlot, undefined);
  } finally { env.close(); }
});

test('a controller can drive and aim a sidearm independently and open each arsenal once per press', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = true; env.input.driveBy = true;
    let locker = 0, arsenal = 0; env.input.onLocker = () => locker++; env.input.onArsenal = () => arsenal++;
    env.pad.axes.push(1, 0); env.pad.buttons[11].pressed = true; env.pad.buttons[7].value = .8;
    const sample = env.input.sample(); assert.equal(sample.attack, true); assert.ok(sample.aimX! > .8); assert.equal(sample.throttle, .8);
    assert.equal(locker, 0, 'R3 fires from the car rather than opening the locker');
    env.input.driveBy = false; assert.equal(env.input.sample().attack, false);
    env.pad.buttons[11].pressed = false; env.pad.buttons[7].value = 0; env.input.sample();
    env.input.inVehicle = false;
    env.pad.buttons[11].pressed = true; env.input.sample(); env.input.sample(); assert.equal(locker, 1);
    env.pad.buttons[12].pressed = true; env.input.sample(); env.input.sample(); assert.equal(arsenal, 1);
  } finally { env.close(); }
});

test('controller menus repeat navigation deliberately and activate/back only on a press edge', () => {
  const env = setup();
  try {
    const directions: string[] = [];
    let activated = 0, back = 0;
    env.input.onNavigate = direction => directions.push(direction);
    env.input.onActivate = () => activated++;
    env.input.onBack = () => back++;
    env.pad.axes[1] = .9;
    env.pad.buttons[0].pressed = true;
    assert.equal(env.input.sample().handbrake, false, 'menus cannot drive the simulation');
    env.advance(100); env.input.sample();
    env.advance(260); env.input.sample();
    env.advance(140); env.input.sample();
    assert.deepEqual(directions, ['down', 'down', 'down']);
    assert.equal(activated, 1);
    env.pad.axes[1] = 0; env.pad.buttons[0].pressed = false; env.input.sample();
    env.pad.buttons[1].pressed = true; env.input.sample(); env.input.sample();
    assert.equal(back, 1);
    env.pad.buttons[1].pressed = false; env.input.sample();
    env.pad.buttons[12].pressed = true; env.input.sample();
    assert.equal(directions.at(-1), 'up', 'the d-pad can operate the title without touching a stick');
  } finally { env.close(); }
});

test('controller resume does not leak a driving input into its activation frame', () => {
  const env = setup();
  try {
    env.input.onActivate = () => { env.input.enabled = true; env.input.clear(); };
    env.pad.buttons[0].pressed = true;
    env.pad.buttons[7].value = 1;
    const resumed = env.input.sample();
    assert.equal(env.input.enabled, true);
    assert.equal(resumed.throttle, 0); assert.equal(resumed.handbrake, false);
    env.pad.buttons[0].pressed = false;
    assert.equal(env.input.sample().throttle, 1);
    env.disconnect();
    const disconnected = env.input.sample();
    assert.equal(disconnected.throttle, 0); assert.equal(env.input.controllerActive, false);
  } finally { env.close(); }
});

test('controller radio and camera shortcuts have press edges and stay inactive in menus', () => {
  const env = setup();
  try {
    let radio = 0;
    const zoom: number[] = [];
    env.input.onRadio = () => radio++;
    env.input.onZoom = delta => zoom.push(delta);
    env.pad.buttons[2].pressed = true; env.pad.buttons[4].pressed = true;
    env.input.sample();
    assert.equal(radio, 0); assert.deepEqual(zoom, []);
    env.pad.buttons[2].pressed = false; env.pad.buttons[4].pressed = false; env.input.sample();
    env.input.enabled = true;
    env.pad.buttons[2].pressed = true; env.pad.buttons[4].pressed = true;
    env.input.sample(); env.input.sample();
    assert.equal(radio, 1); assert.deepEqual(zoom, [1]);
    env.pad.buttons[5].pressed = true; env.input.sample();
    assert.deepEqual(zoom, [1, -1]);
  } finally { env.close(); }
});

test('Escape works from focused settings and rebinding cancels without also closing the menu', () => {
  const env = setup();
  try {
    let pauses = 0, captured = '';
    env.input.onPause = () => pauses++;
    const range = { matches: () => true };
    env.key('keydown', 'Escape', range);
    assert.equal(pauses, 1);
    env.input.onBinding = code => { captured = code; env.input.onBinding = null; };
    env.key('keydown', 'Escape', range);
    assert.equal(captured, 'Escape'); assert.equal(pauses, 1);
    env.input.enabled = true;
    env.key('keydown', 'KeyW', range);
    assert.equal(env.input.sample().throttle, 0, 'form input does not accelerate the car');
  } finally { env.close(); }
});

test('held keyboard input clears on focus loss and interaction remains a single pulse', () => {
  const env = setup();
  try {
    env.input.enabled = true;
    env.key('keydown', 'KeyW'); env.key('keydown', 'KeyE');
    assert.deepEqual([env.input.sample().interact, env.input.sample().interact], [true, false]);
    assert.equal(env.input.sample().throttle, 1);
    env.windowTarget.dispatchEvent(new Event('blur'));
    assert.equal(env.input.sample().throttle, 0);
  } finally { env.close(); }
});

test('a denied Gamepad API leaves keyboard play available', () => {
  const env = setup();
  try {
    Object.defineProperty(navigator, 'getGamepads', { value: () => { throw new Error('Gamepad access denied'); } });
    env.input.enabled = true; env.key('keydown', 'KeyW');
    assert.equal(env.input.sample().throttle, 1);
    assert.equal(env.input.controllerActive, false);
  } finally { env.close(); }
});

class TouchButton extends EventTarget {
  dataset: { drive: string };
  constructor(action: string, private incident = false) { super(); this.dataset = { drive: action }; }
  matches(_selector: string) { return false; }
  closest(selector: string) {
    if (selector === '.no-script-hud' || selector === '.no-script-hud [data-drive]') return this.incident ? this : null;
    return selector === `[data-drive="${this.dataset.drive}"]` ? this : null;
  }
  setPointerCapture(_id: number) {}
  pointer(type: string, pointerId: number) { this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId })); }
}

test('multitouch retains each held direction, cancels safely, and supports on-foot sprint', () => {
  const env = setup();
  try {
    env.input.enabled = true;
    const buttons = ['left', 'right', 'forward', 'reverse', 'brake', 'interact'].map(action => new TouchButton(action));
    env.input.attachTouch({ querySelectorAll: () => buttons } as unknown as HTMLElement);
    const [left, right, forward, reverse, brake, interact] = buttons;
    forward.pointer('pointerdown', 1); reverse.pointer('pointerdown', 2);
    assert.equal(env.input.sample().throttle, 0);
    reverse.pointer('pointerup', 2);
    assert.equal(env.input.sample().throttle, 1, 'releasing reverse must retain the forward finger');
    left.pointer('pointerdown', 3); right.pointer('pointerdown', 4);
    assert.equal(env.input.sample().steer, 0);
    right.pointer('pointercancel', 4);
    assert.equal(env.input.sample().steer, -1);
    brake.pointer('pointerdown', 5);
    const sprint = env.input.sample();
    assert.equal(sprint.sprint, true); assert.equal(sprint.handbrake, true);
    interact.pointer('pointerdown', 6);
    assert.equal(env.input.sample().interact, true); assert.equal(env.input.sample().interact, false);
    env.input.clear(); forward.pointer('lostpointercapture', 1);
    const cleared = env.input.sample();
    assert.equal(cleared.throttle, 0); assert.equal(cleared.steer, 0); assert.equal(cleared.sprint, false);
  } finally { env.close(); }
});

test('on-foot controller actions preserve directional aim and keep commands separate from the radio', () => {
  const env = setup();
  try {
    let radio = 0;
    env.input.enabled = true; env.input.inVehicle = false; env.input.onRadio = () => radio++;
    env.pad.axes = [.4, -.7, .8, -.3];
    env.pad.buttons[7].value = .8; env.pad.buttons[6].value = .6;
    env.pad.buttons[1].pressed = true; env.pad.buttons[2].pressed = true;
    const first = env.input.sample();
    assert.equal(first.attack, true); assert.equal(first.sneak, true);
    assert.equal(first.dodge, true); assert.equal(first.command, true);
    assert.ok(first.aimX! > .5 && first.aimZ! < 0);
    assert.ok(first.moveX > 0 && first.moveZ < 0);
    const held = env.input.sample();
    assert.equal(held.dodge, false); assert.equal(held.command, false);
    assert.equal(radio, 0);
    env.input.enabled = false;
    const menu = env.input.sample();
    assert.equal(menu.attack, false); assert.equal(menu.sneak, false); assert.equal(menu.aimX, 0);
  } finally { env.close(); }
});

test('keyboard strike and sneak are held actions, while dodge and companion command are buffered pulses', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    for (const key of ['KeyF', 'KeyC', 'Space', 'KeyQ']) env.key('keydown', key);
    const first = env.input.sample();
    assert.equal(first.attack, true); assert.equal(first.sneak, true);
    assert.equal(first.dodge, true); assert.equal(first.command, true);
    const held = env.input.sample();
    assert.equal(held.attack, true); assert.equal(held.sneak, true);
    assert.equal(held.dodge, false); assert.equal(held.command, false);
    env.windowTarget.dispatchEvent(new Event('blur'));
    const cleared = env.input.sample();
    assert.equal(cleared.attack, false); assert.equal(cleared.sneak, false);
  } finally { env.close(); }
});

test('a quick keyboard or touch strike survives release before the next sampled frame', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    env.key('keydown', 'KeyF'); env.key('keyup', 'KeyF');
    assert.equal(env.input.sample().attack, true); assert.equal(env.input.sample().attack, false);
    const strike = new TouchButton('attack');
    env.input.attachTouch({ querySelectorAll: () => [strike] } as unknown as HTMLElement);
    strike.pointer('pointerdown', 1); strike.pointer('pointerup', 1);
    assert.equal(env.input.sample().attack, true); assert.equal(env.input.sample().attack, false);
  } finally { env.close(); }
});

test('quick reload, cycle and direct-slot key taps survive release before sampling and emit once', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    for (const key of ['KeyX', 'KeyV']) { env.key('keydown', key); env.key('keyup', key); }
    const first = env.input.sample();
    assert.equal(first.reload, true); assert.equal(first.weaponCycle, true);
    const consumed = env.input.sample();
    assert.equal(consumed.reload, false); assert.equal(consumed.weaponCycle, false);
    for (let slot = 0; slot < 4; slot++) {
      const key = `Digit${slot + 1}`;
      env.key('keydown', key); env.key('keyup', key);
      assert.equal(env.input.sample().weaponSlot, slot);
      assert.equal(env.input.sample().weaponSlot, undefined);
    }
  } finally { env.close(); }
});

test('held equipment keys and keyboard autorepeat never cycle or reload repeatedly', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    for (const key of ['KeyX', 'KeyV', 'Digit3']) env.key('keydown', key);
    const first = env.input.sample();
    assert.equal(first.reload, true); assert.equal(first.weaponCycle, true); assert.equal(first.weaponSlot, 2);
    for (let i = 0; i < 3; i++) {
      for (const code of ['KeyX', 'KeyV', 'Digit3']) env.windowTarget.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: true }));
      const held = env.input.sample();
      assert.equal(held.reload, false); assert.equal(held.weaponCycle, false); assert.equal(held.weaponSlot, undefined);
    }
    env.key('keyup', 'KeyV'); env.key('keydown', 'KeyV');
    assert.equal(env.input.sample().weaponCycle, true, 'a new press remains available');
  } finally { env.close(); }
});

test('custom number-key bindings retain their actions and suppress conflicting equipment shortcuts', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    env.input.bindings = { ...DEFAULT_BINDINGS, accelerate: 'Digit1', reload: 'Digit2', weaponCycle: 'Digit3', attack: 'Digit4' };
    env.key('keydown', 'Digit1');
    const move = env.input.sample(); assert.equal(move.throttle, 1); assert.equal(move.weaponSlot, undefined);
    env.key('keyup', 'Digit1');
    for (const [code, action] of [['Digit2', 'reload'], ['Digit3', 'weaponCycle'], ['Digit4', 'attack']] as const) {
      env.key('keydown', code); env.key('keyup', code);
      const input = env.input.sample(); assert.equal(input[action], true); assert.equal(input.weaponSlot, undefined);
    }
    env.input.bindings = { ...DEFAULT_BINDINGS, attack: 'Digit2' };
    env.key('keydown', 'Digit3'); env.key('keyup', 'Digit3');
    assert.equal(env.input.sample().weaponSlot, 2, 'unbound slots remain usable with a custom neighboring binding');
  } finally { env.close(); }
});

test('on-foot controller D-pad equipment controls preserve radio, companion and shoulder-zoom mappings', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    let radio = 0; const tunes: number[] = [], zoom: number[] = [];
    env.input.onRadio = () => radio++; env.input.onTune = delta => tunes.push(delta); env.input.onZoom = delta => zoom.push(delta);
    env.pad.buttons[15].pressed = true;
    assert.equal(env.input.sample().weaponCycle, true); assert.equal(env.input.sample().weaponCycle, false);
    env.pad.buttons[15].pressed = false; env.input.sample();
    env.pad.buttons[13].pressed = true;
    assert.equal(env.input.sample().reload, true); assert.equal(env.input.sample().reload, false);
    env.pad.buttons[13].pressed = false; env.input.sample();
    env.pad.buttons[14].pressed = true;
    assert.equal(env.input.sample().weaponSlot, 0); assert.equal(env.input.sample().weaponSlot, undefined);
    assert.equal(radio, 0); assert.deepEqual(tunes, []); assert.deepEqual(zoom, []);
    env.pad.buttons[14].pressed = false; env.input.sample();
    env.pad.buttons[2].pressed = true; env.pad.buttons[4].pressed = true; env.pad.buttons[5].pressed = true;
    const companion = env.input.sample(); assert.equal(companion.command, true); assert.equal(companion.weaponCycle, false);
    assert.equal(companion.reload, false); assert.equal(companion.weaponSlot, undefined);
    assert.deepEqual(zoom, [1, -1]); assert.equal(radio, 0);

    for (const button of env.pad.buttons) button.pressed = false;
    env.input.sample(); env.input.inVehicle = true;
    env.pad.buttons[14].pressed = true; env.pad.buttons[2].pressed = true;
    const carLeft = env.input.sample(); assert.equal(carLeft.weaponSlot, undefined); assert.equal(radio, 1); assert.deepEqual(tunes, [-1]);
    env.pad.buttons[14].pressed = false; env.pad.buttons[2].pressed = false; env.input.sample();
    env.pad.buttons[15].pressed = true; env.pad.buttons[13].pressed = true;
    const carRight = env.input.sample(); assert.equal(carRight.weaponCycle, false); assert.equal(carRight.reload, false);
    assert.deepEqual(tunes, [-1, 1]); assert.deepEqual(zoom, [1, -1]);
  } finally { env.close(); }
});

test('touch equipment taps are buffered once and do not interrupt a held movement finger', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    const forward = new TouchButton('forward'), weapon = new TouchButton('weapon'), reload = new TouchButton('reload');
    env.input.attachTouch({ querySelectorAll: () => [forward, weapon, reload] } as unknown as HTMLElement);
    forward.pointer('pointerdown', 1);
    weapon.pointer('pointerdown', 2); weapon.pointer('pointerup', 2);
    reload.pointer('pointerdown', 3); reload.pointer('pointerup', 3);
    const quick = env.input.sample();
    assert.equal(quick.weaponCycle, true); assert.equal(quick.reload, true); assert.equal(quick.throttle, 1);
    const consumed = env.input.sample();
    assert.equal(consumed.weaponCycle, false); assert.equal(consumed.reload, false); assert.equal(consumed.throttle, 1);
    weapon.pointer('pointerdown', 4); reload.pointer('pointerdown', 5);
    const pressed = env.input.sample(); assert.equal(pressed.weaponCycle, true); assert.equal(pressed.reload, true);
    const held = env.input.sample(); assert.equal(held.weaponCycle, false); assert.equal(held.reload, false);
    weapon.pointer('pointercancel', 4); reload.pointer('lostpointercapture', 5);
    assert.equal(env.input.sample().throttle, 1);
  } finally { env.close(); }
});

test('blur and menu sampling discard queued equipment actions from keyboard and touch', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    const weapon = new TouchButton('weapon'), reload = new TouchButton('reload');
    env.input.attachTouch({ querySelectorAll: () => [weapon, reload] } as unknown as HTMLElement);
    const queue = () => {
      for (const code of ['KeyX', 'KeyV', 'Digit4']) { env.key('keydown', code); env.key('keyup', code); }
      weapon.pointer('pointerdown', 1); reload.pointer('pointerdown', 2);
    };
    const inert = (input: ReturnType<InputController['sample']>) => {
      assert.equal(!!input.reload, false); assert.equal(!!input.weaponCycle, false); assert.equal(input.weaponSlot, undefined);
    };
    queue(); env.windowTarget.dispatchEvent(new Event('blur')); inert(env.input.sample());
    env.input.enabled = false; queue(); inert(env.input.sample());
    env.input.enabled = true; inert(env.input.sample());
    queue(); env.input.clear(); inert(env.input.sample());
  } finally { env.close(); }
});

test('controller pause and resume frames cannot leak equipment edges into gameplay', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    env.input.onPause = () => { env.input.enabled = false; env.input.clear(); };
    env.input.onActivate = () => { env.input.enabled = true; env.input.clear(); };
    env.pad.buttons[9].pressed = true; env.pad.buttons[15].pressed = true; env.pad.buttons[13].pressed = true;
    const paused = env.input.sample();
    assert.equal(env.input.enabled, false); assert.equal(!!paused.weaponCycle, false); assert.equal(!!paused.reload, false);
    env.pad.buttons[9].pressed = false; env.pad.buttons[15].pressed = false; env.pad.buttons[13].pressed = false;
    env.input.sample();
    env.pad.buttons[0].pressed = true; env.pad.buttons[14].pressed = true;
    const resumed = env.input.sample(); assert.equal(env.input.enabled, true); assert.equal(resumed.weaponSlot, undefined);
    env.pad.buttons[0].pressed = false;
    const held = env.input.sample(); assert.equal(held.weaponSlot, undefined); assert.equal(held.weaponCycle, false); assert.equal(held.reload, false);
    env.pad.buttons[14].pressed = false; env.input.sample(); env.pad.buttons[14].pressed = true;
    assert.equal(env.input.sample().weaponSlot, 0, 'a deliberate new press after resume still holsters');
  } finally { env.close(); }
});

test('arsenal keyboard shortcut yields to custom bindings, text input and vehicle controls', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true;
    let opened = 0; env.input.onArsenal = () => opened++;
    env.key('keydown', 'KeyB'); env.key('keyup', 'KeyB');
    assert.equal(opened, 0, 'a vehicle never opens on-foot equipment');
    env.input.inVehicle = false;
    env.key('keydown', 'KeyB'); env.key('keyup', 'KeyB');
    assert.equal(opened, 1);
    env.windowTarget.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyB', repeat: true }));
    assert.equal(opened, 1, 'autorepeat cannot rapidly open and close the menu');
    env.key('keydown', 'KeyB', { matches: () => true });
    assert.equal(opened, 1, 'typing in a form does not toggle equipment');
    env.input.bindings = { ...DEFAULT_BINDINGS, attack: 'KeyB' };
    env.key('keydown', 'KeyB'); env.key('keyup', 'KeyB');
    assert.equal(opened, 1); assert.equal(env.input.sample().attack, true);
  } finally { env.close(); }
});

test('controller arsenal opening and selection cannot leak a held attack into transition frames', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    let openings = 0; const directions: string[] = [];
    env.input.onArsenal = () => { openings++; env.input.enabled = false; env.input.clear(); };
    env.input.onNavigate = direction => directions.push(direction);
    env.input.onActivate = () => { env.input.enabled = true; env.input.clear(); };
    env.pad.buttons[12].pressed = true; env.pad.buttons[7].value = 1;
    const opening = env.input.sample();
    assert.equal(openings, 1); assert.equal(opening.attack, false); assert.equal(opening.moveZ, 0);
    env.input.sample(); assert.deepEqual(directions, [], 'the opening D-pad press does not also move the menu selection');
    env.pad.buttons[12].pressed = false; env.input.sample();
    env.pad.buttons[13].pressed = true; env.input.sample();
    assert.deepEqual(directions, ['down']);
    env.pad.buttons[13].pressed = false; env.input.sample(); env.pad.buttons[0].pressed = true;
    const selection = env.input.sample();
    assert.equal(env.input.enabled, true); assert.equal(selection.attack, false); assert.equal(selection.sprint, false);
    assert.equal(selection.reload, undefined, 'menu D-pad navigation cannot become a reload');
  } finally { env.close(); }
});

test('scrolling the arsenal or weapon HUD never changes camera zoom', () => {
  const env = setup();
  try {
    env.input.enabled = true; const zoom: number[] = []; env.input.onZoom = direction => zoom.push(direction);
    const wheel = (overEquipment: boolean) => {
      const event = Object.assign(new Event('wheel'), { deltaY: 100 });
      Object.defineProperty(event, 'target', { value: { closest: () => overEquipment ? {} : null } });
      env.windowTarget.dispatchEvent(event);
    };
    wheel(true); assert.deepEqual(zoom, []); wheel(false); assert.deepEqual(zoom, [1]);
  } finally { env.close(); }
});

test('NO SCRIPT keyboard surrender holds rebound actions without also commanding or collecting', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false; env.input.noScriptControls = true;
    for (const bindings of [DEFAULT_BINDINGS, { ...DEFAULT_BINDINGS, command: 'KeyZ', interact: 'KeyG' }]) {
      env.input.clear(); env.input.bindings = { ...bindings };
      env.key('keydown', bindings.command); env.key('keydown', bindings.interact);
      for (let frame = 0; frame < 2; frame++) {
        const held = env.input.sample();
        assert.equal(held.noScriptSurrender, true);
        assert.equal(held.command, false); assert.equal(held.interact, false); assert.equal(held.holdup, false);
      }
      env.key('keyup', bindings.command);
      const released = env.input.sample();
      assert.equal(released.noScriptSurrender, false); assert.equal(released.interact, false);
      assert.equal(released.interactDown, true, 'remaining USE stays held without another press');
      env.key('keyup', bindings.interact);
    }
    env.input.noScriptControls = false;
    env.key('keydown', env.input.bindings.command); env.key('keydown', env.input.bindings.interact);
    const ordinary = env.input.sample();
    assert.equal(ordinary.noScriptSurrender, false); assert.equal(ordinary.command, true); assert.equal(ordinary.interact, true);
  } finally { env.close(); }
});

test('NO SCRIPT controller X and Y hold surrender and leave ordinary USE edges intact', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false; env.input.noScriptControls = true;
    let radio = 0; env.input.onRadio = () => radio++;
    env.pad.buttons[2].pressed = true; env.pad.buttons[3].pressed = true;
    for (let frame = 0; frame < 2; frame++) {
      const held = env.input.sample();
      assert.equal(held.noScriptSurrender, true); assert.equal(held.command, false); assert.equal(held.interact, false); assert.equal(held.holdup, false);
    }
    assert.equal(radio, 0);
    env.pad.buttons[2].pressed = false;
    const released = env.input.sample();
    assert.equal(released.noScriptSurrender, false); assert.equal(released.interact, false);
    env.pad.buttons[3].pressed = false; env.input.sample(); env.pad.buttons[3].pressed = true;
    const use = env.input.sample();
    assert.equal(use.interact, true); assert.equal(use.noScriptSurrender, false);
    env.input.enabled = false;
    assert.equal(!!env.input.sample().noScriptSurrender, false, 'menus cannot retain surrender');
  } finally { env.close(); }
});

test('focused NO SCRIPT buttons use Space or Enter without dodge and release on blur or cancellation', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false; env.input.noScriptControls = true;
    const command = new TouchButton('command', true), use = new TouchButton('interact', true), surrender = new TouchButton('no-script-surrender', true);
    env.input.attachTouch({ querySelectorAll: () => [command, use, surrender] } as unknown as HTMLElement);
    assert.equal(env.key('keydown', 'Space', command).defaultPrevented, true);
    const action = env.input.sample();
    assert.equal(action.command, true); assert.equal(action.dodge, false);
    assert.equal(env.input.sample().command, false, 'holding activation cannot repeatedly grab and release');
    env.key('keyup', 'Space', command);
    env.key('keydown', 'Enter', use);
    assert.equal(env.input.sample().interact, true); assert.equal(env.input.sample().interact, false);
    env.key('keyup', 'Enter', use);
    env.key('keydown', 'Space', surrender);
    for (let frame = 0; frame < 2; frame++) {
      const held = env.input.sample();
      assert.equal(held.noScriptSurrender, true); assert.equal(held.dodge, false); assert.equal(held.command, false); assert.equal(held.interact, false);
    }
    surrender.dispatchEvent(new Event('blur'));
    assert.equal(env.input.sample().noScriptSurrender, false);
    env.key('keyup', 'Space', surrender);
    surrender.pointer('pointerdown', 7);
    assert.equal(env.input.sample().noScriptSurrender, true);
    surrender.pointer('pointercancel', 7);
    assert.equal(env.input.sample().noScriptSurrender, false);
    surrender.pointer('pointerdown', 8); surrender.pointer('lostpointercapture', 8);
    assert.equal(env.input.sample().noScriptSurrender, false);
  } finally { env.close(); }
});

test('deliberate aim requires held mouse or touch input, never incidental hover', () => {
  const env = setup();
  try {
    env.disconnect(); env.input.enabled = true; env.input.inVehicle = false;
    const surface = new EventTarget(); env.input.attachPointer(surface as unknown as HTMLElement);
    surface.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 120, clientY: 80 }));
    assert.ok(env.input.aimPointer); assert.equal(env.input.sample().deliberateAim, false);
    surface.dispatchEvent(Object.assign(new Event('mousedown'), { button: 2, clientX: 120, clientY: 80 }));
    const mouse = env.input.sample();
    assert.equal(mouse.deliberateAim, true); assert.equal(mouse.attack, false);
    env.windowTarget.dispatchEvent(Object.assign(new Event('mouseup'), { button: 2 }));
    assert.equal(env.input.sample().deliberateAim, false);
    const touch = Object.assign(new Event('pointerdown', { cancelable: true }), { pointerType: 'touch', pointerId: 11, clientX: 120, clientY: 80 });
    surface.dispatchEvent(touch);
    assert.equal(touch.defaultPrevented, true); assert.equal(env.input.sample().deliberateAim, true);
    env.windowTarget.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerType: 'touch', pointerId: 11 }));
    assert.equal(env.input.sample().deliberateAim, false);
    env.input.enabled = false;
    assert.equal(env.input.sample().deliberateAim, false);
  } finally { env.close(); }
});

test('right-stick deliberate aim rejects drift and clears when centered', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    env.pad.axes = [0, 0, .15, -.10];
    assert.equal(env.input.sample().deliberateAim, false);
    env.pad.axes[2] = .22; env.pad.axes[3] = 0;
    assert.equal(env.input.sample().deliberateAim, false, 'small residual input above the hardware deadzone cannot threaten');
    env.pad.axes[2] = .8; env.pad.axes[3] = -.4;
    const aim = env.input.sample();
    assert.equal(aim.deliberateAim, true); assert.ok(aim.aimX! > .5); assert.ok(aim.aimZ! < -.2);
    env.pad.axes[2] = 0; env.pad.axes[3] = 0;
    assert.equal(env.input.sample().deliberateAim, false);
    env.pad.buttons[7].value = .8;
    const shot = env.input.sample();
    assert.equal(shot.attack, true); assert.equal(shot.deliberateAim, false, 'firing without aim has its own combat initiation path');
    env.input.enabled = false;
    assert.equal(env.input.sample().deliberateAim, false);
  } finally { env.close(); }
});
