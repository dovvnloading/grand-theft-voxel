import { paintSign, sign } from './ui-art';
import type { GameState } from './core/types';
import type { Bindings } from './input';
import { keyLabel } from './input';
import { industrialAvailable, industrialOperating, industrialView } from './core/industrial';
import { INDUSTRIAL_MISSIONS, industrialMission } from './industrial-content';
import { INDUSTRIAL_CRANE, INDUSTRIAL_SITES } from './industrial-world';
import { activeProtagonist } from './protagonists';
import './industrial.css';

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const setText = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };

/** Presentation of the live work order. Only the core settles work and money. */
export class IndustrialUI {
  private readonly hud: HTMLElement;
  private readonly ticket = document.createElement('aside');
  private readonly board = document.createElement('section');
  private readonly record = document.createElement('section');
  private readonly refs: Record<string, HTMLElement> = {};
  private readonly touch = window.matchMedia('(pointer: coarse)');
  private recordKey = '';

  constructor(root: HTMLElement) {
    this.hud = root.querySelector<HTMLElement>('#hud')!;
    this.ticket.className = 'industrial-ticket'; this.ticket.hidden = true;
    this.ticket.setAttribute('aria-labelledby', 'industrial-ticket-title');
    this.ticket.innerHTML = `<div class="industrial-ticket-head"><span>${sign('hoist')} BRINE / WORK ORDER</span><span id="industrial-ticket-number"></span></div>
      <h2 id="industrial-ticket-title"></h2><p id="industrial-ticket-stage" class="industrial-stage"></p><p id="industrial-ticket-detail"></p>
      <div id="industrial-crane-instruments" hidden><canvas id="industrial-crane-plan" width="520" height="256" role="img" aria-label="Gantry plan: hook, load and receiving bay"></canvas>
        <dl class="industrial-instruments"><div><dt>${sign('hoist')} HOOK</dt><dd id="industrial-height"></dd></div><div><dt>${sign('yard-load')} LOAD</dt><dd id="industrial-integrity"></dd></div><div><dt>${sign('gauge')} SWING</dt><dd id="industrial-sway"></dd></div></dl>
        <p id="industrial-crane-state" class="industrial-machine-state" role="status"></p><p id="industrial-controls" class="industrial-controls"></p></div>
      <div class="industrial-progress" role="progressbar" aria-label="Industrial assignment progress" aria-valuemin="0" aria-valuemax="100" id="industrial-progress"><i id="industrial-progress-fill"></i></div><p id="industrial-pressure" class="industrial-pressure"></p>`;
    this.hud.append(this.ticket);
    this.board.className = 'industrial-board'; this.board.setAttribute('aria-labelledby', 'industrial-board-heading');
    this.board.innerHTML = `<div class="industrial-board-heading"><h3 id="industrial-board-heading">${sign('work-ticket')} Industrial work · Deadweight</h3><span id="industrial-board-total"></span></div>
      <p>Brine needs an operator. Freight Exchange needs a signature. Start with an honest shift.</p><p id="industrial-board-current" class="industrial-board-current"></p>
      <div class="industrial-board-actions"><button type="button" data-action="industrial-next" id="industrial-next">${sign('itinerary')} Route to the next shift</button><button type="button" data-action="industrial-clear" id="industrial-clear" hidden>${sign('close')} Clear route</button><button type="button" data-action="industrial-leave" id="industrial-leave" hidden>${sign('incident-exit')} Leave assignment</button></div>
      <p id="industrial-board-note" class="industrial-board-note"></p><details><summary>${sign('shift-clock')} Available shifts &amp; work record</summary><ol id="industrial-board-list"></ol></details>`;
    root.querySelector('.shift-links')?.after(this.board);
    this.record.className = 'industrial-record'; this.record.setAttribute('aria-labelledby', 'industrial-record-heading');
    this.record.innerHTML = `<h3 id="industrial-record-heading">${sign('work-ticket')} Deadweight · Industrial work</h3><p id="industrial-record-summary"></p><ol id="industrial-record-list"></ol>`;
    root.querySelector('#night-record-section')?.after(this.record);
    for (const parent of [this.ticket, this.board, this.record]) parent.querySelectorAll<HTMLElement>('[id]').forEach(node => this.refs[node.id] = node);
  }

