import { TERMINALS } from './slack';
import { ROPE, crawlerCell, fireCovered, testerSignal } from './core/slack-bench';
import type { GameState } from './core/types';
import type { CrawlerBench, FireBench, GantryBench, PickBench, SlackBench, TerminalBench, TesterBench } from './slack-types';
import './slack.css';

/* Draws Slack Water's instruments and its slim street meter. The simulation owns every
 * instrument's state; this file only shows it. Colours: ink, paper, rose, print-red and
 * phosphor green. */

const INK = '#070807', PAPER = '#f2f1f3', DIM = '#8a8891', ROSE = 'rgb(238,111,130)', RED = '#962a44', GREEN = '#8dff8a', DARK_GREEN = '#235a27';
const W = 720, H = 330;
const setText = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };

export class SlackUI {
  private readonly panel = document.createElement('section');
  private readonly title = document.createElement('h2');
  private readonly tag = document.createElement('span');
  private readonly tube = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly term = document.createElement('pre');
  private readonly notes = document.createElement('aside');
  private readonly trace = document.createElement('i');
  private readonly hint = document.createElement('span');
  private readonly status = document.createElement('b');
  private readonly meter = document.createElement('div');
  private readonly meterLabel = document.createElement('span');
  private readonly meterNote = document.createElement('span');
  private readonly meterFill = document.createElement('i');
  private readonly pen: CanvasRenderingContext2D;
  private clock = 0;

  constructor(root: HTMLElement) {
    const hud = root.querySelector<HTMLElement>('#hud') ?? root;
    this.panel.className = 'slack-bench'; this.panel.hidden = true; this.panel.setAttribute('aria-live', 'polite');
    const head = document.createElement('div'); head.className = 'slack-bench-head'; head.append(this.title, this.tag);
    const body = document.createElement('div'); body.className = 'slack-bench-body';
    this.tube.className = 'slack-tube'; this.canvas.width = W; this.canvas.height = H; this.term.className = 'slack-term';
    this.tube.append(this.canvas, this.term); this.notes.className = 'slack-notes'; body.append(this.tube, this.notes);
    const bar = document.createElement('div'); bar.className = 'slack-trace'; bar.append(this.trace);
    const foot = document.createElement('div'); foot.className = 'slack-bench-foot'; foot.append(this.hint, this.status);
    this.panel.append(head, body, bar, foot);
    this.meter.className = 'slack-meter'; this.meter.hidden = true;
    const row = document.createElement('div'); row.append(this.meterLabel, this.meterNote);
    const track = document.createElement('u'); track.append(this.meterFill); this.meter.append(row, track);
    hud.append(this.meter, this.panel);
    this.pen = this.canvas.getContext('2d')!;
  }

  update(state: GameState, playing: boolean): void {
    const j = state.slack, bench = playing ? j?.bench ?? null : null, meter = playing && !bench ? j?.meter ?? null : null;
    this.meter.hidden = !meter;
    if (meter) {
      setText(this.meterLabel, meter.label); setText(this.meterNote, meter.note ?? '');
      this.meter.dataset.tone = meter.tone; this.meterFill.style.width = `${Math.round(meter.value * 100)}%`;
    }
    this.panel.hidden = !bench;
    if (!bench) return;
    this.clock = state.time;
    const terminal = bench.kind === 'terminal';
    this.canvas.hidden = terminal; this.term.hidden = !terminal; this.notes.hidden = !terminal;
    this.trace.style.width = terminal ? `${Math.round(bench.trace * 100)}%` : '0';
    setText(this.title, terminal ? 'ACOUSTIC SET' : bench.title);
    switch (bench.kind) {
      case 'pick': this.pick(bench); break;
      case 'tester': this.tester(bench); break;
      case 'terminal': this.terminal(bench); break;
      case 'crawler': this.crawler(bench); break;
      case 'fire': this.fire(bench); break;
      case 'gantry': this.gantry(bench); break;
    }
  }

