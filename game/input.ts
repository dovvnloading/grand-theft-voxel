import type { GameInput } from './core/types';
import { WEAPON_IDS, type Equipment } from './arsenal';

export type BindingAction = 'accelerate' | 'reverse' | 'left' | 'right' | 'handbrake' | 'interact' | 'sprint' | 'attack' | 'sneak' | 'command' | 'reload' | 'weaponCycle' | 'locker' | 'horn' | 'pager';
export type Bindings = Record<BindingAction, string>;
export type MenuDirection = 'up' | 'down' | 'left' | 'right';
export type PointerPosition = { x: number; y: number };
export const DEFAULT_BINDINGS: Bindings = {
  accelerate: 'KeyW', reverse: 'KeyS', left: 'KeyA', right: 'KeyD',
  handbrake: 'Space', interact: 'KeyE', sprint: 'ShiftLeft',
  attack: 'KeyF', sneak: 'KeyC', command: 'KeyQ', reload: 'KeyX', weaponCycle: 'KeyV', locker: 'KeyL', horn: 'KeyH', pager: 'KeyP',
};
const blocked = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const deadzone = (n: number, threshold = .16) => Math.abs(n) < threshold ? 0 : Math.sign(n) * (Math.abs(n) - threshold) / (1 - threshold);

export function keyLabel(code: string): string {
  return code.replace('Key', '').replace('Digit', '').replace('Arrow', '').replace('Left', '').replace('Right', '').replace('Space', 'SPACE').replace('Shift', 'SHIFT');
}

/** DOM is confined to the adapter; the fixed-step simulation receives plain values. */
export class InputController {
  bindings: Bindings = { ...DEFAULT_BINDINGS };
  enabled = false;
  controllerActive = false;
  steeringSensitivity = 1;
  inVehicle = true;
  /** Flight shares the remappable movement keys, with a separate vertical axis. */
  inHelicopter = false;
  yardControls = false;
  continuousCommand = false;
  /** Cash-counter context gives the command binding a deliberate held action. */
  holdupControls = false;
  /** NO SCRIPT uses command + USE as a deliberate surrender chord. */
  noScriptControls = false;
  private noScriptButtonKeys = new Map<string, string>();
  /** The citation's secondary action uses Q / X, with radio and companion commands suspended. */
  trafficStopControls = false;
  private holdupHeld = false;
  private holdupGesture = false;
  private holdupButtonKeys = new Set<string>();
  private touchForkAxis = 0;
  private touchLift = 0;
  private touchLiftHeld = false;
  /** A/B used to close a menu must be released before they command collective. */
  private padCollectiveReleased = true;
  private padGated = false;
  driveBy = false;
  /** Held while driving; read by the audio layer, not the simulation. */
  horn = false;
  onLocker: () => void = () => {};
  onPager: () => void = () => {};
  /** View is the atlas on a tap and the pager on a hold. */
  private viewPressedAt = -1;
  /** A short buzz on controllers that support it, when a page arrives. */
  rumble(duration = 220): void {
    for (const pad of navigator.getGamepads?.() ?? []) {
      const actuator = (pad as unknown as { vibrationActuator?: { playEffect?: (type: string, params: object) => Promise<unknown> } } | null)?.vibrationActuator;
      void actuator?.playEffect?.('dual-rumble', { duration, strongMagnitude: .2, weakMagnitude: .55 })?.catch(() => undefined);
    }
  }
  get mousePointer(): PointerPosition | null { return this.touchAim ? null : this.mousePosition; }
  get aimHeld(): boolean { return !!this.touchAim || (this.mouseAimHeld && !!this.mousePosition); }
  get aimPointer(): PointerPosition | null { return this.touchAim?.position ?? this.mousePosition; }
  /** Left mouse button held over the game surface. */
  get mouseHeld(): boolean { return this.mouseAttack && !!this.mousePosition && !this.touchAim; }
  get touchActive(): boolean { return !!this.touchAim; }
  /** Mouse presses on the game surface since load. */
  get mouseClicks(): number { return this.clickCount; }
  private clickCount = 0;
  onPause: () => void = () => {};
  onMap: () => boolean = () => false;
  onRadio: () => void = () => {};
  onArsenal: () => void = () => {};
  onProtagonist: () => void = () => {};
  onTune: (direction: -1 | 1) => void = () => {};
  onZoom: (delta: number) => void = () => {};
  onNavigate: (direction: MenuDirection) => void = () => {};
  onActivate: () => void = () => {};
  onBack: () => void = () => {};
  /** Atlas camera controls are independent of ordinary menu focus traversal. */
  onAtlasInput: (panX: number, panY: number, zoom: number, center: boolean, pin: boolean) => boolean = () => false;
  onBinding: ((code: string) => void) | null = null;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private lastButtons: boolean[] = [];
  private padIndex: number | null = null;
  private menuDirection: MenuDirection | null = null;
  private menuRepeatAt = 0;
  private pointers = new Map<number, string>();
  private touchAim: { id: number; position: PointerPosition } | null = null;
  private mousePosition: PointerPosition | null = null;
  private mouseAimHeld = false;
  private mouseAttack = false;
  private mouseAttackPressed = false;
  private touchAttackPressed = false;
  private touch = { throttle: 0, steer: 0, handbrake: false, interact: false, attack: false, dodge: false, sneak: false, command: false, reload: false, weaponCycle: false };
  private abort = new AbortController();