  update(state: GameState, screen: string, bindings: Bindings, gamepad = false, available = true): void {
    const view = industrialView(state), run = state.industrial.active;
    const visible = !!run && !!view && screen === 'game' && available && !state.recoveryTimer;
    const operating = visible && industrialOperating(state);
    this.ticket.hidden = !visible; this.hud.classList.toggle('has-industrial-view', visible);
    this.hud.classList.toggle('industrial-operating', operating);
    if (visible && view && run) {
      const definition = industrialMission(run.id);
      setText(this.refs['industrial-ticket-title'], view.title);
      setText(this.refs['industrial-ticket-number'], `${String(run.stage + 1).padStart(2, '0')} / ${String(definition?.stages.length ?? 1).padStart(2, '0')}`);
      setText(this.refs['industrial-ticket-stage'], view.stage); setText(this.refs['industrial-ticket-detail'], view.detail);
      const percent = Math.max(0, Math.min(100, Math.round(view.progress * 100)));
      this.refs['industrial-progress'].setAttribute('aria-valuenow', String(percent)); this.refs['industrial-progress-fill'].style.width = `${percent}%`;
      setText(this.refs['industrial-pressure'], operating && view.crane
        ? `LOAD ${view.crane.loadIndex + 1}/${view.crane.totalLoads} · ${view.crane.cargo.label}`
        : view.pressure ?? `WORK ORDER · ${money(definition?.payout ?? 0)} BASE PAY`);
      this.refs['industrial-crane-instruments'].hidden = !operating;
      if (operating && view.crane) {
        const c = view.crane, sway = Math.hypot(c.swayX, c.swayZ);
        setText(this.refs['industrial-height'], `${c.height.toFixed(1)} m`); setText(this.refs['industrial-integrity'], `${Math.round(c.cargo.condition)}%`); setText(this.refs['industrial-sway'], `${sway.toFixed(1)} m`);
        this.ticket.dataset.warning = String(c.cargo.condition < 60 || sway > 1.4);
        setText(this.refs['industrial-crane-state'], c.cargo.attached ? 'LOAD ATTACHED · LOWER BEFORE RELEASE' : 'HOOK FREE · ALIGN ABOVE THE LOAD');
        const use = gamepad ? 'Y' : this.touch.matches ? 'USE' : keyLabel(bindings.interact), command = gamepad ? 'X' : this.touch.matches ? 'SIGNAL' : keyLabel(bindings.command);
        const move = gamepad ? 'Left stick' : this.touch.matches ? 'Direction controls' : `${keyLabel(bindings.accelerate)} / ${keyLabel(bindings.reverse)} / ${keyLabel(bindings.left)} / ${keyLabel(bindings.right)}`;
        const exit = gamepad ? 'B' : this.touch.matches ? 'DODGE' : keyLabel(bindings.handbrake);
        setText(this.refs['industrial-controls'], `${move} travel · Hold ${command} + forward/back to hoist/lower · ${use} attach/release · ${exit} leave console`);
        this.drawCrane(state);
      } else this.ticket.dataset.warning = 'false';
    }
    if (screen === 'pause' || screen === 'campaign') this.updateBoard(state);
  }

