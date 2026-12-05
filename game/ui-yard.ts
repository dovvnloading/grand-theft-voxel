import { sign } from './ui-art';
import { type Bindings, keyLabel } from './input';
import { vehicleSpec } from './vehicle-catalog';
import { WORLD } from './world';
import { YARD, WIDE_LINE, SHORT_LINE, YARD_RAILS } from './m11-yard';
import { canCallYardCrew, type YardRehearsal } from './core/m11-yard';
import type { Vec2, VehicleState } from './core/types';

export const yardControls = `<div id="yard-controls" class="yard-controls" hidden>
  <div class="yard-readouts"><span>${sign('field-barrier')}<span id="yard-signal"></span></span><span>${sign('yard-load')}<span id="yard-freight"></span></span></div>
  <div class="yard-actions">
    <button data-action="yard-switch" id="yard-switch">${sign('ride-seat')}<kbd id="yard-switch-key">E</kbd><span id="yard-other"></span></button>
    <button data-action="yard-call" id="yard-call">${sign('radio')}<kbd id="yard-call-key">Q</kbd>Call Kian</button>
    <button data-action="yard-crew" id="yard-crew">${sign('yard-horn')}<kbd id="yard-horn-key">H</kbd>Call dockers</button>
    <button data-action="yard-restart" id="yard-again">${sign('reset')}<kbd id="yard-retry-key">E</kbd>Run yard again</button>
    <button data-action="quit" id="yard-back">${sign('left')}Main menu</button>
  </div>
  <div id="yard-forks"><div class="yard-lift-scale"><span id="yard-height">FORKS 0 CM</span><meter id="yard-meter" min="0" max="1.42" value="0" aria-label="Fork height in metres"></meter></div>
    <div class="yard-lift-controls"><button data-drive="yard-raise" aria-label="Hold to raise forks">${sign('fork-up')} Raise</button><button data-drive="yard-lower" aria-label="Hold to lower forks">${sign('fork-down')} Lower</button><small id="yard-lift-keys"></small></div>
  </div></div>`;

export function updateYardControls(refs: Record<string, HTMLElement>, y: YardRehearsal, bindings: Bindings, pad: boolean) {
  const kian = y.lead === 'kian', finished = !!y.outcome;
  refs['objective-id'].textContent = 'M11 / RETALIATION RATE';
  refs['objective-count'].textContent = kian ? 'KIAN · FORKLIFT' : 'MARA · TRUCK';
  refs['yard-controls'].dataset.lead = y.lead;
  refs['yard-switch'].hidden = finished;
  refs['yard-other'].textContent = kian ? 'Take Mara’s truck' : 'Take Kian’s lift';
  refs['yard-switch-key'].textContent = pad ? 'Y' : keyLabel(bindings.interact);
  refs['yard-retry-key'].textContent = refs['yard-switch-key'].textContent;
  refs['yard-call-key'].textContent = pad ? 'B' : keyLabel(bindings.command);
  refs['yard-horn-key'].textContent = pad ? 'L3' : keyLabel(bindings.horn);
  refs['yard-call'].hidden = kian || y.clear && !y.pallet.attached || !!y.order || finished;
  refs['yard-crew'].hidden = !kian || !canCallYardCrew(y) || finished;
  refs['yard-again'].hidden = refs['yard-back'].hidden = !finished;
  refs['yard-forks'].hidden = !kian || finished;
  refs['yard-signal'].textContent = y.clear ? 'CUT OPEN' : y.order ? 'KIAN ON THE LIFT' : 'CUT BLOCKED';
  refs['yard-signal'].classList.toggle('clear', y.clear);
  const boarded = y.crew.filter(m => m.actor.vehicleId).length;
  refs['yard-freight'].textContent = y.calledCrew ? boarded + ' / ' + y.crew.length + ' IN VAN' :
    (y.pallet.attached ? 'ON FORKS' : 'FREIGHT') + ' · ' + y.pallet.condition + '%';
  refs['yard-height'].textContent = 'FORKS ' + Math.round(y.forkHeight * 100) + ' CM';
  (refs['yard-meter'] as HTMLMeterElement).value = y.forkHeight;
  refs['yard-lift-keys'].textContent = pad ? 'Hold B + RT / LT' :
    'Hold ' + keyLabel(bindings.command) + ' + ' + keyLabel(bindings.accelerate) + ' / ' + keyLabel(bindings.reverse);
}