  private foot(tag: string, hint: string, status: string): void { setText(this.tag, tag); setText(this.hint, hint); setText(this.status, status); }
  private clear(): CanvasRenderingContext2D {
    const g = this.pen; g.fillStyle = INK; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '14px "Courier New", monospace';
    return g;
  }

  private pick(b: PickBench): void {
    const g = this.clear(), x0 = 60, x1 = W - 60, y = 150, span = x1 - x0;
    g.fillStyle = '#1e1e23'; g.fillRect(x0, y - 18, span, 36);
    g.fillStyle = b.flash < 0 ? RED : ROSE; g.fillRect(x0 + (b.center - b.width / 2) * span, y - 18, b.width * span, 36);
    const jitter = Math.sin(this.clock * 37) * b.shake * .05, at = x0 + Math.max(0, Math.min(1, b.needle + jitter)) * span;
    g.fillStyle = b.flash > 0 ? GREEN : PAPER; g.fillRect(at - 2, y - 34, 4, 68);
    for (let i = 0; i < b.need; i++) { g.fillStyle = i < b.hits ? GREEN : '#2e2e34'; g.fillRect(x0 + i * 30, 70, 22, 10); }
    for (let i = 0; i <= b.allow; i++) { g.fillStyle = i < b.misses ? RED : '#2e2e34'; g.fillRect(x1 - 22 - i * 30, 70, 22, 10); }
    g.fillStyle = DIM; g.fillText(b.hint, x0, 240);
    g.fillStyle = b.shake > .4 ? RED : DIM; g.fillText(b.shake > .12 ? 'YOUR HANDS ARE SHAKING. HOLD STILL.' : 'STEADY.', x0, 266);
    this.foot('BY HAND', 'USE  set the pin   ·   Q  leave it', `${b.hits} / ${b.need}`);
  }

