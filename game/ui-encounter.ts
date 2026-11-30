import type { GameState } from './core/types';
import { keyLabel, type Bindings } from './input';

type Projection = (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean };

/** Presentation reads the same actors that move, fight and ride in the simulation. */
export function updateEncounter(refs: Record<string, HTMLElement>, state: GameState, bindings: Bindings, gamepad: boolean, project: Projection): void {
  const foot = !state.player.vehicleId;
  const playing = !refs.hud.inert && !refs.hud.hidden;
  const active = state.campaign.workerRecruited || state.campaign.stage === 'm03_reach_worker';
  const guards = state.peds.filter(ped => ped.role === 'guard' && ped.health > 0 && ped.mode !== 'retreat');
  const worker = state.peds.find(ped => ped.role === 'worker');
  const key = (action: keyof Bindings) => keyLabel(bindings[action]);
  const distance = worker ? Math.hypot(worker.x - state.player.x, worker.z - state.player.z) : 0;
  const danger = guards.some(guard => guard.mode === 'chase' || guard.mode === 'windup');
  const awareness = Math.max(0, ...guards.map(guard => guard.awareness));
  refs['encounter-panel'].hidden = !active || state.campaign.m03Complete;
  refs['security-status'].hidden = state.campaign.workerSafe;
  refs['security-state'].textContent = danger ? 'SPOTTED' : awareness > .05 ? 'SUSPICIOUS' : !guards.length ? 'PATH CLEAR' : state.foot.sneaking ? 'MOVING QUIETLY' : 'UNAWARE';
  refs['security-status'].classList.toggle('danger', danger);
  refs['security-awareness'].style.width = `${Math.min(100, awareness * 100)}%`;
  refs['security-hint'].textContent = danger ? 'Dodge a windup, then strike. Put cover between you and the guards.'
    : awareness > .05 ? 'Break their sightline. Stay still behind cover while suspicion falls.'
      : `Stay behind cover. Hold ${gamepad ? 'LT' : key('sneak')} to move quietly.`;
  refs['companion-card'].hidden = !worker || !state.campaign.workerRecruited;
  if (worker) {
    const names: Record<string, string> = { waiting: 'WAITING FOR YOU', following: 'FOLLOWING', riding: 'ABOARD', safe: 'SAFE AT MERCER', downed: 'DOWN — RETRYING' };
    refs['companion-health'].textContent = `${Math.ceil(worker.health)}%`;
    refs['companion-health'].classList.toggle('critical', worker.health < 35);
    refs['companion-state'].textContent = (names[worker.mode] ?? 'NEEDS A WAY OUT') + (worker.mode === 'riding' || worker.mode === 'safe' ? '' : ` · ${Math.round(distance)} M`);
    refs['companion-hint'].textContent = worker.mode === 'riding' ? 'Get him to Mercer. Stop before getting out.'
      : worker.mode === 'safe' ? 'Talk to Inez to finish the job.'
        : worker.mode === 'waiting' ? `${gamepad ? 'X' : key('command')} call him over · Stay within earshot.`
          : foot ? `${gamepad ? 'X' : key('command')} ask him to wait · He follows your route.` : 'Stop nearby and wait for him to reach the car.';
  }

  refs['vehicle-cluster'].classList.toggle('on-foot', foot);
  refs['foot-controls'].hidden = !foot;
  refs['touch-foot-actions'].hidden = !foot;
  refs['strike-key'].textContent = gamepad ? 'RT' : `${key('attack')} / CLICK`;
  refs['dodge-key'].textContent = gamepad ? 'B' : key('handbrake');
  refs['strike-ready'].style.opacity = state.foot.attackCooldown > 0 ? '.2' : '1';
  refs['dodge-ready'].style.opacity = state.foot.dodgeCooldown > 0 ? '.2' : '1';
  refs['foot-help'].textContent = gamepad ? 'RS aim · LT sneak · A sprint' : `Mouse aim · ${key('sneak')} sneak · ${key('sprint')} sprint`;
  refs['aim-reticle'].hidden = !playing || !foot || state.recoveryTimer > 0;
  if (foot) {
    const aim = project(state.player.x + state.foot.aimX * 2.8, state.player.z + state.foot.aimZ * 2.8, .25);
    refs['aim-reticle'].hidden ||= !aim.visible;
    refs['aim-reticle'].classList.toggle('striking', state.foot.attackTimer > 0);
    refs['aim-reticle'].style.transform = `translate(${aim.x}px, ${aim.y}px) translate(-50%, -50%)`;
  }
}