  private updateBoard(state: GameState): void {
    const progress = state.industrial, active = progress.active, story = INDUSTRIAL_MISSIONS.filter(mission => !mission.repeatable);
    const finished = story.filter(mission => progress.completed[mission.id]);
    const canRoute = industrialAvailable(state);
    setText(this.refs['industrial-board-total'], `${finished.length}/${story.length} · ${money(progress.totalEarned)}`);
    const selected = industrialMission(active?.id ?? progress.tracked ?? '');
    setText(this.refs['industrial-board-current'], active && selected ? `${selected.title} · ${selected.stages[active.stage]?.title ?? 'Assignment active'}` : selected ? `ROUTE SET · ${selected.title}` : 'Find the dispatch board at Brine Ship Repair in eastern Breakwater.');
    (this.refs['industrial-next'] as HTMLButtonElement).disabled = !canRoute; this.refs['industrial-next'].hidden = !!active;
    this.refs['industrial-clear'].hidden = !!active || !progress.tracked; this.refs['industrial-leave'].hidden = !active;
    setText(this.refs['industrial-board-note'], active ? 'Leaving ends this assignment without a payout. Completed jobs and choices stay recorded. Restore checkpoint retries the current stage.' : activeProtagonist(state) !== 'mara' ? 'Switch to Mara between activities to take industrial work.' : !canRoute ? 'Finish the current activity and step outside to set a work route.' : 'Accept work on foot at the site. The first shift teaches the crane. Every scene has subtitles.');
    const key = JSON.stringify([progress.completed, progress.tracked, active?.id, active?.stage, canRoute]); if (key === this.recordKey) return; this.recordKey = key;
    const jobs = INDUSTRIAL_MISSIONS.filter(mission => progress.completed[mission.id] || mission.requires?.every(id => !!progress.completed[id]) !== false);
    const createEntry = (mission: typeof INDUSTRIAL_MISSIONS[number], routing: boolean) => {
      const item = document.createElement('li'), title = document.createElement('strong'), meta = document.createElement('span'), description = document.createElement('p');
      const result = progress.completed[mission.id], site = INDUSTRIAL_SITES[mission.siteId as keyof typeof INDUSTRIAL_SITES]; title.textContent = mission.title;
      meta.textContent = result ? `${mission.repeatable ? `${result.runs} shifts · ` : 'COMPLETE · '}${money(result.lastPayout)} last pay · ${Math.round(result.bestCondition)}% best condition` : `${site?.name ?? 'Industrial work'} · ${money(mission.payout)} base${mission.repeatable ? ' · repeatable' : ''}`;
      description.textContent = result ? result.outcome : mission.summary; item.append(title, meta, description);
      if (routing && (!result || mission.repeatable)) { const button = document.createElement('button'); button.type = 'button'; button.dataset.action = 'industrial-track'; button.dataset.value = mission.id; button.innerHTML = sign('itinerary'); button.append(progress.tracked === mission.id ? 'Route selected' : 'Set work route'); button.disabled = !canRoute; button.setAttribute('aria-pressed', String(progress.tracked === mission.id)); item.append(button); }
      return item;
    };
    this.refs['industrial-board-list'].replaceChildren(...jobs.map(mission => createEntry(mission, true)));
    const completed = INDUSTRIAL_MISSIONS.filter(mission => progress.completed[mission.id]); this.record.hidden = !completed.length && !active;
    setText(this.refs['industrial-record-summary'], `${finished.length} of ${story.length} story assignments completed · ${money(progress.totalEarned)} earned. Crane and service shifts remain available after qualification.`);
    this.refs['industrial-record-list'].replaceChildren(...completed.map(mission => createEntry(mission, false)));
  }

  private drawCrane(state: GameState): void {
    const run = state.industrial.active, crane = run?.crane, stage = run && industrialMission(run.id)?.stages[run.stage]; if (!crane || stage?.action !== 'crane') return;
    const load = stage.loads[crane.loadIndex]; if (!load) return;
    const canvas = this.refs['industrial-crane-plan'] as HTMLCanvasElement, ctx = canvas.getContext('2d'); if (!ctx) return;
    const b = INDUSTRIAL_CRANE.bounds, left = 26, top = 24, width = 468, height = 200;
    const x = (value: number) => left + (value - b.minX) / (b.maxX - b.minX) * width, z = (value: number) => top + (value - b.minZ) / (b.maxZ - b.minZ) * height;
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#1a191d'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#515054'; ctx.lineWidth = 2; ctx.strokeRect(left, top, width, height);
    ctx.strokeStyle = '#868589'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(left, z(crane.z)); ctx.lineTo(left + width, z(crane.z)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#cccbcf2c'; ctx.strokeStyle = '#cccbcf'; ctx.lineWidth = 2;
    const bayWidth = (load.width ?? 2.2) * width / (b.maxX - b.minX) + 24, bayHeight = (load.depth ?? 2.2) * height / (b.maxZ - b.minZ) + 18;
    ctx.fillRect(x(load.to.x) - bayWidth / 2, z(load.to.z) - bayHeight / 2, bayWidth, bayHeight); ctx.strokeRect(x(load.to.x) - bayWidth / 2, z(load.to.z) - bayHeight / 2, bayWidth, bayHeight);
    ctx.fillStyle = crane.cargo.attached ? '#f08ba2' : '#97969a'; ctx.fillRect(x(crane.cargo.x) - 13, z(crane.cargo.z) - 10, 26, 20);
    ctx.strokeStyle = '#e5e4e8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x(crane.x) - 9, z(crane.z)); ctx.lineTo(x(crane.x) + 9, z(crane.z)); ctx.moveTo(x(crane.x), z(crane.z) - 9); ctx.lineTo(x(crane.x), z(crane.z) + 9); ctx.stroke();
    ctx.font = 'bold 16px monospace'; ctx.fillStyle = '#dad9dd'; ctx.fillText('N', 8, 18); paintSign(ctx, 'continue-straight', 29, 13, 15, '#f2f1f3', null); ctx.fillText('BAY', Math.min(450, x(load.to.x) + 17), Math.max(18, z(load.to.z) - bayHeight / 2 - 5));
  }

  dispose(): void { this.hud.classList.remove('has-industrial-view', 'industrial-operating'); this.ticket.remove(); this.board.remove(); this.record.remove(); }
}
