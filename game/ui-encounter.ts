import type { GameState } from './core/types';
import { keyLabel, type Bindings } from './input';
import { WEAPON_ORDER, weaponDefinition } from './weapon-catalog';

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
  const combat = state.combat, weapon = weaponDefinition(combat.equipped);
  const ammo = weapon ? combat.ammo[weapon.id] : undefined;
  refs['weapon-name'].textContent = weapon?.shortName ?? 'UNARMED';
  refs['weapon-ammo'].textContent = ammo ? `${ammo.magazine.toString().padStart(2, '0')} / ${ammo.reserve}` : '—';
  refs['weapon-ammo'].classList.toggle('empty', !!ammo && ammo.magazine === 0);
  refs['weapon-status'].textContent = combat.reloadTimer > 0 ? `RELOADING · ${combat.reloadTimer.toFixed(1)} S`
    : ammo && ammo.magazine === 0 && ammo.reserve === 0 ? 'OUT OF AMMO · RESTOCK AT YARD'
      : `${gamepad ? 'D-PAD →' : key('weaponCycle')} SWITCH${weapon ? ` · ${gamepad ? 'D-PAD ↓' : key('reload')} RELOAD` : ' · CLOSE QUARTERS'}`;
  refs['reload-progress'].style.width = weapon && combat.reloadTimer > 0 ? `${(1 - combat.reloadTimer / weapon.reloadTime) * 100}%` : '0%';
  refs['weapon-slots'].querySelectorAll<HTMLButtonElement>('button').forEach((button, index) => {
    const selected = WEAPON_ORDER[index] === combat.equipped;
    button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected));
  });
  refs['attack-label'].textContent = weapon ? 'FIRE' : 'STRIKE';
  refs['touch-attack'].textContent = weapon ? 'FIRE' : 'STRIKE';
  refs['dodge-key'].textContent = gamepad ? 'B' : key('handbrake');
  refs['strike-ready'].style.opacity = (weapon ? combat.cooldown > 0 || combat.reloadTimer > 0 || ammo?.magazine === 0 : state.foot.attackCooldown > 0) ? '.2' : '1';
  refs['dodge-ready'].style.opacity = state.foot.dodgeCooldown > 0 ? '.2' : '1';
  refs['foot-help'].textContent = gamepad ? 'RS aim · LT sneak · A sprint' : `Mouse aim · ${key('sneak')} sneak · ${key('sprint')} sprint`;
  refs['aim-reticle'].hidden = !playing || !foot || state.recoveryTimer > 0;
  if (foot) {
    const reach = weapon ? Math.min(18, weapon.range * .4) : 2.8;
    const aim = project(state.player.x + state.foot.aimX * reach, state.player.z + state.foot.aimZ * reach, .25);
    refs['aim-reticle'].hidden ||= !aim.visible;
    refs['aim-reticle'].classList.toggle('striking', state.foot.attackTimer > 0 || combat.muzzleTimer > 0);
    refs['aim-reticle'].classList.toggle('armed', !!weapon);
    refs['aim-reticle'].classList.toggle('hit-confirmed', combat.hitMarker > 0);
    refs['aim-reticle'].style.transform = `translate(${aim.x}px, ${aim.y}px) translate(-50%, -50%)`;
  }
}
