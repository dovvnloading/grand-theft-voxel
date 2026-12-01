import type { GameState } from './core/types';
import { keyLabel, type Bindings } from './input';
import { WEAPONS, WEAPON_AMMO, weaponColor } from './arsenal';
import { weaponImage } from './ui-armory';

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
  const arsenal = state.arsenal, id = arsenal.equipped;
  const weapon = id === 'unarmed' ? undefined : WEAPONS[id];
  const usable = foot || !!weapon?.oneHanded;
  const hud = refs['loadout-hud'], image = refs['loadout-image'] as HTMLImageElement;
  if (hud.dataset.weapon !== id) {
    hud.dataset.weapon = id;
    hud.style.setProperty('--weapon-tint', id === 'unarmed' ? '#c1b89a' : weaponColor(id));
    refs['aim-reticle'].style.setProperty('--weapon-tint', hud.style.getPropertyValue('--weapon-tint'));
    refs['loadout-name'].textContent = weapon?.name ?? 'Holstered';
    refs['attack-label'].textContent = weapon ? 'FIRE' : 'STRIKE';
    image.hidden = !weapon;
    if (id !== 'unarmed') image.src = weaponImage(id);
  }
  refs['locker-key'].textContent = gamepad ? 'D↑' : key('locker');
  const loaded = id === 'unarmed' ? 0 : arsenal.loaded[id];
  const reserve = id === 'unarmed' ? 0 : arsenal.reserve[WEAPON_AMMO[id]];
  const count = !weapon ? '—' : !usable ? 'ON FOOT' : arsenal.reloadLeft > 0 ? 'RELOAD' : String(loaded).padStart(2, '0') + ' / ' + String(reserve).padStart(2, '0');
  if (refs['loadout-count'].textContent !== count) refs['loadout-count'].textContent = count;
  refs['loadout-count'].classList.toggle('status', !usable || arsenal.reloadLeft > 0);
  hud.classList.toggle('out-of-ammo', !!weapon && !loaded && !reserve);
  const progress = weapon && usable ? arsenal.reloadLeft > 0 ? 1 - arsenal.reloadLeft / weapon.refill : loaded / weapon.capacity : 0;
  refs['loadout-progress'].style.transform = `scaleX(${progress})`;
  refs['strike-key'].textContent = gamepad ? 'RT' : `${key('attack')} / CLICK`;
  refs['dodge-key'].textContent = gamepad ? 'B' : key('handbrake');
  refs['strike-ready'].style.opacity = (weapon ? arsenal.cooldown || arsenal.reloadLeft : state.foot.attackCooldown) > 0 ? '.2' : '1';
  refs['dodge-ready'].style.opacity = state.foot.dodgeCooldown > 0 ? '.2' : '1';
  refs['foot-help'].textContent = weapon ? gamepad ? 'RS aim · D↓ reload' : 'Mouse aim · R reload' : gamepad ? 'RS aim · LT sneak · A sprint' : `Mouse aim · ${key('sneak')} sneak · ${key('sprint')} sprint`;
  refs['aim-reticle'].hidden = !playing || !usable || (!foot && !arsenal.aiming) || state.recoveryTimer > 0;
  refs['aim-reticle'].classList.toggle('armed', !!weapon);
  if (usable) {
    const aim = project(state.player.x + state.foot.aimX * arsenal.aimDistance, state.player.z + state.foot.aimZ * arsenal.aimDistance, .12);
    refs['aim-reticle'].hidden ||= !aim.visible;
    refs['aim-reticle'].classList.toggle('striking', weapon ? arsenal.kick > .5 : state.foot.attackTimer > 0);
    refs['aim-reticle'].style.transform = `translate(${aim.x}px, ${aim.y}px) translate(-50%, -50%)`;
  }
}
