import type { GameInput } from './core/types';

export type BindingAction = 'accelerate' | 'reverse' | 'left' | 'right' | 'handbrake' | 'interact' | 'sprint';
export type Bindings = Record<BindingAction, string>;
export const DEFAULT_BINDINGS: Bindings = {
  accelerate: 'KeyW', reverse: 'KeyS', left: 'KeyA', right: 'KeyD',
  handbrake: 'Space', interact: 'KeyE', sprint: 'ShiftLeft',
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
  onPause: () => void = () => {};
  onMap: () => boolean = () => false;
  onRadio: () => void = () => {};
  onZoom: (delta: number) => void = () => {};
  onBinding: ((code: string) => void) | null = null;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private lastButtons: boolean[] = [];
  private touch = { throttle: 0, steer: 0, handbrake: false, interact: false };
  private abort = new AbortController();

  constructor() {
    const opts = { signal: this.abort.signal };
    window.addEventListener('keydown', e => {
      const target = e.target as HTMLElement;
      if (this.onBinding) {
        e.preventDefault();
        if (!e.repeat) this.onBinding(e.code);
        return;
      }
      if (target.matches('input,select,textarea')) return;
      if (blocked.has(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (e.code === 'Escape') this.onPause();
        if ((e.code === 'Tab' || e.code === 'KeyM') && this.onMap()) e.preventDefault();
        if (e.code === 'KeyR') this.onRadio();
        if (e.code === 'Equal' || e.code === 'NumpadAdd') this.onZoom(-1);
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.onZoom(1);
      }
      this.keys.add(e.code);
      this.controllerActive = false;
    }, opts);
    window.addEventListener('keyup', e => this.keys.delete(e.code), opts);
    window.addEventListener('blur', () => this.clear(), opts);
    window.addEventListener('wheel', e => { if (this.enabled) this.onZoom(Math.sign(e.deltaY)); }, { ...opts, passive: true });
  }

  attachTouch(root: HTMLElement): void {
    root.querySelectorAll<HTMLButtonElement>('[data-drive]').forEach(button => {
      const action = button.dataset.drive;
      const set = (down: boolean) => {
        if (action === 'forward') this.touch.throttle = down ? 1 : 0;
        if (action === 'reverse') this.touch.throttle = down ? -1 : 0;
        if (action === 'left') this.touch.steer = down ? -1 : 0;
        if (action === 'right') this.touch.steer = down ? 1 : 0;
        if (action === 'brake') this.touch.handbrake = down;
        if (action === 'interact' && down) this.touch.interact = true;
      };
      button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); set(true); }, { signal: this.abort.signal });
      button.addEventListener('pointerup', () => set(false), { signal: this.abort.signal });
      button.addEventListener('pointercancel', () => set(false), { signal: this.abort.signal });
      button.addEventListener('lostpointercapture', () => set(false), { signal: this.abort.signal });
    });
  }

  sample(): GameInput {
    const k = (action: BindingAction) => this.keys.has(this.bindings[action]);
    let throttle = Number(k('accelerate') || this.keys.has('ArrowUp')) - Number(k('reverse') || this.keys.has('ArrowDown'));
    let steer = Number(k('right') || this.keys.has('ArrowRight')) - Number(k('left') || this.keys.has('ArrowLeft'));
    let handbrake = k('handbrake');
    let interact = this.pressed.has(this.bindings.interact) || this.touch.interact;
    let sprint = k('sprint');
    let moveX = steer;
    let moveZ = -throttle;
    let brake = 0;
    const pad = navigator.getGamepads?.()?.find(p => p?.connected);
    if (pad) {
      const ax = deadzone(pad.axes[0] ?? 0);
      const ay = deadzone(pad.axes[1] ?? 0);
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      const buttons = pad.buttons.map(b => b.pressed);
      if (Math.abs(ax) + Math.abs(ay) + rt + lt > .05 || buttons.some(Boolean)) this.controllerActive = true;
      if (this.controllerActive) {
        steer = ax;
        throttle = rt - lt;
        moveX = ax;
        moveZ = ay;
        handbrake = !!buttons[0];
        sprint = !!buttons[0] || !!buttons[10];
        interact ||= !!buttons[3] && !this.lastButtons[3];
      }
      if (buttons[9] && !this.lastButtons[9]) this.onPause();
      if (buttons[8] && !this.lastButtons[8]) this.onMap();
      this.lastButtons = buttons;
    } else { this.lastButtons = []; }
    if (this.touch.throttle) { throttle = this.touch.throttle; moveZ = -throttle; }
    if (this.touch.steer) { steer = this.touch.steer; moveX = steer; }
    handbrake ||= this.touch.handbrake;
    this.pressed.clear();
    this.touch.interact = false;
    if (!this.enabled) return { throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false };
    return { throttle, steer: Math.max(-1, Math.min(1, steer * this.steeringSensitivity)), brake, handbrake, moveX, moveZ, sprint, interact };
  }

  clear(): void { this.keys.clear(); this.pressed.clear(); this.touch = { throttle: 0, steer: 0, handbrake: false, interact: false }; }
  dispose(): void { this.abort.abort(); this.clear(); }
}
