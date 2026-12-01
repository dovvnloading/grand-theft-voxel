import test from 'node:test';
import assert from 'node:assert/strict';
import { InputController } from '../game/input';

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

test('inventory hotkeys are edge-triggered and respect custom bindings and the in-car radio', () => {
  const env = setup();
  try {
    env.input.enabled = true; env.input.inVehicle = false;
    let locker = 0, radio = 0;
    env.input.onLocker = () => locker++; env.input.onRadio = () => radio++;
    env.key('keydown','KeyB'); assert.equal(locker,1);
    env.key('keydown','Digit8'); assert.equal(env.input.sample().equip,'eventide');
    assert.equal(env.input.sample().equip,undefined);
    env.key('keydown','Digit0'); assert.equal(env.input.sample().equip,'unarmed');
    env.key('keydown','KeyR'); assert.equal(env.input.sample().reload,true); assert.equal(radio,0);
    env.input.clear(); env.input.inVehicle = true;
    env.key('keydown','KeyR'); assert.equal(radio,1); assert.equal(env.input.sample().reload,false);
    env.input.bindings = { ...env.input.bindings, attack:'Digit2' };
    env.key('keydown','Digit2'); const sampled=env.input.sample();
    assert.equal(sampled.attack,true); assert.equal(sampled.equip,undefined);
  } finally { env.close(); }
});

test('a controller can drive and aim a sidearm independently and open the locker once per press', () => {
  const env=setup();
  try {
    env.input.enabled=true;env.input.inVehicle=true;env.input.driveBy=true;
    let locker=0;env.input.onLocker=()=>locker++;
    env.pad.axes.push(1,0);env.pad.buttons[11].pressed=true;env.pad.buttons[7].value=.8;
    env.pad.buttons[12].pressed=true;
    const sample=env.input.sample();assert.equal(sample.attack,true);assert.ok(sample.aimX!>.8);assert.equal(sample.throttle,.8);
    env.input.sample();assert.equal(locker,1);
    env.input.driveBy=false;assert.equal(env.input.sample().attack,false);
  } finally {env.close();}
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
  constructor(action: string) { super(); this.dataset = { drive: action }; }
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
