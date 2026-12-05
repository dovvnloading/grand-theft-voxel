import { setSign, sign } from './ui-art';
import type { GameState } from './core/types';
import { streetMark } from './core/samaritan';
import { keyLabel, type Bindings, type PointerPosition } from './input';
import { WEAPONS, WEAPON_AMMO } from './arsenal';
import { weaponImage } from './ui-armory';
import { WEAPON_ORDER, WEAPON_CATEGORIES, weaponDefinition, weaponActionLabel, weaponsInCategory, type WeaponId, type WeaponCategory, type WeaponDefinition } from './weapon-catalog';
import type { MenuDirection } from './input';
import { combatOwns } from './core/combat';
import { arsenalReloadStage, catalogReloadStage } from './weapon-feedback';
import { updateWeaponFeedback } from './ui-weapon-feedback';

type Projection = (x: number, z: number, y?: number) => { x: number; y: number; visible: boolean };

/** Presentation reads the same actors that move, fight and ride in the simulation. */
export function updateEncounter(refs: Record<string, HTMLElement>, state: GameState, bindings: Bindings, gamepad: boolean, project: Projection, mousePointer?: PointerPosition | null): void {
  const foot = !state.player.vehicleId && !state.rail?.ride;
  const playing = !state.rail?.ride && !state.lottery.vacation.trip && !refs.hud.inert && !refs.hud.hidden && refs['arsenal-menu'].hidden;
  const marker = refs['neighbor-mark'], marked = playing && !state.safehouse.inside && streetMark(state);
  const markerAt = marked && Math.hypot(marked.at.x-state.player.x,marked.at.z-state.player.z)<28
    ? project(marked.at.x,marked.at.z,2) : undefined;
  marker.hidden = !markerAt?.visible;
  if (marked && markerAt?.visible) {
    const label = refs['neighbor-mark-label'];
    if (label.textContent !== marked.text) label.textContent = marked.text;
    marker.style.transform = 'translate(' + markerAt.x + 'px,' + (markerAt.y-12) + 'px) translate(-50%,-100%)';
  }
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
  if (foot) {
    const partner = state.partner;
    const canOrder = partner?.phase === 'together' && partner.status !== 'downed' && partner.status !== 'reviving'
      && !state.trafficLaw?.stop && !state.noScript?.active && !state.holdups.active;
    const action = canOrder ? (partner.order === 'follow' ? 'Wait' : 'Follow') : 'Follow / wait';
    const label = refs['touch-partner-label'];
    if (label.textContent !== action) {
      label.textContent = action;
      refs['touch-partner-order'].setAttribute('aria-label', action === 'Follow / wait'
        ? 'Ask your partner to follow or wait' : `Ask your partner to ${action.toLowerCase()}`);
      setSign(refs['touch-partner-sign'], !canOrder ? 'ride-crew' : partner.order === 'follow' ? 'ride-hold' : 'ride-follow');
    }
  }
  // Street-supply weapon card (the locker's eight) and the catalog panel (45 items) share the on-foot HUD.
  // Only one is ever drawn; the drawn one owns the trigger label, readiness and reticle.
  const arsenal = state.arsenal, streetId = arsenal.equipped;
  const street = streetId === 'unarmed' ? undefined : WEAPONS[streetId];
  const streetUsable = foot || !!street?.oneHanded;
  const hud = refs['loadout-hud'], image = refs['loadout-image'] as HTMLImageElement;
  if (hud.dataset.weapon !== streetId) {
    hud.dataset.weapon = streetId;
    refs['loadout-name'].textContent = street?.name ?? 'Street locker';
    image.hidden = !street;
    if (streetId !== 'unarmed') image.src = weaponImage(streetId);
  }
  refs['locker-key'].textContent = gamepad ? 'R3' : key('locker');
  const loaded = streetId === 'unarmed' ? 0 : arsenal.loaded[streetId];
  const reserve = streetId === 'unarmed' ? 0 : arsenal.reserve[WEAPON_AMMO[streetId]];
  const count = !street ? '—' : !streetUsable ? 'ON FOOT' : arsenal.reloadLeft > 0 ? 'RELOAD' : String(loaded).padStart(2, '0') + ' / ' + String(reserve).padStart(2, '0');
  if (refs['loadout-count'].textContent !== count) refs['loadout-count'].textContent = count;
  refs['loadout-count'].classList.toggle('status', !streetUsable || arsenal.reloadLeft > 0);
  hud.classList.toggle('out-of-ammo', !!street && !loaded && !reserve);
  const progress = street && streetUsable ? arsenal.reloadLeft > 0 ? 1 - arsenal.reloadLeft / street.refill : loaded / street.capacity : 0;
  refs['loadout-progress'].style.transform = `scaleX(${progress})`;
  refs['strike-key'].textContent = gamepad ? 'RT' : `${key('attack')} / CLICK`;
  const combat = state.combat, weapon = weaponDefinition(combat.equipped);
  const ammo = weapon && weapon.mode !== 'melee' ? combat.ammo[weapon.id] : undefined;
  refs['weapon-name'].textContent = street ? 'STREET WEAPON DRAWN' : weapon?.shortName ?? 'UNARMED';
  refs['weapon-ammo'].textContent = street ? '—' : ammo ? `${ammo.magazine.toString().padStart(2, '0')} / ${ammo.reserve}` : weapon ? '∞' : '—';
  refs['armor-value'].textContent = String(Math.ceil(combat.armor));
  refs['armor-progress'].style.width = `${combat.armor}%`;
  refs['arsenal-key'].textContent = gamepad ? 'D-PAD ↑' : Object.values(bindings).includes('KeyB') ? 'OPEN' : 'B';
  refs['weapon-ammo'].classList.toggle('empty', !street && !!ammo && ammo.magazine === 0);
  refs['weapon-ammo'].classList.toggle('low', !street && !!ammo && !!weapon && ammo.magazine > 0 && ammo.magazine <= Math.max(1, Math.ceil(weapon.magazineSize * .2)));
  const reloadTime = street ? arsenal.reloadLeft : combat.reloadTimer;
  const reloadProgress = street ? 1 - arsenal.reloadLeft / street.refill : weapon ? 1 - combat.reloadTimer / weapon.reloadTime : 0;
  refs['weapon-name'].closest('.weapon-panel')?.classList.toggle('is-reloading', reloadTime > 0);
  refs['weapon-status'].textContent = reloadTime > 0 ? `${street ? arsenalReloadStage(streetId, reloadProgress) : catalogReloadStage(combat.equipped, reloadProgress)} · ${reloadTime.toFixed(1)} S`
    : street ? `${gamepad ? 'D-PAD →' : key('weaponCycle')} SWITCH TO CATALOG · ${gamepad ? 'D-PAD ←' : '0'} HOLSTERS`
      : ammo && ammo.magazine === 0 && ammo.reserve === 0 ? `${weapon?.mode === 'utility' ? 'OUT OF SUPPLIES' : 'OUT OF AMMO'} · VISIT A WEAPON STORE`
        : `${gamepad ? 'D-PAD →' : key('weaponCycle')} NEXT${ammo ? ` · ${gamepad ? 'D-PAD ↓' : key('reload')} RELOAD` : ' · CLOSE QUARTERS'}`;
  refs['reload-progress'].style.width = reloadTime > 0 ? `${Math.max(0, Math.min(1, reloadProgress)) * 100}%` : '0%';
  refs['weapon-slots'].querySelectorAll<HTMLButtonElement>('button').forEach((button, index) => {
    const slot = WEAPON_ORDER[index];
    button.disabled = !combatOwns(state.combat, slot) || slot !== 'unarmed' && state.safehouse.stowed.includes(slot);
    const selected = !street && slot === combat.equipped;
    button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected));
  });
  const actionLabel = street ? 'FIRE' : weaponActionLabel(weapon);
  refs['attack-label'].textContent = actionLabel;
  refs['touch-attack-label'].textContent = actionLabel;
  const touchActionSign = street ? 'aim' : weapon?.mode === 'utility' ? 'utility' : weapon?.mode === 'throwable' ? 'throwable'
    : weapon?.mode === 'melee' || !weapon ? 'field-strike' : 'aim';
  setSign(refs['touch-attack-sign'], touchActionSign);
  refs['dodge-key'].textContent = gamepad ? 'B' : key('handbrake');
  const busy = street ? arsenal.cooldown > 0 || arsenal.reloadLeft > 0
    : weapon ? combat.cooldown > 0 || combat.reloadTimer > 0 || ammo?.magazine === 0 : state.foot.attackCooldown > 0;
  refs['strike-ready'].style.opacity = busy ? '.2' : '1';
  refs['dodge-ready'].style.opacity = state.foot.dodgeCooldown > 0 ? '.2' : '1';
  const canCover = !!street || !!weapon && !['melee', 'utility'].includes(weapon.mode);
  refs['foot-help'].textContent = canCover ? gamepad ? 'LT cover · RS peek · D↓ reload' : `Hold ${key('sneak')} for cover · RMB peek · ${key('reload')} reload`
    : gamepad ? 'LT sneak · A sprint · Draw a firearm for cover' : `Hold ${key('sneak')} to sneak · Draw a firearm for cover`;
  if (streetId === 'roman-candle' || !street && combat.equipped === 'rocket-launcher')
    refs['foot-help'].textContent = gamepad ? 'Hold RS on a running vehicle · RT fires' : 'Hold RMB on a running vehicle · Click fires';
  updateWeaponFeedback(refs, state, playing, gamepad, project);
  const reticle = refs['aim-reticle'];
  const canAim = foot || (!!street?.oneHanded && (!!mousePointer || arsenal.aiming));
  reticle.hidden = !playing || state.recoveryTimer > 0 || !canAim;
  refs.viewport.classList.toggle('cursor-aiming', !reticle.hidden && !!mousePointer);
  if (reticle.hidden) return;
  const reach = street ? arsenal.aimDistance : weapon ? Math.max(1.4, Math.min(18, weapon.range * .4)) : 2.8;
  const aim = mousePointer ? { ...mousePointer, visible: true }
    : project(state.player.x + state.foot.aimX * reach, state.player.z + state.foot.aimZ * reach, street ? .12 : .25);
  reticle.hidden = !aim.visible;
  reticle.classList.toggle('armed', !!street || !!weapon);
  reticle.classList.toggle('striking', street ? arsenal.kick > .5 : state.foot.attackTimer > 0 || combat.muzzleTimer > 0 || combat.actionTimer > 0);
  reticle.classList.toggle('hit-confirmed', street ? arsenal.hitMarker > 0 : combat.hitMarker > 0);
  reticle.style.transform = `translate(${aim.x}px, ${aim.y}px) translate(-50%, -50%)`;
}