const structures = WORLD.obstacles.filter(b => /^(crown-(yard-|cover-)|worker-shelter-)/.test(b.id));
const wideRoute = '#f08ba2', shortRoute = '#ebe9ee';
/** A fixed, north-up loading plan. World space is shared with the painted arrows and the colliders. */
export function drawYardMap(canvas: HTMLCanvasElement, y: YardRehearsal) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.fillStyle = '#252428'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / 76, canvas.height / 65);
  ctx.translate(canvas.width / 2, canvas.height / 2); ctx.scale(scale, scale); ctx.translate(-198, -40);
  ctx.strokeStyle = '#424145'; ctx.lineWidth = .14; ctx.beginPath();
  for (let x = 154; x <= 243; x += 5) { ctx.moveTo(x, 3); ctx.lineTo(x, 78); }
  for (let z = 5; z < 78; z += 5) { ctx.moveTo(152, z); ctx.lineTo(244, z); }
  ctx.stroke();
  for (const b of structures) {
    ctx.fillStyle = b.id === 'crown-cover-middle' ? '#868589' : b.height > 2.8 ? '#737276' : '#97969a';
    ctx.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth);
  }
  for (const rail of YARD_RAILS) {
    ctx.fillStyle = '#97969a'; ctx.fillRect(rail.x - rail.width / 2, rail.z - rail.depth / 2, rail.width, rail.depth);
  }
  const line = (points: readonly Vec2[], color: string, dash: number[]) => {
    ctx.beginPath(); ctx.lineWidth = .53; ctx.strokeStyle = color; ctx.setLineDash(dash);
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z));
    ctx.stroke(); ctx.setLineDash([]);
  };
  line(WIDE_LINE, wideRoute, []); line(SHORT_LINE, shortRoute, [1.1, .6]);
  ctx.strokeStyle = shortRoute; ctx.lineWidth = .35;
  for (const mark of [YARD.cradle, YARD.overflow]) ctx.strokeRect(mark.x - 1.3, mark.z - 1.9, 2.6, 3.8);
  ctx.fillStyle = '#efeef2'; ctx.fillRect(167.2, 28, .45, 6); ctx.fillRect(168, 28, .45, 6);
  const vehicle = (car: VehicleState, color: string, active: boolean) => {
    const { width, length } = vehicleSpec(car);
    ctx.save(); ctx.translate(car.x, car.z); ctx.rotate(car.heading);
    ctx.fillStyle = color; ctx.fillRect(-width / 2, -length / 2, width, length);
    if (active) {
      ctx.strokeStyle = '#efeef2'; ctx.lineWidth = .32; ctx.beginPath(); ctx.arc(0, 0, length / 2 + .8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#efeef2'; ctx.beginPath(); ctx.moveTo(0, -length / 2 - 1.8);
      ctx.lineTo(-.65, -length / 2 - .6); ctx.lineTo(.65, -length / 2 - .6); ctx.fill();
    }
    ctx.restore();
  };
  vehicle(y.van, '#97969a', false); vehicle(y.truck, wideRoute, y.lead === 'mara'); vehicle(y.lift, shortRoute, y.lead === 'kian');
  ctx.save(); ctx.translate(y.pallet.x, y.pallet.z); ctx.rotate(y.pallet.heading);
  ctx.fillStyle = y.pallet.attached ? '#dad9dd' : '#bcbbbf';
  ctx.fillRect(-YARD.pallet.width / 2, -YARD.pallet.length / 2, YARD.pallet.width, YARD.pallet.length);
  ctx.restore(); ctx.restore();
}