  constructor(private now: () => number = () => performance.now()) {
    const opts = { signal: this.abort.signal };
    window.addEventListener('keydown', e => {
      const target = e.target as HTMLElement | null;
      if (this.onBinding) {
        e.preventDefault();
        if (!e.repeat) this.onBinding(e.code);
        return;
      }
      // Escape must still leave a menu while a range, checkbox or select has focus.
      if (e.code === 'Escape') { if (!e.repeat) this.onPause(); return; }
      if (target?.matches?.('input,select,textarea,[contenteditable="true"]')) return;
      const incidentButton = target?.closest?.<HTMLElement>('.no-script-hud [data-drive]');
      if (this.enabled && incidentButton && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault(); e.stopImmediatePropagation();
        const action = incidentButton.dataset.drive!;
        if (!e.repeat) {
          this.noScriptButtonKeys.set(e.code, action);
          if (action === 'interact') this.touch.interact = true;
          if (action === 'command') this.touch.command = true;
        }
        this.controllerActive = false; return;
      }
      // The visible hold button follows keyboard button semantics without
      // leaking Space into dodge or treating Enter as a one-shot click.
      if (this.enabled && target?.closest?.('[data-drive="holdup"]') && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) this.holdupButtonKeys.add(e.code);
        this.controllerActive = false;
        return;
      }
      if (blocked.has(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) {
        this.controllerActive = false;
        if (this.enabled) {
          this.keys.add(e.code);
          this.pressed.add(e.code);
        }
        // Tab opens the atlas from gameplay, then belongs to its focus trap.
        // M remains the map toggle while its directory controls have focus.
        if ((e.code === 'Tab' && this.enabled || e.code === 'KeyM') && this.onMap()) e.preventDefault();
        if (e.code === this.bindings.locker) this.onLocker();
        if (e.code === this.bindings.pager) { e.preventDefault(); this.onPager(); }
        if (e.code === 'KeyR') this.onRadio();
        if (e.code === 'KeyT' && this.enabled && !Object.values(this.bindings).includes('KeyT')) { e.preventDefault(); this.onProtagonist(); }
        if (e.code === 'KeyB' && !this.inVehicle && !Object.values(this.bindings).includes('KeyB')) { e.preventDefault(); this.onArsenal(); }
        if (this.enabled && this.inVehicle && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
          e.preventDefault(); this.onTune(e.code === 'BracketLeft' ? -1 : 1);
        }
        if (e.code === 'Equal' || e.code === 'NumpadAdd') this.onZoom(-1);
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.onZoom(1);
      }
    }, opts);
    window.addEventListener('keyup', e => { this.keys.delete(e.code); this.holdupButtonKeys.delete(e.code); this.noScriptButtonKeys.delete(e.code); }, opts);
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouseAttack = false;
      if (e.button === 2) this.mouseAimHeld = false;
    }, opts);
    window.addEventListener('pointerup', e => {
      if (e.pointerId === this.touchAim?.id) this.touchAim = null;
    }, opts);
    window.addEventListener('pointercancel', e => {
      if (e.pointerId === this.touchAim?.id) this.touchAim = null;
      if (e.pointerType !== 'touch') {
        this.mouseAttack = false;
        this.mouseAttackPressed = false;
        this.mouseAimHeld = false;
        this.mousePosition = null;
      }
    }, opts);
    window.addEventListener('blur', () => this.clear(), opts);
    window.addEventListener('wheel', e => { if (this.enabled && !(e.target as HTMLElement | null)?.closest?.('.weapon-panel,.arsenal-backdrop')) this.onZoom(Math.sign(e.deltaY)); }, { ...opts, passive: true });
  }

  /** Aim only on the playable canvas; clicking menus never throws a punch. */
  attachPointer(surface: HTMLElement): void {
    const opts = { signal: this.abort.signal };
    surface.addEventListener('contextmenu', e => e.preventDefault(), opts);
    const movePointer = (e: PointerEvent) => {
      if (!this.enabled) return;
      const position = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') {
        if (this.touchAim?.id !== e.pointerId) return;
        this.touchAim.position = position;
      } else this.mousePosition = position;
      this.controllerActive = false;
    };
    surface.addEventListener('pointerenter', movePointer, opts);
    surface.addEventListener('pointermove', movePointer, opts);
    surface.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch') this.mousePosition = null;
    }, opts);
    surface.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || !this.enabled) return;
      e.preventDefault(); // A touch aim must not generate a compatibility mouse click.
      if (this.touchAim) return;
      this.touchAim = { id: e.pointerId, position: { x: e.clientX, y: e.clientY } };
      this.mousePosition = null;
      this.controllerActive = false;
    }, opts);
    // Mouse events report each button in a chord. Pointer down/up only report the first and last.
    surface.addEventListener('mousedown', e => {
      if (!this.enabled || (e.button !== 0 && e.button !== 2)) return;
      this.mousePosition = { x: e.clientX, y: e.clientY };
      this.controllerActive = false;
      if (e.button === 2) this.mouseAimHeld = true;
      else if (!this.inVehicle || this.driveBy) {
        this.mouseAttack = true;
        this.mouseAttackPressed = true;
        this.clickCount++;
      }
    }, opts);
  }

  attachTouch(root: HTMLElement): void {
    root.querySelectorAll<HTMLButtonElement>('[data-drive]').forEach(button => {
      const action = button.dataset.drive!;
      const release = (event: PointerEvent) => {
        this.pointers.delete(event.pointerId); this.updateTouch();
      };
      button.addEventListener('pointerdown', e => {
        if (!this.enabled || e.button > 0) return;
        e.preventDefault(); button.setPointerCapture(e.pointerId); this.controllerActive = false;
        this.pointers.set(e.pointerId, action); this.updateTouch();
        if (action === 'interact') this.touch.interact = true;
        if (action === 'dodge') this.touch.dodge = true;
        if (action === 'command') this.touch.command = true;
        if (action === 'reload') this.touch.reload = true;
        if (action === 'weapon') this.touch.weaponCycle = true;
        if (action === 'attack') this.touchAttackPressed = true;
      }, { signal: this.abort.signal });
      button.addEventListener('pointerup', release, { signal: this.abort.signal });
      button.addEventListener('pointercancel', release, { signal: this.abort.signal });
      button.addEventListener('lostpointercapture', release, { signal: this.abort.signal });
      if (action === 'holdup') button.addEventListener('blur', () => this.holdupButtonKeys.clear(), { signal: this.abort.signal });
      if (button.closest('.no-script-hud')) button.addEventListener('blur', () => this.noScriptButtonKeys.clear(), { signal: this.abort.signal });
    });
  }

  private updateTouch(): void {
    const held = new Set(this.pointers.values());
    this.touch.throttle = Number(held.has('forward')) - Number(held.has('reverse'));
    this.touch.steer = Number(held.has('right')) - Number(held.has('left'));
    this.touch.handbrake = held.has('brake');
    this.touch.attack = held.has('attack');
    this.touch.sneak = held.has('sneak');
    this.touchForkAxis = Number(held.has('yard-raise')) - Number(held.has('yard-lower'));
    this.touchLift = Number(held.has('flight-rise')) - Number(held.has('flight-descend'));
    this.touchLiftHeld = held.has('flight-rise') || held.has('flight-descend');
  }

  sample(): GameInput {
    const wasEnabled = this.enabled;
    const k = (action: BindingAction) => this.keys.has(this.bindings[action]);
    // A digital tap that starts and ends between two samples still counts for the sampled frame;
    // the frame then holds it for at least one simulation step.
    const dir = (action: BindingAction, arrow: string) => k(action) || this.pressed.has(this.bindings[action]) || this.keys.has(arrow) || this.pressed.has(arrow);
    const up = dir('accelerate', 'ArrowUp');
    const down = dir('reverse', 'ArrowDown');
    const left = dir('left', 'ArrowLeft');
    const right = dir('right', 'ArrowRight');
    let throttle = Number(up) - Number(down);
    let steer = Number(right) - Number(left);
    let handbrake = this.inHelicopter ? k('sprint') : k('handbrake');
    let lift = this.inHelicopter ? Number(k('handbrake')) - Number(k('sneak')) : 0;
    let interact = this.pressed.has(this.bindings.interact) || this.touch.interact;
    let interactDown = k('interact') || [...this.pointers.values()].includes('interact');
    let sprint = k('sprint');
    const mouseAttacking = this.mouseAttackPressed || (this.mouseAttack && !!this.mousePosition);
    let attack = k('attack') || this.pressed.has(this.bindings.attack) || mouseAttacking || this.touch.attack || this.touchAttackPressed;
    let dodge = this.pressed.has(this.bindings.handbrake) || this.touch.dodge;
    let sneak = k('sneak') || this.touch.sneak;
    let command = this.continuousCommand ? k('command') || [...this.pointers.values()].includes('command')
      : this.pressed.has(this.bindings.command) || this.touch.command;
    let holdup = k('command') || this.holdupButtonKeys.size > 0 || [...this.pointers.values()].includes('holdup');
    let incidentCommandHeld = k('command') || [...this.pointers.values()].includes('command') || [...this.noScriptButtonKeys.values()].includes('command');
    interactDown ||= [...this.noScriptButtonKeys.values()].includes('interact');
    let yardWork = this.yardControls && (k('command') || this.touchForkAxis !== 0);
    let reload = this.pressed.has(this.bindings.reload) || this.touch.reload;
    let weaponCycle = this.pressed.has(this.bindings.weaponCycle) || this.touch.weaponCycle;
    let horn = this.inVehicle && !this.inHelicopter && k('horn');
    // Existing custom number-key bindings retain priority over quick slots.
    const bound = new Set(Object.values(this.bindings));
    // 1-4 select catalog slots; Shift+1-8 draws a street-supply weapon; 0 holsters everything.
    const shifted = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let weaponSlot = shifted ? undefined : [1, 2, 3, 4].find(n => this.pressed.has(`Digit${n}`) && !bound.has(`Digit${n}`));
    if (weaponSlot !== undefined) weaponSlot--;
    let equip: Equipment | undefined;
    for (const code of this.pressed) if (/^Digit[0-8]$/.test(code) && !bound.has(code) && (code === 'Digit0' || shifted)) {
      equip = code === 'Digit0' ? 'unarmed' : WEAPON_IDS[Number(code.slice(-1)) - 1];
    }
    let aimX = 0, aimZ = 0;
    let moveX = steer;
    let moveZ = -throttle;
    let brake = 0;
    let pad: Gamepad | null | undefined;
    // An embedding policy may deny the optional Gamepad API. Keep keyboard and
    // touch play available instead of aborting the animation frame.
    try { pad = navigator.getGamepads?.()?.find(p => p?.connected); } catch { pad = null; }
    if (pad) {
      if (this.padIndex !== pad.index) { this.padIndex = pad.index; this.lastButtons = []; this.menuDirection = null; }
      const ax = deadzone(pad.axes[0] ?? 0);
      const ay = deadzone(pad.axes[1] ?? 0);
      const rx = deadzone(pad.axes[2] ?? 0), ry = deadzone(pad.axes[3] ?? 0);
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      const buttons = pad.buttons.map(b => b.pressed);
      if (!buttons[0] && !buttons[1]) this.padCollectiveReleased = true;
      // After a menu or any input reset, a controller's held buttons, triggers and sticks are ignored
      // until it returns to neutral, so a held menu press cannot attack, sprint or move the lead.
      const padNeutral = !buttons.some(Boolean) && rt < .1 && lt < .1 && !ax && !ay && !rx && !ry;
      if (!wasEnabled || !this.enabled) this.padGated = true;
      else if (padNeutral) this.padGated = false;
      const pointerCombat = !this.inVehicle || this.driveBy;
      if (up || down || left || right || pointerCombat && (mouseAttacking || this.aimHeld)
        || this.inHelicopter && (k('handbrake') || k('sneak') || k('sprint') || this.touchLiftHeld)) this.controllerActive = false;
      else if (Math.abs(ax) + Math.abs(ay) + Math.abs(rx) + Math.abs(ry) + rt + lt > .05 || buttons.some(Boolean)) this.controllerActive = true;
      if (this.controllerActive && !this.padGated) {
        steer = ax;
        throttle = rt - lt;
        moveX = ax;
        moveZ = ay;
        handbrake = this.inHelicopter ? !!buttons[10] : !!buttons[0];
        // A/B remain digital climb/descend; the right stick adds a proportional collective.
        if (this.inHelicopter) lift = Math.max(-1, Math.min(1, (this.padCollectiveReleased ? Number(!!buttons[0]) - Number(!!buttons[1]) : 0) - ry));
        sprint = !!buttons[0] || !!buttons[10];
        interact ||= !!buttons[3] && !this.lastButtons[3];
        interactDown ||= !!buttons[3];
        if (this.trafficStopControls) command ||= !!buttons[2] && !this.lastButtons[2];
        if (this.yardControls) yardWork ||= !!buttons[1];
        if (!this.inVehicle) {
          // Digital actions from every device combine: an idle or drifting controller never
          // cancels a keyboard, mouse or touch attack or sneak.
          attack ||= rt > .35;
          dodge ||= !!buttons[1] && !this.lastButtons[1];
          sneak ||= lt > .35;
          command ||= !!buttons[2] && (this.continuousCommand || !this.lastButtons[2]);
          holdup ||= !!buttons[2];
          incidentCommandHeld ||= !!buttons[2];
          reload ||= !!buttons[13] && !this.lastButtons[13];
          weaponCycle ||= !!buttons[15] && !this.lastButtons[15];
          if (buttons[14] && !this.lastButtons[14]) weaponSlot = 0;
          aimX = rx; aimZ = ry;
        }
        else if(this.driveBy){attack ||= !!buttons[11];aimX=rx;aimZ=ry;}
        if (this.inVehicle && !this.inHelicopter) horn ||= !!buttons[10];
      }
      if (buttons[9] && !this.lastButtons[9]) this.onPause();
      if (buttons[8] && !this.lastButtons[8]) this.viewPressedAt = performance.now();
      if (buttons[8] && this.viewPressedAt >= 0 && performance.now() - this.viewPressedAt > 450) { this.viewPressedAt = -1; this.onPager(); }
      if (!buttons[8] && this.lastButtons[8] && this.viewPressedAt >= 0) { this.viewPressedAt = -1; this.onMap(); }
      if (wasEnabled && this.enabled) {
        if (!this.inVehicle && buttons[11] && !this.lastButtons[11]) this.onLocker();
        if (this.inVehicle && !this.trafficStopControls && buttons[2] && !this.lastButtons[2]) this.onRadio();
        if (this.inVehicle && buttons[14] && !this.lastButtons[14]) this.onTune(-1);
        if (this.inVehicle && buttons[15] && !this.lastButtons[15]) this.onTune(1);
        if (buttons[4] && !this.lastButtons[4]) this.onZoom(1);
        if (buttons[5] && !this.lastButtons[5]) this.onZoom(-1);
        if (!this.inVehicle && buttons[12] && !this.lastButtons[12]) { this.onArsenal(); this.menuDirection = 'up'; this.menuRepeatAt = this.now() + 360; }
      }
      if (!wasEnabled && !this.enabled) {
        if (!this.onBinding) this.onAtlasInput(rx, ry,
          Number(!!buttons[5] && !this.lastButtons[5]) - Number(!!buttons[4] && !this.lastButtons[4]),
          !!buttons[3] && !this.lastButtons[3], !!buttons[2] && !this.lastButtons[2]);
        const direction: MenuDirection | null = buttons[12] ? 'up' : buttons[13] ? 'down' : buttons[14] ? 'left' : buttons[15] ? 'right' :
          Math.abs(ay) > .55 ? ay < 0 ? 'up' : 'down' : Math.abs(ax) > .55 ? ax < 0 ? 'left' : 'right' : null;
        const now = this.now();
        if (direction && !this.onBinding && (direction !== this.menuDirection || now >= this.menuRepeatAt)) {
          this.onNavigate(direction); this.menuRepeatAt = now + (direction !== this.menuDirection ? 360 : 140);
        }
        this.menuDirection = direction;
        if (!this.onBinding && buttons[0] && !this.lastButtons[0]) this.onActivate();
        if (buttons[1] && !this.lastButtons[1]) this.onBack();
      } else if (this.enabled) this.menuDirection = null;
      this.lastButtons = buttons;
    } else { this.lastButtons = []; this.padIndex = null; this.menuDirection = null; this.controllerActive = false; }
    if (this.touch.throttle) { throttle = this.touch.throttle; moveZ = -throttle; }
    if (this.yardControls && this.touchForkAxis) throttle = this.touchForkAxis;
    if (this.touch.steer) { steer = this.touch.steer; moveX = steer; }
    if (this.inHelicopter && this.touchLiftHeld) lift = this.touchLift;
    handbrake ||= this.touch.handbrake;
    sprint ||= this.touch.handbrake;
    this.pressed.clear();
    this.touch.interact = false; this.touch.dodge = false; this.touch.command = false; this.touch.reload = false; this.touch.weaponCycle = false; this.mouseAttackPressed = false; this.touchAttackPressed = false;
    this.horn = wasEnabled && this.enabled && horn;
    if (!wasEnabled || !this.enabled) {
      this.holdupHeld = holdup; this.holdupGesture = false;
      return { throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false, attack: false, dodge: false, sneak: false, command: false, aimX: 0, aimZ: 0, deliberateAim: false };
    }
    if (!holdup) this.holdupGesture = false;
    else if (!this.holdupHeld && this.holdupControls) this.holdupGesture = true;
    this.holdupHeld = holdup;
    holdup &&= this.holdupGesture;
    if (this.holdupGesture) command = false;
    const noScriptSurrender = this.noScriptControls && (incidentCommandHeld && interactDown
      || [...this.pointers.values()].includes('no-script-surrender') || [...this.noScriptButtonKeys.values()].includes('no-script-surrender'));
    if (noScriptSurrender) { command = false; interact = false; holdup = false; }
    // A hover is not a threat: use the held pointer gesture or directed stick.
    const deliberateAim = this.aimHeld || this.controllerActive && Math.hypot(aimX, aimZ) > .12;
    return { throttle, steer: Math.max(-1, Math.min(1, steer * this.steeringSensitivity)), brake, handbrake, lift, horn, moveX, moveZ, sprint, interact, interactDown, attack, dodge, sneak, command, holdup, noScriptSurrender, yardWork, aimX, aimZ, deliberateAim, equip, reload, weaponCycle, weaponSlot };
  }

  clear(): void {
    this.horn = false;
    this.keys.clear(); this.pressed.clear(); this.pointers.clear();
    this.touchForkAxis = 0;
    this.touchLift = 0;
    this.touchLiftHeld = false;
    this.padCollectiveReleased = false;
    this.padGated = true;
    this.holdupHeld = false; this.holdupGesture = false;
    this.holdupButtonKeys.clear();
    this.noScriptButtonKeys.clear();
    this.menuDirection = null;
    this.mouseAttack = false; this.mouseAttackPressed = false; this.mouseAimHeld = false; this.mousePosition = null;
    this.touchAim = null; this.touchAttackPressed = false;
    this.touch = { throttle: 0, steer: 0, handbrake: false, interact: false, attack: false, dodge: false, sneak: false, command: false, reload: false, weaponCycle: false };
  }
  dispose(): void { this.abort.abort(); this.clear(); }
}