/** Short, visible mechanics matter on touch, where selecting a row equips immediately. */
function equipmentSummary(weapon: WeaponDefinition | undefined): string {
  if (!weapon) return 'Close strike · no ammunition';
  if (weapon.mode === 'utility') {
    if (weapon.effect === 'heal') return `Restore up to ${weapon.damage} health`;
    if (weapon.effect === 'armor') return `Restore up to ${weapon.damage} armor`;
    if (weapon.effect === 'repair') return `Stopped car · +${weapon.damage} condition`;
    return 'Clear flames · hold to spray';
  }
  if (weapon.mode === 'melee') {
    const strike = weapon.effect === 'stun' ? 'Stunning strike' : weapon.interval < .4 ? 'Quick strike' : weapon.damage >= 50 ? 'Heavy swing' : (weapon.meleeArc ?? 0) >= .75 ? 'Wide swing' : 'Close strike';
    return `${strike} · ${weapon.range} m reach`;
  }
  if (weapon.mode === 'throwable') {
    if (weapon.effect === 'burn') return `Fire on impact · ${weapon.effectDuration} s`;
    if (weapon.effect === 'smoke') return `Smoke cover · ${weapon.effectDuration} s`;
    if (weapon.effect === 'stun') return `Area stun · ${weapon.fuse ? `${weapon.fuse} s fuse` : 'on impact'}`;
    return weapon.fuse ? `Timed blast · ${weapon.fuse} s fuse` : `Impact blast · ${weapon.blastRadius} m radius`;
  }
  if (weapon.effect === 'stun') return `Stun ${weapon.effectDuration} s · ${weapon.range} m reach`;
  if (weapon.mode === 'projectile') return `Heat-seeking lock · ${weapon.blastRadius} m blast`;
  if (weapon.mode === 'beam') return `Flame stream · ${weapon.range} m reach`;
  if (weapon.burstCount) return `${weapon.burstCount}-round burst · ${weapon.range} m reach`;
  if (weapon.pellets > 1) return `${weapon.automatic ? 'Automatic spread' : 'Spread shot'} · ${weapon.pellets} pellets`;
  if (weapon.category === 'shotgun') return `Single slug · ${weapon.range} m reach`;
  if (weapon.category === 'precision') return `Precision shot · ${weapon.range} m reach`;
  if (weapon.noiseRadius < 40) return `Reduced noise · ${weapon.automatic ? 'automatic' : 'single shot'}`;
  if (weapon.automatic) return `Automatic · ${weapon.magazineSize}-round magazine`;
  return `Single shot · ${weapon.range} m reach`;
}