  private tester(b: TesterBench): void {
    const g = this.clear(), signal = testerSignal(b), x0 = 40, span = W - 80;
    for (let i = 1; i <= 40; i++) {
      const x = x0 + (i - 1) / 39 * span; g.fillStyle = i % 5 === 0 ? DIM : '#3a3a41'; g.fillRect(x - 1, 250, 2, i % 5 === 0 ? 16 : 9);
      if (i % 5 === 0) { g.fillStyle = DIM; g.textAlign = 'center'; g.fillText(String(i), x, 282); }
    }
    g.textAlign = 'left';
    const px = x0 + (b.pair - 1) / 39 * span; g.fillStyle = ROSE; g.fillRect(px - 2, 236, 4, 34);
    // The line itself: hiss until the clips find a voice.
    g.strokeStyle = signal > .75 ? GREEN : DARK_GREEN; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= span; x += 4) {
      const noise = Math.sin(x * .9 + this.clock * 53) * Math.sin(x * .37 + this.clock * 31) * (1 - signal) * 46;
      const voice = Math.sin(x * .05 + this.clock * 9) * Math.sin(this.clock * 3.1) * signal * 52;
      const y = 130 + noise + voice; if (x === 0) g.moveTo(x0, y); else g.lineTo(x0 + x, y);
    }
    g.stroke();
    g.fillStyle = PAPER; g.font = '24px Impact, sans-serif'; g.fillText(`PAIR ${String(Math.round(b.pair)).padStart(2, '0')}`, x0, 36);
    g.font = '14px "Courier New", monospace'; g.fillStyle = signal > .75 ? GREEN : DIM;
    g.fillText(signal > .75 ? 'VOICES. HOLD USE TO CLIP ON.' : signal > .2 ? 'CROSSTALK. CLOSE.' : b.heard[0] ?? 'HISS.', x0 + 150, 36);
    g.fillStyle = '#2e2e34'; g.fillRect(x0, 304, span, 6); g.fillStyle = GREEN; g.fillRect(x0, 304, span * b.lock, 6);
    this.foot('LINE TESTER', 'A / D  sweep the pairs   ·   SHIFT  faster   ·   hold USE  clip on   ·   Q  leave it', `${Math.round(b.lock * 100)}%`);
  }

  private terminal(b: TerminalBench): void {
    const script = TERMINALS[b.script];
    const prompt = b.queue.length ? '' : b.mode === 'user' ? 'OPERATOR: ' : b.mode === 'pass' ? 'PASSWORD: ' : b.mode === 'shell' ? script.prompt : '> ';
    const typed = b.mode === 'pass' ? '*'.repeat(b.input.length) : b.input, cursor = Math.floor(this.clock * 2.5) % 2 ? '█' : ' ';
    setText(this.term, [...b.screen.slice(-17), b.queue.length ? '' : prompt + typed + cursor].join('\n'));
    if (this.notes.dataset.key !== b.script) {
      const head = document.createElement('b'); head.textContent = 'WHAT YOU KNOW';
      this.notes.dataset.key = b.script; this.notes.replaceChildren(head, document.createTextNode(script.notes.join('\n')));
    }
    this.foot(b.mode === 'shell' ? 'ON LINE' : 'OFF LINE', b.mode === 'idle' ? 'Type DIAL and the number, then ENTER   ·   ESC  hang up' : 'Type, then ENTER   ·   HELP lists commands   ·   ESC  hang up',
      b.tracing ? `TRACE ${Math.round(b.trace * 100)}%` : '');
  }

  private crawler(b: CrawlerBench): void {
    const g = this.clear();
    if (b.phase === 'rope') { this.rope(b, g); return; }
    const rows = b.map.length, cols = b.map[0].length, cell = Math.floor(Math.min((W - 220) / cols, (H - 30) / rows)), ox = 20, oy = (H - rows * cell) / 2;
    for (const key of b.seen) {
      const [x, y] = key.split(',').map(Number), kind = crawlerCell(b, x, y), px = ox + x * cell, py = oy + y * cell;
      if (kind === '#') { g.fillStyle = '#0f1a10'; g.fillRect(px, py, cell, cell); continue; }
      g.fillStyle = DARK_GREEN; g.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      if (kind === 'G') { g.strokeStyle = GREEN; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(px + i * cell / 4, py + 2); g.lineTo(px + i * cell / 4, py + cell - 2); g.stroke(); } }
      if (kind === 'B') { g.fillStyle = PAPER; g.fillRect(px + cell * .25, py + cell * .25, cell * .5, cell * .5); }
    }
    const cx = ox + b.x * cell + cell / 2, cy = oy + b.y * cell + cell / 2, a = (b.face - 1) * Math.PI / 2;
    g.fillStyle = GREEN; g.beginPath();
    g.moveTo(cx + Math.cos(a) * cell * .38, cy + Math.sin(a) * cell * .38);
    g.lineTo(cx + Math.cos(a + 2.5) * cell * .32, cy + Math.sin(a + 2.5) * cell * .32);
    g.lineTo(cx + Math.cos(a - 2.5) * cell * .32, cy + Math.sin(a - 2.5) * cell * .32); g.fill();
    const sx = W - 180;
    g.fillStyle = GREEN; g.fillText('CAM 1 · TETHER', sx, 30);
    g.fillStyle = DIM; g.fillText(`GRATES CUT  ${b.grates.length}`, sx, 62);
    g.fillText(b.note || 'DRIVING', sx, 88);
    if (b.cut > 0) { g.fillStyle = '#2e2e34'; g.fillRect(sx, 104, 150, 6); g.fillStyle = GREEN; g.fillRect(sx, 104, 150 * b.cut, 6); }
    this.water(g, sx, 140, b.water, 'WATER IN THE MAIN');
    this.foot('DRAIN CAMERA', 'W / S  drive   ·   A / D  turn   ·   hold USE at a grate  cut   ·   Q  let go', `${Math.round((1 - b.water) * 100)}% DRY`);
  }
  private water(g: CanvasRenderingContext2D, x: number, y: number, level: number, label: string): void {
    g.fillStyle = DIM; g.fillText(label, x, y);
    g.strokeStyle = DIM; g.lineWidth = 1; g.strokeRect(x, y + 16, 150, 130);
    g.fillStyle = level > .75 ? RED : '#3d5f8a'; g.fillRect(x + 1, y + 16 + 130 * (1 - level), 148, 130 * level);
  }
  private rope(b: CrawlerBench, g: CanvasRenderingContext2D): void {
    // The pipe in section: the outfall on the right, the box at the far end, a boy on a rope between them.
    const x0 = 40, x1 = W - 220, y = 150, far = x0 + 30, mouth = x1 - 10, at = mouth - (mouth - far) * b.depth;
    g.strokeStyle = DARK_GREEN; g.lineWidth = 2; g.strokeRect(x0, y - 40, x1 - x0, 80);
    g.fillStyle = '#3d5f8a'; g.fillRect(x0 + 1, y + 39 - 78 * b.water, x1 - x0 - 2, 78 * b.water);
    g.fillStyle = PAPER; g.fillRect(far - 14, y + 14, 22, 22);
    g.strokeStyle = PAPER; g.beginPath(); g.moveTo(mouth, y - 20); g.lineTo(at, y); g.stroke();
    g.fillStyle = b.water > .8 && b.haul < 1 ? RED : GREEN; g.beginPath(); g.arc(at, y, 9, 0, Math.PI * 2); g.fill();
    if (b.hasBox && b.haul > 0) { g.fillStyle = PAPER; g.fillRect(at - 22, y + 4, 12, 12); }
    g.fillStyle = GREEN; g.fillText('CAM 1 · STILL RUNNING', x0, 30);
    g.fillStyle = b.rope > ROPE.warn ? RED : DIM;
    g.fillText(b.haul > 0 ? 'HAULING' : b.rope > ROPE.got ? 'HE HAS THE BOX' : b.rope > ROPE.warn ? 'THE TIDE HAS TURNED' : b.rope > ROPE.reach ? 'HE IS AT THE BOX' : 'MILO IS IN THE PIPE', x0, 262);
    g.fillStyle = '#2e2e34'; g.fillRect(x0, 290, x1 - x0, 8); g.fillStyle = PAPER; g.fillRect(x0, 290, (x1 - x0) * b.haul, 8);
    this.water(g, W - 180, 60, b.water, 'WATER IN THE MAIN');
    this.foot('THE ROPE', 'hold USE  haul him out', b.grates.length >= 2 ? 'ROPE RUNS CLEAR' : 'ROPE WILL SNAG ON A GRATE');
  }

  private fire(b: FireBench): void {
    const g = this.clear(), x0 = 60, span = W - 120, covered = fireCovered(b);
    // The siren as a strip of time: lit while it covers the sound.
    for (let i = 0; i < 60; i++) {
      const t = b.clock + (i - 12) * .1, on = (t % b.period + b.period) % b.period < b.blast;
      g.fillStyle = on ? b.panic ? RED : ROSE : '#1e1e23'; g.fillRect(x0 + i * span / 60, 60, span / 60 - 1, 36);
    }
    g.fillStyle = PAPER; g.fillRect(x0 + 12 * span / 60 - 1, 50, 3, 56);
    g.fillStyle = covered ? PAPER : DIM; g.fillText(covered ? (b.panic ? 'THE SIREN IS UP. FIRE.' : 'BURST. FIRE.') : 'QUIET. WAIT.', x0, 126);
    const y = 190; g.fillStyle = '#1e1e23'; g.fillRect(x0, y - 16, span, 32);
    g.fillStyle = b.flash < 0 ? RED : DARK_GREEN; g.fillRect(x0 + .34 * span, y - 16, .32 * span, 32);
    const at = x0 + Math.max(0, Math.min(1, b.needle)) * span; g.fillStyle = b.flash > 0 ? GREEN : PAPER; g.fillRect(at - 2, y - 30, 4, 60);
    g.fillStyle = b.shake > .4 ? RED : DIM; g.fillText(b.shake > .15 ? (b.panic ? 'IT IS 1989 AGAIN. HANDS OFF EVERYTHING. BREATHE.' : 'HOLD STILL. LET IT SETTLE.') : 'STEADY.', x0, 240);
    for (let i = 0; i < b.total; i++) { g.fillStyle = i < b.fired ? GREEN : '#2e2e34'; g.fillRect(x0 + i * 34, 276, 26, 12); }
    this.foot('FIRING BOARD', 'USE  fire one, with the needle in the band and the noise up', `${b.fired} / ${b.total}${b.heard ? `  ·  ${b.heard} HEARD` : ''}`);
  }

  private gantry(b: GantryBench): void {
    const g = this.clear(), x0 = 60, y0 = 270, cw = 120, bh = 44;
    g.fillStyle = DIM; g.fillText(b.stallLabel, x0, 22);
    g.fillStyle = '#2e2e34'; g.fillRect(x0 + 230, 16, W - 350, 10); g.fillStyle = b.stall < .3 ? RED : ROSE; g.fillRect(x0 + 230, 16, (W - 350) * b.stall, 10);
    if (b.view === 'yard') {
      g.fillStyle = PAPER; g.font = '26px Impact, sans-serif'; g.fillText(b.yardLabel, x0, 120); g.font = '14px "Courier New", monospace';
      g.fillStyle = DIM; g.fillText(b.yardHint + '. The hoist stands still while you do.', x0, 160);
      g.fillStyle = '#2e2e34'; g.fillRect(x0, 190, 300, 8); g.fillStyle = GREEN; g.fillRect(x0, 190, 300 * Math.min(1, b.talk / 3), 8);
      this.foot('SECOND VIEW', `hold USE  ${b.yardHint.toLowerCase().replace('hold use to ', '')}   ·   Q  back to the hoist`, `${Math.round(b.stall * 100)}%`);
      return;
    }
    b.stacks.forEach((stack, i) => {
      const x = x0 + i * (cw + 24);
      g.fillStyle = DIM; g.fillRect(x, y0, cw, 3); g.fillText(i === 0 ? 'OUT' : `BAY ${i}`, x, y0 + 18);
      stack.forEach((box, k) => {
        const hot = box === 'C', twin = box === 'T';
        g.fillStyle = hot ? RED : twin ? '#5b2a36' : '#2e2e34'; g.fillRect(x + 6, y0 - (k + 1) * bh, cw - 12, bh - 4);
        g.fillStyle = PAPER; g.fillText(hot ? 'C · CASH' : twin ? 'T · TWIN' : box.toUpperCase(), x + 16, y0 - (k + 1) * bh + bh / 2 - 2);
      });
    });
    const hx = x0 + b.hook * (cw + 24) + cw / 2;
    g.strokeStyle = PAPER; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, 40); g.lineTo(hx, 74); g.stroke();
    g.fillStyle = PAPER; g.fillRect(hx - 30, 74, 60, 6);
    if (b.holding) { g.fillStyle = b.holding === 'C' ? RED : b.holding === 'T' ? '#5b2a36' : '#2e2e34'; g.fillRect(hx - cw / 2 + 6, 82, cw - 12, bh - 4); g.fillStyle = PAPER; g.fillText(b.holding.toUpperCase(), hx - 6, 82 + bh / 2 - 2); }
    g.fillStyle = DIM; g.fillText(b.goal, x0, 314);
    this.foot('KIAN · THE HOIST', 'A / D  travel   ·   USE  lift or set down   ·   Q  second view', `${b.moves} MOVES`);
  }
}

export type { SlackBench };