/** A paused, focus-contained inventory browser. The fixed-step core owns equipping. */
export class ArsenalPicker {
  private panel: HTMLElement;
  private list: HTMLElement;
  private categories: HTMLElement;
  private detail: HTMLElement;
  private detailName: HTMLElement;
  private currentCategory: WeaponCategory = 'handgun';
  private state: GameState | null = null;
  private previousFocus: HTMLElement | null = null;
  private abort = new AbortController();
  constructor(root: HTMLElement, private select: (slot: number) => void, private closeMenu: () => void) {
    this.panel = root.querySelector<HTMLElement>('#arsenal-menu')!;
    this.list = root.querySelector<HTMLElement>('#arsenal-list')!;
    this.categories = root.querySelector<HTMLElement>('#arsenal-categories')!;
    this.detail = root.querySelector<HTMLElement>('#arsenal-detail')!;
    this.detailName = root.querySelector<HTMLElement>('#arsenal-detail-name')!;
    this.panel.addEventListener('focusin', event => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action="arsenal-equip"]');
      if (button) this.describe(WEAPON_ORDER[Number(button.dataset.value)]);
    }, { signal: this.abort.signal });
    this.list.addEventListener('pointerover', event => {
      if (event.pointerType === 'touch') return;
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action="arsenal-equip"]');
      if (button) this.describe(WEAPON_ORDER[Number(button.dataset.value)]);
    }, { signal: this.abort.signal });
    this.list.addEventListener('pointerleave', () => {
      const focused = document.activeElement as HTMLElement | null;
      if (focused && this.list.contains(focused)) this.describe(WEAPON_ORDER[Number(focused.dataset.value)]);
    }, { signal: this.abort.signal });
    window.addEventListener('keydown', event => {
      if (!this.opened) return;
      if (event.code === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); this.closeMenu(); return; }
      if (event.code === 'Enter' || event.code === 'Space') { event.preventDefault(); event.stopImmediatePropagation(); if (!event.repeat) this.activate(); return; }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault(); event.stopImmediatePropagation(); this.navigate(event.key.slice(5).toLowerCase() as MenuDirection); return;
      }
      if (event.code === 'Tab') {
        const buttons = this.controls(), at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        event.preventDefault(); event.stopImmediatePropagation(); this.focusControl(buttons[at < 0 ? event.shiftKey ? buttons.length - 1 : 0 : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]);
      }
    }, { capture: true, signal: this.abort.signal });
  }
  get opened(): boolean { return !this.panel.hidden; }
  open(state: GameState): void {
    this.state = state; this.previousFocus = document.activeElement as HTMLElement | null;
    this.panel.hidden = false; this.category(weaponDefinition(state.combat.equipped)?.category ?? 'melee', false);
    this.focusControl(this.list.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? this.list.querySelector<HTMLButtonElement>('button'));
  }
  close(): void {
    this.panel.hidden = true; this.state = null;
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
  }
  category(category: string, focus = true): void {
    if (!this.state || !WEAPON_CATEGORIES.some(item => item.id === category)) return;
    this.currentCategory = category as WeaponCategory;
    this.categories.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
      const selected = button.dataset.value === category;
      button.setAttribute('aria-pressed', String(selected)); button.classList.toggle('selected', selected);
    });
    this.list.innerHTML = weaponsInCategory(this.currentCategory).map(id => {
      const weapon = weaponDefinition(id), ammo = weapon ? this.state!.combat.ammo[weapon.id] : null;
      const selected = id === this.state!.combat.equipped;
      const owned = combatOwns(this.state!.combat, id);
      const stored = weapon && this.state!.safehouse.stowed.includes(weapon.id);
      const rounds = !owned ? 'IN STORE' : stored ? 'At Flat 4' : !weapon || weapon.mode === 'melee' ? '∞' : `${ammo!.magazine} / ${ammo!.reserve}`;
      const summary = !owned ? 'Purchase at Brass & Iron · weapon stores marked on the map' : equipmentSummary(weapon);
      return `<button ${stored ? 'disabled' : ''} class="arsenal-item${selected ? ' selected' : ''}${!owned ? ' arsenal-unowned' : ''}" data-action="arsenal-equip" data-value="${WEAPON_ORDER.indexOf(id)}" aria-pressed="${selected}" aria-disabled="${!owned || !!stored}"><span class="arsenal-item-mark" aria-hidden="true">${sign(weapon?.category ?? 'melee')}</span><span class="arsenal-item-copy"><span class="arsenal-item-title"><strong>${weapon?.name ?? 'Unarmed'}</strong>${selected ? '<em class="arsenal-equipped">Equipped</em>' : ''}</span><small>${summary}</small></span><b>${rounds}</b></button>`;
    }).join('');
    this.describe(weaponsInCategory(this.currentCategory)[0]);
    if (focus) this.focusControl(this.list.querySelector<HTMLButtonElement>('button:enabled') ?? this.categories.querySelector<HTMLButtonElement>('[aria-pressed="true"]'));
  }
  equip(value: string | undefined): void {
    const slot = Number(value);
    if (!this.opened || !this.state || !Number.isInteger(slot) || slot < 0 || slot >= WEAPON_ORDER.length) return;
    const id = WEAPON_ORDER[slot];
    if (!combatOwns(this.state.combat, id) || id !== 'unarmed' && this.state.safehouse.stowed.includes(id)) { this.describe(id); return; }
    this.select(slot);
  }
  private describe(id: WeaponId): void {
    const weapon = weaponDefinition(id);
    this.list.querySelectorAll<HTMLButtonElement>('button').forEach(button => button.classList.toggle('preview', WEAPON_ORDER[Number(button.dataset.value)] === id));
    this.detailName.textContent = weapon?.name ?? 'Unarmed';
    this.detail.textContent = (weapon?.description ?? 'Empty hands. Use the original close-range strike; defeated guards can retreat.')
      + (this.state && !combatOwns(this.state.combat, id) ? ' Available for purchase at Brass & Iron. Open the city map to find a weapon store.' : '');
  }
  private focusControl(button: HTMLButtonElement | null | undefined): void {
    button?.focus();
    if (button?.dataset.action === 'arsenal-equip') this.describe(WEAPON_ORDER[Number(button.dataset.value)]);
  }
  private controls(): HTMLButtonElement[] { return Array.from(this.panel.querySelectorAll<HTMLButtonElement>('button:enabled')); }
  navigate(direction: MenuDirection): void {
    const inCategories = this.categories.contains(document.activeElement);
    if (direction === 'left') { this.focusControl(this.categories.querySelector<HTMLButtonElement>(`[data-value="${this.currentCategory}"]`)); return; }
    if (direction === 'right') {
      if (inCategories) this.category((document.activeElement as HTMLElement).dataset.value ?? this.currentCategory);
      else this.focusControl(this.list.querySelector<HTMLButtonElement>('button:enabled'));
      return;
    }
    const buttons = inCategories ? Array.from(this.categories.querySelectorAll<HTMLButtonElement>('button:enabled'))
      : [...this.list.querySelectorAll<HTMLButtonElement>('button:enabled'), ...this.panel.querySelectorAll<HTMLButtonElement>('footer button:enabled')];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    this.focusControl(buttons[current < 0 ? direction === 'up' ? buttons.length - 1 : 0 : (current + (direction === 'up' ? -1 : 1) + buttons.length) % buttons.length]);
  }
  activate(): void { if (this.panel.contains(document.activeElement)) (document.activeElement as HTMLButtonElement).click(); }
  dispose(): void { this.abort.abort(); }
}
